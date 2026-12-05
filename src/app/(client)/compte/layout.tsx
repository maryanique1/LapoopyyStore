import type { Metadata } from "next";
import { Suspense } from "react";
import { LayoutDashboard, ShoppingBag, ShoppingCart, Store, UserRound } from "lucide-react";
import { NavLink } from "@/components/dashboard/nav";
import { DashboardShell, NavSection } from "@/components/dashboard/shell";
import { UserChip, UserChipSkeleton } from "@/components/dashboard/user-chip";

export const metadata: Metadata = {
  title: { default: "Mon espace", template: "%s · Lapoopyy Store" },
  robots: { index: false, follow: false },
};

// Espace client, réservé aux clients : chaque page appelle requireClient (l'équipe est renvoyée au back-office) ;
// la base ne renvoie que ses propres données (RLS).
export default function ClientLayout({ children }: LayoutProps<"/compte">) {
  return (
    <DashboardShell homeHref="/compte" space="Mon espace" nav={<ClientNav />} topbar={<ClientTopbar />}>
      {children}
    </DashboardShell>
  );
}

function ClientNav() {
  return (
    <>
      <NavSection>
        <NavLink href="/compte" exact icon={<LayoutDashboard />}>
          Tableau de bord
        </NavLink>
        <NavLink href="/compte/commandes" icon={<ShoppingBag />}>
          Mes commandes
        </NavLink>
        <NavLink href="/compte/profil" icon={<UserRound />}>
          Mon profil
        </NavLink>
      </NavSection>
      <NavSection label="Boutique">
        <NavLink href="/catalogue" icon={<Store />}>
          Catalogue
        </NavLink>
        <NavLink href="/panier" exact icon={<ShoppingCart />}>
          Mon panier
        </NavLink>
      </NavSection>
    </>
  );
}

function ClientTopbar() {
  return (
    <div className="ml-auto flex items-center gap-2">
      <Suspense fallback={<UserChipSkeleton />}>
        <UserChip />
      </Suspense>
    </div>
  );
}
