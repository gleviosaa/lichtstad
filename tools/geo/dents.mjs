// Dents and bumps of one or two grid points in the middle of a roadway, found by driving every lane (tools/check-roads.mjs prints the place and
// the height the traffic keeps). The points within reach go to that height, unless they belong to a wall or a street on another level.
// Run after banks.mjs and before lids.mjs; safe to re-run. node tools/geo/dents.mjs
import fs from 'fs'; import zlib from 'zlib'; import { OUT } from './lib.mjs';
const AT = [[277.9, -259.2, 1.55], [280.5, -300.9, 1.34]]; // x, z, height of the traffic
const GW = 6145, b = zlib.gunzipSync(fs.readFileSync(OUT + 'height.bin')), N = b.length / 2, h = new Int16Array(N);
for (let i = 0; i < N; i++) h[i] = b[i] | (b[N + i] << 8); for (let k = 0; k < N; k++) { const i = k % GW; if (i) h[k] += h[k - 1]; else if (k) h[k] += h[k - GW]; }
const ids = zlib.gunzipSync(fs.readFileSync(OUT + 'ids.bin')); let n = 0;
for (const [x, z, y] of AT) for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const X = Math.round(x / 2) * 2 + i * 2, Z = Math.round(z / 2) * 2 + j * 2, d = Math.hypot(X - x, Z - z); if (d > 5.5 || Math.abs(Z) > 3070) continue; const v = ids[(Z + 3072) * 12288 + X + 8192]; if (!(v > 0 && v < 8)) continue; const k = ((Z + 3072) / 2) * GW + (X + 8192) / 2, t = Math.round((y + 16) * 100), e = h[k] - t; if (Math.abs(e) > 215 || Math.abs(e) < 15) continue; h[k] = Math.round(t + e * Math.max(0, (d - 3) / 2.5) * 0.6); n++; }
console.log(n, 'points');
const B = Buffer.alloc(N * 2); for (let k = 0; k < N; k++) { const i = k % GW, d = i ? h[k] - h[k - 1] : k ? h[k] - h[k - GW] : h[k]; B[k] = d & 255; B[N + k] = (d >> 8) & 255; } fs.writeFileSync(OUT + 'height.bin', zlib.gzipSync(B, { level: 7 }));
