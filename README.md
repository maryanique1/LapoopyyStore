# Lapoopyy Store

Boutique en ligne immersive de vêtements pour enfants (0 à 12 ans), et gestionnaire de stock de la boutique physique.
Cahier des charges : https://claude.ai/artifact/NVWbQCboDqH5kkcDLK6ppN (et `CDC_Lapoopyy_Store.pdf`).

## Pile technique

- Next.js 16 (App Router, Cache Components, TypeScript, Tailwind CSS 4), hébergé sur Vercel
- Supabase : base PostgreSQL, authentification, stockage des images et des captures de paiement

## Démarrer en local

```bash
npm install
cp .env.example .env.local   # puis remplir les clés Supabase
npm run dev                  # http://localhost:3000
```

Sans clés Supabase, le site s'affiche mais les comptes, le panier et les commandes sont inactifs.

## Base de données

Le schéma et toutes les règles métier sont dans `supabase/migrations/` :

| Fichier | Contenu |
| --- | --- |
| `…000100_schema.sql` | Tables, types, profil créé à l'inscription, garde « Payée sans capture » |
| `…000200_business.sql` | Verrou de paiement, panier (pièces bloquées), commande, validation et rejet du paiement, vente en boutique, stock |
| `…000300_security.sql` | Privilèges et règles RLS |
| `…000400_storage_cron.sql` | Buckets de stockage et libération des verrous expirés chaque minute |

```bash
npm run test:db      # rejoue les règles métier sur une base locale (PGlite), sans rien toucher en ligne
npm run db:migrate   # applique les migrations manquantes au projet Supabase (SUPABASE_DB_URL)
```

Les fonctions métier lèvent des codes courts (`BLOQUEE`, `PLUS_DISPONIBLE`, `PAIEMENT_EN_COURS`, `RESERVE_ADMIN`…)
que l'application traduit en messages pour le client.
