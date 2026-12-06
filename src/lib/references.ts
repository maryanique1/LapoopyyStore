/** Référence d'une étiquette : LP-014, LP-014-2, LP-140A… (la base donne la suivante à chaque nouvel exemplaire). */
export const REFERENCE_RE = /^[A-Z]{2,4}-[A-Z0-9]{1,12}(?:-[A-Z0-9]{1,6})?$/;

/** Le lien que porte le QR code d'une étiquette (court, pour un QR code peu dense, lisible même petit). */
export function labelPath(reference: string) {
  return `/e/${encodeURIComponent(reference)}`;
}

/**
 * Le texte lu dans un QR code → la référence de l'étiquette (LP-211-2), ou null si ce n'en est pas une.
 * Le QR code porte le lien https://…/e/LP-211-2 ; une référence tapée ou scannée seule est acceptée aussi.
 */
export function referenceFromCode(text: string): string | null {
  const raw = text.trim();
  const fromLink = /\/e\/([^/?#\s]+)/i.exec(raw);
  let ref = fromLink ? fromLink[1] : raw;
  try {
    ref = decodeURIComponent(ref);
  } catch {
    return null;
  }
  ref = ref.trim().toUpperCase();
  return REFERENCE_RE.test(ref) ? ref : null;
}
