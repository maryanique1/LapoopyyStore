// Messages clairs pour les refus de la base (panier, commande, paiement).

export const ORDER_ERRORS: Record<string, string> = {
  NON_CONNECTE: "Connectez-vous pour continuer.",
  COMPTE_DESACTIVE: "Votre compte est désactivé. Écrivez-nous sur WhatsApp.",
  RESERVE_CLIENT: "Les comptes de l'équipe servent au back-office. Pour acheter, utilisez un compte client.",
  QUANTITE_INVALIDE: "Quantité invalide.",
  PIECE_INTROUVABLE: "Cet article n'est plus en ligne.",
  PLUS_DISPONIBLE: "Cet article vient d'être vendu.",
  BLOQUEE:
    "Un autre client est en train de payer cet article. S'il ne va pas au bout, l'article redevient disponible : réessayez dans quelques minutes.",
  CONDITIONS_NON_ACCEPTEES: "Acceptez les conditions de vente pour commander.",
  COORDONNEES_MANQUANTES: "Indiquez votre nom et votre numéro WhatsApp.",
  ADRESSE_MANQUANTE: "Indiquez le quartier ou l'adresse de livraison.",
  PANIER_VIDE: "Il n'y a rien à commander.",
  COMMANDE_INTROUVABLE: "Commande introuvable.",
  STATUT_INCOMPATIBLE: "Cette commande ne peut plus être payée ici.",
  VERROU_EXPIRE: "Le délai de paiement est dépassé.",
  CHEMIN_INVALIDE: "Fichier refusé.",
  PRIX_SUR_DEMANDE: "Cet article se vend sur demande : écrivez-nous sur WhatsApp pour le prix.",
};

/** L'erreur de la base en français ; l'article en cause est cité quand la base le donne. */
export function orderErrorMessage(error: { message: string; details?: string | null }) {
  const code = Object.keys(ORDER_ERRORS).find((k) => error.message.includes(k));
  if (!code) return "Une erreur est survenue. Réessayez dans un instant.";
  const text = ORDER_ERRORS[code];
  if (error.details && (code === "PLUS_DISPONIBLE" || code === "BLOQUEE" || code === "PRIX_SUR_DEMANDE")) {
    return `« ${error.details} » : ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
  }
  return text;
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
