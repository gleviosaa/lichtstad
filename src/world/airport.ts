import { leanTexture } from '../render/lean';
import { touchMode } from '../core/touch-mode';
import * as THREE from 'three';
import { G } from '../render/globals';
import { makeMat } from '../render/material';
import type { Physics } from '../game/physics';
import type { Heightfield } from './heightfield';
import type { LampMap } from './props';
import { LIGHTS, RUNWAY, STANDS, WINDSOCK } from './airfield-data';
import { Geo } from './geo';
import { LIVERIES, plane, wheels } from './plane';
import { Glass } from './square';
import { airpark } from './airpark';

/** Kept outside the builders: a function made inside one would hold its whole raw model for as long as the material lives. */
const keyOf = (s: string) => () => s;

/**
 * Eindhoven Airport as it stands since the end of 2026: the terminal of 1993 with its raised hall, the hotel slab on top
 * of it, the wing with solar panels and the new entrance hall under a white lattice roof with branching columns.
 * Outline and heights from the register, OpenStreetMap and the laser scan; the shapes of the new hall from the architect's pictures.
 * u runs north-east along the building, v towards the forecourt; the hotel stands at the origin.
 */
type V3 = [number, number, number];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const AIR = { x: -5666, z: -1824, yaw: 0.9617 };
const WHITE = 0xeceeed, SILVER = 0xb4babd, DARK = 0x2a2f33, PANE: [number, number, number, number] = [0.8, 0.88, 0.9, 0.17];
/** an outline in (v, y) drawn out along u */
const along = (g: Geo, u0: number, u1: number, out: [number, number][], solid = true) => g.with((u0 + u1) / 2, 0, 0, -Math.PI / 2, () => g.extrude(out, u1 - u0, 0, { solid }));

/** a leaning glass front from (v0, y0) up to (v1, y1), with bars; rooms behind it */
function front(g: Geo, u0: number, u1: number, v0: number, y0: number, v1: number, y1: number, bay: number, bar: number) {
  g.use('metal', 0xaab9bf); g.seed = Math.abs(Math.round(u0)) % 97; g.quad([u0, y0, v0], [u1, y0, v0], [u1, y1, v1], [u0, y1, v1], true, true); const n = Math.round((u1 - u0) / bay), s = g.solid; g.solid = false; g.sleek = true; g.use('metal', bar);
  for (let i = 0; i <= n; i++) { const u = u0 + ((u1 - u0) * i) / n; g.strut([u, y0, v0 + 0.05], [u, y1, v1 + 0.05], 0.05, 4, { square: true }); } for (let y = y0 + 1.6; y < y1 - 0.6; y += 1.6) { const t = (y - y0) / (y1 - y0), v = v0 + (v1 - v0) * t; g.box((u0 + u1) / 2, y, v + 0.05, u1 - u0, 0.07, 0.08); } g.sleek = false; g.solid = s;
}
function old(g: Geo) {
  // the long low building on the apron side
  const low = (u0: number, u1: number, v1: number) => { g.use('plaster', 0xd9dcdb); along(g, u0, u1, [[-62.6, 0], [v1, 0], [v1, 9.2], [-62.6, 9.2]]); g.use('zinc', SILVER); along(g, u0, u1, [[-64.2, 9.1], [v1 + 0.9, 9.1], [v1 + 1.1, 9.4], [v1 + 0.7, 9.75], [-63.8, 9.75], [-64.4, 9.4]]); front(g, u1, u0, -62.7, 0.9, -63.4, 8.4, 3.6, 0x747b80); };
  low(-83, 119, -20); low(119, 177, -20); front(g, 119.5, 176.6, -19.8, 0.4, -19.2, 8.6, 3.6, 0x6b7277);
  // the raised hall on the forecourt side, its silver roof turned down over the front
  const hall = (u0: number, u1: number) => { g.use('plaster', 0xd5d8d7); along(g, u0, u1, [[-23.4, 9.6], [-23.4, 11.4], [-7.6, 12.2], [-3.2, 11], [-3.2, 0], [-20, 0], [-20, 9.6]]); g.use('zinc', SILVER); along(g, u0, u1, [[-24, 11.3], [-7.5, 12.1], [-2, 11.2], [0.6, 10], [0.9, 9.6], [0.5, 9.3], [-2.3, 10.7], [-3.4, 11], [-3.4, 11.7], [-2, 11.55], [-7.4, 12.55], [-24, 11.7]], false); };
  hall(4.6, 119.4); front(g, 47.6, 119, -3, 0.3, -0.9, 9.6, 2.4, 0x6b7277); g.use('plaster', 0xd5d8d7); along(g, -26, -11, [[-23.4, 9.6], [-23.4, 11.4], [-7.6, 12.2], [-3, 11], [-3, 0], [-20, 0], [-20, 9.6]]);
  // the arched glass porch beside the hotel
  g.use('zinc', SILVER); const A: [number, number][] = []; for (let i = 0; i <= 12; i++) { const t = i / 12; A.push([-3 + 22.8 * t, 6.4 + 4.4 * Math.sin((0.16 + t * 0.62) * Math.PI)]); } const top = A.map(([a, b]) => [a, b + 0.42] as [number, number]).reverse(); along(g, 4.6, 47.6, [...A, ...top]); const [ev, ey] = A[12];
  front(g, 5, 47.2, 17, 0.3, ev - 0.7, ey - 0.05, 2.15, 0x8b9296); g.use('metal', 0xffffff); g.quad([47.2, 0.3, 17], [47.2, 0.3, -2.8], [47.2, 6.6, -2.8], [47.2, ey - 0.4, 17], true, true);
  g.solid = false; for (let u = 6; u <= 47; u += 4.55) { g.use('plaster', WHITE); g.strut([u, 0, 18.2], [u, ey, ev - 0.2], 0.2, 4, { square: true }); } g.solid = true; doors(g, 26, 17.35);
}
/** sliding doors under a dark portal */
function doors(g: Geo, u: number, v: number) { g.use('metal', DARK); const s = g.sleek; g.sleek = true; g.box(u - 2.5, 0, v, 0.3, 3.1, 1.3); g.box(u + 2.5, 0, v, 0.3, 3.1, 1.3); g.box(u, 3.1, v, 5.3, 0.45, 1.5); g.sleek = s; }

