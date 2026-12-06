// E-mails de compte (Supabase Auth) aux couleurs de Lapoopyy Store.
// Lancer : npm run emails:auth            → écrit les modèles dans supabase/templates/ (pour relire ou coller à la main)
//          npm run emails:auth -- --envoyer → les envoie aussi au projet Supabase, avec l'adresse du site
//            (lit SUPABASE_ACCESS_TOKEN dans .env.local : jeton personnel, supabase.com/dashboard/account/tokens).
//
// Les liens arrivent sur /auth/confirm avec ?token_hash=…&type=… : le lien marche même ouvert sur un autre
// appareil que celui de l'inscription. Ils partent de l'adresse du site réglée dans Supabase (« Site URL »).
//
// Le numéro WhatsApp et l'adresse du pied des e-mails sont lus dans « Paramètres boutique » au moment de lancer
// le script : après un changement de numéro ou d'adresse, relancer `npm run emails:auth -- --envoyer`.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const SITE = "https://lapoopyy-store.vercel.app";

/** Coordonnées des paramètres (lecture publique) ; celles d'origine si la base ne répond pas. */
async function shopContact() {
  const fallback = { phone: "+2290153765252", address: "" };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    console.warn("Paramètres non lus (adresse Supabase ou clé publique absente) : coordonnées d'origine.");
    return fallback;
  }
  const res = await fetch(`${url}/rest/v1/settings?select=key,value&key=in.(whatsapp_number,shop_address)`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  }).catch(() => null);
  if (!res?.ok) {
    console.warn(`Paramètres non lus (${res?.status ?? "réseau"}) : coordonnées d'origine.`);
    return fallback;
  }
  const rows = await res.json();
  const get = (k) => {
    const v = rows.find((r) => r.key === k)?.value;
    return typeof v === "string" ? v.trim() : "";
  };
  return { phone: get("whatsapp_number") || fallback.phone, address: get("shop_address") };
}

/** Texte sûr dans le HTML, accents en entités (comme le reste des modèles : lus partout, quel que soit l'encodage). */
const escapeHtml = (s) =>
  s
    .replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c])
    .replace(/[^\x00-\x7f]/gu, (c) => `&#${c.codePointAt(0)};`);

const contact = await shopContact();
const digits = contact.phone.replace(/\D/g, "");
/** « +229 01 53 76 52 52 » (comme sur le site). */
const WHATSAPP = {
  digits,
  display: digits.startsWith("229") ? `+229 ${digits.slice(3).replace(/(\d{2})(?=\d)/g, "$1 ")}` : `+${digits}`,
};
const ADDRESS = contact.address ? escapeHtml(contact.address) : "Fidjross&egrave;, Cotonou";
console.log(`Pied des e-mails : ${contact.address || "Fidjrossè, Cotonou"} · WhatsApp ${WHATSAPP.display}`);
const FONT = "'Nunito','Arial Rounded MT Bold','Helvetica Neue',Arial,sans-serif";
const C = { jaune: "#f8cc00", ciel: "#009bf5", rose: "#ff0080", vert: "#53c900", marine: "#101a3d", encre: "#2d2d2d", gris: "#6b6b6b", rosePale: "#fde7f4", lien: "#0a5f8f" };

/** Espace insécable avant ! ? : ; (typographie française). */
const fr = (text) => text.replace(/ ([!?:;])/g, "&nbsp;$1");

const link = (type) => `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=${type}`;

