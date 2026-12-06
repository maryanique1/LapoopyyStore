import { Suspense } from "react";
import { SiteBanner } from "@/components/site-banner";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getSiteBanners } from "@/lib/site-banners";

// Pages du site (accueil, catalogue, compte, connexion…) : bannière des événements, en-tête et pied de page du site.
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Suspense fallback={null}>
        <Banners />
      </Suspense>
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </>
  );
}

/** Les événements du moment (back-office, « Événements ») : live, promotion, déstockage, annonce. */
async function Banners() {
  const { banners, readAt } = await getSiteBanners();
  return banners.length ? <SiteBanner banners={banners} readAt={readAt} /> : null;
}
