import { NextResponse, type NextRequest } from "next/server";
import { UUID_RE } from "@/lib/order-errors";
import { createPublicClient } from "@/lib/supabase/public";

/**
 * Bouton d'une bannière d'événement (/b/<id>) : compte le clic (statistiques du back-office), puis mène au lien.
 * Un appareil compte une fois par jour et par bannière ; une bannière retirée renvoie à l'accueil.
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/b/[id]">) {
  const { id } = await ctx.params;
  const to = (link: string | null | undefined) => NextResponse.redirect(new URL(link || "/", request.url), 303);
  if (!UUID_RE.test(id)) return to("/");

  const supabase = createPublicClient();
  const seen = `banniere-${id.slice(0, 8)}`;
  if (request.cookies.has(seen)) {
    // Déjà compté aujourd'hui : le lien seulement (la base ne montre que les bannières affichées).
    const { data } = await supabase.from("banners").select("link_url").eq("id", id).maybeSingle();
    return to(data?.link_url);
  }

  const { data: link, error } = await supabase.rpc("count_banner_click", { p_banner: id });
  if (error) console.error("[bannières] clic :", error.message);
  const response = to(typeof link === "string" ? link : null);
  if (typeof link === "string") response.cookies.set(seen, "1", { maxAge: 24 * 60 * 60, path: "/b", httpOnly: true, sameSite: "lax" });
  return response;
}
