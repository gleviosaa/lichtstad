// Bus lines of Eindhoven and Veldhoven on the street graph (OpenStreetMap route relations, ODbL): for every line and direction the streets it
// follows, the stops it calls at, and where it enters or leaves the map. Needs .cache/geo/osm/bus.json (relations type=route route=bus with their
// members and stop nodes) and the street files; run after merge.mjs, because the lines refer to the numbers of the streets.
// node tools/geo/buslines.mjs   ->  public/world/bus.json
import fs from 'fs'; import zlib from 'zlib';
import { ll } from './rd.mjs'; import { ROOT } from './lib.mjs';

const OSM = ROOT + '.cache/geo/osm/', nodes = new Map(), ways = new Map(), stopNode = new Map();
for (const f of ['r0', 'r1', 'r2', 'r3', 'west']) for (const e of JSON.parse(fs.readFileSync(OSM + f + '.json')).elements) {
  if (e.type === 'node') nodes.set(e.id, ll(e.lat, e.lon)); else if (e.type === 'way') ways.set(e.id, e);
}
const bus = JSON.parse(fs.readFileSync(OSM + 'bus.json')).elements;
for (const e of bus) if (e.type === 'node') stopNode.set(e.id, { p: ll(e.lat, e.lon), t: e.tags || {} });

// ---- the graph as the game reads it
const raw = zlib.gunzipSync(fs.readFileSync(ROOT + 'public/world/roads.bin')), A = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length);
const [n, m, np] = new Uint32Array(A, 0, 3), N = new Float32Array(A, 12, n * 3), E = new Int32Array(A, 12 + n * 12, m * 10), P = new Float32Array(A, 12 + n * 12 + m * 40, np * 2);
const edges = [], out = Array.from({ length: n }, () => []);
for (let i = 0; i < m; i++) {
  const q = E.subarray(i * 10, i * 10 + 10), k = q[4] & 15; if (k !== 0 && k !== 2) { edges.push(null); continue; }
  const pts = []; for (let j = q[2]; j < q[2] + q[3]; j++) pts.push([P[j * 2], P[j * 2 + 1]]);
  const D = [0]; for (let j = 1; j < pts.length; j++) D.push(D[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]));
  const e = { i, a: q[0], b: q[1], k, nb: q[7], pts, D, L: D[D.length - 1] }; edges.push(e);
  out[e.a].push([e, 1]); out[e.b].push([e, -1]);
}
const key = (x, z) => Math.round(x * 4) + ',' + Math.round(z * 4), at = new Map();
for (let i = 0; i < n; i++) if (out[i].length) at.set(key(N[i * 3], N[i * 3 + 1]), i);
// a street of a metre or two is not in the file (the ends of short bridges): step over the hole
let steps = 0; { const cells = new Map(), ck = (x, z) => Math.floor(x / 4) + ',' + Math.floor(z / 4); for (const i of at.values()) { const k = ck(N[i * 3], N[i * 3 + 1]); (cells.get(k) || cells.set(k, []).get(k)).push(i); }
  for (const i of at.values()) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const j of cells.get(ck(N[i * 3] + a * 4, N[i * 3 + 1] + b * 4)) || []) { if (j <= i || !out[i].some(([e]) => e.k === 2) || !out[j].some(([e]) => e.k === 2) || out[i].some(([e, d]) => (d > 0 ? e.b : e.a) === j)) continue; const L = Math.hypot(N[i * 3] - N[j * 3], N[i * 3 + 1] - N[j * 3 + 1]); if (L > 3) continue; const e = { i: -1, a: i, b: j, k: 2, nb: 1, L: L * 3, hole: true }; out[i].push([e, 1]); out[j].push([e, -1]); steps++; } }
const nodeOf = (id) => { const p = nodes.get(id); if (!p) return -1; for (const [a, b] of [[0, 0], [0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]]) { const k = at.get(key(p[0] + a, p[1] + b)); if (k !== undefined) return k; } return -1; };

