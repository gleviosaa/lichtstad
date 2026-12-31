import * as THREE from 'three';
import { Geo, archMat } from '../world/geo';
import { Mover, type Physics } from './physics';
import { L_MIRROR, L_ROOM } from '../render/globals';
import type { LampMap } from '../world/props';
import { GIFT, itemGeo } from './items';
import { lampGlass, lampPost } from './lamppost';
import { chestBody, chestEye, chestLid } from './chest';
import { layBoards } from './boards';
import type { Door, Lure, RoomDef, RoomLamp } from './rooms';

export type V3 = [number, number, number];
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export interface Node { p?: V3; m?: Mover; l?: V3; how: 'walk' | 'jump' | 'ride'; until?: (t: number) => boolean; r?: number; sprint?: boolean; /** direction of the long side of the piece, and how far the wall is behind it */ yaw?: number; b?: number }
export interface Lantern { p: THREE.Vector3; yaw: number; lit: boolean; flame: THREE.Object3D; cold: THREE.Object3D; node: number }
/** something worked with E. label: what the prompt says (null: nothing, leading "!": only a remark) */
export interface Use { p: THREE.Vector3; r: number; on: () => boolean; act: () => void; label?: () => string | null }
/** a close-up in which the mouse works dials, lamps, bells */
export interface Focus { cam: THREE.Vector3; look: THREE.Vector3; fov?: number; hint: () => string; targets: { id: number; p: THREE.Vector3; r: number }[]; click: (id: number, right: boolean) => void; drag?: (id: number, dx: number, dy: number) => void; wheel?: (id: number, d: number) => void; keys?: string; hover: number; over?: () => boolean; /** hit test on a plane instead of round targets */ plane?: () => { p: THREE.Vector3; n: THREE.Vector3 }; pick?: (p: THREE.Vector3) => number }
export type Pose = (t: number, p: THREE.Vector3, q: THREE.Quaternion) => void;
const UP = V(0, 1, 0), _p = V(0, 0, 0), _q = new THREE.Quaternion(), _s = V(1, 1, 1), _m = new THREE.Matrix4();
export const LUM = { amber: 0xffb45a, warm: 0xffd79a, cyan: 0x7fe0ff, rose: 0xff6a8a, lime: 0xb8ff7a, violet: 0xa78aff, white: 0xfff4e0 };

