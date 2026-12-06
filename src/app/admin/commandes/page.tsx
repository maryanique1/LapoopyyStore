import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { MessageCircle, Search, ShoppingBag } from "lucide-react";
import { PageSkeleton } from "@/components/dashboard/skeleton";
import { Avatar, Card, EmptyState, PageHeader, StatusBadge, Table, td } from "@/components/dashboard/ui";
import { requireAdmin } from "@/lib/auth/session";
import {
  DELIVERY_LABEL,
  formatDateTime,
  formatFcfa,
  isOrderStatus,
  ORDER_STATUS,
  ORDER_STATUSES,
  PAYMENT_LABEL,
  whatsappLink,
  type OrderStatus,
} from "@/lib/format";
import { orderWhatsappText } from "@/lib/orders/whatsapp-text";
import { formatPhone } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Commandes" };

type OrderRow = {
  id: string;
  number: string;
  contact_name: string;
  contact_phone: string;
  total: number;
  status: OrderStatus;
  payment_choice: string;
  delivery_mode: string;
  delivery_area: string | null;
  courier_name: string | null;
  courier_phone: string | null;
  rejection_note: string | null;
  created_at: string;
  order_items: { quantity: number; product_name: string; size: string | null }[];
};

export default function OrdersPage({ searchParams }: PageProps<"/admin/commandes">) {
  return (
    <Suspense fallback={<PageSkeleton tiles={0} blocks={1} />}>
      <OrdersView searchParams={searchParams} />
    </Suspense>
  );
}

