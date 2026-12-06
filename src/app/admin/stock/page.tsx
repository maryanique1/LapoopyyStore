import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Banknote, Boxes, History, Hourglass, PackageX } from "lucide-react";
import { PageSkeleton } from "@/components/dashboard/skeleton";
import { Card, EmptyState, KpiTile, PageHeader, Pill, Table, td } from "@/components/dashboard/ui";
import { requireAdmin } from "@/lib/auth/session";
import { formatDateTime, formatFcfa, formatNumber, type Tone } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Stock" };

const MOVEMENT: Record<string, { label: string; tone: Tone }> = {
  vente_en_ligne: { label: "Vente en ligne", tone: "ciel" },
  vente_boutique: { label: "Vente en boutique", tone: "rose" },
  ajout: { label: "Entrée", tone: "vert" },
  correction: { label: "Correction", tone: "jaune" },
};

type VariantRow = {
  id: string;
  reference: string;
  size: string | null;
  age_range: string | null;
  stock_qty: number;
  products: { id: string; name: string; price: number; price_on_request: boolean; status: string };
};

type MovementRow = {
  id: string;
  type: string;
  quantity: number;
  note: string | null;
  created_at: string;
  product_variants: { reference: string; products: { id: string; name: string } | null } | null;
  actor: { full_name: string } | null;
};

type Stats = { units_in_stock: number; units_locked: number; stock_value: number; pieces_sold_out: number };

export default function StockPage() {
  return (
    <Suspense fallback={<PageSkeleton tiles={4} blocks={2} />}>
      <StockView />
    </Suspense>
  );
}

async function StockView() {
  await requireAdmin("/admin/stock");
  const supabase = await createClient();
  const [statsRes, variantsRes, movesRes] = await Promise.all([
    supabase.rpc("admin_dashboard"),
    supabase
      .from("product_variants")
      .select("id, reference, size, age_range, stock_qty, products!inner(id, name, price, price_on_request, status)")
      .neq("products.status", "archivee")
      .is("deleted_at", null)
      .order("stock_qty")
      .limit(500),
    supabase
      .from("stock_movements")
      .select("id, type, quantity, note, created_at, product_variants(reference, products(id, name)), actor:profiles(full_name)")
      .order("created_at", { ascending: false })
      .limit(25),
  ]);
  // Une lecture en échec afficherait un inventaire vide : la page d'erreur propose de réessayer.
  const failed = statsRes.error ?? variantsRes.error ?? movesRes.error;
  if (failed) throw new Error(`Stock : ${failed.message}`);
  const s = statsRes.data as Stats;
  const variants = (variantsRes.data ?? []) as unknown as VariantRow[];
  const moves = (movesRes.data ?? []) as unknown as MovementRow[];

  return (
    <>
      <PageHeader title="Stock" subtitle="Inventaire par exemplaire et historique de chaque mouvement." />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiTile icon={<Boxes />} tone="vert" label="Exemplaires en stock" value={formatNumber(s.units_in_stock)} hint={`${variants.length} référence${variants.length > 1 ? "s" : ""}`} />
        <KpiTile icon={<Banknote />} tone="jaune" label="Valeur du stock" value={formatFcfa(s.stock_value)} hint="Au prix de vente" />
        <KpiTile icon={<Hourglass />} tone="rose" label="En cours de paiement" value={formatNumber(s.units_locked)} hint="Réservés quelques minutes" />
        <KpiTile icon={<PackageX />} tone="ciel" label="Pièces épuisées" value={formatNumber(s.pieces_sold_out)} hint="En ligne, sans exemplaire" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Inventaire" subtitle="Les exemplaires les plus bas en premier">
          {variants.length === 0 ? (
            <EmptyState icon={<Boxes />} tone="vert" title="Aucun exemplaire en stock">
              Chaque exemplaire (taille, âge, référence de l&apos;étiquette QR) apparaîtra ici avec sa quantité.
            </EmptyState>
          ) : (
            <Table head={["Référence", "Pièce", "Taille", "Prix", "Stock"]} caption="Inventaire">
              {variants.map((v) => (
                // Toute la ligne ouvre la fiche de l'article (le lien du nom s'étend sur la ligne).
                <tr key={v.id} className="relative cursor-pointer hover:bg-creme/60">
                  <td className={`${td} font-mono text-xs font-bold`}>{v.reference}</td>
                  <td className={td}>
                    <Link
                      href={`/admin/pieces/${v.products.id}`}
                      className="block max-w-56 truncate font-bold text-encre after:absolute after:inset-0 hover:text-ciel-fonce focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ciel"
                    >
                      {v.products.name}
                    </Link>
                    {v.products.status === "brouillon" && <span className="text-xs text-gris">Brouillon</span>}
                  </td>
                  <td className={`${td} whitespace-nowrap text-gris`}>{[v.size, v.age_range].filter(Boolean).join(" · ") || "–"}</td>
                  <td className={`${td} whitespace-nowrap tabular-nums`}>{v.products.price_on_request ? "Sur demande" : formatFcfa(v.products.price)}</td>
                  <td className={td}>
                    {v.stock_qty === 0 ? <Pill tone="rose">Épuisé</Pill> : <span className="font-extrabold tabular-nums">{v.stock_qty}</span>}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Card>

        <Card title="Derniers mouvements" subtitle="Ventes, entrées et corrections">
          {moves.length === 0 ? (
            <EmptyState icon={<History />} tone="ciel" title="Aucun mouvement" compact>
              Chaque vente (en ligne ou en boutique), entrée de marchandise ou correction sera tracée ici.
            </EmptyState>
          ) : (
            <ul className="-my-2 divide-y divide-ligne">
              {moves.map((m) => {
                const meta = MOVEMENT[m.type] ?? { label: m.type, tone: "neutre" as Tone };
                return (
                  <li key={m.id} className="relative flex items-start gap-3 py-3">
                    <span
                      className={`mt-0.5 w-12 shrink-0 text-right font-titre text-lg font-bold tabular-nums ${m.quantity < 0 ? "text-rose-fonce" : "text-vert-fonce"}`}
                    >
                      {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-encre">
                        {m.product_variants?.products ? (
                          <Link href={`/admin/pieces/${m.product_variants.products.id}`} className="after:absolute after:inset-0 hover:text-ciel-fonce">
                            {m.product_variants.products.name}
                          </Link>
                        ) : (
                          "Pièce supprimée"
                        )}
                        <span className="font-mono text-xs text-gris"> {m.product_variants?.reference}</span>
                      </p>
                      <p className="text-xs text-gris">
                        {formatDateTime(m.created_at)}
                        {m.actor?.full_name ? ` · ${m.actor.full_name}` : ""}
                      </p>
                    </div>
                    <Pill tone={meta.tone}>{meta.label}</Pill>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
