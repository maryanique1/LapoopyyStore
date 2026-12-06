"use client";

import { useActionState } from "react";
import { Check, LoaderCircle, ShoppingCart } from "lucide-react";
import { addToCart, type ActionState } from "@/lib/orders/actions";

/**
 * Bouton panier d'une carte, pour un article à une seule taille disponible : l'ajoute directement.
 * Un visiteur part se connecter (retour sur l'article ensuite).
 * `wide` (catalogue) : bouton « Ajouter au panier » sur toute la largeur, aux couleurs de la collection (`tone`).
 */
export function QuickAdd({
  slug,
  variant,
  name,
  wide = false,
  tone = "bg-jaune-vif text-marine",
}: {
  slug: string;
  variant: string;
  name: string;
  wide?: boolean;
  tone?: string;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(addToCart, null);
  const added = Boolean(state?.success);
  const icon = pending ? (
    <LoaderCircle className="size-5 animate-spin" aria-hidden />
  ) : added ? (
    <Check className="size-5" strokeWidth={3} aria-hidden />
  ) : (
    <ShoppingCart className="size-5" aria-hidden />
  );

  return (
    <form action={action} className={`relative z-10 ${wide ? "w-full" : "shrink-0"}`}>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="variant" value={variant} />
      {wide ? (
        <button
          type="submit"
          disabled={pending}
          aria-label={added ? `« ${name} » est dans votre panier` : `Ajouter « ${name} » au panier`}
          className={`flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-extrabold shadow-sm transition hover:brightness-95 disabled:opacity-70 @max-[11rem]:px-2 @max-[11rem]:text-[13px] ${
            added ? "bg-vert-vif text-white" : tone
          }`}
        >
          {/* Carte étroite (téléphone) : le texte seul, sur une ligne. */}
          <span className="contents @max-[11rem]:hidden">{icon}</span>
          {added ? "Dans le panier" : "Ajouter au panier"}
        </button>
      ) : (
        <button
          type="submit"
          disabled={pending}
          aria-label={added ? `« ${name} » est dans votre panier` : `Ajouter « ${name} » au panier`}
          title={added ? "Dans votre panier" : "Ajouter au panier"}
          className={`grid size-10 place-items-center rounded-xl text-marine shadow-sm transition hover:brightness-95 disabled:opacity-70 ${
            added ? "bg-vert-vif text-white" : "bg-jaune-vif"
          }`}
        >
          {icon}
        </button>
      )}
      <span className="sr-only" role="status">
        {state?.success ?? ""}
      </span>
      {/* Bulle au-dessus du bouton, de la largeur du bas de la carte (100cqw) : elle ne déborde jamais de la carte. */}
      {state?.error && (
        <p role="alert" className="absolute bottom-full right-0 mb-2 w-[100cqw] rounded-xl bg-marine px-3 py-2 text-xs font-semibold leading-snug text-white shadow-lg">
          {state.error}
        </p>
      )}
    </form>
  );
}
