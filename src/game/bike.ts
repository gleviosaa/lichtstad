import * as THREE from 'three';
import { Geo, archMat } from '../world/geo';
import type { Hero } from './hero';
import type { Player } from './player';
import { clamp, damp } from '../core/noise';

type V3 = [number, number, number];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const make = (f: (g: Geo) => void) => { const g = new Geo(); g.solid = false; g.shadow = false; g.sleek = true; f(g); const m = new THREE.Mesh(Geo.mk(g.arch), archMat()); m.castShadow = true; (m as any).maxCascade = 2; return m; };
const RW = 0.345, AX = [V(0, RW, -0.56), V(0, RW, 0.60)], BB = V(0, 0.30, -0.06), PED = 0.172;
const CHROME = 0xcfd4d6, RED = 0xb8482a;


/** wheel around its own hub: tyre, rim, hub, crossed spokes; `r` outer radius, `t` half the tyre */
const wheel = (g: Geo, r = RW, t = 0.022, hub = 0.019, rim = CHROME) => {
  const ring = (q: number, y = 0) => Array.from({ length: 41 }, (_, i) => V(y, Math.sin((i / 40) * 6.2832) * q, Math.cos((i / 40) * 6.2832) * q));
  g.use('leather', 0x17181a); g.tube(ring(r - t), t, 9, { closed: true }); g.use('metal', rim); g.tube(ring(r - t * 2 - 0.008), 0.012, 6, { closed: true }); g.strut([-0.045, 0, 0], [0.045, 0, 0], hub, 20); g.use('metal', CHROME);
  for (let i = 0; i < 32; i++) { const a = (i / 32) * 6.2832, b = a + (i % 4 < 2 ? 0.75 : -0.75), s = i % 2 ? 0.034 : -0.034; g.strut([s, Math.sin(b) * (hub + 0.003), Math.cos(b) * (hub + 0.003)], [0, Math.sin(a) * (r - t * 2 - 0.011), Math.cos(a) * (r - t * 2 - 0.011)], 0.0014, 3); }
};
/** cast wheel of a scooter, with the motor in the hub of the rear one */
const cast = (g: Geo, r: number, motor: boolean) => {
  const ring = (q: number, y = 0) => Array.from({ length: 41 }, (_, i) => V(y, Math.sin((i / 40) * 6.2832) * q, Math.cos((i / 40) * 6.2832) * q));
  g.use('leather', 0x141516); g.tube(ring(r - 0.045), 0.045, 12, { closed: true }); for (const y of [-0.026, 0.026]) g.tube(ring(r - 0.036, y), 0.026, 8, { closed: true });
  g.use('metal', 0x2b2f33); for (const y of [-0.03, 0.03]) g.tube(ring(r - 0.088, y), 0.011, 8, { closed: true }); g.tube(ring(r - 0.092), 0.018, 8, { closed: true }); g.strut([-0.055, 0, 0], [0.055, 0, 0], motor ? 0.088 : 0.034, 28); g.use('metal', 0x8d9397); g.strut([-0.062, 0, 0], [0.062, 0, 0], motor ? 0.045 : 0.02, 20);
  g.use('metal', 0x2b2f33); if (!motor) for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.2832; for (const e of [-0.13, 0.13]) g.strut([0, Math.sin(a) * 0.03, Math.cos(a) * 0.03], [0, Math.sin(a + e) * (r - 0.092), Math.cos(a + e) * (r - 0.092)], 0.010, 8); g.use('metal', 0x9aa0a3); g.strut([0.036, 0, 0], [0.040, 0, 0], 0.075, 28); g.use('metal', 0x2b2f33); }
};
/** mudguard: a thin strip that follows the tyre from angle a0 to a1 */
const guard = (g: Geo, c: THREE.Vector3, a0: number, a1: number, rw = RW) => { const n = 18, R = rw + 0.028; for (let i = 0; i < n; i++) { const p = (k: number) => a0 + ((a1 - a0) * k) / n; const A = p(i), B = p(i + 1); for (const x of [-0.021, 0, 0.021]) g.strut(V(x, c.y + Math.sin(A) * (R - Math.abs(x) * 0.35), c.z + Math.cos(A) * (R - Math.abs(x) * 0.35)), V(x, c.y + Math.sin(B) * (R - Math.abs(x) * 0.35), c.z + Math.cos(B) * (R - Math.abs(x) * 0.35)), 0.0125, 5); } };
/** a skin over rounded cross sections. Along z: [z, middle height, half width, half height]; `up`: along y with [y, middle z, half width, half depth] */
function loft(g: Geo, S: [number, number, number, number][], pow = 2.6, up = false, seg = 28) {
  const P: number[] = [], I: number[] = [], n = S.length, sub = 5, rows = (n - 1) * sub + 1; const at = (u: number): number[] => { const i = Math.min(n - 2, Math.floor(u)), t = u - i, A = S[Math.max(0, i - 1)], B = S[i], C = S[i + 1], D = S[Math.min(n - 1, i + 2)]; return B.map((_, k) => 0.5 * (2 * B[k] + (C[k] - A[k]) * t + (2 * A[k] - 5 * B[k] + 4 * C[k] - D[k]) * t * t + (3 * B[k] - A[k] - 3 * C[k] + D[k]) * t * t * t)); };
  for (let r = 0; r < rows; r++) { const [a, m, w, h] = at(r / sub); for (let j = 0; j < seg; j++) { const q = (j / seg) * 6.28319, c = Math.cos(q), s = Math.sin(q), x = Math.sign(c) * Math.abs(c) ** (2 / pow) * w, y = Math.sign(s) * Math.abs(s) ** (2 / pow) * h; up ? P.push(x, a, m + y) : P.push(x, m + y, a); } }
  for (let r = 0; r + 1 < rows; r++) for (let j = 0; j < seg; j++) { const a = r * seg + j, b = r * seg + ((j + 1) % seg), c = a + seg, d = b + seg; I.push(a, b, c, b, d, c); }
  for (const r of [0, rows - 1]) { const o = P.length / 3; const [a, m] = at(r / sub); up ? P.push(0, a, m) : P.push(0, m, a); for (let j = 0; j < seg; j++) { const k = r * seg + j, l = r * seg + ((j + 1) % seg); r ? I.push(k, l, o) : I.push(l, k, o); } }
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setIndex(I); b.computeVertexNormals(); // outward, whichever way the sections run
  { const N = b.attributes.normal, mid = Math.floor(rows / 2) * seg, x = P[mid * 3], nx = N.getX(mid); if (x * nx < 0) { for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } for (let i = 0; i < N.count; i++) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i)); } g.raw(P, N.array, I); }
}
const battery = (g: Geo) => { g.use('plaster', 0x22262a); g.box(0, 0.752, -0.61, 0.115, 0.075, 0.36, { bevel: 0.018 }); g.use('plaster', 0x7fe0a0, 1.4); for (let i = 0; i < 4; i++) g.box(-0.02 + i * 0.013, 0.787, -0.785 - 0.008, 0.007, 0.007, 0.004); };
const mirrorArm = (g: Geo, k: number, y: number, z: number) => { g.use('metal', 0x17191b); g.strut(V(k * 0.19, y, z), V(k * 0.25, y + 0.17, z - 0.015), 0.006, 8); g.push().at(k * 0.265, y + 0.2, z - 0.015, 0, 0, 0, [1.35, 0.95, 0.22]); g.sphere(0, 0, 0, 0.052, 18); g.pop(); g.use('metal', 0xdfe6ea); g.push().at(k * 0.265, y + 0.2, z - 0.026, 0, 0, 0, [1.25, 0.85, 0.06]); g.sphere(0, 0, 0, 0.05, 18); g.pop(); };

