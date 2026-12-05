"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";

type NavLinkProps = {
  href: string;
  icon: ReactNode;
  children: ReactNode;
  exact?: boolean;
  badge?: ReactNode;
};

/**
 * Lien du menu latéral surligné quand on est sur sa page (ou une sous-page).
 * L'adresse courante n'est connue qu'à la requête sur les pages à paramètre (fiche d'un article) :
 * le lien s'affiche d'abord non surligné, puis se met à jour.
 */
export function NavLink(props: NavLinkProps) {
  return (
    <Suspense fallback={<NavLinkView {...props} active={false} />}>
      <ActiveNavLink {...props} />
    </Suspense>
  );
}

function ActiveNavLink(props: NavLinkProps) {
  const pathname = usePathname();
  const active = props.exact ? pathname === props.href : pathname === props.href || pathname.startsWith(`${props.href}/`);
  return <NavLinkView {...props} active={active} />;
}

function NavLinkView({ href, icon, children, badge, active }: NavLinkProps & { active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-bold transition ${
        active
          ? "bg-jaune-pale text-marine group-data-[dashboard=admin]/dashboard:bg-jaune"
          : "text-encre/80 hover:bg-creme group-data-[dashboard=admin]/dashboard:text-white/80 group-data-[dashboard=admin]/dashboard:hover:bg-white/10 group-data-[dashboard=admin]/dashboard:hover:text-white"
      }`}
    >
      <span aria-hidden className="grid size-5 shrink-0 place-items-center [&>svg]:size-[18px]">
        {icon}
      </span>
      <span className="flex-1 truncate">{children}</span>
      {badge}
    </Link>
  );
}

/** Menu en tiroir pour le téléphone : le même contenu que la barre latérale. */
export function MobileNav(props: { children: ReactNode; label?: string }) {
  return (
    <Suspense fallback={<span className="size-11 rounded-2xl bg-white ring-1 ring-ligne lg:hidden" aria-hidden />}>
      <MobileNavInner {...props} />
    </Suspense>
  );
}

function MobileNavInner({ children, label = "Menu" }: { children: ReactNode; label?: string }) {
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
          className={`absolute inset-y-0 left-0 flex w-[min(19rem,90vw)] flex-col bg-white shadow-2xl transition-transform duration-300 group-data-[dashboard=admin]/dashboard:bg-marine group-data-[dashboard=admin]/dashboard:text-white ${
            open ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="absolute right-3 top-6 grid size-10 place-items-center rounded-xl text-gris hover:bg-creme hover:text-encre group-data-[dashboard=admin]/dashboard:text-white group-data-[dashboard=admin]/dashboard:hover:bg-white/10"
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
