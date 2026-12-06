import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";

/** Étiquette de cache des opérateurs : à rafraîchir (updateTag) quand un numéro de dépôt change. */
export const OPERATORS_TAG = "operateurs";

/**
 * Les opérateurs Mobile Money des numéros de dépôt actifs (« Paramètres boutique »), dans leur ordre.
 * Mis en cache : la liste change rarement, et chaque modification d'un numéro la rafraîchit.
 */
export async function getPaymentOperators(): Promise<string[]> {
  "use cache";
  cacheTag(OPERATORS_TAG);
  cacheLife("hours");
  const { data, error } = await createPublicClient().rpc("payment_operators");
  if (error) {
    console.error("[opérateurs]", error.message);
    return [];
  }
  return (data ?? []) as string[];
}

/** « MTN MoMo, Moov Money », ou « Mobile Money » si aucun numéro n'est actif. */
export function operatorsText(operators: string[]) {
  return operators.length ? operators.join(", ") : "Mobile Money";
}
