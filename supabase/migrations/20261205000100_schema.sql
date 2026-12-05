-- Lapoopyy Store : tables, types et déclencheurs de base.
-- Les règles métier (verrou de paiement, stock, panier) sont dans 20261205000200_business.sql.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('client', 'admin', 'super_admin');
create type public.product_status as enum ('brouillon', 'publiee', 'archivee');
create type public.audience as enum ('fille', 'garcon', 'mixte');
create type public.order_status as enum (
  'a_contacter',          -- commande sans capture : l'équipe contacte le client
  'paiement_a_verifier',  -- capture envoyée, en attente de l'admin
  'payee',                -- capture validée, stock déduit
  'prete',                -- pièces prêtes (retrait ou coursier)
  'en_livraison',         -- confiées au coursier partenaire
  'terminee',             -- retirées ou livrées
  'plus_disponible',      -- un exemplaire a été vendu à un autre client
  'annulee'               -- annulée par un admin
);
create type public.payment_choice as enum ('maintenant', 'etre_contacte');
create type public.delivery_mode as enum ('retrait', 'coursier');
create type public.stock_movement_type as enum ('vente_en_ligne', 'vente_boutique', 'ajout', 'correction');
create type public.image_kind as enum ('vue_360', 'detail');
create type public.lock_status as enum ('active', 'consommee', 'liberee');

-- ---------------------------------------------------------------------------
-- Utilitaire : updated_at automatique
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profils (un par compte Supabase Auth)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  whatsapp_phone text not null default '',
  whatsapp_opt_in boolean not null default false,
  email text,
  delivery_area text,
  role public.user_role not null default 'client',
  is_active boolean not null default true,
  must_change_password boolean not null default false,
  temp_password_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Le profil est créé à l'inscription. Le rôle n'est jamais lu dans les
-- métadonnées envoyées par le navigateur : tout nouveau compte est client.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, whatsapp_phone, whatsapp_opt_in, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'whatsapp_phone', ''),
    coalesce((new.raw_user_meta_data ->> 'whatsapp_opt_in')::boolean, false),
    new.email
  );
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Catalogue
-- ---------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  position integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories (id) on delete set null,
  name text not null,
  slug text not null unique,
  description text not null default '',
  price integer not null check (price >= 0),                       -- FCFA
  compare_at_price integer check (compare_at_price is null or compare_at_price >= 0),
  brand text,
  audience public.audience not null default 'mixte',
  hanger_image_path text,                                          -- photo sur cintre détourée
  rail_position integer not null default 0,
  status public.product_status not null default 'brouillon',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_category_idx on public.products (category_id);
create index products_status_idx on public.products (status);
create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

-- Un exemplaire = une taille d'une pièce, avec sa quantité en stock.
create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  reference text not null unique,                                  -- étiquette QR
  age_range text,                                                  -- ex. « 3-6 mois », « 4 ans »
  size text,                                                       -- ex. « 4 ans », « pointure 28 »
  measurements text,                                               -- ex. « Longueur 45 cm · Poitrine 30 cm »
  stock_qty integer not null default 1 check (stock_qty >= 0),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index product_variants_product_idx on public.product_variants (product_id);
create trigger product_variants_updated_at before update on public.product_variants
  for each row execute function public.set_updated_at();

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  kind public.image_kind not null,
  path text not null,
  angle integer check (angle is null or (angle >= 0 and angle < 360)),
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id, kind, position);

-- ---------------------------------------------------------------------------
-- Panier (un panier par client : une ligne par exemplaire)
-- ---------------------------------------------------------------------------
create table public.cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  variant_id uuid not null references public.product_variants (id) on delete cascade,
  quantity integer not null default 1 check (quantity > 0),
  added_at timestamptz not null default now(),
  unique (user_id, variant_id)
);
create index cart_items_variant_idx on public.cart_items (variant_id);

