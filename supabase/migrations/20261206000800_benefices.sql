-- Bénéfices : réservé au super admin.
-- Prix d'achat par article (invisible des admins), prix d'achat gardé au moment de chaque vente, dépenses de la
-- boutique, et un rapport calculé en base : ventes − prix d'achat des articles vendus − dépenses.

-- Prix d'achat d'un article, à l'unité. Table à part : les admins lisent les articles, pas ce qu'ils ont coûté.
create table public.product_costs (
  product_id uuid primary key references public.products (id) on delete cascade,
  unit_cost integer not null check (unit_cost >= 0),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null
);

-- Prix d'achat gardé au moment de la vente : le changer plus tard (nouvel arrivage plus cher) ne réécrit pas les
-- bénéfices passés. Une vente faite avant que le prix d'achat soit connu prend le prix d'achat actuel de l'article.
create table public.sale_costs (
  id uuid primary key default gen_random_uuid(),
  order_item_id uuid unique references public.order_items (id) on delete cascade,
  movement_id uuid unique references public.stock_movements (id) on delete cascade,
  unit_cost integer not null check (unit_cost >= 0),
  created_at timestamptz not null default now(),
  constraint sale_costs_une_vente check (num_nonnulls(order_item_id, movement_id) = 1)
);

create type public.expense_category as enum ('transport', 'douane', 'emballage', 'publicite', 'loyer', 'salaires', 'frais', 'autre');

-- Dépenses de la boutique, hors achat des articles (déjà compté par leur prix d'achat).
-- Supprimer une dépense la retire des calculs mais la garde en base (« Restaurer »).
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  spent_on date not null,
  category public.expense_category not null,
  label text not null check (char_length(btrim(label)) between 2 and 120),
  amount integer not null check (amount > 0 and amount <= 1000000000),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by uuid references public.profiles (id) on delete set null
);
create index expenses_spent_on on public.expenses (spent_on);

alter table public.product_costs enable row level security;
alter table public.sale_costs enable row level security;
alter table public.expenses enable row level security;
revoke all on public.product_costs, public.sale_costs, public.expenses from anon, authenticated;
-- Lecture par le super admin seul ; toute écriture passe par les fonctions plus bas.
grant select on public.product_costs, public.expenses to authenticated;
create policy "prix d'achat : super admin" on public.product_costs for select to authenticated using (public.is_super_admin());
create policy "dépenses : super admin" on public.expenses for select to authenticated using (public.is_super_admin());

-- --- Prix d'achat gardé à chaque vente ------------------------------------------------------------------

create or replace function public._snapshot_order_item_cost()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.sale_costs (order_item_id, unit_cost)
  select new.id, c.unit_cost from public.product_costs c where c.product_id = new.product_id;
  return null;
end;
$$;

create or replace function public._snapshot_shop_sale_cost()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.sale_costs (movement_id, unit_cost)
  select new.id, c.unit_cost
    from public.product_variants v
    join public.product_costs c on c.product_id = v.product_id
   where v.id = new.variant_id;
  return null;
end;
$$;

create trigger order_items_snapshot_cost after insert on public.order_items
  for each row execute function public._snapshot_order_item_cost();
create trigger stock_movements_snapshot_cost after insert on public.stock_movements
  for each row when (new.type = 'vente_boutique') execute function public._snapshot_shop_sale_cost();

-- --- Écritures du super admin ------------------------------------------------------------------------------

