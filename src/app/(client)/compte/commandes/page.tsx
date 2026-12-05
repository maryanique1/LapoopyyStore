import type { Metadata } from "next";
import { Suspense } from "react";
import { Info, Package, ShoppingBag, Store, Truck } from "lucide-react";
import { PageSkeleton } from "@/components/dashboard/skeleton";
import { ButtonLink, Card, EmptyState, PageHeader, StatusBadge } from "@/components/dashboard/ui";
import { requireClient } from "@/lib/auth/session";
import { DELIVERY_LABEL, formatDateTime, formatFcfa, type OrderStatus } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Mes commandes" };

type OrderRow = {
  id: string;
  number: string;
  total: number;
  status: OrderStatus;
  delivery_mode: string;
  delivery_area: string | null;
  rejection_note: string | null;
  created_at: string;
  order_items: { id: string; product_name: string; size: string | null; quantity: number; unit_price: number }[];
};

/** Ce que le client doit savoir à chaque étape. */
const NEXT_STEP: Partial<Record<OrderStatus, string>> = {
  a_contacter: "L'équipe vous contacte sur WhatsApp pour le paiement.",
  paiement_a_verifier: "Votre capture de paiement est en cours de vérification.",
  payee: "Paiement confirmé : vos pièces sont mises de côté.",
  prete: "Vos pièces sont prêtes.",
  en_livraison: "Vos pièces sont en route avec le coursier.",
  plus_disponible: "Une pièce a été payée par un autre client avant vous.",
};

export default function MyOrdersPage() {
  return (
    <Suspense fallback={<PageSkeleton tiles={0} blocks={1} />}>
      <MyOrders />
    </Suspense>
  );
}

async function MyOrders() {
  const user = await requireClient("/compte/commandes");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select("id, number, total, status, delivery_mode, delivery_area, rejection_note, created_at, order_items(id, product_name, size, quantity, unit_price)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(`Mes commandes : ${error.message}`);
  const orders = (data ?? []) as unknown as OrderRow[];

  return (
    <>
      <PageHeader title="Mes commandes" subtitle="Le suivi de chaque commande, de la réservation à la remise des pièces." />

      {orders.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ShoppingBag />}
            tone="jaune"
            title="Vous n'avez pas encore commandé"
            action={
              <ButtonLink href="/" icon={<Store />}>
                Entrer dans la boutique
              </ButtonLink>
            }
          >
            Les pièces sont souvent uniques : le premier qui paie l&apos;emporte. Vos commandes s&apos;afficheront ici.
          </EmptyState>
        </Card>
      ) : (
        <div className="space-y-4">
          {orders.map((o) => (
            <Card key={o.id} padded={false}>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-ligne px-5 py-4 sm:px-6">
                <span className="grid size-11 place-items-center rounded-2xl bg-ciel-pale text-ciel-fonce">
                  <Package className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-titre text-lg font-bold text-encre">Commande {o.number}</p>
                  <p className="text-sm text-gris">Passée le {formatDateTime(o.created_at)}</p>
                </div>
                <StatusBadge status={o.status} audience="client" />
              </div>
              <ul className="divide-y divide-ligne px-5 sm:px-6">
                {o.order_items.map((i) => (
                  <li key={i.id} className="flex items-center gap-3 py-3 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold text-encre">{i.product_name}</span>
                      {i.size && <span className="text-gris">{i.size}</span>}
                    </span>
                    <span className="whitespace-nowrap text-gris tabular-nums">
                      {i.quantity} × {formatFcfa(i.unit_price)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-b-3xl bg-creme/70 px-5 py-4 sm:px-6">
                <span className="inline-flex items-center gap-2 text-sm text-gris">
                  <Truck className="size-4" aria-hidden />
                  {DELIVERY_LABEL[o.delivery_mode] ?? o.delivery_mode}
                  {o.delivery_area ? ` · ${o.delivery_area}` : ""}
                </span>
                {(NEXT_STEP[o.status] || o.rejection_note) && (
                  <span className="inline-flex items-center gap-2 text-sm font-bold text-ciel-fonce">
                    <Info className="size-4" aria-hidden />
                    {o.rejection_note || NEXT_STEP[o.status]}
                  </span>
                )}
                <span className="ml-auto font-titre text-xl font-bold text-encre tabular-nums">{formatFcfa(o.total)}</span>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
