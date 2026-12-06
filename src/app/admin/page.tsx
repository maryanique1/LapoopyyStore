import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  Banknote,
  Boxes,
  CircleCheck,
  Hourglass,
  Inbox,
  MessageCircle,
  ShoppingBag,
  Store,
  Users,
} from "lucide-react";
import { FormMessage } from "@/components/forms";
import { DailyRevenueChart, MeterList, SegmentedBar, SERIES } from "@/components/dashboard/charts";
import { PageSkeleton } from "@/components/dashboard/skeleton";
import {
  Avatar,
  ButtonLink,
  Card,
  CardLink,
  EmptyState,
  KpiTile,
  PageHeader,
  StatusBadge,
  Table,
  td,
} from "@/components/dashboard/ui";
import { requireAdmin } from "@/lib/auth/session";
import { orderWhatsappText, type MessageItem } from "@/lib/orders/whatsapp-text";
import {
  DELIVERY_LABEL,
  formatDateTime,
  formatFcfa,
  formatLongDate,
  formatMonthYear,
  formatNumber,
  formatRelative,
  ORDER_STATUS,
  ORDER_STATUSES,
  capitalize,
  whatsappLink,
  type OrderStatus,
} from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Tableau de bord" };

type AdminStats = {
  orders_by_status: Partial<Record<OrderStatus, number>>;
  orders_total: number;
  orders_today: number;
  revenue_online: number;
  revenue_online_month: number;
  revenue_shop: number;
  revenue_shop_month: number;
  revenue_by_day: { day: string; online: number; shop: number }[];
  units_sold_online: number;
  units_sold_shop: number;
  units_in_stock: number;
  units_locked: number;
  stock_value: number;
  pieces_total: number;
  pieces_published: number;
  pieces_sold_out: number;
  clients_total: number;
  clients_30d: number;
};

type OrderRow = {
  id: string;
  number: string;
  contact_name: string;
  contact_phone: string;
  total: number;
  status: OrderStatus;
  created_at: string;
  proof_uploaded_at: string | null;
  delivery_mode: string;
  rejection_note: string | null;
  order_items: MessageItem[];
};

type LockRow = {
  id: string;
  quantity: number;
  expires_at: string | null;
  orders: { number: string; contact_name: string } | null;
  product_variants: { reference: string; size: string | null; products: { name: string } | null } | null;
};

export default function AdminHomePage({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<PageSkeleton tiles={5} blocks={4} />}>
      <AdminDashboard searchParams={searchParams} />
    </Suspense>
  );
}

const ORDER_FIELDS = "id, number, contact_name, contact_phone, total, status, created_at, proof_uploaded_at, delivery_mode, rejection_note, order_items(product_name, size, quantity, products(slug, status))";

