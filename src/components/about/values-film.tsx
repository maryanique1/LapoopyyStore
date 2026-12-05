"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { CircleCheck, Eye, Gem, Heart, Pause, Play, Target } from "lucide-react";
import { StoreWordmark } from "@/components/lapoopyy-wordmark";
import { MISSION, REASONS, VALUES, VISION } from "./about-content";
import f from "./values-film.module.css";

/** Durée d'une scène, en secondes (le cycle complet, 6 × 6 s, est réglé dans le CSS : --T). */
const SCENE_S = 6;

const scene = (i: number) => ({ "--d": `${i * SCENE_S}s` }) as CSSProperties;
const at = (s: number, vars: Record<string, string> = {}) => ({ "--s": `${s}s`, ...vars }) as CSSProperties;

/** Couleur du volet qui ouvre chaque scène. */
const WIPES = ["bg-rose-vif", "bg-jaune-vif", "bg-rose-vif", "bg-ciel-vif", "bg-vert-vif", "bg-jaune-vif"];
const TILE_RINGS = ["border-jaune-vif", "border-rose-vif", "border-ciel-vif", "border-vert-vif", "border-jaune-vif"];

/**
 * « Ce qui nous anime » : film de motion design muet de la page À propos (mission, vision, valeurs, atouts).
 * Style « écran » sombre, différent du film « Comment commander ? » : volets de couleur, typographie qui surgit,
 * icônes dessinées trait par trait. Vertical sur téléphone, horizontal sur grand écran ; bouton pause ; en pause
 * hors de l'écran, repart du début quand on arrive dessus. Masqué si l'appareil demande moins d'animations
 * (la page affiche alors la version en texte).
 */
export function ValuesFilm() {
  const root = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  const [paused, setPaused] = useState(false);
  const [run, setRun] = useState(0);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting) setRun((r) => r || 1);
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={root} data-paused={inView && !paused ? undefined : ""} className={`${f.film} motion-reduce:hidden`}>
      <div className={`${f.stage} overflow-hidden rounded-[2rem] bg-marine shadow-2xl shadow-marine/30`}>
        <div key={run} aria-hidden className="absolute inset-0">
          <Backdrop />
          {SCENES.map((content, i) => (
            <div key={i} className={`${f.a} ${f.scene} ${i === 4 ? f.wide : ""}`} style={scene(i)}>
              {content}
            </div>
          ))}
          {WIPES.map((color, i) => (
            <div key={i} style={scene(i)}>
              <span className={`${f.a} ${f.wipe} absolute inset-0 bg-[#1d2b5e]`} style={at(0.12)} />
              <span className={`${f.a} ${f.wipe} absolute inset-0 ${color}`} />
            </div>
          ))}
          {SCENES.map((_, i) => (
            <span key={i} className={`${f.a} ${f.slot} ${f.counter} absolute right-[5cqw] top-[4cqh] font-titre font-bold tracking-widest text-white/60`} style={scene(i)}>
              {String(i + 1).padStart(2, "0")} / {String(SCENES.length).padStart(2, "0")}
            </span>
          ))}
          <span className={`${f.a} ${f.progress} absolute inset-x-0 bottom-0 h-[0.9cqh] bg-jaune-vif`} />
        </div>

        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? "Relancer le film" : "Mettre le film en pause"}
          className="absolute bottom-[3.5cqh] right-[4cqw] grid size-10 place-items-center rounded-full bg-white/15 text-white ring-1 ring-white/30 backdrop-blur transition hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jaune-vif"
        >
          {paused ? <Play className="size-4 fill-current" aria-hidden /> : <Pause className="size-4 fill-current" aria-hidden />}
        </button>
      </div>
    </div>
  );
}

/** Fond de l'écran : points, anneau pointillé qui tourne, deux formes aux couleurs du logo. */
function Backdrop() {
  return (
    <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.08)_1px,transparent_1.5px)] bg-[length:4.5cqh_4.5cqh]">
      <span className={`${f.spin} absolute -right-[14cqw] -top-[14cqw] aspect-square w-[46cqw] rounded-full border-[0.7cqw] border-dashed border-jaune-vif/30`} />
      <span className="absolute -bottom-[10cqw] -left-[10cqw] aspect-square w-[30cqw] rounded-full bg-rose-vif/15" />
      <span className={`${f.spin} absolute bottom-[8cqh] right-[10cqw] aspect-square w-[9cqw] rounded-[30%] border-[0.6cqw] border-ciel-vif/30`} />
    </div>
  );
}

