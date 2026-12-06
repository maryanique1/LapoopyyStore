/** Numéro inscrit sur l'enseigne : repli tant que le super admin n'en a pas saisi un, et sur les pages d'erreur (base injoignable). */
export const SIGN_PHONE = "+2290153765252";

/**
 * Numéros WhatsApp, enregistrés au format international (+229…).
 * Bénin : depuis fin 2024, les mobiles ont 10 chiffres et commencent par 01 ;
 * un ancien numéro à 8 chiffres reçoit ce préfixe 01. Aucun ancien numéro ne commençait par 0 :
 * « 01 53 76 52 » est un nouveau numéro incomplet, refusé (et non complété en un faux numéro).
 */
export function normalizeWhatsapp(input: string): string | null {
  let s = input.replace(/[\s.\-()/]/g, "");
  if (s.startsWith("00")) s = `+${s.slice(2)}`;
  if (!s.startsWith("+")) {
    if (/^01\d{8}$/.test(s)) s = `+229${s}`;
    else if (/^[1-9]\d{7}$/.test(s)) s = `+22901${s}`;
    else return null;
  }
  if (/^\+229\d{8}$/.test(s)) {
    if (s[4] === "0") return null;
    s = `+22901${s.slice(4)}`;
  }
  return /^\+[1-9]\d{7,14}$/.test(s) ? s : null;
}

/** Affichage lisible : +229 01 97 00 00 00 pour le Bénin, inchangé ailleurs. */
export function formatPhone(e164: string): string {
  const m = /^\+229(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(e164);
  return m ? `+229 ${m.slice(1).join(" ")}` : e164;
}
