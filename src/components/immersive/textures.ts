import * as THREE from "three";

// Textures dessinées dans le navigateur : rien à télécharger, rendu net à toutes les tailles.

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function canvas(size: number) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return [c, c.getContext("2d")!] as const;
}

function finish(c: HTMLCanvasElement, repeat: [number, number] = [1, 1], color = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Lambris en bois chaud (mur du logo), lames verticales. */
export function woodPanelTexture() {
  const [c, g] = canvas(1024);
  const rand = rng(7);
  const planks = 8;
  const w = 1024 / planks;
  for (let i = 0; i < planks; i++) {
    const tone = 0.9 + rand() * 0.18;
    g.fillStyle = `rgb(${190 * tone},${138 * tone},${86 * tone})`;
    g.fillRect(i * w, 0, w, 1024);
    // veinage
    for (let k = 0; k < 26; k++) {
      const x0 = i * w + rand() * w;
      g.strokeStyle = `rgba(${110 + rand() * 30},${70 + rand() * 20},${35},${0.05 + rand() * 0.07})`;
      g.lineWidth = 1 + rand() * 1.5;
      g.beginPath();
      const freq = 140 + rand() * 120;
      const amp = 1.5 + rand() * 2;
      for (let y = 0; y <= 1024; y += 16) {
        const x = x0 + Math.sin(y / freq + k) * amp;
        if (y === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
    // nœuds
    if (rand() > 0.5) {
      const ky = rand() * 1024;
      const grad = g.createRadialGradient(i * w + w / 2, ky, 2, i * w + w / 2, ky, 18);
      grad.addColorStop(0, "rgba(80,45,20,0.45)");
      grad.addColorStop(1, "rgba(80,45,20,0)");
      g.fillStyle = grad;
      g.fillRect(i * w, ky - 20, w, 40);
    }
    g.fillStyle = "rgba(60,35,15,0.35)";
    g.fillRect(i * w, 0, 2, 1024);
  }
  return finish(c);
}

/** Parquet gris (sol de la boutique), lames horizontales décalées. */
export function floorTexture() {
  const [c, g] = canvas(1024);
  const rand = rng(11);
  const rows = 10;
  const h = 1024 / rows;
  for (let r = 0; r < rows; r++) {
    let x = -rand() * 400;
    while (x < 1024) {
      const len = 300 + rand() * 260;
      const tone = 0.86 + rand() * 0.16;
      g.fillStyle = `rgb(${150 * tone},${148 * tone},${145 * tone})`;
      g.fillRect(x, r * h, len, h);
      for (let k = 0; k < 6; k++) {
        g.fillStyle = `rgba(90,88,85,${0.05 + rand() * 0.08})`;
        g.fillRect(x, r * h + rand() * h, len, 1 + rand() * 2);
      }
      g.fillStyle = "rgba(70,70,70,0.45)";
      g.fillRect(x, r * h, 2, h);
      x += len;
    }
    g.fillStyle = "rgba(60,60,60,0.5)";
    g.fillRect(0, r * h, 1024, 2);
  }
  return finish(c, [3, 3]);
}

/** Gazon synthétique. */
export function grassTexture() {
  const [c, g] = canvas(512);
  const rand = rng(3);
  g.fillStyle = "#3f9b3a";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const v = rand();
    g.fillStyle = v > 0.6 ? "rgba(120,200,90,0.55)" : v > 0.3 ? "rgba(40,120,40,0.5)" : "rgba(90,170,70,0.5)";
    const x = rand() * 512;
    const y = rand() * 512;
    g.fillRect(x, y, 1.5, 3 + rand() * 5);
  }
  return finish(c, [6, 2]);
}

/** Pavés autobloquants beige du trottoir. */
export function paverTexture() {
  const [c, g] = canvas(512);
  const rand = rng(5);
  g.fillStyle = "#9c9286";
  g.fillRect(0, 0, 512, 512);
  const bw = 64;
  const bh = 32;
  for (let row = 0; row < 512 / bh; row++) {
    const off = row % 2 ? bw / 2 : 0;
    for (let col = -1; col < 512 / bw + 1; col++) {
      const tone = 0.9 + rand() * 0.14;
      g.fillStyle = `rgb(${214 * tone},${200 * tone},${178 * tone})`;
      const x = col * bw + off + 2;
      const y = row * bh + 2;
      g.beginPath();
      g.roundRect(x, y, bw - 4, bh - 4, 6);
      g.fill();
    }
  }
  return finish(c, [5, 3]);
}

/** Halo lumineux (dégradé radial), pour les lettres rétroéclairées et les lampes. */
export function glowTexture() {
  const [c, g] = canvas(256);
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "rgba(255,255,255,0.55)");
  grad.addColorStop(0.6, "rgba(255,255,255,0.12)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  return finish(c);
}

/** Enduit blanc légèrement irrégulier (murs extérieurs). */
export function plasterTexture() {
  const [c, g] = canvas(512);
  const rand = rng(9);
  g.fillStyle = "#f4f2ee";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4000; i++) {
    g.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.35)" : "rgba(200,195,188,0.18)";
    g.fillRect(rand() * 512, rand() * 512, 2 + rand() * 3, 2 + rand() * 3);
  }
  return finish(c, [3, 1]);
}
