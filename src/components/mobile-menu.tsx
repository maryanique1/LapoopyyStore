"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { isActive, type MenuCategory, type SiteLink } from "./site-nav-links";

type Props = { links: SiteLink[]; categories: MenuCategory[]; search?: ReactNode; phone?: ReactNode };

/** Menu du site sur téléphone : un panneau sous la barre, avec la recherche, les catégories et le numéro de la boutique. */
export function MobileMenu(props: Props) {
  // L'adresse courante (fermeture après navigation) n'est connue qu'à la requête sur les fiches d'article.
  return (
    <Suspense fallback={<span className="size-11 rounded-full md:hidden" aria-hidden />}>
      <MobileMenuInner {...props} />
    </Suspense>
  );
}

function MobileMenuInner({ links, categories, search, phone }: Props) {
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
        className="grid size-11 place-items-center rounded-full text-marine transition hover:bg-jaune-pale"
      >
        {open ? <X className="size-6" aria-hidden /> : <Menu className="size-6" aria-hidden />}
        <span className="sr-only">{open ? "Fermer le menu" : "Ouvrir le menu"}</span>
      </button>
      <nav
        id="menu-site"
        aria-label="Navigation principale"
        hidden={!open}
        className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-ligne bg-white px-4 pb-5 pt-3 shadow-xl shadow-black/10"
      >
        {search && <div className="mb-3">{search}</div>}
        <ul className="space-y-1">
          {links.map((l) => {
            const active = isActive(pathname, l.href);
            return (
              <li key={l.href}>
                <Link
                  href={l.href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-2xl px-3 py-3 font-titre text-lg font-semibold text-marine hover:bg-creme ${
                    active ? "bg-rose-pale" : ""
                  }`}
                >
                  <span className={`size-2.5 rounded-full ${active ? "bg-rose-vif" : "bg-ligne"}`} aria-hidden />
                  {l.label}
                </Link>
                {l.href === "/catalogue" && (
                  <ul className="mb-1 mt-1 grid grid-cols-2 gap-2 pl-3">
                    {categories.map((c) => (
                      <li key={c.slug}>
                        <Link
                          href={`/catalogue?categorie=${c.slug}`}
                          onClick={() => setOpen(false)}
                          className="flex items-center gap-2 rounded-2xl bg-creme p-1.5 pr-2 text-sm font-bold leading-tight text-marine ring-1 ring-ligne"
                        >
                          <Image src={c.image} alt="" sizes="40px" className="size-10 shrink-0 rounded-xl object-cover" />
                          {c.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
        {phone && <div className="mt-3 border-t border-ligne pt-4">{phone}</div>}
      </nav>
    </div>
  );
}
