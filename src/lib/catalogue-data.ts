import "server-only";
import { cache } from "react";
import { AUDIENCE_LABEL, findCategory, type Audience, type CategorySlug } from "@/lib/catalogue";
import { getDemoProducts } from "@/lib/catalogue-demo";
import { matchesSearch, nameScore, searchTerms } from "@/lib/catalogue-search";
import { isSupabaseConfigured } from "@/lib/env";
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
function searchFields(p: CatalogueProduct, category: string | null | undefined) {
  return [
    p.name,
    p.brand,
    p.description,
    findCategory(category)?.label,
    AUDIENCE_LABEL[p.audience],
    ...p.variants.flatMap((v) => [v.size, v.age_range]),
  ];
}

/**
 * Articles en ligne, filtrés par catégorie (son adresse : « filles »…) et recherche.
 * La recherche se fait ici, mot à mot (voir catalogue-search) : le catalogue d'une boutique tient en une lecture.
 */
export async function getCatalogue(
  filters: { categorie?: CategorySlug | null; q?: string; limit?: number; /** « recent » : sans mise en avant (Nouveautés). */ ordre?: "recent" } = {},
) {
  if (process.env.NODE_ENV === "development" && !isSupabaseConfigured) return getDemoProducts(filters);
  const supabase = await createClient();
  let query = supabase
    .from("products")
    .select(`${SELECT}, ${filters.categorie ? "categories!inner(slug)" : "categories(slug)"}`)
    .eq("status", "publiee")
    .is("product_variants.deleted_at", null);
  if (filters.categorie) query = query.eq("categories.slug", filters.categorie);
  const terms = searchTerms(filters.q ?? "");
  // Les articles mis en avant d'abord, puis les plus récents (« Nouveautés » : les plus récents seulement).
  if (filters.ordre !== "recent") query = query.order("featured", { ascending: false });
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .limit(terms.length ? 1000 : (filters.limit ?? 600));
  if (!data?.length && process.env.NODE_ENV === "development") {
    const demo = await getDemoProducts(filters);
    if (demo.length) {
      if (error) console.warn("Catalogue de développement : Supabase indisponible.", error.message);
      return demo;
    }
  }
  if (error) throw new Error(`Catalogue : ${error.message}`);
  const products = ((data ?? []) as unknown as (Row & { categories: { slug: string } | null })[])
    .map(({ categories, ...row }) => ({ product: toProduct(row), category: categories?.slug }))
    .filter(({ product, category }) => matchesSearch(searchFields(product, category), terms))
    .map(({ product }) => product)
    .slice(0, filters.limit ?? 600);
  if (terms.length) products.sort((a, b) => nameScore(b.name, terms) - nameScore(a.name, terms));
  // Les articles disponibles d'abord, les vendus à la fin.
  return products.sort((a, b) => Number(stockOf(b) > 0) - Number(stockOf(a) > 0));
}

/** Un article en ligne, par son adresse. Une lecture par requête (page + titre de l'onglet). */
export const getPiece = cache(async function getPiece(slug: string): Promise<CatalogueProduct | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(`${SELECT}, categories(slug)`)
    .eq("status", "publiee")
    .is("product_variants.deleted_at", null)
    .eq("slug", slug)
    .maybeSingle();
  // Une panne n'est pas un article introuvable : l'erreur s'affiche (page « Réessayer »), pas la page 404.
  if (error) throw new Error(`Article : ${error.message}`);
  if (!data) return null;
  const { categories, ...row } = data as unknown as Row & { categories: { slug: string } | null };
  return { ...toProduct(row), category: categories?.slug ?? null };
});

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

/** D'autres articles disponibles pour le même public, pour le bas de la fiche. */
export async function getRelated(p: CatalogueProduct, limit = 4) {
  const supabase = await createClient();
  const audiences = p.audience === "mixte" ? ["fille", "garcon", "mixte"] : [p.audience, "mixte"];
  const { data, error } = await supabase
    .from("products")
    .select(SELECT)
    .eq("status", "publiee")
    .is("product_variants.deleted_at", null)
    .neq("id", p.id)
    .in("audience", audiences)
    .order("created_at", { ascending: false })
    .limit(12);
  // Suggestions seulement : en panne, la fiche s'affiche sans elles.
  if (error) console.error("[catalogue] suggestions :", error.message);
  return ((data ?? []) as unknown as Row[])
    .map(toProduct)
    .filter((x) => stockOf(x) > 0)
    .slice(0, limit);
}
