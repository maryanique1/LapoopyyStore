"use client";

import { ContactShadows, Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { Shop } from "./shop";

// --- Trajet de la caméra --------------------------------------------------------
// Chaque étape : moment du scroll (0 → 1), position de la caméra, point regardé.

type Key = { t: number; pos: [number, number, number]; look: [number, number, number] };

const LANDSCAPE: Key[] = [
  { t: 0.0, pos: [-1.3, 1.8, 11.2], look: [-2.4, 2.3, 0] },
  { t: 0.16, pos: [0.6, 1.65, 7.4], look: [0.2, 2.15, 0] },
  { t: 0.3, pos: [2.0, 1.55, 3.6], look: [2.0, 1.35, -1] },
  { t: 0.42, pos: [2.0, 1.55, 0.5], look: [1.95, 1.45, -5] },
  { t: 0.56, pos: [2.0, 1.6, -2.7], look: [2.2, 1.75, -7] },
  { t: 0.72, pos: [1.1, 1.6, -3.4], look: [-1.8, 1.55, -6.9] },
  { t: 0.86, pos: [0.6, 1.6, -3.7], look: [-4.6, 1.55, -4.2] },
  { t: 1.0, pos: [1.6, 1.65, -1.9], look: [-2.6, 1.5, -5.7] },
];

const PORTRAIT: Key[] = [
  { t: 0.0, pos: [0.2, 1.7, 14.5], look: [0.0, 0.9, 0] },
  { t: 0.16, pos: [1.0, 1.7, 9.0], look: [0.7, 1.5, 0] },
  { t: 0.3, pos: [2.0, 1.55, 4.4], look: [2.0, 1.35, -1] },
  { t: 0.42, pos: [2.0, 1.55, 0.6], look: [1.95, 1.45, -5] },
  { t: 0.56, pos: [2.2, 1.6, -1.6], look: [2.3, 1.7, -7] },
  { t: 0.72, pos: [1.4, 1.6, -2.6], look: [-1.6, 1.55, -6.9] },
  { t: 0.86, pos: [1.4, 1.6, -3.6], look: [-4.6, 1.55, -4.0] },
  { t: 1.0, pos: [2.4, 1.65, -1.2], look: [-2.4, 1.5, -5.8] },
];

function buildPath(keys: Key[]) {
  return {
    times: keys.map((k) => k.t),
    pos: new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...k.pos)), false, "centripetal"),
    look: new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...k.look)), false, "centripetal"),
  };
}

/** Moment du scroll → position sur la courbe (étapes réparties régulièrement). */
function curveParam(p: number, times: number[]) {
  const n = times.length;
  if (p <= times[0]) return 0;
  if (p >= times[n - 1]) return 1;
  let i = 0;
  while (p > times[i + 1]) i++;
  const local = (p - times[i]) / (times[i + 1] - times[i]);
  const eased = local * 0.6 + local * local * (3 - 2 * local) * 0.4;
  return (i + eased) / (n - 1);
}

const smooth = (p: number, a: number, b: number) => THREE.MathUtils.smoothstep(p, a, b);

function CameraRig({
  progress,
  gateRef,
  doorRef,
  onFrame,
}: {
  progress: RefObject<number>;
  gateRef: RefObject<THREE.Group | null>;
  doorRef: RefObject<THREE.Group | null>;
  onFrame?: (p: number) => void;
}) {
  const size = useThree((s) => s.size);
  const aspect = size.width / size.height;
  const path = useMemo(() => buildPath(aspect < 0.85 ? PORTRAIT : LANDSCAPE), [aspect]);
  const shown = useRef(progress.current ?? 0);
  const look = useMemo(() => new THREE.Vector3(), []);
  // Mouvement réduit (réglage du téléphone) ou capture d'écran automatique : la caméra suit le scroll sans glisser.
  const reduced = useMemo(
    () =>
      typeof window !== "undefined" &&
      (window.matchMedia("(prefers-reduced-motion: reduce)").matches || window.location.search.includes("capture")),
    [],
  );

  useFrame((state, dt) => {
    // Angle de vue adapté à l'écran : plus large en portrait pour garder la façade entière.
    const cam = state.camera as THREE.PerspectiveCamera;
    const fov = aspect < 0.6 ? 70 : aspect < 0.85 ? 62 : aspect < 1.3 ? 54 : 46;
    if (cam.fov !== fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }

    // Le scroll fixe la cible ; la caméra la rejoint en douceur, comme un plan de film.
    const target = progress.current ?? 0;
    shown.current = reduced ? target : THREE.MathUtils.damp(shown.current, target, 3.4, Math.min(dt, 0.05));
    const p = shown.current;
    const u = curveParam(p, path.times);
    cam.position.copy(path.pos.getPoint(u));
    cam.lookAt(path.look.getPoint(u, look));
    if (gateRef.current) gateRef.current.rotation.y = -smooth(p, 0.19, 0.33) * 1.8;
    if (doorRef.current) doorRef.current.rotation.y = -smooth(p, 0.25, 0.4) * 1.7;
    onFrame?.(p);
  });
  return null;
}

