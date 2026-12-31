import * as THREE from 'three';
import type { Game } from '../game';
import { Puzzle, V, LUM, shuttle, slabGeo, yawQ, type Node, type V3 } from '../kit';
import type { Mover } from '../physics';
import { Geo } from '../../world/geo';
import { deco, pile, treeDeck, type Piece } from '../disguise';
import { EASE } from '../ease';
import type { Say } from '../enigma/board';

/** one street course: jumping, climbing and lighting lamps, each with a trick of its own */
export interface Course { id: string; stars: 1 | 2 | 3 | 4 | 5; name: Say; hint: Say; /** when it stands elsewhere than its moth's place */ place?: string; build: (s: Site) => void }
type Style = 'wood' | 'steel' | 'stone' | 'bare';
interface DeckOpt { how?: Node['how'] | null; r?: number; yaw?: number; /** where the way crosses the deck, from its middle */ at?: [number, number]; rail?: string }
export const DARK = 0x33393c, ZINC = 0xa9b0b3, TAU = Math.PI * 2;

/** the paint shop of the old lamp works: what is bright becomes one of its aged coats, what is white becomes cream. Brass, stone and lit parts stay as they are. */
const COATS: [number, number][] = [[0, 0x6e2a22], [18, 0x8a4a26], [44, 0x9a7a3a], [110, 0x35503c], [205, 0x2f4a5c], [285, 0x4a3b4c], [335, 0x74403c], [360, 0x6e2a22]], hc = new THREE.Color(), hs = { h: 0, s: 0, l: 0 };
const aged = (layer: string, hex: number) => {
  if (layer !== 'plaster' && layer !== 'leather' && layer !== 'metal' && layer !== 'wood') return hex; hc.setHex(hex).getHSL(hs, THREE.SRGBColorSpace);
  if (hs.s < 0.42 || (layer === 'wood' && hs.h > 0.04 && hs.h < 0.13)) return layer === 'plaster' && hs.l > 0.8 ? 0xcfc3a6 : hex; if (hs.l > 0.8) return hs.h > 0.45 && hs.h < 0.65 ? hex : 0xcfc3a6; if (hs.l < 0.2) return hex;
  const h = hs.h * 360; return COATS.reduce((a, b) => (Math.abs(b[0] - h) < Math.abs(a[0] - h) ? b : a))[1];
};

/** a value that moves at an even pace towards where it was last sent; known for every moment, so platforms can be foretold */
export class Slide {
  private a: number; private t0 = -1e9; b: number;
  constructor(v: number, public pace: number) { this.a = this.b = v; }
  at(t: number) { const d = this.b - this.a, l = Math.abs(d) / this.pace; if (l < 1e-6 || t - this.t0 >= l) return this.b; const u = Math.max(0, (t - this.t0) / l); return this.a + d * u; }
  go(b: number, t: number, pace = this.pace) { if (b === this.b) return; this.a = this.at(t); this.t0 = t; this.b = b; this.pace = pace; }
  still(t: number) { return Math.abs(this.at(t) - this.b) < 0.02; }
}

