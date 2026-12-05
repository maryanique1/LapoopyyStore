import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, BadgeCheck, Store, Truck } from "lucide-react";
import { Gallery, type GalleryView } from "@/components/catalogue/gallery";
import { ProductCard } from "@/components/catalogue/product-card";
import { PurchasePanel } from "@/components/catalogue/purchase-panel";
import { getCurrentUser, isAdminRole } from "@/lib/auth/session";
import { AUDIENCE_LABEL, photoMiniUrl, photoUrl, pieceMessage } from "@/lib/catalogue";
import { coverPath, getAvailability, getPiece, getRelated, type CatalogueProduct } from "@/lib/catalogue-data";
import { formatFcfa, whatsappLink } from "@/lib/format";
import { getShopInfo } from "@/lib/shop";

export async function generateMetadata({ params }: PageProps<"/catalogue/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = await getPiece(slug);
  if (!p) return { title: "Article introuvable" };
  const cover = coverPath(p);
  const summary = p.description ? `${p.description.slice(0, 140)}${p.description.length > 140 ? "…" : ""} ` : "";
  return {
    title: p.name,
    description: `${p.name}, ${formatFcfa(p.price)}. ${summary}Lapoopyy Store, vêtements enfants à Cotonou.`,
    openGraph: cover ? { images: [{ url: photoUrl(cover) }] } : undefined,
  };
}

export default function ArticlePage({ params }: PageProps<"/catalogue/[slug]">) {
  return (
    <Suspense fallback={<ArticleSkeleton />}>
      <ArticleView params={params} />
    </Suspense>
  );
}

async function ArticleView({ params }: Pick<PageProps<"/catalogue/[slug]">, "params">) {
  const { slug } = await params;
  const p = await getPiece(slug);
  if (!p) notFound();

  const [availability, shop, user] = await Promise.all([getAvailability(p.variants.map((v) => v.id)), getShopInfo(), getCurrentUser()]);

  // Le mannequin (360°) d'abord, puis la photo sur cintre et les détails.
  const frames = p.images.filter((i) => i.kind === "vue_360");
  const details = p.images.filter((i) => i.kind === "detail");
  const views: GalleryView[] = [];
  if (frames.length >= 2) views.push({ kind: "360", frames: frames.map((f) => photoUrl(f.path)), thumb: photoMiniUrl(frames[0].path) });
  else if (frames.length === 1) views.push({ kind: "photo", src: photoUrl(frames[0].path), thumb: photoMiniUrl(frames[0].path), label: "sur le mannequin" });
  if (p.hanger_image_path) views.push({ kind: "photo", src: photoUrl(p.hanger_image_path), thumb: photoMiniUrl(p.hanger_image_path), label: "sur cintre" });
  details.forEach((d, i) => views.push({ kind: "photo", src: photoUrl(d.path), thumb: photoMiniUrl(d.path), label: `détail ${i + 1}` }));

  const variants = p.variants.map((v) => {
    const a = availability.get(v.id);
    return {
      id: v.id,
      label: [v.size, v.age_range && v.size !== v.age_range ? v.age_range : null].filter(Boolean).join(" · ") || "Taille unique",
      measurements: v.measurements,
      available: a?.available ?? v.stock_qty,
      blocked: a?.blocked ?? false,
    };
  });
  const free = variants.filter((v) => v.available > 0);
  const viewer = !user ? "visiteur" : isAdminRole(user.role) ? "equipe" : "client";

  return (
    <div className="bg-creme px-4 pb-24 pt-6 sm:px-8 sm:pt-10">
      <div className="mx-auto max-w-6xl">
        <nav aria-label="Fil d'Ariane" className="text-sm font-bold text-gris">
          <Link href="/catalogue" className="inline-flex items-center gap-1.5 hover:text-encre">
            <ArrowLeft className="size-4" aria-hidden />
            Catalogue
          </Link>
        </nav>

        <div className="mt-5 grid grid-cols-1 gap-8 md:grid-cols-[1.05fr_1fr] md:gap-12">
          <div className="md:sticky md:top-24 md:self-start">
            <Gallery views={views} name={p.name} audience={p.audience} />
          </div>

          <div>
            <p className="text-sm font-bold uppercase tracking-wide text-gris">{[AUDIENCE_LABEL[p.audience], p.brand].filter(Boolean).join(" · ")}</p>
            <h1 className="mt-2 font-titre text-4xl font-bold leading-tight text-encre sm:text-5xl">{p.name}</h1>
            <p className="mt-4 flex items-baseline gap-3 tabular-nums">
              <span className="font-titre text-3xl font-bold text-encre">{formatFcfa(p.price)}</span>
              {p.compare_at_price ? <span className="text-lg text-gris line-through">{formatFcfa(p.compare_at_price)}</span> : null}
            </p>

            {p.description && <p className="mt-5 whitespace-pre-line text-lg leading-relaxed text-gris">{p.description}</p>}

            <PurchasePanel
              slug={p.slug}
              variants={variants}
              viewer={viewer}
              whatsapp={whatsappLink(shop.phone, pieceMessage(p.name, free.map((v) => v.label).join(", ") || null))}
              phone={shop.phone}
              phoneDisplay={shop.phoneDisplay}
            />

            <ul className="mt-6 space-y-2.5 rounded-3xl bg-white p-5 text-sm text-encre ring-1 ring-ligne">
              {[
                { icon: BadgeCheck, text: free.length === 1 && free[0].available === 1 ? "Pièce unique : un seul exemplaire" : "Article importé, en petite quantité" },
                { icon: Truck, text: "Retrait en boutique, ou livraison par coursier partenaire (payée à la livraison)" },
                { icon: Store, text: "Ni reprise ni remboursement : posez vos questions avant de payer" },
              ].map(({ icon: Icon, text }) => (
                <li key={text} className="flex gap-2.5">
                  <Icon className="mt-0.5 size-4 shrink-0 text-ciel-fonce" aria-hidden />
                  {text}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <Suspense fallback={null}>
          <Related product={p} />
        </Suspense>
      </div>
    </div>
  );
}

async function Related({ product }: { product: CatalogueProduct }) {
  const related = await getRelated(product);
  if (related.length === 0) return null;
  return (
    <section className="mt-20" aria-labelledby="titre-autres">
      <h2 id="titre-autres" className="font-titre text-3xl font-bold text-encre">
        Ces articles peuvent vous plaire
      </h2>
      <ul className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {related.map((r) => (
          <li key={r.id}>
            <ProductCard product={r} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function ArticleSkeleton() {
  return (
    <div className="bg-creme px-4 pb-24 pt-10 sm:px-8" aria-hidden>
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 md:grid-cols-[1.05fr_1fr] md:gap-12">
        <div className="aspect-square animate-pulse rounded-[2rem] bg-white" />
        <div className="space-y-4">
          <div className="h-4 w-1/3 rounded-full bg-white" />
          <div className="h-12 w-3/4 rounded-2xl bg-white" />
          <div className="h-8 w-1/4 rounded-2xl bg-white" />
          <div className="h-24 rounded-2xl bg-white" />
          <div className="h-14 rounded-full bg-white" />
        </div>
      </div>
    </div>
  );
}
