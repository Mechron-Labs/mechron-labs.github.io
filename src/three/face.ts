import * as THREE from "three";
import { MARK } from "@/lib/brand";

// The 7-inch face. One canvas, one idea: the Mechron mark parts at the waist and becomes two eyes.
const W = 1024, H = 576, N = 120;
type Pt = [number, number];

function resample(poly: Pt[], n: number): Pt[] {
  const len = [0];
  for (let i = 1; i <= poly.length; i++) {
    const a = poly[i - 1], b = poly[i % poly.length];
    len.push(len[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = len[poly.length], out: Pt[] = [];
  for (let k = 0, i = 0; k < n; k++) {
    const d = (k / n) * total;
    while (len[i + 1] < d) i++;
    const a = poly[i], b = poly[(i + 1) % poly.length], f = (d - len[i]) / (len[i + 1] - len[i] || 1);
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return out;
}
/** Rotate the list so it starts at the point nearest the top-left of its own bounds. */
function align(p: Pt[]): Pt[] {
  const x = Math.min(...p.map((q) => q[0])), y = Math.min(...p.map((q) => q[1]));
  let best = 0, bd = 1e9;
  p.forEach((q, i) => { const d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) { bd = d; best = i; } });
  return [...p.slice(best), ...p.slice(0, best)];
}
function roundRect(cx: number, cy: number, w: number, h: number, r: number): Pt[] {
  const out: Pt[] = [];
  const c: [number, number, number][] = [[cx - w / 2 + r, cy - h / 2 + r, Math.PI], [cx + w / 2 - r, cy - h / 2 + r, -Math.PI / 2], [cx + w / 2 - r, cy + h / 2 - r, 0], [cx - w / 2 + r, cy + h / 2 - r, Math.PI / 2]];
  for (const [x, y, a] of c) for (let i = 0; i <= 12; i++) out.push([x + r * Math.cos(a + (i / 12) * (Math.PI / 2)), y + r * Math.sin(a + (i / 12) * (Math.PI / 2))]);
  return out;
}

export function createFace() {
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", MARK);
  const L = path.getTotalLength(), left: Pt[] = [];
  for (let i = 0; i < 900; i++) { const p = path.getPointAtLength((i / 900) * L); if (p.x <= 252) left.push([p.x, p.y]); }
  // walk order crosses x=252 twice; keep it one clockwise loop starting on the lower waist
  const cut = left.findIndex((p, i) => i > 0 && Math.hypot(p[0] - left[i - 1][0], p[1] - left[i - 1][1]) > 20);
  const loop = cut > 0 ? [...left.slice(cut), ...left.slice(0, cut)] : left;
  const S = 1.25, markL = align(resample(loop.map(([x, y]) => [W / 2 + (x - 252.4) * S, H / 2 + (y - 79) * S] as Pt), N));
  const eyeL = align(resample(roundRect(W / 2 - 158, H / 2, 168, 208, 44), N));

  let last = "";
  function draw(m: number, lookX: number, lookY: number, lid: number) {
    const key = [m.toFixed(3), lookX.toFixed(2), lookY.toFixed(2), lid.toFixed(2)].join();
    if (key === last) return;
    last = key;
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#e8f5ff"; ctx.shadowColor = "#9fd6ff"; ctx.shadowBlur = 34 * m + 10;
    const gx = lookX * 74 * m, gy = lookY * 56 * m;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      for (let i = 0; i < N; i++) {
        let x = markL[i][0] + (eyeL[i][0] - markL[i][0]) * m;
        const y0 = markL[i][1] + (eyeL[i][1] - markL[i][1]) * m;
        if (side > 0) x = W - x;
        // the eye on the side you look towards narrows a little: reads as depth on a flat panel
        const cx = W / 2 + side * 158, squeeze = 1 - 0.1 * m * Math.max(0, lookX * side);
        x = x + (cx + (x - cx) * squeeze - x) * m + gx;
        const y = H / 2 + (y0 - H / 2) * (1 - lid * m) + gy;
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.closePath(); ctx.fill();
      if (m < 0.15) { ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 3; ctx.stroke(); } // closes the seam between the two halves
    }
    texture.needsUpdate = true;
  }
  draw(0, 0, 0, 0);
  return { texture, draw };
}
