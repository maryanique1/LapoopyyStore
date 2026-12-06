// Branche l'adresse Gmail de la boutique dans Supabase : les e-mails de compte (inscription, mot de passe oublié,
// invitation d'un admin, changement d'adresse) partent de cette adresse, au nom de « Lapoopyy Store ».
//
// Lancer : npm run email:boutique
// Lit dans .env.local (jamais affichés) :
//   SHOP_EMAIL                 l'adresse Gmail de la boutique
//   SHOP_EMAIL_APP_PASSWORD    son « mot de passe d'application » Google (16 lettres, myaccount.google.com/apppasswords)
//   SUPABASE_ACCESS_TOKEN      jeton personnel Supabase (supabase.com/dashboard/account/tokens)
//
// Étapes : 1. connexion à Gmail avec ce mot de passe, et un e-mail d'essai envoyé à la boutique elle-même ;
//          2. réglage de l'envoi (SMTP) dans Supabase.
// Ensuite : npm run emails:auth -- --envoyer (les modèles d'e-mail aux couleurs de la boutique).
import { existsSync } from "node:fs";
import tls from "node:tls";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const HOST = "smtp.gmail.com";
const PORT = 465;
const SENDER_NAME = "Lapoopyy Store";
/** E-mails par heure au plus : 20 × 24 = 480 par jour, sous la limite d'envoi d'un compte Gmail (500 par jour). */
const PER_HOUR = 20;

const email = (process.env.SHOP_EMAIL ?? "").trim().toLowerCase();
const password = (process.env.SHOP_EMAIL_APP_PASSWORD ?? "").replace(/\s+/g, ""); // Google l'affiche en 4 groupes
const token = (process.env.SUPABASE_ACCESS_TOKEN ?? "").trim();
const ref = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://x").hostname.split(".")[0];

function stop(message) {
  console.error(message);
  process.exit(1);
}

const missing = [
  !email && "SHOP_EMAIL",
  !password && "SHOP_EMAIL_APP_PASSWORD",
  !token && "SUPABASE_ACCESS_TOKEN",
  (!ref || ref === "x") && "NEXT_PUBLIC_SUPABASE_URL",
].filter(Boolean);
if (missing.length) stop(`À ajouter dans .env.local : ${missing.join(", ")}.`);
if (!/^[^\s@]+@(gmail|googlemail)\.com$/.test(email)) stop(`SHOP_EMAIL doit être une adresse Gmail (…@gmail.com), pas « ${email} ».`);
if (!/^[a-z]{16}$/i.test(password)) {
  stop("SHOP_EMAIL_APP_PASSWORD : le mot de passe d'application Google fait 16 lettres (pas le mot de passe habituel du compte).");
}

// --- Supabase : le jeton marche-t-il ? -------------------------------------------------------------------------
const api = `https://api.supabase.com/v1/projects/${ref}/config/auth`;
const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
const before = await fetch(api, { headers });
if (!before.ok) stop(`Supabase refuse le jeton (SUPABASE_ACCESS_TOKEN) : ${before.status}. Créez-en un nouveau.`);

// --- Gmail : connexion et e-mail d'essai -------------------------------------------------------------------------

/** Conversation SMTP minimale (chiffrée de bout en bout, port 465). */
function smtp() {
  const socket = tls.connect({ host: HOST, port: PORT, servername: HOST });
  socket.setEncoding("utf8");
  let buffer = "";
  let waiting = null;
  const flush = () => {
    if (!waiting) return;
    const lines = buffer.split("\r\n");
    const last = lines.findIndex((l) => /^\d{3} /.test(l));
    if (last === -1) return;
    buffer = lines.slice(last + 1).join("\r\n");
    const reply = { code: Number(lines[last].slice(0, 3)), text: lines.slice(0, last + 1).map((l) => l.slice(4)).join(" ") };
    const done = waiting;
    waiting = null;
    done(reply);
  };
  socket.on("data", (d) => {
    buffer += d;
    flush();
  });
  const failure = new Promise((_, reject) => {
    socket.on("error", reject);
    socket.setTimeout(20_000, () => reject(new Error("Gmail ne répond pas (délai dépassé).")));
  });
  failure.catch(() => {});
  const read = () => Promise.race([new Promise((resolve) => ((waiting = resolve), flush())), failure]);
  return {
    read,
    send: (line) => (socket.write(`${line}\r\n`), read()),
    close: () => socket.end(),
  };
}

