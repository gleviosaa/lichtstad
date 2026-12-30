// Retaining walls that the survey map gives as a line (type 5): the ground model turns the step into jagged slopes in front of and behind the
// wall. ledge.mjs does this for walls with an outline (type 1). Here the line becomes such an outline at the height of the bank, the paving in
// front stays level up to the wall, and holes of a few metres in the edge of the bank are filled. Run after abut.mjs; safe to re-run.
// node tools/geo/banks.mjs [--dry]
import fs from 'fs'; import zlib from 'zlib'; import { OUT } from './lib.mjs'; import { HX, HZ } from './rd.mjs';
const X0 = 8192, WX = 12288, WZ = 2 * HZ /* the ground: city and airport strip together */, GW = WX / 2 + 1, GH = WZ / 2 + 1, N = GW * GH, dry = process.argv.includes('--dry'); const gun = (f) => zlib.gunzipSync(fs.readFileSync(OUT + f));
const b = gun('height.bin'), h = new Int16Array(N); for (let i = 0; i < N; i++) h[i] = b[i] | (b[N + i] << 8); for (let k = 0; k < N; k++) { const i = k % GW; if (i) h[k] += h[k - 1]; else if (k) h[k] += h[k - GW]; }
const ids = gun('ids.bin'), old = h.slice(), id = (x, z) => ids[Math.floor(z + WZ / 2) * WX + Math.floor(x + X0)];
const hard = (x, z) => { const v = id(x, z); return v > 0 && v < 8; };
const hm = (x, z) => { const u = Math.max(0, Math.min(GW - 1.001, (x + X0) / 2)), v = Math.max(0, Math.min(GH - 1.001, (z + WZ / 2) / 2)), i = u | 0, j = v | 0, p = u - i, q = v - j, k = j * GW + i; return (old[k] * (1 - p) + old[k + 1] * p) * (1 - q) + (old[k + GW] * (1 - p) + old[k + GW + 1] * p) * q; };
const mid = (a) => a.sort((x, y) => x - y)[a.length >> 1], quart = (a, p) => a.sort((x, y) => x - y)[Math.floor((a.length - 1) * p)];
const front = new Map(), back = new Map(); let runs = 0, metres = 0; const at = [];
for (const f of fs.readdirSync(OUT + 'o')) {
  const [tx, tz] = f.replace('.bin', '').split('_').map(Number), ox = tx * 256 - HX + 128, oz = tz * 256 - WZ / 2 + 128, B = gun('o/' + f), ni = B.readUInt32LE(0), np = B.readUInt32LE(4), o = 16 + ni * 12, rest = o + ((np * 2 + 3) & ~3), out = []; let hit = 0;
  for (let k = 0; k < np;) {
    const e = k + 4 + B.readInt16LE(o + k * 2 + 4) * 3, raw = []; for (let i = k; i < e; i++) raw.push(B.readInt16LE(o + i * 2)); k = e; if (raw[0] !== 5 || raw[1]) { out.push(...raw); continue; }
    const P = []; for (let i = 4; i < raw.length; i += 3) P.push([raw[i] / 100 + ox, raw[i + 2] / 100 + oz]);
    // one sample every metre: height in front and behind on either side
    const Q = []; for (let i = 0; i < P.length - 1; i++) { const [a, c] = [P[i], P[i + 1]], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 0.05) continue; const nx = (c[1] - a[1]) / L, nz = -(c[0] - a[0]) / L; for (let s = 0; s < L; s++) Q.push({ x: a[0] + ((c[0] - a[0]) * s) / L, z: a[1] + ((c[1] - a[1]) * s) / L, nx, nz }); if (i === P.length - 2) Q.push({ x: c[0], z: c[1], nx, nz }); }
    if (Q.length < 5) { out.push(...raw); continue; }
    let best = null; for (const g of [1, -1]) {
      const F = Q.map((q) => Math.min(...[2.6, 3.6, 4.6].map((d) => hm(q.x + q.nx * g * d, q.z + q.nz * g * d)))), T = Q.map((q) => mid([3.4, 4.6, 6].map((d) => hm(q.x - q.nx * g * d, q.z - q.nz * g * d)))), level = Q.map((q) => hard(q.x + q.nx * g * 2.6, q.z + q.nz * g * 2.6) && hard(q.x + q.nx * g * 4, q.z + q.nz * g * 4) && !hard(q.x - q.nx * g * 3, q.z - q.nz * g * 3));
      const near = (A, i, p) => quart(A.slice(Math.max(0, i - 9), i + 10), p), t = Q.map((_, i) => near(T, i, 0.6)), y = Q.map((_, i) => near(F, i, 0.35)), ok = Q.map((_, i) => level[i] && t[i] - y[i] > 150 && t[i] - y[i] < 800);
      const n = ok.filter(Boolean).length; if (!best || n > best.n) best = { g, t, y, ok, n };
    }
    if (best.n < 5) { out.push(...raw); continue; }
    // the parts that hold back the ground; short gaps between them belong to it
    const { g, t, y, ok } = best; let i = 0; const piece = (a, c) => { if (c - a < 1) return; const pts = Q.slice(a, c + 1).filter((_, j, A) => j % 6 === 0 || j === A.length - 1 || Math.abs(A[j].nx - A[j - 1].nx) + Math.abs(A[j].nz - A[j - 1].nz) > 0.02), v = (q, s, Y) => out.push(Math.round((q.x + q.nx * s - ox) * 100), Math.round(Y), Math.round((q.z + q.nz * s - oz) * 100)); return { pts, v }; };
    const runsOf = []; for (let j = 0; j < Q.length; j++) if (ok[j]) { const l = runsOf.at(-1); if (l && j - l[1] < 8) l[1] = j; else runsOf.push([j, j]); }
    const R = runsOf.filter(([a, c]) => c - a >= 4); if (!R.length) { out.push(...raw); continue; }
    for (const [a, c] of [...R, [Q.length - 1, Q.length - 1]]) {
      const p0 = piece(i, a); if (p0) { out.push(5, 0, p0.pts.length, raw[3]); for (const q of p0.pts) p0.v(q, 0, hm(q.x, q.z)); } i = c; if (c === a) continue;
      const p = piece(a, c); runs++; hit++; metres += c - a; if (c - a > 25) at.push([Math.round(Q[a].x), Math.round(Q[a].z), c - a].join(' ')); const ix = (q) => Q.indexOf(q);
      out.push(1, 1, p.pts.length * 2, 100); for (const q of p.pts) p.v(q, 0.15, t[ix(q)] - 75); for (const q of p.pts.slice().reverse()) p.v(q, -0.15, t[ix(q)] - 75);
      for (let j = a; j <= c; j++) { const q = Q[j], ci = Math.round((q.x + X0) / 2), cj = Math.round((q.z + WZ / 2) / 2); for (let e = -5; e <= 5; e++) for (let w = -5; w <= 5; w++) { const X = (ci + w) * 2 - X0, Z = (cj + e) * 2 - WZ / 2, d = (X - q.x) * q.nx * g + (Z - q.z) * q.nz * g, l = Math.abs(-(X - q.x) * q.nz + (Z - q.z) * q.nx), key = (cj + e) * GW + ci + w; if (l > 1.05) continue; if (d > -2.05 && d < 8.5) { if (d < 2.2 || (hard(X, Z) && (d < 4.2 || (old[key] - y[j] > 60 && old[key] - y[j] < 500 && hm(q.x + q.nx * g * 10, q.z + q.nz * g * 10) - y[j] < 60)))) /* further out only cones that stand on level paving */ front.set(key, Math.min(front.get(key) ?? 1e9, Math.round(y[j]) + 3)); } else if (d <= -2.05 && d > -6.2) back.set(key, Math.max(back.get(key) ?? -1e9, Math.round(t[j] - 15))); } }
    }
  }
  if (!hit || dry) continue; const head = Buffer.from(B.subarray(0, o)); head.writeUInt32LE(out.length, 4); const body = Buffer.alloc((out.length * 2 + 3) & ~3); out.forEach((v, i) => body.writeInt16LE(v, i * 2)); fs.writeFileSync(OUT + 'o/' + f, zlib.gzipSync(Buffer.concat([head, body, B.subarray(rest)]), { level: 9 }));
}
let down = 0, up = 0; for (const [k, v] of front) if (h[k] - v > 25) { h[k] = v; down++; } for (const [k, v] of back) if (!front.has(k) && v - h[k] > 40) { h[k] = v; up++; }
console.log(runs, 'walls', metres, 'm; ground lowered', down, 'raised', up); console.log(at.join(' | '));
if (!dry) { const B = Buffer.alloc(N * 2); for (let k = 0; k < N; k++) { const i = k % GW, d = i ? h[k] - h[k - 1] : k ? h[k] - h[k - GW] : h[k]; B[k] = d & 255; B[N + k] = (d >> 8) & 255; } fs.writeFileSync(OUT + 'height.bin', zlib.gzipSync(B, { level: 7 })); }
