"use server";

import { refresh, updateTag } from "next/cache";
import { logAdmin } from "@/lib/admin-log";
import { GENERIC_ERROR } from "@/lib/auth/errors";
import type { FormState } from "@/lib/auth/form-state";
import { getCurrentUser, isAdminRole, type CurrentUser } from "@/lib/auth/session";
import { CATALOGUE_TAG } from "@/lib/catalogue-data";
import { UUID_RE } from "@/lib/order-errors";
import { normalizeWhatsapp } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";
import { proofPathOk, removeOrphanProof } from "@/lib/orders/proof-files";

// Traitement des commandes par l'équipe (admin et super admin).
// Chaque action revérifie le rôle ; la base applique les mêmes règles et tient le journal.

const NOT_ALLOWED = "Action réservée à l'équipe de la boutique.";

const ERRORS: Record<string, string> = {
  COMMANDE_INTROUVABLE: "Commande introuvable.",
  STATUT_INCOMPATIBLE: "Cette commande a changé de statut entre-temps : la page est à jour, vérifiez-la.",
  TRANSITION_INTERDITE: "Ce changement de statut n'est pas possible pour cette commande.",
  PLUS_DISPONIBLE: "n'est plus en stock : le paiement ne peut pas être validé. Écrivez au client sur WhatsApp.",
  BLOQUEE: "est en cours de paiement par un autre client : attendez la fin de son paiement.",
  CHEMIN_INVALIDE: "Fichier refusé.",
  PAYEE_SANS_CAPTURE: "Il faut une capture pour valider le paiement.",
};

/** L'erreur de la base en français ; l'article en cause est cité quand la base le donne. */
function errorMessage(error: { message: string; details?: string | null }) {
  const code = Object.keys(ERRORS).find((k) => error.message.includes(k));
  if (!code) {
    console.error("[commandes]", error.message);
    return GENERIC_ERROR;
  }
  if (code === "PLUS_DISPONIBLE" || code === "BLOQUEE") return `« ${error.details || "Un article"} » ${ERRORS[code]}`;
  return ERRORS[code];
}

async function staff(): Promise<CurrentUser | null> {
  const user = await getCurrentUser();
  return user && isAdminRole(user.role) && !user.mustChangePassword ? user : null;
}

function text(formData: FormData, name: string) {
  const v = formData.get(name);
  return typeof v === "string" ? v.trim() : "";
}

function orderId(formData: FormData) {
  const id = text(formData, "order");
  return UUID_RE.test(id) ? id : null;
}

// --- Paiement ---------------------------------------------------------------------------------------

/** Paiement vu sur le compte mobile money : la commande passe « Payée » et le stock baisse, en une seule opération. */
export async function validatePayment(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await staff())) return { error: NOT_ALLOWED };
  const order = orderId(formData);
  if (!order) return { error: ERRORS.COMMANDE_INTROUVABLE };
  const supabase = await createClient();
  const { error } = await supabase.rpc("validate_payment", { p_order: order });
  if (error) return { error: errorMessage(error) };
  updateTag(CATALOGUE_TAG); // le stock baisse : le catalogue en cache est rafraîchi (et la page réaffichée)
  return { success: "Paiement validé." };
}

/** Paiement introuvable ou incomplet : la commande repasse « À contacter », les articles redeviennent libres. */
export async function rejectPayment(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await staff())) return { error: NOT_ALLOWED };
  const order = orderId(formData);
  if (!order) return { error: ERRORS.COMMANDE_INTROUVABLE };
  const note = text(formData, "note").replace(/\s+/g, " ");
  if (note.length > 300) return { fieldErrors: { note: "300 caractères au plus." }, values: { note } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("reject_payment", { p_order: order, p_note: note || null });
  if (error) return { error: errorMessage(error), values: { note } };
  refresh();
  return { success: "Capture refusée." };
}

/** Capture reçue sur WhatsApp, déposée par l'équipe dans admin/… : la commande passe « Paiement à vérifier ». */
export async function attachProof(order: string, path: string): Promise<FormState> {
  if (!(await staff())) return { error: NOT_ALLOWED };
  if (!UUID_RE.test(order) || !proofPathOk(path, "admin", order)) return { error: ERRORS.CHEMIN_INVALIDE };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_attach_proof", { p_order: order, p_path: path });
  if (error) {
    await removeOrphanProof(path);
    return { error: errorMessage(error) };
  }
  refresh();
  return { success: "Capture jointe." };
}

// --- Suivi ----------------------------------------------------------------------------------------------

const NEXT_STATUSES = ["prete", "en_livraison", "terminee", "annulee"] as const;

/** Prête, en livraison, terminée, ou annulée. « Payée » ne s'obtient qu'en validant le paiement. */
export async function changeStatus(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await staff())) return { error: NOT_ALLOWED };
  const order = orderId(formData);
  const status = text(formData, "status");
  if (!order) return { error: ERRORS.COMMANDE_INTROUVABLE };
  if (!(NEXT_STATUSES as readonly string[]).includes(status)) return { error: ERRORS.TRANSITION_INTERDITE };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_order_status", { p_order: order, p_status: status });
  if (error) return { error: errorMessage(error) };
  refresh();
  return { success: "Statut mis à jour." };
}

/** Coursier partenaire chargé de la livraison : nom et numéro (affichés dans le message WhatsApp au client). */
export async function saveCourier(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await staff();
  if (!actor) return { error: NOT_ALLOWED };
  const order = orderId(formData);
  if (!order) return { error: ERRORS.COMMANDE_INTROUVABLE };
  const name = text(formData, "courier_name").replace(/\s+/g, " ");
  const phoneRaw = text(formData, "courier_phone");
  const values = { courier_name: name, courier_phone: phoneRaw };
  const fieldErrors: FormState["fieldErrors"] = {};
  if (name.length > 80) fieldErrors.courier_name = "80 caractères au plus.";
  const phone = phoneRaw ? normalizeWhatsapp(phoneRaw) : "";
  if (phone === null) fieldErrors.courier_phone = "Numéro non valide. Exemple : 01 97 00 00 00.";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .update({ courier_name: name || null, courier_phone: phone || null })
    .eq("id", order)
    .select("number")
    .maybeSingle();
  if (error || !data) {
    if (error) console.error("[commandes] coursier :", error.message);
    return { error: GENERIC_ERROR, values };
  }
  await logAdmin(actor, "coursier_commande", "order", order, { number: data.number, coursier: name || null });
  refresh();
  return { success: "Coursier enregistré.", values: { courier_name: name, courier_phone: phone ?? "" } };
}

/** Notes internes : visibles par l'équipe seulement. */
export async function saveNotes(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await staff())) return { error: NOT_ALLOWED };
  const order = orderId(formData);
  if (!order) return { error: ERRORS.COMMANDE_INTROUVABLE };
  const notes = text(formData, "admin_notes");
  if (notes.length > 2000) return { fieldErrors: { admin_notes: "2 000 caractères au plus." }, values: { admin_notes: notes } };
  const supabase = await createClient();
  const { data, error } = await supabase.from("orders").update({ admin_notes: notes || null }).eq("id", order).select("id").maybeSingle();
  if (error || !data) {
    if (error) console.error("[commandes] notes :", error.message);
    return { error: GENERIC_ERROR, values: { admin_notes: notes } };
  }
  refresh();
  return { success: "Notes enregistrées.", values: { admin_notes: notes } };
}
