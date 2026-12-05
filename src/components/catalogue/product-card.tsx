import Link from "next/link";
import { RotateCw, Shirt, ShoppingCart } from "lucide-react";
import { AUDIENCE_LABEL, photoMiniUrl } from "@/lib/catalogue";
import { coverPath, stockOf, type CatalogueProduct } from "@/lib/catalogue-data";
import { formatFcfa } from "@/lib/format";
import { QuickAdd } from "./quick-add";

/**
 * Carte d'un article (maquette) : photo sur fond clair, nom, prix et bouton panier.
 * Catalogue : avec le public, la description et les tailles ; `compact` (accueil) : nom et prix seulement.
 * Le bouton panier ajoute directement un article à une seule taille ; sinon il ouvre l'article pour choisir la taille.
 */
export function ProductCard({ product: p, priority = false, compact = false }: { product: CatalogueProduct; priority?: boolean; compact?: boolean }) {
  const cover = coverPath(p);
  const photo = p.demo?.image ?? (cover ? photoMiniUrl(cover) : null);
  const stock = stockOf(p);
  const available = p.variants.filter((v) => v.stock_qty > 0);
  const sizes = available.map((v) => v.size || v.age_range);
  const has360 = p.images.filter((i) => i.kind === "vue_360").length >= 2;

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-[0_2px_16px_rgba(17,37,70,0.07)] ring-1 ring-ligne/80 transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-black/8">
      <div className={`relative isolate overflow-hidden bg-[#f4f1f3] ${compact ? "aspect-square sm:aspect-4/3" : "aspect-4/5"}`}>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photo}
            alt=""
            loading={priority ? "eager" : "lazy"}
            className={`size-full object-contain p-3 mix-blend-multiply transition duration-500 group-hover:scale-[1.04] ${stock === 0 && !p.demo ? "opacity-50 grayscale" : ""}`}
          />
        ) : (
          <div className="grid size-full place-items-center text-gris/30">
            <Shirt className="size-16" aria-hidden />
          </div>
        )}
        <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
          {p.demo ? (
            <span className="rounded-full bg-white px-2.5 py-1 text-xs font-extrabold text-marine shadow-sm">Démo</span>
          ) : stock === 0 ? (
            <span className="rounded-full bg-encre px-2.5 py-1 text-xs font-extrabold text-white">Vendu</span>
          ) : stock === 1 ? (
            <span className="rounded-full bg-white px-2.5 py-1 text-xs font-extrabold text-rose-fonce shadow-sm">Pièce unique</span>
          ) : null}
          {p.compare_at_price && stock > 0 ? (
            <span className="rounded-full bg-jaune-vif px-2.5 py-1 text-xs font-extrabold text-marine shadow-sm">Promo</span>
          ) : null}
        </div>
        {has360 && (
          <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 font-titre text-xs font-bold text-ciel-fonce shadow-sm">
            <RotateCw className="size-3.5" aria-hidden />
            360°
          </span>
        )}
        {!compact && (
          <span className="pointer-events-none absolute bottom-2.5 left-2.5 hidden translate-y-2 items-center gap-1.5 rounded-full bg-marine/85 px-3 py-1.5 text-xs font-bold text-white opacity-0 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100 md:inline-flex">
            {has360 ? "Voir sur le mannequin" : "Voir l'article"}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        {!compact && (
          <p className="text-xs font-bold uppercase tracking-wide text-gris">{[AUDIENCE_LABEL[p.audience], p.brand].filter(Boolean).join(" · ")}</p>
        )}
        <h3 className={`font-semibold leading-snug text-marine ${compact ? "text-[15px]" : "mt-1 font-titre text-lg"}`}>
          <Link href={p.demo ? `/catalogue/demo?article=${p.slug}` : `/catalogue/${p.slug}`} className="after:absolute after:inset-0">
            {p.name}
          </Link>
        </h3>
        {!compact && p.description && <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-gris">{p.description}</p>}
        {!compact && sizes.length > 0 && <p className="mt-1.5 truncate text-sm font-semibold text-gris">{sizes.join(" · ")}</p>}

        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <p className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
            <span className="font-extrabold text-marine">{formatFcfa(p.price)}</span>
            {p.compare_at_price ? <span className="text-sm text-gris line-through">{formatFcfa(p.compare_at_price)}</span> : null}
          </p>
          {available.length === 1 ? (
            <QuickAdd slug={p.slug} variant={available[0].id} name={p.name} />
          ) : available.length > 1 ? (
            <Link
              href={`/catalogue/${p.slug}`}
              className="relative z-10 grid size-10 shrink-0 place-items-center rounded-xl bg-jaune-vif text-marine shadow-sm transition hover:brightness-95"
              aria-label={`Choisir la taille de « ${p.name} »`}
              title="Choisir la taille"
            >
              <ShoppingCart className="size-5" aria-hidden />
            </Link>
          ) : null}
        </div>
      </div>
    </article>
  );
}
