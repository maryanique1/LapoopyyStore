-- Données de démonstration (développement uniquement) : quelques portants.
-- Les vrais portants seront créés depuis le back-office.
insert into public.categories (name, slug, position) values
  ('Bébé 0-24 mois', 'bebe', 1),
  ('Filles', 'filles', 2),
  ('Garçons', 'garcons', 3),
  ('Chaussures et accessoires', 'chaussures-accessoires', 4)
on conflict (slug) do nothing;
