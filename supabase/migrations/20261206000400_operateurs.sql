-- Opérateurs Mobile Money affichés sur le site : ceux des numéros de dépôt actifs, sans les numéros eux-mêmes
-- (montrés au client seulement pendant son paiement).
create or replace function public.payment_operators()
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(s.operator order by s.pos), '{}')
    from (select a.operator, min(a.position) as pos
            from public.deposit_accounts a
           where a.is_active
           group by a.operator) s;
$$;

revoke all on function public.payment_operators() from public, anon, authenticated;
grant execute on function public.payment_operators() to anon, authenticated;
