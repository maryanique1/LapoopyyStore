"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ScanLine, X } from "lucide-react";
import { referenceFromCode } from "@/lib/references";

type Detector = { detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]> };
type DetectorClass = { new (options: { formats: string[] }): Detector; getSupportedFormats(): Promise<string[]> };

/** Le lecteur intégré au navigateur (Chrome sur Android) ; sinon jsQR, chargé seulement quand on scanne (iPhone). */
async function makeReader(): Promise<(video: HTMLVideoElement, canvas: HTMLCanvasElement) => Promise<string | null>> {
  const Native = (window as unknown as { BarcodeDetector?: DetectorClass }).BarcodeDetector;
  if (Native && (await Native.getSupportedFormats().catch((): string[] => [])).includes("qr_code")) {
    const detector = new Native({ formats: ["qr_code"] });
    return async (video) => (await detector.detect(video))[0]?.rawValue ?? null;
  }
  const { default: jsQR } = await import("jsqr");
  return async (video, canvas) => {
    const scale = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight));
    const w = Math.round(video.videoWidth * scale);
    const h = Math.round(video.videoHeight * scale);
    if (!w || !h) return null;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, w, h);
    return jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" })?.data ?? null;
  };
}

function cameraError(e: unknown) {
  const name = e instanceof DOMException ? e.name : "";
  if (name === "NotAllowedError" || name === "SecurityError")
    return "L'appareil photo est bloqué : autorisez-le pour ce site dans le navigateur, ou tapez la référence.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "Aucun appareil photo trouvé sur cet appareil : tapez la référence.";
  if (name === "NotReadableError") return "L'appareil photo est déjà utilisé par une autre application : fermez-la, puis réessayez.";
  return "Impossible d'ouvrir l'appareil photo : tapez la référence.";
}

/**
 * Bouton « Scanner » : ouvre l'appareil photo, lit le QR code de l'étiquette et lance la recherche
 * (`action?q=LP-211-2`). Le QR code porte un lien /e/LP-211-2 ; une référence seule est acceptée aussi.
 */
export function QrScanButton({ action, className = "" }: { action: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-marine px-4 text-sm font-extrabold text-white transition hover:brightness-110 ${className}`}
      >
        <ScanLine className="size-[18px]" aria-hidden />
        Scanner
      </button>
      {open && <Scanner action={action} onClose={close} />}
    </>
  );
}

function Scanner({ action, onClose }: { action: string; onClose: () => void }) {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const [error, setError] = useState(() =>
    typeof navigator !== "undefined" && !navigator.mediaDevices?.getUserMedia
      ? "Le scanner a besoin d'une connexion sécurisée (https) : tapez la référence."
      : "",
  );
  const [notOurs, setNotOurs] = useState(false);

  useEffect(() => {
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) return;
    let stream: MediaStream | null = null;
    let timer = 0;
    let stopped = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (stopped) return;
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        const read = await makeReader();
        const tick = async () => {
          if (stopped) return;
          const text = v.readyState >= 2 ? await read(v, canvas.current!).catch(() => null) : null;
          const reference = text ? referenceFromCode(text) : null;
          if (reference) {
            stopped = true;
            navigator.vibrate?.(60);
            onClose();
            router.push(`${action}?q=${encodeURIComponent(reference)}`);
            return;
          }
          if (text) setNotOurs(true);
          timer = window.setTimeout(tick, 180);
        };
        tick();
      } catch (e) {
        if (!stopped) setError(cameraError(e));
      }
    })();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [action, onClose, router]);

  return (
    <div role="dialog" aria-modal="true" aria-label="Scanner le QR code de l'étiquette" className="fixed inset-0 z-50 flex flex-col bg-black p-4 text-white">
      <div className="flex items-center justify-between gap-3">
        <p className="font-bold">Visez le QR code de l&apos;étiquette</p>
        <button ref={closeBtn} type="button" onClick={onClose} className="grid size-11 place-items-center rounded-full bg-white/10 hover:bg-white/20">
          <X className="size-6" aria-hidden />
          <span className="sr-only">Fermer le scanner</span>
        </button>
      </div>
      <div className="relative mx-auto my-4 grid w-full max-w-md flex-1 place-items-center overflow-hidden rounded-3xl bg-black">
        <video ref={video} playsInline muted className="size-full object-cover" />
        <div aria-hidden className="pointer-events-none absolute size-56 rounded-3xl ring-4 ring-jaune/90 shadow-[0_0_0_100vmax_rgba(0,0,0,0.35)]" />
        <canvas ref={canvas} hidden />
      </div>
      <p role="status" className="mx-auto max-w-md text-center text-sm font-semibold text-white/85">
        {error ||
          (notOurs
            ? "Ce QR code n'est pas une étiquette Lapoopyy Store. Visez celui de l'étiquette collée sur le vêtement."
            : "La recherche se lance toute seule dès que le code est lu.")}
      </p>
    </div>
  );
}
