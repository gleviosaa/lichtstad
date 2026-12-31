// Run with node tools/check-mobile.mjs. Uses the real survey and the production tile cache.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createServer } from 'vite';
globalThis.location = new URL('http://localhost/?touch=1');
const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null } });
try {
  const { Heightfield, GW, GH } = await vite.ssrLoadModule('/src/world/heightfield.ts');
  const hf = new Heightfield();
  const raw = gunzipSync(readFileSync('public/world/wlevel.bin'));
  const n = GW * GH;
  assert.equal(raw.length, n * 2);
  const survey = new Int16Array(n);
  for (let i = 0; i < n; i++) survey[i] = raw[i] | (raw[n + i] << 8);
  hf.wl = survey.slice();
  hf.packWater();
  for (let i = 0; i < n; i++) if (hf.waterAt(i) !== survey[i]) assert.fail('Changed water level at ' + i);
  const used = hf.wl.byteLength + hf.waterOffsets.byteLength;
  assert.ok(used < survey.byteLength);
  console.log('Verified', n, 'water levels in', (used / 2**20).toFixed(1), 'MiB');

  const rawH = gunzipSync(readFileSync('public/world/height.bin')), heights = new Int16Array(n);
  for (let i = 0; i < n; i++) heights[i] = rawH[i] | (rawH[n + i] << 8);
  // the file holds differences along each row, from the row above at its start
  for (let i = 0; i < n; i++) heights[i] += i % GW ? heights[i - 1] : i ? heights[i - GW] : 0;
  heights[5] = -30000; heights[n - 3] = 30000; // steps that need two bytes
  hf.h = heights.slice(); hf.packHeights();
  for (let i = 0; i < n; i++) if (hf.sample(i) !== heights[i]) assert.fail('Changed height at ' + i);
  console.log('Verified', n, 'heights in', ((hf.adds.byteLength + hf.lows.byteLength + hf.rise.byteLength) / 2**20).toFixed(1), 'MiB');

  const { WX, WZ, HX, HZ } = await vite.ssrLoadModule('/src/render/globals.ts');
  const surfaces = gunzipSync(readFileSync('public/world/ids.bin'));
  hf.ids = surfaces;
  hf.packSurfaces();
  assert.ok(hf.ids.byteLength + hf.surfaceIndex.byteLength < surfaces.length);
  for (let z = 0; z < WZ; z++) for (let x = 0; x < WX; x++)
    if (hf.id(x-HX, z-HZ) !== surfaces[z*WX+x]) assert.fail('Changed surface at ' + [x,z]);
  console.log('Verified', surfaces.length, 'surface classes');

  const { Ground } = await vite.ssrLoadModule('/src/world/ground.ts');
  const { NX, TILE } = await vite.ssrLoadModule('/src/render/globals.ts');
  const layer = new Uint8Array(512 * 512 * 4);
  const ground = new Ground({run: async job => {
    assert.equal(job.half, true);
    return { o: layer };
  }});
  assert.equal(ground.tex.image.data.byteLength, 11 * 2**20);
  // Cross a boundary in both directions, then teleport with old requests in flight.
  for (const [x, z] of [[-1, -1], [0, 0], [1, 1], [-1, -1], [2000, -1800]]) {
    if (x === 2000) ground.update(-7000, 0);
    ground.update(x, z);
    await new Promise(resolve => setImmediate(resolve));
    assert.ok(ground.ready);
    const center = Math.floor((z + HZ) / TILE) * NX + Math.floor((x + HX) / TILE);
    const slots = new Set();
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++)
      slots.add(ground.ix.image.data[center + j * NX + i]);
    assert.ok(!slots.has(0) && slots.size === 9);
  }
  console.log('Mobile terrain cache passed boundary and fast travel checks');
} finally { await vite.close(); }

// Every reduced character keeps the original joint order, per-vertex inputs
// and valid indices at all three distances.
const binary = file => {
  const data = readFileSync('public/people/' + file);
  const end = 4 + data.readUInt32LE(0);
  return { data, end, meta: JSON.parse(data.toString('utf8', 4, end)) };
};
const { readdirSync } = await import('node:fs');
for (const file of readdirSync('public/people/v2').filter(f=>f.endsWith('.bin')&&!['nel.bin','dog.bin','anims.bin'].includes(f))) {
  const original = binary('v2/' + file);
  const { data, end, meta } = binary('mobile/' + file);
  assert.deepEqual(meta.joints,original.meta.joints);
  assert.ok(data.length < original.data.length);
  const count = meta.attrs.find(a=>a.name==='position').len / 4;
  for (const a of meta.attrs) {
    if (a.name === 'index') {
      assert.equal(a.len, meta.lod.reduce((a,b)=>a+b));
      for (let k=0;k<a.len;k++) assert.ok(data.readUInt16LE(end+a.off+2*k)<count);
    } else assert.equal(a.len,a.size*count);
  }
}
console.log('Mobile character rigs and geometry passed');
