import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, BadgeCheck, Clock, Info, MessageCircle, Package, Store, Truck } from "lucide-react";
import { PageSkeleton } from "@/components/dashboard/skeleton";
import { Card, PageHeader, StatusBadge } from "@/components/dashboard/ui";
import { requireClient } from "@/lib/auth/session";
import { DELIVERY_LABEL, formatDateTime, formatFcfa, whatsappLink, type OrderStatus } from "@/lib/format";
import { UUID_RE } from "@/lib/order-errors";
import { formatPhone } from "@/lib/phone";
import { getShopInfo } from "@/lib/shop";
import { createClient } from "@/lib/supabase/server";
import { CopyNumber, Countdown, PayNowForm, ProofUpload } from "./payment";

export const metadata: Metadata = { title: "Ma commande" };

type Order = {
  id: string;
  number: string;
  total: number;
  status: OrderStatus;
  payment_choice: "maintenant" | "etre_contacte";
  delivery_mode: string;
  delivery_area: string | null;
  contact_name: string;
  contact_phone: string;
  rejection_note: string | null;
  payment_proof_path: string | null;
  created_at: string;
  order_items: { id: string; product_name: string; size: string | null; quantity: number; unit_price: number }[];
};

type PaymentDetails = {
  number: string;
  amount: number;
  lock_expires_at: string | null;
  accounts: { operator: string; number: string; holder_name: string | null }[];
};

const STATUS_TEXT: Partial<Record<OrderStatus, string>> = {
  payee: "Paiement confirmé : vos articles sont mis de côté. Nous vous prévenons dès qu'ils sont prêts.",
  prete: "Vos articles sont prêts : passez les retirer, ou le coursier part bientôt.",
  en_livraison: "Vos articles sont en route avec le coursier.",
  terminee: "Commande remise. Merci et à bientôt chez Lapoopyy Store !",
  plus_disponible: "Un article a été payé par un autre client avant vous. Écrivez-nous : nous avons peut-être un article proche.",
  annulee: "Cette commande a été annulée.",
};

export default function OrderPage({ params }: PageProps<"/compte/commandes/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton tiles={0} blocks={2} />}>
      <OrderView params={params} />
    </Suspense>
  );
}

