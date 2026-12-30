import * as THREE from 'three';
import { HX, HZ, WX, WZ } from '../render/globals';
import { Geo } from './geo';

/** Streets on top of tunnels, from tools/geo/lids.mjs. v, t: triangles of the street; w: walls of the tunnel (x, z, foot, top at both ends);
 * o: edges of the street over the mouths of the tunnel. */
interface Lid { v: number[]; t: number[]; w: number[][]; o: number[][]; /** 1: a thin plate at the end of a bridge, no tunnel; 2: paving on sunken ground */ plate?: number }
let lids: Lid[] = [];
const Q = 64, NX = Math.ceil(WX / Q), CELL = 4, BEAM = 0.85, any = new Uint8Array(NX * Math.ceil(WZ / Q)), grid = new Map<number, [Lid, number][]>();
const key = (x: number, z: number) => Math.floor((z + HZ) / CELL) * 8192 + Math.floor((x + HX) / CELL);

/** before the ground is drawn: its points sink to the floor of the tunnels */
export async function loadLids(base: string, h: Int16Array) {
  let d: { low: number[]; lids: Lid[] }; try { d = await (await fetch(base + 'world/lids.json')).json(); } catch { return; } // the streets sag there without it
  for (let i = 0; i < d.low.length; i += 2) h[d.low[i]] = d.low[i + 1]; lids = d.lids;
  lids.forEach(file);
}
function file(l: Lid) {
  for (let t = 0; t < l.t.length; t += 3) {
    const xs = [0, 1, 2].map((k) => l.v[l.t[t + k] * 3]), zs = [0, 1, 2].map((k) => l.v[l.t[t + k] * 3 + 2]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    for (let z = Math.floor(z0 / CELL) * CELL; z <= z1; z += CELL) for (let x = Math.floor(x0 / CELL) * CELL; x <= x1; x += CELL) { const k = key(x, z), c = grid.get(k); c ? c.push([l, t]) : grid.set(k, [[l, t]]); any[Math.floor((z + HZ) / Q) * NX + Math.floor((x + HX) / Q)] = 1; }
  }
}
/** paving that lies over sunken ground elsewhere: people and lamps stand on it */
export function pave(v: number[], t: number[]) { file({ v, t, w: [], o: [], plate: 2 }); }
/** height of the street over a tunnel, NaN where there is none; `deep`: leave out paving, below which no way runs */
export function lidAt(x: number, z: number, deep = false) {
  const a = Math.floor((x + HX) / Q), b = Math.floor((z + HZ) / Q); if (a < 0 || a >= NX || !any[b * NX + a]) return NaN;
  for (const [l, t] of grid.get(key(x, z)) ?? []) {
    if (deep && l.plate === 2) continue; const v = l.v, i = l.t[t] * 3, j = l.t[t + 1] * 3, k = l.t[t + 2] * 3, e = v[j] - v[i], f = v[j + 2] - v[i + 2], g = v[k] - v[i], h = v[k + 2] - v[i + 2], d = e * h - g * f; if (Math.abs(d) < 1e-6) continue;
    const p = ((x - v[i]) * h - (z - v[i + 2]) * g) / d, q = (e * (z - v[i + 2]) - f * (x - v[i])) / d; if (p > -0.001 && q > -0.001 && p + q < 1.001) return v[i + 1] + p * (v[j + 1] - v[i + 1]) + q * (v[k + 1] - v[i + 1]);
  }
  return NaN;
}
/** the edges over the mouths near a tile, in its own coordinates */
export function mouthsNear(cx: number, cz: number, r: number) { const o: number[] = []; for (const l of lids) if (!l.plate) for (const [x, z, X, Z] of l.o) if (Math.abs(x - cx) < r && Math.abs(z - cz) < r) o.push(x - cx, z - cz, X - cx, Z - cz, edge(l, (x + X) / 2, (z + Z) / 2)); return o; }
/** the streets, painted by the same shader as the ground around them, and the concrete below */
export function lidMeshes(mat: THREE.Material, addCol: (g: THREE.BufferGeometry) => void) {
  const group = new THREE.Group(); group.name = 'lids';
  for (const l of lids) {
    const top = new THREE.BufferGeometry(); top.setAttribute('position', new THREE.Float32BufferAttribute(l.v, 3)); top.setAttribute('normal', new THREE.Float32BufferAttribute(l.v.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); top.setIndex(l.t);
    const m = new THREE.Mesh(top, mat); m.castShadow = m.receiveShadow = true; group.add(m); addCol(top.clone());
    const THICK = l.plate ? 0.45 : BEAM, g = new Geo(), ox = Math.round(l.v[0]), oz = Math.round(l.v[2]), P = (x: number, y: number, z: number): [number, number, number] => [x - ox, y, z - oz]; g.sleek = true; g.solid = true;
    const both = (a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number]) => { g.quad(a, b, c, d); g.quad(b, a, d, c); };
    g.use('concrete', 0xb4b0a6); for (const [x, z, y0, y1, X, Z, Y0, Y1] of l.w) both(P(x, y0, z), P(X, Y0, Z), P(X, Y1, Z), P(x, y1, z));
    g.use('concrete', 0xc2beb4); for (let [x, z, X, Z] of l.o) { const L = Math.hypot(X - x, Z - z) || 1, nx = ((Z - z) / L) * 0.06, nz = ((x - X) / L) * 0.06; x += nx; X += nx; z += nz; Z += nz; /* just in front of the parapet's foot */ const n = Math.max(1, Math.round(Math.hypot(X - x, Z - z) / 3)); for (let i = 0; i < n; i++) { const a = x + ((X - x) * i) / n, b = z + ((Z - z) * i) / n, c = x + ((X - x) * (i + 1)) / n, d = z + ((Z - z) * (i + 1)) / n, e = edge(l, a, b), f = edge(l, c, d); both(P(a, e - THICK, b), P(c, f - THICK, d), P(c, f, d), P(a, e, b)); } }
    g.use('concrete', 0x9c988e); const c = (i: number) => P(l.v[i * 3], l.v[i * 3 + 1] - THICK, l.v[i * 3 + 2]); for (let t = 0; t < l.t.length; t += 3) { const p = c(l.t[t]), q = c(l.t[t + 1]), r = c(l.t[t + 2]); g.quad(p, r, q, q); }
    const o = g.build(); o.position.set(ox, 0, oz); o.updateMatrixWorld(true); group.add(o); if (g.colI.length) { const k = g.colliderGeometry(); k.translate(ox, 0, oz); addCol(k); }
  }
  return group;
}
/** height of the nearest corner of the street */
const edge = (l: Lid, x: number, z: number) => { let b = 1e9, y = 0; for (let i = 0; i < l.v.length; i += 3) { const d = Math.hypot(l.v[i] - x, l.v[i + 2] - z); if (d < b) { b = d; y = l.v[i + 1]; } } return y; };