export type StyleId = 'oma' | 'sport' | 'cargo' | 'ebike' | 'scooter';
export interface Style {
  id: StyleId; n: [string, string]; d: [string, string]; price: number; paint: number; /** against the roadster: speed */ k: number; motor?: boolean;
  /** rear axle, turning point of the bar, front axle, wheel radii */ ax: [THREE.Vector3, THREE.Vector3, THREE.Vector3]; r: [number, number];
  hip: V3; /** from the turning point */ grip: V3; feet?: [V3, V3]; /** leaning forward */ fwd?: number;
  frame: (g: Geo, paint: number) => void; bar: (g: Geo, paint: number) => void; /** what turns with the front wheel when it is not under the bar */ fork?: (g: Geo, paint: number) => void; wheels: (g: Geo, front: boolean) => void;
}
const omaFrame = (g: Geo, paint: number, el = false) => {
      const s = V(0, 0.80, -0.255), sp = V(0, 0.90, -0.285), h0 = V(0, 0.90, 0.36), h1 = V(0, 0.70, 0.415); g.use('plaster', paint);
      g.strut(BB, s, 0.017, 12); g.strut(BB, V(0, 0.735, 0.405), 0.019, 12); g.strut(V(0, 0.74, -0.237), V(0, 0.865, 0.37), 0.016, 12); g.strut(h0, h1, 0.021, 12); for (const x of [-0.05, 0.05]) { g.strut(V(x, RW, -0.56), V(x * 0.6, 0.30, -0.10), 0.010, 8); g.strut(V(x, RW, -0.56), V(x * 0.4, 0.77, -0.25), 0.009, 8); }
      guard(g, AX[0], 0.55, 3.35); g.use('metal', CHROME); g.strut(s, sp, 0.013, 10);
      // sprung leather saddle
      g.use('leather', 0x6b3f22); g.push().at(0, 0.945, -0.30); g.sphere(0, 0, -0.055, 0.105, 18, { squash: 0.36 }); g.sphere(0, 0.004, 0.06, 0.05, 14, { squash: 0.5 }); g.sphere(0, 0.006, 0.125, 0.03, 12, { squash: 0.6 }); g.pop(); g.use('metal', CHROME); for (const x of [-0.06, 0.06]) g.strut(V(x, 0.875, -0.37), V(x, 0.925, -0.37), 0.014, 8);
      // closed chain case, carrier with a rolled blanket, stand, rear lamp
      g.use('plaster', 0x202327); g.box(0.052, 0.255, -0.30, 0.022, 0.135, 0.56, { bevel: 0.01 }); g.use('metal', 0x24282a); for (const x of [-0.06, 0, 0.06]) g.strut(V(x, 0.735, -0.40), V(x, 0.735, -0.83), 0.006, 6); for (const z of [-0.42, -0.62, -0.82]) g.strut(V(-0.065, 0.735, z), V(0.065, 0.735, z), 0.006, 6); for (const x of [-0.06, 0.06]) g.strut(V(x, 0.735, -0.76), V(x, RW, -0.56), 0.005, 6); g.strut(V(-0.055, RW - 0.03, -0.54), V(-0.09, 0.40, -0.86), 0.008, 6);
      if (el) battery(g); else { g.use('plaster', RED); g.strut(V(-0.17, 0.80, -0.62), V(0.17, 0.80, -0.62), 0.062, 16); g.use('leather', 0x4a2c1a); for (const x of [-0.10, 0.10]) g.strut(V(x - 0.012, 0.80, -0.62), V(x + 0.012, 0.80, -0.62), 0.065, 16); } g.use('plaster', 0xd0271c, 1.2); g.box(0, 0.50, -0.908, 0.045, 0.06, 0.02, { bevel: 0.006 });
    };
