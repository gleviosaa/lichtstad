import { touchMode } from '../core/touch-mode';
import { free } from '../core/free';
import * as THREE from 'three';
import { SLAB } from './slab';
import { T, TILE_M, LAYERS, type TexName } from '../render/textures';
import { makeMat } from '../render/material';
import { L_SHADOW } from '../render/globals';

type V3 = [number, number, number];
const c0 = new THREE.Color();
// Small material codes and emission weights need no more than half precision.
// Keep positions, UVs and collision data at their original precision.
export function surfaceAttribute(values: number[] | Float32Array) {
  if (!touchMode) return new THREE.Float32BufferAttribute(values, 4);
  const half = new Uint16Array(values.length); for (let k = 0; k < half.length; k++) half[k] = THREE.DataUtils.toHalfFloat(values[k]);
  return new THREE.Float16BufferAttribute(half, 4);
}
/** Numbers in a row that grow in place. Plain arrays left seven gigabytes of litter behind while the city was built. */
class Row<A extends Float32Array | Uint8Array | Uint32Array> {
  private n = 0; constructor(private a: A) {}
  get length() { return this.n; } set length(n: number) { this.room(n); this.n = n; }
  private room(n: number) { if (n <= this.a.length) return; const b = new (this.a.constructor as any)(Math.max(n, this.a.length * 2)) as A; b.set(this.a.subarray(0, this.n) as any); free(this.a); this.a = b; }
  push(...v: number[]) { this.room(this.n + v.length); for (let k = 0; k < v.length; k++) this.a[this.n++] = v[k]; return this.n; }
  two(x: number, y: number) { this.room(this.n + 2); const a = this.a; a[this.n++] = x; a[this.n++] = y; }
  three(x: number, y: number, z: number) { this.room(this.n + 3); const a = this.a; a[this.n++] = x; a[this.n++] = y; a[this.n++] = z; }
  four(x: number, y: number, z: number, w: number) { this.room(this.n + 4); const a = this.a; a[this.n++] = x; a[this.n++] = y; a[this.n++] = z; a[this.n++] = w; }
  /** a copy of exactly what is in it */ get out() { return this.a.slice(0, this.n) as A; }
  /** a look at it, until the next push */ get view() { return this.a.subarray(0, this.n) as A; }
}
const reals = (n = 48) => new Row(new Float32Array(n)), whole = (n = 48) => new Row(new Uint32Array(n));
const indexOf = (r: Row<Uint32Array>, n: number) => new THREE.BufferAttribute(n < 65536 ? new Uint16Array(r.view) : r.out, 1);
class Buf {
  p = reals(); n = reals(); uv = reals(32); c = new Row(new Uint8Array(64)); m = reals(64); i = whole();
  get count() { return this.p.length / 3; }
}
export interface BoxOpt { skip?: string; bevel?: number; solid?: boolean; uv?: number }

/**
 * Procedural architecture kit. Everything is authored in metres; UVs come out in metres too,
 * so any surface can use any baked PBR layer without unwrapping.
 */
export class Geo {
  arch = new Buf(); glass = new Buf(); colP = reals(); colI = whole(); shP = reals(); shI = whole();
  mat = new THREE.Matrix4(); private stack: THREE.Matrix4[] = []; private nm = new THREE.Matrix3(); private flip = false;
  layer = 9; tint: V3 = [255, 255, 255]; ao = 255; emi = 0; seed = 0; nightOnly = 0; solid = true; shadow = true; uvRot = false; uvScale = 1; /** painted street furniture: metal and plaster without plates, rivets or lumps */ sleek = false;
  private v = new THREE.Vector3(); private nv = new THREE.Vector3(); private A = new THREE.Vector3(); private C = new THREE.Vector3(); private N = new THREE.Vector3(); private U = new THREE.Vector3(); private W = new THREE.Vector3();

