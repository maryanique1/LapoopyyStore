import Image from "next/image";
import Link from "next/link";
import logo from "../../public/logo-lapoopyy.png";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-ligne/80 bg-creme/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link href="/" className="flex items-center" aria-label="Lapoopyy Store, accueil">
          <Image src={logo} alt="" className="h-11 w-auto" priority />
        </Link>
        <nav className="flex items-center gap-2 text-sm font-bold">
          <Link href="/#portants" className="rounded-full px-4 py-2 hover:bg-jaune-pale">
            La boutique
          </Link>
        </nav>
      </div>
    </header>
  );
}
