// « Lapoopyy » s'écrit toujours en lettres multicolores, comme sur le logo et l'enseigne :
// L, a jaune · p bleu · oo rose · p jaune · yy vert.
const LETTERS: { char: string; color: string }[] = [
  { char: "L", color: "text-jaune" },
  { char: "a", color: "text-jaune" },
  { char: "p", color: "text-ciel" },
  { char: "o", color: "text-rose" },
  { char: "o", color: "text-rose" },
  { char: "p", color: "text-jaune" },
  { char: "y", color: "text-vert" },
  { char: "y", color: "text-vert" },
];

export function LapoopyyWordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-titre font-bold tracking-tight ${className}`} aria-label="Lapoopyy">
      {LETTERS.map((l, i) => (
        <span key={i} aria-hidden className={l.color}>
          {l.char}
        </span>
      ))}
    </span>
  );
}
