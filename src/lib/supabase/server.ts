import "server-only";
import { io } from "next/cache";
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
  // Le client Supabase lit l'horloge (validité de la session) : jamais pendant un pré-rendu
  // ni un préchargement, seulement au moment de la vraie requête.
  await io();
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