async function expect(reply, code, what) {
  const r = await reply;
  if (r.code !== code) throw new Error(`${what} : Gmail répond ${r.code} ${r.text}`);
}

const b64 = (s) => Buffer.from(s, "utf8").toString("base64");
const subject = `=?UTF-8?B?${b64("Lapoopyy Store : l'envoi des e-mails est branché")}?=`;
const message = [
  `From: ${SENDER_NAME} <${email}>`,
  `To: <${email}>`,
  `Subject: ${subject}`,
  `Date: ${new Date().toUTCString()}`,
  "MIME-Version: 1.0",
  "Content-Type: text/plain; charset=UTF-8",
  "Content-Transfer-Encoding: base64",
  "",
  b64(
    "Bonjour,\r\n\r\nCet e-mail d'essai vient du site Lapoopyy Store : l'adresse de la boutique peut envoyer les e-mails " +
      "des comptes clients (inscription, mot de passe oublié, invitation d'un admin).\r\n\r\nRien à faire.\r\n",
  ).replace(/.{76}/g, "$&\r\n"),
  ".",
].join("\r\n");

const s = smtp();
try {
  await expect(s.read(), 220, "Connexion");
  await expect(s.send("EHLO lapoopyy-store"), 250, "Présentation");
  await expect(s.send("AUTH LOGIN"), 334, "Connexion au compte");
  await expect(s.send(b64(email)), 334, "Adresse");
  const auth = await s.send(b64(password));
  if (auth.code !== 235) {
    s.close();
    stop(
      `Gmail refuse l'adresse ou le mot de passe (${auth.code}). Vérifiez SHOP_EMAIL, et que SHOP_EMAIL_APP_PASSWORD est bien ` +
        "un mot de passe d'application (myaccount.google.com/apppasswords, validation en deux étapes activée).",
    );
  }
  console.log(`Gmail : connexion réussie pour ${email}.`);
  await expect(s.send(`MAIL FROM:<${email}>`), 250, "Expéditeur");
  await expect(s.send(`RCPT TO:<${email}>`), 250, "Destinataire");
  await expect(s.send("DATA"), 354, "Message");
  await expect(s.send(message), 250, "Envoi");
  console.log(`Gmail : e-mail d'essai envoyé à ${email}.`);
  await s.send("QUIT").catch(() => {});
} catch (e) {
  stop(e instanceof Error ? e.message : String(e));
} finally {
  s.close();
}

// --- Supabase : envoi par Gmail -----------------------------------------------------------------------------------
const res = await fetch(api, {
  method: "PATCH",
  headers,
  body: JSON.stringify({
    smtp_admin_email: email,
    smtp_sender_name: SENDER_NAME,
    smtp_host: HOST,
    smtp_port: String(PORT),
    smtp_user: email,
    smtp_pass: password,
    rate_limit_email_sent: PER_HOUR,
  }),
});
if (!res.ok) {
  const err = await res.json().catch(() => ({}));
  stop(`Supabase refuse le réglage : ${res.status} ${err.message ?? err.error?.message ?? ""}`);
}
const after = await (await fetch(api, { headers })).json();
console.log(
  `Supabase : les e-mails de compte partent de « ${after.smtp_sender_name} <${after.smtp_admin_email}> » (${after.smtp_host}:${after.smtp_port}), ` +
    `${after.rate_limit_email_sent ?? "?"} e-mails par heure au plus.`,
);
console.log("Suite : npm run emails:auth -- --envoyer (modèles d'e-mail aux couleurs de la boutique).");
