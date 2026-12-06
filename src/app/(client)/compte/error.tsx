"use client";

import { useEffect } from "react";
import { ErrorScreen, errorDigest } from "@/components/error-screen";

// Erreur dans l'espace client : le menu de l'espace reste affiché.
export default function ClientError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = errorDigest(error);
  return (
    <ErrorScreen kind="erreur" title="Cette page n'a pas pu s'afficher" onRetry={retry} homeHref="/compte" homeLabel="Retour à mon espace" compact>
      <p>La connexion avec la boutique a eu un souci. Vos commandes ne sont pas perdues : réessayez dans un instant.</p>
      {digest ? <p className="mt-2 text-xs">Référence : {digest}</p> : null}
    </ErrorScreen>
  );
}
