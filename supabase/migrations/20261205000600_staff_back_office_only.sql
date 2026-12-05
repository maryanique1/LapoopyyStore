-- L'équipe (admin, super admin) n'a que le back-office : pas de panier, de commande, de paiement
-- ni de tableau de bord client. Un membre de l'équipe qui veut acheter crée un compte client
-- avec une autre adresse email.
--
-- _require_user() n'est appelée que par les actions des clients (add_to_cart, set_cart_quantity,
-- create_order, pay_now, submit_payment_proof, client_dashboard) : elle refuse désormais l'équipe.

create or replace function public._require_user()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_role public.user_role;
  v_active boolean;
begin
  if v_user is null then
    raise exception 'NON_CONNECTE' using errcode = 'P0001';
  end if;
  select role, is_active into v_role, v_active from public.profiles where id = v_user;
  if not coalesce(v_active, false) then
    raise exception 'COMPTE_DESACTIVE' using errcode = 'P0001';
  end if;
  if v_role is distinct from 'client' then
    raise exception 'RESERVE_CLIENT' using errcode = 'P0001';
  end if;
  return v_user;
end;
$$;

comment on function public._require_user() is
  'Compte client actif, sinon erreur (NON_CONNECTE, COMPTE_DESACTIVE, RESERVE_CLIENT). Réservée aux actions des clients.';

-- Un compte qui passe dans l'équipe perd son panier (il n'a plus d'espace client).
delete from public.cart_items c
using public.profiles p
where p.id = c.user_id and p.role <> 'client';
