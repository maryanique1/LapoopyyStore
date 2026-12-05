import type { Audience } from "@/lib/catalogue";

// La scène de l'article : un halo de lumière sur fond pastel et un podium aux couleurs du logo,
// sur lequel se pose le mannequin (vues du 360°) ou la photo de l'article.

/** Fond de la scène : blanc au centre (les couleurs de l'article restent justes), pastel sur les bords. */
export const STAGE_BACKDROP: Record<Audience, string> = {
  fille: "bg-[radial-gradient(circle_at_50%_42%,#ffffff_0%,#ffffff_34%,var(--color-rose-pale)_100%)]",
  garcon: "bg-[radial-gradient(circle_at_50%_42%,#ffffff_0%,#ffffff_34%,var(--color-ciel-pale)_100%)]",
  mixte: "bg-[radial-gradient(circle_at_50%_42%,#ffffff_0%,#ffffff_34%,var(--color-jaune-pale)_100%)]",
};

const PODIUM: Record<Audience, { side: string; edge: string }> = {
  fille: { side: "#f273cb", edge: "#a3156f" },
  garcon: { side: "#3eb8fd", edge: "#0a5f8f" },
  mixte: { side: "#fddf60", edge: "#7a5c00" },
};

/** Le podium, posé en bas de la scène. */
export function Podium({ audience }: { audience: Audience }) {
  const { side, edge } = PODIUM[audience] ?? PODIUM.mixte;
  return (
    <svg viewBox="0 0 400 96" className="pointer-events-none absolute bottom-[2.5%] left-1/2 w-[74%] -translate-x-1/2" aria-hidden>
      <ellipse cx="200" cy="80" rx="196" ry="14" fill="#000" opacity="0.07" />
      <path d="M22 34 V58 A178 24 0 0 0 378 58 V34 Z" fill={side} />
      <path d="M22 58 A178 24 0 0 0 378 58" fill="none" stroke={edge} strokeOpacity="0.25" strokeWidth="2" />
      <ellipse cx="200" cy="34" rx="178" ry="24" fill="#ffffff" />
      <ellipse cx="200" cy="34" rx="178" ry="24" fill="none" stroke={edge} strokeOpacity="0.18" strokeWidth="2" />
      <ellipse cx="200" cy="34" rx="120" ry="12" fill={side} opacity="0.12" />
    </svg>
  );
}

/** Zone où se pose l'image, au-dessus du podium. */
export const STAGE_PICTURE = "absolute inset-x-[7%] bottom-[12%] top-[4%]";
