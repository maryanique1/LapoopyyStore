"use client";

import { useActionState, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Field, FormMessage, SubmitButton, TextAreaField } from "@/components/forms";
import { initialFormState } from "@/lib/auth/form-state";
import { AUDIENCES } from "@/lib/catalogue";
import type { AdminCategory } from "@/lib/categories";
import { createProduct, updateProduct } from "../actions";
import { SIZE_LIST_ID, SizeDatalist } from "@/components/catalogue/size-datalist";

export type ProductInitial = {
  id: string;
  name: string;
  /** Adresse de la catégorie (« filles »…), vide si l'article n'en a pas encore. */
  category: string;
  audience: string;
  price: number;
  compare_at_price: number | null;
  price_on_request: boolean;
  featured: boolean;
  brand: string | null;
  description: string;
};

type Props = {
  /** Absent : création (avec les exemplaires) ; présent : modification des informations. */
  product?: ProductInitial;
  /** Les catégories de la base, masquées comprises (« Paramètres boutique »). */
  categories: AdminCategory[];
};

const small = "w-full rounded-xl border border-ligne bg-white px-3 py-2.5 text-[15px] text-encre outline-none placeholder:text-gris/60 focus:border-ciel focus:ring-4 focus:ring-ciel/20";

/** Informations d'un article : nom, description, catégorie, public, marque, prix (+ exemplaires à la création). */
export function ProductForm({ product, categories }: Props) {
  const [state, action] = useActionState(product ? updateProduct : createProduct, initialFormState);
  const v = state.values;
  const e = state.fieldErrors ?? {};
  const val = (k: keyof ProductInitial, fallback = "") => v?.[k] ?? (product?.[k] == null ? fallback : String(product[k]));
  // Cases à cocher : la valeur renvoyée après une erreur, sinon celle de l'article.
  const checked = (k: "price_on_request" | "featured") => (v ? v[k] === "1" : Boolean(product?.[k]));
  const [onRequest, setOnRequest] = useState(() => checked("price_on_request"));

  return (
    <form action={action} className="space-y-5" noValidate>
      {product && <input type="hidden" name="id" value={product.id} />}
      <FormMessage error={state.error} success={state.success} />

      <Field label="Nom de l'article" name="name" required maxLength={120} placeholder="Ex. : Robe fleurie à volants" defaultValue={val("name")} error={e.name} />

      <TextAreaField
        label="Description"
        name="description"
        maxLength={2000}
        rows={4}
        hint="Visible sur la carte du catalogue et sur la page de l'article : matière, coupe, détails, entretien."
        placeholder="Ex. : Robe en coton léger, volants aux épaules, fermeture dans le dos. Lavage à 30 °C."
        defaultValue={val("description")}
        error={e.description}
      />

      <fieldset>
        <legend className="mb-1.5 block text-sm font-bold text-encre">Catégorie</legend>
        <p className="-mt-0.5 mb-2 text-sm text-gris">La tuile de l&apos;accueil et le filtre du catalogue où l&apos;article apparaît.</p>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {categories.map((c) => (
            <label key={c.slug} className="cursor-pointer">
              <input type="radio" name="category" value={c.slug} defaultChecked={val("category") === c.slug} className="peer sr-only" />
              <span className="flex h-full flex-col justify-center rounded-xl border border-ligne bg-white px-3 py-2.5 text-center font-bold leading-tight text-gris transition peer-checked:border-rose-vif peer-checked:bg-rose-pale peer-checked:text-rose-fonce peer-focus-visible:ring-4 peer-focus-visible:ring-ciel/20">
                {c.label}
                {c.ages && <span className="mt-0.5 block text-xs font-semibold opacity-80">{c.ages}</span>}
                {!c.visible && <span className="mt-0.5 block text-xs font-semibold opacity-80">masquée sur le site</span>}
              </span>
            </label>
          ))}
        </div>
        {e.category && <p className="mt-1.5 text-sm font-semibold text-rose-fonce">{e.category}</p>}
      </fieldset>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <fieldset>
          <legend className="mb-1.5 block text-sm font-bold text-encre">Pour</legend>
          <div className="grid grid-cols-3 gap-2">
            {AUDIENCES.map((a) => (
              <label key={a.value} className="cursor-pointer">
                <input type="radio" name="audience" value={a.value} defaultChecked={val("audience", "mixte") === a.value} className="peer sr-only" />
                <span className="block rounded-xl border border-ligne bg-white px-3 py-3 text-center font-bold text-gris transition peer-checked:border-ciel peer-checked:bg-ciel-pale peer-checked:text-ciel-fonce peer-focus-visible:ring-4 peer-focus-visible:ring-ciel/20">
                  {a.label}
                </span>
              </label>
            ))}
          </div>
          {e.audience && <p className="mt-1.5 text-sm font-semibold text-rose-fonce">{e.audience}</p>}
        </fieldset>
        <Field label="Marque (facultatif)" name="brand" maxLength={60} placeholder="Ex. : Zara Kids" defaultValue={val("brand")} error={e.brand} />
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-creme px-4 py-3">
        <input
          type="checkbox"
          name="price_on_request"
          value="1"
          checked={onRequest}
          onChange={(ev) => setOnRequest(ev.target.checked)}
          className="mt-1 size-[18px] shrink-0 accent-rose-fonce"
        />
        <span>
          <span className="block font-bold text-encre">Prix sur demande</span>
          <span className="block text-sm text-gris">
            Le site affiche « Contactez-nous » à la place du prix. Pas de panier ni de commande en ligne : le client vous écrit sur WhatsApp.
          </span>
        </span>
      </label>

      {!onRequest && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Prix (FCFA)" name="price" inputMode="numeric" required placeholder="12500" defaultValue={val("price") === "0" ? "" : val("price")} error={e.price} />
          <Field
            label="Ancien prix (facultatif)"
            name="compare_at_price"
            inputMode="numeric"
            placeholder="15000"
            hint="Affiché barré, pour une promotion."
            defaultValue={val("compare_at_price")}
            error={e.compare_at_price}
          />
        </div>
      )}

      <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-creme px-4 py-3">
        <input type="checkbox" name="featured" value="1" defaultChecked={checked("featured")} className="mt-1 size-[18px] shrink-0 accent-rose-fonce" />
        <span>
          <span className="block font-bold text-encre">Mettre en avant</span>
          <span className="block text-sm text-gris">L&apos;article passe en tête du catalogue, par exemple quand il a une belle photo.</span>
        </span>
      </label>

      {!product && <VariantRows key={v?.variants ?? ""} saved={v?.variants} error={e.variants} />}

      <div className="flex flex-col gap-3 border-t border-ligne pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-gris">
          {product ? "Les exemplaires et les photos se gèrent dans leurs cartes." : "L'article est créé en brouillon. Vous ajouterez ensuite ses photos, puis le mettrez en ligne."}
        </p>
        <SubmitButton pendingLabel="Enregistrement…" className="w-full shrink-0 sm:w-auto">
          {product ? "Enregistrer" : "Créer l'article"}
        </SubmitButton>
      </div>
    </form>
  );
}

