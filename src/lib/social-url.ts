import type { SocialKey } from "@/lib/shop-settings";

const SOCIAL_HOSTS: Record<SocialKey, RegExp> = {
  facebook: /(^|\.)(facebook\.com|fb\.com|fb\.me)$/,
  instagram: /(^|\.)instagram\.com$/,
  tiktok: /(^|\.)tiktok\.com$/,
};

/**
 * Lien d'un réseau saisi dans « Paramètres boutique » : vide (réseau masqué), l'adresse complète en https,
 * ou null si ce n'est pas une page de ce réseau (« www.instagram.com/… » sans https:// est accepté).
 */
export function socialUrl(raw: string, key: SocialKey): string | null {
  const value = raw.trim();
  if (!value) return "";
  if (value.length > 200) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    if (!SOCIAL_HOSTS[key].test(url.hostname)) return null;
    url.protocol = "https:";
    return url.toString();
  } catch {
    return null;
  }
}
