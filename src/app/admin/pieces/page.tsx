import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus, Shirt } from "lucide-react";
import { PageSkeleton } from "@/components/dashboard/skeleton";
import { ButtonLink, Card, EmptyState, PageHeader, Pill, Table, td } from "@/components/dashboard/ui";
import { requireAdmin } from "@/lib/auth/session";
import { AUDIENCE_LABEL, PRODUCT_STATUS, photoMiniUrl, type ProductStatus } from "@/lib/catalogue";
import { formatDate, formatFcfa, formatNumber } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { DeleteSelection, SelectAll } from "./_components/delete-products";

export const metadata: Metadata = { title: "Articles" };

/** Formulaire de suppression : les cases du tableau s'y rattachent par l'attribut `form`. */
const SELECTION = "suppression-articles";

type ProductRow = {
  id: string;
  name: string;
  brand: string | null;
  price: number;
  compare_at_price: number | null;
  price_on_request: boolean;
  featured: boolean;
  audience: string;
  status: ProductStatus;
  updated_at: string;
  hanger_image_path: string | null;
  product_variants: { stock_qty: number; size: string | null; age_range: string | null }[];
  product_images: { path: string; kind: string; position: number }[];
};

const FILTERS = [
  { value: "", label: "Tous" },
  { value: "publiee", label: "En ligne" },
  { value: "brouillon", label: "Brouillons" },
  { value: "archivee", label: "Archivés" },
] as const;

export default function ArticlesPage({ searchParams }: PageProps<"/admin/pieces">) {
  return (
    <Suspense fallback={<PageSkeleton tiles={0} blocks={2} />}>
      <ArticlesView searchParams={searchParams} />
    </Suspense>
  );
}

