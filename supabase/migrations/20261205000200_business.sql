-- Lapoopyy Store : règles métier, toutes atomiques côté base.
--
-- Principes (cahier des charges, 3.3 et 3.4) :
-- * le panier et la commande ne réservent rien : le premier qui paie prend l'exemplaire ;
-- * « Payer maintenant » pose un verrou de paiement : un exemplaire ne reçoit jamais deux paiements ;
-- * quand plus aucun exemplaire n'est libre, la pièce est bloquée pour les autres clients
--   (ni panier, ni commande) jusqu'à ce que l'admin confirme ou infirme le paiement ;
-- * quand le dernier exemplaire est vendu, il disparaît des paniers et les commandes ouvertes
--   qui le visaient passent en « Plus disponible ».
--
-- Les erreurs métier sont levées avec un code court (ex. BLOQUEE) que l'application traduit.

-- ---------------------------------------------------------------------------
-- Rôles et utilitaires
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'super_admin') and is_active
  );
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'super_admin' and is_active
  );
$$;

create or replace function public._require_user()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'NON_CONNECTE' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.profiles where id = v_user and is_active) then
    raise exception 'COMPTE_DESACTIVE' using errcode = 'P0001';
  end if;
  return v_user;
end;
$$;

create or replace function public._require_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'RESERVE_ADMIN' using errcode = 'P0001';
  end if;
  return auth.uid();
end;
$$;

create or replace function public.setting_int(p_key text, p_default integer)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select (value #>> '{}')::integer from public.settings where key = p_key), p_default);
$$;

create or replace function public._log_admin(p_action text, p_target_type text, p_target_id text, p_data jsonb default null)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.admin_logs (actor_id, action, target_type, target_id, data)
  values (auth.uid(), p_action, p_target_type, p_target_id, p_data);
$$;

-- ---------------------------------------------------------------------------
-- Disponibilité
-- ---------------------------------------------------------------------------
-- Quantité verrouillée par des paiements en cours (hors commande p_exclude_order).
create or replace function public.locked_qty(p_variant uuid, p_exclude_order uuid default null)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(l.quantity), 0)::integer
  from public.payment_locks l
  where l.variant_id = p_variant
    and l.status = 'active'
    and (l.expires_at is null or l.expires_at > now())
    and (p_exclude_order is null or l.order_id <> p_exclude_order);
$$;

