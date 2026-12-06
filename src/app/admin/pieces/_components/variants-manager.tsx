"use client";

import { useActionState, useState } from "react";
import { Plus, RotateCcw, Trash2 } from "lucide-react";
import { SIZE_LIST_ID, SizeDatalist } from "@/components/catalogue/size-datalist";
import { FormMessage } from "@/components/forms";
import { initialFormState } from "@/lib/auth/form-state";
import { addVariant, deleteVariant, restoreVariant, setProductStatus, updateVariant } from "../actions";

export type VariantRow = {
  id: string;
  reference: string;
  size: string | null;
  age_range: string | null;
  measurements: string | null;
  stock_qty: number;
};

const input =
  "w-full rounded-xl border border-ligne bg-white px-3 py-2 text-[15px] text-encre outline-none placeholder:text-gris/60 focus:border-ciel focus:ring-4 focus:ring-ciel/20";
const label = "mb-1 block text-xs font-extrabold uppercase tracking-wide text-gris";

/**
 * Exemplaires d'un article : une carte par taille, modifiable sur place ; ajout d'une taille en bas.
 * Le super admin seul supprime (suppression douce) ; il voit aussi les exemplaires supprimés, avec « Restaurer ».
 */
export function VariantsManager({
  productId,
  variants,
  canDelete = false,
  deleted = [],
}: {
  productId: string;
  variants: VariantRow[];
  canDelete?: boolean;
  deleted?: VariantRow[];
}) {
  const [adding, setAdding] = useState(variants.length === 0);
  return (
    <div className="space-y-3">
      <SizeDatalist />
      {variants.map((v) => (
        <VariantEditor key={v.id} variant={v} canDelete={canDelete} />
      ))}
      {deleted.map((v) => (
        <div key={v.id} className="flex items-center justify-between gap-2 rounded-2xl bg-white/60 p-4 text-gris ring-1 ring-dashed ring-ligne">
          <p className="min-w-0">
            <span className="font-titre font-semibold line-through">{v.size || v.age_range || "Taille unique"}</span>
            <span className="ml-2 font-mono text-xs">{v.reference}</span>
            <span className="block text-xs font-bold">Supprimé, gardé en base</span>
          </p>
          <form action={restoreVariant}>
            <input type="hidden" name="id" value={v.id} />
            <input type="hidden" name="product_id" value={productId} />
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-bold text-ciel-fonce transition hover:bg-ciel-pale">
              <RotateCcw className="size-4" aria-hidden />
              Restaurer
            </button>
          </form>
        </div>
      ))}
      {adding ? (
        <NewVariant productId={productId} onDone={() => setAdding(false)} />
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-extrabold text-encre ring-1 ring-ligne transition hover:bg-jaune-pale"
        >
          <Plus className="size-4" aria-hidden />
          Ajouter une taille
        </button>
      )}
    </div>
  );
}

function Fields({ v }: { v?: Partial<Record<keyof VariantRow, string | number | null>> }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <div>
        <label className={label}>
          Taille
          <input name="size" list={SIZE_LIST_ID} defaultValue={v?.size ?? ""} placeholder="S ou 116" maxLength={40} className={`${input} mt-1 normal-case tracking-normal`} />
        </label>
      </div>
      <div>
        <label className={label}>
          Âge
          <input name="age_range" defaultValue={v?.age_range ?? ""} placeholder="3-4 ans" maxLength={40} className={`${input} mt-1 normal-case tracking-normal`} />
        </label>
      </div>
      <div className="col-span-2">
        <label className={label}>
          Mesures
          <input name="measurements" defaultValue={v?.measurements ?? ""} placeholder="Longueur 45 cm · Poitrine 30 cm" maxLength={120} className={`${input} mt-1 normal-case tracking-normal`} />
        </label>
      </div>
      <div>
        <label className={label}>
          En stock
          <input
            name="stock_qty"
            type="number"
            min={0}
            max={999}
            inputMode="numeric"
            defaultValue={v?.stock_qty ?? 1}
            className={`${input} mt-1 normal-case tracking-normal tabular-nums`}
          />
        </label>
      </div>
    </div>
  );
}

