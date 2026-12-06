import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ArrowLeft, Clock, ExternalLink, ImageOff, Info, MessageCircle, Package, Store, Truck } from "lucide-react";
import { PageSkeleton } from "@/components/dashboard/skeleton";
import { Avatar, ButtonLink, Card, PageHeader, StatusBadge } from "@/components/dashboard/ui";
import { requireAdmin } from "@/lib/auth/session";
import { DELIVERY_LABEL, formatDateTime, formatFcfa, ORDER_STATUS, PAYMENT_LABEL, whatsappLink, type OrderStatus } from "@/lib/format";
import { UUID_RE } from "@/lib/order-errors";
import { orderWhatsappText, type MessageItem } from "@/lib/orders/whatsapp-text";
import { formatPhone } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";
import { AttachProof, CourierForm, NotesForm, RejectPayment, StatusActions, ValidatePayment, type StatusChoice } from "./order-actions";

export const metadata: Metadata = { title: "Commande" };

type Order = {
  id: string;
  number: string;
  user_id: string;
  status: OrderStatus;
  payment_choice: string;
  total: number;
  delivery_mode: string;
  delivery_area: string | null;
  contact_name: string;
  contact_phone: string;
  courier_name: string | null;
  courier_phone: string | null;
  payment_proof_path: string | null;
  proof_uploaded_at: string | null;
  proof_uploaded_by: string | null;
  verified_by: string | null;
  verified_at: string | null;
  rejection_note: string | null;
  admin_notes: string | null;
  created_at: string;
  order_items: (MessageItem & { id: string; product_id: string | null; reference: string; unit_price: number })[];
};

type HistoryRow = { from_status: OrderStatus | null; status: OrderStatus; actor_id: string | null; created_at: string };

/** Changement de statut, dit comme l'équipe le vit. */
function historyText(from: OrderStatus | null, to: OrderStatus) {
  if (to === "a_contacter" && from === "paiement_a_verifier") return "Capture refusée";
  const text: Partial<Record<OrderStatus, string>> = {
    paiement_a_verifier: "Capture envoyée",
    payee: "Paiement validé",
    prete: "Commande prête",
    en_livraison: "Partie en livraison",
    terminee: "Commande terminée",
    annulee: "Commande annulée",
    plus_disponible: "Article vendu ailleurs : plus disponible",
  };
  return text[to] ?? ORDER_STATUS[to].label;
}

/** Durée de validité du lien vers la capture (les captures sont privées). */
const PROOF_LINK_SECONDS = 15 * 60;

export default function AdminOrderPage({ params }: PageProps<"/admin/commandes/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton tiles={0} blocks={2} />}>
      <OrderView params={params} />
    </Suspense>
  );
}

