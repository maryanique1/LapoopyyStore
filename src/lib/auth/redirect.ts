/**
 * Adresse de retour après connexion (?suite=…) : uniquement un chemin du site,
 * jamais une adresse externe (évite les redirections vers un site piégé).
 */
export function safeNext(value: FormDataEntryValue | string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim();
  if (!v.startsWith("/") || v.startsWith("//") || v.startsWith("/\\")) return null;
  return v;
}
