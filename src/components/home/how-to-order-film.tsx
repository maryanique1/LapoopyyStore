"use client";

import { createContext, use, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Check, House, Motorbike, Package, Pause, Play, Pointer, ShoppingCart, Store, User } from "lucide-react";
import { StoreWordmark } from "@/components/lapoopyy-wordmark";
import { BodyOnHanger, DressOnHanger, TeeOnHanger } from "./illustrations";
import f from "./how-to-order-film.module.css";

export type FilmStep = { title: string; text: string };

/** Opérateurs Mobile Money montrés dans la scène du paiement (ceux des numéros de dépôt actifs). */
const OperatorsContext = createContext<string[]>([]);

/** Durée d'une scène, en secondes (le cycle complet, 5 × 4 s, est réglé dans le CSS : --T). */
const SCENE_S = 4;

/** `scene(i)` cale une scène entière sur son créneau ; `at(s)` décale un élément de `s` secondes dans sa scène. */
const scene = (i: number) => ({ "--d": `${i * SCENE_S}s` }) as CSSProperties;
const at = (s: number, vars: Record<string, string> = {}) => ({ "--s": `${s}s`, ...vars }) as CSSProperties;

/** Une couleur de fond par scène, avec deux ronds aux couleurs du logo. */
const TONES = [
  { bg: "bg-rose-pale", a: "bg-rose-vif", b: "bg-jaune-vif", dot: "bg-rose-vif" },
  { bg: "bg-ciel-pale", a: "bg-ciel-vif", b: "bg-rose-vif", dot: "bg-ciel-vif" },
  { bg: "bg-vert-pale", a: "bg-vert-vif", b: "bg-ciel-vif", dot: "bg-vert-vif" },
  { bg: "bg-jaune-pale", a: "bg-jaune-vif", b: "bg-vert-vif", dot: "bg-jaune-vif" },
  { bg: "bg-creme", a: "bg-rose-vif", b: "bg-ciel-vif", dot: "" },
];

const OUTRO = { title: "À vous de jouer !", text: "Vêtements, chaussures et accessoires pour les 0 à 12 ans." };

/**
 * « Comment commander ? » en petit film de motion design, sans son : cinq scènes de 4 s qui tournent en boucle
 * (choisir, créer son compte, payer par Mobile Money, recevoir, puis le nom de la boutique). Vertical sur téléphone,
 * horizontal sur grand écran. En pause hors de l'écran ; repart de la première scène quand on arrive dessus.
 * Masqué si l'appareil demande moins d'animations : la section affiche alors les étapes en texte (voir sections.tsx).
 * `children` : le titre de la section, posé au-dessus du film.
 */
