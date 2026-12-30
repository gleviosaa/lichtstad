// The Evoluon (1966), 77 m across: concrete saucer on twelve V-shaped legs, a white dome with a ring of windows cut into its edge,
// and the carillon mast by the pond. Dome profile measured from the national laser scan; the rest from photographs.
import * as THREE from 'three';
import { Geo } from './geo';
import { proxy } from './arch';

type V3 = [number, number, number];
type LampFn = (x: number, y: number, z: number, col: number, r: number, i: number) => void;
const TAU = Math.PI * 2;
export const EVO = { x: -1852.6, z: -206.1, R: 38.5, rim: 15.4 };
export const EVO_DOME: [number, number][] = [[37.0, 17.3], [34, 18.8], [30, 20.9], [26, 22.9], [22, 24.5], [18, 25.7], [14, 26.7], [10, 27.5], [7.6, 27.8]];
export const EVO_MAST = { x: -1795, z: -176.5 };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const noCol = (g: Geo, f: () => void) => { const s = g.solid; g.solid = false; f(); g.solid = s; };
const noShadow = (g: Geo, f: () => void) => { const s = g.shadow; g.shadow = false; f(); g.shadow = s; };
const ring = (n: number, f: (a: number, i: number) => void, o = 0) => { for (let i = 0; i < n; i++) f(((i + o) / n) * TAU, i); };
const P = (r: number, a: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];
const domeY = (r: number) => { for (let i = 0; i < EVO_DOME.length - 1; i++) { const [a, b] = EVO_DOME[i], [c, d] = EVO_DOME[i + 1]; if (r <= a && r >= c) return b + ((d - b) * (a - r)) / (a - c); } return 27.8; };

const CONCRETE = 0xcbc8b8, WHITE = 0xe9e9e4;
/** underside: three rings of long concrete slabs */
const BELLY: [number, number][] = [[14.4, 6.5], [17.4, 6.6], [21, 7.4], [25.5, 8.9], [32, 11.5], [36.4, 13.8], [38.2, 15.0]];

