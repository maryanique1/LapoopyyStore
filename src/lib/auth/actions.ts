"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { authErrorMessage, GENERIC_ERROR } from "@/lib/auth/errors";
import { rememberAccount } from "@/lib/auth/known-account";
import type { FormState } from "@/lib/auth/form-state";
import { safeNext } from "@/lib/auth/redirect";
import { getCurrentUser, isAdminRole, signupNeedsPassword, type Role } from "@/lib/auth/session";
import { siteUrl } from "@/lib/env";
import { normalizeWhatsapp } from "@/lib/phone";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PASSWORD_MIN = 8;

function text(formData: FormData, name: string) {
  const v = formData.get(name);
  return typeof v === "string" ? v.trim() : "";
}

function confirmUrl(next: string) {
  return `${siteUrl}/auth/confirm?suite=${encodeURIComponent(next)}`;
}

/**
 * Nom et numéro WhatsApp (inscription, fin d'inscription, profil) : mêmes règles partout.
 * Inscrit les erreurs dans `fieldErrors` et renvoie le numéro au format international (null s'il est faux).
 */
function checkIdentity(fullName: string, whatsappRaw: string, fieldErrors: NonNullable<FormState["fieldErrors"]>) {
  if (fullName.length < 2) fieldErrors.full_name = "Indiquez votre nom.";
  else if (fullName.length > 80) fieldErrors.full_name = "Nom trop long (80 caractères au plus).";
  const whatsapp = normalizeWhatsapp(whatsappRaw);
  if (!whatsapp) fieldErrors.whatsapp = "Numéro WhatsApp non valide. Exemple : 01 97 00 00 00, ou +33 6 12 34 56 78.";
  return whatsapp;
}

// --- Connexion ---------------------------------------------------------------

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = text(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const suite = safeNext(formData.get("suite"));
  const values = { email };

  const fieldErrors: FormState["fieldErrors"] = {};
  if (!EMAIL_RE.test(email)) fieldErrors.email = "Saisissez votre adresse email.";
  if (!password) fieldErrors.password = "Saisissez votre mot de passe.";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: authErrorMessage(error), values };

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_active, must_change_password, temp_password_expires_at, role")
    .eq("id", data.user.id)
    .maybeSingle();
  if (profile && !profile.is_active) {
    await supabase.auth.signOut();
    return { error: "Ce compte est désactivé. Écrivez-nous sur WhatsApp.", values };
  }
  // Mot de passe provisoire (compte créé par le super admin) : valable jusqu'à sa date limite seulement.
  if (profile?.must_change_password && profile.temp_password_expires_at && new Date(profile.temp_password_expires_at).getTime() < Date.now()) {
    await supabase.auth.signOut();
    return { error: "Ce mot de passe provisoire a expiré. Demandez-en un nouveau au super admin, ou utilisez « Mot de passe oublié ».", values };
  }
  await rememberAccount();
  if (profile?.must_change_password) redirect("/compte/nouveau-mot-de-passe?premiere=1");
  // Sans page de retour demandée : l'équipe arrive au back-office, les clients dans leur espace.
  redirect(suite ?? (profile && isAdminRole(profile.role as Role) ? "/admin" : "/compte"));
}

// --- Inscription, en deux étapes ---------------------------------------------
// 1. Le nom et l'email (ou Google) : le compte est créé, un lien part par email pour confirmer l'adresse.
// 2. Le lien ouvert, /compte/finir-inscription demande le numéro WhatsApp et le mot de passe
//    (pas de mot de passe pour un compte Google : Google s'en charge).

