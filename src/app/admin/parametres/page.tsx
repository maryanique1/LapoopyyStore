import type { Metadata } from "next";
import { Suspense } from "react";
import { Smartphone, Trash2 } from "lucide-react";
import { PageSkeleton } from "@/components/dashboard/skeleton";
import { FormMessage } from "@/components/forms";
import { Card, EmptyState, PageHeader, Pill } from "@/components/dashboard/ui";
import { requireSuperAdmin } from "@/lib/auth/session";
import { getAdminCategories } from "@/lib/categories";
import { formatPhone } from "@/lib/phone";
import { readShopSettings } from "@/lib/shop-settings";
import { createClient } from "@/lib/supabase/server";
import { deleteDepositAccount, setDepositAccountActive } from "../actions";
import { CategoriesForm, DepositAccountForm, SettingsForm, type CategoryRow } from "./settings-forms";

export const metadata: Metadata = { title: "Paramètres boutique" };

type Account = { id: string; operator: string; number: string; holder_name: string; is_active: boolean };

export default function SettingsPage({ searchParams }: PageProps<"/admin/parametres">) {
  return (
    <Suspense fallback={<PageSkeleton tiles={0} blocks={2} />}>
      <SettingsView searchParams={searchParams} />
    </Suspense>
  );
}

async function SettingsView({ searchParams }: Pick<PageProps<"/admin/parametres">, "searchParams">) {
  await requireSuperAdmin("/admin/parametres");
  const failed = (await searchParams).erreur === "1";
  const supabase = await createClient();
  const [settingsRes, accountsRes, onlineRes, categories] = await Promise.all([
    supabase.from("settings").select("key, value"),
    supabase.from("deposit_accounts").select("id, operator, number, holder_name, is_active").order("position"),
    supabase.from("products").select("category_id").eq("status", "publiee").is("deleted_at", null),
    getAdminCategories(),
  ]);
  // Une lecture en échec afficherait des réglages vides ou « Aucun numéro de dépôt » : la page d'erreur propose de réessayer.
  const readError = settingsRes.error ?? accountsRes.error ?? onlineRes.error;
  if (readError) throw new Error(`Paramètres : ${readError.message}`);
  const settings = Object.fromEntries((settingsRes.data ?? []).map((r) => [r.key, r.value])) as Record<string, unknown>;
  const accounts = (accountsRes.data ?? []) as Account[];
  // Horaires et réseaux : ceux d'origine tant qu'ils n'ont pas été enregistrés ici.
  const { hours, socials } = readShopSettings(settingsRes.data ?? []);
  const whatsapp = typeof settings.whatsapp_number === "string" ? settings.whatsapp_number : "";
  const online = new Map<string, number>();
  for (const p of (onlineRes.data ?? []) as { category_id: string | null }[]) {
    if (p.category_id) online.set(p.category_id, (online.get(p.category_id) ?? 0) + 1);
  }
  const categoryRows: CategoryRow[] = categories.map((c) => ({ ...c, online: online.get(c.id) ?? 0 }));

  return (
    <>
      <PageHeader title="Paramètres boutique" subtitle="Réservé au super admin. Chaque modification est inscrite au journal d'activité." />

      {failed && (
        <div className="mb-6">
          <FormMessage error="L'opération n'a pas abouti : rien n'a changé. Réessayez ; si le souci continue, regardez le journal d'activité." />
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3" title="Boutique" subtitle="Coordonnées et règles du paiement">
          <SettingsForm
            whatsapp={whatsapp ? formatPhone(whatsapp) : ""}
            address={typeof settings.shop_address === "string" ? settings.shop_address : ""}
            lockMinutes={Number(settings.payment_lock_minutes ?? 15)}
            alertText={typeof settings.alert_text === "string" ? settings.alert_text : ""}
            hours={hours}
            socials={socials}
          />
        </Card>

        <Card
          className="xl:col-span-2"
          title="Numéros de dépôt mobile money"
          subtitle="Montrés au client seulement pendant son paiement"
        >
          {accounts.length === 0 ? (
            <EmptyState icon={<Smartphone />} tone="jaune" title="Aucun numéro de dépôt" compact>
              Ajoutez au moins un numéro : sans lui, les clients ne peuvent pas payer en ligne.
            </EmptyState>
          ) : (
            <ul className="space-y-2">
              {accounts.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-3 rounded-2xl p-3 ring-1 ring-ligne">
                  <span className="grid size-10 place-items-center rounded-xl bg-jaune-pale text-jaune-fonce">
                    <Smartphone className="size-5" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-extrabold text-encre">
                      {a.operator} · <span className="tabular-nums">{formatPhone(a.number)}</span>
                    </p>
                    <p className="truncate text-sm text-gris">{a.holder_name}</p>
                  </div>
                  {a.is_active ? <Pill tone="vert">Actif</Pill> : <Pill tone="neutre">Masqué</Pill>}
                  <form action={setDepositAccountActive}>
                    <input type="hidden" name="id" value={a.id} />
                    <input type="hidden" name="active" value={a.is_active ? "0" : "1"} />
                    <button type="submit" className="rounded-full px-3 py-1.5 text-sm font-bold text-ciel-fonce hover:bg-ciel-pale">
                      {a.is_active ? "Masquer" : "Activer"}
                    </button>
                  </form>
                  <form action={deleteDepositAccount}>
                    <input type="hidden" name="id" value={a.id} />
                    <button
                      type="submit"
                      className="grid size-9 place-items-center rounded-full text-rose-fonce hover:bg-rose-pale"
                      title="Supprimer ce numéro"
                    >
                      <Trash2 className="size-[18px]" aria-hidden />
                      <span className="sr-only">Supprimer {a.operator} {a.number}</span>
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-5">
            <DepositAccountForm />
          </div>
        </Card>

        <Card
          className="xl:col-span-5"
          title="Catégories"
          subtitle="Leur nom, leur tranche d'âge et leur ordre dans les menus, sur l'accueil et dans les filtres du catalogue"
        >
          <CategoriesForm categories={categoryRows} />
        </Card>
      </div>
    </>
  );
}
