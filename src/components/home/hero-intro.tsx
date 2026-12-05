"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { LapoopyyWordmark } from "@/components/lapoopyy-wordmark";
import facade from "../../../public/boutique/facade-jour.webp";

// Image de la façade (1280 × 720) : le point visé par le zoom est le milieu de la porte, à droite.
const IMG_W = 1280;
const IMG_H = 720;
const DOOR = { x: 1000, y: 400 };
const SIGN = { top: 35, centerX: 649 }; // haut de l'enseigne, milieu de l'enseigne
const NAV_H = 72; // barre de navigation posée sur l'image
const ZOOM_MS = 3800;

type Frame = { x: number; y: number; s: number };

/**
 * Cadrages de départ (façade entière, enseigne sous la barre de navigation) et d'arrivée (la porte, à droite
 * sur ordinateur, au centre sur téléphone). Transformation : translate(x, y) scale(s), origine en haut à gauche.
 */
function frames(w: number, h: number): { from: Frame; to: Frame } {
  const portrait = w / h < 1;

  let from: Frame;
  if (portrait) {
    // Enseigne entière en largeur (les murs gris des côtés sont rognés), fond flou au-dessus et en dessous.
    const s = (w / IMG_W) * 1.32;
    from = { s, x: w / 2 - SIGN.centerX * s, y: Math.max(NAV_H + 16, (h - IMG_H * s) / 2.4) };
  } else {
    // Façade entière sous la barre : l'image couvre la largeur et descend jusqu'en bas de l'écran,
    // l'enseigne juste sous la barre (sur un écran très large, le bas du gazon est rogné).
    const s = Math.max(w / IMG_W, (h - NAV_H) / IMG_H);
    const y = Math.min(NAV_H, Math.max(h - IMG_H * s, NAV_H + 8 - SIGN.top * s));
    from = { s, x: (w - IMG_W * s) / 2, y };
  }

  const s1 = portrait ? (h / IMG_H) * 1.45 : from.s * 1.45;
  const target = portrait ? { x: w * 0.5, y: h * 0.46 } : { x: w * 0.76, y: h * 0.57 };
  const to = { s: s1, x: target.x - DOOR.x * s1, y: target.y - DOOR.y * s1 };
  // À l'arrivée, l'image couvre tout l'écran : jamais de bord vide.
  to.x = Math.min(0, Math.max(w - IMG_W * s1, to.x));
  to.y = Math.min(0, Math.max(h - IMG_H * s1, to.y));
  return { from, to };
}

const transform = (f: Frame) => `translate3d(${f.x}px, ${f.y}px, 0) scale(${f.s})`;

/**
 * Ouverture de l'accueil : écran « On allume la boutique… », puis la caméra s'approche de la porte
 * et « Bienvenue chez Lapoopyy Store » apparaît. Sans animation si le visiteur a réduit les animations.
 */
