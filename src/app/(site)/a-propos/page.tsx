import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { HowToOrder, Promises, VisitShop, VisitShopSkeleton } from "@/components/home/sections";
import { LapoopyyWordmark } from "@/components/lapoopyy-wordmark";
import facade from "../../../../public/boutique/facade-jour.webp";

export const metadata: Metadata = {
  title: "À propos",
  description:
    "Lapoopyy Store, le prêt-à-porter des enfants de 0 à 12 ans à Fidjrossè, Cotonou : articles importés, souvent uniques, paiement par mobile money.",
};

export default function AboutPage() {
  return (
    <>
      <section className="relative overflow-hidden bg-[linear-gradient(180deg,#e4f5ff_0%,#fffcf6_100%)] px-4 pb-16 pt-12 sm:px-8 sm:pt-16">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 md:grid-cols-[1fr_1.15fr]">
          <div>
            <p className="font-titre text-sm font-semibold uppercase tracking-[0.22em] text-ciel-fonce">À propos</p>
            <h1 className="mt-3 font-titre text-4xl font-bold leading-[1.05] text-encre sm:text-6xl">
              <span className="sr-only">Lapoopyy Store</span>
              <span aria-hidden className="font-sans font-[1000]">
                <LapoopyyWordmark /> Store
              </span>
            </h1>
            <p className="mt-5 text-lg leading-relaxed text-gris">
              Une boutique de prêt-à-porter pour les enfants de 0 à 12 ans, à Fidjrossè, sur la route des Pêches. Nous choisissons
              des vêtements et des chaussures importés, le plus souvent en un seul exemplaire : bébés, filles et garçons y trouvent
              des articles qu&apos;on ne croise pas partout.
            </p>
            <p className="mt-4 text-lg leading-relaxed text-gris">
              Sur le site, chaque article a sa photo et sa description. Touchez-le : il s&apos;affiche sur un mannequin enfant qui
              tourne sur lui-même, pour le voir sous tous les angles avant de l&apos;ajouter au panier.
            </p>
          </div>
          <div className="relative">
            <div className="absolute -inset-3 rotate-2 rounded-[2.5rem] bg-jaune/40" aria-hidden />
            <Image
              src={facade}
              alt="La façade de la boutique Lapoopyy Store : enseigne multicolore, vitrine avec mannequins enfants, palmiers de chaque côté"
              priority
              sizes="(min-width: 768px) 55vw, 100vw"
              className="relative w-full rounded-4xl shadow-2xl shadow-black/10 ring-1 ring-white"
            />
          </div>
        </div>
      </section>

      <Promises />
      <div className="h-16 bg-creme" aria-hidden />
      <HowToOrder />
      <Suspense fallback={<VisitShopSkeleton />}>
        <VisitShop />
      </Suspense>
    </>
  );
}
