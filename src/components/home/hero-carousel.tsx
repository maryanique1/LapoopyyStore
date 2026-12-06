"use client";

import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import accessoires from "../../../public/accueil/hero-accessoires.webp";
import enfants from "../../../public/accueil/hero-enfants.webp";
import facade from "../../../public/accueil/hero-accueil-facade.webp";
import piecesUniques from "../../../public/accueil/hero-pieces-uniques.webp";

type Slide = {
  id: string;
  eyebrow: string;
  title: ReactNode;
  text: string;
  cta: { href: string; label: string };
  image: StaticImageData;
  /** Cadrage : sur téléphone (image 16:9 au-dessus du texte), puis en bandeau large. */
  position: string;
};

const SLIDES: Slide[] = [
  {
    id: "boutique",
    eyebrow: "Mode enfant",
    title: (
      <>
        Bienvenue chez <br className="hidden lg:inline" />
        Lapoopyy Store
      </>
    ),
    text: "Vêtements, chaussures et accessoires de qualité, de 0 à 12 ans.",
    cta: { href: "/catalogue", label: "Découvrir nos produits" },
    image: facade,
    position: "",
  },
  {
    id: "enfants",
    eyebrow: "Filles et garçons",
    title: (
      <>
        Ils grandissent, <span className="text-jaune-vif lg:block">leur style aussi</span>
      </>
    ),
    text: "Robes, sweats, jeans : des articles importés, pièces uniques.",
    cta: { href: "/#nouveautes", label: "Voir les nouveautés" },
    image: enfants,
    position: "object-[72%_50%] lg:object-[50%_18%]",
  },
  {
    id: "accessoires",
    eyebrow: "Chaussures & accessoires",
    title: (
      <>
        Le détail qui <span className="text-jaune-vif lg:block">change tout</span>
      </>
    ),
    text: "Baskets, ballerines, sacs et chapeaux pour compléter chaque tenue.",
    cta: { href: "/catalogue?categorie=chaussures-accessoires", label: "Voir les chaussures" },
    image: accessoires,
    position: "object-[96%_50%] lg:object-[50%_62%]",
  },
  {
    id: "pieces-uniques",
    eyebrow: "Pièces uniques",
    title: (
      <>
        Un coup de cœur <span className="text-jaune-vif lg:block">déjà vendu ?</span>
      </>
    ),
    text: "La plupart de nos articles sont des pièces uniques. Demandez-le-nous : nous pouvons le commander pour vous au prochain arrivage.",
    cta: { href: "/contact", label: "Demander un article" },
    image: piecesUniques,
    // Vraies pièces de la boutique en mosaïque, à droite : entière sur téléphone, à droite du texte sur grand écran.
    position: "object-right lg:object-[70%_50%]",
  },
];

const DELAY = 6500;
const REDUCED = "(prefers-reduced-motion: reduce)";

function subscribeReduced(onChange: () => void) {
  const m = window.matchMedia(REDUCED);
  m.addEventListener("change", onChange);
  return () => m.removeEventListener("change", onChange);
}

/**
 * Bandeau de l'accueil : quatre images qui défilent. Sur grand écran, l'image en fond sur toute la largeur et le
 * texte par-dessus, à gauche (ni voile, ni flou, ni ombre) ; sur téléphone, le texte sous l'image.
 * Défilement automatique, suspendu au survol et au clavier ; jamais si l'appareil demande moins d'animations.
 */
