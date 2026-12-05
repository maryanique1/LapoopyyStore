-- Tableaux de bord : indicateurs calculés en base, un seul appel par page.

-- Statuts qui comptent comme payés (paiement vérifié par un admin).
create or replace function public._paid_statuses()
returns public.order_status[]
language sql
immutable
set search_path = ''
as $$
  select array['payee', 'prete', 'en_livraison', 'terminee']::public.order_status[];
$$;

-- Jour calendaire au Bénin (UTC+1 toute l'année, sans heure d'été).
create or replace function public._local_day(p_ts timestamptz)
returns date
language sql
immutable
set search_path = ''
as $$
  select ((p_ts at time zone 'UTC') + interval '1 hour')::date;
$$;

-- Back-office : commandes, chiffre d'affaires (en ligne et en boutique), stock, clients.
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
    select -m.quantity * p.price as amount, -m.quantity as units, public._local_day(m.created_at) as day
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

-- Espace client : ses commandes, ses achats, son panier.
create or replace function public.client_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := public._require_user();
  v_paid public.order_status[] := public._paid_statuses();
  v_result jsonb;
begin
  select jsonb_build_object(
    'orders_total', (select count(*) from public.orders o where o.user_id = v_user),
    'orders_paid', (select count(*) from public.orders o where o.user_id = v_user and o.status = any (v_paid)),
    'orders_in_progress', (select count(*) from public.orders o
                            where o.user_id = v_user
                              and o.status in ('a_contacter', 'paiement_a_verifier', 'payee', 'prete', 'en_livraison')),
    'total_spent', (select coalesce(sum(o.total), 0) from public.orders o
                     where o.user_id = v_user and o.status = any (v_paid)),
    'items_bought', (select coalesce(sum(i.quantity), 0)
                       from public.order_items i join public.orders o on o.id = i.order_id
                      where o.user_id = v_user and o.status = any (v_paid)),
    'cart_items', (select coalesce(sum(c.quantity), 0) from public.cart_items c where c.user_id = v_user),
    'member_since', (select pr.created_at from public.profiles pr where pr.id = v_user)
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public._paid_statuses(), public._local_day(timestamptz), public.admin_dashboard(), public.client_dashboard()
  from public, anon, authenticated;
grant execute on function public.admin_dashboard(), public.client_dashboard() to authenticated;
