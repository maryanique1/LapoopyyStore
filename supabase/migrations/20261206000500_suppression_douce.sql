-- Suppression « douce » des articles et des exemplaires, réservée au super admin.
-- Un article ou un exemplaire supprimé reste en base (commandes, ventes, mouvements de stock, journal) : il est
-- marqué supprimé (date et auteur), disparaît du site et des listes, et le super admin peut le restaurer.
-- Plus aucune suppression définitive n'est possible depuis le site : la base la refuse.

alter table public.products
  add column deleted_at timestamptz,
  add column deleted_by uuid references public.profiles (id) on delete set null;
alter table public.product_variants
  add column deleted_at timestamptz,
  add column deleted_by uuid references public.profiles (id) on delete set null;

-- Un article supprimé n'est jamais en ligne ; un exemplaire supprimé n'a plus de stock.
alter table public.products
  add constraint products_supprime_hors_ligne check (deleted_at is null or status <> 'publiee');
alter table public.product_variants
  add constraint product_variants_supprime_sans_stock check (deleted_at is null or stock_qty = 0);

create index products_deleted_idx on public.products (deleted_at) where deleted_at is not null;

-- Les colonnes de suppression ne changent que par les fonctions ci-dessous (drapeau posé le temps de la transaction).
create or replace function public._guard_soft_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.deleted_at is distinct from old.deleted_at or new.deleted_by is distinct from old.deleted_by)
     and coalesce(current_setting('lapoopyy.corbeille', true), '') <> 'on' then
    raise exception 'RESERVE_SUPER_ADMIN' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger products_guard_soft_delete before update on public.products
  for each row execute function public._guard_soft_delete();
create trigger product_variants_guard_soft_delete before update on public.product_variants
  for each row execute function public._guard_soft_delete();

create or replace function public._require_super_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_super_admin() then
    raise exception 'RESERVE_SUPER_ADMIN' using errcode = 'P0001';
  end if;
  return auth.uid();
end;
$$;

-- Droits : l'équipe ajoute et modifie ; personne ne supprime définitivement (pas de règle « delete »).
drop policy "pièces : gestion admin" on public.products;
create policy "pièces : ajout admin" on public.products
  for insert to authenticated
  with check ((select public.is_admin()));
create policy "pièces : modification admin" on public.products
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy "exemplaires : gestion admin" on public.product_variants;
create policy "exemplaires : ajout admin" on public.product_variants
  for insert to authenticated
  with check ((select public.is_admin()));
create policy "exemplaires : modification admin" on public.product_variants
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- Un exemplaire supprimé n'est plus visible des visiteurs ni des clients.
drop policy "exemplaires : lecture" on public.product_variants;
create policy "exemplaires : lecture" on public.product_variants
  for select to anon, authenticated
  using (
    (deleted_at is null and exists (select 1 from public.products p where p.id = product_id and p.status = 'publiee'))
    or (select public.is_admin())
  );

-- Commandes pas encore terminées.
create or replace function public._orders_in_progress()
returns public.order_status[]
language sql
immutable
set search_path = ''
as $$
  select array['a_contacter', 'paiement_a_verifier', 'payee', 'prete', 'en_livraison']::public.order_status[];
$$;

