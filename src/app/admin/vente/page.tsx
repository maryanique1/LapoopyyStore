import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { History, PackageSearch, Search, Shirt } from "lucide-react";
import { QrScanButton } from "@/components/dashboard/qr-scanner";
import { PageSkeleton } from "@/components/dashboard/skeleton";
import { Card, EmptyState, PageHeader, Pill } from "@/components/dashboard/ui";
import { requireAdmin } from "@/lib/auth/session";
import { photoMiniUrl } from "@/lib/catalogue";
import { coverPath, getAvailability } from "@/lib/catalogue-data";
import { formatDateTime, formatFcfa } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { SaleForm } from "./sale-form";

export const metadata: Metadata = { title: "Vente en boutique" };

type Found = {
  id: string;
  reference: string;
  size: string | null;
  age_range: string | null;
  stock_qty: number;
  products: {
    id: string;
    name: string;
    price: number;
    price_on_request: boolean;
    status: string;
    hanger_image_path: string | null;
    product_images: { path: string; kind: "detail" | "vue_360"; position: number }[];
  };
};

type Sale = {
  id: string;
  quantity: number;
  unit_price: number | null;
  note: string | null;
  created_at: string;
  product_variants: { reference: string; products: { name: string } | null } | null;
  actor: { full_name: string } | null;
};

const FOUND_FIELDS =
  "id, reference, size, age_range, stock_qty, products!inner(id, name, price, price_on_request, status, hanger_image_path, product_images(path, kind, position))";

export default function ShopSalePage({ searchParams }: PageProps<"/admin/vente">) {
  return (
    <Suspense fallback={<PageSkeleton tiles={0} blocks={2} />}>
      <ShopSaleView searchParams={searchParams} />
    </Suspense>
  );
}

