import { cacheLife } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { Phone } from "lucide-react";
import { StoreWordmark } from "@/components/lapoopyy-wordmark";
import { SocialButton, socialLinks } from "@/components/social-links";
import { whatsappLink } from "@/lib/format";
import { getShopInfo } from "@/lib/shop";

const LINKS = [
  { href: "/", label: "Accueil" },
  { href: "/catalogue", label: "Nos produits" },
  { href: "/a-propos", label: "À propos" },
  { href: "/contact", label: "Contact" },
];

/** L'année en cours, mise en cache et relue chaque jour : le pied de page passe tout seul à la nouvelle année. */
async function currentYear() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

async function Copyright() {
  return <>© {await currentYear()} Lapoopyy Store. Tous droits réservés.</>;
}

/** Pied de page (maquette) : le nom de la boutique, les liens, WhatsApp, les réseaux, le liseré aux quatre couleurs. */
export function SiteFooter() {
  return (
    <footer>
      <div className="bg-marine text-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-7 px-4 py-9 sm:px-8 lg:flex-row lg:gap-0 lg:py-7">
          <Link href="/" className="shrink-0 rounded-xl text-[17px]" aria-label="Lapoopyy Store, accueil">
            <StoreWordmark light />
          </Link>
          <nav aria-label="Pied de page" className="lg:ml-6 lg:border-l lg:border-white/25 lg:pl-4 xl:ml-10 xl:pl-8">
            <ul className="flex flex-wrap items-center justify-center gap-y-2 text-sm font-semibold sm:text-[15px] lg:flex-nowrap">
              {LINKS.map((l, i) => (
                <li key={l.href} className={i > 0 ? "border-l border-white/25" : ""}>
                  <Link href={l.href} className="whitespace-nowrap px-2.5 py-1 text-white/90 transition hover:text-jaune-vif sm:px-4 lg:px-2.5 xl:px-4">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <Suspense fallback={<span className="h-10 w-56 lg:ml-auto" aria-hidden />}>
            <WhatsAppLink />
          </Suspense>
          <Suspense fallback={null}>
            <Socials />
          </Suspense>
        </div>
      </div>
      <div className="flex h-1.5" aria-hidden>
        <span className="flex-1 bg-jaune-vif" />
        <span className="flex-1 bg-ciel-vif" />
        <span className="flex-1 bg-rose-vif" />
        <span className="flex-1 bg-vert-vif" />
      </div>
      <p className="bg-white px-4 py-4 text-center text-sm text-marine/80"><Copyright /></p>
    </footer>
  );
}

/** Les réseaux de la boutique (paramètres) ; rien si aucun n'est renseigné. */
async function Socials() {
  const links = socialLinks((await getShopInfo()).socials);
  if (links.length === 0) return null;
  return (
    <ul className="flex items-center gap-2.5 lg:ml-4 xl:ml-6" aria-label="Nos réseaux">
      {links.map((s) => (
        <li key={s.name}>
          <SocialButton social={s} className="size-10" />
        </li>
      ))}
    </ul>
  );
}

/** Le numéro WhatsApp de la boutique (paramètres). À placer sous <Suspense>. */
async function WhatsAppLink() {
  const { phone, phoneDisplay } = await getShopInfo();
  return (
    <a
      href={whatsappLink(phone, "Bonjour Lapoopyy Store !")}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-3 whitespace-nowrap font-bold tabular-nums text-white transition hover:text-jaune-vif lg:ml-auto lg:border-l lg:border-white/25 lg:pl-5 xl:pl-8"
      aria-label={`Écrire sur WhatsApp : ${phoneDisplay}`}
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#25d366] text-white">
        <Phone className="size-5 fill-white" aria-hidden />
      </span>
      {phoneDisplay}
    </a>
  );
}
