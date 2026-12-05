// « Lapoopyy » s'écrit toujours en lettres multicolores, comme sur le logo et l'enseigne (teintes données par la boutique) :
// La jaune · p bleu · oo rose · p jaune · yy vert. Lettres rondes et très grasses (graisse 900 du dessin de la barre).
const LETTERS: { char: string; color: string }[] = [
  { char: "L", color: "text-jaune-vif" },
  { char: "a", color: "text-jaune-vif" },
  { char: "p", color: "text-ciel-vif" },
  { char: "o", color: "text-rose-vif" },
  { char: "o", color: "text-rose-vif" },
  { char: "p", color: "text-jaune-vif" },
  { char: "y", color: "text-vert-vif" },
  { char: "y", color: "text-vert-vif" },
];

export function LapoopyyWordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-sans font-[1000] ${className}`} role="img" aria-label="Lapoopyy">
      {LETTERS.map((l, i) => (
        <span key={i} aria-hidden className={l.color}>
          {l.char}
        </span>
      ))}
    </span>
  );
}

/**
 * Le nom de la boutique, comme sur la maquette de la barre : « Lapoopyy » multicolore et, centré dessous,
 * « — Store — » en bleu nuit, à 0,58 fois la taille du nom (la taille de base est celle du parent).
 * `light` : « Store » en blanc, pour un fond sombre (pied de page).
 */
export function StoreWordmark({ light = false, className = "" }: { light?: boolean; className?: string }) {
  return (
    <span className={`inline-flex flex-col items-center leading-none ${className}`} role="img" aria-label="Lapoopyy Store">
      <LapoopyyWordmark className="text-[1.73em]" />
      <span className={`whitespace-nowrap font-sans font-bold ${light ? "text-white" : "text-marine"}`} aria-hidden>
        — Store —
      </span>
    </span>
  );
}
