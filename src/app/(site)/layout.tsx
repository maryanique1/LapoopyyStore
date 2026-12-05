import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

// Pages classiques (compte, connexion…) : en-tête et pied de page du site.
// L'accueil immersif a sa propre mise en page plein écran.
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </>
  );
}