function hotel(g: Geo) {
  const P: [number, number][] = [[-23.4, 9.8], [21.6, 9.8], [22.6, 10.6], [25.1, 29.4], [24.7, 30.7], [23.6, 31.4], [6.5, 33.7], [4.4, 33.8], [2.4, 33.6], [-22.4, 31], [-23.4, 30.4], [-23.7, 29.4]];
  g.sleek = true; g.use('plaster', 0xe4e6e6); g.with(-3.3, 0, 0, -Math.PI / 2, () => { g.extrude(P, 7.55, 3.95); g.extrude(P, 7.55, -3.95); }); g.use('plaster', DARK); g.with(-3.3, 0, 0, -Math.PI / 2, () => g.extrude(P.map(([a, b]) => [a * 0.985 + 0.02, 21 + (b - 21) * 0.985] as [number, number]), 0.6, 0, { solid: false }));
  // foot between the terminal roofs and down to the forecourt
  g.use('plaster', 0x9aa0a3); g.box(-3.3, 0, 1, 13.4, 10, 41); front(g, -10.4, 3.9, 21.8, 0.3, 21.8, 9.4, 2.4, 0x5b6266); g.solid = false;
  const inside = (v: number, y: number) => { const edge = y < 29.4 ? 22.6 + ((y - 10.6) / 18.8) * 2.5 : 24.6 - (y - 29.4) * 1.1, roof = v > 4.4 ? 33.8 - ((v - 4.4) / 19.2) * 2.4 : 33.8 - ((4.4 - v) / 26.8) * 2.8; return v < edge - 1.6 && v > -22 && y < roof - 1.7; };
  for (const s of [-1, 1]) { const u = -3.3 + s * 7.74; g.use('plaster', 0xb9bec0); for (let v = -21.2; v < 25; v += 3.5) for (let y = 10.4; y < 33; y += 0.5) if (inside(v - 1.5, y) && inside(v + 1.5, y + 0.5)) { let y1 = y; while (inside(v - 1.5, y1 + 0.5) && inside(v + 1.5, y1 + 0.5)) y1 += 0.5; g.box(u, y, v, 0.012, y1 - y + 1.2, 0.03); break; }
    for (let r = 0; r < 8; r++) { const y = 11.3 + r * 2.85; g.use('plaster', 0xb9bec0); let a = -22.8, b = 24; while (b > 0 && !inside(b, y)) b -= 0.4; g.box(u, y - 0.75, (a + b) / 2, 0.012, 0.03, b - a + 2.6); for (let c = 0; c < 14; c++) { const v = -20.4 + c * 3.5 + (r % 2 ? 0.95 : 0); if (!inside(v + 0.9, y + 1.1) || (s < 0 && r > 5 && v > 7.6 && v < 19)) continue; g.use('metal', 0x5c666c); g.box(u, y - 0.06, v, 0.07, 1.27, 1.87); g.use('metal', 0xffffff); g.seed = (r * 17 + c * 5 + s) % 91; const x = u + s * 0.045; s > 0 ? g.quad([x, y, v + 0.87], [x, y, v - 0.87], [x, y + 1.15, v - 0.87], [x, y + 1.15, v + 0.87], true) : g.quad([x, y, v - 0.87], [x, y, v + 0.87], [x, y + 1.15, v + 0.87], [x, y + 1.15, v - 0.87], true); } } }
  for (let r = 0; r < 7; r++) for (const c of [-5.6, -1.9, 1.9, 5.6]) { const y = 11.8 + r * 2.85, v = 22.6 + ((y - 10.6) / 18.8) * 2.5 + 0.06, w = v + 0.155; g.use('metal', 0xffffff); g.seed = r * 7 + c; g.quad([-3.3 + c - 0.8, y, v], [-3.3 + c + 0.8, y, v], [-3.3 + c + 0.8, y + 1.15, w], [-3.3 + c - 0.8, y + 1.15, w], true); }
  for (let r = 0; r < 6; r++) for (const c of [-5.6, -1.9, 1.9, 5.6]) { const y = 11.8 + r * 2.85; g.use('metal', 0xffffff); g.seed = r * 5 + c + 40; g.quad([-3.3 + c + 0.8, y, -23.86], [-3.3 + c - 0.8, y, -23.86], [-3.3 + c - 0.8, y + 1.15, -23.86], [-3.3 + c + 0.8, y + 1.15, -23.86], true); }
  g.solid = true; g.sleek = false;
}
/** the wing on the left: glass band leaning out over a dark foot, solar panels all over the roof */
function wing(g: Geo) {
  g.use('plaster', 0x4a4f53); along(g, -169.5, -83.4, [[-62.5, 0], [-20.5, 0], [-20.5, 9], [-62.5, 9]]); g.use('zinc', SILVER); along(g, -170.6, -83.2, [[-64.6, 8.9], [-17.2, 8.9], [-16.6, 9.3], [-17.2, 9.8], [-64.2, 9.8], [-64.9, 9.3]]);
  front(g, -169, -84, -20.2, 4.4, -18, 8.8, 3.4, 0x7d858a); front(g, -169, -84, -20.35, 0.4, -20.35, 3.6, 3.4, 0x3a4044); front(g, -84, -169, -62.8, 0.9, -63.6, 8.2, 3.4, 0x747b80); g.use('zinc', 0x99a0a4); g.box(-126.5, 3.6, -19.7, 85, 0.8, 1.2);
  g.solid = false; g.sleek = true; const rows = (u0: number, u1: number, v0: number, v1: number, y: number) => { for (let v = v0; v < v1; v += 2.5) { g.use('metal', 0x16243c); g.quad([u0, y + 0.12, v + 1.1], [u1, y + 0.12, v + 1.1], [u1, y + 0.42, v], [u0, y + 0.42, v]); g.quad([u1, y + 0.12, v + 1.2], [u0, y + 0.12, v + 1.2], [u0, y + 0.42, v + 2.3], [u1, y + 0.42, v + 2.3]); } }; for (const [a, b] of [[-168.5, -140.5], [-139, -112], [-110.5, -85]]) { rows(a, b, -62, -44, 9.8); rows(a, b, -40, -19.5, 9.8); } for (const [a, b] of [[-81, -45], [-43, -14]]) rows(a, b, -61, -28, 9.75);
  g.use('plaster', 0x8d9396); for (let u = -160; u < -90; u += 8) g.box(u, 9.8, -42, 4.6, 0.9, 2.2); g.use('plaster', 0xc9cdce); for (const [u, v, w, d, h] of [[20, -44, 14, 7, 2.2], [48, -40, 9, 6, 1.8], [80, -46, 18, 6, 2.4], [112, -42, 8, 8, 2], [150, -46, 14, 9, 2.6]]) g.box(u, 9.75, v, w, h, d); g.sleek = false; g.solid = true;
}
/** white lattice roof on branching columns, glass walls, and a hall one can walk into */
const H = { u0: -82, u1: -28, back: -20, glass: 16.6, r0: -88, r1: -22.5, rv: 25.4, y: 12.4 };
function hall(g: Geo, gl: Glass) {
  const { u0, u1, back, glass, r0, r1, rv, y } = H, um = (u0 + u1) / 2;
  // roof with rounded edges and grass on top
  g.sleek = true; g.use('plaster', 0xf2f3f2); const O = (k: number, R = 2.6): [number, number][] => { const o: [number, number][] = [[r0 + k, back], [r1 - k, back]]; for (const [cx, cz, a] of [[r1 - k - R, rv - k - R, 0], [r0 + k + R, rv - k - R, Math.PI / 2]]) for (let i = 0; i <= 6; i++) { const t = a + (i / 6) * (Math.PI / 2); o.push([cx + Math.cos(t) * R, cz + Math.sin(t) * R]); } return o; };
  g.slab(O(0.35), y + 0.1, 0.5); g.slab(O(0), y + 0.6, 0.55); g.slab(O(0.3), y + 1.15, 0.42); g.sleek = false; g.use('moss', 0xa9b86a); g.slab(O(1.6), y + 1.5, 0.16, { solid: false });
  g.solid = false; g.shadow = false; g.use('plaster', 0xffffff, 0.34); g.quad([r0 + 1, y + 0.08, back], [r1 - 1, y + 0.08, back], [r1 - 1, y + 0.08, rv - 1], [r0 + 1, y + 0.08, rv - 1]);
  // lattice: three directions of white ribs
  g.sleek = true; g.use('plaster', 0xf4f5f4); const S = 5.2, h = 0.13, yb = y - 0.55; const clip = (a: [number, number], b: [number, number]) => { let t0 = 0, t1 = 1; const d = [b[0] - a[0], b[1] - a[1]]; for (const [p, q] of [[-d[0], a[0] - r0 - 0.9], [d[0], r1 - 0.9 - a[0]], [-d[1], a[1] - back], [d[1], rv - 0.9 - a[1]]]) { if (!p) { if (q < 0) return; continue; } const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); } if (t1 - t0 < 0.01) return; g.strut([a[0] + d[0] * t0, yb, a[1] + d[1] * t0], [a[0] + d[0] * t1, yb, a[1] + d[1] * t1], h, 4, { square: true }); };
  for (let v = back; v < rv; v += S * 0.866) clip([r0 - 5, v], [r1 + 5, v]); for (let u = r0 - 40; u < r1 + 40; u += S) { clip([u, back - 1], [u + 60 * 0.5774, back + 59]); clip([u, back - 1], [u - 60 * 0.5774, back + 59]); }
  for (let v = back, j = 0; v < rv - 1; v += S * 0.866, j++) for (let u = r0 + 2 + (j % 2) * S * 0.5; u < r1 - 1; u += S) g.strut([u, yb, v], [u, y + 0.1, v], 0.05, 4);
  // columns that branch towards the roof
  const rib = (p: V3[], r0: number, r1: number) => { const c = new THREE.CatmullRomCurve3(p.map((q) => V(...q))); g.tube(c.getPoints(14), (t) => r0 + (r1 - r0) * t, 8); }; g.shadow = true;
  for (const [v, n] of [[20.6, 5], [4, 4], [-10, 4]]) for (let i = 0; i < n; i++) { const u = n === 5 ? u0 + 1.5 + i * 12.75 : u0 + 8 + i * 12.7, q = v > 20 ? 1 : 0; g.use('plaster', 0xf4f5f4); rib([[u, 0, v - q * 1.6], [u, 4, v - q * 0.9], [u, 7.6, v]], 0.46, 0.4); for (const s of [-1, 1]) rib([[u, 7.4, v], [u + s * 0.7, 9.6, v + q * 0.3], [u + s * 2.6, 11.2, v + q * 0.9], [u + s * 5.6, yb, v + q * 1.4]], 0.36, 0.13); rib([[u, 7.4, v], [u, 9.8, v - 0.7], [u, 11.2, v - 2.4], [u, yb, v - 5]], 0.36, 0.13); if (q) rib([[u, 7.4, v], [u, 10, v + 0.6], [u, yb, v + 3.4]], 0.34, 0.13); g.shadow = false; g.solid = true; g.boxCol(u, 0, v - q * 1.1, 0.8, 4, 0.9); g.solid = false; g.shadow = true; }
  // glass walls, leaning outwards
  g.shadow = false; const wall = (a: V3, b: V3, c: V3, d: V3, gaps: [number, number][] = []) => { const A = V(...a), B = V(...b), C = V(...c), D = V(...d), L = A.distanceTo(B), n = Math.round(L / 2.4), P = (s: number, t: number) => A.clone().lerp(B, s).lerp(D.clone().lerp(C, s), t).toArray() as V3, open = (s: number) => gaps.some(([p, q]) => s * L > p && s * L < q); for (let i = 0; i < n; i++) { const s0 = i / n, s1 = (i + 1) / n, o = open((s0 + s1) / 2), t0 = o ? 0.27 : 0; gl.quad(P(s0, t0), P(s1, t0), P(s1, 1), P(s0, 1), PANE); if (!o) { g.solid = true; const p = P(s0, 0), q = P(s1, 0), r = P(s1, 0.4), w = P(s0, 0.4); const keep = g.arch; g.arch = new (keep.constructor as any)(); g.quad(p, q, r, w); g.quad(q, p, w, r); g.arch = keep; g.solid = false; } g.use('metal', 0xc9ced0); g.strut(P(s0, t0), P(s0, 1), 0.055, 4, { square: true }); } g.strut(P(1, 0), P(1, 1), 0.055, 4, { square: true }); for (let k = 1; k < 5; k++) { if (gaps.length && k === 1) { let s = 0; for (const [p, q] of [...gaps, [L, L]] as [number, number][]) { if (p / L > s) g.strut(P(s, 0.2), P(p / L, 0.2), 0.04, 4, { square: true }); s = q / L; } } else g.strut(P(0, k / 5), P(1, k / 5), 0.04, 4, { square: true }); } };
  const T = yb + 0.1; wall([u0, 0, glass], [u1, 0, glass], [u1 + 1, T, glass + 2], [u0 - 1, T, glass + 2], [[14.4, 19.2], [33.6, 38.4]]); wall([u0, 0, -19], [u0, 0, glass], [u0 - 1, T, glass + 2], [u0 - 1, T, -19]); wall([u1, 0, glass], [u1, 0, -3], [u1 + 1, T, -3], [u1 + 1, T, glass + 2]); g.solid = true; g.shadow = true; for (const d of [16.8, 36]) doors(g, u0 + d, glass + 0.1);
  // floor and what stands in the hall
  g.use('plaster', 0xdedbd2, 0.07); g.box(um, -0.6, (back + glass) / 2, u1 - u0, 0.66, glass - back - 0.4); g.sleek = true; g.use('plaster', 0xe9e8e4); g.box(um, 0.06, back + 0.6, u1 - u0, y, 0.5); g.use('wood', 0xb98a5a); g.sleek = false; g.box(um, 0.06, back + 1, u1 - u0 - 1, 4.4, 0.3); g.sleek = true;
  for (let i = 0; i < 9; i++) { const u = u0 + 5 + i * 5.4; g.use('plaster', 0x2c3438); g.box(u, 0.06, back + 3.4, 3.6, 1.08, 0.9); g.use('wood', 0xc79a68); g.box(u, 1.14, back + 3.4, 3.8, 0.06, 1.1, { solid: false }); g.use('metal', 0x9aa0a4); g.box(u, 0.06, back + 4.6, 3.4, 0.36, 1.2); }
  g.solid = false; for (let u = u0 + 8; u < u1 - 4; u += 9.5) for (const v of [-4, 8]) { g.use('metal', 0x5a6266); g.box(u, 0.42, v, 3.4, 0.06, 0.55); g.box(u, 0.5, v, 3.4, 0.5, 0.05); for (const s of [-1.5, 1.5]) g.box(u + s, 0.06, v, 0.06, 0.4, 0.5); g.solid = true; g.boxCol(u, 0, v, 3.4, 0.9, 0.6); g.solid = false; }
  // kiosk with a wooden top
  g.solid = true; g.use('plaster', 0xe6e3da); g.box(u1 - 9, 0.06, 3, 7, 1.1, 5); g.use('wood', 0xb98a5a); g.sleek = false; g.box(u1 - 9, 2.9, 3, 7.6, 0.4, 5.6, { solid: false }); g.sleek = true; for (const [a, b] of [[-3.3, -2.3], [3.3, -2.3], [-3.3, 2.3], [3.3, 2.3]]) { g.use('metal', DARK); g.box(u1 - 9 + a, 1.1, 3 + b, 0.1, 1.8, 0.1); } g.sleek = false;
}
/** what stands on the forecourt: blocks against cars, dark masts, a glass roof over the bus stop */
function court(g: Geo, gl: Glass, lamp: (x: number, y: number, z: number, c: number, r: number, i: number) => void, h: (u: number, v: number) => number) {
  g.use('concrete', 0xb9b6ae); for (let u = -150; u < 60; u += 4.4) { if (Math.abs(u + 65) < 3 || Math.abs(u + 46) < 3) continue; const v = 32.5; g.box(u, h(u, v), v, 1.1, 0.75, 0.8, { bevel: 0.05 }); }
  for (const u of [-140, -112, -84, -56, -28, 8, 34]) { const v = 29.5, y = h(u, v); g.use('metal', 0x24282b); g.sleek = true; g.box(u, y, v, 0.34, 15, 0.34, { solid: true }); g.solid = false; for (let k = 0; k < 7; k++) { g.use('metal', 0x24282b); g.box(u, y + 11.2 + k * 0.55, v, 0.9, 0.12, 0.62); g.use('plaster', 0xfff0d2, 0); const n = g.nightOnly; g.nightOnly = 1; g.use('plaster', 0xfff0d2, 3); g.box(u, y + 11.14 + k * 0.55, v, 0.7, 0.05, 0.5); g.nightOnly = n; } g.solid = true; g.sleek = false; lamp(u, 9, v, 0xffe9c8, 20, 1.1); lamp(u, 9, v - 12, 0xffe9c8, 16, 0.7); }
  for (let u = H.u0 + 6; u < H.u1; u += 11) for (const v of [-12, 0, 12, 21]) lamp(u, 8, v, 0xfff1dc, 13, 0.95); for (let u = 10; u < 47; u += 12) lamp(u, 5, 15, 0xffe6c0, 12, 0.9); void gl;
}
/** a board as the airport has them: yellow with black, or blue with flight times */
function board(w: number, h: number, draw: (x: CanvasRenderingContext2D, W: number, H: number) => void, glow = 0.55) {
  const c = document.createElement('canvas'); c.width = touchMode ? 512 : 1024; c.height = Math.max(1, Math.round((c.width * h) / w)); const t = leanTexture(new THREE.CanvasTexture(c)); draw(c.getContext('2d')!, c.width, c.height); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = makeMat({ name: 'airboard', params: { map: t, transparent: true, alphaTest: 0.4 }, surface: `gRough=.4; gAO=1.; gEmi=diffuseColor.rgb*(${glow.toFixed(2)}*(.35+uNight));` }); m.customProgramCacheKey = keyOf('airboard' + glow); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
}
const FONT = '"Helvetica Neue", Arial, sans-serif';
const FLIGHTS = [['06:25', 'Málaga'], ['06:40', 'Budapest'], ['07:05', 'İstanbul'], ['07:30', 'Lisboa'], ['08:10', 'Milano'], ['09:15', 'Kraków'], ['10:20', 'Dublin'], ['11:45', 'Alicante'], ['12:30', 'Sofia'], ['13:55', 'Porto']];

