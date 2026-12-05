import type { Metadata } from "next";
import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Award, Check, Eye, Gem, Headset, Heart, ShieldCheck, ShoppingBag, Store, Target, Truck } from "lucide-react";
import { CATEGORY_ITEMS } from "@/components/category-visuals";
import { CategoryTile } from "@/components/home/sections";
import { LapoopyyWordmark } from "@/components/lapoopyy-wordmark";
import { ScreenHero } from "@/components/screen-hero";
import facade from "../../../../public/boutique/facade-jour.webp";
import hero from "../../../../public/accueil/hero-a-propos.webp";

export const metadata: Metadata = {
  title: "À propos",
  description:
    "Lapoopyy Store, la boutique de mode des enfants de 0 à 12 ans à Fidjrossè, Cotonou, et en ligne : vêtements, chaussures et accessoires, paiement par Mobile Money.",
};

/** Page « À propos » (maquette) : bandeau, histoire, mission / vision / valeurs, atouts, catalogue, engagement. */
export default function AboutPage() {
  return (
    <>
      <ScreenHero
        image={hero}
        bg="bg-[#fbe4f0]"
        label="À propos de Lapoopyy Store"
        focus="object-[78%_50%]"
        decor={<span className="absolute -left-10 top-[55%] hidden size-24 rounded-full bg-ciel/50 lg:block" aria-hidden />}
      >
        <Heart className="mb-2 hidden size-9 -rotate-12 text-rose-vif lg:block" strokeWidth={2.25} aria-hidden />
        <h1 className="font-titre text-[2.4rem] font-bold leading-[1.02] text-marine sm:text-5xl lg:text-[3.6rem]">
          À propos de
          <span className="block">
            <LapoopyyWordmark /> Store
          </span>
        </h1>
        <p className="mt-5 max-w-md text-lg font-semibold leading-snug text-marine/80">
          La boutique dédiée à la mode des enfants de 0 à 12 ans, à Cotonou et en ligne.
        </p>
        <Link
          href="#histoire"
          className="mt-7 inline-flex items-center rounded-full bg-rose-vif px-7 py-3.5 font-extrabold text-white shadow-lg shadow-rose-vif/25 transition hover:brightness-105"
        >
          Découvrir notre histoire
        </Link>
      </ScreenHero>

      <Story />
      <MissionVisionValues />
      <WhyUs />
      <Catalogue />
      <Commitment />
    </>
  );
}

// --- Notre histoire ----------------------------------------------------------------------------------------

function Story() {
  return (
    <section id="histoire" aria-labelledby="titre-histoire" className="scroll-mt-20 bg-white px-4 pt-14 sm:px-8 sm:pt-20">
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-8 md:grid-cols-[1.05fr_1fr] md:gap-12">
        <Image
          src={facade}
          alt="La façade de la boutique Lapoopyy Store : enseigne multicolore, vitrine avec mannequins enfants, palmiers de chaque côté"
          sizes="(min-width: 768px) 560px, 100vw"
          className="aspect-[2/1] w-full rounded-[1.75rem] object-cover shadow-xl shadow-black/10"
        />
        <div>
          <h2 id="titre-histoire" className="font-titre text-4xl font-bold leading-tight text-marine sm:text-5xl">
            Notre <span className="text-rose-vif">histoire</span>
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-encre/85">
            <strong className="font-extrabold text-marine">Lapoopyy Store</strong> est née de la passion pour la mode enfantine et du désir
            d&apos;offrir aux parents une boutique fiable, moderne et accessible, avec des vêtements, chaussures et accessoires de qualité pour
            les bébés, filles et garçons de 0 à 12 ans.
          </p>
          <p className="mt-4 text-lg leading-relaxed text-encre/85">
            La boutique vous accueille à Fidjrossè, à Cotonou : des articles importés, souvent en un seul exemplaire, à voir sur place ou sur
            le site, où chaque article tourne sur un mannequin enfant.
          </p>
        </div>
      </div>
    </section>
  );
}

// --- Mission, vision, valeurs ------------------------------------------------------------------------------

/** Vague colorée au pied d'une carte. */
function Wave({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 400 40" preserveAspectRatio="none" className={`absolute inset-x-0 bottom-0 h-8 w-full ${className}`} aria-hidden>
      <path d="M0 18 C 90 40, 170 2, 260 16 S 360 30, 400 10 V 40 H 0 Z" fill="currentColor" />
    </svg>
  );
}

const VALUES = ["Qualité et durabilité", "Sécurité des achats", "Satisfaction client", "Accessibilité et proximité"];

