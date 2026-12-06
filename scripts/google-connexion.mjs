// Active « Continuer avec Google » (connexion et inscription) dans Supabase.
//
// Lancer : npm run google:connexion
// Lit dans .env.local (jamais affichés) :
//   GOOGLE_CLIENT_ID        identifiant client OAuth (Google Cloud › API et services › Identifiants), …apps.googleusercontent.com
//   GOOGLE_CLIENT_SECRET    code secret de ce client
//   SUPABASE_ACCESS_TOKEN   jeton personnel Supabase (supabase.com/dashboard/account/tokens)
// Sans ces valeurs, le script affiche ce qu'il faut créer chez Google (dont l'adresse de retour à coller).
// Le bouton apparaît ensuite tout seul sur les pages Connexion et Créer un compte (dans les minutes qui suivent).
import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const ref = supabaseUrl ? new URL(supabaseUrl).hostname.split(".")[0] : "";
const callback = `${supabaseUrl}/auth/v1/callback`;
const clientId = (process.env.GOOGLE_CLIENT_ID ?? "").trim();
const secret = (process.env.GOOGLE_CLIENT_SECRET ?? "").trim();
const token = (process.env.SUPABASE_ACCESS_TOKEN ?? "").trim();

function stop(message) {
  console.error(message);
  process.exit(1);
}

if (!ref) stop("NEXT_PUBLIC_SUPABASE_URL manque dans .env.local.");
if (!clientId || !secret) {
  stop(
    [
      "À créer chez Google (console.cloud.google.com, avec le compte Google de la boutique) :",
      "  1. API et services › Écran de consentement OAuth : type « Externe », nom « Lapoopyy Store », e-mail de la boutique.",
      "  2. API et services › Identifiants › Créer des identifiants › ID client OAuth › Application Web.",
      `  3. URI de redirection autorisés : ${callback}`,
      "  4. Copier l'ID client et le code secret dans .env.local : GOOGLE_CLIENT_ID=… et GOOGLE_CLIENT_SECRET=…",
      "Puis relancer : npm run google:connexion",
    ].join("\n"),
  );
}
if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(clientId)) stop("GOOGLE_CLIENT_ID doit finir par .apps.googleusercontent.com.");
if (!token) stop("SUPABASE_ACCESS_TOKEN manque dans .env.local (supabase.com/dashboard/account/tokens).");

const api = `https://api.supabase.com/v1/projects/${ref}/config/auth`;
const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
const res = await fetch(api, {
  method: "PATCH",
  headers,
  body: JSON.stringify({ external_google_enabled: true, external_google_client_id: clientId, external_google_secret: secret }),
});
if (!res.ok) {
  const err = await res.json().catch(() => ({}));
  stop(`Supabase refuse le réglage : ${res.status} ${err.message ?? ""}`);
}

// Vérification publique : ce que le site lit pour afficher le bouton.
const settings = await (
  await fetch(`${supabaseUrl}/auth/v1/settings`, { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "" } })
).json();
console.log(
  settings.external?.google
    ? "Connexion avec Google activée : le bouton « Continuer avec Google » apparaît sur Connexion et Créer un compte."
    : "Réglage envoyé, mais Supabase n'annonce pas encore Google : réessayez dans une minute.",
);
console.log(`Rappel : chez Google, l'URI de redirection autorisé doit être ${callback}`);
