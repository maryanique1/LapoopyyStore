import { STANDARD_SIZES } from "@/lib/size-guide";

export const SIZE_LIST_ID = "tailles-standard";

/** Suggestions des champs « Taille » du back-office (lettres, chiffres en cm, taille unique). Une fois par page. */
export function SizeDatalist() {
  return (
    <datalist id={SIZE_LIST_ID}>
      {STANDARD_SIZES.map((s) => (
        <option key={s} value={s} />
      ))}
    </datalist>
  );
}
