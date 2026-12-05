import { Suspense } from "react";
import { HeroCarousel } from "@/components/home/hero-carousel";
import { HomeLoader } from "@/components/home/home-loader";
import { AccountBanner, CategoryTiles, HowToOrder, NewArrivals, NewArrivalsSkeleton } from "@/components/home/sections";

/**
 * Accueil (maquette) : écran « On allume la boutique… », bandeau défilant, catégories, nouveautés, comment commander,
 * bannière « Créez un compte ».
 */
export default function Home() {
  return (
    <>
      <HomeLoader />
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
