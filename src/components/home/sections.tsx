import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import {
  BadgeCheck,
  Crown,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Store,
  Truck,
  User,
  Wallet,
} from "lucide-react";
import { CATEGORY_ITEMS } from "@/components/category-visuals";
import { ProductCard } from "@/components/catalogue/product-card";
import { getCurrentUser, isAdminRole } from "@/lib/auth/session";
import { getCatalogue, stockOf } from "@/lib/catalogue-data";
import { MOBILE_MONEY_OPERATORS, whatsappLink } from "@/lib/format";
import { getShopInfo } from "@/lib/shop";
import telephone from "../../../public/accueil/cta-telephone.webp";
import facade from "../../../public/boutique/facade-jour.webp";
import { HowToOrderFilm } from "./how-to-order-film";
import { BodyOnHanger, DressOnHanger, Shoes, TeeOnHanger } from "./illustrations";

export function Eyebrow({ children, tone = "text-rose-fonce" }: { children: ReactNode; tone?: string }) {
  return <p className={`font-titre text-sm font-semibold uppercase tracking-[0.22em] ${tone}`}>{children}</p>;
}

function SectionTitle({ children, id }: { children: ReactNode; id: string }) {
  return (
    <h2 id={id} className="text-center font-titre text-3xl font-bold leading-tight text-marine sm:text-4xl">
      {children}
    </h2>
  );
}

// --- Catégories ------------------------------------------------------------------------------------------

