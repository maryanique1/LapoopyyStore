"use client";

import { useState, type ReactNode } from "react";
import { SlidersHorizontal } from "lucide-react";

/** Sur téléphone, les filtres se replient derrière un bouton ; sur grand écran, ils restent affichés. */
export function FiltersToggle({ active, children }: { active: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="filtres"
        className="flex w-full items-center justify-center gap-2 rounded-full bg-white px-5 py-3 font-extrabold text-marine ring-1 ring-ligne lg:hidden"
      >
        <SlidersHorizontal className="size-5" aria-hidden />
        {open ? "Masquer les filtres" : "Filtres"}
        {active > 0 && <span className="grid size-6 place-items-center rounded-full bg-marine text-xs text-white">{active}</span>}
      </button>
      <div id="filtres" className={`${open ? "mt-3 block" : "hidden"} lg:mt-0 lg:block`}>
        {children}
      </div>
    </>
  );
}
