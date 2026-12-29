import { Underbody } from './underbody';
import * as THREE from 'three';
import { G, L_NOREFLECT, L_SHADOW, L_TRANS } from '../render/globals';
import type { Lod } from '../world/scatter';
import { Roads, BUS, CAR as ROAD, CYCLE, FOOT, RAIL, type Edge } from '../world/roads';
import { ID } from '../world/heightfield';
import { Geo } from '../world/geo';
import { CARCOL, CARS, carLods, glassMode, kindOf, LAMP, PARCEL, PLATES, rndAt, TAXI, cabinOf } from '../world/cars';
import { highOf, midOf, partsOf, Rig, type NearCar } from '../world/rig';
import { P as PROP } from '../world/props';
import { HX, HZ, NX, TILE } from '../render/globals';
import { ST } from '../world/field';
import { BUS_AX, BUS_J, BUS_L, busCrew, COACH, coachLods } from '../world/coach';
import { Crew } from '../world/crew';
import { Mover } from './physics';
import { Rail } from './rail';
import type { Game } from './game';
import { clamp, damp } from '../core/noise';
import type { Source } from '../core/voices';

/** the city's signals all follow one clock: north-south and east-west take turns */
export const CYCLE_T = 34;
export const signal = (t: number, dx: number, dz: number) => { const ns = Math.abs(dz) > Math.abs(dx); const u = (((t / CYCLE_T) % 1) + 1) % 1; const v = ns ? u : (u + 0.5) % 1; return v < 0.40 ? 2 : v < 0.46 ? 1 : 0; };

interface Stop { s: number; node: number; sig: boolean; from: number; ok: boolean; wait: number; /** where the junction ends */ b: number }
/** The way ahead, laid lane by lane and joined by curves while the vehicle drives. */
export class Path {
  X: number[] = []; Z: number[] = []; Y: number[] = []; D: number[] = []; V: number[] = []; /** speed limit of the road each point belongs to */ C: number[] = []; stops: Stop[] = []; turns: { a: number; b: number; d: number }[] = []; e!: Edge; dir = 1; lane = 0; side = 0; end = false; /** stretches to follow in this order before choosing freely */ plan: [Edge, number][] = []; private i = 0;
  constructor(public r: Roads, public g: Game, public net: (e: Edge) => boolean, public lat: number, public straight = 1.4) {}
  get len() { return this.D.length ? this.D[this.D.length - 1] : 0; }
  start(e: Edge, dir: number, lane: number) { this.e = e; this.dir = dir; this.lane = lane; this.lay(this.trim(e, dir > 0 ? e.b : e.a)); return this; }
  private trim(e: Edge, n: number) { const O = this.r.at[n].filter((q) => q !== e && q.k === e.k); if (e.k === RAIL) return 1; if (e.k === FOOT) return 0.7; if (e.k === CYCLE) return O.length < 2 ? 0.8 : 2.6; if (O.length === 1 && Math.abs(O[0].wid - e.wid) < 0.8 && O[0].nf + O[0].nb === e.nf + e.nb) return 0.8; if (O.length < 2) return 6; return clamp(Math.max(...O.map((q) => q.wid)) * 0.55 + 2.4, 5, 13); }
  /** br 1: on a bridge, 2: close to one (the first metres of the road can still lie on its deck) */
  private add(x: number, z: number, br: number) {
    const n = this.X.length; const d = n ? Math.hypot(x - this.X[n - 1], z - this.Z[n - 1]) : 0; if (n && d < 0.12) return; const hf = this.g.hf; let y = hf.at(x, z); if (br) { const y0 = y; let top = y + (br > 1 ? 3.9 : 11), edge = NaN; for (let k = 0; k < 8 && top > y0 + 0.1; k++) { const h = this.g.ph.raycast(new THREE.Vector3(x, top, z), new THREE.Vector3(0, -1, 0), top - y0 + 3, { movers: false }); if (!h) break; const p = h.point.y; if (h.normal.y > 0.7) { y = Math.max(y, edge - p > 0.4 && edge - p < 1.3 ? edge : p); break; } edge = p; top = p - 0.002; /* a mast or a sign over the deck, or the edge of a strip on it: look further down */ } }
    this.X.push(x); this.Z.push(z); this.Y.push(y); this.D.push(n ? this.D[n - 1] + d : 0); this.V.push(this.e.sp); this.C.push(this.e.sp);
    if (n > 1) { const ax = x - this.X[n - 1], az = z - this.Z[n - 1], bx = this.X[n - 1] - this.X[n - 2], bz = this.Z[n - 1] - this.Z[n - 2]; const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz); const c = Math.abs(ax * bz - az * bx) / (la * lb + 1e-6); const k = c / ((la + lb) * 0.5); this.V[n - 1] = Math.min(this.V[n - 1], Math.sqrt(this.lat / Math.max(k, 1e-4))); this.Y[n - 1] = this.Y[n - 1] * 0.5 + (this.Y[n - 2] + y) * 0.25; }
  }
  /** The surveyed width of a divided road covers both carriageways. Keep lanes at a real width and the two directions apart. */
  private static shift = new Map<Edge, number>();
  private apart(e: Edge) { let s = Path.shift.get(e); if (s !== undefined) return s; s = 0; if (e.uni) { const x = e.mx, z = e.mz; let k = 0, bd = 1e9; for (let i = 0; i < e.D.length - 1; i++) { const d = Math.hypot((e.P[i * 2] + e.P[i * 2 + 2]) / 2 - x, (e.P[i * 2 + 1] + e.P[i * 2 + 3]) / 2 - z); if (d < bd) { bd = d; k = i; } } const px = (e.P[k * 2] + e.P[k * 2 + 2]) / 2, pz = (e.P[k * 2 + 1] + e.P[k * 2 + 3]) / 2, tx = e.P[k * 2 + 2] - e.P[k * 2], tz = e.P[k * 2 + 3] - e.P[k * 2 + 1], tl = Math.hypot(tx, tz) || 1; for (const f of this.r.near(px, pz, 260, (q) => q !== e && q.uni && q.k === e.k)) for (let i = 0; i < f.D.length - 1; i++) { const x0 = f.P[i * 2], z0 = f.P[i * 2 + 1], dx = f.P[i * 2 + 2] - x0, dz = f.P[i * 2 + 3] - z0, l = dx * dx + dz * dz || 1e-6; if ((dx * tx + dz * tz) / (tl * Math.sqrt(l)) > -0.9) continue; const u = ((px - x0) * dx + (pz - z0) * dz) / l; if (u < 0 || u > 1) continue; const ex = x0 + dx * u - px, ez = z0 + dz * u - pz, left = (ex * tz - ez * tx) / tl; if (Math.abs(left) > 9) continue; const need = ((e.nf + f.nf) / 2) * 3.1 - left; if (need > 0) s = Math.max(s, Math.min(need / 2, 2.4)); } } Path.shift.set(e, s); return s; }
  private way(e: Edge, dir: number, lane: number, t0: number, t1: number, o: number[]) {
    this.r.lane(e, dir, lane, t0, t1, o, this.side); if (e.k !== ROAD && e.k !== BUS) return; const tot = Math.max(1, e.nf + e.nb), lw = e.wid / tot, mid = -e.wid / 2 + lw * (dir > 0 ? e.nb : e.nf), cur = mid + lw * (lane + 0.5), want = e.uni ? (lane + 0.5 - e.nf / 2) * Math.min(lw, 3.1) + this.apart(e) : mid + Math.min(lw, 3.7) * (lane + 0.5), m = want - cur; if (Math.abs(m) < 0.02) return; const n = o.length / 2, q = o.slice(); for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = q[b * 2] - q[a * 2], dz = q[b * 2 + 1] - q[a * 2 + 1], l = Math.hypot(dx, dz) || 1; o[i * 2] -= (dz / l) * m; o[i * 2 + 1] += (dx / l) * m; }
  }
  private lay(end: number, begin = 0) { const o: number[] = []; this.way(this.e, this.dir, this.lane, begin, end, o); for (let i = 0; i < o.length; i += 2) this.add(o[i], o[i + 1], this.deck(this.e, o[i], o[i + 1])); }
  private deck(e: Edge, x: number, z: number) { if (e.br) return 1; for (const n of [e.a, e.b]) if (Math.hypot(this.r.nx[n * 3] - x, this.r.nx[n * 3 + 1] - z) < 9 && this.r.at[n].some((q) => q.br && q.k !== RAIL)) return 2; return 0; }
  /** choose where to go at the end of the current edge and lay it */
  extend(rnd: () => number) {
    const e = this.e, n = this.dir > 0 ? e.b : e.a; const X = this.X, Z = this.Z, m = X.length; if (m < 2) { this.end = true; return; } const tx = X[m - 1] - X[m - 2], tz = Z[m - 1] - Z[m - 2], tl = Math.hypot(tx, tz) || 1, dx = tx / tl, dz = tz / tl;
    const C: [Edge, number, number, number][] = []; let sum = 0; for (const f of this.r.at[n]) { if (f === e || !this.net(f) || f.L < 1.5) continue; for (const d of [1, -1]) { if ((d > 0 ? f.a : f.b) !== n || (d < 0 && f.nb === 0)) continue; const q = f.D.length, k = Math.min(q - 1, 2); const fx = d > 0 ? f.P[k * 2] - f.P[0] : f.P[(q - 1 - k) * 2] - f.P[(q - 1) * 2], fz = d > 0 ? f.P[k * 2 + 1] - f.P[1] : f.P[(q - 1 - k) * 2 + 1] - f.P[(q - 1) * 2 + 1]; const l = Math.hypot(fx, fz) || 1, c = (fx * dx + fz * dz) / l, s = (dx * fz - dz * fx) / l; if (c < (e.k === RAIL ? 0.93 : e.k === FOOT ? -0.8 : -0.55)) continue; const w = Math.exp(-Math.acos(clamp(c, -1, 1)) * this.straight) * (0.4 + f.sp / 14) * (f.k === e.k ? 1 : 0.5); C.push([f, d, w, s]); sum += w; } }
    if (!C.length && e.k !== RAIL) for (const f of this.r.at[n]) for (const d of [1, -1]) if ((d > 0 ? f.a : f.b) === n && !(d < 0 && f.nb === 0) && this.net(f) && f.L > 8) { C.push([f, d, 1, -1]); sum++; }
    if (!C.length) { this.end = true; return; } let u = rnd() * sum, pick = C[0]; for (const c of C) { u -= c[2]; pick = c; if (u <= 0) break; } if (this.plan.length) { const [pe, pd] = this.plan.shift()!; const q = C.find((c) => c[0] === pe && c[1] === pd); if (q) pick = q; else this.plan.length = 0; } const [f, d, , turn] = pick; const nl = d > 0 ? f.nf : f.nb, ol = this.dir > 0 ? e.nf : e.nb; const lane = nl === 1 ? 0 : Math.abs(turn) > 0.4 ? (turn > 0 ? nl - 1 : 0) : clamp(this.lane + (nl - ol > 0 && turn > 0 ? nl - ol : 0), 0, nl - 1);
    const jn = this.r.at[n].filter((q) => q.k === e.k).length > 2, sig = this.r.nx[n * 3 + 2] > 0.5; if (jn || sig) this.stops.push({ s: this.D[m - 1], node: n, sig, from: e.i, ok: false, wait: 0, b: 0 });
    const sj = this.D[m - 1]; const x0 = X[m - 1], z0 = Z[m - 1]; this.e = f; this.dir = d; this.lane = lane; const o: number[] = []; const t0 = this.trim(f, n), t1 = this.trim(f, d > 0 ? f.b : f.a); this.way(f, d, lane, t0, t1, o); const x3 = o[0], z3 = o[1], ex = o[2] - o[0], ez = o[3] - o[1], el = Math.hypot(ex, ez) || 1; const L = Math.hypot(x3 - x0, z3 - z0), h = L * 0.42; const x1 = x0 + dx * h, z1 = z0 + dz * h, x2 = x3 - (ex / el) * h, z2 = z3 - (ez / el) * h; const k = Math.max(1, Math.round(L / 1.6));
    for (let i = 1; i < k; i++) { const t = i / k, s = 1 - t; this.add(s * s * s * x0 + 3 * s * s * t * x1 + 3 * s * t * t * x2 + t * t * t * x3, s * s * s * z0 + 3 * s * s * t * z1 + 3 * s * t * t * z2 + t * t * t * z3, f.br || e.br ? 1 : 0); } const Q = this.stops[this.stops.length - 1]; if (Q && !Q.b) Q.b = this.D[this.D.length - 1]; if (e.k !== RAIL && Math.abs(turn) > 0.42 && jn) this.turns.push({ a: sj, b: this.D[this.D.length - 1], d: Math.sign(turn) }); for (let i = 0; i < o.length; i += 2) this.add(o[i], o[i + 1], this.deck(f, o[i], o[i + 1]));
  }
  /** forget what lies far behind */
  drop(s: number) { let k = 0; while (k < this.D.length - 2 && this.D[k + 1] < s) k++; if (k < 40) return; for (const a of [this.X, this.Z, this.Y, this.D, this.V, this.C]) a.splice(0, k); this.i = 0; this.stops = this.stops.filter((q) => q.s > s); this.turns = this.turns.filter((q) => q.b > s); }
  at(s: number, out: THREE.Vector3) { const D = this.D, n = D.length; let i = Math.min(this.i, n - 2); while (i > 0 && D[i] > s) i--; while (i < n - 2 && D[i + 1] < s) i++; this.i = i; const u = (s - D[i]) / Math.max(1e-6, D[i + 1] - D[i]); return out.set(this.X[i] + (this.X[i + 1] - this.X[i]) * u, this.Y[i] + (this.Y[i + 1] - this.Y[i]) * u, this.Z[i] + (this.Z[i + 1] - this.Z[i]) * u); }
  idx(s: number) { const D = this.D; let i = Math.min(this.i, D.length - 2); while (i > 0 && D[i] > s) i--; while (i < D.length - 2 && D[i + 1] < s) i++; return i; }
}