export function evoluon(g: Geo, lamp: LampFn) {
  const R = EVO.R;
  g.use('plaster', CONCRETE); g.lathe([...BELLY, [R, 15.6]], 96);
  g.sleek = true;
  g.use('plaster', WHITE); g.lathe([[R, 15.6], [R, 16.2], [37.6, 16.45], [37.0, 17.3]], 96, 0, TAU, { hard: true });
  noCol(g, () => noShadow(g, () => { // joints between the slabs, meeting in a zigzag
    const n = 72, d = 0.014; g.use('plaster', 0x5f5e56);
    const joint = (a: number, i0: number, i1: number, b = a) => { for (let i = i0; i < i1; i++) { const f = (k: number) => a + ((b - a) * (k - i0)) / (i1 - i0); g.strut(P(BELLY[i][0], f(i), BELLY[i][1] - d), P(BELLY[i + 1][0], f(i + 1), BELLY[i + 1][1] - d), 0.03, 3); } };
    ring(n, (a) => { const h = Math.PI / n; joint(a, 1, 3); joint(a + h, 3, 6);
      const y = (r: number) => 8.9 + ((r - 25.5) * 2.6) / 6.5; const e = P(25.5, a, 8.9 - d), m = P(26.1, a + h, y(26.1) - d); g.strut(e, m, 0.03, 3); g.strut(m, P(25.5, a + 2 * h, 8.9 - d), 0.03, 3); });
    g.use('plaster', 0xc9c3a6); g.lathe([[17.1, 6.62], [17.1, 6.42], [17.6, 6.45], [17.6, 6.66]], 96, 0, TAU, { hard: true });
  }));

  // the dome one walks on is whole; what one sees has windows cut into its edge
  const seen = g.arch; g.arch = new (seen.constructor as new () => typeof seen)(); g.lathe(EVO_DOME, 96); g.arch = seen;
  noCol(g, () => noShadow(g, () => {
    const N = 32, back = 32.3, yb = domeY(back), floor = 17.32, step = TAU / N;
    g.use('plaster', WHITE); g.lathe([[back, yb], ...EVO_DOME.filter((p) => p[0] < back)], 96);
    ring(N, (a) => {
      const w0 = step * 0.36, w1 = step * 0.27, h = step / 2; const at = (r: number, b: number) => P(r, a + b, domeY(r));
      const face = (f: [number, number, number, number], r0: number, r1: number) => g.quad(at(r0, f[1]), at(r0, f[0]), at(r1, f[2]), at(r1, f[3]));
      const mid = (r: number, s: number) => s * (w1 + ((w0 - w1) * (r - back)) / (37 - back));
      g.use('plaster', WHITE);
      for (const [r0, r1] of [[37, 34], [34, back]]) { face([-h, mid(r0, -1), -h, mid(r1, -1)], r0, r1); face([mid(r0, 1), h, mid(r1, 1), h], r0, r1); }
      const deg = ((((a + 0) * 180) / Math.PI) % 360 + 360) % 360;
      if (deg > 14 && deg < 46) { for (const [r0, r1] of [[37, 34], [34, back]]) { g.use('plaster', 0xd3d5d2); face([mid(r0, -1), mid(r0, 1), mid(r1, -1), mid(r1, 1)], r0, r1); } return; } // closed hatches, where the window cleaners climb on
      g.use('plaster', 0xc9cac5); g.quad(P(37, a + w0, floor), P(37, a - w0, floor), P(back, a - w1, floor), P(back, a + w1, floor));
      for (const s of [-1, 1]) for (const [r0, r1] of [[37, 34], [34, back]]) { const q = [P(r0, a + mid(r0, s), floor), P(r1, a + mid(r1, s), floor), at(r1, mid(r1, s)), at(r0, mid(r0, s))] as [V3, V3, V3, V3]; g.use('plaster', 0xdededa); s > 0 ? g.quad(q[1], q[0], q[3], q[2]) : g.quad(...q); }
      g.use('metal', 0xffffff); g.quad(P(back, a + w1, floor), P(back, a - w1, floor), P(back, a - w1, yb), P(back, a + w1, yb), true); g.use('metal', 0x3d4549);
      for (const k of [-1, 0, 1]) g.strut(P(back + 0.05, a + (k * w1) / 1.02, floor), P(back + 0.05, a + (k * w1) / 1.02, yb), 0.05, 4);
    });
    g.use('plaster', 0xb9bcba); ring(48, (a) => { for (let i = 2; i < EVO_DOME.length - 1; i++) { const [r, y] = EVO_DOME[i], [q, u] = EVO_DOME[i + 1]; g.strut(P(r, a, y + 0.005), P(q, a, u + 0.005), 0.022, 3); } });
    g.use('metal', 0x8b9093); ring(144, (a) => { const r = 31.4; g.strut(P(r, a, domeY(r)), P(r, a, domeY(r) + 0.42), 0.025, 3); });
  }));

  // lantern on top
  g.use('plaster', WHITE); g.cyl(0, 27.4, 0, 7.8, 7.7, 0.5, 48); proxy(g, 0, 27.9, 0, 6.6, 2.0, 6.6); noCol(g, () => { g.use('metal', 0xffffff); g.lathe([[4.8, 27.9], [4.8, 29.8]], 36, 0, TAU, { glass: true }); });
  g.use('plaster', WHITE); g.cyl(0, 29.8, 0, 5.5, 5.2, 0.5, 48); g.use('metal', 0x8d9498); g.cyl(0, 30.3, 0, 0.16, 0.05, 9, 8); noCol(g, () => { g.use('plaster', 0xff5a3a, 5); g.sphere(0, 39.4, 0, 0.18, 8); });
  g.sleek = false;

  // twelve pairs of legs, each pair from one foot
  ring(12, (a) => { g.use('plaster', 0xb4b1a4); for (const s of [-1, 1]) g.strut(P(17.3, a + s * 0.02, -0.4), P(17.3, a + s * 0.115, 6.5), 0.48, 4, { square: true }); });
  // glazed hall in two storeys
  g.use('metal', 0x59636a); g.cyl(0, -1, 0, 14.2, 14.2, 7.5, 64, { cap: false });
  noCol(g, () => {
    g.use('metal', 0xffffff); g.lathe([[14.28, 0.1], [14.28, 3.0]], 64, 0, TAU, { glass: true }); g.lathe([[14.28, 3.35], [14.28, 6.5]], 64, 0, TAU, { glass: true });
    g.use('plaster', 0xe3e4df); g.lathe([[14.3, 2.95], [15.6, 2.95], [15.6, 3.3], [14.3, 3.3]], 64, 0, TAU, { hard: true });
    ring(64, (a) => { const p = P(14.34, a, 0); g.box(p[0], 0, p[2], 0.09, 6.5, 0.09); });
    g.use('metal', 0xe6e8e6); for (const h of [3.85, 4.35]) g.lathe([[15.52, h], [15.56, h], [15.56, h + 0.04], [15.52, h + 0.04]], 64, 0, TAU, { hard: true }); ring(48, (a) => g.strut(P(15.54, a, 3.3), P(15.54, a, 4.38), 0.02, 4));
    g.use('plaster', 0x9fe0ff, 3.5); g.lathe([[35.2, 13.13], [35.29, 13.18]], 96); g.lathe([[23.55, 8.2], [23.64, 8.23]], 96);
  });
  // canopy over the entrance, curling up towards the visitor, and the name on a concrete block
  g.with(0, 0, 0, Math.PI, () => {
    noCol(g, () => { g.use('plaster', 0xc4c3bb); const pr = [[15.4, 3.35], [18, 3.4], [20.5, 3.65], [22.8, 4.2], [24.4, 4.9]]; for (let k = 0; k < 14; k++) { const x0 = -4.9 + k * 0.7; for (let i = 0; i < 4; i++) { const [z0, y0] = pr[i], [z1, y1] = pr[i + 1], x1 = x0 + 0.66; g.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z1], [x1, y1, z1]); g.quad([x0, y0 + 0.22, z0], [x1, y0 + 0.22, z0], [x1, y1 + 0.22, z1], [x0, y1 + 0.22, z1]); } g.quad([x0, 4.9, 24.4], [x0 + 0.66, 4.9, 24.4], [x0 + 0.66, 5.12, 24.4], [x0, 5.12, 24.4]); } });
    g.use('metal', 0xe6e8e6); for (const x of [-4.6, 4.6]) g.box(x, 0, 20.6, 0.16, 3.66, 0.16);
  });
  ring(16, (a) => lamp(Math.cos(a) * 30, 5, Math.sin(a) * 30, 0x9fd8ff, 14, 0.9), 0.5);
}

