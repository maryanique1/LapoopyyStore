const BASE = "http://lapoopyy.invalid";

/**
 * Adresse de retour après connexion (?suite=…) : uniquement un chemin du site,
 * jamais une adresse externe (évite les redirections vers un site piégé).
 * L'adresse est lue comme le navigateur la lira : « /\t/site.com » ou « /\\site.com » donnent un autre site, donc refusés.
 */
export function safeNext(value: FormDataEntryValue | string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim();
  if (!v.startsWith("/")) return null;
  try {
    const url = new URL(v, BASE);
    if (url.origin !== BASE) return null;
    return url.pathname + url.search + url.hash;
  } catch {
    return null;
  }
}
