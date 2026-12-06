"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { logAdmin } from "@/lib/admin-log";
import { GENERIC_ERROR } from "@/lib/auth/errors";
import type { FormState } from "@/lib/auth/form-state";
import { getCurrentUser, type CurrentUser } from "@/lib/auth/session";
import { MOBILE_MONEY_OPERATORS } from "@/lib/format";
import { UUID_RE } from "@/lib/order-errors";
import { OPERATORS_TAG } from "@/lib/payment-operators";
import { normalizeWhatsapp } from "@/lib/phone";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

// Actions réservées au super admin. Chaque action revérifie le rôle côté serveur ;
// la base applique les mêmes règles (RLS) pour les tables lisibles par les admins.

const NOT_ALLOWED = "Action réservée au super admin.";

async function superAdmin(): Promise<CurrentUser | null> {
  const user = await getCurrentUser();
  return user?.role === "super_admin" && !user.mustChangePassword ? user : null;
}

/**
 * Fin d'une action de bouton (formulaire simple, sans JavaScript) : retour à la page, avec ?erreur=1 si rien n'a changé.
 * La page affiche alors un message : l'échec n'est jamais silencieux.
 */
function back(path: string, failed = false): never {
  redirect(failed ? `${path}?erreur=1` : path);
}

function text(formData: FormData, name: string) {
  const v = formData.get(name);
  return typeof v === "string" ? v.trim() : "";
}

// --- Administrateurs -------------------------------------------------------------------

/** Désactive ou réactive un compte admin : un admin désactivé ne peut plus se connecter. */
export async function setAdminActive(formData: FormData) {
  const page = "/admin/equipe";
  const actor = await superAdmin();
  if (!actor) back(page, true);
  const id = text(formData, "id");
  const active = text(formData, "active") === "1";
  if (!UUID_RE.test(id) || id === actor.id) back(page, true);

  const admin = createAdminClient();
  const { data: target } = await admin.from("profiles").select("role, email, full_name").eq("id", id).maybeSingle();
  if (target?.role !== "admin") back(page, true); // jamais un client ni le super admin

  const { error } = await admin.from("profiles").update({ is_active: active }).eq("id", id);
  if (error) {
    console.error("[admins] is_active :", error.message);
    back(page, true);
  }
  // Bloque aussi la connexion et le renouvellement de session côté Supabase Auth.
  const { error: banError } = await admin.auth.admin.updateUserById(id, { ban_duration: active ? "none" : "876000h" });
  if (banError) console.error("[admins] ban :", banError.message);

  await logAdmin(actor, active ? "admin_reactive" : "admin_desactive", "profile", id, { email: target.email, nom: target.full_name });
  back(page, Boolean(banError));
}

// --- Paramètres de la boutique ---------------------------------------------------------------

export async function saveSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await superAdmin();
  if (!actor) return { error: NOT_ALLOWED };

  const whatsappRaw = text(formData, "whatsapp_number");
  const address = text(formData, "shop_address").replace(/\s+/g, " ");
  const minutesRaw = text(formData, "payment_lock_minutes");
  const alert = text(formData, "alert_text").replace(/\s+/g, " ");
  const values = { whatsapp_number: whatsappRaw, shop_address: address, payment_lock_minutes: minutesRaw, alert_text: alert };

  const fieldErrors: FormState["fieldErrors"] = {};
  const whatsapp = whatsappRaw ? normalizeWhatsapp(whatsappRaw) : "";
  if (whatsapp === null) fieldErrors.whatsapp_number = "Numéro non valide. Exemple : 01 53 76 52 52.";
  if (address.length > 200) fieldErrors.shop_address = "Adresse trop longue (200 caractères au plus).";
  const minutes = Number(minutesRaw);
  if (!Number.isInteger(minutes) || minutes < 5 || minutes > 120) fieldErrors.payment_lock_minutes = "Entre 5 et 120 minutes.";
  if (alert.length < 20 || alert.length > 300) fieldErrors.alert_text = "Entre 20 et 300 caractères.";
  else if (!alert.includes("{nom}")) fieldErrors.alert_text = "Gardez {nom} : il sera remplacé par le nom de la pièce.";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  const supabase = await createClient();
  const now = new Date().toISOString();
  const { error } = await supabase.from("settings").upsert(
    [
      { key: "whatsapp_number", value: whatsapp, is_public: true, updated_at: now },
      { key: "shop_address", value: address, is_public: true, updated_at: now },
      { key: "payment_lock_minutes", value: minutes, is_public: true, updated_at: now },
      { key: "alert_text", value: alert, is_public: true, updated_at: now },
    ],
    { onConflict: "key" },
  );
  if (error) {
    console.error("[paramètres]", error.message);
    return { error: GENERIC_ERROR, values };
  }
  await logAdmin(actor, "parametres_modifies", "settings", "boutique", { whatsapp_number: whatsapp, payment_lock_minutes: minutes });
  refresh();
  return { success: "Paramètres enregistrés.", values: { ...values, whatsapp_number: whatsapp ?? "" } };
}

