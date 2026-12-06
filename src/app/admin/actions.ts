"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { logAdmin } from "@/lib/admin-log";
import { GENERIC_ERROR } from "@/lib/auth/errors";
import type { FormState } from "@/lib/auth/form-state";
import { getCurrentUser, type CurrentUser } from "@/lib/auth/session";
import { CATEGORIES_TAG } from "@/lib/categories";
import { MOBILE_MONEY_OPERATORS } from "@/lib/format";
import { UUID_RE } from "@/lib/order-errors";
import { OPERATORS_TAG } from "@/lib/payment-operators";
import { normalizeWhatsapp } from "@/lib/phone";
import { SHOP_TAG, SOCIAL_KEYS, type SocialKey } from "@/lib/shop";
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

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAIL_DOWN =
  "L'email n'est pas parti : vérifiez que l'envoi d'emails de la boutique est branché dans Supabase (réglages SMTP), puis réessayez.";

/**
 * Nouvel admin : Supabase lui envoie par email un lien d'invitation à usage unique (modèle « invite »). En l'ouvrant,
 * il arrive sur le site et choisit son mot de passe ; aucun mot de passe ne circule ni n'est stocké.
 */
export async function inviteAdmin(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await superAdmin();
  if (!actor) return { error: NOT_ALLOWED };

  const fullName = text(formData, "full_name").replace(/\s+/g, " ");
  const email = text(formData, "email").toLowerCase();
  const whatsappRaw = text(formData, "whatsapp");
  const values = { full_name: fullName, email, whatsapp: whatsappRaw };
  const fieldErrors: FormState["fieldErrors"] = {};
  if (fullName.length < 2 || fullName.length > 80) fieldErrors.full_name = "Nom et prénom (2 à 80 caractères).";
  if (!EMAIL_RE.test(email) || email.length > 254) fieldErrors.email = "Adresse email non valide.";
  const whatsapp = whatsappRaw ? normalizeWhatsapp(whatsappRaw) : "";
  if (whatsapp === null) fieldErrors.whatsapp = "Numéro WhatsApp non valide (ex. : 01 53 76 52 52).";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  const admin = createAdminClient();
  const { data: existing, error: lookupError } = await admin.from("profiles").select("role").eq("email", email).maybeSingle();
  if (lookupError) {
    console.error("[admins] recherche :", lookupError.message);
    return { error: GENERIC_ERROR, values };
  }
  if (existing) {
    const taken = existing.role === "client" ? "Cette adresse a déjà un compte client : invitez une autre adresse." : "Cette adresse est déjà dans l'équipe.";
    return { fieldErrors: { email: taken }, values };
  }

  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, { data: { full_name: fullName, whatsapp_phone: whatsapp } });
  if (error || !data.user) {
    console.error("[admins] invitation :", error?.message);
    // L'envoi a pu échouer après la création du compte : pas de compte à moitié créé.
    const { data: orphan } = await admin.from("profiles").select("id").eq("email", email).maybeSingle();
    if (orphan) await admin.auth.admin.deleteUser(orphan.id);
    return { error: MAIL_DOWN, values };
  }

  const userId = data.user.id;
  const { error: roleError } = await admin
    .from("profiles")
    .update({ role: "admin", must_change_password: true, temp_password_expires_at: null, full_name: fullName, whatsapp_phone: whatsapp })
    .eq("id", userId);
  if (roleError) {
    console.error("[admins] rôle :", roleError.message);
    await admin.auth.admin.deleteUser(userId); // le lien déjà envoyé ne mène alors plus à rien
    return { error: GENERIC_ERROR, values };
  }

  await logAdmin(actor, "admin_invite", "profile", userId, { email, nom: fullName });
  refresh();
  return { success: `Invitation envoyée à ${email}. En ouvrant le lien, ${fullName} choisit son mot de passe.` };
}

/** Renvoie le lien à un admin qui n'a pas encore choisi son mot de passe (invitation perdue ou expirée). */
export async function resendAdminInvite(formData: FormData) {
  const page = "/admin/equipe";
  const actor = await superAdmin();
  if (!actor) back(page, true);
  const id = text(formData, "id");
  if (!UUID_RE.test(id)) back(page, true);

  const admin = createAdminClient();
  const { data: target } = await admin.from("profiles").select("role, email, full_name, is_active, must_change_password").eq("id", id).maybeSingle();
  if (target?.role !== "admin" || !target.is_active || !target.must_change_password || !target.email) back(page, true);

  // Invitation jamais ouverte : on la renvoie. Déjà ouverte (adresse confirmée) : lien « nouveau mot de passe ».
  const invite = await admin.auth.admin.inviteUserByEmail(target.email);
  let failed = Boolean(invite.error);
  if (invite.error) {
    const reset = await admin.auth.resetPasswordForEmail(target.email);
    failed = Boolean(reset.error);
    if (reset.error) console.error("[admins] renvoi :", invite.error.message, "/", reset.error.message);
  }
  if (!failed) await logAdmin(actor, "admin_invitation_renvoyee", "profile", id, { email: target.email, nom: target.full_name });
  redirect(failed ? `${page}?erreur=email` : `${page}?invitation=renvoyee`);
}

// --- Paramètres de la boutique ---------------------------------------------------------------

/** Lignes d'horaires du formulaire (« Lun – Sam » / « 9h00 – 21h00 ») : autant que dans SettingsForm. */
const HOURS_ROWS = 4;

const SOCIAL_HOSTS: Record<SocialKey, RegExp> = {
  facebook: /(^|\.)(facebook\.com|fb\.com|fb\.me)$/,
  instagram: /(^|\.)instagram\.com$/,
  tiktok: /(^|\.)tiktok\.com$/,
};

