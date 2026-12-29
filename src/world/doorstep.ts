import * as THREE from 'three';
import { Geo } from './geo';
import { ID, type Heightfield } from './heightfield';
import { G } from '../render/globals';
import { plants, trough } from './street';

/** numbers per place beside a front wall: x, z, angle the wall looks at, seed 0..1, width of the bay */
export const SPOT_N = 5;
const NEAR = 60, h1 = (a: number, b = 0) => { const t = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return t - Math.floor(t); };
const model = (f: (g: Geo) => void) => { const g = new Geo(); g.solid = false; g.shadow = false; g.sleek = true; f(g); return Geo.mk(g.arch); };
const enum M { bin, green, ball, pot, bench, rack }
const OPEN = new Set<number>([ID.tiles, ID.plaza, ID.yard, ID.grass, ID.shrub, ID.flower, ID.klinker]);

/**
 * What people put beside their front door: wheeled bins, box trees in pots, troughs of flowers, a bench.
 * detail.ts names the places (never in front of a door), the ground decides whether there is room, the seed of the wall
 * decides what stands there: the same for every player. One instanced mesh for each kind, filled around the player.
 */
export class Doorsteps {
  group = new THREE.Group(); private tiles = new Map<number, Float32Array>(); private im: THREE.InstancedMesh[] = []; private at = new THREE.Vector2(1e9, 0); private dirty = true; private solid: { x: number; y: number; z: number; r: number; h: number }[] = [];
  constructor(private hf: Heightfield, mat: THREE.Material) {
    const kliko = (lid: number) => model((g) => { g.use('plaster', 0x35393b); g.box(0, 0.07, 0.02, 0.52, 0.86, 0.56, { bevel: 0.035 }); g.use('plaster', lid); g.box(0, 0.93, 0.03, 0.57, 0.055, 0.66, { bevel: 0.02 }); g.use('plaster', 0x2a2d2f); g.box(0, 0.90, -0.31, 0.46, 0.035, 0.04); g.use('leather', 0x141516); for (const s of [-1, 1]) g.with(s * 0.24, 0.1, -0.24, 0, () => g.cyl(0, -0.025, 0, 0.1, 0.1, 0.05, 12), 0, Math.PI / 2); });
    const pot = (g: Geo, c: number) => { g.use('plaster', c); g.lathe([[0.13, 0], [0.17, 0.04], [0.22, 0.34], [0.235, 0.36], [0.235, 0.40], [0.205, 0.40], [0.19, 0.35]], 18); g.use('dirt', 0x4c3d2f); g.cyl(0, 0.33, 0, 0.195, 0.195, 0.02, 14); };
    const geo = [kliko(0x2f3234), kliko(0x3d6a35),
      model((g) => { pot(g, 0x3a3e41); g.use('hedge', 0xd8f0b0); g.sphere(0, 0.62, 0, 0.27, 14); }),
      model((g) => { trough(g); plants(g); }),
      model((g) => { g.use('wood', 0x9a7750); for (const z of [-0.13, 0, 0.13]) g.box(0, 0.42, z, 1.35, 0.03, 0.115, { bevel: 0.006 }); for (const y of [0.56, 0.7]) g.box(0, y, -0.2, 1.35, 0.1, 0.028, { bevel: 0.006 }); g.use('metal', 0x26292b); for (const s of [-1, 1]) { g.box(s * 0.56, 0, 0.12, 0.045, 0.42, 0.045); g.box(s * 0.56, 0, -0.17, 0.045, 0.8, 0.045); g.box(s * 0.56, 0.38, 0, 0.045, 0.04, 0.34); } }),
      model((g) => { g.use('metal', 0x9aa0a3); for (const s of [-0.35, 0.35]) { g.tube([new THREE.Vector3(s, 0, -0.2), new THREE.Vector3(s, 0.72, -0.18), new THREE.Vector3(s, 0.78, 0), new THREE.Vector3(s, 0.72, 0.18), new THREE.Vector3(s, 0, 0.2)], 0.02, 7); } })];
    const cap = [70, 50, 70, 60, 26, 16]; geo.forEach((q, i) => { const m = new THREE.InstancedMesh(q, mat, cap[i]); m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.name = 'doorstep' + i; this.im.push(m); this.group.add(m); });
  }
  set(k: number, a: Float32Array | null) { if (a?.length) this.tiles.set(k, a); else if (!this.tiles.delete(k)) return; this.dirty = true; }
  update(p: THREE.Vector3) {
    if (G.uFx.value < 1) { this.group.visible = false; return; } this.group.visible = true; if (!this.dirty && Math.hypot(p.x - this.at.x, p.z - this.at.y) < 9) return; this.dirty = false; this.at.set(p.x, p.z); this.solid.length = 0; const n = this.im.map(() => 0), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), hf = this.hf;
    const put = (i: M, x: number, z: number, a: number, w = 1, r = 0, h = 0, t = 1) => { if (n[i] >= this.im[i].instanceMatrix.count) return; const y = hf.at(x, z); m.compose(new THREE.Vector3(x, y - 0.01, z), q.setFromAxisAngle(up, a), new THREE.Vector3(w, t, 1)); this.im[i].setMatrixAt(n[i]++, m); if (r) this.solid.push({ x, y, z, r, h }); };
    const L: [number, number, number, number, number, number][] = []; for (const t of this.tiles.values()) for (let o = 0; o < t.length; o += SPOT_N) { const d = Math.hypot(t[o] - p.x, t[o + 1] - p.z); if (d < NEAR) L.push([d, t[o], t[o + 1], t[o + 2], t[o + 3], t[o + 4]]); } L.sort((a, b) => a[0] - b[0]);
    for (const [, x, z, a, s, w] of L) {
      const nx = Math.sin(a), nz = Math.cos(a), id = (e: number, u = 0) => hf.id(x + nx * e + nz * u, z + nz * e - nx * u), g0 = id(0.1); if (!OPEN.has(g0) || g0 === ID.klinker || Math.abs(hf.at(x, z) - hf.at(x + nx, z + nz)) > 0.3) continue;
      let free = 0; while (free < 7 && OPEN.has(id(free)) && !(free > 0.5 && id(free) === ID.klinker)) free += 0.5; const garden = g0 !== ID.tiles && g0 !== ID.plaza;
      const r = h1(Math.round(x * 4), Math.round(z * 4)); void s;
      if (free < (garden ? 1.2 : 2.4)) continue; const j = (r * 7.3) % 1 - 0.5;
      if (r < 0.10 && garden) { put(M.bin, x + nz * 0.33, z - nx * 0.33, a + j * 0.2, 1, 0.3, 1); put(M.green, x - nz * 0.33, z + nx * 0.33, a - j * 0.3, 1, 0.3, 1); }
      else if (r < 0.15) put(r < 0.125 ? M.bin : M.green, x, z, a + j * 0.3, 1, 0.3, 1);
      else if (r < 0.27) { put(M.ball, x + nz * j * 0.4, z - nx * j * 0.4, a, 1, 0.22, 0.8); if (r > 0.22) put(M.ball, x - nz * 0.62, z + nx * 0.62, a, 1, 0.22, 0.8); }
      else if (r < 0.38) put(M.pot, x + nz * j * 0.5, z - nx * j * 0.5, a, 1, 0.4, 0.6);
      else if (r < 0.44 && w > 1.7) { put(M.bench, x, z, a, 1, 0.4, 0.8); if (r > 0.41) put(M.pot, x + nz * 0.95, z - nx * 0.95, a, 1, 0.4, 0.6); }
      else if (r < 0.46 && !garden) put(M.rack, x, z, a);
    }
    this.im.forEach((o, i) => { o.count = n[i]; o.visible = n[i] > 0; o.instanceMatrix.needsUpdate = true; });
  }
  /** what a walker bumps into */
  fill(x: number, z: number, r: number, posts: { x: number; y: number; z: number; r: number; h: number }[]) { if (this.group.visible) for (const s of this.solid) if (Math.abs(s.x - x) < r && Math.abs(s.z - z) < r) posts.push(s); }
  get counts() { return this.im.map((m) => m.count); }
}
