import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import {
  CalendarDays,
  Hourglass,
  KeyRound,
  MapPin,
  MessageCircle,
  Receipt,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Store,
  UserRound,
  Wallet,
} from "lucide-react";
import { FormMessage } from "@/components/forms";
import { PageSkeleton } from "@/components/dashboard/skeleton";
import { ButtonLink, Card, CardLink, EmptyState, KpiTile, PageHeader, StatusBadge } from "@/components/dashboard/ui";
import { requireClient } from "@/lib/auth/session";
import { formatDate, formatFcfa, formatMonthYear, formatNumber, whatsappLink, type OrderStatus } from "@/lib/format";
import { getShopInfo } from "@/lib/shop";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Mon espace" };

type ClientStats = {
  orders_total: number;
  orders_paid: number;
  orders_in_progress: number;
  total_spent: number;
  items_bought: number;
  cart_items: number;
  member_since: string;
};

type OrderRow = {
  id: string;
  number: string;
  total: number;
  status: OrderStatus;
  created_at: string;
  order_items: { product_name: string; size: string | null; quantity: number }[];
};

export default function AccountHomePage({ searchParams }: PageProps<"/compte">) {
  return (
    <Suspense fallback={<PageSkeleton tiles={4} blocks={2} />}>
      <AccountHome searchParams={searchParams} />
    </Suspense>
  );
}