const omaBar = (g: Geo, paint: number) => {
      const o = AX[1]; g.use('plaster', paint); for (const x of [-0.045, 0.045]) { g.strut(V(x, 0, 0), V(x, 0.33, -0.150), 0.011, 8); } g.strut(V(-0.05, 0.335, -0.152), V(0.05, 0.335, -0.152), 0.014, 8); g.strut(V(0, 0.33, -0.15), V(0, 0.56, -0.240), 0.015, 10); g.push().at(0, -o.y, -o.z); guard(g, o, 0.35, 2.75); g.pop();
      g.use('metal', CHROME); g.strut(V(0, 0.56, -0.240), V(0, 0.70, -0.290), 0.012, 10); const bend = (k: number): V3[] => [[0, 0.70, -0.285], [k * 0.10, 0.715, -0.262], [k * 0.20, 0.725, -0.275], [k * 0.27, 0.72, -0.34], [k * 0.285, 0.71, -0.45], [k * 0.285, 0.70, -0.535]]; for (const k of [-1, 1]) { const c = new THREE.CatmullRomCurve3(bend(k).map((q) => V(...q))).getPoints(20); g.use('metal', CHROME); g.tube(c, 0.0105, 8); g.use('leather', 0x5a3520); g.strut(V(k * 0.285, 0.708, -0.46), V(k * 0.285, 0.70, -0.555), 0.0165, 10); }
      // bell and brass lamp
      g.use('brass', 0xd8ac58); g.sphere(-0.13, 0.755, -0.262, 0.027, 14, { squash: 0.8 }); g.push().at(0, 0.475, -0.12); g.sphere(0, 0, 0, 0.055, 18); g.pop(); g.use('plaster', 0xffe6bb, 2.2); g.sphere(0, 0.475, -0.092, 0.042, 16);
    };
