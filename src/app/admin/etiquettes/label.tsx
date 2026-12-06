import { QrCode } from "@/components/dashboard/qr-code";
import { siteUrl } from "@/lib/env";
import { labelPath } from "@/lib/references";

/**
 * Une étiquette de 63 × 36 mm (3 colonnes sur une feuille A4) : QR code, référence, nom, taille, prix.
 * Bord en pointillés pour la découpe.
 */
export function QrLabel({ reference, name, size, price }: { reference: string; name: string; size: string; price: string }) {
  return (
    <div className="flex h-[36mm] w-[63mm] break-inside-avoid items-center gap-[2mm] overflow-hidden border border-dashed border-black/30 bg-white p-[2mm] text-black">
      <QrCode text={`${siteUrl}${labelPath(reference)}`} className="size-[31mm] shrink-0" label={`QR code ${reference}`} />
      <div className="min-w-0 flex-1 leading-tight">
        <p className="text-[6pt] font-bold uppercase tracking-wider">Lapoopyy Store</p>
        <p className="mt-0.5 font-mono text-[10.5pt] font-extrabold">{reference}</p>
        <p className="mt-0.5 line-clamp-3 text-[7pt]">{name}</p>
        {size && <p className="mt-0.5 text-[7.5pt] font-bold">{size}</p>}
        <p className="text-[7.5pt] font-bold">{price}</p>
      </div>
    </div>
  );
}
