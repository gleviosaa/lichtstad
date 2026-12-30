/** The surveyed roads on a bridge lie on one concrete slab. Both follow the scanned height, but their long triangles run differently, so on a
 * curved bridge the slab comes through the road in white patches. This cuts the slab up finely, leaves out what a road covers and lowers what
 * runs in under its edge. `kind` is the material of every vertex, 20 for the slab. */
export interface Deck { p: Float32Array; n: Int8Array; u: Float32Array; c: Uint8Array; m: Float32Array; i: Uint32Array }
const EDGE = 2.2, CELL = 4, UNDER = 0.07;

export function fitSlab(d: Deck, kind: Uint8Array): Deck {
  const { p, n, i: ix } = d, up = (v: number) => n[v * 4 + 1] > 60, slab: number[] = [], keep: number[] = [], grid = new Map<number, number[]>();
  const key = (a: number, b: number) => (b + 500) * 1000 + a + 500;
  for (let t = 0; t < ix.length; t += 3) {
    const v = ix[t]; if (up(v) && kind[v] === 20) { slab.push(t); continue; } keep.push(ix[t], ix[t + 1], ix[t + 2]); if (!up(v)) continue;
    const xs = [0, 1, 2].map((k) => p[ix[t + k] * 3]), zs = [0, 1, 2].map((k) => p[ix[t + k] * 3 + 2]);
    for (let b = Math.floor(Math.min(...zs) / CELL); b <= Math.floor(Math.max(...zs) / CELL); b++) for (let a = Math.floor(Math.min(...xs) / CELL); a <= Math.floor(Math.max(...xs) / CELL); a++) { const k = key(a, b), l = grid.get(k); l ? l.push(t) : grid.set(k, [t]); }
  }
  if (!slab.length || !grid.size) return d;
  /** height of the road above or just below a point of the slab, NaN where there is none */
  const road = (x: number, y: number, z: number) => {
    let best = NaN, bd = 1.6; for (const t of grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || []) {
      const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3, x0 = p[a], z0 = p[a + 2], e1 = p[b] - x0, f1 = p[b + 2] - z0, e2 = p[c] - x0, f2 = p[c + 2] - z0, det = e1 * f2 - e2 * f1; if (Math.abs(det) < 1e-6) continue;
      const u = ((x - x0) * f2 - (z - z0) * e2) / det, v = (e1 * (z - z0) - f1 * (x - x0)) / det; if (u < -0.004 || v < -0.004 || u + v > 1.004) continue;
      const h = p[a + 1] + u * (p[b + 1] - p[a + 1]) + v * (p[c + 1] - p[a + 1]); if (Math.abs(h - y) < bd) { bd = Math.abs(h - y); best = h; }
    } return best;
  };
  type P = [number, number, number, number, number];
  const any = (q: P[]) => { const xs = q.map((v) => v[0]), zs = q.map((v) => v[2]); for (let b = Math.floor(Math.min(...zs) / CELL); b <= Math.floor(Math.max(...zs) / CELL); b++) for (let a = Math.floor(Math.min(...xs) / CELL); a <= Math.floor(Math.max(...xs) / CELL); a++) if (grid.has(key(a, b))) return true; return false; };
  const out: P[] = [], from: number[] = [];
  for (const t of slab) {
    const at = (k: number): P => { const v = ix[t + k]; return [p[v * 3], p[v * 3 + 1], p[v * 3 + 2], d.u[v * 2], d.u[v * 2 + 1]]; }, todo: [P, P, P][] = [[at(0), at(1), at(2)]];
    while (todo.length) {
      const q = todo.pop()!, L = [0, 1, 2].map((k) => Math.hypot(q[k][0] - q[(k + 1) % 3][0], q[k][2] - q[(k + 1) % 3][2])), m = L[0] >= L[1] && L[0] >= L[2] ? 0 : L[1] >= L[2] ? 1 : 2;
      if (L[m] > EDGE && any(q)) { const a = q[m], b = q[(m + 1) % 3], c = q[(m + 2) % 3], h = a.map((v, k) => (v + b[k]) / 2) as P; todo.push([a, h, c], [h, b, c]); continue; }
      const h = q.map((v) => road(v[0], v[1], v[2])), mid = road((q[0][0] + q[1][0] + q[2][0]) / 3, (q[0][1] + q[1][1] + q[2][1]) / 3, (q[0][2] + q[1][2] + q[2][2]) / 3); if (mid === mid && h.every((v) => v === v)) continue;
      q.forEach((v, k) => { out.push([v[0], h[k] === h[k] ? h[k] - UNDER : v[1], v[2], v[3], v[4]]); from.push(ix[t]); });
    }
  }
  const N = p.length / 3, M = N + out.length, r: Deck = { p: new Float32Array(M * 3), n: new Int8Array(M * 4), u: new Float32Array(M * 2), c: new Uint8Array(M * 4), m: new Float32Array(M * 4), i: new Uint32Array(keep.length + out.length) };
  r.p.set(d.p); r.n.set(d.n); r.u.set(d.u); r.c.set(d.c); r.m.set(d.m); r.i.set(keep);
  out.forEach((v, k) => { const o = N + k, s = from[k]; r.p.set([v[0], v[1], v[2]], o * 3); r.u.set([v[3], v[4]], o * 2); for (let e = 0; e < 4; e++) { r.n[o * 4 + e] = d.n[s * 4 + e]; r.c[o * 4 + e] = d.c[s * 4 + e]; r.m[o * 4 + e] = d.m[s * 4 + e]; } r.i[keep.length + k] = o; });
  return r;
}
