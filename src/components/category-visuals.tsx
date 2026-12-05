import type { StaticImageData } from "next/image";
import type { ComponentType, SVGProps } from "react";
import { Baby, Shirt } from "lucide-react";
import { CATEGORIES, type CategorySlug } from "@/lib/catalogue";
import bebes from "../../public/accueil/cat-bebes.webp";
import chaussures from "../../public/accueil/cat-chaussures.webp";
import filles from "../../public/accueil/cat-filles.webp";
import garcons from "../../public/accueil/cat-garcons.webp";

// Habillage des catégories (maquette de l'accueil) : photo sur fond pastel, pastille colorée, icône.

type Icon = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

/** Robe, au trait (même dessin que les icônes lucide). */
export function DressIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M9 2.5c.6 1.6 1.6 2.4 3 2.4s2.4-.8 3-2.4" />
      <path d="M9 2.5 8.2 7l1.8 1.3L5.5 20.5h13L14 8.3 15.8 7 15 2.5" />
      <path d="M10 8.3h4" />
    </svg>
  );
}

/** Basket, au trait. */
export function SneakerIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M2.5 7.5v9h19c0-2.2-1.5-3.6-3.6-4.1L13.5 11 11 8.6l-3.2 1L6.2 7.5z" />
      <path d="M2.5 16.5v2h19v-2" />
      <path d="m9.6 10.2.9 1.4M12 9.8l.9 1.4" />
    </svg>
  );
}

export const CATEGORY_VISUALS: Record<CategorySlug, { image: StaticImageData; pill: string; icon: Icon; dot: string }> = {
  bebes: { image: bebes, pill: "bg-[#fdd74c]", icon: Baby, dot: "bg-jaune-vif" },
  filles: { image: filles, pill: "bg-[#fc5dae]", icon: DressIcon, dot: "bg-rose-vif" },
  garcons: { image: garcons, pill: "bg-[#3baafc]", icon: Shirt, dot: "bg-ciel-vif" },
  "chaussures-accessoires": { image: chaussures, pill: "bg-[#6ec831]", icon: SneakerIcon, dot: "bg-vert-vif" },
};

/** Les catégories avec leur habillage, dans l'ordre du site. */
export const CATEGORY_ITEMS = CATEGORIES.map((c) => ({ ...c, ...CATEGORY_VISUALS[c.slug] }));