export async function startSignup(_prev: FormState, formData: FormData): Promise<FormState> {
  const fullName = text(formData, "full_name").replace(/\s+/g, " ");
  const email = text(formData, "email").toLowerCase();
  const next = safeNext(formData.get("suite")) ?? "/compte";
  const values = { full_name: fullName, email };

  const fieldErrors: FormState["fieldErrors"] = {};
  if (fullName.length < 2) fieldErrors.full_name = "Indiquez votre nom.";
  else if (fullName.length > 80) fieldErrors.full_name = "Nom trop long (80 caractères au plus).";
  if (!EMAIL_RE.test(email)) fieldErrors.email = "Adresse email non valide.";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  // Adresse déjà inscrite : un lien de connexion part à la place (même réponse : on ne révèle pas qui est inscrit).
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: true,
      emailRedirectTo: confirmUrl(next),
      data: { full_name: fullName, needs_password: true },
    },
  });
  if (error) return { error: authErrorMessage(error), values };
  await rememberAccount();
  return {
    success: `Votre compte est créé. Nous avons envoyé un lien à ${email} : ouvrez-le pour continuer. Il restera votre numéro WhatsApp et votre mot de passe.`,
    values,
  };
}

// --- Connexion avec Google ---------------------------------------------------

/**
 * « Continuer avec Google » : part chez Google, qui renvoie sur /auth/confirm avec un code ; la session s'ouvre là.
 * Premier passage : le compte est créé (client), puis /compte/finir-inscription demande le numéro WhatsApp.
 */
export async function signInWithGoogle(formData: FormData) {
  const suite = safeNext(formData.get("suite"));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: suite ? confirmUrl(suite) : `${siteUrl}/auth/confirm`,
      // Toujours proposer le choix du compte Google (téléphone partagé en famille).
      queryParams: { prompt: "select_account" },
    },
  });
  if (error || !data.url) {
    console.error("[auth] Google :", error?.message);
    redirect(`/connexion?google=erreur${suite ? `&suite=${encodeURIComponent(suite)}` : ""}`);
  }
  redirect(data.url);
}

/** Inscription, étape 2 (et première connexion avec Google) : numéro WhatsApp, accord pour les alertes, mot de passe. */
export async function finishSignup(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/connexion?suite=/compte/finir-inscription");

  const fullName = text(formData, "full_name").replace(/\s+/g, " ");
  const whatsappRaw = text(formData, "whatsapp");
  const password = String(formData.get("password") ?? "");
  const optIn = formData.get("whatsapp_opt_in") === "on";
  const next = safeNext(formData.get("suite")) ?? "/compte";
  const values = { full_name: fullName, whatsapp: whatsappRaw, whatsapp_opt_in: optIn ? "on" : "" };
  const needsPassword = await signupNeedsPassword();

  const fieldErrors: FormState["fieldErrors"] = {};
  const whatsapp = checkIdentity(fullName, whatsappRaw, fieldErrors);
  if (needsPassword && password.length < PASSWORD_MIN) fieldErrors.password = `Au moins ${PASSWORD_MIN} caractères.`;
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  const supabase = await createClient();
  if (needsPassword) {
    const { error } = await supabase.auth.updateUser({ password, data: { needs_password: false } });
    if (error) return { error: authErrorMessage(error), values };
    // La session garde une copie des métadonnées du compte : relue, elle ne redemande plus le mot de passe.
    await supabase.auth.refreshSession();
  }
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: fullName, whatsapp_phone: whatsapp, whatsapp_opt_in: optIn })
    .eq("id", user.id);
  if (error) {
    console.error("[auth] fin d'inscription :", error.message);
    return { error: GENERIC_ERROR, values };
  }
  redirect(next);
}

// --- Mot de passe oublié -----------------------------------------------------

export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = text(formData, "email").toLowerCase();
  const values = { email };
  if (!EMAIL_RE.test(email)) return { fieldErrors: { email: "Adresse email non valide." }, values };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: confirmUrl("/compte/nouveau-mot-de-passe"),
  });
  if (error) return { error: authErrorMessage(error), values };

  // Même réponse qu'un compte existe ou non : on ne révèle pas qui est inscrit.
  return {
    success: `Si un compte existe avec ${email}, un email vient de partir. Ouvrez le lien qu'il contient pour choisir un nouveau mot de passe.`,
    values,
  };
}

