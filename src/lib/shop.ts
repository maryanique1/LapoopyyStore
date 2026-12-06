import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { readShopSettings, SHOP_KEYS, type ShopInfo } from "@/lib/shop-settings";
import { createPublicClient } from "@/lib/supabase/public";

export type { OpeningHours, ShopInfo, SocialKey, Socials } from "@/lib/shop-settings";

/** Étiquette de cache des coordonnées de la boutique : à rafraîchir (updateTag) quand les paramètres changent. */
export const SHOP_TAG = "boutique";

/**
 * Coordonnées publiques de la boutique (« Paramètres boutique ») : numéro, adresse, horaires, réseaux, délai de paiement.
 * Mises en cache, rafraîchies à chaque enregistrement des paramètres. En panne, les valeurs d'origine, relues dans la minute.
 */
export async function getShopInfo(): Promise<ShopInfo> {
  "use cache";
  cacheTag(SHOP_TAG);
  const { data, error } = await createPublicClient().from("settings").select("key, value").in("key", SHOP_KEYS);
  if (error) {
    console.error("[boutique]", error.message);
    cacheLife("minutes");
  } else {
    cacheLife("hours");
  }
  return readShopSettings(data ?? []);
}