/** Modèles : nom Supabase, objet, titre, paragraphes, bouton, type du lien, mot de la fin. */
const TEMPLATES = [
  {
    name: "confirmation",
    subject: "Confirmez votre adresse e-mail · Lapoopyy Store",
    title: "Bienvenue chez Lapoopyy Store !",
    body: [
      "Plus qu'une étape : confirmez votre adresse e-mail pour activer votre compte.",
      "Vous pourrez ensuite commander vos articles préférés et suivre vos commandes.",
    ],
    button: "Confirmer mon adresse",
    type: "email",
    ignore: "Vous n'avez pas créé de compte ? Ignorez simplement cet e-mail.",
  },
  {
    name: "recovery",
    subject: "Choisissez un nouveau mot de passe · Lapoopyy Store",
    title: "Mot de passe oublié ?",
    body: ["Pas de souci : ce bouton vous permet d'en choisir un nouveau. Le lien ne sert qu'une fois."],
    button: "Choisir un nouveau mot de passe",
    type: "recovery",
    ignore: "Vous n'avez rien demandé ? Ignorez cet e-mail : votre mot de passe ne change pas.",
  },
  {
    name: "magic_link",
    subject: "Votre lien de connexion · Lapoopyy Store",
    title: "Votre lien de connexion",
    body: ["Ce bouton vous connecte directement à votre compte Lapoopyy Store. Le lien ne sert qu'une fois."],
    button: "Me connecter",
    type: "email",
    ignore: "Vous n'avez rien demandé ? Ignorez cet e-mail.",
  },
  {
    name: "invite",
    subject: "Votre accès à Lapoopyy Store",
    title: "Vous êtes invité(e) !",
    body: ["Un compte Lapoopyy Store a été créé pour vous. Ouvrez-le avec ce bouton, puis choisissez votre mot de passe."],
    button: "Accepter l'invitation",
    type: "invite",
    ignore: "Vous ne vous attendiez pas à cette invitation ? Ignorez cet e-mail.",
  },
  {
    name: "email_change",
    subject: "Confirmez votre nouvelle adresse e-mail · Lapoopyy Store",
    title: "Nouvelle adresse e-mail",
    body: ["Vous avez demandé à remplacer {{ .Email }} par {{ .NewEmail }} sur votre compte Lapoopyy Store. Confirmez avec ce bouton."],
    button: "Confirmer la nouvelle adresse",
    type: "email_change",
    ignore: "Vous n'avez rien demandé ? Ignorez cet e-mail : votre adresse ne change pas.",
  },
];

const p = (text, style = "") =>
  `<p style="margin:0 0 14px;font-family:${FONT};font-size:16px;line-height:1.6;color:${C.encre};${style}">${fr(text)}</p>`;

function html(t) {
  const href = link(t.type);
  const stripe = [C.jaune, C.ciel, C.rose, C.vert]
    .map((c) => `<td width="25%" height="6" style="background:${c};font-size:0;line-height:0;">&nbsp;</td>`)
    .join("");
  const wordmark = [
    ["La", C.jaune],
    ["p", C.ciel],
    ["oo", C.rose],
    ["p", C.jaune],
    ["yy", C.vert],
  ]
    .map(([s, c]) => `<span style="color:${c};">${s}</span>`)
    .join("");

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${t.subject}</title>
<link href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;700;800;900&display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background:${C.rosePale};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.rosePale};">
<tr><td align="center" style="padding:32px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:#ffffff;border-radius:24px;overflow:hidden;">
  <tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${stripe}</tr></table></td></tr>
  <tr><td align="center" style="padding:30px 32px 6px;font-family:${FONT};">
    <div style="font-size:36px;font-weight:900;line-height:1;letter-spacing:-0.5px;">${wordmark}</div>
    <div style="margin-top:3px;font-size:15px;font-weight:700;color:${C.marine};">&mdash; Store &mdash;</div>
  </td></tr>
  <tr><td style="padding:26px 40px 4px;">
    <h1 style="margin:0 0 14px;font-family:${FONT};font-size:25px;line-height:1.25;font-weight:900;color:${C.marine};">${fr(t.title)}</h1>
    ${p("Bonjour{{ if .Data.full_name }} {{ .Data.full_name }}{{ end }},")}
    ${t.body.map((b) => p(b)).join("\n    ")}
  </td></tr>
  <tr><td align="center" style="padding:12px 40px 6px;">
    <a href="${href}" style="display:inline-block;background:${C.rose};color:#ffffff;text-decoration:none;font-family:${FONT};font-size:16px;font-weight:800;line-height:1;padding:16px 32px;border-radius:999px;">${t.button}</a>
  </td></tr>
  <tr><td style="padding:20px 40px 0;">
    ${p(`Le bouton ne marche pas ? Copiez ce lien dans votre navigateur :<br><a href="${href}" style="color:${C.lien};word-break:break-all;">${href}</a>`, `font-size:13px;color:${C.gris};`)}
    ${p(t.ignore, `font-size:13px;color:${C.gris};margin-bottom:28px;`)}
  </td></tr>
  <tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${stripe}</tr></table></td></tr>
  <tr><td align="center" style="background:${C.marine};padding:22px 32px;font-family:${FONT};font-size:13px;line-height:1.7;color:#ffffff;">
    <strong>Lapoopyy Store</strong> &middot; la mode des enfants de 0 &agrave; 12 ans<br>
    ${ADDRESS} &middot; WhatsApp <a href="https://wa.me/${WHATSAPP.digits}" style="color:${C.jaune};text-decoration:none;white-space:nowrap;">${WHATSAPP.display}</a><br>
    <a href="{{ .SiteURL }}" style="color:${C.jaune};">Visiter la boutique</a>
  </td></tr>
