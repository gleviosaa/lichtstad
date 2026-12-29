import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { G } from '../render/globals';
import type { Heightfield } from '../world/heightfield';
import type { Post } from './poles';

const _b = new THREE.Box3(), _seg = new THREE.Line3(), _seg2 = new THREE.Line3(), _tp = new THREE.Vector3(), _cp = new THREE.Vector3(), _n = new THREE.Vector3(), _inv = new THREE.Matrix4(), _ray = new THREE.Ray(), _v = new THREE.Vector3(), _fn = new THREE.Vector3();
export interface Chunk { bvh: MeshBVH; box: THREE.Box3; tag?: string; /** a hedge */ soft?: boolean }
/** A kinematic platform. `pose` is a pure function of time, so simulation, rendering and the test bot always agree. */
export class Mover {
  bvh: MeshBVH; local: THREE.Box3; m = new THREE.Matrix4(); prev = new THREE.Matrix4(); inv = new THREE.Matrix4(); enabled = true; radius: number; center = new THREE.Vector3(); data: any = {}; onStand: ((dt: number) => void) | null = null; stood = false;
  constructor(public obj: THREE.Object3D, geo: THREE.BufferGeometry, public pose: (t: number, m: THREE.Matrix4) => void) { this.bvh = new MeshBVH(geo); this.local = new THREE.Box3().setFromBufferAttribute(geo.attributes.position as any); this.radius = this.local.getSize(new THREE.Vector3()).length() / 2; obj.matrixAutoUpdate = false; }
  step(t: number) { this.prev.copy(this.m); this.pose(t, this.m); this.inv.copy(this.m).invert(); this.local.getCenter(this.center).applyMatrix4(this.m); }
  sync() { this.obj.matrix.copy(this.m); this.obj.matrixWorldNeedsUpdate = true; this.obj.visible = this.enabled || !!this.data.ghost; }
}
export interface Contact { n: THREE.Vector3; mover: Mover | null; ground: boolean; y: number; /** a hedge, and where it was touched */ soft?: { x: number; y: number; z: number }; /** a tree or a pole */ post?: Post }
export interface Hit { point: THREE.Vector3; normal: THREE.Vector3; dist: number; mover: Mover | null; terrain?: boolean }

export class Physics {
  /** tree trunks near the player, as upright cylinders */
  posts: Post[] = []; /** passers-by within arm's reach */ folk: { x: number; y: number; z: number; r: number; h: number }[] = [];
  chunks: Chunk[] = []; movers: Mover[] = []; time = 0; contacts: Contact[] = [];
  constructor(public hf: Heightfield) {}
  addStatic(geo: THREE.BufferGeometry, tag?: string) { if (!geo.index || geo.index.count === 0) return null; const c = { bvh: new MeshBVH(geo), box: new THREE.Box3().setFromBufferAttribute(geo.attributes.position as any), tag }; this.chunks.push(c); return c; }
  /** holes that cars have torn into hedges; the oldest grows shut again */
  gaps: { x: number; z: number; r: number }[] = [];
  gap(x: number, z: number, r: number) { this.gaps.push({ x, z, r }); if (this.gaps.length > 16) this.gaps.shift(); this.gaps.forEach((g, i) => G.uGap.value[i].set(g.x, g.z, g.r)); G.uGapN.value = this.gaps.length; }
  private torn(x: number, z: number) { for (const g of this.gaps) if ((x - g.x) ** 2 + (z - g.z) ** 2 < g.r * g.r) return true; return false; }
  /** collision tree that a worker already built */
  addBVH(bvh: MeshBVH, geo: THREE.BufferGeometry, tag: string) { this.dropStatic(tag); this.chunks.push({ bvh, box: new THREE.Box3().setFromBufferAttribute(geo.attributes.position as any), tag, soft: tag[0] === 'h' }); }
  dropStatic(tag: string) { const i = this.chunks.findIndex((c) => c.tag === tag); if (i >= 0) this.chunks.splice(i, 1); }
  addMover(m: Mover) { m.pose(this.time, m.m); m.prev.copy(m.m); m.inv.copy(m.m).invert(); m.step(this.time); this.movers.push(m); return m; }
  step(dt: number) { this.time += dt; for (const m of this.movers) m.step(this.time); }

