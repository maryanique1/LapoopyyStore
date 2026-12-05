import { Suspense } from "react";
import { HeroCarousel } from "@/components/home/hero-carousel";
import { AccountBanner, CategoryTiles, HowToOrder, NewArrivals, NewArrivalsSkeleton } from "@/components/home/sections";

/** Accueil (maquette) : bandeau défilant, catégories, nouveautés, comment commander, bannière « Créez un compte ». */
export default function Home() {
  return (
    <>
      <HeroCarousel />
      <CategoryTiles />
      <Suspense fallback={<NewArrivalsSkeleton />}>
        <NewArrivals />
      </Suspense>
      <HowToOrder />
      <AccountBanner />
    </>
  );
}
