import real from './real.json';

/** De Regent: two light wings with a dark brick slab between them that rises above both. The survey gives one building one
 * facade, so the walls of the slab are told apart here: they lie in a band along the long side of the tower. */
const AT = { x: 56, z: 354, r: 24 }, ALONG = [0.943, 0.333], BAND = [-6.4, 3.95];
const row = (n: string) => real.rows.findIndex((r) => r.n === n), LIGHT = row('regent'), DARK = row('regent-dark');
/** `pos` and `nrm` are the packed corners (four numbers each), `unit` their size in metres, `x`, `z` where they are counted from */
export function regentSlab(pos: ArrayLike<number>, nrm: ArrayLike<number>, col: Uint8Array, idx: ArrayLike<number>, unit: number, x: number, z: number, is15: (corner: number) => boolean) {
  const reach = unit < 0.02 ? 200 : 1100; if (Math.abs(x - AT.x) > reach || Math.abs(z - AT.z) > reach) return;
  const up = new Map<number, number>(), top = (a: number): number => { let b = a; while (up.get(b) !== b) b = up.get(b)!; up.set(a, b); return b; };
  const mine = (i: number) => col[i * 4] === LIGHT && is15(i) && Math.abs(nrm[i * 4 + 1]) < 60 && Math.hypot(pos[i * 4] * unit + x - AT.x, pos[i * 4 + 2] * unit + z - AT.z) < AT.r;
  for (let t = 0; t < idx.length; t += 3) { const v = [idx[t], idx[t + 1], idx[t + 2]]; if (!v.every(mine)) continue; for (const i of v) if (!up.has(i)) up.set(i, i); up.set(top(v[1]), top(v[0])); up.set(top(v[2]), top(v[0])); }
  const wall = new Map<number, [number, number]>(); for (const i of up.keys()) { const k = top(i), w = wall.get(k) ?? [0, 0], dx = pos[i * 4] * unit + x - AT.x, dz = pos[i * 4 + 2] * unit + z - AT.z; w[0] += dz * ALONG[0] - dx * ALONG[1]; w[1]++; wall.set(k, w); }
  for (const i of up.keys()) { const w = wall.get(top(i))!, v = w[0] / w[1]; if (v > BAND[0] && v < BAND[1]) col[i * 4] = DARK; }
}
