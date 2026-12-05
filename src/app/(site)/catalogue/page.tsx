import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { MapPin, MessageCircle, Search, SearchX } from "lucide-react";
import { ProductCard } from "@/components/catalogue/product-card";
import { BodyOnHanger, DressOnHanger, Shoes, TeeOnHanger } from "@/components/home/illustrations";
import { CATEGORIES, findCategory } from "@/lib/catalogue";
import { getCatalogue } from "@/lib/catalogue-data";
import { whatsappLink } from "@/lib/format";
import { getShopInfo } from "@/lib/shop";

export const metadata: Metadata = {
  title: "Nos produits",
  description: "Les vêtements, chaussures et accessoires pour enfants de 0 à 12 ans de Lapoopyy Store : articles importés, souvent uniques, à Cotonou.",
};

export default function CataloguePage({ searchParams }: PageProps<"/catalogue">) {
  return (
    <Suspense
      fallback={
        <>
          <CatalogueHero title="Tous nos produits" />
          <CatalogueSkeleton />
        </>
      }
    >
      <Catalogue searchParams={searchParams} />
    </Suspense>
  );
}

function first(v: string | string[] | undefined) {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

function CatalogueHero({ title, ages }: { title: string; ages?: string | null }) {
  return (
    <section className="bg-[linear-gradient(180deg,#fff7d6_0%,#fffcf6_100%)] px-4 pb-6 pt-12 sm:px-8 sm:pt-16">
      <div className="mx-auto max-w-6xl">
        <p className="font-titre text-sm font-semibold uppercase tracking-[0.22em] text-rose-fonce">Nos produits</p>
        <h1 className="mt-3 font-titre text-4xl font-bold leading-[1.05] text-marine sm:text-6xl">
          {title}
          {ages && <span className="ml-3 align-middle font-titre text-2xl font-semibold text-gris sm:text-3xl">{ages}</span>}
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-gris">
          Des articles importés, souvent en un seul exemplaire. Touchez un article pour le voir sur le mannequin, choisir la
          taille et l&apos;ajouter au panier.
        </p>
      </div>
    </section>
  );
}

async function Catalogue({ searchParams }: Pick<PageProps<"/catalogue">, "searchParams">) {
  const params = await searchParams;
  const category = findCategory(first(params.categorie));
  const q = first(params.q).slice(0, 60);
  const products = await getCatalogue({ categorie: category?.slug ?? null, q });
  const filtered = Boolean(category || q);

  const href = (slug: string | null) => {
    const sp = new URLSearchParams();
    if (slug) sp.set("categorie", slug);
    if (q) sp.set("q", q);
    const s = sp.toString();
    return s ? `/catalogue?${s}` : "/catalogue";
  };
  const chips = [{ slug: null, label: "Tous" }, ...CATEGORIES.map((c) => ({ slug: c.slug, label: c.label }))];

  return (
    <>
      <CatalogueHero title={category?.label ?? "Tous nos produits"} ages={category?.ages} />
      <section className="bg-creme px-4 pb-24 sm:px-8">
        <div className="mx-auto max-w-6xl">
          {/* Filtres */}
          <div className="sticky top-16 z-30 -mx-4 border-b border-ligne/70 bg-creme/95 px-4 py-3 backdrop-blur sm:top-18 sm:-mx-8 sm:px-8">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <nav aria-label="Catégories" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
                <ul className="flex w-max gap-2">
                  {chips.map((c) => {
                    const active = (category?.slug ?? null) === c.slug;
                    return (
                      <li key={c.label}>
                        <Link
                          href={href(c.slug)}
                          aria-current={active ? "page" : undefined}
                          className={`block whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold ring-1 transition ${
                            active ? "bg-marine text-white ring-marine" : "bg-white text-marine ring-ligne hover:ring-rose-vif"
                          }`}
                        >
                          {c.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </nav>
              <Form action="/catalogue" className="relative min-w-0 lg:w-72" role="search">
                {category && <input type="hidden" name="categorie" value={category.slug} />}
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-gris" aria-hidden />
                <input
                  type="search"
                  name="q"
                  defaultValue={q}
                  placeholder="Rechercher : robe, jean…"
                  aria-label="Rechercher un article"
                  maxLength={60}
                  className="h-10 w-full rounded-full border border-ligne bg-white pl-10 pr-4 text-sm text-encre outline-none placeholder:text-gris/70 focus:border-ciel focus:ring-4 focus:ring-ciel/20"
                />
              </Form>
            </div>
          </div>

          {products.length > 0 ? (
            <>
              <p className="mt-6 text-sm font-bold text-gris" aria-live="polite">
                {products.length} article{products.length > 1 ? "s" : ""}
                {category ? ` · ${category.label}` : ""}
                {q ? ` · recherche « ${q} »` : ""}
              </p>
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
                {products.map((p, i) => (
                  <li key={p.id}>
                    <ProductCard product={p} priority={i < 4} />
                  </li>
                ))}
              </ul>
            </>
          ) : filtered ? (
            <div className="mx-auto mt-16 max-w-md text-center">
              <span className="mx-auto grid size-16 place-items-center rounded-3xl bg-ciel-pale text-ciel-fonce">
                <SearchX className="size-8" aria-hidden />
              </span>
              <p className="mt-5 font-titre text-2xl font-bold text-encre">
                {q ? "Aucun article ne correspond" : "Pas encore d'article ici"}
              </p>
              <p className="mt-2 text-gris">
                {q ? "Essayez un autre mot, ou retirez le filtre." : "Cette catégorie se remplit bientôt. Voyez les autres en attendant."}
              </p>
              <Link
                href="/catalogue"
                className="mt-6 inline-flex rounded-full bg-jaune-vif px-6 py-3 font-extrabold text-marine shadow-md transition hover:brightness-105"
              >
                Voir tous nos produits
              </Link>
            </div>
          ) : (
            <Suspense fallback={null}>
              <EmptyCatalogue />
            </Suspense>
          )}
        </div>
      </section>
    </>
  );
}

/** Catalogue encore vide : quelques vêtements dessinés, et deux façons de nous joindre. */
async function EmptyCatalogue() {
  const { phone } = await getShopInfo();
  return (
    <div className="mt-10 overflow-hidden rounded-[2.5rem] bg-white px-6 py-12 text-center ring-1 ring-ligne sm:px-12">
      <div className="relative mx-auto flex max-w-lg items-start justify-center gap-3 sm:gap-6" aria-hidden>
        <BodyOnHanger fill="#fddf60" stroke="#7a5c00" className="relative h-24 w-auto sm:h-32" />
        <DressOnHanger fill="#f273cb" stroke="#a3156f" className="relative h-24 w-auto sm:h-32" />
        <TeeOnHanger fill="#3eb8fd" stroke="#0a5f8f" className="relative h-24 w-auto sm:h-32" />
        <Shoes fill="#9bd189" stroke="#3b6b2a" className="relative mt-8 h-16 w-auto sm:h-20" />
      </div>
      <p className="mt-8 font-titre text-3xl font-bold text-encre">Les premiers articles arrivent</p>
      <p className="mx-auto mt-3 max-w-lg text-lg text-gris">
        Le catalogue se remplit. En attendant, passez nous voir à Fidjrossè ou écrivez-nous : nous vous dirons ce qui vient
        d&apos;arriver.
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
    <section className="bg-creme px-4 pb-24 sm:px-8" aria-hidden>
      <div className="mx-auto max-w-6xl">
        <div className="flex justify-between gap-3 py-3">
          <span className="h-10 w-full rounded-full bg-white ring-1 ring-ligne sm:w-[30rem]" />
          <span className="hidden h-10 w-72 rounded-full bg-white ring-1 ring-ligne lg:block" />
        </div>
        <ul className="mt-10 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <li key={i}>
              <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-ligne">
                <div className="aspect-4/5 animate-pulse bg-[#f4f1f3]" />
                <div className="space-y-2 p-4">
                  <div className="h-4 w-2/3 rounded-full bg-creme" />
                  <div className="h-4 w-1/3 rounded-full bg-creme" />
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
