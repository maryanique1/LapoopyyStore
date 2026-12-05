// Variables publiques (lisibles par le navigateur). Les noms doivent rester écrits en entier
// pour que Next.js les intègre au code client.
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabasePublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** Faux tant que le projet Supabase n'est pas branché (.env.local vide). */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

/**
 * Adresse publique du site (liens des e-mails de compte, métadonnées). Côté serveur seulement.
 * En production sur Vercel : son domaine de production, donné par Vercel, pour ne jamais envoyer un lien
 * vers localhost si NEXT_PUBLIC_SITE_URL y a été copiée depuis .env.local. Ailleurs : NEXT_PUBLIC_SITE_URL.
 */
const vercelProduction = process.env.VERCEL_ENV === "production" ? process.env.VERCEL_PROJECT_PRODUCTION_URL : undefined;
export const siteUrl = vercelProduction ? `https://${vercelProduction}` : (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000");