/** « Découvrez nos catégories » : quatre tuiles pastel, chacune ouvre le catalogue filtré. */
export function CategoryTiles() {
  return (
    <section aria-labelledby="titre-categories" className="bg-white px-4 pb-12 pt-12 sm:px-8 sm:pb-14 sm:pt-14">
      <div className="mx-auto max-w-6xl">
        <SectionTitle id="titre-categories">
          Découvrez <span className="text-rose-vif">nos catégories</span>
        </SectionTitle>
        <ul className="mt-8 grid grid-cols-2 gap-3 sm:mt-10 sm:gap-5 lg:grid-cols-4">
          {CATEGORY_ITEMS.map(({ slug, label, ages, image, pill, icon: Icon }) => (
            <li key={slug}>
              <Link
                href={`/catalogue?categorie=${slug}`}
                className="group relative block aspect-[1.16] overflow-hidden rounded-3xl shadow-[0_2px_16px_rgba(17,37,70,0.06)] transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-black/10"
              >
                <Image
                  src={image}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 270px, 50vw"
                  className="object-cover object-top transition duration-500 group-hover:scale-105"
                />
                <span className={`absolute inset-x-2 bottom-2 flex items-center gap-2 rounded-full px-2.5 py-1.5 text-marine shadow-md shadow-black/10 sm:inset-x-3 sm:bottom-3 sm:gap-2.5 sm:px-3.5 sm:py-2 ${pill}`}>
                  <Icon className="hidden size-7 shrink-0 sm:block" aria-hidden />
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block font-titre text-[15px] font-bold sm:text-[17px]">{label}</span>
                    {ages && <span className="block text-xs font-semibold sm:text-sm">{ages}</span>}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// --- Nouveautés ------------------------------------------------------------------------------------------

/** Les quatre derniers articles disponibles. À placer sous <Suspense>. */
export async function NewArrivals() {
  const products = (await getCatalogue({ limit: 24 })).filter((p) => p.demo || stockOf(p) > 0).slice(0, 4);
  return (
    <section id="nouveautes" aria-labelledby="titre-nouveautes" className="scroll-mt-20 bg-white px-4 pb-12 sm:px-8 sm:pb-14">
      <div className="mx-auto max-w-6xl">
        <div className="flex items-end justify-between gap-4">
          <h2 id="titre-nouveautes" className="font-titre text-3xl font-bold leading-tight text-marine sm:text-4xl">
            Nouveautés
          </h2>
          <Link href="/catalogue" className="font-extrabold text-[#c81d70] hover:underline">
            Voir tout
          </Link>
        </div>

        {products.length > 0 ? (
          <ul className="mt-7 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {products.map((p, i) => (
              <li key={p.id}>
                <ProductCard product={p} priority={i < 2} compact />
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-7 rounded-3xl bg-creme px-6 py-10 text-center ring-1 ring-ligne">
            <div className="mx-auto flex max-w-md items-start justify-center gap-3 sm:gap-5" aria-hidden>
              <BodyOnHanger fill="#fddf60" stroke="#7a5c00" className="h-20 w-auto sm:h-24" />
              <DressOnHanger fill="#f273cb" stroke="#a3156f" className="h-20 w-auto sm:h-24" />
              <TeeOnHanger fill="#3eb8fd" stroke="#0a5f8f" className="h-20 w-auto sm:h-24" />
              <Shoes fill="#9bd189" stroke="#3b6b2a" className="mt-7 h-14 w-auto sm:h-16" />
            </div>
            <p className="mt-6 font-titre text-2xl font-bold text-marine">Les premiers articles arrivent</p>
            <p className="mx-auto mt-2 max-w-md text-gris">
              Chaque article aura sa photo, sa description et sa vue sur le mannequin. Revenez très vite !
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

export function NewArrivalsSkeleton() {
  return <div id="nouveautes" className="h-[30rem] bg-white" aria-hidden />;
}

// --- Comment commander ---------------------------------------------------------------------------------

const STEPS = [
  {
    icon: ShoppingCart,
    title: "Choisissez vos articles",
    text: "Parcourez nos produits et ajoutez vos coups de cœur au panier.",
    tile: "bg-[#fcddf0] text-[#dd1a7a]",
    badge: "bg-[#e0177f] text-white",
  },
  {
    icon: User,
    title: "Créez ou connectez votre compte",
    text: "Inscrivez-vous ou connectez-vous pour finaliser votre commande.",
    tile: "bg-[#dcf0fe] text-[#204697]",
    badge: "bg-[#0a78c8] text-white",
  },
  {
    icon: Wallet,
    title: "Effectuez le paiement",
    text: "Payez en toute sécurité via Mobile Money (MTN, Moov, Celtiis).",
    tile: "bg-[#e3f8e0] text-[#3f9f12]",
    badge: "bg-[#2b8219] text-white",
  },
  {
    icon: Package,
    title: "Recevez vos articles",
    text: "Retrait en boutique à Cotonou ou livraison rapide selon votre choix.",
    tile: "bg-[#fcf3ca] text-[#d99a00]",
    badge: "bg-jaune-vif text-marine",
  },
];

/**
 * « Comment commander ? » : un petit film muet de motion design (vertical sur téléphone, horizontal sur grand
 * écran), en bandeau pleine largeur. Le parcours en quatre étapes reste dans la page en texte : lu par les
 * lecteurs d'écran (le film leur est masqué) et affiché à la place du film si l'appareil demande moins d'animations.
 */
export function HowToOrder() {
  return (
    <section id="commander" aria-labelledby="titre-commander" className="relative z-10 scroll-mt-20 bg-white">
      <HowToOrderFilm steps={STEPS.map(({ title, text }) => ({ title, text }))}>
        <SectionTitle id="titre-commander">Comment commander ?</SectionTitle>
      </HowToOrderFilm>
      <div className="sr-only motion-reduce:not-sr-only">
        <div className="mx-auto max-w-6xl px-4 pb-12 sm:px-8 sm:pb-14">
          <ol className="mx-auto grid max-w-xl grid-cols-1 gap-8 lg:max-w-none lg:grid-cols-4 lg:gap-6">
            {STEPS.map(({ icon: Icon, title, text, tile, badge }, i) => (
              <li key={title} className="relative flex items-start gap-5 lg:flex-col lg:items-center lg:text-center">
                {i < STEPS.length - 1 && (
                  <span
                    aria-hidden
                    className="absolute -bottom-6 left-[27px] top-16 border-l-2 border-dashed border-marine/20 lg:bottom-auto lg:left-[calc(50%+3rem)] lg:top-9 lg:w-[calc(100%-4.5rem)] lg:border-l-0 lg:border-t-2"
                  />
                )}
                <span className={`relative grid size-14 shrink-0 place-items-center rounded-full lg:size-18 ${tile}`}>
                  <Icon className="size-7 lg:size-8" strokeWidth={1.75} aria-hidden />
                  <span
                    className={`absolute -right-1 -top-1 grid size-6 place-items-center rounded-full font-titre text-[13px] font-bold ring-[3px] ring-white lg:size-7 lg:text-sm ${badge}`}
                  >
                    {i + 1}
                  </span>
                </span>
                <div className="min-w-0 pt-1.5 lg:pt-0">
                  <h3 className="font-titre text-lg font-bold leading-tight text-marine lg:mt-5">{title}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-encre/80 lg:mx-auto lg:max-w-60">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

// --- Créez un compte -------------------------------------------------------------------------------------

const BANNER = {
  visiteur: {
    title: "Créez un compte",
    accent: "dès maintenant !",
    text: "Profitez d'une expérience d'achat simple et rapide et découvrez l'ensemble de nos produits.",
    cta: { href: "/inscription", label: "Créer un compte" },
  },
  client: {
    title: "Bon retour",
    accent: "parmi nous !",
    text: "Retrouvez votre panier et suivez vos commandes dans votre espace.",
    cta: { href: "/compte", label: "Mon espace" },
  },
  equipe: {
    title: "Espace",
    accent: "équipe",
    text: "Articles, commandes et stock se gèrent depuis le back-office.",
    cta: { href: "/admin", label: "Back-office" },
  },
};

/** Bannière violette « Créez un compte dès maintenant ! », avec le téléphone ; le texte s'adapte à la personne connectée. */
export function AccountBanner() {
  return (
    <section aria-label="Votre compte" className="bg-white px-4 pb-16 pt-8 sm:px-8 lg:pt-14">
      <div className="relative mx-auto max-w-6xl">
        <div className="relative overflow-hidden rounded-[2rem] bg-[linear-gradient(100deg,#6a22bb_0%,#8f18d4_48%,#551eb0_100%)] px-6 py-10 sm:px-10 lg:py-12 lg:pl-[20rem] lg:pr-36">
          <span className="absolute -right-12 -top-12 size-28 rounded-full bg-jaune-vif sm:size-40" aria-hidden />
          <span className="absolute -bottom-14 -left-14 size-28 rounded-full bg-vert-vif sm:size-36" aria-hidden />
          <Crown className="absolute right-14 top-1/2 hidden size-16 -translate-y-1/2 rotate-12 text-jaune-vif lg:block" strokeWidth={1.6} aria-hidden />
          <div className="relative">
            <Suspense fallback={<BannerCopy kind="visiteur" placeholder />}>
              <BannerCopyForViewer />
            </Suspense>
          </div>
        </div>
        <Image
          src={telephone}
          alt=""
          sizes="(min-width: 1024px) 260px, 1px"
          className="pointer-events-none absolute bottom-0 left-10 hidden h-[112%] w-auto drop-shadow-[0_18px_30px_rgba(20,0,60,0.35)] lg:block"
        />
        <svg viewBox="0 0 40 40" className="pointer-events-none absolute -top-2 left-[15.5rem] hidden size-10 text-jaune-vif lg:block" aria-hidden>
          <path d="M6 20 13 22M12 8l6 7M26 4l-1 9" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      </div>
    </section>
  );
}

async function BannerCopyForViewer() {
  const user = await getCurrentUser();
  return <BannerCopy kind={!user ? "visiteur" : isAdminRole(user.role) ? "equipe" : "client"} />;
}

function BannerCopy({ kind, placeholder = false }: { kind: keyof typeof BANNER; placeholder?: boolean }) {
  const b = BANNER[kind];
  return (
    <div className={placeholder ? "invisible" : undefined} inert={placeholder || undefined}>
      <h2 className="font-titre text-[2rem] font-bold leading-[1.08] text-white sm:text-[2.6rem]">
        {b.title}
        <span className="block text-jaune-vif">{b.accent}</span>
      </h2>
      <p className="mt-3 max-w-md text-white/90 sm:text-lg">{b.text}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href={b.cta.href}
          className="inline-flex items-center gap-2 rounded-full bg-jaune-vif px-6 py-3.5 font-extrabold text-marine shadow-lg shadow-black/15 transition hover:brightness-105"
        >
          {b.cta.label}
        </Link>
        <Link
          href="/catalogue"
          className="inline-flex items-center gap-2 rounded-full px-6 py-3.5 font-extrabold text-white ring-2 ring-white/90 transition hover:bg-white/10"
        >
          <ShoppingBag className="size-5" aria-hidden />
          Voir nos produits
        </Link>
      </div>
    </div>
  );
}

// --- Bandeau d'engagements (page À propos) ---------------------------------------------------------------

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

// --- La boutique (pages À propos et Contact) -------------------------------------------------------------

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
          <p className="mt-4 text-lg text-gris">Retirez vos commandes sur place, ou venez voir les nouveautés en boutique.</p>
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
