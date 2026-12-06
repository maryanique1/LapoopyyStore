"use client";

import { useActionState, type FormEvent } from "react";
import { useFormStatus } from "react-dom";
import { Loader2, Receipt } from "lucide-react";
import { Field, FormMessage } from "@/components/forms";
import type { FormState } from "@/lib/auth/form-state";
import { recordShopSale } from "./actions";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-vert-fonce px-4 py-2.5 text-sm font-extrabold text-white shadow-md shadow-vert-fonce/25 transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60"
    >
      {pending ? <Loader2 className="size-[18px] animate-spin" aria-hidden /> : <Receipt className="size-[18px]" aria-hidden />}
      {pending ? "Enregistrement…" : "Enregistrer la vente"}
    </button>
  );
}

/**
 * Vente au comptoir d'un exemplaire : quantité (s'il y en a plusieurs de libres), prix encaissé (le prix de l'article
 * par défaut ; à saisir pour un article à prix sur demande), note facultative. Une confirmation avant l'envoi.
 */
export function SaleForm({ variant, name, price, available }: { variant: string; name: string; price: number | null; available: number }) {
  const [state, action] = useActionState<FormState, FormData>(recordShopSale, {});

  function confirmSale(e: FormEvent<HTMLFormElement>) {
    const data = new FormData(e.currentTarget);
    const qty = Number(data.get("quantity") || 1);
    const amount = Number(String(data.get("price") ?? "").replace(/[\s.]/g, ""));
    const total = Number.isFinite(amount) ? `${(qty * amount).toLocaleString("fr-FR")} FCFA` : "le prix saisi";
    if (!window.confirm(`Enregistrer la vente en boutique de ${qty} × « ${name} » pour ${total} ?\n\nLe stock baissera tout de suite.`)) {
      e.preventDefault();
    }
  }

  return (
    <form action={action} onSubmit={confirmSale} className="space-y-3">
      <input type="hidden" name="variant" value={variant} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[6rem_9rem_1fr]">
        {available > 1 ? (
          <Field
            label="Quantité"
            name="quantity"
            type="number"
            min={1}
            max={available}
            defaultValue={state.values?.quantity ?? "1"}
            error={state.fieldErrors?.quantity}
          />
        ) : (
          <input type="hidden" name="quantity" value="1" />
        )}
        <Field
          label="Prix unitaire (FCFA)"
          name="price"
          inputMode="numeric"
          required
          placeholder={price === null ? "Prix encaissé" : undefined}
          defaultValue={state.values?.price ?? (price === null ? "" : String(price))}
          error={state.fieldErrors?.price}
        />
        <Field
          label="Note (facultatif)"
          name="note"
          maxLength={200}
          placeholder="Ex. : payé en espèces, remise…"
          defaultValue={state.values?.note}
          error={state.fieldErrors?.note}
          className="col-span-2 sm:col-span-1"
        />
      </div>
      <Submit />
      <div aria-live="polite">
        <FormMessage error={state.error} success={state.success} />
      </div>
    </form>
  );
}
