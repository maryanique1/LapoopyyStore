import type { ReactNode } from "react";

/** Carte centrée des pages de compte, avec le liseré aux quatre couleurs du logo. */
export function AuthCard({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <div className="px-4 py-10 sm:py-16">
      <div className="mx-auto max-w-md overflow-hidden rounded-3xl bg-white shadow-xl shadow-black/5 ring-1 ring-ligne">
        <div className="flex h-2" aria-hidden>
          <span className="flex-1 bg-jaune" />
          <span className="flex-1 bg-ciel" />
          <span className="flex-1 bg-rose" />
          <span className="flex-1 bg-vert" />
        </div>
        <div className="p-6 sm:p-8">
          <h1 className="font-titre text-3xl font-extrabold text-encre">{title}</h1>
          {intro && <div className="mt-2 text-gris">{intro}</div>}
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function FormSkeleton({ fields = 2 }: { fields?: number }) {
  return (
    <div className="space-y-5" aria-hidden>
      {Array.from({ length: fields }, (_, i) => (
        <div key={i}>
          <div className="mb-2 h-4 w-24 rounded bg-ligne" />
          <div className="h-12 rounded-xl bg-ligne/60" />
        </div>
      ))}
      <div className="h-12 rounded-full bg-jaune-pale" />
    </div>
  );
}