/** the ground a course stands on: x along its length, z across, y up from the ground in the middle */
export class Site {
  g: Geo; private jobs: ((t: number, dt: number) => void)[] = [];
  constructor(public G: Game, public k: Puzzle) { this.g = k.g; k.g.tone = aged; k.tick = (_t, dt) => { const t = G.ph.time; for (const f of this.jobs) f(t, dt); }; }
  get t() { return this.G.ph.time; }
  /** more time on the easier levels */
  get time() { return EASE.time; }
  each(f: (t: number, dt: number) => void) { this.jobs.push(f); }
  /** height of the real ground under a spot */
  gy(x: number, z: number) { const w = this.k.w(x, 0, z); return this.G.hf.at(w.x, w.z) - this.k.y; }
  /** the highest ground under a floor of this size: a floor laid there shows everywhere */
  high(x: number, z: number, w: number, d: number) { let h = -9; for (let i = 0; i <= 8; i++) for (let j = 0; j <= 6; j++) h = Math.max(h, this.gy(x + w * (i / 8 - 0.5), z + d * (j / 6 - 0.5))); return h + 0.03; }
  /** standing on it right now */
  on(m: Mover) { const P = this.G.player; return P.mover === m && P.grounded; }
  /** the player, in this frame */
  me() { return this.G.player.pos.clone().applyMatrix4(this.k.inv); }
  /** standing on something within this box */
  over(x: number, y: number, z: number, w: number, d: number) { const p = this.me(); return this.G.player.grounded && Math.abs(p.x - x) < w / 2 && Math.abs(p.z - z) < d / 2 && Math.abs(p.y - y) < 0.35; }
  /** on the ground instead of on the course */
  down(y = 0.7) { const p = this.me(); return this.G.player.grounded && !this.G.player.mover && p.y < this.gy(p.x, p.z) + 0.12 && p.y < y; }
  // ---- what stands still
  start(x: number, z: number, yaw = Math.PI / 2) { const y = this.gy(x, z); this.k.start = this.k.w(x - 1.6 * Math.sin(yaw), y, z - 1.6 * Math.cos(yaw)); this.k.lantern(x, y, z, yaw); this.k.node([x + Math.sin(yaw) * 0.9, this.gy(x + 0.9, z), z + Math.cos(yaw) * 0.9], 'walk', { r: 0.9 }); }
  legs(x: number, y: number, z: number, w: number, d: number, style: Style, yaw = 0) {
    if (style === 'bare') return; const g = this.g, b = Math.min(this.gy(x, z), 0) - 0.5, h = y - b;
    g.with(x, 0, z, yaw, () => {
      if (style === 'stone') return; const X = w / 2 - 0.12, Z = d / 2 - 0.12;
      if (style === 'wood') { g.use('wood', 0x7a6143); for (const a of [-X, X]) for (const c of [-Z, Z]) g.box(a, b, c, 0.14, h - 0.07, 0.14); }
      else { g.use('metal', 0x4b5459); g.sleek = true; for (const a of [-X, X]) for (const c of [-Z, Z]) g.strut([a, b, c], [a, y - 0.2, c], 0.075, 10); deco(g, () => { g.use('brass', 0xc89a4a); for (const a of [-X, X]) for (const c of [-Z, Z]) for (let u = y - 0.42; u > 0.3; u -= 2.6) g.cyl(a, u, c, 0.105, 0.105, 0.09, 10); }); g.sleek = false; }
      deco(g, () => { const n = Math.max(1, Math.round((y - 0.4) / 2.2)), top = y - 0.25, q = style === 'wood'; if (y < 1.3) return; if (q) g.use('wood', 0x6a5136); else g.use('metal', 0x3f484d); g.sleek = true;
        for (let i = 0; i < n; i++) { const y0 = 0.25 + (i / n) * (top - 0.25), y1 = 0.25 + ((i + 1) / n) * (top - 0.25), s = i % 2 ? 1 : -1; for (const c of [-Z, Z]) g.strut([-X * s, y0, c], [X * s, y1, c], q ? 0.045 : 0.022, q ? 4 : 6, { square: q }); for (const a of [-X, X]) g.strut([a, y0, Z * s], [a, y1, -Z * s], q ? 0.045 : 0.022, q ? 4 : 6, { square: q }); } });
    });
  }
  /** a platform on legs that reach the ground */
  deck(x: number, y: number, z: number, w = 1.6, d = 1.6, style: Style = 'wood', o: DeckOpt = {}) {
    const g = this.g, yaw = o.yaw ?? 0; this.legs(x, y, z, w, d, style, yaw);
    g.with(x, y, z, yaw, () => {
      if (style === 'wood') treeDeck(w, d)(g); else if (style === 'steel') slabGeo(g, w, d, 0.2);
      else if (style === 'stone') { const b = this.gy(x, z) - y - 0.5; g.use('ashlar', 0xbfb39a); g.box(0, b, 0, w, -b - 0.12, d); g.use('ashlar', 0xd2c8b2); g.box(0, -0.12, 0, w + 0.1, 0.12, d + 0.1, { bevel: 0.02 }); }
      else slabGeo(g, w, d, 0.14);
      if (o.rail) deco(g, () => { g.use('metal', 0x4b5459); g.sleek = true; for (const s of o.rail!) { const X = w / 2 - 0.05, Z = d / 2 - 0.05, [a, c]: [V3, V3] = s === 'n' ? [[-X, 0, -Z], [X, 0, -Z]] : s === 's' ? [[-X, 0, Z], [X, 0, Z]] : s === 'w' ? [[-X, 0, -Z], [-X, 0, Z]] : [[X, 0, -Z], [X, 0, Z]]; for (const h of [0.55, 1.05]) { g.use(h > 1 ? 'brass' : 'metal', h > 1 ? 0xc89a4a : 0x4b5459); g.strut([a[0], h, a[2]], [c[0], h, c[2]], 0.026, 8); } for (const u of [0, 0.5, 1]) { const px = a[0] + (c[0] - a[0]) * u, pz = a[2] + (c[2] - a[2]) * u; g.strut([px, -0.05, pz], [px, 1.05, pz], 0.022, 6); } } });
    });
    if (o.how !== null) { const [ax, az] = o.at ?? [0, 0], c = Math.cos(yaw), s = Math.sin(yaw); this.k.node([x + ax * c + az * s, y, z - ax * s + az * c], o.how ?? 'jump', { r: o.r ?? Math.max(0.5, Math.min(w, d) * 0.42) }); } return this;
  }
  /** a deck with a lamp in its corner */
  rest(x: number, y: number, z: number, w = 2.4, d = 2.2, style: Style = 'wood', o: DeckOpt & { lamp?: [number, number] } = {}) { this.deck(x, y, z, w, d, style, o); const [a, b] = o.lamp ?? [0, d / 2 - 0.35]; this.k.lantern(x + a, y, z + b, Math.PI); return this; }
  /** the last deck, with the chest; you come from the side `yaw` looks to */
  end(x: number, y: number, z: number, style: Style = 'wood', yaw = 0, how: Node['how'] = 'jump') { const w = 3.2, d = 3.0; this.deck(x, y, z, w, d, style, { how, r: 1.2, yaw, at: [0, 0.9] }); this.k.treasure(x - Math.sin(yaw) * 0.85, y, z - Math.cos(yaw) * 0.85, yaw); this.k.nodes[this.k.nodes.length - 1].r = 0.9; this.k.lantern(x + Math.cos(yaw) * 1.3 + Math.sin(yaw) * 0.2, y, z - Math.sin(yaw) * 1.3 + Math.cos(yaw) * 0.2, yaw); return this; }
  /** a stout pole with a flat head */
  post(x: number, y: number, z: number, r = 0.55, how: Node['how'] | null = 'jump') { this.g.with(x, y, z, 0, () => pile(r, y - this.gy(x, z) + 0.5)(this.g)); if (how) this.k.node([x, y, z], how, { r: Math.max(0.4, r * 0.8) }); return this; }
  put(x: number, y: number, z: number, f: Piece, yaw = 0, how: Node['how'] | null = null, r?: number) { this.g.with(x, y, z, yaw, () => f(this.g)); if (how) this.k.node([x, y, z], how, r ? { r } : {}); return this; }
  /** crates to climb from the ground up to `y` */
  steps(x: number, z: number, y: number, dx: number, dz: number) { const n = Math.max(1, Math.ceil(y / 1.25)); for (let i = 0; i < n; i++) { const h = (y * (i + 1)) / n, a = x + dx * i, b = z + dz * i; this.put(a, h, b, box(1.35, h - this.gy(a, b) + 0.1, 1.35, i % 2 ? 0x9a8058 : 0xa98a5e), i * 0.14, 'jump'); } return this; }
  // ---- what moves
  move(build: Piece, at: (t: number) => V3 | [number, number, number, number], data: any = {}) { return this.k.mover(build, (t, p, q) => { const a = at(t); p.set(a[0], a[1], a[2]); if (a.length > 3) yawQ(q, a[3] as number); }, data); }
  /** to and fro along a line, with a rest at both ends; phase in seconds */
  ferry(build: Piece, a: V3, b: V3, T: number, ph = 0, rest = 0.32) { const u = (t: number) => shuttle(t + ph, T, rest); return { m: this.move(build, (t) => { const k = u(t); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }), there: (t: number) => u(t) > 0.985, back: (t: number) => u(t) < 0.015 }; }
  /** sends particles up from a spot */
  puff(x: number, y: number, z: number, vy: number, col = 0xe8edf0, s = 0.5, kind = 2, life = 0.8) { if (this.far) return; const w = this.k.w(x, y, z); this.G.fx.add({ x: w.x + (Math.random() - 0.5) * 0.2, y: w.y, z: w.z + (Math.random() - 0.5) * 0.2, vy, life, s0: 0.12, s1: s, col, i: kind === 1 ? 3 : 1, kind, drag: 0.8, fade: kind === 2 ? 0.35 : undefined } as any); }
  /** nobody close enough to see small things */
  get far() { return this.G.cam.position.distanceToSquared(this.k.chest?.p ?? this.k.start) > 90 * 90; }
}
/** a crate whose bands you can see, any size */
export const box = (w: number, h: number, d: number, col = 0xa98a5e): Piece => (g) => { g.use('wood', col); g.box(0, -h, 0, w, h, d, { bevel: 0.015 }); deco(g, () => { g.use('wood', 0x7a6143); for (const s of [-1, 1]) { g.box((s * w) / 2, -h, d / 2 - 0.06, 0.03, h - 0.01, 0.12); g.box((s * w) / 2, -h, -d / 2 + 0.06, 0.03, h - 0.01, 0.12); g.box(w / 2 - 0.06, -h, (s * d) / 2, 0.12, h - 0.01, 0.03); g.box(-w / 2 + 0.06, -h, (s * d) / 2, 0.12, h - 0.01, 0.03); g.box(0, -0.14, (s * d) / 2, w, 0.12, 0.03); g.box((s * w) / 2, -0.14, 0, 0.03, 0.12, d); } }); };
/** a round column with a coloured collar under its flat top */
export const drum = (r: number, h: number, col: number, tex: 'plaster' | 'metal' | 'concrete' | 'zinc' = 'plaster'): Piece => (g) => { g.use(tex, col); g.sleek = true; g.cyl(0, -h, 0, r * 0.94, r * 0.94, h - 0.1, 28); g.cyl(0, -0.1, 0, r, r, 0.1, 28); deco(g, () => { g.use('brass', 0xc89a4a); g.lathe([[r * 0.95, -0.2], [r * 1.02, -0.2], [r * 1.02, -0.11], [r * 0.95, -0.11]], 28, 0, TAU, { hard: true }); }); g.sleek = false; };
/** a lit edge round a flat top */
export const rim = (g: Geo, w: number, d: number, col: number, k = 2.4, y = -0.06) => deco(g, () => { g.use('plaster', col, k); for (const s of [-1, 1]) { g.box((s * w) / 2, y, 0, 0.05, 0.05, d); g.box(0, y, (s * d) / 2, w, 0.05, 0.05); } });
/** a flat plate with a lit edge */
export const plate = (w: number, d: number, col: number, base = 0x3b4246, k = 2.4, h = 0.16): Piece => (g) => { g.use('metal', base); g.sleek = true; g.box(0, -h, 0, w, h, d, { bevel: 0.02 }); g.sleek = false; rim(g, w, d, col, k, -h * 0.6); };
export { THREE, V, LUM, Geo, deco };
export type { V3, Mover };
