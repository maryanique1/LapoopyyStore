import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { Banknote, Boxes, HandCoins, PiggyBank, Receipt, RotateCcw, Tags, Trash2, TrendingUp, TriangleAlert } from "lucide-react";
import { PageSkeleton } from "@/components/dashboard/skeleton";
import { ButtonLink, Card, EmptyState, KpiTile, PageHeader, Table, td } from "@/components/dashboard/ui";
import { requireSuperAdmin } from "@/lib/auth/session";
import { EXPENSE_CATEGORIES, ISO_DAY_RE, PERIODS, beninToday, isExpenseCategory, periodBounds, type PeriodKey } from "@/lib/benefices";
import { capitalize, formatDate, formatFcfa, formatMonthYear, formatNumber } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { setExpenseDeleted } from "./actions";
import { ExpenseForm } from "./forms";

export const metadata: Metadata = { title: "Bénéfices" };

type Report = {
  revenue: number;
  revenue_online: number;
  revenue_shop: number;
  units: number;
  cost: number;
  units_without_cost: number;
  revenue_without_cost: number;
  expenses: number;
  expenses_by_category: Record<string, number>;
  months: { month: string; revenue: number; cost: number; units_without_cost: number; expenses: number }[];
  top: { product_id: string | null; name: string; units: number; revenue: number; cost: number | null; profit: number | null }[];
  stock_units: number;
  stock_value: number;
  stock_cost: number;
  stock_margin: number;
  stock_units_without_cost: number;
  products_without_cost: number;
};

type Expense = { id: string; spent_on: string; category: string; label: string; amount: number; deleted_at: string | null };

export default function ProfitPage({ searchParams }: PageProps<"/admin/benefices">) {
  return (
    <Suspense fallback={<PageSkeleton tiles={5} blocks={2} />}>
      <ProfitView searchParams={searchParams} />
    </Suspense>
  );
}

/** « −12 500 FCFA » en rose, « 12 500 FCFA » en vert. */
function Signed({ value }: { value: number }) {
  return <span className={value < 0 ? "text-rose-fonce" : "text-vert-fonce"}>{value < 0 ? `−${formatFcfa(-value)}` : formatFcfa(value)}</span>;
}

function percent(part: number, whole: number) {
  return whole > 0 ? `${Math.round((part / whole) * 100)} %` : "–";
}

