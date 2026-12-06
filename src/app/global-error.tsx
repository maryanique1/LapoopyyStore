"use client";

import { useEffect } from "react";
import { ErrorScreen, errorDigest } from "@/components/error-screen";
import "./globals.css";

// Panne jusque dans la mise en page générale : cette page remplace tout le document, avec ses propres balises.
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = errorDigest(error);
  return (
    <html lang="fr" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-white font-sans">
        <title>Un souci technique · Lapoopyy Store</title>
        <ErrorScreen kind="erreur" title="Le site rencontre un souci" onRetry={retry}>
          <p>Ce n&apos;est pas de votre faute. Réessayez dans un instant ; si le souci continue, écrivez-nous sur WhatsApp.</p>
          {digest ? <p className="mt-2 text-xs">Référence : {digest}</p> : null}
        </ErrorScreen>
      </body>
    </html>
  );
}
