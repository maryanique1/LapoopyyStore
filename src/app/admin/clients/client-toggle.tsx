"use client";

import { useFormStatus } from "react-dom";
import { setClientActive } from "./actions";

function Button({ active }: { active: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-extrabold transition disabled:opacity-60 ${
        active ? "text-rose-fonce ring-1 ring-rose/40 hover:bg-rose-pale" : "text-vert-fonce ring-1 ring-vert/40 hover:bg-vert-pale"
      }`}
    >
      {pending ? "…" : active ? "Désactiver" : "Réactiver"}
    </button>
  );
}

/** Bouton « Désactiver » / « Réactiver » d'un client, avec confirmation. Réactiver un compte supprimé le rouvre. */
export function ClientToggle({ id, name, active, deleted, q }: { id: string; name: string; active: boolean; deleted: boolean; q: string }) {
  return (
    <form
      action={setClientActive}
      onSubmit={(e) => {
        const message = active
          ? `Désactiver le compte de ${name} ?\n\nIl ne pourra plus se connecter ni commander. Ses commandes restent. Vous pourrez le réactiver.`
          : deleted
            ? `Rouvrir le compte de ${name} ? Il l'a supprimé lui-même : ne le faites qu'à sa demande.`
            : `Réactiver le compte de ${name} ?`;
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="active" value={active ? "0" : "1"} />
      <input type="hidden" name="q" value={q} />
      <Button active={active} />
    </form>
  );
}
