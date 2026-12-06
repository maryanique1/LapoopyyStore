import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { BANNER_COLUMNS, toBanner, type Banner } from "@/lib/banners";
import { createPublicClient } from "@/lib/supabase/public";

/** Étiquette de cache des bannières du site : rafraîchie (updateTag) à chaque enregistrement d'un événement. */
export const BANNERS_TAG = "bannieres";

/**
 * Les bannières affichées en ce moment (la base ne montre aux visiteurs que celles-là), avec l'heure de lecture.
 * Relues chaque minute : une bannière programmée apparaît d'elle-même ; un enregistrement les rafraîchit aussitôt.
 */
export async function getSiteBanners(): Promise<{ banners: Banner[]; readAt: number }> {
  "use cache";
  cacheTag(BANNERS_TAG);
  cacheLife("minutes");
  const { data, error } = await createPublicClient()
    .from("banners")
    .select(BANNER_COLUMNS)
    .order("priority", { ascending: false })
    .order("starts_at")
    .limit(8);
  if (error) console.error("[bannières]", error.message);
  return { banners: (data ?? []).map(toBanner), readAt: Date.now() };
}