</table>
</td></tr>
</table>
</body>
</html>
`;
}

const dir = join("supabase", "templates");
mkdirSync(dir, { recursive: true });
for (const t of TEMPLATES) writeFileSync(join(dir, `${t.name}.html`), html(t));
console.log(`Modèles écrits dans ${dir} : ${TEMPLATES.map((t) => t.name).join(", ")}.`);

if (process.argv.includes("--envoyer")) {
  const token = process.env.SUPABASE_ACCESS_TOKEN;
  const ref = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://x").hostname.split(".")[0];
  if (!token || !ref) {
    console.error("SUPABASE_ACCESS_TOKEN ou NEXT_PUBLIC_SUPABASE_URL manquante dans .env.local.");
    process.exit(1);
  }
  const api = `https://api.supabase.com/v1/projects/${ref}/config/auth`;
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

  const current = await fetch(api, { headers });
  if (!current.ok) throw new Error(`Lecture de la configuration : ${current.status} ${await current.text()}`);
  const config = await current.json();
  const allow = new Set((config.uri_allow_list ?? "").split(",").map((s) => s.trim()).filter(Boolean));
  for (const u of [`${SITE}/**`, "http://localhost:3000/**"]) allow.add(u);

  const patch = (body) => fetch(api, { method: "PATCH", headers, body: JSON.stringify(body) });

  // 1. L'adresse du site et les adresses de retour (possible sur toutes les offres).
  const urls = { site_url: SITE, uri_allow_list: [...allow].join(",") };
  const urlsRes = await patch(urls);
  if (!urlsRes.ok) throw new Error(`Adresses : ${urlsRes.status} ${await urlsRes.text()}`);
  console.log(`Adresse du site : ${SITE} (avant : ${config.site_url}). Adresses de retour : ${urls.uri_allow_list}.`);

  // 2. Les modèles : Supabase les refuse sur l'offre gratuite tant que l'envoi passe par son service par défaut
  //    (il faut d'abord brancher un service d'envoi : Authentication › Emails › SMTP Settings).
  const templates = {};
  for (const t of TEMPLATES) {
    templates[`mailer_subjects_${t.name}`] = t.subject;
    templates[`mailer_templates_${t.name}_content`] = html(t);
  }
  const tplRes = await patch(templates);
  if (tplRes.ok) console.log(`${TEMPLATES.length} modèles d'e-mail en place.`);
  else {
    const err = await tplRes.json().catch(() => ({}));
    if (err.error?.code === "entitlement_required") {
      console.error("Modèles refusés : brancher d'abord l'e-mail de la boutique (npm run email:boutique), puis relancer cette commande.");
      process.exit(2);
    }
    throw new Error(`Modèles : ${tplRes.status} ${JSON.stringify(err)}`);
  }
}
