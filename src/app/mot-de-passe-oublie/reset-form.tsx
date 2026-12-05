"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/forms";
import { requestPasswordReset } from "@/lib/auth/actions";
import { initialFormState } from "@/lib/auth/form-state";

export function ResetForm() {
  const [state, action] = useActionState(requestPasswordReset, initialFormState);

  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage error={state.error} success={state.success} />
      {!state.success && (
        <>
          <Field
            label="Email du compte"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            defaultValue={state.values?.email}
            error={state.fieldErrors?.email}
          />
          <SubmitButton pendingLabel="Envoi…">Recevoir le lien</SubmitButton>
        </>
      )}
      <p className="text-center text-sm">
        <Link href="/connexion" className="font-bold text-ciel-fonce underline-offset-4 hover:underline">
          Retour à la connexion
        </Link>
      </p>
    </form>
  );
}
