"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Field, FormMessage, SelectField, SubmitButton, TextAreaField } from "@/components/forms";
import { initialFormState } from "@/lib/auth/form-state";
import { MOBILE_MONEY_OPERATORS } from "@/lib/format";
import { addDepositAccount, saveCategories, saveSettings } from "../actions";

export function SettingsForm({
  whatsapp,
  address,
  lockMinutes,
  alertText,
}: {
  whatsapp: string;
  address: string;
  lockMinutes: number;
  alertText: string;
}) {
  const [state, action] = useActionState(saveSettings, initialFormState);
  const v = state.values;
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage error={state.error} success={state.success} />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field
          label="Numéro WhatsApp de la boutique"
          name="whatsapp_number"
          type="tel"
          inputMode="tel"
          placeholder="01 53 76 52 52"
          defaultValue={v?.whatsapp_number ?? whatsapp}
          hint="Bouton « Discuter sur WhatsApp » des clients."
          error={state.fieldErrors?.whatsapp_number}
        />
        <Field
          label="Durée du verrou de paiement (minutes)"
          name="payment_lock_minutes"
          type="number"
          inputMode="numeric"
          min={5}
          max={120}
          required
          defaultValue={v?.payment_lock_minutes ?? String(lockMinutes)}
          hint="Temps laissé au client pour payer une pièce réservée."
          error={state.fieldErrors?.payment_lock_minutes}
        />
      </div>
      <Field
        label="Adresse de la boutique"
        name="shop_address"
        maxLength={200}
        placeholder="Ex. : Cotonou, Fidjrossè, en face de…"
        defaultValue={v?.shop_address ?? address}
        hint="Affichée pour le retrait en boutique."
        error={state.fieldErrors?.shop_address}
      />
      <TextAreaField
        label="Texte de l'alerte « quelqu'un s'intéresse à votre pièce »"
        name="alert_text"
        maxLength={300}
        required
        defaultValue={v?.alert_text ?? alertText}
        hint="{nom} et {taille} sont remplacés par la pièce concernée."
        error={state.fieldErrors?.alert_text}
      />
      <SubmitButton pendingLabel="Enregistrement…" className="w-full sm:w-auto">
        Enregistrer les paramètres
      </SubmitButton>
    </form>
  );
}

export type CategoryRow = {
  id: string;
  slug: string;
  label: string;
  ages: string | null;
  visible: boolean;
  /** Articles en ligne dans cette catégorie : tant qu'il y en a, elle reste visible. */
  online: number;
};

const moveButton =
  "grid size-8 place-items-center rounded-lg text-gris ring-1 ring-ligne transition hover:bg-ciel-pale hover:text-ciel-fonce disabled:opacity-30 disabled:hover:bg-transparent";

/** Catégories du site : nom, tranche d'âge, ordre (flèches), visibilité. L'adresse de chacune ne change pas. */
export function CategoriesForm({ categories }: { categories: CategoryRow[] }) {
  const [state, action] = useActionState(saveCategories, initialFormState);
  const v = state.values;
  const e = state.fieldErrors ?? {};
  // Ordre choisi avec les flèches (identifiants) ; null : celui de la base.
  const [order, setOrder] = useState<string[] | null>(null);
  const byId = new Map(categories.map((c) => [c.id, c]));
  const saved = categories.map((c) => c.id);
  const ids = order && order.length === saved.length && order.every((id) => byId.has(id)) ? order : saved;

  function move(i: number, step: -1 | 1) {
    const next = [...ids];
    [next[i], next[i + step]] = [next[i + step], next[i]];
    setOrder(next);
  }

  return (
    <form action={action} className="space-y-4" noValidate>
      <FormMessage error={state.error} success={state.success} />
      <ol className="space-y-3">
        {ids.map((id, i) => {
          const c = byId.get(id)!;
          return (
            <li key={id} className="flex gap-3 rounded-2xl p-3 ring-1 ring-ligne sm:p-4">
              <input type="hidden" name="id" value={id} />
              <div className="flex shrink-0 flex-col gap-1.5 pt-7">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className={moveButton} aria-label={`Monter ${c.label}`}>
                  <ChevronUp className="size-4" aria-hidden />
                </button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === ids.length - 1} className={moveButton} aria-label={`Descendre ${c.label}`}>
                  <ChevronDown className="size-4" aria-hidden />
                </button>
              </div>
              <div className="min-w-0 flex-1">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_11rem]">
                  <Field
                    label="Nom"
                    name={`name_${id}`}
                    maxLength={40}
                    required
                    defaultValue={v?.[`name_${id}`] ?? c.label}
                    error={e[`name_${id}`]}
                  />
                  <Field
                    label="Âges (facultatif)"
                    name={`ages_${id}`}
                    maxLength={30}
                    placeholder="Ex. : 2 – 12 ans"
                    defaultValue={v?.[`ages_${id}`] ?? c.ages ?? ""}
                    error={e[`ages_${id}`]}
                  />
                </div>
                <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-sm font-bold text-encre">
                  <input
                    type="checkbox"
                    name={`visible_${id}`}
                    value="1"
                    defaultChecked={v ? v[`visible_${id}`] === "1" : c.visible}
                    className="size-5 shrink-0 accent-vert-fonce"
                  />
                  Visible sur le site
                </label>
                <p className="mt-1.5 text-xs text-gris">
                  {c.online > 0
                    ? `${c.online} article${c.online > 1 ? "s" : ""} en ligne : elle reste visible tant qu'il y en a.`
                    : "Aucun article en ligne."}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      <SubmitButton pendingLabel="Enregistrement…" className="w-full sm:w-auto">
        Enregistrer les catégories
      </SubmitButton>
    </form>
  );
}

export function DepositAccountForm() {
  const [state, action] = useActionState(addDepositAccount, initialFormState);
  const formRef = useRef<HTMLFormElement>(null);
  const v = state.values;

  // Formulaire vidé après un ajout réussi.
  useEffect(() => {
    if (state.success) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="space-y-4 rounded-2xl bg-creme p-4" noValidate>
      <p className="font-titre text-lg font-bold">Ajouter un numéro</p>
      <FormMessage error={state.error} success={state.success} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SelectField
          label="Opérateur"
          name="operator"
          options={MOBILE_MONEY_OPERATORS}
          defaultValue={v?.operator ?? MOBILE_MONEY_OPERATORS[0]}
          error={state.fieldErrors?.operator}
        />
        <Field
          label="Numéro"
          name="number"
          type="tel"
          inputMode="tel"
          placeholder="01 97 00 00 00"
          required
          defaultValue={v?.number}
          error={state.fieldErrors?.number}
        />
        <Field
          label="Titulaire"
          name="holder_name"
          placeholder="Nom affiché par l'opérateur"
          required
          maxLength={80}
          defaultValue={v?.holder_name}
          error={state.fieldErrors?.holder_name}
        />
      </div>
      <SubmitButton pendingLabel="Ajout…" className="w-full sm:w-auto">
        Ajouter
      </SubmitButton>
    </form>
  );
}
