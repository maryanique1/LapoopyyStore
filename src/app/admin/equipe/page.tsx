import type { Metadata } from "next";
import { Suspense } from "react";
import { Mail, ShieldCheck } from "lucide-react";
import { PageSkeleton } from "@/components/dashboard/skeleton";
import { FormMessage } from "@/components/forms";
import { Avatar, Card, PageHeader, Pill } from "@/components/dashboard/ui";
import { requireSuperAdmin, ROLE_LABEL, type Role } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";
import { resendAdminInvite, setAdminActive } from "../actions";
import { InviteAdminForm } from "./invite-form";

export const metadata: Metadata = { title: "Administrateurs" };

type Staff = {
  id: string;
  full_name: string;
  email: string | null;
  whatsapp_phone: string;
  role: Role;
  is_active: boolean;
  must_change_password: boolean;
  created_at: string;
};

export default function TeamPage({ searchParams }: PageProps<"/admin/equipe">) {
  return (
    <Suspense fallback={<PageSkeleton tiles={0} blocks={2} />}>
      <TeamView searchParams={searchParams} />
    </Suspense>
  );
}

async function TeamView({ searchParams }: Pick<PageProps<"/admin/equipe">, "searchParams">) {
  const me = await requireSuperAdmin("/admin/equipe");
  const params = await searchParams;
  const notice =
    params.erreur === "1"
      ? { error: "L'opération n'a pas abouti : rien n'a changé. Réessayez ; si le souci continue, regardez le journal d'activité." }
      : params.erreur === "email"
        ? { error: "L'email n'est pas parti : vérifiez que l'envoi d'emails de la boutique est branché dans Supabase (réglages SMTP)." }
        : params.invitation === "renvoyee"
          ? { success: "Lien renvoyé par email." }
          : null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, whatsapp_phone, role, is_active, must_change_password, created_at")
    .in("role", ["super_admin", "admin"])
    .order("role", { ascending: false })
    .order("created_at");
  if (error) throw new Error(`Administrateurs : ${error.message}`);
  const staff = (data ?? []) as Staff[];

  return (
    <>
      <PageHeader title="Administrateurs" subtitle="Les comptes de l'équipe qui gèrent la boutique. Réservé au super admin." />

      {notice && (
        <div className="mb-6">
          <FormMessage {...notice} />
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Équipe" subtitle={`${staff.length} compte${staff.length > 1 ? "s" : ""}`}>
          <ul className="-my-2 divide-y divide-ligne">
            {staff.map((p) => {
              const name = p.full_name || p.email || "Sans nom";
              const isMe = p.id === me.id;
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
                  <Avatar name={name} />
                  <div className="min-w-0 flex-1">
                    <p className="font-extrabold text-encre">
                      {name} {isMe && <span className="font-bold text-gris">(vous)</span>}
                    </p>
                    <p className="truncate text-sm text-gris">
                      {p.email}
                      {p.whatsapp_phone ? ` · ${formatPhone(p.whatsapp_phone)}` : ""} · depuis le {formatDate(p.created_at)}
                    </p>
                  </div>
                  <Pill tone={p.role === "super_admin" ? "jaune" : "ciel"}>{ROLE_LABEL[p.role]}</Pill>
                  {!p.is_active ? (
                    <Pill tone="neutre">Désactivé</Pill>
                  ) : p.must_change_password ? (
                    <>
                      <Pill tone="rose">Invitation envoyée</Pill>
                      {p.role === "admin" && (
                        <form action={resendAdminInvite}>
                          <input type="hidden" name="id" value={p.id} />
                          <button type="submit" className="rounded-full px-4 py-2 text-sm font-extrabold text-ciel-fonce hover:bg-ciel-pale">
                            Renvoyer le lien
                          </button>
                        </form>
                      )}
                    </>
                  ) : (
                    <Pill tone="vert">Actif</Pill>
                  )}
                  {p.role === "admin" && (
                    <form action={setAdminActive}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="active" value={p.is_active ? "0" : "1"} />
                      <button
                        type="submit"
                        className={`rounded-full px-4 py-2 text-sm font-extrabold ${
                          p.is_active ? "text-rose-fonce hover:bg-rose-pale" : "bg-vert-pale text-vert-fonce hover:bg-vert/30"
                        }`}
                      >
                        {p.is_active ? "Désactiver" : "Réactiver"}
                      </button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>

        <div className="space-y-6">
          <Card title="Nouvel admin">
            <div className="mb-5 flex gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-ciel-pale text-ciel-fonce">
                <Mail className="size-5" aria-hidden />
              </span>
              <p className="text-sm text-gris">
                L&apos;admin reçoit <b className="text-encre">par email</b> un lien d&apos;invitation à usage unique. En l&apos;ouvrant, il
                choisit son mot de passe : aucun mot de passe ne vous passe entre les mains.
              </p>
            </div>
            <InviteAdminForm />
          </Card>
          <Card title="Règles de l'équipe">
            <ul className="space-y-3 text-sm text-gris">
              <li className="flex gap-3">
                <ShieldCheck className="mt-0.5 size-5 shrink-0 text-vert-fonce" aria-hidden />
                Un admin gère pièces, stock, commandes et paiements ; il ne voit ni les comptes admin, ni le journal, ni les
                paramètres.
              </li>
              <li className="flex gap-3">
                <ShieldCheck className="mt-0.5 size-5 shrink-0 text-vert-fonce" aria-hidden />
                Un admin désactivé perd l&apos;accès immédiatement et ne peut plus se reconnecter.
              </li>
              <li className="flex gap-3">
                <ShieldCheck className="mt-0.5 size-5 shrink-0 text-vert-fonce" aria-hidden />
                Chaque action sensible est inscrite au journal d&apos;activité.
              </li>
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