-- Pour la boutique : stock, quantité libre, et pièce bloquée (paiement en cours ou en vérification).
create or replace function public.variant_availability(p_variant_ids uuid[])
returns table (variant_id uuid, stock_qty integer, available_qty integer, is_blocked boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select v.id,
         v.stock_qty,
         greatest(v.stock_qty - public.locked_qty(v.id), 0),
         v.stock_qty > 0 and v.stock_qty - public.locked_qty(v.id) <= 0
  from public.product_variants v
  join public.products p on p.id = v.product_id
  where v.id = any (p_variant_ids)
    and (p.status = 'publiee' or public.is_admin());
$$;

-- Après une baisse de stock : nettoie les paniers et les commandes ouvertes devenues impossibles.
create or replace function public._after_stock_change(p_variant uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_stock integer;
begin
  select stock_qty into v_stock from public.product_variants where id = p_variant;
  if v_stock is null then
    return;
  end if;

  if v_stock = 0 then
    delete from public.cart_items where variant_id = p_variant;
  else
    update public.cart_items set quantity = v_stock where variant_id = p_variant and quantity > v_stock;
  end if;

  with impossible as (
    update public.orders o
    set status = 'plus_disponible'
    where o.status = 'a_contacter'
      and exists (
        select 1 from public.order_items i
        where i.order_id = o.id and i.variant_id = p_variant and i.quantity > v_stock
      )
    returning o.id
  )
  update public.payment_locks l
  set status = 'liberee', released_at = now()
  where l.status = 'active' and l.order_id in (select id from impossible);
end;
$$;

-- ---------------------------------------------------------------------------
-- Verrou de paiement
-- ---------------------------------------------------------------------------
-- Pose (ou renvoie) le verrou de la commande. Renvoie son échéance ; nulle si le verrou tient
-- jusqu'à la décision de l'admin. Les exemplaires sont verrouillés ligne à ligne (FOR UPDATE),
-- toujours dans le même ordre, pour que deux clients ne puissent jamais verrouiller le même.
create or replace function public._take_lock(p_order uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_minutes integer := public.setting_int('payment_lock_minutes', 15);
  v_expires timestamptz;
  v_stock integer;
  v_name text;
  r record;
begin
  update public.payment_locks
  set status = 'liberee', released_at = now()
  where order_id = p_order and status = 'active' and expires_at is not null and expires_at <= now();

  if exists (select 1 from public.payment_locks where order_id = p_order and status = 'active') then
    select min(expires_at) into v_expires
    from public.payment_locks where order_id = p_order and status = 'active';
    return v_expires;
  end if;

  if exists (select 1 from public.order_items where order_id = p_order and variant_id is null) then
    raise exception 'PLUS_DISPONIBLE' using errcode = 'P0001';
  end if;

  v_expires := now() + make_interval(mins => v_minutes);

  for r in
    select i.variant_id, sum(i.quantity)::integer as qty, min(i.product_name) as name
    from public.order_items i
    where i.order_id = p_order
    group by i.variant_id
    order by i.variant_id
  loop
    select stock_qty into v_stock from public.product_variants where id = r.variant_id for update;
    v_name := r.name;
    if v_stock is null or v_stock < r.qty then
      raise exception 'PLUS_DISPONIBLE' using errcode = 'P0001', detail = v_name;
    end if;
    if v_stock - public.locked_qty(r.variant_id, p_order) < r.qty then
      raise exception 'BLOQUEE' using errcode = 'P0001', detail = v_name;
    end if;
    insert into public.payment_locks (order_id, variant_id, quantity, expires_at)
    values (p_order, r.variant_id, r.qty, v_expires);
  end loop;

  return v_expires;
end;
$$;

create or replace function public.release_expired_locks()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.payment_locks
  set status = 'liberee', released_at = now()
  where status = 'active' and expires_at is not null and expires_at <= now();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- Panier
-- ---------------------------------------------------------------------------
create or replace function public.add_to_cart(p_variant uuid, p_quantity integer default 1)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public._require_user();
  v_stock integer;
  v_status public.product_status;
  v_available integer;
  v_interested integer;
begin
  if p_quantity is null or p_quantity < 1 then
    raise exception 'QUANTITE_INVALIDE' using errcode = 'P0001';
  end if;

  select v.stock_qty, p.status into v_stock, v_status
  from public.product_variants v
  join public.products p on p.id = v.product_id
  where v.id = p_variant;

  if not found or v_status <> 'publiee' then
    raise exception 'PIECE_INTROUVABLE' using errcode = 'P0001';
  end if;
  if v_stock = 0 then
    raise exception 'PLUS_DISPONIBLE' using errcode = 'P0001';
  end if;

  v_available := v_stock - public.locked_qty(p_variant);
  if v_available <= 0 then
    raise exception 'BLOQUEE' using errcode = 'P0001';
  end if;

  insert into public.cart_items (user_id, variant_id, quantity)
  values (v_user, p_variant, least(p_quantity, v_available))
  on conflict (user_id, variant_id)
  do update set quantity = least(public.cart_items.quantity + excluded.quantity, v_available);

  -- Alerte : plus de clients intéressés que d'exemplaires libres.
  -- Intéressés = pièce au panier, ou dans une commande non payée.
  select count(*) into v_interested
  from (
    select c.user_id from public.cart_items c where c.variant_id = p_variant
    union
    select o.user_id
    from public.orders o
    join public.order_items i on i.order_id = o.id
    where i.variant_id = p_variant and o.status = 'a_contacter'
  ) s;

  if v_interested > v_available then
    insert into public.interest_alerts (recipient_id, variant_id, triggered_by)
    select s.user_id, p_variant, v_user
    from (
      select c.user_id from public.cart_items c where c.variant_id = p_variant
      union
      select o.user_id
      from public.orders o
      join public.order_items i on i.order_id = o.id
      where i.variant_id = p_variant and o.status = 'a_contacter'
    ) s
    where s.user_id <> v_user
      and not exists (
        select 1 from public.interest_alerts a
        where a.recipient_id = s.user_id
          and a.variant_id = p_variant
          and (a.seen_at is null or a.created_at > now() - interval '24 hours')
      );
  end if;
end;
$$;

create or replace function public.set_cart_quantity(p_variant uuid, p_quantity integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public._require_user();
  v_stock integer;
begin
  if p_quantity is null or p_quantity < 1 then
    delete from public.cart_items where user_id = v_user and variant_id = p_variant;
    return;
  end if;
  select stock_qty into v_stock from public.product_variants where id = p_variant;
  update public.cart_items
  set quantity = least(p_quantity, greatest(coalesce(v_stock, 0), 1))
  where user_id = v_user and variant_id = p_variant;
end;
$$;

-- Le panier du client connecté, avec l'état de chaque ligne :
-- disponible, bloquee (paiement d'un autre client en cours ou en vérification), plus_disponible.
create or replace function public.get_my_cart()
returns table (
  variant_id uuid,
  product_id uuid,
  product_name text,
  product_slug text,
  hanger_image_path text,
  reference text,
  size text,
  age_range text,
  unit_price integer,
  quantity integer,
  stock_qty integer,
  available_qty integer,
  state text,
  has_alert boolean,
  added_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.variant_id,
         p.id,
         p.name,
         p.slug,
         p.hanger_image_path,
         v.reference,
         v.size,
         v.age_range,
         p.price,
         c.quantity,
         v.stock_qty,
         greatest(v.stock_qty - public.locked_qty(v.id), 0),
         case
           when v.stock_qty = 0 or p.status <> 'publiee' then 'plus_disponible'
           when v.stock_qty - public.locked_qty(v.id) <= 0 then 'bloquee'
           else 'disponible'
         end,
         exists (
           select 1 from public.interest_alerts a
           where a.recipient_id = c.user_id and a.variant_id = c.variant_id and a.seen_at is null
         ),
         c.added_at
  from public.cart_items c
  join public.product_variants v on v.id = c.variant_id
  join public.products p on p.id = v.product_id
  where c.user_id = auth.uid()
  order by c.added_at desc;
$$;

create or replace function public.mark_alerts_seen()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.interest_alerts set seen_at = now()
  where recipient_id = auth.uid() and seen_at is null;
$$;

-- ---------------------------------------------------------------------------
-- Commande
-- ---------------------------------------------------------------------------
-- p_items : [{"variant_id": "...", "quantity": 1}, ...]
-- Renvoie {"order_id", "number", "lock_expires_at"} ; lock_expires_at est rempli si « Payer maintenant ».
create or replace function public.create_order(
  p_items jsonb,
  p_payment_choice public.payment_choice,
  p_delivery_mode public.delivery_mode,
  p_delivery_area text,
  p_contact_name text,
  p_contact_phone text,
  p_accept_terms boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public._require_user();
  v_order uuid;
  v_number text;
  v_total integer := 0;
  v_expires timestamptz;
  v_stock integer;
  v_status public.product_status;
  v_ref text;
  v_size text;
  v_product uuid;
  v_name text;
  v_price integer;
  r record;
begin
  if not coalesce(p_accept_terms, false) then
    raise exception 'CONDITIONS_NON_ACCEPTEES' using errcode = 'P0001';
  end if;
  if coalesce(trim(p_contact_name), '') = '' or coalesce(trim(p_contact_phone), '') = '' then
    raise exception 'COORDONNEES_MANQUANTES' using errcode = 'P0001';
  end if;
  if p_delivery_mode = 'coursier' and coalesce(trim(p_delivery_area), '') = '' then
    raise exception 'ADRESSE_MANQUANTE' using errcode = 'P0001';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'PANIER_VIDE' using errcode = 'P0001';
  end if;

  insert into public.orders (
    user_id, payment_choice, total, delivery_mode, delivery_area,
    contact_name, contact_phone, terms_accepted_at
  )
  values (
    v_user, p_payment_choice, 0, p_delivery_mode, nullif(trim(p_delivery_area), ''),
    trim(p_contact_name), trim(p_contact_phone), now()
  )
  returning id, number into v_order, v_number;

  for r in
    select x.variant_id, sum(x.quantity)::integer as qty
    from jsonb_to_recordset(p_items) as x (variant_id uuid, quantity integer)
    group by x.variant_id
    order by x.variant_id
  loop
    select v.stock_qty, v.reference, v.size, p.id, p.name, p.price, p.status
      into v_stock, v_ref, v_size, v_product, v_name, v_price, v_status
    from public.product_variants v
    join public.products p on p.id = v.product_id
    where v.id = r.variant_id
    for update of v;

    if not found or v_status <> 'publiee' then
      raise exception 'PIECE_INTROUVABLE' using errcode = 'P0001';
    end if;
    if r.qty is null or r.qty < 1 then
      raise exception 'QUANTITE_INVALIDE' using errcode = 'P0001', detail = v_name;
    end if;
    if v_stock < r.qty then
      raise exception 'PLUS_DISPONIBLE' using errcode = 'P0001', detail = v_name;
    end if;
    if v_stock - public.locked_qty(r.variant_id) < r.qty then
      raise exception 'BLOQUEE' using errcode = 'P0001', detail = v_name;
    end if;

    insert into public.order_items (order_id, variant_id, product_id, product_name, reference, size, unit_price, quantity)
    values (v_order, r.variant_id, v_product, v_name, v_ref, v_size, v_price, r.qty);
    v_total := v_total + v_price * r.qty;
  end loop;

  update public.orders set total = v_total where id = v_order;

  delete from public.cart_items
  where user_id = v_user
    and variant_id in (select x.variant_id from jsonb_to_recordset(p_items) as x (variant_id uuid));

  if p_payment_choice = 'maintenant' then
    v_expires := public._take_lock(v_order);
  end if;

  return jsonb_build_object('order_id', v_order, 'number', v_number, 'lock_expires_at', v_expires);
end;
$$;

-- « Payer maintenant » depuis « Mes commandes » : pose le verrou. Renvoie son échéance.
create or replace function public.pay_now(p_order uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public._require_user();
  v_owner uuid;
  v_status public.order_status;
begin
  select user_id, status into v_owner, v_status from public.orders where id = p_order for update;
  if not found or v_owner <> v_user then
    raise exception 'COMMANDE_INTROUVABLE' using errcode = 'P0001';
  end if;
  if v_status <> 'a_contacter' then
    raise exception 'STATUT_INCOMPATIBLE' using errcode = 'P0001';
  end if;
  return public._take_lock(p_order);
end;
$$;

-- Numéros de dépôt et montant : visibles seulement par le détenteur d'un verrou actif (ou un admin).
create or replace function public.get_payment_details(p_order uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
  v_total integer;
  v_number text;
  v_expires timestamptz;
begin
  select user_id, total, number into v_owner, v_total, v_number from public.orders where id = p_order;
  if not found or (v_owner <> auth.uid() and not public.is_admin()) then
    raise exception 'COMMANDE_INTROUVABLE' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from public.payment_locks
    where order_id = p_order and status = 'active' and (expires_at is null or expires_at > now())
  ) then
    raise exception 'VERROU_EXPIRE' using errcode = 'P0001';
  end if;
  select min(expires_at) into v_expires
  from public.payment_locks where order_id = p_order and status = 'active';

  return jsonb_build_object(
    'number', v_number,
    'amount', v_total,
    'lock_expires_at', v_expires,
    'accounts', coalesce((
      select jsonb_agg(jsonb_build_object('operator', operator, 'number', number, 'holder_name', holder_name) order by position)
      from public.deposit_accounts where is_active
    ), '[]'::jsonb)
  );
end;
$$;

-- Le client envoie sa capture. Si le verrou a expiré entre-temps, il est repris quand
-- l'exemplaire est encore libre ; sinon BLOQUEE. Avec la capture, le verrou tient jusqu'à l'admin.
create or replace function public.submit_payment_proof(p_order uuid, p_path text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public._require_user();
  v_owner uuid;
  v_status public.order_status;
begin
  select user_id, status into v_owner, v_status from public.orders where id = p_order for update;
  if not found or v_owner <> v_user then
    raise exception 'COMMANDE_INTROUVABLE' using errcode = 'P0001';
  end if;
  if split_part(coalesce(p_path, ''), '/', 1) <> v_user::text then
    raise exception 'CHEMIN_INVALIDE' using errcode = 'P0001';
  end if;

  if v_status = 'paiement_a_verifier' then
    update public.orders
    set payment_proof_path = p_path, proof_uploaded_at = now(), proof_uploaded_by = v_user
    where id = p_order;
    return;
  end if;
  if v_status <> 'a_contacter' then
    raise exception 'STATUT_INCOMPATIBLE' using errcode = 'P0001';
  end if;

  perform public._take_lock(p_order);
  update public.payment_locks set expires_at = null where order_id = p_order and status = 'active';
  update public.orders
  set status = 'paiement_a_verifier', payment_proof_path = p_path, proof_uploaded_at = now(),
      proof_uploaded_by = v_user, rejection_note = null
  where id = p_order;
end;
$$;

-- ---------------------------------------------------------------------------
-- Administration des commandes
-- ---------------------------------------------------------------------------
-- Un admin joint une capture reçue sur WhatsApp.
create or replace function public.admin_attach_proof(p_order uuid, p_path text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_admin();
  v_status public.order_status;
begin
  select status into v_status from public.orders where id = p_order for update;
  if not found then
    raise exception 'COMMANDE_INTROUVABLE' using errcode = 'P0001';
  end if;
  if split_part(coalesce(p_path, ''), '/', 1) <> 'admin' then
    raise exception 'CHEMIN_INVALIDE' using errcode = 'P0001';
  end if;
  if v_status not in ('a_contacter', 'paiement_a_verifier') then
    raise exception 'STATUT_INCOMPATIBLE' using errcode = 'P0001';
  end if;

  perform public._take_lock(p_order);
  update public.payment_locks set expires_at = null where order_id = p_order and status = 'active';
  update public.orders
  set status = 'paiement_a_verifier', payment_proof_path = p_path, proof_uploaded_at = now(),
      proof_uploaded_by = v_admin, rejection_note = null
  where id = p_order;
  perform public._log_admin('capture_jointe', 'order', p_order::text, null);
end;
$$;

-- Confirme le paiement : stock déduit, verrou consommé, commande « Payée », dans la même transaction.
create or replace function public.validate_payment(p_order uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_admin();
  v_status public.order_status;
  v_proof text;
  v_number text;
  v_stock integer;
  v_held integer;
  r record;
begin
  select status, payment_proof_path, number into v_status, v_proof, v_number
  from public.orders where id = p_order for update;
  if not found then
    raise exception 'COMMANDE_INTROUVABLE' using errcode = 'P0001';
  end if;
  if v_status <> 'paiement_a_verifier' or v_proof is null then
    raise exception 'STATUT_INCOMPATIBLE' using errcode = 'P0001';
  end if;

  for r in
    select i.variant_id, sum(i.quantity)::integer as qty, min(i.product_name) as name
    from public.order_items i
    where i.order_id = p_order and i.variant_id is not null
    group by i.variant_id
    order by i.variant_id
  loop
    select stock_qty into v_stock from public.product_variants where id = r.variant_id for update;
    select coalesce(sum(quantity), 0) into v_held
    from public.payment_locks
    where order_id = p_order and variant_id = r.variant_id and status = 'active'
      and (expires_at is null or expires_at > now());

    if v_stock < r.qty then
      raise exception 'PLUS_DISPONIBLE' using errcode = 'P0001', detail = r.name;
    end if;
    if v_held < r.qty and v_stock - public.locked_qty(r.variant_id, p_order) < r.qty then
      raise exception 'BLOQUEE' using errcode = 'P0001', detail = r.name;
    end if;

    update public.product_variants set stock_qty = stock_qty - r.qty where id = r.variant_id;
    insert into public.stock_movements (variant_id, type, quantity, order_id, actor_id)
    values (r.variant_id, 'vente_en_ligne', -r.qty, p_order, v_admin);
  end loop;

  update public.payment_locks set status = 'consommee', released_at = now()
  where order_id = p_order and status = 'active';
  update public.orders set status = 'payee', verified_by = v_admin, verified_at = now()
  where id = p_order;

  for r in select distinct variant_id from public.order_items where order_id = p_order and variant_id is not null loop
    perform public._after_stock_change(r.variant_id);
  end loop;

  perform public._log_admin('paiement_valide', 'order', p_order::text, jsonb_build_object('number', v_number));
end;
$$;

-- Infirme le paiement : le verrou tombe, la pièce se débloque dans les paniers.
create or replace function public.reject_payment(p_order uuid, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_admin();
  v_status public.order_status;
  v_number text;
begin
  select status, number into v_status, v_number from public.orders where id = p_order for update;
  if not found then
    raise exception 'COMMANDE_INTROUVABLE' using errcode = 'P0001';
  end if;
  if v_status <> 'paiement_a_verifier' then
    raise exception 'STATUT_INCOMPATIBLE' using errcode = 'P0001';
  end if;

  update public.payment_locks set status = 'liberee', released_at = now()
  where order_id = p_order and status = 'active';
  update public.orders set status = 'a_contacter', rejection_note = nullif(trim(p_note), '')
  where id = p_order;

  perform public._log_admin('paiement_infirme', 'order', p_order::text,
    jsonb_build_object('number', v_number, 'note', p_note));
end;
$$;

-- Suivi après paiement, et annulation. « Payée » ne s'obtient que par validate_payment.
create or replace function public.set_order_status(p_order uuid, p_status public.order_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_admin();
  v_current public.order_status;
  v_number text;
  v_allowed boolean;
begin
  select status, number into v_current, v_number from public.orders where id = p_order for update;
  if not found then
    raise exception 'COMMANDE_INTROUVABLE' using errcode = 'P0001';
  end if;

  v_allowed := case
    when p_status = 'prete' then v_current = 'payee'
    when p_status = 'en_livraison' then v_current in ('payee', 'prete')
    when p_status = 'terminee' then v_current in ('payee', 'prete', 'en_livraison')
    when p_status = 'annulee' then v_current in ('a_contacter', 'paiement_a_verifier', 'plus_disponible')
    else false
  end;
  if not v_allowed then
    raise exception 'TRANSITION_INTERDITE' using errcode = 'P0001';
  end if;

  if p_status = 'annulee' then
    update public.payment_locks set status = 'liberee', released_at = now()
    where order_id = p_order and status = 'active';
  end if;
  update public.orders set status = p_status where id = p_order;

  perform public._log_admin('statut_commande', 'order', p_order::text,
    jsonb_build_object('number', v_number, 'de', v_current, 'vers', p_status));
end;
$$;

-- ---------------------------------------------------------------------------
-- Stock
-- ---------------------------------------------------------------------------
-- Vente conclue en boutique : refusée si un paiement en ligne est en cours sur l'exemplaire.
create or replace function public.record_shop_sale(p_variant uuid, p_quantity integer default 1, p_note text default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_admin();
  v_stock integer;
begin
  if p_quantity is null or p_quantity < 1 then
    raise exception 'QUANTITE_INVALIDE' using errcode = 'P0001';
  end if;
  select stock_qty into v_stock from public.product_variants where id = p_variant for update;
  if not found then
    raise exception 'PIECE_INTROUVABLE' using errcode = 'P0001';
  end if;
  if v_stock < p_quantity then
    raise exception 'STOCK_INSUFFISANT' using errcode = 'P0001';
  end if;
  if v_stock - public.locked_qty(p_variant) < p_quantity then
    raise exception 'PAIEMENT_EN_COURS' using errcode = 'P0001';
  end if;

  update public.product_variants set stock_qty = stock_qty - p_quantity where id = p_variant;
  insert into public.stock_movements (variant_id, type, quantity, actor_id, note)
  values (p_variant, 'vente_boutique', -p_quantity, v_admin, p_note);
  perform public._after_stock_change(p_variant);
  perform public._log_admin('vente_boutique', 'variant', p_variant::text, jsonb_build_object('quantite', p_quantity));
  return v_stock - p_quantity;
end;
$$;

-- Entrée de marchandise (ajout) ou correction après comptage.
create or replace function public.adjust_stock(
  p_variant uuid,
  p_delta integer,
  p_type public.stock_movement_type,
  p_note text default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_admin();
  v_stock integer;
  v_new integer;
begin
  if p_type not in ('ajout', 'correction') or p_delta is null or p_delta = 0 then
    raise exception 'AJUSTEMENT_INVALIDE' using errcode = 'P0001';
  end if;
  if p_type = 'ajout' and p_delta < 0 then
    raise exception 'AJUSTEMENT_INVALIDE' using errcode = 'P0001';
  end if;
  select stock_qty into v_stock from public.product_variants where id = p_variant for update;
  if not found then
    raise exception 'PIECE_INTROUVABLE' using errcode = 'P0001';
  end if;
  v_new := v_stock + p_delta;
  if v_new < 0 then
    raise exception 'STOCK_INSUFFISANT' using errcode = 'P0001';
  end if;
  if v_new < public.locked_qty(p_variant) then
    raise exception 'PAIEMENT_EN_COURS' using errcode = 'P0001';
  end if;

  update public.product_variants set stock_qty = v_new where id = p_variant;
  insert into public.stock_movements (variant_id, type, quantity, actor_id, note)
  values (p_variant, p_type, p_delta, v_admin, p_note);
  perform public._after_stock_change(p_variant);
  perform public._log_admin('stock_ajuste', 'variant', p_variant::text,
    jsonb_build_object('type', p_type, 'delta', p_delta));
  return v_new;
end;
$$;

-- Stock initial d'un nouvel exemplaire : inscrit au journal des mouvements.
create or replace function public.log_initial_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.stock_qty > 0 then
    insert into public.stock_movements (variant_id, type, quantity, actor_id, note)
    values (new.id, 'ajout', new.stock_qty, auth.uid(), 'Stock initial');
  end if;
  return new;
end;
$$;
create trigger product_variants_initial_stock after insert on public.product_variants
  for each row execute function public.log_initial_stock();

-- ---------------------------------------------------------------------------
-- Paramètres par défaut
-- ---------------------------------------------------------------------------
insert into public.settings (key, value, is_public) values
  ('payment_lock_minutes', '15', true),
  ('whatsapp_number', '""', true),
  ('shop_address', '""', true),
  ('alert_text', to_jsonb('Une autre personne s''intéresse à {nom} ({taille}). Elle reviendra au premier qui paie : finalisez votre paiement.'::text), true)
on conflict (key) do nothing;
