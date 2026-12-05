import Link from "next/link";
import { ArrowRight, RotateCw, Shirt } from "lucide-react";
import { AUDIENCE_LABEL, photoMiniUrl } from "@/lib/catalogue";
import { coverPath, stockOf, type CatalogueProduct } from "@/lib/catalogue-data";
import { formatFcfa } from "@/lib/format";
import { STAGE_BACKDROP } from "./stage";

/** Carte d'un article : photo sur fond pastel, nom, description, prix et tailles disponibles. Un clic ouvre l'article sur le mannequin. */
export function ProductCard({ product: p, priority = false }: { product: CatalogueProduct; priority?: boolean }) {
  const cover = coverPath(p);
  const stock = stockOf(p);
  const sizes = p.variants.filter((v) => v.stock_qty > 0).map((v) => v.size || v.age_range);
  const has360 = p.images.filter((i) => i.kind === "vue_360").length >= 2;

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-3xl bg-white ring-1 ring-ligne transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-black/5">
      <div className={`relative isolate aspect-4/5 overflow-hidden ${STAGE_BACKDROP[p.audience] ?? STAGE_BACKDROP.mixte}`}>
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photoMiniUrl(cover)}
            alt=""
            loading={priority ? "eager" : "lazy"}
            className={`size-full object-contain p-3 mix-blend-multiply transition duration-500 group-hover:scale-[1.04] ${stock === 0 ? "opacity-50 grayscale" : ""}`}
          />
        ) : (
          <div className="grid size-full place-items-center text-gris/30">
            <Shirt className="size-16" aria-hidden />
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {stock === 0 ? (
            <span className="rounded-full bg-encre px-2.5 py-1 text-xs font-extrabold text-white">Vendu</span>
          ) : stock === 1 ? (
            <span className="rounded-full bg-white px-2.5 py-1 text-xs font-extrabold text-rose-fonce shadow-sm">Pièce unique</span>
          ) : null}
          {p.compare_at_price && stock > 0 ? (
            <span className="rounded-full bg-jaune px-2.5 py-1 text-xs font-extrabold text-encre shadow-sm">Promo</span>
          ) : null}
        </div>
        {has360 && (
          <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 font-titre text-xs font-bold text-ciel-fonce shadow-sm">
            <RotateCw className="size-3.5" aria-hidden />
            360°
          </span>
        )}
        <span className="pointer-events-none absolute bottom-3 left-3 hidden translate-y-2 items-center gap-1.5 rounded-full bg-encre/85 px-3 py-1.5 text-xs font-bold text-white opacity-0 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100 md:inline-flex">
          {has360 ? "Voir sur le mannequin" : "Voir l'article"}
          <ArrowRight className="size-3.5" aria-hidden />
        </span>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs font-bold uppercase tracking-wide text-gris">
          {[AUDIENCE_LABEL[p.audience], p.brand].filter(Boolean).join(" · ")}
        </p>
        <h3 className="mt-1 font-titre text-lg font-semibold leading-snug text-encre">
          <Link href={`/catalogue/${p.slug}`} className="after:absolute after:inset-0">
            {p.name}
          </Link>
        </h3>
        {p.description && <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-gris">{p.description}</p>}
        <div className="mt-auto flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 pt-3">
          <p className="flex items-baseline gap-2 tabular-nums">
            <span className="font-extrabold text-encre">{formatFcfa(p.price)}</span>
            {p.compare_at_price ? <span className="text-sm text-gris line-through">{formatFcfa(p.compare_at_price)}</span> : null}
          </p>
          {sizes.length > 0 && <p className="truncate text-sm font-semibold text-gris">{sizes.join(" · ")}</p>}
        </div>
      </div>
    </article>
  );
}
