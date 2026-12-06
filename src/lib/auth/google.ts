import "server-only";
import { cacheLife } from "next/cache";
import { isSupabaseConfigured, supabasePublishableKey, supabaseUrl } from "@/lib/env";

/**
 * Vrai quand la connexion Google est activée dans Supabase (Authentication › Sign In / Providers › Google).
 * Le bouton « Continuer avec Google » n'apparaît qu'à ce moment-là : jamais de bouton qui mène à une erreur.
 * Réponse gardée quelques minutes : le bouton apparaît tout seul peu après l'activation.
 */
export async function isGoogleEnabled(): Promise<boolean> {
  "use cache";
  cacheLife("minutes");
  if (!isSupabaseConfigured) return false;
  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/settings`, { headers: { apikey: supabasePublishableKey } });
    if (!res.ok) return false;
    const settings: { external?: Record<string, boolean> } = await res.json();
    return settings.external?.google === true;
  } catch {
    return false;
  }
}
