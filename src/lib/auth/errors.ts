import type { AuthError } from "@supabase/supabase-js";

// Messages affichés au client pour les erreurs de Supabase Auth (codes stables de l'API).
const MESSAGES: Record<string, string> = {
  invalid_credentials: "Email ou mot de passe incorrect.",
  email_not_confirmed: "Votre email n'est pas encore confirmé : ouvrez le lien reçu par email, puis reconnectez-vous.",
  user_already_exists: "Un compte existe déjà avec cet email. Connectez-vous, ou utilisez « Mot de passe oublié ».",
  email_exists: "Un compte existe déjà avec cet email. Connectez-vous, ou utilisez « Mot de passe oublié ».",
  weak_password: "Mot de passe trop faible : au moins 8 caractères, en mélangeant lettres et chiffres.",
  same_password: "Choisissez un mot de passe différent de l'ancien.",
  over_request_rate_limit: "Trop de tentatives. Patientez quelques minutes, puis réessayez.",
  over_email_send_rate_limit: "Trop d'emails envoyés. Réessayez dans une heure.",
  email_address_invalid: "Cette adresse email n'est pas valide.",
  email_address_not_authorized:
    "Les emails du site ne sont pas encore activés. Écrivez-nous sur WhatsApp, nous créerons votre accès.",
  signup_disabled: "Les inscriptions sont fermées pour le moment.",
  user_banned: "Ce compte est désactivé ou fermé. Écrivez-nous sur WhatsApp.",
  session_not_found: "Votre session a expiré : reconnectez-vous.",
  session_expired: "Votre session a expiré : reconnectez-vous.",
  otp_expired: "Ce lien a expiré. Demandez-en un nouveau.",
};

export const GENERIC_ERROR = "Une erreur est survenue. Réessayez dans un instant.";

export function authErrorMessage(error: Pick<AuthError, "code" | "message" | "status">): string {
  if (error.code && MESSAGES[error.code]) return MESSAGES[error.code];
  if (error.status === 429) return MESSAGES.over_request_rate_limit;
  console.error("[auth] erreur non traduite :", error.code, error.status, error.message);
  return GENERIC_ERROR;
}
