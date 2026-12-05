"use client";

import { RoundedBox } from "@react-three/drei";
import { forwardRef, useMemo, type ComponentProps, type ReactNode, type Ref } from "react";
import * as THREE from "three";
import { Counter, HangingGarment, KidMannequin, PendantLamp, PottedPlant, Sofa, StreetLamp, type GarmentKind, type Pattern } from "./props";
import { floorTexture, glowTexture, grassTexture, paverTexture, plasterTexture, woodPanelTexture } from "./textures";
import { Word3D } from "./word3d";

// Repère : le sol est à y = 0, la façade à z = 0, l'intérieur va de z = 0 à z = -7.
// Largeur de la boutique : x de -4.6 à 4.6. Plafond à 3.2 m.

const LOGO = ["#fddf60", "#fddf60", "#3eb8fd", "#f273cb", "#f273cb", "#3eb8fd", "#9bd189", "#9bd189"];
// Enseigne lumineuse de la façade : les mêmes couleurs, plus vives, comme les vraies lettres éclairées.
const SIGN = ["#ffd23a", "#ffd23a", "#1f9dff", "#ff4fb4", "#ff4fb4", "#1f9dff", "#7fd34e", "#7fd34e"];
const STORE = ["#ff4fb4", "#1f9dff", "#ff4fb4", "#7fd34e", "#ffd23a"];

type Range = [number, number];

function Block({ x, y, z, children, ...mesh }: { x: Range; y: Range; z: Range; children: ReactNode } & Omit<ComponentProps<"mesh">, "position">) {
  return (
    <mesh position={[(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2]} {...mesh}>
      <boxGeometry args={[x[1] - x[0], y[1] - y[0], z[1] - z[0]]} />
      {children}
    </mesh>
  );
}

function useTextures() {
  return useMemo(
    () => ({
      wood: woodPanelTexture(),
      floor: floorTexture(),
      grass: grassTexture(),
      pavers: paverTexture(),
      plaster: plasterTexture(),
      glow: glowTexture(),
    }),
    [],
  );
}

type ShopProps = { gateRef: Ref<THREE.Group>; doorRef: Ref<THREE.Group> };

export function Shop({ gateRef, doorRef }: ShopProps) {
  const tex = useTextures();
  return (
    <group>
      <Street tex={tex} />
      <Facade tex={tex} gateRef={gateRef} doorRef={doorRef} />
      <Interior tex={tex} />
    </group>
  );
}

type Tex = ReturnType<typeof useTextures>;

// --- Rue -------------------------------------------------------------------------

function Street({ tex }: { tex: Tex }) {
  return (
    <group>
      {/* gazon synthétique devant la boutique */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0.8]} receiveShadow>
        <planeGeometry args={[12, 1.6]} />
        <meshStandardMaterial map={tex.grass} roughness={1} />
      </mesh>
      {/* bordure du gazon */}
      <Block x={[-6, 6]} y={[0, 0.08]} z={[1.6, 1.7]}>
        <meshStandardMaterial color="#d9d3c7" roughness={0.9} />
      </Block>
      {/* trottoir en pavés */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 2.95]} receiveShadow>
        <planeGeometry args={[28, 2.5]} />
        <meshStandardMaterial map={tex.pavers} roughness={0.95} />
      </mesh>
      <Block x={[-14, 14]} y={[0, 0.06]} z={[1.7, 4.2]}>
        <meshStandardMaterial color="#b9ab95" />
      </Block>
      <Block x={[-14, 14]} y={[0, 0.16]} z={[4.2, 4.4]}>
        <meshStandardMaterial color="#cfc8bb" roughness={0.9} />
      </Block>
      {/* route */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 22]}>
        <planeGeometry args={[80, 36]} />
        <meshStandardMaterial color="#34373c" roughness={0.95} />
      </mesh>
      {/* terrain autour */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, -20]}>
        <planeGeometry args={[80, 40]} />
        <meshStandardMaterial color="#38532f" roughness={1} />
      </mesh>
      {/* bâtiments voisins */}
      {/* bâtiments voisins, dans la pénombre */}
      <Block x={[-14, -5.1]} y={[0, 3.3]} z={[-9, -1.2]}>
        <meshStandardMaterial color="#5d6478" roughness={0.95} />
      </Block>
      <Block x={[-14.1, -5.0]} y={[3.3, 3.45]} z={[-9, -1.1]}>
        <meshStandardMaterial color="#4b5164" roughness={0.95} />
      </Block>
      {[-12.2, -9.4, -6.8].map((x) => (
        <Block key={x} x={[x - 0.55, x + 0.55]} y={[1.0, 2.3]} z={[-1.22, -1.16]}>
          <meshStandardMaterial color="#141c2e" emissive="#ffc777" emissiveIntensity={x === -9.4 ? 0.8 : 0.03} roughness={0.3} />
        </Block>
      ))}
      <Block x={[5.1, 13]} y={[0, 3.0]} z={[-9, -1.4]}>
        <meshStandardMaterial color="#3d5f8f" roughness={0.9} />
      </Block>
      <Block x={[6.2, 7.4]} y={[0, 2.2]} z={[-1.42, -1.36]}>
        <meshStandardMaterial color="#cfd9e6" emissive="#ffe2b0" emissiveIntensity={0.25} roughness={0.5} />
      </Block>
      <StreetLamp position={[-5.9, 0.06, 2.7]} />
      <PottedPlant position={[4.05, 0.02, 0.55]} />
    </group>
  );
}

