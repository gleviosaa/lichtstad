import * as THREE from 'three';
import type { Geo } from './geo';

/**
 * A single-aisle airliner of the size every low-fare company flies, 38 m long and 35 m across, in liveries of our own.
 * Nose towards +x, wheels on y = 0. Every part is lofted through rings of points.
 */
type V3 = [number, number, number];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** station x, belly, back, half width */
const HULL: [number, number, number, number][] = [[19.0, 2.72, 2.82, 0.05], [18.75, 2.42, 3.2, 0.42], [18.2, 2.06, 3.62, 0.82], [17.3, 1.72, 4.12, 1.2], [16.2, 1.47, 4.72, 1.52], [15.0, 1.34, 5.06, 1.75], [13.6, 1.3, 5.2, 1.87], [11, 1.3, 5.22, 1.88], [0, 1.3, 5.22, 1.88], [-7.5, 1.3, 5.22, 1.88], [-10, 1.5, 5.22, 1.82], [-13, 2.2, 5.18, 1.52], [-16, 3.05, 5.06, 1.02], [-18.4, 3.72, 4.9, 0.5], [-19.3, 4.02, 4.72, 0.2]];
const hull = (x: number) => { let i = 0; while (i < HULL.length - 2 && HULL[i + 1][0] > x) i++; const a = HULL[i], b = HULL[i + 1], t = Math.max(0, Math.min(1, (a[0] - x) / (a[0] - b[0]))); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)]; };
const skinAt = (x: number, a: number, off = 0): V3 => { const [b, t, w] = hull(x); return [x, (b + t) / 2 + Math.sin(a) * ((t - b) / 2 + off), Math.cos(a) * (w + off)]; };

/** rings of equal length joined into one smooth surface, turned outwards by itself */
export function loft(g: Geo, rings: V3[][], closed = true, solid = false) {
  const n = rings[0].length, P: number[] = [], I: number[] = []; for (const r of rings) for (const p of r) P.push(...p); const m = closed ? n : n - 1;
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < m; k++) { const a = i * n + k, b = i * n + ((k + 1) % n), c = a + n, d = b + n; I.push(a, b, c, b, d, c); }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setIndex(I); q.computeVertexNormals(); const N = q.attributes.normal.array as Float32Array;
  let s = 0; rings.forEach((r, i) => { const c = [0, 1, 2].map((d) => r.reduce((v, p) => v + p[d], 0) / n); r.forEach((p, k) => { const o = (i * n + k) * 3; s += (p[0] - c[0]) * N[o] + (p[1] - c[1]) * N[o + 1] + (p[2] - c[2]) * N[o + 2]; }); });
  if (s < 0) { for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } for (let i = 0; i < N.length; i++) N[i] = -N[i]; } g.raw(P, N, I, { solid });
}
/** aerofoil section: leading edge at (x, y, z), chord c, thickness t; `up` turns it for the fin */
const foil = (x: number, y: number, z: number, c: number, t: number, up = false): V3[] => [[0, 0], [0.02, 0.32], [0.1, 0.8], [0.3, 1], [0.6, 0.72], [1, 0.03], [1, -0.03], [0.6, -0.55], [0.3, -0.72], [0.1, -0.55], [0.02, -0.25]].map(([u, v]) => (up ? [x - u * c, y, z + v * t * 0.5] : [x - u * c, y + v * t * 0.5, z]));

export interface Livery { body: number; belly: number; tail: number; engine: number }
export const LIVERIES: Livery[] = [{ body: 0xf1f2f0, belly: 0xc9cdd0, tail: 0x15406e, engine: 0x15406e }, { body: 0xf4f3ee, belly: 0xf4f3ee, tail: 0xd9682a, engine: 0xf4f3ee }, { body: 0xf2f4f4, belly: 0x2c8f8a, tail: 0x2c8f8a, engine: 0xf2f4f4 }];

