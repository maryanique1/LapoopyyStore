"use client";

import { useEffect } from "react";
import { ErrorScreen, errorDigest } from "@/components/error-screen";

// Erreur dans une page du site (catalogue, panier, commande…) : l'en-tête et le pied de page restent affichés.
export default function SiteError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = errorDigest(error);
  return (
    <ErrorScreen kind="erreur" title="Cette page n'a pas pu s'afficher" onRetry={retry}>
      <p>La connexion avec la boutique a eu un souci. Réessayez dans un instant ; si le souci continue, écrivez-nous sur WhatsApp.</p>
      {digest ? <p className="mt-2 text-xs">Référence : {digest}</p> : null}
    </ErrorScreen>
  );
}
