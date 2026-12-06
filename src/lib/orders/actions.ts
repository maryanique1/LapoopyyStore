"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser, isAdminRole } from "@/lib/auth/session";
import { ORDER_ERRORS, UUID_RE, orderErrorMessage } from "@/lib/order-errors";
import { normalizeWhatsapp } from "@/lib/phone";
import { proofPathOk, removeOrphanProof } from "@/lib/orders/proof-files";
import { createClient } from "@/lib/supabase/server";

// Panier, commande et paiement, côté client. La base vérifie tout (stock, verrous, propriétaire) ;
// ici on traduit ses refus en messages clairs.

export type ActionState = { error?: string; success?: string; values?: Record<string, string> } | null;

/** Le client connecté ; un visiteur part se connecter (retour ensuite à `suite`). */
async function buyer(suite: string) {
  const user = await getCurrentUser();
  if (!user) redirect(`/connexion?suite=${encodeURIComponent(suite)}`);
  return user;
}

// --- Panier ------------------------------------------------------------------------------------------

/** « Ajouter au panier » depuis la fiche d'un article. */
export async function addToCart(_: ActionState, formData: FormData): Promise<ActionState> {
  const slug = String(formData.get("slug") ?? "");
  const variant = String(formData.get("variant") ?? "");
  const user = await buyer(`/catalogue/${slug}`);
  if (isAdminRole(user.role)) return { error: ORDER_ERRORS.RESERVE_CLIENT };
  if (!UUID_RE.test(variant)) return { error: "Choisissez d'abord une taille." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("add_to_cart", { p_variant: variant, p_quantity: 1 });
  if (error) return { error: orderErrorMessage(error) };
  refresh();
  return { success: "Ajouté à votre panier." };
}

/**
 * Change la quantité d'une ligne du panier ; 0 la retire. Formulaire simple (sans JavaScript) :
 * un refus de la base revient au panier avec ?erreur=quantite, qui affiche un message ; un succès l'efface.
 */
export async function updateCartLine(formData: FormData) {
  await buyer("/panier");
  const variant = String(formData.get("variant") ?? "");
  const quantity = Math.max(0, Math.min(99, Math.trunc(Number(formData.get("quantity")) || 0)));
  if (!UUID_RE.test(variant)) redirect("/panier?erreur=quantite");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_cart_quantity", { p_variant: variant, p_quantity: quantity });
  if (error) {
    console.error("[panier] quantité :", error.message);
    redirect("/panier?erreur=quantite");
  }
  redirect("/panier");
}

/** Le client a lu les alertes « un autre client s'intéresse à cet article ». */
export async function dismissCartAlerts() {
  await buyer("/panier");
  const supabase = await createClient();
  await supabase.rpc("mark_alerts_seen");
  refresh();
}

// --- Commande ----------------------------------------------------------------------------------------

/**
 * Valide la commande : l'article choisi sur sa fiche (`article`), sinon les lignes disponibles du panier.
 * « Payer maintenant » réserve les articles quelques minutes, le temps du paiement.
 */
export async function placeOrder(_: ActionState, formData: FormData): Promise<ActionState> {
  const article = String(formData.get("article") ?? "");
  const user = await buyer(article ? `/commander?article=${article}` : "/commander");
  if (isAdminRole(user.role)) return { error: ORDER_ERRORS.RESERVE_CLIENT };

  const values = {
    contact_name: String(formData.get("contact_name") ?? "").trim().slice(0, 120),
    contact_phone: String(formData.get("contact_phone") ?? "").trim().slice(0, 40),
    delivery_mode: formData.get("delivery_mode") === "coursier" ? "coursier" : "retrait",
    delivery_area: String(formData.get("delivery_area") ?? "").trim().slice(0, 200),
    payment_choice: formData.get("payment_choice") === "etre_contacte" ? "etre_contacte" : "maintenant",
    accept_terms: formData.get("accept_terms") === "on" ? "on" : "",
  };

  // Numéro au format international : le lien WhatsApp de l'équipe doit tomber sur le bon client.
  const phone = normalizeWhatsapp(values.contact_phone);
  if (!phone) return { error: "Numéro WhatsApp non valide. Exemple : 01 97 00 00 00.", values };

  const supabase = await createClient();
  let items: { variant_id: string; quantity: number }[];
  if (article) {
    if (!UUID_RE.test(article)) return { error: ORDER_ERRORS.PIECE_INTROUVABLE, values };
    items = [{ variant_id: article, quantity: 1 }];
  } else {
    const { data, error: cartError } = await supabase.rpc("get_my_cart");
    if (cartError) return { error: orderErrorMessage(cartError), values };
    items = ((data ?? []) as { variant_id: string; quantity: number; state: string }[])
      .filter((l) => l.state === "disponible")
      .map((l) => ({ variant_id: l.variant_id, quantity: l.quantity }));
  }

  const { data, error } = await supabase.rpc("create_order", {
    p_items: items,
    p_payment_choice: values.payment_choice,
    p_delivery_mode: values.delivery_mode,
    p_delivery_area: values.delivery_area,
    p_contact_name: values.contact_name,
    p_contact_phone: phone,
    p_accept_terms: values.accept_terms === "on",
  });
  if (error) return { error: orderErrorMessage(error), values };

  const order = data as { order_id: string };
  redirect(`/compte/commandes/${order.order_id}`);
}

// --- Paiement ----------------------------------------------------------------------------------------

/** « Payer maintenant » sur une commande passée en « être contacté » (ou dont le délai a expiré). */
export async function payNow(_: ActionState, formData: FormData): Promise<ActionState> {
  const order = String(formData.get("order") ?? "");
  await buyer(`/compte/commandes/${order}`);
  if (!UUID_RE.test(order)) return { error: ORDER_ERRORS.COMMANDE_INTROUVABLE };
  const supabase = await createClient();
  const { error } = await supabase.rpc("pay_now", { p_order: order });
  if (error) return { error: orderErrorMessage(error) };
  refresh();
  return null;
}

/** Enregistre la capture déposée (dans le dossier du client) : la commande passe « paiement à vérifier ». */
export async function submitProof(order: string, path: string): Promise<ActionState> {
  const user = await buyer(`/compte/commandes/${order}`);
  if (!UUID_RE.test(order) || !proofPathOk(path, user.id, order)) return { error: ORDER_ERRORS.CHEMIN_INVALIDE };
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_payment_proof", { p_order: order, p_path: path });
  if (error) {
    await removeOrphanProof(path);
    return { error: orderErrorMessage(error) };
  }
  refresh();
  return { success: "Capture envoyée : l'équipe vérifie votre paiement." };
}
