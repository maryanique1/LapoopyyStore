"use server";

import { redirect } from "next/navigation";
import { logAdmin } from "@/lib/admin-log";
import { getCurrentUser, isAdminRole } from "@/lib/auth/session";
import { UUID_RE } from "@/lib/order-errors";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Désactive ou réactive un compte client (fausses captures, abus… ; ou réouverture d'un compte supprimé par le client,
 * à sa demande) : un client désactivé ne peut plus se connecter
 * ni commander ; ses commandes restent. Toute l'équipe peut le faire ; chaque changement est inscrit au journal.
 * Retour à la liste (même recherche), avec ?erreur=1 si rien n'a changé.
 */
export async function setClientActive(formData: FormData) {
  const q = String(formData.get("q") ?? "").trim().slice(0, 60);
  function back(failed = false): never {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (failed) params.set("erreur", "1");
    const search = params.toString();
    redirect(`/admin/clients${search ? `?${search}` : ""}`);
  }

  const actor = await getCurrentUser();
  if (!actor || !isAdminRole(actor.role) || actor.mustChangePassword) back(true);
  const id = String(formData.get("id") ?? "");
  const active = formData.get("active") === "1";
  if (!UUID_RE.test(id)) back(true);

  const admin = createAdminClient();
  const { data: target } = await admin.from("profiles").select("role, email, full_name").eq("id", id).maybeSingle();
  if (target?.role !== "client") back(true); // jamais un membre de l'équipe

  // Réactiver un compte supprimé par le client (à sa demande) le rouvre.
  const { error } = await admin.from("profiles").update(active ? { is_active: true, deleted_at: null } : { is_active: false }).eq("id", id);
  if (error) {
    console.error("[clients] is_active :", error.message);
    back(true);
  }
  // Coupe aussi la connexion et le renouvellement de session côté Supabase Auth.
  const { error: banError } = await admin.auth.admin.updateUserById(id, { ban_duration: active ? "none" : "876000h" });
  if (banError) console.error("[clients] ban :", banError.message);

  await logAdmin(actor, active ? "client_reactive" : "client_desactive", "profile", id, { email: target.email, nom: target.full_name });
  back(Boolean(banError));
}
