import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { rememberAccount } from "@/lib/auth/known-account";
import { safeNext } from "@/lib/auth/redirect";
import { createClient } from "@/lib/supabase/server";

const OTP_TYPES: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

/**
 * Arrivée depuis un lien reçu par email (confirmation d'inscription, mot de passe oublié,
 * lien de connexion admin). Ouvre la session puis renvoie vers ?suite=…
 * Deux formes de lien : ?token_hash=…&type=… (modèles d'email du site) ou ?code=… (lien Supabase par défaut).
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;
  const code = params.get("code");
  const next = safeNext(params.get("suite")) ?? (type === "recovery" ? "/compte/nouveau-mot-de-passe" : "/compte");

  const supabase = await createClient();
  let ok = false;
  if (tokenHash && type && OTP_TYPES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    ok = !error;
    if (error) console.error("[auth/confirm] verifyOtp :", error.code, error.message);
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
    if (error) console.error("[auth/confirm] exchangeCode :", error.code, error.message);
  }

  if (ok) await rememberAccount();
  const target = new URL(ok ? next : "/connexion?lien=invalide", request.nextUrl.origin);
  return NextResponse.redirect(target);
}
