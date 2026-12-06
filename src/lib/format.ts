// Affichage des montants, dates et statuts, en français et à l'heure du Bénin.

const TIME_ZONE = "Africa/Porto-Novo";

const fcfa = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 1 });

/** 125 000 FCFA */
export function formatFcfa(amount: number | string | null | undefined) {
  return `${fcfa.format(Number(amount ?? 0))} FCFA`;
}

/** 1,2 k ou 125 k : pour les axes et les petites étiquettes. */
export function formatCompact(value: number) {
  return compact.format(value);
}

export function formatNumber(value: number | string | null | undefined) {
  return fcfa.format(Number(value ?? 0));
}

const dateFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: TIME_ZONE });
const dateTimeFmt = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: TIME_ZONE,
});
const longDateFmt = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: TIME_ZONE });
const monthYearFmt = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: TIME_ZONE });
const dayFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });

/** « samedi » → « Samedi » */
export function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** 5 déc. 2026 */
export function formatDate(value: string | Date) {
  return dateFmt.format(new Date(value));
}

/** 5 déc., 14:32 */
export function formatDateTime(value: string | Date) {
  return dateTimeFmt.format(new Date(value));
}

/** samedi 5 décembre */
export function formatLongDate(value: string | Date) {
  return longDateFmt.format(new Date(value));
}

/** décembre 2026 */
export function formatMonthYear(value: string | Date) {
  return monthYearFmt.format(new Date(value));
}

/** Jour calendaire « 2026-12-05 » (déjà au Bénin) : 5 déc. */
export function formatDay(isoDay: string) {
  return dayFmt.format(new Date(`${isoDay}T00:00:00Z`));
}

/** « il y a 3 min », « dans 12 min » */
export function formatRelative(value: string | Date, now = Date.now()) {
  const minutes = Math.round((new Date(value).getTime() - now) / 60000);
  const rtf = new Intl.RelativeTimeFormat("fr-FR", { numeric: "auto" });
  if (Math.abs(minutes) < 60) return rtf.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 48) return rtf.format(hours, "hour");
  return rtf.format(Math.round(hours / 24), "day");
}

// --- Commandes ----------------------------------------------------------------

export type OrderStatus =
  | "a_contacter"
  | "paiement_a_verifier"
  | "payee"
  | "prete"
  | "en_livraison"
  | "terminee"
  | "plus_disponible"
  | "annulee";

export type Tone = "jaune" | "rose" | "vert" | "ciel" | "neutre";

/** Ordre de traitement : ce qui demande une action d'abord. */
export const ORDER_STATUSES: OrderStatus[] = [
  "paiement_a_verifier",
  "a_contacter",
  "payee",
  "prete",
  "en_livraison",
  "terminee",
  "plus_disponible",
  "annulee",
];

export const ORDER_STATUS: Record<OrderStatus, { label: string; client: string; tone: Tone }> = {
  a_contacter: { label: "À contacter", client: "En attente de paiement", tone: "jaune" },
  paiement_a_verifier: { label: "Paiement à vérifier", client: "Paiement en vérification", tone: "rose" },
  payee: { label: "Payée", client: "Payée", tone: "vert" },
  prete: { label: "Prête", client: "Prête", tone: "ciel" },
  en_livraison: { label: "En livraison", client: "En livraison", tone: "ciel" },
  terminee: { label: "Terminée", client: "Terminée", tone: "vert" },
  plus_disponible: { label: "Plus disponible", client: "Plus disponible", tone: "neutre" },
  annulee: { label: "Annulée", client: "Annulée", tone: "neutre" },
};

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === "string" && value in ORDER_STATUS;
}

export const DELIVERY_LABEL: Record<string, string> = { retrait: "Retrait en boutique", coursier: "Coursier" };
export const PAYMENT_LABEL: Record<string, string> = { maintenant: "Paie en ligne", etre_contacte: "À contacter" };

/** Opérateurs mobile money acceptés par la boutique (numéros de dépôt, textes du site) : MTN MoMo seulement. */
/** Opérateurs proposés pour un numéro de dépôt (« Paramètres boutique »). Le site affiche ceux des numéros actifs. */
export const MOBILE_MONEY_OPERATORS = ["MTN MoMo", "Moov Money", "Celtiis Cash"] as const;

/** Lien WhatsApp : +22901… → https://wa.me/22901… */
export function whatsappLink(e164: string, text?: string) {
  const digits = e164.replace(/\D/g, "");
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
