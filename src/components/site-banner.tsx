"use client";

import { useEffect, useState, useSyncExternalStore, type ComponentType, type ReactNode } from "react";
import { X } from "lucide-react";
import { FacebookIcon, InstagramIcon, TikTokIcon, WhatsAppIcon } from "@/components/social-links";
import { bannerPhase, DEFAULT_BUTTON, phaseText, visibleBanners, type Banner, type BannerTone } from "@/lib/banners";

// Bannière des événements (live, promotion, déstockage, annonce), au-dessus de l'en-tête de toutes les pages du site.
// L'état (« À venir », « En direct », « Terminé ») suit l'horloge ; plusieurs bannières défilent, la plus prioritaire d'abord.

/** Couleurs lisibles (contraste AA) : texte blanc sur les fonds foncés, bleu marine sur les fonds vifs. */
const TONES: Record<BannerTone, { bar: string; badge: string; button: string; close: string; dot: string }> = {
  rose: {
    bar: "bg-[#e0177f] text-white",
    badge: "bg-white text-[#b80f66]",
    button: "bg-white text-[#b80f66] hover:bg-rose-pale",
    close: "hover:bg-white/15",
    dot: "bg-white",
  },
  jaune: {
    bar: "bg-jaune-vif text-marine",
    badge: "bg-marine text-white",
    button: "bg-marine text-white hover:bg-marine/90",
    close: "hover:bg-marine/10",
    dot: "bg-marine",
  },
  ciel: {
    bar: "bg-ciel-vif text-marine",
    badge: "bg-marine text-white",
    button: "bg-white text-marine hover:bg-ciel-pale",
    close: "hover:bg-marine/10",
    dot: "bg-marine",
  },
  vert: {
    bar: "bg-vert-vif text-marine",
    badge: "bg-marine text-white",
    button: "bg-marine text-white hover:bg-marine/90",
    close: "hover:bg-marine/10",
    dot: "bg-marine",
  },
  marine: {
    bar: "bg-marine text-white",
    badge: "bg-jaune-vif text-marine",
    button: "bg-jaune-vif text-marine hover:brightness-105",
    close: "hover:bg-white/15",
    dot: "bg-white",
  },
};

const PLATFORM_ICON: Record<string, ComponentType<{ className?: string }>> = {
  tiktok: TikTokIcon,
  facebook: FacebookIcon,
  instagram: InstagramIcon,
  whatsapp: WhatsAppIcon,
};

/** Une bannière tourne toutes les 7 secondes quand il y en a plusieurs. */
const ROTATE_MS = 7000;

// --- Horloge (relue toutes les 30 s) et bannières fermées (pour la visite) ---------------------------------------

let clock = typeof window === "undefined" ? 0 : Date.now();
function subscribeClock(onChange: () => void) {
  clock = Date.now();
  const timer = setInterval(() => {
    clock = Date.now();
    onChange();
  }, 30_000);
  return () => clearInterval(timer);
}
const getClock = () => clock;

const CLOSED_KEY = "lapoopyy-bannieres-fermees";
const CLOSED_EVENT = "lapoopyy-bannieres";
function subscribeClosed(onChange: () => void) {
  window.addEventListener(CLOSED_EVENT, onChange);
  return () => window.removeEventListener(CLOSED_EVENT, onChange);
}
function getClosed() {
  try {
    return sessionStorage.getItem(CLOSED_KEY) ?? "";
  } catch {
    return "";
  }
}

/**
 * Les bannières du site. `readAt` : l'heure où le serveur les a lues, pour un premier affichage identique au sien.
 * Fermées par le visiteur, elles reviennent à sa prochaine visite, ou dès qu'une nouvelle bannière paraît.
 */
