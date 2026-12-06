"use client";

import { useFormStatus } from "react-dom";
import { signInWithGoogle } from "@/lib/auth/actions";

/**
 * « Continuer avec Google », au-dessus du formulaire email des pages Connexion et Inscription.
 * Un formulaire à part (pas de formulaire dans un formulaire), suivi du séparateur « ou avec votre email ».
 */
export function GoogleSignIn({ suite }: { suite: string }) {
  return (
    <div className="mb-5">
      <form action={signInWithGoogle}>
        <input type="hidden" name="suite" value={suite} />
        <GoogleButton />
      </form>
      <p className="mt-5 flex items-center gap-3 text-sm text-gris">
        <span className="h-px flex-1 bg-ligne" aria-hidden />
        ou avec votre email
        <span className="h-px flex-1 bg-ligne" aria-hidden />
      </p>
    </div>
  );
}

function GoogleButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex w-full items-center justify-center gap-3 rounded-full bg-white px-6 py-3.5 text-base font-extrabold text-encre ring-1 ring-ligne transition hover:bg-creme hover:ring-gris/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ciel-fonce disabled:cursor-wait disabled:opacity-70"
    >
      <GoogleLogo />
      {pending ? "Ouverture de Google…" : "Continuer avec Google"}
    </button>
  );
}

/** Le « G » de Google, dans ses couleurs (logo officiel des boutons de connexion). */
function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="size-5 shrink-0" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