export function plane(g: Geo, l: Livery, gear = true) {
  const s0 = g.sleek, so = g.solid; g.sleek = true; g.solid = false; const paint = (c: number) => g.use('plaster', c);
  // ---- fuselage: back, belly and the coloured tail
  const xs: number[] = []; for (let i = 0; i < HULL.length - 1; i++) { const k = i < 7 ? 2 : 3; for (let j = 0; j < k; j++) xs.push(lerp(HULL[i][0], HULL[i + 1][0], j / k)); } xs.push(-19.3); const arc = (x: number, a0: number, a1: number, n: number) => Array.from({ length: n + 1 }, (_, k) => skinAt(x, lerp(a0, a1, k / n)));
  const mid = xs.filter((x) => x >= -11), end = [-11, ...xs.filter((x) => x < -11)]; if (mid[mid.length - 1] !== -11) mid.push(-11); paint(l.body); loft(g, mid.map((x) => arc(x, -0.45, Math.PI + 0.45, 26)), false); paint(l.belly); loft(g, mid.map((x) => arc(x, Math.PI + 0.45, Math.PI * 2 - 0.45, 12)), false); paint(l.tail); loft(g, end.map((x) => arc(x, 0, Math.PI * 2, 28))); g.use('metal', 0x3b3e40); g.with(-19.25, 4.37, 0, 0, () => g.cyl(0, 0, 0, 0.17, 0.12, 0.25, 10), 0, Math.PI / 2);
  /** a thin plate that follows the skin */ const plate = (x0: number, x1: number, a0: number, a1: number, off = 0.012, m = 1, n = 2) => loft(g, Array.from({ length: m + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, k) => skinAt(lerp(x0, x1, i / m), lerp(a0, a1, k / n), off))), false);
  for (const s of [0, 1]) { const A = (a: number) => (s ? Math.PI - a : a);
    g.use('metal', 0x15191d); for (let x = 12.6; x > -11.4; x -= 0.508) { if (Math.abs(x - 1.2) < 0.2) continue; plate(x, x - 0.24, A(0.18), A(0.36)); } // windows
    g.use('metal', 0x8b9094); for (const [x, w, a0, a1] of [[14.1, 0.86, -0.32, 0.62], [-11.9, 0.8, -0.3, 0.66], [1.55, 0.55, 0.06, 0.5]]) { for (const [p, q, r, t] of [[x, x - 0.035, a0, a1], [x - w, x - w - 0.035, a0, a1], [x, x - w, a1 - 0.018, a1], [x, x - w, a0, a0 + 0.018]]) plate(p, q, A(r), A(t), 0.014); }
    g.use('metal', 0x0c0f12); plate(17.02, 16.3, A(0.72), A(1.5), 0.016, 3, 4); plate(16.86, 16.0, A(0.3), A(0.68), 0.016, 3, 3); plate(15.92, 15.4, A(0.36), A(0.66), 0.016, 2, 2); }
  // ---- wings with raked tips
  for (const s of [-1, 1]) { const W: [number, number, number, number, number][] = [[4.4, 2.0, 1.2, 8.0, 1.05], [2.3, 2.35, 5.4, 5.1, 0.62], [-3.4, 3.3, 16.0, 1.75, 0.2], [-3.9, 3.55, 16.7, 1.45, 0.16], [-4.6, 4.5, 17.2, 1.0, 0.1], [-5.3, 5.7, 17.55, 0.6, 0.06]]; g.use('plaster', 0xb9bdc0); loft(g, W.slice(0, 4).map(([x, y, z, c, t]) => foil(x, y, s * z, c, t))); paint(l.tail); loft(g, W.slice(3).map(([x, y, z, c, t]) => foil(x, y, s * z, c, t)));
    g.use('metal', 0xd9dcde); for (const [a, b] of [[0, 1], [1, 2]]) g.strut([W[a][0] - 0.06, W[a][1], s * W[a][2]], [W[b][0] - 0.03, W[b][1], s * W[b][2]], 0.07, 6); g.use('plaster', 0xaab0b4); for (const [x, y, z, c] of [[-1.6, 2.28, 4.6, 2.6], [-2.7, 2.75, 8.6, 2.3], [-3.7, 3.0, 12, 1.9]]) g.with(x, y - 0.16, s * z, 0, () => g.lathe([[0.01, -c / 2], [0.16, -c * 0.2], [0.17, c * 0.15], [0.01, c / 2]], 8), 0, Math.PI / 2);
    paint(l.tail === l.belly ? l.body : l.tail); loft(g, [[-14.6, 4.75, 0.35, 3.9, 0.4], [-18.0, 5.35, 7.0, 1.5, 0.14]].map(([x, y, z, c, t]) => foil(x, y, s * z, c, t)));
    // ---- engines
    g.with(2.2, 1.62, s * 4.85, 0, () => { paint(l.engine); g.lathe([[0.62, -1.9], [0.93, -1.1], [1.06, 0.2], [1.06, 1.5], [1.02, 1.8]], 28); g.use('metal', 0xd7dadc); g.lathe([[1.02, 1.8], [0.97, 1.98], [0.88, 1.96]], 28); g.use('metal', 0x33373a); g.lathe([[0.88, 1.96], [0.8, 1.35]], 28, 0, Math.PI * 2, { inside: true }); g.lathe([[0.8, 1.35], [0.24, 1.38]], 28); g.use('metal', 0x17191b); g.lathe([[0.24, 1.38], [0.18, 1.62], [0.01, 1.86]], 16); g.use('metal', 0x5b5550); g.lathe([[0.02, -2.7], [0.3, -2.1], [0.5, -1.7]], 16); }, 0, -Math.PI / 2);
    g.use('plaster', 0xc4c8ca); loft(g, [[3.3, 2.55, 0.1], [0.5, 2.5, 0.24], [-1.2, 2.35, 0.06]].map(([x, y, w]) => [[x, y + 0.2, s * 4.85 - w], [x, y + 0.2, s * 4.85 + w], [x, y - 0.55, s * 4.85 + w], [x, y - 0.55, s * 4.85 - w]] as V3[])); }
  paint(l.tail); loft(g, [[-9.6, 5.05, 9.0, 0.1], [-13.0, 5.6, 5.9, 0.42], [-17.8, 12.2, 2.0, 0.16]].map(([x, y, c, t]) => foil(x, y, 0, c, t, true)));
  if (gear) wheels(g);
  g.solid = so; g.sleek = s0;
  if (so) { const h = g.shadow; g.shadow = false; const box = (x: number, y: number, z: number, w: number, hh: number, d: number) => g.boxCol(x, y, z, w, hh, d); box(0, 1.3, 0, 34, 3.6, 3.2); for (const s of [-1, 1]) { box(1.2, 0.5, s * 4.85, 4.6, 2.2, 2); box(-0.6, 0, s * 2.86, 1.2, 1.4, 1.2); } box(13.4, 0, 0, 0.8, 1.5, 0.8); g.shadow = h; }
}
/** the undercarriage on its own: a plane in the air folds it away */
export function wheels(g: Geo) { const wheel = (x: number, z: number, r: number) => g.with(x, r, z, 0, () => { g.use('metal', 0x141414); g.cyl(0, -0.17, 0, r, r, 0.34, 20); g.use('metal', 0xb9bec1); g.cyl(0, -0.18, 0, r * 0.5, r * 0.5, 0.36, 14); }, Math.PI / 2); for (const s of [-1, 1]) { for (const d of [-0.38, 0.38]) wheel(-0.6, s * 2.86 + d, 0.56); g.use('metal', 0xd2d5d6); g.strut([-0.6, 0.5, s * 2.86], [-0.6, 2.2, s * 2.7], 0.13, 8); g.strut([-0.6, 1.2, s * 2.84], [-0.4, 2.1, s * 1.7], 0.07, 6); wheel(13.4, s * 0.24, 0.34); } g.use('metal', 0xd2d5d6); g.strut([13.4, 0.3, 0], [13.6, 1.8, 0], 0.09, 8); }
