import { ErrorScreen } from "@/components/error-screen";

// Article, commande ou client introuvable dans le back-office (supprimé, ou adresse fausse).
export default function AdminNotFound() {
  return (
    <ErrorScreen kind="introuvable" title="Introuvable" homeHref="/admin" homeLabel="Retour au tableau de bord" compact>
      <p>Cet élément n&apos;existe pas ou a été supprimé.</p>
    </ErrorScreen>
  );
}
