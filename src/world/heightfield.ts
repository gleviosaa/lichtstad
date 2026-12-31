import { touchMode } from '../core/touch-mode';
import { free } from '../core/free';
import { lidAt, loadLids } from './lids';
import { sinkQuays } from './quays';
import * as THREE from 'three';
import { G, HX, HZ, WX, WZ, YB } from '../render/globals';
import type { Loader } from './loader';

export const GW = WX / 2 + 1, GH = WZ / 2 + 1;
export const ID = { none: 0, asphalt: 1, klinker: 2, cycle: 3, cycletile: 4, tiles: 5, plaza: 6, parking: 7, gravel: 8, dirt: 9, rail: 10, grass: 11, shrub: 12, forest: 13, meadow: 14, crop: 15, yard: 16, sand: 17, water: 18, building: 19, concrete: 20, heath: 21, reed: 22, flower: 23 };
const NOWATER = -32768;
/** anything deeper than this belongs to a closed room, not to the ground */
export const DEEP = 14;
/** laser-scanned terrain, surveyed water levels and the material class of every square metre of Eindhoven */
export class Heightfield {
  private h!: Int16Array; wl!: Int16Array; ids!: Uint8Array; tex!: THREE.DataTexture; cells: { x: number; z: number; y: number; n: number }[] = [];
  async load(L: Loader) {
    const [h, w, i] = await Promise.all([L.run({ k: 'grid', url: 'world/height.bin', w: GW, bytes: 2 * GW * GH, delta: true }, -9), L.run({ k: 'grid', url: 'world/wlevel.bin', w: GW, bytes: 2 * GW * GH, delta: false }, -9), L.run({ k: 'raw', url: 'world/ids.bin', bytes: WX * WZ }, -9)]);
    this.h = h.o; this.wl = w.o; this.ids = i.b; await sinkQuays(L.base, this.h, this.ids); await loadLids(L.base, this.h); const f = new Uint16Array(this.h.length); for (let k = 0; k < f.length; k++) f[k] = THREE.DataUtils.toHalfFloat(this.h[k] * 0.01 - YB);
    const t = (this.tex = new THREE.DataTexture(f, GW, GH, THREE.RedFormat, THREE.HalfFloatType)); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; G.uHeightMap.value = t;
    // The full-resolution CPU survey stays in h. The half-float staging copy
    // is only needed until WebGL has consumed it. Context loss reloads the game.
    if (touchMode) t.onUpdate = () => { t.image.data = null; t.onUpdate = null; free(f); };
    // where cold air gathers in the morning: over water, and thinner over meadows and reeds (32 m cells, blurred)
    { const Q = 32, mw = Math.ceil(WX / Q), mh = Math.ceil(WZ / Q), a = new Float32Array(mw * mh), o = new Uint8Array(mw * mh); for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) { let s = 0; for (let j = 4; j < Q; j += 8) for (let k = 4; k < Q; k += 8) { const v = this.ids[Math.min(WZ - 1, y * Q + j) * WX + Math.min(WX - 1, x * Q + k)]; s += v === ID.water ? 2.4 : v === ID.reed ? 1.6 : v === ID.meadow || v === ID.crop ? 0.75 : v === ID.grass ? 0.3 : 0; } a[y * mw + x] = s / 16; }
      for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) { let s = 0, w = 0; for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const X = x + k, Y = y + j; if (X < 0 || Y < 0 || X >= mw || Y >= mh) continue; const g = (2 - Math.abs(j)) * (2 - Math.abs(k)); s += a[Y * mw + X] * g; w += g; } o[y * mw + x] = Math.min(255, (s / w) * 200); }
      const q = new THREE.DataTexture(o, mw, mh, THREE.RedFormat, THREE.UnsignedByteType); q.minFilter = q.magFilter = THREE.LinearFilter; q.unpackAlignment = 1; q.needsUpdate = true; G.uMistMap.value = q; }
    // coarse index of water bodies: culls the mirror pass and picks its plane
    const C = 16; for (let cz = 0; cz < GH - 1; cz += C) for (let cx = 0; cx < GW - 1; cx += C) { let s = 0, n = 0; for (let j = 0; j < C; j += 2) for (let q = 0; q < C; q += 2) { const v = this.wl[(cz + j) * GW + cx + q]; if (v !== NOWATER) { s += v; n++; } } if (n > 3) this.cells.push({ x: cx * 2 - HX + C, z: cz * 2 - HZ + C, y: (s / n) * 0.01 - YB, n }); }
    if (touchMode) { this.packWater(); this.packSurfaces(); this.packHeights(); }
  }
  // Heights in blocks of 8 by 8: the lowest one, and what every sample adds to it. Nearly all of them fit in one byte.
  private lows?: Int16Array; private rise?: Int32Array; private adds!: Uint8Array;
  private packHeights() {
    const h = this.h, W = Math.ceil(GW / 8), H = Math.ceil(GH / 8), lows = new Int16Array(W * H), rise = new Int32Array(W * H), wide = new Uint8Array(W * H); let used = 0;
    const each = (b: number, f: (v: number, i: number) => void) => { const x = (b % W) * 8, y = Math.floor(b / W) * 8; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) f(h[Math.min(GH - 1, y + j) * GW + Math.min(GW - 1, x + i)], j * 8 + i); };
    for (let b = 0; b < W * H; b++) { let lo = 1e9, hi = -1e9; each(b, (v) => { if (v < lo) lo = v; if (v > hi) hi = v; }); lows[b] = lo; wide[b] = hi - lo > 255 ? 1 : 0; rise[b] = used; used += wide[b] ? 128 : 64; }
    const adds = new Uint8Array(used); for (let b = 0; b < W * H; b++) { const o = rise[b], lo = lows[b]; if (wide[b]) { each(b, (v, i) => { adds[o + i] = (v - lo) & 255; adds[o + 64 + i] = (v - lo) >> 8; }); rise[b] = ~o; } else each(b, (v, i) => { adds[o + i] = v - lo; }); }
    this.lows = lows; this.rise = rise; this.adds = adds; this.h = new Int16Array(0); free(h);
  }
  /** one sample of the survey, in centimetres */
  sample(k: number) {
    if (!this.rise) return this.h[k]; const j = (k / GW) | 0, i = k - j * GW, b = (j >> 3) * ((GW + 7) >> 3) + (i >> 3), o = this.rise[b], q = ((j & 7) << 3) | (i & 7);
    return this.lows![b] + (o >= 0 ? this.adds[o + q] : this.adds[~o + q] + this.adds[~o + 64 + q] * 256);
  }
  private waterOffsets?: Int32Array;
  // Preserve the full survey at the shoreline. Most 64-sample runs are dry.
  private packWater() {
    const data = this.wl;
    const offsets = new Int32Array(Math.ceil(data.length / 64)).fill(-1);
    let used = 0;
    for (let k = 0; k < data.length; k += 64) {
      const end = Math.min(data.length, k + 64);
      let i = k;
      while (i < end && data[i] === NOWATER) i++;
      if (i === end) continue;
      offsets[k >> 6] = used;
      data.copyWithin(used, k, end);
      used += end - k;
    }
    this.wl = data.slice(0, used);
    free(data);
    this.waterOffsets = offsets;
  }
  private waterAt(k: number) {
    if (!this.waterOffsets) return this.wl[k];
    const start = this.waterOffsets[k >> 6];
    return start < 0 ? NOWATER : this.wl[start + (k & 63)];
  }
  /** height of the street: over a tunnel that is the lid on it */
  at(x: number, z: number) { const y = lidAt(x, z), f = this.floor(x, z); return y > f ? y : f; }
  /** height of the ground itself, the floor where there is a tunnel */
  floor(x: number, z: number) {
    const u = Math.max(0, Math.min(GW - 1.001, (x + HX) * 0.5)), v = Math.max(0, Math.min(GH - 1.001, (z + HZ) * 0.5)); const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * GW + i;
    return ((this.sample(k) * (1 - a) + this.sample(k + 1) * a) * (1 - b) + (this.sample(k + GW) * (1 - a) + this.sample(k + GW + 1) * a) * b) * 0.01 - YB;
  }
  /** openings in the ground: ramps (always open) and halls below them (only for someone already underneath) */
  holes: { x: number; z: number; ux: number; uz: number; a: number; b: number; below: number }[] = [];
  addHole(x: number, z: number, ux: number, uz: number, a: number, b: number, below: number) { this.holes.push({ x, z, ux, uz, a, b, below }); if (below > 1e8) { const o = this.holes.filter((h) => h.below > 1e8); o.forEach((h, i) => { G.uHoleA.value[i].set(h.x, h.z, h.ux, h.uz); G.uHoleB.value[i].set(h.a, h.b); }); } }
  /** ground height for something whose feet are at y */
  ground(x: number, z: number, y: number) { if (y < this.at(x, z) - DEEP) return -1e3; /* closed rooms far below the city */ for (const h of this.holes) { const dx = x - h.x, dz = z - h.z; if (Math.abs(dx) + Math.abs(dz) > 60) continue; if (Math.abs(dx * h.ux + dz * h.uz) < h.a && Math.abs(-dx * h.uz + dz * h.ux) < h.b && y < h.below) return -1e3; } const l = lidAt(x, z); const f = this.floor(x, z); return l > f && y > l - 0.6 ? l : f; }
  normal(x: number, z: number, o = new THREE.Vector3()) { const e = 1; return o.set(this.floor(x - e, z) - this.floor(x + e, z), 2 * e, this.floor(x, z - e) - this.floor(x, z + e)).normalize(); }
  // The metre grid is mostly contiguous pavement, roofs or vegetation. Index
  // short spans so walking and collision queries still have bounded cost.
  private surfaceIndex?: Uint32Array;
  private packSurfaces() {
    const data = this.ids, index = new Uint32Array(Math.ceil(data.length / 32));
    let runs = 0;
    for (let k = 0; k < data.length; k++)
      if (!(k & 31) || data[k] !== data[k - 1]) runs++;
    if (runs * 2 + index.byteLength >= data.length) return;
    const packed = new Uint8Array(runs * 2);
    let offset = 0;
    for (let k = 0; k < data.length; k++) {
      if (!(k & 31)) index[k >> 5] = offset;
      if ((k & 31) === 31 || data[k] !== data[k + 1]) {
        packed[offset++] = k & 31; // inclusive end of run
        packed[offset++] = data[k];
      }
    }
    this.surfaceIndex = index;
    this.ids = packed;
    free(data);
  }
  id(x: number, z: number) {
    const i = Math.floor(x + HX), j = Math.floor(z + HZ);
    if (i < 0 || j < 0 || i >= WX || j >= WZ) return ID.meadow;
    const k = j * WX + i;
    if (!this.surfaceIndex) return this.ids[k];
    let offset = this.surfaceIndex[k >> 5];
    while (this.ids[offset] < (k & 31)) offset += 2;
    return this.ids[offset + 1];
  }
  /** water surface height at this spot, or -Infinity on dry land */
  water(x: number, z: number) { const i = Math.floor((x + HX) * 0.5), j = Math.floor((z + HZ) * 0.5); let m = -Infinity; for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const q = i + a, r = j + b; if (q < 0 || r < 0 || q >= GW || r >= GH) continue; const v = this.waterAt(r * GW + q); if (v !== NOWATER) m = Math.max(m, v * 0.01 - YB); } return m; }
}