const saddle = (g: Geo, y: number, z: number, c: number, w = 0.075) => { g.use('leather', c); loft(g, [[z - 0.13, y, 0.045, 0.012], [z - 0.10, y + 0.004, w, 0.024], [z, y + 0.002, w * 0.6, 0.022], [z + 0.10, y, 0.022, 0.018], [z + 0.14, y - 0.004, 0.014, 0.010]], 2.2); };
const Z0 = V(0, RW, -0.56), Z1 = V(0, RW, 0.60);
/** everything on two wheels; the first belongs to the lamplighter from the start, the last one is for rent */
export const STYLES: Style[] = [
  { id: 'oma', n: ['Omafiets', 'Omafiets'], d: ['Fenercinin eski dostu', 'The lamplighter’s old friend'], price: 0, paint: 0x16181a, k: 1, ax: [Z0, Z1, Z1], r: [RW, RW], hip: [0, 1.03, -0.27], grip: [0.285, 0.72, -0.51], frame: (g, p) => omaFrame(g, p), bar: omaBar, wheels: (g) => wheel(g) },
  { id: 'sport', n: ['Yarış bisikleti', 'Racing bike'], d: ['İnce lastik, yüzde 18 daha hızlı', 'Thin tyres, 18 percent faster'], price: 60, paint: 0xb3342a, k: 1.18, fwd: 0.5, ax: [V(0, RW, -0.45), V(0, RW, 0.56), V(0, RW, 0.56)], r: [RW, RW], hip: [0, 1.05, -0.22], grip: [0.185, 0.632, -0.105],
    frame: (g, p) => {
      const A = V(0, RW, -0.45), s = V(0, 0.82, -0.215), h0 = V(0, 0.86, 0.375), h1 = V(0, 0.73, 0.42); g.use('plaster', p); g.strut(BB, s, 0.016, 14); g.strut(BB, V(0, 0.75, 0.41), 0.023, 14); g.strut(V(0, 0.80, -0.21), V(0, 0.845, 0.375), 0.017, 14); g.strut(h0, h1, 0.024, 14); for (const x of [-0.045, 0.045]) { g.strut(V(x, A.y, A.z), V(x * 0.5, 0.30, -0.10), 0.010, 8); g.strut(V(x, A.y, A.z), V(x * 0.3, 0.76, -0.205), 0.008, 8); }
      g.use('metal', 0x2a2d30); g.strut(s, V(0, 0.95, -0.255), 0.013, 12); saddle(g, 0.965, -0.27, 0x141414, 0.068); g.use('metal', 0x9aa0a3); for (const [z, r] of [[-0.45, 0.045], [-0.45, 0.036]] as const) g.strut(V(0.05, RW, z), V(0.054, RW, z), r, 24); g.strut(V(0.045, BB.y, BB.z), V(0.05, BB.y, BB.z), 0.088, 32); g.use('metal', 0x3a3d40); for (const e of [1, -1]) g.strut(V(0.05, BB.y + e * 0.086, BB.z), V(0.052, RW + e * 0.044, -0.45), 0.004, 5);
      g.use('plaster', 0xe8e4da); g.strut(V(0, 0.50, 0.12), V(0, 0.68, 0.20), 0.034, 18); g.use('plaster', 0xd0271c, 1.2); g.box(0, 0.86, -0.262, 0.03, 0.03, 0.02, { bevel: 0.005 });
    },
    bar: (g, p) => { g.use('plaster', p); for (const x of [-0.045, 0.045]) g.strut(V(x, 0, 0), V(x * 0.8, 0.35, -0.13), 0.011, 10); g.strut(V(-0.045, 0.355, -0.132), V(0.045, 0.355, -0.132), 0.016, 10); g.use('metal', 0x24272a); g.strut(V(0, 0.50, -0.185), V(0, 0.575, -0.205), 0.016, 12); g.strut(V(0, 0.575, -0.205), V(0, 0.60, -0.11), 0.014, 12); g.use('leather', 0x17181a); for (const k of [-1, 1]) { const c = new THREE.CatmullRomCurve3([[0, 0.60, -0.11], [k * 0.12, 0.60, -0.11], [k * 0.19, 0.60, -0.10], [k * 0.205, 0.60, -0.04], [k * 0.207, 0.575, 0.0], [k * 0.21, 0.51, -0.01], [k * 0.21, 0.475, -0.07], [k * 0.212, 0.47, -0.13]].map((q) => V(...(q as V3)))).getPoints(30); g.tube(c, 0.0145, 10); g.strut(V(k * 0.206, 0.60, -0.045), V(k * 0.206, 0.632, -0.01), 0.017, 12); } g.use('metal', 0x24272a); g.push().at(0, 0.565, -0.075); g.sphere(0, 0, 0, 0.026, 14); g.pop(); g.use('plaster', 0xf4f2ea, 2.2); g.sphere(0, 0.565, -0.058, 0.019, 12); },
    wheels: (g) => wheel(g, RW, 0.013, 0.016, 0x1b1d1f) },
  { id: 'cargo', n: ['Kasalı bisiklet', 'Cargo bike'], d: ['Önünde ahşap kasa, ağırbaşlı', 'A wooden box in front, unhurried'], price: 80, paint: 0x2f5a4c, k: 0.94, ax: [Z0, V(0, 0.80, 0.36), V(0, 0.255, 1.36)], r: [RW, 0.255], hip: [0, 1.03, -0.27], grip: [0.285, 0.285, -0.235],
    frame: (g, p) => {
      omaFrame(g, p); g.use('plaster', p); g.strut(V(0, 0.71, 0.41), V(0, 0.27, 0.46), 0.021, 12); g.strut(BB, V(0, 0.27, 0.46), 0.019, 12); for (const x of [-0.2, 0.2]) { g.strut(V(x * 0.4, 0.27, 0.44), V(x, 0.29, 0.52), 0.014, 10); g.strut(V(x, 0.29, 0.52), V(x, 0.31, 1.06), 0.014, 10); g.strut(V(x, 0.31, 1.06), V(0, 0.62, 1.26), 0.015, 10); } g.strut(V(0, 0.66, 1.235), V(0, 0.54, 1.275), 0.021, 12);
      g.use('wood', 0xb98d5c); g.box(0, 0.32, 0.80, 0.56, 0.02, 0.62, { bevel: 0.004 }); for (const e of [-1, 1]) { g.box(e * 0.29, 0.325, 0.80, 0.018, 0.34, 0.66, { bevel: 0.006 }); g.box(0, 0.325, 0.80 + e * 0.32, 0.56, e > 0 ? 0.42 : 0.34, 0.018, { bevel: 0.006 }); } g.use('metal', 0x2b2f33); for (const x of [-0.29, 0.29]) for (const z of [0.49, 1.11]) g.box(x, 0.33, z, 0.03, 0.335, 0.03, { bevel: 0.004 }); g.use('wood', 0xa67a49); g.box(0, 0.50, 0.63, 0.54, 0.02, 0.2, { bevel: 0.006 });
      g.use('metal', CHROME); g.strut(V(-0.11, 0.23, 0.42), V(-0.11, 0.235, 1.33), 0.007, 8);
    },
    bar: (g, p) => { g.use('plaster', p); g.strut(V(0, -0.1, 0.03), V(0, 0.12, -0.015), 0.014, 12); g.push().at(0, -0.435, 0.275); { g.use('metal', CHROME); g.strut(V(0, 0.55, -0.285), V(0, 0.70, -0.290), 0.012, 10); for (const k of [-1, 1]) { const c = new THREE.CatmullRomCurve3([[0, 0.70, -0.285], [k * 0.10, 0.715, -0.262], [k * 0.20, 0.725, -0.275], [k * 0.27, 0.72, -0.34], [k * 0.285, 0.71, -0.45], [k * 0.285, 0.70, -0.535]].map((q) => V(...(q as V3)))).getPoints(20); g.use('metal', CHROME); g.tube(c, 0.0105, 8); g.use('leather', 0x5a3520); g.strut(V(k * 0.285, 0.708, -0.46), V(k * 0.285, 0.70, -0.555), 0.0165, 10); } g.use('brass', 0xd8ac58); g.sphere(-0.13, 0.755, -0.262, 0.027, 14, { squash: 0.8 }); } g.pop(); },
    fork: (g, p) => { g.use('plaster', p); for (const x of [-0.045, 0.045]) g.strut(V(x, 0, 0), V(x, 0.265, -0.08), 0.011, 8); g.strut(V(-0.05, 0.27, -0.082), V(0.05, 0.27, -0.082), 0.014, 8); g.strut(V(0, 0.27, -0.082), V(0, 0.42, -0.13), 0.015, 10); g.push().at(0, -0.255, -1.36); guard(g, V(0, 0.255, 1.36), 0.35, 2.75, 0.255); g.pop(); g.use('metal', 0x24272a); g.sphere(0, 0.33, 0.0, 0.035, 14); g.use('plaster', 0xffe6bb, 2.2); g.sphere(0, 0.33, 0.02, 0.026, 14); },
    wheels: (g, f) => (f ? wheel(g, 0.255, 0.024) : wheel(g)) },
  { id: 'ebike', n: ['Elektrikli bisiklet', 'Electric bike'], d: ['Destekli, yüzde 30 daha hızlı', 'With assistance, 30 percent faster'], price: 110, paint: 0x4a5a66, k: 1.3, ax: [Z0, Z1, Z1], r: [RW, RW], hip: [0, 1.03, -0.27], grip: [0.285, 0.72, -0.51], frame: (g, p) => { omaFrame(g, p, true); g.use('plaster', p); g.strut(V(0, 0.36, 0.0), V(0, 0.70, 0.385), 0.034, 18); }, bar: (g, p) => { omaBar(g, p); g.use('plaster', 0x101214); g.box(0.07, 0.735, -0.285, 0.062, 0.03, 0.05, { bevel: 0.008 }); g.use('plaster', 0x9fe6ff, 1.2); g.box(0.07, 0.763, -0.289, 0.046, 0.003, 0.034); }, wheels: (g, f) => wheel(g, RW, 0.024, f ? 0.062 : 0.022, 0x1b1d1f) },
  { id: 'scooter', n: ['Elektrikli scooter', 'Electric scooter'], d: ['Kiralık, 45 km/sa', 'For rent, 45 km/h'], price: 0, paint: 0x1f6f78, k: 1, motor: true, ax: [V(0, 0.225, -0.58), V(0, 0.225, 0.66), V(0, 0.225, 0.66)], r: [0.225, 0.225], hip: [0, 0.93, -0.33], grip: [0.30, 0.815, -0.375], feet: [[0.115, 0.415, 0.13], [-0.115, 0.415, 0.10]],
    frame: (g, p) => {
      g.use('plaster', p); loft(g, [[-0.13, 0.52, 0.12, 0.20], [-0.19, 0.53, 0.155, 0.215], [-0.36, 0.60, 0.17, 0.155], [-0.58, 0.635, 0.158, 0.115], [-0.78, 0.67, 0.12, 0.085], [-0.93, 0.70, 0.065, 0.045]], 3);
      g.use('leather', 0x1c1a19); loft(g, [[-0.09, 0.755, 0.075, 0.022], [-0.14, 0.768, 0.125, 0.040], [-0.30, 0.775, 0.155, 0.048], [-0.46, 0.785, 0.16, 0.052], [-0.64, 0.80, 0.135, 0.048], [-0.76, 0.805, 0.085, 0.030]], 2.8);
      g.use('plaster', p); loft(g, [[0.22, 0.485, 0.13, 0.035], [0.32, 0.485, 0.185, 0.06], [0.50, 0.465, 0.205, 0.062], [0.70, 0.425, 0.20, 0.058], [0.86, 0.385, 0.155, 0.050], [0.95, 0.365, 0.10, 0.034]], 3, true); g.use('plaster', 0xe9b64f); loft(g, [[0.52, 0.529, 0.135, 0.004], [0.56, 0.522, 0.16, 0.006], [0.60, 0.514, 0.135, 0.004]], 2.4, true);
      g.use('plaster', 0x202427); loft(g, [[-0.22, 0.30, 0.10, 0.045], [-0.10, 0.295, 0.165, 0.050], [0.15, 0.29, 0.175, 0.045], [0.36, 0.30, 0.16, 0.050], [0.44, 0.33, 0.09, 0.04]], 5); g.use('leather', 0x111213); for (const x of [-0.11, -0.055, 0, 0.055, 0.11]) g.box(x, 0.334, 0.12, 0.022, 0.006, 0.36, { bevel: 0.002 });
      g.use('metal', 0x2b2f33); for (const x of [-0.085, 0.085]) { g.strut(V(x, 0.31, -0.16), V(x, 0.225, -0.58), 0.018, 12); g.strut(V(x, 0.25, -0.60), V(x, 0.55, -0.66), 0.013, 12); g.use('metal', 0xb23a2c); g.strut(V(x, 0.33, -0.617), V(x, 0.48, -0.647), 0.024, 14); g.use('metal', 0x2b2f33); } guard(g, V(0, 0.225, -0.58), 0.9, 2.95, 0.225); g.strut(V(-0.10, 0.25, -0.02), V(-0.21, 0.02, -0.06), 0.010, 10); g.strut(V(-0.22, 0.012, -0.10), V(-0.20, 0.012, 0.0), 0.010, 8);
      g.use('plaster', 0xe02a1c, 1.6); g.box(0, 0.665, -0.925, 0.13, 0.03, 0.03, { bevel: 0.01 }); g.use('plaster', 0xe88a1c, 0.5); for (const x of [-0.13, 0.13]) g.box(x, 0.60, -0.86, 0.045, 0.028, 0.03, { bevel: 0.008 }); g.use('plaster', 0xe2b02a); g.box(0, 0.44, -0.90, 0.145, 0.125, 0.006, { bevel: 0.002 }); g.use('metal', 0x2b2f33); g.strut(V(0, 0.60, -0.84), V(0, 0.46, -0.895), 0.012, 8); g.use('plaster', 0x23272a); for (let i = 0; i < 3; i++) g.box(-0.035 + i * 0.035, 0.485, -0.904, 0.02, 0.034, 0.003); 
      g.use('metal', 0x23272a); for (const x of [-0.06, 0.06]) g.strut(V(x, 0.72, -0.74), V(x, 0.80, -0.95), 0.010, 8); g.use('plaster', p); loft(g, [[-0.78, 0.935, 0.12, 0.085], [-0.80, 0.94, 0.165, 0.125], [-0.96, 0.945, 0.175, 0.135], [-1.12, 0.94, 0.165, 0.125], [-1.14, 0.935, 0.12, 0.085]], 5); g.use('plaster', 0x202427); loft(g, [[-0.785, 0.93, 0.150, 0.010], [-0.96, 0.93, 0.1775, 0.010], [-1.135, 0.93, 0.150, 0.010]], 6);
    },
    bar: (g, p) => {
      g.use('metal', 0x2b2f33); for (const x of [-0.078, 0.078]) { g.strut(V(x, 0, 0), V(x * 0.8, 0.36, -0.135), 0.021, 14); } g.strut(V(-0.066, 0.34, -0.128), V(0.066, 0.34, -0.128), 0.022, 12); g.strut(V(0, 0.34, -0.128), V(0, 0.80, -0.315), 0.022, 12); g.use('plaster', p); g.push().at(0, -0.225, -0.66); for (const dx of [-0.045, 0, 0.045]) { g.push().at(dx, 0, 0); guard(g, V(0, 0.225, 0.66), 0.35, 2.35, 0.232 - Math.abs(dx) * 0.3); g.pop(); } g.pop();
      g.use('plaster', p); loft(g, [[-0.42, 0.795, 0.10, 0.045], [-0.36, 0.80, 0.135, 0.065], [-0.27, 0.785, 0.125, 0.075], [-0.21, 0.765, 0.085, 0.060], [-0.19, 0.76, 0.05, 0.035]], 2.8); g.use('metal', 0x17191b); g.strut(V(0, 0.765, -0.215), V(0, 0.765, -0.175), 0.062, 26); g.use('plaster', 0xfdf6e4, 2.4); g.strut(V(0, 0.765, -0.178), V(0, 0.765, -0.170), 0.052, 26);
      g.use('metal', 0x23272a); for (const k of [-1, 1]) { g.strut(V(k * 0.08, 0.81, -0.33), V(k * 0.24, 0.825, -0.35), 0.012, 10); g.use('leather', 0x141516); g.strut(V(k * 0.235, 0.825, -0.35), V(k * 0.36, 0.818, -0.385), 0.0185, 12); g.use('metal', 0x23272a); g.strut(V(k * 0.20, 0.825, -0.325), V(k * 0.33, 0.80, -0.31), 0.006, 6); mirrorArm(g, k, 0.825, -0.345); g.use('plaster', 0xe88a1c, 0.5); g.box(k * 0.14, 0.74, -0.205, 0.04, 0.026, 0.02, { bevel: 0.006 }); g.use('metal', 0x23272a); }
      g.use('plaster', 0x0c0e10); g.box(0, 0.853, -0.375, 0.12, 0.018, 0.07, { bevel: 0.006 }); g.use('plaster', 0xa6f0ff, 1.3); g.box(0, 0.8715, -0.375, 0.10, 0.002, 0.052);
    }, wheels: (g, f) => cast(g, 0.225, !f) },
];
export const styleOf = (id: string) => STYLES.find((s) => s.id === id) ?? STYLES[0];
/** the whole thing standing still, as one geometry */
export function whole(id: StyleId, paint = styleOf(id).paint) {
  const s = styleOf(id), g = new Geo(); g.solid = false; g.shadow = false; g.sleek = true; const at = (p: THREE.Vector3, f: () => void) => { g.push().at(p.x, p.y, p.z); f(); g.pop(); };
  s.frame(g, paint); at(s.ax[1], () => s.bar(g, paint)); at(s.ax[2], () => { s.fork?.(g, paint); s.wheels(g, true); }); at(s.ax[0], () => s.wheels(g, false));
  if (!s.motor) { g.use('metal', CHROME); g.strut(V(-0.085, BB.y, BB.z), V(0.085, BB.y, BB.z), 0.012, 10); for (const k of [-1, 1]) { g.strut(V(k * 0.092, BB.y, BB.z), V(k * 0.092, BB.y, BB.z + k * PED), 0.010, 8); g.use('metal', 0x2a2e30); g.box(k * 0.147, BB.y - 0.011, BB.z + k * PED, 0.085, 0.022, 0.07, { bevel: 0.004 }); g.use('metal', CHROME); } }
  return Geo.mk(g.arch);
}
interface Kit { s: Style; key: string; group: THREE.Group; steer: THREE.Group; fork: THREE.Group; wh: THREE.Mesh[] }

