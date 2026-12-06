import type { ComponentType } from "react";
import type { SocialKey, Socials } from "@/lib/shop-settings";

// Réseaux de la boutique : liens réglés dans « Paramètres boutique » (getShopInfo).
// Les icônes sont dessinées ici : la bibliothèque d'icônes du site n'a pas les logos des marques.

type IconProps = { className?: string };

export function FacebookIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M13.5 21v-7.5h2.53l.38-2.94H13.5V8.69c0-.85.24-1.43 1.46-1.43h1.55V4.63a20.8 20.8 0 0 0-2.27-.12c-2.25 0-3.79 1.37-3.79 3.89v2.16H7.9v2.94h2.55V21Z" />
    </svg>
  );
}

export function InstagramIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.1" cy="6.9" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

const TIKTOK_NOTE =
  "M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48Z";

export function TikTokIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d={TIKTOK_NOTE} fill="#25f4ee" transform="translate(-0.7 -0.7)" />
      <path d={TIKTOK_NOTE} fill="#fe2c55" transform="translate(0.7 0.7)" />
      <path d={TIKTOK_NOTE} fill="currentColor" />
    </svg>
  );
}

/** La bulle et le combiné de WhatsApp. */
export function WhatsAppIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" aria-hidden>
      <path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719" />
      <path
        transform="translate(7.2 7.2) scale(0.4)"
        fill="currentColor"
        stroke="none"
        d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384"
      />
    </svg>
  );
}

export type Social = { name: string; href: string; bg: string; Icon: ComponentType<IconProps> };

const NETWORKS: Record<SocialKey, Omit<Social, "href">> = {
  facebook: { name: "Facebook", bg: "bg-[#1877f2]", Icon: FacebookIcon },
  instagram: {
    name: "Instagram",
    bg: "bg-[radial-gradient(circle_at_30%_107%,#fdf497_0%,#fdf497_5%,#fd5949_45%,#d6249f_60%,#285aeb_90%)]",
    Icon: InstagramIcon,
  },
  tiktok: { name: "TikTok", bg: "bg-black", Icon: TikTokIcon },
};

/** Les réseaux renseignés (un lien vide masque le réseau), dans l'ordre Facebook, Instagram, TikTok. */
export function socialLinks(socials: Socials): Social[] {
  return (Object.keys(NETWORKS) as SocialKey[]).flatMap((k) => (socials[k] ? [{ ...NETWORKS[k], href: socials[k] }] : []));
}

/** Pastille ronde d'un réseau, ouverte dans un nouvel onglet. `className` règle la taille (size-*). */
export function SocialButton({ social: { name, href, bg, Icon }, className = "size-11" }: { social: Social; className?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Lapoopyy Store sur ${name}`}
      className={`grid shrink-0 place-items-center rounded-full text-white shadow-md shadow-black/15 transition hover:-translate-y-0.5 hover:brightness-110 ${bg} ${className}`}
    >
      <Icon className="size-[55%]" />
    </a>
  );
}
