import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { supabasePublishableKey, supabaseUrl } from "@/lib/env";

/**
 * Client Supabase sans session, avec les droits d'un visiteur : pour les données publiques mises en cache
 * (« use cache »), qui ne doivent pas lire les cookies.
 */
export function createPublicClient() {
  return createSupabaseClient(supabaseUrl, supabasePublishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
