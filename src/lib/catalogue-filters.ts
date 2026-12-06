import { stockOf, type CatalogueProduct } from "@/lib/catalogue-data";
import { LETTERS, sameSize, sizeMonths } from "@/lib/size-guide";

// Filtres, tri et pages du catalogue (maquettes « Collection ») : calculés sur la liste des articles en ligne
// d'une catégorie, lue une seule fois. Tout passe par l'adresse de la page (formulaire GET, liens) : la page marche
// sans JavaScript et se partage telle quelle.

export const PER_PAGE = 12;

export type AgeBucket = { id: string; label: string; from: number; to: number }; // en mois, [from, to)

const MONTHS = (id: string, label: string, from: number, to: number): AgeBucket => ({ id, label, from, to });

/** Tranches d'âge proposées : en mois pour les bébés, en années pour les enfants. */
export const AGE_BUCKETS = {
  bebes: [
    MONTHS("0-6m", "0 – 6 mois", 0, 6),
    MONTHS("6-12m", "6 – 12 mois", 6, 12),
    MONTHS("12-18m", "12 – 18 mois", 12, 18),
    MONTHS("18-24m", "18 – 24 mois", 18, 24),
  ],
  enfants: [
    MONTHS("2-4a", "2 – 4 ans", 24, 60),
    MONTHS("5-7a", "5 – 7 ans", 60, 96),
    MONTHS("8-10a", "8 – 10 ans", 96, 132),
    MONTHS("11-12a", "11 – 12 ans", 132, 156),
  ],
  tous: [
    MONTHS("0-2a", "0 – 2 ans", 0, 24),
    MONTHS("2-4a", "2 – 4 ans", 24, 60),
    MONTHS("5-7a", "5 – 7 ans", 60, 96),
    MONTHS("8-10a", "8 – 10 ans", 96, 132),
    MONTHS("11-12a", "11 – 12 ans", 132, 156),
  ],
} satisfies Record<string, AgeBucket[]>;

export const SORTS = [
  { value: "nouveautes", label: "Nouveautés" },
  { value: "prix-croissant", label: "Prix croissant" },
  { value: "prix-decroissant", label: "Prix décroissant" },
] as const;
export type Sort = (typeof SORTS)[number]["value"];

export type Filters = {
  ages: string[];
  taille: string;
  prixMin: number | null;
  prixMax: number | null;
  dispo: ("stock" | "rupture")[];
  tri: Sort;
  page: number;
};

type Params = Record<string, string | string[] | undefined>;

const all = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);
const one = (v: string | string[] | undefined) => all(v)[0] ?? "";
const money = (v: string) => {
  const n = Number(v.replace(/[\s.]/g, ""));
  return v.trim() && Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
};

export function readFilters(params: Params, buckets: AgeBucket[]): Filters {
  const tri = one(params.tri);
  return {
    ages: all(params.age).filter((id) => buckets.some((b) => b.id === id)),
    taille: one(params.taille).slice(0, 40),
    prixMin: money(one(params.prix_min)),
    prixMax: money(one(params.prix_max)),
    dispo: all(params.dispo).filter((d): d is "stock" | "rupture" => d === "stock" || d === "rupture"),
    tri: SORTS.some((s) => s.value === tri) ? (tri as Sort) : "nouveautes",
    page: Math.max(1, Math.floor(Number(one(params.page))) || 1),
  };
}

/** Âge couvert par un exemplaire, en mois : « 3-6 mois » → [3, 6] ; « 4 ans » → [48, 59] ; « Pointure 30 » → null. */
export function monthsOf(text: string | null): [number, number] | null {
  const m = text?.toLowerCase().match(/(\d+)\s*(?:[-–à]\s*(\d+))?\s*(mois|ans?)\b/);
  if (!m) return null;
  const a = Number(m[1]);
  const b = m[2] ? Number(m[2]) : a;
  return m[3] === "mois" ? [a, b] : [a * 12, b * 12 + 11];
}

/** Ce qu'on affiche d'un exemplaire : sa taille, sinon son âge. */
export const sizeLabel = (v: CatalogueProduct["variants"][number]) => v.size || v.age_range || "";

function inBucket(p: CatalogueProduct, bucket: AgeBucket) {
  return p.variants.some((v) => {
    const r = monthsOf(v.age_range) ?? sizeMonths(v.size) ?? monthsOf(v.size);
    return r !== null && r[0] < bucket.to && r[1] >= bucket.from;
  });
}

/** La liste filtrée et triée (avant découpage en pages). */
export function applyFilters(products: CatalogueProduct[], f: Filters, buckets: AgeBucket[]) {
  const chosen = buckets.filter((b) => f.ages.includes(b.id));
  const list = products.filter((p) => {
    if (chosen.length && !chosen.some((b) => inBucket(p, b))) return false;
    if (f.taille && !p.variants.some((v) => sameSize(sizeLabel(v), f.taille))) return false;
    if ((f.prixMin !== null || f.prixMax !== null) && p.price_on_request) return false;
    if (f.prixMin !== null && p.price < f.prixMin) return false;
    if (f.prixMax !== null && p.price > f.prixMax) return false;
    if (f.dispo.length === 1) return f.dispo[0] === "stock" ? stockOf(p) > 0 : stockOf(p) === 0;
    return true;
  });
  // Tri par prix : les articles à prix sur demande à la fin.
  const onRequest = (a: CatalogueProduct, b: CatalogueProduct) => Number(a.price_on_request) - Number(b.price_on_request);
  if (f.tri === "prix-croissant") list.sort((a, b) => onRequest(a, b) || a.price - b.price);
  if (f.tri === "prix-decroissant") list.sort((a, b) => onRequest(a, b) || b.price - a.price);
  return list;
}

/** Nombres affichés à côté des choix (sur toute la catégorie, avant les autres filtres). */
export function counts(products: CatalogueProduct[], buckets: AgeBucket[]) {
  return {
    ages: Object.fromEntries(buckets.map((b) => [b.id, products.filter((p) => inBucket(p, b)).length])),
    stock: products.filter((p) => stockOf(p) > 0).length,
    rupture: products.filter((p) => stockOf(p) === 0).length,
    // Les lettres dans l'ordre XXS → XL, puis les chiffres et le reste.
    tailles: [...new Set(products.flatMap((p) => p.variants.map(sizeLabel)).filter(Boolean))].sort((a, b) => {
      const ia = (LETTERS as readonly string[]).indexOf(a.toUpperCase());
      const ib = (LETTERS as readonly string[]).indexOf(b.toUpperCase());
      if (ia >= 0 || ib >= 0) return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      return a.localeCompare(b, "fr", { numeric: true });
    }),
  };
}

/** Adresse de la page avec des paramètres changés (`null` retire le paramètre). */
export function catalogueHref(params: Params, changes: Record<string, string | null>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) for (const x of all(v)) if (x !== "") sp.append(k, x);
  for (const [k, v] of Object.entries(changes)) {
    sp.delete(k);
    if (v !== null) sp.set(k, v);
  }
  const s = sp.toString();
  return s ? `/catalogue?${s}` : "/catalogue";
}
