"use client";

import { useActionState } from "react";
import { Check, LoaderCircle, ShoppingCart } from "lucide-react";
import { addToCart, type ActionState } from "@/lib/orders/actions";

/**
 * Bouton panier d'une carte, pour un article à une seule taille disponible : l'ajoute directement.
 * Un visiteur part se connecter (retour sur l'article ensuite).
 */
export function QuickAdd({ slug, variant, name }: { slug: string; variant: string; name: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(addToCart, null);
  const added = Boolean(state?.success);

  return (
    <form action={action} className="relative z-10 shrink-0">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="variant" value={variant} />
      <button
        type="submit"
        disabled={pending}
        aria-label={added ? `« ${name} » est dans votre panier` : `Ajouter « ${name} » au panier`}
        title={added ? "Dans votre panier" : "Ajouter au panier"}
        className={`grid size-10 place-items-center rounded-xl text-marine shadow-sm transition hover:brightness-95 disabled:opacity-70 ${
          added ? "bg-vert-vif text-white" : "bg-jaune-vif"
        }`}
      >
        {pending ? (
          <LoaderCircle className="size-5 animate-spin" aria-hidden />
        ) : added ? (
          <Check className="size-5" strokeWidth={3} aria-hidden />
        ) : (
          <ShoppingCart className="size-5" aria-hidden />
        )}
      </button>
      <span className="sr-only" role="status">
        {state?.success ?? ""}
      </span>
      {state?.error && (
        <p role="alert" className="absolute bottom-full right-0 mb-2 w-56 rounded-xl bg-marine px-3 py-2 text-xs font-semibold leading-snug text-white shadow-lg">
          {state.error}
        </p>
      )}
    </form>
  );
}
