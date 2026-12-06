import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthCard, FormSkeleton } from "@/components/auth-card";
import { GoogleSignIn } from "@/components/google-sign-in";
import { isGoogleEnabled } from "@/lib/auth/google";
import { safeNext } from "@/lib/auth/redirect";
import { getCurrentUser, hasBlockedSession, homeOf } from "@/lib/auth/session";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Créer un compte" };

export default function SignupPage({ searchParams }: PageProps<"/inscription">) {
  return (
    <AuthCard
      title="Créer un compte"
      intro="Un compte suffit pour remplir votre panier, commander et suivre vos commandes."
    >
      <Suspense fallback={<FormSkeleton fields={4} />}>
        <SignupLoader searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}

async function SignupLoader({ searchParams }: Pick<PageProps<"/inscription">, "searchParams">) {
  const params = await searchParams;
  const suite = safeNext(typeof params.suite === "string" ? params.suite : null);
  const user = await getCurrentUser();
  if (user) redirect(suite ?? homeOf(user.role));
  return (
    <>
      {(await isGoogleEnabled()) && <GoogleSignIn suite={suite ?? ""} />}
      <SignupForm suite={suite ?? ""} />
    </>
  );
}
