-- Suppression du compte par le client lui-même.
-- Refusée tant qu'une commande est en cours. Le compte est fermé (plus de connexion, plus de commande) mais rien
-- ne disparaît : le back-office garde le profil, les commandes, les paiements et le journal. La boutique peut le
-- rouvrir à la demande du client (« Réactiver » dans la liste des clients).

alter table public.profiles add column deleted_at timestamptz;

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public._require_user();
  v_profile public.profiles%rowtype;
begin
  select * into v_profile from public.profiles where id = v_user for update;
  if v_profile.role <> 'client' then
    raise exception 'RESERVE_CLIENT' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.orders where user_id = v_user and status = any (public._orders_in_progress())) then
    raise exception 'COMMANDE_EN_COURS' using errcode = 'P0001';
  end if;

  update public.profiles
  set deleted_at = now(), is_active = false, whatsapp_opt_in = false
  where id = v_user;
  delete from public.cart_items where user_id = v_user;
  delete from public.interest_alerts where recipient_id = v_user;
  insert into public.admin_logs (actor_id, action, target_type, target_id, data)
  values (v_user, 'compte_supprime_par_client', 'profile', v_user::text,
    jsonb_build_object('email', v_profile.email, 'nom', v_profile.full_name));
end;
$$;

revoke all on function public.delete_my_account() from public, anon, authenticated;
grant execute on function public.delete_my_account() to authenticated;