/** Exemplaires à la création : une ligne par taille, avec sa quantité. */
function VariantRows({ error, saved }: { error?: string; saved?: string }) {
  const initial = parseRows(saved);
  const [rows, setRows] = useState(() => initial.map((_, i) => i));
  const [next, setNext] = useState(initial.length);

  return (
    <fieldset className="rounded-2xl bg-creme p-4 sm:p-5">
      <legend className="sr-only">Exemplaires</legend>
      <p className="font-titre text-lg font-semibold text-encre">Exemplaires</p>
      <p className="mt-0.5 text-sm text-gris">
        Pièce unique : une seule ligne, quantité 1. Plusieurs tailles : une ligne par taille.
      </p>
      <div className="mt-4 hidden grid-cols-[1fr_1fr_1.4fr_5.5rem_2.75rem] gap-2 px-1 text-xs font-extrabold uppercase tracking-wide text-gris sm:grid">
        <span>Taille</span>
        <span>Âge</span>
        <span>Mesures (facultatif)</span>
        <span>Quantité</span>
        <span className="sr-only">Retirer</span>
      </div>
      <SizeDatalist />
      <ul className="mt-2 space-y-3 sm:space-y-2">
        {rows.map((key, i) => (
          <li key={key} className="grid grid-cols-2 gap-2 rounded-xl bg-white p-3 ring-1 ring-ligne sm:grid-cols-[1fr_1fr_1.4fr_5.5rem_2.75rem] sm:bg-transparent sm:p-0 sm:ring-0">
            <input name="variant_size" list={SIZE_LIST_ID} aria-label={`Taille, exemplaire ${i + 1}`} placeholder="Taille : S ou 116" className={small} maxLength={40} defaultValue={initial[key]?.[0]} />
            <input name="variant_age" aria-label={`Âge, exemplaire ${i + 1}`} placeholder="Âge : 3-4 ans" className={small} maxLength={40} defaultValue={initial[key]?.[1]} />
            <input
              name="variant_measurements"
              aria-label={`Mesures, exemplaire ${i + 1}`}
              placeholder="Longueur 45 cm…"
              className={`${small} col-span-2 sm:col-span-1`}
              maxLength={120}
              defaultValue={initial[key]?.[2]}
            />
            <input
              name="variant_qty"
              aria-label={`Quantité, exemplaire ${i + 1}`}
              type="number"
              min={0}
              max={999}
              defaultValue={initial[key]?.[3] ?? 1}
              inputMode="numeric"
              className={small}
            />
            <button
              type="button"
              onClick={() => setRows((r) => r.filter((k) => k !== key))}
              disabled={rows.length === 1}
              className="grid h-11 place-items-center rounded-xl text-gris transition hover:bg-rose-pale hover:text-rose-fonce disabled:opacity-30 disabled:hover:bg-transparent"
            >
              <Trash2 className="size-[18px]" aria-hidden />
              <span className="sr-only">Retirer l&apos;exemplaire {i + 1}</span>
            </button>
          </li>
        ))}
      </ul>
      {error && <p className="mt-3 text-sm font-semibold text-rose-fonce">{error}</p>}
      <button
        type="button"
        onClick={() => {
          setRows((r) => [...r, next]);
          setNext((n) => n + 1);
        }}
        className="mt-3 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-extrabold text-encre ring-1 ring-ligne transition hover:bg-jaune-pale"
      >
        <Plus className="size-4" aria-hidden />
        Ajouter une taille
      </button>
    </fieldset>
  );
}

/** Lignes renvoyées par le serveur après une erreur : [taille, âge, mesures, quantité][]. Une ligne vide sinon. */
function parseRows(saved?: string): string[][] {
  try {
    const rows = saved ? JSON.parse(saved) : null;
    if (Array.isArray(rows) && rows.length > 0) return rows.map((r) => (Array.isArray(r) ? r.map(String) : []));
  } catch {
    // valeur illisible : on repart d'une ligne vide
  }
  return [["", "", "", "1"]];
}
