import type { Metadata } from "next";
import { Suspense } from "react";
import { LayoutDashboard, ShieldCheck, ShoppingBag, Store, UserRound } from "lucide-react";
import { NavLink } from "@/components/dashboard/nav";
import { DashboardShell, NavSection } from "@/components/dashboard/shell";
import { UserChip, UserChipSkeleton } from "@/components/dashboard/user-chip";
import { getCurrentUser, isAdminRole } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: { default: "Mon espace", template: "%s · Lapoopyy Store" },
  robots: { index: false, follow: false },
};

// Espace client : chaque page vérifie la session (requireUser) ; la base ne renvoie que ses propres données (RLS).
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
      <Suspense fallback={null}>
        <StaffLink />
      </Suspense>
      <NavSection label="Boutique">
        <NavLink href="/" exact icon={<Store />}>
          Visiter la boutique
        </NavLink>
      </NavSection>
    </>
  );
}

/** Lien vers le back-office, pour l'équipe seulement. */
async function StaffLink() {
  const user = await getCurrentUser();
  if (!user || !isAdminRole(user.role)) return null;
  return (
    <NavSection label="Équipe">
      <NavLink href="/admin" icon={<ShieldCheck />}>
        Back-office
      </NavLink>
    </NavSection>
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
