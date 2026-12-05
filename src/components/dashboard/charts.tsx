import Link from "next/link";
import { formatCompact, formatDay, formatFcfa, formatNumber } from "@/lib/format";

// Graphiques en HTML simple (pas de bibliothèque) : traits fins, extrémités arrondies posées sur la ligne
// de base, 2 px d'écart entre les segments, légende toujours présente dès deux séries, valeurs en encre.
// Couleurs de séries validées (daltonisme, contraste) : bleu, rose, vert, dans cet ordre.
export const SERIES = { bleu: "#1d8fe0", rose: "#e0459c", vert: "#3f9a3a" } as const;

/** Graduation « ronde » au-dessus du maximum : 1, 2, 2,5, 5, 10 × 10^n. */
function niceMax(value: number) {
  if (value <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(value));
  const n = value / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * pow;
}

function Swatch({ color }: { color: string }) {
  return <span className="size-3 shrink-0 rounded-[3px]" style={{ background: color }} aria-hidden />;
}

// --- Chiffre d'affaires par jour (colonnes empilées : en ligne + boutique) ---------------------------

type Day = { day: string; online: number; shop: number };

export function DailyRevenueChart({ days }: { days: Day[] }) {
  const data = days.map((d) => ({ ...d, online: Number(d.online), shop: Number(d.shop) }));
  const max = Math.max(0, ...data.map((d) => d.online + d.shop));
  const top = niceMax(max);
  const ticks = [top, top / 2, 0];
  const empty = max === 0;

  return (
    <div className="@container">
      <div className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-sm font-bold text-encre">
        <span className="inline-flex items-center gap-2">
          <Swatch color={SERIES.bleu} /> En ligne
        </span>
        <span className="inline-flex items-center gap-2">
          <Swatch color={SERIES.rose} /> En boutique
        </span>
      </div>

      <div className="flex gap-3">
        {/* Axe des montants */}
        <div className="flex h-52 flex-col justify-between pb-6 text-right text-[11px] font-bold text-gris tabular-nums">
          {ticks.map((t) => (
            <span key={t} className="leading-none">
              {formatCompact(t)}
            </span>
          ))}
        </div>

        <div className="relative min-w-0 flex-1">
          {/* Grille discrète */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[calc(100%-1.5rem)]" aria-hidden>
            <div className="absolute inset-x-0 top-0 border-t border-dashed border-ligne" />
            <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-ligne" />
            <div className="absolute inset-x-0 bottom-0 border-t border-encre/15" />
          </div>

          <ol className="relative flex h-52 items-stretch gap-1 sm:gap-2" aria-label="Chiffre d'affaires des 14 derniers jours">
            {data.map((d, i) => {
              const total = d.online + d.shop;
              const hOnline = (d.online / top) * 100;
              const hShop = (d.shop / top) * 100;
              const isLast = i === data.length - 1;
              const showTick = i % 2 === (data.length - 1) % 2;
              return (
                <li key={d.day} className="group relative flex min-w-0 flex-1 flex-col">
                  <div
                    tabIndex={0}
                    className="relative flex flex-1 flex-col-reverse gap-0.5 rounded-lg outline-none transition hover:bg-creme focus-visible:bg-creme focus-visible:ring-2 focus-visible:ring-ciel"
                    aria-label={`${formatDay(d.day)} : ${formatFcfa(total)} (en ligne ${formatFcfa(d.online)}, boutique ${formatFcfa(d.shop)})`}
                  >
                    {d.online > 0 && (
                      <span
                        className={`mx-auto w-full max-w-7 ${d.shop > 0 ? "" : "rounded-t-sm"}`}
                        style={{ height: `${hOnline}%`, background: SERIES.bleu }}
                      />
                    )}
                    {d.shop > 0 && (
                      <span
                        className="mx-auto w-full max-w-7 rounded-t-sm"
                        style={{ height: `${hShop}%`, background: SERIES.rose }}
                      />
                    )}
                    {/* Infobulle au survol / au clavier */}
                    <span
                      role="tooltip"
                      className={`pointer-events-none absolute bottom-full z-10 mb-2 hidden w-44 rounded-2xl bg-encre px-3 py-2 text-left text-xs text-white shadow-lg group-hover:block group-focus-within:block ${
                        i > data.length - 4 ? "right-0" : i < 3 ? "left-0" : "left-1/2 -translate-x-1/2"
                      }`}
                    >
                      <span className="block font-extrabold">{formatDay(d.day)}</span>
                      <span className="mt-1 flex items-center gap-1.5">
                        <Swatch color={SERIES.bleu} /> En ligne <b className="ml-auto tabular-nums">{formatNumber(d.online)}</b>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Swatch color={SERIES.rose} /> Boutique <b className="ml-auto tabular-nums">{formatNumber(d.shop)}</b>
                      </span>
                      <span className="mt-1 flex border-t border-white/20 pt-1">
                        Total <b className="ml-auto tabular-nums">{formatFcfa(total)}</b>
                      </span>
                    </span>
                  </div>
                  <span aria-hidden className="mt-2 h-4 text-center text-[11px] leading-4 font-bold whitespace-nowrap text-gris">
                    {isLast ? (
                      <span className="text-encre">Auj.</span>
                    ) : showTick && (
                      <>
                        <span className="@min-[32rem]:hidden">{Number(d.day.slice(8, 10))}</span>
                        <span className="hidden @min-[32rem]:inline">{formatDay(d.day).replace(/\.$/, "")}</span>
                      </>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>

          {empty && (
            <div className="pointer-events-none absolute inset-x-0 top-0 grid h-[calc(100%-1.5rem)] place-items-center">
              <p className="rounded-xl bg-white/90 px-3 py-2 text-center text-sm font-bold text-gris ring-1 ring-ligne">
                Aucune vente sur les 14 derniers jours
              </p>
            </div>
          )}
        </div>
      </div>

      <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-bold text-ciel-fonce">Voir les chiffres</summary>
        <div className="mt-2 max-h-56 overflow-y-auto rounded-2xl ring-1 ring-ligne">
          <table className="w-full text-left text-sm tabular-nums">
            <thead className="sticky top-0 bg-creme text-xs font-extrabold uppercase text-gris">
              <tr>
                <th className="px-3 py-2">Jour</th>
                <th className="px-3 py-2 text-right">En ligne</th>
                <th className="px-3 py-2 text-right">Boutique</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ligne">
              {[...data].reverse().map((d) => (
                <tr key={d.day}>
                  <td className="px-3 py-1.5">{formatDay(d.day)}</td>
                  <td className="px-3 py-1.5 text-right">{formatFcfa(d.online)}</td>
                  <td className="px-3 py-1.5 text-right">{formatFcfa(d.shop)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

// --- Liste à jauges (une seule teinte) --------------------------------------------------------------

export function MeterList({
  rows,
  color = SERIES.bleu,
}: {
  rows: { label: string; value: number; href?: string; highlight?: boolean }[];
  color?: string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-3.5">
      {rows.map((r) => {
        const label = (
          <span className="flex items-baseline justify-between gap-3 text-sm">
            <span className={`truncate ${r.highlight ? "font-extrabold text-encre" : "font-bold text-encre/80"}`}>{r.label}</span>
            <span className="font-extrabold tabular-nums text-encre">{formatNumber(r.value)}</span>
          </span>
        );
        const bar = (
          <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-creme ring-1 ring-inset ring-ligne/60">
            <span
              className="block h-full rounded-full"
              style={{ width: r.value ? `max(${(r.value / max) * 100}%, 6px)` : "0", background: color }}
            />
          </span>
        );
        return (
          <li key={r.label} title={`${r.label} : ${r.value}`}>
            {r.href ? (
              <Link href={r.href} className="-mx-2 block rounded-xl px-2 py-1 hover:bg-creme">
                {label}
                {bar}
              </Link>
            ) : (
              <div className="py-1">
                {label}
                {bar}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// --- Barre segmentée (parts d'un tout) ---------------------------------------------------------------

export function SegmentedBar({
  segments,
  unit,
}: {
  segments: { label: string; value: number; color: string; hint?: string }[];
  unit: string;
}) {
  const total = segments.reduce((a, s) => a + s.value, 0);
  const visible = segments.filter((s) => s.value > 0);
  return (
    <div>
      <div className="flex h-4 gap-0.5 overflow-hidden rounded-md bg-creme" role="img" aria-label={segments.map((s) => `${s.label} ${s.value}`).join(", ")}>
        {visible.map((s) => (
          <span
            key={s.label}
            title={`${s.label} : ${formatNumber(s.value)} ${unit}`}
            className="h-full first:rounded-l-sm last:rounded-r-sm"
            style={{ width: `${(s.value / total) * 100}%`, background: s.color, minWidth: 6 }}
          />
        ))}
      </div>
      <ul className="mt-5 space-y-3">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center gap-3 text-sm">
            <Swatch color={s.color} />
            <span className="min-w-0 flex-1">
              <span className="font-bold text-encre">{s.label}</span>
              {s.hint && <span className="block text-xs text-gris">{s.hint}</span>}
            </span>
            <span className="font-extrabold tabular-nums text-encre">{formatNumber(s.value)}</span>
            <span className="w-11 text-right text-xs font-bold tabular-nums text-gris">
              {total ? `${Math.round((s.value / total) * 100)} %` : "–"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
