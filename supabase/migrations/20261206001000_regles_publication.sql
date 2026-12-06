-- Règles de publication (audit n° 33). Un article en ligne garde toujours une catégorie, un prix (ou « prix sur
-- demande »), au moins une photo et au moins un exemplaire. Avant, elles n'étaient vérifiées qu'à la mise en ligne,
-- par le site : on pouvait ensuite retirer la dernière photo ou supprimer le dernier exemplaire.
-- À la mise en ligne, il faut en plus un exemplaire en stock (ensuite, un article épuisé reste en ligne).
-- La description est conseillée, pas exigée : l'inventaire importé n'en a pas.
-- Vérifiées en fin de transaction : une opération en plusieurs étapes est jugée sur son résultat.
-- Un article créé directement « en ligne » (scripts d'import) n'est vérifié qu'à sa première modification.

create or replace function public._publication_missing(p_product uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select array_remove(array[
    case when p.category_id is null then 'categorie' end,
    case when not (p.price > 0 or p.price_on_request) then 'prix' end,
    case when p.hanger_image_path is null
          and not exists (select 1 from public.product_images i where i.product_id = p.id) then 'photo' end,
    case when not exists (select 1 from public.product_variants v
                           where v.product_id = p.id and v.deleted_at is null) then 'exemplaire' end
  ], null)
  from public.products p
  where p.id = p_product and p.status = 'publiee';
$$;

create or replace function public._check_publication()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_products uuid[];
  v_product uuid;
  v_missing text[];
begin
  if tg_table_name = 'products' then
    v_products := array[new.id];
  elsif tg_op = 'DELETE' then
    v_products := array[old.product_id];
  else
    v_products := array_remove(array[old.product_id, new.product_id], null);
  end if;

  foreach v_product in array v_products loop
    v_missing := coalesce(public._publication_missing(v_product), '{}');
    -- Mise en ligne : au moins un exemplaire en stock. (Deux « if » : les exemplaires et les photos n'ont pas de statut.)
    if tg_table_name = 'products' then
      if new.status = 'publiee' and old.status is distinct from 'publiee'
         and not exists (select 1 from public.product_variants v
                          where v.product_id = v_product and v.deleted_at is null and v.stock_qty > 0) then
        v_missing := array_append(v_missing, 'stock');
      end if;
    end if;
    if cardinality(v_missing) > 0 then
      raise exception 'PUBLICATION_INCOMPLETE:%', array_to_string(v_missing, ',') using errcode = 'P0001';
    end if;
  end loop;
  return null;
end;
$$;

create constraint trigger products_publication
  after update of status, category_id, price, price_on_request, hanger_image_path on public.products
  deferrable initially deferred
  for each row execute function public._check_publication();
create constraint trigger product_images_publication
  after update of product_id or delete on public.product_images
  deferrable initially deferred
  for each row execute function public._check_publication();
create constraint trigger product_variants_publication
  after update of product_id, deleted_at or delete on public.product_variants
  deferrable initially deferred
  for each row execute function public._check_publication();

revoke all on function public._publication_missing(uuid), public._check_publication() from public, anon, authenticated;
