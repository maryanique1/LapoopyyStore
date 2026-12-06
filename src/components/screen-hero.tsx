import Image, { type StaticImageData } from "next/image";
import type { ReactNode } from "react";

/**
 * Bandeau à la hauteur de l'écran (sous la barre du site), pour une image 3:1 dont la moitié gauche et le bord du haut
 * sont d'une couleur unie : `bg` reprend exactement cette couleur.
 * Grand écran : l'image sur toute la largeur, posée en bas ; si l'écran est plus haut qu'elle, le fond uni continue
 * au-dessus. Le texte (`children`) est sur le fond uni, à gauche (ni voile, ni flou, ni ombre).
 * Téléphone : l'image en haut (elle grandit avec l'écran, cadrée par `focus`), le texte dessous, sur la même couleur.
 */
export function ScreenHero({
  image,
  bg,
  label,
  focus = "object-[85%_50%]",
  mobileMaxHeight = "max-h-[75vw]",
  decor,
  children,
}: {
  image: StaticImageData;
  bg: string;
  label: string;
  focus?: string;
  /**
   * Hauteur maximale de l'image sur téléphone. Plus le cadre est haut, moins il montre de largeur de l'image :
   * à réduire quand le sujet est large (plusieurs enfants côte à côte).
   */
  mobileMaxHeight?: string;
  /** Formes décoratives en plus du rond jaune (positionnées sur le bandeau). */
  decor?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className={`relative flex min-h-[calc(100svh-4rem-1px-var(--banner-h,0px))] w-full flex-col overflow-hidden sm:min-h-[calc(100svh-4.5rem-1px-var(--banner-h,0px))] lg:block lg:h-[calc(100svh-4.5rem-1px-var(--banner-h,0px))] lg:min-h-120 ${bg}`}
    >
      <div
        className={`relative min-h-[56.25vw] grow-4 basis-[56.25vw] ${mobileMaxHeight} lg:absolute lg:inset-x-0 lg:bottom-0 lg:h-[min(100%,33.4vw)] lg:max-h-none lg:min-h-0`}
      >
        <Image src={image} alt="" fill priority sizes="100vw" className={`object-cover ${focus} lg:object-[100%_25%]`} />
      </div>
      <span className="absolute -left-14 -top-14 hidden size-32 rounded-full bg-jaune-vif xl:block" aria-hidden />
      {decor}

      <div className="relative mx-auto flex w-full max-w-6xl grow flex-col justify-center px-4 pb-8 pt-5 sm:px-8 lg:h-full lg:py-10">
        <div className="lg:max-w-[44%]">{children}</div>
      </div>
    </section>
  );
}
