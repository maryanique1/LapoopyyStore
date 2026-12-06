-- Panier : un article passé en « prix sur demande » après avoir été mis au panier n'est plus commandable,
-- et la quantité d'une ligne est plafonnée aux exemplaires libres (comme à l'ajout), pas au stock.

-- État des lignes : disponible, bloquee (paiement d'un autre client en cours ou en vérification),
-- plus_disponible, sur_demande (prix à demander sur WhatsApp : pas de commande en ligne).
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
           when p.price_on_request then 'sur_demande'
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

-- Quantité d'une ligne : au plus les exemplaires libres (stock moins les paiements en cours), au moins 1.
create or replace function public.set_cart_quantity(p_variant uuid, p_quantity integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public._require_user();
  v_free integer;
begin
  if p_quantity is null or p_quantity < 1 then
    delete from public.cart_items where user_id = v_user and variant_id = p_variant;
    return;
  end if;
  select v.stock_qty - public.locked_qty(v.id) into v_free from public.product_variants v where v.id = p_variant;
  update public.cart_items
  set quantity = least(p_quantity, greatest(coalesce(v_free, 0), 1))
  where user_id = v_user and variant_id = p_variant;
end;
$$;
