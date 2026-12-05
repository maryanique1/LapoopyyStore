"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field, FormMessage, PasswordField, SubmitButton } from "@/components/forms";
import { signIn } from "@/lib/auth/actions";
import { initialFormState } from "@/lib/auth/form-state";

export function LoginForm({ suite, notice }: { suite: string; notice?: string }) {
  const [state, action] = useActionState(signIn, initialFormState);
  const withSuite = suite ? `?suite=${encodeURIComponent(suite)}` : "";

  return (
    <form action={action} className="space-y-5" noValidate>
      {!state.error && notice && <FormMessage error={notice} />}
      <FormMessage error={state.error} />
      <input type="hidden" name="suite" value={suite} />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <div>
        <PasswordField
          label="Mot de passe"
          name="password"
          autoComplete="current-password"
          required
          error={state.fieldErrors?.password}
        />
        <p className="mt-2 text-right text-sm">
          <Link href="/mot-de-passe-oublie" className="font-bold text-ciel-fonce underline-offset-4 hover:underline">
            Mot de passe oublié ?
          </Link>
        </p>
      </div>
      <SubmitButton pendingLabel="Connexion…">Se connecter</SubmitButton>
      <p className="text-center text-sm text-gris">
        Pas encore de compte ?{" "}
        <Link href={`/inscription${withSuite}`} className="font-bold text-rose-fonce underline-offset-4 hover:underline">
          Créer un compte
        </Link>
      </p>
    </form>
  );
}
