import { ErrorScreen } from "@/components/error-screen";

// Article retiré ou adresse fausse, dans les pages du site.
export default function SiteNotFound() {
  return (
    <>
      <title>Page introuvable · Lapoopyy Store</title>
      <ErrorScreen kind="introuvable" title="Page introuvable" homeHref="/catalogue" homeLabel="Voir nos produits">
        <p>Cette page n&apos;existe pas, ou l&apos;article a été retiré de la boutique.</p>
      </ErrorScreen>
    </>
  );
}
