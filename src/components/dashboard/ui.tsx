import Link from "next/link";
import type { ReactNode } from "react";
import { ORDER_STATUS, type OrderStatus, type Tone } from "@/lib/format";

// Pièces communes des tableaux de bord. Fonds pâles, texte foncé de la même couleur (contraste AA).

export const TONE: Record<Tone, { soft: string; text: string; dot: string }> = {
  jaune: { soft: "bg-jaune-pale", text: "text-jaune-fonce", dot: "bg-jaune" },
  rose: { soft: "bg-rose-pale", text: "text-rose-fonce", dot: "bg-rose" },
  vert: { soft: "bg-vert-pale", text: "text-vert-fonce", dot: "bg-vert" },
  ciel: { soft: "bg-ciel-pale", text: "text-ciel-fonce", dot: "bg-ciel" },
  neutre: { soft: "bg-[#f1eee9]", text: "text-gris", dot: "bg-gris/50" },
};

export function PageHeader({
  title,
  subtitle,
  actions,
  variant = "plain",
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  variant?: "plain" | "admin" | "client";
}) {
  const surface = {
    plain: "border-b border-ligne pb-5",
    admin: "rounded-3xl bg-marine bg-linear-to-br from-marine to-[#253868] p-5 text-white sm:px-6",
    client: "rounded-3xl border border-ciel/20 bg-linear-to-br from-ciel-pale via-[#eff8ff] to-jaune-pale p-5 sm:px-6",
  };
  return (
    <div className={`mb-5 flex flex-col gap-4 @min-[44rem]:flex-row @min-[44rem]:items-end @min-[44rem]:justify-between sm:mb-6 ${surface[variant]}`}>
      <div className="min-w-0">
        <h1 className={`font-titre text-[1.75rem] leading-tight font-semibold wrap-break-word sm:text-[2rem] ${variant === "admin" ? "text-white" : "text-marine"}`}>{title}</h1>
        {subtitle && <p className={`mt-1 max-w-xl text-sm sm:text-[15px] ${variant === "admin" ? "text-white/80" : "text-gris"}`}>{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 @min-[44rem]:justify-end">{actions}</div>}
    </div>
  );
}

export function ButtonLink({
  href,
  children,
  icon,
  variant = "primary",
  external = false,
}: {
  href: string;
  children: ReactNode;
  icon?: ReactNode;
  variant?: "primary" | "secondary";
  external?: boolean;
}) {
  const cls =
    variant === "primary"
      ? "bg-jaune text-marine hover:brightness-95"
      : "bg-white text-encre ring-1 ring-ligne hover:bg-jaune-pale";
  const content = (
    <>
      {icon && <span className="[&>svg]:size-[18px]">{icon}</span>}
      {children}
    </>
  );
  const className = `inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ciel-fonce ${cls}`;
  return external ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {content}
    </a>
  ) : (
    <Link href={href} className={className}>
      {content}
    </Link>
  );
}

export function Card({
  title,
  subtitle,
  action,
  children,
  className = "",
  padded = true,
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <section className={`min-w-0 rounded-2xl bg-white shadow-sm shadow-marine/5 ring-1 ring-ligne ${className}`}>
      {(title || action) && (
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 px-5 pt-5 sm:px-6 sm:pt-6">
          <div className="min-w-0">
            {title && <h2 className="font-titre text-xl font-semibold text-marine">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-sm text-gris">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      <div className={padded ? "p-5 sm:p-6" : "pt-4"}>{children}</div>
    </section>
  );
}

/** Lien discret en haut à droite d'une carte. */
export function CardLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-8 items-center rounded-lg text-sm font-extrabold text-ciel-fonce hover:underline"
    >
      {children}
    </Link>
  );
}

/** Tuile d'indicateur : pictogramme sur fond pâle, intitulé, valeur, précision. */
export function KpiTile({
  icon,
  tone,
  label,
  value,
  hint,
  href,
  hrefLabel = "Voir",
}: {
  icon: ReactNode;
  tone: Tone;
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  href?: string;
  hrefLabel?: string;
}) {
  const t = TONE[tone];
  return (
    <div className="relative flex min-w-0 flex-col rounded-2xl bg-white p-3.5 shadow-sm shadow-marine/5 ring-1 ring-ligne sm:p-4">
      <div className="flex items-start justify-between gap-3">
        <span aria-hidden className={`grid size-9 shrink-0 place-items-center rounded-xl ${t.soft} ${t.text} [&>svg]:size-[18px]`}>
          {icon}
        </span>
        {href && (
          <Link href={href} aria-label={`${hrefLabel} · ${label}`} className={`-mr-1 inline-flex min-h-8 min-w-8 items-center justify-center rounded-lg px-1 text-xs font-bold after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ciel-fonce ${t.text} hover:bg-creme`}>
            {hrefLabel}
          </Link>
        )}
      </div>
      <p className="mt-3 text-sm font-bold text-gris">{label}</p>
      <p className="mt-0.5 font-titre text-2xl leading-tight font-semibold wrap-break-word text-marine tabular-nums sm:text-[1.65rem]">{value}</p>
      {hint && <p className="mt-1.5 text-xs leading-relaxed text-gris">{hint}</p>}
    </div>
  );
}

/** Statut d'une commande : pastille de couleur + libellé (jamais la couleur seule). */
export function StatusBadge({ status, audience = "admin" }: { status: OrderStatus; audience?: "admin" | "client" }) {
  const meta = ORDER_STATUS[status];
  const t = TONE[meta.tone];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-extrabold ${t.soft} ${t.text}`}>
      <span className={`size-2 rounded-full ${t.dot}`} aria-hidden />
      {audience === "client" ? meta.client : meta.label}
    </span>
  );
}

export function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
  const t = TONE[tone];
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-extrabold ${t.soft} ${t.text}`}>
      {children}
    </span>
  );
}

