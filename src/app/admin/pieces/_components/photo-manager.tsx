"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { ImagePlus, Loader2, RotateCw, Shirt, Trash2 } from "lucide-react";
import { Viewer360 } from "@/components/catalogue/viewer-360";
import { miniPath, photoMiniUrl, photoUrl, PRODUCTS_BUCKET } from "@/lib/catalogue";
import { randomName, shrink } from "@/lib/image-shrink";
import { createClient } from "@/lib/supabase/browser";

type Photo = { id: string; path: string };

type Props = {
  productId: string;
  productName: string;
  hangerPath: string | null;
  details: Photo[];
  frames: Photo[];
};

const LARGE = 1600;
const MINI = 600;

/** Photos d'un article : sur cintre (une), détails (plusieurs), vues du mannequin pour le 360° (une série). Chaque photo est réduite avant l'envoi. */
export function PhotoManager({ productId, productName, hangerPath, details, frames }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  /** Envoie une photo en deux tailles ; renvoie le chemin de la grande. */
  async function upload(file: File, folder: string) {
    const supabase = createClient();
    const [large, mini] = await Promise.all([shrink(file, LARGE), shrink(file, MINI)]);
    const path = `${productId}/${folder}/${randomName()}.${large.ext}`;
    const opts = (b: Blob) => ({ contentType: b.type, cacheControl: "31536000", upsert: false });
    const [a, b] = await Promise.all([
      supabase.storage.from(PRODUCTS_BUCKET).upload(path, large.blob, opts(large.blob)),
      supabase.storage.from(PRODUCTS_BUCKET).upload(miniPath(path), mini.blob, opts(mini.blob)),
    ]);
    if (a.error || b.error) throw new Error((a.error ?? b.error)!.message);
    return path;
  }

  async function removeFiles(paths: string[]) {
    if (paths.length === 0) return;
    await createClient()
      .storage.from(PRODUCTS_BUCKET)
      .remove(paths.flatMap((p) => [p, miniPath(p)]));
  }

  /** Lance une opération longue, avec message d'avancement et d'erreur, puis rafraîchit la fiche. */
  async function run(label: string, task: (progress: (msg: string) => void) => Promise<void>) {
    setError(null);
    setBusy(label);
    try {
      await task((msg) => setBusy(msg));
      router.refresh();
    } catch (e) {
      console.error(e);
      setError(
        e instanceof Error && e.message === "encodage"
          ? "Ce format de photo n'est pas pris en charge : envoyez-la en JPEG ou en PNG."
          : "L'envoi n'a pas abouti. Vérifiez la connexion, puis réessayez.",
      );
    } finally {
      setBusy(null);
    }
  }

  const setHanger = (file: File) =>
    run("Envoi de la photo sur cintre…", async () => {
      const path = await upload(file, "cintre");
      const { error: e } = await createClient().from("products").update({ hanger_image_path: path }).eq("id", productId);
      if (e) throw e;
      if (hangerPath) await removeFiles([hangerPath]);
    });

  const removeHanger = () =>
    run("Suppression…", async () => {
      const { error: e } = await createClient().from("products").update({ hanger_image_path: null }).eq("id", productId);
      if (e) throw e;
      if (hangerPath) await removeFiles([hangerPath]);
    });

  const addPhotos = (files: File[], kind: "detail" | "vue_360") =>
    run("Envoi…", async (progress) => {
      const supabase = createClient();
      // Vues du 360° : dans l'ordre des noms de fichiers (celui de la prise de vue).
      const list = kind === "vue_360" ? [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })) : files;
      const existing = kind === "vue_360" ? frames : details;
      const rows: { product_id: string; kind: string; path: string; position: number }[] = [];
      for (let i = 0; i < list.length; i++) {
        progress(`Envoi de la photo ${i + 1} sur ${list.length}…`);
        const path = await upload(list[i], kind === "vue_360" ? "360" : "details");
        rows.push({ product_id: productId, kind, path, position: existing.length + i });
      }
      const { error: e } = await supabase.from("product_images").insert(rows);
      if (e) throw e;
      if (kind === "vue_360") {
        // Angle de chaque vue, réparti sur le tour complet.
        const { data } = await supabase.from("product_images").select("id, position").eq("product_id", productId).eq("kind", "vue_360").order("position");
        const all = data ?? [];
        await Promise.all(all.map((r, k) => supabase.from("product_images").update({ angle: Math.floor((k * 360) / all.length), position: k }).eq("id", r.id)));
      }
    });

  const removePhotos = (photos: Photo[], label = "Suppression…") =>
    run(label, async () => {
      const { error: e } = await createClient().from("product_images").delete().in("id", photos.map((p) => p.id));
      if (e) throw e;
      await removeFiles(photos.map((p) => p.path));
    });

  return (
    <div className="space-y-8">
      {(busy || error) && (
        <p
          role={error ? "alert" : "status"}
          className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold ${error ? "bg-rose-pale text-rose-fonce" : "bg-ciel-pale text-ciel-fonce"}`}
        >
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {error ?? busy}
        </p>
      )}

      {/* Photo sur cintre */}
      <section>
        <SectionTitle icon={<Shirt />} title="Photo sur cintre" hint="La photo principale, celle des listes du catalogue. Fond uni de préférence." />
        <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="relative aspect-square w-full max-w-56 overflow-hidden rounded-2xl bg-creme ring-1 ring-ligne">
            {hangerPath ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photoMiniUrl(hangerPath)} alt={`${productName}, sur cintre`} className="size-full object-contain" />
            ) : (
              <div className="grid size-full place-items-center text-gris/50">
                <Shirt className="size-14" aria-hidden />
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <FilePick label={hangerPath ? "Remplacer la photo" : "Choisir la photo"} disabled={!!busy} onFiles={(f) => f[0] && setHanger(f[0])} />
            {hangerPath && (
              <button
                type="button"
                disabled={!!busy}
                onClick={() => {
                  if (window.confirm("Supprimer définitivement la photo sur cintre ?")) removeHanger();
                }}
                className={dangerBtn}
              >
                <Trash2 className="size-4" aria-hidden />
                Retirer
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Photos de détail */}
      <section>
        <SectionTitle icon={<ImagePlus />} title="Photos de détail" hint="Dos, étiquette, matière, finitions… Plusieurs photos à la fois possible." />
        <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-5">
          {details.map((p, i) => (
            <li key={p.id} className="group relative aspect-square overflow-hidden rounded-2xl bg-creme ring-1 ring-ligne">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photoMiniUrl(p.path)} alt={`${productName}, détail ${i + 1}`} className="size-full object-cover" />
              <button
                type="button"
                disabled={!!busy}
                onClick={() => {
                  // Suppression définitive (fichier compris) : un toucher de travers au téléphone ne doit pas suffire.
                  if (window.confirm(`Supprimer définitivement la photo de détail ${i + 1} ?`)) removePhotos([p]);
                }}
                className="absolute right-1.5 top-1.5 grid size-8 place-items-center rounded-full bg-white/95 text-rose-fonce shadow-sm transition hover:bg-rose-pale"
              >
                <Trash2 className="size-4" aria-hidden />
                <span className="sr-only">Supprimer le détail {i + 1}</span>
              </button>
            </li>
          ))}
          <li>
            <FilePick tile multiple label="Ajouter" disabled={!!busy} onFiles={(f) => addPhotos(f, "detail")} />
          </li>
        </ul>
      </section>

      {/* Vue à 360° */}
      <section>
        <SectionTitle
          icon={<RotateCw />}
          title="Vue à 360° sur le mannequin"
          hint="24 à 36 photos du mannequin habillé, prises en le tournant un peu entre chaque photo, même cadrage. Sélectionnez-les toutes : elles sont rangées dans l'ordre de leurs noms."
        />
        <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start">
          {frames.length >= 2 ? (
            <Viewer360 key={frames.map((f) => f.id).join()} frames={frames.map((f) => photoUrl(f.path))} alt={`${productName}, sur le mannequin`} className="w-full max-w-72" />
          ) : (
            <div className="grid aspect-square w-full max-w-56 place-items-center rounded-2xl bg-creme text-center text-sm text-gris ring-1 ring-ligne">
              <span className="px-4">
                <RotateCw className="mx-auto mb-2 size-10 text-gris/40" aria-hidden />
                {frames.length === 1 ? "Une seule vue : ajoutez les autres." : "Pas encore de vue à 360°."}
              </span>
            </div>
          )}
          <div className="space-y-2">
            <p className="text-sm font-bold text-encre">{frames.length} vue{frames.length > 1 ? "s" : ""}</p>
            <div className="flex flex-wrap gap-2">
              <FilePick multiple label={frames.length ? "Ajouter des vues" : "Choisir les vues"} disabled={!!busy} onFiles={(f) => addPhotos(f, "vue_360")} />
              {frames.length > 0 && (
                <button
                  type="button"
                  disabled={!!busy}
                  onClick={() => {
                    if (window.confirm("Effacer toutes les vues du 360° de cet article ?")) removePhotos(frames, "Suppression des vues…");
                  }}
                  className={dangerBtn}
                >
                  <Trash2 className="size-4" aria-hidden />
                  Tout effacer
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

const dangerBtn =
  "inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-extrabold text-rose-fonce ring-1 ring-rose/40 transition hover:bg-rose-pale disabled:opacity-50";

function SectionTitle({ icon, title, hint }: { icon: ReactNode; title: string; hint: string }) {
  return (
    <div className="flex gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-ciel-pale text-ciel-fonce [&>svg]:size-[18px]">{icon}</span>
      <div>
        <h3 className="font-titre text-lg font-semibold text-encre">{title}</h3>
        <p className="text-sm text-gris">{hint}</p>
      </div>
    </div>
  );
}

/** Bouton « choisir des photos » (bibliothèque ou appareil photo du téléphone). */
function FilePick({
  label,
  onFiles,
  multiple = false,
  disabled = false,
  tile = false,
}: {
  label: string;
  onFiles: (files: File[]) => void;
  multiple?: boolean;
  disabled?: boolean;
  tile?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple={multiple}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => input.current?.click()}
        className={
          tile
            ? "grid aspect-square w-full place-items-center rounded-2xl border-2 border-dashed border-ligne bg-white text-sm font-extrabold text-gris transition hover:border-ciel hover:text-ciel-fonce disabled:opacity-50"
            : "inline-flex items-center gap-2 rounded-full bg-jaune px-4 py-2.5 text-sm font-extrabold text-encre shadow-sm transition hover:brightness-95 disabled:opacity-50"
        }
      >
        <span className={tile ? "flex flex-col items-center gap-1" : "contents"}>
          <ImagePlus className={tile ? "size-6" : "size-4"} aria-hidden />
          {label}
        </span>
      </button>
    </>
  );
}
