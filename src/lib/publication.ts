// Règles de publication, vérifiées par la base (PUBLICATION_INCOMPLETE:photo,prix…) : message lisible pour l'équipe.

const MISSING: Record<string, string> = {
  categorie: "une catégorie",
  prix: "un prix (ou « Prix sur demande »)",
  photo: "au moins une photo",
  exemplaire: "au moins un exemplaire",
  stock: "un exemplaire en stock",
};

/** Ce qui manque, d'après l'erreur de la base ; null si ce n'est pas une erreur de publication. */
function missingFrom(message: string): string[] | null {
  const m = /PUBLICATION_INCOMPLETE:([a-z,]+)/.exec(message);
  return m ? m[1].split(",").map((k) => MISSING[k] ?? k) : null;
}

/** Une modification refusée parce que l'article est en ligne. */
export function publicationKeepMessage(message: string): string | null {
  const missing = missingFrom(message);
  if (!missing) return null;
  return `Un article en ligne doit garder ${missing.join(", ")}. Pour ce changement, retirez-le d'abord du site (« Retirer du site »).`;
}

/** Une mise en ligne refusée. */
export function publicationMissingMessage(message: string): string | null {
  const missing = missingFrom(message);
  return missing ? `Pour mettre l'article en ligne, il manque ${missing.join(", ")}.` : null;
}
