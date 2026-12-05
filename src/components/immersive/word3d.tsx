"use client";

import { useLoader } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { FontLoader } from "three/examples/jsm/loaders/FontLoader.js";

export const FONT_URL = "/fonts/fredoka-bold.typeface.json";

type Props = {
  text: string;
  /** Une couleur par lettre (répétée si la liste est plus courte), ou une seule couleur. */
  colors: string | string[];
  size: number;
  depth: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
  align?: "left" | "center";
  letterSpacing?: number;
  /** Lettres rétroéclairées : couleur lumineuse et halo sur le mur. */
  glow?: { intensity: number; halo: THREE.Texture; haloOpacity?: number };
  roughness?: number;
};

/** Mot en lettres 3D (police Fredoka), une couleur par lettre, comme l'enseigne de la boutique. */
export function Word3D({
  text,
  colors,
  size,
  depth,
  position,
  rotation,
  align = "center",
  letterSpacing = 0.02,
  glow,
  roughness = 0.35,
}: Props) {
  const font = useLoader(FontLoader, FONT_URL);

  const { letters, width } = useMemo(() => {
    const scale = size / font.data.resolution;
    const list: { geo: THREE.ExtrudeGeometry; x: number; w: number; color: string }[] = [];
    const palette = Array.isArray(colors) ? colors : [colors];
    let x = 0;
    let colorIndex = 0;
    for (const ch of text) {
      const glyph = font.data.glyphs[ch];
      const advance = (glyph?.ha ?? font.data.resolution * 0.3) * scale;
      if (ch.trim() && glyph) {
        const geo = new THREE.ExtrudeGeometry(font.generateShapes(ch, size), {
          depth,
          bevelEnabled: true,
          bevelThickness: depth * 0.3,
          bevelSize: size * 0.018,
          bevelSegments: 3,
          curveSegments: 8,
        });
        list.push({ geo, x, w: advance, color: palette[colorIndex % palette.length] });
        colorIndex++;
      }
      x += advance + letterSpacing * size;
    }
    return { letters: list, width: x - letterSpacing * size };
  }, [font, text, size, depth, letterSpacing, colors]);

  useEffect(() => () => letters.forEach((l) => l.geo.dispose()), [letters]);

  const offset = align === "center" ? -width / 2 : 0;
  return (
    <group position={position} rotation={rotation}>
      {letters.map((l, i) => (
        <group key={i} position={[l.x + offset, 0, 0]}>
          <mesh geometry={l.geo} castShadow>
            <meshStandardMaterial
              color={l.color}
              emissive={glow ? l.color : "#000000"}
              emissiveIntensity={glow ? glow.intensity : 0}
              roughness={roughness}
              metalness={0}
              toneMapped={!glow}
            />
          </mesh>
          {glow && (
            <mesh position={[l.w / 2, size * 0.36, -0.006]}>
              <planeGeometry args={[size * 2.1, size * 2.1]} />
              <meshBasicMaterial
                map={glow.halo}
                color={l.color}
                transparent
                opacity={glow.haloOpacity ?? 0.6}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
}
