// The bus station's way out: a ramp between walls up to the bridge over the cycle path. The ground model has a hole there, the laser scan shows
// the ramp. Fills the ground up to the scanned height and gives the street back to the buses. Run before merge.mjs (safe to re-run).
// node tools/geo/neckerspoel.mjs
import fs from 'fs'; import zlib from 'zlib'; import { ROOT } from './lib.mjs';
const C = ROOT + '.cache/geo/city-world/', gun = (f) => zlib.gunzipSync(fs.readFileSync(f)), gz = (b) => zlib.gzipSync(b, { level: 7 }), W = 4097, H = 3073, YB = 16;
const at = (x, z) => Math.round((z + 3072) / 2) * W + Math.round((x + 4096) / 2);
/** points along the middle of the street with the scanned height, half the width of the way */
const WAYS = [
  { half: 3.6, p: [[301, -264.5, 2.76], [307, -266, 2.5], [314, -268, 2.12], [322, -270.6, 1.72], [329, -272.8, 1.45], [337, -275, 1.0], [345, -277.6, 0.55], [350, -279, 0.44]] },
  { half: 4, p: [[262, -254.5, 2.18], [266, -255.6, 2.3], [270, -256.6, 2.42], [275, -257.6, 2.6], [278, -258.3, 2.7]] },
];
const b = gun(C + 'height.bin'), n = b.length / 2, G = new Int16Array(n); for (let i = 0; i < n; i++) G[i] = b[i] | (b[n + i] << 8);
for (let k = 0; k < n; k++) { const i = k % W; if (i) G[k] += G[k - 1]; else if (k) G[k] += G[k - W]; }
const base = G[at(368, -284)] / 100 - 0.25; console.log('zero of the grid', base.toFixed(2), 'YB', YB); let moved = 0;
for (const { half, p } of WAYS) for (let x = Math.min(...p.map((q) => q[0])) - 4; x <= p[p.length - 1][0] + 4; x++) for (let z = -290; z < -240; z++) {
  if ((x & 1) || (z & 1)) continue; let bd = 1e9, y = 0; for (let i = 1; i < p.length; i++) { const [ax, az, ay] = p[i - 1], dx = p[i][0] - ax, dz = p[i][1] - az, u = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz); if ((i === 1 && u < 0) || (i === p.length - 1 && u > 1)) continue; const t = Math.max(0, Math.min(1, u)), d = Math.hypot(ax + dx * t - x, az + dz * t - z); if (d < bd) { bd = d; y = ay + (p[i][2] - ay) * t; } }
  if (bd > half) continue; const k = at(x, z), v = Math.round((y + base) * 100); if (Math.abs(G[k] - v) > 2) { G[k] = v; moved++; }
}
const o = Buffer.alloc(n * 2); for (let k = 0; k < n; k++) { const i = k % W, d = i ? G[k] - G[k - 1] : k ? G[k] - G[k - W] : G[k]; o[k] = d & 255; o[n + k] = (d >> 8) & 255; } fs.writeFileSync(C + 'height.bin', gz(o));
{ const r = Buffer.from(gun(C + 'roads.bin')), nn = r.readUInt32LE(0), q = 12 + nn * 12 + 9737 * 40 + 16, v = r.readInt32LE(q); if ((v & 15) === 4) { r.writeInt32LE((v & ~15) | 2, q); fs.writeFileSync(C + 'roads.bin', gz(r)); } }
console.log('heights moved', moved, 'of', H * W);
