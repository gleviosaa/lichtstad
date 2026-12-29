import * as THREE from 'three';
/** fewer triangles over the same corners, for shadows: all corners in one little cube of `cell` metres become the one nearest its middle. `part` keeps things apart that must not melt together. */
export function thin(g: THREE.BufferGeometry, cell: number, part?: string, from = 0, to = Infinity): number[] {
  const P = g.attributes.position.array, I = g.index!.array, A = part ? g.attributes[part] : null, n = P.length / 3, best = new Map<string, number>(), dist = new Float32Array(n), key: string[] = new Array(n);
  for (let i = 0; i < n; i++) { let d = 0, k = A ? A.getX(i) + ':' : ''; for (let j = 0; j < 3; j++) { const v = P[i * 3 + j] / cell, f = Math.floor(v); d += (v - f - 0.5) ** 2; k += f + ','; } key[i] = k; dist[i] = d; const b = best.get(k); if (b === undefined || d < dist[b]) best.set(k, i); }
  const out: number[] = [], seen = new Set<string>(); for (let t = from; t < Math.min(to, I.length); t += 3) { const a = best.get(key[I[t]])!, b = best.get(key[I[t + 1]])!, c = best.get(key[I[t + 2]])!; if (a === b || b === c || a === c) continue; const q = a < b ? (a < c ? [a, b, c] : [c, a, b]) : b < c ? [b, c, a] : [c, a, b], s = q.join(); if (seen.has(s)) continue; seen.add(s); out.push(a, b, c); }
  return out;
}
/** the same corners with another list of triangles */
export const relist = (g: THREE.BufferGeometry, ix: number[]) => { const o = new THREE.BufferGeometry(); for (const k of Object.keys(g.attributes)) o.setAttribute(k, g.attributes[k]); o.setIndex(ix); return o; };
