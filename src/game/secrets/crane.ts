import * as THREE from 'three';
import type { Game } from '../game';
import { Geo } from '../../world/geo';
import { Puzzle, V, shuttle, yawQ, type V3 } from '../kit';
import { Wall, coat, crate, deco, landing, pallets, pylonStep } from '../disguise';
import { K } from '../fx';
import { TAU } from './common';

const PAINT = 0xc99a22, GALV = 0xa9b0b3, DARK = 0x33393c;
/** the wind comes back every eight seconds: calm, a rising howl, then the gust */
const GUST = 8, HOWL = 4.7, HIT = 6.1, OVER = 7.5;
const phase = (t: number) => ((t % GUST) + GUST) % GUST;
const calm = (t: number) => phase(t) < 3.6 || phase(t) > 7.6;

/** steel grating with a frame; top at y = 0 */
const grate = (g: Geo, x: number, y: number, z: number, w: number, d: number, col = GALV) => {
  g.boxCol(x, y - 0.06, z, w, 0.06, d); deco(g, () => { g.use('zinc', col); for (const s of [-1, 1]) { g.box(x + (s * (w - 0.04)) / 2, y - 0.07, z, 0.04, 0.07, d); g.box(x, y - 0.07, z + (s * (d - 0.04)) / 2, w, 0.07, 0.04); }
    const n = Math.max(3, Math.round(w / 0.1)); for (let i = 1; i < n; i++) g.box(x - w / 2 + (i / n) * w, y - 0.035, z, 0.012, 0.035, d); const m = Math.max(1, Math.round(d / 0.55)); for (let i = 1; i < m; i++) g.box(x, y - 0.045, z - d / 2 + (i / m) * d, w, 0.03, 0.03); });
};

