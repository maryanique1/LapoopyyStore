import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser, isAdminRole } from "@/lib/auth/session";
import { referenceFromCode } from "@/lib/references";
import { createPublicClient } from "@/lib/supabase/public";

/**
 * Lien porté par le QR code collé sur le vêtement (/e/LP-211-2), lu avec l'appareil photo du téléphone.
 * L'équipe connectée arrive sur la vente en boutique, l'article déjà trouvé ; un visiteur, sur la fiche de l'article.
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/e/[ref]">) {
  const { ref: raw } = await ctx.params;
  const reference = referenceFromCode(raw);
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url));
  if (!reference) return to("/catalogue");

  const user = await getCurrentUser();
  if (user && isAdminRole(user.role)) return to(`/admin/vente?q=${encodeURIComponent(reference)}`);

  // Droits d'un visiteur : seuls les articles en ligne sont trouvés.
  const { data } = await createPublicClient()
    .from("product_variants")
    .select("products!inner(slug)")
    .eq("reference", reference)
    .maybeSingle();
  const slug = (data as unknown as { products: { slug: string } } | null)?.products.slug;
  return to(slug ? `/catalogue/${encodeURIComponent(slug)}` : "/catalogue");
}
