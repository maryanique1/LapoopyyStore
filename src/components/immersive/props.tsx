"use client";

import { RoundedBox } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";

// --- Vêtements -----------------------------------------------------------------

export type GarmentKind = "tshirt" | "robe" | "short" | "body";
export type Pattern = "uni" | "rayures" | "pois" | "carreaux";

function garmentShape(kind: GarmentKind) {
  const s = new THREE.Shape();
  switch (kind) {
    case "tshirt":
      s.moveTo(-0.07, 0);
      s.quadraticCurveTo(0, -0.06, 0.07, 0);
      s.lineTo(0.16, -0.02);
      s.lineTo(0.25, -0.12);
      s.lineTo(0.2, -0.19);
      s.lineTo(0.15, -0.14);
      s.lineTo(0.15, -0.46);
      s.quadraticCurveTo(0, -0.48, -0.15, -0.46);
      s.lineTo(-0.15, -0.14);
      s.lineTo(-0.2, -0.19);
      s.lineTo(-0.25, -0.12);
      s.lineTo(-0.16, -0.02);
      break;
    case "robe":
      s.moveTo(-0.06, 0);
      s.quadraticCurveTo(0, -0.05, 0.06, 0);
      s.lineTo(0.11, -0.01);
      s.lineTo(0.12, -0.17);
      s.quadraticCurveTo(0.2, -0.38, 0.26, -0.58);
      s.quadraticCurveTo(0, -0.63, -0.26, -0.58);
      s.quadraticCurveTo(-0.2, -0.38, -0.12, -0.17);
      s.lineTo(-0.11, -0.01);
      break;
    case "short":
      s.moveTo(-0.16, 0);
      s.lineTo(0.16, 0);
      s.lineTo(0.18, -0.3);
      s.lineTo(0.03, -0.32);
      s.lineTo(0, -0.13);
      s.lineTo(-0.03, -0.32);
      s.lineTo(-0.18, -0.3);
      break;
    case "body":
      s.moveTo(-0.05, 0);
      s.quadraticCurveTo(0, -0.04, 0.05, 0);
      s.lineTo(0.12, -0.01);
      s.lineTo(0.19, -0.08);
      s.lineTo(0.15, -0.14);
      s.lineTo(0.11, -0.11);
      s.lineTo(0.11, -0.3);
      s.quadraticCurveTo(0.07, -0.37, 0.03, -0.39);
      s.lineTo(-0.03, -0.39);
      s.quadraticCurveTo(-0.07, -0.37, -0.11, -0.3);
      s.lineTo(-0.11, -0.11);
      s.lineTo(-0.15, -0.14);
      s.lineTo(-0.19, -0.08);
      s.lineTo(-0.12, -0.01);
      break;
  }
  s.closePath();
  return s;
}

const geometryCache = new Map<GarmentKind, THREE.ExtrudeGeometry>();
function garmentGeometry(kind: GarmentKind) {
  let g = geometryCache.get(kind);
  if (!g) {
    // Pièces « gonflées » façon illustration 3D : bords arrondis et épaisseur visible.
    g = new THREE.ExtrudeGeometry(garmentShape(kind), {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.028,
      bevelSize: 0.018,
      bevelSegments: 5,
      curveSegments: 12,
    });
    g.translate(0, 0, -0.02);
    geometryCache.set(kind, g);
  }
  return g;
}

const patternCache = new Map<string, THREE.CanvasTexture>();
function patternTexture(pattern: Exclude<Pattern, "uni">, base: string, accent: string) {
  const key = `${pattern}-${base}-${accent}`;
  let t = patternCache.get(key);
  if (!t) {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d")!;
    g.fillStyle = base;
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = accent;
    if (pattern === "rayures") {
      g.fillRect(0, 0, 64, 22);
    } else if (pattern === "pois") {
      for (const [x, y] of [[16, 16], [48, 48], [48, 16], [16, 48]]) {
        g.beginPath();
        g.arc(x, y, 7, 0, Math.PI * 2);
        g.fill();
      }
    } else {
      g.globalAlpha = 0.55;
      g.fillRect(0, 0, 64, 24);
      g.fillRect(0, 0, 24, 64);
    }
    t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(9, 9);
    t.colorSpace = THREE.SRGBColorSpace;
    patternCache.set(key, t);
  }
  return t;
}

