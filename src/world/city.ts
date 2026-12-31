import { touchMode, compact3D } from '../core/touch-mode';
import { regentSlab } from './regent';
import { statueAt } from './statues';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { G, HX, HZ, NX, NZ, TILE, tileName, WEST, YB } from '../render/globals';
import { archMat, surfaceAttribute } from './geo';
import { leanGeometry } from '../render/lean';
import { facadeDepth, facadeMat, farMat } from './facade';
import { CARCOL, furniture, P } from './props';
import { ST } from './field';
import { openHall } from './train';
import { lidAt, mouthsNear } from './lids';
import { HP, HR } from './lines';
import { CLOTH, dress, freePlates, K, plateMesh, solidGeo } from './street';
import { GH, GW } from './heightfield';
import { Hedges } from './foliage';
import type { Loader } from './loader';
import type { Spill } from '../render/spill';
import type { Doorsteps } from './doorstep';
import type { Physics } from '../game/physics';
import type { Pipeline } from '../render/pipeline';

interface Tile { k: number; x: number; z: number; mesh?: THREE.Mesh; cut?: number[]; raw?: { pos: Int16Array; idx: Uint32Array }; objs?: THREE.Group; plates?: THREE.Mesh; st: number; ost: number; cst: number; last: number }
const NEAR = touchMode ? (compact3D ? 126 : 156) : 620, DROP = touchMode ? 200 : 860;
const ONEAR = touchMode ? 120 : 300, ODROP = touchMode ? 175 : 460, CNEAR = 110;
type SkylineTile = { name: string; x: number; z: number; mesh?: THREE.Mesh; pending?: boolean; retry?: number };
export const archGeo = (a: any, x: number, y: number, z: number) => { const g = new THREE.BufferGeometry(); void x; void y; void z; g.setAttribute('position', new THREE.BufferAttribute(a.p, 3)); const ib = new THREE.InterleavedBuffer(a.n, 4); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 0, true)); g.setAttribute('aUv', new THREE.BufferAttribute(a.u, 2)); g.setAttribute('aCol', new THREE.BufferAttribute(a.c, 4, true)); g.setAttribute('aMat', touchMode ? surfaceAttribute(a.m) : new THREE.BufferAttribute(a.m, 4)); g.setIndex(new THREE.BufferAttribute(a.i, 1)); g.computeBoundingSphere(); return g; };
/** Streams the real city: detailed facades near the camera, extruded sheets to the horizon, street furniture and collision around the player. */
export class City {
  group = new THREE.Group(); hedges = new Hedges(); props = furniture(); private bIx = new Set<string>(); private oIx = new Set<string>(); private tiles = new Map<number, Tile>(); private on: THREE.DataTexture; far: THREE.Mesh[] = []; private pl = new THREE.Vector3(); private camP = new THREE.Vector3(); shadows: Pipeline['shadows'] | null = null; /** collects the shop fronts of loaded tiles */ spill: Spill | null = null; /** bins, pots and hedges beside the front doors */ steps: Doorsteps | null = null; tris = 0;
  constructor(private ld: Loader, private ph: Physics) {
    this.on = new THREE.DataTexture(new Uint8Array(NX * NZ), NX, NZ, THREE.RedFormat, THREE.UnsignedByteType); this.on.minFilter = this.on.magFilter = THREE.NearestFilter; this.on.needsUpdate = true; G.uTileOn.value = this.on; for (const p of this.props) this.group.add(p.f.group); this.group.add(this.hedges.group);
  }
  async init() {
    const ix = await (await fetch(this.ld.base + 'world/index.json')).json(); ix.b.forEach((s: string) => this.bIx.add(s)); ix.o.forEach((s: string) => this.oIx.add(s));
    for (const name of ix.f as string[]) {
      const [i, j] = name.split('_').map(Number);
      this.skyline.push({ name, x: (i + WEST / 4 + 0.5) * 1024 - HX, z: (j + 0.5) * 1024 - HZ });
    }
    if (!touchMode) await Promise.all(this.skyline.map(t => this.loadSkyline(t)));
  }
  private skyline: SkylineTile[] = [];
  private async loadSkyline(tile: SkylineTile) {
    const s = tile.name;
    const r = await this.ld.run({ k: 'bld', far: true, url: `world/f/${s}.bin` }, 5);
    regentSlab(r.pos, r.nrm, r.col, r.idx, 0.05, tile.x, tile.z, (q) => (r.sty[q] & 15) === 15);
    const g = new THREE.BufferGeometry();
    const ib = new THREE.InterleavedBuffer(r.pos, 4);
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0));
    g.setAttribute('aT', new THREE.InterleavedBufferAttribute(ib, 1, 3));
    g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(r.nrm, 4), 3, 0, true));
    g.setAttribute('aC', new THREE.BufferAttribute(r.col, 4, true));
    g.setAttribute('aS', new THREE.BufferAttribute(r.sty, 1));
    g.setIndex(new THREE.BufferAttribute(r.idx, 1));
    this.bounds(g, r); leanGeometry(g);
    const m = new THREE.Mesh(g, farMat());
    m.scale.setScalar(0.05);
    m.position.set(tile.x, -YB, tile.z);
    m.name = 'far-city';
    m.updateMatrixWorld();
    m.matrixAutoUpdate = false;
    tile.mesh = m;
    this.far.push(m);
    this.group.add(m);
  }
  // Far geometry is shared by a whole square kilometre. Keep a margin so crossing
  // a tile boundary doesn't repeatedly evict and download the same silhouette.
  private streamSkyline(camera: THREE.Vector3) {
    for (const t of this.skyline) {
      const d = Math.max(Math.abs(camera.x - t.x), Math.abs(camera.z - t.z));
      if (t.pending) continue;
      if (t.mesh && d > 1120) {
        t.mesh.removeFromParent();
        t.mesh.geometry.dispose();
        this.far.splice(this.far.indexOf(t.mesh), 1);
        t.mesh = undefined;
      } else if (!t.mesh && d < 950 && (!t.retry || performance.now() >= t.retry)) {
        t.pending = true;
        this.loadSkyline(t).catch(error => {
          t.retry = performance.now() + 10000;
          console.warn(error);
        }).finally(() => { t.pending = false; });
      }
    }
  }
  private bounds(g: THREE.BufferGeometry, r: any) { const lo = new THREE.Vector3(...(r.lo as [number, number, number])), hi = new THREE.Vector3(...(r.hi as [number, number, number])); g.boundingBox = new THREE.Box3(lo, hi); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); }
  private dist(t: Tile, p: THREE.Vector3) { return Math.hypot(Math.max(Math.abs(p.x - t.x) - TILE / 2, 0), Math.max(Math.abs(p.z - t.z) - TILE / 2, 0)); }
  private tile(k: number) { let t = this.tiles.get(k); if (!t) this.tiles.set(k, (t = { k, x: ((k % NX) + 0.5) * TILE - HX, z: (Math.floor(k / NX) + 0.5) * TILE - HZ, st: 0, ost: 0, cst: 0, last: 0 })); return t; }
  /** true once everything around `p` can be seen and stood on */
  ready(p: THREE.Vector3, R = touchMode ? 95 : 200) { for (const t of this.around(p, R)) if (t.st === 1 || t.ost === 1 || t.st === 0 || t.ost === 0 || (this.dist(t, p) < 60 && t.cst !== 2)) return false; return true; }
  private *around(p: THREE.Vector3, R: number) { const i0 = Math.max(0, Math.floor((p.x - R + HX) / TILE)), i1 = Math.min(NX - 1, Math.floor((p.x + R + HX) / TILE)), j0 = Math.max(0, Math.floor((p.z - R + HZ) / TILE)), j1 = Math.min(NZ - 1, Math.floor((p.z + R + HZ) / TILE)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const t = this.tile(j * NX + i); if (this.dist(t, p) <= R) yield t; } }
  update(cam: THREE.PerspectiveCamera, player: THREE.Vector3) {
    this.pl.copy(player); this.camP.copy(cam.position); const C = this.camP;
    if (touchMode) this.streamSkyline(C);
    for (const t of this.around(C, NEAR)) if (t.st === 0) this.loadB(t); for (const t of this.around(C, ONEAR)) if (t.ost === 0) this.loadO(t); for (const t of this.around(player, CNEAR)) if (t.cst === 0 && t.st >= 2) this.loadC(t);
    for (const t of this.tiles.values()) { const d = Math.min(this.dist(t, C), this.dist(t, player)); if (d > DROP && t.st === 3) { this.freeB(t); } if (d > ODROP && t.ost === 3) this.freeO(t); if (t.mesh && t.cut) { const q = this.dist(t, C), n = t.cut[q < 150 ? 2 : q < 420 ? 1 : 0]; if (t.mesh.geometry.drawRange.count !== n) t.mesh.geometry.setDrawRange(0, n); } }
    for (const p of this.props) p.f.update(cam); this.hedges.update(cam.position);
  }
  private pr = (t: Tile) => () => this.dist(t, this.camP) / 100;
  private async loadB(t: Tile) {
    const s = tileName(t.k); if (!this.bIx.has(s)) { t.st = 2; return; } t.st = 1; const r = await this.ld.run({ k: 'bld', mobile: touchMode, url: `world/b/${s}.bin`, x: t.x, z: t.z }, this.pr(t)); if (Math.min(this.dist(t, this.camP), this.dist(t, this.pl)) > DROP) { t.st = 0; return; } openHall(r, t.x, t.z); regentSlab(r.pos, r.nrm, r.col, r.idx, 0.01, t.x, t.z, (i) => ((r.pos[i * 4 + 3] >> 8) & 15) === 15);
    const g = new THREE.BufferGeometry(); const ib = new THREE.InterleavedBuffer(r.pos, 4); g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('aK', new THREE.InterleavedBufferAttribute(ib, 1, 3)); const nb = new THREE.InterleavedBuffer(r.nrm, 4); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(nb, 3, 0, true)); g.setAttribute('aSeed', new THREE.InterleavedBufferAttribute(nb, 1, 3, true)); g.setAttribute('aW', new THREE.BufferAttribute(r.uv, 4)); g.setAttribute('aC', new THREE.BufferAttribute(r.col, 4, true)); g.setIndex(new THREE.BufferAttribute(r.idx, 1)); this.bounds(g, r); leanGeometry(g);
    const m = new THREE.Mesh(g, facadeMat()); m.scale.setScalar(0.01); m.position.set(t.x, -YB, t.z); m.updateMatrixWorld(); m.matrixAutoUpdate = false; m.castShadow = true; (m as any).customShadow = facadeDepth(); m.name = 'buildings'; t.mesh = m; t.cut = [r.ni, r.nb, r.idx.length]; t.raw = { pos: r.pos, idx: r.idx.subarray(0, r.ni) }; // the added decoration stays out of the collision mesh
    t.st = 3; this.tris += r.idx.length / 3; this.group.add(m); this.shadows?.add(m); this.spill?.set(t.k, r.spill ?? null); this.steps?.set(t.k, r.spots ?? null); this.on.image.data![t.k] = 255; this.on.needsUpdate = true;
  }
  /** the houses and street furniture that are drawn now, by the name of their collision shape */ *solids(): Generator<[string, THREE.Mesh]> { for (const t of this.tiles.values()) if (t.mesh) yield ['b' + t.k, t.mesh]; }
  private freeB(t: Tile) { if (t.cst === 1) return; const m = t.mesh!; this.tris -= m.geometry.index!.count / 3; this.group.remove(m); this.shadows?.remove(m); this.spill?.set(t.k, null); this.steps?.set(t.k, null); m.geometry.dispose(); t.mesh = undefined; t.raw = undefined; t.st = 0; t.cst = 0; this.ph.dropStatic('b' + t.k); this.on.image.data![t.k] = 0; this.on.needsUpdate = true; }
  private async loadC(t: Tile) { if (!t.raw) { t.cst = 2; return; } t.cst = 1; const r = await this.ld.run({ k: 'col', pos: t.raw.pos, idx: t.raw.idx.slice(), x: t.x, y: -YB, z: t.z }, -1); this.addBVH(r, 'b' + t.k); t.cst = 2; }
  private addBVH(r: any, tag: string) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(r.pos, 3)); g.setIndex(new THREE.BufferAttribute(r.index, 1)); this.ph.addBVH(MeshBVH.deserialize({ version: 1, roots: r.roots, index: r.index } as any, g, { setIndex: false }), g, tag); }
  /** ground heights around a tile, for the worker that puts fences and furniture on it */
  /** what the ground is made of around a tile, on the same grid as the heights */
  private kinds(t: Tile) { const o = new Uint8Array(HP * HP), hf = this.ph.hf; for (let j = 0; j < HP; j++) for (let i = 0; i < HP; i++) o[j * HP + i] = hf.id(t.x - HR + i * 2, t.z - HR + j * 2); return o; }
  private patch(t: Tile) { const o = new Int16Array(HP * HP), hf = this.ph.hf, i0 = (t.x + HX) / 2 - HR / 2, j0 = (t.z + HZ) / 2 - HR / 2; for (let j = 0; j < HP; j++) for (let i = 0; i < HP; i++) o[j * HP + i] = hf.sample(Math.max(0, Math.min(GH - 1, j0 + j)) * GW + Math.max(0, Math.min(GW - 1, i0 + i))); return o; }
  private async loadO(t: Tile) {
    const s = tileName(t.k); if (!this.oIx.has(s)) { t.ost = 2; return; } t.ost = 1; const r = await this.ld.run({ k: 'obj', url: `world/o/${s}.bin`, x: t.x, z: t.z, yb: YB, hs: this.patch(t), gs: this.kinds(t), mouths: mouthsNear(t.x, t.z, HR) }, () => this.dist(t, this.camP) / 100 + 0.5);
    const grp = new THREE.Group(); grp.position.set(t.x, 0, t.z); for (const a of [r.arch, r.deck]) if (a) { const m = new THREE.Mesh(archGeo(a, 0, 0, 0), archMat()); m.castShadow = true; (m as any).customShadow = facadeDepth(); (m as any).maxCascade = a === r.deck ? 3 : 2; m.name = 'objects'; grp.add(m); } grp.children.forEach((o) => leanGeometry((o as THREE.Mesh).geometry)); grp.updateMatrixWorld(true); this.group.add(grp); this.shadows?.add(grp); t.objs = grp; if (r.arch) this.hedges.add(t.k, r.arch, t.x, t.z); if (r.col) this.addBVH(r.col, 'o' + t.k); if (r.hed) this.addBVH(r.hed, 'h' + t.k);
    { const q = r.inst as Float32Array; for (let i = 0; i < q.length; i += 6) { const y = lidAt(q[i], q[i + 2]); if (q[i + 1] < y) q[i + 1] = y; } } // lamps and signs of a street over a tunnel
    const job = dress(t.k, t.x, t.z, r.inst as Float32Array, this.ph.hf); let st = job.next(); for (let t0 = performance.now(); !st.done; st = job.next()) if (performance.now() - t0 > 2) { await new Promise((q) => setTimeout(q, 0)); t0 = performance.now(); } const D = st.value, I = D.inst; if (D.solid.length) this.ph.addStatic(solidGeo(D.solid), 'd' + t.k); const pm = plateMesh(D.plates, t.x, t.z); if (pm) { grp.add(pm); pm.updateMatrixWorld(true); t.plates = pm; }
    for (const p of this.props) { const a: number[] = []; for (let o = 0; o < I.length; o += 6) { if (I[o + 4] !== p.t || (p.v && !p.v(I[o + 5]))) continue; const v = I[o + 5]; let tint = 0xffffff, sc = 1; if (p.t === P.art && statueAt(I[o], I[o + 2])) sc = 0; /* a figure of its own stands here (statues.ts) */ if (p.t === P.car) tint = CARCOL[(v * 7 + (Math.abs(I[o] * 13) | 0)) % 16]; else if (p.t === K.parasol) tint = CLOTH[v % 6]; else if (p.t === K.face) tint = v << 16; else if (p.t === K.litter) sc = 0.16 + v * 0.07; a.push(I[o], I[o + 1], I[o + 2], I[o + 3], sc, tint); } if (a.length) p.f.set(t.k, new Float32Array(a)); }
    t.ost = 3; void ST;
  }
  /** street furniture without a body round a point: where it stands and how wide it is */
  thin(x: number, z: number, r: number) { const out: [number, number, number][] = []; for (const p of this.props) { const w = p.t === P.bikes ? 1.9 : p.t === P.car ? 2.6 : p.t === P.lamp || p.t === P.light || p.t === P.sign || p.t === P.flag || p.t === K.pole || p.t === K.bin || p.t === K.post ? 0.85 : 0; if (w) for (const a of p.f.tiles.values()) for (let o = 0; o < a.length; o += ST) if (Math.abs(a[o] - x) < r && Math.abs(a[o + 2] - z) < r) out.push([a[o], a[o + 2], w]); } return out; }
  private freeO(t: Tile) { this.hedges.drop(t.k); const g = t.objs!; this.group.remove(g); this.shadows?.remove(g); g.traverse((o: any) => o.geometry?.dispose()); t.objs = undefined; t.ost = 0; this.ph.dropStatic('o' + t.k); this.ph.dropStatic('h' + t.k); this.ph.dropStatic('d' + t.k); if (t.plates) { freePlates(t.plates); t.plates = undefined; } for (const p of this.props) p.f.drop(t.k); }
}
