-- Références des étiquettes : la numérotation de l'inventaire (LP-001 … LP-210) continue.
-- Un nouvel article prend le numéro qui suit le plus grand de la boutique (LP-211) ; une autre taille du même
-- article prend LP-211-2, LP-211-3… La base attribue la référence quand l'application n'en donne pas : c'est
-- elle que porte le QR code collé sur le vêtement.

create or replace function public._assign_reference()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_base text;
  v_n integer;
  v_ref text;
begin
  if new.reference is not null and btrim(new.reference) <> '' then
    return new;
  end if;
  -- Un ajout à la fois : deux exemplaires créés au même moment ne prennent pas le même numéro.
  perform pg_advisory_xact_lock(hashtext('lapoopyy.references'));

  -- Une autre taille d'un article qui a déjà son numéro : LP-014 → LP-014-2, LP-014-3…
  select substring(reference from '^(LP-[0-9]+[A-Z]?)') into v_base
  from public.product_variants
  where product_id = new.product_id and reference ~ '^LP-[0-9]+[A-Z]?(-[0-9]+)?$'
  order by position, created_at
  limit 1;

  if v_base is not null then
    v_n := 2;
    loop
      v_ref := v_base || '-' || v_n;
      exit when not exists (select 1 from public.product_variants where reference = v_ref);
      v_n := v_n + 1;
    end loop;
  else
    -- Nouvel article : le numéro suivant (exemplaires supprimés compris, pour ne jamais réutiliser une étiquette).
    select coalesce(max(substring(reference from '^LP-([0-9]+)')::integer), 0) + 1 into v_n
    from public.product_variants
    where reference ~ '^LP-[0-9]+';
    v_ref := 'LP-' || lpad(v_n::text, 3, '0');
  end if;

  new.reference := v_ref;
  return new;
end;
$$;

create trigger product_variants_assign_reference before insert on public.product_variants
  for each row execute function public._assign_reference();

revoke all on function public._assign_reference() from public, anon, authenticated;
