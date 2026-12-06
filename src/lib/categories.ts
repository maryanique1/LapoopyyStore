import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { CATEGORIES, type Category } from "@/lib/catalogue";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";

/** Étiquette de cache des catégories : à rafraîchir (updateTag) quand le super admin les modifie. */
export const CATEGORIES_TAG = "categories";

/** Les quatre catégories d'origine, si la base ne répond pas : le menu et l'accueil restent complets. */
const FALLBACK: Category[] = CATEGORIES.map(({ slug, label, ages }) => ({ slug, label, ages }));

/**
 * Les catégories visibles du site, dans leur ordre (« Paramètres boutique ») : menus, accueil, filtres du catalogue.
 * Mises en cache : elles changent rarement, et chaque modification les rafraîchit.
 */
export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheTag(CATEGORIES_TAG);
  const { data, error } = await createPublicClient()
    .from("categories")
    .select("slug, name, ages")
    .eq("is_active", true)
    .order("position")
    .order("name");
  if (error || !data?.length) {
    if (error) console.error("[catégories]", error.message);
    // Repli gardé peu de temps : la base est relue dans la minute qui suit.
    cacheLife("minutes");
    return FALLBACK;
  }
  cacheLife("hours");
  return data.map((c) => ({ slug: c.slug, label: c.name, ages: c.ages }));
}

/** La catégorie visible de cette adresse (?categorie=…), ou null. */
export async function findSiteCategory(slug: string | null | undefined): Promise<Category | null> {
  if (!slug) return null;
  return (await getCategories()).find((c) => c.slug === slug) ?? null;
}

export type AdminCategory = Category & { id: string; position: number; visible: boolean };

/** Toutes les catégories, masquées comprises, pour le back-office (lecture avec les droits de l'équipe). */
export async function getAdminCategories(): Promise<AdminCategory[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("categories").select("id, slug, name, ages, position, is_active").order("position").order("name");
  if (error) throw new Error(`Catégories : ${error.message}`);
  return (data ?? []).map((c) => ({ id: c.id, slug: c.slug, label: c.name, ages: c.ages, position: c.position, visible: c.is_active }));
}
