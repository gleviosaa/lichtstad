// Repair on the finished ground tiles, safe to re-run: yards are guessed from the aerial photo, which leaves scattered blocks of
// parking bricks along lawns. Small ones take the concrete around them. Real parking bays (surveyed) are larger or touch a road.
import fs from 'fs'; import zlib from 'zlib'; import { HX, HZ, TILE } from './rd.mjs'; import { OUT } from './lib.mjs';
const gz = (b) => zlib.gzipSync(b, { level: 7 }), PARK = 7, CONC = 20, SOFT = new Set([20, 11, 12, 5]);
/** turns small islands of parking brick into concrete; m2 = square metres of one cell */
function heal(a, W, H, m2) {
  const seen = new Uint8Array(W * H), hit = []; let n = 0; const q = new Int32Array(W * H);
  for (let s = 0; s < W * H; s++) { if (a[s] !== PARK || seen[s]) continue; let h = 0, t = 0; q[t++] = s; seen[s] = 1; let soft = 0, conc = 0, rim = 0;
    while (h < t) { const k = q[h++], x = k % W; for (const [d, ok] of [[1, x < W - 1], [-1, x > 0], [W, k < W * (H - 1)], [-W, k >= W]]) { if (!ok) continue; const v = a[k + d]; if (v === PARK) { if (!seen[k + d]) { seen[k + d] = 1; q[t++] = k + d; } } else { rim++; if (SOFT.has(v)) soft++; if (v === CONC) conc++; } } }
    if (t * m2 < 260 && conc > 0.12 * rim && soft > 0.9 * rim) { for (let i = 0; i < t; i++) { a[q[i]] = CONC; hit.push(q[i]); } n++; } }
  return { n, hit };
}
const ids = new Uint8Array(zlib.gunzipSync(fs.readFileSync(OUT + 'ids.bin'))); const r0 = heal(ids, 2 * HX, 2 * HZ, 1); fs.writeFileSync(OUT + 'ids.bin', gz(ids)); console.log('ids:', r0.n, 'islands,', r0.hit.length, 'm2');
const R = 1024, N = R * R; let isl = 0, files = 0; const [part, of] = (process.argv[2] || '0/1').split('/').map(Number);
fs.readdirSync(OUT + 'g').forEach((f, i) => { if (i % of !== part) return; const b = new Uint8Array(zlib.gunzipSync(fs.readFileSync(OUT + 'g/' + f))); const id = b.subarray(0, N), D = b.subarray(2 * N, 3 * N); const r = heal(id, R, R, (TILE / R) ** 2); if (!r.n) return; isl += r.n; files++;
  // the kerb line around a removed island goes too
  for (const k of r.hit) { const x = k % R, z = (k / R) | 0; for (let j = Math.max(0, z - 3); j <= Math.min(R - 1, z + 3); j++) for (let e = Math.max(0, x - 3); e <= Math.min(R - 1, x + 3); e++) { const c = j * R + e; if (D[c] === 255) continue; let same = true; for (let v = Math.max(0, j - 2); v <= Math.min(R - 1, j + 2) && same; v++) for (let u = Math.max(0, e - 2); u <= Math.min(R - 1, e + 2); u++) if (id[v * R + u] !== id[c]) { same = false; break; } if (same) D[c] = 255; } }
  fs.writeFileSync(OUT + 'g/' + f, gz(b)); });
console.log('ground tiles:', files, 'changed,', isl, 'islands');
