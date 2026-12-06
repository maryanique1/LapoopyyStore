// Bénéfices (réservé au super admin) : catégories de dépenses, montants saisis, périodes du rapport.

export const EXPENSE_CATEGORIES = {
  transport: "Transport et livraison",
  douane: "Douane",
  emballage: "Emballage",
  publicite: "Publicité",
  loyer: "Loyer et charges",
  salaires: "Salaires",
  frais: "Frais Mobile Money et banque",
  autre: "Autre",
} as const;

export type ExpenseCategory = keyof typeof EXPENSE_CATEGORIES;

export function isExpenseCategory(value: string): value is ExpenseCategory {
  return Object.hasOwn(EXPENSE_CATEGORIES, value);
}

/** « 12 500 », « 12.500 » ou « 12500 F » → 12500 ; vide → null ; invalide → NaN. */
export function parseAmount(raw: string): number | null {
  const digits = raw.replace(/[\s.,]|f(cfa)?$/gi, "");
  if (!digits) return null;
  return /^\d{1,9}$/.test(digits) ? Number(digits) : Number.NaN;
}

/** Jour calendaire au Bénin (UTC+1 toute l'année) : « 2026-12-06 ». */
export function beninToday(now = Date.now()) {
  return new Date(now + 3_600_000).toISOString().slice(0, 10);
}

export const ISO_DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export const PERIODS = {
  mois: "Ce mois-ci",
  "mois-dernier": "Le mois dernier",
  annee: "Cette année",
  tout: "Depuis le début",
} as const;

export type PeriodKey = keyof typeof PERIODS;

/** Bornes d'une période (jours inclus), d'après le jour du Bénin. */
export function periodBounds(key: PeriodKey, today: string): { from: string; to: string } {
  const [y, m] = today.split("-").map(Number);
  const firstOf = (year: number, month: number) => new Date(Date.UTC(year, month - 1, 1)).toISOString().slice(0, 10);
  switch (key) {
    case "mois":
      return { from: firstOf(y, m), to: today };
    case "mois-dernier": {
      const lastDay = new Date(Date.UTC(y, m - 1, 0)).toISOString().slice(0, 10);
      return { from: firstOf(m === 1 ? y - 1 : y, m === 1 ? 12 : m - 1), to: lastDay };
    }
    case "annee":
      return { from: `${y}-01-01`, to: today };
    case "tout":
      return { from: "2020-01-01", to: today };
  }
}
