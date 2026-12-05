import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BadgeCheck, MapPin, MessageCircle, Package, Phone, RotateCw, Shirt, Smartphone, Sparkles, Store, Truck, Wallet } from "lucide-react";
import { ProductCard } from "@/components/catalogue/product-card";
import { getCatalogue, stockOf } from "@/lib/catalogue-data";
import { MOBILE_MONEY_OPERATORS, whatsappLink } from "@/lib/format";
import { getShopInfo } from "@/lib/shop";
import facade from "../../../public/boutique/facade-jour.webp";
import { BodyOnHanger, DressOnHanger, Mannequin360, Shoes, TeeOnHanger } from "./illustrations";

export function Eyebrow({ children, tone = "text-rose-fonce" }: { children: ReactNode; tone?: string }) {
  return <p className={`font-titre text-sm font-semibold uppercase tracking-[0.22em] ${tone}`}>{children}</p>;
}

// --- Bandeau d'engagements --------------------------------------------------------------------------

const PROMISES = [
  { icon: Sparkles, title: "De 0 à 12 ans", text: "Bébés, filles et garçons", tone: "bg-jaune-pale text-jaune-fonce" },
  { icon: BadgeCheck, title: "Pièces uniques", text: "Importées, souvent en un seul exemplaire", tone: "bg-ciel-pale text-ciel-fonce" },
  { icon: Smartphone, title: "Mobile money", text: MOBILE_MONEY_OPERATORS.join(", "), tone: "bg-rose-pale text-rose-fonce" },
  { icon: Truck, title: "Retrait ou coursier", text: "En boutique ou livré chez vous", tone: "bg-vert-pale text-vert-fonce" },
];

