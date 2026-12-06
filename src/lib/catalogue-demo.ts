import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cache } from "react";
import { z } from "zod";
import { CATEGORIES, findCategory, type CategorySlug } from "@/lib/catalogue";
import { matchesSearch, searchTerms } from "@/lib/catalogue-search";
import type { CatalogueProduct } from "@/lib/catalogue-data";

const folder = join(process.cwd(), "medias-sources", "articles-demo");
const prefix = "demo-";

const manifestSchema = z.array(z.object({
  category: z.enum(CATEGORIES.map((category) => category.slug)),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().min(1),
  description: z.string().min(1),
  price: z.number().int().positive(),
}));

const readManifest = cache(async () => {
  if (process.env.NODE_ENV !== "development") return [];
  try {
    return manifestSchema.parse(JSON.parse(await readFile(join(folder, "catalogue.json"), "utf8")));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
});

export async function getDemoProducts({
  categorie,
  q,
  limit,
}: { categorie?: CategorySlug | null; q?: string; limit?: number } = {}): Promise<CatalogueProduct[]> {
  const terms = searchTerms(q ?? "");
  const articles = (await readManifest()).filter((article) =>
    (!categorie || article.category === categorie) &&
    matchesSearch([article.name, article.description, findCategory(article.category)?.label], terms),
  );
  return articles.slice(0, limit ?? articles.length).map((article) => ({
    id: prefix + article.slug,
    slug: prefix + article.slug,
    name: article.name,
    description: article.description,
    price: article.price,
    compare_at_price: null,
    price_on_request: false,
    featured: false,
    audience: article.category === "filles" ? "fille" : article.category === "garcons" ? "garcon" : "mixte",
    brand: null,
    hanger_image_path: null,
    variants: [],
    images: [],
    demo: {
      category: article.category,
      image: `/api/catalogue-demo.webp?categorie=${article.category}&article=${article.slug}`,
    },
  }));
}

export async function readDemoPhoto(category: string, slug: string) {
  const article = (await readManifest()).find((item) => item.category === category && item.slug === slug);
  if (!article) return null;
  try {
    return await readFile(join(folder, article.category, `${article.slug}.webp`));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}
