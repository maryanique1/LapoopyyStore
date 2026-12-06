import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, CheckCircle2, Circle, ExternalLink, Printer } from "lucide-react";
import { QrCode } from "@/components/dashboard/qr-code";
import { PageSkeleton } from "@/components/dashboard/skeleton";
import { ButtonLink, Card, PageHeader, Pill } from "@/components/dashboard/ui";
import { requireAdmin } from "@/lib/auth/session";
import { AUDIENCE_LABEL, PRODUCT_STATUS, type ProductStatus } from "@/lib/catalogue";
import { getAdminCategories } from "@/lib/categories";
import { siteUrl } from "@/lib/env";
import { formatDateTime, formatFcfa } from "@/lib/format";
import { labelPath } from "@/lib/references";
import { createClient } from "@/lib/supabase/server";
import { ProductCostForm } from "../../benefices/forms";
import { restoreProduct } from "../actions";
import { DeleteProductButton } from "../_components/delete-products";
import { PhotoManager } from "../_components/photo-manager";
import { ProductForm } from "../_components/product-form";
import { StatusButtons, VariantsManager, type VariantRow } from "../_components/variants-manager";
import { UUID_RE } from "@/lib/order-errors";

export const metadata: Metadata = { title: "Fiche de l'article" };


type Product = {
  id: string;
  name: string;
  slug: string;
  audience: string;
  price: number;
  compare_at_price: number | null;
  price_on_request: boolean;
  featured: boolean;
  brand: string | null;
  description: string;
  hanger_image_path: string | null;
  status: ProductStatus;
  deleted_at: string | null;
  deleter: { full_name: string } | null;
  categories: { slug: string } | null;
  product_variants: (VariantRow & { position: number; deleted_at: string | null })[];
  product_images: { id: string; kind: "detail" | "vue_360"; path: string; position: number }[];
};

