import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { Suspense } from "react";
import { Clock, MapPin, Truck, Wallet } from "lucide-react";
import { ContactForm } from "@/components/contact/contact-form";
import { LapoopyyWordmark, StoreWordmark } from "@/components/lapoopyy-wordmark";
import { ScreenHero } from "@/components/screen-hero";
import { SOCIAL_LINKS, SocialButton, WhatsAppIcon } from "@/components/social-links";
import { whatsappLink } from "@/lib/format";
import { getPaymentOperators, operatorsText } from "@/lib/payment-operators";
import { getShopInfo } from "@/lib/shop";
import hero from "../../../../public/accueil/hero-a-propos.webp";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Contactez Lapoopyy Store sur WhatsApp ou par téléphone, écrivez-nous un message, ou passez à la boutique à Fidjrossè, Cotonou.",
};

/** Page « Contact » (maquette) : bandeau, coordonnées, message WhatsApp, réseaux. */
export default function ContactPage() {
  return (
    <>
      <ScreenHero
        image={hero}
        bg="bg-[#fce1ee]"
        label="Contactez Lapoopyy Store"
        focus="object-[93%_50%]"
        decor={<HeroDecor />}
      >
        <h1 className="font-titre text-[2.4rem] font-bold leading-[1.02] text-marine sm:text-5xl lg:text-[3.6rem]">
          <span className="relative inline-block">
            Contactez
            <svg
              viewBox="0 0 40 40"
              className="absolute -right-11 -top-4 size-9 text-jaune-vif sm:-right-12 sm:size-11"
              fill="none"
              stroke="currentColor"
              strokeWidth={4.5}
              strokeLinecap="round"
              aria-hidden
            >
              <path d="M9 19 6 6M17 22l9-12M21 31l13-5" />
            </svg>
          </span>
          <span className="block">
            <LapoopyyWordmark /> Store
          </span>
        </h1>
        <p className="mt-5 max-w-md text-lg font-semibold leading-snug text-marine/80">
          Une question, un conseil ou une demande spécifique&nbsp;? Notre équipe est à votre écoute&nbsp;!
        </p>
        <Link
          href="#message"
          className="mt-7 inline-flex items-center rounded-full bg-rose-vif px-7 py-3.5 font-extrabold text-white shadow-lg shadow-rose-vif/25 transition hover:brightness-105"
        >
          Écrire un message
        </Link>
      </ScreenHero>

      <section id="message" aria-label="Nous contacter" className="scroll-mt-20 bg-white px-4 py-14 sm:px-8 sm:py-20">
        <Suspense fallback={<div className="mx-auto min-h-[60rem] max-w-7xl xl:min-h-[34rem]" aria-hidden />}>
          <ContactBlock />
        </Suspense>
      </section>
    </>
  );
}

/** La bulle rose et les ronds de la maquette, sur grand écran. */
function HeroDecor() {
  return (
    <>
      <span className="absolute -bottom-20 -left-20 hidden size-44 rounded-full bg-ciel-vif lg:block" aria-hidden />
      <svg
        viewBox="0 0 124 100"
        className="absolute right-[8%] top-[6%] hidden w-[7vw] max-w-32 text-rose-vif lg:block"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        aria-hidden
      >
        <path d="M58 8c27 0 46 16 46 37S85 82 58 82c-7 0-13-1-19-3L18 90l6-17C16 66 12 56 12 45 12 24 31 8 58 8Z" strokeWidth={7} strokeLinejoin="round" />
        <g fill="currentColor" stroke="none">
          <circle cx="40" cy="45" r="6" />
          <circle cx="58" cy="45" r="6" />
          <circle cx="76" cy="45" r="6" />
        </g>
        <path d="M108 70l10 5M101 82l7 9M112 58h10" strokeWidth={6} />
      </svg>
    </>
  );
}

// --- Coordonnées, message et réseaux ------------------------------------------------------------------------

/** Horaires de la boutique (donnés par la boutique). */
const OPENING_HOURS = [
  { days: "Lun – Sam", hours: "9h00 – 21h00" },
  { days: "Dim", hours: "fermé" },
];

