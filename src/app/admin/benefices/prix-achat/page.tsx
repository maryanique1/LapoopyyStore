import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, Tags } from "lucide-react";
import { PageSkeleton } from "@/components/dashboard/skeleton";
import { Card, EmptyState, PageHeader } from "@/components/dashboard/ui";
import { requireSuperAdmin } from "@/lib/auth/session";
import { photoMiniUrl } from "@/lib/catalogue";
import { getAdminCategories } from "@/lib/categories";
import { coverPath } from "@/lib/catalogue-data";
import { createClient } from "@/lib/supabase/server";
import { CostsTableForm, type CostRow } from "../forms";

export const metadata: Metadata = { title: "Prix d'achat" };

type Product = {
  id: string;
  name: string;
  price: number;
  price_on_request: boolean;
  hanger_image_path: string | null;
  categories: { slug: string } | null;
  product_variants: { reference: string; position: number; deleted_at: string | null }[];
  product_images: { path: string; kind: "detail" | "vue_360"; position: number }[];
};

const field =
  "h-11 w-full rounded-xl border border-ligne bg-[#f6f7fa] px-3 text-encre outline-none focus:border-ciel-fonce focus:ring-2 focus:ring-ciel/30";

export default function CostsPage({ searchParams }: PageProps<"/admin/benefices/prix-achat">) {
  return (
    <Suspense fallback={<PageSkeleton tiles={0} blocks={1} />}>
      <CostsView searchParams={searchParams} />
    </Suspense>
  );
}

async function CostsView({ searchParams }: Pick<PageProps<"/admin/benefices/prix-achat">, "searchParams">) {
  await requireSuperAdmin("/admin/benefices/prix-achat");
  const params = await searchParams;
  const str = (k: string) => (typeof params[k] === "string" ? (params[k] as string).trim() : "");
  const categories = await getAdminCategories();
  const category = categories.find((c) => c.slug === str("categorie")) ?? null;
  const all = str("tous") === "1";
  const soldOnly = str("vendus") === "1";
  const from = /^\d{1,5}$/.test(str("de")) ? Number(str("de")) : null;
  const to = /^\d{1,5}$/.test(str("a")) ? Number(str("a")) : null;

  const supabase = await createClient();
  const [productsRes, costsRes, shopRes, onlineRes] = await Promise.all([
    supabase
      .from("products")
      .select("id, name, price, price_on_request, hanger_image_path, categories(slug), product_variants(reference, position, deleted_at), product_images(path, kind, position)")
      .is("deleted_at", null),
    supabase.from("product_costs").select("product_id, unit_cost"),
    // Articles déjà vendus (en boutique, en ligne payé) : ceux dont le prix d'achat manque fausse le bénéfice.
    soldOnly ? supabase.from("stock_movements").select("product_variants(product_id)").eq("type", "vente_boutique") : null,
    soldOnly ? supabase.from("order_items").select("product_id, orders!inner(status)").in("orders.status", ["payee", "prete", "en_livraison", "terminee"]) : null,
  ]);
  const failed = productsRes.error ?? costsRes.error ?? shopRes?.error ?? onlineRes?.error;
  if (failed) throw new Error(`Prix d'achat : ${failed.message}`);

  const costs = new Map((costsRes.data ?? []).map((c) => [c.product_id as string, c.unit_cost as number]));
  const sold = new Set<string>([
    ...((shopRes?.data ?? []) as unknown as { product_variants: { product_id: string } | null }[]).map((m) => m.product_variants?.product_id ?? ""),
    ...((onlineRes?.data ?? []) as { product_id: string | null }[]).map((i) => i.product_id ?? ""),
  ]);

  const rows: CostRow[] = ((productsRes.data ?? []) as unknown as Product[])
    .map((p) => {
      const refs = p.product_variants.filter((v) => !v.deleted_at).sort((a, b) => a.position - b.position);
      const cover = coverPath({ hanger_image_path: p.hanger_image_path, images: [...p.product_images].sort((a, b) => a.position - b.position) });
      return {
        id: p.id,
        reference: (refs[0] ?? p.product_variants[0])?.reference ?? "",
        name: p.name,
        price: p.price,
        onRequest: p.price_on_request,
        cost: costs.get(p.id) ?? null,
        thumb: cover ? photoMiniUrl(cover) : null,
        category: p.categories?.slug ?? null,
      };
    })
    .filter((r) => all || r.cost === null)
    .filter((r) => !soldOnly || sold.has(r.id))
    .filter((r) => !category || r.category === category.slug)
    .filter((r) => {
      const n = /^[A-Z]+-(\d+)/.exec(r.reference)?.[1];
      return (from === null || (n !== undefined && Number(n) >= from)) && (to === null || (n !== undefined && Number(n) <= to));
    })
    .sort((a, b) => a.reference.localeCompare(b.reference, "fr", { numeric: true }));

  return (
    <>
      <Link href="/admin/benefices" className="mb-3 inline-flex items-center gap-1.5 text-sm font-bold text-gris hover:text-encre">
        <ArrowLeft className="size-4" aria-hidden />
        Bénéfices
      </Link>
      <PageHeader
        title="Prix d'achat des articles"
        subtitle="Ce que chaque article a coûté à la boutique, à l'unité (transport compris si vous le répartissez). Visible par le super admin seul."
      />

      <Card title="Quels articles ?" className="mb-6">
        <Form action="/admin/benefices/prix-achat" className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:items-end">
          <label className="col-span-2 block text-sm font-bold text-encre sm:col-span-1">
            Catégorie
            <select name="categorie" defaultValue={category?.slug ?? ""} className={`${field} mt-1`}>
              <option value="">Toutes</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-bold text-encre">
            De LP-
            <input name="de" inputMode="numeric" pattern="\d*" defaultValue={from ?? ""} placeholder="1" className={`${field} mt-1 tabular-nums`} />
          </label>
          <label className="block text-sm font-bold text-encre">
            À LP-
            <input name="a" inputMode="numeric" pattern="\d*" defaultValue={to ?? ""} placeholder="50" className={`${field} mt-1 tabular-nums`} />
          </label>
          <button type="submit" className="col-span-2 h-11 rounded-xl bg-marine px-5 text-sm font-extrabold text-white transition hover:brightness-110 sm:col-span-1">
            Afficher
          </button>
          <div className="col-span-2 flex flex-wrap gap-x-5 gap-y-2 sm:col-span-4">
            <label className="flex items-center gap-2 text-sm font-semibold text-encre">
              <input type="checkbox" name="tous" value="1" defaultChecked={all} className="size-4 accent-marine" />
              Montrer aussi ceux qui ont déjà un prix d&apos;achat
            </label>
            <label className="flex items-center gap-2 text-sm font-semibold text-encre">
              <input type="checkbox" name="vendus" value="1" defaultChecked={soldOnly} className="size-4 accent-marine" />
              Seulement les articles déjà vendus
            </label>
          </div>
        </Form>
      </Card>

      <Card
        title={`${rows.length} article${rows.length > 1 ? "s" : ""}`}
        subtitle="Tapez les prix, puis « Enregistrer » en bas : tout part en une fois. Un champ vidé efface le prix d'achat."
      >
        {rows.length === 0 ? (
          <EmptyState icon={<Tags />} tone="vert" title={all ? "Aucun article ne correspond" : "Tous ces articles ont leur prix d'achat"} compact>
            {all ? "Changez la catégorie ou les numéros." : "Cochez « Montrer aussi ceux qui ont déjà un prix d'achat » pour les modifier."}
          </EmptyState>
        ) : (
          <CostsTableForm rows={rows} />
        )}
      </Card>
    </>
  );
}
