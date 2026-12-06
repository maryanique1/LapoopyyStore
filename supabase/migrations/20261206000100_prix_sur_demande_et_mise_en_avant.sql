-- Prix sur demande et articles mis en avant.
--
-- price_on_request : le site affiche « Contactez-nous » à la place du prix (chaussures et accessoires,
--   par exemple). Un tel article ne se met pas au panier et ne se commande pas en ligne : tout passe par WhatsApp.
-- featured : l'article passe en tête du catalogue (articles avec une belle photo du fournisseur, par exemple).
alter table public.products
  add column if not exists price_on_request boolean not null default false,
  add column if not exists featured boolean not null default false;

create index if not exists products_featured_idx on public.products (featured, created_at desc) where status = 'publiee';

-- Refus, quel que soit le chemin d'écriture (panier, commande), d'un article à prix sur demande.
create or replace function public.guard_price_on_request()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_name text;
begin
  if new.variant_id is null then
    return new;
  end if;
  select p.name into v_name
  from public.product_variants v
  join public.products p on p.id = v.product_id
  where v.id = new.variant_id and p.price_on_request;
  if found then
    raise exception 'PRIX_SUR_DEMANDE' using errcode = 'P0001', detail = v_name;
  end if;
  return new;
end;
$$;

drop trigger if exists cart_items_guard_price_on_request on public.cart_items;
create trigger cart_items_guard_price_on_request before insert or update of variant_id on public.cart_items
  for each row execute function public.guard_price_on_request();

drop trigger if exists order_items_guard_price_on_request on public.order_items;
create trigger order_items_guard_price_on_request before insert on public.order_items
  for each row execute function public.guard_price_on_request();
