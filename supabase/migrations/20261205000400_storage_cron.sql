-- Lapoopyy Store : espaces de stockage des fichiers et tâche planifiée.

-- ---------------------------------------------------------------------------
-- Buckets (cahier des charges, 6.4)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('products', 'products', true, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('scenes', 'scenes', true, 15728640, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('payment-proofs', 'payment-proofs', false, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']),
  ('imports', 'imports', false, 52428800, null)
on conflict (id) do nothing;

-- Photos des pièces et illustrations : lecture publique, écriture admin
create policy "lps : lecture des images publiques" on storage.objects
  for select to anon, authenticated
  using (bucket_id in ('products', 'scenes'));
create policy "lps : images gérées par les admins" on storage.objects
  for all to authenticated
  using (bucket_id in ('products', 'scenes', 'imports') and (select public.is_admin()))
  with check (bucket_id in ('products', 'scenes', 'imports') and (select public.is_admin()));

-- Captures de paiement : chaque client dépose dans son dossier {id du client}/… ;
-- il ne voit que les siennes ; les admins voient tout et déposent dans admin/…
create policy "lps : dépôt de sa capture" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "lps : lecture de ses captures" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'payment-proofs'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin()))
  );
create policy "lps : captures déposées par un admin" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = 'admin'
    and (select public.is_admin())
  );

-- ---------------------------------------------------------------------------
-- Libération des verrous expirés, chaque minute (Supabase Cron).
-- La disponibilité est de toute façon calculée avec l'heure courante : cette tâche
-- tient seulement les statuts à jour. Ignorée si pg_cron n'est pas disponible.
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('lps-liberer-verrous', '* * * * *', 'select public.release_expired_locks()');
  end if;
end;
$$;
