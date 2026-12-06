"use client";

import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/forms";
import type { FormState } from "@/lib/auth/form-state";
import { inviteAdmin } from "../actions";

/** Invitation d'un admin : nom, email, WhatsApp facultatif. Le formulaire se vide une fois l'invitation partie. */
export function InviteAdminForm() {
  const [state, action] = useActionState<FormState, FormData>(inviteAdmin, {});
  const values = state.success ? undefined : state.values;
  return (
    <form action={action} className="space-y-4" key={state.success}>
      <Field label="Nom et prénom" name="full_name" autoComplete="off" required maxLength={80} defaultValue={values?.full_name} error={state.fieldErrors?.full_name} />
      <Field label="Email" name="email" type="email" autoComplete="off" required defaultValue={values?.email} error={state.fieldErrors?.email} />
      <Field
        label="WhatsApp (facultatif)"
        name="whatsapp"
        type="tel"
        inputMode="tel"
        autoComplete="off"
        placeholder="01 53 76 52 52"
        defaultValue={values?.whatsapp}
        error={state.fieldErrors?.whatsapp}
      />
      <SubmitButton pendingLabel="Envoi de l'invitation…">Envoyer l&apos;invitation</SubmitButton>
      <div aria-live="polite">
        <FormMessage error={state.error} success={state.success} />
      </div>
    </form>
  );
}
