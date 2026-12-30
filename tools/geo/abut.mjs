// Abutments: the survey map draws the walls that carry a bridge as plain walls. objects.mjs gives every wall a usual height, so these came up
// through the deck, into the road. This finds walls that stand below a deck for the most part and caps them under it.
// Changes public/world/o in place, after decks.mjs and lids.mjs; safe to re-run.
// node tools/geo/abut.mjs [--dry]
import fs from 'fs'; import zlib from 'zlib';
import { CACHE, OUT, GW, GH } from './lib.mjs'; import { HX, HZ, TILE } from './rd.mjs';
const NONE = -32768, WX0 = 8192, WGW = 6145, dry = process.argv.includes('--dry');
const rd = (f) => { const b = fs.readFileSync(CACHE + f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const D = new Int16Array(rd('deck2.raw')), H = new Float32Array(GW * GH);
{ const b = zlib.gunzipSync(fs.readFileSync(OUT + 'height.bin')), n = b.length / 2, h = new Int16Array(n); for (let i = 0; i < n; i++) h[i] = b[i] | (b[n + i] << 8); for (let k = 0; k < n; k++) { const i = k % WGW; if (i) h[k] += h[k - 1]; else if (k) h[k] += h[k - WGW]; } for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) H[j * GW + i] = h[j * WGW + i + (WX0 - HX) / 2] / 100; }
const cell = (x, z) => Math.round((z + HZ) / 2) * GW + Math.round((x + HX) / 2);
const RIM = Array.from({ length: 8 }, (_, i) => [Math.cos(i * 0.7854), Math.sin(i * 0.7854)]);
let moved = 0; const at = [];
for (const f of fs.readdirSync(OUT + 'o')) {
  const [tx, tz] = f.replace('.bin', '').split('_').map(Number), ox = (tx + 0.5) * TILE - HX, oz = (tz + 0.5) * TILE - HZ, b = zlib.gunzipSync(fs.readFileSync(OUT + 'o/' + f)), ni = b.readUInt32LE(0), np = b.readUInt32LE(4), o = 16 + ni * 12; let hit = 0;
  for (let k = 0; k < np;) {
    const t = b.readInt16LE(o + k * 2), n = b.readInt16LE(o + k * 2 + 4), h = o + k * 2 + 6, p0 = k + 4; k = p0 + n * 3; if (t !== 1) continue;
    const P = Array.from({ length: n }, (_, i) => [0, 1, 2].map((e) => b.readInt16LE(o + (p0 + i * 3 + e) * 2) / 100)), Q = []; let ok = 0;
    P.forEach((p, i) => { const q = P[(i + 1) % n], L = Math.hypot(q[0] - p[0], q[2] - p[2]), m = Math.max(1, Math.ceil(L)); for (let e = 0; e < m; e++) Q.push([p[0] + ((q[0] - p[0]) * e) / m + ox, p[1] + ((q[1] - p[1]) * e) / m, p[2] + ((q[2] - p[2]) * e) / m + oz]); });
    let room = 1e9; for (const [x, y, z] of Q) { const c = cell(x, z); if (Math.abs(x) > HX - 8 || Math.abs(z) > HZ - 8 || !RIM.every(([i, j]) => D[cell(x + i * 2.2, z + j * 2.2)] !== NONE)) continue; const d = D[c] / 100; if (y > d - 0.5) continue; ok++; /* the game sets a wall on the ground of today */ const g = H[c], foot = y - g < 0.5 && g - y < 4 ? g : y; room = Math.min(room, d - 0.5 - foot); }
    const was = b.readInt16LE(h) / 100, now = Math.max(-0.6, room); if (ok < Q.length * 0.6 || now >= was - 0.01) continue; moved++; hit++; at.push([Math.round(Q[0][0]), Math.round(Q[0][2])].join(' ')); b.writeInt16LE(Math.round(now * 100), h);
  }
  if (hit && !dry) fs.writeFileSync(OUT + 'o/' + f, zlib.gzipSync(b, { level: 9 }));
}
console.log(moved, 'walls capped below a deck', at.join(' | '));