// --- Façade ----------------------------------------------------------------------

function Facade({ tex, gateRef, doorRef }: { tex: Tex } & ShopProps) {
  const white = <meshStandardMaterial map={tex.plaster} color="#ffffff" emissive="#fff3e3" emissiveIntensity={0.16} roughness={0.85} />;
  const steel = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#ffffff", emissiveIntensity: 0.22, roughness: 0.35, metalness: 0.1 }),
    [],
  );
  const glass = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#bfe3ff",
        transparent: true,
        opacity: 0.14,
        roughness: 0.04,
        metalness: 0.3,
        envMapIntensity: 2.5,
        depthWrite: false,
      }),
    [],
  );

  return (
    <group>
      {/* mur de façade, percé de la vitrine et de la porte */}
      <Block x={[-4.6, -3.7]} y={[0, 2.75]} z={[-0.22, 0]}>{white}</Block>
      <Block x={[-3.7, -0.5]} y={[0, 0.5]} z={[-0.22, 0]}>{white}</Block>
      <Block x={[-0.5, 1.3]} y={[0, 2.75]} z={[-0.22, 0]}>{white}</Block>
      <Block x={[2.7, 4.6]} y={[0, 2.75]} z={[-0.22, 0]}>{white}</Block>
      <Block x={[-3.7, -0.5]} y={[2.5, 2.75]} z={[-0.22, 0]}>{white}</Block>
      <Block x={[1.3, 2.7]} y={[2.45, 2.75]} z={[-0.22, 0]}>{white}</Block>
      {/* soubassement gris */}
      <Block x={[-4.62, 4.62]} y={[0, 0.12]} z={[-0.22, 0.03]}>
        <meshStandardMaterial color="#9aa0a6" roughness={0.8} />
      </Block>

      {/* bandeau de l'enseigne */}
      <Block x={[-4.75, 4.75]} y={[2.85, 4.3]} z={[-0.22, 0.26]}>{white}</Block>
      <Block x={[-4.75, 4.75]} y={[2.75, 2.87]} z={[-0.22, 0.5]}>
        <meshStandardMaterial color="#c9cdd2" roughness={0.6} metalness={0.2} />
      </Block>
      <Block x={[-4.8, 4.8]} y={[4.3, 4.4]} z={[-0.25, 0.3]}>
        <meshStandardMaterial color="#e6e6e6" roughness={0.7} />
      </Block>

      {/* enseigne lumineuse */}
      <Word3D text="Lapoopyy" colors={SIGN} size={0.82} depth={0.12} position={[0, 3.46, 0.272]} glow={{ intensity: 0.9, halo: tex.glow, haloOpacity: 0.55 }} letterSpacing={0.04} />
      <Word3D text="- Store -" colors={STORE} size={0.34} depth={0.08} position={[0, 3.0, 0.272]} glow={{ intensity: 0.9, halo: tex.glow, haloOpacity: 0.4 }} letterSpacing={0.08} />

      {/* applique au-dessus de la vitrine */}
      <mesh position={[-2.1, 2.735, 0.25]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.14, 0.14, 0.03, 24]} />
        <meshStandardMaterial color="#ffffff" emissive="#fff1d0" emissiveIntensity={3} toneMapped={false} />
      </mesh>
      <mesh position={[-2.1, 2.3, 0.03]}>
        <planeGeometry args={[2.6, 1.4]} />
        <meshBasicMaterial map={tex.glow} color="#fff0cc" transparent opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>

      {/* vitrine : vitre et grille blanche */}
      <mesh position={[-2.1, 1.5, -0.12]} material={glass}>
        <planeGeometry args={[3.2, 2.0]} />
      </mesh>
      <Grille x={[-3.7, -0.5]} y={[0.5, 2.5]} z={0.04} cols={10} rows={[1.05, 1.55, 2.0]} material={steel} />

      {/* portail grillagé (s'ouvre vers l'extérieur) */}
      <group ref={gateRef} position={[1.3, 0, 0.06]}>
        <Grille x={[0, 1.4]} y={[0.02, 2.42]} z={0} cols={6} rows={[0.6, 1.2, 1.8]} material={steel} />
        <mesh position={[1.25, 1.15, 0.05]} material={steel}>
          <boxGeometry args={[0.03, 0.18, 0.06]} />
        </mesh>
      </group>

      {/* porte vitrée (s'ouvre vers l'intérieur) */}
      <group ref={doorRef} position={[2.7, 0, -0.12]}>
        <mesh position={[-0.7, 1.23, 0]} material={glass}>
          <planeGeometry args={[1.32, 2.36]} />
        </mesh>
        {[
          [-0.7, 0.04, 1.4, 0.08],
          [-0.7, 2.42, 1.4, 0.06],
          [-0.02, 1.23, 0.05, 2.42],
          [-1.38, 1.23, 0.05, 2.42],
        ].map(([x, y, w, h], i) => (
          <mesh key={i} position={[x, y, 0]}>
            <boxGeometry args={[w, h, 0.05]} />
            <meshStandardMaterial color="#c7cbd0" metalness={0.75} roughness={0.3} />
          </mesh>
        ))}
        <mesh position={[-1.22, 1.1, 0.07]}>
          <capsuleGeometry args={[0.016, 0.5, 4, 8]} />
          <meshStandardMaterial color="#e8e8e8" metalness={1} roughness={0.15} />
        </mesh>
      </group>
      {/* seuil */}
      <Block x={[1.3, 2.7]} y={[0, 0.05]} z={[-0.22, 0.12]}>
        <meshStandardMaterial color="#8d9299" roughness={0.7} />
      </Block>
    </group>
  );
}

