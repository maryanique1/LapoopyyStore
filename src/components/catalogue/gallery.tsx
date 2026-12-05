"use client";

import { useState } from "react";
import { RotateCw, Shirt } from "lucide-react";
import type { Audience } from "@/lib/catalogue";
import { Podium, STAGE_BACKDROP, STAGE_PICTURE } from "./stage";
import { Viewer360 } from "./viewer-360";

export type GalleryView =
  | { kind: "360"; frames: string[]; thumb: string }
  | { kind: "photo"; src: string; thumb: string; label: string };

/**
 * L'article sur scène : le mannequin qui tourne (360°) en premier s'il existe, sinon la photo,
 * posés sur le podium ; les autres vues en vignettes dessous.
 */
export function Gallery({ views, name, audience }: { views: GalleryView[]; name: string; audience: Audience }) {
  const [current, setCurrent] = useState(0);
  const view = views[current];
  const backdrop = STAGE_BACKDROP[audience] ?? STAGE_BACKDROP.mixte;
  const decor = <Podium audience={audience} />;

  return (
    <div>
      {!view ? (
        <div className={`relative isolate aspect-square overflow-hidden rounded-[2rem] ${backdrop}`}>
          {decor}
          <div className={`${STAGE_PICTURE} grid place-items-center text-gris/25`}>
            <Shirt className="size-28" aria-hidden />
          </div>
        </div>
      ) : view.kind === "360" ? (
        <Viewer360 frames={view.frames} alt={`${name}, sur le mannequin`} stage={{ backdrop, decor }} />
      ) : (
        <div className={`relative isolate aspect-square overflow-hidden rounded-[2rem] ${backdrop}`}>
          {decor}
          <div className={STAGE_PICTURE}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={view.src} alt={`${name}, ${view.label}`} className="size-full object-contain object-bottom mix-blend-multiply" />
          </div>
        </div>
      )}

      {views.length > 1 && (
        <ul className="mt-4 flex gap-3 overflow-x-auto pb-1" aria-label="Autres vues">
          {views.map((v, i) => (
            <li key={i} className="shrink-0">
              <button
                type="button"
                onClick={() => setCurrent(i)}
                aria-pressed={i === current}
                className={`relative grid size-18 place-items-center overflow-hidden rounded-2xl bg-white ring-2 transition sm:size-20 ${
                  i === current ? "ring-ciel" : "ring-ligne hover:ring-ciel/50"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={v.thumb} alt="" className="size-full object-cover" loading="lazy" />
                {v.kind === "360" && (
                  <span className="absolute inset-x-1 bottom-1 inline-flex items-center justify-center gap-0.5 rounded-full bg-white/95 py-0.5 font-titre text-[11px] font-bold text-ciel-fonce">
                    <RotateCw className="size-3" aria-hidden />
                    360°
                  </span>
                )}
                <span className="sr-only">{v.kind === "360" ? "Sur le mannequin, à 360°" : v.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
