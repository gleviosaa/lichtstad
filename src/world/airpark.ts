import * as THREE from 'three';
import type { Physics } from '../game/physics';
import type { Heightfield } from './heightfield';
import type { LampMap } from './props';
import { Geo } from './geo';
import { OUTLINE, PARK, PLATFORMS } from './airpark-data';

/** The round multi-storey car park opposite the terminal: open decks on columns, the airport's bus station in its ground floor. */
type P2 = [number, number];
const inside = (r: P2[], x: number, z: number) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > z !== r[j][1] > z && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const off = (r: P2[], x: number, z: number) => { let d = 1e9; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[j], dx = r[i][0] - a, dz = r[i][1] - b, u = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(a + dx * u - x, b + dz * u - z)); } return d; };
const shrink = (r: P2[], d: number): P2[] => r.map((p, i) => { const a = r[(i + r.length - 1) % r.length], b = r[(i + 1) % r.length], t = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / t, nz = -(b[0] - a[0]) / t, s = inside(r, p[0] + nx * 0.3, p[1] + nz * 0.3) ? d : -d; return [p[0] + nx * s, p[1] + nz * s]; });
const DECK = [5.5, 8.6, 11.7, 14.8, 17.9], T = 0.42;
/** the bus lanes run along this direction */ const RX = -0.574, RZ = 0.819;
/** where buses and people have to get through on the ground */
const LANES: P2[][] = [[[45, -12.8], [37, -11.4], [27.9, -8.1], [24.9, -5.6], [15.7, 7.5], [8.2, 18.2], [3.6, 24.9], [3.3, 29.4], [6.5, 33.3], [16.3, 42.3]], [[37, -11.4], [21.3, 11.4], [14.1, 22], [6.5, 33.3]], [[40.5, -12.8], [40.1, 0.5], [40.1, 7.5], [38.5, 12.2], [26.1, 30], [16.3, 42.3]], [[40.1, 0.5], [35.3, 4.9], [27.5, 15.7], [19.9, 25.9], [11.8, 37.3]], [[-17, -9], [8, 2], [26, -19], [43, -22]], [[-47, 44], [-26, 40], [-7, 36], [1, 51], [-16, 55]]];
const lane = (x: number, z: number) => { let d = 1e9; for (const l of LANES) for (let i = 1; i < l.length; i++) { const [a, b] = l[i - 1], dx = l[i][0] - a, dz = l[i][1] - b, u = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz))); d = Math.min(d, Math.hypot(a + dx * u - x, b + dz * u - z)); } return d; };