export function HeroCarousel() {
  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false);
  const reduced = useSyncExternalStore(subscribeReduced, () => window.matchMedia(REDUCED).matches, () => false);
  const touchX = useRef<number | null>(null);
  const running = !reduced;

  useEffect(() => {
    if (!running || held) return;
    const t = setTimeout(() => setIndex((i) => (i + 1) % SLIDES.length), DELAY);
    return () => clearTimeout(t);
  }, [index, running, held]);

  const go = (i: number) => setIndex((i + SLIDES.length) % SLIDES.length);

  return (
    <section
      aria-roledescription="carrousel"
      aria-label="À la une"
      className="relative flex min-h-[calc(100svh-4rem-1px-var(--banner-h,0px))] w-full flex-col overflow-hidden bg-marine sm:min-h-[calc(100svh-4.5rem-1px-var(--banner-h,0px))] lg:block lg:h-[calc(100svh-4.5rem-1px-var(--banner-h,0px))] lg:min-h-120"
      onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setHeld(false)}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (Math.abs(dx) > 50) go(index + (dx < 0 ? 1 : -1));
      }}
    >
      <h1 className="sr-only">Lapoopyy Store : vêtements, chaussures et accessoires pour enfants de 0 à 12 ans</h1>

      {/* Images : sur grand écran, en fond sur toute la largeur, le texte par-dessus. Sur téléphone, l'image grandit
          avec l'écran (jusqu'aux trois quarts de la largeur) et le texte prend le reste. */}
      <div className="relative min-h-[56.25vw] grow-4 basis-[56.25vw] max-h-[75vw] overflow-hidden lg:absolute lg:inset-0 lg:max-h-none lg:min-h-0">
        {SLIDES.map((s, i) => (
          <div key={s.id} className={`absolute inset-0 transition-opacity duration-700 ${i === index ? "opacity-100" : "opacity-0"}`} aria-hidden>
            {s.id === "boutique" ? (
              // La façade (3:1) est posée en bas ; sur un écran plus haut qu'elle, le ciel (couleur du haut de l'image) continue au-dessus.
              <div className="absolute inset-0 bg-[#0a77fe]">
                <div className="absolute inset-0 lg:inset-x-0 lg:top-auto lg:bottom-0 lg:h-[min(100%,33.4vw)]">
                  <Image
                    src={s.image}
                    alt=""
                    fill
                    loading="eager"
                    fetchPriority="high"
                    data-facade=""
                    sizes="100vw"
                    className="origin-[49%_59%] animate-recul object-cover object-[92%_50%] lg:origin-[68%_59%] lg:object-right"
                  />
                </div>
              </div>
            ) : (
              <Image src={s.image} alt="" fill sizes="100vw" className={`object-cover ${s.position}`} />
            )}
          </div>
        ))}
      </div>
      {/* Entre 1024 et 1280 px, le texte commence trop près du bord : pas de rond jaune. */}
      <span className="absolute -left-12 -top-12 size-28 rounded-full bg-jaune-vif lg:hidden xl:-left-16 xl:-top-16 xl:block xl:size-40" aria-hidden />

      {/* Textes : tous occupent la même case (pas de saut de hauteur d'une image à l'autre). */}
      <div className="relative flex grow flex-col lg:absolute lg:inset-0">
        <div className="mx-auto grid w-full max-w-6xl grow content-center gap-6 px-4 pb-8 pt-6 sm:px-8 lg:h-full lg:gap-7 lg:py-10">
          <div className="grid">
            {SLIDES.map((s, i) => (
              <div
                key={s.id}
                role="group"
                aria-roledescription="diapositive"
                aria-label={`${i + 1} sur ${SLIDES.length}`}
                inert={i !== index}
                className={`[grid-area:1/1] transition duration-500 ${i === index ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0"}`}
              >
                <p className="font-titre text-sm font-semibold uppercase tracking-[0.25em] text-white/90">{s.eyebrow}</p>
                <h2 className="mt-3 max-w-lg font-titre text-[2.1rem] font-bold leading-[1.05] text-white sm:text-5xl lg:max-w-md lg:text-[2.9rem] xl:text-[3.5rem]">
                  {s.title}
                </h2>
                <p className="mt-4 max-w-md text-white/85 lg:max-w-sm lg:text-[17px]">{s.text}</p>
                <Link
                  href={s.cta.href}
                  className="mt-6 inline-flex items-center gap-2 rounded-full bg-jaune-vif px-6 py-3.5 font-extrabold text-marine shadow-lg shadow-black/20 transition hover:brightness-105"
                >
                  {s.cta.label}
                </Link>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-1">
            {SLIDES.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => go(i)}
                aria-label={`Afficher l'image ${i + 1}`}
                aria-current={i === index ? "true" : undefined}
                className="grid size-7 place-items-center rounded-full"
              >
                <span className={`block size-3 rounded-full transition ${i === index ? "bg-rose-vif" : "bg-white/75 hover:bg-white"}`} />
              </button>
            ))}
          </div>
        </div>
      </div>

      <span className="absolute -bottom-14 -right-14 size-28 rounded-full bg-rose-vif lg:-bottom-16 lg:-right-16 lg:size-36" aria-hidden />
    </section>
  );
}