  private vsBVH(bvh: MeshBVH, seg: THREE.Line3, r: number, mover: Mover | null, GN: number, soft = false) {
    _b.makeEmpty(); _b.expandByPoint(seg.start); _b.expandByPoint(seg.end); _b.min.addScalar(-r); _b.max.addScalar(r); let moved = false;
    bvh.shapecast({ intersectsBounds: (box) => box.intersectsBox(_b), intersectsTriangle: (tri: any) => {
      const d = tri.closestPointToSegment(seg, _tp, _cp); if (d >= r) return false; if (soft && this.gaps.length && this.torn(_tp.x, _tp.z)) return false; tri.getNormal(_fn); _n.copy(_cp).sub(_tp); const l = _n.length(); if (l < 1e-6) _n.copy(_fn); else _n.multiplyScalar(1 / l); if (_n.dot(_fn) < -0.2) return false;
      const wfy = mover ? _v.copy(_fn).transformDirection(mover.m).y : _fn.y;
      if (wfy > GN && _tp.y < seg.start.y + 0.02 && !mover?.data.tilt) { // standing on an edge must feel like standing on a floor
        const dx = _tp.x - seg.start.x, dz = _tp.z - seg.start.z; const h = Math.sqrt(Math.max(0, r * r - dx * dx - dz * dz)); const up = h - (seg.start.y - _tp.y); if (up > 0 && up < 0.5) { seg.start.y += up; seg.end.y += up; _b.min.y += up; _b.max.y += up; this.contacts.push({ n: new THREE.Vector3(0, 1, 0).lerp(mover ? _v : _fn, 0.8).normalize(), mover, ground: true, y: 0 }); moved = true; return false; } }
      const dep = r - d; seg.start.addScaledVector(_n, dep); seg.end.addScaledVector(_n, dep); const wn = _n.clone(); if (mover) wn.transformDirection(mover.m); this.contacts.push(soft ? { n: wn, mover, ground: wn.y > GN, y: 0, soft: { x: _tp.x, y: _tp.y, z: _tp.z } } : { n: wn, mover, ground: wn.y > GN, y: 0 }); moved = true; return false;
    } }); return moved;
  }
  /** push a capsule (feet position, radius, height) out of the world; contacts are collected in `contacts` */
  resolve(p: THREE.Vector3, r: number, h: number, GN = 0.64) {
    this.contacts.length = 0; _seg.start.set(p.x, p.y + r, p.z); _seg.end.set(p.x, p.y + h - r, p.z);
    for (let it = 0; it < 3; it++) { let any = false; const x0 = _seg.start.x - r - 0.1, x1 = _seg.start.x + r + 0.1, z0 = _seg.start.z - r - 0.1, z1 = _seg.start.z + r + 0.1, y0 = _seg.start.y - r - 0.1, y1 = _seg.end.y + r + 0.1;
      for (const c of this.chunks) { const b = c.box; if (b.min.x > x1 || b.max.x < x0 || b.min.z > z1 || b.max.z < z0 || b.min.y > y1 || b.max.y < y0) continue; if (this.vsBVH(c.bvh, _seg, r, null, GN, c.soft)) any = true; }
      for (const m of this.movers) { if (!m.enabled || m.center.distanceToSquared(_seg.start) > (m.radius + 3) ** 2) continue; _seg2.start.copy(_seg.start).applyMatrix4(m.inv); _seg2.end.copy(_seg.end).applyMatrix4(m.inv); if (this.vsBVH(m.bvh, _seg2, r, m, GN)) { _seg.start.copy(_seg2.start).applyMatrix4(m.m); _seg.end.copy(_seg2.end).applyMatrix4(m.m); _seg.end.set(_seg.start.x, _seg.start.y + h - 2 * r, _seg.start.z); any = true; } }
      for (const t of this.folk.length ? this.posts.concat(this.folk) : this.posts) { const dx = _seg.start.x - t.x, dz = _seg.start.z - t.z, R = r + t.r, d2 = dx * dx + dz * dz; if (d2 > R * R || _seg.start.y > t.y + t.h) continue; const d = Math.sqrt(d2) || 1e-3; const k = (R - d) / d; _seg.start.x += dx * k; _seg.start.z += dz * k; _seg.end.x += dx * k; _seg.end.z += dz * k; this.contacts.push({ n: new THREE.Vector3(dx / d, 0, dz / d), mover: null, ground: false, y: 0, post: t }); any = true; }
      const gy = this.hf.ground(_seg.start.x, _seg.start.z, _seg.start.y); if (_seg.start.y - r < gy) { this.hf.normal(_seg.start.x, _seg.start.z, _n); const pen = gy - (_seg.start.y - r); if (_n.y > GN || pen > 0.6) { _seg.start.y += pen; _seg.end.y += pen; } else { _seg.start.addScaledVector(_n, pen * _n.y); _seg.end.addScaledVector(_n, pen * _n.y); } this.contacts.push({ n: _n.clone(), mover: null, ground: _n.y > GN, y: gy }); any = true; }
      if (!any) break; }
    p.set(_seg.start.x, _seg.start.y - r, _seg.start.z); return this.contacts;
  }
  overlaps(p: THREE.Vector3, r: number, h: number) { const q = p.clone(); const c = this.contacts; this.contacts = []; this.resolve(q, r, h); const hit = this.contacts.length > 0; this.contacts = c; return hit; }
  raycast(o: THREE.Vector3, d: THREE.Vector3, max: number, opt: { terrain?: boolean; movers?: boolean } = {}): Hit | null {
    let best: Hit | null = null; let lim = max; _ray.origin.copy(o); _ray.direction.copy(d);
    for (const c of this.chunks) { if (!_ray.intersectBox(c.box, _v) && !c.box.containsPoint(o)) continue; if (!c.box.containsPoint(o) && _v.distanceTo(o) > lim) continue; const h = c.bvh.raycastFirst(_ray, THREE.DoubleSide, 0, lim) as any; if (h && h.distance < lim) { lim = h.distance; best = { point: h.point.clone(), normal: h.face.normal.clone(), dist: h.distance, mover: null }; } }
    if (opt.movers !== false) for (const m of this.movers) { if (!m.enabled || m.center.distanceTo(o) > m.radius + lim) continue; const r2 = new THREE.Ray().copy(_ray).applyMatrix4(m.inv); const h = m.bvh.raycastFirst(r2, THREE.DoubleSide, 0, Infinity) as any; if (h) { const pt = h.point.clone().applyMatrix4(m.m); const dist = pt.distanceTo(o); if (dist < lim) { lim = dist; best = { point: pt, normal: h.face.normal.clone().transformDirection(m.m), dist, mover: m }; } } }
    if (opt.terrain !== false) { if (d.y < -0.98) { const g = this.hf.ground(o.x, o.z, o.y); const t = o.y - g; if (t >= 0 && t < lim) { lim = t; best = { point: new THREE.Vector3(o.x, g, o.z), normal: this.hf.normal(o.x, o.z), dist: t, mover: null, terrain: true }; } } else { const st = Math.max(0.25, lim / 24); let pt = 0; /* below the surface, but not inside an underground room */ const under = (q: number) => { const y = o.y + d.y * q; return y < this.hf.ground(o.x + d.x * q, o.z + d.z * q, y); }; for (let t = st; t <= lim + st; t += st) { const T = Math.min(t, lim); if (under(T)) { let a = pt, b = T; for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (under(m)) b = m; else a = m; } best = { point: o.clone().addScaledVector(d, a), normal: this.hf.normal(o.x + d.x * a, o.z + d.z * a), dist: a, mover: null, terrain: true }; break; } pt = T; if (T >= lim) break; } } }
    if (best && best.normal.dot(d) > 0) best.normal.negate(); return best;
  }
}
void _inv;