export default function ArticleAdminPage({ params, searchParams }: PageProps<"/admin/pieces/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton tiles={0} blocks={2} />}>
      <ArticleView params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ArticleView({ params, searchParams }: Pick<PageProps<"/admin/pieces/[id]">, "params" | "searchParams">) {
  const { id } = await params;
  const me = await requireAdmin(`/admin/pieces/${id}`);
  const isSuper = me.role === "super_admin";
  if (!UUID_RE.test(id)) notFound();
  const { nouvelle, restaure, erreur } = await searchParams;

  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select(
      "id, name, slug, audience, price, compare_at_price, price_on_request, featured, brand, description, hanger_image_path, status, deleted_at, deleter:profiles!products_deleted_by_fkey(full_name), categories(slug), product_variants(id, reference, size, age_range, measurements, stock_qty, position, deleted_at), product_images(id, kind, path, position)",
    )
    .eq("id", id)
    .maybeSingle();
  const p = data as unknown as Product | null;
  if (!p) notFound();
  const categories = await getAdminCategories();
  // Prix d'achat : le super admin seul le voit (la base ne le donne qu'à lui).
  const cost = isSuper
    ? (((await supabase.from("product_costs").select("unit_cost").eq("product_id", id).maybeSingle()).data?.unit_cost as number | undefined) ?? null)
    : null;

  const sorted = [...p.product_variants].sort((a, b) => a.position - b.position);
  const variants = sorted.filter((v) => !v.deleted_at);
  // Exemplaires supprimés : gardés en base, montrés au super admin seul (avec « Restaurer »).
  const deletedVariants = isSuper ? sorted.filter((v) => v.deleted_at) : [];
  const images = [...p.product_images].sort((a, b) => a.position - b.position);
  const details = images.filter((i) => i.kind === "detail");
  const frames = images.filter((i) => i.kind === "vue_360");
  const stock = variants.reduce((a, v) => a + v.stock_qty, 0);
  const st = PRODUCT_STATUS[p.status];
  const category = categories.find((c) => c.slug === p.categories?.slug) ?? null;

  const checklist = [
    { ok: Boolean(category), text: category ? `Catégorie : ${category.label}` : "Une catégorie" },
    {
      ok: p.price > 0 || p.price_on_request,
      text: `Prix : ${p.price_on_request ? "sur demande (« Contactez-nous »)" : p.price > 0 ? formatFcfa(p.price) : "à renseigner"}`,
    },
    { ok: Boolean(p.description.trim()), text: "Une description (conseillée)", optional: true },
    { ok: stock > 0, text: stock > 0 ? `${stock} exemplaire${stock > 1 ? "s" : ""} en stock` : "Au moins un exemplaire en stock" },
    { ok: Boolean(p.hanger_image_path || details.length || frames.length), text: "Au moins une photo" },
    { ok: Boolean(p.hanger_image_path), text: "Photo sur cintre (conseillée)", optional: true },
    { ok: frames.length >= 2, text: "Vues du mannequin pour le 360° (conseillées)", optional: true },
  ];

  return (
    <>
      <Link href="/admin/pieces" className="mb-3 inline-flex items-center gap-1.5 text-sm font-bold text-gris hover:text-encre">
        <ArrowLeft className="size-4" aria-hidden />
        Articles
      </Link>
      <PageHeader
        title={p.name}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            {p.deleted_at ? <Pill tone="neutre">Supprimé</Pill> : <Pill tone={st.tone}>{st.label}</Pill>}
            <span>{[category?.label, AUDIENCE_LABEL[p.audience], p.brand].filter(Boolean).join(" · ")}</span>
          </span>
        }
        actions={
          p.status === "publiee" ? (
            <ButtonLink href={`/catalogue/${p.slug}`} variant="secondary" icon={<ExternalLink />} external>
              Voir sur le site
            </ButtonLink>
          ) : undefined
        }
      />

      {p.deleted_at && (
        <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-creme px-5 py-4 ring-1 ring-ligne">
          <p className="font-semibold text-encre">
            Article supprimé le {formatDateTime(p.deleted_at)}
            {p.deleter?.full_name ? ` par ${p.deleter.full_name}` : ""}. Il n&apos;est plus sur le site, mais reste en base.
          </p>
          {isSuper && (
            <form action={restoreProduct}>
              <input type="hidden" name="id" value={p.id} />
              <button type="submit" className="rounded-full bg-jaune px-5 py-2.5 text-sm font-extrabold text-encre shadow-sm transition hover:brightness-95">
                Restaurer l&apos;article
              </button>
            </form>
          )}
        </div>
      )}
      {restaure === "1" && !p.deleted_at && (
        <p role="status" className="mb-6 rounded-2xl bg-vert-pale px-5 py-4 font-semibold text-vert-fonce">
          Article restauré, en brouillon : vérifiez-le, puis remettez-le en ligne.
        </p>
      )}
      {erreur === "1" && (
        <p role="alert" className="mb-6 rounded-2xl bg-rose-pale px-5 py-4 font-semibold text-rose-fonce">
          L&apos;opération n&apos;a pas abouti : rien n&apos;a changé. Rechargez la page et réessayez.
        </p>
      )}

      {nouvelle === "1" && p.status === "brouillon" && (
        <p role="status" className="mb-6 rounded-2xl bg-vert-pale px-5 py-4 font-semibold text-vert-fonce">
          Article créé en brouillon. Ajoutez maintenant ses photos, puis mettez-le en ligne. Ses étiquettes QR sont prêtes à imprimer (en bas à droite).
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Photos" subtitle="Envoyées depuis l'ordinateur ou directement depuis l'appareil photo du téléphone">
            <PhotoManager
              productId={p.id}
              productName={p.name}
              hangerPath={p.hanger_image_path}
              details={details.map(({ id: imageId, path }) => ({ id: imageId, path }))}
              frames={frames.map(({ id: imageId, path }) => ({ id: imageId, path }))}
            />
          </Card>
          <Card title="Informations">
            <ProductForm product={{ ...p, category: category?.slug ?? "" }} categories={categories} />
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Mise en ligne">
            <ul className="mb-5 space-y-2.5">
              {checklist.map((c) => (
                <li key={c.text} className={`flex items-center gap-2.5 text-sm ${c.ok ? "text-encre" : c.optional ? "text-gris" : "font-bold text-rose-fonce"}`}>
                  {c.ok ? <CheckCircle2 className="size-5 shrink-0 text-vert-fonce" aria-hidden /> : <Circle className="size-5 shrink-0" aria-hidden />}
                  <span>
                    <span className="sr-only">{c.ok ? "Fait : " : "À faire : "}</span>
                    {c.text}
                  </span>
                </li>
              ))}
            </ul>
            {!p.deleted_at && <StatusButtons productId={p.id} status={p.status} />}
            {isSuper && !p.deleted_at && (
              <div className="mt-5 border-t border-ligne pt-5">
                <DeleteProductButton productId={p.id} name={p.name} />
              </div>
            )}
          </Card>
          {isSuper && (
            <Card title="Prix d'achat" subtitle="Visible par vous seul : sert au calcul des bénéfices">
              <ProductCostForm key={p.id} productId={p.id} price={p.price} onRequest={p.price_on_request} cost={cost} />
            </Card>
          )}
          <Card title="Exemplaires" subtitle="Une carte par taille ; le stock baisse tout seul à chaque vente">
            <VariantsManager productId={p.id} variants={variants} canDelete={isSuper} deleted={deletedVariants} />
          </Card>
          {!p.deleted_at && variants.length > 0 && (
            <Card title="Étiquettes QR" subtitle="À coller sur le vêtement : on scanne au lieu de taper la référence">
              <ul className="mb-4 grid grid-cols-2 gap-3">
                {variants.map((v) => (
                  <li key={v.id} className="rounded-2xl bg-creme p-3 text-center ring-1 ring-ligne">
                    <QrCode text={`${siteUrl}${labelPath(v.reference)}`} className="mx-auto size-24 rounded-lg" label={`QR code ${v.reference}`} />
                    <p className="mt-2 font-mono text-xs font-bold text-encre">{v.reference}</p>
                    <p className="truncate text-xs text-gris">{v.size || v.age_range || "Taille unique"}</p>
                  </li>
                ))}
              </ul>
              <ButtonLink href={`/admin/etiquettes?article=${p.id}`} variant="secondary" icon={<Printer />}>
                Imprimer les étiquettes
              </ButtonLink>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
