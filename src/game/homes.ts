import * as THREE from 'three';
import { Geo, archMat } from '../world/geo';
import { G, L_ROOM } from '../render/globals';
import { room, shell } from './secrets/common';
import { deco } from './disguise';
import { itemGeo, ITEMS, type ItemId } from './items';
import { PIECES, pieceOf, resale, type Piece, type Spot } from './furniture';
import type { HomeId, Placed } from './life';
import type { Puzzle } from './kit';
import type { RoomLamp } from './rooms';
import type { Game } from './game';
import type { Walker } from './people';
import { byId } from './venues';
import { gallery } from '../ui/gallery';
import { lang, tx } from '../ui/text';

type P4 = [number, number, number, number];
interface Def {
  id: HomeId; n: [string, string]; at: [string, string]; price: number;
  /** half width, half depth, height */ W: number; D: number; H: number;
  /** street door: position on the wall and the way it faces */ x: number; z: number; yaw: number; portal?: 'works' | 'tower';
  /** windows in the far wall: x0, x1, y0, y1 */ win: P4[]; /** middle of the entrance, on the near wall */ ex: number;
  /** floor that is taken for good: x0, x1, z0, z1 */ no: P4[]; /** wall that is taken: wall 0 far 1 right 2 near 3 left, from, to, up to height */ nw: [number, number, number, number][];
  look: { wall: number; floor: number; ceil: number; accent: number; kitchen: number; frame: number };
  show: Placed[];
}
const q = (p: string, x: number, z: number, r = 0, y = 0): Placed => ({ p, x, y, z, r });
const PI = Math.PI;
export const HOMES: Def[] = [
  { id: 'strijp', n: ['Strijp-S stüdyosu', 'Studio at Strijp-S'], at: ['Strijp-S, eski Philips binası', 'Strijp-S, former Philips building'], price: 0, W: 3.7, D: 3, H: 3.5, x: -1051.76, z: -734.3, yaw: Math.atan2(0.64, 0.77), portal: 'works',
    win: [[-3.2, -0.2, 0.75, 3.0], [0.2, 3.2, 0.75, 3.0]], ex: -2.75, no: [[3.05, 3.7, -1.7, 1.75], [-3.45, -2.05, 2.0, 3], [2.3, 3.7, 2.3, 3]], nw: [[1, -1.75, 1.75, 3.5], [2, -3.4, -2.1, 2.4], [2, 2.35, 3.6, 2.4]],
    look: { wall: 0xe9e3d8, floor: 0xa88a66, ceil: 0xc9c5bc, accent: 0x9a7463, kitchen: 0x2f3a3c, frame: 0x202527 },
    show: [q('bed', -3.15, -1.75), q('desk', 0.95, -2.62), q('chair', 0.95, -2.0, PI), q('night', -2.35, -2.7), q('tablelamp', -2.35, -2.7, 0, 0.5), q('plant', 1.4, -2.66, 0, 0.74)] },
  { id: 'bergen', n: ['De Bergen dairesi', 'Apartment in De Bergen'], at: ['De Bergen, tuğla evler', 'De Bergen, among the brick houses'], price: 180, W: 4.1, D: 3.3, H: 2.9, x: 15.54, z: 564.69, yaw: Math.atan2(-0.59, 0.81),
    win: [[-3.2, -1.5, 0.7, 2.45], [-0.55, 0.95, 0.7, 2.45], [1.9, 3.4, 0.7, 2.45]], ex: 2.9, no: [[-4.1, -3.45, 0.2, 3.3], [2.2, 3.6, 2.3, 3.3], [3.72, 4.1, -1.7, -0.1], [-1.9, -0.6, 2.7, 3.3]], nw: [[3, 0.2, 3.3, 2.9], [2, 2.25, 3.55, 2.3], [2, -1.85, -0.65, 2.3], [1, -1.75, -0.05, 1.35]],
    look: { wall: 0xf1ebdf, floor: 0x9d6f45, ceil: 0xf6f2ea, accent: 0x5b7468, kitchen: 0xe8e2d5, frame: 0xf4f1ea },
    show: [q('double', 0.2, -2.15), q('night', -0.95, -3.0), q('night', 1.35, -3.0), q('tablelamp', -0.95, -3.0, 0, 0.5), q('tablelamp', 1.35, -3.0, 0, 0.5), q('sofa', 0.6, 2.75, PI), q('rug', 0.6, 1.35), q('coffee', 0.6, 1.45), q('armchair', 2.75, 0.65, -PI / 2 - 0.25), q('floorlamp', 3.7, 1.75), q('dining', -2.4, -1.55, PI / 2), q('chair', -1.62, -1.2, -PI / 2), q('chair', -1.62, -1.95, -PI / 2), q('chair', -3.18, -1.2, PI / 2), q('plant', -2.4, -1.5, 0, 0.75), q('monstera', -3.7, -2.85), q('print', 0.6, 3.27, PI, 1.6), q('mirror', 4.07, -0.9, -PI / 2, 1.95), q('bookcase', 3.92, 1.0, -PI / 2)] },
  { id: 'licht', n: ['Lichttoren çatı katı', 'Lichttoren penthouse'], at: ['Lichttoren, en üst kat', 'Lichttoren, top floor'], price: 450, W: 5.4, D: 4.1, H: 3.2, x: 123.35, z: 139.8, yaw: Math.atan2(0.96, 0.29), portal: 'tower',
    win: [[-5.2, 5.2, 0.1, 2.95]], ex: 0, no: [[4.72, 5.4, 0.5, 4.1], [2.5, 3.4, 0.75, 3.0], [-0.75, 0.75, 3.0, 4.1], [-5.4, -4.6, 3.3, 4.1]], nw: [[1, 0.5, 4.1, 3.2], [2, -0.75, 0.75, 2.4], [2, -5.2, -4.0, 2.4]],
    look: { wall: 0xece9e2, floor: 0xc9ab80, ceil: 0xf4f2ec, accent: 0x2f4548, kitchen: 0x3a2b22, frame: 0x23282a },
    show: [q('double', -4.25, -1.6, PI / 2), q('night', -5.12, -2.75, PI / 2), q('night', -5.12, -0.45, PI / 2), q('tablelamp', -5.12, -2.75, 0, 0.5), q('wardrobe', -5.05, 1.1, PI / 2), q('round', -1.0, 0.3), q('sofa', -0.1, 1.9, PI), q('armchair', -1.95, 0.9, PI / 2 + 0.35), q('coffee', -0.3, 0.45), q('tvunit', -0.2, -2.0), q('floorlamp', 1.45, 2.1), q('dining', 3.4, -2.1), q('chair', 2.95, -1.36, PI), q('chair', 3.85, -1.36, PI), q('chair', 2.95, -2.84), q('chair', 3.85, -2.84), q('plant', 3.4, -2.1, 0, 0.75), q('monstera', 5.0, -3.6), q('monstera', -5.0, -3.65), q('loveseat', -2.6, 3.5, PI), q('print', -2.9, 4.07, PI, 1.7), q('print', -2.15, 4.07, PI, 1.7), q('bookcase', 2.4, 3.9, PI)] },
];
/** the prices in the showroom and what stands where */
const SHOWROOM = 'n2765448404';