async function OrderView({ params }: Pick<PageProps<"/admin/commandes/[id]">, "params">) {
  const { id } = await params;
  await requireAdmin(`/admin/commandes/${id}`);
  if (!UUID_RE.test(id)) notFound();

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, number, user_id, status, payment_choice, total, delivery_mode, delivery_area, contact_name, contact_phone, courier_name, courier_phone, payment_proof_path, proof_uploaded_at, proof_uploaded_by, verified_by, verified_at, rejection_note, admin_notes, created_at, order_items(id, product_id, product_name, reference, size, unit_price, quantity, products(slug, status))",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Commande : ${error.message}`);
  const order = data as unknown as Order | null;
  if (!order) notFound();

  const { data: historyData } = await supabase
    .from("order_status_history")
    .select("from_status, status, actor_id, created_at")
    .eq("order_id", id)
    .order("created_at");
  const history = (historyData ?? []) as HistoryRow[];
  const team = [...new Set([order.proof_uploaded_by, order.verified_by, ...history.map((h) => h.actor_id)])].filter(
    (x): x is string => Boolean(x) && x !== order.user_id,
  );
  const [proof, { data: accounts }, { data: people }] = await Promise.all([
    order.payment_proof_path
      ? supabase.storage.from("payment-proofs").createSignedUrl(order.payment_proof_path, PROOF_LINK_SECONDS)
      : Promise.resolve(null),
    supabase.from("deposit_accounts").select("operator, number, holder_name").eq("is_active", true).order("position"),
    team.length ? supabase.from("profiles").select("id, full_name").in("id", team) : Promise.resolve({ data: [] }),
  ]);
  const proofUrl = proof?.data?.signedUrl ?? null;
  const nameOf = (uid: string | null) =>
    !uid ? null : uid === order.user_id ? "le client" : ((people ?? []) as { id: string; full_name: string }[]).find((p) => p.id === uid)?.full_name || "l'équipe";

  // Historique : chaque changement de statut (date et auteur) ; pour une commande d'avant l'historique, les dates connues.
  const changes = history.filter((h) => h.from_status !== null);
  const events = [
    { when: order.created_at, text: "Commande passée" },
    ...changes.map((h) => ({ when: h.created_at, text: `${historyText(h.from_status, h.status)}${h.actor_id ? ` par ${nameOf(h.actor_id)}` : ""}` })),
  ];
  if (order.proof_uploaded_at && !changes.some((h) => h.status === "paiement_a_verifier")) {
    events.push({ when: order.proof_uploaded_at, text: `Capture envoyée par ${nameOf(order.proof_uploaded_by)}` });
  }
  if (order.verified_at && !changes.some((h) => h.status === "payee")) {
    events.push({ when: order.verified_at, text: `Paiement validé par ${nameOf(order.verified_by)}` });
  }
  events.sort((a, b) => a.when.localeCompare(b.when));

  const items = order.order_items;
  const count = items.reduce((a, i) => a + i.quantity, 0);
  const courier = order.delivery_mode === "coursier";
  const toVerify = order.status === "paiement_a_verifier";
  const paid = ["payee", "prete", "en_livraison", "terminee"].includes(order.status);

  return (
    <>
      <Link href="/admin/commandes" className="mb-4 inline-flex min-h-9 items-center gap-1.5 text-sm font-bold text-gris hover:text-encre">
        <ArrowLeft className="size-4" aria-hidden />
        Commandes
      </Link>
      <PageHeader
        title={`Commande ${order.number}`}
        subtitle={`Passée le ${formatDateTime(order.created_at)} · ${PAYMENT_LABEL[order.payment_choice] ?? order.payment_choice}`}
        actions={
          <>
            <StatusBadge status={order.status} />
            <ButtonLink href={whatsappLink(order.contact_phone, orderWhatsappText(order))} external variant="secondary" icon={<MessageCircle />}>
              Écrire au client
            </ButtonLink>
          </>
        }
      />

      <div className="grid grid-cols-1 items-start gap-5 @min-[60rem]:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-5">
          {toVerify && (
            <Card title="Capture de paiement à vérifier" subtitle={order.proof_uploaded_at ? `Envoyée ${formatDateTime(order.proof_uploaded_at)} par ${nameOf(order.proof_uploaded_by)}` : undefined}>
              <div className="grid gap-5 @min-[44rem]:grid-cols-[minmax(0,1fr)_17rem]">
                <ProofImage url={proofUrl} number={order.number} large />
                <div className="space-y-4">
                  <div className="rounded-2xl bg-jaune-pale p-4">
                    <p className="font-extrabold text-encre">Vérifiez sur votre compte mobile money</p>
                    <dl className="mt-2 space-y-1.5 text-sm">
                      <div className="flex justify-between gap-3">
                        <dt className="text-gris">Montant attendu</dt>
                        <dd className="font-titre text-lg font-bold tabular-nums text-encre">{formatFcfa(order.total)}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-gris">Motif</dt>
                        <dd className="font-bold text-encre">{order.number}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-gris">Payé par</dt>
                        <dd className="text-right font-bold text-encre">{order.contact_name}</dd>
                      </div>
                    </dl>
                    {(accounts ?? []).length > 0 && (
                      <p className="mt-3 border-t border-jaune/50 pt-3 text-sm text-gris">
                        Sur :{" "}
                        {(accounts as { operator: string; number: string; holder_name: string | null }[])
                          .map((a) => `${a.operator} ${formatPhone(a.number)}${a.holder_name ? ` (${a.holder_name})` : ""}`)
                          .join(", ")}
                      </p>
                    )}
                  </div>
                  <ValidatePayment order={order.id} amount={formatFcfa(order.total)} />
                  <RejectPayment order={order.id} />
                </div>
              </div>
            </Card>
          )}

          {order.status === "a_contacter" && (
            <Card title="Paiement" subtitle="Pas encore de capture pour cette commande">
              <p className="text-gris">
                {order.payment_choice === "etre_contacte"
                  ? "Le client a demandé à être contacté : écrivez-lui sur WhatsApp pour le paiement."
                  : "Le client n'a pas envoyé de capture dans le délai : écrivez-lui sur WhatsApp."}{" "}
                S&apos;il vous envoie la capture sur WhatsApp, joignez-la ici : la commande passera « Paiement à vérifier ».
              </p>
              {order.rejection_note && (
                <p className="mt-3 flex gap-2 rounded-xl bg-rose-pale px-4 py-3 text-sm font-semibold text-rose-fonce">
                  <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
                  Capture refusée : {order.rejection_note}
                </p>
              )}
              <div className="mt-4">
                <AttachProof order={order.id} />
              </div>
            </Card>
          )}

          <Card title="Articles" subtitle={`${count} article${count > 1 ? "s" : ""}`} padded={false}>
            <ul className="divide-y divide-ligne px-5 sm:px-6">
              {items.map((i) => (
                <li key={i.id} className="flex items-center gap-3 py-3.5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ciel-pale text-ciel-fonce">
                    <Package className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    {i.product_id ? (
                      <Link href={`/admin/pieces/${i.product_id}`} className="block truncate font-bold text-encre hover:underline">
                        {i.product_name}
                      </Link>
                    ) : (
                      <span className="block truncate font-bold text-encre">{i.product_name}</span>
                    )}
                    <span className="text-sm text-gris">
                      {[i.reference, i.size].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <span className="whitespace-nowrap text-sm tabular-nums text-gris">
                    {i.quantity} × {formatFcfa(i.unit_price)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="flex items-baseline justify-between rounded-b-2xl bg-creme/70 px-5 py-4 sm:px-6">
              <span className="font-bold text-encre">Total</span>
              <span className="font-titre text-2xl font-bold tabular-nums text-encre">{formatFcfa(order.total)}</span>
            </p>
          </Card>

          {!toVerify && order.payment_proof_path && (
            <Card title="Capture de paiement" subtitle={paid && order.verified_at ? `Validée ${formatDateTime(order.verified_at)} par ${nameOf(order.verified_by)}` : undefined}>
              <ProofImage url={proofUrl} number={order.number} />
            </Card>
          )}
        </div>

        <aside className="min-w-0 space-y-5">
          <Card title="Suivi">
            <FollowUp order={order} courier={courier} />
          </Card>

          <Card title="Client">
            <div className="flex items-center gap-3">
              <Avatar name={order.contact_name} />
              <div className="min-w-0">
                <p className="truncate font-bold text-encre">{order.contact_name}</p>
                <p className="text-sm text-gris">{formatPhone(order.contact_phone)}</p>
              </div>
            </div>
            <p className="mt-4 flex gap-2.5 text-sm font-semibold text-encre">
              {courier ? <Truck className="mt-0.5 size-[18px] shrink-0 text-ciel-fonce" aria-hidden /> : <Store className="mt-0.5 size-[18px] shrink-0 text-ciel-fonce" aria-hidden />}
              <span>
                {DELIVERY_LABEL[order.delivery_mode] ?? order.delivery_mode}
                {order.delivery_area && <span className="block font-normal text-gris">{order.delivery_area}</span>}
              </span>
            </p>
          </Card>

          {courier && (
            <Card title="Coursier" subtitle="Partenaire payé par le client à la livraison">
              <CourierForm order={order.id} name={order.courier_name ?? ""} phone={order.courier_phone ? formatPhone(order.courier_phone) : ""} />
            </Card>
          )}

          <Card title="Notes internes">
            <NotesForm order={order.id} notes={order.admin_notes ?? ""} />
          </Card>

          <Card title="Historique">
            <ol className="space-y-3 text-sm">
              {events.map((e, i) => (
                <Step key={i} when={e.when}>
                  {e.text}
                </Step>
              ))}
            </ol>
          </Card>
        </aside>
      </div>
    </>
  );
}

/** La capture, en grand ; un lien l'ouvre seule (zoom du navigateur). Le lien expire. */
function ProofImage({ url, number, large = false }: { url: string | null; number: string; large?: boolean }) {
  if (!url) {
    return (
      <div className="grid min-h-40 place-items-center rounded-2xl bg-creme p-6 text-center text-sm text-gris">
        <span>
          <ImageOff className="mx-auto mb-2 size-8 text-gris/50" aria-hidden />
          La capture ne s&apos;affiche pas. Rechargez la page.
        </span>
      </div>
    );
  }
  return (
    <div>
      <a href={url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-2xl bg-creme ring-1 ring-ligne">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={`Capture du paiement de la commande ${number}`} className={`mx-auto w-auto object-contain ${large ? "max-h-[75vh]" : "max-h-96"}`} />
      </a>
      <a href={url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-9 items-center gap-1.5 text-sm font-extrabold text-ciel-fonce hover:underline">
        <ExternalLink className="size-4" aria-hidden />
        Ouvrir la capture en grand
      </a>
    </div>
  );
}

/** Ce que l'équipe peut faire ensuite, selon le statut. */
function FollowUp({ order, courier }: { order: Order; courier: boolean }) {
  const choices: StatusChoice[] = [];
  const s = order.status;
  if (s === "payee") {
    choices.push({ status: "prete", label: "Marquer prête", hint: courier ? "Articles emballés, prêts pour le coursier." : "Articles mis de côté, prêts à être retirés." });
  }
  if (courier && (s === "payee" || s === "prete")) {
    choices.push({ status: "en_livraison", label: "Confiée au coursier", hint: "Le coursier est parti avec les articles." });
  }
  if (s === "payee" || s === "prete" || s === "en_livraison") {
    choices.push({ status: "terminee", label: courier ? "Livrée" : "Retirée par le client", hint: "La commande est remise : elle passe « Terminée »." });
  }
  if (s === "a_contacter" || s === "paiement_a_verifier" || s === "plus_disponible") {
    choices.push({ status: "annulee", label: "Annuler la commande", hint: "Les articles redeviennent libres pour les autres clients.", danger: true });
  }

  const text: Partial<Record<OrderStatus, string>> = {
    paiement_a_verifier: "Vérifiez la capture : validez si l'argent est bien arrivé, sinon refusez-la.",
    a_contacter: "En attente du paiement du client.",
    payee: "Payée : prévenez le client avec le bouton « Écrire au client ».",
    terminee: "Commande remise au client.",
    annulee: "Commande annulée.",
    plus_disponible: "Un article a été vendu à un autre client entre-temps.",
  };

  return (
    <div className="space-y-4">
      {text[s] && (
        <p className="flex gap-2 text-sm text-gris">
          <Clock className="mt-0.5 size-4 shrink-0" aria-hidden />
          {text[s]}
        </p>
      )}
      {choices.length > 0 && <StatusActions order={order.id} choices={choices} />}
    </div>
  );
}

function Step({ when, children }: { when: string; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-1.5 size-2 shrink-0 rounded-full bg-ciel" aria-hidden />
      <span>
        <span className="block font-semibold text-encre">{children}</span>
        <span className="text-gris">{formatDateTime(when)}</span>
      </span>
    </li>
  );
}