/** Everything a jumping puzzle is made of. Authored in a local frame, solved by the bot along `nodes`. */
export class Puzzle {
  /** how many boards each level lays */ boards: Record<string, number> = {}; g = new Geo(); /** what stays in plain sight when the course itself is only seen in the water */ seen = new Geo(); group = new THREE.Group(); movers: Mover[] = []; lanterns: Lantern[] = []; nodes: Node[] = []; chest!: { p: THREE.Vector3; yaw: number; lid: THREE.Object3D; coil: THREE.Object3D; open: number; /** the window in the lock, burning or dark */ hot: THREE.Object3D; cold: THREE.Object3D }; m = new THREE.Matrix4(); inv = new THREE.Matrix4(); start = V(0, 0, 0); done = false; bounds = new THREE.Box3(); hazards: ((p: THREE.Vector3, t: number) => boolean)[] = []; drafts: { p: THREE.Vector3; r: number; h: number; v: number }[] = []; tick: ((t: number, dt: number) => void) | null = null; bounceV = new Map<Mover, number>(); mirror = false; kind = 'jump'; /** no climb: the chest only asks for the solution */ free = false; data: any = null; /** jump courses are open from the start; the others open their chest when this turns true */ solved = true; bonus = false; /** one line of progress */ status: (() => string) | null = null; /** 0..1, how close: shown as signal bars */ meter: (() => number) | null = null; restore: (() => void) | null = null; /** first half done: a jump course that starts with a riddle */ gate: (() => boolean) | null = null; /** where the marker points before that */ goalAt: THREE.Vector3 | null = null; /** plays the right moves one at a time, true when finished (used by the tests) */ auto: (() => boolean) | null = null; root = new THREE.Group(); onSolved: (() => void) | null = null; uses: Use[] = []; lights: { p: THREE.Vector3; c: number; r: number; i: number }[] = [];
  /** one of the street courses: built when somebody comes near, on its own list */ city = ''; say: { name: [string, string]; hint: [string, string] } | null = null; /** taken down again */ gone = false; onDrop: (() => void)[] = [];
  // ---- hidden places
  /** on no map and in no list until somebody finds it */ hidden = false; lure: Lure | null = null; /** a closed room below the city; the puzzle's frame is the room's frame */ room: RoomDef | null = null; doors: Door[] = []; onFall: (() => void) | null = null; /** lamps, bulbs and other fittings that must not throw a shadow from the lamp inside them */ fix = new Geo(); /** parts that stand in the open city, in world coordinates */ outside: { g: Geo; o?: THREE.Object3D }[] = [];
  lamp(x: number, y: number, z: number, c: number, r: number, i: number, o: Partial<RoomLamp> = {}) { const l: RoomLamp = { p: this.w(x, y, z), c: new THREE.Color(c), r, i, ...o }; this.room!.lamps.push(l); return l; }
  /** builds something outside at a world position (y above the given height) */
  out(x: number, y: number, z: number, yaw: number, f: (g: Geo) => void) { const g = new Geo(); g.with(x, y, z, yaw, () => f(g)); this.outside.push({ g }); return this; }
  /** a pair of doors: a spot in the city and a spot in the room, each {x,y,z,yaw} with yaw = direction you look when you come out there */
  passage(city: { x: number; y: number; z: number; yaw: number }, room: { x: number; y: number; z: number; yaw: number }, into: () => string | null, back: () => string | null, r = 1.9) {
    const a = V(city.x, city.y, city.z), b = this.w(room.x, room.y, room.z), f = (p: THREE.Vector3, yaw: number) => p.clone().add(V(Math.sin(yaw) * 1.1, 0.12, Math.cos(yaw) * 1.1)); const by = this.yaw + room.yaw; this.doors.push({ p: a, r, to: f(b, by), yaw: by, label: into, pz: this, inside: false }, { p: b, r, to: f(a, city.yaw), yaw: city.yaw, label: back, pz: this, inside: true }); return this;
  } glowPts: { p: THREE.Vector3; c: number; s: number }[] = [];
  constructor(public id: string, public title: string, public place: string, public hint: string, public stars: number, private ph: Physics, x: number, public y: number, z: number, public yaw = 0) { this.m.makeRotationY(yaw).setPosition(x, y, z); this.inv.copy(this.m).invert(); this.group.name = 'puzzle-' + id; }
  /** called every frame with the camera's distance */ lod: ((d: number) => void) | null = null;
  /** something you bump into but do not see */
  solidQuad(a: V3, b: V3, c: V3, d: V3) { const s = this.g.colP.length / 3; this.g.colP.push(...a, ...b, ...c, ...d); this.g.colI.push(s, s + 1, s + 2, s, s + 2, s + 3); return this; }
  w(x: number, y: number, z: number) { return V(x, y, z).applyMatrix4(this.m); }
  /** local position of a world point */
  l(x: number, y: number, z: number): V3 { const v = V(x, y, z).applyMatrix4(this.inv); return [v.x, v.y, v.z]; }
  light(x: number, y: number, z: number, c = LUM.amber, r = 7, i = 0.6) { this.lights.push({ p: this.w(x, y, z), c, r, i }); this.glowPts.push({ p: this.w(x, y, z), c, s: r * 0.28 }); }
  node(p: V3, how: Node['how'] = 'jump', o: Partial<Node> = {}) { this.nodes.push({ p, how, ...o }); return this; }
  // ---- platforms: relics of the city of light, matches, cigars and radio valves
  /** oversized incandescent lamp, cap up */
  bulb(x: number, y: number, z: number, s = 1, col = LUM.warm, how: Node['how'] | null = 'jump') { const g = this.g; g.with(x, y, z, x * 3 + z, () => bulbGeo(g, s, col)); this.light(x, y - 1.6 * s, z, col, 6, 0.5); if (how) this.node([x, y, z], how); return this; }
  /** Eindhoven matchbox */
  matchbox(x: number, y: number, z: number, yaw = 0, s = 1, v = 0, how: Node['how'] | null = 'jump') { const g = this.g; g.with(x, y, z, yaw, () => matchGeo(g, s, v)); if (how) this.node([x, y, z], how); return this; }
  /** radio valve standing on its pins: a small round top */
  valve(x: number, y: number, z: number, h = 2.2, how: Node['how'] | null = 'jump') { const g = this.g; g.with(x, y, z, 0, () => valveGeo(g, h)); this.light(x, y - h * 0.4, z, LUM.amber, 5, 0.5); if (how) this.node([x, y, z], how); return this; }
  /** fluorescent tube in its trough, from a to b, walkable along the top */
  tube(a: V3, b: V3, w = 0.62, col = LUM.cyan, how: Node['how'] | null = 'jump') { const g = this.g; const A = V(...a), B = V(...b), L = A.distanceTo(B); const mid = A.clone().add(B).multiplyScalar(0.5); g.push(); const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), B.clone().sub(A).normalize()); const e = new THREE.Euler().setFromQuaternion(q, 'YXZ'); g.at(mid.x, mid.y, mid.z, e.y, e.x, 0); tubeGeo(g, L, w, col); g.pop(); this.light(mid.x, mid.y - 0.4, mid.z, col, 7, 0.5); if (how) { this.node(lerp3(a, b, 0.12), how); this.node(lerp3(a, b, 0.88), 'walk'); } return this; }
  /** plain slab: steel grating with brass nosing */
  slab(x: number, y: number, z: number, w: number, d: number, yaw = 0, how: Node['how'] | null = 'jump', h = 0.28) { const g = this.g; g.with(x, y, z, yaw, () => slabGeo(g, w, d, h)); if (how) this.node([x, y, z], how); return this; }
  /** bracketed scaffold mast that carries free-standing pieces */
  mast(x: number, y0: number, y1: number, z: number, r = 0.14) { const g = this.g; g.use('metal', 0x4b5459); g.cyl(x, y0, z, r, r, y1 - y0, 8); g.use('brass', 0xc89a4a); for (let y = y0 + 2; y < y1; y += 4) g.cyl(x, y, z, r * 1.5, r * 1.5, 0.12, 8); return this; }
  /** a part that changes while you play, in the puzzle's own frame */
  part(build: (g: Geo) => void, x = 0, y = 0, z = 0, ry = 0) { const g = new Geo(); g.solid = false; build(g); const o = new THREE.Mesh(Geo.mk(g.arch), archMat()); o.castShadow = true; (o as any).maxCascade = 0; o.position.set(x, y, z); o.rotation.y = ry; o.userData.dyn = true; this.root.add(o); return o; }
  /** plain glowing or painted part with a colour of its own */
  glow(geo: THREE.BufferGeometry, col: number, k = 1, x = 0, y = 0, z = 0) { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), toneMapped: false }); const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.userData.dyn = true; this.root.add(o); return o; }
  // ---- moving things
  mover(build: (g: Geo) => void, pose: Pose, data: any = {}) {
    const g = new Geo(); g.tone = this.g.tone; build(g); const mesh = new THREE.Mesh(Geo.mk(g.arch), archMat()); mesh.castShadow = true; (mesh as any).maxCascade = 1; const o = new THREE.Group(); o.add(mesh); const M = this.m, P = V(0, 0, 0), Q = new THREE.Quaternion(), S = V(1, 1, 1);
    const mv = new Mover(o, g.colliderGeometry(), (t, m) => { P.set(0, 0, 0); Q.identity(); S.setScalar(1); data.k = 1; pose(t, P, Q); if (data.k !== 1) data.fold ? S.setZ(Math.max(0.05, data.k)) : S.setScalar(Math.max(0.05, data.k)); m.compose(P, Q, S).premultiply(M); if (data.timed) mv && (mv.enabled = data.k > 0.8); });
    mv.data = data; data.ghost = !!data.timed; this.group.add(o); this.movers.push(mv); return mv;
  }
  ride(m: Mover, l: V3 = [0, 0, 0], how: Node['how'] = 'jump', until?: (t: number) => boolean) { this.nodes.push({ m, l, how, until }); return this; }
  updraft(x: number, y: number, z: number, r: number, h: number, v = 9) { this.drafts.push({ p: this.w(x, y, z), r, h, v }); return this; }
  // ---- checkpoints and reward
  lantern(x: number, y: number, z: number, yaw = 0) {
    const g = this.mirror ? this.seen : this.g; { const t = g.tone; g.tone = null; g.with(x, y, z, yaw, () => lampPost(g)); g.tone = t; }
    const mk = (lit: boolean) => { const h = new Geo(); h.solid = false; h.shadow = false; lampGlass(h, lit); const o = new THREE.Mesh(Geo.mk(h.arch), archMat()); o.position.copy(this.w(x, y, z)); o.rotation.y = this.yaw + yaw; this.group.add(o); return o; };
    const flame = mk(true), cold = mk(false); flame.visible = false; this.lanterns.push({ p: this.w(x, y, z), yaw: this.yaw + yaw, lit: false, flame, cold, node: this.nodes.length }); return this;
  }
  treasure(x: number, y: number, z: number, yaw = 0) {
    const g = this.mirror ? this.seen : this.g; { const t = g.tone; g.tone = null; g.with(x, y, z, yaw, () => chestBody(g)); g.tone = t; }
    const lid = new THREE.Group(); lid.add(chestLid()); const hold = new THREE.Group(); hold.position.copy(this.w(x, y, z)); hold.rotation.y = this.yaw + yaw; lid.position.set(0, 0.63, -0.4); const hot = chestEye(true), cold = chestEye(false); hot.visible = false; hold.add(lid, hot, cold);
    const c = new Geo(); c.solid = false; c.shadow = false; itemGeo(GIFT[this.id] ?? 'spark', c); const coil = new THREE.Mesh(Geo.mk(c.arch), archMat()); coil.position.set(0, 0.5, 0); coil.visible = false; hold.add(coil); this.group.add(hold); this.chest = { p: this.w(x, y, z), yaw: this.yaw + yaw, lid, coil, open: 0, hot, cold }; this.light(x, y + 1, z, LUM.amber, 9, 0.9); this.node([x + Math.sin(yaw) * 1.4, y, z + Math.cos(yaw) * 1.4], 'walk'); return this;
  }
  finish(scene: THREE.Object3D, lm: LampMap, outdoors: THREE.Object3D = scene) {
    for (const q of this.outside) { const m = q.g.build(); q.o = m; outdoors.add(m); m.updateMatrixWorld(true); m.traverse((c) => { c.matrixAutoUpdate = false; }); if (q.g.colI.length) this.ph.addStatic(q.g.colliderGeometry(), 'out-' + this.id); }
    if (this.room) { const f = this.fix.build(); f.applyMatrix4(this.m); this.group.add(f); }
    if (this.mirror) { const f = this.seen.build(); f.applyMatrix4(this.m); this.group.add(f); const cg = this.seen.colliderGeometry(); cg.applyMatrix4(this.m); this.ph.addStatic(cg, 'pz-seen-' + this.id); }
    const o = this.g.build(); o.applyMatrix4(this.m); if (this.root.children.length) { this.root.applyMatrix4(this.m); this.group.add(this.root); } if (this.mirror) o.traverse((c) => c.layers.set(L_MIRROR)); this.group.add(o); if (this.g.colI.length) { const cg = this.g.colliderGeometry(); cg.applyMatrix4(this.m); layBoards(this, this.ph, this.ph.addStatic(cg, 'pz-' + this.id)); }
    for (const m of this.movers) { this.ph.addMover(m); m.sync(); } this.group.updateMatrixWorld(true); this.group.traverse((c: any) => { if (c.userData.dyn || c.parent?.userData.dyn) return; if (c.isMesh && !c.parent?.matrixAutoUpdate === false) c.matrixAutoUpdate = false; }); const c = new THREE.Color(); for (const l of this.lights) lm.add(l.p.x, l.p.z, l.r, l.i * 0.35, c.set(l.c)); this.bounds.setFromObject(this.group).expandByScalar(18); if (this.room) { this.room.box.copy(this.bounds).expandByScalar(4); this.group.visible = false; this.group.traverse((c) => { if ((c as THREE.Mesh).isMesh) c.castShadow = false; }); o.traverse((c) => c.layers.enable(L_ROOM)); for (const m of this.movers) m.obj.traverse((c) => c.layers.enable(L_ROOM));} if (!this.start.lengthSq()) this.start.copy(this.lanterns[0]?.p ?? this.w(0, 0, 0)); scene.add(this.group);
    // Puzzle objects stay alive all game. Physics, difficulty boards and visual
    // meshes now own their copies and no longer require construction buffers.
    this.g.releaseBuffers();
    this.seen.releaseBuffers();
    this.fix.releaseBuffers();
    for (const q of this.outside) q.g.releaseBuffers();
    return this;
  }
}
const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** smooth back-and-forth 0..1..0 with rests at both ends */
export const shuttle = (t: number, T: number, rest = 0.22) => { let u = (t / T) % 1; if (u < 0) u += 1; const tri = u < 0.5 ? u * 2 : 2 - u * 2; const v = Math.max(0, Math.min(1, (tri - rest / 2) / (1 - rest))); return v * v * (3 - 2 * v); };
/** on/off with quick, readable shrink at the end */
export const blink = (t: number, T: number, on: number, ph: number) => { let u = ((t / T + ph) % 1 + 1) % 1; if (u < 0.05) return Math.max(0.05, u / 0.05); if (u < on - 0.05) return 1; if (u < on) return 0.86 + 0.14 * Math.cos((u - on) * 900); return Math.max(0.05, 0.86 - (u - on) / 0.04); };
export const yawQ = (q: THREE.Quaternion, a: number) => q.setFromAxisAngle(UP, a);

