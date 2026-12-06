import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthCard, FormSkeleton } from "@/components/auth-card";
import { safeNext } from "@/lib/auth/redirect";
import { getCurrentUser, isAdminRole, signupNeedsPassword } from "@/lib/auth/session";
import { FinishSignupForm } from "./finish-signup-form";

export const metadata: Metadata = { title: "Finir mon inscription", robots: { index: false } };

/**
 * Inscription, étape 2 (après le lien reçu par email, ou la première connexion avec Google) : le numéro WhatsApp,
 * obligatoire pour commander, et le mot de passe pour un compte email.
 */
export default function FinishSignupPage({ searchParams }: PageProps<"/compte/finir-inscription">) {
  return (
    <AuthCard title="Plus qu'une étape" intro="Étape 2 sur 2. Votre numéro WhatsApp nous sert à vous joindre pour le paiement et la livraison.">
      <Suspense fallback={<FormSkeleton fields={3} />}>
        <FinishSignupLoader searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}

async function FinishSignupLoader({ searchParams }: Pick<PageProps<"/compte/finir-inscription">, "searchParams">) {
  const user = await getCurrentUser();
  if (!user) redirect("/connexion?suite=/compte/finir-inscription");
  if (isAdminRole(user.role)) redirect("/admin");
  const params = await searchParams;
  const suite = safeNext(typeof params.suite === "string" ? params.suite : null) ?? "/compte";
  const needsPassword = await signupNeedsPassword();
  if (user.whatsappPhone && !needsPassword) redirect(suite);
  return <FinishSignupForm suite={suite} fullName={user.fullName} email={user.email} needsPassword={needsPassword} />;
}
