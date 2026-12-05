import "server-only";
import { cache } from "react";
import type { Audience, CategorySlug } from "@/lib/catalogue";
import { getDemoProducts } from "@/lib/catalogue-demo";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

// Lecture du catalogue public : uniquement les articles en ligne (la base l'impose aussi, RLS).

export type CatalogueProduct = {
  id: string;
  name: string;
  slug: string;
  price: number;
  compare_at_price: number | null;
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

const SELECT =
  "id, name, slug, price, compare_at_price, audience, brand, description, hanger_image_path, product_variants(id, size, age_range, measurements, stock_qty, position), product_images(path, kind, position)";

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

/** Articles en ligne, filtrés par catégorie (son adresse : « filles »…) et recherche. */
export async function getCatalogue(filters: { categorie?: CategorySlug | null; q?: string; limit?: number } = {}) {
  if (process.env.NODE_ENV === "development" && !isSupabaseConfigured) return getDemoProducts(filters);
  const supabase = await createClient();
  let query = supabase
    .from("products")
    .select(filters.categorie ? `${SELECT}, categories!inner(slug)` : SELECT)
    .eq("status", "publiee");
  if (filters.categorie) query = query.eq("categories.slug", filters.categorie);
  const q = filters.q?.trim().replace(/[%_,()\\]/g, " ").slice(0, 60);
  if (q) query = query.or(`name.ilike.%${q}%,brand.ilike.%${q}%,description.ilike.%${q}%`);
  const { data, error } = await query.order("created_at", { ascending: false }).limit(filters.limit ?? 600);
  if (!data?.length && process.env.NODE_ENV === "development") {
    const demo = await getDemoProducts({ ...filters, q });
    if (demo.length) {
      if (error) console.warn("Catalogue de développement : Supabase indisponible.", error.message);
      return demo;
    }
  }
  if (error) throw new Error(`Catalogue : ${error.message}`);
  const products = ((data ?? []) as unknown as Row[]).map(toProduct);
  // Les articles disponibles d'abord, les vendus à la fin.
  return products.sort((a, b) => Number(stockOf(b) > 0) - Number(stockOf(a) > 0));
}

/** Un article en ligne, par son adresse. Une lecture par requête (page + titre de l'onglet). */
export const getPiece = cache(async function getPiece(slug: string): Promise<CatalogueProduct | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select(`${SELECT}, categories(slug)`)
    .eq("status", "publiee")
    .eq("slug", slug)
    .maybeSingle();
  if (!data) return null;
  const { categories, ...row } = data as unknown as Row & { categories: { slug: string } | null };
  return { ...toProduct(row), category: categories?.slug ?? null };
});

/** Quantités réellement disponibles (stock moins les paiements en cours), par exemplaire. */
export async function getAvailability(variantIds: string[]) {
  if (variantIds.length === 0) return new Map<string, { available: number; blocked: boolean }>();
  const supabase = await createClient();
  const { data } = await supabase.rpc("variant_availability", { p_variant_ids: variantIds });
  return new Map(
    ((data ?? []) as { variant_id: string; available_qty: number; is_blocked: boolean }[]).map((r) => [
      r.variant_id,
      { available: r.available_qty, blocked: r.is_blocked },
    ]),
  );
}

/** D'autres articles disponibles pour le même public, pour le bas de la fiche. */
export async function getRelated(p: CatalogueProduct, limit = 4) {
  const supabase = await createClient();
  const audiences = p.audience === "mixte" ? ["fille", "garcon", "mixte"] : [p.audience, "mixte"];
  const { data } = await supabase
    .from("products")
    .select(SELECT)
    .eq("status", "publiee")
    .neq("id", p.id)
    .in("audience", audiences)
    .order("created_at", { ascending: false })
    .limit(12);
  return ((data ?? []) as unknown as Row[])
    .map(toProduct)
    .filter((x) => stockOf(x) > 0)
    .slice(0, limit);
}
