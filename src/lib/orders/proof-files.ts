import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Chemin d'une capture tel que l'écrit le site : {dossier}/{commande}/{12 caractères}.{extension}.
 * Le dossier est l'id du client, ou « admin » pour une capture jointe par l'équipe.
 */
export function proofPathOk(path: string, folder: string, order: string) {
  const prefix = `${folder}/${order}/`;
  return path.startsWith(prefix) && /^[a-f0-9]{12}\.[a-z0-9]{1,10}$/.test(path.slice(prefix.length));
}

/**
 * Capture déposée mais refusée par la base (commande annulée, paiement expiré…) : effacée pour ne pas encombrer
 * le stockage. Le client ne peut pas effacer ses fichiers lui-même : le serveur le fait, après avoir vérifié le chemin.
 */
export async function removeOrphanProof(path: string) {
  const { error } = await createAdminClient().storage.from("payment-proofs").remove([path]);
  if (error) console.error("[captures] fichier refusé non effacé :", error.message);
}
