// Guide des tailles : correspondance entre les tailles en lettres (XS, S, M…), les tailles en chiffres (la stature
// de l'enfant, en cm : 92, 104, 116…) et l'âge. Repères des tailles enfant européennes ; une marque peut tailler
// un peu grand ou petit, d'où les mesures de chaque exemplaire quand elles sont connues.

export type SizeRow = { cm: number; age: string; months: [number, number]; letter: string | null };

const row = (cm: number, age: string, from: number, to: number, letter: string | null = null): SizeRow => ({ cm, age, months: [from, to], letter });

export const SIZE_ROWS: SizeRow[] = [
  row(50, "naissance", 0, 0),
  row(56, "1 mois", 1, 2),
  row(62, "3 mois", 3, 5),
  row(68, "6 mois", 6, 8),
  row(74, "9 mois", 9, 11),
  row(80, "12 mois", 12, 17),
  row(86, "18 mois", 18, 23),
  row(92, "2 ans", 24, 35, "XXS"),
  row(98, "3 ans", 36, 47, "XXS"),
  row(104, "4 ans", 48, 59, "XS"),
  row(110, "5 ans", 60, 71, "XS"),
  row(116, "6 ans", 72, 83, "S"),
  row(122, "7 ans", 84, 95, "S"),
  row(128, "8 ans", 96, 107, "M"),
  row(134, "9 ans", 108, 119, "M"),
  row(140, "10 ans", 120, 131, "L"),
  row(146, "11 ans", 132, 143, "L"),
  row(152, "12 ans", 144, 155, "XL"),
  row(158, "13 ans", 156, 167, "XL"),
];

export const LETTERS = ["XXS", "XS", "S", "M", "L", "XL"] as const;

/** Les tailles en lettres, avec leurs tailles en chiffres et leurs âges. */
export const LETTER_GUIDE = LETTERS.map((letter) => {
  const rows = SIZE_ROWS.filter((r) => r.letter === letter);
  return {
    letter,
    cm: `${rows[0].cm} – ${rows.at(-1)!.cm}`,
    age: `${rows[0].age.replace(" ans", "")} – ${rows.at(-1)!.age}`,
    months: [rows[0].months[0], rows.at(-1)!.months[1]] as [number, number],
  };
});

/** Tailles proposées à la saisie dans le back-office. */
export const STANDARD_SIZES = [...LETTERS, ...SIZE_ROWS.map((r) => String(r.cm)), "Taille unique"];

function letterOf(text: string) {
  const t = text.trim().toUpperCase().replace(/^TAILLE\s+/, "");
  return (LETTERS as readonly string[]).includes(t) ? t : null;
}

function cmOf(text: string) {
  const m = text.trim().match(/^(?:T\.?\s*)?(\d{2,3})(?:\s*cm)?$/i);
  return m ? SIZE_ROWS.find((r) => r.cm === Number(m[1])) ?? null : null;
}

/**
 * Ce qu'une taille veut dire : « S » → « 116 – 122 cm · 6 – 7 ans » ; « 116 » → « Taille S · 6 ans » ;
 * « 68 » → « 6 mois ». `null` pour une pointure, « Taille unique » ou un texte libre.
 */
export function sizeHint(text: string | null) {
  if (!text) return null;
  const letter = letterOf(text);
  if (letter) {
    const g = LETTER_GUIDE.find((x) => x.letter === letter)!;
    return `${g.cm} cm · ${g.age}`;
  }
  const r = cmOf(text);
  if (r) return r.letter ? `Taille ${r.letter} · ${r.age}` : r.age;
  return null;
}

/** Âge couvert, en mois, d'après une taille en lettres ou en chiffres (sinon null). */
export function sizeMonths(text: string | null): [number, number] | null {
  if (!text) return null;
  const letter = letterOf(text);
  if (letter) return LETTER_GUIDE.find((x) => x.letter === letter)!.months;
  return cmOf(text)?.months ?? null;
}

/** Deux tailles qui se correspondent : « S » et « 116 » ou « 122 » ; sinon le même texte. */
export function sameSize(a: string, b: string) {
  if (a.trim().toLowerCase() === b.trim().toLowerCase()) return true;
  const la = letterOf(a) ?? cmOf(a)?.letter ?? null;
  const lb = letterOf(b) ?? cmOf(b)?.letter ?? null;
  return la !== null && la === lb;
}
