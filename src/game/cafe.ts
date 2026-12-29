import * as THREE from 'three';
import type { Game } from './game';
import type { Puzzle } from './kit';
import { archMat, Geo } from '../world/geo';
import { soft } from './furniture';
import { lang, tx } from '../ui/text';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), ONE = V(1, 1, 1), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), PI = Math.PI;
const mug = (g: Geo, c: number, drink: number, r = 0.04, h = 0.075) => { g.use('plaster', c); g.cyl(0, 0.012, 0, r * 0.78, r, h, 22); g.cyl(0, 0, 0, r * 1.75, r * 1.85, 0.012, 26); g.tube([V(r * 0.85, 0.028, 0), V(r * 1.55, 0.036, 0), V(r * 1.55, 0.066, 0), V(r * 0.95, 0.074, 0)], 0.0055, 8); g.use('plaster', drink); g.cyl(0, h + 0.012, 0, r * 0.93, r * 0.93, 0.0015, 22); };
const plate = (g: Geo, r = 0.085) => { g.use('plaster', 0xf4f1e8); g.lathe([[0.0001, 0.004], [r * 0.7, 0.004], [r, 0.014], [r * 0.98, 0.008], [r * 0.66, 0], [0.0001, 0]], 30); };
export interface Order { id: string; n: [string, string]; d: [string, string]; price: number; food: number; rest: number; joy: number; /** held in the hand while enjoying it */ sip: boolean; build: (g: Geo) => void }
export const MENU: Order[] = [
  { id: 'coffee', n: ['Filtre kahve', 'Filter coffee'], d: ['Yanında küçük bir kurabiye', 'With a small biscuit'], price: 3, food: 0.06, rest: 0.22, joy: 0.05, sip: true, build: (g) => { mug(g, 0xf3efe6, 0x2a160b); g.use('plaster', 0xc58b4a); g.box(-0.05, 0.013, 0.035, 0.028, 0.008, 0.028, { bevel: 0.003 }); } },
  { id: 'koffie', n: ['Koffie verkeerd', 'Koffie verkeerd'], d: ['Yarısı süt, Hollanda usulü', 'Half milk, the Dutch way'], price: 4, food: 0.12, rest: 0.2, joy: 0.08, sip: true, build: (g) => mug(g, 0x3b6b72, 0xc79a6b, 0.049, 0.07) },
  { id: 'mint', n: ['Taze nane çayı', 'Fresh mint tea'], d: ['Balla', 'With honey'], price: 3, food: 0.05, rest: 0.16, joy: 0.1, sip: true, build: (g) => { mug(g, 0xe9eee2, 0x9aa64a); g.use('plaster', 0x3f7a35); for (let i = 0; i < 6; i++) g.sphere(Math.cos(i * 2.4) * 0.018, 0.092 + (i % 3) * 0.006, Math.sin(i * 2.4) * 0.018, 0.011, 8, { squash: 0.4 }); } },
  { id: 'pie', n: ['Elmalı turta', 'Dutch apple pie'], d: ['Tarçınlı, kremayla', 'Cinnamon and cream'], price: 5, food: 0.32, rest: 0.04, joy: 0.16, sip: false, build: (g) => { plate(g, 0.095); g.use('plaster', 0xb8793a); g.with(0.005, 0.01, -0.045, 0, () => g.slab([[0, 0], [0.045, 0.1], [-0.045, 0.1]], 0, 0.05)); g.use('plaster', 0xd89f55); g.with(0.005, 0.06, -0.045, 0, () => g.slab([[0, 0.004], [0.043, 0.097], [-0.043, 0.097]], 0, 0.008)); g.use('plaster', 0xfbf7ec); soft(g, -0.045, 0.01, 0.0, 0.034, 0.03, 0.034, 0.014); } },
  { id: 'tosti', n: ['Peynirli tosti', 'Cheese toastie'], d: ['Kızarmış ekmek, Gouda peyniri', 'Toast and Gouda cheese'], price: 6, food: 0.45, rest: 0.06, joy: 0.06, sip: false, build: (g) => { plate(g, 0.11); for (const s of [-1, 1]) g.with(s * 0.034, 0.01, 0, s * 0.12, () => { g.use('plaster', 0xc58a45); soft(g, 0, 0, 0, 0.055, 0.016, 0.11, 0.007, 0.002); g.use('plaster', 0xf0b640); g.box(0, 0.015, 0, 0.056, 0.006, 0.108); g.use('plaster', 0xb87a38); soft(g, 0, 0.02, 0, 0.055, 0.016, 0.11, 0.007, 0.002); }); } },
  { id: 'waffle', n: ['Sıcak stroopwafel', 'Warm stroopwafel'], d: ['Ortasında karamel', 'Caramel inside'], price: 2, food: 0.16, rest: 0, joy: 0.14, sip: false, build: (g) => { plate(g, 0.085); g.use('plaster', 0xbd7f3c); g.cyl(0, 0.008, 0, 0.055, 0.055, 0.006, 30); g.use('plaster', 0x7a3f16); g.cyl(0, 0.014, 0, 0.053, 0.053, 0.002, 30); g.use('plaster', 0xc98c46); g.cyl(0, 0.016, 0, 0.055, 0.055, 0.006, 30); for (let i = -3; i <= 3; i++) { const l = Math.sqrt(0.05 ** 2 - (i * 0.014) ** 2); g.use('plaster', 0xa86c30); g.box(i * 0.014, 0.0215, 0, 0.0025, 0.0015, l * 2); g.box(0, 0.0215, i * 0.014, l * 2, 0.0015, 0.0025); } } },
];
/** the tables in the coffee house and the bakery, in the room's own frame */
const TABLES = [0.35, 2.7], TX = -2.6, STOOL = 0.89, TOP = 0.811, SPOT: [number, number] = [-2.35, 1.53], WAY: [number, number][] = [[2.15, -2.75], [2.15, -0.75], [-0.6, 1.45], SPOT];

