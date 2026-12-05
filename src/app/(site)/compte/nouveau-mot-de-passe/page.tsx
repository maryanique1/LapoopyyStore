import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthCard, FormSkeleton } from "@/components/auth-card";
import { getCurrentUser, homeOf, isAdminRole } from "@/lib/auth/session";
import { NewPasswordForm } from "./new-password-form";

export const metadata: Metadata = { title: "Nouveau mot de passe", robots: { index: false } };

export default function NewPasswordPage({ searchParams }: PageProps<"/compte/nouveau-mot-de-passe">) {
  return (
    <AuthCard title="Nouveau mot de passe">
      <Suspense fallback={<FormSkeleton fields={1} />}>
        <NewPasswordLoader searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}

async function NewPasswordLoader({ searchParams }: Pick<PageProps<"/compte/nouveau-mot-de-passe">, "searchParams">) {
  const user = await getCurrentUser();
  if (!user) redirect("/connexion?suite=/compte/nouveau-mot-de-passe");
  const params = await searchParams;
  const first = params.premiere === "1" || user.mustChangePassword;

  return (
    <div className="space-y-5">
      <p className="text-gris">
        {first
          ? "Bienvenue ! Choisissez votre mot de passe personnel pour accéder à votre compte."
          : "Choisissez un nouveau mot de passe pour votre compte."}{" "}
        <span className="font-bold text-encre">{user.email}</span>
      </p>
      <NewPasswordForm email={user.email} />
      {!first && (
        <p className="text-center text-sm">
          <Link href={homeOf(user.role)} className="font-bold text-ciel-fonce underline-offset-4 hover:underline">
            {isAdminRole(user.role) ? "Retour au back-office" : "Retour à mon compte"}
          </Link>
        </p>
      )}
    </div>
  );
}
