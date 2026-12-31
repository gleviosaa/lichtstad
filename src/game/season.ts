import * as THREE from 'three';
import type { Game } from './game';
import { Hunt } from './hunt';
import { Halos, K } from './fx';
import { QUALITY } from '../render/quality';
import { lean } from '../render/lean';
import { touchMode } from '../core/touch-mode';
import { archMat, Geo } from '../world/geo';
import { lettering } from '../world/landmarks';
import type { FOLK } from './people';
import { tx } from '../ui/text';

/** What the year brings to the city. An event comes and goes by the date of the player's own clock; the menu shows any finished one at any time. */
export interface Feast { id: 'newyear'; /** first and last day: month, day */ from: [number, number]; to: [number, number]; name: [string, string]; what: [string, string]; x: number; z: number }
export const FEASTS: Feast[] = [
  { id: 'newyear', from: [12, 20], to: [1, 3], name: ['Markt’ta yılbaşı', 'New Year on the Markt'], what: ['Işıklı meydan, saklı on iki hediye ve havai fişekli geri sayım', 'A square full of lights, twelve hidden gifts and a countdown with fireworks'], x: 338, z: 252 },
];
export interface FeastSave { /** opened from the menu, whatever the date */ open?: boolean; /** put away from the menu during its own days: which season */ shut?: string; /** the season the gifts belong to */ key?: string; got?: number[]; paid?: boolean }
/** is a day within an event; one that begins in December ends in the next year */
export function within(f: Feast, d: Date) { const n = (d.getMonth() + 1) * 100 + d.getDate(), a = f.from[0] * 100 + f.from[1], b = f.to[0] * 100 + f.to[1]; return a <= b ? n >= a && n <= b : n >= a || n <= b; }
/** the New Year that is coming, or the one that has just begun */
export const yearOf = (d: Date) => (d.getMonth() === 0 && d.getDate() <= 3 ? d.getFullYear() : d.getFullYear() + 1);

const GIFTS = 12, GIFT = 3, ALL = 25, FOOD = 2, COUNT = 20, SHOW = 75, NEAR = 150;
/** the long side of the square */ const AX = 0.339;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), ONE = V(1, 1, 1), R = Math.random;
const WARM = 0xffc27a, WRAP: [number, number][] = [[0xb3262e, 0xf0d9a0], [0x1f5c46, 0xe9e2d0], [0x274b7a, 0xf2c14e]], FIRE = [0xffb040, 0xff2a1c, 0x2a8cff, 0x3dff5a, 0xff3fb0, 0xffe6c0, 0x9a5cff];

