"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { FormMessage, SubmitButton } from "@/components/forms";
import { initialFormState } from "@/lib/auth/form-state";
import { EXPENSE_CATEGORIES, parseAmount } from "@/lib/benefices";
import { formatFcfa } from "@/lib/format";
import { addExpense, saveProductCosts } from "./actions";

const field =
  "w-full rounded-xl border border-ligne bg-white px-3 py-2 text-[15px] text-encre outline-none placeholder:text-gris/60 focus:border-ciel focus:ring-4 focus:ring-ciel/20";
const labelCls = "block text-xs font-extrabold uppercase tracking-wide text-gris";

function FieldError({ text }: { text?: string }) {
  return text ? <span className="mt-1 block text-xs font-bold normal-case tracking-normal text-rose-fonce">{text}</span> : null;
}

/** Nouvelle dépense : date, catégorie, libellé, montant. */
export function ExpenseForm({ today }: { today: string }) {
  const [state, action] = useActionState(addExpense, initialFormState);
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};
  return (
    // Après l'envoi, React remet le formulaire à ses valeurs par défaut : celles renvoyées par l'action.
    <form action={action} className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <label className={labelCls}>
          Date
          <input type="date" name="spent_on" required max={today} defaultValue={v.spent_on ?? today} className={`${field} mt-1`} />
          <FieldError text={e.spent_on} />
        </label>
        <label className={labelCls}>
          Montant (FCFA)
          <input name="amount" required inputMode="numeric" placeholder="15 000" defaultValue={v.amount ?? ""} className={`${field} mt-1 tabular-nums`} />
          <FieldError text={e.amount} />
        </label>
      </div>
      <label className={labelCls}>
        Catégorie
        <select name="category" required defaultValue={v.category ?? ""} className={`${field} mt-1 normal-case tracking-normal`}>
          <option value="" disabled>
            Choisir…
          </option>
          {Object.entries(EXPENSE_CATEGORIES).map(([key, text]) => (
            <option key={key} value={key}>
              {text}
            </option>
          ))}
        </select>
        <FieldError text={e.category} />
      </label>
      <label className={labelCls}>
        Pour quoi ?
        <input name="label" required maxLength={120} placeholder="Livraison de l'arrivage de décembre" defaultValue={v.label ?? ""} className={`${field} mt-1 normal-case tracking-normal`} />
        <FieldError text={e.label} />
      </label>
      <div aria-live="polite">
        <FormMessage error={state.error} success={state.success} />
      </div>
      <SubmitButton pendingLabel="Enregistrement…">Ajouter la dépense</SubmitButton>
    </form>
  );
}

function Margin({ price, cost, onRequest }: { price: number; cost: number | null; onRequest: boolean }) {
  if (cost === null || Number.isNaN(cost)) return <span className="text-gris">–</span>;
  if (onRequest) return <span className="text-gris">Prix sur demande</span>;
  const m = price - cost;
  return (
    <span className={`font-bold tabular-nums ${m < 0 ? "text-rose-fonce" : "text-vert-fonce"}`}>
      {m < 0 ? "−" : "+"}
      {formatFcfa(Math.abs(m))}
      {price > 0 ? ` (${Math.round((m / price) * 100)} %)` : ""}
    </span>
  );
}

/** Fiche d'un article (super admin) : son prix d'achat et la marge qu'il laisse. */
export function ProductCostForm({ productId, price, onRequest, cost }: { productId: string; price: number; onRequest: boolean; cost: number | null }) {
  const [state, action] = useActionState(saveProductCosts, initialFormState);
  const [edit, setEdit] = useState<string | null>(null);
  const raw = edit ?? (cost === null ? "" : String(cost));
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name={`orig_${productId}`} value={cost ?? ""} />
      <label className={labelCls}>
        Prix d&apos;achat (FCFA)
        <input
          name={`cost_${productId}`}
          inputMode="numeric"
          placeholder="Ce que l'article a coûté"
          value={raw}
          onChange={(ev) => setEdit(ev.target.value)}
          className={`${field} mt-1 normal-case tracking-normal tabular-nums`}
        />
      </label>
      <p className="text-sm text-gris">
        Prix de vente {onRequest ? "sur demande" : formatFcfa(price)} · marge <Margin price={price} cost={parseAmount(raw)} onRequest={onRequest} />
      </p>
      <FormMessage error={state.error} success={state.success} />
      <SubmitButton pendingLabel="Enregistrement…" className="w-full sm:w-auto">
        Enregistrer
      </SubmitButton>
    </form>
  );
}

export type CostRow = {
  id: string;
  reference: string;
  name: string;
  price: number;
  onRequest: boolean;
  cost: number | null;
  thumb: string | null;
};

/** Saisie des prix d'achat de toute une liste d'articles, enregistrés en une fois. */
export function CostsTableForm({ rows }: { rows: CostRow[] }) {
  const [state, action] = useActionState(saveProductCosts, initialFormState);
  // Seulement ce qui a été tapé : un article qui arrive dans la liste (autre filtre) montre son prix d'achat connu.
  const [edits, setEdits] = useState<Record<string, string>>({});
  const valueOf = (r: CostRow) => edits[r.id] ?? (r.cost === null ? "" : String(r.cost));
  return (
    <form action={action}>
      <ul className="divide-y divide-ligne">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center gap-3 py-3">
            <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-creme">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {r.thumb ? <img src={r.thumb} alt="" className="size-full object-cover" /> : null}
            </span>
            <div className="min-w-0 flex-1">
              <Link href={`/admin/pieces/${r.id}`} className="line-clamp-2 text-sm font-bold text-encre hover:underline">
                {r.name}
              </Link>
              <p className="text-xs text-gris">
                <span className="font-mono font-bold text-encre">{r.reference}</span> · vendu {r.onRequest ? "sur demande" : formatFcfa(r.price)}
              </p>
              <p className="text-xs">
                Marge <Margin price={r.price} cost={parseAmount(valueOf(r))} onRequest={r.onRequest} />
              </p>
            </div>
            <input type="hidden" name={`orig_${r.id}`} value={r.cost ?? ""} />
            <label className="w-28 shrink-0 sm:w-36">
              <span className="sr-only">Prix d&apos;achat de {r.name}</span>
              <input
                name={`cost_${r.id}`}
                inputMode="numeric"
                placeholder="Prix d'achat"
                value={valueOf(r)}
                onChange={(ev) => setEdits((prev) => ({ ...prev, [r.id]: ev.target.value }))}
                className={`${field} text-right tabular-nums`}
              />
            </label>
          </li>
        ))}
      </ul>
      <div className="sticky bottom-0 -mx-5 mt-2 space-y-2 border-t border-ligne bg-white/95 px-5 py-3 sm:-mx-6 sm:px-6">
        <div aria-live="polite">
          <FormMessage error={state.error} success={state.success} />
        </div>
        <SubmitButton pendingLabel="Enregistrement…" className="w-full sm:w-auto">
          Enregistrer les prix d&apos;achat
        </SubmitButton>
      </div>
    </form>
  );
}
