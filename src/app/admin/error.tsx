"use client";

import { useEffect } from "react";
import { ErrorScreen, errorDigest } from "@/components/error-screen";

// Erreur dans le back-office : le menu reste affiché. La référence aide à retrouver l'erreur dans le journal du serveur.
export default function AdminError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = errorDigest(error);
  return (
    <ErrorScreen kind="erreur" title="Cette page n'a pas pu s'afficher" onRetry={retry} homeHref="/admin" homeLabel="Retour au tableau de bord" compact>
      <p>La base de données n&apos;a pas répondu correctement. Rien n&apos;a été modifié : réessayez dans un instant.</p>
      {digest ? <p className="mt-2 text-xs">Référence : {digest}</p> : null}
    </ErrorScreen>
  );
}
