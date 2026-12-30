// Where paving meets water the ground model has only a 2 m grid, so the edge came out as jagged rock. This finds those edges on the
// 1 m map of ground kinds, smooths them and writes the line of a quay wall, plus the grid points of the ground that have to sink
// behind it. The game lays a slab over them (src/world/quays.ts).
// node tools/geo/quays.mjs <project>
import fs from 'fs'; import zlib from 'zlib';
const P = process.argv[2] || '.', W = 12288, H = 6144, HX = 8192, HZ = 3072, GW = W / 2 + 1, GH = H / 2 + 1, YB = 16, NOW = -32768;
const gun = (f) => zlib.gunzipSync(fs.readFileSync(`${P}/public/world/${f}`));
const ids = gun('ids.bin'), b = gun('height.bin'), N = GW * GH, h = new Int16Array(N);
if (ids.length !== W * H || b.length !== N * 2) throw Error(`unexpected map size ${ids.length} ${b.length}`);
for (let i = 0; i < N; i++) h[i] = b[i] | (b[N + i] << 8);
for (let k = 0; k < N; k++) { const i = k % GW; if (i) h[k] += h[k - 1]; else if (k) h[k] += h[k - GW]; }
const WATER = 18, HARD = new Set([1, 2, 3, 4, 5, 6, 7, 20]), OUT = 0.4, IN = 3.9;
const id = (x, z) => ids[Math.max(0, Math.min(H - 1, Math.floor(z + HZ))) * W + Math.max(0, Math.min(W - 1, Math.floor(x + HX)))];
const at = (x, z) => { const u = Math.max(0, Math.min(GW - 1.001, (x + HX) / 2)), v = Math.max(0, Math.min(GH - 1.001, (z + HZ) / 2)), i = u | 0, j = v | 0, a = u - i, c = v - j, k = j * GW + i; return ((h[k] * (1 - a) + h[k + 1] * a) * (1 - c) + (h[k + GW] * (1 - a) + h[k + GW + 1] * a) * c) / 100 - YB; };
// share of water around the middle of a cell
const F = new Map(), T = [1, 2, 3, 2, 1];
const f = (i, j) => { const k = j * W + i; let v = F.get(k); if (v === undefined) { v = 0; for (let q = -2; q < 3; q++) for (let p = -2; p < 3; p++) if (ids[(j + q) * W + i + p] === WATER) v += T[p + 2] * T[q + 2]; F.set(k, (v = v / 81 - 0.4999)); } return v; };
const near = new Set();
for (let j = 8; j < H - 8; j++) for (let i = 8; i < W - 8; i++) { const k = j * W + i; if (ids[k] === WATER && (HARD.has(ids[k + 1]) || HARD.has(ids[k - 1]) || HARD.has(ids[k + W]) || HARD.has(ids[k - W]))) for (let q = -3; q < 3; q++) for (let p = -3; p < 3; p++) near.add(k + q * W + p); }
// the line between water and land through every square of four cells, water on its left
const next = new Map(), pt = new Map(), prev = new Set();
for (const k of near) {
  const i = k % W, j = (k - i) / W, v = [f(i, j), f(i + 1, j), f(i + 1, j + 1), f(i, j + 1)], C = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], cut = [];
  for (let e = 0; e < 4; e++) { const a = v[e], c = v[(e + 1) % 4]; if (a > 0 === c > 0) continue; const u = a / (a - c), A = C[e], D = C[(e + 1) % 4], key = [[2 * i + 1, 2 * j], [2 * i + 2, 2 * j + 1], [2 * i + 1, 2 * j + 2], [2 * i, 2 * j + 1]][e].join(); pt.set(key, [A[0] + (D[0] - A[0]) * u + 0.5 - HX, A[1] + (D[1] - A[1]) * u + 0.5 - HZ]); cut.push([key, a > 0]); }
  for (let e = 0; e + 1 < cut.length; e += 2) { const [a, c] = cut[e][1] ? [cut[e], cut[e + 1]] : [cut[e + 1], cut[e]]; next.set(a[0], c[0]); prev.add(c[0]); }
}
// roads keep the ground they have: their edges at the water are bridges and culverts
const road = (p, nx, nz) => { for (const d of [0.6, 1.6, 2.6, 3.6, 4.6, 5.6]) if (id(p[0] + nx * d, p[1] + nz * d) === 1) return true; return false; };
const chains = [], seen = new Set(), walk = (s) => { const L = []; let c = s; while (c !== undefined && !seen.has(c)) { seen.add(c); L.push(pt.get(c)); c = next.get(c); } if (c === s) L.push(pt.get(s)); if (L.length > 4) chains.push(L); };
for (const k of next.keys()) if (!prev.has(k)) walk(k); for (const k of next.keys()) if (!seen.has(k)) walk(k);
// Yards along the canal with bays of sand and gravel: the scan has them as towers of paving. They become heaps: as steep as loose
// gravel lies, no higher than 3.2 m, and in the first yard drawn as gravel. [x0, z0, x1, z1] of each yard, inside the open ground around it.
const YARDS = [[-2322, 722, -2222, 758], [-1972, 696, -1880, 802]], piles = [], low = new Map();
for (const [x0, z0, x1, z1] of YARDS) {
  const a0 = (x0 + HX) / 2, a1 = (x1 + HX) / 2, c0 = (z0 + HZ) / 2, c1 = (z1 + HZ) / 2, all = []; for (let c = c0; c <= c1; c++) for (let a = a0; a <= a1; a++) if (id(a * 2 - HX, c * 2 - HZ) !== WATER) all.push(h[c * GW + a]); all.sort((p, q) => p - q); const base = all[Math.floor(all.length * 0.12)], cap = new Map();
  for (let c = c0; c <= c1; c++) for (let a = a0; a <= a1; a++) cap.set(c * GW + a, Math.min(h[c * GW + a], base + 320)); for (let it = 0; it < 60; it++) for (const [k, v] of cap) { let m = v; for (const [d, w] of [[1, 110], [-1, 110], [GW, 110], [-GW, 110], [GW + 1, 155], [GW - 1, 155], [1 - GW, 155], [-GW - 1, 155]]) { const q = cap.get(k + d) ?? h[k + d]; if (q >= base - 60) m = Math.min(m, q + w); } cap.set(k, m); }
  for (const [k, v] of cap) { if (v < h[k] - 5) { low.set(k, v); h[k] = v; } if (v > base + 60) { const a = (k % GW) * 2, c = Math.floor(k / GW) * 2; for (const [p, q] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) if (x0 < -2000 && HARD.has(ids[(c + q) * W + a + p])) piles.push((c + q) * W + a + p); } }
}
const runs = []; let total = 0;
for (let L of chains) {
  const loop = L[0] === L[L.length - 1], n = L.length; for (let s = 0; s < 4; s++) L = L.map((p, i) => { if (!loop && (!i || i === n - 1)) return p; const a = L[i ? i - 1 : n - 2], c = L[i < n - 1 ? i + 1 : 1]; return [p[0] / 2 + (a[0] + c[0]) / 4, p[1] / 2 + (a[1] + c[1]) / 4]; });
  const V = L.map((p, i) => { const a = L[Math.max(0, i - 2)], c = L[Math.min(n - 1, i + 2)], tx = c[0] - a[0], tz = c[1] - a[1], l = Math.hypot(tx, tz) || 1; let nx = -tz / l, nz = tx / l; const g = id(p[0] + nx * 1.5, p[1] + nz * 1.5) === WATER && id(p[0] - nx * 1.5, p[1] - nz * 1.5) !== WATER; if (g) { nx = -nx; nz = -nz; }
    const top = at(p[0] + nx * IN, p[1] + nz * IN), deep = Math.min(at(p[0] - nx * 2, p[1] - nz * 2), at(p[0] - nx * 3, p[1] - nz * 3)), back = at(p[0] + nx * (IN + 1.2), p[1] + nz * (IN + 1.2)), kd = id(p[0] + nx * 2.2, p[1] + nz * 2.2);
    return { x: p[0], z: p[1], nx, nz, top, deep, kd, ok: HARD.has(kd) && !road(p, nx, nz) && top - deep > 0.7 && top - deep < 6 && Math.abs(back - top) < 0.6 }; });
  for (let i = 1; i < V.length - 1; i++) if (!V[i].ok && V[i - 1].ok && V[i + 1].ok && V[i].top - V[i].deep > 0.5) V[i].ok = true;
  for (let i = 0; i < V.length; ) {
    if (!V[i].ok) { i++; continue; } let e = i; while (e < V.length && V[e].ok) e++; const R = V.slice(i, e); i = e; let len = 0; for (let q = 1; q < R.length; q++) len += Math.hypot(R[q].x - R[q - 1].x, R[q].z - R[q - 1].z); if (len < 5 || Math.hypot(R[0].x + 5684, R[0].z + 1760) < 160 || R.some((v) => Math.hypot(v.x + 3951, v.z - 1497) < 12)) continue; total += len;
    R.forEach((v, q) => { let s = 0, w = 0; for (let d = -3; d <= 3; d++) { const o = R[q + d]; if (o) { s += o.top; w++; } } v.y = s / w; });
    R.forEach((v, q) => { if (q < 1 || q > R.length - 2) return; for (let a = Math.round((v.x + HX) / 2) - 1; a <= Math.round((v.x + HX) / 2) + 1; a++) for (let c = Math.round((v.z + HZ) / 2) - 1; c <= Math.round((v.z + HZ) / 2) + 1; c++) { const dx = a * 2 - HX - v.x, dz = c * 2 - HZ - v.z, d = dx * v.nx + dz * v.nz, t = Math.abs(dx * v.nz - dz * v.nx); if (d > -1.5 && d < 1.5 && t < 0.8) { const k = c * GW + a, y = Math.round((v.deep + YB) * 100); if (y < h[k] - 5) low.set(k, Math.min(low.get(k) ?? 1e9, y)); } } });
    // fewer points on straight parts
    const keep = [0]; for (let a = 0, q = 1; q < R.length; q++) { const c = R[Math.min(q + 1, R.length - 1)], l = Math.hypot(c.x - R[a].x, c.z - R[a].z) || 1; let bad = q === R.length - 1 || l > 7; for (let s = a + 1; s <= q && !bad; s++) bad = Math.abs((R[s].x - R[a].x) * (c.z - R[a].z) - (R[s].z - R[a].z) * (c.x - R[a].x)) / l > 0.07 || Math.abs(R[s].y - R[a].y) > 0.12; if (bad) { keep.push(q); a = q; } }
    const kinds = {}; for (const v of R) kinds[v.kd] = (kinds[v.kd] || 0) + 1; runs.push({ k: +Object.entries(kinds).sort((a, c) => c[1] - a[1])[0][0], p: keep.flatMap((q) => { const v = R[q]; return [v.x - v.nx * OUT, v.z - v.nz * OUT, v.nx, v.nz, v.deep - 0.4, v.y].map((s) => +s.toFixed(2)); }) });
  }
}
// Houses and museums that stand in the water: under their edge the ground stays as deep as the water beside it
let feet = 0; for (let c = 4; c < GH - 4; c++) for (let a = 4; a < GW - 4; a++) {
  let wet = false, house = false, land = false; for (let q = -3; q < 3 && !land; q++) for (let p = -3; p < 3; p++) { const v = ids[(c * 2 + q) * W + a * 2 + p]; if (v === WATER) wet = true; else if (v === 19) house = true; else { land = true; break; } }
  if (land || !wet || !house) continue; const k = c * GW + a; let m = low.get(k) ?? h[k]; for (let q = -2; q < 3; q++) for (let p = -2; p < 3; p++) if (ids[(c + q) * 2 * W + (a + p) * 2] === WATER) m = Math.min(m, h[k + q * GW + p]); if (m < (low.get(k) ?? h[k]) - 5) { low.set(k, m); feet++; }
}
console.log('under houses in the water', feet);
fs.writeFileSync(`${P}/public/world/quays.json`, JSON.stringify({ low: [...low].flat(), piles, runs }));
console.log('quays', runs.length, Math.round(total), 'm, ground points', low.size, 'gravel', piles.length, 'corners',  runs.reduce((a, r) => a + r.p.length / 6, 0));