/** Sit at a table, pick something from the menu, and have it brought. */
export class Cafe {
  on: { menu?: () => void } = {}; private k: Puzzle | null = null; private side = 1; private z = 0.35; private order: Order | null = null; private state: 'free' | 'wait' | 'served' | 'enjoy' = 'free'; private t = 0; private item: THREE.Mesh | null = null; private tray: THREE.Mesh | null = null; private w: { q: ReturnType<Game['people']['guest']>; p: THREE.Vector3; h: number; i: number; back: boolean; wait: number } | null = null;
  constructor(private g: Game) {}
  private get here() { const S = this.g.rooms.shops, k = this.g.rooms.cur; return k && (k === S[4] || k === S[2]) ? k : null; }
  /** beside a stool */
  prompt(): string | null {
    const g = this.g, k = this.here; if (!k || g.sit.on) return null; const H = g.hpos; for (const z of TABLES) for (const s of [-1, 1]) { const p = k.w(TX + s * STOOL, 0, z); if (Math.hypot(H.x - p.x, H.z - p.z) > 0.95) continue; if (g.input.enabled && g.input.hit('KeyE')) this.down(k, z, s); return tx('Masaya otur', 'Sit at the table'); } return null;
  }
  private down(k: Puzzle, z: number, s: number) { const g = this.g; this.k = k; this.z = z; this.side = s; g.sit.down(k.w(TX + s * STOOL, 0, z), k.yaw - (s * PI) / 2, 0.53); if (!g.sit.on) return; g.sit.extra = () => this.act(); g.sit.onUp = () => this.up(); }
  private act() {
    const g = this.g, E = g.input.enabled && g.input.hit('KeyE'); if (this.state === 'free') { if (E) this.on.menu?.(); return tx('Menüye bak', 'Look at the menu'); }
    if (this.state === 'wait') return tx('Siparişin geliyor', 'Your order is on its way'); if (this.state === 'served') { if (E) { this.state = 'enjoy'; this.t = 0; } return tx('Tadını çıkar · ', 'Enjoy · ') + this.order!.n[lang === 'tr' ? 0 : 1]; } return tx('Afiyet olsun', 'Enjoy your meal');
  }
  take(o: Order) { const g = this.g; if (this.state !== 'free' || !g.sit.on || !this.k || !g.wallet.spend(o.price)) return false; this.order = o; this.state = 'wait'; this.w = { q: g.people.guest('lotte', 'idle'), p: this.k.w(WAY[0][0], 0, WAY[0][1]), h: this.k.yaw, i: 1, back: false, wait: 2.2 }; this.item = this.mesh(o.build); this.tray = this.mesh((q) => { q.use('metal', 0x8f9496); q.cyl(0, -0.012, 0, 0.17, 0.175, 0.01, 34); }); return true; }
  private mesh(f: (g: Geo) => void) { const g = new Geo(); g.solid = false; f(g); const m = new THREE.Mesh(Geo.mk(g.arch), archMat()); m.castShadow = true; m.matrixAutoUpdate = true; this.k!.group.add(m); return m; }
  private drop(m: THREE.Mesh | null) { if (m) { m.removeFromParent(); m.geometry.dispose(); } }
  private leave() { if (this.w) { const G = this.g.people.guests, i = G.indexOf(this.w.q); if (i >= 0) G.splice(i, 1); this.w = null; } this.drop(this.tray); this.tray = null; }
  /** on your feet again: what was not brought yet is paid back */
  private up() { if (this.state === 'wait' && this.order) this.g.wallet.earn(this.order.price); if (this.state !== 'free') { this.drop(this.item); this.item = null; } this.order = null; this.state = 'free'; if (!this.w?.back) this.leave(); }
  update(dt: number) {
    const g = this.g; if (this.k && g.rooms.cur !== this.k) { this.up(); this.leave(); this.k = null; return; } const k = this.k, w = this.w; if (!k) return;
    if (w) {
      if (w.wait > 0) w.wait -= dt; else { const to = k.w(WAY[w.i][0], 0, WAY[w.i][1]), dx = to.x - w.p.x, dz = to.z - w.p.z, d = Math.hypot(dx, dz), m = Math.min(d, 1.3 * dt); if (d > 0.03) { w.p.x += (dx / d) * m; w.p.z += (dz / d) * m; w.h += Math.atan2(Math.sin(Math.atan2(dx, dz) - w.h), Math.cos(Math.atan2(dx, dz) - w.h)) * (1 - Math.exp(-dt * 9)); w.q.clip = w.back ? 'walk' : 'walkPhone'; }
        else if (w.back) { if (--w.i < 0) { this.leave(); return; } } else if (w.i < WAY.length - 1) w.i++; else { const f = k.yaw + Math.atan2(TX - SPOT[0], this.z - SPOT[1]); w.h += Math.atan2(Math.sin(f - w.h), Math.cos(f - w.h)) * (1 - Math.exp(-dt * 7)); w.q.clip = 'idle'; this.t += dt; if (this.t > 0.7) { this.t = 0; w.back = true; w.i = WAY.length - 2; w.wait = 0.5; this.state = 'served'; this.drop(this.tray); this.tray = null; g.snd?.click(); } } }
      w.q.m.copy(M.compose(w.p, Q.setFromAxisAngle(UP, w.h), ONE)); const s = Math.sin(w.h), c = Math.cos(w.h), hold = V(w.p.x + s * 0.3 - c * 0.17, w.p.y + 1.16, w.p.z + c * 0.3 + s * 0.17); this.tray?.position.copy(hold); if (this.state === 'wait') { if (this.item) { this.item.position.copy(hold); this.item.visible = w.i > 0; } }
    }
    const rest = k.w(TX + this.side * 0.3, TOP, this.z + 0.24); if (this.state === 'served' && this.item) this.item.position.lerp(rest, 1 - Math.exp(-dt * 9));
    if (this.state === 'enjoy' && this.item && this.order) {
      this.t += dt; const u = this.t % 2.6, up = Math.max(0, Math.min(1, (u < 1.3 ? u - 0.25 : 2.2 - u) / 0.6)), e = up * up * (3 - 2 * up), S = g.hero.seat, yaw = g.player.yaw, fx = Math.sin(yaw), fz = Math.cos(yaw), P = g.hpos; const hand = V(-0.13 + 0.09 * e, TOP + 0.05 + 0.46 * e, 0.5 - 0.27 * e); if (S && u > 0.05) { S.hands[1].copy(hand); g.hero.root.updateMatrixWorld(); }
      if (this.order.sip) { const q = V(P.x + fx * (hand.z + 0.02) + fz * hand.x, P.y + hand.y - 0.05, P.z + fz * (hand.z + 0.02) - fx * hand.x); this.item.position.lerpVectors(rest, q, Math.min(1, e * 2.5)); } else this.item.scale.setScalar(Math.max(0.35, 1 - Math.floor(this.t / 2.6) * 0.22));
      if (this.t > 7.8) { const o = this.order; g.life.feed(o.food, o.rest, o.joy); g.snd?.found(); this.drop(this.item); this.item = null; this.order = null; this.state = 'free'; g.quest.on.toast?.(o.food > 0.25 ? tx('Karnın doydu, daha uzun süzülürsün.', 'Well fed: you glide for longer.') : o.rest > 0.1 ? tx('Kendine geldin, daha hızlı koşarsın.', 'Refreshed: you run faster.') : tx('Keyfin yerine geldi.', 'That lifted your mood.')); }
    }
  }
}