async function OrderView({ params }: Pick<PageProps<"/compte/commandes/[id]">, "params">) {
  const { id } = await params;
  const user = await requireClient(`/compte/commandes/${id}`);
  if (!UUID_RE.test(id)) notFound();

  const supabase = await createClient();
  const [{ data }, shop] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "id, number, total, status, payment_choice, delivery_mode, delivery_area, contact_name, contact_phone, rejection_note, payment_proof_path, created_at, order_items(id, product_name, size, quantity, unit_price)",
      )
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle(),
    getShopInfo(),
  ]);
  const order = data as unknown as Order | null;
  if (!order) notFound();

  // Numéros de dépôt : seulement pendant le délai de paiement (sinon la base refuse).
  let payment: PaymentDetails | null = null;
  if (order.status === "a_contacter") {
    const res = await supabase.rpc("get_payment_details", { p_order: order.id });
    if (!res.error) payment = res.data as PaymentDetails;
  }

  return (
    <>
      <Link href="/compte/commandes" className="mb-4 inline-flex items-center gap-1.5 text-sm font-bold text-gris hover:text-encre">
        <ArrowLeft className="size-4" aria-hidden />
        Mes commandes
      </Link>
      <PageHeader title={`Commande ${order.number}`} subtitle={`Passée le ${formatDateTime(order.created_at)}`} actions={<StatusBadge status={order.status} audience="client" />} />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          {order.status === "a_contacter" && payment && <PayCard order={order} payment={payment} userId={user.id} />}

          {order.status === "a_contacter" && !payment && (
            <Card title="Paiement">
              <p className="text-gris">
                {order.payment_choice === "etre_contacte"
                  ? "L'équipe va vous écrire sur WhatsApp pour le paiement. Vous pouvez aussi payer tout de suite : les articles vous sont gardés le temps du paiement."
                  : "Le délai de paiement est passé : les articles sont de nouveau en vente. S'ils sont encore libres, vous pouvez relancer le paiement."}
              </p>
              {order.rejection_note && (
                <p className="mt-3 flex gap-2 rounded-2xl bg-rose-pale px-4 py-3 text-sm font-bold text-rose-fonce">
                  <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
                  {order.rejection_note}
                </p>
              )}
              <div className="mt-5">
                <PayNowForm order={order.id} />
              </div>
            </Card>
          )}

          {order.status === "paiement_a_verifier" && (
            <Card>
              <div className="flex gap-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-rose-pale text-rose-fonce">
                  <Clock className="size-6" aria-hidden />
                </span>
                <div>
                  <p className="font-titre text-xl font-bold text-encre">Capture reçue</p>
                  <p className="mt-1 text-gris">
                    L&apos;équipe vérifie votre paiement. Les articles vous sont gardés pendant la vérification ; vous serez prévenu sur
                    WhatsApp.
                  </p>
                  <div className="mt-4">
                    <ProofUpload order={order.id} userId={user.id} label="Remplacer la capture" />
                  </div>
                </div>
              </div>
            </Card>
          )}

          {STATUS_TEXT[order.status] && (
            <Card>
              <div className="flex gap-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-vert-pale text-vert-fonce">
                  <BadgeCheck className="size-6" aria-hidden />
                </span>
                <p className="self-center font-semibold text-encre">{order.rejection_note || STATUS_TEXT[order.status]}</p>
              </div>
            </Card>
          )}

          <Card title="Articles" padded={false}>
            <ul className="divide-y divide-ligne px-5 sm:px-6">
              {order.order_items.map((i) => (
                <li key={i.id} className="flex items-center gap-3 py-3.5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ciel-pale text-ciel-fonce">
                    <Package className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold text-encre">{i.product_name}</span>
                    {i.size && <span className="text-sm text-gris">{i.size}</span>}
                  </span>
                  <span className="whitespace-nowrap text-sm text-gris tabular-nums">
                    {i.quantity} × {formatFcfa(i.unit_price)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="flex items-baseline justify-between rounded-b-3xl bg-creme/70 px-5 py-4 sm:px-6">
              <span className="font-bold text-encre">Total</span>
              <span className="font-titre text-2xl font-bold tabular-nums text-encre">{formatFcfa(order.total)}</span>
            </p>
          </Card>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-24">
          <Card title="Remise">
            <p className="flex gap-2.5 font-semibold text-encre">
              {order.delivery_mode === "coursier" ? <Truck className="mt-0.5 size-5 shrink-0 text-ciel-fonce" aria-hidden /> : <Store className="mt-0.5 size-5 shrink-0 text-ciel-fonce" aria-hidden />}
              <span>
                {DELIVERY_LABEL[order.delivery_mode] ?? order.delivery_mode}
                {order.delivery_area && <span className="block text-sm font-normal text-gris">{order.delivery_area}</span>}
                {order.delivery_mode === "coursier" && <span className="block text-sm font-normal text-gris">Le coursier se paie à la livraison.</span>}
              </span>
            </p>
            <p className="mt-4 text-sm text-gris">
              Contact : <b className="text-encre">{order.contact_name}</b>, {formatPhone(order.contact_phone)}
            </p>
          </Card>
          <Card title="Une question ?">
            <a
              href={whatsappLink(shop.phone, `Bonjour Lapoopyy Store ! À propos de ma commande ${order.number}.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-vert-fonce px-5 py-3 font-extrabold text-white shadow-md transition hover:brightness-110"
            >
              <MessageCircle className="size-5" aria-hidden />
              Écrire sur WhatsApp
            </a>
          </Card>
        </aside>
      </div>
    </>
  );
}

function PayCard({ order, payment, userId }: { order: Order; payment: PaymentDetails; userId: string }) {
  return (
    <section className="overflow-hidden rounded-3xl bg-white shadow-lg shadow-black/5 ring-2 ring-jaune">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-jaune-pale px-5 py-4 sm:px-6">
        <div>
          <h2 className="font-titre text-xl font-bold text-encre">Payez par mobile money</h2>
          <p className="text-sm text-gris">Vos articles vous sont gardés jusqu&apos;à la fin du délai.</p>
        </div>
        {payment.lock_expires_at && <Countdown until={payment.lock_expires_at} />}
      </div>
      <ol className="space-y-6 p-5 sm:p-6">
        <li className="flex gap-4">
          <Step n={1} />
          <div className="min-w-0 flex-1">
            <p className="font-bold text-encre">
              Envoyez <span className="font-titre text-2xl tabular-nums">{formatFcfa(payment.amount)}</span> sur l&apos;un de ces numéros
            </p>
            {payment.accounts.length > 0 ? (
              <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {payment.accounts.map((a) => (
                  <li key={`${a.operator}-${a.number}`} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-creme px-4 py-3 ring-1 ring-ligne">
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-gris">{a.operator}</span>
                      <span className="block whitespace-nowrap font-titre text-lg font-bold tabular-nums text-encre">{formatPhone(a.number)}</span>
                      {a.holder_name && <span className="block truncate text-sm text-gris">{a.holder_name}</span>}
                    </span>
                    <CopyNumber value={a.number} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 rounded-2xl bg-rose-pale px-4 py-3 text-sm font-bold text-rose-fonce">
                Les numéros de dépôt ne sont pas encore affichés : écrivez-nous sur WhatsApp pour payer.
              </p>
            )}
          </div>
        </li>
        <li className="flex gap-4">
          <Step n={2} />
          <p className="text-encre">
            En motif, indiquez la commande <b className="tabular-nums">{order.number}</b>.
          </p>
        </li>
        <li className="flex gap-4">
          <Step n={3} />
          <div>
            <p className="text-encre">Faites une capture d&apos;écran du paiement réussi, puis envoyez-la ici.</p>
            <div className="mt-3">
              <ProofUpload order={order.id} userId={userId} />
            </div>
          </div>
        </li>
      </ol>
    </section>
  );
}

function Step({ n }: { n: number }) {
  return <span className="grid size-8 shrink-0 place-items-center rounded-full bg-encre font-titre text-sm font-bold text-white">{n}</span>;
}
