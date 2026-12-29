import * as THREE from 'three';
import { Geo, archMat } from '../world/geo';
import type { TexName } from '../render/textures';

const W = 1.3, H = 0.62, D = 0.8, OAK = [0x8a5a34, 0x7c4f2c, 0x92613a, 0x835430];
/** small things: one plank instead of a whole wall of them */
const fine = (g: Geo, k: number, f: () => void) => { const u = g.uvScale; g.uvScale = k; f(); g.uvScale = u; };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const metal = (g: Geo, t: TexName, c: number) => g.use(t, c);
const IRON = 0x4a4642, BRASS = 0xd2a04c;
const rivet = (g: Geo, x: number, y: number, z: number, nx: number, ny: number, nz: number, r = 0.011) => { const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(nx, ny, nz)); g.push().mul(new THREE.Matrix4().compose(V(x, y, z), q, V(1, 1, 1))); g.lathe([[r, 0], [r * 0.82, r * 0.5], [r * 0.4, r * 0.8], [0.0005, r * 0.86]], 8); g.pop(); };

/** The lamplighters' strongbox: oak planks, forged bands with rivets, brass corners. Stands on its origin, the lock towards +z. */
export function chestBody(g: Geo) {
  g.boxCol(0, 0, 0, W, H + 0.02, D); const so = g.solid, sh = g.shadow; g.solid = false; g.shadow = false;
  fine(g, 0.12, () => {
    /* planks, each its own piece of oak */
    const n = 4, y0 = 0.075, ph = (H - y0) / n; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { g.use('wood', OAK[(i + (s > 0 ? 0 : 2)) % 4]); g.with(0, y0 + i * ph, s * (D / 2 - 0.02), 0, () => g.box(0, 0.0025, 0, W - 0.05, ph - 0.005, 0.034, { bevel: 0.006 })); g.with(s * (W / 2 - 0.02), y0 + i * ph, 0, Math.PI / 2, () => g.box(0, 0.0025, 0, D - 0.05, ph - 0.005, 0.034, { bevel: 0.006 })); }
    /* plinth and feet */
    g.use('wood', 0x5a3820); for (const s of [-1, 1]) { g.box(0, 0.02, s * (D / 2 + 0.005), W + 0.06, 0.07, 0.05, { bevel: 0.014 }); g.with(s * (W / 2 + 0.005), 0.02, 0, Math.PI / 2, () => g.box(0, 0, 0, D + 0.02, 0.07, 0.05, { bevel: 0.014 })); for (const t of [-1, 1]) g.box(s * (W / 2 - 0.05), 0, t * (D / 2 - 0.05), 0.13, 0.03, 0.13, { bevel: 0.008 }); }
    /* lined with red cloth; a warm light at the bottom, seen only when the lid is up */
    g.uvScale = 2.2; g.use('leather', 0x7a2018); g.box(0, 0.10, 0, W - 0.07, 0.02, D - 0.07); for (const s of [-1, 1]) { g.box(0, 0.10, s * (D / 2 - 0.045), W - 0.07, H - 0.11, 0.012); g.box(s * (W / 2 - 0.045), 0.10, 0, 0.012, H - 0.11, D - 0.07); }
    g.use('leather', 0x9a3222); g.box(0, 0.12, 0, W - 0.2, 0.13, D - 0.18, { bevel: 0.05 });
  });
  fine(g, 0.25, () => {
    metal(g, 'metal', IRON); for (const x of [-0.34, 0.34]) for (const s of [-1, 1]) { g.box(x, 0.03, s * (D / 2 + 0.002), 0.062, H - 0.03, 0.012, { bevel: 0.003 }); }
    for (const s of [-1, 1]) { g.box(0, H - 0.038, s * (D / 2 + 0.003), W + 0.012, 0.038, 0.014, { bevel: 0.004 }); g.box(s * (W / 2 + 0.003), H - 0.038, 0, 0.014, 0.038, D + 0.012, { bevel: 0.004 }); }
    for (const x of [-0.34, 0.34]) for (const s of [-1, 1]) for (const y of [0.15, 0.29, 0.43, 0.55]) rivet(g, x, y, s * (D / 2 + 0.008), 0, 0, s);
    /* brass corners */
    metal(g, 'brass', BRASS); for (const s of [-1, 1]) for (const t of [-1, 1]) { g.box(s * (W / 2 - 0.036), 0.09, t * (D / 2 + 0.001), 0.082, H - 0.125, 0.01, { bevel: 0.003 }); g.box(s * (W / 2 + 0.001), 0.09, t * (D / 2 - 0.036), 0.01, H - 0.125, 0.082, { bevel: 0.003 }); for (const y of [0.13, 0.33, 0.53]) { rivet(g, s * (W / 2 - 0.04), y, t * (D / 2 + 0.006), 0, 0, t); rivet(g, s * (W / 2 + 0.006), y, t * (D / 2 - 0.04), s, 0, 0); } }
    /* a drop handle on each side */
    for (const s of [-1, 1]) { const x = s * (W / 2); metal(g, 'brass', BRASS); for (const z of [-0.11, 0.11]) { g.with(x, 0.36, z, 0, () => g.cyl(0, -0.01, 0, 0.034, 0.03, 0.012, 16), 0, -s * Math.PI / 2); g.strut([x, 0.36, z], [x + s * 0.035, 0.36, z], 0.013, 10); } metal(g, 'metal', IRON); g.tube([[0.36, -0.11], [0.31, -0.112], [0.272, -0.09], [0.258, -0.05], [0.254, 0], [0.258, 0.05], [0.272, 0.09], [0.31, 0.112], [0.36, 0.11]].map(([y, z]) => V(x + s * 0.03, y, z)), 0.012, 8); }
    /* the lock: a shield with a small round window */
    metal(g, 'brass', 0xc08a38); g.with(0, 0, D / 2 + 0.012, 0, () => g.extrude([[-0.085, 0.545], [-0.095, 0.40], [-0.07, 0.30], [0, 0.25], [0.07, 0.30], [0.095, 0.40], [0.085, 0.545]], 0.016)); metal(g, 'brass', BRASS); g.with(0, 0.40, D / 2 + 0.02, 0, () => g.lathe([[0.056, 0], [0.056, 0.012], [0.046, 0.020], [0.039, 0.014], [0.039, 0.002]], 28), Math.PI / 2); for (const [x, y] of [[-0.07, 0.52], [0.07, 0.52], [0, 0.283]]) rivet(g, x, y, D / 2 + 0.02, 0, 0, 1, 0.009);
    metal(g, 'metal', IRON); for (const x of [-0.34, 0.34]) g.with(x, H, -D / 2 - 0.012, 0, () => g.cyl(0, -0.04, 0, 0.014, 0.014, 0.08, 10), 0, Math.PI / 2);
  });
  g.solid = so; g.shadow = sh;
}
/** the barrel lid; turns about its back edge, which is the origin; z runs 0..0.8 to the front */
function lidInto(g: Geo) {
  const N = 9, a = D / 2 + 0.008, b = 0.30, arc = (u: number, k: number): [number, number] => [Math.cos(u * Math.PI) * (a - k), Math.max(0, Math.sin(u * Math.PI)) * (b - k * 0.9) + 0.045];
  const strip = (u0: number, u1: number, k0: number, k1: number, n: number) => { const o: [number, number][] = []; for (let i = 0; i <= n; i++) o.push(arc(u0 + ((u1 - u0) * i) / n, k0)); for (let i = n; i >= 0; i--) o.push(arc(u0 + ((u1 - u0) * i) / n, k1)); return o; };
  g.with(0, 0, D / 2, Math.PI / 2, () => {
    /* staves run along the chest: extrude goes along local z, which is now x */
    fine(g, 0.12, () => { for (let i = 0; i < N; i++) { g.use('wood', OAK[(i * 3) % 4]); g.uvRot = true; g.extrude(strip(i / N + 0.004, (i + 1) / N - 0.004, 0, 0.03, 3), W - 0.03); g.uvRot = false; } g.use('wood', 0x7c4f2c); for (const s of [-1, 1]) { g.extrude([[-a + 0.02, 0.0], [a - 0.02, 0.0], ...Array.from({ length: 17 }, (_, i) => arc(i / 16, 0.026))], 0.03, s * (W / 2 - 0.035)); } for (const s of [-1, 1]) g.box(s * (a - 0.018), 0, 0, 0.036, 0.048, W - 0.03, { bevel: 0.006 }); g.uvScale = 2.2; g.use('leather', 0x7a2018); g.extrude(strip(0.02, 0.98, 0.032, 0.04, 14), W - 0.09); });
    fine(g, 0.25, () => { g.use('metal', IRON); for (const z of [-0.34, 0.34]) { g.extrude(strip(0, 1, -0.010, 0.002, 22), 0.062, -z); for (let i = 1; i < 10; i++) { const [y, h] = arc(i / 10, -0.010), l = Math.hypot(y / (a * a), (h - 0.045) / (b * b)); rivet(g, y, h, -z, y / (a * a) / l, (h - 0.045) / (b * b) / l, 0); } } g.use('brass', BRASS); for (const s of [-1, 1]) { g.extrude(strip(0, 1, -0.009, 0.004, 22), 0.05, s * (W / 2 - 0.03)); g.extrude(strip(0, 1, -0.009, 0.045, 22), 0.008, s * (W / 2 - 0.007)); } g.use('metal', IRON); for (const s of [-1, 1]) g.box(s * (a + 0.004), 0, 0, 0.012, 0.045, W + 0.006, { bevel: 0.003 }); });
  });
  fine(g, 0.25, () => { /* the hasp comes down over the lock */ g.use('metal', IRON); g.box(0, -0.075, D + 0.034, 0.07, 0.125, 0.012, { bevel: 0.004 }); g.box(0, 0.03, D + 0.022, 0.09, 0.03, 0.03, { bevel: 0.006 }); g.use('brass', BRASS); g.with(0, -0.045, D + 0.04, 0, () => g.cyl(0, 0, 0, 0.02, 0.014, 0.02, 14), Math.PI / 2); });
}
export function chestLid(): THREE.Mesh { const g = new Geo(); g.solid = false; lidInto(g); const m = new THREE.Mesh(Geo.mk(g.arch), archMat()); m.castShadow = true; return m; }
/** the window in the lock: dark while it is locked, burning when it may be opened. The seam under the lid glows with it. */
function eyeInto(g: Geo, hot: boolean) {
  const us = g.uvScale; g.uvScale = 0.06; g.use('plaster', hot ? 0xffb552 : 0x241d16, hot ? 9 : 0); g.with(0, 0.40, D / 2 + 0.02, 0, () => g.lathe([[0.039, 0.003], [0.03, 0.009], [0.016, 0.013], [0.0005, 0.0145]], 24), Math.PI / 2); if (hot) { g.use('plaster', 0xffb552, 5); for (const s of [-1, 1]) { g.box(0, H + 0.002, s * (D / 2 - 0.004), W - 0.02, 0.014, 0.006); g.box(s * (W / 2 - 0.004), H + 0.002, 0, 0.006, 0.014, D - 0.02); } g.uvScale = 2.2; for (let i = 0; i < 5; i++) { g.use('leather', 0xe08a4a, 0.25 + i * 0.42); g.box(0, 0.2505 + i * 0.0012, 0, (W - 0.24) * (1 - i * 0.17), 0.002, (D - 0.22) * (1 - i * 0.19)); } } g.uvScale = us;
}
export function chestEye(hot: boolean): THREE.Mesh { const g = new Geo(); g.solid = false; g.shadow = false; eyeInto(g, hot); return new THREE.Mesh(Geo.mk(g.arch), archMat()); }
/** looks the same from outside, and never opens */
export function chestDecoy(g: Geo) { chestBody(g); const s = g.solid; g.solid = false; g.with(0, H + 0.01, -D / 2, 0, () => lidInto(g)); eyeInto(g, false); g.solid = s; }