export type Kind = 'car' | 'bus' | 'bike' | 'train';
/** the surveyed bus stops (OpenStreetMap, ODbL): x, z */
const STOPS = [-1842.4,2371.9,-2681.7,164.3,-2618.8,131.3,-1887,2449.6,-4101.7,229.8,-4859.5,1627.8,-3172.5,499.7,-3195.3,501.7,-3957,750.1,-3959.8,734.7,-4109.7,151.5,-4863.4,1645.7,607.9,3176.7,621.1,3144.3,1107.8,1719.9,1081.3,1684.5,-600.3,2782.2,736,2571.2,723.2,2600.8,817.8,2066.5,889.9,1708.1,936,1500.3,1717.6,2911.8,140.6,-30.9,96.2,45.7,1673.6,1467,1666.8,1452.3,2020.9,1764.6,1977.4,1736.9,2785.9,286.1,-4890.7,-898.8,-4908.9,-907.4,-4317.1,-214.4,-4319.8,-241,-4600.9,-554.3,-4630.5,-602.9,-1571.3,-396.6,-1591.3,-401.1,-2122.9,-199.9,-1066.5,-615.9,-2101.4,-219.7,-1085.7,-599.6,-790.5,-401.1,394,-279.6,250.9,-1666.9,247.5,-1785.4,200.1,-2064.6,195.6,-2176.1,-699.1,-346.7];
export interface Agent { id: number; kind: Kind; v: number; s: number; path: Path; len: number; wid: number; f: number; r: number; model: number; col: number; rnd: number; roll: number; steer: number; brake: number; stuck: number; p: THREE.Vector3; a: THREE.Vector3; b: THREE.Vector3; h: number; m: THREE.Matrix4; max: number; acc: number; data: any; cars: number }

/** instanced, LOD-sorted vehicles whose matrices change every frame */
export class Fleet {
  group = new THREE.Group(); private im: THREE.InstancedMesh[][] = []; private mv: THREE.InstancedBufferAttribute[] = []; private mx: THREE.InstancedBufferAttribute[] = []; private n: number[];
  constructor(private lods: Lod[], private cap: number) {
    this.n = lods.map(() => 0); lods.forEach((l) => { const mv = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); mv.setUsage(THREE.DynamicDrawUsage); this.mv.push(mv); const mx = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); mx.setUsage(THREE.DynamicDrawUsage); this.mx.push(mx); this.im.push(l.meshes.map((mm) => { const g = new THREE.BufferGeometry(); for (const k of Object.keys(mm.geo.attributes)) g.setAttribute(k, mm.geo.attributes[k]); g.setIndex(mm.geo.index); g.setAttribute('aMv', mv); g.setAttribute('aMx', mx); const m = new THREE.InstancedMesh(g, mm.mat, cap); m.frustumCulled = false; m.count = 0; m.visible = false; m.castShadow = !!mm.shadow; if (mm.maxCascade !== undefined) (m as any).maxCascade = mm.maxCascade; if (mm.only) m.layers.set(L_SHADOW); m.setColorAt(0, new THREE.Color(1, 1, 1)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(m); return m; })); });
  }
  /** every car that is drawn, with its simplest shape */ *solids(): Generator<[THREE.InstancedMesh, THREE.BufferGeometry]> { const far = this.im[this.im.length - 1]; for (const a of this.im) if (a[0].count) for (const f of far) yield [a[0], f.geometry]; }
  begin() { this.n.fill(0); }
  put(m: THREE.Matrix4, col: number, x: number, y: number, z: number, w: number, d: number, roll = 0, pitch = 0, lamps = 0, extra = 0) { let l = 0; while (l < this.lods.length && d > this.lods[l].dist) l++; if (l >= this.lods.length || this.n[l] >= this.cap) return; const c = this.n[l]++; for (const im of this.im[l]) { im.setMatrixAt(c, m); (im.instanceColor!.array as Float32Array).set([((col >> 16) & 255) / 255, ((col >> 8) & 255) / 255, (col & 255) / 255], c * 3); } this.mv[l].setXYZW(c, x, y, z, w); this.mx[l].setXYZW(c, roll, pitch, lamps, extra); }
  end() { this.im.forEach((a, l) => { for (const im of a) { im.count = this.n[l]; im.visible = this.n[l] > 0; if (im.visible) { im.instanceMatrix.needsUpdate = true; im.instanceColor!.needsUpdate = true; } } this.mv[l].needsUpdate = true; this.mx[l].needsUpdate = true; }); }
}

