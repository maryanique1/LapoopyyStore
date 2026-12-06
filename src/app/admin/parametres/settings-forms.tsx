"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Field, FormMessage, SelectField, SubmitButton, TextAreaField } from "@/components/forms";
import { initialFormState } from "@/lib/auth/form-state";
import { MOBILE_MONEY_OPERATORS } from "@/lib/format";
import type { OpeningHours, Socials } from "@/lib/shop-settings";
import { addDepositAccount, saveCategories, saveSettings } from "../actions";

/** Lignes d'horaires : autant que dans saveSettings. */
const HOURS_ROWS = 4;

const SOCIAL_FIELDS = [
  { key: "facebook", label: "Page Facebook", placeholder: "https://www.facebook.com/…" },
  { key: "instagram", label: "Compte Instagram", placeholder: "https://www.instagram.com/…" },
  { key: "tiktok", label: "Compte TikTok", placeholder: "https://www.tiktok.com/@…" },
] as const;

export function SettingsForm({
  whatsapp,
  address,
  lockMinutes,
  alertText,
  hours,
  socials,
}: {
  whatsapp: string;
  address: string;
  lockMinutes: number;
  alertText: string;
  hours: OpeningHours;
  socials: Socials;
}) {
  const [state, action] = useActionState(saveSettings, initialFormState);
  const v = state.values;
  const e = state.fieldErrors ?? {};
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
        hint="Affichée sur la page Contact et pour le retrait en boutique."
        error={state.fieldErrors?.shop_address}
      />
      <fieldset>
        <legend className="mb-1.5 block text-sm font-bold text-encre">Horaires d&apos;ouverture</legend>
        <p className="-mt-0.5 mb-2 text-sm text-gris">Page Contact. Une ligne par période ; videz une ligne pour la retirer.</p>
        <div className="space-y-2">
          {Array.from({ length: HOURS_ROWS }, (_, i) => (
            <div key={i}>
              <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-2">
                <input
                  name={`hours_days_${i}`}
                  aria-label={`Jours, ligne ${i + 1}`}
                  maxLength={30}
                  placeholder={i === 0 ? "Lun – Sam" : "Jours"}
                  defaultValue={v?.[`hours_days_${i}`] ?? hours[i]?.days ?? ""}
                  className={smallInput}
                />
                <input
                  name={`hours_time_${i}`}
                  aria-label={`Heures, ligne ${i + 1}`}
                  maxLength={40}
                  placeholder={i === 0 ? "9h00 – 21h00" : "Heures, ou « fermé »"}
                  defaultValue={v?.[`hours_time_${i}`] ?? hours[i]?.hours ?? ""}
                  className={smallInput}
                />
              </div>
              {e[`hours_${i}`] && <p className="mt-1 text-sm font-semibold text-rose-fonce">{e[`hours_${i}`]}</p>}
            </div>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        {SOCIAL_FIELDS.map((s) => (
          <Field
            key={s.key}
            label={s.label}
            name={`social_${s.key}`}
            type="url"
            inputMode="url"
            maxLength={200}
            placeholder={s.placeholder}
            defaultValue={v?.[`social_${s.key}`] ?? socials[s.key]}
            error={e[`social_${s.key}`]}
          />
        ))}
      </div>
      <p className="-mt-3 text-sm text-gris">Pied de page et page Contact. Laissez un lien vide pour masquer ce réseau.</p>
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

const smallInput =
  "h-11 w-full rounded-xl border border-ligne bg-white px-3 text-[15px] text-encre outline-none placeholder:text-gris/60 focus:border-ciel focus:ring-4 focus:ring-ciel/20";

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
