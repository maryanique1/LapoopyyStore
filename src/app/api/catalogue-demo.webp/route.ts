import { readDemoPhoto } from "@/lib/catalogue-demo";

export async function GET(request: Request) {
  if (process.env.NODE_ENV !== "development") return new Response(null, { status: 404 });
  const search = new URL(request.url).searchParams;
  const photo = await readDemoPhoto(search.get("categorie") ?? "", search.get("article") ?? "");
  if (!photo) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(photo), { headers: { "Content-Type": "image/webp", "Cache-Control": "no-store" } });
}