async function AccountHome({ searchParams }: Pick<PageProps<"/compte">, "searchParams">) {
  const user = await requireClient("/compte");
  const params = await searchParams;
  const supabase = await createClient();

  const [statsRes, ordersRes, shop] = await Promise.all([
    supabase.rpc("client_dashboard"),
    supabase
      .from("orders")
      .select("id, number, total, status, created_at, order_items(product_name, size, quantity)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(4),
    getShopInfo(),
  ]);
  if (statsRes.error) throw new Error(`Mon espace : ${statsRes.error.message}`);
  // En panne, pas de « aucune commande » trompeur : la page d'erreur propose de réessayer.
  if (ordersRes.error) throw new Error(`Mon espace, commandes : ${ordersRes.error.message}`);

  const s = statsRes.data as ClientStats;
  const orders = (ordersRes.data ?? []) as unknown as OrderRow[];
  // Même numéro que le reste du site (celui de l'enseigne tant qu'aucun n'est réglé).
  const shopWhatsapp = shop.phone;
  const firstName = user.fullName.trim().split(/\s+/)[0];

  return (
    <>
      <PageHeader
        variant="client"
        title={firstName ? `Bonjour ${firstName} !` : "Bienvenue !"}
        subtitle="Suivez vos commandes et retrouvez vos informations de livraison."
        actions={
          <ButtonLink href="/catalogue" icon={<Store />}>
            Voir le catalogue
          </ButtonLink>
        }
      />

      {params.mdp === "ok" && (
        <div className="mb-6">
          <FormMessage success="Votre mot de passe est enregistré." />
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 @min-[42rem]:grid-cols-4">
        <KpiTile
          icon={<ShoppingBag />}
          tone="ciel"
          label="Mes commandes"
          value={formatNumber(s.orders_total)}
          hint={`${s.orders_paid} payée${s.orders_paid > 1 ? "s" : ""}`}
          href="/compte/commandes"
        />
        <KpiTile
          icon={<Hourglass />}
          tone="jaune"
          label="En cours"
          value={formatNumber(s.orders_in_progress)}
          hint="Paiement, préparation ou livraison"
          href="/compte/commandes"
        />
        <KpiTile icon={<Shirt />} tone="vert" label="Articles achetés" value={formatNumber(s.items_bought)} hint="Depuis votre inscription" />
        <KpiTile
          icon={<ShoppingCart />}
          tone="rose"
          label="Dans mon panier"
          value={formatNumber(s.cart_items)}
          hint={s.cart_items > 0 ? "Le premier qui paie l'emporte" : "Votre panier est vide"}
          href="/panier"
        />
      </div>

      <div className="mt-5 grid items-start gap-5 @min-[48rem]:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
        <Card
          title="Mes dernières commandes"
          action={orders.length > 0 ? <CardLink href="/compte/commandes">Toutes mes commandes</CardLink> : undefined}
        >
          {orders.length === 0 ? (
            <EmptyState
              icon={<ShoppingBag />}
              tone="jaune"
              title="Pas encore de commande"
              action={
                <ButtonLink href="/catalogue" icon={<Store />}>
                  Voir le catalogue
                </ButtonLink>
              }
            >
              Choisissez un article dans le catalogue, ajoutez-le au panier et commandez : votre commande apparaîtra ici, avec son suivi.
            </EmptyState>
          ) : (
            <ul className="-my-2 divide-y divide-ligne">
              {orders.map((o) => {
                const n = o.order_items.reduce((a, i) => a + i.quantity, 0);
                return (
                  <li key={o.id}>
                    <Link href={`/compte/commandes/${o.id}`} className="-mx-2 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1 rounded-xl px-2 py-3 hover:bg-ciel-pale/35">
                      <span className="row-span-2 grid size-9 shrink-0 place-items-center self-start rounded-xl bg-ciel-pale text-ciel-fonce">
                        <Receipt className="size-5" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block wrap-break-word font-extrabold text-marine">
                          {o.order_items[0]?.product_name ?? "Commande"}
                          {o.order_items.length > 1 ? ` et ${o.order_items.length - 1} autre${o.order_items.length > 2 ? "s" : ""}` : ""}
                        </span>
                        <span className="block text-xs text-gris">
                          {o.number} · {formatDate(o.created_at)} · {n} article{n > 1 ? "s" : ""}
                        </span>
                      </span>
                      <span className="col-start-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="text-sm font-extrabold tabular-nums text-encre">{formatFcfa(o.total)}</span>
                        <StatusBadge status={o.status} audience="client" />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <div className="min-w-0 space-y-5">
          <Card title="Actions rapides">
            <ul className="-my-1 space-y-1">
              {[
                { href: "/catalogue", icon: <Store />, label: "Voir le catalogue", tone: "bg-jaune-pale text-jaune-fonce" },
                { href: "/panier", icon: <ShoppingCart />, label: "Mon panier", tone: "bg-rose-pale text-rose-fonce" },
                { href: "/compte/commandes", icon: <ShoppingBag />, label: "Suivre mes commandes", tone: "bg-ciel-pale text-ciel-fonce" },
                { href: "/compte/profil", icon: <UserRound />, label: "Modifier mon profil", tone: "bg-vert-pale text-vert-fonce" },
                { href: "/compte/nouveau-mot-de-passe", icon: <KeyRound />, label: "Changer mon mot de passe", tone: "bg-rose-pale text-rose-fonce" },
              ].map((a) => (
                <li key={a.href}>
                  <Link href={a.href} className="-mx-2 flex items-center gap-3 rounded-2xl px-2 py-2 font-bold text-encre hover:bg-creme">
                    <span className={`grid size-10 place-items-center rounded-xl [&>svg]:size-5 ${a.tone}`}>{a.icon}</span>
                    <span className="flex-1">{a.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>

          {shopWhatsapp && (
            <section className="rounded-2xl bg-vert-pale p-5 ring-1 ring-vert/40 sm:p-6">
              <h2 className="font-titre text-xl font-semibold text-marine">Besoin d&apos;aide ?</h2>
              <p className="mt-1 text-sm text-vert-fonce">
                Une question sur une taille, un paiement ou une livraison ? L&apos;équipe vous répond sur WhatsApp.
              </p>
              <a
                href={whatsappLink(shopWhatsapp, `Bonjour Lapoopyy Store, c'est ${user.fullName}.`)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-vert-fonce px-4 py-2.5 text-sm font-extrabold text-white transition hover:brightness-110"
              >
                <MessageCircle className="size-[18px]" aria-hidden />
                Discuter sur WhatsApp
              </a>
            </section>
          )}
        </div>
      </div>

      <Card className="mt-5" title="En résumé">
        <dl className="grid gap-3 @min-[25rem]:grid-cols-2 @min-[54rem]:grid-cols-4">
          <Stat icon={<Wallet />} tone="bg-vert-pale text-vert-fonce" label="Total dépensé" value={formatFcfa(s.total_spent)} />
          <Stat icon={<Receipt />} tone="bg-ciel-pale text-ciel-fonce" label="Commandes payées" value={formatNumber(s.orders_paid)} />
          <Stat
            icon={<CalendarDays />}
            tone="bg-jaune-pale text-jaune-fonce"
            label="Membre depuis"
            value={formatMonthYear(s.member_since)}
          />
          <Stat
            icon={<MapPin />}
            tone="bg-rose-pale text-rose-fonce"
            label="Zone de livraison"
            value={
              user.deliveryArea || (
                <Link href="/compte/profil" className="text-ciel-fonce hover:underline">
                  À compléter
                </Link>
              )
            }
          />
        </dl>
      </Card>
    </>
  );
}

function Stat({ icon, tone, label, value }: { icon: ReactNode; tone: string; label: string; value: ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-creme p-3 sm:p-4">
      <span className={`grid size-11 shrink-0 place-items-center rounded-2xl [&>svg]:size-5 ${tone}`}>{icon}</span>
      <div className="min-w-0">
        <dt className="text-xs font-bold text-gris sm:text-sm">{label}</dt>
        <dd className="font-titre text-lg font-semibold wrap-break-word text-marine first-letter:uppercase">{value}</dd>
      </div>
    </div>
  );
}
