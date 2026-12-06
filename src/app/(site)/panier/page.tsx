import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AlertTriangle, Lock, Minus, Plus, ShoppingBag, Shirt, Smartphone, Trash2, Truck } from "lucide-react";
import { requireClient } from "@/lib/auth/session";
import { photoMiniUrl, PRICE_ON_REQUEST } from "@/lib/catalogue";
import { getCovers } from "@/lib/catalogue-data";
import { formatFcfa } from "@/lib/format";
import { getPaymentOperators, operatorsText } from "@/lib/payment-operators";
import { dismissCartAlerts, updateCartLine } from "@/lib/orders/actions";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Mon panier" };

type CartLine = {
  variant_id: string;
  product_id: string;
  product_name: string;
  product_slug: string;
  hanger_image_path: string | null;
  size: string | null;
  age_range: string | null;
  unit_price: number;
  quantity: number;
  stock_qty: number;
  available_qty: number;
  state: "disponible" | "bloquee" | "plus_disponible" | "sur_demande";
  has_alert: boolean;
  /** Photo affichée : sur cintre (détourée), sinon la première photo de l'article. */
  image?: string | null;
};

export default function CartPage({ searchParams }: PageProps<"/panier">) {
  return (
    <>
      <section className="bg-[linear-gradient(180deg,#fff7d6_0%,#fffcf6_100%)] px-4 pb-4 pt-12 sm:px-8 sm:pt-16">
        <div className="mx-auto max-w-6xl">
          <p className="font-titre text-sm font-semibold uppercase tracking-[0.22em] text-rose-fonce">Mon panier</p>
          <h1 className="mt-3 font-titre text-4xl font-bold leading-[1.05] text-encre sm:text-5xl">Vos articles</h1>
          <p className="mt-3 max-w-2xl text-gris">
            Le panier ne réserve pas : un article va au premier client qui le paie. Commandez quand vous êtes prêt.
          </p>
        </div>
      </section>
      <Suspense fallback={<CartSkeleton />}>
        <Cart searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Cart({ searchParams }: Pick<PageProps<"/panier">, "searchParams">) {
  await requireClient("/panier");
  // Renvoyé ici par « + », « − » ou « Retirer » quand la base a refusé le changement.
  const failed = (await searchParams).erreur === "quantite";
  const supabase = await createClient();
  const [{ data, error }, { data: alertSetting }] = await Promise.all([
    supabase.rpc("get_my_cart"),
    supabase.from("settings").select("value").eq("key", "alert_text").maybeSingle(),
  ]);
  if (error) throw new Error(`Panier : ${error.message}`);
  const rows = (data ?? []) as CartLine[];
  const covers = await getCovers(rows.filter((l) => !l.hanger_image_path).map((l) => l.product_id));
  const lines = rows.map((l) => ({ ...l, image: l.hanger_image_path ?? covers.get(l.product_id) ?? null }));
  const ready = lines.filter((l) => l.state === "disponible");
  const total = ready.reduce((a, l) => a + l.unit_price * l.quantity, 0);
  const count = ready.reduce((a, l) => a + l.quantity, 0);
  const alertText =
    typeof alertSetting?.value === "string" && alertSetting.value
      ? alertSetting.value
      : "Une autre personne s'intéresse à {nom} ({taille}). L'article ira au premier qui paie : finalisez votre paiement.";
  const alerts = lines.filter((l) => l.has_alert && l.state === "disponible");

  if (lines.length === 0) {
    return (
      <section className="bg-creme px-4 pb-24 pt-6 sm:px-8">
        <div className="mx-auto max-w-6xl rounded-[2.5rem] bg-white px-6 py-14 text-center ring-1 ring-ligne">
          <span className="mx-auto grid size-18 place-items-center rounded-3xl bg-jaune-pale text-jaune-fonce">
            <ShoppingBag className="size-9" aria-hidden />
          </span>
          <p className="mt-6 font-titre text-3xl font-bold text-encre">Votre panier est vide</p>
          <p className="mx-auto mt-2 max-w-md text-gris">
            Touchez un article dans le catalogue pour le voir sur le mannequin, puis ajoutez-le au panier.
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

  return (
    <section className="bg-creme px-4 pb-24 pt-6 sm:px-8">
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-4">
          {failed && (
            <p className="flex items-start gap-2 rounded-3xl bg-rose-pale p-4 text-sm font-bold text-rose-fonce ring-1 ring-rose/40" role="alert">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              Le changement n&apos;a pas pu être enregistré. Réessayez ; si le souci continue, écrivez-nous sur WhatsApp.
            </p>
          )}
          {alerts.length > 0 && (
            <div className="rounded-3xl bg-jaune-pale p-5 ring-1 ring-jaune/60" role="status">
              <p className="flex items-center gap-2 font-titre text-lg font-bold text-encre">
                <AlertTriangle className="size-5 text-jaune-fonce" aria-hidden />
                D&apos;autres clients regardent vos articles
              </p>
              <ul className="mt-2 space-y-1 text-sm text-encre">
                {alerts.map((l) => (
                  <li key={l.variant_id}>
                    {alertText.replaceAll("{nom}", l.product_name).replaceAll("{taille}", l.size || l.age_range || "taille unique")}
                  </li>
                ))}
              </ul>
              <form action={dismissCartAlerts} className="mt-3">
                <button className="rounded-full bg-white px-4 py-2 text-sm font-bold text-encre ring-1 ring-jaune/60 transition hover:bg-jaune/30">
                  J&apos;ai compris
                </button>
              </form>
            </div>
          )}

          <ul className="divide-y divide-ligne overflow-hidden rounded-3xl bg-white ring-1 ring-ligne">
            {lines.map((l) => (
              <CartRow key={l.variant_id} line={l} />
            ))}
          </ul>
        </div>

        <aside className="rounded-3xl bg-white p-6 ring-1 ring-ligne lg:sticky lg:top-24">
          <p className="font-titre text-xl font-bold text-encre">Récapitulatif</p>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-gris">
                {count} article{count > 1 ? "s" : ""} disponible{count > 1 ? "s" : ""}
              </dt>
              <dd className="font-bold tabular-nums text-encre">{formatFcfa(total)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-gris">Coursier</dt>
              <dd className="text-right text-gris">payé à la livraison</dd>
            </div>
          </dl>
          <p className="mt-4 flex items-baseline justify-between border-t border-ligne pt-4">
            <span className="font-bold text-encre">Total</span>
            <span className="font-titre text-2xl font-bold tabular-nums text-encre">{formatFcfa(total)}</span>
          </p>
          {ready.length > 0 ? (
            <Link
              href="/commander"
              className="mt-5 flex items-center justify-center gap-2 rounded-full bg-encre px-6 py-4 font-extrabold text-white shadow-lg shadow-black/15 transition hover:bg-black"
            >
              Commander
            </Link>
          ) : (
            <p className="mt-5 rounded-2xl bg-creme px-4 py-3 text-sm font-semibold text-gris">Aucun article disponible à commander.</p>
          )}
          <ul className="mt-5 space-y-2 text-sm text-gris">
            <li className="flex gap-2">
              <Smartphone className="mt-0.5 size-4 shrink-0 text-ciel-fonce" aria-hidden />
              Paiement par mobile money ({operatorsText(await getPaymentOperators())})
            </li>
            <li className="flex gap-2">
              <Truck className="mt-0.5 size-4 shrink-0 text-ciel-fonce" aria-hidden />
              Retrait en boutique ou coursier partenaire
            </li>
            <li className="flex gap-2">
              <Lock className="mt-0.5 size-4 shrink-0 text-ciel-fonce" aria-hidden />
              Aucune carte bancaire demandée
            </li>
          </ul>
        </aside>
      </div>
    </section>
  );
}

function CartRow({ line: l }: { line: CartLine }) {
  const size = [l.size, l.age_range && l.age_range !== l.size ? l.age_range : null].filter(Boolean).join(" · ");
  const off = l.state !== "disponible";
  return (
    <li className="flex gap-4 p-4 sm:p-5">
      <Link href={`/catalogue/${l.product_slug}`} className="relative isolate grid size-24 shrink-0 place-items-center overflow-hidden rounded-2xl bg-creme sm:size-28">
        {l.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photoMiniUrl(l.image)}
            alt=""
            className={`size-full ${l.hanger_image_path ? "object-contain p-1.5 mix-blend-multiply" : "object-cover"} ${off ? "opacity-50 grayscale" : ""}`}
          />
        ) : (
          <Shirt className="size-10 text-gris/30" aria-hidden />
        )}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link href={`/catalogue/${l.product_slug}`} className="font-titre text-lg font-semibold leading-snug text-encre hover:underline">
              {l.product_name}
            </Link>
            {size && <p className="text-sm text-gris">{size}</p>}
          </div>
          <p className="shrink-0 font-extrabold tabular-nums text-encre">{l.state === "sur_demande" ? PRICE_ON_REQUEST : formatFcfa(l.unit_price * l.quantity)}</p>
        </div>

        {/* Passé en prix sur demande depuis l'ajout au panier : la fiche propose d'écrire sur WhatsApp. */}
        {l.state === "sur_demande" ? (
          <Link
            href={`/catalogue/${l.product_slug}`}
            className="mt-2 w-fit rounded-full bg-vert-pale px-3 py-1 text-xs font-extrabold text-vert-fonce hover:underline"
          >
            Prix sur demande : demandez-le sur WhatsApp depuis la fiche
          </Link>
        ) : off ? (
          <p className={`mt-2 w-fit rounded-full px-3 py-1 text-xs font-extrabold ${l.state === "bloquee" ? "bg-jaune-pale text-jaune-fonce" : "bg-rose-pale text-rose-fonce"}`}>
            {l.state === "bloquee" ? "Bloqué : paiement d'un autre client en vérification" : "Plus disponible"}
          </p>
        ) : null}

        <form action={updateCartLine} className="mt-auto flex items-center justify-between gap-3 pt-3">
          <input type="hidden" name="variant" value={l.variant_id} />
          {l.stock_qty > 1 && !off ? (
            <div className="flex items-center rounded-full ring-1 ring-ligne">
              <button
                name="quantity"
                value={l.quantity - 1}
                disabled={l.quantity <= 1}
                className="grid size-9 place-items-center rounded-full text-encre transition hover:bg-creme disabled:opacity-30"
                aria-label="Retirer un exemplaire"
              >
                <Minus className="size-4" aria-hidden />
              </button>
              <span className="w-8 text-center font-bold tabular-nums" aria-label="Quantité">
                {l.quantity}
              </span>
              <button
                name="quantity"
                value={l.quantity + 1}
                disabled={l.quantity >= l.available_qty}
                className="grid size-9 place-items-center rounded-full text-encre transition hover:bg-creme disabled:opacity-30"
                aria-label="Ajouter un exemplaire"
              >
                <Plus className="size-4" aria-hidden />
              </button>
            </div>
          ) : (
            <span className="text-sm text-gris">Quantité : {l.quantity}</span>
          )}
          <button name="quantity" value={0} className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-bold text-gris transition hover:bg-rose-pale hover:text-rose-fonce">
            <Trash2 className="size-4" aria-hidden />
            Retirer
          </button>
        </form>
      </div>
    </li>
  );
}

function CartSkeleton() {
  return (
    <section className="bg-creme px-4 pb-24 pt-6 sm:px-8" aria-hidden>
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="h-72 animate-pulse rounded-3xl bg-white" />
        <div className="h-72 animate-pulse rounded-3xl bg-white" />
      </div>
    </section>
  );
}
