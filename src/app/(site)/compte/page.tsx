import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { FormMessage } from "@/components/forms";
import { signOut } from "@/lib/auth/actions";
import { getCurrentUser, isAdminRole, type Role } from "@/lib/auth/session";
import { formatPhone } from "@/lib/phone";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Mon compte", robots: { index: false } };

const ROLE_LABEL: Record<Role, string> = { client: "Client", admin: "Admin", super_admin: "Super admin" };

export default function AccountPage({ searchParams }: PageProps<"/compte">) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
      <Suspense fallback={<AccountSkeleton />}>
        <AccountView searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function AccountView({ searchParams }: Pick<PageProps<"/compte">, "searchParams">) {
  const user = await getCurrentUser();
  if (!user) redirect("/connexion?suite=/compte");
  if (user.mustChangePassword) redirect("/compte/nouveau-mot-de-passe?premiere=1");
  const params = await searchParams;
  const firstName = user.fullName.split(" ")[0] || user.email;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="font-titre text-3xl font-extrabold sm:text-4xl">Bonjour {firstName}</h1>
        {user.role !== "client" && (
          <span className="rounded-full bg-ciel-pale px-3 py-1 text-sm font-extrabold text-ciel-fonce">
            {ROLE_LABEL[user.role]}
          </span>
        )}
      </header>

      {params.mdp === "ok" && <FormMessage success="Votre mot de passe est enregistré." />}

      {isAdminRole(user.role) && (
        <section className="rounded-3xl bg-jaune-pale p-6">
          <h2 className="font-titre text-xl font-extrabold">Back-office</h2>
          <p className="mt-1 text-jaune-fonce">
            Gestion des pièces, du stock, des commandes et des paiements : c&apos;est la prochaine étape de la
            construction.
          </p>
        </section>
      )}

      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-ligne sm:p-8">
        <h2 className="font-titre text-xl font-extrabold">Mon profil</h2>
        <p className="mt-1 text-sm text-gris">
          Email du compte : <span className="font-bold text-encre">{user.email}</span>
          {user.whatsappPhone && (
            <>
              {" "}
              · WhatsApp : <span className="font-bold text-encre">{formatPhone(user.whatsappPhone)}</span>
            </>
          )}
        </p>
        <div className="mt-6">
          <ProfileForm
            fullName={user.fullName}
            whatsapp={user.whatsappPhone ? formatPhone(user.whatsappPhone) : ""}
            deliveryArea={user.deliveryArea}
            whatsappOptIn={user.whatsappOptIn}
          />
        </div>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-ligne">
        <Link
          href="/compte/nouveau-mot-de-passe"
          className="rounded-full bg-ciel-pale px-5 py-2.5 font-bold text-ciel-fonce hover:bg-ciel/20"
        >
          Changer mon mot de passe
        </Link>
        <form action={signOut}>
          <button type="submit" className="rounded-full px-5 py-2.5 font-bold text-rose-fonce hover:bg-rose-pale">
            Se déconnecter
          </button>
        </form>
      </section>
    </div>
  );
}

function AccountSkeleton() {
  return (
    <div className="space-y-6" aria-hidden>
      <div className="h-10 w-64 rounded-xl bg-ligne" />
      <div className="h-96 rounded-3xl bg-white ring-1 ring-ligne" />
    </div>
  );
}