-- Prix d'achat de plusieurs articles : [{ "product_id": uuid, "unit_cost": entier, ou null pour l'effacer }].
create or replace function public.set_product_costs(p_costs jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_super_admin();
  v_item jsonb;
  v_product uuid;
  v_cost integer;
  v_n integer := 0;
begin
  if jsonb_typeof(p_costs) is distinct from 'array' or jsonb_array_length(p_costs) > 1000 then
    raise exception 'DONNEES_INVALIDES' using errcode = 'P0001';
  end if;
  for v_item in select value from jsonb_array_elements(p_costs) loop
    v_product := (v_item ->> 'product_id')::uuid;
    if jsonb_typeof(v_item -> 'unit_cost') is distinct from 'number' then
      delete from public.product_costs where product_id = v_product;
    else
      v_cost := (v_item ->> 'unit_cost')::integer;
      if v_cost < 0 or v_cost > 1000000000 then
        raise exception 'PRIX_INVALIDE' using errcode = 'P0001';
      end if;
      insert into public.product_costs (product_id, unit_cost, updated_by)
      values (v_product, v_cost, v_admin)
      on conflict (product_id) do update
        set unit_cost = excluded.unit_cost, updated_at = now(), updated_by = excluded.updated_by
        where public.product_costs.unit_cost is distinct from excluded.unit_cost;
    end if;
    v_n := v_n + 1;
  end loop;
  if v_n > 0 then
    perform public._log_admin('prix_achat_modifies', 'product',
      case when v_n = 1 then v_product::text end, jsonb_build_object('articles', v_n));
  end if;
  return v_n;
end;
$$;

create or replace function public.add_expense(p_spent_on date, p_category public.expense_category, p_label text, p_amount integer)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_super_admin();
  v_id uuid;
begin
  insert into public.expenses (spent_on, category, label, amount, created_by)
  values (p_spent_on, p_category, btrim(p_label), p_amount, v_admin)
  returning id into v_id;
  perform public._log_admin('depense_ajoutee', 'expense', v_id::text,
    jsonb_build_object('libelle', btrim(p_label), 'montant', p_amount, 'date', p_spent_on));
  return v_id;
end;
$$;

create or replace function public.set_expense_deleted(p_expense uuid, p_deleted boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_super_admin();
  v_expense public.expenses%rowtype;
begin
  update public.expenses
     set deleted_at = case when p_deleted then now() end,
         deleted_by = case when p_deleted then v_admin end
   where id = p_expense
  returning * into v_expense;
  if not found then
    raise exception 'INTROUVABLE' using errcode = 'P0001';
  end if;
  perform public._log_admin(case when p_deleted then 'depense_supprimee' else 'depense_restauree' end, 'expense', p_expense::text,
    jsonb_build_object('libelle', v_expense.label, 'montant', v_expense.amount));
end;
$$;

-- --- Rapport ---------------------------------------------------------------------------------------------

-- Ventes en ligne (commandes payées, au jour de la vérification du paiement) et en boutique (au prix encaissé),
-- prix d'achat des articles vendus, dépenses, mois par mois sur 12 mois, articles les plus rentables, stock.
create or replace function public.profit_report(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_paid public.order_status[] := public._paid_statuses();
  v_month date := date_trunc('month', public._local_day(now()))::date;
  v_result jsonb;
begin
  perform public._require_super_admin();
  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'PERIODE_INVALIDE' using errcode = 'P0001';
  end if;

  with
  sales as (
    select i.product_id, i.product_name as name, i.quantity as units, i.quantity * i.unit_price as revenue,
           coalesce(sc.unit_cost, pc.unit_cost) as unit_cost,
           public._local_day(coalesce(o.verified_at, o.created_at)) as day, true as online
      from public.order_items i
      join public.orders o on o.id = i.order_id
      left join public.sale_costs sc on sc.order_item_id = i.id
      left join public.product_costs pc on pc.product_id = i.product_id
     where o.status = any (v_paid)
    union all
    select v.product_id, p.name, -m.quantity, -m.quantity * coalesce(m.unit_price, p.price),
           coalesce(sc.unit_cost, pc.unit_cost), public._local_day(m.created_at), false
      from public.stock_movements m
      join public.product_variants v on v.id = m.variant_id
      join public.products p on p.id = v.product_id
      left join public.sale_costs sc on sc.movement_id = m.id
      left join public.product_costs pc on pc.product_id = v.product_id
     where m.type = 'vente_boutique'
  ),
  period as (select * from sales where day between p_from and p_to),
  spent as (select * from public.expenses where deleted_at is null),
  by_product as (
    select product_id, max(name) as name, sum(units) as units, sum(revenue) as revenue,
           case when bool_and(unit_cost is not null) then sum(units * unit_cost) end as cost
      from period
     group by product_id
  ),
  stock as (
    select v.stock_qty, p.price, p.price_on_request, pc.unit_cost
      from public.product_variants v
      join public.products p on p.id = v.product_id
      left join public.product_costs pc on pc.product_id = p.id
     where v.deleted_at is null and p.deleted_at is null and p.status <> 'archivee' and v.stock_qty > 0
  )
  select jsonb_build_object(
    'revenue', coalesce((select sum(revenue) from period), 0),
    'revenue_online', coalesce((select sum(revenue) from period where online), 0),
    'revenue_shop', coalesce((select sum(revenue) from period where not online), 0),
    'units', coalesce((select sum(units) from period), 0),
    'cost', coalesce((select sum(units * unit_cost) from period where unit_cost is not null), 0),
    'units_without_cost', coalesce((select sum(units) from period where unit_cost is null), 0),
    'revenue_without_cost', coalesce((select sum(revenue) from period where unit_cost is null), 0),
    'expenses', coalesce((select sum(amount) from spent where spent_on between p_from and p_to), 0),
    'expenses_by_category', coalesce(
      (select jsonb_object_agg(e.category, e.total)
         from (select category::text as category, sum(amount) as total
                 from spent where spent_on between p_from and p_to group by category) e),
      '{}'::jsonb),
    'months', (
      select jsonb_agg(jsonb_build_object(
               'month', m.month,
               'revenue', coalesce((select sum(s.revenue) from sales s where s.day >= m.month and s.day < m.next), 0),
               'cost', coalesce((select sum(s.units * s.unit_cost) from sales s
                                  where s.unit_cost is not null and s.day >= m.month and s.day < m.next), 0),
               'units_without_cost', coalesce((select sum(s.units) from sales s
                                                where s.unit_cost is null and s.day >= m.month and s.day < m.next), 0),
               'expenses', coalesce((select sum(e.amount) from spent e where e.spent_on >= m.month and e.spent_on < m.next), 0)
             ) order by m.month desc)
        from (select (v_month - make_interval(months => i))::date as month,
                     (v_month - make_interval(months => i - 1))::date as next
                from generate_series(0, 11) as i) m
    ),
    'top', coalesce(
      (select jsonb_agg(t order by t.profit desc nulls last, t.revenue desc)
         from (select product_id, name, units, revenue, cost, revenue - cost as profit
                 from by_product
                order by revenue - cost desc nulls last, revenue desc
                limit 10) t),
      '[]'::jsonb),
    'stock_units', coalesce((select sum(stock_qty) from stock), 0),
    'stock_value', coalesce((select sum(stock_qty::bigint * price) from stock where not price_on_request), 0),
    'stock_cost', coalesce((select sum(stock_qty::bigint * unit_cost) from stock where unit_cost is not null), 0),
    'stock_margin', coalesce((select sum(stock_qty::bigint * (price - unit_cost)) from stock
                               where unit_cost is not null and not price_on_request), 0),
    'stock_units_without_cost', coalesce((select sum(stock_qty) from stock where unit_cost is null), 0),
    'products_without_cost', (
      select count(*) from public.products p
       where p.deleted_at is null and p.status <> 'archivee'
         and not exists (select 1 from public.product_costs c where c.product_id = p.id))
  ) into v_result;
  return v_result;
end;
$$;

revoke all on function public._snapshot_order_item_cost(), public._snapshot_shop_sale_cost(),
  public.set_product_costs(jsonb), public.add_expense(date, public.expense_category, text, integer),
  public.set_expense_deleted(uuid, boolean), public.profit_report(date, date)
  from public, anon, authenticated;
grant execute on function public.set_product_costs(jsonb), public.add_expense(date, public.expense_category, text, integer),
  public.set_expense_deleted(uuid, boolean), public.profit_report(date, date)
  to authenticated;