/** A tower crane somebody forgot to switch off. Nothing on the map; you hear the wind sing in its cables. */
export function makeCrane(G0: Game): Puzzle | null {
  const CX = -1112, CZ = -676, y = G0.hf.at(CX, CZ); const k = new Puzzle('h_crane', 'The Crane', 'Strijp-S', 'The wind breathes in before it blows. Count with it, and look down once in a while.', 4, G0.ph, CX, y, CZ, 0.0), g = k.g; k.hidden = true;
  const H = (x: number, z: number) => G0.hf.at(CX + x, CZ + z) - y; const S = 1.5, TOP = 33;
  k.lure = { p: k.w(0, 6, 0), r: 58, kind: 'wind', say: ['Rüzgâr çelik halatlarda bir ezgi çalıyor. Ses yukarıdan geliyor.', 'The wind plays a tune on steel cables. It comes from above.'] };
  k.start = k.w(9.5, H(9.5, 8), 8);
  // ---------------------------------------------------------------- the site
  g.use('concrete', 0x9b978d); g.box(0, -0.4, 0, 6.4, 0.85, 6.4, { bevel: 0.03 }); g.box(5.9, H(5.9, 3) - 0.3, 3.4, 2, 0.46, 2, { bevel: 0.02 }); g.box(5.9, H(5.9, 5.5) - 0.3, 5.5, 2, 0.46, 2, { bevel: 0.02 }); g.box(7.95, H(8, 5.5) - 0.3, 5.5, 2, 0.46, 2, { bevel: 0.02 });
  const fy = 0.45; // top of the foundation
  // ballast: cast blocks with lifting eyes, stacked unevenly by a hurried crew
  const block = (x: number, yy: number, z: number, w: number, h: number, d: number, ry = 0) => g.with(x, yy, z, ry, () => { g.use('concrete', 0xa9a59a); g.box(0, 0, 0, w, h, d, { bevel: 0.03 }); deco(g, () => { g.use('metal', DARK); for (const s of [-1, 1]) g.tube([V(s * w * 0.28, h, -0.09), V(s * w * 0.28, h + 0.1, -0.05), V(s * w * 0.28, h + 0.1, 0.05), V(s * w * 0.28, h, 0.09)], 0.013, 6); g.use('plaster', PAINT); g.box(0, h * 0.35, d / 2 + 0.002, w * 0.3, h * 0.3, 0.004); }); });
  block(2.4, fy, 2.35, 2.4, 1.15, 1.15); block(2.4, fy, -2.35, 2.4, 1.15, 1.15); block(-2.35, fy, 2.35, 2.4, 1.15, 1.15); block(-2.35, fy, -2.35, 2.4, 1.15, 1.15); block(-2.35, fy + 1.15, 2.35, 2.35, 1.15, 1.1, 0.03); block(-2.35, fy + 1.15, -2.35, 2.35, 1.15, 1.1, -0.04); block(-2.3, fy + 2.3, -2.3, 2.3, 1.15, 1.1, 0.02);
  k.lantern(7.95, H(7.95, 5.5) + 0.16, 5.5); k.node([5.9, H(5.9, 4) + 0.16, 4.2], 'walk', { r: 0.8 }); k.node([4.2, fy, 0.9], 'walk', { r: 0.6 }); k.node([2.9, fy + 1.15, 2.35], 'jump', { r: 0.6 });
  // things that belong to a site: cabin, fence, formwork, bricks
  { const cx = -9.2, cz = 1.5, cy = H(-9.2, 1.5); g.with(cx, cy, cz, 0.06, () => { coat(g, 'plaster', 0x4d6a78, () => g.box(0, 0.18, 0, 2.45, 2.6, 6.1, { bevel: 0.02 })); deco(g, () => { g.use('metal', DARK); for (const s of [-1, 1]) for (const z of [-2.9, 2.9]) g.box(s * 1.1, 0, z, 0.2, 0.2, 0.2); coat(g, 'plaster', 0x42606e, () => { for (let i = 0; i < 26; i++) for (const s of [-1, 1]) g.box(s * 1.235, 0.35, -2.9 + i * 0.232, 0.03, 2.25, 0.11); }); g.use('plaster', 0x1b2a33, 0); g.box(1.25, 1.25, -1.3, 0.03, 0.9, 1.3); g.use('plaster', 0xd8dad6); g.box(1.25, 0.3, 1.4, 0.03, 2.05, 0.95); g.use('metal', DARK); g.box(1.28, 1.2, 1.78, 0.03, 0.14, 0.05); }); }); }
  g.with(5.6, H(5.6, -4.2) + 0.72, -4.2, 0.3, () => pallets(5)(g)); g.with(7.4, H(7.4, -3.4) + 0.95, -3.4, -0.2, () => crate(1.2, 0.95, 1.0, 0x9a5a44)(g)); g.with(-5.2, H(-5.2, -6.4) + 0.58, -6.4, 0.9, () => pallets(4)(g));
  deco(g, () => { // mesh fence with a gap where everybody walks in
    const P: [number, number][] = [[-12, -9], [-8.6, -9.1], [-5.2, -9], [-1.8, -9.1], [1.6, -9], [5, -9.1], [8.4, -9], [11.6, -8.6]]; const Q: [number, number][] = [[11.6, -8.6], [11.7, -5.2], [11.6, -1.8], [11.7, 1.6]]; for (const L of [P, Q]) for (let i = 0; i + 1 < L.length; i++) { const [a, b] = [L[i], L[i + 1]], ya = H(...a), yb = H(...b); g.use('zinc', GALV); for (const [p, q] of [[a, ya], [b, yb]] as [[number, number], number][]) { g.strut([p[0], q, p[1]], [p[0], q + 2, p[1]], 0.02, 6); g.use('concrete', 0x8b8a84); g.box(p[0], q, p[1], 0.22, 0.13, 0.6); g.use('zinc', GALV); } for (const h of [0.15, 1.98]) g.strut([a[0], ya + h, a[1]], [b[0], yb + h, b[1]], 0.018, 5); for (let j = 1; j < 16; j++) { const u = j / 16; g.strut([a[0] + (b[0] - a[0]) * u, ya + 0.15, a[1] + (b[1] - a[1]) * u], [a[0] + (b[0] - a[0]) * u, yb + 1.98, a[1] + (b[1] - a[1]) * u], 0.004, 3); } for (const h of [0.5, 0.85, 1.2, 1.55]) g.strut([a[0], ya + h, a[1]], [b[0], yb + h, b[1]], 0.004, 3); }
  });
  for (const [a, b] of [[[-12, -9], [11.6, -9]], [[11.6, -8.6], [11.7, 1.6]]] as const) { const lx = b[0] - a[0], lz = b[1] - a[1], L = Math.hypot(lx, lz); g.with((a[0] + b[0]) / 2, H((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) - 0.3, (a[1] + b[1]) / 2, -Math.atan2(lz, lx), () => g.boxCol(0, 0, 0, L, 2.3, 0.08)); }
  // ---------------------------------------------------------------- the mast
  const legs: [number, number][] = [[S, S], [-S, S], [-S, -S], [S, -S]];
  for (const [x, z] of legs) { coat(g, 'plaster', PAINT, () => g.strut([x, fy - 0.1, z], [x, TOP - 0.2, z], 0.085, 4, { square: true, solid: true })); deco(g, () => { g.use('metal', DARK); g.box(x, fy, z, 0.5, 0.05, 0.5); }); }
  deco(g, () => coat(g, 'plaster', PAINT, () => { const n = 11, h = (TOP - 0.2 - fy) / n; for (let i = 0; i <= n; i++) for (let e = 0; e < 4; e++) { const a = legs[e], b = legs[(e + 1) % 4], y0 = fy + i * h; g.strut([a[0], y0, a[1]], [b[0], y0, b[1]], 0.038, 4, { square: true }); if (i < n) { const f = (i + e) % 2 ? [a, b] : [b, a]; g.strut([f[0][0], y0, f[0][1]], [f[1][0], y0 + h, f[1][1]], 0.032, 4, { square: true }); } } }));
  const cor = [[1, 1], [-1, 1], [-1, -1], [1, -1]]; const C = (i: number): [number, number] => { const q = cor[((i % 4) + 4) % 4]; return [q[0] * 0.78, q[1] * 0.78]; }; const step = (i: number, h: number) => { const [x, z] = C(i); grate(g, x, h, z, 1.34, 1.34); k.node([x, h, z], 'jump', { r: 0.5 }); };
  let h = 2.95; for (let i = 0; i < 5; i++, h += 1.3) step(i, h); // corner gratings: 2.95 … 8.15
  // first rest on the outside of the mast
  const face = (n: number) => new Wall(k, [0, -S, 0, S][n] , [S, 0, -S, 0][n], [0, -Math.PI / 2, Math.PI, Math.PI / 2][n]); // 0 south, 1 west, 2 north, 3 east
  face(3).put(0.1, 9.4, 0.85, landing(0.85, 2.4, 1.5, 'f'), { r: 0.6 }); face(3).lantern(-0.75, 9.4, 1.1);
  // a stretch where half of the gratings are gone: across the mast from corner to corner
  const far: [number, number][] = [[3, 10.7], [1, 12.05], [0, 13.35], [2, 14.7]]; for (const [i, hh] of far) step(i, hh); k.nodes[k.nodes.length - 1].until = (t) => shuttle(t, 13, 0.32) < 0.01 && shuttle(t + 0.9, 13, 0.32) < 0.01; // wait until the hoist is down
  // riggers' hoist on the west side
  { const T = 13, y0 = 15.9, y1 = 23.6; const m = k.mover((q) => { q.boxCol(0, -0.08, 0, 1.7, 0.08, 1.3); deco(q, () => { q.use('zinc', GALV); for (const s of [-1, 1]) { q.box(s * 0.83, -0.1, 0, 0.05, 0.1, 1.3); q.box(0, -0.1, s * 0.63, 1.7, 0.1, 0.05); q.strut([s * 0.82, 0, -0.62], [s * 0.82, 2.3, -0.62], 0.03, 4, { square: true }); q.strut([s * 0.82, 0, 0.62], [s * 0.82, 1.05, 0.62], 0.022, 6); q.strut([s * 0.82, 1.05, -0.62], [s * 0.82, 1.05, 0.62], 0.022, 6); } for (let i = 1; i < 15; i++) q.box(-0.85 + (i / 15) * 1.7, -0.04, 0, 0.014, 0.04, 1.26); q.strut([-0.82, 2.3, -0.62], [0.82, 2.3, -0.62], 0.03, 4, { square: true }); coat(q, 'plaster', 0xb3401e, () => q.box(0, 2.05, -0.52, 0.7, 0.5, 0.22, { bevel: 0.03 })); }); }, (t, p, q) => { p.set(-S - 1.0, y0 + (y1 - y0) * shuttle(t, T, 0.32), 0); yawQ(q, -Math.PI / 2); });
    deco(g, () => { g.use('metal', 0x6d7478); for (const s of [-0.45, 0.45]) { g.strut([-S - 0.24, 14.6, s], [-S - 0.24, 27, s], 0.045, 4, { square: true }); for (let q = 15; q < 27; q += 3) g.strut([-S, q, s], [-S - 0.24, q, s], 0.03, 5); } for (let q = 14.8; q < 27; q += 0.4) g.strut([-S - 0.24, q, -0.45], [-S - 0.24, q, 0.45], 0.014, 4); }); k.ride(m); k.ride(m, [0, 0, 0], 'ride', (t) => shuttle(t, T, 0.32) > 0.985); }
  face(2).put(0.1, 24.8, 0.85, landing(0.85, 2.4, 1.5, 'f'), { r: 0.6 }); k.nodes[k.nodes.length - 1].until = calm; face(2).lantern(0.95, 24.8, 1.2);
  // brackets round the outside, in the wind
  const out: [number, number, number][] = [[3, 26.05, 0.86], [0, 27.3, 0.86], [1, 28.55, 0.86], [2, 29.8, 0.86]]; out.forEach(([n, hh, b], i) => { face(n).put(0, hh, b, pylonStep(b, 1.1, 0.8), { how: null }); k.nodes.push({ p: face(n).p(0, hh, b), how: 'jump', r: 0.4, until: calm }); });
  face(3).put(0, 31.1, 0.98, pylonStep(0.98, 1.2, 0.85), { r: 0.4 });
  // ---------------------------------------------------------------- slewing ring, cab, jib and counter-jib
  grate(g, 0, TOP, 0, 3.9, 3.9); deco(g, () => { g.use('metal', DARK); g.lathe([[1.25, TOP - 0.55], [1.75, TOP - 0.5], [1.75, TOP - 0.2], [1.25, TOP - 0.1]], 40, 0, TAU, { hard: true }); g.use('zinc', GALV); for (const s of [-1, 1]) for (const q of [0.55, 1.08]) g.strut([-1.93, TOP + q, s * 1.93], [s > 0 ? 1.93 : 1.93, TOP + q, s * 1.93], 0.02, 6); for (const q of [0.55, 1.08]) g.strut([-1.93, TOP + q, -1.93], [-1.93, TOP + q, 1.93], 0.02, 6); for (const x of [-1.93, 0, 1.93]) for (const z of [-1.93, 1.93]) if (!(x === 0 && z < 0)) g.strut([x, TOP, z], [x, TOP + 1.08, z], 0.022, 6); });
  k.node([0.9, TOP, 0.6], 'jump', { r: 0.8 }); k.lantern(-1.3, TOP, 1.2);
  { const x = -2.75; g.with(x, TOP - 0.35, -1.1, 0, () => { coat(g, 'plaster', 0xd8dad6, () => { g.box(0, 0, 0, 1.4, 0.95, 1.9, { bevel: 0.04 }); g.box(0, 2.15, 0, 1.5, 0.12, 2.0, { bevel: 0.03 }); }); g.boxCol(0, 0.95, 0, 1.4, 1.25, 1.9); deco(g, () => { g.use('metal', 0x18242b); g.box(0, 0.95, 0, 1.32, 1.2, 1.82); g.use('metal', DARK); for (const a of [-1, 1]) for (const b of [-1, 1]) g.strut([a * 0.68, 0.95, b * 0.93], [a * 0.68, 2.15, b * 0.93], 0.035, 4, { square: true }); }); }); }
  const apex = 2.55, jx = 0.86; const truss = (z0: number, z1: number, bay: number) => deco(g, () => coat(g, 'plaster', PAINT, () => { const n = Math.round(Math.abs(z1 - z0) / bay); for (const s of [-1, 1]) g.strut([s * jx, TOP - 0.09, z0], [s * jx, TOP - 0.09, z1], 0.075, 4, { square: true }); g.strut([0, TOP + apex, z0], [0, TOP + apex - 0.5, z1], 0.07, 4, { square: true }); for (let i = 0; i <= n; i++) { const u = i / n, z = z0 + (z1 - z0) * u, a = TOP + apex - 0.5 * u; g.strut([-jx, TOP - 0.13, z], [jx, TOP - 0.13, z], 0.03, 4, { square: true }); if (i === n) continue; const zm = z + (z1 - z0) / n / 2, ze = z + (z1 - z0) / n; for (const s of [-1, 1]) { g.strut([s * jx, TOP - 0.05, z], [0, a - 0.25 / n, zm], 0.026, 4, { square: true }); g.strut([0, a - 0.25 / n, zm], [s * jx, TOP - 0.05, ze], 0.026, 4, { square: true }); } } }));
  const Z = -39; truss(-1.9, Z, 1.55); truss(1.9, 13.4, 1.6); for (const s of [-1, 1]) for (const [a, b] of [[-1.9, Z], [1.9, 13.4]]) g.boxCol(s * jx, TOP - 0.165, (a + b) / 2, 0.15, 0.15, Math.abs(b - a));
  deco(g, () => { // tower head and tie bars
    coat(g, 'plaster', PAINT, () => { for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]) g.strut([x * 1.9, TOP + 0.02, z * 1.9], [x * 0.15, TOP + 8.2, z * 0.15], 0.06, 4, { square: true }); for (const q of [2.6, 4.6, 6.4]) { const w = 1.52 - (q / 8.2) * 1.4; for (const [a, b] of [[[-w, -w], [w, -w]], [[w, -w], [w, w]], [[w, w], [-w, w]], [[-w, w], [-w, -w]]]) g.strut([a[0], TOP + q, a[1]], [b[0], TOP + q, b[1]], 0.035, 4, { square: true }); } }); g.use('metal', 0x4c5457); g.strut([0, TOP + 8.1, 0], [0, TOP + 2.3, -17], 0.035, 6); g.strut([0, TOP + 8.1, 0], [0, TOP + 2.15, -31], 0.035, 6); g.strut([0, TOP + 8.1, 0], [0, TOP + 2.2, 11.5], 0.045, 6); g.use('plaster', 0xff3a24, 6); g.sphere(0, TOP + 8.35, 0, 0.12, 12); g.sphere(0, TOP + 2.2, Z, 0.10, 12);
  });
  for (let i = 0; i < 4; i++) block(0, TOP - 1.35, 9.6 + i * 1.05, 1.55, 2.3, 0.92); grate(g, 0, TOP, 5.2, 1.2, 6.6); g.with(0, TOP, 7.2, 0, () => { coat(g, 'plaster', 0x5b6a4d, () => g.box(0, 0, 0, 1.0, 0.95, 1.5, { bevel: 0.05 })); });
  { const p = k.w(0, TOP + 1.1, 6.3); deco(g, () => { g.use('metal', 0x3d6b58); g.cyl(0.25, TOP + 0.95, 6.8, 0.05, 0.05, 0.26, 16); g.use('zinc', 0xc8d0d3); g.cyl(0.25, TOP + 1.21, 6.8, 0.045, 0.04, 0.07, 16); g.use('leather', 0x4a4038); g.box(-0.15, TOP + 0.95, 6.85, 0.34, 0.2, 0.2, { bevel: 0.03 }); }); k.data = { flask: p }; }
  // the catwalk of the jib, with three holes in it
  const walk = (z0: number, z1: number) => { const n = Math.max(1, Math.round((z0 - z1) / 1.5)), d = (z0 - z1) / n; for (let i = 0; i < n; i++) grate(g, 0, TOP, z0 - (i + 0.5) * d, 1.12, d - 0.02); };
  walk(-1.95, -9.4); walk(-13, -18.2); walk(-26.2, -30.6); walk(-34.4, Z + 0.1);
  k.node([0, TOP, -2.6], 'walk', { r: 0.4 }); k.node([0, TOP, -8.7], 'walk', { r: 0.4, until: calm }); k.node([0, TOP, -13.8], 'jump', { r: 0.5 });
  // a tarpaulin tied to the lattice: the only place out of the wind
  deco(g, () => { g.use('leather', 0x35608a); const u = g.uvScale; g.uvScale = 0.3; for (let i = 0; i < 6; i++) { const z0 = -14.6 - i * 0.5, b0 = 0.05 * Math.sin(i * 1.9), b1 = 0.05 * Math.sin((i + 1) * 1.9); for (const s of [1, -1]) { const q: V3[] = [[-0.80 + b0, TOP + 0.05, z0], [-0.80 + b1, TOP + 0.05, z0 - 0.5], [-0.24 + b1, TOP + 1.75, z0 - 0.5], [-0.24 + b0, TOP + 1.75, z0]]; s > 0 ? g.quad(q[0], q[1], q[2], q[3], false, false) : g.quad(q[3], q[2], q[1], q[0], false, false); } } g.uvScale = u; });
  k.node([0.1, TOP, -16.2], 'walk', { r: 0.4 }); k.lantern(-0.3, TOP, -15.3); k.node([0, TOP, -17.7], 'walk', { r: 0.35, until: (t) => calm(t) });
  // maintenance basket under the trolley; it keeps time with the wind
  { const T = GUST * 2; const trol = (t: number) => -20.1 - 4.2 * shuttle(t + 1.2, T, 0.36); const m = k.mover((q) => { grate(q, 0, 0, 0, 1.5, 1.7, 0xb9a24a); deco(q, () => { q.use('metal', DARK); for (const s of [-1, 1]) for (const z of [-0.7, 0.7]) { q.strut([s * 0.74, -0.05, z], [s * jx, 0.03, z], 0.03, 5); q.strut([s * (jx - 0.05), 0.05, z], [s * (jx + 0.05), 0.05, z], 0.1, 14); } q.box(0, -0.42, 0, 0.7, 0.34, 0.9, { bevel: 0.04 }); q.use('zinc', GALV); q.strut([0.2, -0.4, 0], [0.2, -9, 0], 0.014, 5); q.strut([-0.2, -0.4, 0], [-0.2, -9, 0], 0.014, 5); coat(q, 'plaster', PAINT, () => q.box(0, -9.9, 0, 0.62, 0.95, 0.24, { bevel: 0.05 })); q.use('metal', DARK); q.tube([V(0, -9.9, 0), V(0, -10.25, 0), V(0.14, -10.42, 0), V(0.16, -10.62, 0), V(0, -10.75, 0), V(-0.16, -10.6, 0)], 0.04, 8); }); }, (t, p) => p.set(0, TOP, trol(t))); k.ride(m, [0, 0, 0.3]); k.ride(m, [0, 0, -0.45], 'ride', (t) => shuttle(t + 1.2, T, 0.36) > 0.985 && calm(t)); }
  k.node([0, TOP, -27.0], 'jump', { r: 0.6 }); k.node([0, TOP, -29.9], 'walk', { r: 0.35, until: calm });
  // the tip: a lamp, a view, and nothing else. What you came for hangs under the last hole.
  deco(g, () => { g.use('plaster', 0xffd49a, 7); g.sphere(0.45, TOP + 0.5, Z + 0.35, 0.1, 14); g.use('metal', DARK); g.cyl(0.45, TOP, Z + 0.35, 0.03, 0.03, 0.42, 8); g.lathe([[0.02, TOP + 0.72], [0.17, TOP + 0.62]].map(([a, b]) => [a, b] as [number, number]), 12); }); k.light(0.45, TOP + 0.5, Z + 0.4, 0xffd49a, 6, 0.5);
  const LY = 28.4, LZ = -32.4; grate(g, 0, LY, LZ, 3.6, 3.4, 0x8d7a4a); deco(g, () => { const top: V3 = [0, LY + 3.4, LZ]; g.use('metal', 0x4c5457); for (const a of [-1.7, 1.7]) for (const b of [-1.6, 1.6]) g.strut([a, LY, LZ + b], top, 0.014, 6); coat(g, 'plaster', PAINT, () => { g.box(0, LY + 3.3, LZ, 0.5, 0.75, 0.22, { bevel: 0.05 }); g.box(0, LY - 0.2, LZ - 1.6, 3.6, 0.14, 0.1); g.box(0, LY - 0.2, LZ + 1.6, 3.6, 0.14, 0.1); }); g.use('zinc', GALV); for (const s of [-0.16, 0.16]) g.strut([s, LY + 4, LZ], [s, TOP - 0.1, LZ], 0.012, 5); g.use('metal', DARK); g.box(0, TOP - 0.45, LZ, 1.2, 0.28, 0.7, { bevel: 0.03 }); });
  g.with(1.15, LY + 0.72, LZ + 0.95, 0.1, () => crate(0.9, 0.72, 0.9, 0x8a7448)(g)); k.node([-0.2, LY, LZ + 0.7], 'jump', { r: 1.1 }); k.lantern(-1.35, LY, LZ + 1.2); k.treasure(-0.7, LY, LZ - 1.0, 0.25); k.nodes[k.nodes.length - 1].r = 0.9;
  // ---------------------------------------------------------------- the wind
  const P0 = G0.player, before = P0.windAt; const inv = k.inv, q = new THREE.Vector3(); const force = (t: number) => { const f = phase(t); return f < HIT || f > OVER ? 0 : Math.min(1, (f - HIT) / 0.22) * Math.min(1, (OVER - f) / 0.3); };
  const exposed = (p: THREE.Vector3) => { q.copy(p).applyMatrix4(inv); if (q.y < 24 || q.y > 48 || Math.abs(q.x) > 8 || q.z > 16 || q.z < Z - 6) return 0; if (q.y > TOP - 0.6 && q.z < -14.4 && q.z > -17.7) return 0; /* behind the sheet */ return q.y > TOP - 1 ? 1 : 0.7; };
  P0.windAt = (p, w) => { before?.(p, w); const e = exposed(p); if (!e) return; const f = force(G0.ph.time) * e; if (!f) return; if (P0.grounded) p.x += 0.75 * f / 120; else w.x += 17 * f; };
  let was = false; k.tick = (t, dt) => {
    const f = phase(G0.ph.time), h2 = G0.hpos, e = exposed(h2); if (k.data.flask && k.data.flask.distanceTo(h2) < 2 && !k.data.sip) { k.data.sip = true; }
    if (!e) { was = false; return; } const s = G0.snd as any; if (f > HOWL && f < HIT) s?.lure?.('wind', 0.35 + 0.65 * ((f - HOWL) / (HIT - HOWL)), -0.8); const hit = f > HIT && f < OVER; if (hit && !was) s?.gust?.(e); was = hit;
    const n = hit ? 80 : f > HOWL ? 14 : 0; if (Math.random() < dt * n) { const r = () => Math.random() - 0.5; G0.fx.add({ x: h2.x - 7 + r() * 5, y: h2.y + 1 + r() * 4, z: h2.z + r() * 9, vx: hit ? 26 : 9, vy: r() * 0.8, vz: r(), life: 0.55, s0: 0.022, s1: 0.012, col: 0xcfd8dc, i: 1.2, kind: K.streak }); } void t;
  };
  return k;
}
