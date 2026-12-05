"use client";

import { useActionState } from "react";
import { FormMessage, PasswordField, SubmitButton } from "@/components/forms";
import { updatePassword } from "@/lib/auth/actions";
import { initialFormState } from "@/lib/auth/form-state";

export function NewPasswordForm({ email }: { email: string }) {
  const [state, action] = useActionState(updatePassword, initialFormState);

  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage error={state.error} />
      {/* Aide les gestionnaires de mots de passe à associer le nouveau mot de passe au bon compte. */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <PasswordField
        label="Nouveau mot de passe"
        name="password"
        autoComplete="new-password"
        required
        minLength={8}
        hint="Au moins 8 caractères, en mélangeant lettres et chiffres."
        error={state.fieldErrors?.password}
      />
      <SubmitButton pendingLabel="Enregistrement…">Enregistrer mon mot de passe</SubmitButton>
    </form>
  );
}
