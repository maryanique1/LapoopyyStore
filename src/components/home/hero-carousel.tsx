"use client";

import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import accessoires from "../../../public/accueil/hero-accessoires.webp";
import enfants from "../../../public/accueil/hero-enfants.webp";
import facade from "../../../public/boutique/facade-jour.webp";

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
    position: "object-[72%_50%] lg:object-[88%_50%]",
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
    position: "object-[96%_50%] lg:object-[100%_50%]",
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
 * Bandeau de l'accueil : trois images qui défilent. Le texte est sur un aplat net, jamais sur la photo (ni voile,
 * ni flou, ni ombre) : à gauche sur grand écran, la photo entière à droite ; sur téléphone, sous l'image.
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
      className="relative w-full overflow-hidden bg-marine lg:aspect-[2.8/1] lg:max-h-160 lg:min-h-92"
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

      {/* Images : sur grand écran, elles commencent après la colonne de texte (28rem) alignée sur le contenu du site. */}
      <div className="relative aspect-video overflow-hidden lg:absolute lg:inset-y-0 lg:left-[calc(max(2rem,(100%-72rem)/2+2rem)+30.5rem)] lg:right-0 lg:aspect-auto lg:rounded-l-[2.5rem]">
        {SLIDES.map((s, i) => (
          <div key={s.id} className={`absolute inset-0 transition-opacity duration-700 ${i === index ? "opacity-100" : "opacity-0"}`} aria-hidden>
            {s.id === "boutique" ? (
              <Image
                src={s.image}
                alt=""
                fill
                loading="eager"
                fetchPriority="high"
                data-facade=""
                sizes="(min-width: 1024px) 60vw, 100vw"
                className="origin-[45%_58%] animate-recul object-cover"
              />
            ) : (
              <Image src={s.image} alt="" fill sizes="(min-width: 1024px) 60vw, 100vw" className={`object-cover ${s.position}`} />
            )}
          </div>
        ))}
      </div>
      {/* Entre 1024 et 1280 px, le texte commence trop près du bord : pas de rond jaune. */}
      <span className="absolute -left-12 -top-12 size-28 rounded-full bg-jaune-vif lg:hidden xl:-left-16 xl:-top-16 xl:block xl:size-40" aria-hidden />

      {/* Textes : les trois occupent la même case (pas de saut de hauteur d'une image à l'autre). */}
      <div className="relative lg:absolute lg:inset-0">
        <div className="mx-auto grid h-full max-w-6xl content-center gap-6 px-4 pb-8 pt-6 sm:px-8 lg:gap-7 lg:py-10">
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
