import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Phone, ShoppingBag } from "lucide-react";
import { hasKnownAccount } from "@/lib/auth/known-account";
import { getCurrentUser, isAdminRole } from "@/lib/auth/session";
import { getShopInfo } from "@/lib/shop";
import { createClient } from "@/lib/supabase/server";
import logo from "../../public/logo-lapoopyy.png";
import { MobileMenu } from "./mobile-menu";
import { SiteNavLinks } from "./site-nav-links";

export const SITE_LINKS = [
  { href: "/", label: "Accueil" },
  { href: "/catalogue", label: "Catalogue" },
  { href: "/a-propos", label: "À propos" },
];

const accountClass =
  "inline-flex items-center whitespace-nowrap rounded-full bg-jaune px-3.5 py-2.5 text-sm font-extrabold text-encre shadow-sm shadow-jaune/50 transition hover:brightness-95 sm:px-5";

/**
 * Barre de navigation du site : Accueil, Catalogue, À propos, le bouton de compte puis le numéro de la boutique
 * (et le panier pour un client connecté).
 * `overlay` : posée sur l'image d'accueil (fixe) ; sinon collée en haut de page.
 * Le compte et le numéro se chargent à part, sans bloquer la barre.
 */
export function SiteHeader({ overlay = false }: { overlay?: boolean }) {
  return (
    <header
      className={`${overlay ? "fixed" : "sticky"} inset-x-0 top-0 z-40 border-b border-white/40 bg-white/85 shadow-[0_1px_0_rgba(0,0,0,0.03)] backdrop-blur-md`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:h-[4.5rem] sm:px-8">
        <Link href="/" className="flex shrink-0 items-center" aria-label="Lapoopyy Store, accueil">
          <Image src={logo} alt="" className="h-11 w-auto sm:h-[3.25rem]" priority />
        </Link>

        <nav aria-label="Navigation principale" className="hidden items-center gap-1 md:flex">
          <SiteNavLinks links={SITE_LINKS} />
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <Suspense fallback={null}>
            <CartLink />
          </Suspense>
          <Suspense fallback={<span className={`${accountClass} invisible`}>Créer un compte</span>}>
            <AccountLink />
          </Suspense>
          <Suspense fallback={<span className="block size-11 rounded-full lg:w-52" aria-hidden />}>
            <PhoneLink />
          </Suspense>
          <MobileMenu
            links={SITE_LINKS}
            phone={
              <Suspense fallback={null}>
                <PhoneLink wide />
              </Suspense>
            }
          />
        </div>
      </div>
    </header>
  );
}

/**
 * Bouton de compte :
 * - visiteur : « Connexion » si un compte a déjà servi sur cet appareil, sinon « Créer un compte » ;
 * - client : « Mon compte » ;
 * - équipe : « Back-office » (elle n'a pas d'espace client).
 * À placer sous <Suspense>.
 */
export async function AccountLink({ className = accountClass }: { className?: string }) {
  const user = await getCurrentUser();
  let href: string;
  let label: string;
  if (user) {
    [href, label] = isAdminRole(user.role) ? ["/admin", "Back-office"] : ["/compte", "Mon compte"];
  } else {
    [href, label] = (await hasKnownAccount()) ? ["/connexion", "Connexion"] : ["/inscription", "Créer un compte"];
  }
  return (
    <Link href={href} className={className}>
      {label}
    </Link>
  );
}

/** Le panier d'un client connecté, avec le nombre d'articles. À placer sous <Suspense>. */
async function CartLink() {
  const user = await getCurrentUser();
  if (!user || isAdminRole(user.role)) return null;
  const supabase = await createClient();
  const { count } = await supabase.from("cart_items").select("variant_id", { count: "exact", head: true }).eq("user_id", user.id);
  const n = count ?? 0;
  return (
    <Link
      href="/panier"
      className="relative grid size-11 shrink-0 place-items-center rounded-full bg-white text-encre ring-1 ring-ligne transition hover:ring-jaune"
      aria-label={n > 0 ? `Mon panier : ${n} article${n > 1 ? "s" : ""}` : "Mon panier"}
    >
      <ShoppingBag className="size-5" aria-hidden />
      {n > 0 && (
        <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-rose px-1 text-xs font-extrabold text-white ring-2 ring-white">
          {n}
        </span>
      )}
    </Link>
  );
}

/**
 * Le numéro de la boutique avec l'icône de téléphone (sans le mot « contact ») : un appui lance l'appel.
 * Dans la barre : icône seule sur petit écran, numéro entier sur grand écran. `wide` : toujours entier (menu mobile).
 */
async function PhoneLink({ wide = false }: { wide?: boolean }) {
  const { phone, phoneDisplay } = await getShopInfo();
  return (
    <a
      href={`tel:${phone}`}
      className={`items-center gap-2 rounded-full bg-white font-extrabold text-encre ring-1 ring-ligne transition hover:ring-ciel ${
        wide ? "flex py-2 pl-2 pr-4" : "inline-flex size-11 justify-center lg:size-auto lg:py-1.5 lg:pl-1.5 lg:pr-4"
      }`}
      aria-label={`Appeler la boutique : ${phoneDisplay}`}
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ciel text-white">
        <Phone className="size-4" aria-hidden />
      </span>
      <span className={`whitespace-nowrap text-sm tabular-nums ${wide ? "" : "hidden lg:inline"}`}>{phoneDisplay}</span>
    </a>
  );
}