export interface Shape { w: number; d: number; h: number; spot: Spot; top?: number }
interface Home { def: Def; k: Puzzle; hold: THREE.Group; tag: string; base: RoomLamp[]; seen: string }
const cache = new Map<string, THREE.BufferGeometry>();
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** The three homes, the furniture shop, and everything that can be put down, moved and picked up again. */
export class Homes {
  list: Home[] = []; shop!: Puzzle; private clerk?: Walker; private stock: { p: Piece; x: number; z: number }[] = [];
  /** shown to the player: which piece is being moved, and whether it fits */ mark: { i: number; ok: boolean } | null = null; private pad!: THREE.Mesh;
  on: { edit?: () => void; buy?: (id?: string) => void } = {};
  constructor(private g: Game) {
    for (const d of HOMES) this.list.push(this.make(d)); this.make2();
    this.pad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false }));
  }
  /** the home the player is in */ get cur() { const c = this.g.rooms.cur; return c ? this.list.find((h) => h.k === c) ?? null : null; }
  get inShop() { return !!this.shop && this.g.rooms.cur === this.shop; }
  /** the home of a friend who asked the player in */ visit: { of: string; name: string; id: HomeId; l: Placed[]; seen: boolean } | null = null;
  guest(h: Home) { return this.visit?.id === h.def.id; }
  owns(h: Home) { return this.g.life.has(h.def.id); }
  /** what stands in it: the player's own things, or the furnishing it is shown with */
  placed(h: Home): Placed[] { if (this.visit?.id === h.def.id) return this.visit.l; return this.g.life.homes[h.def.id] ?? h.def.show; }
  shape(p: string): Shape { if (p.startsWith('item:')) return { w: 0.34, d: 0.34, h: 0.5, spot: 'top' }; if (p.startsWith('photo:')) { const a = gallery.ratio(p.slice(6)); return { w: a >= 1 ? 0.84 : 0.84 * a + 0.04, d: 0.03, h: a >= 1 ? 0.84 / a + 0.04 : 0.84, spot: 'wall' }; } const q = pieceOf(p)!; return { w: q.w, d: q.d, h: q.h, spot: q.spot, top: q.top }; }
  label(p: string) { const i = lang === 'tr' ? 0 : 1; return p.startsWith('item:') ? ITEMS[p.slice(5) as ItemId]?.n[i] ?? '' : p.startsWith('photo:') ? tx('Fotoğraf', 'Photo') : pieceOf(p)?.n[i] ?? ''; }

  // ---- building
  private make(d: Def): Home {
    const k = room(this.g, { id: 'home-' + d.id, title: d.n[lang === 'tr' ? 0 : 1], place: d.at[1], hint: '', stars: 0, x: d.x, z: d.z, depth: 145, amb: [0.3, 0.29, 0.27], exposure: [0.22, 2, 0.17], haze: 0.001 });
    const g = k.g, f = k.fix, { W, D, H, look: L } = d;
    shell(g, -W, W, 0, H, -D, D, { wall: ['plaster', L.wall], floor: ['wood', L.floor], ceil: [d.id === 'strijp' ? 'concrete' : 'plaster', L.ceil], skip: 'n' });
    // boards of slightly different tone, laid with staggered joints
    f.sleek = true; { const w = 0.145, n = Math.ceil((D * 2) / w), c = new THREE.Color(L.floor), t = new THREE.Color(); for (let i = 0; i < n; i++) { let x = -W - ((i * 0.77) % 1.9); while (x < W) { const l = 1.9 + ((i * 7 + Math.round(x * 10)) & 7) * 0.09, a = Math.max(-W, x), b = Math.min(W, x + l), r = Math.sin(i * 12.9 + x * 7.7); if (b - a > 0.02) { for (let s = 0; s < 4; s++) { /* grain: four strips of nearly the same tone */ f.use('plaster', t.copy(c).multiplyScalar(0.86 + 0.11 * r + 0.035 * Math.sin(s * 5.1 + i * 3.7 + x)).getHex()); f.box((a + b) / 2, -0.012, -D + (i + (s + 0.5) / 4) * w + (s < 2 ? 0.0012 : -0.0012), b - a - 0.003, 0.014, w / 4 - (s % 3 ? 0 : 0.0012)); } } x += l; } } } f.sleek = false;
    // the far wall is what the windows leave of it; the glass itself stops the player, not the eye
    const n = (x0: number, x1: number, y0: number, y1: number) => { if (x1 - x0 > 0.01 && y1 - y0 > 0.01) g.box((x0 + x1) / 2, y0, -D - 0.2, x1 - x0, y1 - y0, 0.4); };
    if (d.id === 'strijp') g.use('brick', L.accent); else g.use('plaster', L.wall); let x = -W - 0.4; for (const [a, b, y0, y1] of d.win) { n(x, a, 0, H); n(a, b, 0, y0); n(a, b, y1, H); x = b; } n(x, W + 0.4, 0, H); g.boxCol(0, 0, -D - 0.2, W * 2, H, 0.4);
    const col = (c: number, x: number, y: number, z: number, w: number, h: number, dd: number, b = 0) => { f.use('plaster', c); f.box(x, y, z, w, h, dd, b ? { bevel: b } : undefined); };
    f.sleek = true;
    for (const [a, b, y0, y1] of d.win) {
      const c = (a + b) / 2, w = b - a, h = y1 - y0, zz = -D - 0.1; for (const s of [-1, 1]) col(L.frame, c + s * (w / 2 - 0.03), y0, zz, 0.06, h, 0.09, 0.006); col(L.frame, c, y0, zz, w, 0.06, 0.09, 0.006); col(L.frame, c, y1 - 0.06, zz, w, 0.06, 0.09, 0.006);
      if (d.id === 'strijp') { for (let i = 1; i < 5; i++) col(L.frame, a + (w * i) / 5, y0, zz, 0.028, h, 0.05); for (let i = 1; i < 4; i++) col(L.frame, c, y0 + (h * i) / 4, zz, w, 0.028, 0.05); col(0xcfcac0, c, y0 - 0.05, -D + 0.04, w + 0.12, 0.05, 0.3, 0.01); }
      else if (d.id === 'bergen') { col(L.frame, c, y0, zz, 0.05, h, 0.07); col(L.frame, c, y0 + h * 0.7, zz, w, 0.05, 0.07); col(0xf2eee6, c, y0 - 0.045, -D + 0.05, w + 0.16, 0.045, 0.28, 0.012); this.radiator(f, c, -D + 0.1, w - 0.1, y0 - 0.16); for (const s of [-1, 1]) this.curtain(f, c + s * (w / 2 + 0.13), 0.06, -D + 0.19, 0.3, y1 + 0.02, 0xd8cbb2); f.use('metal', 0x2a2d2e); f.strut([a - 0.32, y1 + 0.1, -D + 0.19], [b + 0.32, y1 + 0.1, -D + 0.19], 0.011, 10); }
      else for (let i = 1; i < 4; i++) col(L.frame, a + (w * i) / 4, y0, zz, 0.05, h, 0.09);
    }
    f.sleek = false; if (d.id === 'licht') for (const s of [-1, 1]) this.curtain(f, s * (W - 0.24), 0.03, -D + 0.2, 0.42, H - 0.04, 0xc7c1b4);
    // skirting, and one wall in a colour of its own
    for (const [x, z, w, dd] of [[0, D - 0.008, W * 2, 0.016], [-W + 0.008, 0, 0.016, D * 2], [W - 0.008, 0, 0.016, D * 2]] as P4[]) col(d.id === 'strijp' ? 0x3a3e3f : 0xf5f2ea, x, 0, z, w, 0.09, dd);
    if (d.id === 'strijp') { f.use('brick', L.accent); f.box(-W + 0.03, 0.09, 0, 0.06, H - 0.09, D * 2); for (const z of [-1.5, 1.5]) { f.use('concrete', 0xb9b5ac); f.box(0, H - 0.34, z, W * 2, 0.34, 0.3, { bevel: 0.015 }); } f.use('zinc', 0xc3c8c9); f.strut([-W + 0.1, 2.85, 0.55], [W - 0.05, 2.85, 0.55], 0.12, 20); f.use('metal', 0x8e9698); for (let i = 0; i < 6; i++) f.with(-W + 0.6 + i * 1.3, 2.85, 0.55, 0, () => f.cyl(0, -0.02, 0, 0.127, 0.127, 0.04, 20), 0, PI / 2); }
    else col(L.accent, d.id === 'bergen' ? W - 0.006 : -W + 0.006, 0.09, 0, 0.012, H - 0.09, D * 2);
    // the way out, and a closed door to the bathroom
    this.inner(f, d.ex, D, 0, 0x3a4a4c, true); if (d.id === 'strijp') this.inner(f, 2.95, D, 0, 0xe7e1d6, false); else if (d.id === 'bergen') this.inner(f, -1.25, D, 0, 0xf2eee6, false); else this.inner(f, -4.6, D, 0, 0xdcd7cd, false);
    this.kitchen(k, d);
    if (d.id === 'bergen') { // a stove hearth between the wall cupboards
      const hz = -0.9; f.use('plaster', 0xf4f0e7); f.box(W - 0.13, 0, hz, 0.26, 1.18, 1.3, { bevel: 0.02 }); f.use('ashlar', 0x55595a); f.box(W - 0.28, 0, hz, 0.36, 0.05, 1.5); f.use('metal', 0x1a1c1d); f.box(W - 0.265, 0.12, hz, 0.03, 0.72, 0.78, { bevel: 0.01 }); f.use('plaster', 0xff9a3c, 3); f.box(W - 0.284, 0.22, hz, 0.004, 0.2, 0.5); f.use('plaster', 0xffd27a, 5); for (let i = 0; i < 5; i++) f.box(W - 0.287, 0.24, hz - 0.2 + i * 0.1, 0.003, 0.1 + ((i * 3) % 4) * 0.05, 0.05); g.boxCol(W - 0.15, 0, hz, 0.34, 1.18, 1.4); k.lamp(W - 0.6, 0.5, hz, 0xff9a4a, 2.6, 1.3, { f: (t) => 0.85 + 0.15 * Math.sin(t * 9) * Math.sin(t * 5.3) });
    }
    // daylight falls in from the windows, lamps take over when it goes
    const day = () => 1 - G.uNight.value; for (const [a, b, y0, y1] of d.win) { const w = b - a, m = Math.max(1, Math.round(w / 3.2)); for (let i = 0; i < m; i++) k.lamp(a + (w * (i + 0.5)) / m, (y0 + y1) / 2 + 0.25, -D + 0.75, 0xe4edff, 8.5, w > 2.4 ? 4.4 : 3.2, { f: day }); }
    const lampAt = d.id === 'licht' ? [[-3.2, 0.4], [0, 1.0], [3.3, -2.1]] : d.id === 'bergen' ? [[0.4, 0.6], [-2.3, -1.5]] : [[-0.4, -0.3]]; lampAt.forEach(([x, z], i) => { const y = d.id === 'strijp' ? 2.35 : H - 0.62; f.use('metal', 0x222628); f.cyl(x, y + 0.24, z, 0.008, 0.008, H - y - 0.24, 6); f.cyl(x, H - 0.03, z, 0.05, 0.05, 0.03, 16); if (d.id === 'strijp') { f.use('metal', 0x2f5a5c); f.cyl(x, y, z, 0.24, 0.05, 0.24, 28, { cap: false }); } else { f.use('plaster', 0xfff0d6, 1.3); f.sphere(x, y + 0.12, z, 0.17, 24, { squash: 0.75 }); } f.use('plaster', 0xffe2b2, 5); f.sphere(x, y + 0.04, z, 0.055, 14); k.lamp(x, y - 0.06, z, 0xffd9a8, 8.5, 3.6, { key: !i, f: () => 0.42 + 0.58 * G.uNight.value }); });
    k.passage({ x: d.x, z: d.z, y: this.g.hf.at(d.x + Math.sin(d.yaw), d.z + Math.cos(d.yaw)), yaw: d.yaw }, { x: d.ex, y: 0, z: D - 0.32, yaw: PI }, () => (this.g.life.has(d.id) ? tx('Eve gir · ', 'Go in · ') : tx('Satılık evi gez · ', 'View the home · ')) + d.n[lang === 'tr' ? 0 : 1], () => tx('Sokağa çık', 'Out to the street'), 2.1); k.doors[1].r = 1.05;
    if (d.portal) { const y = this.g.hf.at(d.x + Math.sin(d.yaw) * 0.8, d.z + Math.cos(d.yaw) * 0.8); k.out(d.x, y, d.z, d.yaw, (h) => this.portal(h, d.portal!)); }
    k.finish(this.g.scene, this.g.lampMap, this.g.quest.outdoors); k.room!.box.set(k.w(-W - 0.5, -2, -D - 0.5), k.w(W + 0.5, H + 1, D + 0.5)); this.g.rooms.doors.push(...k.doors); this.g.rooms.shops.push(k);
    const hold = new THREE.Group(); hold.applyMatrix4(k.m); k.group.add(hold); hold.add(this.view(d)); return { def: d, k, hold, tag: 'home-' + d.id, base: k.room!.lamps.slice(), seen: '' };
  }
  private curtain(f: Geo, x: number, y: number, z: number, w: number, h: number, c: number) { const n = Math.round(w / 0.045); f.use('plaster', c); for (let i = 0; i < n; i++) f.cyl(x - w / 2 + (i + 0.5) * (w / n), y, z + (i % 2 ? 0.014 : -0.014), 0.031, 0.026, h - y, 9); }
  private radiator(f: Geo, x: number, z: number, w: number, h: number) { f.use('plaster', 0xf0ede6); f.box(x, 0.13, z, w, h - 0.13, 0.055, { bevel: 0.01 }); const n = Math.round(w / 0.07); for (let i = 0; i < n; i++) f.box(x - w / 2 + (i + 0.5) * (w / n), 0.16, z + 0.032, w / n - 0.024, h - 0.19, 0.012, { bevel: 0.004 }); f.use('metal', 0xcfd3d4); f.cyl(x + w / 2 + 0.05, 0.16, z, 0.018, 0.018, 0.07, 12); }
  private inner(f: Geo, x: number, D: number, _r: number, c: number, out: boolean) {
    f.sleek = true; const z = D - 0.02; f.use('plaster', 0xf6f3ec); for (const s of [-1, 1]) f.box(x + s * 0.5, 0, z, 0.08, 2.16, 0.06, { bevel: 0.008 }); f.box(x, 2.12, z, 1.08, 0.08, 0.06, { bevel: 0.008 }); f.use('plaster', c); f.box(x, 0.01, z + 0.005, 0.92, 2.11, 0.04); for (const [y, h] of [[0.18, 0.72], [1.06, 0.88]]) { f.use('plaster', c); for (const s of [-1, 1]) f.box(x + s * 0.21, y, z - 0.02, 0.33, h, 0.014, { bevel: 0.006 }); }
    f.use('metal', 0xc8cccd); f.strut([x + 0.38, 1.02, z - 0.02], [x + 0.38, 1.02, z - 0.07], 0.01, 8); f.strut([x + 0.38, 1.02, z - 0.07], [x + 0.26, 1.02, z - 0.07], 0.009, 8); if (out) { f.cyl(x, 1.52, z - 0.03, 0.014, 0.014, 0.02, 12); f.use('hedge', 0x6d5a40); f.box(x, 0, D - 0.42, 0.75, 0.016, 0.45); f.use('metal', 0x33383a); for (let i = 0; i < 4; i++) f.sphere(x + 0.72 + i * 0.11, 1.68, D - 0.05, 0.016, 8); f.use('wood', 0xb98a58); f.box(x + 0.885, 1.62, D - 0.018, 0.48, 0.1, 0.018); f.use('plaster', 0xe9e6de); f.box(x + 0.66, 1.18, D - 0.012, 0.08, 0.08, 0.012); } f.sleek = false;
  }
  private kitchen(k: Puzzle, d: Def) {
    const g = k.g, f = k.fix, L = d.look, [x, z, yaw, len] = d.id === 'strijp' ? [d.W, 0, -PI / 2, 3.4] : d.id === 'bergen' ? [-d.W, 1.75, PI / 2, 3.1] : [d.W, 2.3, -PI / 2, 3.6]; const c = L.kitchen, top = d.id === 'bergen' ? 0xb98a58 : 0xe5e2da, H = d.H;
    f.with(x, 0, z, yaw, () => { f.sleek = true; const n = Math.round((len - 0.64) / 0.6), w = (len - 0.64) / n, x0 = -len / 2 + 0.64; f.use('plaster', 0x22282a); f.box(0.32, 0, 0.27, len - 0.64, 0.1, 0.5);
      f.use('plaster', c); f.box(0.32, 0.1, 0.3, len - 0.64, 0.77, 0.56); for (let i = 0; i < n; i++) { f.use('plaster', c); f.box(x0 + w * (i + 0.5), 0.11, 0.588, w - 0.008, 0.75, 0.018, { bevel: 0.003 }); f.use('metal', 0xc8ab6a); f.box(x0 + w * (i + 0.5), 0.8, 0.606, 0.16, 0.012, 0.018); }
      f.use(d.id === 'bergen' ? 'wood' : 'ashlar', top); f.box(0.32, 0.87, 0.31, len - 0.64, 0.035, 0.63, { bevel: 0.006 }); // sink, tap, hob
      f.use('metal', 0xaeb5b7); f.box(x0 + w * 0.5, 0.9, 0.31, 0.44, 0.008, 0.38); f.use('metal', 0x4c5355); f.box(x0 + w * 0.5, 0.904, 0.31, 0.38, 0.006, 0.32); f.use('metal', 0xd4d9da); f.tube([v3(x0 + w * 0.5, 0.9, 0.08), v3(x0 + w * 0.5, 1.17, 0.08), v3(x0 + w * 0.5, 1.22, 0.14), v3(x0 + w * 0.5, 1.2, 0.24), v3(x0 + w * 0.5, 1.14, 0.25)], 0.012, 10); f.use('plaster', 0x0c0e10); const hx = x0 + w * (n - 1) - 0.1; f.box(hx, 0.904, 0.31, 0.58, 0.008, 0.5); f.use('metal', 0x5a6163); for (const [a, b, r] of [[-0.14, -0.12, 0.09], [0.14, -0.12, 0.07], [-0.14, 0.12, 0.07], [0.14, 0.12, 0.09]]) f.cyl(hx + a, 0.912, 0.31 + b, r, r, 0.001, 28); f.use('metal', 0x37505a); f.cyl(hx + 0.14, 0.914, 0.43, 0.085, 0.095, 0.13, 26); f.use('metal', 0x20282b); f.strut([hx + 0.2, 1.0, 0.5], [hx + 0.34, 1.02, 0.66], 0.012, 8);
      f.use(d.id === 'bergen' ? 'ashlar' : 'plaster', d.id === 'bergen' ? 0xf3efe6 : L.accent); f.box(0.32, 0.905, 0.01, len - 0.64, 0.6, 0.012); if (d.id === 'bergen') { f.use('plaster', 0xd8d1c3); for (let i = 1; i < 6; i++) f.box(0.32, 0.905 + i * 0.1, 0.0175, len - 0.64, 0.004, 0.002); for (let i = 0; i < (len - 0.64) / 0.2; i++) for (let j = 0; j < 6; j++) f.box(x0 + i * 0.2 + (j % 2) * 0.1, 0.905 + j * 0.1, 0.0175, 0.004, 0.1, 0.002); }
      const hh = Math.min(0.72, H - 2.25); f.use('plaster', c); f.box(0.32, 1.5, 0.17, len - 0.64, hh, 0.33); for (let i = 0; i < n; i++) f.box(x0 + w * (i + 0.5), 1.505, 0.342, w - 0.008, hh - 0.01, 0.016, { bevel: 0.003 }); f.use('plaster', 0xffe3b8, 2.4); f.box(0.32, 1.492, 0.26, len - 0.8, 0.008, 0.025);
      f.use('metal', 0xc9cdce); f.box(-len / 2 + 0.31, 0.02, 0.32, 0.6, 1.95, 0.62, { bevel: 0.012 }); f.use('metal', 0x7a8183); f.box(-len / 2 + 0.31, 0.72, 0.632, 0.6, 0.006, 0.002); f.box(-len / 2 + 0.54, 0.86, 0.655, 0.02, 0.6, 0.03, { bevel: 0.006 }); f.box(-len / 2 + 0.54, 0.3, 0.655, 0.02, 0.32, 0.03, { bevel: 0.006 });
      f.use('wood', 0xb98a58); f.box(x0 + w * 1.6, 0.905, 0.12, 0.26, 0.34, 0.02, { bevel: 0.006 }); f.use('plaster', 0xe9e2d3); f.cyl(x0 + w * 2.05, 0.905, 0.2, 0.05, 0.045, 0.12, 18); f.use('wood', 0x9a6b3e); for (let i = 0; i < 4; i++) f.strut([x0 + w * 2.05 + (i - 1.5) * 0.012, 0.92, 0.2], [x0 + w * 2.05 + (i - 1.5) * 0.045, 1.2 + (i % 2) * 0.03, 0.17], 0.006, 6); f.sleek = false; });
    g.with(x, 0, z, yaw, () => { g.boxCol(0, 0, 0.31, len, 0.92, 0.62); g.boxCol(-len / 2 + 0.31, 0.9, 0.31, 0.62, 1.1, 0.62); }); const p = v3(0.3, 1.38, 0.5).applyAxisAngle(v3(0, 1, 0), yaw); k.lamp(x + p.x, 1.38, z + p.z, 0xffdfb4, 3.2, 1.2, { f: () => 0.5 + 0.5 * G.uNight.value });
    if (d.id === 'licht') { f.use('ashlar', 0xe9e6df); f.box(2.95, 0.88, 1.87, 0.92, 0.045, 2.2, { bevel: 0.008 }); f.use('plaster', c); f.box(3.02, 0.06, 1.87, 0.64, 0.82, 2.04, { bevel: 0.006 }); g.boxCol(2.95, 0, 1.87, 0.9, 0.92, 2.2); for (const z of [1.2, 1.9, 2.55]) { f.use('metal', 0x26292a); f.strut([2.25, 0, z], [2.25, 0.62, z], 0.02, 10); f.cyl(2.25, 0, z, 0.17, 0.15, 0.015, 24); f.use('leather', 0x8a5430); f.cyl(2.25, 0.62, z, 0.17, 0.18, 0.06, 24); g.boxCol(2.25, 0, z, 0.3, 0.68, 0.3); } f.use('plaster', 0xe0cda8); f.lathe([[0.001, 0], [0.09, 0.0], [0.17, 0.06], [0.18, 0.09]].map(([r, y]) => [r, y]) as [number, number][], 28); }
  }
  /** a street door for a building whose drawn wall has none here */
  private portal(g: Geo, kind: 'works' | 'tower') {
    const c = kind === 'works' ? 0x8f9590 : 0xe7e6e0; g.use('concrete', c); for (const s of [-1, 1]) g.box(s * 0.98, 0, 0.16, 0.34, 2.75, 0.5, { bevel: 0.02 }); g.box(0, 2.72, 0.32, 2.5, 0.2, 0.95, { bevel: 0.02 }); g.box(0, 2.45, 0.1, 1.7, 0.3, 0.3); g.box(0, -0.12, 0.35, 2.3, 0.15, 0.9, { bevel: 0.015 });
    deco(g, () => { g.sleek = true; g.use('plaster', kind === 'works' ? 0x254a4d : 0x24292b); g.box(-0.2, 0.03, 0.05, 1.16, 2.42, 0.07); for (const [y, h] of [[0.18, 0.75], [1.05, 1.22]]) { g.use('plaster', 0x86a4ab, 0.35); g.box(-0.2, y, 0.088, 0.86, h, 0.006); } g.use('plaster', 0x9fbac0, 0.3); g.box(0.6, 0.12, 0.06, 0.34, 2.28, 0.02); g.use('metal', 0xd0d4d5); g.strut([0.27, 0.75, 0.14], [0.27, 1.5, 0.14], 0.014, 10); g.use('metal', 0xb9bfc1); g.box(0.98, 1.2, 0.415, 0.16, 0.34, 0.02, { bevel: 0.004 }); g.use('metal', 0x2c3133); for (let i = 0; i < 4; i++) g.cyl(0.98, 1.25 + i * 0.065, 0.43, 0.012, 0.012, 0.006, 10); g.use('plaster', 0xffdfa8, 3); g.box(0, 2.7, 0.45, 0.9, 0.02, 0.12); g.use('hedge', 0x4b463c); g.box(-0.2, 0.03, 0.45, 0.95, 0.015, 0.5); g.sleek = false; });
  }
  /** the city outside the glass, taken in the game from that very wall; day and night fade into each other */
  private view(d: Def) {
    const m = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), o = new THREE.Mesh(new THREE.PlaneGeometry(d.W * 2 + 13, (d.W * 2 + 13) / 2.5), m); o.position.set(0, 1.62, -d.D - 2.4); o.visible = false; const base = import.meta.env.BASE_URL + 'views/' + d.id;
    o.userData.load = () => { o.userData.load = null; const T = new THREE.TextureLoader(), use = (n: string) => T.loadAsync(`${base}-${n}.jpg`).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }); Promise.all([use('day'), use('night')]).then(([a, b]) => { m.map = a; m.onBeforeCompile = (s) => { s.uniforms.uB = { value: b }; s.uniforms.uN = G.uNight; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform sampler2D uB; uniform float uN;\nvoid main() {').replace('#include <map_fragment>', 'diffuseColor.rgb*=mix(texture2D(map,vMapUv).rgb*1.75,texture2D(uB,vMapUv).rgb*.85,uN);'); }; m.needsUpdate = true; o.visible = true; }).catch(() => {}); };
    o.name = 'view'; return o;
  }
  /** the furniture shop: every piece stands there to walk around */
  private make2() {
    const v = byId.get(SHOWROOM)!, [x, z] = v.door!; const k = room(this.g, { id: 'shop-woon', title: v.name, place: v.name, hint: '', stars: 0, x, z, depth: 145, amb: [0.33, 0.32, 0.3], exposure: [0.25, 2, 0.17], haze: 0.001 }), g = k.g, f = k.fix, W = 7.2, D = 5.6, H = 3.7;
    shell(g, -W, W, 0, H, -D, D, { wall: ['plaster', 0xece6da], floor: ['concrete', 0xb7b1a6], ceil: ['plaster', 0xf1ede5] }); f.use('wood', 0xb58a5c); for (let i = 0; i < 48; i++) f.box(-W + 0.15 + i * 0.3, 0, -D + 0.02, 0.16, H, 0.04); f.use('metal', 0x24282a); for (const zz of [-2.6, 0.2, 2.8]) f.box(0, H - 0.3, zz, W * 2 - 0.6, 0.05, 0.05);
    const at: [string, number, number, number][] = [['double', -5.9, -3.9, 0], ['night', -4.75, -4.9, 0], ['bed', -3.75, -4.0, 0], ['wardrobe', -2.3, -5.0, 0], ['bookcase', -0.9, -5.15, 0], ['tvunit', 1.0, -5.1, 0], ['sofa', 5.0, -4.7, 0], ['loveseat', 6.55, -2.2, -PI / 2], ['armchair', 3.0, -4.6, 0.3], ['coffee', 4.6, -2.7, 0], ['dining', -5.4, 0.4, 0], ['chair', -5.8, 1.3, PI], ['desk', -5.6, 3.6, 0], ['floorlamp', 6.6, -4.9, 0], ['rug', 1.0, -2.7, 0], ['round', 5.0, 0.6, 0], ['monstera', 2.55, -2.9, 0], ['player', -2.4, 0.4, 0], ['tablelamp', -1.3, 0.4, 0], ['plant', -0.2, 0.4, 0], ['gametable', 2.0, 2.5, 0], ['shelf', 7.06, 2.0, -PI / 2], ['print', 7.06, 3.4, -PI / 2], ['mirror', 7.06, 4.5, -PI / 2]];
    f.use('plaster', 0xf6f2ea); g.use('wood', 0xc09a6c); g.box(-1.3, 0, 0.4, 3.0, 0.72, 0.7, { bevel: 0.012 }); for (const [id, px, pz, r] of at) { const p = pieceOf(id)!, y = p.spot === 'top' ? 0.72 : p.spot === 'wall' ? p.at! : 0, s = f.solid; f.solid = false; f.with(px, y, pz, r, () => p.build(f)); f.solid = s; if (p.spot === 'floor') g.with(px, 0, pz, r, () => g.boxCol(0, 0, 0, p.w, p.h, p.d)); this.stock.push({ p, x: px - (p.spot === 'wall' ? 0.7 : 0), z: pz + (p.spot === 'top' ? 0.6 : 0) }); if (p.lamp) k.lamp(px, y + p.lamp[0], pz, p.lamp[1], p.lamp[2] * 0.7, p.lamp[3] * 0.8); f.with(px + (p.spot === 'wall' ? -0.02 : 0), p.spot === 'wall' ? 0.9 : y + 0.003, p.spot === 'wall' ? pz : pz + (p.spot === 'top' ? 0.27 : Math.abs(Math.sin(r)) > 0.7 ? p.w / 2 + 0.14 : p.d / 2 + 0.14), 0, () => { f.use('plaster', 0xfaf7ef); f.box(0, 0, 0, 0.14, 0.09, 0.012, { bevel: 0.003 }); }); }
    g.use('wood', 0x8f6a45); g.box(4.6, 0, 3.9, 2.2, 0.98, 0.7, { bevel: 0.02 }); f.use('plaster', 0x2d3739); f.box(4.9, 1.0, 3.95, 0.44, 0.32, 0.04, { bevel: 0.01 }); for (const [a, b] of [[-5.2, -3], [-1.2, -3.2], [3.6, -3], [-4.6, 1.8], [0, 2.2], [4.8, 1.4]]) { f.use('metal', 0x24282a); f.cyl(a, H - 0.55, b, 0.075, 0.075, 0.24, 18); f.use('plaster', 0xffeccb, 5); f.cyl(a, H - 0.556, b, 0.06, 0.06, 0.008, 18); k.lamp(a, H - 0.75, b, 0xffe6c4, 7.5, 3.8, { key: a === -1.2 }); }
    this.inner(f, 0, D, 0, 0x9fb2b5, true); k.passage({ x, z, y: this.g.hf.at(x, z), yaw: Math.atan2(x - v.x, z - v.z) }, { x: 0, y: 0, z: D - 0.35, yaw: PI }, () => tx('Mobilya dükkânına gir · ', 'Enter the furniture shop · ') + v.name, () => tx('Sokağa çık', 'Out to the street'), 2.6); k.doors[0].to.z -= 0.4; k.doors[1].r = 1.5;
    k.finish(this.g.scene, this.g.lampMap, this.g.quest.outdoors); k.room!.box.set(k.w(-W - 0.5, -2, -D - 0.5), k.w(W + 0.5, H + 1, D + 0.5)); this.g.rooms.doors.push(...k.doors); this.g.rooms.shops.push(k); this.shop = k;
  }

  // ---- furniture in the room
  private geo(p: string) { let g = cache.get(p); if (g) return g; const b = new Geo(); b.solid = false; if (p.startsWith('item:')) { b.use('wood', 0x3b2a1e); b.cyl(0, 0, 0, 0.15, 0.14, 0.035, 32); b.with(0, 0.035, 0, 0, () => itemGeo(p.slice(5) as ItemId, b), 0, 0, 0.8); } else pieceOf(p)!.build(b); g = Geo.mk(b.arch); cache.set(p, g); return g; }
  private photo(id: string, s: Shape) {
    const o = new THREE.Group(), b = new Geo(); b.solid = false; b.sleek = true; b.use('wood', 0x1d1b1a); b.box(0, -s.h / 2, 0, s.w, s.h, 0.028, { bevel: 0.004 }); b.use('plaster', 0xf5f1e8); b.box(0, -s.h / 2 + 0.018, 0.012, s.w - 0.036, s.h - 0.036, 0.006); o.add(new THREE.Mesh(Geo.mk(b.arch), archMat())); const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w - 0.13, s.h - 0.13), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 0.68, 0.64), toneMapped: false })); m.position.z = 0.0195; o.add(m);
    void gallery.texture(id).then((t) => { if (!t) return; (m.material as THREE.MeshBasicMaterial).map = t; (m.material as THREE.MeshBasicMaterial).needsUpdate = true; }); return o;
  }
  /** builds what is in the list; cheap enough to call after every change */
  refresh(h: Home) {
    const view = h.hold.children.find((c) => c.name === 'view')!; for (const c of h.hold.children.slice()) if (c !== view) { c.removeFromParent(); if (c.userData.photo) c.traverse((m) => { (m as THREE.Mesh).geometry?.dispose(); }); }
    const L = this.placed(h), col = new Geo(), lamps: RoomLamp[] = []; for (const q of L) {
      const s = this.shape(q.p), o: THREE.Object3D = q.p.startsWith('photo:') ? this.photo(q.p.slice(6), s) : new THREE.Mesh(this.geo(q.p), archMat()); o.userData.photo = q.p.startsWith('photo:'); o.userData.i = L.indexOf(q); o.position.set(q.x, q.y, q.z); o.rotation.y = q.r; o.traverse((c) => c.layers.enable(L_ROOM)); h.hold.add(o);
      if (s.spot === 'floor') col.with(q.x, 0, q.z, q.r, () => col.boxCol(0, 0, 0, s.w - 0.04, s.h, s.d - 0.04)); const l = pieceOf(q.p)?.lamp; if (l) lamps.push({ p: h.k.w(q.x, q.y + l[0], q.z), c: new THREE.Color(l[1]), r: l[2], i: l[3], f: () => 0.35 + 0.65 * G.uNight.value });
    }
    if (this.owns(h) && !this.guest(h)) { // what has been delivered waits in its boxes beside the door
      const n = Math.min(5, this.g.life.boxes.length), b = new Geo(); b.solid = false; const side = h.def.id === 'strijp' ? [-3.42, 1.55] : h.def.id === 'bergen' ? [3.78, 2.6] : [1.15, 3.72]; for (let i = 0; i < n; i++) b.with(side[0] + [0, 0.02, 0, -0.03, 0.02][i], [0, 0.34, 0.62, 0.94, 1.2][i], side[1], i * 0.13, () => { const w = [0.5, 0.44, 0.46, 0.38, 0.3][i], hh = [0.34, 0.28, 0.32, 0.26, 0.2][i]; b.use('wood', 0xc79c66); b.box(0, 0, 0, w, hh, w * 0.8, { bevel: 0.006 }); b.use('plaster', 0xe4cda0); b.box(0, 0.001, 0, 0.055, hh + 0.0005, w * 0.8 + 0.003); b.use('plaster', 0xf7f3ea); b.box(w * 0.24, hh * 0.4, w * 0.4 + 0.001, 0.12, 0.08, 0.002); }); if (n) { const o = new THREE.Mesh(Geo.mk(b.arch), archMat()); o.userData.photo = true; o.layers.enable(L_ROOM); h.hold.add(o); }
    }
    h.k.room!.lamps = [...h.base, ...lamps]; this.g.ph.dropStatic(h.tag); if (col.colI.length) { const c = col.colliderGeometry(); c.applyMatrix4(h.k.m); this.g.ph.addStatic(c, h.tag); }
    if (this.mark && L[this.mark.i]) { const q = L[this.mark.i], s = this.shape(q.p); (this.pad.material as THREE.MeshBasicMaterial).color.set(this.mark.ok ? 0x4fd08a : 0xf0513c); this.pad.scale.set(s.w + 0.12, 1, (s.spot === 'wall' ? 0.3 : s.d) + 0.12); this.pad.position.set(q.x, (s.spot === 'top' ? q.y : 0) + 0.016, q.z); this.pad.rotation.y = q.r; h.hold.add(this.pad); }
    h.hold.updateMatrixWorld(true); h.seen = this.stamp(h);
  }
  private stamp(h: Home) { return JSON.stringify(this.placed(h)) + this.g.life.boxes.length + this.owns(h) + (this.mark ? this.mark.i + '' + this.mark.ok : ''); }

  // ---- where things may go
  private corners(q: { x: number; z: number; r: number }, s: Shape, m = 0) { const c = Math.cos(q.r), n = Math.sin(q.r), w = s.w / 2 - m, d = s.d / 2 - m; return [[w, d], [w, -d], [-w, -d], [-w, d]].map(([a, b]) => [q.x + a * c + b * n, q.z - a * n + b * c]); }
  private hit(A: number[][], B: number[][]) { for (const P of [A, B]) for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4], nx = b[1] - a[1], nz = a[0] - b[0]; const f = (Q: number[][]) => Q.map((c) => c[0] * nx + c[1] * nz), u = f(A), v = f(B); if (Math.max(...u) <= Math.min(...v) + 1e-4 || Math.max(...v) <= Math.min(...u) + 1e-4) return false; } return true; }
  private wallOf(d: Def, q: Placed) { const a = [Math.abs(q.z + d.D), Math.abs(q.x - d.W), Math.abs(q.z - d.D), Math.abs(q.x + d.W)]; return a.indexOf(Math.min(...a)); }
  /** may this piece stand where it is? */
  fits(h: Home, i: number, L = this.placed(h)) {
    const d = h.def, q = L[i], s = this.shape(q.p); if (s.spot === 'wall') {
      const w = this.wallOf(d, q), along = (p: Placed) => (w % 2 ? p.z : p.x), u = along(q), a = u - s.w / 2, b = u + s.w / 2, lo = q.y - s.h / 2, hi = q.y + s.h / 2, max = w % 2 ? d.D : d.W; if (a < -max || b > max || hi > d.H || lo < 0.3) return false; if (w === 0 && d.win.some((o) => b > o[0] - 0.05 && a < o[1] + 0.05 && hi > o[2] - 0.05 && lo < o[3] + 0.05)) return false; if (d.nw.some((o) => o[0] === w && b > o[1] && a < o[2] && lo < o[3])) return false;
      return L.every((p, j) => { if (j === i) return true; const t = this.shape(p.p); if (t.spot === 'wall') return this.wallOf(d, p) !== w || Math.abs(along(p) - u) >= (s.w + t.w) / 2 || Math.abs(p.y - q.y) >= (s.h + t.h) / 2; if (t.spot !== 'floor' || t.h <= lo) return true; const n = w % 2 ? [u, w === 1 ? d.W : -d.W] : [u, w === 2 ? d.D : -d.D]; const box = w % 2 ? { x: n[1], z: u, r: PI / 2 } : { x: u, z: n[1], r: 0 }; return !this.hit(this.corners(box, { ...s, d: 0.24 }), this.corners(p, t)); });
    }
    const C = this.corners(q, s, 0.01); if (C.some(([x, z]) => Math.abs(x) > d.W || Math.abs(z) > d.D)) return false; if (s.spot === 'rug') return L.every((p, j) => j === i || this.shape(p.p).spot !== 'rug' || !this.hit(C, this.corners(p, this.shape(p.p), 0.01)));
    if (q.y < 0.05 && d.no.some(([a, b, e, f]) => this.hit(C, [[b, f], [b, e], [a, e], [a, f]]))) return false;
    if (s.spot === 'top' && q.y > 0.05) { const t = this.host(L, i); if (!t || C.some(([x, z]) => !this.within(L[t.j], t.s, x, z, 0.02))) return false; }
    return L.every((p, j) => { if (j === i) return true; const t = this.shape(p.p); if (t.spot === 'rug' || t.spot === 'wall') return true; if (Math.abs(p.y - q.y) > 0.05 || (t.spot === 'floor' && q.y > 0.05) || (s.spot === 'floor' && p.y > 0.05)) return true; return !this.hit(C, this.corners(p, t, 0.01)); });
  }
  private within(q: Placed, s: Shape, x: number, z: number, m = 0) { const c = Math.cos(q.r), n = Math.sin(q.r), dx = x - q.x, dz = z - q.z; return Math.abs(dx * c - dz * n) <= s.w / 2 + m && Math.abs(dx * n + dz * c) <= s.d / 2 + m; }
  /** the table under a small thing */
  private host(L: Placed[], i: number) { for (let j = 0; j < L.length; j++) { if (j === i) continue; const s = this.shape(L[j].p); if (s.top && this.within(L[j], s, L[i].x, L[i].z)) return { j, s }; } return null; }
  /** puts a piece at a point of the floor or a wall; what stands on a table goes with the table */
  move(h: Home, i: number, x: number, z: number, r = this.placed(h)[i].r) {
    const d = h.def, L = this.placed(h), q = L[i], s = this.shape(q.p), old = { ...q }, m = 0.012; if (s.spot === 'wall') { const a = [z + d.D, d.W - x, d.D - z, x + d.W], w = a.indexOf(Math.min(...a)), lim = (w % 2 ? d.D : d.W) - s.w / 2 - 0.02, u = Math.max(-lim, Math.min(lim, w % 2 ? z : x)), o = s.d / 2 + (w === 3 && d.id === 'strijp' ? 0.062 : m); q.x = w === 1 ? d.W - o : w === 3 ? -d.W + o : u; q.z = w === 0 ? -d.D + o : w === 2 ? d.D - o : u; q.r = [0, -PI / 2, PI, PI / 2][w]; q.y ||= 1.6; return; }
    q.x = x; q.z = z; q.r = r; { const C = this.corners(q, s), ax = C.map((c) => c[0]), az = C.map((c) => c[1]); q.x += Math.max(0, -d.W + m - Math.min(...ax)) - Math.max(0, Math.max(...ax) - d.W + m); q.z += Math.max(0, -d.D + m - Math.min(...az)) - Math.max(0, Math.max(...az) - d.D + m); }
    if (s.spot === 'top') { const t = this.host(L, i); q.y = t ? t.s.top! : 0; } if (s.top) for (let j = 0; j < L.length; j++) { const p = L[j]; if (j === i || p.y < 0.05 || this.shape(p.p).spot !== 'top' || !this.within(old, s, p.x, p.z)) continue; const a = q.r - old.r, c = Math.cos(a), n = Math.sin(a), dx = p.x - old.x, dz = p.z - old.z; p.x = q.x + dx * c + dz * n; p.z = q.z - dx * n + dz * c; p.r += a; }
  }
  /** a free place for something new, near the middle first */
  add(h: Home, p: string) { const L = this.g.life.homes[h.def.id]; if (!L) return -1; const s = this.shape(p), i = L.push({ p, x: 0, y: s.spot === 'wall' ? pieceOf(p)?.at ?? 1.65 : 0, z: 0, r: 0 }) - 1, d = h.def; for (let n = 0; n < 900; n++) { const a = n * 2.39996, e = Math.sqrt(n / 900), x = Math.cos(a) * e * (d.W * 1.35), z = Math.sin(a) * e * (d.D * 1.35); this.move(h, i, x, z, [0, PI / 2, PI, -PI / 2][n % 4]); if (this.fits(h, i, L)) return i; } this.move(h, i, 0, 0, 0); return i; }
  /** things on a table that goes away come down to where they fit, or back into their boxes */
  take(h: Home, i: number): Placed | null { const L = this.g.life.homes[h.def.id]; if (!L?.[i]) return null; const q = L[i], s = this.shape(q.p), on = s.top ? L.filter((p) => p !== q && p.y > 0.05 && this.shape(p.p).spot === 'top' && this.within(q, s, p.x, p.z)) : []; for (const p of [q, ...on]) { L.splice(L.indexOf(p), 1); if (p !== q) this.pack(p.p); } return q; }
  /** back into its box; finds and photos simply go back to the bag and the album */
  pack(p: string) { if (pieceOf(p)) this.g.life.boxes.push(p); }
  resale(p: string) { const q = pieceOf(p); return q ? resale(q) : 0; }
  /** finds and pictures that can be shown and are not shown anywhere yet */
  treasures() { const out = new Set(Object.values(this.g.life.homes).flatMap((l) => l!.map((q) => q.p))); return [...[...this.g.story.items].filter((i) => ITEMS[i as ItemId]).map((i) => 'item:' + i), ...gallery.list.map((q) => 'photo:' + q.id)].filter((p) => !out.has(p)); }

  // ---- in the game
  /** the first home is there from the start */
  ready() { const L = this.g.life; if (!L.homes.strijp) L.homes.strijp = HOMES[0].show.map((q) => ({ ...q })); gallery.ready.then(() => { for (const id in L.homes) { const l = L.homes[id as HomeId]!; L.homes[id as HomeId] = l.filter((q) => (q.p.startsWith('photo:') ? gallery.has(q.p.slice(6)) : q.p.startsWith('item:') ? this.g.story.items.has(q.p.slice(5) as ItemId) : true)); } }); }
  buy(h: Home, furnished: boolean) { const c = this.cost(h, furnished), L = this.g.life; if (this.owns(h) || !this.g.wallet.spend(c)) return false; L.homes[h.def.id] = furnished ? h.def.show.map((q) => ({ ...q })) : []; this.refresh(h); L.feed(0, 0, 0.3); this.g.snd?.found(); return true; }
  cost(h: Home, furnished: boolean) { return h.def.price + (furnished ? Math.round(h.def.show.reduce((a, q) => a + (pieceOf(q.p)?.price ?? 0), 0) * 0.7) : 0); }
  /** a camera in front of a piece in the shop */
  viewOf(id: string) { const s = this.stock.find((q) => q.p.id === id); if (!s) return null; const p = s.p, wall = p.spot === 'wall', big = Math.max(p.w, p.h, p.d), d = 1.3 + big * 0.95, y = p.spot === 'top' ? 0.95 : wall ? p.at! : p.h * 0.45, z0 = p.spot === 'top' ? s.z - 0.6 : s.z, x0 = wall ? s.x + 0.7 : s.x; let x = wall ? x0 - d : x0 + d * 0.45, z = wall ? z0 : z0 + d * 0.9; if (x > 6.8) x = x0 - d * 0.45; if (z > 5.2) z = z0 - d * 0.9; return { cam: this.shop.w(x, y + 0.5 + big * 0.12, z), look: this.shop.w(x0 + (wall ? 0 : 0.0), y, z0), fov: 46, wide: true }; }
  private local(h: Home) { return h.k.l(this.g.player.pos.x, this.g.player.pos.y, this.g.player.pos.z); }
  prompt(): string | null {
    const g = this.g, E = () => g.input.enabled && g.input.hit('KeyE'); if (g.life && g.sit.on) return null; if (this.inShop) {
      const [x, , z] = this.shop.l(g.player.pos.x, g.player.pos.y, g.player.pos.z); if (Math.hypot(x, z - 5.25) < 1.5) return null; if (Math.hypot(x - 4.6, z - 3.2) < 1.7) { if (E()) this.on.buy?.(); return tx('Kataloğa bak', 'Browse the catalogue'); }
      let b: (typeof this.stock)[0] | null = null, bd = 1e9; for (const s of this.stock) { const e = Math.max(0, Math.hypot(s.x - x, s.z - z) - Math.max(s.p.w, s.p.d) / 2); if (e < 1.05 && e < bd) { bd = e; b = s; } } if (!b) return null; if (E()) this.on.buy?.(b.p.id); return b.p.n[lang === 'tr' ? 0 : 1] + ' · €' + b.p.price;
    }
    const h = this.cur; if (!h) return null; const [x, , z] = this.local(h); if (Math.hypot(x - h.def.ex, z - (h.def.D - 0.32)) < 1.05) return null;
    if (!this.owns(h) && !this.guest(h)) { if (E()) this.offer(h); return tx('Satılık · Fiyatını sor', 'For sale · Ask the price'); }
    let best: { q: Placed; s: [number, number, number] | null; p: Piece } | null = null, bd = 0.95; for (const q of this.placed(h)) { const p = pieceOf(q.p); if (!p || p.use === 'game' || (!p.sit && !p.use) || (this.guest(h) && p.use && p.use !== 'music' && !p.sit)) continue; const c = Math.cos(q.r), n = Math.sin(q.r); for (const s of p.sit ?? [null]) { const px = q.x + (s ? s[0] * c + s[2] * n : 0), pz = q.z + (s ? -s[0] * n + s[2] * c : 0), e = Math.hypot(px - x, pz - z) - (s ? 0 : 0.45); if (e < bd) { bd = e; best = { q, s, p }; } } }
    if (best) { const { q, s, p } = best; if (p.use === 'wardrobe' && !this.guest(h)) { if (E()) g.night.wardrobe.open(-1); return tx('Gardırobu aç', 'Open the wardrobe'); } if (p.use === 'music') { if (E()) { g.snd!.pocket = !g.snd!.pocket; g.life.feed(0, 0, 0.05); } return g.snd?.pocket ? tx('Müziği kapat', 'Stop the music') : tx('Plak çal', 'Play a record'); } if (p.use === 'bed' && !this.guest(h)) { if (E()) this.sleep(); return tx('Uyu · Sabaha kadar dinlen', 'Sleep · Rest until morning'); } if (s) { if (E()) { const c = Math.cos(q.r), n = Math.sin(q.r); g.sit.down(h.k.w(q.x + s[0] * c + s[2] * n, 0, q.z - s[0] * n + s[2] * c), q.r, s[1]); } return tx('Otur', 'Sit down'); } }
    if (this.guest(h)) return null;
    if (E()) this.on.edit?.(); return tx('Evi düzenle', 'Arrange the home') + (g.life.boxes.length ? ' · ' + g.life.boxes.length + tx(' koli', g.life.boxes.length > 1 ? ' boxes' : ' box') : '');
  }
  private sleep() { const g = this.g; g.rooms.fade(() => { g.life.feed(-0.1, 1, 0.15); g.player.moves.refill(); g.night.street.setTime?.(8); g.quest.on.toast?.(tx('Günaydın. Saat 08.00, dinlendin.', 'Good morning. It is 08:00 and you are rested.')); }); }
  private offer(h: Home) {
    const g = this.g, n = g.night, money = g.wallet.balance, opt = (f: boolean): [string, () => void] => { const c = this.cost(h, f), t = f ? tx('Eşyalı al', 'Buy furnished') : tx('Boş al', 'Buy empty'); return [t + ' · €' + c + (money < c ? '  (' + tx('eksik', 'short of') + ' €' + (c - money) + ')' : ''), () => { if (money < c) return; if (this.buy(h, f)) { n.close(); g.quest.on.toast?.(tx('Ev senin. Hoş geldin!', 'The home is yours. Welcome!')); } }]; };
    n.talk(h.def.n[lang === 'tr' ? 0 : 1] + '   ·   €' + money, h.def.at[lang === 'tr' ? 0 : 1] + '. ' + tx('Boş alırsan içindeki eşyalar gider, eşyalı alırsan hepsi kalır ve yerlerini değiştirebilirsin.', 'Bought empty, the furniture goes; bought furnished, it all stays and you can move it about.'), [opt(false), opt(true), [tx('Gezmeye devam et', 'Keep looking around'), n.close]]);
  }
  /** each frame, inside */
  update(dt: number) {
    const g = this.g, h = this.cur; if (h) { const v = h.hold.children.find((c) => c.name === 'view'); v?.userData.load?.(); if (h.seen !== this.stamp(h)) this.refresh(h); const k = 1 - G.uNight.value; G.uInA.value.set(0.15 + 0.16 * k, 0.14 + 0.165 * k, 0.125 + 0.175 * k); if (g.tables.partner) g.people.serve(g.tables.partner, dt); else g.people.vacant(); }
    else if (this.inShop) { this.clerk ??= g.people.clerk(this.shop.w(4.6, 0, 4.75), 2); this.clerk.data.home = PI; g.people.serve(this.clerk, dt); }
  }
}
