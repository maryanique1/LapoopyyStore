import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { formatPhone, SIGN_PHONE } from "@/lib/phone";
import { createPublicClient } from "@/lib/supabase/public";

/** Étiquette de cache des coordonnées de la boutique : à rafraîchir (updateTag) quand les paramètres changent. */
export const SHOP_TAG = "boutique";

export type OpeningHours = { days: string; hours: string }[];
export const SOCIAL_KEYS = ["facebook", "instagram", "tiktok"] as const;
export type SocialKey = (typeof SOCIAL_KEYS)[number];
/** Lien de chaque réseau ; vide : réseau masqué. */
export type Socials = Record<SocialKey, string>;

/** Horaires d'origine, tant qu'ils ne sont pas réglés dans « Paramètres boutique ». */
const DEFAULT_HOURS: OpeningHours = [
  { days: "Lun – Sam", hours: "9h00 – 21h00" },
  { days: "Dim", hours: "fermé" },
];

/** Réseaux d'origine (liens donnés par la boutique), tant qu'ils ne sont pas réglés dans « Paramètres boutique ». */
const DEFAULT_SOCIALS: Socials = {
  facebook: "https://www.facebook.com/share/1Dpq3Fna8a/",
  instagram: "https://www.instagram.com/l.s_showroom_229/",
  tiktok: "https://www.tiktok.com/@lapoopyy.store229",
};

export type ShopInfo = {
  /** Numéro de la boutique (WhatsApp et appels), au format international. */
  phone: string;
  phoneDisplay: string;
  address: string;
  /** Délai pour payer et envoyer la capture après « Payer maintenant », en minutes. */
  lockMinutes: number;
  hours: OpeningHours;
  socials: Socials;
};

export const SHOP_KEYS = ["whatsapp_number", "shop_address", "payment_lock_minutes", "opening_hours", "social_links"];

/** Les paramètres lus en base (clé, valeur) → coordonnées complètes ; une valeur absente ou abîmée reprend celle d'origine. */
export function readShopSettings(rows: { key: string; value: unknown }[]): ShopInfo {
  const value = (k: string) => rows.find((r) => r.key === k)?.value;
  const str = (k: string) => {
    const v = value(k);
    return typeof v === "string" ? v.trim() : "";
  };
  const phone = str("whatsapp_number") || SIGN_PHONE;
  const minutes = Number(value("payment_lock_minutes"));

  const rawHours = value("opening_hours");
  const hours = Array.isArray(rawHours)
    ? rawHours.flatMap((h) =>
        h && typeof h.days === "string" && typeof h.hours === "string" && h.days.trim() ? [{ days: h.days.trim(), hours: h.hours.trim() }] : [],
      )
    : [];

  const rawSocials = value("social_links");
  const socials = { ...DEFAULT_SOCIALS };
  if (rawSocials && typeof rawSocials === "object") {
    for (const k of SOCIAL_KEYS) {
      const v = (rawSocials as Record<string, unknown>)[k];
      if (typeof v === "string") socials[k] = v.trim();
    }
  }

  return {
    phone,
    phoneDisplay: formatPhone(phone),
    address: str("shop_address"),
    lockMinutes: Number.isFinite(minutes) && minutes > 0 ? minutes : 15,
    hours: hours.length ? hours : DEFAULT_HOURS,
    socials,
  };
}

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
