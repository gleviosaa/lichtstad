// Eindhoven Airport: painted lines of runway 03/21, taxiways and stands, and the lights along them, from OpenStreetMap (ODbL).
// `marks` is called by roads.mjs on the wide map; run as a program it writes src/world/airfield-data.ts.
import fs from 'fs'; import { ll, SX } from './rd.mjs';
const FILE = '.cache/geo/osm/west-places.json', W = 45;
const load = () => JSON.parse(fs.readFileSync(FILE)).elements, at = (q) => ll(q.lat, q.lon), D = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const find = (E, k) => E.filter((e) => e.tags?.aeroway === k);
/** strokes of the runway numbers on a field 3 wide and 9 high */
const NUM = { 0: [[0, 0, 3, 0], [3, 0, 3, 9], [3, 9, 0, 9], [0, 9, 0, 0]], 1: [[1.5, 0, 1.5, 9], [1.5, 9, .4, 7.6]], 2: [[3, 0, 0, 0], [0, 0, 0, 1], [0, 1, 3, 5.6], [3, 5.6, 3, 9], [3, 9, 0, 9], [0, 9, 0, 7.2]], 3: [[0, 0, 3, 0], [3, 0, 3, 9], [3, 9, 0, 9], [3, 4.7, .8, 4.7]] };
export function marks(put) {
  if (!fs.existsSync(FILE)) return 0; const E = load(); let n = 0;
  const bar = (a, b, w, k = 0) => { const L = D(a, b), m = Math.max(1, Math.ceil(L / 12)), t = Math.atan2(b[1] - a[1], b[0] - a[0]); for (let i = 0; i < m; i++) { const u = (i + .5) / m; put(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, t, L / m + (m > 1 ? .04 : 0), w, k); n++; } };
  const T = Object.fromEntries(find(E, 'threshold').map((e) => [e.tags.ref, at(e)])), A = T['03'], B = T['21'], L = D(A, B), d = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
  /** s along the runway from threshold 03, v to the right of someone landing there */ const P = (s, v) => [A[0] + d[0] * s - d[1] * v, A[1] + d[1] * s + d[0] * v];
  const ends = find(E, 'runway').filter((e) => e.tags.runway === 'displaced_threshold').map((e) => Math.max(...e.geometry.map((q) => { const p = at(q), s = (p[0] - A[0]) * d[0] + (p[1] - A[1]) * d[1]; return s < 0 ? -s : 0; }))), lead = Math.max(0, ...ends), tail = Math.max(0, ...find(E, 'runway').filter((e) => e.tags.runway).flatMap((e) => e.geometry.map((q) => { const p = at(q); return (p[0] - A[0]) * d[0] + (p[1] - A[1]) * d[1] - L; })));
  for (const v of [-W / 2 + .7, W / 2 - .7]) bar(P(-lead, v), P(L + tail, v), .9);
  for (let s = 95; s + 30 < L - 95; s += 50) bar(P(s, 0), P(s + 30, 0), .6);
  for (const [o, dir, num] of [[0, 1, '03'], [L, -1, '21']]) { const Q = (s, v) => P(o + dir * s, dir * v);
    bar(Q(0, -W / 2 + 1), Q(0, W / 2 - 1), 1.8); for (let i = 0; i < 6; i++) for (const q of [-1, 1]) { const v = q * (3 + i * 3.3); bar(Q(6, v), Q(36, v), 1.8); }
    [...num].forEach((c, i) => { for (const [x0, y0, x1, y1] of NUM[c]) { const f = (x, y) => Q(48 + y * 1.35, (i ? 1.6 : -6.6) + x * 1.7), a = f(x0, y0), b = f(x1, y1), l = D(a, b), e = .55; bar([a[0] - ((b[0] - a[0]) / l) * e, a[1] - ((b[1] - a[1]) / l) * e], [b[0] + ((b[0] - a[0]) / l) * e, b[1] + ((b[1] - a[1]) / l) * e], 1.1); } });
    for (const q of [-1, 1]) { for (const w of [0, 2.5, 5]) bar(Q(400, q * (9.2 + w)), Q(450, q * (9.2 + w)), 2.5); for (const s of [150, 300, 600, 750]) for (let k = 0; k < (s < 400 ? 3 : 1); k++) bar(Q(s, q * (9.6 + k * 3.2)), Q(s + 22.5, q * (9.6 + k * 3.2)), 1.8); }
    /* arrows on the stretch before the threshold */ const pre = dir > 0 ? lead : tail; for (let s = 25; s < pre - 20; s += 45) { bar(Q(-s - 20, 0), Q(-s, 0), .6); for (const q of [-1, 1]) bar(Q(-s, 0), Q(-s - 9, q * 3.2), .6); } }
  const ways = find(E, 'taxiway'); for (const e of ways) { const g = e.geometry.map(at); for (let i = 1; i < g.length; i++) bar(g[i - 1], g[i], .2, 7); }
  for (const h of find(E, 'holding_position')) { const p = at(h); let best = null, bd = 9; for (const e of ways) { const g = e.geometry.map(at); for (let i = 1; i < g.length; i++) { const l = D(g[i - 1], g[i]) || 1, u = Math.max(0, Math.min(1, ((p[0] - g[i - 1][0]) * (g[i][0] - g[i - 1][0]) + (p[1] - g[i - 1][1]) * (g[i][1] - g[i - 1][1])) / l / l)), q = D(p, [g[i - 1][0] + (g[i][0] - g[i - 1][0]) * u, g[i - 1][1] + (g[i][1] - g[i - 1][1]) * u]); if (q < bd) { bd = q; best = [(g[i][0] - g[i - 1][0]) / l, (g[i][1] - g[i - 1][1]) / l]; } } } if (!best) continue;
    const near = (p[0] + best[0] * 5 - A[0]) * -d[1] + (p[1] + best[1] * 5 - A[1]) * d[0], v0 = (p[0] - A[0]) * -d[1] + (p[1] - A[1]) * d[0], s = Math.abs(near) < Math.abs(v0) ? 1 : -1; const H = (a, b) => [p[0] + best[0] * a * s - best[1] * b, p[1] + best[1] * a * s + best[0] * b];
    for (const a of [-.9, -.3]) bar(H(a, -11), H(a, 11), .3, 7); for (const a of [.3, .9]) for (let b = -11; b < 11; b += 1.8) bar(H(a, b), H(a, b + .9), .3, 7); }
  for (const s of stands(E)) { const [x, z, t] = s, c = Math.cos(t), q = Math.sin(t); bar([x - c * 26, z - q * 26], [x + c * 17, z + q * 17], .2, 7); bar([x + c * 17 - q * 2, z + q * 17 + c * 2], [x + c * 17 + q * 2, z + q * 17 - c * 2], .3, 7); }
  return n;
}
/** middle of every airliner stand and the way the nose points: towards the terminal, turned a little */
function stands(E) { return find(E, 'parking_position').filter((e) => /^S\d/.test(e.tags.ref || '') && e.geometry).map((e) => { const g = e.geometry.map(at).slice(0, 4); return [g.reduce((s, p) => s + p[0], 0) / 4, g.reduce((s, p) => s + p[1], 0) / 4, Math.atan2(.572, .82) - .38, e.tags.ref]; }); }
if (process.argv[1]?.endsWith('airfield.mjs')) {
  const E = load(), k = ['txe', 'rwe', 'als', 'rwt', 'papi'], L = []; for (const e of find(E, 'navigationaid')) { const i = k.indexOf(e.tags.navigationaid); if (i < 0) continue; const p = at(e.geometry ? e.geometry[0] : e); L.push(Math.round((p[0] - SX) * 10), Math.round(p[1] * 10), i); }
  const T = Object.fromEntries(find(E, 'threshold').map((e) => [e.tags.ref, at(e).map((v) => +v.toFixed(1))])), w = at(find(E, 'windsock')[0]);
  fs.writeFileSync('src/world/airfield-data.ts', `// Generated by tools/geo/airfield.mjs from OpenStreetMap (c) OpenStreetMap contributors, ODbL 1.0. Do not edit.\n/** both thresholds of the runway */\nexport const RUNWAY = ${JSON.stringify(T)};\n/** stands: x, z, heading of the nose from +x towards +z, name */\nexport const STANDS: [number, number, number, string][] = ${JSON.stringify(stands(E).map((s) => [+s[0].toFixed(1), +s[1].toFixed(1), +s[2].toFixed(3), s[3]]))};\nexport const WINDSOCK = ${JSON.stringify(w.map((v) => +v.toFixed(1)))};\n/** lights: x and z in decimetres, kind (0 taxiway edge, 1 runway edge, 2 approach, 3 threshold, 4 glide slope) */\nexport const LIGHTS: number[] = ${JSON.stringify(L)};\n`); console.log('lights', L.length / 3, 'stands', stands(E).length);
}