-- ---------------------------------------------------------------------------
-- Commandes
-- ---------------------------------------------------------------------------
create sequence public.order_number_seq start 1001;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default ('LPS-' || nextval('public.order_number_seq')::text),
  user_id uuid not null references public.profiles (id) on delete restrict,
  status public.order_status not null default 'a_contacter',
  payment_choice public.payment_choice not null,
  total integer not null check (total >= 0),                       -- pièces seulement, FCFA
  delivery_mode public.delivery_mode not null,
  delivery_area text,
  contact_name text not null,
  contact_phone text not null,
  courier_name text,
  courier_phone text,
  payment_proof_path text,
  proof_uploaded_at timestamptz,
  proof_uploaded_by uuid references public.profiles (id) on delete set null,
  verified_by uuid references public.profiles (id) on delete set null,
  verified_at timestamptz,
  rejection_note text,
  admin_notes text,
  terms_accepted_at timestamptz not null,                          -- « aucun retour ni remboursement »
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (status, created_at);
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

-- « Payée » est impossible sans capture, quel que soit le chemin d'écriture.
create or replace function public.orders_guard_paid()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'payee' and new.payment_proof_path is null then
    raise exception 'PAYEE_SANS_CAPTURE' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger orders_guard_paid before insert or update on public.orders
  for each row execute function public.orders_guard_paid();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  variant_id uuid references public.product_variants (id) on delete set null,
  product_id uuid references public.products (id) on delete set null,
  product_name text not null,                                      -- copie au moment de la commande
  reference text not null,
  size text,
  unit_price integer not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0)
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_variant_idx on public.order_items (variant_id);

-- Verrou de paiement : garantit qu'un exemplaire ne reçoit jamais deux paiements.
-- Actif tant que status = 'active' et (expires_at est nul ou dans le futur) ;
-- expires_at devient nul quand la capture arrive : le verrou tient jusqu'à la décision de l'admin.
create table public.payment_locks (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  variant_id uuid not null references public.product_variants (id) on delete cascade,
  quantity integer not null check (quantity > 0),
  status public.lock_status not null default 'active',
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  released_at timestamptz
);
create index payment_locks_active_idx on public.payment_locks (variant_id) where status = 'active';
create index payment_locks_order_idx on public.payment_locks (order_id);

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.product_variants (id) on delete cascade,
  type public.stock_movement_type not null,
  quantity integer not null,                                       -- négatif pour une sortie
  order_id uuid references public.orders (id) on delete set null,
  actor_id uuid references public.profiles (id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);
create index stock_movements_variant_idx on public.stock_movements (variant_id, created_at desc);

-- Alerte « une autre personne veut cette pièce » (site en V1, WhatsApp en V2)
create table public.interest_alerts (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  variant_id uuid not null references public.product_variants (id) on delete cascade,
  triggered_by uuid references public.profiles (id) on delete set null,
  seen_at timestamptz,
  whatsapp_status text,                                            -- V2
  whatsapp_sent_at timestamptz,                                    -- V2
  created_at timestamptz not null default now()
);
create index interest_alerts_recipient_idx on public.interest_alerts (recipient_id, seen_at);

-- ---------------------------------------------------------------------------
-- Paramètres, numéros de dépôt, journal
-- ---------------------------------------------------------------------------
create table public.deposit_accounts (
  id uuid primary key default gen_random_uuid(),
  operator text not null,                                          -- ex. MTN MoMo, Moov Money
  number text not null,
  holder_name text not null,
  is_active boolean not null default true,
  position integer not null default 0
);

create table public.settings (
  key text primary key,
  value jsonb not null,
  is_public boolean not null default false,                        -- lisible par les visiteurs
  updated_at timestamptz not null default now()
);

create table public.admin_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  target_type text,
  target_id text,
  data jsonb,
  created_at timestamptz not null default now()
);
create index admin_logs_created_idx on public.admin_logs (created_at desc);
