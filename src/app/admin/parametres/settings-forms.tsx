"use client";

import { useActionState, useEffect, useRef } from "react";
import { Field, FormMessage, SelectField, SubmitButton, TextAreaField } from "@/components/forms";
import { initialFormState } from "@/lib/auth/form-state";
import { MOBILE_MONEY_OPERATORS } from "@/lib/format";
import { addDepositAccount, saveSettings } from "../actions";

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
