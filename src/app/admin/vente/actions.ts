"use server";

import { updateTag } from "next/cache";
import { GENERIC_ERROR } from "@/lib/auth/errors";
import type { FormState } from "@/lib/auth/form-state";
import { getCurrentUser, isAdminRole } from "@/lib/auth/session";
import { UUID_RE } from "@/lib/order-errors";
import { createClient } from "@/lib/supabase/server";
import { CATALOGUE_TAG } from "@/lib/catalogue-data";

// Vente au comptoir : l'exemplaire sort du stock (et du site s'il n'en reste plus), au prix encaissé.
// La base revérifie le rôle, le stock et les paiements en ligne en cours, et tient le journal.

const ERRORS: Record<string, string> = {
  STOCK_INSUFFISANT: "Il n'en reste pas autant en stock : rechargez la page.",
  PAIEMENT_EN_COURS:
    "Un client paie cet exemplaire en ligne en ce moment. Attendez la fin de son paiement (quelques minutes) avant de le vendre en boutique.",
  PIECE_INTROUVABLE: "Exemplaire introuvable : il a peut-être été supprimé. Rechargez la page.",
  PRIX_INVALIDE: "Indiquez le prix encaissé.",
  QUANTITE_INVALIDE: "Quantité non valide.",
  RESERVE_ADMIN: "Action réservée à l'équipe de la boutique.",
};

function text(formData: FormData, name: string) {
  const v = formData.get(name);
  return typeof v === "string" ? v.trim() : "";
}

export async function recordShopSale(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user || !isAdminRole(user.role) || user.mustChangePassword) return { error: ERRORS.RESERVE_ADMIN };

  const variant = text(formData, "variant");
  const quantityRaw = text(formData, "quantity") || "1";
  const priceRaw = text(formData, "price").replace(/[\s.]/g, "");
  const note = text(formData, "note").replace(/\s+/g, " ");
  const values = { quantity: quantityRaw, price: text(formData, "price"), note };

  if (!UUID_RE.test(variant)) return { error: ERRORS.PIECE_INTROUVABLE };
  const fieldErrors: FormState["fieldErrors"] = {};
  const quantity = Number(quantityRaw);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) fieldErrors.quantity = "Entre 1 et 99.";
  const price = Number(priceRaw);
  if (!/^\d+$/.test(priceRaw) || price > 10_000_000) fieldErrors.price = "Prix encaissé, en FCFA (ex. : 25000).";
  if (note.length > 200) fieldErrors.note = "200 caractères au plus.";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("record_shop_sale", {
    p_variant: variant,
    p_quantity: quantity,
    p_note: note || null,
    p_unit_price: price,
  });
  if (error) {
    const code = Object.keys(ERRORS).find((k) => error.message.includes(k));
    if (!code) console.error("[vente boutique]", error.message);
    return { error: code ? ERRORS[code] : GENERIC_ERROR, values };
  }
  updateTag(CATALOGUE_TAG); // le stock baisse : le catalogue en cache est rafraîchi (et la page réaffichée)
  const left = Number(data);
  return {
    success: left > 0 ? `Vente enregistrée. Il en reste ${left} en stock.` : "Vente enregistrée. C'était le dernier exemplaire : il n'est plus proposé sur le site.",
  };
}
