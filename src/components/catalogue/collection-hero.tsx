import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { Crown } from "lucide-react";
import type { CategorySlug } from "@/lib/catalogue";
import { AGE_BUCKETS, type AgeBucket } from "@/lib/catalogue-filters";
import bebes from "../../../public/accueil/hero-bebes.webp";
import chaussures from "../../../public/accueil/hero-chaussures-accessoires.webp";
import filles from "../../../public/accueil/hero-filles.webp";
import garcons from "../../../public/accueil/hero-garcons.webp";

export type CollectionKey = CategorySlug | "tous";

/**
 * Habillage d'une page du catalogue (maquettes « Collection ») : bandeau, couleurs des prix et des boutons.
 * Les bandeaux sont des images 3:1, l'enfant à droite et un fond uni à gauche : `bg` reprend exactement ce fond.
 * « Tous » (recherche, liste complète) n'a pas de bandeau : ce n'est pas une page du menu.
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
    crown?: string;
  } | null;
  price: string;
  button: string;
  soft: string;
  strong: string;
  ages: AgeBucket[] | null;
};

export const COLLECTIONS: Record<CollectionKey, CollectionTheme> = {
  tous: {
    title: "Nos produits",
    hero: null,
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
 * Bandeau d'une collection, à la hauteur de l'écran (sous la barre du site).
 * Grand écran : l'image sur toute la largeur, posée en bas ; si l'écran est plus haut qu'elle, le fond uni (le même
 * que le haut de l'image) continue au-dessus. Le texte est sur le fond uni, à gauche (ni voile, ni flou, ni ombre).
 * Téléphone : l'enfant en haut (l'image grandit avec l'écran), le texte dessous, sur la même couleur.
 */
export function CollectionHero({ hero: h }: { hero: NonNullable<CollectionTheme["hero"]> }) {
  return (
    <section
      aria-label={`Collection ${h.name}`}
      className={`relative flex min-h-[calc(100svh-4rem-1px)] w-full flex-col overflow-hidden sm:min-h-[calc(100svh-4.5rem-1px)] lg:block lg:h-[calc(100svh-4.5rem-1px)] lg:min-h-120 ${h.bg}`}
    >
      <div className="relative min-h-[56.25vw] grow-4 basis-[56.25vw] max-h-[75vw] lg:absolute lg:inset-x-0 lg:bottom-0 lg:h-[min(100%,33.4vw)] lg:max-h-none lg:min-h-0">
        <Image src={h.image} alt="" fill priority sizes="100vw" className="object-cover object-[85%_50%] lg:object-[100%_25%]" />
      </div>
      <span className="absolute -left-14 -top-14 hidden size-32 rounded-full bg-jaune-vif xl:block" aria-hidden />

      <div className="relative mx-auto flex w-full max-w-6xl grow flex-col justify-center px-4 pb-8 pt-5 sm:px-8 lg:h-full lg:py-10">
        <div className="lg:max-w-[44%]">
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
            Découvrir la collection
          </Link>
        </div>
      </div>
    </section>
  );
}
