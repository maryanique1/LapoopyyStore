import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Heart, ShoppingBag } from "lucide-react";
import { withVisuals } from "@/components/category-visuals";
import { CategoryTile } from "@/components/home/sections";
import { LapoopyyWordmark } from "@/components/lapoopyy-wordmark";
import { ScreenHero } from "@/components/screen-hero";
import { getCategories } from "@/lib/categories";
import facade from "../../../../public/boutique/facade-jour.webp";
import hero from "../../../../public/accueil/hero-a-propos.webp";

export const metadata: Metadata = {
  title: "À propos",
  description:
    "Lapoopyy Store, la boutique de mode des enfants de 0 à 12 ans à Fidjrossè, Cotonou, et en ligne : vêtements, chaussures et accessoires, paiement par Mobile Money.",
};

/** Page « À propos » (maquette) : bandeau, histoire, catalogue, engagement. */
export default function AboutPage() {
  return (
    <>
      <ScreenHero
        image={hero}
        bg="bg-[#fce1ee]"
        label="À propos de Lapoopyy Store"
        focus="object-[93%_50%]"
        decor={<span className="absolute -left-10 top-[55%] hidden size-24 rounded-full bg-ciel/50 lg:block" aria-hidden />}
      >
        <Heart className="mb-2 hidden size-9 -rotate-12 text-rose-vif lg:block" strokeWidth={2.25} aria-hidden />
        <h1 className="font-titre text-[2.4rem] font-bold leading-[1.02] text-marine sm:text-5xl lg:text-[3.6rem]">
          À propos de
          <span className="block">
            <LapoopyyWordmark /> Store
          </span>
        </h1>
        <p className="mt-5 max-w-md text-lg font-semibold leading-snug text-marine/80">
          La boutique dédiée à la mode des enfants de 0 à 12 ans, à Cotonou et en ligne.
        </p>
        <Link
          href="#histoire"
          className="mt-7 inline-flex items-center rounded-full bg-rose-vif px-7 py-3.5 font-extrabold text-white shadow-lg shadow-rose-vif/25 transition hover:brightness-105"
        >
          Découvrir notre histoire
        </Link>
      </ScreenHero>

      <Story />
      <Catalogue />
      <Commitment />
    </>
  );
}

// --- Notre histoire ----------------------------------------------------------------------------------------

function Story() {
  return (
    <section id="histoire" aria-labelledby="titre-histoire" className="scroll-mt-20 bg-white px-4 pt-14 sm:px-8 sm:pt-20">
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-8 md:grid-cols-[1.05fr_1fr] md:gap-12">
        <Image
          src={facade}
          alt="La façade de la boutique Lapoopyy Store : enseigne multicolore, vitrine avec mannequins enfants, palmiers de chaque côté"
          sizes="(min-width: 768px) 560px, 100vw"
          className="aspect-2/1 w-full rounded-[1.75rem] object-cover shadow-xl shadow-black/10"
        />
        <div>
          <h2 id="titre-histoire" className="font-titre text-4xl font-bold leading-tight text-marine sm:text-5xl">
            Notre <span className="text-rose-vif">histoire</span>
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-encre/85">
            <strong className="font-extrabold text-marine">Lapoopyy Store</strong> est née de la passion pour la mode enfantine et du désir
            d&apos;offrir aux parents une boutique fiable, moderne et accessible, avec des vêtements, chaussures et accessoires de qualité pour
            les bébés, filles et garçons de 0 à 12 ans.
          </p>
          <p className="mt-4 text-lg leading-relaxed text-encre/85">
            La boutique vous accueille à Fidjrossè, à Cotonou : des articles importés, souvent en un seul exemplaire, à voir sur place ou sur
            le site, où chaque article tourne sur un mannequin enfant.
          </p>
        </div>
      </div>
    </section>
  );
}

// --- Notre catalogue -------------------------------------------------------------------------------------

/** Les univers de vêtements : les catégories visibles, sans les chaussures et accessoires. */
async function Catalogue() {
  const univers = withVisuals(await getCategories()).filter((c) => c.slug !== "chaussures-accessoires");
  return (
    <section aria-labelledby="titre-catalogue" className="bg-white px-4 pt-16 sm:px-8 sm:pt-20">
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-8 lg:grid-cols-[17rem_1fr] lg:gap-10">
        <div>
          <h2 id="titre-catalogue" className="font-titre text-4xl font-bold leading-tight text-marine">
            Notre <span className="text-rose-vif">catalogue</span>
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-encre/85">Découvrez un large choix d&apos;articles regroupés en {univers.length} univers :</p>
        </div>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5">
          {univers.map((c) => (
            <li key={c.slug}>
              <CategoryTile category={c} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// --- Notre engagement ------------------------------------------------------------------------------------

function Commitment() {
  return (
    <section aria-labelledby="titre-engagement" className="bg-white px-4 pb-16 pt-16 sm:px-8 sm:pt-20">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-4xl bg-[linear-gradient(100deg,#6a22bb_0%,#8f18d4_48%,#551eb0_100%)] px-6 py-9 sm:px-10 lg:py-10">
        <span className="absolute -bottom-14 -left-14 size-28 rounded-full bg-vert-vif sm:size-32" aria-hidden />
        <span className="absolute -bottom-16 -right-12 size-32 rounded-full bg-jaune-vif sm:size-36" aria-hidden />
        <svg viewBox="0 0 24 24" className="absolute right-8 top-5 hidden size-12 rotate-12 text-jaune-vif lg:block" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" aria-hidden>
          <path d="m2.5 8 4.8 4L12 4.5 16.7 12l4.8-4-2 11h-15z" />
        </svg>

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:gap-8">
          <div className="flex items-center gap-6 lg:flex-1">
            <ShoppingBag className="hidden size-20 shrink-0 text-white sm:block" strokeWidth={1.5} aria-hidden />
            <span className="hidden h-24 w-px shrink-0 bg-white/40 sm:block" aria-hidden />
            <div>
              <h2 id="titre-engagement" className="font-titre text-3xl font-bold leading-tight text-white sm:text-4xl">
                Notre <span className="text-jaune-vif">engagement</span>
              </h2>
              <p className="mt-2 max-w-xl text-white/90 sm:text-lg">
                Vous offrir une expérience d&apos;achat agréable, des produits conformes à vos attentes et un accompagnement de qualité à chaque
                étape de votre commande.
              </p>
            </div>
          </div>
          <Link
            href="/catalogue"
            className="inline-flex shrink-0 items-center self-start rounded-full bg-jaune-vif px-7 py-3.5 font-extrabold text-marine shadow-lg shadow-black/15 transition hover:brightness-105 lg:mr-16 lg:self-center"
          >
            Explorer nos produits
          </Link>
        </div>
      </div>
    </section>
  );
}