/** outline of a pear-shaped lamp, rounded with a spline so its silhouette has no corners */
const BULB = new THREE.SplineCurve([[0.004, -3.46], [0.55, -3.33], [1.02, -2.9], [1.18, -2.35], [1.05, -1.75], [0.78, -1.25], [0.70, -0.95]].map(([a, b]) => new THREE.Vector2(a, b))).getPoints(26).map((q) => [Math.max(0.004, q.x), q.y] as [number, number]);
export const bulbGeo = (g: Geo, s: number, col: number) => { const T = 1.18 * s; g.use('brass', 0xd0a050); g.lathe([[T * 0.94, -0.14], [T, -0.10], [T, -0.03], [T * 0.93, 0], [0.001, 0]], 28, 0, Math.PI * 2, { hard: true }); g.use('metal', 0x2a2e30); g.cyl(0, 0.0, 0, T * 0.42, T * 0.38, 0.02, 20, { solid: false }); const so = g.solid; g.use('brass', 0xb98a3e); const thr: [number, number][] = []; for (let i = 0; i <= 10; i++) thr.push([T * (i % 2 ? 0.92 : 0.80), -0.95 * s + (i / 10) * 0.82 * s]); g.lathe(thr, 24); g.solid = false; g.use('plaster', col, 3.2); g.lathe(BULB.map(([r, y]) => [r * s, y * s] as [number, number]), 44); g.solid = so; };
const MB = [[0xe8c12a, 0xb3261e], [0x2f63a8, 0xf0ead8], [0xb3261e, 0xf0d23a], [0x2c7a4b, 0xf0ead8], [0xe06a2a, 0x23303a]];
export const matchGeo = (g: Geo, s: number, v: number) => { const [a, b] = MB[v % 5]; const w = 2.9 * s, d = 1.8 * s, h = 0.62; g.use('plaster', a); g.box(0, -h, 0, w * 0.86, h, d, { bevel: 0.02 }); const so = g.solid; g.solid = false; g.use('plaster', b); g.box(0, 0.001, 0, w * 0.62, 0.008, d * 0.66, { skip: 'b' }); g.use('plaster', a); g.cyl(0, 0.006, 0, d * 0.25, d * 0.25, 0.008, 24); g.use('plaster', b); g.box(0, 0.01, 0, 0.10 * s, 0.008, d * 0.34); g.use('leather', 0x4a2a22); for (const k of [-1, 1]) g.box(0, -h * 0.86, k * (d / 2 + 0.004), w * 0.84, h * 0.72, 0.012); g.solid = so; g.use('wood', 0xd8b98a); g.box(-w * 0.45, -h * 0.94, 0, w * 0.12, h * 0.86, d * 0.95); g.solid = false; for (let i = 0; i < 9; i++) { const z = (i / 8 - 0.5) * d * 0.8; g.use('wood', 0xe6cfa2); g.box(-w * 0.53, -h * 0.5 + (i % 2) * 0.09, z, w * 0.12, 0.07, 0.07); g.use('plaster', 0xa8281e); g.sphere(-w * 0.60, -h * 0.46 + (i % 2) * 0.09, z, 0.065, 6); } g.solid = so; };
export const valveGeo = (g: Geo, h: number) => { g.use('brass', 0xc89a4a); g.lathe([[0.74, -0.16], [0.78, -0.10], [0.78, -0.02], [0.72, 0], [0.001, 0]], 20, 0, Math.PI * 2, { hard: true }); const so = g.solid; g.solid = false; g.use('metal', 0x7d8a90); g.cyl(0, -h * 0.78, 0, 0.30, 0.30, h * 0.55, 12); g.use('plaster', 0xff8a3a, 6); g.cyl(0, -h * 0.72, 0, 0.09, 0.09, h * 0.5, 8); g.use('metal', 0xb8d8e0); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; g.strut([Math.cos(a) * 0.62, -h, Math.sin(a) * 0.62], [Math.cos(a) * 0.66, -0.12, Math.sin(a) * 0.66], 0.022, 4); } g.solid = so; g.use('plaster', 0x33271f); g.cyl(0, -h - 0.35, 0, 0.74, 0.70, 0.38, 20); g.solid = false; g.use('metal', 0xb0b8bc); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; g.cyl(Math.cos(a) * 0.45, -h - 0.7, Math.sin(a) * 0.45, 0.04, 0.04, 0.36, 5); } g.solid = so; };
export const tubeGeo = (g: Geo, L: number, w: number, col: number) => { g.use('metal', 0xd8dcde); g.box(0, -0.18, 0, w, 0.18, L, { bevel: 0.02 }); const so = g.solid; g.solid = false; g.use('plaster', col, 5); g.with(0, -0.34, -L / 2 + 0.1, 0, () => g.cyl(0, 0, 0, 0.12, 0.12, L - 0.2, 10), Math.PI / 2); g.use('plaster', 0xf4f4f0); for (const e of [-1, 1]) g.box(0, -0.46, e * (L / 2 - 0.08), 0.28, 0.3, 0.14); g.use('brass', 0xd0a050); for (const e of [-1, 1]) g.box((e * w) / 2, -0.03, 0, 0.03, 0.035, L); g.solid = so; };
export const slabGeo = (g: Geo, w: number, d: number, h = 0.28) => { g.use('metal', 0x5b666b); g.box(0, -h, 0, w, h, d, { bevel: 0.03 }); const so = g.solid; g.solid = false; g.use('zinc', 0x8d979b); g.box(0, 0, 0, w - 0.24, 0.012, d - 0.24, { skip: 'b' }); g.use('plaster', LUM.amber, 1.6); for (const e of [-1, 1]) { g.box((e * (w - 0.1)) / 2, -h * 0.55, 0, 0.12, 0.05, d * 0.86); g.box(0, -h * 0.55, (e * (d - 0.1)) / 2, w * 0.86, 0.05, 0.12); } g.solid = so; };
export const discGeo = (g: Geo, r: number, col: number) => { g.use('zinc', 0xc8d0d3); g.lathe([[0.001, -0.62], [r * 0.4, -0.52], [r * 0.85, -0.22], [r, -0.06], [r * 0.94, 0], [0.001, 0]], 32); const so = g.solid; g.solid = false; g.use('plaster', col, 4); g.lathe([[r * 0.72, -0.335], [r * 0.80, -0.27]], 32); g.use('metal', 0x59636a); g.lathe([[r * 0.55, 0.004], [r * 0.60, 0.004]].reverse() as [number, number][], 32); g.solid = so; };
void _p; void _q; void _s; void _m;
