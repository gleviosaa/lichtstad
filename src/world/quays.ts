import * as THREE from 'three';
import { Geo } from './geo';
import { pave } from './lids';
import type { TexName } from '../render/textures';

/** What tools/geo/quays.mjs found: ground points that sink behind a wall or in a yard (index, height), square metres that are heaps of gravel, and the walls; a corner is
 * x, z, direction to the land, foot, top. */
interface Quays { low: number[]; piles: number[]; runs: { k: number; p: number[] }[] }
let data: Quays | null = null;
/** before the ground is drawn */
export async function sinkQuays(base: string, h: Int16Array, ids: Uint8Array) {
  try { data = await (await fetch(base + 'world/quays.json')).json(); } catch { data = null; } // the ground is only less tidy without it
  if (!data) return; for (const k of data.piles) ids[k] = 8;
  for (let i = 0; i < data.low.length; i += 2) h[data.low[i]] = data.low[i + 1];
  for (const { p } of data.runs) { const v: number[] = [], t: number[] = []; for (let i = 0; i < p.length; i += 6) { v.push(p[i], p[i + 5] + 0.02, p[i + 1], p[i] + p[i + 2] * WIDE, p[i + 5] + 0.02, p[i + 1] + p[i + 3] * WIDE); if (i) { const k = i / 3; t.push(k - 2, k - 1, k, k - 1, k + 1, k); } } pave(v, t); }
}
const PAVING: Record<number, [TexName, number]> = { 1: ['asphalt', 0xffffff], 2: ['klinker', 0xffffff], 3: ['asphalt', 0xffb496], 4: ['slabs', 0xe68c78], 5: ['slabs', 0xe2e5ea], 6: ['slabs', 0xd6dbe2], 7: ['klinker', 0xdcd7d7], 20: ['concrete', 0xb9b6ad] };
const WIDE = 4.4;
/** a wall down into the water, a stone edge on it and paving up to the ground behind */
export function quayWalls(addCol: (g: THREE.BufferGeometry) => void) {
  const group = new THREE.Group(); group.name = 'quays'; if (!data) return group;
  const cells = new Map<string, Quays['runs']>(); for (const r of data.runs) { const k = Math.round(r.p[0] / 400) + ',' + Math.round(r.p[1] / 400); (cells.get(k) || cells.set(k, []).get(k)!).push(r); }
  for (const list of cells.values()) {
    const g = new Geo(), ox = Math.round(list[0].p[0]), oz = Math.round(list[0].p[1]); g.sleek = true; type V = [number, number, number];
    for (const { k, p } of list) {
      const n = p.length / 6, v = (i: number, land: number, y: number): V => [p[i * 6] - ox + p[i * 6 + 2] * land, y, p[i * 6 + 1] - oz + p[i * 6 + 3] * land], foot = (i: number) => p[i * 6 + 4], top = (i: number) => p[i * 6 + 5] + 0.02;
      // the corners run with the land on the same side everywhere; which one decides how a face is wound
      let s = 0; for (let i = 0; i < n - 1; i++) s += (p[i * 6 + 6] - p[i * 6]) * p[i * 6 + 3] - (p[i * 6 + 7] - p[i * 6 + 1]) * p[i * 6 + 2]; const q = (a: V, b: V, c: V, d: V) => (s > 0 ? g.quad(b, a, d, c) : g.quad(a, b, c, d));
      const [tex, col] = PAVING[k] ?? PAVING[6];
      for (let i = 0; i < n - 1; i++) {
        const j = i + 1; g.solid = true; g.use('concrete', 0xa8a49a); q(v(i, 0, foot(i)), v(j, 0, foot(j)), v(j, 0, top(j) - 0.16), v(i, 0, top(i) - 0.16));
        g.use(tex, col); q(v(i, 0.34, top(i)), v(j, 0.34, top(j)), v(j, WIDE, top(j)), v(i, WIDE, top(i)));
        g.use('concrete', 0xc6c2b8); q(v(i, -0.06, top(i) - 0.18), v(j, -0.06, top(j) - 0.18), v(j, -0.06, top(j) + 0.05), v(i, -0.06, top(i) + 0.05)); q(v(i, -0.06, top(i) + 0.05), v(j, -0.06, top(j) + 0.05), v(j, 0.36, top(j) + 0.05), v(i, 0.36, top(i) + 0.05)); q(v(j, 0.36, top(j)), v(i, 0.36, top(i)), v(i, 0.36, top(i) + 0.05), v(j, 0.36, top(j) + 0.05));
      }
      // closed at both ends
      g.use('concrete', 0xa8a49a); for (const i of [0, n - 1]) { const a = v(i, 0, foot(i)), b = v(i, WIDE, foot(i)), c = v(i, WIDE, top(i)), d = v(i, 0, top(i)); g.quad(a, b, c, d); g.quad(b, a, d, c); }
    }
    const o = g.build(); o.position.set(ox, 0, oz); o.updateMatrixWorld(true); group.add(o); if (g.colI.length) { const c = g.colliderGeometry(); c.translate(ox, 0, oz); addCol(c); }
  }
  return group;
}
