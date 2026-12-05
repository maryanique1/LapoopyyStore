-- Lapoopyy Store : droits d'accès (RLS) et privilèges.
-- Règle générale : les visiteurs lisent le catalogue publié ; un client ne voit que ses propres
-- données ; les écritures sensibles (panier, commande, paiement, stock) passent par les fonctions
-- de 20261205000200_business.sql ; les admins gèrent le catalogue et les commandes.

-- ---------------------------------------------------------------------------
-- Privilèges : on repart de zéro, puis on accorde le strict nécessaire
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;

grant usage on schema public to anon, authenticated;

-- Catalogue : lecture publique (filtrée par RLS), écriture admin
grant select on public.categories, public.products, public.product_variants, public.product_images to anon, authenticated;
grant insert, update, delete on public.categories, public.products, public.product_images to authenticated;
grant insert, delete on public.product_variants to authenticated;
-- le stock ne se modifie que par adjust_stock / record_shop_sale / validate_payment
grant update (product_id, reference, age_range, size, measurements, position) on public.product_variants to authenticated;

-- Paramètres publics (numéro WhatsApp, durée du verrou…)
grant select on public.settings to anon, authenticated;
grant insert, update on public.settings to authenticated;

-- Données personnelles
grant select on public.profiles to authenticated;
grant update (full_name, whatsapp_phone, whatsapp_opt_in, delivery_area) on public.profiles to authenticated;
grant select, delete on public.cart_items to authenticated;
grant select on public.orders, public.order_items, public.interest_alerts to authenticated;
grant update (admin_notes, courier_name, courier_phone) on public.orders to authenticated;

-- Réservé aux admins (filtré par RLS)
grant select on public.payment_locks, public.stock_movements, public.admin_logs to authenticated;
grant select, insert, update, delete on public.deposit_accounts to authenticated;

-- Fonctions appelables
grant execute on function public.variant_availability(uuid[]) to anon, authenticated;
-- utilisées dans les règles RLS : elles doivent rester exécutables par tous les rôles
grant execute on function public.is_admin(), public.is_super_admin() to anon, authenticated;
grant execute on function
  public.add_to_cart(uuid, integer),
  public.set_cart_quantity(uuid, integer),
  public.get_my_cart(),
  public.mark_alerts_seen(),
  public.create_order(jsonb, public.payment_choice, public.delivery_mode, text, text, text, boolean),
  public.pay_now(uuid),
  public.get_payment_details(uuid),
  public.submit_payment_proof(uuid, text),
  public.admin_attach_proof(uuid, text),
  public.validate_payment(uuid),
  public.reject_payment(uuid, text),
  public.set_order_status(uuid, public.order_status),
  public.record_shop_sale(uuid, integer, text),
  public.adjust_stock(uuid, integer, public.stock_movement_type, text)
to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
alter table public.cart_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payment_locks enable row level security;
alter table public.stock_movements enable row level security;
alter table public.interest_alerts enable row level security;
alter table public.deposit_accounts enable row level security;
alter table public.settings enable row level security;
alter table public.admin_logs enable row level security;

-- Profils
create policy "profil : lecture du sien ou admin" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy "profil : modification du sien" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Catalogue
create policy "portants : lecture" on public.categories
  for select to anon, authenticated
  using (is_active or (select public.is_admin()));
create policy "portants : gestion admin" on public.categories
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "pièces : lecture des publiées" on public.products
  for select to anon, authenticated
  using (status = 'publiee' or (select public.is_admin()));
create policy "pièces : gestion admin" on public.products
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "exemplaires : lecture" on public.product_variants
  for select to anon, authenticated
  using (
    exists (select 1 from public.products p where p.id = product_id and p.status = 'publiee')
    or (select public.is_admin())
  );
create policy "exemplaires : gestion admin" on public.product_variants
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "photos : lecture" on public.product_images
  for select to anon, authenticated
  using (
    exists (select 1 from public.products p where p.id = product_id and p.status = 'publiee')
    or (select public.is_admin())
  );
create policy "photos : gestion admin" on public.product_images
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- Panier : lecture et retrait de ses lignes ; l'ajout passe par add_to_cart
create policy "panier : lecture du sien" on public.cart_items
  for select to authenticated
  using (user_id = (select auth.uid()));
create policy "panier : retrait de ses lignes" on public.cart_items
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- Commandes
create policy "commandes : les siennes ou admin" on public.orders
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "commandes : notes et coursier par admin" on public.orders
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "lignes de commande : celles de ses commandes ou admin" on public.order_items
  for select to authenticated
  using (
    exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid()))
    or (select public.is_admin())
  );

-- Verrous, mouvements, journal : admins seulement
create policy "verrous : admin" on public.payment_locks
  for select to authenticated
  using ((select public.is_admin()));
create policy "mouvements de stock : admin" on public.stock_movements
  for select to authenticated
  using ((select public.is_admin()));
create policy "journal : super admin" on public.admin_logs
  for select to authenticated
  using ((select public.is_super_admin()));

-- Alertes : les siennes
create policy "alertes : les siennes" on public.interest_alerts
  for select to authenticated
  using (recipient_id = (select auth.uid()) or (select public.is_admin()));

-- Numéros de dépôt : jamais en lecture directe pour les clients (voir get_payment_details)
create policy "numéros de dépôt : lecture admin" on public.deposit_accounts
  for select to authenticated
  using ((select public.is_admin()));
create policy "numéros de dépôt : gestion super admin" on public.deposit_accounts
  for all to authenticated
  using ((select public.is_super_admin()))
  with check ((select public.is_super_admin()));

-- Paramètres
create policy "paramètres : lecture des publics" on public.settings
  for select to anon, authenticated
  using (is_public or (select public.is_admin()));
create policy "paramètres : gestion super admin" on public.settings
  for all to authenticated
  using ((select public.is_super_admin()))
  with check ((select public.is_super_admin()));
