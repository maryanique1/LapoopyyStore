import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarClock, Megaphone, MousePointerClick, Plus, Radio } from "lucide-react";
import { PageSkeleton } from "@/components/dashboard/skeleton";
import { ButtonLink, Card, EmptyState, KpiTile, PageHeader, Pill, Table, td } from "@/components/dashboard/ui";
import { FormMessage } from "@/components/forms";
import { requireAdmin } from "@/lib/auth/session";
import { KIND_LABEL, phaseText, PRIORITY_LABEL } from "@/lib/banners";
import { formatDateTime, formatNumber } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { BannerToggle } from "./_components/banner-controls";
import { ADMIN_BANNER_COLUMNS, displayStatus, toAdminBanner, type AdminBanner } from "./_components/status";

export const metadata: Metadata = { title: "Événements" };

const SWATCH: Record<AdminBanner["tone"], string> = {
  rose: "bg-[#e0177f]",
  jaune: "bg-jaune-vif",
  ciel: "bg-ciel-vif",
  vert: "bg-vert-vif",
  marine: "bg-marine",
};

export default function EventsPage({ searchParams }: PageProps<"/admin/evenements">) {
  return (
    <Suspense fallback={<PageSkeleton tiles={3} blocks={1} />}>
      <EventsView searchParams={searchParams} />
    </Suspense>
  );
}

async function EventsView({ searchParams }: Pick<PageProps<"/admin/evenements">, "searchParams">) {
  await requireAdmin("/admin/evenements");
  const params = await searchParams;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("banners")
    .select(ADMIN_BANNER_COLUMNS)
    .is("deleted_at", null)
    .order("display_until", { ascending: false })
    .limit(200);
  if (error) throw new Error(`Événements : ${error.message}`);
  const now = new Date().getTime(); // heure de la requête (page dynamique)
  const all = (data ?? []).map(toAdminBanner);

  // Sur le site d'abord (par priorité), puis les programmés (le plus proche d'abord), puis le reste (le plus récent d'abord).
  const rank = (b: AdminBanner) => ({ "Sur le site": 0, Programmé: 1, Désactivé: 2, Terminé: 3 })[displayStatus(b, now).label] ?? 4;
  const banners = [...all].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (rank(a) === 0 ? b.priority - a.priority : 0) ||
      (rank(a) === 1 ? Date.parse(a.displayFrom) - Date.parse(b.displayFrom) : Date.parse(b.displayUntil) - Date.parse(a.displayUntil)),
  );
  const online = banners.filter((b) => rank(b) === 0).length;
  const planned = banners.filter((b) => rank(b) === 1).length;
  const clicks = banners.reduce((sum, b) => sum + b.clicks, 0);

  return (
    <>
      <PageHeader
        title="Événements"
        subtitle="Lives, promotions, déstockages, annonces : chaque événement devient une bannière en haut du site, publiée et retirée aux dates prévues."
        actions={
          <ButtonLink href="/admin/evenements/nouveau" icon={<Plus />}>
            Nouvel événement
          </ButtonLink>
        }
      />

      {params.supprime === "1" && (
        <div className="mb-6">
          <FormMessage success="Événement supprimé : la bannière a quitté le site." />
        </div>
      )}
      {params.erreur === "1" && (
        <div className="mb-6">
          <FormMessage error="L'événement n'a pas pu être modifié : rien n'a changé. Réessayez." />
        </div>
      )}

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <KpiTile icon={<Megaphone />} tone="vert" label="Sur le site en ce moment" value={formatNumber(online)} />
        <KpiTile icon={<CalendarClock />} tone="ciel" label="Programmés" value={formatNumber(planned)} hint="Ils paraîtront d'eux-mêmes, à leur date." />
        <KpiTile
          icon={<MousePointerClick />}
          tone="rose"
          label="Clics sur les bannières"
          value={formatNumber(clicks)}
          hint="Un clic compté par appareil et par jour."
        />
      </div>

      <Card title="Tous les événements" subtitle={`${formatNumber(banners.length)} événement${banners.length > 1 ? "s" : ""}`} padded={banners.length === 0}>
        {banners.length === 0 ? (
          <EmptyState
            icon={<Radio />}
            title="Aucun événement pour l'instant"
            action={
              <ButtonLink href="/admin/evenements/nouveau" icon={<Plus />}>
                Créer le premier
              </ButtonLink>
            }
          >
            Un live sur TikTok samedi soir, une promotion, un déstockage : renseignez-le ici, la bannière paraît sur le site aux
            dates prévues.
          </EmptyState>
        ) : (
          <Table caption="Événements" head={["Événement", "Dates", "Sur le site", "Priorité", "Clics", ""]}>
            {banners.map((b) => {
              const status = displayStatus(b, now);
              const shown = status.label === "Sur le site";
              return (
                <tr key={b.id} className="relative">
                  <td className={td}>
                    <div className="flex items-center gap-3">
                      <span className={`size-9 shrink-0 rounded-xl ${SWATCH[b.tone]}`} aria-hidden />
                      <div className="min-w-0">
                        <Link
                          href={`/admin/evenements/${b.id}`}
                          className="block max-w-64 truncate font-bold text-encre after:absolute after:inset-0 hover:text-ciel-fonce"
                        >
                          {b.title}
                        </Link>
                        <p className="text-xs font-semibold text-gris">
                          {KIND_LABEL[b.kind]}
                          {b.platform && ` · ${b.platform}`}
                          {b.kind === "live" && shown && ` · ${phaseText(b, now).badge}`}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className={`${td} whitespace-nowrap text-gris`}>
                    {formatDateTime(b.startsAt)}
                    <span className="block text-xs">→ {formatDateTime(b.endsAt)}</span>
                  </td>
                  <td className={td}>
                    <Pill tone={status.tone}>{status.label}</Pill>
                    <span className="mt-1 block whitespace-nowrap text-xs text-gris">{status.detail}</span>
                  </td>
                  <td className={`${td} text-gris`}>{PRIORITY_LABEL[b.priority]}</td>
                  <td className={`${td} font-bold tabular-nums text-encre`}>{formatNumber(b.clicks)}</td>
                  <td className={`${td} relative z-10 text-right`}>
                    {status.label !== "Terminé" && <BannerToggle id={b.id} active={b.isActive} />}
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>
    </>
  );
}
