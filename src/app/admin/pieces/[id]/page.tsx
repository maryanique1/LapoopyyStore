import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, CheckCircle2, Circle, ExternalLink } from "lucide-react";
import { PageSkeleton } from "@/components/dashboard/skeleton";
import { ButtonLink, Card, PageHeader, Pill } from "@/components/dashboard/ui";
import { requireAdmin } from "@/lib/auth/session";
import { AUDIENCE_LABEL, PRODUCT_STATUS, findCategory, type ProductStatus } from "@/lib/catalogue";
import { formatFcfa } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { DeleteProductButton } from "../_components/delete-products";
import { PhotoManager } from "../_components/photo-manager";
import { ProductForm } from "../_components/product-form";
import { StatusButtons, VariantsManager, type VariantRow } from "../_components/variants-manager";

export const metadata: Metadata = { title: "Fiche de l'article" };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
  categories: { slug: string } | null;
  product_variants: (VariantRow & { position: number })[];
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
  await requireAdmin(`/admin/pieces/${id}`);
  if (!UUID_RE.test(id)) notFound();
  const { nouvelle } = await searchParams;

  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select(
      "id, name, slug, audience, price, compare_at_price, price_on_request, featured, brand, description, hanger_image_path, status, categories(slug), product_variants(id, reference, size, age_range, measurements, stock_qty, position), product_images(id, kind, path, position)",
    )
    .eq("id", id)
    .maybeSingle();
  const p = data as unknown as Product | null;
  if (!p) notFound();

  const variants = [...p.product_variants].sort((a, b) => a.position - b.position);
  const images = [...p.product_images].sort((a, b) => a.position - b.position);
  const details = images.filter((i) => i.kind === "detail");
  const frames = images.filter((i) => i.kind === "vue_360");
  const stock = variants.reduce((a, v) => a + v.stock_qty, 0);
  const st = PRODUCT_STATUS[p.status];
  const category = findCategory(p.categories?.slug);

  const checklist = [
    { ok: Boolean(category), text: category ? `Catégorie : ${category.label}` : "Une catégorie" },
    {
      ok: p.price > 0 || p.price_on_request,
      text: `Prix : ${p.price_on_request ? "sur demande (« Contactez-nous »)" : p.price > 0 ? formatFcfa(p.price) : "à renseigner"}`,
    },
    { ok: Boolean(p.description.trim()), text: "Une description" },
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
            <Pill tone={st.tone}>{st.label}</Pill>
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

      {nouvelle === "1" && p.status === "brouillon" && (
        <p role="status" className="mb-6 rounded-2xl bg-vert-pale px-5 py-4 font-semibold text-vert-fonce">
          Article créé en brouillon. Ajoutez maintenant ses photos, puis mettez-le en ligne.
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
            <ProductForm product={{ ...p, category: category?.slug ?? "" }} />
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
            <StatusButtons productId={p.id} status={p.status} />
            <div className="mt-5 border-t border-ligne pt-5">
              <DeleteProductButton productId={p.id} name={p.name} />
            </div>
          </Card>
          <Card title="Exemplaires" subtitle="Une carte par taille ; le stock baisse tout seul à chaque vente">
            <VariantsManager productId={p.id} variants={variants} />
          </Card>
        </div>
      </div>
    </>
  );
}