async function ProfitView({ searchParams }: Pick<PageProps<"/admin/benefices">, "searchParams">) {
  await requireSuperAdmin("/admin/benefices");
  const params = await searchParams;
  const str = (k: string) => (typeof params[k] === "string" ? (params[k] as string) : "");
  const today = beninToday();

  // Période : un raccourci (ce mois-ci par défaut) ou deux dates choisies.
  const custom = ISO_DAY_RE.test(str("du")) && ISO_DAY_RE.test(str("au")) && str("du") <= str("au");
  const key: PeriodKey = Object.hasOwn(PERIODS, str("periode")) ? (str("periode") as PeriodKey) : "mois";
  const { from, to } = custom ? { from: str("du"), to: str("au") } : periodBounds(key, today);
  const query = custom ? `du=${from}&au=${to}` : key === "mois" ? "" : `periode=${key}`;
  const here = `/admin/benefices${query ? `?${query}` : ""}`;

  const supabase = await createClient();
  const [reportRes, expensesRes] = await Promise.all([
    supabase.rpc("profit_report", { p_from: from, p_to: to }),
    supabase
      .from("expenses")
      .select("id, spent_on, category, label, amount, deleted_at")
      .gte("spent_on", from)
      .lte("spent_on", to)
      .order("spent_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(200),
  ]);
  if (reportRes.error) throw new Error(`Bénéfices : ${reportRes.error.message}`);
  if (expensesRes.error) throw new Error(`Dépenses : ${expensesRes.error.message}`);
  const r = reportRes.data as Report;
  const expenses = (expensesRes.data ?? []) as Expense[];

  const gross = r.revenue - r.cost;
  const net = gross - r.expenses;
  const categories = Object.entries(r.expenses_by_category).sort((a, b) => b[1] - a[1]);
  // Mois par mois : on n'affiche pas les mois d'avant l'ouverture (rien de vendu ni dépensé).
  const months = [...r.months];
  while (months.length > 1 && months.at(-1)!.revenue === 0 && months.at(-1)!.expenses === 0) months.pop();

  const periodLabel = from === to ? `Le ${formatDate(from)}` : `Du ${formatDate(from)} au ${formatDate(to)}`;
  const pill = (active: boolean) =>
    `inline-flex min-h-10 items-center rounded-full px-4 text-sm font-extrabold transition ${active ? "bg-marine text-white" : "bg-white text-encre ring-1 ring-ligne hover:bg-jaune-pale"}`;

  return (
    <>
      <PageHeader
        title="Bénéfices"
        subtitle="Réservé au super admin : les admins ne voient ni cette page ni les prix d'achat."
        actions={
          <ButtonLink href="/admin/benefices/prix-achat" variant="secondary" icon={<Tags />}>
            Prix d&apos;achat des articles
          </ButtonLink>
        }
      />

      <nav aria-label="Période" className="mb-3 flex flex-wrap gap-2">
        {(Object.keys(PERIODS) as PeriodKey[]).map((k) => (
          <Link key={k} href={k === "mois" ? "/admin/benefices" : `/admin/benefices?periode=${k}`} className={pill(!custom && key === k)} aria-current={!custom && key === k ? "page" : undefined}>
            {PERIODS[k]}
          </Link>
        ))}
      </nav>
      <Form action="/admin/benefices" className="mb-6 flex flex-wrap items-end gap-2 text-sm">
        <label className="font-bold text-gris">
          Du
          <input type="date" name="du" required defaultValue={from} max={today} className="ml-2 h-10 rounded-xl border border-ligne bg-white px-3 text-encre" />
        </label>
        <label className="font-bold text-gris">
          au
          <input type="date" name="au" required defaultValue={to} max={today} className="ml-2 h-10 rounded-xl border border-ligne bg-white px-3 text-encre" />
        </label>
        <button type="submit" className="h-10 rounded-xl bg-white px-4 font-extrabold text-encre ring-1 ring-ligne hover:bg-jaune-pale">
          Afficher
        </button>
        <span className="basis-full font-semibold text-encre sm:ml-2 sm:basis-auto">{periodLabel}</span>
      </Form>

      {str("erreur") === "1" && (
        <p role="alert" className="mb-6 rounded-2xl bg-rose-pale px-5 py-4 font-semibold text-rose-fonce">
          L&apos;opération n&apos;a pas abouti : rien n&apos;a changé. Rechargez la page et réessayez.
        </p>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 @min-[38rem]:grid-cols-3 @min-[58rem]:grid-cols-5">
        <KpiTile
          icon={<Banknote />}
          tone="ciel"
          label="Ventes"
          value={formatFcfa(r.revenue)}
          hint={`${formatNumber(r.units)} article${r.units > 1 ? "s" : ""} · en ligne ${formatNumber(r.revenue_online)} · boutique ${formatNumber(r.revenue_shop)}`}
        />
        <KpiTile icon={<HandCoins />} tone="jaune" label="Prix d'achat des articles vendus" value={formatFcfa(r.cost)} hint="Ce que ces articles ont coûté à la boutique" />
        <KpiTile icon={<TrendingUp />} tone="vert" label="Bénéfice brut" value={<Signed value={gross} />} hint={`Marge ${percent(gross, r.revenue)} des ventes`} />
        <KpiTile
          icon={<Receipt />}
          tone="rose"
          label="Dépenses"
          value={formatFcfa(r.expenses)}
          hint={categories.length ? categories.slice(0, 2).map(([c, n]) => `${EXPENSE_CATEGORIES[c as keyof typeof EXPENSE_CATEGORIES] ?? c} ${formatNumber(n)}`).join(" · ") : "Aucune sur la période"}
        />
        <KpiTile icon={<PiggyBank />} tone={net < 0 ? "rose" : "vert"} label="Bénéfice net" value={<Signed value={net} />} hint="Bénéfice brut moins les dépenses" />
      </div>

      {r.units_without_cost > 0 && (
        <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-jaune-pale px-5 py-4 ring-1 ring-jaune/50">
          <p className="flex gap-2.5 font-semibold text-encre">
            <TriangleAlert className="mt-0.5 size-5 shrink-0 text-jaune-fonce" aria-hidden />
            <span>
              {r.units_without_cost} article{r.units_without_cost > 1 ? "s" : ""} vendu{r.units_without_cost > 1 ? "s" : ""} sur la période{" "}
              {r.units_without_cost > 1 ? "n'ont" : "n'a"} pas de prix d&apos;achat : {formatFcfa(r.revenue_without_cost)} de ventes comptées sans coût, le bénéfice
              est donc trop haut.
            </span>
          </p>
          <ButtonLink href="/admin/benefices/prix-achat?vendus=1" icon={<Tags />}>
            Renseigner les prix d&apos;achat
          </ButtonLink>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="min-w-0 space-y-6 xl:col-span-2">
          <Card title="Mois par mois" subtitle="Les 12 derniers mois, quelle que soit la période choisie">
            <Table head={["Mois", "Ventes", "Prix d'achat", "Bénéfice brut", "Dépenses", "Bénéfice net"]} caption="Bénéfices mois par mois">
              {months.map((m) => {
                const g = m.revenue - m.cost;
                return (
                  <tr key={m.month}>
                    <td className={`${td} font-bold text-encre`}>
                      {capitalize(formatMonthYear(`${m.month}T12:00:00Z`))}
                      {m.units_without_cost > 0 && (
                        <span className="block text-xs font-semibold text-jaune-fonce">
                          {m.units_without_cost} sans prix d&apos;achat
                        </span>
                      )}
                    </td>
                    <td className={`${td} tabular-nums`}>{formatFcfa(m.revenue)}</td>
                    <td className={`${td} tabular-nums`}>{formatFcfa(m.cost)}</td>
                    <td className={`${td} font-bold tabular-nums`}>
                      <Signed value={g} />
                    </td>
                    <td className={`${td} tabular-nums`}>{formatFcfa(m.expenses)}</td>
                    <td className={`${td} font-extrabold tabular-nums`}>
                      <Signed value={g - m.expenses} />
                    </td>
                  </tr>
                );
              })}
            </Table>
          </Card>

          <Card title="Articles les plus rentables" subtitle={periodLabel}>
            {r.top.length === 0 ? (
              <EmptyState icon={<TrendingUp />} tone="vert" title="Aucune vente sur la période" compact>
                Les ventes en ligne (paiement vérifié) et en boutique apparaissent ici, avec ce que chacune a rapporté.
              </EmptyState>
            ) : (
              <Table head={["Article", "Vendus", "Ventes", "Prix d'achat", "Bénéfice"]} caption="Articles les plus rentables">
                {r.top.map((t, i) => (
                  <tr key={t.product_id ?? `${t.name}-${i}`}>
                    <td className={`${td} max-w-64`}>
                      {t.product_id ? (
                        <Link href={`/admin/pieces/${t.product_id}`} className="line-clamp-2 font-bold text-encre hover:underline">
                          {t.name}
                        </Link>
                      ) : (
                        <span className="line-clamp-2 font-bold text-encre">{t.name}</span>
                      )}
                    </td>
                    <td className={`${td} tabular-nums`}>{t.units}</td>
                    <td className={`${td} tabular-nums`}>{formatFcfa(t.revenue)}</td>
                    <td className={`${td} tabular-nums`}>{t.cost === null ? <span className="font-semibold text-jaune-fonce">À renseigner</span> : formatFcfa(t.cost)}</td>
                    <td className={`${td} font-extrabold tabular-nums`}>{t.profit === null ? "–" : <Signed value={t.profit} />}</td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          <Card title="Dépenses" subtitle="Transport, douane, emballage, publicité… (hors achat des articles, déjà compté)">
            <ExpenseForm today={today} />
            {expenses.length > 0 && (
              <ul className="mt-5 divide-y divide-ligne border-t border-ligne">
                {expenses.map((e) => (
                  <li key={e.id} className={`flex items-start justify-between gap-3 py-3 ${e.deleted_at ? "text-gris" : ""}`}>
                    <div className="min-w-0">
                      <p className={`font-bold ${e.deleted_at ? "line-through" : "text-encre"}`}>{e.label}</p>
                      <p className="text-xs text-gris">
                        {formatDate(e.spent_on)} · {isExpenseCategory(e.category) ? EXPENSE_CATEGORIES[e.category] : e.category}
                        {e.deleted_at ? " · supprimée, gardée en base" : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <span className={`font-extrabold tabular-nums ${e.deleted_at ? "line-through" : "text-encre"}`}>{formatFcfa(e.amount)}</span>
                      <form action={setExpenseDeleted}>
                        <input type="hidden" name="id" value={e.id} />
                        <input type="hidden" name="deleted" value={e.deleted_at ? "0" : "1"} />
                        <input type="hidden" name="retour" value={here} />
                        <button
                          type="submit"
                          className={`grid size-9 place-items-center rounded-full transition ${e.deleted_at ? "text-ciel-fonce hover:bg-ciel-pale" : "text-rose-fonce hover:bg-rose-pale"}`}
                        >
                          {e.deleted_at ? <RotateCcw className="size-4" aria-hidden /> : <Trash2 className="size-4" aria-hidden />}
                          <span className="sr-only">{e.deleted_at ? `Restaurer « ${e.label} »` : `Supprimer « ${e.label} »`}</span>
                        </button>
                      </form>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Stock en boutique" subtitle="Ce qu'il reste à vendre">
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-gris">Exemplaires en stock</dt>
                <dd className="font-bold tabular-nums text-encre">{formatNumber(r.stock_units)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-gris">Valeur au prix de vente</dt>
                <dd className="font-bold tabular-nums text-encre">{formatFcfa(r.stock_value)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-gris">Valeur au prix d&apos;achat</dt>
                <dd className="font-bold tabular-nums text-encre">{formatFcfa(r.stock_cost)}</dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-ligne pt-3">
                <dt className="font-bold text-encre">Bénéfice brut attendu</dt>
                <dd className="font-extrabold tabular-nums">
                  <Signed value={r.stock_margin} />
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-gris">Si tout le stock se vend au prix affiché. Les articles à prix sur demande ne sont pas comptés.</p>
            {r.stock_units_without_cost > 0 && (
              <p className="mt-3 flex items-start gap-2 text-sm font-semibold text-jaune-fonce">
                <Boxes className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  {r.stock_units_without_cost} exemplaire{r.stock_units_without_cost > 1 ? "s" : ""} sans prix d&apos;achat ({r.products_without_cost} article
                  {r.products_without_cost > 1 ? "s" : ""}).{" "}
                  <Link href="/admin/benefices/prix-achat" className="underline">
                    Les renseigner
                  </Link>
                </span>
              </p>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
