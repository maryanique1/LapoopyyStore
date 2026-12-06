import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, ShoppingBag, Shirt } from "lucide-react";
import { requireClient } from "@/lib/auth/session";
import { coverPath, getAvailability, getCovers } from "@/lib/catalogue-data";
import { photoMiniUrl } from "@/lib/catalogue";
import { formatFcfa } from "@/lib/format";
import { UUID_RE } from "@/lib/order-errors";
import { getShopInfo } from "@/lib/shop";
import { createClient } from "@/lib/supabase/server";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = { title: "Commander" };

/** cutout : photo sur cintre détourée (sinon une photo ordinaire, recadrée). */
type Item = { id: string; name: string; slug: string; size: string; price: number; quantity: number; image: string | null; cutout: boolean };

export default function CheckoutPage({ searchParams }: PageProps<"/commander">) {
  return (
    <>
      <section className="bg-[linear-gradient(180deg,#e4f5ff_0%,#fffcf6_100%)] px-4 pb-4 pt-12 sm:px-8 sm:pt-16">
        <div className="mx-auto max-w-6xl">
          <p className="font-titre text-sm font-semibold uppercase tracking-[0.22em] text-ciel-fonce">Commander</p>
          <h1 className="mt-3 font-titre text-4xl font-bold leading-[1.05] text-encre sm:text-5xl">Votre commande</h1>
        </div>
      </section>
      <Suspense fallback={<div className="h-[40rem] bg-creme" aria-hidden />}>
        <Checkout searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Checkout({ searchParams }: Pick<PageProps<"/commander">, "searchParams">) {
  const params = await searchParams;
  const article = typeof params.article === "string" && UUID_RE.test(params.article) ? params.article : "";
  const user = await requireClient(article ? `/commander?article=${article}` : "/commander");
  const supabase = await createClient();
  const shop = await getShopInfo();

  // Depuis la fiche : l'article choisi ; sinon les lignes disponibles du panier.
  let items: Item[] = [];
  if (article) {
    const { data, error } = await supabase
      .from("product_variants")
      .select("id, size, age_range, products!inner(name, slug, price, price_on_request, status, hanger_image_path, product_images(path, kind, position))")
      .eq("id", article)
      .is("deleted_at", null)
      .eq("products.status", "publiee")
      .maybeSingle();
    if (error) throw new Error(`Commande, article : ${error.message}`);
    const row = data as unknown as {
      id: string;
      size: string | null;
      age_range: string | null;
      products: { name: string; slug: string; price: number; price_on_request: boolean; hanger_image_path: string | null; product_images: { path: string; kind: "detail" | "vue_360"; position: number }[] };
    } | null;
    const free = row ? ((await getAvailability([row.id])).get(row.id)?.available ?? 0) : 0;
    if (row && free > 0 && !row.products.price_on_request) {
      items = [
        {
          id: row.id,
          name: row.products.name,
          slug: row.products.slug,
          size: [row.size, row.age_range && row.age_range !== row.size ? row.age_range : null].filter(Boolean).join(" · "),
          price: row.products.price,
          quantity: 1,
          // Même photo que dans le catalogue : les photos dans l'ordre choisi au back-office.
          image: coverPath({
            hanger_image_path: row.products.hanger_image_path,
            images: [...row.products.product_images].sort((a, b) => a.position - b.position),
          }),
          cutout: Boolean(row.products.hanger_image_path),
        },
      ];
    }
  } else {
    const { data, error } = await supabase.rpc("get_my_cart");
    if (error) throw new Error(`Commande, panier : ${error.message}`);
    const lines = (
      (data ?? []) as {
        variant_id: string;
        product_id: string;
        product_name: string;
        product_slug: string;
        hanger_image_path: string | null;
        size: string | null;
        age_range: string | null;
        unit_price: number;
        quantity: number;
        state: string;
      }[]
    ).filter((l) => l.state === "disponible");
    const covers = await getCovers(lines.filter((l) => !l.hanger_image_path).map((l) => l.product_id));
    items = lines.map((l) => ({
      id: l.variant_id,
      name: l.product_name,
      slug: l.product_slug,
      size: [l.size, l.age_range && l.age_range !== l.size ? l.age_range : null].filter(Boolean).join(" · "),
      price: l.unit_price,
      quantity: l.quantity,
      image: l.hanger_image_path ?? covers.get(l.product_id) ?? null,
      cutout: Boolean(l.hanger_image_path),
    }));
  }

  if (items.length === 0) {
    return (
      <section className="bg-creme px-4 pb-24 pt-6 sm:px-8">
        <div className="mx-auto max-w-6xl rounded-[2.5rem] bg-white px-6 py-14 text-center ring-1 ring-ligne">
          <span className="mx-auto grid size-18 place-items-center rounded-3xl bg-ciel-pale text-ciel-fonce">
            <ShoppingBag className="size-9" aria-hidden />
          </span>
          <p className="mt-6 font-titre text-3xl font-bold text-encre">Rien à commander pour l&apos;instant</p>
          <p className="mx-auto mt-2 max-w-md text-gris">
            {article ? "Cet article vient d'être vendu, ou un autre client est en train de le payer." : "Votre panier ne contient aucun article disponible."}
          </p>
          <Link
            href="/catalogue"
            className="mt-7 inline-flex items-center gap-2 rounded-full bg-jaune px-6 py-3.5 font-extrabold text-encre shadow-md transition hover:brightness-95"
          >
            Voir le catalogue
          </Link>
        </div>
      </section>
    );
  }

  const total = items.reduce((a, i) => a + i.price * i.quantity, 0);

  return (
    <section className="bg-creme px-4 pb-24 pt-6 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <Link href={article ? `/catalogue/${items[0].slug}` : "/panier"} className="inline-flex items-center gap-1.5 text-sm font-bold text-gris hover:text-encre">
          <ArrowLeft className="size-4" aria-hidden />
          {article ? "Retour à l'article" : "Retour au panier"}
        </Link>
        <div className="mt-5 grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_22rem]">
          <CheckoutForm
            article={article}
            lockMinutes={shop.lockMinutes}
            defaults={{ contact_name: user.fullName, contact_phone: user.whatsappPhone, delivery_area: user.deliveryArea }}
          />

          <aside className="order-first rounded-3xl bg-white p-6 ring-1 ring-ligne lg:order-none lg:sticky lg:top-24">
            <p className="font-titre text-xl font-bold text-encre">
              {items.length} article{items.length > 1 ? "s" : ""}
            </p>
            <ul className="mt-4 space-y-3">
              {items.map((i) => (
                <li key={i.id} className="flex items-center gap-3">
                  <span className="relative isolate grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-creme">
                    {i.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={photoMiniUrl(i.image)} alt="" className={`size-full ${i.cutout ? "object-contain p-1 mix-blend-multiply" : "object-cover"}`} />
                    ) : (
                      <Shirt className="size-7 text-gris/30" aria-hidden />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold text-encre">{i.name}</span>
                    <span className="block text-sm text-gris">
                      {[i.size, i.quantity > 1 ? `× ${i.quantity}` : null].filter(Boolean).join(" ")}
                    </span>
                  </span>
                  <span className="shrink-0 font-bold tabular-nums text-encre">{formatFcfa(i.price * i.quantity)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-5 flex items-baseline justify-between border-t border-ligne pt-4">
              <span className="font-bold text-encre">Total</span>
              <span className="font-titre text-2xl font-bold tabular-nums text-encre">{formatFcfa(total)}</span>
            </p>
            <p className="mt-2 text-sm text-gris">Coursier en plus, payé à la livraison.</p>
          </aside>
        </div>
      </div>
    </section>
  );
}
