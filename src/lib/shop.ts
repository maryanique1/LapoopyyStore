import "server-only";
import { cache } from "react";
import { formatPhone, SIGN_PHONE } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";

export type ShopInfo = {
  /** Numéro de la boutique (WhatsApp et appels), au format international. */
  phone: string;
  phoneDisplay: string;
  address: string;
  /** Délai pour payer et envoyer la capture après « Payer maintenant », en minutes. */
  lockMinutes: number;
};

/** Coordonnées publiques de la boutique (paramètres). Une lecture par requête ; à appeler sous <Suspense>. */
export const getShopInfo = cache(async function getShopInfo(): Promise<ShopInfo> {
  const supabase = await createClient();
  const { data } = await supabase.from("settings").select("key, value").in("key", ["whatsapp_number", "shop_address", "payment_lock_minutes"]);
  const get = (k: string) => {
    const v = data?.find((r) => r.key === k)?.value;
    return typeof v === "string" ? v.trim() : "";
  };
  const phone = get("whatsapp_number") || SIGN_PHONE;
  const minutes = Number(data?.find((r) => r.key === "payment_lock_minutes")?.value);
  return {
    phone,
    phoneDisplay: formatPhone(phone),
    address: get("shop_address"),
    lockMinutes: Number.isFinite(minutes) && minutes > 0 ? minutes : 15,
  };
});