function MissionVisionValues() {
  const cards: { icon: typeof Target; title: string; body: ReactNode; card: string; icon_: string; wave: string }[] = [
    {
      icon: Target,
      title: "Notre mission",
      body: <p>Habiller vos enfants avec des articles tendance, confortables et de qualité, à des prix accessibles.</p>,
      card: "bg-[linear-gradient(180deg,#fffaf0,#fff3d1)]",
      icon_: "text-[#f5b800]",
      wave: "text-[#fdd23c]",
    },
    {
      icon: Eye,
      title: "Notre vision",
      body: <p>Devenir une référence de la mode enfantine en Afrique, en offrant une expérience d&apos;achat simple, rapide et sécurisée.</p>,
      card: "bg-[linear-gradient(180deg,#fff5fa,#fde3f0)]",
      icon_: "text-rose-vif",
      wave: "text-[#f98bc4]",
    },
    {
      icon: Gem,
      title: "Nos valeurs",
      body: (
        <ul className="mx-auto inline-grid gap-2 text-left">
          {VALUES.map((v) => (
            <li key={v} className="flex items-center gap-2.5">
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-vert-vif text-white">
                <Check className="size-3.5" strokeWidth={3.5} aria-hidden />
              </span>
              {v}
            </li>
          ))}
        </ul>
      ),
      card: "bg-[linear-gradient(180deg,#f3faff,#dcf0fe)]",
      icon_: "text-ciel-vif",
      wave: "text-[#45b2fb]",
    },
  ];

  return (
    <section aria-label="Mission, vision et valeurs" className="bg-white px-4 pt-14 sm:px-8 sm:pt-20">
      <ul className="mx-auto grid max-w-6xl grid-cols-1 gap-5 md:grid-cols-3">
        {cards.map(({ icon: Icon, title, body, card, icon_, wave }) => (
          <li key={title} className={`relative overflow-hidden rounded-[1.75rem] px-6 pb-14 pt-7 text-center shadow-[0_4px_24px_rgba(17,37,70,0.08)] ${card}`}>
            <Icon className={`mx-auto size-14 ${icon_}`} strokeWidth={1.75} aria-hidden />
            <h2 className="mt-3 font-titre text-[1.7rem] font-bold text-marine">{title}</h2>
            <div className="mt-3 text-[17px] leading-snug text-encre/85">{body}</div>
            <Wave className={wave} />
          </li>
        ))}
      </ul>
    </section>
  );
}

// --- Pourquoi choisir Lapoopyy Store ? -------------------------------------------------------------------

const REASONS = [
  { icon: Truck, title: "Livraison rapide", text: "par coursier partenaire" },
  { icon: ShieldCheck, title: "Paiement sécurisé", text: "Mobile Money (MTN, Moov, Celtiis)" },
  { icon: Store, title: "Retrait en boutique", text: "à Fidjrossè, Cotonou" },
  { icon: Headset, title: "Service client", text: "à votre écoute sur WhatsApp" },
  { icon: Award, title: "Produits de qualité", text: "sélectionnés pour le confort des enfants" },
];

function WhyUs() {
  return (
    <section aria-labelledby="titre-pourquoi" className="bg-white px-4 pt-16 sm:px-8 sm:pt-20">
      <div className="mx-auto max-w-6xl">
        <h2 id="titre-pourquoi" className="text-center font-titre text-3xl font-bold leading-tight text-marine sm:text-4xl">
          Pourquoi choisir <LapoopyyWordmark /> Store ?
        </h2>
        <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-5 lg:gap-0">
          {REASONS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex flex-col items-center px-3 text-center max-sm:last:col-span-2 lg:border-l lg:border-ligne lg:first:border-l-0">
              <span className="grid size-18 place-items-center rounded-full bg-rose-pale text-rose-vif">
                <Icon className="size-9" strokeWidth={1.75} aria-hidden />
              </span>
              <span className="mt-3 font-titre text-lg font-bold leading-tight text-marine">{title}</span>
              <span className="mt-1 text-[15px] leading-snug text-encre/80">{text}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// --- Notre catalogue -------------------------------------------------------------------------------------

function Catalogue() {
  const univers = CATEGORY_ITEMS.filter((c) => c.slug !== "chaussures-accessoires");
  return (
    <section aria-labelledby="titre-catalogue" className="bg-white px-4 pt-16 sm:px-8 sm:pt-20">
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-8 lg:grid-cols-[17rem_1fr] lg:gap-10">
        <div>
          <h2 id="titre-catalogue" className="font-titre text-4xl font-bold leading-tight text-marine">
            Notre <span className="text-rose-vif">catalogue</span>
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-encre/85">Découvrez un large choix d&apos;articles regroupés en 3 univers :</p>
        </div>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5">
          {univers.map((c) => (
            <li key={c.slug}>
              <CategoryTile category={c} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// --- Notre engagement ------------------------------------------------------------------------------------

function Commitment() {
  return (
    <section aria-labelledby="titre-engagement" className="bg-white px-4 pb-16 pt-16 sm:px-8 sm:pt-20">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] bg-[linear-gradient(100deg,#6a22bb_0%,#8f18d4_48%,#551eb0_100%)] px-6 py-9 sm:px-10 lg:py-10">
        <span className="absolute -bottom-14 -left-14 size-28 rounded-full bg-vert-vif sm:size-32" aria-hidden />
        <span className="absolute -bottom-16 -right-12 size-32 rounded-full bg-jaune-vif sm:size-36" aria-hidden />
        <svg viewBox="0 0 24 24" className="absolute right-8 top-5 hidden size-12 rotate-12 text-jaune-vif lg:block" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" aria-hidden>
          <path d="m2.5 8 4.8 4L12 4.5 16.7 12l4.8-4-2 11h-15z" />
        </svg>

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:gap-8">
          <div className="flex items-center gap-6 lg:flex-1">
            <ShoppingBag className="hidden size-20 shrink-0 text-white sm:block" strokeWidth={1.5} aria-hidden />
            <span className="hidden h-24 w-px shrink-0 bg-white/40 sm:block" aria-hidden />
            <div>
              <h2 id="titre-engagement" className="font-titre text-3xl font-bold leading-tight text-white sm:text-4xl">
                Notre <span className="text-jaune-vif">engagement</span>
              </h2>
              <p className="mt-2 max-w-xl text-white/90 sm:text-lg">
                Vous offrir une expérience d&apos;achat agréable, des produits conformes à vos attentes et un accompagnement de qualité à chaque
                étape de votre commande.
              </p>
            </div>
          </div>
          <Link
            href="/catalogue"
            className="inline-flex shrink-0 items-center self-start rounded-full bg-jaune-vif px-7 py-3.5 font-extrabold text-marine shadow-lg shadow-black/15 transition hover:brightness-105 lg:mr-16 lg:self-center"
          >
            Explorer nos produits
          </Link>
        </div>
      </div>
    </section>
  );
}