/** wrapped in paper, with ribbon and a bow; w wide, h high */
function parcel(g: Geo, x: number, y: number, z: number, w: number, h: number, yaw: number, [paper, band]: [number, number]) {
  g.with(x, y, z, yaw, () => {
    g.use('plaster', paper); g.box(0, 0, 0, w, h, w, { bevel: 0.006 }); g.box(0, h * 0.8, 0, w * 1.04, h * 0.21, w * 1.04, { bevel: 0.006 });
    g.use('plaster', band); for (const s of [0, 1]) g.box(0, -0.001, 0, s ? w * 1.05 : w * 0.15, h * 1.012 + 0.003, s ? w * 0.15 : w * 1.05);
    for (const s of [-1, 1]) g.with(s * w * 0.13, h * 1.06, 0, 0, () => g.sphere(0, 0, 0, w * 0.13, 12, { squash: 0.55 }), 0, s * 0.5); g.sphere(0, h * 1.05, 0, w * 0.06, 10);
  });
}
/** a wooden market stall, its counter towards +z. `goods` lays out what is sold */
function stall(g: Geo, goods: () => void) {
  const W = 2.9, D = 1.9, H = 2.25; g.solid = true; g.uvScale = 2.2; g.uvRot = true; g.use('wood', 0xa97c50);
  g.box(0, -0.25, -D / 2, W, H + 0.25, 0.06); for (const s of [-1, 1]) g.box(s * W / 2, -0.25, 0, 0.06, H + 0.25, D); g.box(0, -0.25, D / 2, W, 1.2, 0.06);
  g.solid = false; g.use('wood', 0x5b3d26); for (const s of [-1, 1]) for (const q of [-1, 1]) g.box(s * W / 2, -0.25, q * D / 2, 0.11, H + 0.25, 0.11, { bevel: 0.008 });
  for (let i = 0; i < 9; i++) g.box(-W / 2 + 0.2 + (i * (W - 0.4)) / 8, -0.2, D / 2 + 0.036, 0.012, 1.1, 0.01); g.use('wood', 0x9b7048); g.box(0, 0.95, D / 2 + 0.05, W + 0.16, 0.045, 0.5, { bevel: 0.008 }); g.box(0, 1.25, -D / 2 + 0.16, W - 0.2, 0.03, 0.24); g.box(0, 1.65, -D / 2 + 0.16, W - 0.2, 0.03, 0.24);
  g.use('wood', 0x4a3423); g.box(0, H - 0.04, D / 2, W, 0.1, 0.1); const ang = 0.5, half = D / 2 + 0.35, sl = half / Math.cos(ang), top = H + 0.03 + half * Math.tan(ang);
  g.solid = true; for (const s of [-1, 1]) g.with(0, top, 0, 0, () => { g.box(0, -0.02, s * sl / 2, W + 0.5, 0.045, sl, { bevel: 0.006 }); g.solid = false; for (let i = 1; i < 6; i++) g.box(0, 0.024, s * (sl * i) / 6, W + 0.5, 0.01, 0.02); g.solid = true; }, s * ang); g.solid = false;
  g.use('wood', 0x6b4a30); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const z = -D / 2 + 0.14 + (i * (D - 0.28)) / 6, h = (D / 2 - Math.abs(z)) * Math.tan(ang) + 0.18; g.box(s * W / 2, H - 0.02, z, 0.04, h, D / 7); }
  // the lamp under the ridge, and branches of spruce along the front
  g.use('plaster', 0xffd49a, 26); g.box(0, H + 0.12, 0.1, 1.5, 0.03, 0.05);
  for (let i = 0; i < 46; i++) { const u = i / 45, x = (u - 0.5) * (W + 0.3), y = H + 0.02 - 0.1 * Math.abs(Math.sin(u * Math.PI * 4)); g.use('plaster', [0x1f3a22, 0x2a4a2a, 0x18301d][i % 3]); g.with(x, y, D / 2 + 0.08, i * 2.4, () => { for (let k = 0; k < 4; k++) g.strut([0, 0, 0], [Math.cos(k * 1.7 + i) * 0.13, Math.sin(k * 2.3 + i) * 0.07, Math.sin(k * 1.7 + i) * 0.1], 0.009, 4); }); if (i % 9 === 4) { g.use('plaster', 0xb3262e); g.sphere(x, y - 0.05, D / 2 + 0.17, 0.045, 14); } }
  g.uvScale = 1; g.uvRot = false; goods();
}
const GOODS: { a: number; sign: string; who: (typeof FOLK)[number]; eat: [string, string] | null; feed: [number, number, number]; said: [string, string]; lay: (g: Geo) => void }[] = [
  { a: Math.PI / 3, sign: 'OLIEBOLLEN', who: 'ingrid', eat: ['Oliebol al', 'Buy an oliebol'], feed: [0.3, 0, 0.08], said: ['Sıcak bir oliebol, üstü pudra şekerli', 'A warm oliebol under a coat of sugar'], lay(g) {
    for (const s of [-1, 1]) { g.use('metal', 0xb9bdbf); g.box(s * 0.72, 0.995, 1.0, 0.86, 0.05, 0.36, { bevel: 0.01 }); for (let i = 0; i < 40; i++) { g.use('plaster', [0x9a5a26, 0x86491c, 0xa9682e][i % 3]); const l = i < 24 ? 0 : i < 36 ? 1 : 2, k = i - [0, 24, 36][l], n = [8, 6, 4][l]; g.sphere(s * 0.72 + ((k % n) - (n - 1) / 2) * 0.094 + ((i * 7) % 5) * 0.004, 1.08 + l * 0.062, 1.0 + (Math.floor(k / n) - (l ? 0.5 : 1) * (l === 2 ? 0 : 1)) * 0.095, 0.047, 10, { squash: 0.88 }); } }
    g.use('plaster', 0xf3efe6); for (let i = 0; i < 5; i++) g.cyl(-0.12 + (i % 3) * 0.12, 0.995, 0.92 + Math.floor(i / 3) * 0.13, 0.026, 0.045, 0.16, 14); g.use('metal', 0x9aa0a4); g.cyl(-0.7, 1.0, -0.35, 0.28, 0.28, 0.42, 24); for (let i = 0; i < 6; i++) { g.use('plaster', 0xe9e4d8); g.box(-1.1 + i * 0.42, 1.28, -0.79, 0.24, 0.3, 0.14, { bevel: 0.02 }); }
  } },
  { a: (2 * Math.PI) / 3, sign: 'WARME CHOCOLADE', who: 'daan', eat: ['Sıcak çikolata al', 'Buy a hot chocolate'], feed: [0.12, 0.22, 0.08], said: ['Avuçların ısındı', 'Your hands are warm again'], lay(g) {
    for (const s of [-0.95, -0.45]) { g.use('metal', 0xb4783c); g.cyl(s, 0.995, 0.92, 0.17, 0.17, 0.4, 28); g.sphere(s, 1.395, 0.92, 0.17, 20, { squash: 0.35 }); g.use('metal', 0x2a2a2a); g.sphere(s, 1.47, 0.92, 0.025, 10); g.strut([s, 1.08, 1.09], [s, 1.08, 1.17], 0.012, 8); }
    for (let i = 0; i < 14; i++) { g.use('plaster', [0xa8322a, 0xefe7d8, 0x2f5a4a][i % 3]); g.with(0.2 + (i % 5) * 0.17, 0.995, 0.88 + Math.floor(i / 5) * 0.12, i, () => { g.cyl(0, 0, 0, 0.036, 0.042, 0.095, 16); g.tube([V(0.04, 0.02, 0), V(0.07, 0.03, 0), V(0.07, 0.07, 0), V(0.04, 0.08, 0)], 0.006, 6); }); }
    for (let i = 0; i < 16; i++) { g.use('plaster', [0x5a3420, 0xefe7d8, 0xa8322a, 0xc9a35c][(i * 3) % 4]); g.box(-1.2 + (i % 8) * 0.34, 1.28 + Math.floor(i / 8) * 0.4, -0.79, 0.16, 0.2 + ((i * 5) % 3) * 0.03, 0.12, { bevel: 0.01 }); }
  } },
  { a: -Math.PI / 3, sign: 'LICHTJES', who: 'wei', eat: null, feed: [0, 0, 0], said: ['', ''], lay(g) {
    for (let i = 0; i < 9; i++) { g.use('plaster', [0xffd9a0, 0xffb46a, 0xfff0d0][i % 3], 5); g.with(-1.15 + i * 0.29, 1.98 - (i % 2) * 0.2, 0.72, i, () => { for (let k = 0; k < 5; k++) g.with(0, 0, 0, 0, () => g.box(0, 0, 0, 0.045, 0.13, 0.03), 0, (k * Math.PI * 2) / 5); }); g.use('metal', 0x333333); g.strut([-1.15 + i * 0.29, 2.1 - (i % 2) * 0.2, 0.72], [-1.15 + i * 0.29, 2.24, 0.72], 0.003, 4); }
    for (let i = 0; i < 7; i++) { g.use('metal', 0x2a2d30); const x = -1.1 + i * 0.36; g.box(x, 0.995, 0.98, 0.15, 0.02, 0.15); g.box(x, 1.2, 0.98, 0.15, 0.025, 0.15); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(x + a * 0.066, 1.0, 0.98 + b * 0.066, 0.01, 0.21, 0.01); g.use('plaster', 0xffc27a, 16); g.cyl(x, 1.015, 0.98, 0.022, 0.022, 0.09, 12); }
    for (let i = 0; i < 12; i++) { g.use('plaster', [0xb3262e, 0xc9a35c, 0x274b7a, 0xe8e4da][i % 4]); g.sphere(-1.2 + (i % 6) * 0.48, 1.36 + Math.floor(i / 6) * 0.4, -0.79, 0.075, 16); }
  } },
  { a: (-2 * Math.PI) / 3, sign: 'WANTEN EN MUTSEN', who: 'fleur', eat: null, feed: [0, 0, 0], said: ['', ''], lay(g) {
    const C = [0xa8322a, 0x274b7a, 0xd9ab4a, 0x2f5a4a, 0xe8e0d0, 0x7c4a63]; for (let i = 0; i < 6; i++) { g.use('leather', C[i]); const x = -1.05 + i * 0.42; g.cyl(x, 0.995, 0.96, 0.1, 0.1, 0.07, 20); g.sphere(x, 1.065, 0.96, 0.098, 18, { squash: 1.05 }); g.use('plaster', 0xf0ebdf); g.sphere(x, 1.19, 0.96, 0.036, 12); }
    for (let i = 0; i < 8; i++) { g.use('leather', C[(i * 5 + 1) % 6]); const x = -1.15 + i * 0.33; g.box(x, 1.36, 0.72, 0.11, 0.86, 0.02, { bevel: 0.006 }); g.use('leather', C[(i * 5 + 3) % 6]); for (const y of [1.42, 1.52]) g.box(x, y, 0.72, 0.113, 0.04, 0.023, { bevel: 0.006 }); } g.use('wood', 0x5b3d26); g.box(0, 2.2, 0.72, 2.7, 0.03, 0.03);
    for (let i = 0; i < 12; i++) { g.use('leather', C[(i * 7) % 6]); g.box(-1.2 + (i % 6) * 0.48, 1.28 + Math.floor(i / 6) * 0.4, -0.79, 0.3, 0.06 + ((i * 5) % 3) * 0.05, 0.2, { bevel: 0.02 }); }
  } },
];

