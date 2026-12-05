-- Les quatre catégories du site (tuiles de l'accueil, filtres du catalogue, choix dans le back-office).
-- Le site les retrouve par leur adresse (slug) : ne pas la changer.
insert into public.categories (name, slug, position) values
  ('Bébés', 'bebes', 1),
  ('Filles', 'filles', 2),
  ('Garçons', 'garcons', 3),
  ('Chaussures & Accessoires', 'chaussures-accessoires', 4)
on conflict (slug) do update
  set name = excluded.name, position = excluded.position, is_active = true;
