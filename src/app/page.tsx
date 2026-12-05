import Link from "next/link";
import { Suspense } from "react";
import { HeroIntro } from "@/components/home/hero-intro";
import {
  FinalCta,
  HowToOrder,
  NewArrivals,
  NewArrivalsSkeleton,
  Promises,
  Spin360,
  VisitShop,
  VisitShopSkeleton,
} from "@/components/home/sections";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getCurrentUser, isAdminRole } from "@/lib/auth/session";

const primary =
  "inline-flex items-center rounded-full bg-jaune px-6 py-3.5 font-extrabold text-encre shadow-lg shadow-black/15 transition hover:brightness-95";
const glass =
  "inline-flex items-center rounded-full bg-white/15 px-6 py-3.5 font-extrabold text-white ring-1 ring-white/50 backdrop-blur-md transition hover:bg-white/25";

/** « Créer mon compte » pour un visiteur, « Mon espace » pour un client, « Back-office » pour l'équipe. À placer sous <Suspense>. */
async function AccountCta({ className }: { className: string }) {
  const user = await getCurrentUser();
  const [href, label] = !user
    ? ["/inscription", "Créer mon compte"]
    : isAdminRole(user.role)
      ? ["/admin", "Back-office"]
      : ["/compte", "Mon espace"];
  return (
    <Link href={href} className={className}>
      {label}
    </Link>
  );
}

function AccountCtaSlot({ className }: { className: string }) {
  return (
    <Suspense fallback={<span className={`${className} invisible`}>Créer mon compte</span>}>
      <AccountCta className={className} />
    </Suspense>
  );
}

export default function Home() {
  return (
    <>
      <SiteHeader overlay />
      <main className="flex-1">
        <HeroIntro
          actions={
            <>
              <Link href="/catalogue" className={primary}>
                Voir le catalogue
              </Link>
              <AccountCtaSlot className={glass} />
            </>
          }
        />
        <Promises />
        <Suspense fallback={<NewArrivalsSkeleton />}>
          <NewArrivals />
        </Suspense>
        <HowToOrder />
        <Spin360 />
        <Suspense fallback={<VisitShopSkeleton />}>
          <VisitShop />
        </Suspense>
        <FinalCta accountCta={<AccountCtaSlot className={primary} />} />
      </main>
      <SiteFooter />
    </>
  );
}
