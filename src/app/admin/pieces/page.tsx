import type { Metadata } from "next";
import { Suspense } from "react";
import { LayoutList, Shirt } from "lucide-react";
import { PageSkeleton } from "@/components/dashboard/skeleton";
import { Card, EmptyState, PageHeader, Pill, Table, td } from "@/components/dashboard/ui";
import { requireAdmin } from "@/lib/auth/session";
import { formatDate, formatFcfa, formatNumber, type Tone } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Pièces et portants" };

const PRODUCT_STATUS: Record<string, { label: string; tone: Tone }> = {
  publiee: { label: "En ligne", tone: "vert" },
  brouillon: { label: "Brouillon", tone: "jaune" },
  archivee: { label: "Archivée", tone: "neutre" },
};
const AUDIENCE: Record<string, string> = { fille: "Fille", garcon: "Garçon", mixte: "Mixte" };

type ProductRow = {
  id: string;
  name: string;
  brand: string | null;
  price: number;
  compare_at_price: number | null;
  audience: string;
  status: string;
  updated_at: string;
  categories: { name: string } | null;
  product_variants: { stock_qty: number; size: string | null }[];
};

type CategoryRow = { id: string; name: string; position: number; is_active: boolean; products: { count: number }[] };

export default function PiecesPage() {
  return (
    <Suspense fallback={<PageSkeleton tiles={0} blocks={2} />}>
      <PiecesView />
    </Suspense>
  );
}

async function PiecesView() {
  await requireAdmin("/admin/pieces");
  const supabase = await createClient();
  const [productsRes, categoriesRes] = await Promise.all([
    supabase
      .from("products")
      .select("id, name, brand, price, compare_at_price, audience, status, updated_at, categories(name), product_variants(stock_qty, size)")
      .neq("status", "archivee")
      .order("updated_at", { ascending: false })
      .limit(300),
    supabase.from("categories").select("id, name, position, is_active, products(count)").order("position"),
  ]);
  if (productsRes.error) throw new Error(`Pièces : ${productsRes.error.message}`);
  const products = (productsRes.data ?? []) as unknown as ProductRow[];
  const categories = (categoriesRes.data ?? []) as unknown as CategoryRow[];
  const published = products.filter((p) => p.status === "publiee").length;

  return (
    <>
      <PageHeader
        title="Pièces et portants"
        subtitle={`${formatNumber(products.length)} pièce${products.length > 1 ? "s" : ""} au catalogue, dont ${published} en ligne · ${categories.length} portant${categories.length > 1 ? "s" : ""}`}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Pièces" subtitle="Les dernières modifiées en premier">
          {products.length === 0 ? (
            <EmptyState icon={<Shirt />} tone="rose" title="Le catalogue est vide">
              Chaque pièce apparaîtra ici avec son portant, son prix, ses exemplaires et son statut (brouillon ou en ligne).
            </EmptyState>
          ) : (
            <Table head={["Pièce", "Portant", "Prix", "Exemplaires", "Statut", "Modifiée"]} caption="Pièces">
              {products.map((p) => {
                const stock = p.product_variants.reduce((a, v) => a + v.stock_qty, 0);
                const sizes = p.product_variants.map((v) => v.size).filter(Boolean);
                const st = PRODUCT_STATUS[p.status] ?? PRODUCT_STATUS.brouillon;
                return (
                  <tr key={p.id} className="hover:bg-creme/60">
                    <td className={td}>
                      <span className="block max-w-64 truncate font-extrabold text-encre">{p.name}</span>
                      <span className="block text-xs text-gris">
                        {[p.brand, AUDIENCE[p.audience]].filter(Boolean).join(" · ")}
                      </span>
                    </td>
                    <td className={`${td} whitespace-nowrap`}>{p.categories?.name ?? <span className="text-gris">Sans portant</span>}</td>
                    <td className={`${td} whitespace-nowrap tabular-nums`}>
                      <span className="font-extrabold">{formatFcfa(p.price)}</span>
                      {p.compare_at_price ? (
                        <span className="block text-xs text-gris line-through">{formatFcfa(p.compare_at_price)}</span>
                      ) : null}
                    </td>
                    <td className={td}>
                      <span className={`font-extrabold tabular-nums ${stock === 0 ? "text-rose-fonce" : ""}`}>
                        {stock === 0 ? "Épuisée" : `${stock} en stock`}
                      </span>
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

        <Card title="Portants" subtitle="Dans l'ordre de la visite de la boutique">
          {categories.length === 0 ? (
            <EmptyState icon={<LayoutList />} tone="jaune" title="Aucun portant" compact>
              Les portants regroupent les pièces (bébé, filles, garçons, chaussures…) dans l&apos;ordre de la visite.
            </EmptyState>
          ) : (
            <ol className="space-y-2">
              {categories.map((c, i) => (
                <li key={c.id} className="flex items-center gap-3 rounded-2xl bg-creme px-3 py-2.5">
                  <span className="grid size-8 place-items-center rounded-xl bg-white font-titre font-bold text-gris">{i + 1}</span>
                  <span className="flex-1 font-bold text-encre">{c.name}</span>
                  <span className="text-sm font-bold tabular-nums text-gris">
                    {c.products[0]?.count ?? 0} pièce{(c.products[0]?.count ?? 0) > 1 ? "s" : ""}
                  </span>
                  {!c.is_active && <Pill tone="neutre">Masqué</Pill>}
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
    </>
  );
}
