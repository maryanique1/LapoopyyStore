import type { StaticImageData } from "next/image";
import Link from "next/link";
import { Crown } from "lucide-react";
import type { Category, CategorySlug } from "@/lib/catalogue";
import { AGE_BUCKETS, type AgeBucket } from "@/lib/catalogue-filters";
import { ScreenHero } from "@/components/screen-hero";
import bebes from "../../../public/accueil/hero-bebes.webp";
import chaussures from "../../../public/accueil/hero-chaussures-accessoires.webp";
import filles from "../../../public/accueil/hero-filles.webp";
import garcons from "../../../public/accueil/hero-garcons.webp";
import produits from "../../../public/accueil/hero-produits.webp";

export type CollectionKey = CategorySlug | "tous";

/**
 * Habillage d'une page du catalogue (maquettes « Collection ») : bandeau, couleurs des prix et des boutons.
 * Les bandeaux sont des images 3:1, l'enfant à droite et un fond uni à gauche : `bg` reprend exactement ce fond.
 * « Tous » (la liste complète) a le sien : les quatre catégories en mosaïque. Une recherche n'en a pas (voir la page).
 */
export type CollectionTheme = {
  title: string;
  hero: {
    image: StaticImageData;
    bg: string;
    lead: string;
    name: string;
    text: string;
    leadColor: string;
    nameColor: string;
    textColor: string;
    cta: string;
    /** Texte du bouton ; « Découvrir la collection » par défaut. */
    ctaLabel?: string;
    crown?: string;
  } | null;
  price: string;
  button: string;
  soft: string;
  strong: string;
  ages: AgeBucket[] | null;
};

const COLLECTIONS: Record<CollectionKey, CollectionTheme> = {
  tous: {
    title: "Nos produits",
    hero: {
      image: produits,
      bg: "bg-[#fff7d6]",
      lead: "Toute la boutique",
      name: "Nos produits",
      text: "Bébés, filles, garçons, chaussures et accessoires, de 0 à 12 ans.",
      leadColor: "text-marine",
      nameColor: "text-[#e0177f]",
      textColor: "text-marine/80",
      cta: "bg-jaune-vif text-marine",
      ctaLabel: "Voir les articles",
    },
    price: "text-marine",
    button: "bg-jaune-vif text-marine",
    soft: "bg-jaune-pale",
    strong: "text-marine",
    ages: AGE_BUCKETS.tous,
  },
  bebes: {
    title: "Bébés — 0 à 2 ans",
    hero: {
      image: bebes,
      bg: "bg-[#f6e6d7]",
      lead: "Collection",
      name: "Bébés",
      text: "Des tenues adorables pour les tout-petits.",
      leadColor: "text-marine",
      nameColor: "text-[#e0a400]",
      textColor: "text-marine/80",
      cta: "bg-jaune-vif text-marine",
    },
    price: "text-[#e0177f]",
    button: "bg-jaune-vif text-marine",
    soft: "bg-jaune-pale",
    strong: "text-[#e0177f]",
    ages: AGE_BUCKETS.bebes,
  },
  filles: {
    title: "Filles — 2 à 12 ans",
    hero: {
      image: filles,
      bg: "bg-[#fcdfeb]",
      lead: "Collection",
      name: "Filles",
      text: "Des looks tendance pour toutes les petites filles.",
      leadColor: "text-marine",
      nameColor: "text-[#e0177f] italic",
      textColor: "text-marine/80",
      cta: "bg-[#e0177f] text-white",
      crown: "text-[#e0177f]",
    },
    price: "text-[#e0177f]",
    button: "bg-[#e0177f] text-white",
    soft: "bg-rose-pale",
    strong: "text-[#e0177f]",
    ages: AGE_BUCKETS.enfants,
  },
  garcons: {
    title: "Garçons — 2 à 12 ans",
    hero: {
      image: garcons,
      bg: "bg-[#1896ed]",
      lead: "Collection",
      name: "Garçons",
      text: "Des tenues stylées pour tous les garçons.",
      leadColor: "text-white",
      nameColor: "text-jaune-vif",
      textColor: "text-white",
      cta: "bg-jaune-vif text-marine",
      crown: "text-jaune-vif",
    },
    price: "text-marine",
    button: "bg-jaune-vif text-marine",
    soft: "bg-ciel-pale",
    strong: "text-ciel-fonce",
    ages: AGE_BUCKETS.enfants,
  },
  "chaussures-accessoires": {
    title: "Chaussures & accessoires",
    hero: {
      image: chaussures,
      bg: "bg-[#dbf3dd]",
      lead: "Collection",
      name: "Chaussures & accessoires",
      text: "Baskets, ballerines, sacs et chapeaux pour compléter chaque tenue.",
      leadColor: "text-marine",
      nameColor: "text-vert-fonce",
      textColor: "text-marine/80",
      cta: "bg-jaune-vif text-marine",
    },
    price: "text-marine",
    button: "bg-jaune-vif text-marine",
    soft: "bg-vert-pale",
    strong: "text-vert-fonce",
    ages: null,
  },
};

/**
 * L'habillage d'une page du catalogue : celui de la catégorie (par son adresse), avec son nom et sa tranche d'âge
 * tels que réglés dans « Paramètres boutique » ; « Nos produits » sans catégorie. Une catégorie sans habillage prévu
 * prend celui de « Nos produits », à son nom.
 */
export function collectionTheme(category: Category | null): CollectionTheme {
  if (!category) return COLLECTIONS.tous;
  // « 0 – 2 ans » → « Bébés — 0 à 2 ans ».
  const title = category.ages ? `${category.label} — ${category.ages.replace(/\s*[–-]\s*/, " à ")}` : category.label;
  const own = COLLECTIONS[category.slug as CategorySlug] as CollectionTheme | undefined;
  if (own) return { ...own, title, hero: own.hero && { ...own.hero, name: category.label } };
  const base = COLLECTIONS.tous;
  return {
    ...base,
    title,
    hero: base.hero && {
      ...base.hero,
      lead: "Collection",
      name: category.label,
      text: category.ages ? `Nos articles pour les ${category.ages}.` : `Tous nos articles : ${category.label}.`,
      ctaLabel: undefined,
    },
  };
}

/** Bandeau d'une collection, à la hauteur de l'écran : l'enfant à droite, le texte sur le fond uni à gauche. */
export function CollectionHero({ hero: h }: { hero: NonNullable<CollectionTheme["hero"]> }) {
  return (
    <ScreenHero image={h.image} bg={h.bg} label={h.lead === "Collection" ? `Collection ${h.name}` : h.name}>
      {h.crown && <Crown className={`mb-1 hidden size-12 -rotate-6 lg:block ${h.crown}`} strokeWidth={1.75} aria-hidden />}
      <p className="font-titre font-bold leading-[0.95]">
        <span className={`block text-[2rem] sm:text-5xl ${h.leadColor}`}>{h.lead}</span>
        <span className={`block text-[2.5rem] sm:text-6xl ${h.name.length > 12 ? "lg:text-[3.2rem]" : "lg:text-[4.2rem]"} ${h.nameColor}`}>{h.name}</span>
      </p>
      <p className={`mt-4 max-w-sm text-lg font-semibold leading-snug ${h.textColor}`}>{h.text}</p>
      <Link
        href="#articles"
        className={`mt-6 inline-flex items-center gap-2 rounded-full px-7 py-3.5 font-extrabold shadow-lg shadow-black/10 transition hover:brightness-105 ${h.cta}`}
      >
        {h.ctaLabel ?? "Découvrir la collection"}
      </Link>
    </ScreenHero>
  );
}