/** Texte libre → motif sûr pour un filtre PostgREST (pas de virgule, parenthèse ni joker). */
function searchPattern(q: string) {
  const clean = q.replace(/[,()%*\\:"']/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  return clean ? `%${clean}%` : null;
}

async function OrdersView({ searchParams }: Pick<PageProps<"/admin/commandes">, "searchParams">) {
  await requireAdmin("/admin/commandes");
  const params = await searchParams;
  const statut = typeof params.statut === "string" ? params.statut : "";
  const q = typeof params.q === "string" ? params.q : "";
  const pattern = searchPattern(q);

  const supabase = await createClient();
  let query = supabase
    .from("orders")
    .select(
      "id, number, contact_name, contact_phone, total, status, payment_choice, delivery_mode, delivery_area, courier_name, courier_phone, rejection_note, created_at, order_items(quantity, product_name, size)",
    )
    .order("created_at", { ascending: false })
    .limit(200);
  if (statut === "a_traiter") query = query.in("status", ["paiement_a_verifier", "a_contacter"]);
  else if (isOrderStatus(statut)) query = query.eq("status", statut);
  if (pattern) {
    const digits = q.replace(/\D/g, "");
    const filters = [`number.ilike.${pattern}`, `contact_name.ilike.${pattern}`];
    if (digits.length >= 4) filters.push(`contact_phone.ilike.%${digits}%`);
    query = query.or(filters.join(","));
  }

  const [{ data, error }, { data: stats }] = await Promise.all([query, supabase.rpc("admin_dashboard")]);
  if (error) throw new Error(`Commandes : ${error.message}`);
  const orders = (data ?? []) as unknown as OrderRow[];
  const counts = ((stats as { orders_by_status?: Record<string, number> } | null)?.orders_by_status ?? {}) as Record<string, number>;
  const total = Object.values(counts).reduce((a, n) => a + Number(n), 0);
  const toHandle = Number(counts.paiement_a_verifier ?? 0) + Number(counts.a_contacter ?? 0);

  const chips: { key: string; label: string; count: number }[] = [
    { key: "", label: "Toutes", count: total },
    { key: "a_traiter", label: "À traiter", count: toHandle },
    ...ORDER_STATUSES.map((s) => ({ key: s, label: ORDER_STATUS[s].label, count: Number(counts[s] ?? 0) })),
  ];
  const hrefFor = (key: string) => {
    const sp = new URLSearchParams();
    if (key) sp.set("statut", key);
    if (q) sp.set("q", q);
    const s = sp.toString();
    return s ? `/admin/commandes?${s}` : "/admin/commandes";
  };
  const currentKey = chips.some((c) => c.key === statut) ? statut : "";
  const activeLabel = chips.find((c) => c.key === currentKey)!.label;

  return (
    <>
      <PageHeader
        title="Commandes"
        subtitle="Toutes les commandes du site, les plus récentes en premier. Filtrez par statut ou cherchez un client."
      />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <nav aria-label="Filtrer par statut" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-1 lg:flex-wrap lg:px-0">
          {chips.map((c) => {
            const active = c.key === currentKey;
            return (
              <Link
                key={c.key || "toutes"}
                href={hrefFor(c.key)}
                aria-current={active ? "page" : undefined}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-extrabold transition ${
                  active ? "bg-encre text-white" : "bg-white text-encre ring-1 ring-ligne hover:bg-jaune-pale"
                }`}
              >
                {c.label}
                <span className={`rounded-full px-1.5 text-xs tabular-nums ${active ? "bg-white/20" : "bg-creme text-gris"}`}>{c.count}</span>
              </Link>
            );
          })}
        </nav>
        <Form action="/admin/commandes" className="relative lg:w-80" role="search">
          {statut && <input type="hidden" name="statut" value={statut} />}
          <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-gris" aria-hidden />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="N°, nom ou téléphone"
            aria-label="Rechercher une commande"
            className="h-11 w-full rounded-full border border-ligne bg-white pl-11 pr-4 text-sm outline-none focus:border-ciel focus:ring-4 focus:ring-ciel/20"
          />
        </Form>
      </div>

      <Card
        title={`${activeLabel}${q ? ` · « ${q} »` : ""}`}
        subtitle={`${orders.length} commande${orders.length > 1 ? "s" : ""}${orders.length === 200 ? " (les 200 plus récentes)" : ""}`}
      >
        {orders.length === 0 ? (
          <EmptyState icon={<ShoppingBag />} title={q || statut ? "Aucune commande ne correspond" : "Aucune commande pour l'instant"}>
            {q || statut ? (
              <Link href="/admin/commandes" className="font-bold text-ciel-fonce hover:underline">
                Voir toutes les commandes
              </Link>
            ) : (
              "Les commandes passées sur le site apparaîtront ici dès la première."
            )}
          </EmptyState>
        ) : (
          <Table head={["Commande", "Client", "Pièces", "Paiement", "Livraison", "Total", "Statut", <span key="a" className="sr-only">Actions</span>]} caption="Commandes">
            {orders.map((o) => {
              const n = o.order_items.reduce((a, i) => a + i.quantity, 0);
              return (
                <tr key={o.id} className="hover:bg-creme/60">
                  <td className={td}>
                    <Link href={`/admin/commandes/${o.id}`} className="block font-extrabold text-encre underline-offset-2 hover:underline">
                      {o.number}
                    </Link>
                    <span className="block whitespace-nowrap text-xs text-gris">{formatDateTime(o.created_at)}</span>
                  </td>
                  <td className={td}>
                    <span className="flex items-center gap-2.5">
                      <Avatar name={o.contact_name} size="sm" />
                      <span className="min-w-0">
                        <span className="block max-w-44 truncate font-bold">{o.contact_name}</span>
                        <span className="block whitespace-nowrap text-xs text-gris">{formatPhone(o.contact_phone)}</span>
                      </span>
                    </span>
                  </td>
                  <td className={td}>
                    <span className="block max-w-56 truncate" title={o.order_items.map((i) => i.product_name).join(", ")}>
                      {o.order_items[0]?.product_name ?? "–"}
                      {o.order_items.length > 1 ? ` +${o.order_items.length - 1}` : ""}
                    </span>
                    <span className="block text-xs text-gris">
                      {n} article{n > 1 ? "s" : ""}
                    </span>
                  </td>
                  <td className={`${td} whitespace-nowrap text-gris`}>{PAYMENT_LABEL[o.payment_choice] ?? o.payment_choice}</td>
                  <td className={td}>
                    <span className="block whitespace-nowrap">{DELIVERY_LABEL[o.delivery_mode] ?? o.delivery_mode}</span>
                    {o.delivery_area && <span className="block max-w-40 truncate text-xs text-gris">{o.delivery_area}</span>}
                  </td>
                  <td className={`${td} whitespace-nowrap font-extrabold tabular-nums`}>{formatFcfa(o.total)}</td>
                  <td className={td}>
                    <StatusBadge status={o.status} />
                  </td>
                  <td className={td}>
                    <span className="flex items-center gap-2">
                    <Link
                      href={`/admin/commandes/${o.id}`}
                      className={`inline-flex min-h-9 items-center whitespace-nowrap rounded-xl px-3 py-1.5 text-sm font-extrabold transition ${
                        o.status === "paiement_a_verifier" ? "bg-jaune text-marine hover:brightness-95" : "bg-white text-encre ring-1 ring-ligne hover:bg-jaune-pale"
                      }`}
                    >
                      {o.status === "paiement_a_verifier" ? "Vérifier" : "Ouvrir"}
                      <span className="sr-only"> la commande {o.number}</span>
                    </Link>
                    <a
                      href={whatsappLink(o.contact_phone, orderWhatsappText(o))}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="grid size-9 place-items-center rounded-full bg-vert-pale text-vert-fonce hover:bg-vert/30"
                      title={`Écrire à ${o.contact_name} sur WhatsApp`}
                    >
                      <MessageCircle className="size-[18px]" aria-hidden />
                      <span className="sr-only">WhatsApp</span>
                    </a>
                    </span>
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>
    </>
  );
}
