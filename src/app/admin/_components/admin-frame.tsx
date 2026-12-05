import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import {
  Boxes,
  LayoutDashboard,
  ScrollText,
  Search,
  Settings,
  Shirt,
  ShoppingBag,
  Store,
  UserCog,
  Users,
} from "lucide-react";
import { NavLink } from "@/components/dashboard/nav";
import { NavSection } from "@/components/dashboard/shell";
import { UserChip, UserChipSkeleton } from "@/components/dashboard/user-chip";
import { getCurrentUser, isAdminRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

/** Menu du back-office ; la partie « Paramètres » n'apparaît que pour le super admin. */
export function AdminNav() {
  return (
    <>
      <NavSection>
        <NavLink href="/admin" exact icon={<LayoutDashboard />}>
          Tableau de bord
        </NavLink>
      </NavSection>
      <NavSection label="Gestion">
        <NavLink
          href="/admin/commandes"
          icon={<ShoppingBag />}
          badge={
            <Suspense fallback={null}>
              <PendingBadge />
            </Suspense>
          }
        >
          Commandes
        </NavLink>
        <NavLink href="/admin/pieces" icon={<Shirt />}>
          Pièces et portants
        </NavLink>
        <NavLink href="/admin/stock" icon={<Boxes />}>
          Stock
        </NavLink>
        <NavLink href="/admin/clients" icon={<Users />}>
          Clients
        </NavLink>
      </NavSection>
      <Suspense fallback={null}>
        <SuperAdminNav />
      </Suspense>
      <NavSection label="Boutique">
        <NavLink href="/" exact icon={<Store />}>
          Voir la boutique
        </NavLink>
      </NavSection>
    </>
  );
}

async function SuperAdminNav() {
  const user = await getCurrentUser();
  if (user?.role !== "super_admin") return null;
  return (
    <NavSection label="Paramètres">
      <NavLink href="/admin/equipe" icon={<UserCog />}>
        Administrateurs
      </NavLink>
      <NavLink href="/admin/journal" icon={<ScrollText />}>
        Journal d&apos;activité
      </NavLink>
      <NavLink href="/admin/parametres" icon={<Settings />}>
        Paramètres boutique
      </NavLink>
    </NavSection>
  );
}

/** Nombre de commandes qui attendent une action (à contacter + paiement à vérifier). */
async function PendingBadge() {
  const user = await getCurrentUser();
  if (!user || !isAdminRole(user.role)) return null;
  const supabase = await createClient();
  const { count } = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .in("status", ["a_contacter", "paiement_a_verifier"]);
  if (!count) return null;
  return (
    <span className="grid h-6 min-w-6 place-items-center rounded-full bg-rose px-1.5 text-xs font-extrabold text-encre">
      {count}
      <span className="sr-only"> à traiter</span>
    </span>
  );
}

/** Barre du haut : recherche de commande, accès boutique, compte connecté. */
export function AdminTopbar() {
  return (
    <>
      <Form action="/admin/commandes" className="relative hidden max-w-md flex-1 sm:block" role="search">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-gris" aria-hidden />
        <input
          type="search"
          name="q"
          placeholder="Rechercher une commande : n°, nom, téléphone…"
          aria-label="Rechercher une commande"
          className="h-11 w-full rounded-full border border-ligne bg-white pl-11 pr-4 text-sm text-encre outline-none placeholder:text-gris/80 focus:border-ciel focus:ring-4 focus:ring-ciel/20"
        />
      </Form>
      <div className="ml-auto flex items-center gap-2">
        <Link
          href="/admin/commandes"
          className="grid size-11 place-items-center rounded-2xl bg-white text-encre ring-1 ring-ligne sm:hidden"
        >
          <Search className="size-5" aria-hidden />
          <span className="sr-only">Rechercher une commande</span>
        </Link>
        <Suspense fallback={<UserChipSkeleton />}>
          <UserChip />
        </Suspense>
      </div>
    </>
  );
}
