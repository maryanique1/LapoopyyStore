"use client";

import { Printer } from "lucide-react";

/** Ouvre l'impression du navigateur : seules les étiquettes sortent sur la feuille. */
export function PrintButton({ count }: { count: number }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      disabled={count === 0}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-jaune px-4 py-2.5 text-sm font-extrabold text-marine transition hover:brightness-95 disabled:opacity-50"
    >
      <Printer className="size-[18px]" aria-hidden />
      Imprimer {count > 1 ? `les ${count} étiquettes` : "l'étiquette"}
    </button>
  );
}