/** What the lamplighter rides: B to mount the own bicycle, W to pedal, Shift to stand on it. Also carries the rented scooter. */
/** what the bicycle has to know about whoever rides it: the player, or a friend elsewhere */
export type Rider = Pick<Player, 'biking' | 'pedal' | 'yawRate' | 'grounded' | 'groundN' | 'yaw' | 'vel' | 'standing'> & { speed(): number };
export class Bike {
  group = new THREE.Group(); private crank!: THREE.Mesh; private ped: THREE.Mesh[] = []; private dist = 0; private ang = 0; private st = 0; private lean = 0; private k = 0; on = false; private kits: Kit[] = []; private kit!: Kit;
  /** the paint on it */ paint = 0x16181a;
  /** the style on the road now */ get style() { return this.kit.s; }
  constructor() {
    this.crank = make((g) => { g.use('metal', CHROME); g.strut(V(-0.085, 0, 0), V(0.085, 0, 0), 0.012, 10); for (const k of [-1, 1]) g.strut(V(k * 0.085, 0, 0), V(k * 0.092, 0, k * PED), 0.010, 8); }); this.crank.position.copy(BB);
    for (const k of [1, -1]) { const p = make((g) => { g.use('metal', 0x2a2e30); g.box(k * 0.055, -0.011, 0, 0.085, 0.022, 0.07, { bevel: 0.004 }); g.use('plaster', 0xe08a20, 0.4); g.box(k * 0.055, -0.007, 0.036, 0.05, 0.013, 0.004); }); this.ped.push(p); }
    this.group.add(this.crank, ...this.ped); this.use('oma', 0x16181a); this.group.visible = false;
  }
  /** frame, wheel, bar, crank and pedals of the roadster, for the cyclists in the street */
  parts() { const q = this.kit.group.children, [frame, rear] = q as THREE.Mesh[]; return [frame, rear, q[2].children[0] as THREE.Mesh, this.crank, ...this.ped]; }
  /** brings out another one; the last few are kept */
  use(id: string, paint = styleOf(id).paint) {
    const s = styleOf(id), key = s.id + paint; this.paint = paint; if (this.kit?.key === key) return; let q = this.kits.find((x) => x.key === key);
    if (!q) { const steer = new THREE.Group(), fork = new THREE.Group(), group = new THREE.Group(), f = make((g) => { s.wheels(g, true); }), r = make((g) => { s.wheels(g, false); }); r.position.copy(s.ax[0]); steer.position.copy(s.ax[1]); fork.position.copy(s.ax[2]); steer.add(make((g) => s.bar(g, paint))); if (s.fork) fork.add(make((g) => s.fork!(g, paint))); fork.add(f); group.add(make((g) => s.frame(g, paint)), r, steer, fork); q = { s, key, group, steer, fork, wh: [r, f] }; this.kits.push(q); if (this.kits.length > 3) { const o = this.kits.find((x) => x !== this.kit && x !== q)!; this.kits.splice(this.kits.indexOf(o), 1); o.group.traverse((m) => (m as THREE.Mesh).geometry?.dispose()); } }
    if (this.kit) this.kit.group.removeFromParent(); this.kit = q; this.group.add(q.group); this.crank.visible = !s.motor; for (const p of this.ped) p.visible = !s.motor;
  }
  /** distance rolled drives wheels and pedals; the rider's feet and hands follow the parts they hold */
  update(dt: number, P: Rider, hero: Hero) {
    this.on = P.biking; this.k = damp(this.k, this.on ? 1 : 0, 12, dt); this.group.visible = this.k > 0.05; const v = P.speed(), G = this.group; if (!this.group.visible) { hero.seat = null; return; } const { s: S, steer, fork, wh } = this.kit;
    G.scale.setScalar(this.on ? Math.min(1, 0.6 + this.k * 0.42) : this.k); this.dist += v * dt; const drive = P.pedal; this.ang += drive * Math.min(9.5, 2.2 + v * 0.62) * dt; const ang = this.ang; wh.forEach((w, i) => (w.rotation.x = (this.dist / S.r[i]) % 6.28319)); this.crank.rotation.x = ang;
    this.st = damp(this.st, clamp(P.yawRate * (v < 3 ? 0.42 : 1.1 / Math.max(3, v)), -0.6, 0.6), 9, dt); steer.rotation.set(0, this.st, 0); fork.rotation.set(0, this.st, 0); this.lean = damp(this.lean, P.grounded ? clamp(-P.yawRate * v * 0.075, -0.42, 0.42) : 0, 7, dt);
    const slope = P.grounded ? -Math.asin(clamp(P.groundN.z * Math.cos(P.yaw) + P.groundN.x * Math.sin(P.yaw), -0.6, 0.6)) : clamp(-P.vel.y * 0.03, -0.35, 0.3); G.rotation.set(damp(G.rotation.x, -slope, 9, dt), 0, this.lean); const s = Math.sin(ang), c = Math.cos(ang); const foot = (k: number) => V(k * 0.092, BB.y - s * PED * k, BB.z + c * PED * k);
    this.ped[0].position.copy(foot(1)); this.ped[1].position.copy(foot(-1)); G.updateMatrix(); const m = G.matrix; const hand = (k: number) => V(k * S.grip[0], S.grip[1], S.grip[2]).applyAxisAngle(V(0, 1, 0), this.st).add(S.ax[1]); const up = !S.motor && P.standing;
    hero.seat = this.on ? { m, fwd: S.fwd, hip: V(S.hip[0], S.hip[1] + (up ? 0.10 : 0) + (S.motor ? 0 : Math.abs(s) * 0.008), S.hip[2] + (up ? 0.16 : 0)), feet: S.feet ? S.feet.map((q) => V(...q)) : [foot(1).add(V(0.055, 0.075, -0.045)), foot(-1).add(V(-0.055, 0.075, -0.045))], hands: [hand(1), hand(-1)] } : null;
  }
}
