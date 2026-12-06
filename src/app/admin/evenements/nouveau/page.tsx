import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { PageSkeleton } from "@/components/dashboard/skeleton";
import { Card, PageHeader } from "@/components/dashboard/ui";
import { requireAdmin } from "@/lib/auth/session";
import { DEFAULT_TONE, toBeninInput } from "@/lib/banners";
import { BannerForm } from "../_components/banner-form";
import { Tips } from "../_components/tips";

export const metadata: Metadata = { title: "Nouvel événement" };

export default function NewEventPage() {
  return (
    <Suspense fallback={<PageSkeleton tiles={0} blocks={1} />}>
      <NewEvent />
    </Suspense>
  );
}

const HOUR = 60 * 60 * 1000;

async function NewEvent() {
  await requireAdmin("/admin/evenements/nouveau");
  // Proposé : demain à 20 h (heure du Bénin), pendant 2 heures.
  const now = new Date().getTime(); // heure de la requête (page dynamique)
  const tomorrow = toBeninInput(new Date(now + 24 * HOUR).toISOString()).slice(0, 10);

  return (
    <>
      <Link href="/admin/evenements" className="mb-3 inline-flex items-center gap-1.5 text-sm font-bold text-gris hover:text-encre">
        <ArrowLeft className="size-4" aria-hidden />
        Événements
      </Link>
      <PageHeader title="Nouvel événement" subtitle="Renseignez l'événement : la bannière est créée, et paraît sur le site aux dates prévues." />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2" title="L'événement">
          <BannerForm
            now={now}
            initial={{
              kind: "live",
              title: "",
              message: "",
              platform: "",
              link_url: "",
              button_label: "",
              tone: DEFAULT_TONE.live,
              starts_at: `${tomorrow}T20:00`,
              ends_at: `${tomorrow}T22:00`,
              display_from: "",
              display_until: "",
              priority: "2",
              is_active: true,
            }}
          />
        </Card>
        <Tips />
      </div>
    </>
  );
}
