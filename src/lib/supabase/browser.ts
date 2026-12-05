import { createBrowserClient } from "@supabase/ssr";
import { supabasePublishableKey, supabaseUrl } from "@/lib/env";

/** Client Supabase dans le navigateur (téléversement des captures, par exemple). */
export function createClient() {
  return createBrowserClient(supabaseUrl, supabasePublishableKey);
}
