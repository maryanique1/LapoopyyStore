"use client";

import { useActionState, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { BadgeCheck, ImageUp, Loader2, XCircle } from "lucide-react";
import { Field, FormMessage, TextAreaField } from "@/components/forms";
import type { FormState } from "@/lib/auth/form-state";
import { randomName, shrink } from "@/lib/image-shrink";
import { createClient } from "@/lib/supabase/browser";
import { attachProof, changeStatus, rejectPayment, saveCourier, saveNotes, validatePayment } from "../actions";

// Formulaires de la fiche commande (back-office). Chaque bouton attend la réponse du serveur ;
// la page se met à jour ensuite (nouveau statut, nouvelles actions possibles).

type Tone = "vert" | "rose" | "encre" | "clair";

const BUTTON: Record<Tone, string> = {
  vert: "bg-vert-fonce text-white shadow-md shadow-vert-fonce/25 hover:brightness-110",
  rose: "bg-white text-rose-fonce ring-1 ring-rose/50 hover:bg-rose-pale",
  encre: "bg-marine text-white hover:brightness-125",
  clair: "bg-white text-encre ring-1 ring-ligne hover:bg-jaune-pale",
};

function Submit({ children, pendingLabel, tone, icon, className = "" }: { children: ReactNode; pendingLabel: string; tone: Tone; icon?: ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition disabled:cursor-wait disabled:opacity-60 ${BUTTON[tone]} ${className}`}
    >
      {pending ? <Loader2 className="size-[18px] animate-spin" aria-hidden /> : icon}
      {pending ? pendingLabel : children}
    </button>
  );
}

/** Demande une confirmation avant d'envoyer le formulaire. */
function confirmFirst(message: string) {
  return (e: FormEvent<HTMLFormElement>) => {
    if (!window.confirm(message)) e.preventDefault();
  };
}

/** « Paiement reçu » : à cliquer seulement après avoir vu l'argent sur le compte mobile money. */
export function ValidatePayment({ order, amount }: { order: string; amount: string }) {
  const [state, action] = useActionState<FormState, FormData>(validatePayment, {});
  return (
    <form action={action} onSubmit={confirmFirst(`Avez-vous bien reçu ${amount} sur votre compte mobile money ?\n\nLa commande passera « Payée » et le stock baissera.`)} className="space-y-3">
      <input type="hidden" name="order" value={order} />
      <Submit tone="vert" pendingLabel="Validation…" icon={<BadgeCheck className="size-[18px]" aria-hidden />} className="w-full">
        Paiement reçu : valider
      </Submit>
      <FormMessage error={state.error} />
    </form>
  );
}

/** Paiement introuvable ou montant faux : la commande repasse « À contacter », avec un mot pour le client. */
export function RejectPayment({ order }: { order: string }) {
  const [state, action] = useActionState<FormState, FormData>(rejectPayment, {});
  return (
    <details className="group rounded-xl ring-1 ring-ligne open:bg-creme/60">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-4 text-sm font-extrabold text-rose-fonce hover:bg-rose-pale/60 [&::-webkit-details-marker]:hidden">
        <XCircle className="size-[18px]" aria-hidden />
        Paiement introuvable ? Refuser la capture
      </summary>
      <form action={action} className="space-y-3 px-4 pb-4 pt-2">
        <input type="hidden" name="order" value={order} />
        <TextAreaField
          label="Message pour le client (facultatif)"
          name="note"
          maxLength={300}
          defaultValue={state.values?.note}
          error={state.fieldErrors?.note}
          placeholder="Ex. : nous avons reçu 5 000 FCFA au lieu de 10 000 FCFA."
          hint="Le client le voit dans sa commande. Les articles redeviennent libres pour les autres clients."
        />
        <Submit tone="rose" pendingLabel="Envoi…">
          Refuser la capture
        </Submit>
        <FormMessage error={state.error} />
      </form>
    </details>
  );
}

export type StatusChoice = { status: string; label: string; hint: string; danger?: boolean };

/** Boutons de suivi : un formulaire par statut possible. */
export function StatusActions({ order, choices }: { order: string; choices: StatusChoice[] }) {
  const [state, action] = useActionState<FormState, FormData>(changeStatus, {});
  return (
    <div className="space-y-2">
      {choices.map((c) => (
        <form
          key={c.status}
          action={action}
          onSubmit={c.danger ? confirmFirst(`${c.label} ?\n\n${c.hint}`) : undefined}
        >
          <input type="hidden" name="order" value={order} />
          <input type="hidden" name="status" value={c.status} />
          <Submit tone={c.danger ? "rose" : "encre"} pendingLabel="Enregistrement…" className="w-full">
            {c.label}
          </Submit>
          <p className="mt-1 px-1 text-xs text-gris">{c.hint}</p>
        </form>
      ))}
      <FormMessage error={state.error} />
    </div>
  );
}

/** Capture reçue sur WhatsApp : l'équipe la joint à la commande (dossier admin/ des captures). */
export function AttachProof({ order }: { order: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<FormState>({});

  async function send(file: File) {
    if (!file.type.startsWith("image/")) {
      setMsg({ error: "Choisissez une image : la capture du paiement." });
      return;
    }
    setBusy(true);
    setMsg({});
    try {
      let blob: Blob = file;
      let ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      // Les captures restent lisibles : on ne réduit que les images lourdes.
      if (file.size > 3_000_000 && /^image\/(jpeg|png|webp)$/.test(file.type)) {
        const small = await shrink(file, 2400);
        blob = small.blob;
        ext = small.ext;
      }
      if (blob.size > 8_000_000) {
        setMsg({ error: "Image trop lourde (8 Mo au plus)." });
        return;
      }
      const path = `admin/${order}/${randomName()}.${ext}`;
      const { error } = await createClient()
        .storage.from("payment-proofs")
        .upload(path, blob, { contentType: blob.type || file.type || "image/jpeg", upsert: false });
      if (error) throw error;
      setMsg(await attachProof(order, path));
    } catch {
      setMsg({ error: "L'envoi a échoué. Vérifiez la connexion, puis réessayez." });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="space-y-3">
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="sr-only"
        id={`capture-${order}`}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void send(f);
        }}
      />
      <label
        htmlFor={`capture-${order}`}
        className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-jaune px-4 py-2.5 text-sm font-extrabold text-marine transition hover:brightness-95 ${busy ? "pointer-events-none opacity-60" : ""}`}
      >
        {busy ? <Loader2 className="size-[18px] animate-spin" aria-hidden /> : <ImageUp className="size-[18px]" aria-hidden />}
        {busy ? "Envoi…" : "Joindre une capture reçue sur WhatsApp"}
      </label>
      <div aria-live="polite">
        <FormMessage error={msg.error} success={msg.success} />
      </div>
    </div>
  );
}