/** Cintre noir (barre + crochet). */
export function Hanger({ color = "#2a2a2e" }: { color?: string }) {
  return (
    <group>
      <mesh position={[0, 0.06, 0]} rotation={[0, 0, Math.PI]}>
        <torusGeometry args={[0.03, 0.005, 6, 16, Math.PI * 1.3]} />
        <meshStandardMaterial color="#c9ccd1" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position={[0.1, -0.005, 0]} rotation={[0, 0, -0.32]}>
        <capsuleGeometry args={[0.008, 0.2, 3, 6]} />
        <meshStandardMaterial color={color} roughness={0.5} />
      </mesh>
      <mesh position={[-0.1, -0.005, 0]} rotation={[0, 0, 0.32]}>
        <capsuleGeometry args={[0.008, 0.2, 3, 6]} />
        <meshStandardMaterial color={color} roughness={0.5} />
      </mesh>
    </group>
  );
}

type GarmentProps = {
  kind: GarmentKind;
  color: string;
  pattern?: Pattern;
  accent?: string;
  bag?: boolean;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
};

/** Pièce suspendue à son cintre, dans sa housse transparente comme en boutique. */
export function HangingGarment({ kind, color, pattern = "uni", accent = "#ffffff", bag = true, position, rotation, scale = 1 }: GarmentProps) {
  const geometry = garmentGeometry(kind);
  const map = pattern === "uni" ? null : patternTexture(pattern, color, accent);
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <Hanger />
      <mesh geometry={geometry} position={[0, -0.01, 0]} castShadow>
        <meshStandardMaterial color={pattern === "uni" ? color : "#ffffff"} map={map} roughness={0.85} />
      </mesh>
      {bag && (
        <mesh position={[0, -0.3, 0]}>
          <boxGeometry args={[0.56, 0.68, 0.1]} />
          <meshStandardMaterial
            color="#ffffff"
            transparent
            opacity={0.1}
            roughness={0.05}
            metalness={0.1}
            envMapIntensity={2.5}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
}

// --- Mannequin enfant ------------------------------------------------------------

type MannequinProps = {
  position?: [number, number, number];
  rotation?: [number, number, number];
  height?: number;
  top: string;
  bottom: string;
  dress?: boolean;
  gold?: boolean;
};

/** Mannequin enfant de vitrine : corps blanc brillant, tête blanche ou dorée. */
export function KidMannequin({ position, rotation, height = 1.15, top, bottom, dress, gold }: MannequinProps) {
  const k = height / 1.15;
  const skin = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#f5f5f2", roughness: 0.25, metalness: 0.05 }),
    [],
  );
  const head = useMemo(
    () =>
      gold
        ? new THREE.MeshStandardMaterial({ color: "#d9a441", roughness: 0.25, metalness: 0.9 })
        : skin,
    [gold, skin],
  );
  return (
    <group position={position} rotation={rotation} scale={k}>
      {/* socle */}
      <mesh position={[0, 0.01, 0]} receiveShadow>
        <cylinderGeometry args={[0.16, 0.18, 0.02, 24]} />
        <meshStandardMaterial color="#d8dade" metalness={0.7} roughness={0.3} />
      </mesh>
      {/* jambes */}
      {[-0.055, 0.055].map((x) => (
        <mesh key={x} position={[x, 0.28, 0]} material={skin} castShadow>
          <capsuleGeometry args={[0.04, 0.42, 4, 10]} />
        </mesh>
      ))}
      {/* bas : short ou jupe */}
      {dress ? (
        <mesh position={[0, 0.5, 0]} castShadow>
          <coneGeometry args={[0.2, 0.32, 24, 1, true]} />
          <meshStandardMaterial color={bottom} roughness={0.8} side={THREE.DoubleSide} />
        </mesh>
      ) : (
        <mesh position={[0, 0.5, 0]} castShadow>
          <cylinderGeometry args={[0.12, 0.13, 0.2, 20]} />
          <meshStandardMaterial color={bottom} roughness={0.8} />
        </mesh>
      )}
      {/* buste habillé */}
      <mesh position={[0, 0.74, 0]} castShadow>
        <capsuleGeometry args={[0.115, 0.22, 6, 16]} />
        <meshStandardMaterial color={top} roughness={0.8} />
      </mesh>
      {/* bras */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.15, 0.82, 0]} rotation={[0, 0, side * 0.18]}>
          <mesh position={[0, -0.05, 0]} castShadow>
            <capsuleGeometry args={[0.042, 0.1, 4, 10]} />
            <meshStandardMaterial color={top} roughness={0.8} />
          </mesh>
          <mesh position={[0, -0.2, 0]} material={skin} castShadow>
            <capsuleGeometry args={[0.032, 0.16, 4, 10]} />
          </mesh>
        </group>
      ))}
      {/* cou et tête */}
      <mesh position={[0, 0.93, 0]} material={skin}>
        <cylinderGeometry args={[0.035, 0.04, 0.06, 12]} />
      </mesh>
      <mesh position={[0, 1.04, 0]} material={head} castShadow>
        <sphereGeometry args={[0.105, 24, 24]} />
      </mesh>
    </group>
  );
}

