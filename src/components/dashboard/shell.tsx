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
  const isAdmin = homeHref === "/admin";
  const sidebar = (
    <>
      <div className="flex min-h-22 items-center gap-3 border-b border-ligne px-5 pr-14 group-data-[dashboard=admin]/dashboard:border-white/12 lg:pr-5">
        <Link href={homeHref} className="grid size-11 shrink-0 place-items-center rounded-xl bg-white ring-1 ring-ligne group-data-[dashboard=admin]/dashboard:ring-0" aria-label={`Lapoopyy Store, ${space}`}>
          <Image src={logo} alt="" className="h-8 w-auto" preload />
        </Link>
        <div className="min-w-0">
          <p className="font-titre text-lg leading-tight font-semibold">Lapoopyy Store</p>
          <p className="text-xs font-bold text-gris group-data-[dashboard=admin]/dashboard:text-white/65">{space}</p>
        </div>
      </div>
      <nav className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-5" aria-label={space}>
        {nav}
      </nav>
      <div className="border-t border-ligne p-3 group-data-[dashboard=admin]/dashboard:border-white/12">
        <form action={signOut}>
          <button
            type="submit"
            className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-bold text-rose-fonce transition hover:bg-rose-pale group-data-[dashboard=admin]/dashboard:text-white/85 group-data-[dashboard=admin]/dashboard:hover:bg-white/10"
          >
            <LogOut className="size-[18px] shrink-0" aria-hidden />
            Déconnexion
          </button>
        </form>
      </div>
    </>
  );

  return (
    <div data-dashboard={isAdmin ? "admin" : "client"} className="group/dashboard min-w-0 min-h-dvh flex-1 bg-creme data-[dashboard=admin]:bg-[#f5f7fb] lg:pl-60 print:min-h-0 print:bg-white print:pl-0 data-[dashboard=admin]:print:bg-white">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col print:hidden border-r border-ligne bg-white group-data-[dashboard=admin]/dashboard:border-marine group-data-[dashboard=admin]/dashboard:bg-marine group-data-[dashboard=admin]/dashboard:text-white lg:flex">
        {sidebar}
      </aside>

      {/* Pas de flou d'arrière-plan ici : il enfermerait le tiroir du menu (position fixed) dans la barre. */}
      <header className="sticky top-0 z-30 border-b border-ligne bg-white print:hidden">
        <a href="#dashboard-content" className="sr-only z-40 rounded-lg bg-white px-4 py-2 font-bold focus:not-sr-only focus:absolute focus:top-2 focus:left-4">
          Aller au contenu
        </a>
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
          <MobileNav label={`Menu ${space}`}>{sidebar}</MobileNav>
          <Link href={homeHref} className="flex min-w-0 items-center gap-2 font-bold text-marine lg:hidden" aria-label={`Lapoopyy Store, ${space}`}>
            <Image src={logo} alt="" className="h-8 w-auto shrink-0" />
            <span className="hidden truncate min-[360px]:inline sm:hidden">{space}</span>
          </Link>
          {topbar}
        </div>
      </header>

      <main id="dashboard-content" tabIndex={-1} className="@container mx-auto w-full max-w-7xl scroll-mt-20 px-4 py-5 sm:px-6 sm:py-7 lg:px-8 print:max-w-none print:p-0">{children}</main>
    </div>
  );
}

/** Groupe du menu latéral, avec son intitulé en petites capitales. */
export function NavSection({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div>
      {label && <p className="mb-2 px-3 text-[11px] font-extrabold uppercase tracking-wider text-gris group-data-[dashboard=admin]/dashboard:text-white/65">{label}</p>}
      <div className="space-y-1">{children}</div>
    </div>
  );
}