function Grille({ x, y, z, cols, rows, material }: { x: Range; y: Range; z: number; cols: number; rows: number[]; material: THREE.Material }) {
  const t = 0.045;
  const w = x[1] - x[0];
  const h = y[1] - y[0];
  const cx = (x[0] + x[1]) / 2;
  const cy = (y[0] + y[1]) / 2;
  const bars: [number, number, number, number][] = [
    [cx, y[0] + t / 2, w, t],
    [cx, y[1] - t / 2, w, t],
    [x[0] + t / 2, cy, t, h],
    [x[1] - t / 2, cy, t, h],
  ];
  for (let i = 1; i < cols; i++) bars.push([x[0] + (w * i) / cols, cy, t * 0.6, h]);
  for (const ry of rows) bars.push([cx, ry, w, t * 0.6]);
  return (
    <group>
      {bars.map(([bx, by, bw, bh], i) => (
        <mesh key={i} position={[bx, by, z]} material={material}>
          <boxGeometry args={[bw, bh, 0.04]} />
        </mesh>
      ))}
    </group>
  );
}

// --- Intérieur -------------------------------------------------------------------

const RAIL: { kind: GarmentKind; color: string; pattern?: Pattern; accent?: string }[] = [
  { kind: "robe", color: "#ffd1e6", pattern: "pois", accent: "#ffffff" },
  { kind: "tshirt", color: "#fddf60" },
  { kind: "robe", color: "#bfe6ff" },
  { kind: "tshirt", color: "#ffffff", pattern: "rayures", accent: "#3eb8fd" },
  { kind: "robe", color: "#c8ec9e", pattern: "carreaux", accent: "#ffffff" },
  { kind: "tshirt", color: "#f273cb" },
  { kind: "robe", color: "#fff3c4" },
  { kind: "tshirt", color: "#9bd189" },
  { kind: "robe", color: "#ff9fb8", pattern: "pois", accent: "#fff6d8" },
];

