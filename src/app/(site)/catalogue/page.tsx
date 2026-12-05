import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { MapPin, MessageCircle, Search, SearchX } from "lucide-react";
import { ProductCard } from "@/components/catalogue/product-card";
import { BodyOnHanger, DressOnHanger, Shoes, TeeOnHanger } from "@/components/home/illustrations";
import type { Audience } from "@/lib/catalogue";
import { getCatalogue } from "@/lib/catalogue-data";
import { whatsappLink } from "@/lib/format";
import { getShopInfo } from "@/lib/shop";

export const metadata: Metadata = {
  title: "Catalogue",
  description: "Les vêtements et chaussures pour enfants de 0 à 12 ans de Lapoopyy Store : articles importés, souvent uniques, à Cotonou.",
};

const POUR: { value: "" | Audience; label: string }[] = [
  { value: "", label: "Tous" },
  { value: "fille", label: "Fille" },
  { value: "garcon", label: "Garçon" },
];

export default function CataloguePage({ searchParams }: PageProps<"/catalogue">) {
  return (
    <>
      <section className="bg-[linear-gradient(180deg,#fff7d6_0%,#fffcf6_100%)] px-4 pb-6 pt-12 sm:px-8 sm:pt-16">
        <div className="mx-auto max-w-6xl">
          <p className="font-titre text-sm font-semibold uppercase tracking-[0.22em] text-rose-fonce">Le catalogue</p>
          <h1 className="mt-3 font-titre text-4xl font-bold leading-[1.05] text-encre sm:text-6xl">Tous nos articles</h1>
          <p className="mt-4 max-w-2xl text-lg text-gris">
            Des vêtements et des chaussures pour les enfants de 0 à 12 ans, importés et souvent en un seul exemplaire. Touchez un
            article pour le voir sur le mannequin, choisir la taille et l&apos;ajouter au panier.
          </p>
        </div>
      </section>
      <Suspense fallback={<CatalogueSkeleton />}>
        <CatalogueResults searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function first(v: string | string[] | undefined) {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

async function CatalogueResults({ searchParams }: Pick<PageProps<"/catalogue">, "searchParams">) {
  const params = await searchParams;
  const pour = (POUR.find((p) => p.value && p.value === first(params.pour))?.value || null) as Audience | null;
  const q = first(params.q).slice(0, 60);
  const products = await getCatalogue({ pour, q });
  const filtered = Boolean(pour || q);

  const href = (nextPour: string | null) => {
    const sp = new URLSearchParams();
    if (nextPour) sp.set("pour", nextPour);
    if (q) sp.set("q", q);
    const s = sp.toString();
    return s ? `/catalogue?${s}` : "/catalogue";
  };

  return (
    <section className="bg-creme px-4 pb-24 sm:px-8">
      <div className="mx-auto max-w-6xl">
        {/* Filtres */}
        <div className="sticky top-16 z-30 -mx-4 border-b border-ligne/70 bg-creme/95 px-4 py-3 backdrop-blur sm:top-[4.5rem] sm:-mx-8 sm:px-8">
          <div className="flex items-center justify-between gap-2">
              <div className="flex shrink-0 rounded-full bg-white p-1 ring-1 ring-ligne" role="group" aria-label="Pour">
                {POUR.map((p) => {
                  const active = (pour ?? "") === p.value;
                  return (
                    <Link
                      key={p.label}
                      href={href(p.value || null)}
                      aria-current={active ? "true" : undefined}
                      className={`rounded-full px-3.5 py-1.5 text-sm font-bold transition ${active ? "bg-jaune text-encre" : "text-gris hover:text-encre"}`}
                    >
                      {p.label}
                    </Link>
                  );
                })}
              </div>
              <Form action="/catalogue" className="relative min-w-0 flex-1 sm:w-72 sm:flex-none" role="search">
                {pour && <input type="hidden" name="pour" value={pour} />}
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-gris" aria-hidden />
                <input
                  type="search"
                  name="q"
                  defaultValue={q}
                  placeholder="Rechercher : robe, jean…"
                  aria-label="Rechercher un article"
                  className="h-10 w-full rounded-full border border-ligne bg-white pl-10 pr-4 text-sm text-encre outline-none placeholder:text-gris/70 focus:border-ciel focus:ring-4 focus:ring-ciel/20"
                />
              </Form>
          </div>
        </div>

        {products.length > 0 ? (
          <>
            <p className="mt-6 text-sm font-bold text-gris" aria-live="polite">
              {products.length} article{products.length > 1 ? "s" : ""}
              {pour ? ` pour ${pour === "fille" ? "fille" : "garçon"}` : ""}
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
            <p className="mt-5 font-titre text-2xl font-bold text-encre">Aucun article ne correspond</p>
            <p className="mt-2 text-gris">Essayez un autre mot, ou retirez le filtre.</p>
            <Link href="/catalogue" className="mt-6 inline-flex rounded-full bg-jaune px-6 py-3 font-extrabold text-encre shadow-md transition hover:brightness-95">
              Voir tout le catalogue
            </Link>
          </div>
        ) : (
          <Suspense fallback={null}>
            <EmptyCatalogue />
          </Suspense>
        )}
      </div>
    </section>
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
          href="/a-propos#boutique"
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
        <div className="flex justify-end py-3">
          <span className="h-10 w-full rounded-full bg-white ring-1 ring-ligne sm:w-96" />
        </div>
        <ul className="mt-10 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <li key={i}>
              <div className="overflow-hidden rounded-3xl bg-white ring-1 ring-ligne">
                <div className="aspect-4/5 animate-pulse bg-creme" />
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
