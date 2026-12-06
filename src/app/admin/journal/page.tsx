import type { Metadata } from "next";
import { Suspense } from "react";
import { ScrollText } from "lucide-react";
import { PageSkeleton } from "@/components/dashboard/skeleton";
import { Avatar, Card, EmptyState, PageHeader, Pill } from "@/components/dashboard/ui";
import { requireSuperAdmin } from "@/lib/auth/session";
import { formatDateTime, type Tone } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Journal d'activité" };

const ACTION: Record<string, { label: string; tone: Tone }> = {
  paiement_valide: { label: "Paiement validé", tone: "vert" },
  paiement_infirme: { label: "Paiement refusé", tone: "rose" },
  capture_jointe: { label: "Capture ajoutée", tone: "ciel" },
  statut_commande: { label: "Statut de commande", tone: "ciel" },
  vente_boutique: { label: "Vente en boutique", tone: "rose" },
  stock_ajuste: { label: "Stock ajusté", tone: "jaune" },
  super_admin_defini: { label: "Super admin défini", tone: "jaune" },
  admin_desactive: { label: "Admin désactivé", tone: "rose" },
  admin_reactive: { label: "Admin réactivé", tone: "vert" },
  parametres_modifies: { label: "Paramètres modifiés", tone: "jaune" },
  categories_modifiees: { label: "Catégories modifiées", tone: "jaune" },
  evenement_cree: { label: "Événement créé", tone: "vert" },
  evenement_modifie: { label: "Événement modifié", tone: "ciel" },
  evenement_active: { label: "Événement activé", tone: "vert" },
  evenement_desactive: { label: "Événement désactivé", tone: "neutre" },
  evenement_supprime: { label: "Événement supprimé", tone: "rose" },
  evenement_restaure: { label: "Événement restauré", tone: "vert" },
  numero_depot_ajoute: { label: "Numéro de dépôt ajouté", tone: "vert" },
  numero_depot_active: { label: "Numéro de dépôt activé", tone: "vert" },
  numero_depot_desactive: { label: "Numéro de dépôt masqué", tone: "neutre" },
  numero_depot_supprime: { label: "Numéro de dépôt supprimé", tone: "rose" },
  piece_creee: { label: "Article créé", tone: "ciel" },
  piece_modifiee: { label: "Article modifié", tone: "ciel" },
  piece_publiee: { label: "Article mis en ligne", tone: "vert" },
  piece_brouillon: { label: "Article retiré du site", tone: "jaune" },
  piece_archivee: { label: "Article archivé", tone: "neutre" },
  piece_supprimee: { label: "Article supprimé", tone: "rose" },
  exemplaire_ajoute: { label: "Exemplaire ajouté", tone: "ciel" },
  exemplaire_supprime: { label: "Exemplaire supprimé", tone: "rose" },
  piece_restauree: { label: "Article restauré", tone: "vert" },
  exemplaire_restaure: { label: "Exemplaire restauré", tone: "vert" },
  exemplaire_modifie: { label: "Exemplaire modifié", tone: "ciel" },
  photo_cintre_ajoutee: { label: "Photo sur cintre ajoutée", tone: "ciel" },
  photo_cintre_remplacee: { label: "Photo sur cintre remplacée", tone: "ciel" },
  photo_cintre_retiree: { label: "Photo sur cintre retirée", tone: "rose" },
  photos_ajoutees: { label: "Photos ajoutées", tone: "ciel" },
  photos_supprimees: { label: "Photos supprimées", tone: "rose" },
  admin_invite: { label: "Admin invité", tone: "ciel" },
  admin_invitation_renvoyee: { label: "Invitation renvoyée", tone: "ciel" },
  compte_supprime_par_client: { label: "Compte supprimé par le client", tone: "rose" },
  client_desactive: { label: "Client désactivé", tone: "rose" },
  client_reactive: { label: "Client réactivé", tone: "vert" },
  coursier_commande: { label: "Coursier de la commande", tone: "ciel" },
  prix_achat_modifies: { label: "Prix d'achat modifiés", tone: "jaune" },
  depense_ajoutee: { label: "Dépense ajoutée", tone: "jaune" },
  depense_supprimee: { label: "Dépense supprimée", tone: "rose" },
  depense_restauree: { label: "Dépense restaurée", tone: "vert" },
  inventaire_importe: { label: "Inventaire importé", tone: "ciel" },
  accessoires_ajoutes: { label: "Accessoires ajoutés", tone: "ciel" },
  articles_iphone_ajoutes: { label: "Articles ajoutés (photos)", tone: "ciel" },
  photos_fournisseur_ajoutees: { label: "Photos ajoutées", tone: "ciel" },
  articles_mis_en_avant: { label: "Articles mis en avant", tone: "jaune" },
  articles_demo_supprimes: { label: "Articles de démonstration retirés", tone: "neutre" },
  categorie_modifiee: { label: "Catégorie modifiée", tone: "ciel" },
  commande_test_supprimee: { label: "Commande de test supprimée", tone: "neutre" },
};

