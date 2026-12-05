/** Réponse d'une action de formulaire : message général, erreurs par champ, valeurs à réafficher. */
export type FormState = {
  error?: string;
  success?: string;
  fieldErrors?: Partial<Record<string, string>>;
  values?: Record<string, string>;
};

export const initialFormState: FormState = {};
