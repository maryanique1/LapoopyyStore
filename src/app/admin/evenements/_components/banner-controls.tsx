"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Trash2 } from "lucide-react";
import { FormMessage } from "@/components/forms";
import { initialFormState } from "@/lib/auth/form-state";
import { deleteBanner, setBannerActive } from "../actions";

function ToggleButton({ active }: { active: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-extrabold transition disabled:opacity-60 ${
        active ? "text-rose-fonce ring-1 ring-rose/40 hover:bg-rose-pale" : "text-vert-fonce ring-1 ring-vert/40 hover:bg-vert-pale"
      }`}
    >
      {pending ? "…" : active ? "Désactiver" : "Activer"}
    </button>
  );
}

/** « Désactiver » retire la bannière du site sans la supprimer ; « Activer » la remet, aux dates prévues. */
export function BannerToggle({ id, active, fromCard = false }: { id: string; active: boolean; fromCard?: boolean }) {
  return (
    <form action={setBannerActive}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="active" value={active ? "0" : "1"} />
      {fromCard && <input type="hidden" name="depuis" value="fiche" />}
      <ToggleButton active={active} />
    </form>
  );
}

/** Fiche d'un événement (super admin) : suppression, après confirmation. */
export function DeleteBannerButton({ id, title }: { id: string; title: string }) {
  const [state, action, pending] = useActionState(deleteBanner, initialFormState);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <FormMessage error={state.error} />
      <button
        type="submit"
        disabled={pending}
        onClick={(e) => {
          if (!window.confirm(`Supprimer « ${title} » ?\n\nLa bannière quitte le site et la liste ; l'événement reste en base, au journal.`)) e.preventDefault();
        }}
        className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-extrabold text-rose-fonce ring-1 ring-rose/40 transition hover:bg-rose-pale disabled:opacity-60"
      >
        <Trash2 className="size-4" aria-hidden />
        {pending ? "Suppression…" : "Supprimer l'événement"}
      </button>
    </form>
  );
}
