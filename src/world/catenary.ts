import { touchMode } from '../core/touch-mode';
import * as THREE from 'three';
import { Geo, archMat } from './geo';
import { ID, type Heightfield } from './heightfield';
import { RAIL, type Edge, type Roads } from './roads';
import { makeMat } from '../render/material';
import { EX, G, HX } from '../render/globals';

/** Overhead line of the railway: portals over the real tracks, a contact wire 5.5 m above the rails, a carrying wire with droppers above it. */
interface Hold { e: Edge; s: number; x: number; z: number; y: number }
interface Portal { x: number; z: number; nx: number; nz: number; lo: number; hi: number; /** ground at both feet */ fl: number; fh: number; top: number; h: Hold[]; v: number[]; bare: boolean }
interface Cell { P: Portal[]; W: number[]; x: number; z: number; o: THREE.Group | null }
const CELL = 192, STEP = 54, HEAD = 0.29, WIRE = 5.5 + HEAD, CARRY = 6.85 + HEAD, BEAM = 7.55 + HEAD, REACH = touchMode ? 300 : 760;
const FOOT_OK = new Set<number>([ID.none, ID.rail, ID.gravel, ID.dirt, ID.grass, ID.meadow, ID.shrub, ID.forest, ID.yard, ID.sand, ID.tiles, ID.concrete, ID.flower]);
/** Height of the track along a way with ground heights Y at distances D. Under a viaduct the ground falls to the street and the track does not: hollows of up to a quarter of a kilometre that are more than two metres deep are bridged. */
export function trackLevel(D: ArrayLike<number>, Y: number[], w = 135) {
  const n = Y.length, win = (A: number[], f: (a: number, b: number) => number) => { const o = new Array<number>(n); for (let i = 0; i < n; i++) { let v = A[i]; for (let j = i - 1; j >= 0 && D[i] - D[j] < w; j--) v = f(v, A[j]); for (let j = i + 1; j < n && D[j] - D[i] < w; j++) v = f(v, A[j]); o[i] = v; } return o; };
  const C = win(win(Y, Math.max), Math.min), o = Y.slice(); for (let i = 0; i < n; ) { if (C[i] - Y[i] < 0.25) { i++; continue; } let e = i, deep = 0; while (e < n && C[e] - Y[e] >= 0.25) deep = Math.max(deep, C[e] - Y[e++]); if (deep > 2 && i > 0 && e < n) for (let q = i; q < e; q++) o[q] = C[q]; i = e; } return o;
}
/** a wire is thinner than a pixel most of the time: it is drawn one pixel wide and only as often as it really covers that pixel */
let _wm: THREE.Material;
export const wireMat = () => (_wm ??= makeMat({ name: 'wire', noShadow: true, params: { side: THREE.DoubleSide }, uniforms: { uCam: G.uCam, uResV: G.uResV, uFrame: G.uFrame }, vertPars: 'attribute vec3 aB; attribute vec4 aE; uniform vec3 uCam; uniform vec2 uResV; flat varying float vCov; varying float vSide;',
  vert: 'vec3 wa=mix(position,aB,aE.y),wt=normalize(aB-position),wv=(modelMatrix*vec4(wa,1.)).xyz-uCam; float wd=length(wv),px=2.*wd/(projectionMatrix[1][1]*uResV.y),wr=max(aE.z,px*.62); vCov=min(1.,aE.z/wr); vSide=aE.x; vec3 ws=normalize(cross(wt,wv)+1e-5); transformed=wa+ws*aE.x*wr; objectNormal=normalize(-wv);',
  fragPars: 'uniform float uFrame; flat varying float vCov; varying float vSide;', surface: 'float wh=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy)+mod(uFrame,16.)*5.588238,vec2(.06711056,.00583715)))); if(wh>vCov*1.15) discard; diffuseColor.rgb=vec3(.055,.05,.045); gRough=.6; gAO=1.;' } as any));
