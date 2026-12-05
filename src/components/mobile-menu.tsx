"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { isActive, type SiteLink } from "./site-nav-links";

/** Menu du site sur téléphone : un panneau sous la barre de navigation, avec le numéro de la boutique. */
export function MobileMenu(props: { links: SiteLink[]; phone?: ReactNode }) {
  // L'adresse courante (fermeture après navigation) n'est connue qu'à la requête sur les fiches d'article.
  return (
    <Suspense fallback={<span className="size-11 rounded-full bg-white ring-1 ring-ligne md:hidden" aria-hidden />}>
      <MobileMenuInner {...props} />
    </Suspense>
  );
}

function MobileMenuInner({ links, phone }: { links: SiteLink[]; phone?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [lastPath, setLastPath] = useState(pathname);

  // Fermé après chaque changement de page.
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="menu-site"
        className="grid size-11 place-items-center rounded-full bg-white text-encre ring-1 ring-ligne"
      >
        {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
        <span className="sr-only">{open ? "Fermer le menu" : "Ouvrir le menu"}</span>
      </button>
      <nav
        id="menu-site"
        aria-label="Navigation principale"
        hidden={!open}
        className="absolute inset-x-0 top-full border-b border-ligne bg-white px-4 pb-5 pt-2 shadow-xl shadow-black/10"
      >
        <ul className="space-y-1">
          {links.map((l, i) => {
            const active = isActive(pathname, l.href);
            return (
              <li key={l.href}>
                <Link
                  href={l.href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-2xl px-3 py-3 font-titre text-lg font-semibold text-encre hover:bg-creme ${
                    active ? "bg-jaune-pale" : ""
                  }`}
                >
                  <span className={`size-2.5 rounded-full ${["bg-jaune", "bg-ciel", "bg-rose", "bg-vert"][i % 4]}`} aria-hidden />
                  {l.label}
                </Link>
              </li>
            );
          })}
        </ul>
        {phone && <div className="mt-3 border-t border-ligne pt-4">{phone}</div>}
      </nav>
    </div>
  );
}
