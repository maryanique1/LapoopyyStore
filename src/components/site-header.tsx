import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser, isAdminRole } from "@/lib/auth/session";
import logo from "../../public/logo-lapoopyy.png";
import { MobileMenu } from "./mobile-menu";

export const SITE_LINKS = [
  { href: "/#portants", label: "Les portants" },
  { href: "/#commander", label: "Comment commander" },
  { href: "/#boutique", label: "La boutique" },
];

const accountClass =
  "inline-flex items-center rounded-full bg-jaune px-5 py-2.5 text-sm font-extrabold text-encre shadow-sm shadow-jaune/50 transition hover:brightness-95";

/**
 * Barre de navigation du site. `overlay` : posée sur l'image d'accueil (fixe, verre dépoli) ;
 * sinon collée en haut de page. Le compte (connecté ou non) se charge à part, sans bloquer la barre.
 */
export function SiteHeader({ overlay = false }: { overlay?: boolean }) {
  return (
    <header
      className={`${overlay ? "fixed" : "sticky"} inset-x-0 top-0 z-40 border-b border-white/40 bg-white/80 shadow-[0_1px_0_rgba(0,0,0,0.03)] backdrop-blur-md`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:h-[4.5rem] sm:px-8">
        <Link href="/" className="flex shrink-0 items-center" aria-label="Lapoopyy Store, accueil">
          <Image src={logo} alt="" className="h-11 w-auto sm:h-12" priority />
        </Link>

        <nav aria-label="Navigation principale" className="hidden items-center gap-1 md:flex">
          {SITE_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-full px-4 py-2 text-[15px] font-bold text-encre/80 transition hover:bg-jaune-pale hover:text-encre">
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Suspense fallback={<span className={`${accountClass} invisible`}>Se connecter</span>}>
            <AccountLink />
          </Suspense>
          <MobileMenu links={SITE_LINKS} />
        </div>
      </div>
    </header>
  );
}

/**
 * « Se connecter » pour un visiteur, « Mon compte » pour un client, « Back-office » pour l'équipe
 * (qui n'a pas d'espace client). À placer sous <Suspense>.
 */
export async function AccountLink({ className = accountClass }: { className?: string }) {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Link href="/connexion" className={className}>
        Se connecter
      </Link>
    );
  }
  const staff = isAdminRole(user.role);
  return (
    <Link href={staff ? "/admin" : "/compte"} className={className}>
      {staff ? "Back-office" : "Mon compte"}
    </Link>
  );
}