export function CourierForm({ order, name, phone }: { order: string; name: string; phone: string }) {
  const [state, action] = useActionState<FormState, FormData>(saveCourier, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="order" value={order} />
      <Field label="Nom" name="courier_name" maxLength={80} defaultValue={state.values?.courier_name ?? name} error={state.fieldErrors?.courier_name} autoComplete="off" />
      <Field
        label="Numéro"
        name="courier_phone"
        inputMode="tel"
        defaultValue={state.values?.courier_phone ?? phone}
        error={state.fieldErrors?.courier_phone}
        autoComplete="off"
      />
      <Submit tone="clair" pendingLabel="Enregistrement…">
        Enregistrer le coursier
      </Submit>
      <FormMessage error={state.error} success={state.success} />
    </form>
  );
}

export function NotesForm({ order, notes }: { order: string; notes: string }) {
  const [state, action] = useActionState<FormState, FormData>(saveNotes, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="order" value={order} />
      <TextAreaField
        label="Notes"
        name="admin_notes"
        maxLength={2000}
        defaultValue={state.values?.admin_notes ?? notes}
        error={state.fieldErrors?.admin_notes}
        hint="Visibles par l'équipe seulement."
      />
      <Submit tone="clair" pendingLabel="Enregistrement…">
        Enregistrer les notes
      </Submit>
      <FormMessage error={state.error} success={state.success} />
    </form>
  );
}
