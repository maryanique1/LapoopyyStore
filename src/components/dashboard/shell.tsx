import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { LogOut } from "lucide-react";
import { signOut } from "@/lib/auth/actions";
import logo from "../../../public/logo-lapoopyy.png";
import { MobileNav } from "./nav";

/**
 * Cadre commun du back-office et de l'espace client : barre latérale fixe sur ordinateur,
 * tiroir sur téléphone, barre du haut avec recherche et compte.
 */
export function DashboardShell({
  homeHref,
  space,
  nav,
  topbar,
  children,
}: {
  homeHref: string;
  /** « Back-office » ou « Mon espace » : sous le logo. */
  space: string;
  nav: ReactNode;
  topbar: ReactNode;
  children: ReactNode;
}) {
  const sidebar = (
    <>
      <div className="flex items-center gap-3 px-6 pb-4 pt-6">
        <Link href={homeHref} className="shrink-0" aria-label={`Lapoopyy Store, ${space}`}>
          <Image src={logo} alt="" className="h-12 w-auto" priority />
        </Link>
        <span className="rounded-full bg-ciel-pale px-2.5 py-1 text-xs font-extrabold uppercase tracking-wide text-ciel-fonce">
          {space}
        </span>
      </div>
      <div className="mx-6 flex h-1 overflow-hidden rounded-full" aria-hidden>
        <span className="flex-1 bg-jaune" />
        <span className="flex-1 bg-ciel" />
        <span className="flex-1 bg-rose" />
        <span className="flex-1 bg-vert" />
      </div>
      <nav className="flex-1 space-y-6 overflow-y-auto px-4 py-6" aria-label={space}>
        {nav}
      </nav>
      <div className="border-t border-ligne p-4">
        <form action={signOut}>
          <button
            type="submit"
            className="flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[15px] font-bold text-rose-fonce transition hover:bg-rose-pale"
          >
            <span className="grid size-8 place-items-center rounded-xl bg-rose-pale">
              <LogOut className="size-[18px]" aria-hidden />
            </span>
            Déconnexion
          </button>
        </form>
      </div>
    </>
  );

  return (
    <div className="min-h-dvh flex-1 bg-creme lg:pl-72">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 flex-col border-r border-ligne bg-white lg:flex">
        {sidebar}
      </aside>

      {/* Pas de flou d'arrière-plan ici : il enfermerait le tiroir du menu (position fixed) dans la barre. */}
      <header className="sticky top-0 z-30 border-b border-ligne/80 bg-creme/95">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:h-20 lg:px-8">
          <MobileNav label={`Menu ${space}`}>{sidebar}</MobileNav>
          <Link href={homeHref} className="shrink-0 lg:hidden" aria-label={`Lapoopyy Store, ${space}`}>
            <Image src={logo} alt="" className="h-9 w-auto" />
          </Link>
          {topbar}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
    </div>
  );
}

/** Groupe du menu latéral, avec son intitulé en petites capitales. */
export function NavSection({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div>
      {label && <p className="mb-2 px-3.5 text-xs font-extrabold uppercase tracking-[0.12em] text-gris/80">{label}</p>}
      <div className="space-y-1">{children}</div>
    </div>
  );
}
