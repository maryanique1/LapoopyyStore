import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { MessageCircle, Search, Users } from "lucide-react";
import { PageSkeleton } from "@/components/dashboard/skeleton";
import { FormMessage } from "@/components/forms";
import { Avatar, Card, EmptyState, PageHeader, Pill, Table, td } from "@/components/dashboard/ui";
import { requireAdmin } from "@/lib/auth/session";
import { formatDate, formatNumber, whatsappLink } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";
import { ClientToggle } from "./client-toggle";

export const metadata: Metadata = { title: "Clients" };

type ClientRow = {
  id: string;
  full_name: string;
  email: string | null;
  whatsapp_phone: string;
  whatsapp_opt_in: boolean;
  delivery_area: string | null;
  is_active: boolean;
  deleted_at: string | null;
  created_at: string;
  orders: { count: number }[];
};

export default function ClientsPage({ searchParams }: PageProps<"/admin/clients">) {
  return (
    <Suspense fallback={<PageSkeleton tiles={0} blocks={1} />}>
      <ClientsView searchParams={searchParams} />
    </Suspense>
  );
}

async function ClientsView({ searchParams }: Pick<PageProps<"/admin/clients">, "searchParams">) {
  await requireAdmin("/admin/clients");
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : "";
  const clean = q.replace(/[,()%*\\:"']/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);

  const supabase = await createClient();
  let query = supabase
    .from("profiles")
    .select("id, full_name, email, whatsapp_phone, whatsapp_opt_in, delivery_area, is_active, deleted_at, created_at, orders!orders_user_id_fkey(count)", {
      count: "exact",
    })
    .eq("role", "client")
    .order("created_at", { ascending: false })
    .limit(300);
  if (clean) {
    const digits = clean.replace(/\D/g, "");
    const filters = [`full_name.ilike.%${clean}%`, `email.ilike.%${clean}%`];
    if (digits.length >= 4) filters.push(`whatsapp_phone.ilike.%${digits}%`);
    query = query.or(filters.join(","));
  }
  const { data, error, count } = await query;
  if (error) throw new Error(`Clients : ${error.message}`);
  const clients = (data ?? []) as unknown as ClientRow[];

  return (
    <>
      <PageHeader title="Clients" subtitle="Les comptes clients et leur nombre de commandes, les plus récents en premier." />

      {params.erreur === "1" && (
        <div className="mb-6">
          <FormMessage error="Le compte n'a pas pu être modifié : rien n'a changé. Réessayez." />
        </div>
      )}

      <Card
        title={q ? `Recherche « ${q} »` : "Tous les clients"}
        subtitle={`${formatNumber(count ?? clients.length)} compte${(count ?? 0) > 1 ? "s" : ""}`}
        action={
          <Form action="/admin/clients" className="relative hidden w-72 sm:block" role="search">
            <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-gris" aria-hidden />
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Nom, email ou téléphone"
              aria-label="Rechercher un client"
              className="h-11 w-full rounded-full border border-ligne bg-white pl-11 pr-4 text-sm outline-none focus:border-ciel focus:ring-4 focus:ring-ciel/20"
            />
          </Form>
        }
      >
        <Form action="/admin/clients" className="relative mb-4 sm:hidden" role="search">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-gris" aria-hidden />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Nom, email ou téléphone"
            aria-label="Rechercher un client"
            className="h-11 w-full rounded-full border border-ligne bg-white pl-11 pr-4 text-sm outline-none focus:border-ciel focus:ring-4 focus:ring-ciel/20"
          />
        </Form>
        {clients.length === 0 ? (
          <EmptyState icon={<Users />} tone="ciel" title={q ? "Aucun client ne correspond" : "Aucun client inscrit pour l'instant"}>
            {q ? (
              <Link href="/admin/clients" className="font-bold text-ciel-fonce hover:underline">
                Voir tous les clients
              </Link>
            ) : (
              "Les clients apparaîtront ici dès leur inscription sur le site."
            )}
          </EmptyState>
        ) : (
          <Table head={["Client", "WhatsApp", "Zone de livraison", "Inscrit le", "Commandes", ""]} caption="Clients">
            {clients.map((c) => {
              const orders = c.orders[0]?.count ?? 0;
              const name = c.full_name || c.email || "Client";
              return (
                <tr key={c.id} className="hover:bg-creme/60">
                  <td className={td}>
                    <span className="flex items-center gap-3">
                      <Avatar name={name} size="sm" />
                      <span className="min-w-0">
                        <span className="block max-w-52 truncate font-bold text-encre">
                          {name}{" "}
                          {c.deleted_at ? <Pill tone="rose">Compte supprimé</Pill> : !c.is_active && <Pill tone="neutre">Désactivé</Pill>}
                        </span>
                        {c.deleted_at && <span className="block text-xs text-rose-fonce">Supprimé par le client le {formatDate(c.deleted_at)}</span>}
                        <span className="block max-w-52 truncate text-xs text-gris">{c.email}</span>
                      </span>
                    </span>
                  </td>
                  <td className={`${td} whitespace-nowrap`}>
                    {c.whatsapp_phone ? formatPhone(c.whatsapp_phone) : "–"}
                    <span className="block text-xs text-gris">{c.whatsapp_opt_in ? "Alertes acceptées" : "Pas d'alertes"}</span>
                  </td>
                  <td className={`${td} max-w-48 truncate text-gris`}>{c.delivery_area || "–"}</td>
                  <td className={`${td} whitespace-nowrap text-gris`}>{formatDate(c.created_at)}</td>
                  <td className={`${td} font-extrabold tabular-nums`}>{orders}</td>
                  <td className={td}>
                    <span className="flex items-center justify-end gap-2">
                    {c.whatsapp_phone && (
                      <a
                        href={whatsappLink(c.whatsapp_phone, `Bonjour ${c.full_name}, c'est Lapoopyy Store.`)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="grid size-9 place-items-center rounded-full bg-vert-pale text-vert-fonce hover:bg-vert/30"
                        title={`Écrire à ${name} sur WhatsApp`}
                      >
                        <MessageCircle className="size-[18px]" aria-hidden />
                        <span className="sr-only">WhatsApp</span>
                      </a>
                    )}
                    <ClientToggle id={c.id} name={name} active={c.is_active} deleted={Boolean(c.deleted_at)} q={q} />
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
