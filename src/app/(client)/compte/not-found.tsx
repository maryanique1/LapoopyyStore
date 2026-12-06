import { ErrorScreen } from "@/components/error-screen";

// Commande d'un autre client, ou adresse fausse, dans l'espace client.
export default function ClientNotFound() {
  return (
    <ErrorScreen kind="introuvable" title="Page introuvable" homeHref="/compte/commandes" homeLabel="Voir mes commandes" compact>
      <p>Cette page n&apos;existe pas, ou elle ne fait pas partie de votre compte.</p>
    </ErrorScreen>
  );
}