function VariantEditor({ variant, canDelete }: { variant: VariantRow; canDelete: boolean }) {
  const [state, action, pending] = useActionState(updateVariant, initialFormState);
  const [delState, delAction, deleting] = useActionState(deleteVariant, initialFormState);
  const v = state.values ?? variant;
  return (
    <div className={`rounded-2xl p-4 ring-1 ${variant.stock_qty === 0 ? "bg-rose-pale/40 ring-rose/30" : "bg-creme ring-ligne"}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="font-titre font-semibold text-encre">
          {variant.size || variant.age_range}
          {variant.stock_qty === 0 && <span className="ml-2 text-sm font-bold text-rose-fonce">Épuisé</span>}
        </p>
        <span className="font-mono text-xs text-gris" title="Référence de l'étiquette">
          {variant.reference}
        </span>
      </div>
      <form action={action} className="space-y-3">
        <input type="hidden" name="id" value={variant.id} />
        <Fields v={v} />
        <FormMessage error={state.error ?? delState.error} success={state.success} />
        <div className="flex items-center justify-between gap-2">
          <button
            type="submit"
            disabled={pending}
            className="rounded-full bg-jaune px-4 py-2 text-sm font-extrabold text-encre shadow-sm transition hover:brightness-95 disabled:opacity-60"
          >
            {pending ? "Enregistrement…" : "Enregistrer"}
          </button>
          {canDelete && (
            <button
              type="submit"
              formAction={delAction}
              disabled={deleting}
              onClick={(e) => {
                if (!window.confirm("Supprimer cet exemplaire ?\n\nSon stock passe à 0 et il disparaît du site, mais il reste en base : vous pourrez le restaurer.")) e.preventDefault();
              }}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-bold text-rose-fonce transition hover:bg-rose-pale disabled:opacity-60"
            >
              <Trash2 className="size-4" aria-hidden />
              Supprimer
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

function NewVariant({ productId, onDone }: { productId: string; onDone: () => void }) {
  const [state, action, pending] = useActionState(addVariant, initialFormState);
  return (
    <form action={action} className="space-y-3 rounded-2xl bg-white p-4 ring-2 ring-jaune/60">
      <input type="hidden" name="product_id" value={productId} />
      <p className="font-titre font-semibold text-encre">Nouvelle taille</p>
      <Fields key={state.success ?? ""} v={state.values} />
      <FormMessage error={state.error} success={state.success} />
      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={pending}
          className="rounded-full bg-jaune px-4 py-2 text-sm font-extrabold text-encre shadow-sm transition hover:brightness-95 disabled:opacity-60"
        >
          {pending ? "Ajout…" : "Ajouter"}
        </button>
        <button type="button" onClick={onDone} className="rounded-full px-4 py-2 text-sm font-bold text-gris hover:bg-creme">
          Fermer
        </button>
      </div>
    </form>
  );
}

/** Boutons de statut : mettre en ligne, repasser en brouillon, archiver. */
export function StatusButtons({ productId, status }: { productId: string; status: string }) {
  const [state, action, pending] = useActionState(setProductStatus, initialFormState);
  const btn = (value: string, text: string, cls: string, confirmText?: string) => (
    <button
      type="submit"
      name="status"
      value={value}
      disabled={pending}
      onClick={(e) => {
        if (confirmText && !window.confirm(confirmText)) e.preventDefault();
      }}
      className={`rounded-full px-5 py-2.5 text-sm font-extrabold transition disabled:opacity-60 ${cls}`}
    >
      {text}
    </button>
  );
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={productId} />
      <FormMessage error={state.error} success={state.success} />
      <div className="flex flex-wrap gap-2">
        {status !== "publiee" && btn("publiee", "Mettre en ligne", "bg-vert-fonce text-white shadow-md hover:brightness-110")}
        {status === "publiee" && btn("brouillon", "Retirer du site", "bg-white text-encre ring-1 ring-ligne hover:bg-jaune-pale")}
        {status === "archivee" && btn("brouillon", "Désarchiver", "bg-white text-encre ring-1 ring-ligne hover:bg-jaune-pale")}
        {status !== "archivee" &&
          btn("archivee", "Archiver", "text-gris hover:bg-creme", "Archiver cet article ? Il disparaît du site et de la liste (récupérable dans « Archivés »).")}
      </div>
    </form>
  );
}
