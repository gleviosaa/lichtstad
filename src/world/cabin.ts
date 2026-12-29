import * as THREE from 'three';
import { Geo, archMat } from './geo';
import { TRAIN_DOOR, TRAIN_L } from './train';

/** The inside of a Sprinter coach for somebody who sits in it: walls with the window band where the outside has it, seats where the passengers sit. Same axes as the coach. */
const done: Record<number, THREE.Mesh> = {};
export const SEAT = { x: 0.88 + 0.215, y: 0.92 + 1.16, pr: 0.86 };
/** seat rows that look out of the middle of a window, best first: next to the middle of the coach */
export function rowsOf(k: number) { const D = TRAIN_DOOR[k], h = TRAIN_L[k] / 2, za = k % 2 === 0 ? -h + 3.5 : -h + 0.5; const o: number[] = []; for (let c = Math.ceil(za / 0.86) + 1; (c + 0.5) * 0.86 < h - 1.2; c++) { const z = (c + 0.5) * 0.86; if (Math.min(Math.abs(z - D[0]), Math.abs(z - D[1])) > 2.0 && (((z / 1.72) % 1) + 1) % 1 < 0.35) o.push(z); /* the middle of the pane is a little ahead */ } return o.sort((a, b) => Math.abs(a) - Math.abs(b)); }
export function trainCabin(k: number) {
  if (done[k]) return done[k]; const g = new Geo(); g.sleek = true; g.solid = false; g.shadow = false; const D = TRAIN_DOOR[k], h = TRAIN_L[k] / 2, za = k % 2 === 0 ? -h + 3.5 : -h + 0.5, zb = h - 0.5, F = 0.92, C = 3.3, X = 1.33; const lob = (z: number) => Math.min(Math.abs(z - D[0]), Math.abs(z - D[1])) < 1.15;
  g.use('plaster', 0x4a5058); g.box(0, F - 0.05, (za + zb) / 2, X * 2, 0.05, zb - za); g.use('plaster', 0xe4e6e4); g.box(0, C, (za + zb) / 2, X * 2, 0.05, zb - za); for (const z of [za, zb]) { g.box(0, F, z, X * 2, C - F, 0.05); g.use('metal', 0x2c3034); g.box(0, F, z + (z < 0 ? 0.04 : -0.04), 0.86, 2.05, 0.03); g.use('plaster', 0xe4e6e4); }
  g.use('plaster', 0xfff6e6, 2.2); for (const x of [-0.42, 0.42]) for (let z = za + 0.6; z < zb - 1; z += 1.72) g.box(x, C - 0.02, z + 0.7, 0.16, 0.025, 1.45);
  const cut: number[] = [za]; for (const d of [...D].sort((a, b) => a - b)) cut.push(d - 1.15, d + 1.15); cut.push(zb);
  for (const s of [-1, 1]) {
    for (let i = 0; i < cut.length - 1; i++) { const a = cut[i], b = cut[i + 1], m = (a + b) / 2, L = b - a; if (L < 0.1) continue; const door = lob(m);
      if (door) { g.use('plaster', 0xe0b21c); for (const q of [-0.9, 0.9]) g.box(s * X, F, m + q, 0.06, C - F, 0.5); g.box(s * X, F, m, 0.06, 0.72, 1.3); g.box(s * X, F + 1.84, m, 0.06, C - F - 1.84, 1.3); g.use('metal', 0x2c3034); g.box(s * (X - 0.01), F, m, 0.05, 1.9, 0.05); g.use('metal', 0xd8b01a); for (const q of [-1.02, 1.02]) g.cyl(s * 0.52, F, m + q, 0.018, 0.018, C - F, 8); }
      else { g.use('plaster', 0xd9dcda); g.box(s * X, F, m, 0.06, 0.66, L); g.box(s * X, 2.74, m, 0.06, C - 2.74, L); g.use('metal', 0x8d9498); g.box(s * (X - 0.05), 1.555, m, 0.09, 0.03, L); g.use('plaster', 0x23282c); for (let q = Math.ceil(a / 1.72 - 0.5); (q + 0.5) * 1.72 < b; q++) g.box(s * (X + 0.02), 1.58, (q + 0.5) * 1.72, 0.05, 1.16, 0.17); for (const q of [a + 0.03, b - 0.03]) g.box(s * (X + 0.02), 1.58, q, 0.05, 1.16, 0.06); g.use('metal', 0xa9afb1); g.box(s * 1.12, 2.86, m, 0.34, 0.025, L - 0.3); for (let z = a + 0.4; z < b; z += 1.72) g.box(s * 1.18, 2.84, z, 0.26, 0.05, 0.03); }
    }
    for (let c = Math.floor(za / 0.86); (c + 0.5) * 0.86 < zb - 0.35; c++) { const z = (c + 0.5) * 0.86; if (z < za + 0.45 || Math.min(Math.abs(z - D[0]), Math.abs(z - D[1])) - 1.15 < 0.75) continue; for (const q of [-0.215, 0.215]) { g.use('plaster', 0x24496f); g.box(s * 0.88 + q, F + 0.38, z - 0.02, 0.41, 0.09, 0.44, { bevel: 0.03 }); g.with(s * 0.88 + q, F + 0.44, z + 0.17, 0, () => { g.box(0, 0, 0, 0.41, 0.70, 0.07, { bevel: 0.03 }); g.use('plaster', 0x1a3654); g.box(0, 0.70, 0.0, 0.25, 0.15, 0.06, { bevel: 0.03 }); }, 0.12); } g.use('metal', 0x5a6063); g.box(s * 0.88, F, z, 0.06, 0.38, 0.34); }
  }
  const m = new THREE.Mesh(Geo.mk(g.arch), archMat()); m.name = 'train-cabin'; m.frustumCulled = false; m.matrixAutoUpdate = false; return (done[k] = m);
}
