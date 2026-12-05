import type { Metadata } from "next";
import { Suspense } from "react";
import { LayoutDashboard, ShoppingBag, ShoppingCart, Store, UserRound } from "lucide-react";
import { NavLink } from "@/components/dashboard/nav";
import { DashboardShell, NavSection } from "@/components/dashboard/shell";
import { UserChip, UserChipSkeleton } from "@/components/dashboard/user-chip";
import { cartAlertLabel, getCartSummary } from "@/lib/cart-summary";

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
        <NavLink
          href="/panier"
          exact
          icon={<ShoppingCart />}
          badge={
            <Suspense fallback={null}>
              <CartBadge />
            </Suspense>
          }
        >
          Mon panier
        </NavLink>
      </NavSection>
    </>
  );
}

/** Nombre d'articles du panier, et « ! » jaune quand une autre personne veut l'un d'eux (comme l'icône du site). */
async function CartBadge() {
  const { lines, alerts } = await getCartSummary();
  if (lines === 0) return null;
  return (
    <span className="flex items-center gap-1">
      {alerts > 0 && (
        <span className="grid size-6 place-items-center rounded-full bg-jaune-vif text-xs font-black text-marine" title={cartAlertLabel(alerts)}>
          !<span className="sr-only"> : {cartAlertLabel(alerts)}</span>
        </span>
      )}
      <span className="grid h-6 min-w-6 place-items-center rounded-full bg-rose-pale px-1.5 text-xs font-extrabold text-rose-fonce">
        {lines}
        <span className="sr-only"> article{lines > 1 ? "s" : ""}</span>
      </span>
    </span>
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
