// Événements du site (live, promotion, déstockage, annonce) affichés en bannière en haut des pages :
// ce que partagent le site et le back-office (types, libellés, état du moment, dates à l'heure du Bénin).

export type BannerKind = "live" | "promotion" | "destockage" | "annonce";
export const BANNER_KINDS: readonly BannerKind[] = ["live", "promotion", "destockage", "annonce"];

export const KIND_LABEL: Record<BannerKind, string> = {
  live: "Live",
  promotion: "Promotion",
  destockage: "Déstockage",
  annonce: "Annonce",
};

/** Le texte du bouton quand l'équipe n'en donne pas. */
export const DEFAULT_BUTTON: Record<BannerKind, string> = {
  live: "Rejoindre le live",
  promotion: "J'en profite",
  destockage: "Voir les articles",
  annonce: "En savoir plus",
};

export const BANNER_TONES = ["rose", "jaune", "ciel", "vert", "marine"] as const;
export type BannerTone = (typeof BANNER_TONES)[number];
export const TONE_LABEL: Record<BannerTone, string> = { rose: "Rose", jaune: "Jaune", ciel: "Bleu ciel", vert: "Vert", marine: "Bleu marine" };
export const DEFAULT_TONE: Record<BannerKind, BannerTone> = { live: "rose", promotion: "jaune", destockage: "vert", annonce: "ciel" };

/** Plateformes proposées pour un live (texte libre accepté aussi, 30 signes au plus). */
export const PLATFORMS = ["TikTok", "Facebook", "Instagram", "WhatsApp", "YouTube"] as const;

/** 3 haute, 2 normale, 1 basse : la plus haute passe en premier quand plusieurs bannières sont affichées. */
export const PRIORITY_LABEL: Record<number, string> = { 3: "Haute", 2: "Normale", 1: "Basse" };

/** Après la fin d'un live, la bannière reste ce temps-là, en « Terminé », sauf date de retrait choisie. */
export const LIVE_AFTER_HOURS = 6;

export type Banner = {
  id: string;
  kind: BannerKind;
  title: string;
  message: string | null;
  platform: string | null;
  linkUrl: string | null;
  buttonLabel: string | null;
  tone: BannerTone;
  startsAt: string;
  endsAt: string;
  displayFrom: string;
  displayUntil: string;
  priority: number;
};

/** Colonnes lues en base, dans l'ordre de toBanner. */
export const BANNER_COLUMNS =
  "id, kind, title, message, platform, link_url, button_label, tone, starts_at, ends_at, display_from, display_until, priority";

type BannerRow = {
  id: string;
  kind: BannerKind;
  title: string;
  message: string | null;
  platform: string | null;
  link_url: string | null;
  button_label: string | null;
  tone: string;
  starts_at: string;
  ends_at: string;
  display_from: string;
  display_until: string;
  priority: number;
};

export function toBanner(r: BannerRow): Banner {
  return {
    id: r.id,
    kind: r.kind,
    title: r.title,
    message: r.message,
    platform: r.platform,
    linkUrl: r.link_url,
    buttonLabel: r.button_label,
    tone: (BANNER_TONES as readonly string[]).includes(r.tone) ? (r.tone as BannerTone) : DEFAULT_TONE[r.kind],
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    displayFrom: r.display_from,
    displayUntil: r.display_until,
    priority: r.priority,
  };
}

// --- État du moment -----------------------------------------------------------------------------------------

export type BannerPhase = "a_venir" | "en_cours" | "termine";

const ms = (iso: string) => new Date(iso).getTime();

/** Avant le début, pendant, après la fin de l'événement. */
export function bannerPhase(b: Pick<Banner, "startsAt" | "endsAt">, now: number): BannerPhase {
  if (now < ms(b.startsAt)) return "a_venir";
  return now < ms(b.endsAt) ? "en_cours" : "termine";
}

/** La bannière est-elle à l'écran à cet instant (entre sa publication et son retrait) ? */
export function isDisplayed(b: Pick<Banner, "displayFrom" | "displayUntil">, now: number) {
  return now >= ms(b.displayFrom) && now < ms(b.displayUntil);
}

/** Ordre d'affichage : la priorité, puis un live en direct, puis l'événement le plus proche. */
export function sortBanners<T extends Banner>(list: T[], now: number): T[] {
  const onAir = (b: Banner) => (b.kind === "live" && bannerPhase(b, now) === "en_cours" ? 0 : 1);
  return [...list].sort((a, b) => b.priority - a.priority || onAir(a) - onAir(b) || ms(a.startsAt) - ms(b.startsAt));
}