export function Promises() {
  return (
    <section aria-label="Nos engagements" className="relative z-10 -mt-px bg-creme px-4 pt-10 sm:px-8">
      <ul className="mx-auto grid max-w-6xl grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {PROMISES.map(({ icon: Icon, title, text, tone }) => (
          <li key={title} className="flex flex-col gap-3 rounded-3xl bg-white p-4 shadow-sm shadow-black/[0.03] ring-1 ring-ligne sm:flex-row sm:items-center sm:p-5">
            <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${tone}`}>
              <Icon className="size-6" aria-hidden />
            </span>
            <span>
              <span className="block font-titre text-lg font-semibold leading-tight text-encre">{title}</span>
              <span className="mt-0.5 block text-sm text-gris">{text}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// --- Les derniers articles ----------------------------------------------------------------------------

/** Les derniers articles disponibles, en cartes. À placer sous <Suspense>. */
export async function NewArrivals() {
  const products = (await getCatalogue({ limit: 24 })).filter((p) => stockOf(p) > 0).slice(0, 8);
  return (
    <section id="nouveautes" className="scroll-mt-20 bg-creme px-4 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <Eyebrow>Le catalogue</Eyebrow>
            <h2 className="mt-3 max-w-xl font-titre text-4xl font-bold leading-[1.05] text-encre sm:text-5xl">Les derniers arrivés</h2>
          </div>
          <p className="max-w-md text-lg text-gris">
            Touchez un article : il s&apos;affiche sur le mannequin, avec ses tailles. Ajoutez-le au panier ou commandez-le tout de
            suite.
          </p>
        </div>

        {products.length > 0 ? (
          <ul className="mt-10 grid grid-cols-2 gap-3 sm:mt-12 sm:gap-5 lg:grid-cols-4">
            {products.map((p, i) => (
              <li key={p.id}>
                <ProductCard product={p} priority={i < 4} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-10 overflow-hidden rounded-[2.5rem] bg-white px-6 py-12 text-center ring-1 ring-ligne sm:mt-12">
            <div className="mx-auto flex max-w-lg items-start justify-center gap-3 sm:gap-6" aria-hidden>
              <BodyOnHanger fill="#fddf60" stroke="#7a5c00" className="h-24 w-auto sm:h-32" />
              <DressOnHanger fill="#f273cb" stroke="#a3156f" className="h-24 w-auto sm:h-32" />
              <TeeOnHanger fill="#3eb8fd" stroke="#0a5f8f" className="h-24 w-auto sm:h-32" />
              <Shoes fill="#9bd189" stroke="#3b6b2a" className="mt-8 h-16 w-auto sm:h-20" />
            </div>
            <p className="mt-8 font-titre text-3xl font-bold text-encre">Les premiers articles arrivent</p>
            <p className="mx-auto mt-3 max-w-lg text-lg text-gris">
              Environ 490 articles importés vont entrer au catalogue, chacun avec sa photo, sa description et sa vue sur le
              mannequin.
            </p>
          </div>
        )}

        <div className="mt-10 flex flex-col items-start gap-4 rounded-4xl bg-white p-6 ring-1 ring-ligne sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <p className="font-titre text-2xl font-semibold text-encre">Tout le catalogue</p>
            <p className="mt-1 text-gris">Bébé, fille, garçon : chaque article avec sa photo, sa description et ses tailles.</p>
          </div>
          <Link
            href="/catalogue"
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-jaune px-6 py-3.5 font-extrabold text-encre shadow-lg shadow-black/10 transition hover:brightness-95"
          >
            Voir le catalogue
            <ArrowRight className="size-5" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}

export function NewArrivalsSkeleton() {
  return <div id="nouveautes" className="h-[52rem] bg-creme" aria-hidden />;
}

// --- Comment commander ---------------------------------------------------------------------------------

const STEPS = [
  {
    icon: Shirt,
    title: "Choisissez un article",
    text: "Touchez-le dans le catalogue : il s'affiche sur le mannequin. Choisissez la taille, ajoutez-le au panier.",
    tone: "bg-jaune text-encre",
  },
  {
    icon: Wallet,
    title: "Payez par mobile money",
    text: "Envoyez le montant sur notre numéro de dépôt, puis la capture du paiement. Le premier qui paie l'emporte.",
    tone: "bg-ciel text-encre",
  },
  {
    icon: BadgeCheck,
    title: "On vérifie, on prépare",
    text: "L'équipe valide votre paiement et met vos articles de côté. Vous suivez tout dans votre espace.",
    tone: "bg-rose text-encre",
  },
  {
    icon: Package,
    title: "Retrait ou coursier",
    text: "Récupérez vos articles en boutique, ou recevez-les par notre coursier partenaire.",
    tone: "bg-vert text-encre",
  },
];

export function HowToOrder() {
  return (
    <section id="commander" className="scroll-mt-20 bg-white px-4 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto max-w-6xl">
        <div className="max-w-2xl">
          <Eyebrow tone="text-ciel-fonce">Comment commander</Eyebrow>
          <h2 className="mt-3 font-titre text-4xl font-bold leading-[1.05] text-encre sm:text-5xl">Quatre étapes, sans surprise</h2>
          <p className="mt-4 text-lg text-gris">
            Le paiement se fait hors du site, par mobile money : aucune carte bancaire, aucun abonnement.
          </p>
        </div>
        <ol className="relative mt-14 grid grid-cols-1 gap-10 md:grid-cols-4 md:gap-6">
          <span className="absolute left-7 right-7 top-7 hidden border-t-2 border-dashed border-ligne md:block" aria-hidden />
          {STEPS.map(({ icon: Icon, title, text, tone }, i) => (
            <li key={title} className="relative">
              <span className={`relative grid size-14 place-items-center rounded-2xl shadow-md shadow-black/5 ${tone}`}>
                <Icon className="size-7" aria-hidden />
                <span className="absolute -right-2 -top-2 grid size-6 place-items-center rounded-full bg-encre font-titre text-xs font-bold text-white">
                  {i + 1}
                </span>
              </span>
              <h3 className="mt-5 font-titre text-xl font-semibold text-encre">{title}</h3>
              <p className="mt-2 text-gris">{text}</p>
            </li>
          ))}
        </ol>
        <p className="mt-12 rounded-2xl bg-creme px-5 py-4 text-sm text-gris">
          <b className="text-encre">Bon à savoir :</b> les articles sont souvent uniques ; ils ne sont ni repris ni remboursés.
          Une question sur une taille ? Demandez-nous avant de payer.
        </p>
      </div>
    </section>
  );
}

// --- Le mannequin 360° -------------------------------------------------------------------------------

export function Spin360() {
  return (
    <section aria-labelledby="titre-360" className="overflow-hidden bg-[linear-gradient(160deg,#e4f5ff_0%,#fde7f4_100%)] px-4 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 md:grid-cols-2">
        <div className="relative mx-auto w-full max-w-sm">
          <div className="absolute inset-x-6 bottom-6 top-10 rounded-full bg-white/60 blur-2xl" aria-hidden />
          <svg viewBox="0 0 320 360" className="absolute inset-0 size-full" aria-hidden>
            <ellipse cx="160" cy="250" rx="140" ry="34" fill="none" stroke="#0a5f8f" strokeOpacity="0.25" strokeWidth="2" strokeDasharray="6 8" />
          </svg>
          <Mannequin360 className="relative w-full" />
          <svg viewBox="0 0 320 360" className="pointer-events-none absolute inset-0 size-full" aria-hidden>
            <path id="orbite-360" d="M20 250a140 34 0 1 0 280 0a140 34 0 1 0 -280 0" fill="none" />
            <circle r="9" fill="#fddf60" stroke="#7a5c00" strokeWidth="2">
              <animateMotion dur="5s" repeatCount="indefinite" rotate="auto">
                <mpath href="#orbite-360" />
              </animateMotion>
            </circle>
          </svg>
          <span className="absolute right-2 top-6 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 font-titre text-lg font-bold text-ciel-fonce shadow-md">
            <RotateCw className="size-5" aria-hidden />
            360°
          </span>
        </div>
        <div>
          <Eyebrow tone="text-ciel-fonce">Sous tous les angles</Eyebrow>
          <h2 id="titre-360" className="mt-3 font-titre text-4xl font-bold leading-[1.05] text-encre sm:text-5xl">
            Le mannequin tourne, vous voyez tout
          </h2>
          <p className="mt-4 text-lg text-gris">
            Touchez un article du catalogue : il s&apos;affiche sur un mannequin enfant, posé sur son podium, qui fait un tour
            complet sur lui-même. Faites-le pivoter du doigt : le dos, les côtés, les finitions, comme si vous l&apos;aviez entre
            les mains.
          </p>
          <ul className="mt-6 space-y-3 text-encre">
            {["L'article porté par le mannequin, à 360°", "Photo, détails et description", "Taille, âge et mesures, puis « Ajouter au panier »"].map((t) => (
              <li key={t} className="flex items-center gap-3 font-semibold">
                <span className="grid size-7 place-items-center rounded-full bg-white text-vert-fonce shadow-sm">
                  <BadgeCheck className="size-4" aria-hidden />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

// --- La boutique ---------------------------------------------------------------------------------------

/** Adresse et numéro de la boutique : réglés par le super admin dans le back-office. À placer sous <Suspense>. */
export async function VisitShop() {
  const { phone, phoneDisplay, address } = await getShopInfo();

  return (
    <section id="boutique" className="scroll-mt-20 bg-creme px-4 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 md:grid-cols-[1.1fr_1fr]">
        {/* Cadrage sur la vitrine : zone de 430 × 344 px de l'image (x 355 → 785, y 226 → 570). */}
        <div className="relative aspect-5/4 overflow-hidden rounded-4xl shadow-2xl shadow-black/10 ring-1 ring-ligne">
          <Image
            src={facade}
            alt="La vitrine de la boutique Lapoopyy Store et ses mannequins enfants"
            sizes="1280px"
            className="absolute -left-[82.6%] -top-[65.7%] h-auto w-[297.7%] max-w-none"
          />
          <span className="absolute bottom-4 left-4 inline-flex items-center gap-2 rounded-full bg-white/90 px-4 py-2 text-sm font-extrabold text-encre backdrop-blur">
            <Store className="size-4" aria-hidden />
            La boutique Lapoopyy Store
          </span>
        </div>
        <div>
          <Eyebrow tone="text-vert-fonce">Nous rendre visite</Eyebrow>
          <h2 className="mt-3 font-titre text-4xl font-bold leading-[1.05] text-encre sm:text-5xl">La boutique vous attend</h2>
          <p className="mt-4 text-lg text-gris">
            Retirez vos commandes sur place, ou venez voir les nouveautés en boutique.
          </p>
          <dl className="mt-6 space-y-3">
            {address && (
              <div className="flex gap-3 rounded-2xl bg-white p-4 ring-1 ring-ligne">
                <dt className="sr-only">Adresse</dt>
                <MapPin className="mt-0.5 size-5 shrink-0 text-vert-fonce" aria-hidden />
                <dd className="font-semibold text-encre">{address}</dd>
              </div>
            )}
            <div className="flex gap-3 rounded-2xl bg-white p-4 ring-1 ring-ligne">
              <dt className="sr-only">Livraison</dt>
              <Truck className="mt-0.5 size-5 shrink-0 text-vert-fonce" aria-hidden />
              <dd className="font-semibold text-encre">Retrait en boutique, ou livraison par coursier partenaire</dd>
            </div>
          </dl>
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href={whatsappLink(phone, "Bonjour Lapoopyy Store !")}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-vert-fonce px-6 py-3.5 font-extrabold text-white shadow-md transition hover:brightness-110"
            >
              <MessageCircle className="size-5" aria-hidden />
              Écrire sur WhatsApp
            </a>
            <a
              href={`tel:${phone}`}
              className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 font-extrabold text-encre ring-1 ring-ligne transition hover:ring-ciel"
            >
              <Phone className="size-5 text-ciel-fonce" aria-hidden />
              {phoneDisplay}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

export function VisitShopSkeleton() {
  return <div id="boutique" className="h-[36rem] bg-creme" aria-hidden />;
}

// --- Appel final -----------------------------------------------------------------------------------------

export function FinalCta({ accountCta }: { accountCta: ReactNode }) {
  return (
    <section className="bg-white px-4 py-20 sm:px-8">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2.5rem] bg-encre px-6 py-14 text-center sm:px-12">
        <span className="absolute -left-14 -top-14 size-28 rounded-full bg-jaune/90 sm:-left-10 sm:-top-10 sm:size-40" aria-hidden />
        <span className="absolute -bottom-14 left-1/4 size-24 rounded-full bg-ciel/80 sm:-bottom-12 sm:size-32" aria-hidden />
        <span className="absolute -right-12 -top-6 size-20 rounded-full bg-rose/85 sm:-right-8 sm:top-6 sm:size-28" aria-hidden />
        <span className="absolute -bottom-10 -right-4 size-16 rounded-full bg-vert/90 sm:-bottom-8 sm:right-10 sm:size-20" aria-hidden />
        <div className="relative">
          <h2 className="mx-auto max-w-2xl font-titre text-4xl font-bold leading-tight text-white sm:text-5xl">
            Prêt à habiller les petits ?
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-white/80">
            Un compte suffit pour garder votre panier, payer et suivre vos commandes.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {accountCta}
            <Link
              href="/catalogue"
              className="inline-flex items-center rounded-full bg-white/10 px-6 py-3.5 font-extrabold text-white ring-1 ring-white/30 transition hover:bg-white/20"
            >
              Voir le catalogue
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
