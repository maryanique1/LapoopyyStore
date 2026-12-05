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

/** Tri : change la page dès qu'on choisit (le formulaire garde un bouton pour le cas sans JavaScript). */
export function SortSelect({ value, options }: { value: string; options: { value: string; label: string }[] }) {
  return (
    <select
      name="tri"
      defaultValue={value}
      onChange={(e) => e.currentTarget.form?.requestSubmit()}
      aria-label="Trier par"
      className="h-10 cursor-pointer rounded-xl border border-ligne bg-white pl-3 pr-9 text-sm font-semibold text-marine outline-none focus:border-ciel focus:ring-4 focus:ring-ciel/20"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
