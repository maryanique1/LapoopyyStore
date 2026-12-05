import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-card";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Mot de passe oublié" };

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Mot de passe oublié"
      intro="Indiquez l'email de votre compte : vous recevrez un lien pour choisir un nouveau mot de passe."
    >
      <ResetForm />
    </AuthCard>
  );
}