// ---- one relation: a chain of map nodes, then the streets between them
/** the ways of a relation in driving order, each turned so that it continues the one before */
function chain(rel) {
  const W = rel.members.filter((q) => q.type === 'way' && !/platform|stop/.test(q.role)).map((q) => ways.get(q.ref) || null), runs = []; let cur = null;
  for (let i = 0; i < W.length; i++) {
    const w = W[i]; if (!w) { cur = null; continue; }
    let l = w.nodes; const next = W[i + 1]?.nodes, ring = l[0] === l[l.length - 1];
    if (cur) {
      const end = cur[cur.length - 1];
      if (ring) { const s = l.indexOf(end); if (s >= 0) l = [...l.slice(s, -1), ...l.slice(0, s + 1)]; }
      else if (l[l.length - 1] === end) l = [...l].reverse();
      else if (l[0] !== end) { const s = l.indexOf(end); if (s < 0) cur = null; else l = next && l.slice(0, s + 1).some((q) => next.includes(q)) && !l.slice(s).some((q) => next.includes(q)) ? l.slice(0, s + 1).reverse() : l.slice(s); }
    }
    if (!cur) { if (!ring && next && !next.includes(l[l.length - 1]) && next.includes(l[0])) l = [...l].reverse(); cur = []; runs.push(cur); }
    if (next && (ring || !next.includes(l[l.length - 1]))) { const s = l.findIndex((q, j) => j > 0 && next.includes(q)); if (s > 0) l = l.slice(0, s + 1); }
    for (const q of l) if (cur[cur.length - 1] !== q) cur.push(q);
  }
  return runs;
}
/** cheapest way over the graph from node to node, against one-way streets only for buses that really do so */
function route(from, to, max) {
  const best = new Map([[from, 0]]), via = new Map(), heap = [[0, from]];
  while (heap.length) {
    let bi = 0; for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[bi][0]) bi = i; const [c, u] = heap.splice(bi, 1)[0];
    if (u === to) { const o = []; for (let v = to; v !== from; ) { const [e, d] = via.get(v); o.push([e, d]); v = d > 0 ? e.a : e.b; } return o.reverse(); }
    if (c > (best.get(u) ?? 1e9) || c > max) continue;
    for (const [e, d] of out[u]) { const v = d > 0 ? e.b : e.a, w = c + e.L * (d < 0 && !e.nb ? 25 : 1) * (e.k === 2 ? 0.85 : 1); if (w < (best.get(v) ?? 1e9)) { best.set(v, w); via.set(v, [e, d]); heap.push([w, v]); } }
  }
  return null;
}
const near = (path, p) => { let b = { d: 1e9 }, s0 = 0; path.forEach(([e, d], k) => { for (let i = 0; i < e.pts.length - 1; i++) { const [x0, z0] = e.pts[i], dx = e.pts[i + 1][0] - x0, dz = e.pts[i + 1][1] - z0, l = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((p[0] - x0) * dx + (p[1] - z0) * dz) / l)), q = Math.hypot(x0 + dx * u - p[0], z0 + dz * u - p[1]), t = e.D[i] + u * Math.sqrt(l); if (q < b.d - 0.01) b = { d: q, s: s0 + (d > 0 ? t : e.L - t), k, side: ((p[0] - x0) * -dz + (p[1] - z0) * dx) * d }; } s0 += e.L; }); return b; };