type Shell = { p: THREE.Vector3; v: THREE.Vector3; t: number; col: number; kind: number };
export class Season {
  on: Feast | null = null; s: FeastSave = {}; /** passers-by walk round these */ keep: { x: number; z: number; r: number }[] = []; /** twelve places, the same for everybody */ spots: THREE.Vector3[] = [];
  ev: { store?: () => void; hours?: (h: number) => void; digit?: (s: string) => void; banner?: (a: string, b: string, c: string) => void } = {};
  private group: THREE.Group | null = null; private halo: Halos | null = null; private boxes: THREE.Mesh[] = []; private guests: ReturnType<Game['people']['guest']>[] = []; private lights: [number, number, number, number, number][] = [];
  private stalls: { x: number; z: number; i: number }[] = []; private clock = V(); private box = V(); private board: { c: CanvasRenderingContext2D; t: THREE.CanvasTexture; last: string } | null = null;
  private count = 0; private show = 0; private next = 0; private own = false; private shells: Shell[] = []; private flash = 0; private tick = 0; private twinkle = 0; private last = 0; private ate = 0; private ready = false;
  constructor(private g: Game) {}
  load(s?: FeastSave) { const o = s && typeof s === 'object' ? s : {}; this.s = { open: o.open === true, shut: typeof o.shut === 'string' ? o.shut : undefined, key: typeof o.key === 'string' ? o.key : undefined, got: (Array.isArray(o.got) ? o.got : []).filter((i) => Number.isInteger(i) && i >= 0 && i < GIFTS), paid: o.paid === true }; this.ready = true; }
  save(): FeastSave { return { ...this.s, got: [...(this.s.got ?? [])] }; }
  /** what these days are called in the save: gifts come back with every new season, and once more for a try out of season */
  private key(f: Feast, d = new Date()) { return within(f, d) ? f.id + yearOf(d) : f.id; }
  due(f: Feast) { return within(f, new Date()); }
  /** opened by hand from the menu, or put away again */
  open(f: Feast, yes: boolean) { this.s.open = yes && !this.due(f); this.s.shut = !yes && this.due(f) ? this.key(f) : undefined; this.tick = 0; this.look(); this.ev.store?.(); }
  get left() { return this.on ? GIFTS - (this.s.got?.length ?? 0) : 0; }
  get counting() { return this.count > 0 || this.show > 0; }
  private look() {
    const f = FEASTS[0], k = this.key(f), on = this.due(f) ? this.s.shut !== k : !!this.s.open;
    if (on && this.s.key !== k) { this.s.key = k; this.s.got = []; this.s.paid = false; }
    if (on && !this.on) { this.on = f; if (!touchMode) this.build(f); /* a phone puts the market up when somebody comes near */ } else if (!on && this.on) this.clear();
  }

