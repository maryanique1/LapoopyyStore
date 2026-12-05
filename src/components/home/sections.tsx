import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { BadgeCheck, Hand, MessageCircle, Package, RotateCw, Smartphone, Sparkles, Store, Truck, Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { MOBILE_MONEY_OPERATORS, whatsappLink } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import facade from "../../../public/boutique/facade-jour.webp";
import { BodyOnHanger, DressOnHanger, Mannequin360, Shoes, TeeOnHanger } from "./illustrations";

function Eyebrow({ children, tone = "text-rose-fonce" }: { children: ReactNode; tone?: string }) {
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

// --- Les portants --------------------------------------------------------------------------------------

const PORTANTS = [
  { name: "Bébé", ages: "0 – 24 mois", card: "bg-jaune-pale", ring: "ring-jaune/50", Art: BodyOnHanger, fill: "#fddf60", stroke: "#7a5c00" },
  { name: "Filles", ages: "2 – 12 ans", card: "bg-rose-pale", ring: "ring-rose/40", Art: DressOnHanger, fill: "#f273cb", stroke: "#a3156f" },
  { name: "Garçons", ages: "2 – 12 ans", card: "bg-ciel-pale", ring: "ring-ciel/40", Art: TeeOnHanger, fill: "#3eb8fd", stroke: "#0a5f8f" },
  { name: "Chaussures", ages: "et accessoires", card: "bg-vert-pale", ring: "ring-vert/50", Art: Shoes, fill: "#9bd189", stroke: "#3b6b2a" },
];

export function Portants({ accountCta }: { accountCta: ReactNode }) {
  return (
    <section id="portants" className="scroll-mt-20 bg-creme px-4 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <Eyebrow>Le catalogue</Eyebrow>
            <h2 className="mt-3 max-w-xl font-titre text-4xl font-bold leading-[1.05] text-encre sm:text-5xl">
              Choisissez votre portant
            </h2>
          </div>
          <p className="max-w-md text-lg text-gris">
            Environ 490 pièces importées, rangées comme dans la boutique. Chacune a sa photo sur cintre et sa vue à 360° sur
            le mannequin.
          </p>
        </div>

        <ul className="mt-10 grid grid-cols-2 gap-3 sm:mt-12 sm:gap-4 lg:grid-cols-4">
          {PORTANTS.map(({ name, ages, card, ring, Art, fill, stroke }) => (
            <li
              key={name}
              className={`group relative flex flex-col overflow-hidden rounded-[1.75rem] ${card} p-4 ring-1 sm:rounded-4xl sm:p-6 ${ring} transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-black/5`}
            >
              {/* tringle du portant */}
              <span className="absolute inset-x-0 top-5 h-1.5 bg-white/80 sm:top-7" aria-hidden />
              <Art
                fill={fill}
                stroke={stroke}
                className="relative mx-auto -mt-1 h-28 w-auto origin-top transition duration-500 group-hover:-rotate-4 sm:h-44"
              />
              <p className="mt-3 font-titre text-2xl font-bold text-encre sm:mt-4 sm:text-3xl">{name}</p>
              <p className="mt-0.5 text-sm font-semibold text-gris sm:mt-1 sm:text-base">{ages}</p>
            </li>
          ))}
        </ul>

        <div className="mt-10 flex flex-col items-start gap-4 rounded-4xl bg-white p-6 ring-1 ring-ligne sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <p className="font-titre text-2xl font-semibold text-encre">Les portants se remplissent</p>
            <p className="mt-1 text-gris">Créez votre compte maintenant : vous serez prêt le jour où les pièces arrivent en ligne.</p>
          </div>
          {accountCta}
        </div>
      </div>
    </section>
  );
}

// --- Comment commander ---------------------------------------------------------------------------------

const STEPS = [
  {
    icon: Hand,
    title: "Décrochez une pièce",
    text: "Regardez-la sur cintre et faites tourner le mannequin. Ajoutez-la à votre panier.",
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
    text: "L'équipe valide votre paiement et met vos pièces de côté. Vous suivez tout dans votre espace.",
    tone: "bg-rose text-encre",
  },
  {
    icon: Package,
    title: "Retrait ou coursier",
    text: "Récupérez vos pièces en boutique, ou recevez-les par notre coursier partenaire.",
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
          <b className="text-encre">Bon à savoir :</b> les pièces sont souvent uniques, elles ne sont ni reprises ni remboursées.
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
            Dans le catalogue, chaque pièce est portée par un mannequin enfant qui fait un tour complet sur lui-même. Faites-le
            pivoter du doigt : le dos, les côtés, les finitions, comme si vous l&apos;aviez entre les mains.
          </p>
          <ul className="mt-6 space-y-3 text-encre">
            {["Photo sur cintre, nette et détourée", "Rotation à 360° sur le mannequin", "Taille, âge et mesures pour chaque exemplaire"].map((t) => (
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

/** Adresse et WhatsApp de la boutique : réglés par le super admin dans le back-office. À placer sous <Suspense>. */
export async function VisitShop() {
  const supabase = await createClient();
  const { data } = await supabase.from("settings").select("key, value").in("key", ["whatsapp_number", "shop_address"]);
  const get = (k: string) => {
    const v = data?.find((r) => r.key === k)?.value;
    return typeof v === "string" ? v : "";
  };
  const whatsapp = get("whatsapp_number");
  const address = get("shop_address");

  return (
    <section id="boutique" className="scroll-mt-20 bg-creme px-4 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 md:grid-cols-[1.1fr_1fr]">
        {/* Cadrage sur la vitrine : zone de 500 × 400 px de l'image (x 300 → 800, y 300 → 700). */}
        <div className="relative aspect-5/4 overflow-hidden rounded-4xl shadow-2xl shadow-black/10 ring-1 ring-ligne">
          <Image
            src={facade}
            alt="La vitrine de la boutique Lapoopyy Store et ses mannequins enfants"
            sizes="1280px"
            className="absolute -left-[60%] -top-[75%] h-auto w-[256%] max-w-none"
          />
          <span className="absolute bottom-4 left-4 inline-flex items-center gap-2 rounded-full bg-white/90 px-4 py-2 text-sm font-extrabold text-encre backdrop-blur">
            <Store className="size-4" aria-hidden />
            La boutique Lapoopyy
          </span>
        </div>
        <div>
          <Eyebrow tone="text-vert-fonce">Nous rendre visite</Eyebrow>
          <h2 className="mt-3 font-titre text-4xl font-bold leading-[1.05] text-encre sm:text-5xl">La boutique vous attend</h2>
          <p className="mt-4 text-lg text-gris">
            Retirez vos commandes sur place, ou venez découvrir les nouveautés directement sur les portants.
          </p>
          <dl className="mt-6 space-y-3">
            {address && (
              <div className="flex gap-3 rounded-2xl bg-white p-4 ring-1 ring-ligne">
                <dt className="sr-only">Adresse</dt>
                <Store className="mt-0.5 size-5 shrink-0 text-vert-fonce" aria-hidden />
                <dd className="font-semibold text-encre">{address}</dd>
              </div>
            )}
            <div className="flex gap-3 rounded-2xl bg-white p-4 ring-1 ring-ligne">
              <dt className="sr-only">Livraison</dt>
              <Truck className="mt-0.5 size-5 shrink-0 text-vert-fonce" aria-hidden />
              <dd className="font-semibold text-encre">Retrait en boutique, ou livraison par coursier partenaire</dd>
            </div>
          </dl>
          {whatsapp && (
            <a
              href={whatsappLink(whatsapp, "Bonjour Lapoopyy Store !")}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-vert-fonce px-6 py-3.5 font-extrabold text-white shadow-md transition hover:brightness-110"
            >
              <MessageCircle className="size-5" aria-hidden />
              WhatsApp {formatPhone(whatsapp)}
            </a>
          )}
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
              href="#portants"
              className="inline-flex items-center rounded-full bg-white/10 px-6 py-3.5 font-extrabold text-white ring-1 ring-white/30 transition hover:bg-white/20"
            >
              Voir les portants
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