/** Les bannières à montrer maintenant, dans l'ordre. */
export function visibleBanners<T extends Banner>(list: T[], now: number): T[] {
  return sortBanners(
    list.filter((b) => isDisplayed(b, now)),
    now,
  );
}

/**
 * Ce que dit la bannière de l'état de l'événement : une pastille et une précision.
 * Un live : « À venir » (samedi 12 décembre à 20 h), « En direct » (sur TikTok), « Terminé ».
 * Une promotion, un déstockage, une annonce : « Bientôt » (dès…), le type (jusqu'au…), « Terminé ».
 */
export function phaseText(b: Banner, now: number): { badge: string; detail: string } {
  const phase = bannerPhase(b, now);
  const on = b.platform ? ` sur ${b.platform}` : "";
  if (b.kind === "live") {
    if (phase === "a_venir") return { badge: "À venir", detail: `${capitalizeFirst(whenText(b.startsAt, now))}${on}` };
    if (phase === "en_cours") return { badge: "En direct", detail: `Maintenant${on}` };
    return { badge: "Terminé", detail: "Merci d'avoir été là !" };
  }
  if (phase === "a_venir") return { badge: "Bientôt", detail: `Dès ${whenText(b.startsAt, now, true)}` };
  if (phase === "en_cours") return { badge: KIND_LABEL[b.kind], detail: `Jusqu'${untilText(b.endsAt, now)}` };
  return { badge: "Terminé", detail: "Merci pour votre visite !" };
}

// --- Heure du Bénin (UTC+1 toute l'année, sans heure d'été) ---------------------------------------------------

const BENIN_OFFSET = 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

/** Le jour (numéro) et l'heure au Bénin. */
function benin(msUtc: number) {
  const d = new Date(msUtc + BENIN_OFFSET);
  return { day: Math.floor((msUtc + BENIN_OFFSET) / DAY), date: d };
}

const WEEKDAYS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

function capitalizeFirst(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** « 20 h », « 20 h 30 » */
export function hourText(iso: string) {
  const d = benin(ms(iso)).date;
  const m = d.getUTCMinutes();
  return `${d.getUTCHours()} h${m ? ` ${String(m).padStart(2, "0")}` : ""}`;
}

/** « aujourd'hui », « demain », « samedi 12 décembre » (avec « le » devant une date si `le`). */
function dayText(iso: string, now: number, le = false) {
  const t = benin(ms(iso));
  const gap = t.day - benin(now).day;
  if (gap === 0) return "aujourd'hui";
  if (gap === 1) return "demain";
  const d = t.date;
  return `${le ? "le " : ""}${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** « aujourd'hui à 20 h », « samedi 12 décembre à 20 h » ; « le samedi… » si `le`. */
export function whenText(iso: string, now: number, le = false) {
  return `${dayText(iso, now, le)} à ${hourText(iso)}`;
}

/** Après « Jusqu' » : « à 18 h » aujourd'hui, « à demain 18 h », « au dimanche 20 décembre ». Minuit pile : la veille au soir. */
function untilText(iso: string, now: number) {
  const end = ms(iso);
  const d = benin(end).date;
  const midnight = d.getUTCHours() === 0 && d.getUTCMinutes() === 0;
  const day = dayText(new Date(midnight ? end - 1 : end).toISOString(), now);
  if (day === "aujourd'hui") return midnight ? "à ce soir minuit" : `à ${hourText(iso)}`;
  if (day === "demain") return midnight ? "à demain soir" : `à demain ${hourText(iso)}`;
  return `au ${day}`;
}

/** Champ « date et heure » (2026-12-12T20:00), lu à l'heure du Bénin → date ISO ; null si invalide. */
export function fromBeninInput(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const d = new Date(`${value}:00+01:00`);
  // Un 31 février devient un 3 mars chez certains navigateurs : refusé.
  return Number.isNaN(d.getTime()) || toBeninInput(d.toISOString()) !== value ? null : d.toISOString();
}

/** Date ISO → valeur d'un champ « date et heure » à l'heure du Bénin (2026-12-12T20:00). */
export function toBeninInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const t = ms(iso);
  return Number.isNaN(t) ? "" : new Date(t + BENIN_OFFSET).toISOString().slice(0, 16);
}

/** Lien de la bannière : une page du site (/catalogue…) ou une adresse https ; "" si vide, null si invalide. */
export function bannerLink(raw: string): string | null {
  const v = raw.trim();
  if (!v) return "";
  if (v.length > 300 || /\s/.test(v)) return null;
  if (v.startsWith("/")) return /^\/(?![/\\])/.test(v) ? v : null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname.includes(".")) return null;
    url.protocol = "https:";
    return url.toString();
  } catch {
    return null;
  }
}