async function ArticlesView({ searchParams }: Pick<PageProps<"/admin/pieces">, "searchParams">) {
  await requireAdmin("/admin/pieces");
  const params = await searchParams;
  const filter = FILTERS.find((f) => f.value === params.statut)?.value ?? "";

  const supabase = await createClient();
  let query = supabase
    .from("products")
    .select(
      "id, name, brand, price, compare_at_price, price_on_request, featured, audience, status, updated_at, hanger_image_path, product_variants(stock_qty, size, age_range), product_images(path, kind, position)",
    )
    .order("updated_at", { ascending: false })
    .limit(500);
  query = filter ? query.eq("status", filter) : query.neq("status", "archivee");

  const [productsRes, countsRes] = await Promise.all([query, supabase.from("products").select("status")]);
  if (productsRes.error) throw new Error(`Articles : ${productsRes.error.message}`);
  const products = (productsRes.data ?? []) as unknown as ProductRow[];
  const counts = { publiee: 0, brouillon: 0, archivee: 0 } as Record<ProductStatus, number>;
  for (const r of countsRes.data ?? []) counts[r.status as ProductStatus]++;
  const countOf = (f: string) => (f ? counts[f as ProductStatus] : counts.publiee + counts.brouillon);

  return (
    <>
      <PageHeader
        title="Articles"
        subtitle={`${formatNumber(counts.publiee + counts.brouillon)} article${counts.publiee + counts.brouillon > 1 ? "s" : ""} au catalogue, dont ${counts.publiee} en ligne`}
        actions={
          <ButtonLink href="/admin/pieces/nouvelle" icon={<Plus />}>
            Nouvel article
          </ButtonLink>
        }
      />

      <div>
        {params.supprime === "1" && (
          <p role="status" className="mb-6 rounded-2xl bg-vert-pale px-5 py-4 font-semibold text-vert-fonce">
            Article supprimé.
          </p>
        )}
        <Card
          title="Catalogue"
          subtitle="Les derniers modifiés en premier ; un clic ouvre la fiche de l'article, les cases servent à supprimer"
          action={<DeleteSelection formId={SELECTION} />}
        >
          <nav aria-label="Filtrer les articles" className="-mt-1 mb-4 flex gap-2 overflow-x-auto pb-1">
            {FILTERS.map((f) => {
              const active = f.value === filter;
              return (
                <Link
                  key={f.value}
                  href={f.value ? `/admin/pieces?statut=${f.value}` : "/admin/pieces"}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition ${
                    active ? "bg-encre text-white" : "bg-creme text-encre hover:bg-jaune-pale"
                  }`}
                >
                  {f.label}
                  <span className={`rounded-full px-1.5 text-xs tabular-nums ${active ? "bg-white/20" : "bg-white"}`}>{countOf(f.value)}</span>
                </Link>
              );
            })}
          </nav>

          {products.length === 0 ? (
            <EmptyState icon={<Shirt />} tone="rose" title={filter ? "Aucun article ici" : "Le catalogue est vide"}>
              {filter ? (
                "Aucun article avec ce statut pour l'instant."
              ) : (
                <>
                  Commencez par{" "}
                  <Link href="/admin/pieces/nouvelle" className="font-bold text-rose-fonce underline underline-offset-4">
                    créer un article
                  </Link>{" "}
                  : nom, description, prix et tailles, puis les photos.
                </>
              )}
            </EmptyState>
          ) : (
            <Table head={[<SelectAll key="tout" formId={SELECTION} />, "Article", "Prix", "Exemplaires", "Statut", "Modifié"]} caption="Articles">
              {products.map((p) => {
                const stock = p.product_variants.reduce((a, v) => a + v.stock_qty, 0);
                const sizes = p.product_variants.map((v) => v.size || v.age_range).filter(Boolean);
                const st = PRODUCT_STATUS[p.status] ?? PRODUCT_STATUS.brouillon;
                const cover =
                  p.hanger_image_path ??
                  [...p.product_images].sort((a, b) => (a.kind === b.kind ? a.position - b.position : a.kind === "detail" ? -1 : 1))[0]?.path;
                return (
                  <tr key={p.id} className="relative hover:bg-creme/60">
                    <td className={`${td} relative z-10 w-px`}>
                      <input
                        type="checkbox"
                        name="id"
                        value={p.id}
                        form={SELECTION}
                        aria-label={`Cocher « ${p.name} »`}
                        className="size-4 cursor-pointer accent-rose-fonce"
                      />
                    </td>
                    <td className={td}>
                      <div className="flex items-center gap-3">
                        <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-creme ring-1 ring-ligne">
                          {cover ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={photoMiniUrl(cover)} alt="" className="size-full object-cover" loading="lazy" />
                          ) : (
                            <Shirt className="size-5 text-gris/40" aria-hidden />
                          )}
                        </span>
                        <span className="min-w-0">
                          <Link href={`/admin/pieces/${p.id}`} className="block max-w-64 truncate font-extrabold text-encre after:absolute after:inset-0 hover:underline">
                            {p.name}
                          </Link>
                          <span className="block text-xs text-gris">{[p.brand, AUDIENCE_LABEL[p.audience]].filter(Boolean).join(" · ")}</span>
                        </span>
                      </div>
                    </td>
                    <td className={`${td} whitespace-nowrap tabular-nums`}>
                      <span className="font-extrabold">{p.price_on_request ? "Sur demande" : formatFcfa(p.price)}</span>
                      {p.featured && <span className="block text-xs font-bold text-rose-fonce">Mis en avant</span>}
                      {p.compare_at_price && !p.price_on_request ? <span className="block text-xs text-gris line-through">{formatFcfa(p.compare_at_price)}</span> : null}
                    </td>
                    <td className={td}>
                      <span className={`font-extrabold tabular-nums ${stock === 0 ? "text-rose-fonce" : ""}`}>{stock === 0 ? "Épuisé" : `${stock} en stock`}</span>
                      {sizes.length > 0 && <span className="block max-w-40 truncate text-xs text-gris">{sizes.join(", ")}</span>}
                    </td>
                    <td className={td}>
                      <Pill tone={st.tone}>{st.label}</Pill>
                    </td>
                    <td className={`${td} whitespace-nowrap text-gris`}>{formatDate(p.updated_at)}</td>
                  </tr>
                );
              })}
            </Table>
          )}
        </Card>
      </div>
    </>
  );
}