export function HeroIntro({ actions }: { actions: ReactNode }) {
  const stage = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [phase, setPhase] = useState<"chargement" | "facade" | "zoom" | "fin">("chargement");

  // Place l'image sans animation (premier affichage, redimensionnement).
  const place = useCallback((which: "from" | "to") => {
    const el = layer.current;
    const box = stage.current;
    if (!el || !box) return;
    const f = frames(box.clientWidth, box.clientHeight)[which];
    el.style.transition = "none";
    el.style.transform = transform(f);
  }, []);

  useLayoutEffect(() => place("from"), [place]);

  // Image déjà en cache (chargée avant l'hydratation) ou réseau très lent : on n'attend pas indéfiniment.
  useEffect(() => {
    const img = layer.current?.querySelector("img");
    const done = () => setLoaded(true);
    if (img?.complete) {
      queueMicrotask(done);
      return;
    }
    const t = window.setTimeout(done, 7000);
    return () => window.clearTimeout(t);
  }, []);

  // Fin du chargement : l'écran « On allume la boutique… » reste au moins 1,5 s, la façade entière
  // apparaît, puis la caméra avance vers la porte.
  const mountedAt = useRef(0);
  useEffect(() => {
    mountedAt.current = performance.now();
  }, []);
  useEffect(() => {
    if (!loaded) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wait = Math.max(300, 1500 - (performance.now() - mountedAt.current));
    let t2 = 0;
    const t1 = window.setTimeout(() => {
      if (reduced) {
        place("to");
        setPhase("fin");
        return;
      }
      setPhase("facade");
      t2 = window.setTimeout(() => {
        const el = layer.current;
        const box = stage.current;
        if (!el || !box) return;
        setPhase("zoom");
        el.style.transition = `transform ${ZOOM_MS}ms cubic-bezier(0.5, 0.05, 0.2, 1)`;
        el.style.transform = transform(frames(box.clientWidth, box.clientHeight).to);
      }, 1100);
    }, wait);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [loaded, place]);

  // Pas de défilement derrière l'écran de chargement.
  useEffect(() => {
    if (phase !== "chargement") return;
    const root = document.documentElement;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = "";
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== "zoom") return;
    const t = window.setTimeout(() => setPhase("fin"), ZOOM_MS);
    return () => window.clearTimeout(t);
  }, [phase]);

  // Redimensionnement : recadrage immédiat sur l'état courant.
  useEffect(() => {
    const onResize = () => place(phase === "chargement" || phase === "facade" ? "from" : "to");
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [phase, place]);

  const showText = phase === "zoom" || phase === "fin";

  return (
    <section
      ref={stage}
      aria-label="Bienvenue chez Lapoopyy Store"
      className="relative h-svh min-h-140 overflow-hidden bg-[#3f8fdd] text-white"
    >
      {/* Fond flou : remplit l'écran autour de la façade sur téléphone. */}
      <Image src={facade} alt="" fill priority sizes="40vw" className="scale-110 object-cover blur-2xl" aria-hidden />

      <div
        ref={layer}
        className="absolute left-0 top-0 origin-top-left will-change-transform"
        style={{ width: IMG_W, height: IMG_H }}
      >
        <Image
          src={facade}
          alt="La façade de la boutique Lapoopyy Store : enseigne multicolore, vitrine et mannequins enfants, palmiers de chaque côté"
          priority
          quality={90}
          sizes="1280px"
          className="size-full select-none"
          draggable={false}
          onLoad={() => setLoaded(true)}
        />
      </div>

      {/* Voile de lisibilité du texte, qui arrive avec lui. */}
      <div
        className={`pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(15,25,45,0.15)_0%,rgba(15,25,45,0)_30%,rgba(15,25,45,0.55)_75%,rgba(15,25,45,0.8)_100%)] transition-opacity duration-1600 sm:bg-[linear-gradient(90deg,rgba(15,25,45,0.72)_0%,rgba(15,25,45,0.38)_40%,rgba(15,25,45,0)_60%)] ${
          showText ? "opacity-100 delay-1400" : "opacity-0"
        }`}
        aria-hidden
      />

      {/* Texte d'accueil */}
      <div className="absolute inset-0 flex items-end pb-14 sm:items-center sm:pb-0">
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
          <div className="max-w-2xl">
            <p
              className={`font-titre text-lg font-semibold tracking-wide text-white/90 transition duration-1000 sm:text-xl ${
                showText ? "translate-y-0 opacity-100 delay-1500" : "translate-y-4 opacity-0"
              }`}
            >
              Bienvenue chez
            </p>
            <h1
              className={`mt-1 font-titre font-bold leading-[0.95] drop-shadow-[0_6px_24px_rgba(0,0,0,0.35)] transition duration-1000 ${
                showText ? "translate-y-0 scale-100 opacity-100 delay-1900" : "translate-y-6 scale-95 opacity-0"
              }`}
            >
              <span className="sr-only">Lapoopyy Store</span>
              <span aria-hidden className="block">
                <LapoopyyWordmark className="block text-[4.1rem] sm:text-[7rem]" />
                <span className="mt-1 flex items-center gap-3 pl-1 text-[2.1rem] text-white sm:gap-4 sm:text-[3.25rem]">
                  <span className="h-1.5 w-7 rounded-full bg-rose sm:w-10" />
                  Store
                  <span className="h-1.5 w-7 rounded-full bg-rose sm:w-10" />
                </span>
              </span>
            </h1>
            <p
              className={`mt-4 max-w-md text-lg font-semibold text-white/90 transition duration-1000 sm:text-xl ${
                showText ? "translate-y-0 opacity-100 delay-2500" : "translate-y-4 opacity-0"
              }`}
            >
              Le prêt-à-porter des enfants de 0 à 12 ans. Des pièces importées, souvent uniques.
            </p>
            <div
              className={`mt-7 flex flex-wrap gap-3 transition duration-1000 ${
                showText ? "translate-y-0 opacity-100 delay-3000" : "pointer-events-none translate-y-4 opacity-0"
              }`}
            >
              {actions}
            </div>
          </div>
        </div>
      </div>

      {/* Invitation à descendre */}
      <Link
        href="#nouveautes"
        className={`absolute bottom-5 right-5 hidden items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm font-bold text-white ring-1 ring-white/40 backdrop-blur-md transition duration-1000 hover:bg-white/25 sm:flex ${
          phase === "fin" ? "opacity-100" : "opacity-0"
        }`}
      >
        Découvrir
        <span className="block size-2 animate-bounce rounded-full bg-jaune" aria-hidden />
      </Link>

      {/* Écran de chargement */}
      <div
        className={`fixed inset-0 z-60 grid place-items-center bg-[linear-gradient(180deg,#0b1d45_0%,#1f5aa6_60%,#ffb987_100%)] transition-opacity duration-700 ${
          phase === "chargement" ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        aria-hidden={phase !== "chargement"}
      >
        <div className="flex flex-col items-center gap-5" role="status">
          <p className="font-titre text-5xl font-bold">
            <span className="text-jaune">La</span>
            <span className="text-ciel">p</span>
            <span className="text-rose">oo</span>
            <span className="text-ciel">p</span>
            <span className="text-vert">yy</span>
          </p>
          <div className="flex gap-2">
            {["bg-jaune", "bg-ciel", "bg-rose", "bg-vert"].map((c, i) => (
              <span key={c} className={`size-3 animate-bounce rounded-full ${c}`} style={{ animationDelay: `${i * 120}ms` }} />
            ))}
          </div>
          <p className="text-sm font-semibold text-white/80">On allume la boutique…</p>
        </div>
      </div>
    </section>
  );
}
