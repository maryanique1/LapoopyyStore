import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { hasSession } from "@/lib/auth/session";
import logo from "../../public/logo-lapoopyy.png";

const accountClass = "rounded-full bg-ciel-pale px-4 py-2 text-ciel-fonce hover:bg-ciel/20";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-ligne/80 bg-creme/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link href="/" className="flex items-center" aria-label="Lapoopyy Store, accueil">
          <Image src={logo} alt="" className="h-11 w-auto" priority />
        </Link>
        <nav className="flex items-center gap-1 text-sm font-bold sm:gap-2">
          <Link href="/#portants" className="rounded-full px-3 py-2 hover:bg-jaune-pale sm:px-4">
            La boutique
          </Link>
          {/* Dépend de la session : rendu à la demande, le reste de l'en-tête reste statique. */}
          <Suspense fallback={<span className={`${accountClass} invisible`}>Se connecter</span>}>
            <AccountLink />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}

/** « Mon compte » ou « Se connecter » selon la session. À placer sous <Suspense>. */
export async function AccountLink({ className = accountClass }: { className?: string }) {
  const loggedIn = await hasSession();
  return loggedIn ? (
    <Link href="/compte" className={className}>
      Mon compte
    </Link>
  ) : (
    <Link href="/connexion" className={className}>
      Se connecter
    </Link>
  );
}