/** Une ligne de titre qui surgit de derrière son masque. */
function Line({ s, children }: { s: number; children: ReactNode }) {
  return (
    <span className="block overflow-hidden pb-[0.06em]">
      <span className={`${f.a} ${f.reveal} block`} style={at(s)}>
        {children}
      </span>
    </span>
  );
}

function Kicker({ color, children }: { color: string; children: ReactNode }) {
  return (
    <p className={`${f.a} ${f.fade} ${f.kicker} mb-[0.8em] font-titre font-bold uppercase tracking-[0.2em] ${color}`} style={at(0.1)}>
      {children}
    </p>
  );
}

/** Mots-clés posés comme des tampons, l'un après l'autre. */
function Chips({ words, start, border }: { words: string[]; start: number; border: string }) {
  return (
    <div className="mt-[3cqh] flex flex-wrap gap-[1.6cqw]">
      {words.map((w, k) => (
        <span key={w} className={`${f.a} ${f.stamp} ${f.chip} rounded-full border-2 px-[0.9em] py-[0.3em] font-extrabold text-white ${border}`} style={at(start + k * 0.35)}>
          {w}
        </span>
      ))}
    </div>
  );
}

/** Grande icône dessinée trait par trait, dans un anneau. */
function DrawnIcon({ icon: Icon, color, ring, delay = 0.35, children }: { icon: typeof Heart; color: string; ring: string; delay?: number; children?: ReactNode }) {
  return (
    <div className="absolute inset-0 grid place-items-center">
      <span className={`${f.a} ${f.stamp} absolute inset-[4%] rounded-full border-[1.2cqw] ${ring}`} style={at(0.15)} />
      {children}
      <Icon className={`${f.draw} relative size-[56%] ${color}`} strokeWidth={1.6} style={at(delay)} />
    </div>
  );
}

