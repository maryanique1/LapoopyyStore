"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Check, Loader2, MessageCircle, Phone, Ruler, ShoppingCart } from "lucide-react";
import { addToCart, type ActionState } from "@/lib/orders/actions";

export type PanelVariant = {
  id: string;
  label: string;
  /** Correspondance de la taille (guide des tailles) : « 116 – 122 cm · 6 – 7 ans », « Taille S · 6 ans »… */
  hint?: string | null;
  measurements: string | null;
  available: number;
  blocked: boolean;
};

type Props = {
  slug: string;
  variants: PanelVariant[];
  /** visiteur (sera invité à se connecter), client, ou équipe (pas d'achat avec ce compte). */
  viewer: "visiteur" | "client" | "equipe";
  /** Prix sur demande : pas de panier ni de commande, on écrit à la boutique. */
  onRequest?: boolean;
  whatsapp: string;
  phone: string;
  phoneDisplay: string;
};

/** Choix de la taille, puis « Ajouter au panier » ou « Commander » ; une question passe par WhatsApp. */
export function PurchasePanel({ slug, variants, viewer, onRequest = false, whatsapp, phone, phoneDisplay }: Props) {
  const free = variants.filter((v) => v.available > 0);
  const [selected, setSelected] = useState<string>(free.length === 1 ? free[0].id : "");
  const [state, action] = useActionState<ActionState, FormData>(addToCart, null);
  const soldOut = free.length === 0;
  const beingPaid = soldOut && variants.some((v) => v.blocked);

  if (onRequest) {
    return soldOut ? (
      <p className="mt-6 rounded-2xl bg-white px-4 py-3 font-semibold text-gris ring-1 ring-ligne">
        Cet article est vendu. Écrivez-nous : nous avons peut-être un article proche.
      </p>
    ) : (
      <div className="mt-6 rounded-3xl bg-white p-5 ring-1 ring-ligne">
        <p className="font-titre text-xl font-bold text-encre">Prix sur demande</p>
        <p className="mt-1 text-gris">Écrivez-nous : nous vous répondons avec le prix, et les couleurs et tailles disponibles.</p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <a
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-vert-fonce px-6 py-4 font-extrabold text-white shadow-lg shadow-vert-fonce/25 transition hover:brightness-110"
          >
            <MessageCircle className="size-5" aria-hidden />
            Demander le prix
            <span className="sr-only"> sur WhatsApp</span>
          </a>
          <a
            href={`tel:${phone}`}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-white px-6 py-4 font-extrabold text-encre ring-1 ring-ligne transition hover:bg-jaune-pale"
          >
            <Phone className="size-5 text-ciel-fonce" aria-hidden />
            {phoneDisplay}
          </a>
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="mt-6">
      <input type="hidden" name="slug" value={slug} />

      <fieldset>
        <legend className="font-bold text-encre">{variants.length > 1 ? "Choisissez la taille" : "Taille"}</legend>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {variants.map((v) => {
            const disabled = v.available <= 0;
            const checked = selected === v.id;
            return (
              <label
                key={v.id}
                className={`relative flex cursor-pointer flex-col gap-0.5 rounded-2xl px-4 py-3 ring-2 transition has-[:focus-visible]:ring-ciel ${
                  disabled
                    ? "cursor-not-allowed bg-white/50 ring-ligne/60"
                    : checked
                      ? "bg-jaune-pale ring-jaune"
                      : "bg-white ring-ligne hover:ring-jaune/60"
                }`}
              >
                <input
                  type="radio"
                  name="variant"
                  value={v.id}
                  checked={checked}
                  disabled={disabled}
                  onChange={() => setSelected(v.id)}
                  className="sr-only"
                />
                <span className="flex items-center justify-between gap-2">
                  <span className={`font-extrabold ${disabled ? "text-gris line-through" : "text-encre"}`}>{v.label}</span>
                  {checked && (
                    <span className="grid size-5 place-items-center rounded-full bg-encre text-white">
                      <Check className="size-3.5" aria-hidden />
                    </span>
                  )}
                </span>
                {v.hint && <span className="text-sm font-semibold text-gris">{v.hint}</span>}
                {v.measurements && (
                  <span className="flex items-center gap-1.5 text-sm text-gris">
                    <Ruler className="size-3.5 shrink-0" aria-hidden />
                    {v.measurements}
                  </span>
                )}
                <span className={`text-sm font-bold ${v.available > 0 ? "text-vert-fonce" : v.blocked ? "text-jaune-fonce" : "text-rose-fonce"}`}>
                  {v.available > 1
                    ? `${v.available} disponibles`
                    : v.available === 1
                      ? "Dernier exemplaire"
                      : v.blocked
                        ? "Paiement en cours d'un autre client"
                        : "Vendu"}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {viewer === "equipe" ? (
        <p className="mt-5 rounded-2xl bg-ciel-pale px-4 py-3 text-sm font-semibold text-ciel-fonce">
          Vous êtes connecté avec un compte de l&apos;équipe : il sert au back-office. Pour acheter, utilisez un compte client.
        </p>
      ) : beingPaid ? (
        <p className="mt-5 rounded-2xl bg-jaune-pale px-4 py-3 font-semibold text-jaune-fonce">
          Un autre client est en train de payer cet article. S&apos;il ne va pas au bout, l&apos;article redevient disponible :
          revenez dans quelques minutes.
        </p>
      ) : soldOut ? (
        <p className="mt-5 rounded-2xl bg-white px-4 py-3 font-semibold text-gris ring-1 ring-ligne">
          Cet article est vendu. Écrivez-nous : nous avons peut-être un article proche.
        </p>
      ) : (
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <AddButton disabled={!selected} />
          <Link
            href={selected ? `/commander?article=${selected}` : "#"}
            aria-disabled={!selected}
            onClick={(e) => {
              if (!selected) e.preventDefault();
            }}
            className={`inline-flex flex-1 items-center justify-center rounded-full px-6 py-4 font-extrabold transition ${
              selected ? "bg-encre text-white shadow-lg shadow-black/15 hover:bg-black" : "cursor-not-allowed bg-encre/30 text-white"
            }`}
          >
            Commander
          </Link>
        </div>
      )}

      {!soldOut && viewer !== "equipe" && !selected && (
        <p className="mt-2 text-sm font-semibold text-gris">Choisissez une taille pour continuer.</p>
      )}
      {viewer === "visiteur" && !soldOut && (
        <p className="mt-2 text-sm text-gris">
          Un compte client est demandé pour le panier et la commande :{" "}
          <Link href={`/connexion?suite=/catalogue/${slug}`} className="font-bold text-ciel-fonce underline-offset-4 hover:underline">
            connexion
          </Link>{" "}
          ou{" "}
          <Link href={`/inscription?suite=/catalogue/${slug}`} className="font-bold text-ciel-fonce underline-offset-4 hover:underline">
            création en une minute
          </Link>
          .
        </p>
      )}

      <div aria-live="polite">
        {state?.error && <p className="mt-4 rounded-2xl bg-rose-pale px-4 py-3 text-sm font-bold text-rose-fonce">{state.error}</p>}
        {state?.success && (
          <p className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-vert-pale px-4 py-3 text-sm font-bold text-vert-fonce">
            <span className="inline-flex items-center gap-2">
              <Check className="size-4" aria-hidden />
              {state.success}
            </span>
            <Link href="/panier" className="inline-flex items-center gap-1 underline-offset-4 hover:underline">
              Voir mon panier
            </Link>
          </p>
        )}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-ligne pt-5 text-sm">
        <span className="font-semibold text-gris">Une question sur la taille ?</span>
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-extrabold text-vert-fonce hover:underline">
          <MessageCircle className="size-4" aria-hidden />
          WhatsApp
        </a>
        <a href={`tel:${phone}`} className="inline-flex items-center gap-1.5 font-extrabold text-encre hover:underline">
          <Phone className="size-4 text-ciel-fonce" aria-hidden />
          {phoneDisplay}
        </a>
      </div>
    </form>
  );
}

function AddButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-jaune px-6 py-4 font-extrabold text-encre shadow-lg shadow-jaune/40 transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {pending ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <ShoppingCart className="size-5" aria-hidden />}
      Ajouter au panier
    </button>
  );
}
