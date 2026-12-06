import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { MapPin, MessageCircle, SearchX } from "lucide-react";
import { CollectionHero, collectionTheme } from "@/components/catalogue/collection-hero";
import { FiltersPanel } from "@/components/catalogue/filters-panel";
import { FiltersToggle } from "@/components/catalogue/filters-toggle";
import { ProductCard } from "@/components/catalogue/product-card";
import { SortSelect } from "@/components/catalogue/sort-select";
import { BodyOnHanger, DressOnHanger, Shoes, TeeOnHanger } from "@/components/home/illustrations";
import { AccountBanner } from "@/components/home/sections";
import { getCatalogue } from "@/lib/catalogue-data";
import { findSiteCategory, getCategories } from "@/lib/categories";
import { applyFilters, catalogueHref, counts, PER_PAGE, readFilters, SORTS } from "@/lib/catalogue-filters";
import { whatsappLink } from "@/lib/format";
import { getShopInfo } from "@/lib/shop";

type Params = Awaited<PageProps<"/catalogue">["searchParams"]>;

function first(v: string | string[] | undefined) {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

export async function generateMetadata({ searchParams }: PageProps<"/catalogue">): Promise<Metadata> {
  const category = await findSiteCategory(first((await searchParams).categorie));
  return {
    title: collectionTheme(category).title,
    description:
      "Les vêtements, chaussures et accessoires pour enfants de 0 à 12 ans de Lapoopyy Store : articles importés, pièces uniques, à Cotonou.",
  };
}

export default function CataloguePage({ searchParams }: PageProps<"/catalogue">) {
  return (
    <Suspense fallback={<CatalogueSkeleton />}>
      <Catalogue searchParams={searchParams} />
    </Suspense>
  );
}

/** Les paramètres de l'adresse en champs cachés (pour le formulaire du tri), sauf ceux qu'il remplace. */
function Hidden({ params, skip }: { params: Params; skip: string[] }) {
  return Object.entries(params).flatMap(([name, v]) =>
    skip.includes(name) ? [] : (Array.isArray(v) ? v : v ? [v] : []).map((value, i) => <input key={`${name}-${i}`} type="hidden" name={name} value={value} />),
  );
}

async function Catalogue({ searchParams }: Pick<PageProps<"/catalogue">, "searchParams">) {
  const params = await searchParams;
  const categories = await getCategories();
  const category = categories.find((c) => c.slug === first(params.categorie)) ?? null;
  const key = category?.slug ?? "tous";
  const theme = collectionTheme(category);
  const q = first(params.q).replace(/\s+/g, " ").trim().slice(0, 60);
  const buckets = theme.ages ?? [];

  const products = await getCatalogue({ categorie: category?.slug ?? null, q });
  const filters = readFilters(params, buckets);
  const list = applyFilters(products, filters, buckets);
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  const page = Math.min(filters.page, pages);
  const shown = list.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const active =
    filters.ages.length + (filters.taille ? 1 : 0) + (filters.prixMin !== null || filters.prixMax !== null ? 1 : 0) + filters.dispo.length;

  return (
    <>
      {/* Résultats d'une recherche : directement la liste, sans bandeau. */}
      {theme.hero && !q && <CollectionHero hero={theme.hero} />}

      <section id="articles" className="scroll-mt-20 bg-white px-4 pb-14 pt-8 sm:px-8 sm:pt-10">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
            <div>
              <h1 className="font-titre text-3xl font-bold leading-tight text-marine sm:text-4xl">{q ? `Recherche : « ${q} »` : theme.title}</h1>
              <p className="mt-1 text-sm font-semibold text-gris" aria-live="polite">
                {list.length} produit{list.length > 1 ? "s" : ""} trouvé{list.length > 1 ? "s" : ""}
              </p>
            </div>
            {products.length > 0 && (
              <Form action="/catalogue" className="flex items-center gap-2.5">
                <Hidden params={params} skip={["tri", "page"]} />
                <span className="text-sm font-semibold text-encre">Trier par :</span>
                <SortSelect key={filters.tri} value={filters.tri} options={[...SORTS]} />
                <noscript>
                  <button type="submit" className="rounded-xl bg-marine px-3 py-2 text-sm font-bold text-white">
                    Trier
                  </button>
                </noscript>
              </Form>
            )}
          </div>

          {products.length === 0 && !q ? (
            <Suspense fallback={null}>
              <EmptyCatalogue />
            </Suspense>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[15rem_1fr] lg:gap-8">
              <aside aria-label="Filtres" className="lg:sticky lg:top-24 lg:self-start">
                <FiltersToggle active={active}>
                  <FiltersPanel categories={categories} current={key} theme={theme} filters={filters} counts={counts(products, buckets)} q={q} />
                </FiltersToggle>
              </aside>

              <div className="min-w-0">
                {shown.length > 0 ? (
                  <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
                    {shown.map((p, i) => (
                      <li key={p.id}>
                        <ProductCard product={p} priority={i < 4} accent={theme} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="mx-auto mt-6 max-w-md text-center">
                    <span className="mx-auto grid size-16 place-items-center rounded-3xl bg-ciel-pale text-ciel-fonce">
                      <SearchX className="size-8" aria-hidden />
                    </span>
                    <p className="mt-5 font-titre text-2xl font-bold text-encre">Aucun article ne correspond</p>
                    <p className="mt-2 text-gris">Essayez d&apos;autres choix, ou retirez les filtres.</p>
                    <Link
                      href={key === "tous" ? "/catalogue" : `/catalogue?categorie=${key}`}
                      className="mt-6 inline-flex rounded-full bg-jaune-vif px-6 py-3 font-extrabold text-marine shadow-md transition hover:brightness-105"
                    >
                      Retirer les filtres
                    </Link>
                  </div>
                )}

                {pages > 1 && (
                  <nav aria-label="Pages" className="mt-10 flex flex-wrap items-center justify-center gap-2">
                    {page > 1 && (
                      <Link href={catalogueHref(params, { page: page === 2 ? null : String(page - 1) })} className="px-3 py-2 text-sm font-bold text-marine hover:underline">
                        Précédent
                      </Link>
                    )}
                    {pageList(page, pages).map((n, i) =>
                      n === null ? (
                        <span key={`e${i}`} className="px-1 text-gris" aria-hidden>
                          …
                        </span>
                      ) : (
                        <Link
                          key={n}
                          href={catalogueHref(params, { page: n === 1 ? null : String(n) })}
                          aria-current={n === page ? "page" : undefined}
                          className={`grid size-10 place-items-center rounded-full text-sm font-extrabold ring-1 transition ${
                            n === page ? `ring-transparent ${theme.button}` : "bg-white text-marine ring-ligne hover:ring-marine/40"
                          }`}
                        >
                          {n}
                        </Link>
                      ),
                    )}
                    {page < pages && (
                      <Link href={catalogueHref(params, { page: String(page + 1) })} className="px-3 py-2 text-sm font-bold text-marine hover:underline">
                        Suivant
                      </Link>
                    )}
                  </nav>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      <AccountBanner />
    </>
  );
}

/** Numéros de page affichés : la première, la dernière, et deux autour de la page courante ; `null` = « … ». */
function pageList(page: number, pages: number): (number | null)[] {
  const keep = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
  const out: (number | null)[] = [];
  [...keep].sort((a, b) => a - b).forEach((n, i, arr) => {
    if (i > 0 && n - arr[i - 1] > 1) out.push(null);
    out.push(n);
  });
  return out;
}

/** Catalogue encore vide : quelques vêtements dessinés, et deux façons de nous joindre. */
async function EmptyCatalogue() {
  const { phone } = await getShopInfo();
  return (
    <div className="mt-8 overflow-hidden rounded-[2.5rem] bg-creme px-6 py-12 text-center ring-1 ring-ligne sm:px-12">
      <div className="relative mx-auto flex max-w-lg items-start justify-center gap-3 sm:gap-6" aria-hidden>
        <BodyOnHanger fill="#fddf60" stroke="#7a5c00" className="relative h-24 w-auto sm:h-32" />
        <DressOnHanger fill="#f273cb" stroke="#a3156f" className="relative h-24 w-auto sm:h-32" />
        <TeeOnHanger fill="#3eb8fd" stroke="#0a5f8f" className="relative h-24 w-auto sm:h-32" />
        <Shoes fill="#9bd189" stroke="#3b6b2a" className="relative mt-8 h-16 w-auto sm:h-20" />
      </div>
      <p className="mt-8 font-titre text-3xl font-bold text-encre">Les premiers articles arrivent</p>
      <p className="mx-auto mt-3 max-w-lg text-lg text-gris">
        Le catalogue se remplit. En attendant, passez nous voir à Fidjrossè ou écrivez-nous : nous vous dirons ce qui vient d&apos;arriver.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <a
          href={whatsappLink(phone, "Bonjour Lapoopyy Store ! Quelles sont vos nouveautés ?")}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-full bg-vert-fonce px-6 py-3.5 font-extrabold text-white shadow-md transition hover:brightness-110"
        >
          <MessageCircle className="size-5" aria-hidden />
          Écrire sur WhatsApp
        </a>
        <Link
          href="/contact"
          className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 font-extrabold text-encre ring-1 ring-ligne transition hover:bg-jaune-pale"
        >
          <MapPin className="size-5 text-rose-fonce" aria-hidden />
          Nous rendre visite
        </Link>
      </div>
    </div>
  );
}

function CatalogueSkeleton() {
  return (
    <section className="bg-white px-4 pb-24 pt-10 sm:px-8" aria-hidden>
      <div className="mx-auto max-w-6xl">
        <div className="h-10 w-72 rounded-2xl bg-creme" />
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[15rem_1fr]">
          <div className="hidden h-[32rem] rounded-2xl bg-creme lg:block" />
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <li key={i}>
                <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-ligne">
                  <div className="aspect-square animate-pulse bg-[#f4f4f6]" />
                  <div className="space-y-2 p-3.5">
                    <div className="h-4 w-2/3 rounded-full bg-creme" />
                    <div className="h-4 w-1/3 rounded-full bg-creme" />
                    <div className="h-9 rounded-full bg-creme" />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