/** État vide : on dit ce qui apparaîtra ici, et ce qu'on peut faire en attendant. */
export function EmptyState({
  icon,
  title,
  children,
  action,
  tone = "ciel",
  compact = false,
}: {
  icon: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  tone?: Tone;
  compact?: boolean;
}) {
  const t = TONE[tone];
  return (
    <div className={`flex flex-col items-center text-center ${compact ? "py-6" : "py-10"}`}>
      <span className={`grid size-14 place-items-center rounded-3xl ${t.soft} ${t.text} [&>svg]:size-7`}>{icon}</span>
      <p className="mt-4 font-titre text-lg font-bold text-encre">{title}</p>
      {children && <div className="mt-1 max-w-sm text-sm text-gris">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Avatar rond à l'initiale, coloré selon le nom (toujours la même couleur pour une personne). */
export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const tones: Tone[] = ["jaune", "ciel", "rose", "vert"];
  const sum = [...name].reduce((a, c) => a + c.charCodeAt(0), 0);
  const t = TONE[tones[sum % tones.length]];
  const initial = (name.trim()[0] ?? "?").toUpperCase();
  const dims = size === "sm" ? "size-8 text-sm" : size === "lg" ? "size-14 text-2xl" : "size-10 text-base";
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-full font-titre font-bold ${dims} ${t.soft} ${t.text}`}>
      {initial}
    </span>
  );
}

/** Tableau simple : en-têtes discrets, lignes séparées par un filet. Défile en largeur sur téléphone. */
export function Table({ head, children, caption }: { head: ReactNode[]; children: ReactNode; caption?: string }) {
  return (
    <div className="-mx-5 overflow-x-auto overscroll-x-contain rounded-b-2xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ciel-fonce sm:-mx-6" tabIndex={0} role={caption ? "region" : undefined} aria-label={caption}>
      <table className="w-full min-w-[640px] text-left text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr className="border-y border-ligne bg-[#f6f7fa] text-xs font-extrabold uppercase tracking-wide text-gris">
            {head.map((h, i) => (
              <th key={i} scope="col" className="whitespace-nowrap px-5 py-3 first:pl-5 sm:first:pl-6 last:pr-5 sm:last:pr-6">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-ligne [&>tr:hover]:bg-ciel-pale/30">{children}</tbody>
      </table>
    </div>
  );
}

export const td = "px-5 py-3.5 align-middle first:pl-5 sm:first:pl-6 last:pr-5 sm:last:pr-6";
