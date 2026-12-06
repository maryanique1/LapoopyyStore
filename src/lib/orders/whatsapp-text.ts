import { siteUrl } from "@/lib/env";
import { formatFcfa, type OrderStatus } from "@/lib/format";
import { formatPhone } from "@/lib/phone";

export type MessageItem = {
  product_name: string;
  size: string | null;
  quantity: number;
  /** La fiche n'est liée que si l'article est encore en ligne. */
  products?: { slug: string; status: string } | null;
};

type OrderForMessage = {
  contact_name: string;
  total: number;
  status: OrderStatus;
  delivery_mode: string;
  courier_name?: string | null;
  courier_phone?: string | null;
  rejection_note?: string | null;
  order_items: MessageItem[];
};

const MAX_LINKS = 3;

function itemLabel(i: MessageItem) {
  return `${i.quantity > 1 ? `${i.quantity} × ` : ""}${i.product_name}${i.size ? ` (${i.size})` : ""}`;
}

/**
 * Les articles de la commande, un par ligne avec le lien de leur fiche : le client ne connaît ni le numéro de
 * commande ni les références, il reconnaît le nom et la photo (WhatsApp montre la photo du premier lien).
 */
function itemsBlock(items: MessageItem[]) {
  if (items.length === 0) return "";
  const lines = items.slice(0, MAX_LINKS).map((i) => `• ${itemLabel(i)}${i.products?.status === "publiee" ? ` : ${siteUrl}/catalogue/${i.products.slug}` : ""}`);
  const rest = items.length - MAX_LINKS;
  if (rest > 0) lines.push(`• et ${rest} autre${rest > 1 ? "s" : ""} article${rest > 1 ? "s" : ""}`);
  return `\n\n${lines.join("\n")}`;
}

/** Message WhatsApp de l'équipe au client, adapté au statut de la commande (confirmation, paiement reçu, articles prêts, coursier en route). */
export function orderWhatsappText(o: OrderForMessage) {
  const hello = `Bonjour ${o.contact_name}, c'est Lapoopyy Store.`;
  const one = o.order_items.reduce((a, i) => a + i.quantity, 0) <= 1;
  const them = one ? "votre article" : "vos articles";
  const body = (() => {
    switch (o.status) {
      case "a_contacter":
        return o.rejection_note
          ? `${hello} Nous n'avons pas trouvé votre paiement de ${formatFcfa(o.total)} pour votre commande : ${o.rejection_note} Pouvez-vous vérifier et nous renvoyer la bonne capture ?`
          : `${hello} Merci pour votre commande (${formatFcfa(o.total)}) ! Pour la confirmer, il reste le paiement par mobile money : voulez-vous que nous vous envoyions le numéro ?`;
      case "paiement_a_verifier":
        return `${hello} Nous avons bien reçu la capture de votre paiement (${formatFcfa(o.total)}) : nous la vérifions et revenons vers vous.`;
      case "payee":
        return `${hello} Paiement reçu, merci ! ${one ? "Votre article est mis" : "Vos articles sont mis"} de côté : nous vous prévenons dès que la commande est prête.`;
      case "prete":
        return o.delivery_mode === "coursier"
          ? `${hello} Votre commande est prête : le coursier part bientôt avec ${them}.`
          : `${hello} Votre commande est prête : vous pouvez passer la retirer à la boutique.`;
      case "en_livraison": {
        const courier = [o.courier_name, o.courier_phone ? formatPhone(o.courier_phone) : null].filter(Boolean).join(", ");
        return `${hello} Le coursier est en route avec ${them}.${courier ? ` Coursier : ${courier}.` : ""} Le coursier se paie à la livraison.`;
      }
      case "terminee":
        return `${hello} Merci pour votre achat ! À bientôt.`;
      case "plus_disponible":
        return `${hello} Désolé : ${one ? "cet article a été payé" : "un de ces articles a été payé"} par un autre client juste avant vous. Nous avons peut-être un article proche : voulez-vous que nous vous le montrions ?`;
      case "annulee":
        return `${hello} Votre commande est annulée. Écrivez-nous si vous avez une question.`;
    }
  })();
  return `${body}${itemsBlock(o.order_items)}`;
}
