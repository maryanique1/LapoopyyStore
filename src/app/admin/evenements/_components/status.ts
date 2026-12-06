import { BANNER_COLUMNS, LIVE_AFTER_HOURS, toBanner, toBeninInput, type Banner } from "@/lib/banners";
import { formatDateTime, type Tone } from "@/lib/format";
import type { BannerInitial } from "./banner-form";

/** Un événement tel que l'équipe le voit : la bannière, plus son état, ses clics et sa création. */
export type AdminBanner = Banner & { isActive: boolean; clicks: number; createdAt: string };

export const ADMIN_BANNER_COLUMNS = `${BANNER_COLUMNS}, is_active, clicks, created_at`;

export function toAdminBanner(r: Parameters<typeof toBanner>[0] & { is_active: boolean; clicks: number; created_at: string }): AdminBanner {
  return { ...toBanner(r), isActive: r.is_active, clicks: r.clicks, createdAt: r.created_at };
}

/** Où en est la bannière sur le site : désactivée, programmée, affichée, ou retirée (dates passées). */
export function displayStatus(b: AdminBanner, now: number): { label: string; tone: Tone; detail: string } {
  if (!b.isActive) return { label: "Désactivé", tone: "neutre", detail: "Retiré du site par l'équipe" };
  if (now < Date.parse(b.displayFrom)) return { label: "Programmé", tone: "ciel", detail: `Paraîtra le ${formatDateTime(b.displayFrom)}` };
  if (now >= Date.parse(b.displayUntil)) return { label: "Terminé", tone: "neutre", detail: `Retiré le ${formatDateTime(b.displayUntil)}` };
  return { label: "Sur le site", tone: "vert", detail: `Jusqu'au ${formatDateTime(b.displayUntil)}` };
}

/** Valeurs du formulaire de modification. Les dates d'affichage automatiques restent vides : elles suivront l'événement. */
export function formValues(b: AdminBanner, now: number): BannerInitial {
  const auto = Date.parse(b.endsAt) + (b.kind === "live" ? LIVE_AFTER_HOURS * 60 * 60 * 1000 : 0);
  return {
    id: b.id,
    kind: b.kind,
    title: b.title,
    message: b.message ?? "",
    platform: b.platform ?? "",
    link_url: b.linkUrl ?? "",
    button_label: b.buttonLabel ?? "",
    tone: b.tone,
    starts_at: toBeninInput(b.startsAt),
    ends_at: toBeninInput(b.endsAt),
    display_from: Date.parse(b.displayFrom) > now ? toBeninInput(b.displayFrom) : "",
    display_until: Date.parse(b.displayUntil) === auto ? "" : toBeninInput(b.displayUntil),
    priority: String(b.priority),
    is_active: b.isActive,
  };
}
