import Link from "next/link";
import { getCurrentUser, homeOf, ROLE_LABEL } from "@/lib/auth/session";
import { Avatar } from "./ui";

/** Compte connecté en haut à droite : initiale, nom, rôle. À placer sous <Suspense>. */
export async function UserChip() {
  const user = await getCurrentUser();
  if (!user) return null;
  const name = user.fullName || user.email;
  return (
    <Link
      href={`${homeOf(user.role)}/profil`}
      className="flex shrink-0 items-center gap-2 rounded-xl p-1 transition hover:bg-creme md:pr-3 md:ring-1 md:ring-ligne"
      aria-label={`Mon profil · ${name}`}
      title="Mon profil"
    >
      <Avatar name={name} />
      <span className="hidden min-w-0 leading-tight md:block">
        <span className="block max-w-40 truncate text-sm font-extrabold text-encre">{name}</span>
        <span className="block text-xs font-bold text-ciel-fonce">{ROLE_LABEL[user.role]}</span>
      </span>
    </Link>
  );
}

export function UserChipSkeleton() {
  return <div className="size-12 rounded-xl bg-creme ring-1 ring-ligne md:w-40" aria-hidden />;
}
