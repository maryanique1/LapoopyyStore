// Petits dessins à plat pour les portants et le mannequin 360° (couleurs du logo, aucun visuel inventé de pièce).

type Props = { fill: string; stroke: string; className?: string };

function Hanger({ stroke }: { stroke: string }) {
  return (
    <path
      d="M54 16a6 6 0 1 1 6 6v7M60 29 22 49h76z"
      fill="none"
      stroke={stroke}
      strokeWidth="4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

export function DressOnHanger({ fill, stroke, className }: Props) {
  return (
    <svg viewBox="0 0 120 130" className={className} aria-hidden>
      <Hanger stroke={stroke} />
      <path d="M46 47h28l4 17 20 52H22l20-52z" fill={fill} stroke={stroke} strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M42 64h36" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="60" cy="57" r="2.6" fill={stroke} />
    </svg>
  );
}

export function TeeOnHanger({ fill, stroke, className }: Props) {
  return (
    <svg viewBox="0 0 120 130" className={className} aria-hidden>
      <Hanger stroke={stroke} />
      <path
        d="M44 47 22 59l8 17 10-5v43h40V71l10 5 8-17-22-12c-3 6-9 9-16 9s-13-3-16-9z"
        fill={fill}
        stroke={stroke}
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path d="M50 86h20" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}

export function BodyOnHanger({ fill, stroke, className }: Props) {
  return (
    <svg viewBox="0 0 120 130" className={className} aria-hidden>
      <Hanger stroke={stroke} />
      <path
        d="M46 47 30 56l6 13 8-3v26c0 13 7 22 16 22s16-9 16-22V66l8 3 6-13-16-9c-3 5-8 7-14 7s-11-2-14-7z"
        fill={fill}
        stroke={stroke}
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <circle cx="54" cy="108" r="2.4" fill={stroke} />
      <circle cx="66" cy="108" r="2.4" fill={stroke} />
    </svg>
  );
}

export function Shoes({ fill, stroke, className }: Props) {
  return (
    <svg viewBox="0 0 120 130" className={className} aria-hidden>
      <path
        d="M16 98c0-9 5-15 12-15l13-15 11 10c5 5 12 7 21 7h10c8 0 13 5 13 12v5H16z"
        fill={fill}
        stroke={stroke}
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path d="M16 102h80" stroke={stroke} strokeWidth="6" strokeLinecap="round" />
      <path d="M47 76l-6 7M55 80l-5 7" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
      <path d="M58 52a7 7 0 1 1 14 0c0 5-7 10-7 10s-7-5-7-10z" fill={stroke} opacity="0.9" />
    </svg>
  );
}

/** Mannequin enfant stylisé, posé sur son podium, avec l'anneau de rotation 360°. */
export function Mannequin360({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 360" className={className} aria-hidden>
      <defs>
        <linearGradient id="m360-podium" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#ece8e1" />
        </linearGradient>
        <linearGradient id="m360-robe" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#f273cb" />
          <stop offset="1" stopColor="#d9479f" />
        </linearGradient>
      </defs>
      {/* podium */}
      <ellipse cx="160" cy="318" rx="104" ry="22" fill="#d9d3c9" opacity="0.6" />
      <path d="M62 300c0-12 44-22 98-22s98 10 98 22v10c0 12-44 22-98 22s-98-10-98-22z" fill="url(#m360-podium)" stroke="#e2ddd4" />
      <ellipse cx="160" cy="300" rx="98" ry="22" fill="#fff" stroke="#e2ddd4" />
      {/* mannequin : tête, cou, robe, bras, jambes */}
      <rect x="156" y="230" width="8" height="70" rx="4" fill="#c9c2b6" />
      <ellipse cx="160" cy="300" rx="22" ry="5" fill="#c9c2b6" />
      <circle cx="160" cy="70" r="26" fill="#f6efe5" stroke="#e2d8c9" strokeWidth="2" />
      <rect x="153" y="94" width="14" height="14" rx="5" fill="#f6efe5" />
      <path d="M137 108h46l8 34 24 74H105l24-74z" fill="url(#m360-robe)" />
      <path d="M131 142h58" stroke="#a3156f" strokeWidth="5" strokeLinecap="round" opacity="0.5" />
      <path d="M137 112c-14 8-20 30-22 52" stroke="#f6efe5" strokeWidth="11" strokeLinecap="round" fill="none" />
      <path d="M183 112c14 8 20 30 22 52" stroke="#f6efe5" strokeWidth="11" strokeLinecap="round" fill="none" />
      <circle cx="146" cy="176" r="5" fill="#fff" opacity="0.8" />
      <circle cx="172" cy="194" r="5" fill="#fff" opacity="0.8" />
      <circle cx="152" cy="204" r="4" fill="#fff" opacity="0.8" />
    </svg>
  );
}