// --- Numéros de dépôt mobile money ---------------------------------------------------------------

export async function addDepositAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await superAdmin();
  if (!actor) return { error: NOT_ALLOWED };

  const operator = text(formData, "operator");
  const numberRaw = text(formData, "number");
  const holder = text(formData, "holder_name").replace(/\s+/g, " ");
  const values = { operator, number: numberRaw, holder_name: holder };

  const fieldErrors: FormState["fieldErrors"] = {};
  if (!(MOBILE_MONEY_OPERATORS as readonly string[]).includes(operator)) fieldErrors.operator = "Choisissez l'opérateur.";
  const number = normalizeWhatsapp(numberRaw);
  if (!number) fieldErrors.number = "Numéro non valide. Exemple : 01 97 00 00 00.";
  if (holder.length < 2 || holder.length > 80) fieldErrors.holder_name = "Indiquez le nom du titulaire.";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  const supabase = await createClient();
  // À la suite du dernier (le nombre de numéros ne suffit pas : après une suppression, il retomberait sur une place prise).
  const { data: last } = await supabase.from("deposit_accounts").select("position").order("position", { ascending: false }).limit(1).maybeSingle();
  const { data, error } = await supabase
    .from("deposit_accounts")
    .insert({ operator, number, holder_name: holder, position: (last?.position ?? -1) + 1 })
    .select("id")
    .single();
  if (error) {
    console.error("[dépôt] ajout :", error.message);
    return { error: GENERIC_ERROR, values };
  }
  await logAdmin(actor, "numero_depot_ajoute", "deposit_account", data.id, { operator, number });
  updateTag(OPERATORS_TAG);
  refresh();
  return { success: "Numéro ajouté." };
}

export async function setDepositAccountActive(formData: FormData) {
  const page = "/admin/parametres";
  const actor = await superAdmin();
  if (!actor) back(page, true);
  const id = text(formData, "id");
  const active = text(formData, "active") === "1";
  if (!UUID_RE.test(id)) back(page, true);
  const supabase = await createClient();
  // .select : une ligne non modifiée (droits, numéro supprimé entre-temps) compte comme un échec.
  const { data, error } = await supabase.from("deposit_accounts").update({ is_active: active }).eq("id", id).select("id").maybeSingle();
  if (error || !data) {
    if (error) console.error("[dépôt] activation :", error.message);
    back(page, true);
  }
  await logAdmin(actor, active ? "numero_depot_active" : "numero_depot_desactive", "deposit_account", id);
  updateTag(OPERATORS_TAG);
  back(page);
}

export async function deleteDepositAccount(formData: FormData) {
  const page = "/admin/parametres";
  const actor = await superAdmin();
  if (!actor) back(page, true);
  const id = text(formData, "id");
  if (!UUID_RE.test(id)) back(page, true);
  const supabase = await createClient();
  const { data, error } = await supabase.from("deposit_accounts").delete().eq("id", id).select("operator, number").maybeSingle();
  if (error || !data) {
    if (error) console.error("[dépôt] suppression :", error.message);
    back(page, true);
  }
  await logAdmin(actor, "numero_depot_supprime", "deposit_account", id, data);
  updateTag(OPERATORS_TAG);
  back(page);
}