/** what stands on the surveyed concrete shaft (64 m): two cross decks, clocks, and the cage with the bells */
export function evoMast(g: Geo) {
  noCol(g, () => {
    g.sleek = true; const S = 1.62;
    g.use('plaster', 0xe4e3dc); g.box(0, -0.5, 0, S * 2 + 0.16, 6.4, S * 2 + 0.16);
    const deck = (y: number, L: number, d: number, ry: number) => g.with(0, y, 0, ry, () => {
      g.use('metal', 0x4b5a72); const h = 0.95; // hull shape: the ends taper up
      for (const s of [-1, 1]) { const q = (x: number, yy: number, z: number): V3 => [s * x, yy, z]; const w = d / 2; const f = (a: V3, b: V3, c: V3, e: V3) => (s > 0 ? g.quad(a, b, c, e) : g.quad(b, a, e, c));
        f(q(0, 0, w), q(L * 0.42, 0.2, w), q(L / 2, h, w), q(0, h, w)); f(q(L * 0.42, 0.2, -w), q(0, 0, -w), q(0, h, -w), q(L / 2, h, -w)); f(q(0, h, w), q(L / 2, h, w), q(L / 2, h, -w), q(0, h, -w)); f(q(L * 0.42, 0.2, w), q(0, 0, w), q(0, 0, -w), q(L * 0.42, 0.2, -w)); f(q(L * 0.42, 0.2, w), q(L * 0.42, 0.2, -w), q(L / 2, h, -w), q(L / 2, h, w)); }
      g.use('metal', 0x39404a); for (const z of [-d / 2, d / 2]) { for (const k of [0.5, 1.0]) g.strut([-L / 2, h + k, z], [L / 2, h + k, z], 0.025, 4); for (let i = 0; i <= 10; i++) g.strut([-L / 2 + (i * L) / 10, h, z], [-L / 2 + (i * L) / 10, h + 1, z], 0.025, 4); }
      for (let i = 0; i < 6; i++) g.box(-L / 2 + 0.6 + (i * (L - 1.2)) / 5, h + 0.95, 0, 0.42, 0.42, 0.4);
    });
    deck(42.5, 13, 2.2, 0); deck(53, 8.6, 5.0, 0.35);
    for (let i = 0; i < 4; i++) g.with(0, 55.9, 0, (i * Math.PI) / 2, () => { // open clock faces
      const r = 1.55; g.with(0, 0, S + 0.32, 0, () => { g.use('metal', 0xd9dcdc); g.lathe([[r - 0.1, 0], [r, 0], [r, 0.08], [r - 0.1, 0.08]], 32, 0, TAU, { hard: true }); g.use('metal', 0x2e343a); for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; g.strut([Math.cos(a) * 1.05, 0.04, Math.sin(a) * 1.05], [Math.cos(a) * 1.45, 0.04, Math.sin(a) * 1.45], 0.06, 4); } g.use('metal', 0xf2f2ee); g.strut([0, 0.1, 0], [0.62, 0.1, 0.35], 0.05, 4); g.strut([0, 0.12, 0], [-0.25, 0.12, 1.2], 0.035, 4); }, Math.PI / 2);
    });
    // head: a dark eight-sided gallery, the bells in their cage and a drum on top
    g.use('metal', 0x39414b); g.lathe([[1.7, 58.6], [3.1, 60.2], [3.1, 60.6], [1.6, 60.6]], 8, 0, TAU, { hard: true });
    for (const k of [0.55, 1.05]) g.lathe([[3.02, 60.6 + k], [3.08, 60.6 + k], [3.08, 60.66 + k], [3.02, 60.66 + k]], 8, 0, TAU, { hard: true }); ring(16, (a) => g.strut(P(3.0, a, 60.6), P(3.0, a, 61.7), 0.03, 4));
    ring(8, (a) => g.strut(P(2.05, a, 60.6), P(2.05, a, 66.6), 0.09, 4)); for (const y of [62.6, 64.2, 66.5]) g.lathe([[1.9, y], [2.2, y], [2.2, y + 0.16], [1.9, y + 0.16]], 8, 0, TAU, { hard: true });
    g.use('brass', 0x8a7a55); for (const [y, n, s] of [[62.5, 6, 0.34], [65.9, 5, 0.42]]) ring(n, (a) => { const p = P(1.95, a, y); g.with(p[0], p[1], p[2], 0, () => g.lathe([[s, -s * 1.7], [s * 0.8, -s * 1.3], [s * 0.55, -s * 0.5], [s * 0.3, 0]], 12)); }, 0.5);
    g.use('metal', 0x39414b); g.lathe([[2.3, 66.6], [2.3, 67.4], [0.01, 67.6]], 8, 0, TAU, { hard: true }); g.strut([0, 67.4, 0], [0, 70, 0], 0.05, 5); g.use('plaster', 0xff5a3a, 5); g.sphere(0, 70, 0, 0.14, 8);
    g.sleek = false;
  });
}
