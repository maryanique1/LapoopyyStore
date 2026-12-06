import { ErrorScreen } from "@/components/error-screen";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

// Adresse qui ne correspond à aucune page : affichée avec l'en-tête et le pied de page du site.
export default function NotFound() {
  return (
    <>
      <title>Page introuvable · Lapoopyy Store</title>
      <SiteHeader />
      <main className="flex-1">
        <ErrorScreen kind="introuvable" title="Page introuvable" homeHref="/catalogue" homeLabel="Voir nos produits">
          <p>Cette page n&apos;existe pas. Vérifiez l&apos;adresse, ou découvrez nos articles.</p>
        </ErrorScreen>
      </main>
      <SiteFooter />
    </>
  );
}