const GREEN_WALL: { kind: GarmentKind; color: string; pattern?: Pattern; accent?: string }[] = [
  { kind: "body", color: "#ffffff", pattern: "pois", accent: "#f273cb" },
  { kind: "tshirt", color: "#bfe6ff" },
  { kind: "body", color: "#ffe3ef" },
  { kind: "tshirt", color: "#ffffff", pattern: "rayures", accent: "#ff8a3d" },
  { kind: "body", color: "#e6f6ff", pattern: "rayures", accent: "#3eb8fd" },
  { kind: "short", color: "#f3e3c8" },
  { kind: "robe", color: "#ffc6dd" },
  { kind: "short", color: "#4a6fa5" },
  { kind: "tshirt", color: "#fddf60", pattern: "pois", accent: "#ffffff" },
  { kind: "robe", color: "#c8ec9e" },
  { kind: "body", color: "#fff6d8" },
  { kind: "short", color: "#ffb37a" },
  { kind: "tshirt", color: "#ffffff", pattern: "carreaux", accent: "#9bd189" },
  { kind: "robe", color: "#bfe6ff", pattern: "pois", accent: "#ffffff" },
  { kind: "short", color: "#f273cb" },
];

function Interior({ tex }: { tex: Tex }) {
  const white = <meshStandardMaterial color="#fbfbfa" roughness={0.9} />;
  return (
    <group>
      {/* sol, plafond, murs */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, -3.6]} receiveShadow>
        <planeGeometry args={[9.2, 7.2]} />
        <meshStandardMaterial map={tex.floor} roughness={0.7} />
      </mesh>
      <Block x={[-4.6, 4.6]} y={[3.2, 3.3]} z={[-7, -0.22]}>{white}</Block>
      <Block x={[-4.8, -4.6]} y={[0, 3.3]} z={[-7.2, 0]}>{white}</Block>
      <Block x={[4.6, 4.8]} y={[0, 3.3]} z={[-7.2, 0]}>{white}</Block>
      <Block x={[-4.8, 4.8]} y={[0, 3.3]} z={[-7.2, -7]}>{white}</Block>

      {/* spots du plafond */}
      {[-3.2, -1.2, 0.8, 2.8].flatMap((x) =>
        [-1.8, -4.2, -6.2].map((z) => (
          <mesh key={`${x}${z}`} position={[x, 3.195, z]} rotation={[Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.07, 16]} />
            <meshStandardMaterial color="#ffffff" emissive="#fff4dc" emissiveIntensity={4} toneMapped={false} side={THREE.DoubleSide} />
          </mesh>
        )),
      )}
      <PendantLamp position={[1.6, 3.18, -3.8]} />

      {/* mur en bois avec le logo en relief, canapé et comptoir */}
      <mesh position={[2.2, 1.6, -6.985]}>
        <planeGeometry args={[4.8, 3.2]} />
        <meshStandardMaterial map={tex.wood} roughness={0.55} />
      </mesh>
      <Word3D text="Lapoopyy" colors={LOGO} size={0.5} depth={0.05} position={[2.3, 2.15, -6.97]} letterSpacing={0.04} roughness={0.3} />
      <Word3D text="- Store -" colors={["#3eb8fd", "#f273cb", "#3eb8fd", "#f273cb", "#3eb8fd"]} size={0.22} depth={0.04} position={[2.3, 1.78, -6.97]} letterSpacing={0.08} roughness={0.3} />
      <Sofa position={[2.6, 0, -6.45]} />
      <Counter position={[0.45, 0, -6.35]} wood={tex.wood} />

      {/* mur orange : étagères, portant, cases */}
      <Block x={[-4.6, -0.2]} y={[0, 3.2]} z={[-7, -6.96]}>
        <meshStandardMaterial color="#f26b1d" roughness={0.75} />
      </Block>
      <Block x={[-0.24, -0.18]} y={[0.1, 3.1]} z={[-6.98, -6.9]}>
        <meshStandardMaterial color="#ffffff" emissive="#fff2d6" emissiveIntensity={3} toneMapped={false} />
      </Block>
      <Block x={[-4.5, -0.3]} y={[2.36, 2.42]} z={[-6.96, -6.55]}>
        <meshStandardMaterial map={tex.wood} color="#f2c38f" roughness={0.6} />
      </Block>
      {[
        [-4.05, 0.42, "#bfe6ff"],
        [-3.45, 0.36, "#ffffff"],
        [-2.85, 0.44, "#ffd1e6"],
        [-2.2, 0.34, "#c8ec9e"],
        [-1.55, 0.42, "#fff3c4"],
        [-0.85, 0.38, "#ffffff"],
      ].map(([x, h, c]) => (
        <RoundedBox key={x as number} args={[0.42, (h as number) * 0.62, 0.3]} radius={0.02} position={[x as number, 2.42 + ((h as number) * 0.62) / 2, -6.78]}>
          <meshStandardMaterial color={c as string} roughness={0.6} />
        </RoundedBox>
      ))}
      <mesh position={[-2.4, 2.18, -6.62]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.018, 0.018, 4.0, 10]} />
        <meshStandardMaterial color="#dcdfe3" metalness={0.9} roughness={0.2} />
      </mesh>
      {RAIL.map((g, i) => (
        <HangingGarment key={i} {...g} position={[-4.15 + i * 0.44, 2.12, -6.6 + (i % 2) * 0.03]} scale={0.95} />
      ))}
      <Block x={[-4.5, -0.3]} y={[0, 0.95]} z={[-6.96, -6.5]}>
        <meshStandardMaterial color="#f7f3ee" roughness={0.6} />
      </Block>
      {[-4.0, -3.15, -2.3, -1.45, -0.7].flatMap((x, i) =>
        [0.18, 0.58].map((y, j) => (
          <RoundedBox key={`${i}${j}`} args={[0.6, 0.28, 0.08]} radius={0.03} position={[x, y + 0.14, -6.47]}>
            <meshStandardMaterial color={["#ffd1e6", "#bfe6ff", "#fff3c4", "#c8ec9e", "#ffffff"][(i + j) % 5]} roughness={0.85} />
          </RoundedBox>
        )),
      )}

      {/* mur vert anis rétroéclairé, à gauche */}
      <GreenWall />

      {/* vitrine : estrade et mannequins enfants tournés vers la rue */}
      <Block x={[-3.6, -0.6]} y={[0, 0.32]} z={[-1.0, -0.3]}>
        <meshStandardMaterial color="#f7f7f7" roughness={0.4} />
      </Block>
      <KidMannequin position={[-3.15, 0.32, -0.65]} height={1.05} top="#ff8a3d" bottom="#ffffff" />
      <KidMannequin position={[-2.45, 0.32, -0.62]} height={1.2} top="#4a6fa5" bottom="#3d5f93" gold />
      <KidMannequin position={[-1.75, 0.32, -0.66]} height={1.0} top="#c8ec9e" bottom="#c8ec9e" dress />
      <KidMannequin position={[-1.08, 0.32, -0.62]} height={1.12} top="#ffd1e6" bottom="#ffffff" />
      <KidMannequin position={[-3.7, 0, -2.2]} rotation={[0, Math.PI / 2.4, 0]} height={1.25} top="#ff8a3d" bottom="#f3e3c8" gold />
    </group>
  );
}

