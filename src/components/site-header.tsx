import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { Phone, Search, ShoppingCart, User } from "lucide-react";
import { withVisuals } from "@/components/category-visuals";
import { StoreWordmark } from "@/components/lapoopyy-wordmark";
import { hasKnownAccount } from "@/lib/auth/known-account";
import { getCurrentUser, isAdminRole } from "@/lib/auth/session";
import { cartAlertLabel, getCartSummary } from "@/lib/cart-summary";
import { getCategories } from "@/lib/categories";
import { getShopInfo } from "@/lib/shop";
import { MobileMenu } from "./mobile-menu";
import { SiteNavLinks, type MenuCategory } from "./site-nav-links";

export const SITE_LINKS = [
  { href: "/", label: "Accueil" },
  { href: "/catalogue", label: "Nos produits" },
  { href: "/a-propos", label: "À propos" },
  { href: "/contact", label: "Contact" },
];

const iconButton =
  "relative grid size-11 shrink-0 place-items-center rounded-full text-marine transition hover:bg-jaune-pale focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ciel/30";

/**
 * Barre du site (maquette) : le nom de la boutique, Accueil, Nos produits (menu des catégories), À propos, Contact,
 * la recherche, le compte et le panier. Le compte et le panier se chargent à part, sans bloquer la barre.
 * Les catégories viennent de la base (en cache) : leur nom et leur ordre se règlent dans « Paramètres boutique ».
 */
export async function SiteHeader() {
  // Sans les icônes : elles ne passent pas au navigateur.
  const categories: MenuCategory[] = withVisuals(await getCategories()).map(({ slug, label, ages, image }) => ({ slug, label, ages, image }));
  return (
    <header className="sticky inset-x-0 top-0 z-40 border-b border-ligne/70 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:h-18 sm:px-8">
        <Link href="/" className="shrink-0 rounded-xl text-[14px] sm:text-[15px] lg:text-[17px]" aria-label="Lapoopyy Store, accueil">
          <StoreWordmark />
        </Link>

        <nav aria-label="Navigation principale" className="ml-3 hidden items-center text-sm md:flex lg:ml-5">
          <SiteNavLinks links={SITE_LINKS} categories={categories} />
        </nav>

        {/* Sur grand écran, la recherche prend toute la place entre les liens et les icônes : pas de vide au milieu. */}
        <div className="ml-auto flex items-center gap-0.5 sm:gap-1 lg:ml-6 lg:flex-1">
          <SearchBox className="mr-2 hidden flex-1 lg:block" />
          <Link href="/catalogue" className={`${iconButton} hidden md:grid lg:hidden`} aria-label="Rechercher un produit">
            <Search className="size-[22px]" aria-hidden />
          </Link>
          <Suspense
            fallback={
              <span className={iconButton} aria-hidden>
                <User className="size-6" />
              </span>
            }
          >
            <AccountIcon />
          </Suspense>
          <Suspense
            fallback={
              <span className={iconButton} aria-hidden>
                <ShoppingCart className="size-6" />
              </span>
            }
          >
            <CartIcon />
          </Suspense>
          <MobileMenu
            links={SITE_LINKS}
            categories={categories}
            search={<SearchBox />}
            phone={
              <Suspense fallback={null}>
                <PhoneLink />
              </Suspense>
            }
          />
        </div>
      </div>
    </header>
  );
}

/** Recherche dans le catalogue (« Rechercher un produit… »). */
function SearchBox({ className = "" }: { className?: string }) {
  return (
    <Form action="/catalogue" role="search" className={`relative ${className}`}>
      <input
        type="search"
        name="q"
        placeholder="Rechercher un produit…"
        aria-label="Rechercher un produit"
        maxLength={60}
        className="h-11 w-full rounded-full border border-ligne bg-white pl-4 pr-12 text-sm text-encre outline-none transition placeholder:text-gris focus:border-ciel focus:ring-4 focus:ring-ciel/20"
      />
      <button
        type="submit"
        className="absolute right-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-marine transition hover:bg-jaune-pale"
        aria-label="Lancer la recherche"
      >
        <Search className="size-[18px]" aria-hidden />
      </button>
    </Form>
  );
}

/**
 * Bouton de compte (icône) :
 * - visiteur : « Connexion » si un compte a déjà servi sur cet appareil, sinon « Créer un compte » ;
 * - client : « Mon compte » ;
 * - équipe : « Back-office » (elle n'a pas d'espace client).
 * À placer sous <Suspense>.
 */
async function AccountIcon() {
  const user = await getCurrentUser();
  let href: string;
  let label: string;
  if (user) {
    [href, label] = isAdminRole(user.role) ? ["/admin", "Back-office"] : ["/compte", "Mon compte"];
  } else {
    [href, label] = (await hasKnownAccount()) ? ["/connexion", "Connexion"] : ["/inscription", "Créer un compte"];
  }
  return (
    <Link href={href} className={iconButton} aria-label={label} title={label}>
      <User className="size-6" aria-hidden />
      {user && <span className="absolute bottom-2 right-2 size-2.5 rounded-full bg-vert-vif ring-2 ring-white" aria-hidden />}
    </Link>
  );
}

/**
 * Le panier, avec le nombre d'articles du client connecté. Pas de panier pour l'équipe. À placer sous <Suspense>.
 * Pastille jaune « ! » quand une autre personne veut un de ses articles (alerte du cahier des charges, 3.7) :
 * elle part quand le client clique « J'ai compris » dans son panier.
 */
async function CartIcon() {
  const user = await getCurrentUser();
  if (user && isAdminRole(user.role)) return null;
  const { lines: n, alerts } = user ? await getCartSummary() : { lines: 0, alerts: 0 };
  const label = [n > 0 ? `Mon panier : ${n} article${n > 1 ? "s" : ""}` : "Mon panier", alerts > 0 && cartAlertLabel(alerts)]
    .filter(Boolean)
    .join(", ");
  return (
    <Link href="/panier" className={iconButton} aria-label={label} title={alerts > 0 ? label : "Mon panier"}>
      <ShoppingCart className="size-6" aria-hidden />
      {n > 0 && (
        <span className="absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-rose-vif px-1 text-xs font-extrabold text-white ring-2 ring-white">
          {n}
        </span>
      )}
      {alerts > 0 && (
        <span className="absolute bottom-1 right-0.5 grid size-4 place-items-center rounded-full bg-jaune-vif text-[11px] leading-none font-black text-marine ring-2 ring-white" aria-hidden>
          !
        </span>
      )}
    </Link>
  );
}

/** Le numéro de la boutique, pour le menu du téléphone : un appui lance l'appel. */
async function PhoneLink() {
  const { phone, phoneDisplay } = await getShopInfo();
  return (
    <a
      href={`tel:${phone}`}
      className="flex items-center gap-2 rounded-full bg-white py-2 pl-2 pr-4 font-extrabold text-encre ring-1 ring-ligne transition hover:ring-ciel"
      aria-label={`Appeler la boutique : ${phoneDisplay}`}
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ciel-vif text-white">
        <Phone className="size-4" aria-hidden />
      </span>
      <span className="whitespace-nowrap text-sm tabular-nums">{phoneDisplay}</span>
    </a>
  );
}