/** Le numéro et l'adresse sont ceux des « Paramètres boutique ». À placer sous <Suspense>. */
async function ContactBlock() {
  const { phone, phoneDisplay, address } = await getShopInfo();

  return (
    <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 lg:grid-cols-[20rem_1fr] lg:gap-10 xl:grid-cols-[20rem_1fr_15rem]">
      <dl className="grid grid-cols-1 content-start gap-7 sm:grid-cols-2 lg:grid-cols-1 lg:border-r lg:border-rose-vif/30 lg:pr-8 lg:pt-2">
        <Detail icon={<MapPin />} tone="bg-[linear-gradient(135deg,#ff5aa5_0%,#e0177f_100%)]" title="Notre adresse">
          {address || "Fidjrossè, Cotonou, Bénin"}
        </Detail>
        <Detail icon={<WhatsAppIcon />} tone="bg-[#25d366]" title="Téléphone / WhatsApp">
          <a href={`tel:${phone}`} className="whitespace-nowrap tabular-nums transition hover:text-rose-vif">
            {phoneDisplay}
          </a>
          <a
            href={whatsappLink(phone, "Bonjour Lapoopyy Store !")}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-0.5 block text-[15px] font-bold text-[#1faa53] transition hover:text-vert-fonce"
          >
            Écrire sur WhatsApp
          </a>
        </Detail>
        <Detail icon={<Clock />} tone="bg-[linear-gradient(135deg,#b25cf7_0%,#7e22ce_100%)]" title="Horaires d'ouverture">
          {OPENING_HOURS.map(({ days, hours }) => (
            <span key={days} className="block">
              {days}&nbsp;: {hours}
            </span>
          ))}
        </Detail>
        <Detail icon={<Truck />} tone="bg-[linear-gradient(135deg,#4cc0ff_0%,#1584e0_100%)]" title="Retrait et livraison">
          En boutique, ou par un coursier partenaire, payé à la réception
        </Detail>
        <Detail icon={<Wallet />} tone="bg-[linear-gradient(135deg,#ffbe3b_0%,#f08a00_100%)]" title="Paiement">
          Mobile Money : {operatorsText(await getPaymentOperators())}
        </Detail>
      </dl>

      <div>
        <h2 className="mb-6 font-titre text-[2rem] font-bold leading-tight text-marine sm:text-4xl">
          Envoyez-nous <span className="whitespace-nowrap text-rose-vif">un message</span>
        </h2>
        <ContactForm phone={phone} />
      </div>

      <FollowUs phone={phone} />
    </div>
  );
}

function Detail({ icon, tone, title, children }: { icon: ReactNode; tone: string; title: string; children: ReactNode }) {
  return (
    <div className="flex gap-4">
      <span className={`grid size-14 shrink-0 place-items-center rounded-2xl text-white shadow-md shadow-black/10 [&>svg]:size-7 ${tone}`} aria-hidden>
        {icon}
      </span>
      <div className="min-w-0 pt-0.5">
        <dt className="font-titre text-xl font-bold leading-tight text-marine">{title}</dt>
        <dd className="mt-1 text-[17px] leading-snug text-marine/85">{children}</dd>
      </div>
    </div>
  );
}

/** « Suivez-nous » : les réseaux de la boutique et WhatsApp. */
function FollowUs({ phone }: { phone: string }) {
  return (
    <aside
      aria-labelledby="titre-suivez"
      className="relative isolate overflow-hidden rounded-[1.75rem] bg-[linear-gradient(180deg,#fff8de_0%,#fdefc2_100%)] px-5 pt-8 text-center sm:grid sm:grid-cols-[1fr_12rem] sm:items-center sm:gap-6 sm:px-9 sm:pt-0 sm:text-left lg:col-span-2 xl:col-span-1 xl:block xl:px-5 xl:pt-8 xl:text-center"
    >
      <div className="mx-auto max-w-md sm:mx-0 sm:py-9 xl:mx-auto xl:py-0">
        <h2 id="titre-suivez" className="font-titre text-3xl font-bold text-marine">
          Suivez-nous
        </h2>
        <p className="mt-3 text-[17px] leading-snug text-marine/85">Restez informé de nos nouveautés, promotions et offres exclusives&nbsp;!</p>
        <ul className="mt-5 flex flex-wrap justify-center gap-2 sm:justify-start xl:justify-center">
          {SOCIAL_LINKS.map((s) => (
            <li key={s.name}>
              <SocialButton social={s} />
            </li>
          ))}
          <li>
            <SocialButton social={{ name: "WhatsApp", href: whatsappLink(phone, "Bonjour Lapoopyy Store !"), bg: "bg-[#25d366]", Icon: WhatsAppIcon }} />
          </li>
        </ul>
      </div>

      <ShoppingBagArt />

      <span className="absolute -bottom-16 -left-14 -z-10 size-40 rounded-full bg-jaune-vif sm:hidden xl:block" aria-hidden />
      <span className="absolute -bottom-14 left-[42%] -z-10 size-24 rounded-full bg-vert-vif sm:left-[62%] xl:left-[42%]" aria-hidden />
      <span className="absolute -bottom-12 -right-12 -z-10 size-32 rounded-full bg-rose-vif" aria-hidden />
    </aside>
  );
}

/** Le sac de la boutique, au nom de Lapoopyy Store. */
function ShoppingBagArt() {
  return (
    <div className="relative mx-auto mt-7 h-52 w-44 sm:mt-0 xl:mt-7" aria-hidden>
      <div className="absolute inset-x-3 bottom-6 top-0 -rotate-6">
        <svg viewBox="0 0 100 60" className="absolute left-[18%] top-0 w-[64%]" fill="none">
          <path d="M14 62V34a36 30 0 0 1 72 0v28" stroke="#ff2d8f" strokeWidth={8} strokeLinecap="round" />
        </svg>
        <div className="absolute inset-x-0 bottom-0 top-11 grid place-items-center rounded-b-2xl rounded-t-md bg-[linear-gradient(100deg,#fff_0%,#fff_70%,#eceef5_100%)] shadow-xl shadow-marine/15">
          <StoreWordmark className="text-[15px]" />
        </div>
      </div>
      <svg viewBox="0 0 30 30" className="absolute -right-3 top-3 size-9 text-rose-vif" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round">
        <path d="M8 4l2 8M19 6l-5 7M27 16l-9 2" />
      </svg>
    </div>
  );
}