const GreenWall = forwardRef<THREE.Group>(function GreenWall(_, ref) {
  const cols = 5;
  const z0 = -6.15;
  const step = 0.92;
  return (
    <group ref={ref}>
      {/* fond vert lumineux */}
      <Block x={[-4.6, -4.56]} y={[0.3, 2.75]} z={[-6.6, -1.9]}>
        <meshStandardMaterial color="#9ccc3a" emissive="#a8d84a" emissiveIntensity={0.35} roughness={0.6} />
      </Block>
      {/* cadre et bandeau haut */}
      <Block x={[-4.6, -4.3]} y={[2.75, 3.2]} z={[-6.7, -1.8]}>
        <meshStandardMaterial color="#8fc13a" roughness={0.6} />
      </Block>
      <Block x={[-4.6, -4.32]} y={[0, 0.3]} z={[-6.7, -1.8]}>
        <meshStandardMaterial color="#ffffff" roughness={0.5} />
      </Block>
      {[-6.62, -1.88].map((z) => (
        <Block key={z} x={[-4.6, -4.34]} y={[0.3, 2.75]} z={[z - 0.06, z + 0.06]}>
          <meshStandardMaterial color="#8fc13a" roughness={0.6} />
        </Block>
      ))}
      {/* bandes LED */}
      {[-6.54, -1.96].map((z) => (
        <Block key={z} x={[-4.34, -4.32]} y={[0.35, 2.7]} z={[z - 0.02, z + 0.02]}>
          <meshStandardMaterial color="#ffffff" emissive="#fff6c8" emissiveIntensity={4} toneMapped={false} />
        </Block>
      ))}
      {[-6.1, -5.0, -3.9, -2.8].map((z) => (
        <mesh key={z} position={[-4.45, 2.74, z]} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.05, 12]} />
          <meshStandardMaterial color="#ffffff" emissive="#fffbe8" emissiveIntensity={4} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {/* pièces suspendues, 3 rangées */}
      {GREEN_WALL.map((g, i) => {
        const row = Math.floor(i / cols);
        const col = i % cols;
        return (
          <HangingGarment
            key={i}
            {...g}
            position={[-4.42, 2.6 - row * 0.78, z0 + col * step]}
            rotation={[0, Math.PI / 2, 0]}
            scale={0.92}
          />
        );
      })}
    </group>
  );
});
