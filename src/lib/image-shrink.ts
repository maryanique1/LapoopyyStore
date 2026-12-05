// Réduction d'une image dans le navigateur avant envoi (photos d'articles, captures de paiement).

/** Redimensionne l'image (plus grand côté = `max`) ; WebP si le navigateur sait le produire, sinon JPEG. */
export async function shrink(file: File, max: number): Promise<{ blob: Blob; ext: "webp" | "jpg" }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const encode = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.86));
  const webp = await encode("image/webp");
  if (webp && webp.type === "image/webp") return { blob: webp, ext: "webp" };
  const jpg = await encode("image/jpeg");
  if (!jpg) throw new Error("encodage");
  return { blob: jpg, ext: "jpg" };
}

/** Nom de fichier aléatoire (12 caractères hexadécimaux). */
export function randomName() {
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, "0")).join("");
}