export function SiteBanner({ banners, readAt }: { banners: Banner[]; readAt: number }) {
  const now = useSyncExternalStore(subscribeClock, getClock, () => readAt);
  const closed = useSyncExternalStore(subscribeClosed, getClosed, () => "");
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const list = visibleBanners(banners, now);
  const signature = list.map((b) => b.id).join(",");

  useEffect(() => {
    if (list.length < 2 || paused) return;
    const timer = setInterval(() => setIndex((i) => i + 1), ROTATE_MS);
    return () => clearInterval(timer);
  }, [list.length, paused]);

  if (!list.length || closed === signature) return null;
  const position = index % list.length;

  function close() {
    try {
      sessionStorage.setItem(CLOSED_KEY, signature);
    } catch {}
    window.dispatchEvent(new Event(CLOSED_EVENT));
  }

  return (
    <div
      data-site-banner=""
      role="region"
      aria-label="Annonces de la boutique"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <BannerBar banner={list[position]} now={now}>
        {list.length > 1 && (
          <div className="absolute right-12 top-1/2 hidden -translate-y-1/2 gap-0.5 sm:flex">
            {list.map((b, i) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Annonce ${i + 1} sur ${list.length} : ${b.title}`}
                aria-current={i === position}
                className="grid size-5 place-items-center"
              >
                <span className={`block size-1.5 rounded-full ${TONES[list[position].tone].dot} ${i === position ? "" : "opacity-35"}`} />
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          onClick={close}
          aria-label="Fermer les annonces"
          className={`absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full transition sm:right-3 ${TONES[list[position].tone].close}`}
        >
          <X className="size-4.5" aria-hidden />
        </button>
      </BannerBar>
    </div>
  );
}

/** Aperçu du back-office : la bannière telle qu'elle paraîtra sur le site, à l'instant choisi. */
export function BannerPreview({ banner, now }: { banner: Banner; now: number }) {
  return (
    <div className="overflow-hidden rounded-xl ring-1 ring-ligne">
      <BannerBar banner={banner} now={now} preview>
        <span className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full sm:right-3" aria-hidden>
          <X className="size-4.5" />
        </span>
      </BannerBar>
    </div>
  );
}

function BannerBar({ banner, now, preview = false, children }: { banner: Banner; now: number; preview?: boolean; children?: ReactNode }) {
  const tone = TONES[banner.tone];
  const { badge, detail } = phaseText(banner, now);
  const phase = bannerPhase(banner, now);
  const onAir = banner.kind === "live" && phase === "en_cours";
  const Icon = banner.platform ? PLATFORM_ICON[banner.platform.toLowerCase()] : undefined;
  // Un live fini : on ne le rejoint plus, on suit la page.
  const ended = banner.kind === "live" && phase === "termine";
  const label = ended ? (banner.platform ? `Suivre sur ${banner.platform}` : "Voir la page") : banner.buttonLabel || DEFAULT_BUTTON[banner.kind];
  const external = Boolean(banner.linkUrl?.startsWith("https://"));
  const buttonClass = `shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-xs font-extrabold shadow-sm transition sm:px-4 sm:py-1.5 sm:text-sm ${tone.button}`;

  return (
    <div className={`relative h-14 sm:h-11 ${tone.bar}`}>
      <div
        key={banner.id}
        className="mx-auto flex h-full max-w-7xl items-center gap-3 pl-3 pr-11 transition-opacity duration-500 starting:opacity-0 sm:justify-center sm:pl-6 sm:pr-24"
      >
        <div className="min-w-0 flex-1 sm:flex sm:flex-none sm:items-center sm:gap-3">
          <p className="flex min-w-0 items-center gap-2">
            <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wide ${tone.badge}`}>
              {onAir && (
                <span className="relative flex size-2" aria-hidden>
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-60 motion-reduce:hidden" />
                  <span className="relative inline-flex size-2 rounded-full bg-current" />
                </span>
              )}
              {badge}
            </span>
            {Icon && <Icon className="size-4 shrink-0" />}
            <strong className="truncate text-[15px] font-extrabold">{banner.title}</strong>
            {banner.message && <span className="hidden truncate text-sm font-semibold opacity-90 xl:inline">— {banner.message}</span>}
          </p>
          {/* Sur téléphone : la précision et le bouton sur la deuxième ligne, le titre a toute la largeur. */}
          <div className="mt-1 flex min-w-0 items-center gap-2 sm:mt-0 sm:gap-3">
            <p className="min-w-0 flex-1 truncate text-[13px] font-semibold opacity-90 sm:flex-none sm:text-sm">
              <span className="hidden sm:inline" aria-hidden>
                ·{" "}
              </span>
              {detail}
            </p>
            {banner.linkUrl &&
              (preview ? (
                <span className={buttonClass}>{label}</span>
              ) : (
                <a
                  href={`/b/${banner.id}`}
                  rel={external ? "nofollow noopener" : "nofollow"}
                  target={external ? "_blank" : undefined}
                  className={buttonClass}
                >
                  {label}
                </a>
              ))}
          </div>
        </div>
      </div>
      {children}
    </div>
  );
}
