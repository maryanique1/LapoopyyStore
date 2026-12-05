"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";

/** Lien du menu latéral : surligné en jaune quand on est sur sa page (ou une sous-page). */
export function NavLink({
  href,
  icon,
  children,
  exact = false,
  badge,
}: {
  href: string;
  icon: ReactNode;
  children: ReactNode;
  exact?: boolean;
  badge?: ReactNode;
}) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`group flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[15px] font-bold transition ${
        active ? "bg-jaune text-encre shadow-sm shadow-jaune/50" : "text-encre/75 hover:bg-jaune-pale hover:text-encre"
      }`}
    >
      <span
        className={`grid size-8 shrink-0 place-items-center rounded-xl transition [&>svg]:size-[18px] ${
          active ? "bg-white/70 text-encre" : "bg-creme text-gris group-hover:bg-white group-hover:text-encre"
        }`}
      >
        {icon}
      </span>
      <span className="flex-1 truncate">{children}</span>
      {badge}
    </Link>
  );
}

/** Menu en tiroir pour le téléphone : le même contenu que la barre latérale. */
export function MobileNav({ children, label = "Menu" }: { children: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [lastPath, setLastPath] = useState(pathname);

  // Ferme le tiroir après chaque changement de page.
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-controls="tiroir-menu"
        className="grid size-11 place-items-center rounded-2xl bg-white text-encre shadow-sm ring-1 ring-ligne lg:hidden"
      >
        <Menu className="size-5" aria-hidden />
        <span className="sr-only">{label}</span>
      </button>
      <div
        className={`fixed inset-0 z-50 lg:hidden ${open ? "" : "pointer-events-none"}`}
        aria-hidden={!open}
        inert={!open}
      >
        <div
          className={`absolute inset-0 bg-encre/40 backdrop-blur-sm transition-opacity ${open ? "opacity-100" : "opacity-0"}`}
          onClick={() => setOpen(false)}
        />
        <div
          id="tiroir-menu"
          role="dialog"
          aria-modal="true"
          aria-label={label}
          className={`absolute inset-y-0 left-0 flex w-[min(20rem,86vw)] flex-col bg-white shadow-2xl transition-transform duration-300 ${
            open ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="absolute right-3 top-4 grid size-10 place-items-center rounded-xl text-gris hover:bg-creme hover:text-encre"
          >
            <X className="size-5" aria-hidden />
            <span className="sr-only">Fermer le menu</span>
          </button>
          {children}
        </div>
      </div>
    </>
  );
}