// --- Ciel de début de soirée ----------------------------------------------------

function Sky() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          top: { value: new THREE.Color("#0b1d45") },
          mid: { value: new THREE.Color("#1f5aa6") },
          horizon: { value: new THREE.Color("#ffb987") },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 top; uniform vec3 mid; uniform vec3 horizon;
          varying vec3 vDir;
          void main() {
            float h = vDir.y;
            vec3 c = mix(horizon, mid, smoothstep(-0.02, 0.22, h));
            c = mix(c, top, smoothstep(0.22, 0.7, h));
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    [],
  );
  const stars = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pts: number[] = [];
    let s = 42;
    const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 260; i++) {
      const a = rand() * Math.PI * 2;
      const y = 0.35 + rand() * 0.65;
      const r = Math.sqrt(1 - y * y);
      pts.push(Math.cos(a) * r * 70, y * 70, Math.sin(a) * r * 70);
    }
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, []);
  return (
    <group>
      <mesh scale={80} material={material} renderOrder={-1}>
        <sphereGeometry args={[1, 32, 16]} />
      </mesh>
      <points geometry={stars}>
        <pointsMaterial color="#ffffff" size={1.6} sizeAttenuation={false} transparent opacity={0.8} fog={false} />
      </points>
    </group>
  );
}

// --- Lumières -----------------------------------------------------------------

function Lights() {
  return (
    <>
      <hemisphereLight args={["#c3d5ff", "#4a3a2a", 0.85]} />
      <directionalLight position={[-6, 9, 8]} intensity={0.6} color="#c8d8ff" />
      {/* lumière de l'enseigne et de l'applique sur la façade */}
      <pointLight position={[0, 3.0, 3.2]} intensity={16} color="#fff0dc" distance={16} decay={2} />
      {/* éclairage chaud de la boutique */}
      <pointLight position={[-2.2, 2.4, -1.4]} intensity={8} color="#ffd9a8" distance={9} decay={2} />
      <pointLight position={[-2.0, 2.3, -4.6]} intensity={12} color="#ffe2b8" distance={10} decay={2} />
      <pointLight position={[2.4, 2.3, -4.8]} intensity={10} color="#ffe6c4" distance={10} decay={2} />
      <pointLight position={[-3.9, 1.7, -4.3]} intensity={3.5} color="#d4ff8a" distance={4} decay={2} />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={1.2} color="#ffe9cf" position={[0, 6, -2]} rotation-x={Math.PI / 2} scale={[10, 8, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#9fc2ff" position={[0, 4, 12]} scale={[16, 6, 1]} />
        <Lightformer form="ring" intensity={1.5} color="#ffd27a" position={[-5, 2, -4]} scale={2} />
      </Environment>
    </>
  );
}

// --- Canevas ------------------------------------------------------------------

export type SceneProps = {
  progress: RefObject<number>;
  onFrame?: (p: number) => void;
  onReady?: () => void;
  active: boolean;
};

function ReadySignal({ onReady }: { onReady?: () => void }) {
  const sent = useRef(false);
  useFrame(() => {
    if (!sent.current) {
      sent.current = true;
      requestAnimationFrame(() => onReady?.());
    }
  });
  return null;
}

export default function Scene({ progress, onFrame, onReady, active }: SceneProps) {
  const gateRef = useRef<THREE.Group>(null);
  const doorRef = useRef<THREE.Group>(null);
  const [dpr, setDpr] = useState(1.5);

  return (
    <Canvas
      dpr={dpr}
      frameloop={active ? "always" : "never"}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ fov: 46, near: 0.05, far: 160, position: [0.3, 1.8, 12.5] }}
      onCreated={({ gl }) => {
        gl.toneMappingExposure = 1.05;
      }}
    >
      <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(Math.min(2, window.devicePixelRatio))} />
      <fog attach="fog" args={["#3a5f9c", 28, 75]} />
      <Sky />
      <Lights />
      <Suspense fallback={null}>
        <Shop gateRef={gateRef} doorRef={doorRef} />
        <ContactShadows position={[0, 0.012, -3.6]} scale={[9.2, 7.2]} resolution={512} blur={2.4} opacity={0.45} far={1.6} frames={1} />
        <ReadySignal onReady={onReady} />
      </Suspense>
      <CameraRig progress={progress} gateRef={gateRef} doorRef={doorRef} onFrame={onFrame} />
    </Canvas>
  );
}
