-- Robustesse de la base (suite de l'audit) :
--  · profils : contraintes de longueur et de format, inscription qui ne fait plus confiance aux métadonnées (n° 9, 10) ;
--  · captures de paiement : dépôt seulement dans le dossier d'une commande du client, en attente de paiement (n° 26) ;
--  · modification d'un exemplaire (tailles + stock) en une seule transaction (n° 34) ;
--  · compteurs de commandes par statut, sans tout le tableau de bord (n° 40) ;
--  · historique des statuts de commande : quand, et qui (n° 41) ;
--  · colonnes prévues pour plus tard : documentées (n° 46). Les espaces de stockage « scenes » (illustrations) et
--    « imports » (fichiers d'import) sont gardés pour la même raison : ils ne servent pas encore.

-- --- Profils ------------------------------------------------------------------------------------------------

alter table public.profiles
  add constraint profiles_nom_longueur check (char_length(full_name) <= 120),
  add constraint profiles_whatsapp_format check (whatsapp_phone = '' or whatsapp_phone ~ '^\+[1-9][0-9]{7,14}$'),
  add constraint profiles_zone_longueur check (delivery_area is null or char_length(delivery_area) <= 120);

-- Inscription : l'API publique permet d'envoyer n'importe quelles métadonnées. Nom tronqué, numéro gardé seulement
-- s'il est au format international (sinon le site le redemande), case WhatsApp cochée seulement si « true ».
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_name text := left(btrim(coalesce(v_meta ->> 'full_name', v_meta ->> 'name', '')), 80);
  v_phone text := btrim(coalesce(v_meta ->> 'whatsapp_phone', ''));
begin
  if v_phone !~ '^\+[1-9][0-9]{7,14}$' then
    v_phone := '';
  end if;
  insert into public.profiles (id, full_name, whatsapp_phone, whatsapp_opt_in, email)
  values (new.id, v_name, v_phone, coalesce(v_meta ->> 'whatsapp_opt_in', '') = 'true', new.email);
  return new;
end;
$$;

-- --- Captures de paiement ----------------------------------------------------------------------------------

drop policy "lps : dépôt de sa capture" on storage.objects;
create policy "lps : dépôt de sa capture" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.orders o
       where o.id::text = (storage.foldername(name))[2]
         and o.user_id = (select auth.uid())
         and o.status in ('a_contacter', 'paiement_a_verifier')
    )
  );

-- --- Exemplaire : tailles et stock ensemble ---------------------------------------------------------------

-- Le stock cible (et non un écart calculé sur une lecture périmée) ; tout ou rien : si le stock est refusé
-- (paiement en cours), les tailles ne changent pas non plus.
create or replace function public.update_variant(
  p_variant uuid,
  p_size text,
  p_age_range text,
  p_measurements text,
  p_stock integer
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_admin();
  v_row public.product_variants%rowtype;
  v_size text := nullif(btrim(coalesce(p_size, '')), '');
  v_age text := nullif(btrim(coalesce(p_age_range, '')), '');
  v_measures text := nullif(btrim(coalesce(p_measurements, '')), '');
  v_delta integer;
begin
  select * into v_row from public.product_variants where id = p_variant for update;
  if not found or v_row.deleted_at is not null then
    raise exception 'PIECE_INTROUVABLE' using errcode = 'P0001';
  end if;
  if p_stock is null or p_stock < 0 or p_stock > 999
     or (v_size is null and v_age is null)
     or char_length(coalesce(v_size, '')) > 40 or char_length(coalesce(v_age, '')) > 40
     or char_length(coalesce(v_measures, '')) > 120 then
    raise exception 'EXEMPLAIRE_INVALIDE' using errcode = 'P0001';
  end if;

  if (v_size, v_age, v_measures) is distinct from (v_row.size, v_row.age_range, v_row.measurements) then
    update public.product_variants set size = v_size, age_range = v_age, measurements = v_measures where id = p_variant;
    perform public._log_admin('exemplaire_modifie', 'variant', p_variant::text,
      jsonb_build_object('reference', v_row.reference, 'taille', coalesce(v_size, v_age)));
  end if;

  v_delta := p_stock - v_row.stock_qty;
  if v_delta <> 0 then
    perform public.adjust_stock(p_variant, v_delta,
      (case when v_delta > 0 then 'ajout' else 'correction' end)::public.stock_movement_type, 'Fiche de l''article');
  end if;
  return p_stock;
end;
$$;

-- --- Compteurs de commandes ---------------------------------------------------------------------------------

create or replace function public.order_counts()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public._require_admin();
  return coalesce(
    (select jsonb_object_agg(s.status, s.n)
       from (select o.status::text as status, count(*) as n from public.orders o group by o.status) s),
    '{}'::jsonb);
end;
$$;

-- --- Historique des statuts de commande ----------------------------------------------------------------------

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  from_status public.order_status,                                 -- null : création de la commande
  status public.order_status not null,
  actor_id uuid references public.profiles (id) on delete set null, -- null : changement automatique
  created_at timestamptz not null default now()
);
create index order_status_history_order_idx on public.order_status_history (order_id, created_at);

alter table public.order_status_history enable row level security;
revoke all on public.order_status_history from anon, authenticated;
grant select on public.order_status_history to authenticated;
create policy "historique des commandes : équipe et client de la commande" on public.order_status_history
  for select to authenticated
  using (
    (select public.is_admin())
    or exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid()))
  );

-- Rempli par un déclencheur : toutes les fonctions qui changent un statut (paiement, validation, refus,
-- statut manuel, article vendu ailleurs) sont couvertes sans être modifiées.
create or replace function public._record_order_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_status_history (order_id, from_status, status, actor_id)
    values (new.id, null, new.status, auth.uid());
  elsif new.status is distinct from old.status then
    insert into public.order_status_history (order_id, from_status, status, actor_id)
    values (new.id, old.status, new.status, auth.uid());
  end if;
  return null;
end;
$$;

create trigger orders_record_status after insert or update of status on public.orders
  for each row execute function public._record_order_status();

-- Commandes déjà là : leur statut actuel, sans l'historique d'avant (inconnu).
insert into public.order_status_history (order_id, from_status, status, actor_id, created_at)
select o.id, null, o.status, null, o.created_at from public.orders o;

-- --- Colonnes prévues pour plus tard --------------------------------------------------------------------------

comment on column public.products.rail_position is
  'Pas encore utilisée : prévue pour ranger à la main les articles du portant de l''accueil.';
comment on column public.product_images.angle is
  'Angle de la vue du 360°, calculé à l''envoi des photos. Le site affiche les vues dans l''ordre de « position ».';
comment on column public.interest_alerts.whatsapp_status is
  'Version 2 (pas encore en service) : état de l''alerte envoyée par WhatsApp.';
comment on column public.interest_alerts.whatsapp_sent_at is
  'Version 2 (pas encore en service) : date d''envoi de l''alerte par WhatsApp.';

revoke all on function public.update_variant(uuid, text, text, text, integer), public.order_counts(), public._record_order_status()
  from public, anon, authenticated;
grant execute on function public.update_variant(uuid, text, text, text, integer), public.order_counts() to authenticated;