async function AdminDashboard({ searchParams }: Pick<PageProps<"/admin">, "searchParams">) {
  const user = await requireAdmin();
  const params = await searchParams;
  const supabase = await createClient();
  const now = new Date();

  const [statsRes, pendingRes, latestRes, locksRes] = await Promise.all([
    supabase.rpc("admin_dashboard"),
    supabase.from("orders").select(ORDER_FIELDS).in("status", ["paiement_a_verifier", "a_contacter"]).order("created_at").limit(30),
    supabase.from("orders").select(ORDER_FIELDS).order("created_at", { ascending: false }).limit(6),
    supabase
      .from("payment_locks")
      .select("id, quantity, expires_at, orders(number, contact_name), product_variants(reference, size, products(name))")
      .eq("status", "active")
      .gt("expires_at", now.toISOString())
      .order("expires_at")
      .limit(5),
  ]);
  // Une lecture en échec ne doit jamais s'afficher « Rien à traiter » : la page d'erreur propose de réessayer.
  const failed = statsRes.error ?? pendingRes.error ?? latestRes.error ?? locksRes.error;
  if (failed) throw new Error(`Tableau de bord : ${failed.message}`);

  const s = statsRes.data as AdminStats;
  const byStatus = (k: OrderStatus) => Number(s.orders_by_status[k] ?? 0);
  const toVerify = byStatus("paiement_a_verifier");
  const toContact = byStatus("a_contacter");

  // Captures dans l'ordre d'arrivée, puis commandes à contacter, les plus anciennes d'abord.
  const pending = ((pendingRes.data ?? []) as unknown as OrderRow[])
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === "paiement_a_verifier" ? -1 : 1;
      const ta = a.proof_uploaded_at ?? a.created_at;
      const tb = b.proof_uploaded_at ?? b.created_at;
      return ta.localeCompare(tb);
    })
    .slice(0, 6);
  const latest = (latestRes.data ?? []) as unknown as OrderRow[];
  const locks = (locksRes.data ?? []) as unknown as LockRow[];

  const firstName = user.fullName.split(" ")[0] || "l'équipe";
  const unitsAvailable = Math.max(0, Number(s.units_in_stock) - Number(s.units_locked));
  const unitsSold = Number(s.units_sold_online) + Number(s.units_sold_shop);
  const monthRevenue = Number(s.revenue_online_month) + Number(s.revenue_shop_month);

  return (
    <>
      <PageHeader
        variant="admin"
        title="Tableau de bord"
        subtitle={
          <>
            Bonjour {firstName} · {capitalize(formatLongDate(now))}
          </>
        }
        actions={
          <>
            <ButtonLink href="/" variant="secondary" icon={<Store />}>
              Voir la boutique
            </ButtonLink>
            <ButtonLink href="/admin/commandes?statut=a_traiter" icon={<Inbox />}>
              Commandes à traiter
            </ButtonLink>
          </>
        }
      />

      {params.mdp === "ok" && (
        <div className="mb-6">
          <FormMessage success="Votre mot de passe est enregistré." />
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 @min-[38rem]:grid-cols-3 @min-[58rem]:grid-cols-5">
        <KpiTile
          icon={<Inbox />}
          tone="rose"
          label="À traiter"
          value={formatNumber(toVerify + toContact)}
          hint={`${toVerify} paiement${toVerify > 1 ? "s" : ""} à vérifier`}
          href="/admin/commandes?statut=a_traiter"
        />
        <KpiTile
          icon={<Banknote />}
          tone="vert"
          label={`Ventes de ${formatMonthYear(now).split(" ")[0]}`}
          value={formatFcfa(monthRevenue)}
          hint={`En ligne ${formatNumber(s.revenue_online_month)} · boutique ${formatNumber(s.revenue_shop_month)}`}
        />
        <KpiTile
          icon={<ShoppingBag />}
          tone="ciel"
          label="Commandes"
          value={formatNumber(s.orders_total)}
          hint={`${s.orders_today} aujourd'hui`}
          href="/admin/commandes"
        />
        <KpiTile
          icon={<Boxes />}
          tone="jaune"
          label="Exemplaires en stock"
          value={formatNumber(s.units_in_stock)}
          hint={`Valeur ${formatFcfa(s.stock_value)}`}
          href="/admin/stock"
        />
        <KpiTile
          icon={<Users />}
          tone="ciel"
          label="Clients"
          value={formatNumber(s.clients_total)}
          hint={`+${s.clients_30d} ces 30 derniers jours`}
          href="/admin/clients"
        />
      </div>

      <div className="mt-5 grid gap-5 @min-[52rem]:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <Card
          title="À traiter en priorité"
          subtitle="Captures de paiement dans l'ordre d'arrivée, puis clients à contacter"
          action={pending.length > 0 ? <CardLink href="/admin/commandes?statut=a_traiter">Tout voir</CardLink> : undefined}
        >
          {pending.length === 0 ? (
            <EmptyState icon={<CircleCheck />} tone="vert" title="Rien à traiter pour l'instant" compact>
              Les commandes « Paiement à vérifier » et « À contacter » s&apos;afficheront ici, les plus anciennes en premier.
            </EmptyState>
          ) : (
            <ul className="-my-2 divide-y divide-ligne">
              {pending.map((o) => (
                <li key={o.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 py-3 @min-[64rem]:grid-cols-[auto_minmax(0,1fr)_auto]">
                  <Avatar name={o.contact_name} />
                  <div className="min-w-0 flex-1">
                    <p className="wrap-break-word font-extrabold text-marine">
                      <Link href={`/admin/commandes/${o.id}`} className="underline-offset-2 hover:underline">
                        {o.contact_name} <span className="font-bold text-gris">· {o.number}</span>
                      </Link>
                    </p>
                    <p className="text-sm text-gris">
                      {itemsCount(o)} · {formatFcfa(o.total)} ·{" "}
                      {o.status === "paiement_a_verifier" && o.proof_uploaded_at
                        ? `capture reçue ${formatRelative(o.proof_uploaded_at, now.getTime())}`
                        : `commandé ${formatRelative(o.created_at, now.getTime())}`}
                    </p>
                  </div>
                  <div className="col-start-2 flex flex-wrap items-center gap-2 @min-[64rem]:col-start-auto">
                    <StatusBadge status={o.status} />
                    <Link
                      href={`/admin/commandes/${o.id}`}
                      className={`inline-flex min-h-9 items-center rounded-xl px-3 py-1.5 text-sm font-extrabold transition ${
                        o.status === "paiement_a_verifier" ? "bg-jaune text-marine hover:brightness-95" : "bg-white text-encre ring-1 ring-ligne hover:bg-jaune-pale"
                      }`}
                    >
                      {o.status === "paiement_a_verifier" ? "Vérifier la capture" : "Ouvrir"}
                    </Link>
                    <a
                      href={whatsappLink(o.contact_phone, orderWhatsappText(o))}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-vert-pale px-3 py-1.5 text-sm font-extrabold text-vert-fonce hover:bg-vert/30"
                    >
                      <MessageCircle className="size-4" aria-hidden />
                      WhatsApp
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Paiements en cours" subtitle="Pièces réservées le temps du paiement">
          {locks.length === 0 ? (
            <EmptyState icon={<Hourglass />} tone="jaune" title="Aucun paiement en cours" compact>
              Quand un client clique sur « Payer maintenant », sa pièce est réservée quelques minutes et apparaît ici.
            </EmptyState>
          ) : (
            <ul className="space-y-3">
              {locks.map((l) => (
                <li key={l.id} className="flex items-center gap-3 rounded-2xl bg-jaune-pale/60 p-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-jaune-fonce">
                    <Hourglass className="size-5" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-extrabold text-encre">
                      {l.product_variants?.products?.name ?? "Pièce"}
                      {l.product_variants?.size ? ` · ${l.product_variants.size}` : ""}
                    </p>
                    <p className="truncate text-xs text-gris">
                      {l.orders?.contact_name} · {l.orders?.number}
                    </p>
                    {l.expires_at && (
                      <p className="mt-0.5 text-xs font-extrabold text-jaune-fonce">
                        Fin de la réservation {formatRelative(l.expires_at, now.getTime())}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-5 grid gap-5 @min-[52rem]:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <Card
          title="Chiffre d'affaires · 14 derniers jours"
          subtitle={`Paiements vérifiés et ventes en boutique · total depuis l'ouverture ${formatFcfa(
            Number(s.revenue_online) + Number(s.revenue_shop),
          )}`}
        >
          <DailyRevenueChart days={s.revenue_by_day} />
        </Card>

        <Card title="État du stock" subtitle="Exemplaires, toutes pièces confondues" action={<CardLink href="/admin/stock">Stock</CardLink>}>
          {Number(s.units_in_stock) + unitsSold === 0 ? (
            <EmptyState icon={<Boxes />} tone="jaune" title="Le stock est vide" compact action={<ButtonLink href="/admin/pieces" variant="secondary">Voir les pièces</ButtonLink>}>
              Les exemplaires apparaîtront ici dès l&apos;ajout des premières pièces.
            </EmptyState>
          ) : (
            <SegmentedBar
              unit="exemplaires"
              segments={[
                { label: "Disponibles", value: unitsAvailable, color: SERIES.vert, hint: "Visibles et achetables" },
                { label: "En paiement", value: Number(s.units_locked), color: SERIES.rose, hint: "Réservés quelques minutes" },
                {
                  label: "Vendus",
                  value: unitsSold,
                  color: SERIES.bleu,
                  hint: `${formatNumber(s.units_sold_online)} en ligne · ${formatNumber(s.units_sold_shop)} en boutique`,
                },
              ]}
            />
          )}
          <dl className="mt-6 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-2xl bg-creme p-3">
              <dt className="font-bold text-gris">Pièces en ligne</dt>
              <dd className="mt-0.5 font-titre text-xl font-bold text-encre tabular-nums">
                {formatNumber(s.pieces_published)}
                <span className="text-sm font-bold text-gris"> / {formatNumber(s.pieces_total)}</span>
              </dd>
            </div>
            <div className="rounded-2xl bg-creme p-3">
              <dt className="font-bold text-gris">Pièces épuisées</dt>
              <dd className="mt-0.5 font-titre text-xl font-bold text-encre tabular-nums">{formatNumber(s.pieces_sold_out)}</dd>
            </div>
          </dl>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 @min-[62rem]:grid-cols-[minmax(0,2.25fr)_minmax(0,1fr)]">
        <Card
          title="Dernières commandes"
          action={latest.length > 0 ? <CardLink href="/admin/commandes">Toutes les commandes</CardLink> : undefined}
        >
          {latest.length === 0 ? (
            <EmptyState icon={<ShoppingBag />} title="Aucune commande pour l'instant" compact>
              Chaque commande passée sur le site s&apos;affichera ici, avec son statut.
            </EmptyState>
          ) : (
            <Table head={["Commande", "Client", "Articles", "Total", "Statut"]} caption="Dernières commandes">
              {latest.map((o) => (
                <tr key={o.id}>
                  <td className={td}>
                    <span className="block font-extrabold text-encre">{o.number}</span>
                    <span className="block whitespace-nowrap text-xs text-gris">{formatDateTime(o.created_at)}</span>
                  </td>
                  <td className={td}>
                    <span className="flex items-center gap-2.5">
                      <Avatar name={o.contact_name} size="sm" />
                      <span className="max-w-40 truncate font-bold">{o.contact_name}</span>
                    </span>
                  </td>
                  <td className={td}>
                    <span className="block whitespace-nowrap tabular-nums">{itemsCount(o)}</span>
                    <span className="block whitespace-nowrap text-xs text-gris">{DELIVERY_LABEL[o.delivery_mode] ?? o.delivery_mode}</span>
                  </td>
                  <td className={`${td} whitespace-nowrap font-extrabold tabular-nums`}>{formatFcfa(o.total)}</td>
                  <td className={td}>
                    <StatusBadge status={o.status} />
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Card>

        <Card title="Commandes par statut" subtitle={`${formatNumber(s.orders_total)} commande${s.orders_total > 1 ? "s" : ""} au total`}>
          {s.orders_total === 0 ? (
            <EmptyState icon={<Inbox />} title="Pas encore de commande" compact>
              La répartition par statut apparaîtra avec les premières commandes.
            </EmptyState>
          ) : (
            <MeterList
              rows={ORDER_STATUSES.map((st) => ({
                label: ORDER_STATUS[st].label,
                value: byStatus(st),
                href: `/admin/commandes?statut=${st}`,
                highlight: st === "paiement_a_verifier" || st === "a_contacter",
              }))}
            />
          )}
        </Card>
      </div>

      <p className="mt-8 text-center text-xs text-gris">
        Données à jour au chargement de la page ·{" "}
        <Link href="/admin" className="font-bold text-ciel-fonce hover:underline">
          Actualiser
        </Link>
      </p>
    </>
  );
}

function itemsCount(o: OrderRow) {
  const n = o.order_items.reduce((a, i) => a + i.quantity, 0);
  return `${n} article${n > 1 ? "s" : ""}`;
}
