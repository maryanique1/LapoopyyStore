import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export type Role = "client" | "admin" | "super_admin";

export type CurrentUser = {
  id: string;
  email: string;
  fullName: string;
  whatsappPhone: string;
  whatsappOptIn: boolean;
  deliveryArea: string;
  role: Role;
  mustChangePassword: boolean;
};

/**
 * Le compte connecté, ou null. Lit les cookies : à appeler sous <Suspense>,
 * dans une action serveur ou un gestionnaire de route.
 * Un compte désactivé est traité comme un visiteur. Mis en cache le temps d'une requête.
 */
export const getCurrentUser = cache(async function getCurrentUser(): Promise<CurrentUser | null> {
  if (!isSupabaseConfigured) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, whatsapp_phone, whatsapp_opt_in, delivery_area, email, role, is_active, must_change_password")
    .eq("id", userId)
    .maybeSingle();
  if (!profile || !profile.is_active) return null;

  return {
    id: userId,
    email: profile.email ?? String(data.claims.email ?? ""),
    fullName: profile.full_name,
    whatsappPhone: profile.whatsapp_phone,
    whatsappOptIn: profile.whatsapp_opt_in,
    deliveryArea: profile.delivery_area ?? "",
    role: profile.role as Role,
    mustChangePassword: profile.must_change_password,
  };
});

/**
 * Vrai si la session est celle d'un compte désactivé (jeton encore valide, profil inactif ou absent).
 * La connexion ne doit pas y renvoyer vers l'espace (qui renverrait à la connexion : boucle) mais afficher le formulaire.
 * Faux si la base ne répond pas : on ne déclare pas désactivé un compte qu'on n'a pas pu lire.
 */
export async function hasBlockedSession(): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return false;
  const { data: profile, error } = await supabase.from("profiles").select("is_active").eq("id", userId).maybeSingle();
  if (error) return false;
  return !profile || !profile.is_active;
}

/**
 * Vrai pour un compte créé à l'étape 1 de l'inscription (nom et email) qui n'a pas encore choisi son mot de passe.
 * Lu dans la session (métadonnées du compte), jamais dans un formulaire. Faux pour un compte Google.
 */
export async function signupNeedsPassword(): Promise<boolean> {
  const { data } = await (await createClient()).auth.getClaims();
  const meta = data?.claims?.user_metadata as Record<string, unknown> | undefined;
  return meta?.needs_password === true;
}

export function isAdminRole(role: Role) {
  return role === "admin" || role === "super_admin";
}

export const ROLE_LABEL: Record<Role, string> = { client: "Client", admin: "Admin", super_admin: "Super admin" };

/**
 * Le compte connecté, sinon renvoi vers la connexion (retour ensuite à `suite`).
 * Un compte au mot de passe temporaire doit d'abord choisir le sien.
 */
export async function requireUser(suite: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/connexion?suite=${encodeURIComponent(suite)}`);
  if (user.mustChangePassword) redirect("/compte/nouveau-mot-de-passe?premiere=1");
  return user;
}

/** L'espace d'un compte : le back-office pour l'équipe, l'espace client pour les clients. */
export function homeOf(role: Role) {
  return isAdminRole(role) ? "/admin" : "/compte";
}

/**
 * Réservé aux clients. L'équipe n'a que le back-office (pas de panier ni de commandes) :
 * un admin qui veut acheter crée un compte client avec une autre adresse email.
 * Un client sans numéro WhatsApp (compte créé avec Google) le donne d'abord : il est obligatoire.
 */
export async function requireClient(suite: string): Promise<CurrentUser> {
  const user = await requireUser(suite);
  if (isAdminRole(user.role)) redirect("/admin");
  if (!user.whatsappPhone) redirect(`/compte/finir-inscription?suite=${encodeURIComponent(suite)}`);
  return user;
}

/** Réservé aux admins et au super admin ; un client est renvoyé vers son espace. */
export async function requireAdmin(suite = "/admin"): Promise<CurrentUser> {
  const user = await requireUser(suite);
  if (!isAdminRole(user.role)) redirect("/compte");
  return user;
}

/** Réservé au super admin ; un admin est renvoyé au tableau de bord. */
export async function requireSuperAdmin(suite: string): Promise<CurrentUser> {
  const user = await requireAdmin(suite);
  if (user.role !== "super_admin") redirect("/admin");
  return user;
}
