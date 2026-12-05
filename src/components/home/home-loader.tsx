"use client";

import { useEffect, useState } from "react";
import { StoreWordmark } from "@/components/lapoopyy-wordmark";

/** L'écran ne se montre qu'à l'arrivée sur le site : revenir sur l'accueil sans recharger la page ne le rejoue pas. */
let alreadyShown = false;

const MIN_MS = 1500; // temps minimal à l'écran, compté depuis l'ouverture de la page
const MAX_MS = 7000; // réseau très lent : on n'attend pas la façade indéfiniment
const FADE_MS = 700;

/**
 * Écran « On allume la boutique… » avant l'accueil. Il reste jusqu'à ce que la façade du bandeau et les polices
 * soient chargées (au moins 1,5 s), puis s'efface ; la façade commence alors seulement à reculer depuis la porte.
 * Tant qu'il est affiché, la page ne défile pas, et le recul attend (attribut data-chargement, voir globals.css).
 * Si le JavaScript ne se charge pas, il s'efface de lui-même au bout de 8 s (animate-secours).
 */
export function HomeLoader() {
  const [phase, setPhase] = useState<"chargement" | "sortie" | "fini">(() => (alreadyShown ? "fini" : "chargement"));

  // Pas de défilement derrière l'écran ; la place de la barre de défilement est gardée (rien ne bouge à la sortie).
  useEffect(() => {
    if (phase !== "chargement") return;
    const root = document.documentElement;
    root.style.overflow = "hidden";
    root.style.scrollbarGutter = "stable";
    return () => {
      root.style.overflow = "";
      root.style.scrollbarGutter = "";
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== "chargement") return;
    alreadyShown = true;

    let cancelled = false;
    let timer = 0;
    const facade = document.querySelector<HTMLImageElement>("img[data-facade]");
    const image =
      facade && !facade.complete
        ? new Promise((resolve) => {
            facade.addEventListener("load", resolve, { once: true });
            facade.addEventListener("error", resolve, { once: true });
          })
        : null;
    const deadline = new Promise((resolve) => setTimeout(resolve, Math.max(0, MAX_MS - performance.now())));

    Promise.race([Promise.all([image, document.fonts.ready]), deadline]).then(() => {
      if (cancelled) return;
      timer = window.setTimeout(() => setPhase("sortie"), Math.max(0, MIN_MS - performance.now()));
    });
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== "sortie") return;
    const t = window.setTimeout(() => setPhase("fini"), FADE_MS);
    return () => window.clearTimeout(t);
  }, [phase]);

  if (phase === "fini") return null;

  const loading = phase === "chargement";
  return (
    <div
      data-chargement={loading ? "" : undefined}
      aria-hidden={!loading}
      className={`fixed inset-0 z-60 grid animate-secours place-items-center bg-[linear-gradient(180deg,#0b1d45_0%,#1f5aa6_60%,#ffb987_100%)] text-white transition-opacity duration-700 ${
        loading ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      <div className="flex flex-col items-center gap-5" role="status">
        <StoreWordmark light className="text-[1.75rem]" />
        <div className="flex gap-2" aria-hidden>
          {["bg-jaune-vif", "bg-ciel-vif", "bg-rose-vif", "bg-vert-vif"].map((c, i) => (
            <span key={c} className={`size-3 animate-bounce rounded-full ${c}`} style={{ animationDelay: `${i * 120}ms` }} />
          ))}
        </div>
        <p className="text-sm font-semibold text-white/80">On allume la boutique…</p>
      </div>
    </div>
  );
}
