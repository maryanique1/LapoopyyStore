import sharp from "sharp";
import { photoUrl } from "@/lib/catalogue";
import { coverPath } from "@/lib/catalogue-data";
import { createPublicClient } from "@/lib/supabase/public";

// Aperçu d'un lien d'article (WhatsApp, Facebook) : sa photo, en JPEG léger. Les photos du site sont en WebP et
// pèsent parfois lourd : WhatsApp n'affiche alors pas d'aperçu.
export const alt = "Photo de l'article, Lapoopyy Store";
export const size = { width: 1200, height: 630 };
export const contentType = "image/jpeg";

const BACKGROUND = "#fffcf6"; // crème du site

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("products")
    .select("hanger_image_path, product_images(path, kind, position)")
    .eq("status", "publiee")
    .eq("slug", slug)
    .maybeSingle();
  if (error) console.error("[aperçu article]", error.message);

  const row = data as { hanger_image_path: string | null; product_images: { path: string; kind: "detail" | "vue_360"; position: number }[] } | null;
  const cover = row ? coverPath({ hanger_image_path: row.hanger_image_path, images: [...row.product_images].sort((a, b) => a.position - b.position) }) : null;

  let photo: Buffer | null = null;
  if (cover) {
    const res = await fetch(photoUrl(cover));
    if (res.ok) {
      photo = await sharp(Buffer.from(await res.arrayBuffer()))
        .rotate()
        .resize(size.width, size.height, { fit: "contain", background: BACKGROUND })
        .flatten({ background: BACKGROUND })
        .toBuffer();
    } else {
      console.error("[aperçu article] photo", res.status, cover);
    }
  }

  const base = photo ? sharp(photo) : sharp({ create: { width: size.width, height: size.height, channels: 3, background: BACKGROUND } });
  const jpeg = await base.jpeg({ quality: 80, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(jpeg), {
    headers: { "Content-Type": contentType, "Cache-Control": "public, max-age=86400, s-maxage=86400" },
  });
}