const _q = new THREE.Vector3(); const up = new THREE.Vector3(0, 1, 0), _z = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _c = new THREE.Vector3();
/** how many samples of its near future each vehicle keeps, and the time between them */
const NF = 9, TF = 0.42;
/** share of the full traffic at an hour of the day: two rush hours, a quiet night */
export const rush = (h: number) => { const b = (c: number, w: number) => Math.exp(-(((h - c) / w) ** 2)); return clamp(0.12 + 0.62 * clamp((h - 5.5) / 2, 0, 1) * clamp((23.5 - h) / 4, 0, 1) + 0.34 * b(8.2, 1.1) + 0.38 * b(17.3, 1.5), 0.1, 1.1); };
/** a parked car that is being pushed around */
export interface Loose { rig: Rig; c: NearCar; x: number; y: number; z: number; yaw: number; vx: number; vz: number; w: number; still: number; /** seconds it keeps rolling by itself */ run?: number }
export class Traffic {
  private contact=new Underbody();
  /** cars and buses for the rays of photo mode */ *solids() { for (const f of [...this.cars, ...this.coach]) yield* f.solids(); }
  group = new THREE.Group(); list: Agent[] = []; density = 1; rail: Rail; /** drivers and passengers near the player */ crew = new Crew(); private cars: Fleet[] = []; private coach: Fleet[] = []; private seed = 7; private t = 0; private tick = 0; private pool!: THREE.InstancedMesh; private boxes: Mover[] = []; private last = new THREE.Vector3(1e9, 0, 0); /** near(x, z, r): the nearest car somebody could get into; .road and .rail: how loud traffic and trains are here, 0..1 */ near = Object.assign((x: number, z: number, r: number): NearCar | null => this.find(x, z, r), { road: 0, rail: 0 }); private beam = false; private bd = new Float32Array(40);
  /** the nearest headlights, for the light they throw into mist and rain (pipeline.ts) */
  beams(c: THREE.Vector3) {
    const on = G.uFx.value > 1.5 && G.uNight.value > 0.1 && (G.uMist.value.x > 0.003 || G.uRain.value > 0.08), P = G.uBeamP.value as THREE.Vector4[], D = G.uBeamD.value as THREE.Vector3[]; let n = 0; if (on) {
      const e = this.pool.instanceMatrix.array, L: number[] = []; for (let i = 0; i < this.pool.count; i++) { const d = Math.hypot(e[i * 16 + 12] - c.x, e[i * 16 + 14] - c.z); this.bd[i] = d; if (d < 85) L.push(i); } L.sort((a, b) => this.bd[a] - this.bd[b]);
      for (const i of L.slice(0, G.uFx.value > 2.5 ? 6 : 4)) { const o = i * 16; P[n].set(e[o + 12], e[o + 13], e[o + 14], 26 * G.uNight.value * (1 - this.bd[i] / 85)); D[n].set(-e[o + 8], 0, -e[o + 10]).normalize(); n++; } } G.uBeamN.value = n; } private ids = 0; private src: Source[] = []; private pooled: Source[] = []; honk: ((p: THREE.Vector3) => void) | null = null;
  constructor(private g: Game, public roads: Roads, _lods?: (k: number) => Lod[]) {
    for (let k = 0; k < CARS.length; k++) { const f = new Fleet(carLods(k), k === TAXI || k === PARCEL ? 10 : 26); this.cars.push(f); this.group.add(f.group); } for (const k of [COACH.bus, COACH.tail]) { const f = new Fleet(coachLods(k), 10); this.coach.push(f); this.group.add(f.group); }
    // the light a car throws on the road ahead
    // a volume in front of the bumper: every surface the depth buffer shows inside it (road, walls, people, other cars) is lit by two dipped beams
    const W0 = 1.6, W1 = 31, BL = 46, pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute([-W0, -1.2, 0, W0, -1.2, 0, W0, 1.2, 0, -W0, 1.2, 0, -W1, -3.2, -BL, W1, -3.2, -BL, W1, 2.8, -BL, -W1, 2.8, -BL], 3)); pg.setIndex([0, 1, 2, 0, 2, 3, 5, 4, 7, 5, 7, 6, 4, 0, 3, 4, 3, 7, 1, 5, 6, 1, 6, 2, 3, 2, 6, 3, 6, 7, 4, 5, 1, 4, 1, 0]);
    const wu = (g as any).water?.mat?.uniforms; const pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms: { uNight: G.uNight, uWet: G.uWet, uDepthTex: G.uDepthTex, uNFv: G.uNFv, uResV: G.uResV, uScene: wu?.uScene ?? { value: null } }, vertexShader: `varying vec3 vW; varying float vZ; flat varying vec3 vP,vX,vF; void main(){ vec4 w=instanceMatrix*vec4(position,1.); vW=w.xyz; vP=instanceMatrix[3].xyz; vX=normalize(instanceMatrix[0].xyz); vF=-normalize(instanceMatrix[2].xyz); vec4 v=viewMatrix*w; vZ=-v.z; gl_Position=projectionMatrix*v; }`, fragmentShader: `varying vec3 vW; varying float vZ; flat varying vec3 vP,vX,vF; uniform sampler2D uDepthTex,uScene; uniform vec2 uNFv,uResV; uniform float uNight,uWet;
      float beam(vec3 l,float o){ float x=l.x-o,h=x/l.z,v=l.y/l.z; float cut=-.008+.11*clamp(h*1.2,0.,.16); float g=(exp(-h*h*9.)*.55+exp(-pow(h-.05,2.)*60.)*.75)*smoothstep(.60,.34,abs(h)); return g*smoothstep(cut+.012,cut-.035,v)*smoothstep(-.52,-.10,v)*62./(l.z*l.z+78.); }
      void main(){ vec2 uv=gl_FragCoord.xy/uResV; float d=texture(uDepthTex,uv).r; if(d>=.99999) discard; float z=uNFv.x*uNFv.y/(uNFv.y-d*(uNFv.y-uNFv.x)); vec3 p=cameraPosition+(vW-cameraPosition)*(z/vZ)-vP; vec3 l=vec3(dot(p,vX),p.y,dot(p,vF)); if(l.z<.12||l.z>46.) discard; float e=(beam(l,-.68)+beam(l,.68))*smoothstep(.1,.9,l.z)*smoothstep(46.,24.,l.z); if(e<.002) discard; vec3 c=texture(uScene,uv).rgb; /* an unlit road is nearly black on screen: call it grey asphalt rather than nothing */ vec3 a=(c+.010)/(max(c.r,max(c.g,c.b))+.010)*.25*(1.-.34*uWet); /* a wet road throws the light on ahead: from the side little of it is seen */ float al=dot(normalize((vW-cameraPosition).xz),normalize(vF.xz)); a*=mix(1.,.30+.70*al*al,uWet); /* whoever looks towards the lamps sees far less of the lit road than the driver behind them */ a*=mix(1.,.22,smoothstep(.35,-.55,al)); /* nothing on the side that faces away from the light */ vec3 nn=cross(dFdx(p),dFdy(p)); nn*=sign(dot(nn,cameraPosition-vW))/max(length(nn),1e-7); a*=smoothstep(-.03,.03,dot(nn,normalize(vec3(0.,.66,0.)-p))); gl_FragColor=vec4(a*e*vec3(1.,.90,.74)*uNight*.95,1.); }` }); this.pool = new THREE.InstancedMesh(pg, pm, 40); this.pool.frustumCulled = false; this.pool.count = 0; this.pool.layers.set(L_TRANS); this.pool.name = 'headlights'; this.group.add(this.pool,this.contact.mesh); void L_NOREFLECT;
    // solid boxes lent to whatever drives closest to the player: you can ride on a bus roof
    for (let i = 0; i < 6; i++) { const b = new THREE.BoxGeometry(1, 1, 1); b.translate(0, 0.5, 0); b.deleteAttribute('uv'); const o = new THREE.Object3D(); const mv = new Mover(o, b, (_t, m) => { const q = mv.data.a as Agent | null; if (q) { m.copy(mv.data.car ? q.data.tm : q.m); m.scale(mv.data.size); } else m.makeTranslation(0, -500, 0); }); mv.data = { a: null, car: 0, size: new THREE.Vector3(1, 1, 1) }; mv.enabled = false; this.boxes.push(mv); g.ph.addMover(mv); mv.radius = 8; }
    this.group.add(this.crew.group); this.crew.load(import.meta.env.BASE_URL).catch((e) => console.warn('crew', e)); this.shelters(); this.rail = new Rail(g, roads, (k, p, s, r) => this.say(k, p, s, r)); this.group.add(this.rail.group);
  }
  rnd = () => { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; };
  count(k: Kind) { let n = 0; for (const a of this.list) if (a.kind === k && !a.data.me) n++; return n; }
  /** glass shelters at the surveyed stops, their open side towards the kerb */
  private shelters() {
    const at: THREE.Matrix4[] = [], hf = this.g.hf; for (let i = 0; i < STOPS.length; i += 2) {
      const x = STOPS[i], z = STOPS[i + 1]; let bd = 22, bx = 0, bz = 0, w = 0; for (const e of this.roads.near(x, z, 260, (q) => q.k === ROAD || q.k === BUS)) for (let k = 0; k < e.D.length - 1; k++) { const x0 = e.P[k * 2], z0 = e.P[k * 2 + 1], dx = e.P[k * 2 + 2] - x0, dz = e.P[k * 2 + 3] - z0, l = dx * dx + dz * dz || 1e-6, u = clamp(((x - x0) * dx + (z - z0) * dz) / l, 0, 1), d = Math.hypot(x0 + dx * u - x, z0 + dz * u - z); if (d < bd) { bd = d; bx = x0 + dx * u; bz = z0 + dz * u; w = e.wid; } } if (!w || bd < 0.4) continue;
      const ox = (x - bx) / bd, oz = (z - bz) / bd; let o = w / 2 + 2.3; for (; o < w / 2 + 6.5; o += 0.4) { let ok = true; for (const [a, b] of [[-1.9, -0.9], [1.9, -0.9], [0, 0.9], [-1.9, 0.9], [1.9, 0.9], [0, -0.9]]) { const id = hf.id(bx + ox * (o + b) - oz * a, bz + oz * (o + b) + ox * a); if (id === ID.asphalt || id === ID.cycle || id === ID.cycletile || id === ID.none) ok = false; } if (ok) break; } if (o > w / 2 + 6.4) continue; const px = bx + ox * o, pz = bz + oz * o; at.push(new THREE.Matrix4().makeRotationY(Math.atan2(-ox, -oz)).setPosition(px, hf.at(px, pz), pz));
    }
    if (!at.length) return; const g = new Geo(); g.sleek = true; g.use('metal', 0x2f3538); for (const x of [-1.85, 1.85]) for (const z of [-0.62, 0.35]) g.box(x, 0, z, 0.07, 2.42, 0.07); g.box(0, 2.42, -0.10, 4.1, 0.10, 1.55); g.box(0, 0.12, -0.62, 3.7, 0.05, 0.05); g.use('metal', 0xffffff); g.quad([-1.82, 0.18, -0.62], [1.82, 0.18, -0.62], [1.82, 2.38, -0.62], [-1.82, 2.38, -0.62], true, true); g.quad([1.85, 0.18, -0.58], [1.85, 0.18, 0.31], [1.85, 2.38, 0.31], [1.85, 2.38, -0.58], true, true); g.use('wood', 0x8f6b47); g.box(-0.35, 0.44, -0.36, 2.3, 0.05, 0.32); g.use('metal', 0x2f3538); for (const x of [-1.2, 0.5]) g.box(x, 0, -0.36, 0.06, 0.44, 0.26); g.solid = false; g.use('plaster', 0xfff0d6, 2.4); g.box(0, 2.39, -0.1, 3.2, 0.03, 0.10); g.solid = true; g.use('metal', 0x9aa1a4); g.cyl(2.75, 0, 0.45, 0.04, 0.04, 2.9, 8); g.solid = false; g.use('metal', 0xb3241d); g.box(2.75, 2.45, 0.45, 0.05, 0.46, 0.42); g.use('plaster', 0xf2efe6); g.box(2.75, 2.58, 0.45, 0.056, 0.10, 0.30); g.box(2.75, 1.15, 0.45, 0.04, 0.60, 0.36); g.solid = true;
    const cg = g.colliderGeometry(), o = g.build(); o.children.slice().forEach((c) => { const m = c as THREE.Mesh; const i = new THREE.InstancedMesh(m.geometry, m.material, at.length); at.forEach((q, k) => i.setMatrixAt(k, q)); i.castShadow = m.castShadow; i.frustumCulled = false; (i as any).maxCascade = 2; i.name = 'shelters'; this.group.add(i); }); at.forEach((q, k) => { const c = cg.clone(); c.applyMatrix4(q); this.g.ph.addStatic(c, 'shelter' + k); });
  }
  private make(kind: Kind, e: Edge, dir: number, lane: number, s: number): Agent {
    const net = kind === 'bike' ? (q: Edge) => q.k === CYCLE : kind === 'bus' ? (q: Edge) => q.k === BUS || (q.k === ROAD && (q.uni ? q.wid > 3.2 : q.wid > 5.6)) : (q: Edge) => q.k === ROAD; const path = new Path(this.roads, this.g, net, kind === 'bus' ? 1.2 : kind === 'bike' ? 2.0 : 2.3, kind === 'bus' ? 2.2 : 1.4).start(e, dir, lane); const r = this.rnd; const model = kind === 'car' ? (r() < 0.07 ? TAXI : kindOf(Math.floor(r() * 256))) : 0; const K = CARS[model]; const L = kind === 'car' ? K.L : kind === 'bus' ? BUS_L[0] : 1.8; const ax = kind === 'car' ? K.ax : kind === 'bike' ? [-0.6, 0.56] : BUS_AX[0];
    return { id: ++this.ids, kind, v: e.sp * 0.7, s, path, len: L, wid: kind === 'car' ? K.W : kind === 'bus' ? 2.55 : 0.6, f: -ax[0], r: ax[1], model, col: CARCOL[Math.floor(r() * 16)], rnd: r(), roll: 0, steer: 0, brake: 0, stuck: 0, p: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3(), h: 0, m: new THREE.Matrix4(), max: 0.82 + r() * 0.3, acc: kind === 'bus' ? 1.1 : kind === 'bike' ? 1.0 : 2.0, data: { fu: new Float32Array(NF * 4), lim: 99 }, cars: 1 };
  }
  private spawn(kind: Kind, rMin: number, rMax: number) {
    const C = this.g.cam.position, r = this.rnd; const want = kind === 'bike' ? CYCLE : ROAD; const E = this.roads.near(C.x, C.z, rMax + 60, (e) => (kind === 'bus' ? e.k === BUS || (e.k === ROAD && (e.uni ? e.wid > 3.2 : e.wid > 5.6)) : e.k === want) && e.L > 14); if (!E.length) return false; let sum = 0; const W = E.map((e) => { const w = e.L * (kind === 'bike' ? 1 : e.sp > 16 ? 3.4 : e.sp > 12 ? 2.2 + 0.4 * (e.nf + e.nb) : e.sp > 8 ? 0.55 : 0.12) * (kind === 'bus' ? (e.k === BUS ? 5 : e.sp > 12 ? 1 : 0.02) : 1); sum += w; return w; });
    for (let q = 0; q < 6; q++) { let u = r() * sum, i = 0; while (i < E.length - 1 && (u -= W[i]) > 0) i++; const e = E[i], dir = e.nb && r() < 0.5 ? -1 : 1; const a = this.make(kind, e, dir, Math.floor(r() * (dir > 0 ? e.nf : e.nb)), 0); a.s = 3 + r() * Math.max(0, a.path.len - 6); if (kind === 'bus') a.s = Math.max(a.s, Math.min(20, a.path.len - 4)); a.path.at(a.s, a.p); const d = Math.hypot(a.p.x - C.x, a.p.z - C.z); if (d < rMin || d > rMax) continue; if (this.list.some((b) => b.p.distanceToSquared(a.p) < (a.len / 2 + b.len / 2 + 7 + (a.kind === 'bus' || b.kind === 'bus' ? 9 : 0)) ** 2)) continue; if (this.g.city && this.g.ph.overlaps(a.p.clone().setY(a.p.y + 0.6), 0.5, 1.4)) continue; this.list.push(a); return true; } return false;
  }
  /** where the vehicle will be over the next seconds if nothing makes it wait: x, z and direction */
  private foresee(a: Agent) { const F = a.data.fu as Float32Array, ve = a.stuck > 1.6 && !(a.data.go > 0) ? 0.5 : Math.max(a.v, a.kind === 'bike' ? 2.4 : 3.2), P = a.path; let px = 0, pz = 0; for (let k = 0; k < NF; k++) { P.at(Math.min(P.len, a.s + Math.min(ve * k * TF, a.data.lim)), _q); const dx = _q.x - px, dz = _q.z - pz, l = Math.hypot(dx, dz); F[k * 4] = px = _q.x; F[k * 4 + 1] = pz = _q.z; if (!k) { F[2] = Math.sin(a.h); F[3] = Math.cos(a.h); } else if (l > 0.15) { F[k * 4 + 2] = dx / l; F[k * 4 + 3] = dz / l; } else { F[k * 4 + 2] = F[k * 4 - 2]; F[k * 4 + 3] = F[k * 4 - 1]; } } a.data.fs = ve; }
  private clash(a: Agent, b: Agent, k: number, j: number) { const A = a.data.fu as Float32Array, B = b.data.fu as Float32Array, dx = B[j * 4] - A[k * 4], dz = B[j * 4 + 1] - A[k * 4 + 1], R = (a.len + b.len) / 2 + 1.5; if (dx * dx + dz * dz > R * R) return false; const bx = B[j * 4 + 2], bz = B[j * 4 + 3], ax = A[k * 4 + 2], az = A[k * 4 + 3]; const c = Math.abs(ax * bx + az * bz), s = Math.abs(ax * bz - az * bx); return Math.abs(dx * bz - dz * bx) < (b.wid + s * a.len + c * a.wid) / 2 + 0.25 && Math.abs(dx * bx + dz * bz) < (b.len + c * a.len + s * a.wid) / 2 + 0.4; }
  /** do two foreseen ways touch at the same time? then the first own step that lies anywhere in the way of the other, else -1 */
  private meet(a: Agent, b: Agent) { for (let k = 1; k < NF; k++) for (let j = k - 1; j <= Math.min(NF - 1, k + 1); j++) if (this.clash(a, b, k, j)) { for (let q = 0; q < k; q++) for (let i = 1; i < NF; i++) if (this.clash(a, b, q, i)) return q; return k; } return -1; }
  private turning(a: Agent) { for (const q of a.path.turns) if (a.s > q.a - 9 - a.v * 2 && a.s < q.b + a.len / 2) return q.d; return 0; }
  private inside(a: Agent) { for (const q of a.path.stops) if (q.s < a.s + a.len / 2 - 0.8 && q.s > a.s - 13) return true; return false; }
  /** Dutch right of way between two vehicles whose ways cross: who is on the junction already, straight on before turning off, the bigger road, traffic from the right */
  private first(a: Agent, b: Agent): boolean {
    if (a.id > b.id) return !this.first(b, a); const c = Math.cos(b.h - a.h); if (c > 0.75) { const al = (b.p.x - a.p.x) * Math.sin(a.h) + (b.p.z - a.p.z) * Math.cos(a.h); if (Math.abs(al) > 1) return al < 0; } const ia = this.inside(a), ib = this.inside(b); if (ia !== ib) return ia; const ta = this.turning(a), tb = this.turning(b); if (Math.abs(c) > 0.5 && ta !== tb) { if (!ta) return true; if (!tb) return false; return c < 0 ? tb < 0 : ta > 0; }
    const ca = a.path.C[a.path.idx(a.s)], cb = b.path.C[b.path.idx(b.s)]; if (a.kind === 'bike' !== (b.kind === 'bike')) { const car = a.kind === 'bike' ? cb : ca; return (a.kind === 'bike') === car < 13; } if (Math.abs(ca - cb) > 2) return ca > cb; const s = (b.p.x - a.p.x) * -Math.cos(a.h) + (b.p.z - a.p.z) * Math.sin(a.h); return s < 0;
  }
  /** everything the vehicle has to respect in front of it, as a target speed */
  private drive(a: Agent, dt: number) {
    const P = a.path, half = a.len / 2, D = a.data, wet = Math.max(G.uWet.value, G.uRain.value); while (!P.end && P.len - a.s < 70 && P.D.length < 900) P.extend(this.rnd); const grip = 1 - 0.22 * wet, decel = (a.kind === 'bus' ? 1.5 : 2.4) * grip; let vt = 99; const calm = a.kind === 'bike' ? 1 - 0.10 * wet : 1 - 0.16 * wet, i0 = P.idx(a.s); vt = Math.min(vt, P.V[i0] * a.max * calm); vt = Math.min(vt, a.kind === 'bike' ? 4.4 + a.rnd * 2.2 : 99); const look = 8 + (a.v * a.v) / (2 * decel) * 1.4; for (let i = i0 + 1; i < P.D.length && P.D[i] - a.s < look; i++) { const d = Math.max(0, P.D[i] - a.s - 1); vt = Math.min(vt, Math.sqrt((P.V[i] * a.max * calm) ** 2 + 2 * decel * 0.7 * d)); } if (P.end) vt = Math.min(vt, Math.sqrt(2 * decel * 0.7 * Math.max(0, P.len - a.s - half - 1)));
    D.red = Math.max(0, (D.red || 0) - dt); let gap = 1e3, gv = 0; const block = (d: number, v = 0) => { if (d < gap) { gap = d; gv = v; } }; const t = this.g.clock; D.lim = 99; const fx = Math.sin(a.h), fz = Math.cos(a.h), s0 = a.kind === 'bike' ? 0.9 : 2.0 + 0.8 * wet;
    for (const q of P.stops) { const d = q.s - a.s - half; if (d < -2 || d > 45) continue; if (!q.sig) { if (d > 0 && d < 16 && a.kind !== 'bike') { const j = Math.min(P.C.length - 1, P.idx(q.s) + 3), minor = P.C[P.idx(q.s - 1)]; void j; vt = Math.min(vt, Math.sqrt((minor > 13 ? 9 : 5) ** 2 + 2 * decel * 0.6 * d)); } continue; } const i = P.idx(q.s - 0.5), dx = P.X[i + 1] - P.X[i], dz = P.Z[i + 1] - P.Z[i], st = signal(t, dx, dz); if (st === 2 || (st === 1 && d < a.v * 1.4) || d < -0.6) continue; D.red = 1; const w = d - (a.kind === 'bike' ? 0.6 : 3.2); block(w + s0 - 0.6); D.lim = Math.min(D.lim, Math.max(0, w)); }
    for (const q of this.rail.gates) { if (!q.closed && q.a > 0.6) continue; const ex = q.x - a.p.x, ez = q.z - a.p.z, al = ex * fx + ez * fz; if (al < 0 || al > 60 || Math.abs(ex * fz - ez * fx) > 12) continue; const w = al - Math.max(q.hi, -q.lo) - half - 0.8; if (w > -2.5) { block(Math.max(0, w) + s0); D.lim = Math.min(D.lim, Math.max(0, w)); } }
    const near = this.g.hpos; let mad = false, aside = 0, ahead = 1e3, av = 0; for (const b of this.list) { if (b === a) continue; const dx = b.p.x - a.p.x, dz = b.p.z - a.p.z, D2 = dx * dx + dz * dz; if (D2 > 3000 || Math.abs(b.p.y - a.p.y) > 2.8) continue; const sb = Math.sin(b.h), cb = Math.cos(b.h), c = sb * fx + cb * fz, al = dx * fx + dz * fz, la = Math.abs(dx * fz - dz * fx);
      // two that pass each other in a narrow street both keep to the right
      if (c < -0.8 && al > -a.len && al < 30 && la < 3.4 && a.kind !== 'bike' && b.kind !== 'bike') aside = Math.max(aside, clamp((a.wid + b.wid) / 2 + 0.55 - la + (D.off || 0) + (b.data.off || 0), 0, 0.9) / 2);
      const me = !!b.data.me, before = !me && this.first(a, b), go = D.go > 0; const mind = (x: number, z: number, sx: number, cz: number, hl: number) => { const cc = sx * fx + cz * fz; if (cc < -0.5 && b.v > 0.4 && before) return; let hit = 1e3, hv = 0; const d = this.touch(a, x, z, sx, cz, b.wid / 2, hl, cc * b.v, (q, w = 0) => { hit = q; hv = w; }); if (d <= -1 || hit > 900) return; if (hit < 0.35 && before) return; if (hit < s0 + 0.4 && b.stuck > 3 && cc < 0.7) D.knot = 0.4; if (Math.abs(cc) < 0.6 && b.v > 1.5 && hit > 9) return; if (hit < ahead) { ahead = hit; av = b.v; if (hit < s0 + 1) D.by = b; } if (me && hit < s0 + 2.5 && a.v < 1 && b.v < 0.5 && !b.data.queue) mad = true; block(hit, hv); };
      if (al > -b.len / 2 - 1) mind(b.p.x, b.p.z, sb, cb, b.len / 2); if (b.data.tm) { const e = (b.data.tm as THREE.Matrix4).elements; if ((e[12] - a.p.x) * fx + (e[14] - a.p.z) * fz > -4) mind(e[12], e[14], -e[8], -e[10], BUS_L[1] / 2 + 0.6); }
      // ways that cross or meet
      if (D2 < 1500 && !go && !before && !(c > 0.94 && la < 1.5)) { const k = this.meet(a, b); if (k > 0) { const w = D.fs * (k - 1) * TF - 0.6; if (w > 0.1 || a.v < 1.5) { block(Math.max(0, w) + s0 * 0.5); D.hold = 0.4; D.by = b; } } } }
    // stay out of a junction that cannot be left again
    if (av < 1.5 && ahead < 60 && a.kind !== 'bike') for (const q of P.stops) { const d = q.s - a.s - half; if (d > 0.4 && d < 40 && ahead > d && ahead < (q.b || q.s + 14) - a.s - half + (a.kind === 'bus' ? 18 : a.len) + 1.2) { block(d + s0 - 0.6); D.lim = Math.min(D.lim, d); break; } }
    D.off = damp(D.off || 0, aside, aside > (D.off || 0) ? 2.2 : 0.9, dt * Math.min(1, a.v / 2));
    D.hold = Math.max(0, (D.hold || 0) - dt); D.knot = Math.max(0, (D.knot || 0) - dt); D.wt = (D.hold > 0 || D.knot > 0) && a.v < 0.3 ? (D.wt || 0) + dt : Math.max(0, (D.wt || 0) - dt * 0.5); D.go = Math.max(0, (D.go || 0) - dt); if (D.wt > 5 + a.rnd * 4) { D.wt = 0; if (D.knot > 0) this.untie(a); else D.go = 3.2; (this as any).log?.(a); } if (D.go > 0) vt = Math.min(vt, 2.4);
    // somebody left a car in the way: patience, then the horn
    if (mad && a.kind !== 'bike' && !(D.red > 0)) { D.h = (D.h || 0) + dt; if (D.h > 3 + a.rnd * 4) { D.h = -5 - a.rnd * 6; this.honk?.(a.p); } }
    if (Math.abs(near.y - a.p.y) < 2.4 && !this.g.fly && !this.player) { const g0 = gap; this.see(a, near.x, near.z, 0.55, 0.4, 0, 0, block); if (gap < g0 && gap < 6 && a.v < 2) { D.h = (D.h || 0) + dt; if (D.h > 2.2 + a.rnd * 3 && a.kind !== 'bike') { D.h = -7; this.honk?.(a.p); } } // somebody close to the kerb: ease off
      const hx = near.x - a.p.x, hz = near.z - a.p.z, al = hx * fx + hz * fz, la = Math.abs(hx * fz - hz * fx); if (a.kind !== 'bike' && al > 0 && al < 22 && la < 3.0) vt = Math.min(vt, 5.5 + Math.max(0, al - 8) * 0.35); }
    for (const w of this.g.people?.walk || []) if (w.road) this.see(a, w.x, w.z, 0.45, 0.3, 0, 0, block);
    if (a.kind === 'bus') vt = Math.min(vt, this.stopping(a, dt, decel));
    if (gap < 1e3) { const v = Math.sqrt(Math.max(0, gv * Math.max(gv, 0) + 2 * decel * Math.max(0, gap - s0 - a.v * 0.25 * wet) * 0.8)); vt = Math.min(vt, gap < s0 ? 0 : v); }
    const dv = vt - a.v; const ac = dv > 0 ? Math.min(dv / 0.4, a.acc * grip * (1 - 0.5 * Math.min(1, a.v / 20))) : Math.max(dv / 0.18, -decel * (gap < 3 ? 3.4 : 1.6)); const v0 = a.v; a.v = Math.max(0, a.v + ac * dt); if (gap < 0.3) a.v = 0; D.acc = damp(D.acc || 0, (a.v - v0) / Math.max(dt, 1e-3), 12, dt); D.load = damp(D.load ?? 0.2, clamp((ac > 0.1 ? 0.35 + 0.65 * (ac / a.acc) : 0.06) + 0.25 * Math.min(1, a.v / 16), 0, 1), 4, dt); if (v0 > 0.35 && a.v <= 0.35 && ac < -0.8) { if (a.kind === 'bus') this.say('airbrake', a.p, 0.7, 60); else if (a.kind !== 'bike' && a.rnd > 0.55) this.say('brake', a.p, 0.35 + 0.3 * a.rnd, 26); } if (a.kind === 'bus' && v0 <= 0.35 && a.v > 0.35) this.say('airbrake', a.p, 0.35, 40); a.brake = damp(a.brake, ac < -0.5 || a.v < 0.15 ? 1 : 0, 14, dt); a.stuck = a.v < 0.2 && !(D.door > 0) ? a.stuck + dt : 0; D.gap = gap;
  }
  /** two vehicles stand in each other's way: gone when nobody looks, else one backs up a little */
  private untie(a: Agent) {
    const C = this.g.cam.position, dx = a.p.x - C.x, dz = a.p.z - C.z, d = Math.hypot(dx, dz); this.g.cam.getWorldDirection(_q); if (d > 110 || (d > 30 && dx * _q.x + dz * _q.z < -8)) { a.data.gone = true; return; } if (a.kind === 'bus') return;
    const L = a.len / 2 + 2.2, x = a.p.x - Math.sin(a.h) * L, z = a.p.z - Math.cos(a.h) * L; if (Math.hypot(this.g.hpos.x - x, this.g.hpos.z - z) < 3.5) return; for (const b of this.list) if (b !== a && Math.hypot(b.p.x - x, b.p.z - z) < b.len / 2 + 1.6) return; if (a.s > a.len + 8) { a.data.back = 3.2; a.data.rest = 4; }
  }
  /** a bus pulls up with its front door at the pole, opens, waits and leaves */
  private stopping(a: Agent, dt: number, decel: number) {
    const D = a.data, P = a.path; D.scan = (D.scan || 0) - dt; if (!D.halt && D.scan < 0) { D.scan = 0.5; const fx = Math.sin(a.h), fz = Math.cos(a.h); for (let k = 0; k < STOPS.length; k += 2) { if (D.served === k) continue; const x = STOPS[k], z = STOPS[k + 1], ex = x - a.p.x, ez = z - a.p.z; if (ex * ex + ez * ez > 4900 || ex * fx + ez * fz < 8) continue; let bi = -1, bd = 7.5; for (let i = P.idx(a.s); i < P.D.length && P.D[i] < a.s + 70; i++) { const d = Math.hypot(P.X[i] - x, P.Z[i] - z); if (d < bd) { bd = d; bi = i; } } if (bi < 1) continue; const dx = P.X[bi] - P.X[bi - 1], dz = P.Z[bi] - P.Z[bi - 1]; if ((x - P.X[bi]) * -dz + (z - P.Z[bi]) * dx < 0) continue; const s = P.D[bi] - 4.35; if (s - a.s > (a.v * a.v) / (2 * decel * 0.6) + 1) { D.halt = { s, k }; break; } } }
    D.door ||= 0; if (D.dw !== undefined) { const o = D.door; D.dw -= dt; D.door = clamp(D.door + (D.dw > 0 ? dt / 1.4 : -dt / 1.6), 0, 1); if (!o && D.door > 0) this.say('doors', a.p, 0.7, 45); if (o === 1 && D.door < 1) this.say('doors', a.p, 0.8, 45); if (D.dw < -2.4) { D.dw = undefined; D.door = 0; D.served = D.halt?.k; D.halt = null; } return 0; }
    if (!D.halt) return 99; const g = D.halt.s - a.s; if (g < -3) { D.halt = null; return 99; } if (g < 0.35 && a.v < 0.5) { D.dw = 8 + this.rnd() * 8; return 0; } return Math.max(g > 0.3 ? 0.4 : 0, Math.sqrt(Math.max(0, 2 * decel * 0.5 * g)));
  }
  /** is a round thing at (x,z) on the path within sight? */
  private see(a: Agent, x: number, z: number, hw: number, hl: number, v: number, c: number, block: (d: number, v?: number) => void) { const P = a.path, lim = Math.min(48, 9 + a.v * 3.2), w = a.wid / 2 + hw + (a.kind === 'bike' ? 0.15 : 0.35); if (c < -0.5 && a.kind !== 'bike') return; for (let i = P.idx(a.s + a.len * 0.2); i < P.D.length; i++) { const d = P.D[i] - a.s; if (d > lim) return; const dx = P.X[i] - x, dz = P.Z[i] - z, q = dx * dx + dz * dz; const R = w + (Math.abs(c) < 0.6 && hl > 1 ? hl * 0.6 : 0); if (q < R * R + 0.6) { block(d - a.len / 2 - (Math.abs(c) >= 0.6 ? hl : 0.3), Math.max(0, v)); return; } } }
  /** where the front bumper would touch the box of another vehicle, following the own path */
  private touch(a: Agent, x: number, z: number, sx: number, cz: number, hw: number, hl: number, v: number, block: (d: number, v?: number) => void): number {
    const P = a.path, half = a.len / 2, lim = Math.min(56, 9 + a.v * 3.4), aw = a.wid / 2, m = a.kind === 'bike' ? 0.10 : 0.20, ox = x - a.p.x, oz = z - a.p.z, R = lim + hl + half; if (ox * ox + oz * oz > R * R) return -1; const off = a.data.off || 0; let s = a.s + half - 0.5; const s1 = Math.min(P.len, a.s + half + lim); for (let i = P.idx(s); i < P.D.length - 1 && s < s1; ) { while (i < P.D.length - 2 && P.D[i + 1] < s) i++; const l = Math.max(1e-6, P.D[i + 1] - P.D[i]), tx = (P.X[i + 1] - P.X[i]) / l, tz = (P.Z[i + 1] - P.Z[i]) / l, u = s - P.D[i]; const px = P.X[i] + tx * u - tz * off - x, pz = P.Z[i] + tz * u + tx * off - z; const c = Math.abs(tx * sx + tz * cz), q = Math.abs(tx * cz - tz * sx); const la = Math.abs(px * cz - pz * sx), lo = Math.abs(px * sx + pz * cz); if (la < hw + m + aw * c && lo < hl + aw * q + 0.1) { block(s - a.s - half, Math.max(0, v)); return s - a.s - half; } const far = Math.max(la - hw - aw, lo - hl - aw); s += Math.max(0.7, far - 0.6); } return -1;
  }
  private pose(a: Agent, s: number, f: number, r: number, m: THREE.Matrix4) { const P = a.path; P.at(s + f, a.a); P.at(s - r, a.b); const o = a.data.off || 0; if (o > 0.005) { const dx = a.a.x - a.b.x, dz = a.a.z - a.b.z, l = Math.hypot(dx, dz) || 1; a.a.x -= (dz / l) * o; a.a.z += (dx / l) * o; a.b.x -= (dz / l) * o; a.b.z += (dx / l) * o; } _z.subVectors(a.b, a.a).normalize(); _x.crossVectors(up, _z).normalize(); _y.crossVectors(_z, _x); const k = r / (f + r); _c.copy(a.b).lerp(a.a, k); m.makeBasis(_x, _y, _z).setPosition(_c); return _c; }
  /** one short sound in space, only when somebody can hear it */
  private say(kind: string, p: { x: number; y: number; z: number }, k: number, reach: number) { const H = this.g.hpos; if (Math.hypot(p.x - H.x, p.y - H.y, p.z - H.z) < reach) (this.g.snd as any)?.at?.(kind, p.x, p.y + 0.6, p.z, k); }
  /** everything that hums, rolls or rattles within 220 m of the player; the array and its entries are reused */
  sources(): Source[] {
    const H = this.g.hpos, L = this.src; let n = 0; if (this.group.visible) { for (const a of this.list) { if (a.data.me || Math.hypot(a.p.x - H.x, a.p.z - H.z) > 220) continue; const s = (this.pooled[n] ||= { id: 0, kind: 'car', x: 0, y: 0, z: 0 }); s.id = a.id; s.kind = a.kind === 'car' ? CARS[a.model].voice ?? 'car' : a.kind; s.x = a.p.x; s.y = a.p.y + 0.6; s.z = a.p.z; s.vx = Math.sin(a.h) * a.v; s.vz = Math.cos(a.h) * a.v; s.k = a.data.load ?? 0.2; L[n++] = s; } n = this.rail.sources(L, n); } L.length = n; return L;
  }
  /** The front wheels point at the lane a few metres ahead, as a driver would steer: no jitter from the corners of the path. Body roll and dive follow from what the car does. */
  private aim(a: Agent, dt: number) {
    const wb = a.f + a.r, ld = 2.2 + a.v * 0.35 + wb * 0.5, P = a.path; P.at(Math.min(P.len, a.s + a.f + ld), _q); const dx = _q.x - a.a.x, dz = _q.z - a.a.z, fx = Math.sin(a.h), fz = Math.cos(a.h), l = Math.hypot(dx, dz); if (a.v > 0.25 && l > 0.8) { const s = Math.asin(clamp((dx * fz - dz * fx) / l, -1, 1)); a.steer = damp(a.steer, clamp(Math.atan((2 * wb * Math.sin(s)) / (ld + wb)), -0.6, 0.6), 5, dt); }
    const yaw = (a.v * Math.tan(a.steer)) / wb; a.data.dh = damp(a.data.dh || 0, yaw, 6, dt); a.data.lv = (a.data.lv || 0) + ((-yaw * a.v * 0.0085 - (a.data.lean || 0)) * 38 - (a.data.lv || 0) * 7) * dt; a.data.lean = clamp((a.data.lean || 0) + a.data.lv * dt, -0.05, 0.05); a.data.pv = (a.data.pv || 0) + ((clamp(a.data.acc || 0, -5, 3) * 0.0062 - (a.data.dive || 0)) * 46 - (a.data.pv || 0) * 8) * dt; a.data.dive = clamp((a.data.dive || 0) + a.data.pv * dt, -0.035, 0.03);
  }
  /** -1 left, 1 right: which way the driver is about to turn */
  private indicate(a: Agent, dt: number) { let d = 0; for (const q of a.path.turns) if (a.s > q.a - 8 - a.v * 3 && a.s < q.b + a.len * 0.3) { d = q.d; break; } a.data.ind = d; const o = a.data.blink || 0; a.data.blink = d ? (o + dt * 1.45) % 1 : 0; if (d && (o < 0.5) !== (a.data.blink < 0.5)) this.say('indicator', a.p, a.data.blink < 0.5 ? 0.5 : 0.35, 9); }
  /** the trailing half follows the joint in front and its own axle on the path behind */
  private trail(a: Agent) {
    const m = a.m.elements, h = BUS_L[0] / 2 + BUS_J, d = BUS_L[1] / 2 + BUS_J; _q.set(m[12] + m[8] * h, m[13] + m[9] * h, m[14] + m[10] * h); a.path.at(Math.max(a.path.D[0], a.s - h - d - BUS_AX[1][0]), _c); if (a.s - h - d - BUS_AX[1][0] < a.path.D[0]) _c.set(_q.x + m[8] * 4, _q.y + m[9] * 4, _q.z + m[10] * 4); else { const o = a.data.off || 0, dx = _q.x - _c.x, dz = _q.z - _c.z, l = Math.hypot(dx, dz) || 1; _c.x -= (dz / l) * o; _c.z += (dx / l) * o; } _z.subVectors(_c, _q).normalize(); _x.crossVectors(up, _z).normalize(); _y.crossVectors(_z, _x); const T = (a.data.tm ||= new THREE.Matrix4()) as THREE.Matrix4; T.makeBasis(_x, _y, _z).setPosition(_q.x + _z.x * d, _q.y + _z.y * d, _q.z + _z.z * d); a.data.joint = Math.asin(clamp(m[8] * _z.z - m[10] * _z.x, -0.9, 0.9)) / 2; return T;
  }
  update(dt: number) {
    if (this.loose.length) this.slide(Math.min(dt, 0.05));
    const g = this.g, C = g.cam.position; this.t -= dt; this.tick++; const jump = this.last.distanceTo(C) > 160; this.last.copy(C); if (jump) this.list = this.list.filter((a) => a.data.me || a.p.distanceTo(C) < 330); this.mine(dt);
    const night = G.uNight.value, rainy = Math.max(G.uRain.value, G.uWet.value * 0.4), day = rush(g.atmo.hours); const N = { car: Math.round(34 * this.density * day), bus: Math.round(4 * this.density * (day < 0.2 ? 0.25 : 1)), bike: Math.round(17 * this.density * day * (1 - 0.45 * rainy)) };
    if (this.t < 0 || jump) { this.t = 0.3; const out = C.y - g.hf.at(C.x, C.z) > 160; for (const k of ['car', 'bus', 'bike'] as const) { let miss = N[k] - this.count(k); let tries = jump ? 90 : 3; while (!out && miss > 0 && tries-- > 0) if (this.spawn(k, jump ? 26 : k === 'bike' ? 90 : 170, k === 'bike' ? 190 : 330)) miss--; } }
    for (const f of this.cars) f.begin(); for (const f of this.coach) f.begin(); this.crew.begin(); let np = 0; let road = 0; const M = new THREE.Matrix4(), H = g.hpos; this.beam = night > 0.1 || G.uRain.value > 0.12 || G.uWet.value > 0.55; const lit = night > 0.02;
    for (const a of this.list) if (!a.data.me && ((this.tick + a.id) % 3 === 0 || a.data.fs === undefined)) this.foresee(a);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const a = this.list[i]; if (a.data.cop && a.p.distanceTo(C) < 17) this.crew.car(a.m, a.rnd, cabinOf(a.model), C, 0); if (a.data.me) { if (a.data.left && !a.data.rig) this.cars[a.model].put(a.m, a.col, a.roll, 0, 1 + a.rnd, 0, a.p.distanceTo(C), 0, 0, 0, 1); continue; } this.drive(a, dt); if (a.data.back > 0) { a.v = 0; const q = Math.min(1, a.data.back, 3.4 - a.data.back) * dt; a.data.back -= Math.max(q, 0.1 * dt); a.s -= q; a.roll += q / 0.32; } else if (a.data.rest > 0) { a.data.rest -= dt; a.v = 0; } a.s += a.v * dt; const R = a.kind === 'car' ? CARS[a.model].wr : 0.48; a.roll -= (a.v * dt) / R; const tail = a.kind === 'bus' ? 24 : a.len; const over = a.path.len - a.s < a.f + 0.6;
      const far = Math.hypot(a.p.x - C.x, a.p.z - C.z); if (over || a.data.gone || far > 390 || (a.stuck > 45 && far > 60) || a.stuck > 110 || (a.path.end && a.stuck > 1.5 && (far > 45 || a.stuck > 9))) { this.list.splice(i, 1); continue; }
      a.path.drop(a.s - tail - 20); if (a.kind !== 'bike') this.indicate(a, dt);
      const c = this.pose(a, a.s, a.f, a.r, a.m); a.p.copy(c); const zx = a.m.elements[8], zz = a.m.elements[10]; a.h = Math.atan2(-zx, -zz); this.aim(a, dt);
      const d = c.distanceTo(C); const on = (a.data.blink || 0) < 0.5 && a.data.ind; const lamps = (on < 0 ? LAMP.left : on > 0 ? LAMP.right : 0) + (this.beam ? LAMP.beam : 0); if (a.kind === 'car' && d < 17) this.crew.car(a.m, a.rnd, cabinOf(a.model), C, a.data.lean || 0); if (a.kind === 'car') this.cars[a.model].put(a.m, a.col, a.roll, a.steer, 1.001 + a.rnd * 0.998, a.brake, d, a.data.lean || 0, a.data.dive || 0, lamps); else if (a.kind === 'bus') { const T = this.trail(a), z = 1.001 + a.rnd * 0.998, w = (a.data.lean || 0) * 0.8; this.coach[COACH.bus].put(a.m, 0xffffff, a.roll, a.steer, z, a.brake, d, w, a.data.joint, lamps, a.data.door || 0); this.coach[COACH.tail].put(T, 0xffffff, a.roll, 0, z, a.brake, d, w * 0.7, a.data.joint, lamps, a.data.door || 0); if (d < 34) busCrew(this.crew, a.m, 0, a.rnd, C, w); if (T.elements[12] && Math.hypot(T.elements[12] - C.x, T.elements[14] - C.z) < 34) busCrew(this.crew, T, 1, a.rnd, C, w * 0.7); }
      if (a.kind !== 'bike') { road = Math.max(road, (0.25 + Math.min(1, a.v / 11)) * (a.kind === 'bus' ? 1.3 : 1) * Math.exp(-H.distanceTo(c) / 13)); if (lit && np < 40 && d < 200) this.pool.setMatrixAt(np++, M.copy(a.m).multiply(_m1.makeTranslation(0, a.kind === 'bus' ? 0.66 : CARS[a.model].hl[1], -a.len / 2 + 0.05))); }
    }
    for (const f of this.cars) f.end(); for (const f of this.coach) f.end(); this.pool.count = np; this.pool.visible = np > 0; if (np) this.pool.instanceMatrix.needsUpdate = true; this.near.road = damp(this.near.road, road, 6, dt); this.rail.update(dt, this.density, this.crew); this.crew.end(); this.contacts(C); this.near.rail = this.rail.near; this.solid();
  }
  // ---- cars that somebody can get into --------------------------------------------------------------------------------
  /** the car the player drives: set every frame by whoever moves it, null otherwise. The rest of the traffic treats it as an obstacle. */
  player: { x: number; z: number; yaw: number; v: number; L: number; W: number } | null = null;
  private rig: Rig | null = null; private ghost: Agent | null = null; private spare: Rig[] = []; private left: { car: NearCar; a: Agent; tag: string }[] = []; private gone: { kind: number; k: number; x: number; z: number; arr: Float32Array | null; ch: object | null }[] = []; private from = new WeakMap<NearCar, { a?: Agent; k?: number }>(); private chk = 0;
  private field(kind: number) { return this.g.city.props.filter((p) => p.t === PROP.car)[kind].f; }
  private info(kind: number, tint: number, rnd: number, x: number, y: number, z: number, h: number, v: number, parked: boolean, crew: boolean, id: string, dist: number): NearCar { const K = CARS[kind], m = midOf(kind); if (!PLATES.length) carLods(kind); return { kind, tint, plate: PLATES[Math.floor(rnd * 16)] ?? '', x: x - Math.sin(h) * m, y, z: z - Math.cos(h) * m, yaw: h, v, parked, crew, L: K.L, W: K.W, H: highOf(kind), wheelbase: K.ax[1] - K.ax[0], track: K.W - 0.22, wheelR: K.wr, id, rnd, dist, own: rnd >= 1 ? Math.floor(rnd * 16) - 16 : undefined }; }
  /** the nearest car whose bodywork is within r metres: parked, waiting, driving or left behind */
  private contacts(c:THREE.Vector3){
    const s=this.contact;s.begin(c);
    for(const a of this.list)if(a.kind==='car'&&(!a.data.me||a.data.left||a.data.cop))s.add(a.model,a.p.x,a.p.y,a.p.z,a.h+Math.PI);
    if(this.rig){const p=this.rig.root.position;s.add(this.rig.kind,p.x,p.y,p.z,this.rig.root.rotation.y);}
    for(const b of this.loose)s.add(b.rig.kind,b.x,b.y,b.z,b.yaw);
    let kind=0;
    for(const p of this.g.city.props){
      if(p.t!==PROP.car)continue;
      for(let j=Math.floor((c.z+HZ-56)/TILE);j<=Math.floor((c.z+HZ+56)/TILE);j++)
        for(let i=Math.floor((c.x+HX-56)/TILE);i<=Math.floor((c.x+HX+56)/TILE);i++){
          const a=p.f.tiles.get(j*NX+i);if(!a)continue;
          for(let o=0;o<a.length;o+=ST)s.add(kind,a[o],a[o+1],a[o+2],a[o+3]);
        }
      kind++;
    }
    s.end();
  }
  /** Access a parked car already streamed in the district. No vehicle is spawned. */
  parkingSpot(){
    const P=this.g.hpos,H=this.g.hf;
    let best=Infinity,spot:{x:number,z:number,yaw:number}|undefined;
    let kind=0;
    for(const prop of this.g.city.props){
      if(prop.t!==PROP.car)continue;
      const K=CARS[kind++];
      for(const a of prop.f.tiles.values())for(let j=0;j<a.length;j+=ST){
        const x=a[j],z=a[j+2],h=a[j+3]+Math.PI,d=Math.hypot(x-P.x,z-P.z);
        if(d>best||d<5||Math.abs(a[j+1]-H.at(x,z))>1.3)continue;
        for(const s of [-1,1]){
          const r=s*(K.W/2+.83),px=x+Math.cos(h)*r+Math.sin(h)*.56,pz=z-Math.sin(h)*r+Math.cos(h)*.56;
          const ground=H.id(px,pz);
          if(ground===ID.building||ground===ID.water||Math.abs(H.at(px,pz)-a[j+1])>.32)continue;
          const yaw=Math.atan2(px-x,pz-z)+s*.39;
          if([1,2,3].some(t=>H.id(px+Math.sin(yaw)*t,pz+Math.cos(yaw)*t)===ID.building))continue;
          const score=d+(ground===ID.tiles||ground===ID.klinker?0:30);
          if(score<best){best=score;spot={x:px,z:pz,yaw};}
        }
      }
    }
    return spot;
  }
  find(x: number, z: number, r: number): NearCar | null {
    let b: NearCar | null = null, bd = r; const H = this.g.hpos.y; const away = (kind: number, cx: number, cz: number, h: number) => { const dx = x - cx, dz = z - cz, s = Math.sin(h), c = Math.cos(h), K = CARS[kind]; return Math.hypot(Math.max(0, Math.abs(dx * s + dz * c) - K.L / 2), Math.max(0, Math.abs(dx * c - dz * s) - K.W / 2)); };
    for (const a of this.list) { if (a.kind !== 'car' || (a.data.me && !a.data.left) || Math.abs(a.p.y - H) > 2.5 || Math.abs(a.p.x - x) + Math.abs(a.p.z - z) > r + 9) continue; const d = away(a.model, a.p.x, a.p.z, a.h); if (d < bd) { bd = d; b = this.info(a.model, a.col, a.data.left ? a.rnd : 0.001 + a.rnd * 0.998, a.p.x, a.p.y, a.p.z, a.h, a.v, !!a.data.left, !a.data.left, (a.data.left ? 'l' : 't') + a.id, d); this.from.set(b, { a }); } }
    const R = r + 3, i0 = Math.floor((x - R + HX) / TILE), i1 = Math.floor((x + R + HX) / TILE), j0 = Math.floor((z - R + HZ) / TILE), j1 = Math.floor((z + R + HZ) / TILE); let kind = 0; for (const p of this.g.city.props) { if (p.t !== PROP.car) continue; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * NX + i, a = p.f.tiles.get(k); if (!a) continue; for (let o = 0; o < a.length; o += ST) { if (Math.abs(a[o] - x) > r + 4 || Math.abs(a[o + 2] - z) > r + 4 || Math.abs(a[o + 1] - H) > 2.5) continue; const h = a[o + 3] + Math.PI, d = away(kind, a[o], a[o + 2], h); if (d < bd) { bd = d; b = this.info(kind, a[o + 5], rndAt(a[o], a[o + 2]), a[o], a[o + 1], a[o + 2], h, 0, true, false, 'p' + k + '_' + o, d); this.from.set(b, { k }); } } } kind++; }
    return b;
  }
  /** a parked car that was taken: not drawn, not solid, also after its tile has come back */
  private hide(q: { kind: number; k: number; x: number; z: number; arr: Float32Array | null; ch: object | null }) {
    const f = this.field(q.kind), a = f.tiles.get(q.k); let hit = false; if (a && a !== q.arr) { q.arr = a; for (let o = 0; o < a.length; o += ST) if (Math.abs(a[o] - q.x) < 0.01 && Math.abs(a[o + 2] - q.z) < 0.01 && a[o + 1] > -900) { a[o + 1] = -9999; f.dirty = true; hit = true; q.x = a[o]; q.z = a[o + 2]; (q as any).yaw = a[o + 3]; } }
    const c = this.g.ph.chunks.find((e) => e.tag === 'o' + q.k); if (c && c !== q.ch && (q as any).yaw !== undefined) { q.ch = c; const p = c.bvh.geometry.attributes.position as THREE.BufferAttribute, A = p.array as Float32Array, w = (q as any).yaw as number, cs = Math.cos(w), sn = Math.sin(w), at = (u: number, v: number) => [q.x + u * cs + v * sn, q.z - u * sn + v * cs]; const e = at(-0.86, -2.1), g = at(0.86, 2.1); for (let i = 0; i + 48 <= A.length; i += 3) if (Math.abs(A[i] - e[0]) < 0.02 && Math.abs(A[i + 2] - e[1]) < 0.02 && Math.abs(A[i + 6] - g[0]) < 0.02 && Math.abs(A[i + 8] - g[1]) < 0.02) { for (let j = 0; j < 16; j++) A[i + j * 3 + 1] -= 2000; break; } } // body and roof box, far below: their places in the tree stay, nothing is found there
    return hit;
  }
  private phantom(c: NearCar): Agent { return { id: ++this.ids, kind: 'car', v: 0, s: 0, path: null as any, len: c.L, wid: c.W, f: c.wheelbase / 2, r: c.wheelbase / 2, model: c.kind, col: c.tint, rnd: c.rnd, roll: 0, steer: 0, brake: 0, stuck: 0, p: new THREE.Vector3(c.x, c.y, c.z), a: new THREE.Vector3(), b: new THREE.Vector3(), h: c.yaw, m: new THREE.Matrix4(), max: 1, acc: 1, data: { me: true, fu: new Float32Array(NF * 4), fs: 0, lim: 99 }, cars: 1 }; }
  /** takes this car out of the street and gives it back as something to drive */
  take(c: NearCar): Rig | null {
    const q = this.from.get(c); let rig: Rig | null = null; if (q?.a?.data.left) { const i = this.left.findIndex((l) => l.a === q.a); if (i < 0) return null; const l = this.left[i]; this.left.splice(i, 1); this.g.ph.dropStatic(l.tag); this.list = this.list.filter((a) => a !== l.a); rig = l.a.data.rig as Rig | null; }
    else if (q?.a) { const a = q.a, i = this.list.indexOf(a); if (i < 0) return null; this.list.splice(i, 1); c.x = a.p.x - Math.sin(a.h) * midOf(a.model); c.y = a.p.y; c.z = a.p.z - Math.cos(a.h) * midOf(a.model); c.yaw = a.h; c.v = a.v; this.stepOut(a); }
    else if (q?.k !== undefined) { const m = midOf(c.kind), g = { kind: c.kind, k: q.k, x: c.x + Math.sin(c.yaw) * m, z: c.z + Math.cos(c.yaw) * m, arr: null, ch: null }; if (!this.hide(g)) return null; this.gone.push(g); } else return null;
    if (this.rig) this.rig.dispose(); if (!rig) { rig = this.build(c.kind); } rig.dress(c); this.rig = rig; const a = (this.ghost = this.phantom(c)); a.m = rig.own.matrixWorld; this.list.push(a); return rig;
  }
  private build(kind: number) { const i = this.spare.findIndex((r) => r.kind === kind); let r: Rig; if (i >= 0) r = this.spare.splice(i, 1)[0]; else { r = new Rig(kind, this.pool.geometry, this.pool.material as THREE.Material, L_TRANS); r.onClick = (q, on) => this.say('indicator', q.root.position, on ? 0.5 : 0.35, 9); r.onDispose = (q) => this.free(q); } r.mend(); this.group.add(r.root); (this.g as any).pipe?.shadows?.add?.(r.root); return r; }
  /** one car with doors and seats while the game loads, so that the first one you get into is ready; call what comes back to put it away */
  sample() { const r = this.build(0); return () => this.free(r); }
  /** the pieces of the car somebody walks up to are cut before the door opens */
  near1 = -1; ahead(kind: number) { if (this.near1 === kind) return; this.near1 = kind; setTimeout(() => partsOf(kind), 30); }
  /** out of the scene; kept for the next car of the same kind */
  private free(r: Rig) { (this.g as any).pipe?.shadows?.remove?.(r.root); r.root.removeFromParent(); if (!this.spare.includes(r)) this.spare.push(r); if (this.rig === r) { this.rig = null; this.player = null; this.list = this.list.filter((a) => a !== this.ghost); this.ghost = null; r.tick(0, 0, 0, false); } }
  /** a patrol car: seen and avoided by everybody, solid, moved by police.ts */
  patrol(kind: number, x: number, y: number, z: number, yaw: number) { const rig = this.build(kind), c: NearCar = { kind, tint: 0xffffff, plate: PLATES[5] ?? '', x, y, z, yaw, v: 0, parked: false, crew: true, L: CARS[kind].L, W: CARS[kind].W, H: highOf(kind), wheelbase: CARS[kind].ax[1] - CARS[kind].ax[0], track: CARS[kind].W - 0.22, wheelR: CARS[kind].wr, id: 'cop', rnd: 0.31, dist: 0 }; rig.dress(c); rig.livery(); const a = this.phantom(c); a.data.cop = true; a.m = rig.own.matrixWorld; this.list.push(a); return { rig, a }; }
  patrolled(a: Agent, r: Rig, p: THREE.Vector3, yaw: number, v: number, dt: number) { const m = midOf(r.kind), F = a.data.fu as Float32Array; a.p.set(p.x + Math.sin(yaw) * m, p.y, p.z + Math.cos(yaw) * m); a.h = yaw; a.v = a.data.fs = v; a.stuck = v < 0.2 ? a.stuck + dt : 0; for (let k = 0; k < NF; k++) { F[k * 4] = a.p.x + Math.sin(yaw) * v * TF * k; F[k * 4 + 1] = a.p.z + Math.cos(yaw) * v * TF * k; F[k * 4 + 2] = Math.sin(yaw); F[k * 4 + 3] = Math.cos(yaw); } if (!this.list.includes(a)) this.list.push(a); r.tick(dt, G.uNight.value, v, false); }
  unpatrol(r: Rig, a: Agent) { this.list = this.list.filter((b) => b !== a); this.free(r); }
  /** a car that was left somewhere goes back to its owner */
  tow(r: Rig) { const i = this.left.findIndex((l) => l.a.data.rig === r); if (i < 0) return; const l = this.left[i]; this.left.splice(i, 1); this.g.ph.dropStatic(l.tag); this.list = this.list.filter((a) => a !== l.a); this.free(r); if (l.car.own !== undefined) this.onOwn?.(l.car.own, null); }
  /** parked cars that somebody pushed, as long as they slide */
  loose: Loose[] = [];
  /** a parked car comes off its handbrake */
  shove(c: NearCar): Loose | null {
    if (this.loose.length > 5) return null; const q = this.from.get(c); let rig: Rig | null = null; if (q?.a) { if (!q.a.data.left) return null; const i = this.left.findIndex((l) => l.a === q.a); if (i < 0) return null; const l = this.left[i]; this.left.splice(i, 1); this.g.ph.dropStatic(l.tag); this.list = this.list.filter((a) => a !== l.a); rig = l.a.data.rig as Rig | null; }
    else if (q?.k !== undefined) { const m = midOf(c.kind), g = { kind: c.kind, k: q.k, x: c.x + Math.sin(c.yaw) * m, z: c.z + Math.cos(c.yaw) * m, arr: null, ch: null }; if (!this.hide(g)) return null; this.gone.push(g); } else return null;
    if (!rig) { rig = this.build(c.kind); rig.dress(c); } const b: Loose = { rig, c, x: c.x, y: c.y, z: c.z, yaw: c.yaw, vx: 0, vz: 0, w: 0, still: 0 }; this.loose.push(b); return b;
  }
  /** nobody at the wheel any more, but it still has its speed */
  release(rig: Rig, x: number, y: number, z: number, yaw: number, vx: number, vz: number, w: number) { this.loose.push({ rig, c: { ...rig.car, x, y, z, yaw }, x, y, z, yaw, vx, vz, w: w * 0.6, still: 0, run: 5 }); if (this.rig === rig) { this.rig = null; this.player = null; } this.list = this.list.filter((a) => a !== this.ghost); this.ghost = null; }
  /** they slide on locked wheels, turn, hit walls and come to rest */
  private slide(dt: number) {
    const ph = this.g.ph; for (let n = Math.max(1, Math.ceil(dt * 90)), h = dt / n, e = 0; e < n; e++) for (const b of this.loose) {
      const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw); let vf = b.vx * fx + b.vz * fz, vl = b.vx * fz - b.vz * fx; const slow = (v: number, a: number) => v - Math.sign(v) * Math.min(Math.abs(v), (a + 1.3 * Math.min(3, Math.abs(v))) * h); if (b.run && b.run > 0) { b.run -= h; vf -= Math.sign(vf) * Math.min(Math.abs(vf), 0.7 * h); vl = slow(vl, 5); } else vf = slow(vf, 1.3); vl = slow(vl, 2.2); b.w = slow(b.w, 1.4); b.vx = fx * vf + fz * vl; b.vz = fz * vf - fx * vl; b.x += b.vx * h; b.z += b.vz * h; b.yaw += b.w * h;
      const R = b.c.W / 2, d = b.c.L / 2 - R; if (Math.hypot(b.vx, b.vz) > 0.02 || Math.abs(b.w) > 0.02) for (const k of [d, 0, -d]) { const q = new THREE.Vector3(b.x + Math.sin(b.yaw) * k, b.y + 0.34, b.z + Math.cos(b.yaw) * k), x0 = q.x, z0 = q.z, cs = ph.resolve(q, R, R * 2 + 0.12); if (!cs.some((c) => c.n.y < 0.6)) continue; let nx = q.x - x0, nz = q.z - z0; const m = Math.hypot(nx, nz); if (m < 0.002) continue; const l = Math.min(m, 0.5) / m; b.x += nx * l; b.z += nz * l; nx /= m; nz /= m; const vn = b.vx * nx + b.vz * nz; if (vn < 0) { if (vn < -1) b.run = 0; b.vx -= nx * vn * 1.15; b.vz -= nz * vn * 1.15; b.w *= 0.7; if (vn < -2) { b.rig.dent(new THREE.Vector3(q.x - nx * R, b.y + 0.5, q.z - nz * R), new THREE.Vector3(nx, 0, nz), Math.min(0.2, -vn * 0.018)); this.say('indicator', b.rig.root.position, 0.9, 12); } } }
      if (Math.hypot(b.vx, b.vz) > 1) (this.g.people as any).shove?.(b.x, b.z, b.yaw, b.c.L / 2 + 0.35 + Math.hypot(b.vx, b.vz) * 0.12, b.c.W / 2 + 0.35, h); b.y += (this.g.hf.ground(b.x, b.z, b.y + 0.8) - b.y) * Math.min(1, h * 14); b.still = Math.hypot(b.vx, b.vz) < 0.05 && Math.abs(b.w) < 0.05 ? b.still + h : 0;
    }
    for (const b of this.loose.slice()) { b.rig.root.position.set(b.x, b.y, b.z); b.rig.root.rotation.set(0, b.yaw, 0); b.rig.root.updateMatrixWorld(true); if (b.still > 0.3) { this.loose.splice(this.loose.indexOf(b), 1); b.rig.car = { ...b.c, x: b.x, y: b.y, z: b.z, yaw: b.yaw }; const r = this.rig, p = this.player, gh = this.ghost; this.leave(b.rig, b.x, b.y, b.z, b.yaw); if (r && r !== b.rig) { this.rig = r; this.player = p; this.ghost = gh; if (gh && !this.list.includes(gh)) this.list.push(gh); } } }
  }
  /** the car stays where it was left, solid, for the rest of the session */
  leave(rig: Rig, x: number, y: number, z: number, yaw: number) {
    const c: NearCar = { ...rig.car, x, y, z, yaw, v: 0, parked: true, crew: false }; rig.car = c; rig.rest(); rig.root.position.set(x, y, z); rig.root.updateMatrixWorld(true); rig.tick(0, 0, 0, false); if (this.rig === rig) { this.rig = null; this.player = null; } this.list = this.list.filter((a) => a !== this.ghost); this.ghost = null;
    this.stand(c, rig.own.matrixWorld, rig); if (c.own !== undefined) this.onOwn?.(c.own, [x, y, z, yaw]);
  }
  /** a car at rest: seen by everybody, solid; without a rig it is drawn like the parked ones */
  private stand(c: NearCar, at: THREE.Matrix4, rig: Rig | null) {
    const a = this.phantom(c), m = midOf(c.kind); a.data.left = true; a.data.rig = rig; a.m.copy(at); a.p.set(c.x + Math.sin(c.yaw) * m, c.y, c.z + Math.cos(c.yaw) * m); a.stuck = 99; a.data.queue = false; const K = CARS[c.kind], tag = 'left' + a.id, cap = K.blank ? c.H : K.hood[K.hood.length - 1][1]; const pos: number[] = [], ix: number[] = []; const box = (hw: number, hl: number, z0: number, y0: number, y1: number) => { const b = new THREE.BoxGeometry(hw * 2, y1 - y0, hl * 2).translate(0, (y0 + y1) / 2, z0).applyMatrix4(a.m), n = pos.length / 3; pos.push(...(b.attributes.position.array as any)); for (const q of b.index!.array as any) ix.push(q + n); }; box(c.W / 2 - 0.04, c.L / 2 - 0.06, 0, 0.02, cap); if (!K.blank) box(K.roofW + 0.06, (K.roof[K.roof.length - 1][0] - K.roof[0][0]) / 2 + 0.25, (K.roof[K.roof.length - 1][0] + K.roof[0][0]) / 2, cap, c.H); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); this.g.ph.addStatic(g, tag); this.left.push({ car: c, a, tag }); this.list.push(a);
  }
  // ---- cars of the player's own, see garage.ts
  /** one of them came to rest somewhere (null: taken away) */ onOwn: ((i: number, at: [number, number, number, number] | null) => void) | null = null;
  ownInfo(i: number, kind: number, tint: number, x: number, y: number, z: number, yaw: number): NearCar { const m = midOf(kind); return this.info(kind, tint, 1 + (i + 0.5) / 16, x + Math.sin(yaw) * m, y, z + Math.cos(yaw) * m, yaw, 0, true, false, 'own' + i, 0); }
  /** puts an own car on its place; whatever is parked there by the city makes room */
  park(c: NearCar) { const m = midOf(c.kind); this.room.push({ x: c.x + Math.sin(c.yaw) * m, z: c.z + Math.cos(c.yaw) * m, r: 2.2 }); if (this.room.length > 12) this.room.shift(); this.clear(); this.stand(c, new THREE.Matrix4().makeRotationY(c.yaw).setPosition(c.x, c.y, c.z).multiply(new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, 0, midOf(c.kind))), null); }
  unpark(i: number) {
    for (const l of this.left.filter((q) => q.car.own === i)) { this.left.splice(this.left.indexOf(l), 1); this.g.ph.dropStatic(l.tag); this.list = this.list.filter((a) => a !== l.a); const r = l.a.data.rig as Rig | null; if (r) this.free(r); }
    for (const b of this.loose.filter((q) => q.c.own === i)) { this.loose.splice(this.loose.indexOf(b), 1); this.free(b.rig); }
  }
  private room: { x: number; z: number; r: number }[] = [];
  private clear() {
    for (const q of this.room) { let kind = 0; const k = Math.floor((q.z + HZ) / TILE) * NX + Math.floor((q.x + HX) / TILE); for (const p of this.g.city.props) { if (p.t !== PROP.car) continue; const a = p.f.tiles.get(k); if (a) for (let o = 0; o < a.length; o += ST) if (a[o + 1] > -900 && Math.hypot(a[o] - q.x, a[o + 2] - q.z) < q.r) { const g = { kind, k, x: a[o], z: a[o + 2], arr: null, ch: null }; if (this.hide(g)) this.gone.push(g); } kind++; } }
  }
  /** a parking place in the street around here: the car of a stranger drives off and leaves it */
  bay(L: number, from: number): { x: number; y: number; z: number; yaw: number } | null {
    const P = this.g.hpos; let best = 260, b: { x: number; y: number; z: number; yaw: number } | null = null, kind = 0; for (const p of this.g.city.props) { if (p.t !== PROP.car) continue; const K = CARS[kind], m = midOf(kind++); if (K.L < L - 0.75) continue; for (const a of p.f.tiles.values()) for (let o = 0; o < a.length; o += ST) { const d = Math.hypot(a[o] - P.x, a[o + 2] - P.z); if (d > best || d < from || Math.abs(a[o + 1] - this.g.hf.at(a[o], a[o + 2])) > 0.6) continue; const h = a[o + 3] + Math.PI; best = d; b = { x: a[o] - Math.sin(h) * m, y: a[o + 1], z: a[o + 2] - Math.cos(h) * m, yaw: h }; } }
    return b;
  }
  /** the driver gets out on the kerb side and walks off along the nearest pavement */
  private stepOut(a: Agent) {
    const P = this.g.people as any; if (!P?.ready || !P.walker) return; const s = Math.sin(a.h), c = Math.cos(a.h), o = a.wid / 2 + 0.6; let x = 0, z = 0; for (const k of [1, -1]) { x = a.p.x - c * o * k + s * 0.2; z = a.p.z + s * o * k + c * 0.2; if (!this.g.ph.overlaps(_q.set(x, a.p.y + 0.3, z).clone(), 0.25, 1.3)) break; }
    const w = P.walker(a.rnd < 0.5 ? 'commuter' : 'stroll', x, z, a.h + Math.PI / 2); w.y = a.p.y; const E = this.roads.near(x, z, 90, (e) => e.k === FOOT && e.L > 6); let be: Edge | null = null, bi = 0, bd = 30; for (const e of E) for (let i = 0; i < e.D.length; i++) { const d = Math.hypot(e.P[i * 2] - x, e.P[i * 2 + 1] - z); if (d < bd) { bd = d; be = e; bi = i; } }
    if (be) { const dir = e2(be, bi) > be.L / 2 ? -1 : 1, p = new Path(this.roads, this.g, (f: Edge) => f.k === FOOT, 9, 0.9).start(be, dir, 0); let i0 = 0, b = 1e9; for (let i = 0; i < p.X.length; i++) { const d = Math.hypot(p.X[i] - x, p.Z[i] - z); if (d < b) { b = d; i0 = i; } } const n = Math.max(2, Math.ceil(b / 0.8)), X: number[] = [], Z: number[] = [], Y: number[] = []; for (let i = 0; i < n; i++) { const u = i / n, px = x + (p.X[i0] - x) * u, pz = z + (p.Z[i0] - z) * u; X.push(px); Z.push(pz); Y.push(this.g.hf.at(px, pz)); } const cut = <T>(A: T[], h: T[]) => { A.splice(0, i0, ...h); }; cut(p.X, X); cut(p.Z, Z); cut(p.Y, Y); cut(p.V, X.map(() => 1.4)); cut(p.C, X.map(() => 0)); p.D.length = 0; let l = 0; for (let i = 0; i < p.X.length; i++) { if (i) l += Math.hypot(p.X[i] - p.X[i - 1], p.Z[i] - p.Z[i - 1]); p.D.push(l); } p.stops.length = 0; p.turns.length = 0; w.mode = 'walk'; w.clip = w.from = 'walk'; w.path = p; w.s = 0.05; w.v = 0.4; w.pace = 1.55; }
    P.walk.push(w);
  }
  /** the player's car and the ones left behind, seen by everybody else */
  private mine(dt: number) {
    const a = this.ghost, r = this.rig, q = this.player; if (r && a) { const o = r.root, v = q?.v ?? 0, h = q ? q.yaw : o.rotation.y, m = midOf(r.kind); const x = q ? q.x : o.position.x, z = q ? q.z : o.position.z; a.p.set(x + Math.sin(h) * m, o.position.y, z + Math.cos(h) * m); a.data.w = damp(a.data.w || 0, Math.atan2(Math.sin(h - a.h), Math.cos(h - a.h)) / Math.max(dt, 1e-3), 8, dt); a.h = h; a.v = Math.abs(v); a.stuck = a.v < 0.2 ? a.stuck + dt : 0; if (q) { a.len = q.L; a.wid = q.W; }
      const F = a.data.fu as Float32Array; let px = a.p.x, pz = a.p.z, t = h, w = clamp(a.data.w, -0.8, 0.8); for (let k = 0; k < NF; k++) { F[k * 4] = px; F[k * 4 + 1] = pz; F[k * 4 + 2] = Math.sin(t); F[k * 4 + 3] = Math.cos(t); t += w * TF; w *= 0.8; px += Math.sin(t) * v * TF; pz += Math.cos(t) * v * TF; } a.data.fs = a.v;
      // standing in a queue is nothing to honk at
      a.data.queue = this.list.some((b) => b !== a && !b.data.left && b.kind !== 'bike' && Math.abs(b.p.y - a.p.y) < 3 && Math.cos(b.h - h) > 0.7 && (b.p.x - a.p.x) * Math.sin(h) + (b.p.z - a.p.z) * Math.cos(h) > 0 && Math.hypot(b.p.x - a.p.x, b.p.z - a.p.z) < b.len / 2 + a.len / 2 + 5 && Math.abs((b.p.x - a.p.x) * Math.cos(h) - (b.p.z - a.p.z) * Math.sin(h)) < 2);
      r.tick(dt, G.uNight.value, v, !!q); }
    glassMode((this.g as any).pipe?.taa !== false); this.chk -= dt; if (this.chk > 0) return; this.chk = 0.25; this.clear(); const C = this.g.cam.position; for (const g of this.gone) this.hide(g); for (const l of this.left) { const d = l.a.p.distanceTo(C), on = this.list.includes(l.a); if (d < 390 && !on) this.list.push(l.a); else if (d >= 390 && on) this.list = this.list.filter((b) => b !== l.a); const k = l.a.data.rig as Rig | null; if (k && d > 45) { l.a.m = l.a.m.clone(); l.a.data.rig = null; this.free(k); } }
  }
  private solid() {
    const H = this.g.hpos; const C: [number, Agent, number][] = []; for (const a of this.list) { if (a.kind === 'bike' || (a.data.me && !a.data.cop)) continue; C.push([a.p.distanceTo(H), a, 0]); if (a.data.tm) C.push([Math.hypot(a.data.tm.elements[12] - H.x, a.data.tm.elements[14] - H.z), a, 1]); } C.sort((x, y) => x[0] - y[0]);
    this.boxes.forEach((b, i) => { const q = C[i]; const on = !!q && q[0] < 34; const same = on && b.data.a === q[1] && b.data.car === q[2]; b.enabled = on; if (!on) { b.data.a = null; return; } b.data.a = q[1]; b.data.car = q[2]; const a = q[1]; const K = CARS[a.model], L = q[2] ? BUS_L[1] + 0.9 : a.len; b.data.size.set(a.wid * 0.98, a.kind === 'car' ? Math.max(...K.top.map((t) => t[1])) - 0.02 : 3.16, L * 0.985); b.radius = L; if (!same) { b.step(this.g.ph.time); b.prev.copy(b.m); b.inv.copy(b.m).invert(); } });
  }
}
const _m1 = new THREE.Matrix4();
const e2 = (e: Edge, i: number) => e.D[i] ?? 0;
