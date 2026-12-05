"use client";

import { useActionState, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { FormMessage } from "@/components/forms";
import { initialFormState } from "@/lib/auth/form-state";
import { deleteProducts } from "../actions";

const IRREVERSIBLE = "Ses exemplaires et ses photos seront effacés. Les commandes passées gardent leur copie. Cette action est irréversible.";

/** Fiche d'un article : suppression définitive, après confirmation ; retour à la liste ensuite. */
export function DeleteProductButton({ productId, name }: { productId: string; name: string }) {
  const [state, action, pending] = useActionState(deleteProducts, initialFormState);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={productId} />
      <input type="hidden" name="depuis" value="fiche" />
      <FormMessage error={state.error} />
      <button
        type="submit"
        disabled={pending}
        onClick={(e) => {
          if (!window.confirm(`Supprimer définitivement « ${name} » ?\n\n${IRREVERSIBLE}`)) e.preventDefault();
        }}
        className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-extrabold text-rose-fonce ring-1 ring-rose/40 transition hover:bg-rose-pale disabled:opacity-60"
      >
        <Trash2 className="size-4" aria-hidden />
        {pending ? "Suppression…" : "Supprimer l'article"}
      </button>
    </form>
  );
}

/** Cases cochées de la liste : les cases sont dans le tableau, reliées au formulaire par l'attribut `form`. */
function checkedBoxes(formId: string) {
  return [...document.querySelectorAll<HTMLInputElement>(`input[type=checkbox][name=id][form="${formId}"]`)];
}

/** Liste des articles : supprime d'un coup les articles cochés. N'apparaît que si une case est cochée. */
export function DeleteSelection({ formId }: { formId: string }) {
  const [state, action, pending] = useActionState(deleteProducts, initialFormState);
  const [count, setCount] = useState(0);

  useEffect(() => {
    const recount = () => setCount(checkedBoxes(formId).filter((b) => b.checked).length);
    recount();
    document.addEventListener("change", recount);
    return () => document.removeEventListener("change", recount);
  }, [formId, state]);

  return (
    <form id={formId} action={action} className="flex flex-wrap items-center justify-end gap-3">
      <FormMessage error={state.error} success={state.success} />
      {count > 0 && (
        <button
          type="submit"
          disabled={pending}
          onClick={(e) => {
            const what = count > 1 ? `ces ${count} articles` : "cet article";
            if (!window.confirm(`Supprimer définitivement ${what} ?\n\n${IRREVERSIBLE.replace("Ses", "Leurs")}`)) e.preventDefault();
          }}
          className="inline-flex items-center gap-2 rounded-full bg-rose-fonce px-4 py-2 text-sm font-extrabold text-white shadow-sm transition hover:brightness-110 disabled:opacity-60"
        >
          <Trash2 className="size-4" aria-hidden />
          {pending ? "Suppression…" : `Supprimer la sélection (${count})`}
        </button>
      )}
    </form>
  );
}

/** Case « tout cocher » de l'en-tête du tableau. */
export function SelectAll({ formId }: { formId: string }) {
  const [all, setAll] = useState(false);

  useEffect(() => {
    const sync = () => {
      const boxes = checkedBoxes(formId);
      setAll(boxes.length > 0 && boxes.every((b) => b.checked));
    };
    document.addEventListener("change", sync);
    return () => document.removeEventListener("change", sync);
  }, [formId]);

  return (
    <input
      type="checkbox"
      aria-label="Tout cocher"
      checked={all}
      onChange={(e) => {
        const on = e.currentTarget.checked;
        checkedBoxes(formId).forEach((b) => (b.checked = on));
        setAll(on); // l'événement « change » de cette case remonte ensuite au document : le compteur suit
      }}
      className="size-4 cursor-pointer accent-rose-fonce"
    />
  );
}
