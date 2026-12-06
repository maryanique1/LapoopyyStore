-- Événements du site : live, promotion, déstockage, annonce. Chacun devient une bannière en haut de toutes les pages.
--  · programmée : affichée de display_from à display_until (publication et retrait automatiques) ;
--  · l'événement lui-même a un début et une fin (starts_at, ends_at) : un live passe tout seul de « À venir »
--    à « En direct », puis « Terminé » (la bannière reste jusqu'à display_until) ;
--  · activable et désactivable, rangée par priorité (3 haute, 2 normale, 1 basse), avec le nombre de clics ;
--  · l'équipe crée et modifie ; seul le super admin supprime, et la suppression est douce (rien ne quitte la base).

create type public.banner_kind as enum ('live', 'promotion', 'destockage', 'annonce');

create table public.banners (
  id uuid primary key default gen_random_uuid(),
  kind public.banner_kind not null,
  title text not null,
  message text,
  platform text,
  link_url text,
  button_label text,
  tone text not null default 'rose',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  display_from timestamptz not null default now(),
  display_until timestamptz not null,
  priority smallint not null default 2,
  is_active boolean not null default true,
  clicks integer not null default 0,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by uuid references public.profiles (id) on delete set null,
  constraint banners_titre check (char_length(btrim(title)) between 2 and 80),
  constraint banners_message check (message is null or char_length(message) <= 200),
  constraint banners_plateforme check (platform is null or char_length(platform) <= 30),
  constraint banners_bouton check (button_label is null or char_length(button_label) <= 30),
  -- Un lien https, ou une page du site (« /catalogue?categorie=filles »), jamais « //autre-site ».
  constraint banners_lien check (link_url is null or (char_length(link_url) <= 300 and link_url ~ '^(https://[^\s]+|/([^/\\\s][^\s]*)?)$')),
  constraint banners_couleur check (tone in ('rose', 'jaune', 'ciel', 'vert', 'marine')),
  constraint banners_priorite check (priority between 1 and 3),
  constraint banners_dates check (ends_at > starts_at and display_until > display_from),
  constraint banners_clics check (clicks >= 0)
);
create index banners_affichage_idx on public.banners (display_until) where deleted_at is null and is_active;
create trigger banners_updated_at before update on public.banners
  for each row execute function public.set_updated_at();

comment on table public.banners is
  'Événements (live, promotion, déstockage, annonce) affichés en bannière sur le site, aux dates prévues.';
comment on column public.banners.display_until is
  'Retrait automatique de la bannière. Pour un live, un peu après sa fin : la bannière affiche « Terminé ».';
comment on column public.banners.clicks is
  'Clics sur le bouton de la bannière (un par appareil et par jour), comptés par count_banner_click.';

alter table public.banners enable row level security;
revoke all on public.banners from anon, authenticated;
grant select on public.banners to anon, authenticated;
grant insert (kind, title, message, platform, link_url, button_label, tone, starts_at, ends_at, display_from, display_until, priority, is_active)
  on public.banners to authenticated;
grant update (kind, title, message, platform, link_url, button_label, tone, starts_at, ends_at, display_from, display_until, priority, is_active)
  on public.banners to authenticated;

-- Les visiteurs ne lisent que les bannières affichées en ce moment : une promotion programmée reste secrète.
create policy "bannières : lecture des bannières affichées" on public.banners
  for select to anon, authenticated
  using ((is_active and deleted_at is null and now() >= display_from and now() < display_until) or (select public.is_admin()));
create policy "bannières : ajout équipe" on public.banners
  for insert to authenticated
  with check ((select public.is_admin()));
create policy "bannières : modification équipe" on public.banners
  for update to authenticated
  using ((select public.is_admin()) and deleted_at is null)
  with check ((select public.is_admin()));

-- Clic sur le bouton d'une bannière affichée : +1, et le lien où aller (null si la bannière n'est plus affichée).
create or replace function public.count_banner_click(p_banner uuid)
returns text
language sql
security definer
set search_path = ''
as $$
  update public.banners
     set clicks = clicks + 1
   where id = p_banner and is_active and deleted_at is null and now() >= display_from and now() < display_until
  returning link_url;
$$;

-- Suppression douce (et restauration) : super admin seulement, inscrite au journal.
create or replace function public.set_banner_deleted(p_banner uuid, p_deleted boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public._require_super_admin();
  v_title text;
begin
  update public.banners
     set deleted_at = case when p_deleted then now() end,
         deleted_by = case when p_deleted then v_admin end
   where id = p_banner and (deleted_at is null) = p_deleted
  returning title into v_title;
  if not found then
    raise exception 'BANNIERE_INTROUVABLE' using errcode = 'P0001';
  end if;
  perform public._log_admin(case when p_deleted then 'evenement_supprime' else 'evenement_restaure' end,
    'banner', p_banner::text, jsonb_build_object('titre', v_title));
end;
$$;

revoke all on function public.count_banner_click(uuid), public.set_banner_deleted(uuid, boolean) from public, anon, authenticated;
grant execute on function public.count_banner_click(uuid) to anon, authenticated;
grant execute on function public.set_banner_deleted(uuid, boolean) to authenticated;
