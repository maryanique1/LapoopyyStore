import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import {
  Boxes,
  LayoutDashboard,
  Megaphone,
  PiggyBank,
  QrCode,
  Receipt,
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

/** Menu du back-office ; la partie « Super admin » (bénéfices, équipe, journal, paramètres) n'apparaît que pour lui. */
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
          Articles
        </NavLink>
        <NavLink href="/admin/vente" icon={<Receipt />}>
          Vente en boutique
        </NavLink>
        <NavLink href="/admin/etiquettes" icon={<QrCode />}>
          Étiquettes QR
        </NavLink>
        <NavLink href="/admin/stock" icon={<Boxes />}>
          Stock
        </NavLink>
        <NavLink href="/admin/clients" icon={<Users />}>
          Clients
        </NavLink>
        <NavLink href="/admin/evenements" icon={<Megaphone />}>
          Événements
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
    <NavSection label="Super admin">
      <NavLink href="/admin/benefices" icon={<PiggyBank />}>
        Bénéfices
      </NavLink>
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
      <Form action="/admin/commandes" className="relative hidden min-w-0 max-w-md flex-1 sm:block" role="search">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-gris" aria-hidden />
        <input
          type="search"
          name="q"
          placeholder="N° de commande, nom ou téléphone…"
          aria-label="Rechercher une commande"
          className="h-10 w-full rounded-xl border border-ligne bg-[#f6f7fa] pl-11 pr-4 text-sm text-encre outline-none placeholder:text-gris focus:border-ciel-fonce focus:ring-2 focus:ring-ciel/30"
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
