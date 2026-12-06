-- Catégories réglées dans « Paramètres boutique » (audit n° 17) : nom, tranche d'âge, ordre, visibilité.
-- Le site les lisait dans son code ; il lit maintenant cette table (mise en cache, rafraîchie à chaque modification).
-- L'adresse (slug) ne change pas : elle relie chaque catégorie à ses photos et à ses couleurs.

alter table public.categories
  add column ages text,
  add constraint categories_nom_longueur check (char_length(btrim(name)) between 1 and 40),
  add constraint categories_ages_longueur check (ages is null or char_length(ages) <= 30);

update public.categories
   set ages = case slug when 'bebes' then '0 – 2 ans' when 'filles' then '2 – 12 ans' when 'garcons' then '2 – 12 ans' end;

comment on column public.categories.slug is
  'Adresse de la catégorie (?categorie=…) ; elle la relie à ses photos et à ses couleurs : ne pas la changer.';
comment on column public.categories.ages is
  'Tranche d''âge affichée avec le nom (menus, tuiles de l''accueil) ; vide : rien.';
comment on column public.categories.is_active is
  'Visible sur le site (menus, accueil, filtres). Une catégorie qui a des articles en ligne reste visible.';

-- Modification : super admin seulement, par save_categories. Les admins ne touchent plus à la table.
drop policy "portants : gestion admin" on public.categories;
revoke insert, update, delete on public.categories from authenticated;

-- p_rows : [{ "id", "name", "ages", "position", "is_active" }, …]. Tout ou rien ; seules les catégories changées
-- sont écrites et inscrites au journal.
create or replace function public.save_categories(p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb;
  v_old public.categories%rowtype;
  v_name text;
  v_ages text;
  v_position integer;
  v_active boolean;
  v_changes text[] := '{}';
begin
  perform public._require_super_admin();
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) = 0 then
    raise exception 'CATEGORIES_INVALIDES' using errcode = 'P0001';
  end if;

  for v_row in select value from jsonb_array_elements(p_rows) loop
    if jsonb_typeof(v_row) is distinct from 'object'
       or coalesce(v_row ->> 'id', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or coalesce(v_row ->> 'position', '') !~ '^[0-9]{1,3}$'
       or jsonb_typeof(v_row -> 'is_active') is distinct from 'boolean' then
      raise exception 'CATEGORIES_INVALIDES' using errcode = 'P0001';
    end if;
    select * into v_old from public.categories where id = (v_row ->> 'id')::uuid for update;
    if not found then
      raise exception 'CATEGORIE_INTROUVABLE' using errcode = 'P0001';
    end if;

    v_name := btrim(regexp_replace(coalesce(v_row ->> 'name', ''), '\s+', ' ', 'g'));
    v_ages := nullif(btrim(regexp_replace(coalesce(v_row ->> 'ages', ''), '\s+', ' ', 'g')), '');
    v_position := (v_row ->> 'position')::integer;
    v_active := (v_row ->> 'is_active')::boolean;
    if v_name = '' or char_length(v_name) > 40 or char_length(coalesce(v_ages, '')) > 30 then
      raise exception 'CATEGORIES_INVALIDES' using errcode = 'P0001';
    end if;

    -- Masquer une catégorie qui a des articles en ligne les laisserait sans catégorie sur le site.
    if v_old.is_active and not v_active and exists (
      select 1 from public.products p
       where p.category_id = v_old.id and p.status = 'publiee' and p.deleted_at is null
    ) then
      raise exception 'CATEGORIE_EN_LIGNE:%', v_old.name using errcode = 'P0001';
    end if;

    if (v_name, v_ages, v_position, v_active) is distinct from (v_old.name, v_old.ages, v_old.position, v_old.is_active) then
      update public.categories
         set name = v_name, ages = v_ages, position = v_position, is_active = v_active
       where id = v_old.id;
      -- Pour le journal : « Filles → Fillettes (2 – 12 ans), ordre 2, visible ».
      v_changes := array_append(v_changes,
        case when v_name <> v_old.name then v_old.name || ' → ' || v_name else v_name end
        || coalesce(' (' || v_ages || ')', '') || ', ordre ' || v_position
        || case when v_active then ', visible' else ', masquée' end);
    end if;
  end loop;

  if not exists (select 1 from public.categories where is_active) then
    raise exception 'CATEGORIES_TOUTES_MASQUEES' using errcode = 'P0001';
  end if;
  if cardinality(v_changes) > 0 then
    perform public._log_admin('categories_modifiees', 'settings', 'categories',
      jsonb_build_object('categories', array_to_string(v_changes, ' ; ')));
  end if;
  return cardinality(v_changes);
end;
$$;

revoke all on function public.save_categories(jsonb) from public, anon, authenticated;
grant execute on function public.save_categories(jsonb) to authenticated;
