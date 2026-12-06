-- Vente en boutique : le prix est celui de la vente, gardé dans le mouvement de stock.
-- Avant, le chiffre d'affaires boutique était recalculé au prix actuel de l'article : changer un prix réécrivait l'historique,
-- et un article à prix sur demande (prix 0) comptait pour rien.

alter table public.stock_movements
  add column if not exists unit_price integer check (unit_price is null or unit_price >= 0);
comment on column public.stock_movements.unit_price is 'Prix unitaire de la vente en boutique, en FCFA (null pour les autres mouvements).';

-- Ventes déjà enregistrées : au prix actuel de l'article, la meilleure valeur connue.
update public.stock_movements m
   set unit_price = p.price
  from public.product_variants v
  join public.products p on p.id = v.product_id
 where m.variant_id = v.id and m.type = 'vente_boutique' and m.unit_price is null;

-- p_unit_price : le prix encaissé (remise, article à prix sur demande…) ; par défaut le prix de l'article.
drop function if exists public.record_shop_sale(uuid, integer, text);
create function public.record_shop_sale(
  p_variant uuid,
  p_quantity integer default 1,
  p_note text default null,
  p_unit_price integer default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_admin();
  v_stock integer;
  v_price integer;
  v_on_request boolean;
  v_unit integer;
begin
  if p_quantity is null or p_quantity < 1 then
    raise exception 'QUANTITE_INVALIDE' using errcode = 'P0001';
  end if;
  select v.stock_qty, p.price, p.price_on_request into v_stock, v_price, v_on_request
    from public.product_variants v
    join public.products p on p.id = v.product_id
   where v.id = p_variant
     for update of v;
  if not found then
    raise exception 'PIECE_INTROUVABLE' using errcode = 'P0001';
  end if;
  -- Article à prix sur demande : le prix encaissé doit être saisi.
  v_unit := coalesce(p_unit_price, case when v_on_request then null else v_price end);
  if v_unit is null or v_unit < 0 then
    raise exception 'PRIX_INVALIDE' using errcode = 'P0001';
  end if;
  if v_stock < p_quantity then
    raise exception 'STOCK_INSUFFISANT' using errcode = 'P0001';
  end if;
  if v_stock - public.locked_qty(p_variant) < p_quantity then
    raise exception 'PAIEMENT_EN_COURS' using errcode = 'P0001';
  end if;

  update public.product_variants set stock_qty = stock_qty - p_quantity where id = p_variant;
  insert into public.stock_movements (variant_id, type, quantity, actor_id, note, unit_price)
  values (p_variant, 'vente_boutique', -p_quantity, v_admin, nullif(btrim(p_note), ''), v_unit);
  perform public._after_stock_change(p_variant);
  perform public._log_admin('vente_boutique', 'variant', p_variant::text,
    jsonb_build_object('quantite', p_quantity, 'prix_unitaire', v_unit));
  return v_stock - p_quantity;
end;
$$;

revoke all on function public.record_shop_sale(uuid, integer, text, integer) from public, anon, authenticated;
grant execute on function public.record_shop_sale(uuid, integer, text, integer) to authenticated;

-- Fonction de déclencheur du prix sur demande : jamais appelée directement.
revoke all on function public.guard_price_on_request() from public, anon, authenticated;

-- Chiffre d'affaires boutique : au prix de la vente.
create or replace function public.admin_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_paid public.order_status[] := public._paid_statuses();
  v_today date := public._local_day(now());
  v_month date := date_trunc('month', v_today)::date;
  v_result jsonb;
begin
  perform public._require_admin();

  with
  paid as (
    select o.total, public._local_day(o.verified_at) as day
      from public.orders o
     where o.status = any (v_paid)
  ),
  shop as (
    select -m.quantity * coalesce(m.unit_price, p.price) as amount, -m.quantity as units, public._local_day(m.created_at) as day
      from public.stock_movements m
      join public.product_variants v on v.id = m.variant_id
      join public.products p on p.id = v.product_id
     where m.type = 'vente_boutique'
  ),
  stock as (
    select v.stock_qty, p.price
      from public.product_variants v
      join public.products p on p.id = v.product_id
     where p.status <> 'archivee'
  )
  select jsonb_build_object(
    'orders_by_status', coalesce(
      (select jsonb_object_agg(s.status, s.n)
         from (select o.status::text as status, count(*) as n from public.orders o group by o.status) s),
      '{}'::jsonb),
    'orders_total', (select count(*) from public.orders),
    'orders_today', (select count(*) from public.orders o where public._local_day(o.created_at) = v_today),
    'revenue_online', (select coalesce(sum(total), 0) from paid),
    'revenue_online_month', (select coalesce(sum(total), 0) from paid where day >= v_month),
    'revenue_shop', (select coalesce(sum(amount), 0) from shop),
    'revenue_shop_month', (select coalesce(sum(amount), 0) from shop where day >= v_month),
    'revenue_by_day', (
      select jsonb_agg(jsonb_build_object(
               'day', d.day,
               'online', (select coalesce(sum(total), 0) from paid where paid.day = d.day),
               'shop', (select coalesce(sum(amount), 0) from shop where shop.day = d.day)
             ) order by d.day)
        from (select v_today - i as day from generate_series(0, 13) as i) d
    ),
    'units_sold_online', (select coalesce(-sum(m.quantity), 0) from public.stock_movements m where m.type = 'vente_en_ligne'),
    'units_sold_shop', (select coalesce(sum(units), 0) from shop),
    'units_in_stock', (select coalesce(sum(stock_qty), 0) from stock),
    'units_locked', (select coalesce(sum(l.quantity), 0) from public.payment_locks l
                      where l.status = 'active' and (l.expires_at is null or l.expires_at > now())),
    'stock_value', (select coalesce(sum(stock_qty::bigint * price), 0) from stock),
    'pieces_total', (select count(*) from public.products p where p.status <> 'archivee'),
    'pieces_published', (select count(*) from public.products p where p.status = 'publiee'),
    'pieces_sold_out', (select count(*) from public.products p
                         where p.status = 'publiee'
                           and not exists (select 1 from public.product_variants v
                                            where v.product_id = p.id and v.stock_qty > 0)),
    'clients_total', (select count(*) from public.profiles pr where pr.role = 'client'),
    'clients_30d', (select count(*) from public.profiles pr
                     where pr.role = 'client' and pr.created_at >= now() - interval '30 days')
  ) into v_result;

  return v_result;
end;
$$;
