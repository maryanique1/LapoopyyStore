import Form from "next/form";
import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronDown, Filter, RotateCcw } from "lucide-react";
import type { Category } from "@/lib/catalogue";
import type { AgeBucket, Filters, counts } from "@/lib/catalogue-filters";
import type { CollectionTheme } from "./collection-hero";

type Counts = ReturnType<typeof counts>;

/** Une rubrique des filtres, fermée au départ : le client la déplie. Elle reste ouverte si un de ses filtres est choisi. */
function Section({ title, active = false, children }: { title: string; active?: boolean; children: ReactNode }) {
  return (
    <details open={active} className="group border-t border-ligne px-4 py-3.5 first:border-t-0">
      <summary className="flex cursor-pointer list-none items-center justify-between font-titre text-[17px] font-bold text-marine [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="size-4 transition group-open:rotate-180" aria-hidden />
      </summary>
      <div className="mt-2.5">{children}</div>
    </details>
  );
}

function Check({ name, value, checked, children }: { name: string; value: string; checked: boolean; children: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 py-1 text-[15px] text-encre">
      <input type="checkbox" name={name} value={value} defaultChecked={checked} className="size-4 shrink-0 rounded accent-[#e0177f]" />
      {children}
    </label>
  );
}

const field =
  "h-10 w-full rounded-xl border border-ligne bg-white px-3 text-sm text-encre outline-none focus:border-ciel focus:ring-4 focus:ring-ciel/20";

/**
 * Filtres du catalogue (maquettes) : catégorie, âge, taille, prix, disponibilité. Un formulaire GET : « Appliquer »
 * recharge la page avec les choix dans l'adresse ; « Réinitialiser » revient à la catégorie seule.
 */
export function FiltersPanel({
  categories,
  current,
  theme,
  filters,
  counts: c,
  q,
}: {
  categories: Category[];
  /** Adresse de la catégorie affichée, ou « tous ». */
  current: string;
  theme: CollectionTheme;
  filters: Filters;
  counts: Counts;
  q: string;
}) {
  const ages: AgeBucket[] = theme.ages ?? [];
  const reset = current === "tous" ? "/catalogue" : `/catalogue?categorie=${current}`;
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_16px_rgba(17,37,70,0.06)] ring-1 ring-ligne">
      <p className={`flex items-center gap-2 px-4 py-3.5 font-titre text-xl font-bold ${theme.soft} ${theme.strong}`}>
        <Filter className="size-5" aria-hidden />
        Filtres
      </p>

      <Section title="Catégorie">
        <ul className="space-y-0.5">
          {[{ slug: "tous", label: "Tous les produits" }, ...categories].map((cat) => (
            <li key={cat.slug}>
              <Link
                href={cat.slug === "tous" ? "/catalogue" : `/catalogue?categorie=${cat.slug}`}
                aria-current={cat.slug === current ? "page" : undefined}
                className={`block rounded-lg px-2 py-1 text-[15px] transition ${
                  cat.slug === current ? `font-extrabold ${theme.soft} ${theme.strong}` : "text-encre hover:bg-creme"
                }`}
              >
                {cat.label}
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      <Form action="/catalogue">
        {current !== "tous" && <input type="hidden" name="categorie" value={current} />}
        {q && <input type="hidden" name="q" value={q} />}
        {filters.tri !== "nouveautes" && <input type="hidden" name="tri" value={filters.tri} />}

        {ages.length > 0 && (
          <Section title="Âge" active={filters.ages.length > 0}>
            {ages.map((b) => (
              <Check key={b.id} name="age" value={b.id} checked={filters.ages.includes(b.id)}>
                {b.label} <span className="text-gris">({c.ages[b.id] ?? 0})</span>
              </Check>
            ))}
          </Section>
        )}

        {c.tailles.length > 0 && (
          <Section title="Taille" active={filters.taille !== ""}>
            <select name="taille" defaultValue={filters.taille} aria-label="Taille" className={field}>
              <option value="">Toutes les tailles</option>
              {c.tailles.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </Section>
        )}

        <Section title="Prix" active={filters.prixMin !== null || filters.prixMax !== null}>
          <div className="flex items-center gap-2">
            <input
              type="number"
              name="prix_min"
              min={0}
              step={500}
              inputMode="numeric"
              placeholder="0"
              defaultValue={filters.prixMin ?? ""}
              aria-label="Prix minimum, en FCFA"
              className={field}
            />
            <span className="text-gris" aria-hidden>
              –
            </span>
            <input
              type="number"
              name="prix_max"
              min={0}
              step={500}
              inputMode="numeric"
              placeholder="50 000"
              defaultValue={filters.prixMax ?? ""}
              aria-label="Prix maximum, en FCFA"
              className={field}
            />
          </div>
          <p className="mt-1.5 text-xs font-semibold text-gris">En FCFA</p>
        </Section>

        <Section title="Disponibilité" active={filters.dispo.length > 0}>
          <Check name="dispo" value="stock" checked={filters.dispo.includes("stock")}>
            En stock <span className="text-gris">({c.stock})</span>
          </Check>
          <Check name="dispo" value="rupture" checked={filters.dispo.includes("rupture")}>
            Rupture de stock <span className="text-gris">({c.rupture})</span>
          </Check>
        </Section>

        <div className="space-y-2 border-t border-ligne p-4">
          <button type="submit" className="w-full rounded-full bg-jaune-vif px-5 py-3 font-extrabold text-marine shadow-sm transition hover:brightness-105">
            Appliquer les filtres
          </button>
          <Link href={reset} className="flex items-center justify-center gap-1.5 py-1.5 text-sm font-bold text-marine hover:underline">
            <RotateCcw className="size-4" aria-hidden />
            Réinitialiser
          </Link>
        </div>
      </Form>
    </div>
  );
}