-- Supprime des articles : ceux d'une commande en cours sont gardés. Renvoie les supprimés et les gardés.
create or replace function public.soft_delete_products(p_ids uuid[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_super_admin();
  v_deleted uuid[];
  v_kept uuid[];
begin
  perform set_config('lapoopyy.corbeille', 'on', true);

  select coalesce(array_agg(p.id), '{}') into v_kept
  from public.products p
  where p.id = any (p_ids) and p.deleted_at is null
    and exists (
      select 1 from public.order_items i join public.orders o on o.id = i.order_id
      where i.product_id = p.id and o.status = any (public._orders_in_progress())
    );

  with done as (
    update public.products p
    set deleted_at = now(), deleted_by = v_admin, status = 'archivee', featured = false
    where p.id = any (p_ids) and p.deleted_at is null and not (p.id = any (v_kept))
    returning p.id, p.name
  ), logged as (
    insert into public.admin_logs (actor_id, action, target_type, target_id, data)
    select v_admin, 'piece_supprimee', 'product', d.id::text, jsonb_build_object('nom', d.name, 'suppression', 'douce')
    from done d
    returning target_id
  )
  select coalesce(array_agg(target_id::uuid), '{}') into v_deleted from logged;

  -- Les paniers ne gardent pas un article supprimé.
  delete from public.cart_items c
  using public.product_variants v
  where v.id = c.variant_id and v.product_id = any (v_deleted);

  return jsonb_build_object('supprimes', to_jsonb(v_deleted), 'gardes', to_jsonb(v_kept));
end;
$$;

-- Restaure un article supprimé : il revient en brouillon (à republier).
create or replace function public.restore_product(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_super_admin();
  v_name text;
begin
  perform set_config('lapoopyy.corbeille', 'on', true);
  update public.products
  set deleted_at = null, deleted_by = null, status = 'brouillon'
  where id = p_id and deleted_at is not null
  returning name into v_name;
  if not found then
    raise exception 'PIECE_INTROUVABLE' using errcode = 'P0001';
  end if;
  insert into public.admin_logs (actor_id, action, target_type, target_id, data)
  values (v_admin, 'piece_restauree', 'product', p_id::text, jsonb_build_object('nom', v_name));
end;
$$;

-- Supprime un exemplaire : refusé s'il est dans une commande en cours ou en train d'être payé. Son stock passe à 0
-- (mouvement « correction » inscrit), il quitte les paniers.
create or replace function public.soft_delete_variant(p_variant uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_super_admin();
  v_stock integer;
  v_ref text;
begin
  select stock_qty, reference into v_stock, v_ref
  from public.product_variants where id = p_variant and deleted_at is null for update;
  if not found then
    raise exception 'PIECE_INTROUVABLE' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.order_items i join public.orders o on o.id = i.order_id
    where i.variant_id = p_variant and o.status = any (public._orders_in_progress())
  ) then
    raise exception 'COMMANDE_EN_COURS' using errcode = 'P0001';
  end if;
  if public.locked_qty(p_variant) > 0 then
    raise exception 'PAIEMENT_EN_COURS' using errcode = 'P0001';
  end if;

  perform set_config('lapoopyy.corbeille', 'on', true);
  if v_stock > 0 then
    insert into public.stock_movements (variant_id, type, quantity, actor_id, note)
    values (p_variant, 'correction', -v_stock, v_admin, 'Exemplaire supprimé');
  end if;
  update public.product_variants
  set stock_qty = 0, deleted_at = now(), deleted_by = v_admin
  where id = p_variant;
  delete from public.cart_items where variant_id = p_variant;
  insert into public.admin_logs (actor_id, action, target_type, target_id, data)
  values (v_admin, 'exemplaire_supprime', 'variant', p_variant::text,
    jsonb_build_object('reference', v_ref, 'stock_retire', v_stock, 'suppression', 'douce'));
end;
$$;

-- Restaure un exemplaire supprimé, sans stock (à remettre par un mouvement « ajout »).
create or replace function public.restore_variant(p_variant uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_super_admin();
  v_ref text;
begin
  perform set_config('lapoopyy.corbeille', 'on', true);
  update public.product_variants
  set deleted_at = null, deleted_by = null
  where id = p_variant and deleted_at is not null
  returning reference into v_ref;
  if not found then
    raise exception 'PIECE_INTROUVABLE' using errcode = 'P0001';
  end if;
  insert into public.admin_logs (actor_id, action, target_type, target_id, data)
  values (v_admin, 'exemplaire_restaure', 'variant', p_variant::text, jsonb_build_object('reference', v_ref));
end;
$$;

revoke all on function public._guard_soft_delete(), public._require_super_admin(), public._orders_in_progress(),
  public.soft_delete_products(uuid[]), public.restore_product(uuid), public.soft_delete_variant(uuid), public.restore_variant(uuid)
  from public, anon, authenticated;
grant execute on function public.soft_delete_products(uuid[]), public.restore_product(uuid),
  public.soft_delete_variant(uuid), public.restore_variant(uuid)
  to authenticated;
