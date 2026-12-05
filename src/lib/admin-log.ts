import "server-only";
import type { CurrentUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";

/** Inscrit une action de l'équipe au journal d'activité (lisible par le super admin seulement). */
export async function logAdmin(
  actor: CurrentUser,
  action: string,
  targetType: string,
  targetId: string,
  data?: Record<string, unknown>,
) {
  const { error } = await createAdminClient()
    .from("admin_logs")
    .insert({ actor_id: actor.id, action, target_type: targetType, target_id: targetId, data: data ?? null });
  if (error) console.error("[journal]", action, error.message);
}