  // ---- the square ---------------------------------------------------------
  private build(f: Feast) {
    const g = this.g, hf = g.hf, y0 = hf.at(f.x, f.z), b = new Geo(), bulbs: [THREE.Vector3, number][] = [], sag = (p: THREE.Vector3, q: THREE.Vector3, d: number, n: number) => { const l: THREE.Vector3[] = []; for (let i = 0; i <= n; i++) { const u = i / n; l.push(p.clone().lerp(q, u).add(V(0, -d * 4 * u * (1 - u), 0))); } b.use('plaster', 0x15171a); b.tube(l, 0.008, 4); l.slice(1, -1).forEach((v) => bulbs.push([v.clone().add(V(0, -0.05, 0)), WARM])); };
    const at = (a: number, r: number) => { const x = Math.sin(a + AX) * r, z = Math.cos(a + AX) * r; return V(x, hf.at(f.x + x, f.z + z) - y0, z); }, sleek = () => { b.sleek = true; b.solid = false; }; sleek();
    this.keep = [{ x: f.x, z: f.z, r: 3.2 }]; this.lights = [[f.x, f.z, 13, 2.6, WARM]]; this.stalls = []; const o = new THREE.Group();
    // the tree is one of the city's own spruces, in a planter; its lights run round it from top to bottom
    b.solid = true; b.use('wood', 0x5b3d26); b.box(0, -0.2, 0, 2, 0.95, 2, { bevel: 0.02 }); b.solid = false; b.use('wood', 0x7a5536); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { b.box(-0.92 + i * 0.23, -0.15, s * 1.012, 0.21, 0.85, 0.03, { bevel: 0.006 }); b.box(s * 1.012, -0.15, -0.92 + i * 0.23, 0.03, 0.85, 0.21, { bevel: 0.006 }); }
    const cone = (y: number) => (y < 3.6 ? 1.75 + 0.5 * ((y - 2.3) / 1.3) : Math.max(0.05, 2.25 * (1 - (y - 3.6) / 7.7))); for (let i = 0; i < 260; i++) { const u = i / 260, y = 2.35 + 8.45 * u ** 1.2, a = i * 0.47 * (1 + u), r = cone(y) * 1.2; bulbs.push([V(Math.sin(a) * r, y, Math.cos(a) * r), i % 6 ? WARM : 0xfff0d8]); }
    for (let i = 0; i < 70; i++) { const u = i / 70, y = 2.4 + 7.6 * u ** 1.25, a = i * 2.4, r = cone(y) * 1.08; b.use('metal', [0xb3262e, 0xd0a648, 0xd9d6cf][i % 3]); b.sphere(Math.sin(a) * r, y, Math.cos(a) * r, 0.075 + 0.03 * (i % 2), 14); }
    b.use('plaster', 0xffd98a, 14); b.with(0, 11.25, 0, AX, () => { for (let k = 0; k < 5; k++) b.with(0, 0, 0, 0, () => { b.box(0, 0.02, 0, 0.13, 0.2, 0.06); b.box(0, 0.2, 0, 0.06, 0.16, 0.05); }, 0, (k * Math.PI * 2) / 5); }); bulbs.push([V(0, 11.25, 0), 0xffe2a8]);
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3, r = 1.45 + 0.25 * (i % 2), q = at(a, r); parcel(b, q.x, q.y, q.z, 0.34 + 0.12 * (i % 3), 0.26 + 0.1 * ((i * 2) % 3), a, WRAP[i % 3]); }
    // six masts and the strings of lamps between them and the tree
    const tops: THREE.Vector3[] = []; for (let i = 0; i < 6; i++) { const q = at(Math.PI / 6 + (i * Math.PI) / 3, 12.4); b.solid = true; b.use('metal', 0x23282b); b.cyl(q.x, q.y - 0.1, q.z, 0.055, 0.075, 4.9, 16); b.solid = false; b.cyl(q.x, q.y, q.z, 0.17, 0.2, 0.05, 20); b.sphere(q.x, q.y + 4.83, q.z, 0.085, 14); tops.push(V(q.x, q.y + 4.7, q.z)); this.keep.push({ x: f.x + q.x, z: f.z + q.z, r: 0.7 }); }
    tops.forEach((p, i) => { sag(p, tops[(i + 1) % 6], 0.9, 15); sag(p, V(Math.sign(p.x) * 0.1, 9.6, Math.sign(p.z) * 0.1), 1.5, 14); });
    GOODS.forEach((q, i) => {
      const p = at(q.a, 9.6), yaw = q.a + AX + Math.PI; b.with(p.x, p.y, p.z, yaw, () => { stall(b, () => q.lay(b)); for (let k = 0; k < 10; k++) { const v = b.world(-1.6 + k * 0.355, 2.13, 1.32); bulbs.push([v, WARM]); } }); sleek();
      const s = lettering(q.sign, 2.3, 0.3, '#3a2718', '#f3dfb4', 0.7), fw = V(Math.sin(yaw), 0, Math.cos(yaw)); s.position.copy(p).addScaledVector(fw, 1.36).add(V(0, 2.42, 0)); s.rotation.y = yaw; o.add(s);
      b.use('wood', 0x3a2718); b.with(p.x + fw.x * 1.33, p.y + 2.25, p.z + fw.z * 1.33, yaw, () => b.box(0, 0, 0, 2.36, 0.34, 0.04)); this.stalls.push({ x: f.x + p.x + fw.x * 1.7, z: f.z + p.z + fw.z * 1.7, i }); this.keep.push({ x: f.x + p.x, z: f.z + p.z, r: 2.4 }); this.lights.push([f.x + p.x + fw.x * 1.6, f.z + p.z + fw.z * 1.6, 5, 1.5, 0xffb868]);
      const w = g.people.guest(q.who, 'idle', 'stroll', 1); w.m.compose(V(f.x + p.x - fw.x * 0.15, y0 + p.y, f.z + p.z - fw.z * 0.15), new THREE.Quaternion().setFromAxisAngle(UP, yaw), ONE); this.guests.push(w);
    });
    // the clock that counts down, seen from both ends of the square
    const ca = Math.PI / 2, cy = ca + AX + Math.PI, c = at(ca, 10); this.clock.set(f.x + c.x, y0 + c.y, f.z + c.z); this.keep.push({ x: this.clock.x, z: this.clock.z, r: 2 }); this.lights.push([this.clock.x, this.clock.z, 5, 0.9, 0xffc27a]);
    b.with(c.x, c.y, c.z, cy, () => { b.use('wood', 0x5b3d26); b.solid = true; for (const s of [-1, 1]) b.box(s * 1.45, -0.2, 0, 0.16, 3.75, 0.16, { bevel: 0.012 }); b.solid = false; b.box(0, 3.42, 0, 3.3, 0.14, 0.2, { bevel: 0.012 }); b.box(0, 2.13, 0, 2.8, 0.1, 0.14, { bevel: 0.01 }); b.use('metal', 0x17191b); b.box(0, 2.24, 0, 2.72, 1.16, 0.1); for (let k = 0; k < 9; k++) bulbs.push([b.world(-1.5 + k * 0.375, 3.62, 0), WARM]); });
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 208; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.board = { c: cv.getContext('2d')!, t, last: '' }; const face = new THREE.PlaneGeometry(2.6, 1.056), fm = new THREE.MeshBasicMaterial({ map: t }); for (const s of [0, 1]) { const m = new THREE.Mesh(face, fm); m.position.set(c.x + Math.sin(cy + s * Math.PI) * 0.056, c.y + 2.82, c.z + Math.cos(cy + s * Math.PI) * 0.056); m.rotation.y = cy + s * Math.PI; o.add(m); }
    // a crate of fireworks, for whoever finds every gift
    const x = at(ca - 0.27, 9.8); this.box.set(f.x + x.x, y0 + x.y, f.z + x.z); b.with(x.x, x.y, x.z, cy, () => { b.solid = true; b.use('wood', 0x8a6239); b.box(0, -0.1, 0, 0.9, 0.6, 0.6, { bevel: 0.012 }); b.solid = false; for (let i = 0; i < 12; i++) { b.use('plaster', [0xb3262e, 0x274b7a, 0xd0a648][i % 3]); b.cyl(-0.33 + (i % 6) * 0.13, 0.48, -0.12 + Math.floor(i / 6) * 0.24, 0.045, 0.045, 0.24, 14); } }); this.keep.push({ x: this.box.x, z: this.box.z, r: 1 });
    // every bulb: a small glowing sphere, and a halo that shows from far
    bulbs.forEach(([p, h]) => { b.use('plaster', h, 8); b.sphere(p.x, p.y, p.z, 0.028, 9); }); const H = (this.halo = new Halos(bulbs.length)); bulbs.forEach(([p, h], i) => H.add(f.x + p.x, y0 + p.y, f.z + p.z, i === 260 ? 1 : i < 260 ? 0.46 : 0.28, h, i === 260 ? 4 : i < 260 ? 4.2 : 3)); this.last = bulbs.length;
    const m = b.build(); m.add(o); m.position.set(f.x, y0, f.z); m.updateMatrixWorld(true); m.name = 'season'; m.traverse((q) => { if ((q as THREE.Mesh).isMesh) (q as any).maxCascade = 2; }); g.scene.add(m, H.mesh); this.group = m; const cg = b.colliderGeometry(); cg.applyMatrix4(m.matrixWorld); g.ph.dropStatic('season'); g.ph.addStatic(cg, 'season');
    g.forest.feast([f.x, y0 + 0.62, f.z, 0.7, 1.52]); this.lamps(1);
    // some of the city has come to look at the tree
    const L: (typeof FOLK)[number][] = ['joris', 'sanne', 'kwame', 'mei', 'hans', 'amara', 'omar', 'lotte', 'piet', 'priya', 'ruud', 'bram'], n = Math.min(12, Math.round(10 * QUALITY.people)); for (let i = 0; i < n; i++) { const a = (i >> 1) * 1.05 + 0.24 + (i % 2) * 0.17 + 0.1 * Math.sin(i * 5), r = 4.6 + 1.5 * Math.abs(Math.sin(i * 2.3 + 1)), p = at(a, r), w = g.people.guest(L[i], ['idle', 'idle2', 'idle3', 'pockets'][i % 4], 'stroll', 1); w.m.compose(V(f.x + p.x, y0 + p.y, f.z + p.z), new THREE.Quaternion().setFromAxisAngle(UP, a + AX + Math.PI + 0.35 * Math.sin(i * 3)), ONE); this.guests.push(w); this.keep.push({ x: f.x + p.x, z: f.z + p.z, r: 0.8 }); }
    g.people.walk = g.people.walk.filter((w) => !this.keep.some((k) => Math.hypot(k.x - w.x, k.z - w.z) < k.r)); this.hide(f);
  }
  /** pools of light on the pavement, put in and taken out of the city's own map of lamps */
  private lamps(k: number) { const c = new THREE.Color(), l = this.g.lampMap; for (const [x, z, r, i, h] of this.lights) l.add(x, z, r, i * k, c.set(h)); l.bake(); }
  private clear() {
    const g = this.g; this.on = null; this.stop(); this.lamps(-1); this.lights = []; this.keep = []; g.forest.feast(null); g.ph.dropStatic('season'); for (const q of this.guests) { const i = g.people.guests.indexOf(q); if (i >= 0) g.people.guests.splice(i, 1); } this.guests = [];
    for (const m of [this.group, this.halo?.mesh, ...this.boxes]) if (m) { g.scene.remove(m); m.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); } this.group = null; this.halo = null; this.boxes = []; this.spots = []; this.board?.t.dispose(); this.board = null; g.fx.glows.off('feast');
  }

  // ---- gifts --------------------------------------------------------------
  private hide(f: Feast) {
    const hf = this.g.hf, l = Hunt.places(hf, f.x, f.z, 1231).filter(([x, z]) => Math.hypot(x - f.x, z - f.z) > 22).slice(0, GIFTS); this.spots = l.map(([x, z]) => V(x, hf.at(x, z), z));
    const kinds = WRAP.map((w) => { const b = new Geo(); b.solid = false; b.sleek = true; parcel(b, 0, 0, 0, 0.42, 0.34, 0, w); return Geo.mk(b.arch); });
    this.spots.forEach((p, i) => { const m = new THREE.Mesh(kinds[i % 3], archMat()); m.position.copy(p); m.rotation.y = i * 1.3; m.castShadow = m.receiveShadow = true; m.name = 'gift'; this.g.scene.add(m); this.boxes.push(m); });
  }
  private found(i: number) {
    const g = this.g, p = this.spots[i], got = (this.s.got ??= []); got.push(i); const n = got.length, pay = !this.s.paid; if (pay) g.wallet.earn(GIFT); g.snd?.found(); g.life.feed(0, 0, 0.02); g.fx.burst(p.x, p.y + 0.5, p.z, 26, WRAP[i % 3][1], 2.6, { s0: 0.05, s1: 0.01, i: 5, life: 1.1, grav: 3 });
    if (n < this.spots.length) g.quest.on.toast?.(tx('Hediye', 'Gift') + ` ${n} / ${this.spots.length}` + (pay ? ` · +€${GIFT}` : ''));
    else { if (pay) { this.s.paid = true; g.wallet.earn(ALL); g.feats.add('gifts'); } g.snd?.chest(); this.ev.banner?.(tx('On iki hediyenin hepsi', 'All twelve gifts') + (pay ? ` · +€${ALL}` : ''), tx('Fişek sandığı senin', 'The crate of fireworks is yours'), tx('Markt’taki saatin yanında duruyor. İstediğin zaman ateşle', 'It stands beside the clock on the Markt. Light it whenever you like')); }
    this.ev.store?.();
  }

  // ---- midnight -----------------------------------------------------------
  /** twenty seconds before midnight */
  begin() { if (this.counting) return; this.ev.hours?.(23.99); this.count = COUNT; this.own = false; this.g.snd?.bellNote(392, 0.12, false); }
  private stop() { this.count = this.show = 0; this.shells = []; this.ev.digit?.(''); }
  private midnight() {
    const g = this.g; this.ev.hours?.(0); this.show = SHOW; this.next = 0; this.ev.digit?.(''); this.ev.banner?.('Gelukkig nieuwjaar', String(yearOf(new Date())), tx('Mutlu yıllar', 'Happy New Year')); g.feats.add('midnight'); for (let i = 0; i < 6; i++) setTimeout(() => this.show > 0 && g.snd?.bellNote(i % 2 ? 330 : 392, 0.16, true), i * 1300);
  }
  private launch(dt: number) {
    const g = this.g, f = this.on!, low = QUALITY.fx < 1, S = this.show; this.show -= dt; this.next -= dt; const end = !this.own && S < 12 && S > 4;
    if (this.next <= 0 && S > 3.5) { this.next = (end ? 0.22 : this.own ? 0.6 : 0.55) * (low ? 1.5 : 1) * (0.6 + 0.8 * R()); /* mostly at the end of the square one is looking at */ const s = (R() < 0.8 ? 1 : -1) * (Math.sin(g.rig.yaw) * Math.sin(AX) + Math.cos(g.rig.yaw) * Math.cos(AX) > 0 ? -1 : 1), a = AX + (s < 0 ? Math.PI : 0) + (R() - 0.5) * 0.5, d = 48 + R() * 22, x = f.x + Math.sin(a) * d, z = f.z + Math.cos(a) * d; this.shells.push({ p: V(x, g.hf.at(x, z) + 14, z), v: V((R() - 0.5) * 5, 34 + R() * 11, (R() - 0.5) * 5), t: 1.25 + R() * 0.35, col: FIRE[Math.floor(R() * FIRE.length)], kind: Math.floor(R() * 4) }); if (R() < 0.6) g.snd?.at?.('rocket', x, 14, z, 1); }
    if (this.show <= 0) { this.show = 0; if (!this.own) g.quest.on.toast?.(this.due(f) ? tx('Yeni yıl başladı. Işıklar 3 Ocak’a kadar yanıyor', 'The new year has begun. The lights stay on until 3 January') : tx('Işıkları menüden kaldırabilirsin', 'You can put the lights away in the menu')); }
  }
  private fly(dt: number) {
    const g = this.g, low = QUALITY.fx < 1; for (const q of [...this.shells]) {
      q.t -= dt; q.v.y -= 14 * dt; q.p.addScaledVector(q.v, dt); g.fx.add({ x: q.p.x, y: q.p.y, z: q.p.z, vy: -3, life: 0.45, s0: 0.35, s1: 0.05, col: 0xffc27a, i: 5, kind: K.glow }); if (q.t > 0) continue; this.shells.splice(this.shells.indexOf(q), 1);
      const n = low ? 46 : QUALITY.fx < 2 ? 80 : 120, { x, y, z } = q.p, c2 = FIRE[Math.floor(R() * FIRE.length)];
      if (q.kind === 0) g.fx.burst(x, y, z, n, q.col, 21, { s0: 1.1, s1: 0.25, i: 3.6, life: 2.2, drag: 1, grav: 3 });
      else if (q.kind === 1) { g.fx.burst(x, y, z, n * 0.6, q.col, 22, { s0: 1.1, s1: 0.25, i: 3.6, life: 2, drag: 1.1, grav: 3 }); g.fx.burst(x, y, z, n * 0.4, c2, 10, { s0: 0.9, s1: 0.2, i: 3.6, life: 1.8, drag: 1, grav: 3 }); }
      else if (q.kind === 2) for (let i = 0; i < n * 0.8; i++) { const a = (i / (n * 0.8)) * 6.283, t = 0.5; g.fx.add({ x, y, z, vx: Math.cos(a) * 19, vy: Math.sin(a) * 19 * t, vz: Math.sin(a) * 19 * 0.86, life: 2, s0: 1, s1: 0.25, col: q.col, i: 3.6, drag: 1.1, grav: 3 }); }
      else g.fx.burst(x, y, z, n, 0xffc873, 14, { s0: 0.8, s1: 0.2, i: 3.2, life: 3.4, drag: 1, grav: 5.5 });
      g.fx.add({ x, y, z, life: 0.22, s0: 3, s1: 6, col: q.col, i: 1.2 }); g.snd?.at?.('boom', x, y, z, 1); this.flash = 1; g.fx.glows.set('feast', V(x, y, z), q.col, 7, 95);
    }
    if (this.flash > 0 && (this.flash -= dt * 2.2) <= 0) g.fx.glows.off('feast');
  }
  private write() {
    const b = this.board; if (!b) return; const d = new Date(), y = yearOf(d), ms = +new Date(y, 0, 1) - +d, s = Math.max(0, Math.floor(ms / 1000)), p = (n: number) => String(n).padStart(2, '0'), a = this.count > 0 ? String(Math.ceil(this.count)) : this.show > 0 && !this.own ? String(y) : ms <= 0 ? String(y) : `${p(Math.floor(s / 3600) % 24)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`, days = Math.floor(s / 86400), top = this.count > 0 || ms <= 0 || (this.show > 0 && !this.own) ? 'GELUKKIG NIEUWJAAR' : `${days} ${days === 1 ? 'DAG' : 'DAGEN'} TOT ${y}`; if (b.last === top + a) return; b.last = top + a; const c = b.c;
    c.fillStyle = '#08090a'; c.fillRect(0, 0, 512, 208); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ff9d2e'; c.font = '700 34px Arial, sans-serif'; c.fillText(top, 256, 38, 480); c.fillStyle = '#ffc766'; c.font = '700 116px Arial, sans-serif'; c.fillText(a, 256, 134, 480); b.t.needsUpdate = true;
  }

  // ---- every frame --------------------------------------------------------
  get line() { if (!this.on || this.g.rooms.inside) return ''; if (this.count > 0) return tx('Gece yarısına', 'To midnight') + ` ${Math.ceil(this.count)}`; if (!this.left || !this.spots.length) return ''; const h = this.g.hpos, f = this.on; if (Math.hypot(h.x - f.x, h.z - f.z) > 190) return ''; let d = 1e9; this.spots.forEach((p, i) => { if (!this.s.got!.includes(i)) d = Math.min(d, Math.hypot(p.x - h.x, p.z - h.z)); }); return tx('Hediyeler', 'Gifts') + ` ${this.s.got!.length} / ${this.spots.length} · ` + tx('en yakını', 'nearest') + ` ${Math.round(d)} m`; }
  /** the story, a puzzle, a chase or a job comes first */
  private get quiet() { const g = this.g; return !g.quest.focus && !g.quest.talking && !g.story.queue.length && g.police.state === 'off' && !g.jobs.kind && !g.work.run.active && !g.trip.riding && !g.rooms.busy && !g.rooms.inside && !g.night.active && !g.tales.on; }
  prompt(): string | null {
    const g = this.g, h = g.hpos, f = this.on; if (!f || g.rooms.inside || Math.hypot(h.x - f.x, h.z - f.z) > 17 || !g.player.grounded || g.scooters.riding) return null; const hit = () => g.input.enabled && g.input.hit('KeyE');
    for (const s of this.stalls) { const q = GOODS[s.i]; if (!q.eat || Math.hypot(s.x - h.x, s.z - h.z) > 1.5) continue; if (hit() && g.clock > this.ate) { this.ate = g.clock + 1.2; if (!g.wallet.spend(FOOD)) g.quest.on.toast?.(tx('Cüzdanında yeterince para yok', 'There is not enough in your wallet')); else { g.player.interactT = 0.7; g.snd?.click(); g.life.feed(...q.feed); g.quest.on.toast?.(tx(...q.said)); } return null; } return tx(...q.eat) + ` · €${FOOD}`; }
    if (this.counting) return null; const near = (p: THREE.Vector3, r: number) => Math.hypot(p.x - h.x, p.z - h.z) < r;
    if (near(this.box, 1.7)) { if (this.left) return '!' + tx(`Fişek sandığı: ${this.left} hediye daha bul`, `Crate of fireworks: find ${this.left} more gifts`); if (hit()) { g.player.interactT = 0.9; this.own = true; this.show = 22; this.next = 1.2; return null; } return tx('Fişekleri ateşle', 'Light the fireworks'); }
    if (near(this.clock, 2.6) && this.quiet) { if (hit()) { g.player.interactT = 0.7; this.begin(); return null; } return tx('Gece yarısına geri say', 'Count down to midnight'); } return null;
  }
  update(dt: number) {
    if (!this.ready) return; const g = this.g; if ((this.tick -= dt) <= 0) { this.tick = 1; this.look(); if (this.on) { const d = new Date(), s = (+new Date(d.getFullYear() + 1, 0, 1) - +d) / 1000; /* the real one */ if (s <= COUNT && s > COUNT - 2 && this.quiet && !this.counting && g.input.enabled) this.begin(); } }
    const f = this.on; if (!f) return; const h = g.hpos, d = Math.hypot(g.cam.position.x - f.x, g.cam.position.z - f.z); if (!this.group) { if ((d > 300 && !this.counting) || g.hold) return; this.build(f); lean(g.r, this.group!); } const out = !g.rooms.inside; this.group!.visible = out && d < 700; this.halo!.mesh.visible = out && d < 900; if (out && d < NEAR) this.write();
    if (out && d < 90 && QUALITY.fx > 0 && (this.twinkle -= dt) <= 0) { this.twinkle = 0.12; for (let k = 0; k < 10; k++) { const i = Math.floor(R() * Math.min(260, this.last)); this.halo!.set(i, 2 + 4 * R()); } }
    let near = 1e9, close: THREE.Vector3 | null = null; this.spots.forEach((p, i) => { const m = this.boxes[i], got = this.s.got!.includes(i), q = Math.hypot(p.x - h.x, p.z - h.z); m.visible = out && !got && q < 140; if (got || !out) return; if (q < near) { near = q; close = p; } if (q < 45 && R() < dt * 5) g.fx.add({ x: p.x + (R() - 0.5) * 0.6, y: p.y + 0.2 + R() * 0.4, z: p.z + (R() - 0.5) * 0.6, vy: 0.3 + R() * 0.3, life: 1.5, s0: 0.03, s1: 0.005, col: 0xffdc9a, i: 4, drag: 0.4 }); if (q < 1.3 && Math.abs(p.y - h.y) < 1.4 && g.input.enabled && !g.player.driving && !g.trip.riding) this.found(i); });
    if (close && near < 28 && this.quiet && g.input.enabled) { const c = close as THREE.Vector3, a = Math.atan2(c.x - g.cam.position.x, c.z - g.cam.position.z) - g.rig.yaw; g.snd?.lure('light', (1 - near / 28) ** 2 * 0.7, Math.max(-0.8, Math.min(0.8, Math.sin(a)))); }
    if (this.count > 0) { const a = Math.ceil(this.count); this.count -= dt; const b = Math.ceil(this.count); if (this.count <= 0) { this.count = 0; this.midnight(); } else if (b !== a && b <= 10) { this.ev.digit?.(out ? String(b) : ''); g.snd?.bellNote(523, 0.08, false); } }
    if (this.show > 0) this.launch(dt); if (this.shells.length || this.flash > 0) this.fly(dt);
  }
}