export function HowToOrderFilm({ steps, operators, children }: { steps: FilmStep[]; operators: string[]; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  const [run, setRun] = useState(0);
  // Pause demandée par le visiteur (animation en boucle : il doit pouvoir l'arrêter).
  const [stopped, setStopped] = useState(false);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        // Première apparition : on remonte le film pour qu'il commence à la scène 1.
        if (entry.isIntersecting) setRun((r) => r || 1);
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const captions = [
    ...steps.map((st, i) => ({ ...st, chip: `Étape ${i + 1} sur ${steps.length}` })),
    { ...OUTRO, chip: null },
  ];

  return (
    <OperatorsContext value={operators}>
      <div ref={root} data-paused={inView && !stopped ? undefined : ""} className={`${f.film} relative overflow-hidden px-4 pb-10 pt-12 sm:px-8 sm:pb-12 sm:pt-14`}>
        <div key={`fonds-${run}`} aria-hidden className="absolute inset-0 motion-reduce:hidden">
          {TONES.map((t, i) => (
            <div key={i} className={`${f.a} ${f.bg} absolute inset-0 ${t.bg}`} style={scene(i)}>
              <span className={`${f.a} ${f.drift} absolute -left-16 -top-16 size-32 rounded-full sm:-left-20 sm:-top-20 sm:size-72 ${t.a}`} />
              <span
                className={`${f.a} ${f.drift} absolute -bottom-12 -right-12 size-24 rounded-full sm:-bottom-24 sm:-right-20 sm:size-64 ${t.b}`}
                style={at(0.4)}
              />
            </div>
          ))}
        </div>

        <div className="relative">{children}</div>

        <div key={run} aria-hidden className="relative motion-reduce:hidden">
          <div className={`${f.stage} mt-4 sm:mt-6`}>
            {captions.map((c, i) => (
              <div key={i} className={`${f.a} ${f.scene}`} style={scene(i)}>
                <div className={f.caption}>
                  {c.chip && (
                    <p className={`${f.a} ${f.rise} ${f.chip} inline-flex items-center gap-[0.5em] rounded-full bg-white px-[0.9em] py-[0.35em] font-extrabold text-marine shadow-sm`}>
                      <span className={`size-[0.65em] rounded-full ${TONES[i].dot}`} />
                      {c.chip}
                    </p>
                  )}
                  <p className={`${f.a} ${f.rise} ${f.title} mt-[0.35em] font-titre font-bold leading-[1.05] text-marine`} style={at(0.15)}>
                    {c.title}
                  </p>
                  <p className={`${f.a} ${f.rise} ${f.text} mt-[0.6em] font-semibold leading-snug text-encre/75`} style={at(0.3)}>
                    {c.text}
                  </p>
                </div>
                <div className={f.art}>{ART[i]}</div>
              </div>
            ))}
          </div>

          <div className="mx-auto mt-5 flex w-full max-w-xs gap-1.5 sm:mt-6 md:max-w-md">
            {captions.map((_, i) => (
              <span key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-marine/10">
                <span className={`${f.a} ${f.seg} ${f[`seg${i}`]} block h-full rounded-full bg-marine`} />
              </span>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setStopped((v) => !v)}
          aria-pressed={stopped}
          className="absolute bottom-3 right-3 grid size-10 place-items-center rounded-full bg-white/90 text-marine shadow-sm ring-1 ring-ligne transition hover:bg-white motion-reduce:hidden sm:bottom-4 sm:right-6"
        >
          {stopped ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
          <span className="sr-only">{stopped ? "Relancer l'animation" : "Mettre l'animation en pause"}</span>
        </button>
      </div>
    </OperatorsContext>
  );
}

// --- Les dessins des scènes (positions en % du carré de dessin, tailles de texte en cqw de ce carré) -----------

/** Le doigt qui touche l'écran ; le bout de l'index est à 33 % / 8 % de l'icône. */
/** Les opérateurs proposés à l'écran du paiement ; le premier se fait choisir. Trois au plus, pour la place. */
function OperatorChips() {
  const operators = use(OperatorsContext);
  return (
    <>
      {(operators.length ? operators : ["Mobile Money"]).slice(0, 3).map((op, k) => (
        <span
          key={op}
          className={`${k === 0 ? `${f.a} ${f.select}` : ""} flex-1 truncate rounded-full border-2 border-ligne bg-white px-[0.8cqw] py-[1.1cqw] text-center text-[2.9cqw] font-extrabold text-marine`}
        >
          {op}
        </span>
      ))}
    </>
  );
}

function Tap({ className, delay = 0 }: { className: string; delay?: number }) {
  return (
    <span className={`${f.a} ${f.tap} absolute w-[13%] ${className}`} style={at(delay)}>
      <Pointer className="h-auto w-full fill-white text-marine drop-shadow-md" strokeWidth={1.6} />
    </span>
  );
}

/** Un téléphone, écran blanc ; son contenu est placé en % de l'écran. */
function Phone({ children }: { children: ReactNode }) {
  return (
    <div className={`${f.a} ${f.rise} absolute left-[25%] top-[3%] h-[94%] w-[50%] rounded-[3.4cqw] bg-marine p-[1.6cqw] shadow-xl shadow-marine/25`}>
      <div className="relative size-full overflow-hidden rounded-[2.2cqw] bg-white">
        <span className="absolute left-[38%] top-[2.2%] h-[2.6%] w-[24%] rounded-full bg-marine" />
        {children}
      </div>
    </div>
  );
}

/** Écran de réussite d'un téléphone : rond vert, coche, une ligne de texte. */
function Success({ label, delay }: { label: string; delay: number }) {
  return (
    <div className={`${f.a} ${f.show} absolute inset-0 flex flex-col items-center justify-center gap-[3cqw] bg-vert-pale`} style={at(delay)}>
      <span className={`${f.a} ${f.pop} grid aspect-square w-[36%] place-items-center rounded-full bg-vert-vif shadow-lg shadow-vert-vif/30`} style={at(delay)}>
        <Check className="size-[58%] text-white" strokeWidth={3} />
      </span>
      <span className={`${f.a} ${f.rise} font-titre text-[4.4cqw] font-bold text-marine`} style={at(delay + 0.1)}>
        {label}
      </span>
    </div>
  );
}

/** Champ de formulaire qui se remplit. */
function Field({ top, fill, delay }: { top: string; fill: string; delay: number }) {
  return (
    <div className={`${f.a} ${f.rise} absolute inset-x-[10%] h-[8%] rounded-[1.4cqw] border-2 border-ligne bg-white`} style={{ top, ...at(delay - 0.15) }}>
      <span className={`${f.a} ${f.type} absolute left-[8%] top-[37%] h-[26%] rounded-full bg-marine/35`} style={{ width: fill, ...at(delay) }} />
    </div>
  );
}

/** Bouton d'écran, touché en même temps que le doigt (`delay` identique au <Tap>). */
function ScreenButton({ label, color, delay }: { label: string; color: string; delay: number }) {
  return (
    <div className={`${f.a} ${f.rise} absolute inset-x-[10%] top-[66%] h-[9%]`} style={at(0.7)}>
      <div className={`${f.a} ${f.press} grid size-full place-items-center rounded-full text-[3.6cqw] font-extrabold text-white ${color}`} style={at(delay)}>
        {label}
      </div>
    </div>
  );
}

/** Confettis de la scène finale : dix pièces en cercle autour du nom. */
const CONFETTI = Array.from({ length: 10 }, (_, k) => {
  const angle = (k / 10) * Math.PI * 2 - Math.PI / 2;
  return {
    color: ["bg-jaune-vif", "bg-ciel-vif", "bg-rose-vif", "bg-vert-vif"][k % 4],
    shape: k % 2 ? "rounded-full" : "rounded-[25%]",
    x: `${Math.round(Math.cos(angle) * 44)}cqw`,
    y: `${Math.round(Math.sin(angle) * 40)}cqh`,
    r: `${(k * 47) % 180}deg`,
  };
});

const ART: ReactNode[] = [
  // 1. Choisissez vos articles : le portant, la robe décrochée qui tombe dans le panier.
  <>
    <span className={`${f.a} ${f.grow} absolute inset-x-[6%] top-[11%] h-[2.4%] rounded-full bg-marine/70`} />
    <div className={`${f.a} ${f.hang} absolute left-[6%] top-[10%] w-[26%]`} style={at(0.1)}>
      <BodyOnHanger fill="#fddf60" stroke="#7a5c00" className="h-auto w-full" />
    </div>
    <div className={`${f.a} ${f.hang} absolute left-[68%] top-[10%] w-[26%]`} style={at(0.25)}>
      <TeeOnHanger fill="#3eb8fd" stroke="#0a5f8f" className="h-auto w-full" />
    </div>
    <div className={`${f.a} ${f.pop} absolute bottom-[4%] left-[34%] size-[32%]`} style={at(0.3)}>
      <div className={`${f.a} ${f.bump} grid size-full place-items-center rounded-full bg-rose-vif shadow-lg shadow-rose-vif/30`}>
        <ShoppingCart className="size-[50%] text-white" strokeWidth={2} />
      </div>
      <span
        className={`${f.a} ${f.pop} absolute right-[-4%] top-[-4%] grid size-[34%] place-items-center rounded-full bg-marine font-titre text-[5cqw] font-bold text-white ring-[3px] ring-white`}
        style={at(2.2)}
      >
        1
      </span>
    </div>
    <div className={`${f.a} ${f.pick} absolute left-[37%] top-[10%] w-[26%]`}>
      <DressOnHanger fill="#f273cb" stroke="#a3156f" className="h-auto w-full" />
    </div>
    <Tap className="left-[46%] top-[25%]" />
  </>,

  // 2. Créez votre compte : les champs se remplissent, on valide, le compte est créé.
  <>
    <Phone>
      <span className={`${f.a} ${f.pop} absolute left-[37%] top-[10%] grid aspect-square w-[26%] place-items-center rounded-full bg-ciel-pale`} style={at(0.25)}>
        <User className="size-[55%] text-ciel-fonce" strokeWidth={2} />
      </span>
      <p className={`${f.a} ${f.rise} absolute inset-x-0 top-[28%] text-center font-titre text-[4.4cqw] font-bold text-marine`} style={at(0.35)}>
        Mon compte
      </p>
      <Field top="40%" fill="64%" delay={0.6} />
      <Field top="52%" fill="48%" delay={1.3} />
      <ScreenButton label="Valider" color="bg-rose-vif" delay={1.1} />
      <Success label="Compte créé" delay={2.4} />
    </Phone>
    <Tap className="left-[46%] top-[67.5%]" delay={1.1} />
  </>,

  // 3. Payez par Mobile Money : on choisit l'opérateur, on paie, les pièces partent vers la boutique.
  <>
    <Phone>
      <p className={`${f.a} ${f.pop} absolute inset-x-[16%] top-[9%] rounded-full bg-jaune-vif py-[1.3cqw] text-center text-[3.3cqw] font-extrabold text-marine`} style={at(0.25)}>
        Mobile Money
      </p>
      <p className={`${f.a} ${f.rise} absolute inset-x-0 top-[22%] text-center text-[3cqw] font-semibold text-gris`} style={at(0.35)}>
        Montant
      </p>
      <p className={`${f.a} ${f.rise} absolute inset-x-0 top-[27%] text-center font-titre text-[6cqw] font-bold text-marine`} style={at(0.45)}>
        7 500 FCFA
      </p>
      <div className={`${f.a} ${f.rise} absolute inset-x-[7%] top-[45%] flex gap-[1.4cqw]`} style={at(0.6)}>
        <OperatorChips />
      </div>
      <ScreenButton label="Payer" color="bg-marine" delay={0.6} />
      <Success label="Paiement envoyé" delay={2.6} />
    </Phone>
    <div className={`${f.a} ${f.pop} absolute left-[79%] top-[4%] aspect-square w-[19%]`} style={at(0.3)}>
      <div className={`${f.a} ${f.bump} grid size-full place-items-center rounded-[28%] bg-rose-vif shadow-lg shadow-rose-vif/30`} style={at(0.3)}>
        <Store className="size-[56%] text-white" strokeWidth={2} />
      </div>
    </div>
    {[0, 0.15, 0.3].map((d) => (
      <span
        key={d}
        className={`${f.a} ${f.coin} absolute left-[45.5%] top-[64%] grid aspect-square w-[9%] place-items-center rounded-full bg-jaune-vif font-titre text-[4cqw] font-bold text-marine ring-2 ring-jaune-fonce/40`}
        style={at(d, { "--cx": "38.5cqw", "--cy": "-55cqh" })}
      >
        F
      </span>
    ))}
    <Tap className="left-[46%] top-[67.5%]" delay={0.6} />
  </>,

  // 4. Recevez vos articles : le coursier porte le colis de la boutique jusqu'à la maison.
  <>
    <div className={`${f.a} ${f.pop} absolute left-[6%] top-[14%] flex w-[25%] flex-col items-center gap-[2cqw]`} style={at(0.1)}>
      <span className="grid aspect-square w-full place-items-center rounded-[24%] bg-rose-vif shadow-lg shadow-rose-vif/30">
        <Store className="size-[56%] text-white" strokeWidth={2} />
      </span>
      <span className="text-[3.6cqw] font-extrabold text-marine">Boutique</span>
    </div>
    <div className={`${f.a} ${f.pop} absolute left-[69%] top-[14%] flex w-[25%] flex-col items-center gap-[2cqw]`} style={at(0.25)}>
      <span className="relative grid aspect-square w-full place-items-center rounded-[24%] bg-ciel-vif shadow-lg shadow-ciel-vif/30">
        <House className="size-[56%] text-white" strokeWidth={2} />
        <span
          className={`${f.a} ${f.pop} absolute right-[-10%] top-[-10%] grid aspect-square w-[40%] place-items-center rounded-full bg-vert-vif ring-[3px] ring-white`}
          style={at(2.65)}
        >
          <Check className="size-[60%] text-white" strokeWidth={3} />
        </span>
      </span>
      <span className="text-[3.6cqw] font-extrabold text-marine">Chez vous</span>
    </div>
    <span className={`${f.a} ${f.show} absolute inset-x-[2%] top-[86%] h-[1.6%] rounded-full bg-marine/20`} />
    <div className={`${f.a} ${f.ride} absolute left-[6%] top-[60%] aspect-square w-[25%]`} style={at(0, { "--rx": "63cqw" })}>
      <div className={`${f.a} ${f.jiggle} relative size-full`}>
        <span className={`${f.a} ${f.deliver} absolute left-[18%] top-[-10%] grid aspect-square w-[46%] place-items-center rounded-[18%] bg-jaune-vif shadow-md`}>
          <Package className="size-[62%] text-marine" strokeWidth={2} />
        </span>
        <Motorbike className="absolute inset-x-0 bottom-0 h-auto w-full text-marine" strokeWidth={1.75} />
      </div>
    </div>
  </>,

  // 5. Fin : le nom de la boutique et des confettis.
  <>
    {CONFETTI.map((c, k) => (
      <span
        key={k}
        className={`${f.a} ${f.burst} absolute left-[47%] top-[47%] aspect-square w-[6%] ${c.shape} ${c.color}`}
        style={at(0.1 + k * 0.03, { "--x": c.x, "--y": c.y, "--r": c.r })}
      />
    ))}
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-[4cqw]">
      <div className={`${f.a} ${f.pop}`} style={at(0.15)}>
        <StoreWordmark className="text-[7.5cqw]" />
      </div>
      <span className={`${f.a} ${f.pop} rounded-full bg-jaune-vif px-[4cqw] py-[1.5cqw] text-[4cqw] font-extrabold text-marine`} style={at(0.5)}>
        0 – 12 ans
      </span>
    </div>
  </>,
];
