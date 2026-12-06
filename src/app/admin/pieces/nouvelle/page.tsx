import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { PageSkeleton } from "@/components/dashboard/skeleton";
import { Card, PageHeader } from "@/components/dashboard/ui";
import { requireAdmin } from "@/lib/auth/session";
import { getAdminCategories } from "@/lib/categories";
import { ProductForm } from "../_components/product-form";

export const metadata: Metadata = { title: "Nouvel article" };

export default function NewArticlePage() {
  return (
    <Suspense fallback={<PageSkeleton tiles={0} blocks={1} />}>
      <NewArticle />
    </Suspense>
  );
}

async function NewArticle() {
  await requireAdmin("/admin/pieces/nouvelle");
  const categories = await getAdminCategories();

  return (
    <>
      <Link href="/admin/pieces" className="mb-3 inline-flex items-center gap-1.5 text-sm font-bold text-gris hover:text-encre">
        <ArrowLeft className="size-4" aria-hidden />
        Articles
      </Link>
      <PageHeader title="Nouvel article" subtitle="Étape 1 sur 2 : les informations et les exemplaires. Étape 2 : les photos, puis la mise en ligne." />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Informations">
          <ProductForm categories={categories} />
        </Card>
        <Card title="Bon à savoir">
          <ul className="space-y-3 text-sm text-gris">
            <li>
              <b className="text-encre">Description</b> : elle s&apos;affiche sous la photo dans le catalogue. Matière, coupe, détails :
              ce qu&apos;un parent veut savoir avant d&apos;acheter.
            </li>
            <li>
              <b className="text-encre">Exemplaire</b> : une taille de l&apos;article, avec sa quantité. La plupart des articles
              n&apos;en ont qu&apos;un.
            </li>
            <li>
              <b className="text-encre">Mannequin</b> : à l&apos;étape 2, les photos du mannequin prises tout autour (24 à 36 vues)
              font tourner l&apos;article à 360° sur le site. Un fond blanc ou uni se fond dans le décor.
            </li>
            <li>
              <b className="text-encre">Brouillon</b> : l&apos;article reste invisible sur le site tant que vous ne le mettez pas en
              ligne.
            </li>
          </ul>
        </Card>
      </div>
    </>
  );
}
