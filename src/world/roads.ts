import type { Heightfield } from './heightfield';

/** One stretch of carriageway between two junctions. Lanes are counted from the left, seen from a to b. */
export interface Edge { i: number; a: number; b: number; k: number; br: boolean; uni: boolean; nf: number; nb: number; wid: number; sp: number; P: Float32Array; D: Float32Array; L: number; mx: number; mz: number; /** runs through a tunnel (worked out when needed) */ lo?: boolean }
export const CAR = 0, CYCLE = 1, BUS = 2, RAIL = 3, FOOT = 4;
const C = 128;
/** The points of a stretch are looked up when somebody asks for them: a phone needs a few hundred of the 39 000, and two arrays for each came to 30 MB. */
class Stretch implements Edge {
  i = 0; a = 0; b = 0; k = 0; br = false; uni = false; nf = 0; nb = 0; wid = 0; sp = 0; L = 0; mx = 0; mz = 0; lo?: boolean; private p: Float32Array | null = null; private d: Float32Array | null = null;
  constructor(private all: Float32Array, private from: number, private n: number) { const e = (from + n) * 2, h = (from + (n >> 1)) * 2; let l = 0; for (let k = from * 2 + 2; k < e; k += 2) l = Math.fround(l + Math.hypot(all[k] - all[k - 2], all[k + 1] - all[k - 1])); this.L = l; this.mx = all[h]; this.mz = all[h + 1]; }
  get P() { return (this.p ??= this.all.subarray(this.from * 2, (this.from + this.n) * 2)); }
  get D() { if (this.d) return this.d; const P = this.P, D = new Float32Array(this.n); for (let k = 1; k < this.n; k++) D[k] = D[k - 1] + Math.hypot(P[k * 2] - P[k * 2 - 2], P[k * 2 + 1] - P[k * 2 - 1]); return (this.d = D); }
}
/** The road, cycle and railway network (OpenStreetMap, fitted to the surveyed road surface). */
export class Roads {
  E: Edge[] = []; at: Edge[][] = []; nx!: Float32Array; private cell = new Map<number, Edge[]>();
  constructor(b: Uint8Array) {
    const u = b.byteOffset === 0 && b.byteLength === b.buffer.byteLength ? b.buffer : b.slice().buffer, hd = new Uint32Array(u, 0, 3), [n, m, p] = hd; let o = 12; const N = (this.nx = new Float32Array(u, o, n * 3)); o += n * 12; const E = new Int32Array(u, o, m * 10); o += m * 40; const P = new Float32Array(u, o, p * 2); void N;
    for (let i = 0; i < n; i++) this.at.push([]);
    for (let i = 0; i < m; i++) { const q = E.subarray(i * 10, i * 10 + 10); const e: Edge = Object.assign(new Stretch(P, q[2], q[3]), { i, a: q[0], b: q[1], k: q[4] & 15, br: !!(q[4] & 16), uni: !!q[5], nf: q[6], nb: q[7], wid: q[8] / 100, sp: q[9] / 3.6 }); this.E.push(e); this.at[q[0]].push(e); if (q[1] !== q[0]) this.at[q[1]].push(e); const key = this.key(e.mx, e.mz); (this.cell.get(key) || this.cell.set(key, []).get(key)!).push(e); }
  }
  private key(x: number, z: number) { return Math.floor(x / C) * 1000 + Math.floor(z / C); }
  /** edges whose middle lies within r metres */
  near(x: number, z: number, r: number, f: (e: Edge) => boolean) { const o: Edge[] = []; const n = Math.ceil(r / C); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) for (const e of this.cell.get(this.key(x + i * C, z + j * C)) || []) if (f(e) && Math.hypot(e.mx - x, e.mz - z) < r) o.push(e); return o; }
  /** the path a vehicle follows along edge `e`: dir 1 runs a to b, lane 0 is the leftmost of its own direction */
  lane(e: Edge, dir: number, lane: number, c0: number, c1: number, out: number[], side = 0) {
    const n = e.D.length, tot = e.nf + e.nb, lw = e.wid / Math.max(1, tot); const off = e.k === CYCLE ? (e.uni ? 0 : dir * e.wid * 0.25) : e.k === RAIL ? 0 : e.k === FOOT ? dir * side : dir > 0 ? -e.wid / 2 + lw * (e.nb + lane + 0.5) : -(-e.wid / 2 + lw * (e.nf + lane + 0.5));
    const put = (s: number) => { let k = 0; while (k < n - 2 && e.D[k + 1] < s) k++; const u = Math.max(0, Math.min(1, (s - e.D[k]) / Math.max(1e-6, e.D[k + 1] - e.D[k]))); const x0 = e.P[k * 2], z0 = e.P[k * 2 + 1], x1 = e.P[k * 2 + 2], z1 = e.P[k * 2 + 3]; const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 2); let tx = (x1 - x0) * 1, tz = z1 - z0; const wa = (1 - u) * 0.5, wb = u * 0.5; tx = tx * 0.5 + (x1 - e.P[a * 2]) * wa * 0.5 + (e.P[b * 2] - x0) * wb * 0.5; tz = tz * 0.5 + (z1 - e.P[a * 2 + 1]) * wa * 0.5 + (e.P[b * 2 + 1] - z0) * wb * 0.5; const l = Math.hypot(tx, tz) || 1; out.push(x0 + (x1 - x0) * u - (tz / l) * off, z0 + (z1 - z0) * u + (tx / l) * off); };
    const s0 = dir > 0 ? c0 : c1, s1 = e.L - (dir > 0 ? c1 : c0); const A = Math.min(s0, e.L * 0.45), B = Math.max(s1, e.L * 0.55); const m = Math.max(1, Math.round((B - A) / (e.k === RAIL ? 6 : 3))); for (let i = 0; i <= m; i++) put(dir > 0 ? A + ((B - A) * i) / m : B - ((B - A) * i) / m); return out;
  }
}
export type { Heightfield };
