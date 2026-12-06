import Link from "next/link";
import { KeyRound, LogOut, Mail, MessageCircle } from "lucide-react";
import { signOut } from "@/lib/auth/actions";
import { isAdminRole, ROLE_LABEL, type CurrentUser } from "@/lib/auth/session";
import { formatPhone } from "@/lib/phone";
import { DeleteAccount } from "./delete-account";
import { ProfileForm } from "./profile-form";
import { Avatar, Card, PageHeader, Pill } from "./ui";

/** Page « Mon profil », pour un client (espace client) comme pour l'équipe (back-office). */
export function ProfileView({ user }: { user: CurrentUser }) {
  const name = user.fullName || user.email;
  const staff = isAdminRole(user.role);

  return (
    <>
      <PageHeader
        title="Mon profil"
        subtitle={
          staff
            ? "Votre nom et votre numéro WhatsApp, visibles par l'équipe."
            : "Vos coordonnées servent à vous joindre pour le paiement et la livraison."
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Mes informations">
          <ProfileForm
            fullName={user.fullName}
            whatsapp={user.whatsappPhone ? formatPhone(user.whatsappPhone) : ""}
            deliveryArea={user.deliveryArea}
            whatsappOptIn={user.whatsappOptIn}
            staff={staff}
          />
        </Card>

        <div className="space-y-6">
          <Card>
            <div className="flex items-center gap-4">
              <Avatar name={name} size="lg" />
              <div className="min-w-0">
                <p className="truncate font-titre text-xl font-bold text-encre">{name}</p>
                <Pill tone={staff ? "ciel" : "vert"}>{ROLE_LABEL[user.role]}</Pill>
              </div>
            </div>
            <ul className="mt-5 space-y-3 text-sm">
              <li className="flex items-center gap-3">
                <Mail className="size-4 shrink-0 text-gris" aria-hidden />
                <span className="min-w-0 truncate">
                  <span className="text-gris">Email du compte : </span>
                  <span className="font-bold text-encre">{user.email}</span>
                </span>
              </li>
              {user.whatsappPhone && (
                <li className="flex items-center gap-3">
                  <MessageCircle className="size-4 shrink-0 text-gris" aria-hidden />
                  <span>
                    <span className="text-gris">WhatsApp : </span>
                    <span className="font-bold text-encre">{formatPhone(user.whatsappPhone)}</span>
                  </span>
                </li>
              )}
            </ul>
            {staff && (
              <p className="mt-5 rounded-2xl bg-jaune-pale px-4 py-3 text-sm text-jaune-fonce">
                Ce compte sert uniquement au back-office. Pour acheter, créez un compte client avec une autre adresse
                email.
              </p>
            )}
          </Card>

          <Card title="Sécurité">
            <Link
              href="/compte/nouveau-mot-de-passe"
              className="flex items-center gap-3 rounded-2xl bg-ciel-pale px-4 py-3 font-bold text-ciel-fonce hover:bg-ciel/20"
            >
              <KeyRound className="size-5" aria-hidden />
              Changer mon mot de passe
            </Link>
            <form action={signOut} className="mt-2">
              <button
                type="submit"
                className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 font-bold text-rose-fonce hover:bg-rose-pale"
              >
                <LogOut className="size-5" aria-hidden />
                Se déconnecter
              </button>
            </form>
          </Card>
          {!staff && (
            <Card title="Supprimer mon compte">
              <DeleteAccount />
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
