"use client";

import Link from "next/link";
import { useActionState } from "react";
import { MailCheck } from "lucide-react";
import { Field, FormMessage, SubmitButton } from "@/components/forms";
import { startSignup } from "@/lib/auth/actions";
import { initialFormState } from "@/lib/auth/form-state";

/** Inscription, étape 1 : le nom et l'email. Le numéro WhatsApp et le mot de passe viennent après le lien reçu par email. */
export function SignupForm({ suite }: { suite: string }) {
  const [state, action] = useActionState(startSignup, initialFormState);
  const withSuite = suite ? `?suite=${encodeURIComponent(suite)}` : "";

  if (state.success) {
    return (
      <div className="space-y-4">
        <div className="flex gap-3 rounded-2xl bg-vert-pale p-4 text-vert-fonce">
          <MailCheck className="mt-0.5 size-6 shrink-0" aria-hidden />
          <p className="font-semibold" role="status">
            {state.success}
          </p>
        </div>
        <p className="text-sm text-gris">
          Rien reçu après quelques minutes ? Regardez dans les courriers indésirables (spam), ou écrivez-nous sur
          WhatsApp.
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage error={state.error} />
      <input type="hidden" name="suite" value={suite} />
      <Field
        label="Nom et prénom"
        name="full_name"
        autoComplete="name"
        required
        maxLength={80}
        defaultValue={state.values?.full_name}
        error={state.fieldErrors?.full_name}
      />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        hint="Nous y envoyons un lien pour confirmer votre adresse."
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <SubmitButton pendingLabel="Création du compte…">Continuer</SubmitButton>
      <p className="text-center text-sm text-gris">
        Déjà un compte ?{" "}
        <Link href={`/connexion${withSuite}`} className="font-bold text-ciel-fonce underline-offset-4 hover:underline">
          Se connecter
        </Link>
      </p>
    </form>
  );
}
