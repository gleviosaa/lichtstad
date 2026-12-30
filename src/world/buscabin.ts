import * as THREE from 'three';
import { Geo, archMat } from './geo';
import { BUS_DOORS as DOORS, BUS_AX, BUS_J, BUS_L, BUS_STEP } from './coach';
import { taken } from './crew';

/** The inside of the city bus for somebody who rides in it: windows, doors, wheel boxes and seats lie where coach.ts has them. Axes of the bus: it drives towards -z, doors on +x. */
const X = 1.205, F = 0.34, C = 2.72, STEP = 0.16, PITCH = 0.8;
export const half = (k: number, z: number) => (k === 1 ? 0.62 : z < -3 ? 0.56 : 0.64);
const blocked = (k: number, z: number, sd: number) => sd > 0 && Math.min(...DOORS[k].map((d) => Math.abs(z - d) - 0.64)) < 0.38;
/** a free window seat on the left, looking out of the middle of a window */
/** the i-th best window seat that nobody sits in */
export function freeSeat(rnd: number, k: number, i = 0) {
  const r = 0.001 + rnd * 0.998, o: { x: number; y: number; z: number; v: number }[] = [];
  const st = BUS_STEP[k]; for (let c = -4; c <= 6; c++) for (const sd of [-1, 1]) { const z = (c + 0.5) * PITCH; if (z < 2.45 - BUS_L[k] / 2 || z > BUS_L[k] / 2 - 0.5 || blocked(k, z, sd) || taken(c, sd, 1, 0, r, 0.42)) continue; const p = Math.abs((((z - 0.35) / 1.55 + 0.31) % 1 + 1) % 1 - 0.5); o.push({ x: sd * 1.0, y: F + (z > st ? STEP : 0) + 1.2, z, v: p + (sd < 0 ? 0.25 : 0) + (z > st ? 0.1 : 0) }); }
  return o.sort((a, b) => b.v - a.v)[Math.min(i, o.length - 1)] ?? { x: -1.0, y: F + 1.2, z: 1.2, v: 0 };
}
const BLUE = 0x23395f, HEAD = 0x9c2430, GREY = 0xc9cccb, DARK = 0x23272a, POLE = 0xe0781a;
function shell(k: number) {
  const g = new Geo(); g.sleek = true; g.solid = false; g.shadow = false; const h = BUS_L[k] / 2, fr = k !== 1, bk = k !== 0, za = fr ? -h + 0.35 : -h, zb = bk ? h - 0.12 : h, D = DOORS[k], st = BUS_STEP[k];
  g.use('plaster', 0x3f4448); g.box(0, F - 0.05, (za + zb) / 2, X * 2, 0.05, zb - za); g.use('plaster', 0xe6e7e5); g.box(0, C, (za + zb) / 2, X * 2, 0.04, zb - za); for (const s of [-1, 1]) g.with(s * (X - 0.13), C - 0.13, 0, 0, () => g.box(0, 0, (za + zb) / 2, 0.36, 0.03, zb - za), 0, s * -0.75);
  g.use('plaster', 0xfff4e2, 2.4); for (const x of [-0.62, 0.62]) for (let z = za + 0.9; z < zb - 0.8; z += 1.82) g.box(x, C - 0.02, z + 0.7, 0.11, 0.025, 1.6);
  // side walls: closed below the windows, posts between them, a dark band above
  const cut = (s: number) => { const o: [number, number][] = []; let a = za; if (s > 0) for (const d of D) { o.push([a, d - half(k, d)]); a = d + half(k, d); } o.push([a, zb]); return o.filter(([p, q]) => q - p > 0.06); };
  for (const s of [-1, 1]) for (const [a, b] of cut(s)) {
    const m = (a + b) / 2, L = b - a; g.use('plaster', GREY); g.box(s * X, F, m, 0.05, 0.68, L); g.use('plaster', DARK); g.box(s * X, 2.47, m, 0.05, C - 2.47, L); g.use('metal', 0x8d9296); g.box(s * (X - 0.03), 1.01, m, 0.07, 0.025, L);
    g.use('plaster', DARK); for (let n = Math.ceil(a / 1.55 - 0.19); (n + 0.19) * 1.55 < b; n++) g.box(s * (X + 0.012), 1.02, (n + 0.19) * 1.55, 0.05, 1.46, 0.10); for (const e of [a + 0.03, b - 0.03]) g.box(s * (X + 0.01), F, e, 0.06, C - F, 0.06);
  }
  // boxes over the wheels, the raised floor at the back
  g.use('plaster', 0x5a6064); for (const w of BUS_AX[k]) for (const s of [-1, 1]) g.box(s * (X - 0.24), F, w, 0.46, 0.44, 1.16, { bevel: 0.04 }); g.use('plaster', 0x4b5054); for (const s of [-1, 1]) { const a = Math.max(st, za), dz = zb - a; if (s < 0) g.box(s * 0.80, F, a + dz / 2, 0.82, STEP, dz); else if (k === 1) { g.box(0.80, F, (a + 1.7) / 2, 0.82, STEP, 1.7 - a); } else g.box(0.80, F, a + dz / 2, 0.82, STEP, dz); g.use('plaster', 0xd8b21a); g.box(s * 0.40, F + STEP - 0.02, a + (s > 0 && k === 1 ? 1.7 - a : dz) / 2, 0.03, 0.025, s > 0 && k === 1 ? 1.7 - a : dz); g.use('plaster', 0x4b5054); }
  // double seats, where the passengers sit
  for (let c = Math.floor(za / PITCH); c < zb / PITCH; c++) { const z = (c + 0.5) * PITCH; if (z < (fr ? 2.30 - h : -h + 0.55) || z > h - 0.45) continue; const y = F + (z > st ? STEP : 0); for (const s of [-1, 1]) { if (blocked(k, z, s)) continue; g.use('metal', 0x6a7074); g.box(s * 0.98, y, z, 0.34, 0.06, 0.30); g.box(s * 0.98, y, z, 0.07, 0.38, 0.28); for (const q of [-0.21, 0.21]) { const x = s * 0.79 + q; g.use('plaster', BLUE); g.box(x, y + 0.38, z - 0.02, 0.40, 0.08, 0.42, { bevel: 0.03 }); g.with(x, y + 0.42, z + 0.19, 0, () => { g.use('plaster', 0x565c61); g.box(0, 0, 0.022, 0.41, 0.66, 0.03, { bevel: 0.012 }); g.use('metal', 0x9aa0a4); g.box(0, 0.10, 0.045, 0.30, 0.02, 0.02); g.use('plaster', BLUE); g.box(0, 0.02, -0.012, 0.37, 0.46, 0.05, { bevel: 0.022 }); g.use('plaster', HEAD); g.box(0, 0.50, -0.008, 0.31, 0.14, 0.05, { bevel: 0.022 }); }, 0.12); } g.use('metal', POLE); g.box(s * 0.56, y + 1.14, z + 0.27, 0.05, 0.03, 0.03); } }
  // poles and the rail to hold on to
  g.use('metal', POLE); for (const x of [-0.36, 0.36]) { const a = (fr ? 1.95 - h : za) + 0.2, b = zb - 0.3; g.with(x, 2.30, (a + b) / 2, 0, () => g.cyl(0, -(b - a) / 2, 0, 0.016, 0.016, b - a, 8), Math.PI / 2); for (let n = Math.ceil(a / 1.6); n * 1.6 < b; n++) g.cyl(x, F, n * 1.6, 0.016, 0.016, C - F, 8); } for (const d of D) for (const q of [-1, 1]) g.cyl(0.98, F, d + q * (half(k, d) + 0.07), 0.016, 0.016, C - F, 8);
  // validators beside the doors
  for (const d of D) { g.use('plaster', 0x1c1f22); g.box(0.92, F + 1.0, d + half(k, d) + 0.10, 0.13, 0.24, 0.08, { bevel: 0.02 }); g.use('plaster', 0x4fb3e8, 0.8); g.box(0.92, F + 1.13, d + half(k, d) + 0.056, 0.09, 0.07, 0.006); g.use('plaster', 0xc0281f); g.box(0.98, F + 0.95, d - half(k, d) - 0.07, 0.05, 0.075, 0.055); }
  if (fr) g.with(0, 0, 5.35 - h, 0, () => { // the driver's place
    g.use('plaster', 0x3a3f43); g.box(-0.62, F, -3.60, 1.14, 0.95, 0.05); g.use('metal', 0x2b2f33); for (const x of [-1.17, -0.07]) g.box(x, F, -3.60, 0.05, 1.8, 0.06); g.box(-0.62, F + 1.76, -3.60, 1.14, 0.05, 0.05); g.box(-0.07, F, -4.0, 0.045, 1.02, 0.8);
    g.use('plaster', 0x24282b); g.box(-0.1, F, -4.98, 2.2, 0.72, 0.36, { bevel: 0.08 }); g.box(-0.60, F + 0.66, -4.90, 0.86, 0.18, 0.34, { bevel: 0.06 }); g.box(-0.14, F + 0.45, -4.66, 0.18, 0.56, 0.5, { bevel: 0.05 }); g.use('plaster', 0x5aa7d8, 0.55); g.box(-0.60, F + 0.86, -4.86, 0.36, 0.012, 0.13); g.box(-0.16, F + 0.98, -4.42, 0.13, 0.10, 0.01);
    g.use('plaster', 0x16181a); g.with(-0.60, 1.17, -4.58, 0, () => { for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; g.with(Math.cos(a) * 0.225, Math.sin(a) * 0.225, 0, 0, () => g.box(0, -0.04, 0, 0.03, 0.08, 0.03), 0, a); } g.box(0, -0.02, 0, 0.44, 0.04, 0.02); g.box(0, -0.05, 0.0, 0.13, 0.10, 0.03, { bevel: 0.01 }); }, -0.55);
    g.use('plaster', 0x1d2124); g.box(-0.60, F + 0.3, -4.02, 0.50, 0.13, 0.46, { bevel: 0.05 }); g.with(-0.60, F + 0.42, -3.80, 0, () => g.box(0, 0, 0, 0.48, 0.92, 0.10, { bevel: 0.04 }), 0.1);
    g.use('plaster', DARK); g.box(0, 2.50, -5.0, X * 2, C - 2.50, 0.34); for (const s of [-1, 1]) g.box(s * (X - 0.01), F, -5.02, 0.09, C - F, 0.10); g.use('plaster', 0x2b2f33); g.box(0, 2.38, -3.42, 0.70, 0.30, 0.05, { bevel: 0.012 });
  }); if (bk) { g.use('plaster', GREY); g.box(0, F, zb, X * 2, 1.10, 0.05); g.box(0, 2.46, zb, X * 2, C - 2.46, 0.05); g.use('plaster', DARK); for (const s of [-1, 1]) g.box(s * 1.08, F, zb - 0.01, 0.25, C - F, 0.05); }
  // half of the bellows and the turntable
  if (k < 2) { const s = k ? -1 : 1, z0 = s * h; for (let i = 0; i < 7; i++) { const z = z0 + s * (0.04 + (i / 7) * (BUS_J + 0.02)), o = i % 2 ? 0.05 : 0; g.use('plaster', i % 2 ? 0x1b1d1f : 0x34383b); for (const q of [-1, 1]) g.box(q * (1.10 - o), F, z, 0.06, C - F, 0.085); g.box(0, C - 0.02 - o, z, 2.2, 0.06, 0.085); } g.use('metal', 0x6c7276); g.cyl(0, F - 0.03, z0 + s * BUS_J, 0.98, 0.98, 0.035, 28); }
  const m = new THREE.Mesh(Geo.mk(g.arch), archMat()); m.name = 'bus-cabin'; m.frustumCulled = false; m.matrixAutoUpdate = false; return m;
}
function leaf(w: number) { const g = new Geo(); g.sleek = true; g.solid = false; g.shadow = false; g.use('plaster', 0x1d2022); for (const s of [-1, 1]) g.box(0, 0, s * (w / 2 - 0.03), 0.04, 2.24, 0.06); g.box(0, 0, 0, 0.04, 0.09, w); g.box(0, 2.16, 0, 0.04, 0.09, w); g.use('metal', POLE); g.cyl(-0.05, 0.75, 0, 0.014, 0.014, 0.7, 6); return new THREE.Mesh(Geo.mk(g.arch), archMat()); }

