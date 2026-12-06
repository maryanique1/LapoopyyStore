import Link from "next/link";
import { MessageCircle, RotateCw, Shirt, ShoppingCart } from "lucide-react";
import { photoMiniUrl, PRICE_ON_REQUEST, priceText } from "@/lib/catalogue";
import { coverPath, stockOf, type CatalogueProduct } from "@/lib/catalogue-data";
import { formatFcfa } from "@/lib/format";
import { QuickAdd } from "./quick-add";

export type CardAccent = { price: string; button: string };
const DEFAULT_ACCENT: CardAccent = { price: "text-marine", button: "bg-jaune-vif text-marine" };

/**
 * Carte d'un article (maquettes) : photo sur fond clair, nom, taille, prix et bouton « Ajouter au panier ».
 * Le bouton ajoute directement un article à une seule taille ; sinon il ouvre l'article pour choisir la taille.
 * `accent` : couleurs du prix et du bouton (selon la collection). `compact` (accueil) : nom, prix et bouton icône.
 */
export function ProductCard({
  product: p,
  priority = false,
  compact = false,
  accent = DEFAULT_ACCENT,
}: {
  product: CatalogueProduct;
  priority?: boolean;
  compact?: boolean;
  accent?: CardAccent;
}) {
  const cover = coverPath(p);
  const photo = p.demo?.image ?? (cover ? photoMiniUrl(cover) : null);
  const stock = stockOf(p);
  const available = p.variants.filter((v) => v.stock_qty > 0);
  const sizes = [...new Set(available.map((v) => v.size || v.age_range).filter(Boolean))];
  const has360 = p.images.filter((i) => i.kind === "vue_360").length >= 2;
  const href = p.demo ? `/catalogue/demo?article=${p.slug}` : `/catalogue/${p.slug}`;
  // Prix sur demande : pas de panier, la fiche propose d'écrire sur WhatsApp.
  const onRequest = p.price_on_request && stock > 0;

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-[0_2px_16px_rgba(17,37,70,0.07)] ring-1 ring-ligne/80 transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-black/8">
      {/* Format portrait 3:4, celui de presque toutes les photos : la photo remplit la carte, sans être déformée ni (presque) coupée. */}
      <div className="relative isolate aspect-3/4 overflow-hidden bg-[#f4f4f6]">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photo}
            alt=""
            loading={priority ? "eager" : "lazy"}
            className={`size-full object-cover transition duration-500 group-hover:scale-[1.04] ${stock === 0 && !p.demo ? "opacity-50 grayscale" : ""}`}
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
          ) : null}
          {p.compare_at_price && stock > 0 && !p.price_on_request ? (
            <span className="rounded-full bg-jaune-vif px-2.5 py-1 text-xs font-extrabold text-marine shadow-sm">Promo</span>
          ) : null}
        </div>
        {has360 && (
          <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 font-titre text-xs font-bold text-ciel-fonce shadow-sm">
            <RotateCw className="size-3.5" aria-hidden />
            360°
          </span>
        )}
      </div>

      {compact ? (
        <div className="@container flex flex-1 flex-col p-3.5 sm:p-4">
          <h3 className="text-[15px] font-semibold leading-snug text-marine">
            <Link href={href} className="after:absolute after:inset-0">
              {p.name}
            </Link>
          </h3>
          {/* Prix sur demande : une seule pastille « Contactez-nous » à la place du prix et du bouton (tient sur une ligne au téléphone). */}
          {onRequest ? (
            <div className="mt-auto pt-3">
              <Link
                href={href}
                className="relative z-10 flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-full bg-vert-pale px-3 py-2.5 text-sm font-extrabold text-vert-fonce shadow-sm transition hover:bg-vert/30"
                aria-label={`Contactez-nous pour le prix de « ${p.name} »`}
              >
                <MessageCircle className="size-[18px] @max-[11rem]:hidden" aria-hidden />
                {PRICE_ON_REQUEST}
              </Link>
            </div>
          ) : (
            <div className="mt-auto flex items-end justify-between gap-2 pt-3">
              <p className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
                <span className="font-extrabold text-marine">{priceText(p)}</span>
                {p.compare_at_price && !p.price_on_request ? <span className="text-sm text-gris line-through">{formatFcfa(p.compare_at_price)}</span> : null}
              </p>
              {available.length === 1 ? (
                <QuickAdd slug={p.slug} variant={available[0].id} name={p.name} />
              ) : available.length > 1 ? (
                <Link
                  href={href}
                  className="relative z-10 grid size-10 shrink-0 place-items-center rounded-xl bg-jaune-vif text-marine shadow-sm transition hover:brightness-95"
                  aria-label={`Choisir la taille de « ${p.name} »`}
                  title="Choisir la taille"
                >
                  <ShoppingCart className="size-5" aria-hidden />
                </Link>
              ) : null}
            </div>
          )}
        </div>
      ) : (
        <div className="@container flex flex-1 flex-col p-3 sm:p-3.5">
          <h3 className="line-clamp-2 text-[15px] font-bold leading-snug text-marine">
            <Link href={href} className="after:absolute after:inset-0">
              {p.name}
            </Link>
          </h3>
          {sizes.length > 0 && <p className="mt-0.5 truncate text-sm text-gris">({sizes.join(" · ")})</p>}
          <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2 tabular-nums">
            <span className={`font-titre text-lg font-bold ${accent.price}`}>{priceText(p)}</span>
            {p.compare_at_price && !p.price_on_request ? <span className="text-sm text-gris line-through">{formatFcfa(p.compare_at_price)}</span> : null}
          </p>
          <div className="mt-auto pt-3">
            {onRequest ? (
              <Link
                href={href}
                className="relative z-10 flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-full bg-vert-fonce px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:brightness-110 @max-[11rem]:px-2 @max-[11rem]:text-[13px]"
              >
                <MessageCircle className="size-5 @max-[11rem]:hidden" aria-hidden />
                Demander le prix
              </Link>
            ) : available.length === 1 ? (
              <QuickAdd slug={p.slug} variant={available[0].id} name={p.name} wide tone={accent.button} />
            ) : available.length > 1 ? (
              <Link
                href={href}
                className={`relative z-10 flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-extrabold shadow-sm transition hover:brightness-95 @max-[11rem]:px-2 @max-[11rem]:text-[13px] ${accent.button}`}
              >
                <ShoppingCart className="size-5 @max-[11rem]:hidden" aria-hidden />
                Choisir la taille
              </Link>
            ) : (
              <span className="flex w-full items-center justify-center rounded-full bg-creme px-4 py-2.5 text-sm font-extrabold text-gris ring-1 ring-ligne">
                {p.demo ? "Démonstration" : "Vendu"}
              </span>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
