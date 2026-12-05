"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Checkbox, Field, FormMessage, PasswordField, SubmitButton } from "@/components/forms";
import { signUp } from "@/lib/auth/actions";
import { initialFormState } from "@/lib/auth/form-state";

export function SignupForm({ suite }: { suite: string }) {
  const [state, action] = useActionState(signUp, initialFormState);
  const withSuite = suite ? `?suite=${encodeURIComponent(suite)}` : "";

  if (state.success) {
    return (
      <div className="space-y-4">
        <FormMessage success={state.success} />
        <p className="text-sm text-gris">
          Rien reçu après quelques minutes ? Regardez dans les courriers indésirables (spam), ou écrivez-nous sur
          WhatsApp.
        </p>
        <Link href={`/connexion${withSuite}`} className="block text-center font-bold text-ciel-fonce underline-offset-4 hover:underline">
          Aller à la connexion
        </Link>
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
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        hint="Pour confirmer votre compte et retrouver votre mot de passe, rien d'autre."
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <PasswordField
        label="Mot de passe"
        name="password"
        autoComplete="new-password"
        required
        minLength={8}
        hint="Au moins 8 caractères."
        error={state.fieldErrors?.password}
      />
      <Checkbox name="whatsapp_opt_in" defaultChecked={state.values ? state.values.whatsapp_opt_in === "on" : false}>
        J&apos;accepte de recevoir sur WhatsApp les alertes sur les pièces de mon panier, par exemple quand une autre
        personne s&apos;y intéresse.
      </Checkbox>
      <SubmitButton pendingLabel="Création du compte…">Créer mon compte</SubmitButton>
      <p className="text-center text-sm text-gris">
        Déjà un compte ?{" "}
        <Link href={`/connexion${withSuite}`} className="font-bold text-ciel-fonce underline-offset-4 hover:underline">
          Se connecter
        </Link>
      </p>
    </form>
  );
}