/** Lien d'un réseau : vide (réseau masqué), l'adresse complète en https, ou null si ce n'est pas une page de ce réseau. */
function socialUrl(raw: string, key: SocialKey): string | null {
  if (!raw) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (!SOCIAL_HOSTS[key].test(url.hostname) || raw.length > 200) return null;
    url.protocol = "https:";
    return url.toString();
  } catch {
    return null;
  }
}

export async function saveSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await superAdmin();
  if (!actor) return { error: NOT_ALLOWED };

  const whatsappRaw = text(formData, "whatsapp_number");
  const address = text(formData, "shop_address").replace(/\s+/g, " ");
  const minutesRaw = text(formData, "payment_lock_minutes");
  const alert = text(formData, "alert_text").replace(/\s+/g, " ");
  const values: Record<string, string> = { whatsapp_number: whatsappRaw, shop_address: address, payment_lock_minutes: minutesRaw, alert_text: alert };

  const fieldErrors: FormState["fieldErrors"] = {};

  // Horaires : une ligne = des jours et des heures ; les lignes vides sont ignorées.
  const hours: { days: string; hours: string }[] = [];
  for (let i = 0; i < HOURS_ROWS; i++) {
    const days = text(formData, `hours_days_${i}`).replace(/\s+/g, " ");
    const time = text(formData, `hours_time_${i}`).replace(/\s+/g, " ");
    values[`hours_days_${i}`] = days;
    values[`hours_time_${i}`] = time;
    if (!days && !time) continue;
    if (!days || !time) fieldErrors[`hours_${i}`] = "Remplissez les jours et les heures (ou « fermé »), ou videz la ligne.";
    else if (days.length > 30 || time.length > 40) fieldErrors[`hours_${i}`] = "Ligne trop longue.";
    else hours.push({ days, hours: time });
  }
  if (hours.length === 0 && !Object.keys(fieldErrors).some((k) => k.startsWith("hours_"))) fieldErrors.hours_0 = "Indiquez au moins une ligne d'horaires.";

  // Réseaux : un lien vide masque l'icône du réseau sur le site.
  const socials = {} as Record<SocialKey, string>;
  for (const k of SOCIAL_KEYS) {
    const raw = text(formData, `social_${k}`);
    values[`social_${k}`] = raw;
    const url = socialUrl(raw, k);
    if (url === null) fieldErrors[`social_${k}`] = "Collez l'adresse de la page (copiée depuis l'application ou le navigateur), ou laissez vide.";
    else socials[k] = url;
  }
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
      { key: "opening_hours", value: hours, is_public: true, updated_at: now },
      { key: "social_links", value: socials, is_public: true, updated_at: now },
    ],
    { onConflict: "key" },
  );
  if (error) {
    console.error("[paramètres]", error.message);
    return { error: GENERIC_ERROR, values };
  }
  await logAdmin(actor, "parametres_modifies", "settings", "boutique", {
    whatsapp_number: whatsapp,
    payment_lock_minutes: minutes,
    horaires: hours.map((h) => `${h.days} : ${h.hours}`).join(" · "),
  });
  // Numéro, adresse, horaires et réseaux relus partout (en-tête, pied de page, contact…), et cette page aussi.
  updateTag(SHOP_TAG);
  return { success: "Paramètres enregistrés." };
}

// --- Catégories ----------------------------------------------------------------------------------------

/**
 * Nom, tranche d'âge, ordre et visibilité des catégories. Le formulaire envoie les catégories dans leur nouvel ordre
 * (`id` répété) ; la base vérifie tout de nouveau (save_categories) et inscrit les changements au journal.
 */
export async function saveCategories(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await superAdmin();
  if (!actor) return { error: NOT_ALLOWED };

  const ids = formData.getAll("id").filter((v): v is string => typeof v === "string" && UUID_RE.test(v));
  if (ids.length === 0 || new Set(ids).size !== ids.length) return { error: GENERIC_ERROR };
  const values: Record<string, string> = { order: ids.join(",") };
  const fieldErrors: FormState["fieldErrors"] = {};
  const rows = ids.map((id, i) => {
    const name = text(formData, `name_${id}`).replace(/\s+/g, " ");
    const ages = text(formData, `ages_${id}`).replace(/\s+/g, " ");
    const visible = formData.get(`visible_${id}`) === "1";
    Object.assign(values, { [`name_${id}`]: name, [`ages_${id}`]: ages, [`visible_${id}`]: visible ? "1" : "" });
    if (name.length < 2 || name.length > 40) fieldErrors[`name_${id}`] = "Entre 2 et 40 caractères.";
    if (ages.length > 30) fieldErrors[`ages_${id}`] = "30 caractères au plus.";
    return { id, name, ages, position: i + 1, is_active: visible };
  });
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };
  if (!rows.some((r) => r.is_active)) return { error: "Gardez au moins une catégorie visible sur le site.", values };

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_categories", { p_rows: rows });
  if (error) {
    const inUse = /CATEGORIE_EN_LIGNE:(.+)/.exec(error.message);
    if (inUse)
      return {
        error: `« ${inUse[1]} » a des articles en ligne : retirez-les du site, ou changez leur catégorie, avant de la masquer.`,
        values,
      };
    if (error.message.includes("CATEGORIES_TOUTES_MASQUEES")) return { error: "Gardez au moins une catégorie visible sur le site.", values };
    if (error.message.includes("RESERVE_SUPER_ADMIN")) return { error: NOT_ALLOWED, values };
    console.error("[catégories]", error.message);
    return { error: GENERIC_ERROR, values };
  }
  // Menus, accueil et filtres relus ; la page des paramètres aussi.
  updateTag(CATEGORIES_TAG);
  return { success: "Catégories enregistrées." };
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