// --- Nouveau mot de passe (personne connectée, ou arrivée par le lien reçu) ---

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const password = String(formData.get("password") ?? "");
  if (password.length < PASSWORD_MIN) {
    return { fieldErrors: { password: `Au moins ${PASSWORD_MIN} caractères.` } };
  }

  const user = await getCurrentUser();
  if (!user) redirect("/connexion?suite=/compte/nouveau-mot-de-passe");

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: authErrorMessage(error) };

  if (user.mustChangePassword) {
    // Colonne non modifiable par le client lui-même : passage par la clé serveur.
    const { error: flagError } = await createAdminClient()
      .from("profiles")
      .update({ must_change_password: false, temp_password_expires_at: null })
      .eq("id", user.id);
    if (flagError) {
      console.error("[auth] must_change_password :", flagError.message);
      return { error: GENERIC_ERROR };
    }
  }
  redirect(isAdminRole(user.role) ? "/admin?mdp=ok" : "/compte?mdp=ok");
}

// --- Profil ------------------------------------------------------------------

export async function updateProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/connexion?suite=/compte");

  const fullName = text(formData, "full_name").replace(/\s+/g, " ");
  const whatsappRaw = text(formData, "whatsapp");
  const deliveryArea = text(formData, "delivery_area").replace(/\s+/g, " ");
  const optIn = formData.get("whatsapp_opt_in") === "on";
  const values = { full_name: fullName, whatsapp: whatsappRaw, delivery_area: deliveryArea, whatsapp_opt_in: optIn ? "on" : "" };

  const fieldErrors: FormState["fieldErrors"] = {};
  const whatsapp = checkIdentity(fullName, whatsappRaw, fieldErrors);
  if (deliveryArea.length > 200) fieldErrors.delivery_area = "Adresse trop longue (200 caractères au plus).";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  // Le formulaire de l'équipe n'a ni adresse de livraison ni choix des alertes WhatsApp : ces champs restent intacts.
  const changes = isAdminRole(user.role)
    ? { full_name: fullName, whatsapp_phone: whatsapp }
    : { full_name: fullName, whatsapp_phone: whatsapp, delivery_area: deliveryArea || null, whatsapp_opt_in: optIn };
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update(changes).eq("id", user.id);
  if (error) {
    console.error("[profil] mise à jour :", error.message);
    return { error: GENERIC_ERROR, values };
  }
  refresh();
  return { success: "Profil enregistré.", values: { ...values, whatsapp: whatsapp! } };
}

// --- Déconnexion -------------------------------------------------------------

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

// --- Suppression du compte (client) ------------------------------------------

const DELETE_ERRORS: Record<string, string> = {
  COMMANDE_EN_COURS:
    "Vous avez une commande en cours : vous pourrez supprimer votre compte une fois qu'elle sera terminée ou annulée. Besoin d'aide ? Écrivez-nous sur WhatsApp.",
  RESERVE_CLIENT: "Un compte de l'équipe ne se supprime pas ici.",
  COMPTE_DESACTIVE: "Ce compte est déjà fermé.",
};

/**
 * Le client supprime son compte : refusé tant qu'une commande est en cours. Le compte est fermé (plus de connexion)
 * mais la boutique garde ses informations et ses commandes ; elle peut le rouvrir à sa demande.
 */
export async function deleteMyAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/connexion?suite=/compte/profil");
  if (formData.get("confirmation") !== "on") return { error: "Cochez la case pour confirmer la suppression." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_my_account");
  if (error) {
    const code = Object.keys(DELETE_ERRORS).find((k) => error.message.includes(k));
    if (!code) console.error("[compte] suppression :", error.message);
    return { error: code ? DELETE_ERRORS[code] : GENERIC_ERROR };
  }
  // Coupe aussi la connexion côté Supabase Auth (mot de passe, Google, liens par email).
  const { error: banError } = await createAdminClient().auth.admin.updateUserById(user.id, { ban_duration: "876000h" });
  if (banError) console.error("[compte] suppression, blocage :", banError.message);
  await supabase.auth.signOut();
  redirect("/connexion?compte=supprime");
}