const SCENES: ReactNode[] = [
  // 1. Ouverture
  <>
    <div className={f.caption}>
      <Kicker color="text-rose-vif">Lapoopyy Store</Kicker>
      <p className={`${f.title} font-titre font-bold leading-[0.98] text-white`}>
        <Line s={0.3}>Ce qui</Line>
        <Line s={0.45}>
          nous <span className="text-jaune-vif">anime</span>
        </Line>
      </p>
      <p className={`${f.a} ${f.fade} ${f.text} mt-[1em] font-semibold text-white/75`} style={at(1.1)}>
        Pour vos enfants de 0 à 12 ans, à Cotonou.
      </p>
    </div>
    <div className={f.art}>
      <DrawnIcon icon={Heart} color="text-rose-vif" ring="border-rose-vif/25" />
      <span className={`${f.a} ${f.stamp} absolute left-[4%] top-[8%] aspect-square w-[14%] rounded-full bg-jaune-vif`} style={at(1.3)} />
      <span className={`${f.a} ${f.stamp} absolute bottom-[10%] right-[2%] aspect-square w-[12%] rotate-12 rounded-[22%] bg-ciel-vif`} style={at(1.5)} />
      <span className={`${f.a} ${f.stamp} absolute bottom-[4%] left-[14%] aspect-square w-[9%] rounded-full bg-vert-vif`} style={at(1.7)} />
    </div>
  </>,

  // 2. Notre mission
  <>
    <div className={f.caption}>
      <Kicker color="text-jaune-vif">{MISSION.title}</Kicker>
      <p className={`${f.title} font-titre font-bold leading-[0.98] text-white`}>
        <Line s={0.3}>Habiller</Line>
        <Line s={0.45}>vos enfants</Line>
      </p>
      <Chips words={MISSION.words} start={1.2} border="border-jaune-vif" />
    </div>
    <div className={f.art}>
      <DrawnIcon icon={Target} color="text-jaune-vif" ring="border-jaune-vif/25">
        {[1.9, 2.5, 3.1].map((s) => (
          <span key={s} className={`${f.a} ${f.ripple} absolute inset-[14%] rounded-full border-[0.8cqw] border-jaune-vif`} style={at(s)} />
        ))}
      </DrawnIcon>
    </div>
  </>,

  // 3. Notre vision
  <>
    <div className={f.caption}>
      <Kicker color="text-rose-vif">{VISION.title}</Kicker>
      <p className={`${f.titleSm} font-titre font-bold leading-[1.02] text-white`}>
        <Line s={0.3}>Une référence</Line>
        <Line s={0.45}>de la mode enfantine</Line>
        <Line s={0.6}>
          en <span className="text-rose-vif">Afrique</span>
        </Line>
      </p>
      <p className={`${f.a} ${f.fade} ${f.text} mt-[1.2em] font-semibold text-white/75`} style={at(1.2)}>
        Une expérience d&apos;achat :
      </p>
      <Chips words={VISION.words} start={1.5} border="border-rose-vif" />
    </div>
    <div className={f.art}>
      <div className={`${f.a} ${f.blink} absolute inset-0`}>
        <DrawnIcon icon={Eye} color="text-rose-vif" ring="border-rose-vif/25" />
      </div>
    </div>
  </>,

  // 4. Nos valeurs
  <>
    <div className={f.caption}>
      <Kicker color="text-ciel-vif">Nos valeurs</Kicker>
      <ul className="space-y-[2.2cqh]">
        {VALUES.map((v, k) => (
          <li key={v} className={`${f.a} ${f.slide} ${f.value} flex items-center gap-[0.6em] font-titre font-bold leading-tight text-white`} style={at(0.4 + k * 0.45)}>
            <CircleCheck className={`${f.draw} size-[1.3em] shrink-0 text-vert-vif`} strokeWidth={2.4} style={at(0.55 + k * 0.45)} />
            {v}
          </li>
        ))}
      </ul>
    </div>
    <div className={f.art}>
      <span className={`${f.spin} absolute inset-[2%] rounded-full border-[0.8cqw] border-dashed border-ciel-vif/40`} />
      <DrawnIcon icon={Gem} color="text-ciel-vif" ring="border-ciel-vif/20" />
    </div>
  </>,

  // 5. Pourquoi nous choisir ?
  <>
    <p className={`${f.titleSm} font-titre font-bold leading-tight text-white`}>
      <Line s={0.25}>
        Pourquoi <span className="text-vert-vif">nous choisir</span> ?
      </Line>
    </p>
    <ul className={`${f.grid} mt-[2cqh]`}>
      {REASONS.map(({ icon: Icon, title, text }, k) => (
        <li key={title} className={`${f.a} ${f.fade} ${f.tile}`} style={at(0.6 + k * 0.4)}>
          <span className={`${f.tileIcon} grid place-items-center rounded-full border-[0.5cqw] ${TILE_RINGS[k]}`}>
            <Icon className={`${f.draw} size-[52%] text-white`} strokeWidth={1.8} style={at(0.75 + k * 0.4)} />
          </span>
          <span className="min-w-0">
            <span className={`${f.tileTitle} block font-titre font-bold leading-tight text-white`}>{title}</span>
            <span className={`${f.tileText} mt-[0.2em] block font-semibold leading-snug text-white/70`}>{text}</span>
          </span>
        </li>
      ))}
    </ul>
  </>,

  // 6. Fin
  <>
    <div className="absolute inset-0 grid place-items-center">
      {["border-jaune-vif", "border-rose-vif", "border-ciel-vif", "border-vert-vif"].map((c, k) => (
        <span key={c} className={`${f.a} ${f.ripple} absolute aspect-square w-[min(70cqw,70cqh)] rounded-full border-[0.8cqh] ${c}`} style={at(0.3 + k * 0.5)} />
      ))}
    </div>
    <div className="relative flex flex-col items-center text-center">
      <div className={`${f.a} ${f.stamp} ${f.brand}`} style={at(0.2)}>
        <StoreWordmark light />
      </div>
      <p className={`${f.titleSm} mt-[0.5em] font-titre font-bold leading-tight text-white`}>
        <Line s={0.8}>Merci de votre confiance !</Line>
      </p>
      <span className={`${f.a} ${f.stamp} ${f.chip} mt-[3cqh] rounded-full bg-jaune-vif px-[1em] py-[0.35em] font-extrabold text-marine`} style={at(1.4)}>
        0 – 12 ans · Cotonou
      </span>
    </div>
  </>,
];
