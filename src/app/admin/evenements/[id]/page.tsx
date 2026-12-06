import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, MousePointerClick } from "lucide-react";
import { PageSkeleton } from "@/components/dashboard/skeleton";
import { Card, PageHeader, Pill } from "@/components/dashboard/ui";
import { FormMessage } from "@/components/forms";
import { requireAdmin } from "@/lib/auth/session";
import { KIND_LABEL, phaseText } from "@/lib/banners";
import { formatDateTime, formatNumber } from "@/lib/format";
import { UUID_RE } from "@/lib/order-errors";
import { createClient } from "@/lib/supabase/server";
import { BannerToggle, DeleteBannerButton } from "../_components/banner-controls";
import { BannerForm } from "../_components/banner-form";
import { ADMIN_BANNER_COLUMNS, displayStatus, formValues, toAdminBanner } from "../_components/status";
import { Tips } from "../_components/tips";

export const metadata: Metadata = { title: "Événement" };

export default function EventPage({ params, searchParams }: PageProps<"/admin/evenements/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton tiles={0} blocks={2} />}>
      <EventView params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function EventView({ params, searchParams }: PageProps<"/admin/evenements/[id]">) {
  const { id } = await params;
  const user = await requireAdmin(`/admin/evenements/${id}`);
  if (!UUID_RE.test(id)) notFound();
  const query = await searchParams;

  const { data, error } = await (await createClient())
    .from("banners")
    .select(ADMIN_BANNER_COLUMNS)
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw new Error(`Événement : ${error.message}`);
  if (!data) notFound();
  const banner = toAdminBanner(data);
  const now = new Date().getTime(); // heure de la requête (page dynamique)
  const status = displayStatus(banner, now);
  const shown = status.label === "Sur le site";

  return (
    <>
      <Link href="/admin/evenements" className="mb-3 inline-flex items-center gap-1.5 text-sm font-bold text-gris hover:text-encre">
        <ArrowLeft className="size-4" aria-hidden />
        Événements
      </Link>
      <PageHeader
        title={banner.title}
        subtitle={`${KIND_LABEL[banner.kind]}${banner.platform ? ` sur ${banner.platform}` : ""} · créé le ${formatDateTime(banner.createdAt)}`}
      />

      {query.cree === "1" && (
        <div className="mb-6">
          <FormMessage success="Événement créé : la bannière paraît sur le site aux dates prévues." />
        </div>
      )}
      {query.erreur === "1" && (
        <div className="mb-6">
          <FormMessage error="L'événement n'a pas pu être modifié : rien n'a changé. Réessayez." />
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2" title="L'événement">
          <BannerForm initial={formValues(banner, now)} now={now} />
        </Card>

        <div className="space-y-6">
          <Card title="Sur le site">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <Pill tone={status.tone}>{status.label}</Pill>
                <p className="mt-1.5 text-sm text-gris">{status.detail}</p>
                {shown && <p className="mt-1 text-sm font-semibold text-encre">Bannière : « {phaseText(banner, now).badge} »</p>}
              </div>
              {status.label !== "Terminé" && <BannerToggle id={banner.id} active={banner.isActive} fromCard />}
            </div>
          </Card>

          <Card title="Statistiques">
            <div className="flex items-center gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-rose-pale text-rose-fonce" aria-hidden>
                <MousePointerClick className="size-6" />
              </span>
              <div>
                <p className="font-titre text-3xl font-semibold leading-none text-marine tabular-nums">{formatNumber(banner.clicks)}</p>
                <p className="mt-1 text-sm text-gris">
                  clic{banner.clicks > 1 ? "s" : ""} sur le bouton de la bannière
                </p>
              </div>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-gris">
              Un clic est compté une fois par appareil et par jour.
              {!banner.linkUrl && " Cette bannière n'a pas de bouton : ajoutez un lien pour compter les clics."}
            </p>
          </Card>

          {user.role === "super_admin" && (
            <Card title="Supprimer">
              <p className="mb-4 text-sm text-gris">La bannière quitte le site et la liste des événements. L&apos;événement reste en base, au journal.</p>
              <DeleteBannerButton id={banner.id} title={banner.title} />
            </Card>
          )}

          <Tips />
        </div>
      </div>
    </>
  );
}
