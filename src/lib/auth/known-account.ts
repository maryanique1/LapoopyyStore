import "server-only";
import { cookies } from "next/headers";

/**
 * Témoin « un compte a déjà été utilisé sur cet appareil » : l'en-tête propose alors « Connexion »
 * plutôt que « Créer un compte ». Ne contient rien de personnel ; survit à la déconnexion.
 */
const KNOWN_ACCOUNT_COOKIE = "lps_compte";

/** À appeler dans une action serveur ou un gestionnaire de route, après une connexion ou une inscription. */
export async function rememberAccount() {
  (await cookies()).set(KNOWN_ACCOUNT_COOKIE, "1", {
    path: "/",
    maxAge: 60 * 60 * 24 * 400,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
}

/** Lit les cookies : à appeler sous <Suspense>. */
export async function hasKnownAccount() {
  return (await cookies()).has(KNOWN_ACCOUNT_COOKIE);
}
