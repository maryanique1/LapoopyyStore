import type { Metadata } from "next";
import { Suspense } from "react";
import { VisitShop, VisitShopSkeleton } from "@/components/home/sections";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contactez Lapoopyy Store sur WhatsApp ou par téléphone, ou passez à la boutique à Fidjrossè, Cotonou.",
};

export default function ContactPage() {
  return (
    <>
      <section className="bg-[linear-gradient(180deg,#fde7f4_0%,#fffcf6_100%)] px-4 pb-2 pt-12 sm:px-8 sm:pt-16">
        <div className="mx-auto max-w-6xl">
          <p className="font-titre text-sm font-semibold uppercase tracking-[0.22em] text-rose-fonce">Contact</p>
          <h1 className="mt-3 max-w-2xl font-titre text-4xl font-bold leading-[1.05] text-marine sm:text-6xl">
            Une question ? <span className="whitespace-nowrap">Écrivez-nous</span>
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-gris">
            Une taille, une disponibilité, une livraison : la boutique vous répond sur WhatsApp et au téléphone. Vous pouvez
            aussi passer nous voir.
          </p>
        </div>
      </section>
      <Suspense fallback={<VisitShopSkeleton />}>
        <VisitShop />
      </Suspense>
    </>
  );
}