/** the whole inside with moving doors and the screen that names the next stop */
export class BusCabin {
  parts: THREE.Mesh[]; private leaves: { m: THREE.Mesh; z: number; w: number; s: number }[] = []; private ctx: CanvasRenderingContext2D; private tex: THREE.CanvasTexture; private text = '';
  /** solo: the 12 m bus in one piece */
  constructor(solo: boolean) {
    const U = solo ? [2] : [0, 1]; this.parts = U.map(shell); for (const [n, k] of U.entries()) for (const d of DOORS[k]) for (const s of [-1, 1]) { const w = half(k, d), m = leaf(w - 0.02); m.name = 'bus-door'; m.frustumCulled = false; this.parts[n].add(m); this.leaves.push({ m, z: d + (s * w) / 2, w, s }); }
    const c = document.createElement('canvas'); c.width = 512; c.height = 208; this.ctx = c.getContext('2d')!; this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace; const p = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.26), new THREE.MeshBasicMaterial({ map: this.tex })); p.position.set(0, 2.53, 1.965 - BUS_L[U[0]] / 2); p.name = 'bus-screen'; p.frustumCulled = false; this.parts[0].add(p);
  }
  show(on: boolean) { for (const p of this.parts) p.visible = on; }
  pose(front: THREE.Matrix4, tail: THREE.Matrix4 | null, door: number) { this.parts[0].matrix.copy(front); if (tail && this.parts[1]) this.parts[1].matrix.copy(tail); for (const l of this.leaves) { l.m.position.set(X + 0.045 + 0.05 * Math.min(1, door * 5), F, l.z + l.s * door * (l.w - 0.03)); } for (const p of this.parts) p.updateMatrixWorld(true); }
  /** line, where it goes, the coming stops; stop: the bus is going to stop */
  screen(ref: string, to: string, next: string[], col: string, stop: boolean) {
    const key = [ref, to, ...next, stop].join('|'); if (key === this.text) return; this.text = key; const x = this.ctx; x.fillStyle = '#f5f5f2'; x.fillRect(0, 0, 512, 208); x.fillStyle = col; x.fillRect(0, 0, 512, 46); x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.font = '700 30px Arial, sans-serif'; x.fillText(ref, 14, 25); x.font = '600 26px Arial, sans-serif'; x.fillText(to, 92, 25, stop ? 290 : 400); if (stop) { x.fillStyle = '#fff'; x.fillRect(404, 8, 96, 30); x.fillStyle = '#c0101a'; x.font = '800 24px Arial, sans-serif'; x.fillText('STOP', 418, 25); }
    x.strokeStyle = col; x.lineWidth = 6; x.beginPath(); x.moveTo(30, 72); x.lineTo(30, 72 + 44 * Math.max(0, next.length - 1)); x.stroke(); next.forEach((n, i) => { const y = 74 + i * 44; x.fillStyle = '#fff'; x.beginPath(); x.arc(30, y, i ? 7 : 10, 0, 7); x.fill(); x.lineWidth = 4; x.stroke(); x.fillStyle = '#16191c'; x.font = i ? '500 25px Arial, sans-serif' : '700 31px Arial, sans-serif'; x.fillText(n, 58, y + 1, 440); }); this.tex.needsUpdate = true;
  }
}
