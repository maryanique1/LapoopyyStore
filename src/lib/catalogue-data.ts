import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { AUDIENCE_LABEL, type Audience, type CategorySlug } from "@/lib/catalogue";
import { getCategories } from "@/lib/categories";
import { getDemoProducts } from "@/lib/catalogue-demo";
import { matchesSearch, nameScore, searchTerms } from "@/lib/catalogue-search";
import { isSupabaseConfigured } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";

// Lecture du catalogue public : uniquement les articles en ligne (la base l'impose aussi, RLS).

export type CatalogueProduct = {
  id: string;
  name: string;
  slug: string;
  price: number;
  compare_at_price: number | null;
  /** « Contactez-nous » à la place du prix ; ni panier ni commande en ligne. */
  price_on_request: boolean;
  /** Mis en avant : en tête du catalogue. */
  featured: boolean;
  audience: Audience;
  brand: string | null;
  description: string;
  hanger_image_path: string | null;
  variants: { id: string; size: string | null; age_range: string | null; measurements: string | null; stock_qty: number }[];
  images: { path: string; kind: "detail" | "vue_360"; position: number }[];
  demo?: { category: CategorySlug; image: string };
  /** Adresse de la catégorie (fiche d'un article seulement). */
  category?: string | null;
};

type Row = Omit<CatalogueProduct, "variants" | "images"> & {
  product_variants: (CatalogueProduct["variants"][number] & { position: number })[];
  product_images: CatalogueProduct["images"];
};

// Les exemplaires supprimés (gardés en base) sont écartés par chaque requête : `.is("product_variants.deleted_at", null)`.
const SELECT =
  "id, name, slug, price, compare_at_price, price_on_request, featured, audience, brand, description, hanger_image_path, product_variants(id, size, age_range, measurements, stock_qty, position), product_images(path, kind, position)";

function toProduct({ product_variants, product_images, ...r }: Row): CatalogueProduct {
  return {
    ...r,
    variants: [...product_variants].sort((a, b) => a.position - b.position),
    images: [...product_images].sort((a, b) => a.position - b.position),
  };
}

/** Photo principale d'un article : sur cintre, sinon le premier détail, sinon la première vue du 360°. */
export function coverPath(p: Pick<CatalogueProduct, "hanger_image_path" | "images">) {
  return p.hanger_image_path ?? p.images.find((i) => i.kind === "detail")?.path ?? p.images[0]?.path ?? null;
}

export function stockOf(p: Pick<CatalogueProduct, "variants">) {
  return p.variants.reduce((a, v) => a + v.stock_qty, 0);
}

/** Les textes d'un article où chercher : nom, marque, description, catégorie, fille ou garçon, tailles et âges. */
function searchFields(p: CatalogueProduct, categoryLabel: string | undefined) {
  return [
    p.name,
    p.brand,
    p.description,
    categoryLabel,
    AUDIENCE_LABEL[p.audience],
    ...p.variants.flatMap((v) => [v.size, v.age_range]),
  ];
}

/** Étiquette du cache du catalogue : chaque action du back-office qui touche aux articles ou au stock la rafraîchit (updateTag). */
export const CATALOGUE_TAG = "catalogue";

type Listed = CatalogueProduct & { category: string | null; created_at: string };

/**
 * Tous les articles en ligne, avec leur catégorie : une seule lecture mise en cache, partagée par l'accueil, le catalogue,
 * les fiches et les suggestions (le serveur de la base est loin de Cotonou). Droits d'un visiteur, sans cookies.
 * La disponibilité (paiements en cours) n'est pas en cache : elle est lue à chaque visite (getAvailability).
 */