async function ShopSaleView({ searchParams }: Pick<PageProps<"/admin/vente">, "searchParams">) {
  await requireAdmin("/admin/vente");
  const params = await searchParams;
  const q = (typeof params.q === "string" ? params.q : "").trim().slice(0, 60);
  const supabase = await createClient();

  // Par la référence de l'étiquette ou par le nom : les deux recherches, réunies.
  const pattern = `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
  const [byRef, byName, salesRes] = await Promise.all([
    q ? supabase.from("product_variants").select(FOUND_FIELDS).neq("products.status", "archivee").is("deleted_at", null).ilike("reference", pattern).limit(20) : null,
    q ? supabase.from("product_variants").select(FOUND_FIELDS).neq("products.status", "archivee").is("deleted_at", null).ilike("products.name", pattern).limit(20) : null,
    supabase
      .from("stock_movements")
      .select("id, quantity, unit_price, note, created_at, product_variants(reference, products(name)), actor:profiles(full_name)")
      .eq("type", "vente_boutique")
      .order("created_at", { ascending: false })
      .limit(10),
  ]);
  const failed = byRef?.error ?? byName?.error ?? salesRes.error;
  if (failed) throw new Error(`Vente en boutique : ${failed.message}`);

  const found = [...new Map([...((byRef?.data ?? []) as unknown as Found[]), ...((byName?.data ?? []) as unknown as Found[])].map((v) => [v.id, v])).values()]
    .sort((a, b) => Number(b.stock_qty > 0) - Number(a.stock_qty > 0) || a.reference.localeCompare(b.reference, "fr", { numeric: true }))
    .slice(0, 20);
  const free = await getAvailability(found.filter((v) => v.stock_qty > 0).map((v) => v.id));
  const sales = (salesRes.data ?? []) as unknown as Sale[];

  return (
    <>
      <PageHeader
        title="Vente en boutique"
        subtitle="Un article vendu au comptoir sort du stock tout de suite : le site ne le propose plus s'il n'en reste aucun."
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card title="Trouver l'article" subtitle="Entrer le code de ce produit ou scanner son QR code (ou chercher par le nom)">
            <Form action="/admin/vente" className="flex flex-wrap gap-2" role="search">
              <div className="relative min-w-0 basis-full sm:flex-1 sm:basis-0">
                <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-gris" aria-hidden />
                <input
                  type="search"
                  name="q"
                  defaultValue={q}
                  autoFocus
                  placeholder="LP-014, robe rose…"
                  aria-label="Code du produit ou nom de l'article"
                  className="h-11 w-full rounded-xl border border-ligne bg-[#f6f7fa] pl-11 pr-4 text-encre outline-none placeholder:text-gris focus:border-ciel-fonce focus:ring-2 focus:ring-ciel/30"
                />
              </div>
              <button type="submit" className="h-11 flex-1 rounded-xl bg-jaune px-5 text-sm font-extrabold text-marine transition hover:brightness-95 sm:flex-none">
                Chercher
              </button>
              <QrScanButton action="/admin/vente" className="flex-1 sm:flex-none" />
            </Form>
          </Card>

          {q ? (
            found.length === 0 ? (
              <Card>
                <EmptyState icon={<PackageSearch />} tone="jaune" title="Aucun article trouvé" compact>
                  Vérifiez le code sur l&apos;étiquette, scannez son QR code, ou cherchez par un mot du nom.
                </EmptyState>
              </Card>
            ) : (
              <ul className="space-y-4">
                {found.map((v) => {
                  const p = v.products;
                  const cover = coverPath({ hanger_image_path: p.hanger_image_path, images: [...p.product_images].sort((a, b) => a.position - b.position) });
                  const available = free.get(v.id)?.available ?? 0;
                  const size = [v.size, v.age_range && v.age_range !== v.size ? v.age_range : null].filter(Boolean).join(" · ");
                  return (
                    <li key={v.id}>
                      <Card>
                        <div className="flex gap-4">
                          <Link href={`/admin/pieces/${p.id}`} className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-2xl bg-creme">
                            {cover ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={photoMiniUrl(cover)} alt="" className="size-full object-cover" />
                            ) : (
                              <Shirt className="size-8 text-gris/30" aria-hidden />
                            )}
                          </Link>
                          <div className="min-w-0 flex-1">
                            <p className="font-extrabold text-encre">{p.name}</p>
                            <p className="text-sm text-gris">
                              <span className="font-mono text-xs font-bold text-encre">{v.reference}</span>
                              {size ? ` · ${size}` : ""}
                            </p>
                            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                              <span className="font-bold tabular-nums">{p.price_on_request ? "Prix sur demande" : formatFcfa(p.price)}</span>
                              {v.stock_qty === 0 ? (
                                <Pill tone="rose">Épuisé</Pill>
                              ) : (
                                <Pill tone="vert">
                                  {v.stock_qty} en stock{available < v.stock_qty ? `, ${available} libre${available > 1 ? "s" : ""}` : ""}
                                </Pill>
                              )}
                              {p.status === "brouillon" && <Pill tone="neutre">Brouillon</Pill>}
                            </p>
                          </div>
                        </div>
                        <div className="mt-4 border-t border-ligne pt-4">
                          {available > 0 ? (
                            <SaleForm variant={v.id} name={p.name} price={p.price_on_request ? null : p.price} available={available} />
                          ) : v.stock_qty > 0 ? (
                            <p className="text-sm font-semibold text-jaune-fonce">
                              Un client paie cet exemplaire en ligne en ce moment : attendez la fin de son paiement (quelques minutes).
                            </p>
                          ) : (
                            <p className="text-sm text-gris">Plus aucun exemplaire en stock.</p>
                          )}
                        </div>
                      </Card>
                    </li>
                  );
                })}
              </ul>
            )
          ) : null}
        </div>

        <Card title="Dernières ventes en boutique" subtitle="Au prix encaissé">
          {sales.length === 0 ? (
            <EmptyState icon={<History />} tone="ciel" title="Aucune vente en boutique" compact>
              Chaque vente enregistrée ici apparaît dans cette liste et dans le chiffre d&apos;affaires du tableau de bord.
            </EmptyState>
          ) : (
            <ul className="-my-2 divide-y divide-ligne">
              {sales.map((s) => (
                <li key={s.id} className="py-3">
                  <p className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate font-bold text-encre">
                      {-s.quantity > 1 ? `${-s.quantity} × ` : ""}
                      {s.product_variants?.products?.name ?? "Article supprimé"}
                    </span>
                    <span className="shrink-0 font-extrabold tabular-nums text-vert-fonce">
                      {s.unit_price === null ? "–" : formatFcfa(-s.quantity * s.unit_price)}
                    </span>
                  </p>
                  <p className="text-xs text-gris">
                    {s.product_variants?.reference ? <span className="font-mono">{s.product_variants.reference} · </span> : null}
                    {formatDateTime(s.created_at)}
                    {s.actor?.full_name ? ` · ${s.actor.full_name}` : ""}
                  </p>
                  {s.note ? <p className="mt-0.5 text-xs text-encre/80">{s.note}</p> : null}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
