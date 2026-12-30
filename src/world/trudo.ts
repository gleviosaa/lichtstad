import { Geo } from './geo';

/** The Trudo tower at Strijp-S: white bands, and on every floor deep white troughs that stand out in turn, planted with small trees and shrubs.
 * The outline is the surveyed one; which trough hangs where is not. */
export const TRUDO = { x: -1052, z: -601, foot: 2.66, floor: 3.2, from: 4, to: 22 };
const EDGE: [number, number][] = [[1.14,10.88],[1.79,13.63],[2.77,13.03],[6.0,15.2],[5.8,13.02],[6.43,12.62],[10.09,13.89],[12.06,10.3],[10.04,8.13],[10.58,7.27],[13.62,7.39],[16.01,2.97],[15.9,1.25],[14.16,0.37],[14.96,-1.18],[18.67,-1.96],[19.72,-4.19],[18.45,-7.08],[18.84,-9.6],[11.13,-13.75],[9.27,-13.48],[7.84,-14.45],[5.97,-14.41],[2.57,-16.22],[0,-18.42],[-2.11,-20.11],[-3.96,-21.38],[-5.17,-21.55],[-7.89,-16.54],[-7.55,-14.81],[-8.69,-15.05],[-11.9,-9.13],[-10.93,-7.94],[-10.64,-4.74],[-14.7,-3.94],[-15.71,-2.07],[-14.3,-1.13],[-14.59,0.38],[-13.61,1.07],[-15.52,4.16],[-11.58,6.29],[-7.84,4.53],[-5.04,5.9],[-4.81,8.86]];
const h = (i: number) => { const t = Math.sin(i * 91.17 + 7.3) * 43758.5453; return t - Math.floor(t); };
const OUT = 0.95, HIGH = 0.95;
interface Trough { /** middle of the edge it hangs on */ x: number; z: number; y: number; w: number; yaw: number; nx: number; nz: number }
function troughs() {
  const o: Trough[] = [], n = EDGE.length; let area = 0; for (let i = 0; i < n; i++) { const a = EDGE[i], b = EDGE[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; } const s = area > 0 ? 1 : -1; let e = 0;
  for (let i = 0; i < n; i++) {
    const a = EDGE[i], b = EDGE[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < 2.3) continue; e++; const nx = (s * dz) / L, nz = (-s * dx) / L;
    for (let f = TRUDO.from; f < TRUDO.to; f++) { if ((f + e) % 2) continue; const w = Math.min(L, 4.6 + 1.6 * h(i * 31 + f)), u = L > w + 0.5 ? (h(i + f * 7) - 0.5) * (L - w) : 0; o.push({ x: TRUDO.x + (a[0] + b[0]) / 2 + (dx / L) * u, z: TRUDO.z + (a[1] + b[1]) / 2 + (dz / L) * u, y: TRUDO.foot + f * TRUDO.floor - 0.35, w, yaw: Math.atan2(nx, nz), nx, nz }); }
  }
  return o;
}
/** what grows in them, for the forest: x, y, z, height, species (2 birch, 0 oak, 6 shrub) */
export function trudoPlants() {
  const o: [number, number, number, number, number][] = [];
  troughs().forEach((t, i) => { const tx = t.nz, tz = -t.nx, at = (u: number, y: number, H: number, sp: number) => o.push([t.x + t.nx * OUT * 0.55 + tx * u, y, t.z + t.nz * OUT * 0.55 + tz * u, H, sp]), y = t.y + HIGH - 0.12;
    if (h(i * 3.7) < 0.62) at((h(i * 5.1) - 0.5) * (t.w - 1.6), y, 2.6 + 1.7 * h(i * 2.9), h(i * 8.3) < 0.6 ? 2 : 0); const n = Math.max(1, Math.round(t.w / 1.05)); for (let k = 0; k < n; k++) if (h(i * 13 + k) < 0.86) at(((k + 0.5) / n - 0.5) * t.w, y - 0.1, 1.0 + 0.95 * h(i * 17 + k * 3), 6); });
  return o;
}
export function trudoTower() {
  const g = new Geo(); g.sleek = true; g.solid = false; for (const t of troughs()) g.with(t.x + t.nx * OUT / 2, t.y, t.z + t.nz * OUT / 2, t.yaw, () => { g.use('plaster', 0xdedcd4); g.box(0, 0, OUT / 2 - 0.05, t.w, HIGH, 0.1); g.box(0, 0, -0.05, t.w, 0.12, OUT - 0.1); for (const e of [-1, 1]) g.box(e * (t.w / 2 - 0.05), 0, -0.05, 0.1, HIGH, OUT - 0.1); g.use('dirt', 0x6a5a48); g.box(0, HIGH - 0.28, -0.05, t.w - 0.2, 0.14, OUT - 0.1); });
  const o = g.build(); o.name = 'trudo'; return o;
}
