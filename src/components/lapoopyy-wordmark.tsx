// « Lapoopyy » s'écrit toujours en lettres multicolores, comme sur l'enseigne (charte, 10.2).
const LETTERS: { char: string; color: string }[] = [
  { char: "L", color: "text-jaune" },
  { char: "a", color: "text-jaune" },
  { char: "p", color: "text-ciel" },
  { char: "o", color: "text-rose" },
  { char: "o", color: "text-rose" },
  { char: "p", color: "text-ciel" },
  { char: "y", color: "text-vert" },
  { char: "y", color: "text-vert" },
];

export function LapoopyyWordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-titre font-black tracking-tight ${className}`} aria-label="Lapoopyy">
      {LETTERS.map((l, i) => (
        <span key={i} aria-hidden className={l.color}>
          {l.char}
        </span>
      ))}
    </span>
  );
}