export class Airport {
  group = new THREE.Group(); private near = new THREE.Group(); private field = new THREE.Group(); private sky = new THREE.Group(); private sock: THREE.Object3D | null = null; private legs: THREE.Object3D | null = null; private lights: THREE.InstancedMesh | null = null; private t = 20; private mode = 0;
  steps: (() => void)[] = [];
  constructor(private hf: Heightfield, ph: Physics, lm: LampMap) {
    const { x, z, yaw } = AIR, y = Math.max(...[[-80, -18], [-30, -18], [-56, 0], [-80, 14], [-30, 14], [-56, -10]].map(([u, v]) => hf.at(x + u * 0.572 + v * 0.82, z - u * 0.82 + v * 0.572))) - 0.02, M = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z), w = (u: number, v: number) => V(u, 0, v).applyMatrix4(M), h = (u: number, v: number) => { const p = w(u, v); return hf.at(p.x, p.z) - y; }; const c = new THREE.Color();
    const lamp = (a: number, b: number, d: number, col: number, r: number, i: number) => { const p = V(a, b, d).applyMatrix4(M); lm.add(p.x, p.z, r, i * 0.55, c.set(col)); };
    const fin = (g: Geo, name: string, to = this.near) => { const o = g.build(); o.position.set(x, y, z); o.rotation.y = yaw; o.name = name; o.updateMatrixWorld(true); to.add(o); if (g.colI.length) { const q = g.colliderGeometry(); q.applyMatrix4(M); ph.addStatic(q, 'air-' + name); } return o; };
    this.group.name = 'airport'; this.near.name = 'airport-near'; this.group.add(this.near, this.field, this.sky);
    this.steps = [() => { const g = new Geo(); old(g); hotel(g); wing(g); fin(g, 'terminal', this.group); },
      () => { const g = new Geo(), gl = new Glass(); hall(g, gl); court(g, gl, lamp, h); const o = fin(g, 'hall'), m = gl.mesh(); o.add(m); this.boards(o); },
      () => this.stands(ph), () => this.lamps(), () => this.near.add(airpark(hf, ph, lm))];
  }
  private boards(o: THREE.Object3D) {
    const put = (m: THREE.Mesh, x: number, y: number, z: number, r = 0) => { m.position.set(x, y, z); m.rotation.y = r; m.updateMatrixWorld(true); o.add(m); };
    const name = board(27, 2.9, (c, W, h) => { c.fillStyle = '#f4f6f7'; c.font = `500 ${h * 0.82}px ${FONT}`; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillText('EindhovenAirport', W / 2, h * 0.53, W * 0.98); }, 1.1); put(name, -62, H.y + 3.1, H.rv - 1.2);
    const word = (s: string) => board(9, 1, (c, W, h) => { c.fillStyle = '#f2c31b'; c.fillRect(0, 0, W, h); c.fillStyle = '#16181a'; c.font = `700 ${h * 0.6}px ${FONT}`; c.textBaseline = 'middle'; c.fillText(s, h * 0.4, h * 0.54, W * 0.94); }); put(word('Vertrek · Departures'), H.u0 + 16.8, 4.3, H.glass + 1.35); put(word('Aankomst · Arrivals'), H.u0 + 36, 4.3, H.glass + 1.35);
    const list = (title: string, k: number) => board(8, 4.2, (c, W, h) => { c.fillStyle = '#0d2440'; c.fillRect(0, 0, W, h); c.fillStyle = '#f2c31b'; c.font = `700 ${h * 0.12}px ${FONT}`; c.fillText(title, W * 0.04, h * 0.15); c.font = `500 ${h * 0.1}px ${FONT}`; FLIGHTS.slice(0, 6).forEach((_, i) => { const f = FLIGHTS[(i * 3 + k) % FLIGHTS.length], q = h * (0.31 + i * 0.125); c.fillStyle = '#f4f6f7'; c.fillText(f[0], W * 0.04, q); c.fillText(f[1], W * 0.24, q); c.fillStyle = '#8fd19a'; c.fillText(String(1 + ((i * 7 + k) % 12)).padStart(2, '0'), W * 0.86, q); }); }, 0.9);
    put(list('Vertrek  Departures', 0), H.u0 + 12, 7.2, H.back + 1.3); put(list('Aankomst  Arrivals', 1), H.u0 + 36, 7.2, H.back + 1.3); const hot = board(9, 1.7, (c, W, h) => { c.fillStyle = '#4b5358'; c.font = `600 ${h * 0.78}px Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('AIRPORT HOTEL', W / 2, h * 0.53, W * 0.98); }, 0.4); put(hot, -11.12, 30, 13.2, -Math.PI / 2);
  }
  /** parked aircraft: three liveries, merged per livery; half of the stands are taken */
  private stands(ph: Physics) {
    const take = [0, 2, 3, 5, 7, 8, 11, 13]; for (const k of [0, 1, 2]) { const g = new Geo(); for (const [i, s] of take.entries()) { if (i % 3 !== k) continue; const [x, z, t] = STANDS[s]; g.push().at(x + 5800, this.hf.at(x, z), z + 1700, -t); plane(g, LIVERIES[k]); this.stairs(g); g.pop(); } const o = g.build(); o.position.set(-5800, 0, -1700); o.name = 'aircraft' + k; o.updateMatrixWorld(true); this.near.add(o); const q = g.colliderGeometry(); q.translate(-5800, 0, -1700); ph.addStatic(q, 'air-planes' + k); }
    const g = new Geo(); plane(g, LIVERIES[0], false); const o = g.build(); this.sky.add(o); const w = new Geo(); wheels(w); this.legs = w.build(); this.sky.add(this.legs); this.sky.name = 'flight'; this.sky.visible = false;
  }
  /** steps on wheels at the front door, and cones round the wing tips */
  private stairs(g: Geo) {
    const s = g.sleek; g.sleek = true; const z = 1.9; g.use('plaster', 0xe8b321); g.box(13.7, 0.35, z + 4.4, 1.5, 0.5, 5.6, { bevel: 0.06 }); g.use('metal', 0xb7bcbf); g.with(13.7, 0.8, z + 6.6, 0, () => { const n = 12; for (let i = 0; i < n; i++) g.box(0, (i + 1) * 0.16, -i * 0.42, 1.25, 0.05, 0.42, { solid: false }); }); g.box(13.7, 2.66, z + 1, 1.4, 0.08, 1.7); for (const q of [-0.68, 0.68]) { g.strut([13.7 + q, 1.9, z + 6.7], [13.7 + q, 3.75, z + 1.8], 0.03, 5, { solid: false }); g.strut([13.7 + q, 3.75, z + 1.8], [13.7 + q, 3.75, z + 0.3], 0.03, 5, { solid: false }); g.strut([13.7 + q, 0.7, z + 3.4], [13.7 + q, 2.7, z + 1], 0.05, 5, { solid: false }); } g.use('metal', 0x161616); for (const [a, b] of [[-0.75, 2.2], [0.75, 2.2], [-0.75, 6.4], [0.75, 6.4]]) g.with(13.7 + a, 0.32, z + b, 0, () => g.cyl(0, -0.1, 0, 0.32, 0.32, 0.2, 14, { solid: false }), 0, Math.PI / 2);
    g.use('plaster', 0xe0521c); for (const [a, b] of [[-4.4, 18.4], [-4.4, -18.4], [3.2, 7.2], [3.2, -7.2], [-19.8, 0], [19.8, 0]]) { g.cyl(a, 0, b, 0.16, 0.03, 0.62, 10, { solid: false }); g.box(a, 0, b, 0.36, 0.04, 0.36, { solid: false }); } g.sleek = s;
  }
  /** surveyed lights: low lamps beside the lines, blue along taxiways, white along the runway */
  private lamps() {
    const n = LIGHTS.length / 3, geo = new THREE.CylinderGeometry(0.09, 0.13, 0.32, 8); geo.translate(0, 0.16, 0); const mat = makeMat({ name: 'airlight', vertPars: 'uniform float uNight; varying float vTop;', vert: 'vTop=position.y;\n#ifdef USE_INSTANCING\n transformed*=1.+uNight*clamp(distance(cameraPosition,instanceMatrix[3].xyz)*.022-.5,0.,16.);\n#endif\n', fragPars: 'varying float vTop;', surface: 'float tp=step(.2,vTop); vec3 lc=vColor.rgb; diffuseColor.rgb=mix(vec3(.75,.42,.04),vec3(.5),tp); gRough=.4; gAO=1.; gEmi=lc*tp*(.25+22.*uNight);' });
    const m = (this.lights = new THREE.InstancedMesh(geo, mat, n)), M = new THREE.Matrix4(), c = new THREE.Color(), COL = [0x2a5cff, 0xfff0cf, 0xfff3dc, 0x3cff7a, 0xff4a30]; for (let i = 0; i < n; i++) { const x = LIGHTS[i * 3] / 10, z = LIGHTS[i * 3 + 1] / 10, k = LIGHTS[i * 3 + 2]; m.setMatrixAt(i, M.makeTranslation(x, this.hf.at(x, z), z)); m.setColorAt(i, c.set(COL[k])); } m.computeBoundingSphere(); m.name = 'runway-lights'; m.castShadow = false; this.field.add(m);
    const g = new Geo(), [wx, wz] = WINDSOCK, y = this.hf.at(wx, wz); g.solid = false; g.sleek = true; g.use('plaster', 0xd8dadb); g.cyl(0, 0, 0, 0.09, 0.06, 6, 10); const o = g.build(); o.position.set(wx, y, wz); o.updateMatrixWorld(true); this.field.add(o); const s = new Geo(); s.solid = false; for (let i = 0; i < 5; i++) { s.use('plaster', i % 2 ? 0xf2f2ee : 0xe2541d); s.with(0.35 + i * 0.72, 0, 0, 0, () => s.lathe([[0.42 - i * 0.05, 0], [0.37 - i * 0.05, 0.72]], 14), 0, -Math.PI / 2); } this.sock = s.build(); this.sock.position.set(wx, y + 5.8, wz); this.field.add(this.sock);
  }
  /** a departure and an arrival in turn, about every two minutes, while somebody is near enough to see it */
  update(p: THREE.Vector3, dt = 0) {
    const d = Math.hypot(p.x - AIR.x, p.z - AIR.z), f = Math.hypot(p.x + 6900, p.z + 940); this.group.visible = d < 5200; this.near.visible = d < 2400; this.field.visible = f < 3200; if (!this.group.visible) { return; }
    if (this.sock) { this.sock.rotation.set(0, 0.7 + Math.sin(G.uTime.value * 0.31) * 0.12, -0.35 + Math.sin(G.uTime.value * 1.7) * 0.06, 'YXZ'); }
    this.t += dt; const S = this.sky; if (!S.children.length) return; const A = RUNWAY['03'], B = RUNWAY['21'], L = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L; const D = this.mode ? 62 : 58; if (this.t > D + 55) { this.t = 0; this.mode ^= 1; } const t = this.t; S.visible = t < D; if (!S.visible) return; let s: number, h: number, up: number;
    if (!this.mode) { /* take-off from 03: 2.1 m/s2 to 76 m/s, then climbing at 8 m/s */ const r = 36.2, v = Math.max(0, t - 4) * 2.1; s = t < r + 4 ? 40 + v * v / 4.2 : 40 + 76 * 76 / 4.2 + (t - r - 4) * 82; const a = Math.max(0, t - r - 3.5); h = a < 6 ? a * a * 0.72 : 25.9 + (a - 6) * 10; up = Math.min(0.24, Math.max(0, t - r - 2) * 0.06); }
    else { /* landing on 03: 3 degrees at 70 m/s, touching down 380 m in */ const q = 30, a = t - q; if (a < 0) { s = 380 + a * 70; h = Math.max(0, -a * 3.6 - 1.5 * Math.exp(a / 2.2) * 0); if (-a < 4) h = a * a * 0.9 * 1; up = 0.05; } else { const k = Math.min(a, 26); s = 380 + 70 * k - 1.25 * k * k; h = 0; up = Math.max(0, 0.05 - a * 0.02); } }
    const x = A[0] + ux * s, z = A[1] + uz * s; S.position.set(x, this.hf.at(x, z) + h + (h > 0 ? 0 : 0), z); S.rotation.set(0, Math.atan2(-uz, ux), up, 'YXZ'); if (this.legs) this.legs.visible = this.mode ? h < 260 : h < 45;
  }
}
