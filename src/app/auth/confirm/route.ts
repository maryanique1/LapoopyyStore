import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { rememberAccount } from "@/lib/auth/known-account";
import { safeNext } from "@/lib/auth/redirect";
import { homeOf, isAdminRole, type Role } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

const OTP_TYPES: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

/**
 * Arrivée depuis un lien reçu par email (confirmation d'inscription, mot de passe oublié,
 * lien de connexion admin) ou au retour de Google. Ouvre la session puis renvoie vers ?suite=…
 * Deux formes : ?token_hash=…&type=… (modèles d'email du site) ou ?code=… (Google, lien Supabase par défaut).
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;
  const code = params.get("code");
  const suite = safeNext(params.get("suite"));
  const go = (path: string) => NextResponse.redirect(new URL(path, request.nextUrl.origin));

  // Retour de Google sans code : la personne a annulé, ou Google a refusé.
  if (params.get("error")) {
    console.error("[auth/confirm] retour du fournisseur :", params.get("error"), params.get("error_description"));
    return go(`/connexion?google=annule${suite ? `&suite=${encodeURIComponent(suite)}` : ""}`);
  }

  const supabase = await createClient();
  let userId: string | undefined;
  if (tokenHash && type && OTP_TYPES.includes(type)) {
    const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    userId = data.user?.id;
    if (error) console.error("[auth/confirm] verifyOtp :", error.code, error.message);
  } else if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    userId = data.user?.id;
    if (error) console.error("[auth/confirm] exchangeCode :", error.code, error.message);
  }
  if (!userId) return go("/connexion?lien=invalide");
  await rememberAccount();

  // Mêmes règles qu'à la connexion par mot de passe : compte désactivé, mot de passe temporaire, espace selon le rôle.
  const { data: profile } = await supabase
    .from("profiles")
    .select("is_active, must_change_password, role, whatsapp_phone")
    .eq("id", userId)
    .maybeSingle();
  if (profile && !profile.is_active) {
    await supabase.auth.signOut();
    return go("/connexion?compte=desactive");
  }
  if (type === "recovery") return go(suite ?? "/compte/nouveau-mot-de-passe");
  if (profile?.must_change_password) return go("/compte/nouveau-mot-de-passe?premiere=1");

  const role = (profile?.role ?? "client") as Role;
  const next = suite ?? homeOf(role);
  // Première connexion avec Google : pas encore de numéro WhatsApp, on le demande avant tout.
  if (!isAdminRole(role) && !profile?.whatsapp_phone) {
    return go(`/compte/finir-inscription?suite=${encodeURIComponent(next)}`);
  }
  return go(next);
}
