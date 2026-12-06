"use client";

import { useActionState } from "react";
import { Checkbox, Field, FormMessage, PasswordField, SubmitButton } from "@/components/forms";
import { finishSignup } from "@/lib/auth/actions";
import { initialFormState } from "@/lib/auth/form-state";

export function FinishSignupForm({
  suite,
  fullName,
  email,
  needsPassword,
}: {
  suite: string;
  fullName: string;
  email: string;
  /** Compte créé avec l'email (pas avec Google) : il choisit ici son mot de passe. */
  needsPassword: boolean;
}) {
  const [state, action] = useActionState(finishSignup, initialFormState);

  return (
    <form action={action} className="space-y-5" noValidate>
      <p className="rounded-xl bg-ciel-pale px-4 py-3 text-sm text-ciel-fonce">
        {needsPassword ? "Votre compte" : "Compte Google"} : <span className="font-bold">{email}</span>
      </p>
      <FormMessage error={state.error} />
      <input type="hidden" name="suite" value={suite} />
      <Field
        label="Nom et prénom"
        name="full_name"
        autoComplete="name"
        required
        maxLength={80}
        defaultValue={state.values?.full_name ?? fullName}
        error={state.fieldErrors?.full_name}
      />
      <Field
        label="Numéro WhatsApp"
        name="whatsapp"
        type="tel"
        autoComplete="tel"
        inputMode="tel"
        required
        placeholder="01 97 00 00 00"
        hint="C'est sur WhatsApp que nous vous contactons pour vos commandes. Hors du Bénin, commencez par l'indicatif (+33…)."
        defaultValue={state.values?.whatsapp}
        error={state.fieldErrors?.whatsapp}
      />
      {needsPassword && (
        <PasswordField
          label="Mot de passe"
          name="password"
          autoComplete="new-password"
          required
          minLength={8}
          hint="Au moins 8 caractères. Il servira à vous reconnecter."
          error={state.fieldErrors?.password}
        />
      )}
      <Checkbox name="whatsapp_opt_in" defaultChecked={state.values ? state.values.whatsapp_opt_in === "on" : false}>
        J&apos;accepte de recevoir sur WhatsApp les alertes sur les pièces de mon panier, par exemple quand une autre
        personne s&apos;y intéresse.
      </Checkbox>
      <SubmitButton pendingLabel="Enregistrement…">Terminer mon inscription</SubmitButton>
    </form>
  );
}
