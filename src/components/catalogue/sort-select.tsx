"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { Check, ChevronDown } from "lucide-react";

type Option = { value: string; label: string };

const TRIGGER =
  "flex h-10 w-full cursor-pointer items-center rounded-full border border-ligne bg-white pl-4 pr-10 text-left text-sm font-bold text-marine outline-none transition hover:border-ciel focus-visible:border-ciel focus-visible:ring-4 focus-visible:ring-ciel/20";

const noop = () => () => {};

/**
 * Tri du catalogue : une liste aux couleurs du site, qui relance la page dès qu'on choisit.
 * Avant le chargement du JavaScript (et sans lui), c'est la liste native, présentée de la même façon fermée.
 * Clavier : flèches, Début, Fin, Entrée ou Espace pour choisir, Échap pour fermer.
 */
export function SortSelect({ value, options }: { value: string; options: Option[] }) {
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const [selected, setSelected] = useState(value);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  const current = options.find((o) => o.value === selected) ?? options[0];

  // Un clic ailleurs ferme la liste.
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  if (!hydrated) {
    return (
      <div className="relative w-44">
        <select name="tri" defaultValue={value} aria-label="Trier par" className={`${TRIGGER} appearance-none`}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-marine" aria-hidden />
      </div>
    );
  }

  function show() {
    setActive(Math.max(0, options.findIndex((o) => o.value === selected)));
    setOpen(true);
  }

  function choose(index: number) {
    const next = options[index];
    setOpen(false);
    if (!next || next.value === selected) return;
    setSelected(next.value);
    if (input.current) {
      input.current.value = next.value;
      input.current.form?.requestSubmit();
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    const last = options.length - 1;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        show();
      }
      return;
    }
    const moves: Record<string, number> = { ArrowDown: Math.min(last, active + 1), ArrowUp: Math.max(0, active - 1), Home: 0, End: last };
    if (e.key in moves) {
      e.preventDefault();
      setActive(moves[e.key]);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(active);
    } else if (e.key === "Escape" || e.key === "Tab") {
      if (e.key === "Escape") e.preventDefault();
      setOpen(false);
    }
  }

  return (
    <div ref={root} className="relative w-44">
      <input ref={input} type="hidden" name="tri" defaultValue={selected} />
      <button
        type="button"
        role="combobox"
        aria-label="Trier par"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-liste`}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
        className={`${TRIGGER} ${open ? "border-ciel ring-4 ring-ciel/20" : ""}`}
      >
        {current.label}
      </button>
      <ChevronDown
        className={`pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-marine transition ${open ? "rotate-180" : ""}`}
        aria-hidden
      />

      <ul
        id={`${id}-liste`}
        role="listbox"
        aria-label="Trier par"
        className={`${open ? "block" : "hidden"} absolute right-0 top-full z-30 mt-2 w-52 min-w-full rounded-2xl bg-white p-1.5 shadow-xl shadow-marine/10 ring-1 ring-ligne`}
      >
        {options.map((o, i) => {
          const isSelected = o.value === selected;
          return (
            <li
              key={o.value}
              id={`${id}-${i}`}
              role="option"
              aria-selected={isSelected}
              onPointerEnter={() => setActive(i)}
              onClick={() => choose(i)}
              className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm text-marine ${
                i === active ? "bg-jaune-pale" : ""
              } ${isSelected ? "font-extrabold" : "font-semibold"}`}
            >
              {o.label}
              {isSelected && <Check className="size-4 shrink-0 text-rose-vif" strokeWidth={3} aria-hidden />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