export function airpark(hf: Heightfield, ph: Physics, lm: LampMap) {
  const at = (x: number, z: number) => hf.at(PARK.x + x, PARK.z + z), y0 = at(20, 10), g = new Geo(); g.sleek = true;
  // the decks, each with a light band in front of its edge
  const edge = shrink(OUTLINE, 0.5); g.use('concrete', 0xb9bab6); for (const y of DECK) g.slab(edge, y - T, T);
  for (const [k, y] of DECK.entries()) for (let i = 0, j = OUTLINE.length - 1; i < OUTLINE.length; j = i++) { const a = OUTLINE[j], b = OUTLINE[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), r = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); g.with((a[0] + b[0]) / 2, y - 0.62, (a[1] + b[1]) / 2, r, () => { g.use('plaster', 0xeceeec); g.box(0, 0, 0, L + 0.1, k === 4 ? 1.75 : 1.5, 0.16); g.solid = false; g.use('metal', 0x3a4146); g.box(0, k === 4 ? 1.78 : 1.72, 0, L + 0.1, 0.06, 0.08); g.solid = true; }); }
  // white upright fins in front of the openings, close together where the outline bends
  g.solid = false; g.use('plaster', 0xf2f3f1); let run = 0; for (let i = 0, j = OUTLINE.length - 1; i < OUTLINE.length; j = i++) { const a = OUTLINE[j], b = OUTLINE[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), r = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); for (; run < L; run += 2.4) { const u = run / L; g.with(a[0] + (b[0] - a[0]) * u, 4.9, a[1] + (b[1] - a[1]) * u, r, () => g.box(0, 0, 0, 0.09, 13.9, 0.42)); } run -= L; } g.solid = true;
  // columns on a grid that follows the lanes, never in one
  for (let i = -14; i <= 14; i++) for (let j = -14; j <= 14; j++) { const x = RX * i * 7.2 - RZ * j * 5.6, z = RZ * i * 7.2 + RX * j * 5.6; if (!inside(OUTLINE, x, z) || off(OUTLINE, x, z) < 1.4) continue; g.use('concrete', 0xa9aaa6); if (lane(x, z) > 2.5) g.box(x, at(x, z) - y0 - 0.3, z, 0.5, DECK[0], 0.5); if ((i + j) % 2 === 0) for (let k = 0; k < 4; k++) g.box(x, DECK[k], z, 0.42, 2.7, 0.42, { solid: false }); }
  // stairs and lifts: two closed towers, the pay machines beside one
  for (const [x, z, w, d] of [[-11, 8, 9, 6], [22, -36, 7, 7]]) { g.use('plaster', 0x30373b); g.with(x, 0, z, 0.61, () => { g.box(0, -0.3, 0, w, DECK[4] + 3.3, d); g.use('plaster', 0xf0c419); g.box(0, 0.1, d / 2 + 0.03, 2.4, 2.5, 0.05); g.use('metal', 0x15191c); for (const s of [-0.55, 0.55]) g.box(s, 0.1, d / 2 + 0.06, 1.0, 2.3, 0.04); }); }
  // cars on the decks: simple shapes, only ever seen from below or far away
  let n = 3; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647; g.solid = false; for (const y of DECK) for (let i = -12; i <= 12; i++) for (let j = -22; j <= 22; j++) { const x = RX * i * 8.4 - RZ * j * 2.7, z = RZ * i * 8.4 + RX * j * 2.7; if (rnd() > 0.62 || !inside(OUTLINE, x, z) || off(OUTLINE, x, z) < 3.2) continue; const c = [0xd9dbdc, 0x1b1d20, 0x5d6469, 0x8e9498, 0x23395f, 0x7a1b1d][Math.floor(rnd() * 6)]; g.with(x, y, z, Math.atan2(RX, RZ), () => { g.use('metal', c); g.box(0, 0.28, 0, 1.76, 0.55, 4.3, { bevel: 0.14 }); g.use('metal', 0x14181b); g.box(0, 0.83, -0.15, 1.5, 0.52, 2.2, { bevel: 0.2 }); }); } g.solid = true;
  // platforms with a tactile strip, benches, poles with their letter, screens
  const boards: [number, number, string][] = []; for (const [name, out] of Object.entries(PLATFORMS)) {
    const xs = out.map((p) => p[0] * RX + p[1] * RZ), a = Math.min(...xs), b = Math.max(...xs), cx = out.reduce((s, p) => s + p[0], 0) / out.length, cz = out.reduce((s, p) => s + p[1], 0) / out.length, v = cx * -RZ + cz * RX, y = Math.max(...out.map(([x, z]) => at(x, z))) - y0; g.use('concrete', 0xbdbbb4); g.slab(out, y - 0.3, 0.46); g.solid = false; g.use('plaster', 0xe9e7df); g.slab(shrink(out, 0.35), y + 0.16, 0.006); g.use('concrete', 0xaaa8a2); g.slab(shrink(out, 0.62), y + 0.166, 0.006); g.solid = true;
    for (let s = a + 6, k = 0; s < b - 4; s += 7, k++) { const x = RX * s - RZ * v, z = RZ * s + RX * v; if (!inside(out, x, z)) continue; if (k % 2) { g.use('wood', 0x9a7046); g.with(x, y + 0.17, z, Math.atan2(RX, RZ) + Math.PI / 2, () => { g.box(0, 0.42, 0, 2.2, 0.06, 0.42); g.use('metal', 0x2b3033); for (const q of [-0.8, 0.8]) g.box(q, 0, 0, 0.07, 0.42, 0.36); }); } else { g.use('metal', 0x2b3033); g.cyl(x, y + 0.17, z, 0.06, 0.06, 3.6, 10); boards.push([x, z, name + (Math.floor(k / 2) + 1)]); } }
  }
  // strips of light under the lowest deck
  g.solid = false; g.shadow = false; g.use('plaster', 0xfff3df, 1.5); const c = new THREE.Color(0xfff0d8); for (let i = -12; i <= 12; i++) for (let j = -8; j <= 8; j++) { const x = RX * (i * 6.5 + 3) - RZ * (j * 9 + 2), z = RZ * (i * 6.5 + 3) + RX * (j * 9 + 2); if (!inside(OUTLINE, x, z) || off(OUTLINE, x, z) < 2) continue; g.with(x, DECK[0] - T - 0.08, z, Math.atan2(RX, RZ), () => g.box(0, 0, 0, 0.14, 0.07, 2.4)); if ((i + j) % 2 === 0) lm.add(PARK.x + x, PARK.z + z, 11, 0.5, c); }
  const o = g.build(); o.name = 'airpark'; o.position.set(PARK.x, y0, PARK.z); for (const [x, z, s] of boards) o.add(sign(x, at(x, z) - y0 + 3.1, z, s)); o.updateMatrixWorld(true); const q = g.colliderGeometry(); q.applyMatrix4(o.matrixWorld); ph.addStatic(q, 'airpark'); return o;
}
/** blue plate with the letter of the platform, readable from both sides */
function sign(x: number, y: number, z: number, s: string) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const k = c.getContext('2d')!; k.fillStyle = '#0b3f8f'; k.fillRect(0, 0, 128, 128); k.fillStyle = '#fff'; k.font = '700 84px Arial, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(s, 64, 70); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ map: t, color: 0x9a9a9a }), p = new THREE.PlaneGeometry(0.62, 0.62); for (const r of [0, Math.PI]) { const q = new THREE.Mesh(p, mat); q.rotation.y = r; q.position.z = r ? -0.07 : 0.07; m.add(q); } m.position.set(x, y, z); m.rotation.y = Math.atan2(RX, RZ); return m;
}
