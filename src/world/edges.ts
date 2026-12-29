import { HX, HZ, TILE } from '../render/globals';
import { JUNC } from './street-data';

// Repairs the border distances of one ground tile (1024 x 1024 cells of 25 cm; id, direction, distance in 2.5 mm, spare).
// The tool that wrote the tiles replaced every distance above 19 cm in a border cell by a fixed 12.5 cm, which cut a notch
// into the kerb every few cells. The survey line is straight, so the true value lies halfway between opposite neighbours.
// Borders that come from the aerial photo have no line at all: they get one from the smoothed outline.
const W = 1024, BAD = 50;
export function repairEdges(o: Uint8Array, tx: number, tz: number) {
  const id = (k: number) => o[k * 4], N = W * W; const todo: number[] = []; const st = new Uint8Array(N); // 1 = unknown, 2 = smoothed
  for (let j = 0, k = 0; j < W; j++) for (let i = 0; i < W; i++, k++) { if (o[k * 4 + 2] !== BAD) continue; const v = o[k * 4]; if ((i > 0 && id(k - 1) !== v) || (i < W - 1 && id(k + 1) !== v) || (j > 0 && id(k - W) !== v) || (j < W - 1 && id(k + W) !== v)) { todo.push(k); st[k] = 1; } }
  const s = (k: number, v: number) => (id(k) === v ? o[k * 4 + 2] : -o[k * 4 + 2]), ok = (k: number) => st[k] !== 1 && o[k * 4 + 2] < 255; const D = [1, W, W + 1, W - 1]; let left = todo;
  for (let pass = 0; pass < 3 && left.length; pass++) { const next: number[] = [], val: number[] = [], who: number[] = [];
    for (const k of left) { const i = k % W, j = (k / W) | 0, v = id(k); let q = 0, n = 0; if (i > 1 && j > 1 && i < W - 2 && j < W - 2) for (const d of D) if (ok(k - d) && ok(k + d)) { q += (s(k - d, v) + s(k + d, v)) / 2; n++; } if (!n) for (const d of [1, -1, W, -W]) { const a = k + d, b = k + 2 * d; if ((d === 1 && i > W - 3) || (d === -1 && i < 2) || b < 0 || b >= N) continue; if (ok(a) && ok(b)) { q += 2 * s(a, v) - s(b, v); n++; } } if (n) { who.push(k); val.push(q / n); } else next.push(k); }
    who.forEach((k, i) => { st[k] = 0; if (val[i] > 66) o[k * 4 + 2] = Math.min(125, Math.round(val[i])); }); if (next.length === left.length) break; left = next; }
  // no line: share of the same material in 1.75 m around the cell, which is linear across a straight border
  const out: number[] = [], dv: number[] = []; for (const k of left) { const i = k % W, j = (k / W) | 0; for (let b = Math.max(0, j - 2); b <= Math.min(W - 1, j + 2); b++) for (let a = Math.max(0, i - 2); a <= Math.min(W - 1, i + 2); a++) { const c = b * W + a; if (st[c] === 2 || (st[c] !== 1 && o[c * 4 + 2] < 255)) continue; st[c] = 2; const v = id(c); let n = 0, m = 0; for (let y = Math.max(0, b - 3); y <= Math.min(W - 1, b + 3); y++) for (let x = Math.max(0, a - 3); x <= Math.min(W - 1, a + 3); x++) { m++; if (id(y * W + x) === v) n++; } out.push(c); dv.push(Math.max(6, Math.min(255, (n / m - 0.5) * 700))); } } out.forEach((c, i) => { o[c * 4 + 2] = dv[i]; });
  // the spare byte tells where the kerb is lowered: where people cross, just before a corner
  for (let k = 0; k < N; k++) o[k * 4 + 3] = 0; const x0 = tx * TILE - HX, z0 = tz * TILE - HZ;
  for (let q = 0; q < JUNC.length; q += 6) { const jx = JUNC[q] - x0, jz = JUNC[q + 1] - z0; if (jx < -18 || jz < -18 || jx > TILE + 18 || jz > TILE + 18) continue; for (const e of [3, 5]) for (const f of [1, -1]) { const c = Math.cos(JUNC[q + e] / 100) * f, t = Math.sin(JUNC[q + e] / 100) * f; for (let u = 4.6; u < 9.4; u += 0.2) { const h = Math.min(1, (2.4 - Math.abs(u - 7)) / 0.9) * 255; for (let w = -11; w < 11; w += 0.2) { const a = Math.floor((jx + c * u - t * w) * 4), b = Math.floor((jz + t * u + c * w) * 4); if (a < 0 || b < 0 || a >= W || b >= W) continue; const k = (b * W + a) * 4 + 3; if (o[k] < h) o[k] = h; } } } }
  return { fixed: todo.length, smooth: out.length };
}