const COLOR = { 400: '#d6001c', 401: '#e4002b', 402: '#0072ce', 403: '#00843d', 404: '#f2a900', 405: '#7a3e9d', 406: '#00a3ad', 407: '#e87722', 408: '#6d6e71' };
const lines = [], names = [], stops = [], seen = new Set(); let gaps = 0, dropped = 0;
const nameId = (s) => { let i = names.indexOf(s); if (i < 0) i = names.push(s) - 1; return i; };
const stopId = (x, z, name) => { let i = stops.findIndex((s) => Math.hypot(s[0] - x, s[1] - z) < 3 && s[2] === name); if (i < 0) i = stops.push([+x.toFixed(1), +z.toFixed(1), name]) - 1; return i; };
const short = (s) => (s || '').replace(/^Eindhoven,?\s*/, '').replace(/^Centraal Station$/, 'Centraal Station');
for (const rel of bus) {
  if (rel.type !== 'relation') continue; const t = rel.tags; if (!/Hermes|Arriva/.test(t.operator || '') || !t.ref) continue;
  const runs = chain(rel).map((l) => l.map(nodeOf).filter((v) => v >= 0)).filter((l) => l.length > 1); if (!runs.length) continue;
  // the map cuts a line where it leaves; a piece that comes back later is a trip of its own
  const paths = []; for (const l of runs) { let cur = []; for (let i = 0; i + 1 < l.length; i++) { if (l[i] === l[i + 1]) continue; const d = Math.hypot(N[l[i] * 3] - N[l[i + 1] * 3], N[l[i] * 3 + 1] - N[l[i + 1] * 3 + 1]), r = route(l[i], l[i + 1], d * 3 + 120); if (!r) { gaps++; if (cur.length) paths.push(cur); cur = []; continue; } cur.push(...r); } if (cur.length) paths.push(cur); }
  // a wrong turn into a stub and straight back again is no part of the line; pieces that touch are one
  const joined = []; for (const p of paths) { const o = joined[joined.length - 1], e = o?.[o.length - 1], f = p[0]; if (o && (e[1] > 0 ? e[0].b : e[0].a) === (f[1] > 0 ? f[0].a : f[0].b)) o.push(...p); else joined.push(p); }
  const mem = rel.members.filter((q) => q.type === 'node' && /stop|platform/.test(q.role)).map((q) => ({ role: q.role, ...stopNode.get(q.ref) })).filter((q) => q.p);
  for (const raw0 of joined) {
    const path = []; for (const s of raw0) { if (s[0].hole) continue; const l = path[path.length - 1]; if (l && l[0] === s[0] && l[1] === -s[1] && s[0].L < 60) { path.pop(); continue; } path.push(s); }
    const L = path.reduce((q, s) => q + s[0].L, 0); if (L < 700) { dropped++; continue; }
    // stops: the pole where it is known, otherwise the spot on the road
    const S = []; for (const q of mem) { const b = near(path, q.p); if (b.d > (/platform/.test(q.role) ? 16 : 7)) continue; const nm = short(q.t.name); const had = S.find((v) => Math.abs(v.s - b.s) < 45 && (v.nm === nm || !v.pole)); if (had) { if (/platform/.test(q.role) && !had.pole) { had.pole = q.p; had.s = b.s; } if (!had.nm) had.nm = nm; continue; } S.push({ s: b.s, nm, pole: /platform/.test(q.role) ? q.p : null, at: q.p, side: b.side }); }
    S.sort((a, b) => a.s - b.s); if (S.length < 2) { dropped++; continue; }
    const id = t.ref + '|' + path.map((s) => s[0].i).join(); if (seen.has(id)) continue; seen.add(id);
    const first = path[0], last = path[path.length - 1], edge = (nn) => Math.max(Math.abs(N[nn * 3] + 2048) - 6144, Math.abs(N[nn * 3 + 1]) - 3072) > -60, na = first[1] > 0 ? first[0].a : first[0].b, nz = last[1] > 0 ? last[0].b : last[0].a;
    lines.push({ ref: t.ref, from: nameId(short(t.from)), to: nameId(short(t.to)), op: /Arriva/.test(t.operator) ? 1 : 0, col: COLOR[t.ref] || (/Arriva/.test(t.operator) ? '#1c8c9c' : '#c8102e'), /* 1: comes from outside the map, 2: goes on beyond it */ cut: (edge(na) ? 1 : 0) | (edge(nz) ? 2 : 0), L: Math.round(L), path: path.map(([e, d]) => (e.i + 1) * d), stops: S.map((q) => { const p = q.pole || q.at; return [stopId(p[0], p[1], nameId(q.nm || '?')), Math.round(q.s * 10) / 10, q.pole ? 1 : 0]; }) });
  }
}
// ---- a pole at every stop the older survey does not have: beside the road, its sign towards it
const SRC = ROOT + 'src/world/street-data.ts', known = JSON.parse(fs.readFileSync(SRC, 'utf8').match(/STOPS[^=]*=\s*(\[[^\]]*\])/)[1]), old = [], poles = [], poleNames = [], placed = new Set();
{ const q = fs.readFileSync(ROOT + 'src/game/traffic.ts', 'utf8').match(/const STOPS = (\[[^\]]*\])/); if (q) { const l = JSON.parse(q[1]); for (let i = 0; i < l.length; i += 2) old.push([l[i], l[i + 1]]); } for (let i = 0; i < known.length; i += 5) old.push([known[i], known[i + 1]]); }
for (const l of [...lines].sort((a, b) => +b.ref - +a.ref)) for (const [id, s, pole] of l.stops) {
  if (placed.has(id)) continue; placed.add(id); let k = 0, s0 = 0; while (k < l.path.length - 1 && s0 + edges[Math.abs(l.path[k]) - 1].L < s) s0 += edges[Math.abs(l.path[k++]) - 1].L;
  const e = edges[Math.abs(l.path[k]) - 1], d = Math.sign(l.path[k]), v = d > 0 ? s - s0 : e.L - (s - s0); let i = 0; while (i < e.D.length - 2 && e.D[i + 1] < v) i++; const [x0, z0] = e.pts[i], [x1, z1] = e.pts[i + 1], len = Math.hypot(x1 - x0, z1 - z0) || 1, tx = ((x1 - x0) / len) * d, tz = ((z1 - z0) / len) * d, u = Math.min(1, Math.max(0, (v - e.D[i]) / len));
  const st = stops[id]; if (!pole) { const wid = E[e.i * 10 + 8] / 100 || 6, o = Math.min(9, wid / 2 + 0.9); st[0] = +(x0 + (x1 - x0) * u - tz * o).toFixed(1); st[1] = +(z0 + (z1 - z0) * u + tx * o).toFixed(1); }
  if (Math.abs(st[0] - 345) < 55 && Math.abs(st[1] + 240) < 50) continue; // the bus station has its own platforms (src/world/busstation.ts)
  const had = old.find(([x, z]) => Math.hypot(x - st[0], z - st[1]) < 12); if (had) { st[0] = had[0]; st[1] = had[1]; continue; } old.push([st[0], st[1]]);
  // towards the road
  const bx = x0 + (x1 - x0) * u - st[0], bz = z0 + (z1 - z0) * u - st[1], a = Math.hypot(bx, bz) > 1.5 ? Math.atan2(bx, bz) : Math.atan2(tz, -tx); let ni = poleNames.indexOf(names[st[2]]); if (ni < 0) ni = poleNames.push(names[st[2]]) - 1; poles.push(st[0], st[1], +a.toFixed(2), ni, +l.ref >= 400 && +l.ref < 410 ? 1 : 0);
}
fs.writeFileSync(ROOT + 'src/world/bus-stops.ts', `// written by tools/geo/buslines.mjs from OpenStreetMap (ODbL)\nimport { NAMES as N0, STOPS as S0 } from './street-data';\nconst NAMES1 = ${JSON.stringify(poleNames.join('|'))}.split('|');\nconst STOPS1 = [${poles.join()}];\n/** every bus stop: x, z, direction towards the road, number of its name, 1: with a shelter */\nexport const STOPS: number[] = [...S0, ...STOPS1.map((v, i) => (i % 5 === 3 ? v + N0.length : v))];\nexport const NAMES: string[] = [...N0, ...NAMES1];\n`);
console.log(poles.length / 5, 'new poles', steps, 'holes');
lines.sort((a, b) => +a.ref - +b.ref || b.L - a.L);
fs.writeFileSync(ROOT + 'public/world/bus.json', JSON.stringify({ credit: 'OpenStreetMap contributors, ODbL', edges: m, names, stops, lines }));
console.log(lines.length, 'lines and directions,', stops.length, 'stops, gaps', gaps, 'short pieces left out', dropped, (fs.statSync(ROOT + 'public/world/bus.json').size / 1024).toFixed(0), 'kB');
if (process.argv.includes('-v')) for (const l of lines) console.log(l.ref.padEnd(4), (names[l.from] + ' > ' + names[l.to]).padEnd(60), (l.L / 1000).toFixed(1) + ' km', l.stops.length, 'stops', ['', 'from outside', 'to outside', 'through'][l.cut], 'turnbacks', l.path.filter((v, i) => i && v === -l.path[i - 1]).length);
