import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { supabasePublishableKey, supabaseUrl } from "@/lib/env";

/**
 * Client Supabase côté serveur, au nom du visiteur (sa session, ses droits RLS).
 * Lit les cookies : à appeler dans un composant placé sous <Suspense>, une action serveur
 * ou un gestionnaire de route.
 */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Appelé depuis un composant serveur : les cookies y sont en lecture seule.
          // Le proxy rafraîchit la session à chaque requête, on peut ignorer.
        }
      },
    },
  });
}
