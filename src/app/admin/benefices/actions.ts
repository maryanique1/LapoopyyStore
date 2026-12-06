"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { GENERIC_ERROR } from "@/lib/auth/errors";
import type { FormState } from "@/lib/auth/form-state";
import { getCurrentUser, type CurrentUser } from "@/lib/auth/session";
import { ISO_DAY_RE, isExpenseCategory, parseAmount } from "@/lib/benefices";
import { UUID_RE } from "@/lib/order-errors";
import { createClient } from "@/lib/supabase/server";

// Bénéfices : tout est réservé au super admin. Chaque action revérifie le rôle ; la base aussi (RESERVE_SUPER_ADMIN).

const NOT_ALLOWED = "Réservé au super admin.";
const MAX_AMOUNT = 1_000_000_000;

async function superAdmin(): Promise<CurrentUser | null> {
  const user = await getCurrentUser();
  return user?.role === "super_admin" && !user.mustChangePassword ? user : null;
}

function text(formData: FormData, name: string) {
  const v = formData.get(name);
  return typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
}

/**
 * Prix d'achat d'un ou plusieurs articles. Le formulaire envoie, pour chaque article, `cost_<id>` (la saisie)
 * et `orig_<id>` (la valeur affichée) : seuls les prix changés partent en base. Un champ vidé efface le prix d'achat.
 */
export async function saveProductCosts(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await superAdmin();
  if (!actor) return { error: NOT_ALLOWED };

  const changes: { product_id: string; unit_cost: number | null }[] = [];
  for (const [key, raw] of formData.entries()) {
    if (!key.startsWith("cost_") || typeof raw !== "string") continue;
    const id = key.slice(5);
    if (!UUID_RE.test(id)) continue;
    const value = parseAmount(raw);
    if (Number.isNaN(value) || (value !== null && value > MAX_AMOUNT)) {
      return { error: `Prix d'achat invalide : « ${raw.trim()} ». Écrivez un nombre en FCFA, par exemple 4 500.` };
    }
    const orig = text(formData, `orig_${id}`);
    if (String(value ?? "") === orig) continue;
    changes.push({ product_id: id, unit_cost: value });
  }
  if (changes.length === 0) return { success: "Aucun prix d'achat n'a changé." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_product_costs", { p_costs: changes });
  if (error) {
    if (error.message.includes("RESERVE_SUPER_ADMIN")) return { error: NOT_ALLOWED };
    console.error("[bénéfices] prix d'achat :", error.message);
    return { error: GENERIC_ERROR };
  }
  refresh();
  return {
    success: changes.length > 1 ? `${changes.length} prix d'achat enregistrés.` : "Prix d'achat enregistré.",
  };
}

/** Nouvelle dépense de la boutique (hors achat des articles). */
export async function addExpense(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await superAdmin();
  if (!actor) return { error: NOT_ALLOWED };
  const values = {
    spent_on: text(formData, "spent_on"),
    category: text(formData, "category"),
    label: text(formData, "label"),
    amount: text(formData, "amount"),
  };
  const fieldErrors: Record<string, string> = {};
  if (!ISO_DAY_RE.test(values.spent_on) || Number.isNaN(Date.parse(values.spent_on))) fieldErrors.spent_on = "Choisissez la date de la dépense.";
  if (!isExpenseCategory(values.category)) fieldErrors.category = "Choisissez une catégorie.";
  if (values.label.length < 2 || values.label.length > 120) fieldErrors.label = "Décrivez la dépense (2 à 120 caractères).";
  const amount = parseAmount(values.amount);
  if (amount === null || Number.isNaN(amount) || amount <= 0 || amount > MAX_AMOUNT) fieldErrors.amount = "Montant en FCFA, par exemple 15 000.";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  const supabase = await createClient();
  const { error } = await supabase.rpc("add_expense", {
    p_spent_on: values.spent_on,
    p_category: values.category,
    p_label: values.label,
    p_amount: amount,
  });
  if (error) {
    if (error.message.includes("RESERVE_SUPER_ADMIN")) return { error: NOT_ALLOWED, values };
    console.error("[bénéfices] dépense :", error.message);
    return { error: GENERIC_ERROR, values };
  }
  refresh();
  return { success: "Dépense enregistrée.", values: { spent_on: values.spent_on, category: values.category } };
}

/**
 * Supprime une dépense (elle sort des calculs mais reste en base) ou la restaure. En cas d'échec, retour à la
 * même page avec ?erreur=1 : la page l'affiche, l'échec n'est jamais silencieux.
 */
export async function setExpenseDeleted(formData: FormData) {
  const back = text(formData, "retour");
  const page = /^\/admin\/benefices(\?[\w=&.%-]*)?$/.test(back) ? back : "/admin/benefices";
  const fail = (): never => redirect(`${page}${page.includes("?") ? "&" : "?"}erreur=1`);
  const actor = await superAdmin();
  if (!actor) fail();
  const id = text(formData, "id");
  if (!UUID_RE.test(id)) fail();
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_expense_deleted", { p_expense: id, p_deleted: text(formData, "deleted") === "1" });
  if (error) {
    console.error("[bénéfices] suppression de dépense :", error.message);
    fail();
  }
  refresh();
}
