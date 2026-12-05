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
      className="flex items-center gap-3 rounded-2xl p-1 transition hover:bg-white md:bg-white md:pr-4 md:ring-1 md:ring-ligne"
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
  return <div className="size-11 rounded-full bg-white ring-1 ring-ligne md:h-12 md:w-48 md:rounded-2xl" aria-hidden />;
}
