import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type CartSummary = {
  /** Lignes du panier (une par article et par taille). */
  lines: number;
  /** Lignes où une autre personne veut le même article : alerte pas encore lue, article encore payable
   *  (les mêmes que le bandeau du panier, qui les efface avec « J'ai compris »). */
  alerts: number;
};

/** Le panier du client connecté, en deux chiffres. Une lecture par requête ; à appeler sous <Suspense>. */
export const getCartSummary = cache(async function getCartSummary(): Promise<CartSummary> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_my_cart");
  if (error || !data) return { lines: 0, alerts: 0 };
  const rows = data as { state: string; has_alert: boolean }[];
  return { lines: rows.length, alerts: rows.filter((r) => r.has_alert && r.state === "disponible").length };
});

/** Phrase de l'alerte pour les lecteurs d'écran et l'infobulle. */
export function cartAlertLabel(alerts: number) {
  return alerts === 1
    ? "une autre personne veut un de vos articles"
    : `d'autres personnes veulent ${alerts} de vos articles`;
}
