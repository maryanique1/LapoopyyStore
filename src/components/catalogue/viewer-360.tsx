"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Hand, Pause, Play, RotateCw } from "lucide-react";
import { STAGE_PICTURE } from "./stage";

/**
 * Le mannequin qui tourne : une suite de photos prises autour de lui. On le fait pivoter en glissant
 * (doigt ou souris), avec les flèches du clavier ou le curseur. Au chargement, il fait un tour
 * complet tout seul pour montrer qu'il bouge, puis s'arrête (bouton lecture pour relancer).
 * `stage` : la scène du site (fond et podium) ; sans elle, un simple fond clair (aperçu du back-office).
 */
export function Viewer360({
  frames,
  alt,
  className = "",
  stage,
}: {
  frames: string[];
  alt: string;
  className?: string;
  stage?: { backdrop: string; decor: ReactNode };
}) {
  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [touched, setTouched] = useState(false);
  const drag = useRef<{ x: number; start: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const n = frames.length;

  // Préchargement de toutes les vues, pour une rotation fluide.
  useEffect(() => {
    let count = 0;
    const imgs = frames.map((src) => {
      const img = new Image();
      img.onload = img.onerror = () => setLoaded(++count);
      img.src = src;
      return img;
    });
    return () => imgs.forEach((img) => (img.onload = img.onerror = null));
  }, [frames]);

  // Un tour complet une fois tout chargé, sauf si le visiteur a réduit les animations.
  const ready = loaded >= n;
  useEffect(() => {
    if (!ready || touched) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setTimeout(() => setPlaying(true), 0);
    return () => window.clearTimeout(t);
  }, [ready, touched]);

  useEffect(() => {
    if (!playing) return;
    const step = Math.max(40, Math.round(3200 / n));
    let i = 0;
    const timer = window.setInterval(() => {
      i++;
      setIndex((x) => (x + 1) % n);
      if (!touched && i >= n) {
        setPlaying(false);
        setTouched(true);
      }
    }, step);
    return () => window.clearInterval(timer);
  }, [playing, n, touched]);

  const stopAuto = () => {
    setPlaying(false);
    setTouched(true);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    stopAuto();
    drag.current = { x: e.clientX, start: index };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current || !box.current) return;
    // Glisser sur toute la largeur = un tour complet.
    const perFrame = box.current.clientWidth / n;
    const delta = Math.round((drag.current.x - e.clientX) / perFrame);
    setIndex((((drag.current.start + delta) % n) + n) % n);
  };
  const onPointerUp = () => {
    drag.current = null;
  };

  return (
    <div className={className}>
      <div
        ref={box}
        className={`relative isolate aspect-square cursor-grab touch-pan-y select-none overflow-hidden active:cursor-grabbing ${
          stage ? `rounded-[2rem] ${stage.backdrop}` : "rounded-3xl bg-[radial-gradient(circle_at_50%_40%,#ffffff_0%,#e4f5ff_70%)]"
        }`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {stage?.decor}
        <div className={stage ? STAGE_PICTURE : "absolute inset-0"}>
          {frames.map((src, i) => (
            // Toutes les vues sont posées l'une sur l'autre : changer de vue ne recharge rien.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={src}
              src={src}
              alt={i === 0 ? alt : ""}
              aria-hidden={i === 0 ? undefined : true}
              draggable={false}
              loading={i === 0 ? "eager" : "lazy"}
              className={`absolute inset-0 size-full object-contain mix-blend-multiply ${stage ? "object-bottom" : ""} ${
                i === index ? "opacity-100" : "opacity-0"
              }`}
            />
          ))}
        </div>
        {!ready && (
          <div className="absolute inset-x-6 bottom-5 h-1.5 overflow-hidden rounded-full bg-white/80" aria-hidden>
            <div className="h-full rounded-full bg-ciel transition-[width]" style={{ width: `${Math.round((loaded / n) * 100)}%` }} />
          </div>
        )}
        <span className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 font-titre text-sm font-bold text-ciel-fonce shadow-sm">
          <RotateCw className="size-4" aria-hidden />
          360°
        </span>
        {ready && !touched && (
          <span className="pointer-events-none absolute bottom-4 left-1/2 inline-flex -translate-x-1/2 items-center gap-2 rounded-full bg-encre/80 px-4 py-2 text-sm font-bold text-white">
            <Hand className="size-4" aria-hidden />
            Glissez pour tourner
          </span>
        )}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            setTouched(true);
            setPlaying((p) => !p);
          }}
          className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-encre ring-1 ring-ligne transition hover:bg-ciel-pale"
        >
          {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
          <span className="sr-only">{playing ? "Arrêter la rotation" : "Faire tourner le mannequin"}</span>
        </button>
        <input
          type="range"
          min={0}
          max={n - 1}
          value={index}
          onChange={(e) => {
            stopAuto();
            setIndex(Number(e.target.value));
          }}
          aria-label="Tourner le mannequin"
          aria-valuetext={`${Math.round((index / n) * 360)} degrés`}
          className="h-2 w-full cursor-pointer accent-ciel"
        />
      </div>
    </div>
  );
}