async function getPublishedProducts(): Promise<Listed[]> {
  "use cache";
  cacheTag(CATALOGUE_TAG);
  cacheLife("hours");
  const { data, error } = await createPublicClient()
    .from("products")
    .select(`${SELECT}, created_at, categories(slug)`)
    .eq("status", "publiee")
    .is("product_variants.deleted_at", null)
    // Les articles mis en avant d'abord, puis les plus récents.
    .order("featured", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(2000);
  if (error) throw new Error(`Catalogue : ${error.message}`);
  return ((data ?? []) as unknown as (Row & { created_at: string; categories: { slug: string } | null })[]).map(({ categories, ...row }) => ({
    ...toProduct(row),
    created_at: row.created_at,
    category: categories?.slug ?? null,
  }));
}

/**
 * Articles en ligne, filtrés par catégorie (son adresse : « filles »…) et recherche.
 * La recherche se fait ici, mot à mot (voir catalogue-search), sur la liste en cache.
 */
export async function getCatalogue(
  filters: { categorie?: string | null; q?: string; limit?: number; /** « recent » : sans mise en avant (Nouveautés). */ ordre?: "recent" } = {},
): Promise<CatalogueProduct[]> {
  if (process.env.NODE_ENV === "development" && !isSupabaseConfigured) return getDemoProducts(filters);
  let all: Listed[];
  try {
    all = await getPublishedProducts();
  } catch (e) {
    if (process.env.NODE_ENV === "development") {
      const demo = await getDemoProducts(filters);
      if (demo.length) {
        console.warn("Catalogue de développement : Supabase indisponible.", e instanceof Error ? e.message : e);
        return demo;
      }
    }
    throw e;
  }
  if (all.length === 0 && process.env.NODE_ENV === "development") {
    const demo = await getDemoProducts(filters);
    if (demo.length) return demo;
  }
  const terms = searchTerms(filters.q ?? "");
  // Noms des catégories (réglés dans les paramètres) : « bébé » trouve les articles de la catégorie Bébés.
  const labels = terms.length ? new Map((await getCategories()).map((c) => [c.slug, c.label])) : null;
  const products = all
    .filter((p) => !filters.categorie || p.category === filters.categorie)
    .filter((p) => matchesSearch(searchFields(p, labels?.get(p.category ?? "")), terms));
  // « Nouveautés » : les plus récents, sans tenir compte de la mise en avant.
  if (filters.ordre === "recent") products.sort((a, b) => b.created_at.localeCompare(a.created_at));
  const list = products.slice(0, filters.limit ?? 600);
  if (terms.length) list.sort((a, b) => nameScore(b.name, terms) - nameScore(a.name, terms));
  // Les articles disponibles d'abord, les vendus à la fin.
  return list.sort((a, b) => Number(stockOf(b) > 0) - Number(stockOf(a) > 0));
}

/** Un article en ligne, par son adresse (lu dans la liste en cache). */
export async function getPiece(slug: string): Promise<CatalogueProduct | null> {
  // Une panne n'est pas un article introuvable : l'erreur remonte (page « Réessayer »), pas la page 404.
  const all = await getPublishedProducts();
  return all.find((p) => p.slug === slug) ?? null;
}

/**
 * Quantités réellement disponibles (stock moins les paiements en cours), par exemplaire.
 * En panne, l'erreur remonte : afficher « disponible » ou « plus disponible » au hasard serait pire.
 */
export async function getAvailability(variantIds: string[]) {
  if (variantIds.length === 0) return new Map<string, { available: number; blocked: boolean }>();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("variant_availability", { p_variant_ids: variantIds });
  if (error) throw new Error(`Disponibilité : ${error.message}`);
  return new Map(
    ((data ?? []) as { variant_id: string; available_qty: number; is_blocked: boolean }[]).map((r) => [
      r.variant_id,
      { available: r.available_qty, blocked: r.is_blocked },
    ]),
  );
}

/** Photo principale de chaque article (sur cintre, sinon la première photo) : pour le panier, qui ne reçoit que la photo sur cintre. */
export async function getCovers(productIds: string[]) {
  const ids = [...new Set(productIds)];
  if (ids.length === 0) return new Map<string, string | null>();
  const supabase = await createClient();
  const { data, error } = await supabase.from("products").select("id, hanger_image_path, product_images(path, kind, position)").in("id", ids);
  // Les photos ne sont qu'un plus : en panne, les lignes s'affichent sans photo.
  if (error) console.error("[catalogue] photos :", error.message);
  return new Map(
    ((data ?? []) as { id: string; hanger_image_path: string | null; product_images: CatalogueProduct["images"] }[]).map((p) => [
      p.id,
      coverPath({ hanger_image_path: p.hanger_image_path, images: [...p.product_images].sort((a, b) => a.position - b.position) }),
    ]),
  );
}

/** D'autres articles disponibles pour le même public, pour le bas de la fiche (les plus récents). */
export async function getRelated(p: CatalogueProduct, limit = 4): Promise<CatalogueProduct[]> {
  const audiences = p.audience === "mixte" ? ["fille", "garcon", "mixte"] : [p.audience, "mixte"];
  // Suggestions seulement : en panne, la fiche s'affiche sans elles.
  const all = await getPublishedProducts().catch((e: unknown) => {
    console.error("[catalogue] suggestions :", e instanceof Error ? e.message : e);
    return [] as Listed[];
  });
  return all
    .filter((x) => x.id !== p.id && audiences.includes(x.audience) && stockOf(x) > 0)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, limit);
}