  // --- state -------------------------------------------------------------
  /** changes every colour that is not lit, so that a whole set of pieces keeps one palette */ tone: ((layer: TexName, hex: number) => number) | null = null;
  use(layer: TexName, hex: number | string = 0xffffff, emi = 0) {
    if (this.tone && !emi && typeof hex === 'number') hex = this.tone(layer, hex);
    this.layer = T[layer]; c0.set(hex as any); this.tint = [c0.r, c0.g, c0.b].map((x) => Math.round(Math.sqrt(Math.min(1, x)) * 255)) as V3; this.emi = emi; return this;
  }
  push() { this.stack.push(this.mat.clone()); return this; }
  pop() { this.mat.copy(this.stack.pop()!); this.sync(); return this; }
  private sync() { this.nm.getNormalMatrix(this.mat); this.flip = this.mat.determinant() < 0; }
  at(x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, s: number | V3 = 1) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')); const sc = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
    this.mat.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, sc)); this.sync(); return this;
  }
  mul(m: THREE.Matrix4) { this.mat.multiply(m); this.sync(); return this; }
  with(x: number, y: number, z: number, ry: number, f: () => void, rx = 0, rz = 0, s: number | V3 = 1) { this.push().at(x, y, z, ry, rx, rz, s); f(); this.pop(); return this; }
  world(x: number, y: number, z: number) { return new THREE.Vector3(x, y, z).applyMatrix4(this.mat); }

  // --- raw emitters ------------------------------------------------------
  private vert(b: Buf, x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number) {
    const p = this.v.set(x, y, z).applyMatrix4(this.mat), n = this.nv.set(nx, ny, nz).applyMatrix3(this.nm).normalize();
    b.p.three(p.x, p.y, p.z); b.n.three(n.x, n.y, n.z); b.uv.two(u * this.uvScale, v * this.uvScale); b.c.four(this.tint[0], this.tint[1], this.tint[2], this.ao); b.m.four(this.layer, this.emi, this.sleek && (this.layer === T.metal || this.layer === T.plaster || this.layer === T.zinc) ? 255 : this.seed, this.nightOnly); return b.count - 1;
  }
  private tri(b: Buf, a: number, c: number, d: number) { this.flip ? b.i.three(a, d, c) : b.i.three(a, c, d); }
  private colQuad(vs: V3[], solid = this.solid) {
if (solid) this.put(vs, this.colP, this.colI); if (this.shadow) this.put(vs, this.shP, this.shI);
  }
  private put(vs: V3[], P: Row<Float32Array>, I: Row<Uint32Array>) {
    const s = P.length / 3; for (let k = 0; k < vs.length; k++) { const q = vs[k], p = this.v.set(q[0], q[1], q[2]).applyMatrix4(this.mat); P.three(p.x, p.y, p.z); } for (let k = 1; k < vs.length - 1; k++) this.flip ? I.three(s, s + k + 1, s + k) : I.three(s, s + k, s + k + 1);
  }
  /** convex polygon, counter-clockwise; planar UVs in metres measured from the first edge */
  poly(vs: V3[], uv0: [number, number] = [0, 0], glass = false, solid?: boolean) {
    const b = glass ? this.glass : this.arch; const l = vs[vs.length - 1], A = this.A.set(vs[0][0], vs[0][1], vs[0][2]), n = this.N.set(vs[1][0], vs[1][1], vs[1][2]).sub(A).cross(this.C.set(l[0], l[1], l[2]).sub(A)).normalize(); if (!isFinite(n.x) || n.lengthSq() < 0.5) return this;
    let U = this.U; if (Math.abs(n.y) > 0.92) U.set(1, 0, 0); else U.set(n.z, 0, -n.x); U.addScaledVector(n, -U.dot(n)).normalize(); let W = this.W.copy(n).cross(U);
    if (this.uvRot) { const t = U; U = W; W = t; }
    const own = uv0[0] === Infinity, ox = own ? A.x : 0, oy = own ? A.y : 0, oz = own ? A.z : 0, u0 = own ? 0 : uv0[0], w0 = own ? 0 : uv0[1], id = b.count;
    for (let k = 0; k < vs.length; k++) { const q = vs[k], x = q[0] - ox, y = q[1] - oy, z = q[2] - oz; this.vert(b, q[0], q[1], q[2], n.x, n.y, n.z, x * U.x + y * U.y + z * U.z + u0, x * W.x + y * W.y + z * W.z + w0); }
    for (let k = 1; k < vs.length - 1; k++) this.tri(b, id, id + k, id + k + 1);
    if (!glass || solid) this.colQuad(vs, solid ?? this.solid); return this;
  }
  quad(a: V3, b: V3, c: V3, d: V3, glass = false, solid?: boolean) { return this.poly([a, b, c, d], [0, 0], glass, solid); }

  // --- primitives --------------------------------------------------------
  /** box from its bottom centre */
  box(x: number, y: number, z: number, w: number, h: number, d: number, o: BoxOpt = {}) {
    /* the grain of wood runs along a post or a beam, never across it */ const w0 = this.uvRot, wd = this.layer === T.wood, up = wd && h > 1.5 * Math.max(w, d), al = wd && !up && d > 1.3 * w; const side = () => { this.uvRot = w0 || up; }, flat = () => { this.uvRot = w0 || al; };
    const s0 = this.solid; if (o.solid !== undefined) this.solid = o.solid; const hw = w / 2, hd = d / 2, b = Math.min(o.bevel || 0, w * 0.4, d * 0.4, h * 0.4), k = o.skip || ''; const y1 = y + h; const e = (sx: number, sy: number, sz: number, bx: number, by: number, bz: number): V3 => [x + sx * (hw - bx), sy ? y1 - by : y + by, z + sz * (hd - bz)];
    if (b > 0) {
      const g = b; const vis = () => { flat(); if (!k.includes('t')) this.quad(e(-1, 1, 1, g, 0, g), e(1, 1, 1, g, 0, g), e(1, 1, -1, g, 0, g), e(-1, 1, -1, g, 0, g)); if (!k.includes('b')) this.quad(e(-1, 0, -1, g, 0, g), e(1, 0, -1, g, 0, g), e(1, 0, 1, g, 0, g), e(-1, 0, 1, g, 0, g));
        side(); for (const [sx, sz] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) { const R = (a: number): [number, number] => (sx === 0 ? [a * sz, sz] : [sx, -a * sx]); const L = R(-1), Q = R(1); const bx = sx ? 0 : g, bz = sz ? 0 : g; this.quad(e(L[0], 0, L[1], bx, g, bz), e(Q[0], 0, Q[1], bx, g, bz), e(Q[0], 1, Q[1], bx, g, bz), e(L[0], 1, L[1], bx, g, bz));
          this.quad(e(L[0], 1, L[1], bx, g, bz), e(Q[0], 1, Q[1], bx, g, bz), e(Q[0], 1, Q[1], g, 0, g), e(L[0], 1, L[1], g, 0, g)); this.quad(e(L[0], 0, L[1], g, 0, g), e(Q[0], 0, Q[1], g, 0, g), e(Q[0], 0, Q[1], bx, g, bz), e(L[0], 0, L[1], bx, g, bz)); }
        for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]] as const) { const p = e(sx, 0, sz, g, g, 0), q = e(sx, 0, sz, 0, g, g), p1 = e(sx, 1, sz, g, g, 0), q1 = e(sx, 1, sz, 0, g, g), t = e(sx, 1, sz, g, 0, g), bt = e(sx, 0, sz, g, 0, g); const f = sx * sz > 0; f ? this.quad(p, q, q1, p1) : this.quad(q, p, p1, q1); f ? this.poly([p1, q1, t]) : this.poly([q1, p1, t]); f ? this.poly([q, p, bt]) : this.poly([p, q, bt]); } };
      const sh = this.shadow, so = this.solid; this.shadow = false; this.solid = false; vis(); this.shadow = sh; this.solid = so; this.boxCol(x, y, z, w, h, d);
    } else {
      const a = -hw + x, c = hw + x, f = hd + z, r = -hd + z; side();
      if (!k.includes('f')) this.quad([a, y, f], [c, y, f], [c, y1, f], [a, y1, f]); if (!k.includes('k')) this.quad([c, y, r], [a, y, r], [a, y1, r], [c, y1, r]); if (!k.includes('r')) this.quad([c, y, f], [c, y, r], [c, y1, r], [c, y1, f]);
      if (!k.includes('l')) this.quad([a, y, r], [a, y, f], [a, y1, f], [a, y1, r]); flat(); if (!k.includes('t')) this.quad([a, y1, f], [c, y1, f], [c, y1, r], [a, y1, r]); if (!k.includes('b')) this.quad([a, y, r], [c, y, r], [c, y, f], [a, y, f]);
    }
    this.solid = s0; this.uvRot = w0; return this;
  }
  boxCol(x: number, y: number, z: number, w: number, h: number, d: number) {
    const a = x - w / 2, c = x + w / 2, f = z + d / 2, r = z - d / 2, t = y + h; this.colQuad([[a, y, f], [c, y, f], [c, t, f], [a, t, f]]); this.colQuad([[c, y, r], [a, y, r], [a, t, r], [c, t, r]]); this.colQuad([[c, y, f], [c, y, r], [c, t, r], [c, t, f]]);
    this.colQuad([[a, y, r], [a, y, f], [a, t, f], [a, t, r]]); this.colQuad([[a, t, f], [c, t, f], [c, t, r], [a, t, r]]); this.colQuad([[a, y, r], [c, y, r], [c, y, f], [a, y, f]]); return this;
  }
  /** surface of revolution; profile = [radius, y] from bottom to top, smooth unless `hard` */
  lathe(prof: [number, number][], seg = 24, a0 = 0, a1 = Math.PI * 2, o: { hard?: boolean; glass?: boolean; solid?: boolean; inside?: boolean } = {}) {
    const b = o.glass ? this.glass : this.arch; const len: number[] = [0]; for (let i = 1; i < prof.length; i++) len.push(len[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));
    const sN = (i: number) => { const p = prof[Math.max(0, i)], q = prof[Math.min(prof.length - 1, i + 1)]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; }; const s = o.inside ? -1 : 1; const rm = Math.max(...prof.map((p) => p[0]));
    for (let i = 0; i < prof.length - 1; i++) { const n1 = sN(i); const na = o.hard || i === 0 ? n1 : avg(sN(i - 1), n1), nb = o.hard || i === prof.length - 2 ? n1 : avg(n1, sN(i + 1)); const base = b.count;
      for (let k = 0; k <= seg; k++) { const a = a0 + ((a1 - a0) * k) / seg, c = Math.cos(a), q = Math.sin(a); for (let e = 0; e < 2; e++) { const pi = i + e, nn = e ? nb : na; this.vert(b, prof[pi][0] * c, prof[pi][1], prof[pi][0] * q, nn[0] * c * s, nn[1] * s, nn[0] * q * s, this.layer === T.wood ? len[pi] : -a * rm, this.layer === T.wood ? a * rm : len[pi]); } }
      for (let k = 0; k < seg; k++) { const p = base + k * 2; if (s > 0) { this.tri(b, p, p + 1, p + 2); this.tri(b, p + 1, p + 3, p + 2); } else { this.tri(b, p, p + 2, p + 1); this.tri(b, p + 1, p + 2, p + 3); } }
      const cs = Math.min(seg, 20); if ((o.solid ?? this.solid) || this.shadow) for (let k = 0; k < cs; k++) { const A = a0 + ((a1 - a0) * k) / cs, B = a0 + ((a1 - a0) * (k + 1)) / cs; const P = (r: V3[] | any, a: number, pi: number): V3 => [prof[pi][0] * Math.cos(a), prof[pi][1], prof[pi][0] * Math.sin(a)]; const vs = [P(0, A, i), P(0, A, i + 1), P(0, B, i + 1), P(0, B, i)]; this.colQuad(s > 0 ? vs : vs.reverse(), o.solid ?? this.solid); } }
    return this;
  }
  cyl(x: number, y: number, z: number, r0: number, r1: number, h: number, seg = 16, o: { cap?: boolean; solid?: boolean } = {}) {
    this.push().at(x, y, z); const c = o.cap !== false; const e = 1e-4; const pr: [number, number][] = c ? [[e, 0], [r0, 0], [r1, h], [e, h]] : [[r0, 0], [r1, h]]; this.lathe(pr, seg, 0, Math.PI * 2, { hard: true, solid: o.solid }); this.smoothLast; this.pop(); return this;
  }
  private smoothLast = 0;
  /** straight strut between two points */
  strut(a: THREE.Vector3 | V3, b: THREE.Vector3 | V3, r: number, seg = 8, o: { solid?: boolean; square?: boolean } = {}) {
    const A = Array.isArray(a) ? new THREE.Vector3(...a) : a, B = Array.isArray(b) ? new THREE.Vector3(...b) : b; const d = B.clone().sub(A), L = d.length(); if (L < 1e-4) return this; const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    this.push().mul(new THREE.Matrix4().compose(A, q, new THREE.Vector3(1, 1, 1))); if (o.square) this.box(0, 0, 0, r * 2, L, r * 2, { solid: o.solid }); else this.cyl(0, 0, 0, r, r, L, seg, { solid: o.solid }); this.pop(); return this;
  }
  /** tube along a polyline */
  tube(pts: THREE.Vector3[], r: number | ((t: number) => number), seg = 8, o: { solid?: boolean; closed?: boolean } = {}) {
    const n = pts.length; const R = typeof r === 'number' ? () => r : r; let up = new THREE.Vector3(0, 1, 0); const base = this.arch.count; let len = 0; const rings: V3[][] = [];
    for (let i = 0; i < n; i++) { const p = pts[i]; const d = pts[o.closed ? (i + 1) % n : Math.min(n - 1, i + 1)].clone().sub(pts[o.closed ? (i - 1 + n) % n : Math.max(0, i - 1)]).normalize(); if (Math.abs(d.dot(up)) > 0.95) up = new THREE.Vector3(1, 0, 0); const s = up.clone().cross(d).normalize(), t = d.clone().cross(s); up = t.clone(); if (i) len += p.distanceTo(pts[i - 1]); const rad = R(i / (n - 1)); const ring: V3[] = [];
      for (let k = 0; k <= seg; k++) { const a = (k / seg) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); const nx = s.x * c + t.x * q, ny = s.y * c + t.y * q, nz = s.z * c + t.z * q; this.vert(this.arch, p.x + nx * rad, p.y + ny * rad, p.z + nz * rad, nx, ny, nz, this.layer === T.wood ? len : (k / seg) * Math.PI * 2 * rad, this.layer === T.wood ? (k / seg) * Math.PI * 2 * rad : len); if (k < seg) ring.push([p.x + nx * rad, p.y + ny * rad, p.z + nz * rad]); } rings.push(ring); }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = base + i * (seg + 1) + k, b = a + 1, c = a + seg + 1, d = c + 1; this.tri(this.arch, a, b, c); this.tri(this.arch, b, d, c); const k2 = (k + 1) % seg; this.colQuad([rings[i][k], rings[i][k2], rings[i + 1][k2], rings[i + 1][k]], o.solid ?? this.solid); }
    return this;
  }
  /** extrude an outline [x, y] along z, centred */
  extrude(out: [number, number][], depth: number, z = 0, o: { caps?: boolean; solid?: boolean } = {}) {
    const n = out.length, a = z + depth / 2, b = z - depth / 2; const s0 = this.solid; if (o.solid !== undefined) this.solid = o.solid; let area = 0; for (let i = 0; i < n; i++) { const p = out[i], q = out[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; } const P = area < 0 ? [...out].reverse() : out;
    for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; this.quad([p[0], p[1], a], [p[0], p[1], b], [q[0], q[1], b], [q[0], q[1], a]); }
    if (o.caps !== false) { const tri = THREE.ShapeUtils.triangulateShape(P.map((p) => new THREE.Vector2(p[0], p[1])), []); for (const t of tri) { const [i, j, k] = t; this.poly([[P[i][0], P[i][1], a], [P[j][0], P[j][1], a], [P[k][0], P[k][1], a]]); this.poly([[P[k][0], P[k][1], b], [P[j][0], P[j][1], b], [P[i][0], P[i][1], b]]); } }
    this.solid = s0; return this;
  }
  /** extrude a footprint [x, z] upwards */
  slab(out: [number, number][], y: number, h: number, o: { solid?: boolean; caps?: boolean } = {}) { this.push().mul(new THREE.Matrix4().makeRotationX(Math.PI / 2)); this.extrude(out.map(([x, z]) => [x, z]), h, -(y + h / 2), o); this.pop(); return this; }
  sphere(x: number, y: number, z: number, r: number, seg = 20, o: { solid?: boolean; squash?: number; from?: number; to?: number; glass?: boolean } = {}) { const p: [number, number][] = []; const n = Math.ceil(seg / 2); const f = o.from ?? -Math.PI / 2, t = o.to ?? Math.PI / 2; for (let i = 0; i <= n; i++) { const a = f + ((t - f) * i) / n; p.push([Math.max(1e-4, Math.cos(a) * r), Math.sin(a) * r * (o.squash ?? 1)]); } this.push().at(x, y, z); this.lathe(p, seg, 0, Math.PI * 2, { solid: o.solid, glass: o.glass }); this.pop(); return this; }
  /** merge an indexed triangle soup (already in local space) */
  raw(pos: ArrayLike<number>, nrm: ArrayLike<number>, index: ArrayLike<number>, o: { solid?: boolean; uvScale?: number } = {}) {
    const base = this.arch.count; for (let i = 0; i < pos.length; i += 3) { const ax = Math.abs(nrm[i]), ay = Math.abs(nrm[i + 1]), az = Math.abs(nrm[i + 2]); const uv = ay > ax && ay > az ? [pos[i], pos[i + 2]] : ax > az ? [pos[i + 2], pos[i + 1]] : [pos[i], pos[i + 1]]; this.vert(this.arch, pos[i], pos[i + 1], pos[i + 2], nrm[i], nrm[i + 1], nrm[i + 2], uv[0], uv[1]); }
    for (let i = 0; i < index.length; i += 3) this.tri(this.arch, base + index[i], base + index[i + 1], base + index[i + 2]);
    const g = (k: number): V3 => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]]; for (let i = 0; i < index.length; i += 3) this.colQuad([g(index[i]), g(index[i + 1]), g(index[i + 2])], o.solid ?? this.solid); return this;
  }

  /** After all meshes and colliders have copied their data, drop the authoring arrays. */
  releaseBuffers() {
    this.arch = new Buf();
    this.glass = new Buf();
    this.colP = reals(); this.colI = whole();
    this.shP = reals(); this.shI = whole();
  }
  // --- output ------------------------------------------------------------
  static mk(b: Buf) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(b.p.out, 3)); const n8 = new Int8Array(b.count * 4), N = b.n.view; for (let i = 0; i < b.count; i++) { n8[i * 4] = Math.round(N[i * 3] * 127); n8[i * 4 + 1] = Math.round(N[i * 3 + 1] * 127); n8[i * 4 + 2] = Math.round(N[i * 3 + 2] * 127); }
    const ib = new THREE.InterleavedBuffer(n8, 4); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 0, true)); g.setAttribute('aUv', new THREE.BufferAttribute(b.uv.out, 2)); g.setAttribute('aCol', new THREE.BufferAttribute(b.c.out, 4, true)); g.setAttribute('aMat', surfaceAttribute(touchMode ? b.m.view : b.m.out)); g.setIndex(indexOf(b.i, b.count)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
  colliderGeometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.colP.out, 3)); g.setIndex(indexOf(this.colI, this.colP.length / 3)); return g; }
  build(o: { shadow?: 'visual' | 'proxy' | 'none' } = {}) {
    const grp = new THREE.Group(); const sh = o.shadow || 'visual';
    if (this.arch.i.length) { const m = new THREE.Mesh(Geo.mk(this.arch), archMat()); m.castShadow = sh === 'visual'; grp.add(m); }
    if (this.glass.i.length) { const m = new THREE.Mesh(Geo.mk(this.glass), glassMat()); grp.add(m); }
    if (sh === 'proxy' && this.shI.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.shP.out, 3)); g.setIndex(indexOf(this.shI, this.shP.length / 3)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, proxyMat); m.castShadow = true; m.layers.set(L_SHADOW); (m as any).isProxy = true; grp.add(m); }
    return grp;
  }
}
const avg = (a: number[], b: number[]) => { const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
const proxyMat = new THREE.MeshBasicMaterial(); (proxyMat as any).depthMat = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });

// --- the two materials that render the whole built environment --------------
const PARS_V = 'attribute vec2 aUv; attribute vec4 aCol; attribute vec4 aMat; varying vec2 vUvM; varying vec4 vCol; flat varying vec4 vMat;';
const PARS_F = `varying vec2 vUvM; varying vec4 vCol; flat varying vec4 vMat; const float TILE[${LAYERS}]=float[${LAYERS}](${TILE_M.map((x) => x.toFixed(3)).join(',')});`;
let _arch: any, _glass: any;
export function archMat() {
  return (_arch ??= makeMat({ indoor: true,
    name: 'arch', params: { side: THREE.FrontSide }, vertPars: PARS_V + 'flat varying float vSig;', vert: `vUvM=aUv; vCol=aCol; vMat=aMat; vSig=1.;
#ifdef USE_INSTANCING
 if(aMat.w>1.5){ // traffic lights: same clock as src/game/traffic.ts
  vec3 fw=mat3(instanceMatrix)[2]; float u=fract(uTime/34.+(abs(fw.z)>abs(fw.x)?0.:.5)); float st=u<.40?4.:u<.46?3.:2.; vSig=abs(st-aMat.w)<.5?1.:.03; }
#endif`, vertWorld: `if(abs(aMat.z-${SLAB}.)<.5) gl_Position=projectionMatrix*vec4((viewMatrix*wP).xyz*1.03,1.);`, fragPars: PARS_F + 'uniform vec3 uGap[16]; uniform float uGapN; flat varying float vSig; vec3 tsN; vec2 tuv;',
    surface: /* glsl */ `
      int L=int(vMat.x+.5); tuv=vUvM/TILE[L]; if(L==${T.hedge}&&uGapN>.5){ /* a car went through here */ float w=.16*(vn2(vWPos.xy*6.+vWPos.z*5.)-.5); for(int i=0;i<16;i++){ if(float(i)>=uGapN) break; if(distance(vWPos.xz,uGap[i].xy)+w<uGap[i].z) discard; } } vec4 a=texture(uTexA,vec3(tuv,float(L))),b=texture(uTexB,vec3(tuv,float(L))); vec3 tint=vCol.rgb*vCol.rgb; float cd=distance(cameraPosition,vWPos); if(L==${T.hedge}){ /* close by, real leaves stand in front of the painted ones: those are the dark inside of the hedge */ float hn0=1.-smoothstep(14.,33.,cd); a.rgb*=1.-.55*hn0; }
      bool slick=vMat.z>254.5; if(slick){ /* a sprayed coat: the mean of the surface, a trace of orange peel, thin scratches */ a=textureLod(uTexA,vec3(.5,.5,float(L)),12.); b=textureLod(uTexB,vec3(.5,.5,float(L)),12.); float near=smoothstep(9.,2.,cd); b.rg=vec2(.5)+(vec2(vn2(vUvM*310.),vn2(vUvM*310.+7.))-.5)*.035*near; b.b=(L==${T.metal}||L==${T.zinc}?.40:.34)+.16*vn2(vUvM*vec2(9.,3.)); b.a=1.; float sc=smoothstep(.985,1.,vn2(vUvM*vec2(26.,190.)))*near; a.rgb*=1.+.35*sc; b.b+=.2*sc; }
      vec3 al=a.rgb*a.rgb; diffuseColor.rgb=al*tint; tsN=vec3((b.rg*2.-1.)*mix(1.,.45,smoothstep(40.,200.,cd)),1.); tsN.z=sqrt(max(.1,1.-dot(tsN.xy,tsN.xy))); gRough=b.b; gAO=b.a*vCol.a;
      gMetal=L==${T.zinc}?.75:(L==${T.metal}?.85:(L==${T.brass}?1.:0.)); if(slick) gMetal*=.4;
      if(!slick&&L!=${T.hedge}&&L!=${T.bark}) fineLayer(vUvM,dFdx(vUvM),dFdy(vUvM),L==${T.wood}?1:(L==${T.zinc}||L==${T.metal}||L==${T.brass})?2:0,cd,12.,(L==${T.plaster}?.35:.8)*(uIn>.5?.35:1.),diffuseColor.rgb,tsN.xy,gRough);
      if(uIn>.5){ /* kept rooms: no rain stains; painted walls are smooth, boards are planed, and a waxed floor shows what stands on it */
        tsN.xy*=L==${T.wood}?.22:L==${T.plaster}?.10:1.; if(L==${T.plaster}) diffuseColor.rgb=mix(textureLod(uTexA,vec3(.5,.5,float(L)),9.).rgb*textureLod(uTexA,vec3(.5,.5,float(L)),9.).rgb*tint,diffuseColor.rgb,.10);
        if(vWNrm.y>.95&&(L==${T.wood}||L==${T.slabs})&&uFx>1.5){ gRough*=.62; gMirror=.44+.12*vn2(vWPos.xz*2.); } }
      else {
      // weathering that ignores UV seams: large soft stains, rain streaks, splash zone, moss on ledges
      float n=fbm2(vec2(vWPos.x+vWPos.z,vWPos.y*.35)*.35); float str=vn2(vec2((vWPos.x-vWPos.z)*3.1,vWPos.y*.18)); float hg=vWPos.y-vGround;
      diffuseColor.rgb*=.78+.40*n; diffuseColor.rgb*=1.-.22*smoothstep(.55,.95,str)*(1.-abs(vWNrm.y));
      float spl=smoothstep(1.3,.0,hg+n*.9-.3)*step(-.5,hg); diffuseColor.rgb*=1.-.38*spl*(1.-gMetal);
      float moss=smoothstep(.62,.95,vWNrm.y)*smoothstep(.52,.74,fbm2(vWPos.xz*.8+vWPos.y))*(1.-gMetal)*step(1.5,hg); if(L==${T.wood}||L==${T.leather}) moss*=.2; if(L==${T.asphalt}||L==${T.plaster}) moss*=.12; /* wheels and brooms keep these clean */ diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.06,.085,.024),moss*.6); }
      gEmi=tint*vMat.y*mix(.55,1.,uNight)*(vMat.w>1.5?vSig:mix(1.,max(uLampI,.02),vMat.w));`,
    normal: 'normal=perturbN(normal,tsN,tuv);',
  }));
}
export function glassMat() {
  return (_glass ??= makeMat({
    name: 'glass', physical: true, params: { roughness: 0.05, metalness: 0, ior: 2.25 }, vertPars: PARS_V, vert: 'vUvM=aUv; vCol=aCol; vMat=aMat;', fragPars: PARS_F + 'float gRoom; vec3 gTilt=vec3(0.);',
    surface: /* glsl */ `
      // interior mapping: every pane looks into a small ray-traced room
      diffuseColor.rgb=vec3(.01); gRough=.045+.05*vn2(vUvM*1.7); gAO=1.;
      vec3 N0=normalize(vWNrm); vec3 px=dFdx(vWPos),py=dFdy(vWPos); vec2 ux=dFdx(vUvM),uy=dFdy(vUvM); float det=ux.x*uy.y-ux.y*uy.x; vec3 Tn=normalize((px*uy.y-py*ux.y)*sign(det)),Bn=normalize((py*ux.x-px*uy.x)*sign(det));
      vec3 V=normalize(vWPos-cameraPosition); vec3 d=vec3(dot(V,Tn),dot(V,Bn),max(-dot(V,N0),.05)); vec3 R=vec3(3.3,3.0,5.); vec2 cell=floor(vUvM/R.xy); vec3 p=vec3(vUvM-cell*R.xy,0.); float s=h12(cell+vMat.z*17.13); float s2=h12(cell*1.7+vMat.z*5.1+3.);
      vec3 t3=(mix(vec3(0.),R,step(0.,d))-p)/(d+vec3(1e-5)); t3.z=(R.z-0.)/d.z; float t=min(min(t3.x,t3.y),t3.z); vec3 h=p+d*t; vec3 wall=mix(vec3(.62,.56,.47),mix(vec3(.45,.52,.55),vec3(.60,.38,.30),step(.6,s2)),step(.45,s2)); vec3 col;
      if(t==t3.y) col=d.y<0.?vec3(.30,.20,.13)*(.8+.4*step(.5,fract(h.x*2.))):vec3(.75); else col=wall; if(t==t3.z){ vec2 pc=abs(vec2(h.x-R.x*(.3+.4*s),h.y-1.75)); if(max(pc.x*.8,pc.y)<.42) col=mix(vec3(.12),h33(vec3(cell,3.))*.7,step(max(pc.x*.8,pc.y),.37)); if(h.y<.85&&abs(h.x-R.x*.5)<1.) col=vec3(.16,.13,.12)+.12*s; }
      float ao=smoothstep(0.,.8,min(min(h.x,R.x-h.x),min(h.y,R.y-h.y)))*.5+.5; float fall=1./(1.+h.z*h.z*.10);
      float on=step(1.-.52*uNight*uPower,s)*smoothstep(0.,.3,uNight); vec3 lampC=mix(vec3(1.,.62,.28),vec3(1.,.84,.60),s2); vec3 lit=col*ao*(lampC*on*(1.5+1.4*h13(vec3(cell,9.)))+uSunCol*.045*fall+vec3(.11,.135,.17)*fall*(1.-uNight*.97));
      float cur=step(.55,s2)*smoothstep(.0,.03,.34+.10*sin(p.y*.8+s*6.)-min(p.x,R.x-p.x)); lit=mix(lit,vec3(.62,.58,.52)*(.55+.45*sin(p.x*48.))*(lampC*on*.7+uSunCol*.05+vec3(.05)*(1.-uNight*.9)),cur);
      float blind=step(.78,s)*step(R.y*(.45+.4*s2),p.y); lit=mix(lit,vec3(.55)*(uSunCol*.05+lampC*on*.45+.05*(1.-uNight*.9)),blind);
      float fr=pow(1.-clamp(dot(-V,N0),0.,1.),4.); vec3 tint=vCol.rgb*vCol.rgb; gEmi=lit*tint*(1.-fr)*.9+tint*vMat.y;
      if(vMat.w>4.5){ // leaded church glass: small quarries of old glass in lead, a coloured border, dim from outside, lit from within at night
        vec2 u=vUvM; vec2 w2=fwidth(u)+1e-4; float px1=max(w2.x,w2.y); vec2 q=vec2(u.x/.17+u.y/.26,u.x/.17-u.y/.26); vec2 id=floor(q),f=fract(q); vec2 e=min(f,1.-f); float ld=min(e.x,e.y)*.142; float lead=1.-smoothstep(.0055,.0055+px1,ld); lead*=mix(1.,.35,smoothstep(.02,.07,px1)); float bar=1.-smoothstep(.012,.012+px1,abs(fract(u.y/.92+.5)-.5)*.92); lead=max(lead,bar);
        float r=h12(id+vMat.z*31.),r2=h12(id*1.7+9.); float med=length(vec2(fract(u.x/1.36+.5)-.5,(fract(u.y/2.76)-.5)*2.03)*1.36); vec3 g0=mix(vec3(.62,.66,.52),vec3(.72,.70,.50),r); vec3 g1=r<.30?vec3(.05,.12,.55):r<.52?vec3(.55,.05,.05):r<.70?vec3(.70,.42,.06):r<.85?vec3(.06,.34,.16):vec3(.45,.55,.62); float col1=max(smoothstep(.40,.38,med),step(.86,r2)); vec3 gl=mix(g0,g1,col1)*(.75+.5*r2);
        diffuseColor.rgb=mix(gl*.045,vec3(.055,.057,.06),lead); gRough=mix(.10+.16*r,.62,lead); gEmi=gl*(1.-lead)*((uSunCol*.010+vec3(.012,.015,.02)*(1.-uNight))+vec3(1.,.66,.34)*uNight*.55*(.7+.3*vn2(u*.7))); gTilt=(1.-lead)*((r-.5)*.05*Tn+(r2-.5)*.05*Bn); } `,
    normal: 'normal=normalize(normal+mat3(viewMatrix)*gTilt);',
  }));
}
