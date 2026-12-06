import QRCode from "qrcode";

/**
 * QR code en SVG, dessiné sur le serveur : un trait par suite de modules noirs, net à l'impression
 * quelle que soit la taille. La marge blanche (2 modules) fait partie du dessin.
 */
export function QrCode({ text, className, label }: { text: string; className?: string; label?: string }) {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: "M" });
  const n = modules.size;
  let d = "";
  for (let row = 0; row < n; row++) {
    let col = 0;
    while (col < n) {
      if (!modules.get(row, col)) {
        col++;
        continue;
      }
      const start = col;
      while (col < n && modules.get(row, col)) col++;
      d += `M${start} ${row + 0.5}h${col - start}`;
    }
  }
  return (
    <svg
      viewBox={`-2 -2 ${n + 4} ${n + 4}`}
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      shapeRendering="crispEdges"
    >
      <rect x={-2} y={-2} width={n + 4} height={n + 4} fill="#fff" />
      <path d={d} stroke="#000" strokeWidth={1} />
    </svg>
  );
}
