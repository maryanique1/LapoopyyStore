"use client";

import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";

export type SiteLink = { href: string; label: string };
export type MenuCategory = { slug: string; label: string; ages: string | null; image: StaticImageData };

/** Vrai si `href` est la page affichée (ou une de ses sous-pages, sauf pour l'accueil). */
export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Liens de la barre, comme sur la maquette de la boutique : en bleu nuit, la page affichée en gras et soulignée de rose.
 * « Nos produits » ouvre le menu des catégories ; ouvert, c'est lui qui passe en gras et souligné, chevron vers le haut.
 */
export function SiteNavLinks(props: { links: SiteLink[]; categories: MenuCategory[] }) {
  // Sur les pages à paramètre (fiche d'un article), l'adresse n'est connue qu'à la requête.
  return (
    <Suspense fallback={<Links {...props} pathname={null} />}>
      <ActiveLinks {...props} />
    </Suspense>
  );
}

function ActiveLinks(props: { links: SiteLink[]; categories: MenuCategory[] }) {
  const pathname = usePathname();
  return <Links {...props} pathname={pathname} />;
}

const ITEM = "group relative inline-flex items-center rounded-lg px-[0.53em] py-2 text-marine";

function Links({ links, categories, pathname }: { links: SiteLink[]; categories: MenuCategory[]; pathname: string | null }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);

  // Menu refermé après chaque changement de page.
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setMenuOpen(false);
  }

  return links.map((l) => {
    const current = pathname !== null && isActive(pathname, l.href);
    return l.href === "/catalogue" ? (
      <ProductsMenu
        key={l.href}
        label={l.label}
        categories={categories}
        strong={current || menuOpen}
        open={menuOpen}
        onOpenChange={setMenuOpen}
      />
    ) : (
      <Link key={l.href} href={l.href} aria-current={current ? "page" : undefined} className={ITEM}>
        <ItemLabel label={l.label} strong={current && !menuOpen} />
      </Link>
    );
  });
}

/**
 * Le texte d'un lien : sa largeur en gras est réservée (rien ne bouge quand il passe en gras), puis le trait rose
 * sous le texte (et le chevron), arrondi, qui marque la page affichée ou paraît au survol.
 */
function ItemLabel({ label, strong, chevron = null }: { label: string; strong: boolean; chevron?: ReactNode }) {
  return (
    <span className="relative inline-flex items-baseline gap-[0.2em] leading-none">
      <span
        data-label={label}
        className={`inline-flex flex-col items-center after:invisible after:h-0 after:overflow-hidden after:font-bold after:content-[attr(data-label)] ${
          strong ? "font-bold" : "font-normal"
        }`}
      >
        {label}
      </span>
      {chevron}
      <span
        className={`absolute inset-x-0 top-[calc(100%+0.47em)] h-[0.27em] origin-left rounded-full bg-rose-vif transition-transform duration-200 ${
          strong ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
        }`}
        aria-hidden
      />
    </span>
  );
}

/** Chevron fin, posé sur la ligne du texte : vers le bas menu fermé, vers le haut menu ouvert. */
function Chevron({ up }: { up: boolean }) {
  return (
    <svg
      viewBox="0 0 10 6"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`h-[0.545em] w-[0.91em] shrink-0 translate-y-[0.09em] transition-transform duration-200 ${up ? "" : "rotate-180"}`}
      aria-hidden
    >
      <path d="M1 5 5 1l4 4" />
    </svg>
  );
}

/** « Nos produits » : tout le catalogue, puis les quatre catégories avec leur photo. */
function ProductsMenu({
  label,
  categories,
  strong,
  open,
  onOpenChange,
}: {
  label: string;
  categories: MenuCategory[];
  strong: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) onOpenChange(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onOpenChange]);

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  // À la souris, le menu s'ouvre au survol ; au doigt et au clavier, au clic.
  const onEnter = (e: ReactPointerEvent) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(closeTimer.current);
    onOpenChange(true);
  };
  const onLeave = (e: ReactPointerEvent) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => onOpenChange(false), 160);
  };

  return (
    <div ref={root} className="relative" onPointerEnter={onEnter} onPointerLeave={onLeave}>
      <button type="button" onClick={() => onOpenChange(!open)} aria-expanded={open} aria-controls="menu-produits" className={ITEM}>
        <ItemLabel label={label} strong={strong} chevron={<Chevron up={open} />} />
      </button>
      <div id="menu-produits" hidden={!open} className="absolute left-0 top-full z-50 pt-3 text-base">
        <div className="w-80 rounded-3xl bg-white p-2 shadow-xl shadow-black/10 ring-1 ring-ligne">
          <Link
            href="/catalogue"
            onClick={() => onOpenChange(false)}
            className="flex items-center justify-between rounded-2xl px-3 py-3 font-titre text-lg font-semibold text-marine transition hover:bg-creme"
          >
            Tous nos produits
            <ArrowRight className="size-5 text-rose-vif" aria-hidden />
          </Link>
          <ul className="mt-1 space-y-0.5 border-t border-ligne pt-2">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/catalogue?categorie=${c.slug}`}
                  onClick={() => onOpenChange(false)}
                  className="flex items-center gap-3 rounded-2xl p-2 transition hover:bg-creme"
                >
                  <Image src={c.image} alt="" sizes="48px" className="size-12 shrink-0 rounded-xl object-cover" />
                  <span className="min-w-0">
                    <span className="block font-bold text-marine">{c.label}</span>
                    {c.ages && <span className="block text-sm text-gris">{c.ages}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
