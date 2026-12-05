import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { MapPin, Phone } from "lucide-react";
import { LapoopyyWordmark } from "@/components/lapoopyy-wordmark";
import { MOBILE_MONEY_OPERATORS } from "@/lib/format";
import { getShopInfo } from "@/lib/shop";
import logo from "../../public/logo-lapoopyy.png";

const COLUMNS = [
  {
    title: "La boutique",
    links: [
      { href: "/", label: "Accueil" },
      { href: "/catalogue", label: "Catalogue" },
      { href: "/a-propos", label: "À propos" },
    ],
  },
  {
    title: "Mon compte",
    links: [
      { href: "/inscription", label: "Créer un compte" },
      { href: "/connexion", label: "Connexion" },
      { href: "/compte/commandes", label: "Suivre mes commandes" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden bg-encre text-white/80">
      <div className="flex h-1.5" aria-hidden>
        <span className="flex-1 bg-jaune" />
        <span className="flex-1 bg-ciel" />
        <span className="flex-1 bg-rose" />
        <span className="flex-1 bg-vert" />
      </div>
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 py-14 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div>
          <Link href="/" className="inline-block rounded-2xl bg-white p-2" aria-label="Lapoopyy Store, accueil">
            <Image src={logo} alt="" className="h-14 w-auto" />
          </Link>
          <p className="mt-4 max-w-xs text-[15px] leading-relaxed">
            <LapoopyyWordmark className="text-lg" /> <span className="font-bold text-white">Store</span> : le prêt-à-porter
            des enfants de 0 à 12 ans, au Bénin. Des pièces importées, souvent uniques.
          </p>
          <Suspense fallback={null}>
            <ShopContact />
          </Suspense>
        </div>

        {COLUMNS.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <p className="font-titre text-lg font-semibold text-white">{c.title}</p>
            <ul className="mt-3 space-y-2 text-[15px]">
              {c.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="transition hover:text-jaune">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}

        <div>
          <p className="font-titre text-lg font-semibold text-white">Paiement et livraison</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {MOBILE_MONEY_OPERATORS.map((op) => (
              <li key={op} className="rounded-full bg-white/10 px-3 py-1 text-sm font-bold text-white ring-1 ring-white/15">
                {op}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[15px] leading-relaxed">Retrait en boutique ou livraison par coursier partenaire.</p>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-6xl px-4 py-5 text-sm text-white/60 sm:px-8">
          © {COPYRIGHT_YEAR} Lapoopyy Store · Pièces vendues sans retour ni remboursement.
        </p>
      </div>
    </footer>
  );
}

// Année fixée à la construction de la page (pas d'horloge pendant le pré-rendu).
const COPYRIGHT_YEAR = 2026;

/** Adresse et numéro de la boutique (paramètres). À placer sous <Suspense>. */
async function ShopContact() {
  const { phone, phoneDisplay, address } = await getShopInfo();
  return (
    <ul className="mt-5 space-y-2 text-[15px]">
      {address && (
        <li className="flex gap-2.5">
          <MapPin className="mt-0.5 size-4 shrink-0 text-rose" aria-hidden />
          {address}
        </li>
      )}
      <li>
        <a href={`tel:${phone}`} className="inline-flex items-center gap-2.5 font-bold text-white transition hover:text-jaune">
          <Phone className="size-4 shrink-0 text-ciel" aria-hidden />
          {phoneDisplay}
        </a>
      </li>
    </ul>
  );
}