type LogRow = {
  id: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  data: Record<string, unknown> | null;
  created_at: string;
  actor: { full_name: string; email: string | null } | null;
};

/** Résumé lisible des données d'une action (clé : valeur), sans les identifiants techniques. */
function summary(data: Record<string, unknown> | null) {
  if (!data) return "";
  return Object.entries(data)
    .filter(([k, v]) => v !== null && v !== "" && !k.endsWith("_id"))
    .map(([k, v]) => `${k.replace(/_/g, " ")} : ${typeof v === "object" ? JSON.stringify(v) : String(v)}`)
    .join(" · ");
}

export default function JournalPage() {
  return (
    <Suspense fallback={<PageSkeleton tiles={0} blocks={1} />}>
      <JournalView />
    </Suspense>
  );
}

async function JournalView() {
  await requireSuperAdmin("/admin/journal");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("admin_logs")
    .select("id, action, target_type, target_id, data, created_at, actor:profiles(full_name, email)")
    .order("created_at", { ascending: false })
    .limit(150);
  if (error) throw new Error(`Journal : ${error.message}`);
  const logs = (data ?? []) as unknown as LogRow[];

  return (
    <>
      <PageHeader title="Journal d'activité" subtitle="Qui a fait quoi, et quand. Réservé au super admin." />
      <Card title="Dernières actions" subtitle={`${logs.length} action${logs.length > 1 ? "s" : ""} affichée${logs.length > 1 ? "s" : ""}`}>
        {logs.length === 0 ? (
          <EmptyState icon={<ScrollText />} tone="jaune" title="Le journal est vide">
            Validations de paiement, changements de statut, ventes en boutique et réglages s&apos;inscriront ici.
          </EmptyState>
        ) : (
          <ol className="relative space-y-1 before:absolute before:bottom-3 before:left-5 before:top-3 before:w-px before:bg-ligne">
            {logs.map((l) => {
              const meta = ACTION[l.action] ?? { label: l.action.replace(/_/g, " "), tone: "neutre" as Tone };
              const who = l.actor?.full_name || l.actor?.email || "Système";
              const details = summary(l.data);
              return (
                <li key={l.id} className="relative flex gap-4 rounded-2xl p-2 hover:bg-creme/70">
                  <span className="relative z-10 ring-4 ring-white">
                    <Avatar name={who} />
                  </span>
                  <div className="min-w-0 flex-1 pt-0.5">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-extrabold text-encre">{who}</span>
                      <Pill tone={meta.tone}>{meta.label}</Pill>
                      <span className="text-xs font-bold text-gris">{formatDateTime(l.created_at)}</span>
                    </p>
                    {details && <p className="mt-1 break-words text-sm text-gris">{details}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </Card>
    </>
  );
}
