import { formatFcfa, type OrderStatus } from "@/lib/format";
import { formatPhone } from "@/lib/phone";

type OrderForMessage = {
  number: string;
  contact_name: string;
  total: number;
  status: OrderStatus;
  delivery_mode: string;
  courier_name?: string | null;
  courier_phone?: string | null;
  rejection_note?: string | null;
};

/** Message WhatsApp de l'équipe au client, adapté au statut de la commande (confirmation, paiement reçu, pièces prêtes, coursier en route). */
export function orderWhatsappText(o: OrderForMessage) {
  const hello = `Bonjour ${o.contact_name}, c'est Lapoopyy Store.`;
  const n = o.number;
  switch (o.status) {
    case "a_contacter":
      return o.rejection_note
        ? `${hello} Nous n'avons pas trouvé votre paiement pour la commande ${n} (${formatFcfa(o.total)}) : ${o.rejection_note} Pouvez-vous vérifier et nous renvoyer la bonne capture ?`
        : `${hello} Merci pour votre commande ${n} (${formatFcfa(o.total)}) ! Pour la confirmer, il reste le paiement par mobile money : voulez-vous que nous vous envoyions le numéro ?`;
    case "paiement_a_verifier":
      return `${hello} Nous avons bien reçu la capture de votre paiement pour la commande ${n} : nous la vérifions et revenons vers vous.`;
    case "payee":
      return `${hello} Paiement reçu pour la commande ${n}, merci ! Vos articles sont mis de côté : nous vous prévenons dès qu'ils sont prêts.`;
    case "prete":
      return o.delivery_mode === "coursier"
        ? `${hello} Votre commande ${n} est prête : le coursier part bientôt.`
        : `${hello} Votre commande ${n} est prête : vous pouvez passer la retirer à la boutique.`;
    case "en_livraison": {
      const courier = [o.courier_name, o.courier_phone ? formatPhone(o.courier_phone) : null].filter(Boolean).join(", ");
      return `${hello} Le coursier est en route avec votre commande ${n}.${courier ? ` Coursier : ${courier}.` : ""} Le coursier se paie à la livraison.`;
    }
    case "terminee":
      return `${hello} Merci pour votre achat (commande ${n}) ! À bientôt.`;
    case "plus_disponible":
      return `${hello} Désolé : un article de votre commande ${n} a été payé par un autre client juste avant vous. Nous avons peut-être un article proche : voulez-vous que nous vous le montrions ?`;
    case "annulee":
      return `${hello} Votre commande ${n} est annulée. Écrivez-nous si vous avez une question.`;
  }
}
