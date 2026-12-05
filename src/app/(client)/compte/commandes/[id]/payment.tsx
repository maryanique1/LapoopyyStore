"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Check, Copy, ImageUp, Loader2, Smartphone, Timer } from "lucide-react";
import { randomName, shrink } from "@/lib/image-shrink";
import { payNow, submitProof, type ActionState } from "@/lib/orders/actions";
import { createClient } from "@/lib/supabase/browser";

/** Temps restant pour payer ; à zéro, la page se recharge (les articles redeviennent libres). */
export function Countdown({ until }: { until: string }) {
  const router = useRouter();
  const end = new Date(until).getTime();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const left = Math.max(0, Math.floor((end - now) / 1000));
  const done = left === 0;
  useEffect(() => {
    if (done) router.refresh();
  }, [done, router]);
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  return (
    <span className={`inline-flex items-center gap-2 rounded-full px-4 py-2 font-titre text-lg font-bold tabular-nums ${left < 120 ? "bg-rose-pale text-rose-fonce ring-1 ring-rose/40" : "bg-white text-encre ring-1 ring-jaune"}`}>
      <Timer className="size-5" aria-hidden />
      <span suppressHydrationWarning>
        {mm}:{ss}
        <span className="sr-only"> restantes pour payer</span>
      </span>
    </span>
  );
}

/** Numéro de dépôt avec un bouton pour le copier. */
export function CopyNumber({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value.replace(/\s/g, ""));
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1600);
        } catch {
          /* presse-papiers indisponible : le numéro reste lisible */
        }
      }}
      className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-bold text-encre ring-1 ring-ligne transition hover:bg-ciel-pale"
    >
      {copied ? <Check className="size-4 text-vert-fonce" aria-hidden /> : <Copy className="size-4" aria-hidden />}
      {copied ? "Copié" : "Copier"}
    </button>
  );
}

/** « Payer maintenant » : réserve les articles le temps du paiement et affiche les numéros. */
export function PayNowForm({ order }: { order: string }) {
  const [state, action] = useActionState<ActionState, FormData>(payNow, null);
  return (
    <form action={action}>
      <input type="hidden" name="order" value={order} />
      <PayNowButton />
      {state?.error && <p className="mt-3 rounded-2xl bg-rose-pale px-4 py-3 text-sm font-bold text-rose-fonce">{state.error}</p>}
    </form>
  );
}

function PayNowButton() {
  const { pending } = useFormStatus();
  return (
    <button
      disabled={pending}
      className="inline-flex items-center gap-2 rounded-full bg-jaune px-6 py-3.5 font-extrabold text-encre shadow-md shadow-jaune/40 transition hover:brightness-95 disabled:opacity-60"
    >
      {pending ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Smartphone className="size-5" aria-hidden />}
      Payer maintenant
    </button>
  );
}

/** Envoi de la capture du paiement (image), déposée dans le dossier du client. */
export function ProofUpload({ order, userId, label = "Envoyer la capture du paiement" }: { order: string; userId: string; label?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<ActionState>(null);

  async function send(file: File) {
    if (!file.type.startsWith("image/")) {
      setMsg({ error: "Envoyez une image : la capture d'écran du paiement." });
      return;
    }
    setBusy(true);
    setMsg(null);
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
      const path = `${userId}/${order}/${randomName()}.${ext}`;
      const { error } = await createClient()
        .storage.from("payment-proofs")
        .upload(path, blob, { contentType: blob.type || file.type || "image/jpeg", upsert: false });
      if (error) throw error;
      setMsg(await submitProof(order, path));
    } catch {
      setMsg({ error: "L'envoi a échoué. Vérifiez votre connexion, puis réessayez." });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div>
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
        className={`inline-flex cursor-pointer items-center gap-2 rounded-full bg-encre px-6 py-3.5 font-extrabold text-white shadow-lg shadow-black/15 transition hover:bg-black ${
          busy ? "pointer-events-none opacity-60" : ""
        }`}
      >
        {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <ImageUp className="size-5" aria-hidden />}
        {busy ? "Envoi…" : label}
      </label>
      <div aria-live="polite">
        {msg?.error && <p className="mt-3 rounded-2xl bg-rose-pale px-4 py-3 text-sm font-bold text-rose-fonce">{msg.error}</p>}
        {msg?.success && <p className="mt-3 rounded-2xl bg-vert-pale px-4 py-3 text-sm font-bold text-vert-fonce">{msg.success}</p>}
      </div>
    </div>
  );
}
