"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

export type SiteLink = { href: string; label: string };

/** Vrai si `href` est la page affichée (ou une de ses sous-pages, sauf pour l'accueil). */
export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Liens de la barre de navigation, la page affichée soulignée d'un trait jaune. */
export function SiteNavLinks({ links }: { links: SiteLink[] }) {
  // Sur les pages à paramètre (fiche d'un article), l'adresse n'est connue qu'à la requête.
  return (
    <Suspense fallback={links.map((l) => <SiteNavLink key={l.href} link={l} active={false} />)}>
      <ActiveLinks links={links} />
    </Suspense>
  );
}

function ActiveLinks({ links }: { links: SiteLink[] }) {
  const pathname = usePathname();
  return links.map((l) => <SiteNavLink key={l.href} link={l} active={isActive(pathname, l.href)} />);
}

function SiteNavLink({ link: l, active }: { link: SiteLink; active: boolean }) {
  return (
    <Link
      href={l.href}
      aria-current={active ? "page" : undefined}
      className={`relative rounded-full px-4 py-2 text-[15px] font-bold transition hover:bg-jaune-pale hover:text-encre ${
        active ? "text-encre" : "text-encre/75"
      }`}
    >
      {l.label}
      {active && <span className="absolute inset-x-4 -bottom-0.5 h-1 rounded-full bg-jaune" aria-hidden />}
    </Link>
  );
}
