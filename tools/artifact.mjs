// Builds the page for a claude.ai artifact into dist-artifact/ and splits everything into upload batches.
// Map and model files are taken from public/ (city tiles packed 2x2 into world/p/), so dist/ and `npm run play` stay untouched.
// node tools/artifact.mjs  ->  dist-artifact/ and dist-artifact/batches/NN.json
import { build } from 'vite';
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
const OUT = resolve('dist-artifact'), MAXF = 250, MAXB = 60 * 2 ** 20;
process.env.VITE_PACKS = '1';
await build({ build: { outDir: OUT, emptyOutDir: true, copyPublicDir: false }, logLevel: 'warn' });
const ix = join(OUT, 'index.html'); let h = readFileSync(ix, 'utf8');
h = h.replace('</title>', `</title><meta name="claude:search" content="Lichtstad, an open-world puzzle and driving game on a 1:1 map of Eindhoven. The city's light has gone out; the player walks, climbs, cycles and drives to solve puzzles and collect twelve filaments. Realistic 3D city in the browser, in English and Turkish. A story adventure with parkour, cars, a train and hidden places."><script>try{localStorage.getItem('x')}catch{const m=new Map;Object.defineProperty(window,'localStorage',{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>void m.set(k,String(v)),removeItem:k=>void m.delete(k)}})}</script>`);
writeFileSync(ix, h);
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => e.name.startsWith('.') ? [] : e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);
const pub = resolve('public'), packed = /^world\/([bfgo])\/(-?\d+)_(\d+)\.bin$/, groups = new Map();
for (const p of walk(join(pub, 'world'))) { const m = packed.exec(relative(pub, p)); if (!m) continue; const k = m[1] === 'f' ? 'far' : `${m[2] >> 1}_${m[3] >> 1}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push([`${m[1]}/${m[2]}_${m[3]}`, readFileSync(p)]); }
mkdirSync(join(OUT, 'world/p'), { recursive: true });
for (const [k, q] of groups) { const ixs = {}; let o = 0; for (const [n, d] of q) { ixs[n] = [o, d.length]; o += d.length; } const j = Buffer.from(JSON.stringify(ixs)), n = Buffer.alloc(4); n.writeUInt32LE(j.length); writeFileSync(join(OUT, 'world/p', k + '.bin'), Buffer.concat([n, j, ...q.map((e) => e[1])])); }
const all = [...walk(OUT).map((p) => ({ as: relative(OUT, p), path: p })), ...walk(pub).map((p) => ({ as: relative(pub, p), path: p })).filter((f) => !packed.test(f.as))];
const batches = [[]]; let b = 0;
for (const f of all) { const n = statSync(f.path).size; if (batches.at(-1).length >= MAXF || b + n > MAXB) { batches.push([]); b = 0; } batches.at(-1).push(f); b += n; }
mkdirSync(join(OUT, 'batches')); batches.forEach((q, i) => writeFileSync(join(OUT, 'batches', String(i).padStart(2, '0') + '.json'), JSON.stringify(q)));
console.log(`${all.length} files in ${batches.length} batches`);
