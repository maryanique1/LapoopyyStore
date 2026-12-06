import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthCard, FormSkeleton } from "@/components/auth-card";
import { GoogleSignIn } from "@/components/google-sign-in";
import { isGoogleEnabled } from "@/lib/auth/google";
import { safeNext } from "@/lib/auth/redirect";
import { getCurrentUser, hasBlockedSession, homeOf } from "@/lib/auth/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Connexion" };

export default function LoginPage({ searchParams }: PageProps<"/connexion">) {
  return (
    <AuthCard title="Connexion" intro="Retrouvez votre panier et suivez vos commandes.">
      <Suspense fallback={<FormSkeleton fields={2} />}>
        <LoginLoader searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}

async function LoginLoader({ searchParams }: Pick<PageProps<"/connexion">, "searchParams">) {
  const params = await searchParams;
  const suite = safeNext(typeof params.suite === "string" ? params.suite : null);
  // Déjà connecté : vers la page demandée ou son espace. Compte désactivé : le formulaire, avec un mot (pas de boucle).
  const user = await getCurrentUser();
  if (user) redirect(suite ?? homeOf(user.role));
  const blocked = await hasBlockedSession();

  const notice =
    params.lien === "invalide"
      ? "Ce lien a expiré ou a déjà servi. Pour en recevoir un nouveau : « Créer un compte » avec la même adresse email, ou « Mot de passe oublié » si vous avez déjà choisi votre mot de passe."
      : params.google === "annule" || params.google === "erreur"
        ? "La connexion avec Google n'a pas abouti. Réessayez, ou connectez-vous avec votre email."
        : params.compte === "supprime"
          ? "Votre compte est supprimé. La boutique garde la trace de vos commandes passées ; pour rouvrir le compte, écrivez-nous sur WhatsApp."
          : params.compte === "desactive" || blocked
            ? "Ce compte est désactivé ou fermé. Écrivez-nous sur WhatsApp."
            : undefined;
  return (
    <>
      {(await isGoogleEnabled()) && <GoogleSignIn suite={suite ?? ""} />}
      <LoginForm suite={suite ?? ""} notice={notice} />
    </>
  );
}