export function wireGeo(W: number[], ox = 0, oz = 0) {
  const n = W.length / 7, A = new Float32Array(n * 12), B = new Float32Array(n * 12), E = new Float32Array(n * 16), N = new Float32Array(n * 12), I = new Uint32Array(n * 6); const bx = new THREE.Box3(), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { const q = i * 7; for (let k = 0; k < 4; k++) { A.set([W[q] - ox, W[q + 1], W[q + 2] - oz], i * 12 + k * 3); B.set([W[q + 3] - ox, W[q + 4], W[q + 5] - oz], i * 12 + k * 3); E.set([k & 1 ? 1 : -1, k >> 1, W[q + 6], 0], i * 16 + k * 4); N[i * 12 + k * 3 + 1] = 1; } I.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6); bx.expandByPoint(v.set(W[q] - ox, W[q + 1], W[q + 2] - oz)); bx.expandByPoint(v.set(W[q + 3] - ox, W[q + 4], W[q + 5] - oz)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(A, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aB', new THREE.BufferAttribute(B, 3)); g.setAttribute('aE', new THREE.BufferAttribute(E, 4)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.boundingBox = bx; g.boundingSphere = bx.getBoundingSphere(new THREE.Sphere()); return g;
}

export class Catenary {
  group = new THREE.Group(); /** boxes of the masts for the physics */ masts: THREE.BufferGeometry | null = null; count = 0; private cells = new Map<number, Cell>(); private holds = new Map<Edge, Hold[]>(); private seg = new Map<number, [Edge, number][]>(); private t = 0;
  constructor(private r: Roads, private hf: Heightfield, /** under the station roof */ private roof: (x: number, z: number) => boolean, solid: (x: number, y: number, z: number) => boolean) { this.group.name = 'catenary'; this.plan(solid); this.string(); }
  private cell(x: number, z: number) { const i = Math.floor(x / CELL), j = Math.floor(z / CELL), k = (i + 500) * 1000 + j + 500; let c = this.cells.get(k); if (!c) this.cells.set(k, (c = { P: [], W: [], x: (i + 0.5) * CELL, z: (j + 0.5) * CELL, o: null })); return c; }
  private at(e: Edge, s: number) { let k = 0; const n = e.D.length; while (k < n - 2 && e.D[k + 1] < s) k++; const u = (s - e.D[k]) / Math.max(1e-6, e.D[k + 1] - e.D[k]), dx = e.P[k * 2 + 2] - e.P[k * 2], dz = e.P[k * 2 + 3] - e.P[k * 2 + 1], l = Math.hypot(dx, dz) || 1; return { x: e.P[k * 2] + dx * u, z: e.P[k * 2 + 1] + dz * u, tx: dx / l, tz: dz / l }; }
  /** every track that a line square to the rails meets, nearest first on either side */
  private across(x: number, z: number, nx: number, nz: number) {
    const o: { e: Edge; s: number; v: number }[] = [], seen = new Set<string>(); for (let v = -64; v <= 64; v += 16) for (const [e, i] of this.seg.get(this.key(x + nx * v, z + nz * v)) || []) { const id = e.i + ':' + i; if (seen.has(id)) continue; seen.add(id); const x0 = e.P[i * 2] - x, z0 = e.P[i * 2 + 1] - z, x1 = e.P[i * 2 + 2] - x, z1 = e.P[i * 2 + 3] - z; const a = -x0 * nz + z0 * nx, b = -x1 * nz + z1 * nx; if (a * b > 0 || a === b) continue; const u = a / (a - b), dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1; if (Math.abs((-dx * nz + dz * nx) / l) < 0.8) continue; const v2 = (x0 + dx * u) * nx + (z0 + dz * u) * nz; if (Math.abs(v2) < 60) o.push({ e, s: e.D[i] + l * u, v: v2 }); }
    return o.sort((p, q) => p.v - q.v);
  }
  /** height of the rails at one place, from the ground half a kilometre around it */
  private level(e: Edge, s: number) {
    const hf = this.hf, side = (d: number) => { const D: number[] = [], Y: number[] = []; let f = e, fd = d, at = s, run = 0; for (let k = 0; k < 42; k++) { at += fd * 6.5; run += 6.5; let guard = 0; while ((at > f.L || at < 0) && guard++ < 8) { const over = at < 0 ? -at : at - f.L, n = fd > 0 ? f.b : f.a, t = this.at(f, fd > 0 ? f.L : 0); let b: Edge | null = null, bd = 0.9, bs = 1; for (const q of this.r.at[n]) { if (q === f || q.k !== RAIL) continue; const qd = q.a === n ? 1 : -1, u = this.at(q, qd > 0 ? 0 : q.L), c = (t.tx * u.tx + t.tz * u.tz) * fd * qd; if (c > bd) { bd = c; b = q; bs = qd; } } if (!b) return { D, Y }; f = b; fd = bs; at = bs > 0 ? over : b.L - over; } const p = this.at(f, at); D.push(run); Y.push(hf.at(p.x, p.z)); } return { D, Y }; };
    const p = this.at(e, s), a = side(-1), b = side(1), D = [...a.D.map((v) => -v).reverse(), 0, ...b.D], Y = [...a.Y.reverse(), hf.at(p.x, p.z), ...b.Y]; return trackLevel(D, Y)[a.D.length];
  }
  private key(x: number, z: number) { return (Math.floor(x / 32) + 2000) * 10000 + Math.floor(z / 32) + 2000; }
  private plan(solid: (x: number, y: number, z: number) => boolean) {
    const E = this.r.E.filter((e) => e.k === RAIL).sort((a, b) => b.L - a.L), hf = this.hf; const boxes: number[] = [];
    for (const e of E) for (let i = 0; i < e.D.length - 1; i++) { const x0 = e.P[i * 2], z0 = e.P[i * 2 + 1], x1 = e.P[i * 2 + 2], z1 = e.P[i * 2 + 3], n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 12); const ks = new Set<number>(); for (let q = 0; q <= n; q++) for (const [a, b] of [[0, 0], [9, 0], [-9, 0], [0, 9], [0, -9]]) ks.add(this.key(x0 + ((x1 - x0) * q) / n + a, z0 + ((z1 - z0) * q) / n + b)); for (const k of ks) (this.seg.get(k) || this.seg.set(k, []).get(k)!).push([e, i]); }
    const near = (e: Edge, s: number) => (this.holds.get(e) || []).some((h) => Math.abs(h.s - s) < STEP * 0.62);
    for (const e of E) for (let s0 = Math.min(e.L / 2, STEP / 2); s0 < e.L; s0 += 13.5) {
      if (near(e, s0) || (e.L < 30 && this.holds.has(e))) continue; const p = this.at(e, s0), nx = -p.tz, nz = p.tx; if (p.x > EX - 16 || p.x < 16 - HX || Math.abs(p.z) > 3050) continue; const X = this.across(p.x, p.z, nx, nz); let c = X.findIndex((q) => q.e === e && Math.abs(q.v) < 0.6); if (c < 0) continue; let lo = c, hi = c; while (lo > 0 && X[lo].v - X[lo - 1].v < 13.5) lo--; while (hi < X.length - 1 && X[hi + 1].v - X[hi].v < 13.5) hi++; const T = X.slice(lo, hi + 1);
      const bare = this.roof(p.x, p.z), ys = T.map((q) => this.level(q.e, q.s)), g0 = (v: number) => hf.at(p.x + nx * v, p.z + nz * v); const foot = (v: number, d: number, y: number) => { if (y - g0(v) > 1.5) return v + d * 2.9; /* on the edge of the viaduct */ for (const o of [3.2, 2.7, 3.8, 4.6, 5.6]) { const x = p.x + nx * (v + d * o), z = p.z + nz * (v + d * o); if (FOOT_OK.has(hf.id(x, z)) && Math.abs(hf.at(x, z) - hf.at(p.x + nx * v, p.z + nz * v)) < 1.9) return v + d * o; } return null; };
      const a = bare ? T[0].v - 3 : foot(T[0].v, -1, ys[0]), b = bare ? T[T.length - 1].v + 3 : foot(T[T.length - 1].v, 1, ys[ys.length - 1]); if (a === null || b === null) continue; const hiY = Math.max(...ys); if (hiY - Math.min(...ys) > 1.6) continue; if (!bare && solid(p.x, hiY + BEAM, p.z)) continue;
      const H = T.map((q, i) => { const h: Hold = { e: q.e, s: q.s, x: p.x + nx * q.v, z: p.z + nz * q.v, y: ys[i] }; (this.holds.get(q.e) || this.holds.set(q.e, []).get(q.e)!).push(h); return h; });
      const base = (v: number, w: number, y: number) => (y - g0(w) > 1.5 ? y - 0.25 : g0(v)), fl = base(a, T[0].v, ys[0]), fh = base(b, T[T.length - 1].v, ys[ys.length - 1]); this.cell(p.x, p.z).P.push({ x: p.x, z: p.z, nx, nz, lo: a, hi: b, fl, fh, top: hiY + BEAM, h: H, v: T.map((q) => q.v), bare }); this.count++; if (!bare) for (const [v, y] of [[a, fl], [b, fh]]) boxes.push(p.x + nx * v, y, p.z + nz * v);
    }
    if (boxes.length) { const P: number[] = [], I: number[] = []; for (let i = 0; i < boxes.length; i += 3) { const q = P.length / 3, [x, y, z] = boxes.slice(i, i + 3); for (const h of [-0.3, 8]) for (const [a, b] of [[-0.14, -0.14], [0.14, -0.14], [0.14, 0.14], [-0.14, 0.14]]) P.push(x + a, y + h, z + b); for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; I.push(q + k, q + 4 + k, q + 4 + n, q + k, q + 4 + n, q + n); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); this.masts = g; }
    for (const l of this.holds.values()) l.sort((a, b) => a.s - b.s);
  }
  /** wires from every hold to the next one along the track, also past switches */
  private string() {
    const done = new Set<string>(), id = (h: Hold) => h.e.i + '@' + h.s.toFixed(1); const link = (a: Hold, b: Hold) => { const k = [id(a), id(b)].sort().join('|'); if (done.has(k)) return; done.add(k); const L = Math.hypot(b.x - a.x, b.z - a.z); if (L < 4 || L > 108) return; const W = this.cell((a.x + b.x) / 2, (a.z + b.z) / 2).W, P = (u: number, h: number): [number, number, number] => [a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u + h, a.z + (b.z - a.z) * u]; W.push(...P(0, WIRE), ...P(1, WIRE), 0.0085);
      const sag = Math.min(1.05, (L * L) / 2900), hc = (u: number) => CARRY - sag * (1 - (2 * u - 1) ** 2), n = Math.max(2, Math.round(L / 9)); for (let i = 0; i < n; i++) { W.push(...P(i / n, hc(i / n)), ...P((i + 1) / n, hc((i + 1) / n)), 0.0085); if (i) W.push(...P(i / n, WIRE), ...P(i / n, hc(i / n)), 0.004); } };
    const walk = (h: Hold, e: Edge, d: number, s: number, left: number, deep: number): void => { const L = this.holds.get(e) || []; const nx = d > 0 ? L.find((q) => q !== h && q.s > s + 0.5) : [...L].reverse().find((q) => q !== h && q.s < s - 0.5); if (nx) { if (Math.abs(nx.s - s) < left) link(h, nx); return; } left -= d > 0 ? e.L - s : s; if (left < 0 || deep > 5) return; const n = d > 0 ? e.b : e.a, t = this.at(e, d > 0 ? e.L : 0); for (const f of this.r.at[n]) { if (f === e || f.k !== RAIL) continue; const fd = f.a === n ? 1 : -1, u = this.at(f, fd > 0 ? 0 : f.L); if ((t.tx * u.tx + t.tz * u.tz) * d * fd < 0.94) continue; walk(h, f, fd, fd > 0 ? 0 : f.L, left, deep + 1); } };
    for (const l of this.holds.values()) for (const h of l) { walk(h, h.e, 1, h.s, 106, 0); walk(h, h.e, -1, h.s, 106, 0); }
  }
  private build(c: Cell) {
    const g = new Geo(); g.solid = false; g.shadow = false; g.sleek = true; const GREY = 0x8f999c, B = 0x7c3a26; const o = new THREE.Group();
    for (const p of c.P) {
      const yaw = Math.atan2(-p.nz, p.nx), Y = p.top;
      g.with(p.x - c.x, 0, p.z - c.z, yaw, () => { // local x runs across the tracks
        if (!p.bare) { for (const [v, y] of [[p.lo, p.fl], [p.hi, p.fh]]) { g.use('concrete', 0xb9b6ad); g.box(v, y - 0.4, 0, 0.62, 0.62, 0.62); g.use('metal', GREY); for (const s of [-1, 1]) g.box(v, y + 0.2, s * 0.115, 0.22, Y - y + 0.35, 0.018); g.box(v, y + 0.2, 0, 0.014, Y - y + 0.35, 0.22); g.box(v, y + 0.2, 0, 0.34, 0.03, 0.34); }
          const L = p.hi - p.lo, n = Math.max(2, Math.round(L / 1.15)); for (const s of [-0.15, 0.15]) { g.box((p.lo + p.hi) / 2, Y - 0.05, s, L, 0.06, 0.05); g.box((p.lo + p.hi) / 2, Y + 0.45, s, L, 0.06, 0.05); for (let i = 0; i < n; i++) { const a = p.lo + (L * i) / n, b = p.lo + (L * (i + 1)) / n; g.strut([i % 2 ? a : b, Y, s], [i % 2 ? b : a, Y + 0.47, s], 0.016, 4); } } for (let i = 0; i <= n; i += 2) g.box(p.lo + (L * i) / n, Y + 0.45, 0, 0.04, 0.04, 0.3); }
        p.h.forEach((h, i) => { const v = p.v[i], w = h.y, side = i % 2 ? 1 : -1, bot = p.bare ? w + CARRY + 0.5 : Y; g.use('metal', GREY); const x = v + side * 1.25; if (!p.bare) { g.box(x, w + WIRE - 0.1, 0, 0.07, bot - w - WIRE + 0.15, 0.07); const ins = (a: [number, number, number], b: [number, number, number]) => { const q = (t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0]; g.use('plaster', B); g.strut(q(0.08), q(0.36), 0.045, 8); g.use('metal', GREY); g.strut(a, b, 0.018, 5); }; ins([x, w + CARRY + 0.18, 0], [v, w + CARRY + 0.02, 0]); ins([x, w + WIRE + 0.42, 0], [v - side * 0.35, w + WIRE + 0.30, 0]); g.strut([v - side * 0.35, w + WIRE + 0.30, 0], [v, w + WIRE + 0.01, 0], 0.011, 4); } else { g.use('metal', GREY); g.strut([v, w + CARRY, 0], [v, 10.6, 0], 0.02, 5); g.strut([v, w + WIRE, 0], [v, w + CARRY, 0], 0.008, 4); } });
      });
    }
    if (g.arch.i.length) { const m = new THREE.Mesh(Geo.mk(g.arch), archMat()); m.castShadow = true; (m as any).maxCascade = 1; m.name = 'catenary-masts'; o.add(m); } if (c.W.length) { const m = new THREE.Mesh(wireGeo(c.W, c.x, c.z), wireMat()); m.name = 'catenary-wires'; o.add(m); } o.position.set(c.x, 0, c.z); o.updateMatrixWorld(true); this.group.add(o); c.o = o;
  }
  /** one stretch at a time comes and goes with the distance */
  update(dt: number, x: number, z: number) {
    if ((this.t -= dt) > 0) return; this.t = touchMode ? 0.7 : 0.12; let b: Cell | null = null, bd = REACH; for (const c of this.cells.values()) { const d = Math.hypot(c.x - x, c.z - z); if (!c.o) { if (d < bd) { bd = d; b = c; } } else if (d > REACH + 160) { this.group.remove(c.o); c.o.traverse((q: any) => q.geometry?.dispose()); c.o = null; } } if (b) this.build(b);
  }
}
