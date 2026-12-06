import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, QrCode as QrIcon } from "lucide-react";
import { PageSkeleton } from "@/components/dashboard/skeleton";
import { Card, EmptyState, PageHeader } from "@/components/dashboard/ui";
import { requireAdmin } from "@/lib/auth/session";
import { getAdminCategories } from "@/lib/categories";
import { formatFcfa } from "@/lib/format";
import { UUID_RE } from "@/lib/order-errors";
import { createClient } from "@/lib/supabase/server";
import { QrLabel } from "./label";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Étiquettes QR" };

type Row = {
  id: string;
  reference: string;
  size: string | null;
  age_range: string | null;
  stock_qty: number;
  products: { id: string; name: string; price: number; price_on_request: boolean; categories: { slug: string } | null };
};

/** Au-delà, la page devient lourde à imprimer : on demande d'affiner (catégorie, numéros). */
const MAX_LABELS = 500;

const field =
  "h-11 w-full rounded-xl border border-ligne bg-[#f6f7fa] px-3 text-encre outline-none focus:border-ciel-fonce focus:ring-2 focus:ring-ciel/30";

export default function LabelsPage({ searchParams }: PageProps<"/admin/etiquettes">) {
  return (
    <Suspense fallback={<PageSkeleton tiles={0} blocks={1} />}>
      <LabelsView searchParams={searchParams} />
    </Suspense>
  );
}

function refNumber(reference: string) {
  const m = /^[A-Z]+-(\d+)/.exec(reference);
  return m ? Number(m[1]) : null;
}

async function LabelsView({ searchParams }: Pick<PageProps<"/admin/etiquettes">, "searchParams">) {
  await requireAdmin("/admin/etiquettes");
  const params = await searchParams;
  const str = (k: string) => (typeof params[k] === "string" ? (params[k] as string).trim() : "");
  const article = UUID_RE.test(str("article")) ? str("article") : null;
  const categories = await getAdminCategories();
  const category = categories.find((c) => c.slug === str("categorie")) ?? null;
  const from = /^\d{1,5}$/.test(str("de")) ? Number(str("de")) : null;
  const to = /^\d{1,5}$/.test(str("a")) ? Number(str("a")) : null;
  const onePerSize = str("copies") === "1";

  const supabase = await createClient();
  let query = supabase
    .from("product_variants")
    .select("id, reference, size, age_range, stock_qty, products!inner(id, name, price, price_on_request, categories(slug))")
    .is("deleted_at", null)
    .is("products.deleted_at", null)
    .neq("products.status", "archivee");
  // Un article précis : toutes ses tailles, même épuisées (étiquette à refaire) ; sinon, ce qui est en boutique.
  query = article ? query.eq("product_id", article) : query.gt("stock_qty", 0);
  const { data, error } = await query;
  if (error) throw new Error(`Étiquettes : ${error.message}`);

  const rows = ((data ?? []) as unknown as Row[])
    .filter((v) => !category || v.products.categories?.slug === category.slug)
    .filter((v) => {
      const n = refNumber(v.reference);
      return (from === null || (n !== null && n >= from)) && (to === null || (n !== null && n <= to));
    })
    .sort((a, b) => a.reference.localeCompare(b.reference, "fr", { numeric: true }));
  const all = rows.flatMap((v) => Array.from({ length: onePerSize ? 1 : Math.max(1, v.stock_qty) }, (_, i) => ({ v, key: `${v.id}-${i}` })));
  const labels = all.slice(0, MAX_LABELS);
  const productName = article ? rows[0]?.products.name : null;

  return (
    <>
      {/* Feuille A4, 3 colonnes de 63 mm : 21 étiquettes par page. */}
      <style>{"@page { size: A4; margin: 10mm; }"}</style>
      <div className="print:hidden">
        {article && (
          <Link href={`/admin/pieces/${article}`} className="mb-3 inline-flex items-center gap-1.5 text-sm font-bold text-gris hover:text-encre">
            <ArrowLeft className="size-4" aria-hidden />
            Retour à l&apos;article
          </Link>
        )}
        <PageHeader
          title={productName ? `Étiquettes : ${productName}` : "Étiquettes QR"}
          subtitle="Collées sur le vêtement : on scanne le QR code avec le téléphone au lieu de taper la référence."
          actions={<PrintButton count={labels.length} />}
        />

        {!article && (
          <Card title="Quelles étiquettes ?" subtitle="Les articles en boutique, une étiquette par exemplaire en stock" className="mb-6">
            <Form action="/admin/etiquettes" className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:items-end">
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
              <label className="col-span-2 flex items-center gap-2 text-sm font-semibold text-encre sm:col-span-4">
                <input type="checkbox" name="copies" value="1" defaultChecked={onePerSize} className="size-4 accent-marine" />
                Une seule étiquette par taille
              </label>
            </Form>
          </Card>
        )}

        {labels.length > 0 && (
          <p className="mb-4 text-sm text-gris">
            {all.length > MAX_LABELS
              ? `Seules les ${MAX_LABELS} premières étiquettes sont affichées sur ${all.length} : choisissez une catégorie ou des numéros.`
              : "Imprimez sur une feuille A4 (autocollante ou normale), découpez en suivant les pointillés, puis collez l'étiquette sur le vêtement."}
          </p>
        )}
      </div>

      {labels.length === 0 ? (
        <Card>
          <EmptyState icon={<QrIcon />} tone="jaune" title="Aucune étiquette à imprimer" compact>
            {article ? "Cet article n'a aucun exemplaire." : "Aucun article en stock ne correspond à ce choix."}
          </EmptyState>
        </Card>
      ) : (
        <div className="flex flex-wrap content-start gap-2 print:gap-0">
          {labels.map(({ v, key }) => {
            const p = v.products;
            const size = [v.size, v.age_range && v.age_range !== v.size ? v.age_range : null].filter(Boolean).join(" · ");
            return (
              <QrLabel key={key} reference={v.reference} name={p.name} size={size} price={p.price_on_request ? "Prix sur demande" : formatFcfa(p.price)} />
            );
          })}
        </div>
      )}
    </>
  );
}
