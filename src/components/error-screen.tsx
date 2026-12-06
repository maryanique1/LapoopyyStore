import Link from "next/link";
import type { ReactNode } from "react";
import { CloudOff, MessageCircle, RotateCcw, SearchX } from "lucide-react";
import { whatsappLink } from "@/lib/format";
import { SIGN_PHONE } from "@/lib/phone";

/**
 * Écran d'erreur ou de page introuvable, aux couleurs du site : un message simple, « Réessayer » quand la page
 * peut se recharger, le retour à l'accueil et WhatsApp. Sans lecture de la base : il s'affiche même quand elle est en panne.
 */
export function ErrorScreen({
  kind,
  title,
  children,
  onRetry,
  homeHref = "/",
  homeLabel = "Retour à l'accueil",
  compact = false,
}: {
  kind: "erreur" | "introuvable";
  title: string;
  children: ReactNode;
  /** Recharge la partie de la page en erreur (fonction `retry` de Next.js). */
  onRetry?: () => void;
  homeHref?: string;
  homeLabel?: string;
  /** Dans l'espace client ou le back-office : moins de marges. */
  compact?: boolean;
}) {
  const Icon = kind === "erreur" ? CloudOff : SearchX;
  return (
    <section className={`mx-auto flex w-full max-w-xl flex-col items-center px-5 text-center ${compact ? "py-10" : "py-16 sm:py-24"}`}>
      <span className={`grid size-16 place-items-center rounded-full ${kind === "erreur" ? "bg-rose-pale text-rose-fonce" : "bg-jaune-pale text-marine"}`}>
        <Icon className="size-8" aria-hidden />
      </span>
      <h1 className="mt-5 font-titre text-2xl font-bold text-marine sm:text-3xl">{title}</h1>
      <div className="mt-3 text-[15px] leading-relaxed text-gris">{children}</div>
      <div className="mt-7 flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row">
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-jaune-vif px-6 font-extrabold text-marine shadow-sm transition hover:brightness-105 sm:w-auto"
          >
            <RotateCcw className="size-[18px]" aria-hidden />
            Réessayer
          </button>
        ) : null}
        <Link
          href={homeHref}
          className={`inline-flex min-h-12 w-full items-center justify-center rounded-full px-6 font-extrabold transition sm:w-auto ${
            onRetry ? "bg-white text-marine ring-1 ring-ligne hover:bg-creme" : "bg-jaune-vif text-marine shadow-sm hover:brightness-105"
          }`}
        >
          {homeLabel}
        </Link>
      </div>
      <a
        href={whatsappLink(SIGN_PHONE, "Bonjour, j'ai un souci sur le site Lapoopyy Store.")}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-vert-fonce hover:underline"
      >
        <MessageCircle className="size-4" aria-hidden />
        Besoin d&apos;aide ? Écrivez-nous sur WhatsApp
      </a>
    </section>
  );
}

/** Référence de l'erreur (journal du serveur), à citer à la boutique. */
export function errorDigest(error: unknown): string | null {
  return error instanceof Error && "digest" in error && typeof error.digest === "string" ? error.digest : null;
}
