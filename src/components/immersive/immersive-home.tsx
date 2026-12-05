"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

const Scene = dynamic(() => import("./scene"), { ssr: false });

// Légendes des scènes : moment d'apparition et de disparition dans le scroll (0 → 1).
const CAPTIONS = [
  { id: "facade", from: -1, to: 0.1 },
  { id: "porte", from: 0.2, to: 0.36 },
  { id: "accueil", from: 0.48, to: 0.64 },
  { id: "portants", from: 0.82, to: 2 },
] as const;

function captionOpacity(p: number, from: number, to: number) {
  const fade = 0.035;
  const a = Math.min(1, Math.max(0, (p - from) / fade));
  const b = Math.min(1, Math.max(0, (to - p) / fade));
  return Math.min(a, b);
}

export function ImmersiveHome() {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const progress = useRef(0);
  const lenisRef = useRef<Lenis | null>(null);
  const captionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const barRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(true);

  // Défilement fluide (Lenis) + suivi de la progression dans la section (ScrollTrigger).
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let lenis: Lenis | null = null;
    const raf = (time: number) => lenis?.raf(time * 1000);
    if (!reduced) {
      lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9 });
      lenisRef.current = lenis;
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);
    }
    const trigger = ScrollTrigger.create({
      trigger: sectionRef.current,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self) => {
        progress.current = self.progress;
      },
    });
    progress.current = trigger.progress;
    return () => {
      trigger.kill();
      gsap.ticker.remove(raf);
      lenis?.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Le rendu 3D s'arrête quand la scène n'est plus à l'écran (batterie, chaleur du téléphone).
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setActive(entry.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Appelé à chaque image par la caméra : légendes et barre de progression, sans re-rendu React.
  const onFrame = useCallback((p: number) => {
    for (const c of CAPTIONS) {
      const el = captionRefs.current[c.id];
      if (!el) continue;
      const o = captionOpacity(p, c.from, c.to);
      el.style.opacity = String(o);
      el.style.transform = `translateY(${(1 - o) * 24}px)`;
      el.style.visibility = o < 0.01 ? "hidden" : "visible";
    }
    if (barRef.current) barRef.current.style.transform = `scaleX(${Math.min(1, Math.max(0, p))})`;
    if (hintRef.current) hintRef.current.style.opacity = String(Math.max(0, 1 - p * 14));
  }, []);

  const skipIntro = () => {
    const section = sectionRef.current;
    if (!section) return;
    const end = section.offsetTop + section.offsetHeight - window.innerHeight;
    if (lenisRef.current) lenisRef.current.scrollTo(end, { duration: 2.4 });
    else window.scrollTo({ top: end });
  };

  return (
    <section ref={sectionRef} aria-label="Visite de la boutique" className="relative h-[760svh] bg-[#0b1d45]">
      <div ref={stageRef} className="sticky top-0 h-svh w-full overflow-hidden">
        {/* ciel affiché pendant le chargement de la 3D */}
        <div className="absolute inset-0 bg-[linear-gradient(180deg,#0b1d45_0%,#1f5aa6_55%,#ffb987_100%)]" />
        <div className="absolute inset-0">
          <Scene progress={progress} onFrame={onFrame} onReady={() => setReady(true)} active={active} />
        </div>
        {/* voile de lisibilité en bas de l'écran */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/45 via-black/10 to-transparent" />

        {/* légendes des scènes */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 px-5 pb-24 sm:px-12 sm:pb-20">
          <div className="relative mx-auto max-w-6xl">
            <Caption refCb={(el) => (captionRefs.current.facade = el)}>
              <p className="font-titre text-sm font-semibold uppercase tracking-[0.25em] text-jaune">
                Prêt-à-porter enfants · 0 à 12 ans
              </p>
              <h1 className="mt-2 font-titre text-5xl font-bold leading-[0.95] text-white drop-shadow-lg sm:text-7xl">
                Bienvenue devant
                <br />
                la boutique
              </h1>
              <p className="mt-4 max-w-md text-lg text-white/85">
                Faites défiler : la porte s&apos;ouvre et vous entrez chez Lapoopyy, comme si vous y étiez.
              </p>
            </Caption>
            <Caption refCb={(el) => (captionRefs.current.porte = el)}>
              <h2 className="font-titre text-5xl font-bold text-white drop-shadow-lg sm:text-6xl">Poussez la porte…</h2>
            </Caption>
            <Caption refCb={(el) => (captionRefs.current.accueil = el)}>
              <h2 className="font-titre text-5xl font-bold text-white drop-shadow-lg sm:text-6xl">Vous êtes chez nous</h2>
              <p className="mt-3 max-w-md text-lg text-white/85">
                Des pièces importées, souvent en un seul exemplaire : la première personne qui paie l&apos;emporte.
              </p>
            </Caption>
            <Caption refCb={(el) => (captionRefs.current.portants = el)}>
              <h2 className="font-titre text-5xl font-bold text-white drop-shadow-lg sm:text-6xl">Les portants</h2>
              <p className="mt-3 max-w-lg text-lg text-white/85">
                Chaque pièce attend sur son cintre. Bientôt, touchez-en une : elle rejoindra le mannequin sur le podium.
              </p>
              <ul className="pointer-events-auto mt-5 flex flex-wrap gap-2 font-titre font-semibold">
                <li className="rounded-full bg-jaune px-4 py-2 text-encre">Bébé 0-24 mois</li>
                <li className="rounded-full bg-rose px-4 py-2 text-encre">Filles</li>
                <li className="rounded-full bg-ciel px-4 py-2 text-encre">Garçons</li>
                <li className="rounded-full bg-vert px-4 py-2 text-encre">Chaussures et accessoires</li>
              </ul>
            </Caption>
          </div>
        </div>

        {/* indication de scroll */}
        <div ref={hintRef} className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center">
          <div className="flex flex-col items-center gap-2 text-sm font-semibold text-white/80">
            <span>Faites défiler</span>
            <span className="h-10 w-6 rounded-full border-2 border-white/70 p-1">
              <span className="block h-2 w-full animate-bounce rounded-full bg-white" />
            </span>
          </div>
        </div>

        {/* passer l'intro */}
        <button
          type="button"
          onClick={skipIntro}
          className="absolute bottom-6 right-5 rounded-full bg-encre/40 px-5 py-2.5 font-titre font-semibold text-white ring-1 ring-white/30 backdrop-blur-md transition hover:bg-encre/60 sm:right-10"
        >
          Passer l&apos;intro
        </button>

        {/* progression, aux quatre couleurs du logo */}
        <div className="absolute inset-x-0 bottom-0 h-1.5 bg-white/10">
          <div
            ref={barRef}
            className="h-full origin-left bg-[linear-gradient(90deg,#fddf60_0%,#fddf60_25%,#3eb8fd_25%,#3eb8fd_50%,#f273cb_50%,#f273cb_75%,#9bd189_75%)]"
            style={{ transform: "scaleX(0)" }}
          />
        </div>

        {/* écran de chargement */}
        <div
          className={`absolute inset-0 grid place-items-center bg-[linear-gradient(180deg,#0b1d45_0%,#1f5aa6_60%,#ffb987_100%)] transition-opacity duration-1000 ${ready ? "pointer-events-none opacity-0" : "opacity-100"}`}
          aria-hidden={ready}
        >
          <div className="flex flex-col items-center gap-5">
            <p className="font-titre text-5xl font-bold">
              <span className="text-jaune">La</span>
              <span className="text-ciel">p</span>
              <span className="text-rose">oo</span>
              <span className="text-ciel">p</span>
              <span className="text-vert">yy</span>
            </p>
            <div className="flex gap-2" aria-label="Chargement">
              {["bg-jaune", "bg-ciel", "bg-rose", "bg-vert"].map((c, i) => (
                <span key={c} className={`size-3 animate-bounce rounded-full ${c}`} style={{ animationDelay: `${i * 120}ms` }} />
              ))}
            </div>
            <p className="text-sm font-semibold text-white/80">On allume la boutique…</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Caption({ refCb, children }: { refCb: (el: HTMLDivElement | null) => void; children: ReactNode }) {
  return (
    <div ref={refCb} className="absolute inset-x-0 bottom-0 max-w-2xl" style={{ opacity: 0, visibility: "hidden" }}>
      {children}
    </div>
  );
}
