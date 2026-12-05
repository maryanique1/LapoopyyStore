// Recherche dans le catalogue, mot à mot : chaque mot cherché doit se retrouver dans l'article (nom, marque,
// description, catégorie, fille ou garçon, tailles et âges), dans n'importe quel ordre.
// Sans accents ni majuscules, au singulier : « bebe ensembles » trouve « Ensemble bébé » de la catégorie « Bébés ».

/** Mots qui ne disent rien de l'article cherché : ignorés. */
const IGNORED = new Set([
  "a", "au", "aux", "avec", "d", "de", "des", "du", "en", "et", "l", "la", "le", "les", "ou", "par", "pour", "sans", "sur", "un", "une",
  "enfant", "taille", "pointure", "article", "lapoopyy", "store",
]);

/** « Bébés & Garçons » → « bebes garcons » */
function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Le singulier, à peu près : « robes » → « robe », « chapeaux » → « chapeau ». */
function singular(word: string) {
  return word.length > 3 ? word.replace(/[sx]$/, "") : word;
}

function words(text: string) {
  return normalize(text).split(" ").filter(Boolean).map(singular);
}

/** Les mots d'une recherche, prêts à comparer. Vide : pas de recherche. */
export function searchTerms(query: string) {
  return [...new Set(words(query).filter((w) => !IGNORED.has(w)))];
}

function found(term: string, haystack: string[]) {
  return haystack.some((w) => (/^\d+$/.test(term) ? w === term : w.startsWith(term)));
}

/**
 * Vrai si chaque mot cherché commence un mot de l'article (« ensem » trouve « ensemble »).
 * Un nombre doit être exact : « 4 » ne trouve pas « 40 ».
 */
export function matchesSearch(fields: (string | null | undefined)[], terms: string[]) {
  if (terms.length === 0) return true;
  const haystack = words(fields.filter(Boolean).join(" "));
  return terms.every((t) => found(t, haystack));
}

/** Combien de mots cherchés sont dans le nom de l'article : les articles qui en ont le plus passent devant. */
export function nameScore(name: string, terms: string[]) {
  const haystack = words(name);
  return terms.filter((t) => found(t, haystack)).length;
}
