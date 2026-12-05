// Variables publiques (lisibles par le navigateur). Les noms doivent rester écrits en entier
// pour que Next.js les intègre au code client.
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabasePublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** Faux tant que le projet Supabase n'est pas branché (.env.local vide). */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