// --- Mobilier ------------------------------------------------------------------

/** Canapé en tissu brun foncé avec ses deux coussins crème. */
export function Sofa({ position, rotation }: { position?: [number, number, number]; rotation?: [number, number, number] }) {
  const fabric = "#3a3030";
  return (
    <group position={position} rotation={rotation}>
      <RoundedBox args={[2.0, 0.42, 0.85]} radius={0.08} position={[0, 0.3, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={fabric} roughness={0.95} />
      </RoundedBox>
      <RoundedBox args={[2.0, 0.55, 0.22]} radius={0.09} position={[0, 0.72, -0.33]} castShadow>
        <meshStandardMaterial color={fabric} roughness={0.95} />
      </RoundedBox>
      {[-1, 1].map((s) => (
        <RoundedBox key={s} args={[0.2, 0.32, 0.85]} radius={0.08} position={[s * 1.0, 0.62, 0]} castShadow>
          <meshStandardMaterial color={fabric} roughness={0.95} />
        </RoundedBox>
      ))}
      <RoundedBox args={[1.66, 0.12, 0.66]} radius={0.05} position={[0, 0.56, 0.05]} receiveShadow>
        <meshStandardMaterial color="#463a3a" roughness={0.95} />
      </RoundedBox>
      <RoundedBox args={[0.42, 0.4, 0.14]} radius={0.06} position={[0.42, 0.86, -0.12]} rotation={[-0.25, -0.15, 0.08]} castShadow>
        <meshStandardMaterial color="#f1ead9" roughness={0.9} />
      </RoundedBox>
      <RoundedBox args={[0.42, 0.4, 0.14]} radius={0.06} position={[0.6, 0.72, 0.08]} rotation={[-1.1, 0.1, -0.2]} castShadow>
        <meshStandardMaterial color="#f6f0e2" roughness={0.9} />
      </RoundedBox>
    </group>
  );
}

/** Comptoir blanc, plateau en bois, avec le petit routeur et sa pancarte. */
export function Counter({ position, rotation, wood }: { position?: [number, number, number]; rotation?: [number, number, number]; wood: THREE.Texture }) {
  return (
    <group position={position} rotation={rotation}>
      <RoundedBox args={[1.1, 1.0, 0.6]} radius={0.03} position={[0, 0.5, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#f7f7f8" roughness={0.4} />
      </RoundedBox>
      <RoundedBox args={[1.18, 0.05, 0.66]} radius={0.015} position={[0, 1.02, 0]} castShadow>
        <meshStandardMaterial map={wood} color="#e3b47a" roughness={0.45} />
      </RoundedBox>
      <RoundedBox args={[0.22, 0.05, 0.14]} radius={0.015} position={[-0.25, 1.07, -0.1]}>
        <meshStandardMaterial color="#ffffff" roughness={0.3} />
      </RoundedBox>
      {[-0.33, -0.17].map((x) => (
        <mesh key={x} position={[x, 1.2, -0.13]}>
          <cylinderGeometry args={[0.008, 0.008, 0.24, 6]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
      ))}
      <mesh position={[0.25, 1.11, -0.05]} rotation={[-0.15, 0, 0]}>
        <boxGeometry args={[0.14, 0.14, 0.01]} />
        <meshStandardMaterial color="#ffffff" roughness={0.4} />
      </mesh>
    </group>
  );
}

/** Suspension aux pampilles de cristal, allumée. */
export function PendantLamp({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh>
        <cylinderGeometry args={[0.26, 0.26, 0.04, 32]} />
        <meshStandardMaterial color="#f4f4f4" roughness={0.3} />
      </mesh>
      {[0, 1, 2].map((i) => {
        const a = (i / 3) * Math.PI * 2;
        const drop = 0.32 + i * 0.1;
        return (
          <group key={i} position={[Math.cos(a) * 0.13, 0, Math.sin(a) * 0.13]}>
            <mesh position={[0, -drop / 2, 0]}>
              <cylinderGeometry args={[0.004, 0.004, drop, 4]} />
              <meshStandardMaterial color="#d0d0d0" metalness={0.8} roughness={0.2} />
            </mesh>
            <mesh position={[0, -drop - 0.06, 0]}>
              <octahedronGeometry args={[0.075, 0]} />
              <meshStandardMaterial color="#ffd27a" emissive="#ffb84d" emissiveIntensity={2.2} roughness={0.1} toneMapped={false} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/** Petite plante en bac bois, à côté de l'entrée. */
export function PottedPlant({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <RoundedBox args={[0.5, 0.7, 0.5]} radius={0.03} position={[0, 0.35, 0]} castShadow>
        <meshStandardMaterial color="#6b4a2f" roughness={0.9} />
      </RoundedBox>
      <mesh position={[0, 0.9, 0]}>
        <cylinderGeometry args={[0.025, 0.035, 0.5, 6]} />
        <meshStandardMaterial color="#7a5a3a" roughness={0.9} />
      </mesh>
      {[
        [0, 1.25, 0, 0.28],
        [0.18, 1.12, 0.05, 0.2],
        [-0.16, 1.15, -0.04, 0.2],
        [0.05, 1.45, -0.05, 0.18],
      ].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} castShadow>
          <icosahedronGeometry args={[r, 1]} />
          <meshStandardMaterial color={i % 2 ? "#5fae4e" : "#7cc45f"} roughness={0.8} flatShading />
        </mesh>
      ))}
    </group>
  );
}

/** Lampadaire de rue, tête allumée. */
export function StreetLamp({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.1, 0]}>
        <cylinderGeometry args={[0.16, 0.2, 0.2, 16]} />
        <meshStandardMaterial color="#9a9ea4" roughness={0.6} />
      </mesh>
      <mesh position={[0, 3, 0]}>
        <cylinderGeometry args={[0.05, 0.08, 6, 12]} />
        <meshStandardMaterial color="#8d9198" roughness={0.5} metalness={0.4} />
      </mesh>
      <mesh position={[0.4, 5.95, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.03, 0.03, 0.8, 8]} />
        <meshStandardMaterial color="#8d9198" />
      </mesh>
      <mesh position={[0.78, 5.88, 0]}>
        <boxGeometry args={[0.4, 0.08, 0.2]} />
        <meshStandardMaterial color="#fff4d6" emissive="#ffe3a3" emissiveIntensity={3} toneMapped={false} />
      </mesh>
    </group>
  );
}
