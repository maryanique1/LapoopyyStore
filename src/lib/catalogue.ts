import { supabaseUrl } from "@/lib/env";
import { formatFcfa, type Tone } from "@/lib/format";

// Catalogue : libellés, adresses des photos et petits outils partagés par le site et le back-office.

export type ProductStatus = "brouillon" | "publiee" | "archivee";
export type Audience = "fille" | "garcon" | "mixte";

export const PRODUCT_STATUS: Record<ProductStatus, { label: string; tone: Tone }> = {
  publiee: { label: "En ligne", tone: "vert" },
  brouillon: { label: "Brouillon", tone: "jaune" },
  archivee: { label: "Archivée", tone: "neutre" },
};

export const AUDIENCES: { value: Audience; label: string }[] = [
  { value: "fille", label: "Fille" },
  { value: "garcon", label: "Garçon" },
  { value: "mixte", label: "Mixte" },
];
export const AUDIENCE_LABEL: Record<string, string> = Object.fromEntries(AUDIENCES.map((a) => [a.value, a.label]));

/** Une catégorie du site : son adresse (?categorie=…), son nom, sa tranche d'âge. */
export type Category = { slug: string; label: string; ages: string | null };

/**
 * Les quatre catégories d'origine. Le site lit les catégories dans la base (`getCategories`, réglées dans
 * « Paramètres boutique ») ; cette liste ne sert que si la base ne répond pas, et aux articles de démonstration.
 * Leur adresse (`slug`) relie chaque catégorie à ses photos et à ses couleurs.
 */
export const CATEGORIES = [
  { slug: "bebes", label: "Bébés", ages: "0 – 2 ans" },
  { slug: "filles", label: "Filles", ages: "2 – 12 ans" },
  { slug: "garcons", label: "Garçons", ages: "2 – 12 ans" },
  { slug: "chaussures-accessoires", label: "Chaussures & Accessoires", ages: null },
] as const;
export type CategorySlug = (typeof CATEGORIES)[number]["slug"];

export function findCategory(slug: string | null | undefined) {
  return CATEGORIES.find((c) => c.slug === slug) ?? null;
}

/** Espace de stockage public des photos des pièces. */
export const PRODUCTS_BUCKET = "products";

/**
 * Chaque photo est enregistrée en deux tailles : `…/nom.webp` (grande, 1600 px) et `…/nom-mini.webp`
 * (vignette, 600 px) pour les listes ; `.jpg` si le navigateur ne sait pas produire du WebP.
 * La base ne garde que le chemin de la grande.
 */
export function photoUrl(path: string) {
  return `${supabaseUrl}/storage/v1/object/public/${PRODUCTS_BUCKET}/${path}`;
}
export function miniPath(path: string) {
  return path.replace(/(\.\w+)$/, "-mini$1");
}
export function photoMiniUrl(path: string) {
  return photoUrl(miniPath(path));
}

/** « Robe à volants » → « robe-a-volants ». */
export function slugify(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** Suite de caractères aléatoires lisibles (sans 0/O ni 1/I), pour les références et les adresses de pièces. */
export function randomCode(length: number) {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

/** Lien de partage WhatsApp vers la boutique, à propos d'une pièce. */
export function pieceMessage(name: string, size?: string | null) {
  return `Bonjour Lapoopyy Store ! Je suis intéressé(e) par « ${name} »${size ? ` (${size})` : ""}.`;
}

/** Message WhatsApp pour un article à prix sur demande. */
export function priceRequestMessage(name: string) {
  return `Bonjour Lapoopyy Store ! Je voudrais le prix de « ${name} », et les couleurs et tailles disponibles.`;
}

/** Ce qu'on affiche à la place du prix d'un article à prix sur demande. */
export const PRICE_ON_REQUEST = "Contactez-nous";

/** Prix affiché d'un article : « Contactez-nous » s'il est sur demande. */
export function priceText(p: { price: number; price_on_request?: boolean }) {
  return p.price_on_request ? PRICE_ON_REQUEST : formatFcfa(p.price);
}
