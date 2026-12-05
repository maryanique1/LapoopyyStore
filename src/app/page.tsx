import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ImmersiveHome } from "@/components/immersive/immersive-home";
import { SiteFooter } from "@/components/site-footer";
import { AccountLink } from "@/components/site-header";
import logo from "../../public/logo-lapoopyy.png";

const glass =
  "rounded-full bg-encre/40 px-4 py-2 font-titre font-semibold text-white ring-1 ring-white/30 backdrop-blur-md transition hover:bg-encre/60";

const PORTANTS = [
  { name: "Bébé", detail: "0 à 24 mois", bg: "bg-jaune-pale", accent: "bg-jaune" },
  { name: "Filles", detail: "2 à 12 ans", bg: "bg-rose-pale", accent: "bg-rose" },
  { name: "Garçons", detail: "2 à 12 ans", bg: "bg-ciel-pale", accent: "bg-ciel" },
  { name: "Chaussures", detail: "et accessoires", bg: "bg-vert-pale", accent: "bg-vert" },
];

export default function Home() {
  return (
    <>
      {/* en-tête flottant au-dessus de la visite */}
      <header className="fixed inset-x-0 top-0 z-50 px-4 pt-4 sm:px-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <Link href="/" aria-label="Lapoopyy Store, accueil" className="rounded-2xl bg-white p-1.5 shadow-lg shadow-black/20">
            <Image src={logo} alt="" className="h-10 w-auto sm:h-12" priority />
          </Link>
          <nav className="flex items-center gap-2 text-sm">
            <Link href="#portants" className={`${glass} hidden sm:block`}>
              Les portants
            </Link>
            <Suspense fallback={<span className={`${glass} invisible`}>Se connecter</span>}>
              <AccountLink className={glass} />
            </Suspense>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <ImmersiveHome />

        <section id="portants" className="relative bg-creme px-4 py-20 sm:py-28">
          <div className="mx-auto max-w-6xl">
            <p className="font-titre text-sm font-semibold uppercase tracking-[0.25em] text-rose-fonce">La boutique en ligne</p>
            <h2 className="mt-3 max-w-2xl font-titre text-4xl font-bold leading-tight sm:text-6xl">
              Les portants se remplissent
            </h2>
            <p className="mt-4 max-w-xl text-lg text-gris">
              Environ 490 pièces importées, souvent uniques. Chacune aura sa photo sur cintre et sa vue à 360° sur le
              mannequin.
            </p>
            <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {PORTANTS.map((p) => (
                <li key={p.name} className={`group relative overflow-hidden rounded-[2rem] ${p.bg} p-6 pt-24`}>
                  <span className={`absolute -right-6 -top-6 size-28 rounded-full ${p.accent} opacity-80 transition group-hover:scale-110`} />
                  <span className="absolute left-6 top-6 h-1.5 w-16 rounded-full bg-encre/80" />
                  <span className="absolute left-[3.2rem] top-[1.1rem] h-3 w-1 rounded-full bg-encre/80" />
                  <p className="relative font-titre text-3xl font-bold">{p.name}</p>
                  <p className="relative mt-1 font-semibold text-gris">{p.detail}</p>
                </li>
              ))}
            </ul>
            <div className="mt-12 flex flex-wrap items-center gap-4">
              <Link
                href="/inscription"
                className="rounded-full bg-jaune px-7 py-3.5 font-titre text-lg font-semibold text-encre shadow-md shadow-jaune/40 transition hover:brightness-95"
              >
                Créer mon compte
              </Link>
              <p className="text-gris">Pour être prêt le jour de l&apos;ouverture.</p>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
