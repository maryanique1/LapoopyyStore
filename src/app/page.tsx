import Image, { type StaticImageData } from "next/image";
import type { ReactNode } from "react";
import { LapoopyyWordmark } from "@/components/lapoopyy-wordmark";
import accueil from "../../public/boutique/accueil.webp";
import facade from "../../public/boutique/facade-nuit.webp";
import portant from "../../public/boutique/portant.webp";

// Version provisoire de l’accueil, avec des photos de la vraie boutique.
// Les scènes animées (façade 3D, ouverture au scroll, portants) arrivent en phase 3.

export default function Home() {
  return (
    <>
      <Scene id="facade" photo={facade} alt="La façade Lapoopyy Store de nuit, enseigne allumée" tone="dark" priority>
        <p className="text-sm font-bold uppercase tracking-[0.2em] text-jaune">Prêt-à-porter enfants · 0 à 12 ans</p>
        <h1 className="mt-3 text-6xl leading-none sm:text-7xl">
          <LapoopyyWordmark />
          <span className="mt-1 block font-titre text-3xl font-semibold text-white">Store</span>
        </h1>
        <p className="mt-5 max-w-md text-lg text-white/85">
          Poussez la porte : la boutique s’ouvre, les pièces vous attendent sur leurs cintres.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a href="#accueil" className="rounded-full bg-jaune px-6 py-3 font-extrabold text-encre shadow-lg shadow-black/20 transition hover:scale-[1.03]">
            Entrer dans la boutique
          </a>
          <a href="#portants" className="rounded-full px-5 py-3 font-bold text-white/85 underline-offset-4 hover:underline">
            Passer l’intro
          </a>
        </div>
      </Scene>

      <Scene id="accueil" photo={accueil} alt="L’accueil de la boutique : mur en bois avec le logo Lapoopyy et le canapé" tone="jaune" reverse>
        <h2 className="font-titre text-4xl font-extrabold sm:text-5xl">Bienvenue chez Lapoopyy</h2>
        <p className="mt-4 max-w-md text-lg text-encre/80">
          Des vêtements importés pour les filles et les garçons de 0 à 12 ans. La plupart de nos pièces existent
          en un seul exemplaire : quand elles partent, elles ne reviennent pas.
        </p>
      </Scene>

      <Scene id="portants" photo={portant} alt="Un portant de la boutique : vêtements sur cintres devant le mur orange" tone="rose">
        <h2 className="font-titre text-4xl font-extrabold sm:text-5xl">Les portants arrivent</h2>
        <p className="mt-4 max-w-md text-lg text-encre/80">
          Bientôt, touchez une pièce : elle quitte son cintre et rejoint un mannequin sur le podium, et vous la faites
          tourner à 360°.
        </p>
        <ul className="mt-6 flex flex-wrap gap-2 text-sm font-bold">
          <li className="rounded-full bg-white px-4 py-2">Environ 490 pièces</li>
          <li className="rounded-full bg-white px-4 py-2">Paiement par mobile money</li>
          <li className="rounded-full bg-white px-4 py-2">Retrait ou coursier</li>
        </ul>
      </Scene>
    </>
  );
}

const TONES = {
  dark: "bg-encre text-white",
  jaune: "bg-jaune-pale text-encre",
  rose: "bg-rose-pale text-encre",
} as const;

function Scene({
  id,
  photo,
  alt,
  tone,
  reverse = false,
  priority = false,
  children,
}: {
  id: string;
  photo: StaticImageData;
  alt: string;
  tone: keyof typeof TONES;
  reverse?: boolean;
  priority?: boolean;
  children: ReactNode;
}) {
  return (
    <section id={id} className={`relative scroll-mt-16 overflow-hidden ${TONES[tone]}`}>
      <div
        className={`mx-auto grid min-h-[calc(100svh-4rem)] max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-2 ${
          reverse ? "md:[&>*:first-child]:order-2" : ""
        }`}
      >
        <div>{children}</div>
        <div className="relative mx-auto w-full max-w-sm">
          <Image
            src={photo}
            alt={alt}
            placeholder="blur"
            priority={priority}
            sizes="(min-width: 768px) 384px, 90vw"
            className="aspect-[9/14] w-full rounded-[2rem] object-cover shadow-2xl shadow-black/25"
          />
        </div>
      </div>
    </section>
  );
}
