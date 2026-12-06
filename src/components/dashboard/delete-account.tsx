"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Trash2 } from "lucide-react";
import { FormMessage } from "@/components/forms";
import { deleteMyAccount } from "@/lib/auth/actions";
import type { FormState } from "@/lib/auth/form-state";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 font-bold text-rose-fonce ring-1 ring-rose/40 transition hover:bg-rose-pale disabled:cursor-wait disabled:opacity-60"
    >
      <Trash2 className="size-5" aria-hidden />
      {pending ? "Suppression…" : "Supprimer mon compte"}
    </button>
  );
}

/** « Mon profil » d'un client : suppression du compte, avec une case à cocher et une dernière confirmation. */
export function DeleteAccount() {
  const [state, action] = useActionState<FormState, FormData>(deleteMyAccount, {});
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm("Supprimer votre compte ? Vous ne pourrez plus vous connecter.")) e.preventDefault();
      }}
      className="space-y-3"
    >
      <p className="text-sm text-gris">
        Impossible tant qu&apos;une commande est en cours. La boutique garde la trace de vos commandes passées ; elle peut
        rouvrir le compte à votre demande.
      </p>
      <label className="flex items-start gap-2.5 text-sm font-semibold text-encre">
        <input type="checkbox" name="confirmation" required className="mt-0.5 size-4 accent-rose-fonce" />
        Je veux supprimer mon compte Lapoopyy Store.
      </label>
      <div aria-live="polite">
        <FormMessage error={state.error} />
      </div>
      <Submit />
    </form>
  );
}
