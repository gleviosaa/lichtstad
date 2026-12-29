import * as THREE from 'three';
import type { Game } from './game';
import type { Walker } from './people';
import type { Thing } from './touch';
import { G } from '../render/globals';
import { ID } from '../world/heightfield';
import { FOOT } from '../world/roads';
import { clamp, damp } from '../core/noise';

const FIELD = new Set<number>([ID.grass, ID.meadow, ID.plaza, ID.tiles, ID.concrete, ID.sand, ID.klinker]), PAVED = new Set<number>([ID.plaza, ID.tiles, ID.klinker]);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
interface Mate { w: Walker; hx: number; hz: number; cool: number; hold: number; blocked: number }
/** Some friends with a ball on a lawn or a quiet square. They pass it round, run after it when it gets away, and play along with anybody who gives it back. */
export class Kickabout {
  mates: Mate[] = []; ball: Thing | null = null; /** passes between you and them since you joined */ passes = 0; x = 0; z = 0;
  private t = 4; private to = -2; /* who the pass is for: a mate, -1 you, -2 nobody */ private since = 0; private who = 0; private lost = 0; private wait = 0; private told = 0; private eye = new THREE.Vector3();
  constructor(private g: Game) {}
  private get open() { const h = this.g.atmo.hours; return h > 9.5 && h < 21.2 && G.uRain.value < 0.12; }
  /** a flat, open place that can be reached on foot and is nobody else's */
  private fits(x: number, z: number) {
    const g = this.g, P = g.people, y = g.hf.at(x, z), id = g.hf.id(x, z); if (!FIELD.has(id) || P.taboo(x, z, 7)) return false; if (PAVED.has(id) && Math.random() < 0.6) return false;
    for (const r of [2.5, 5, 7.5]) for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832, u = x + Math.cos(a) * r, v = z + Math.sin(a) * r; if (!FIELD.has(g.hf.id(u, v)) || Math.abs(g.hf.at(u, v) - y) > 0.45) return false; if (i % 2 === 0 && !P.free(u, v, 0.5)) return false; }
    return P.free(x, z, 0.5) && g.traffic.roads.near(x, z, 36, (e) => e.k === FOOT).length > 0;
  }
  /** begin here; also used by tests */
  start(x: number, z: number) {
    const g = this.g, n = 3 + Math.floor(Math.random() * 2.4), a0 = Math.random() * 6.28; this.stop(); this.x = x; this.z = z; this.ball = g.touch.ball(x + 0.5, z); this.passes = 0; this.to = -2; this.who = 0; this.lost = 0; this.told = 0;
    for (let i = 0; i < n; i++) { const a = a0 + (i / n) * 6.2832 + (Math.random() - 0.5) * 0.4, R = 4.2 + Math.random() * 1.6, hx = x + Math.cos(a) * R, hz = z + Math.sin(a) * R; const w = g.people.recruit(i === 0 ? 'child' : 'student', hx, hz, Math.atan2(x - hx, z - hz)); w.data.eye = this.eye; w.data.play = (q: Walker, dt: number) => this.move(q, dt); this.mates.push({ w, hx, hz, cool: 0, hold: 0, blocked: 0 }); }
  }
  stop() { for (const m of this.mates) { const D = m.w.data; delete D.play; delete D.eye; m.w.mode = 'idle'; D.home = m.w.h; D.stay = 0.5 + Math.random() * 5; } this.mates = []; if (this.ball) this.ball.temp = true; this.ball = null; this.t = 45; }
  update(dt: number) {
    const g = this.g, H = g.hpos; if (!g.people.ready || g.rooms.inside) return;
    if (!this.ball) { if ((this.t -= dt) > 0) return; this.t = 1.5; if (!this.open || g.player.driving) return; for (let i = 0; i < 6; i++) { const a = Math.random() * 6.2832, d = 26 + Math.random() * 52, x = H.x + Math.cos(a) * d, z = H.z + Math.sin(a) * d; if (this.fits(x, z) && !g.people.seen(x, z)) { this.start(x, z); break; } } return; }
    if (Math.hypot(H.x - this.x, H.z - this.z) > 135 || !this.open || this.mates.some((m) => !g.people.walk.includes(m.w))) { this.stop(); return; }
    const B = this.ball, P = g.player; this.eye.copy(B.p); this.since += dt; const me = Math.hypot(B.p.x - H.x, B.p.z - H.z), out = Math.hypot(B.p.x - this.x, B.p.z - this.z);
    /* yours as long as it stays at your feet */ const mine = me < 1.9 && !P.biking && !P.driving && B.mine > g.clock - 9; this.wait = mine ? this.wait + dt : 0;
    if (B.mine > this.told) { this.told = B.mine; this.to = -2; this.since = 0; for (const m of this.mates) m.hold = 0; }
    /* who goes for it */ const px = B.p.x + B.v.x * 0.4, pz = B.p.z + B.v.z * 0.4; let bd = 1e9, bi = this.who; this.mates.forEach((m, i) => { const d = Math.hypot(m.w.x - px, m.w.z - pz) - (i === this.who ? 1.5 : 0) + (m.cool > 0 ? 6 : 0) + m.blocked * 3; if (d < bd) { bd = d; bi = i; } }); if (this.to >= 0 && this.since < 2.6) bi = this.to; if (!this.mates[this.who] || this.mates[this.who].hold <= 0) this.who = bi;
    /* over the hedge and gone: somebody has another one */ const y = g.hf.at(B.p.x, B.p.z), id = g.hf.id(B.p.x, B.p.z); if (out > 34 || id === ID.water || id === ID.building || B.p.y > y + 2.2 || this.mates[this.who].blocked > 4) this.lost += dt; else if (out < 14) this.lost = 0; if (this.lost > 3 && (this.lost > 14 || !g.people.seen(B.p.x, B.p.z))) { const m = this.mates[0].w; g.touch.lay(B, m.x + Math.sin(m.h) * 0.5, m.z + Math.cos(m.h) * 0.5); this.lost = 0; this.to = -2; for (const q of this.mates) q.blocked = 0; }
    this.mates.forEach((m) => { m.cool -= dt; });
  }
  /** one of them, called from the crowd's own update */
  private move(w: Walker, dt: number) {
    const g = this.g, i = this.mates.findIndex((m) => m.w === w), m = this.mates[i], B = this.ball; if (!m || !B) return; const H = g.hpos, D = w.data, P = g.player; const dx = B.p.x - w.x, dz = B.p.z - w.z, d = Math.hypot(dx, dz), low = B.p.y - w.y < 0.9; const mine = this.wait > 0; let tx0 = m.hx, tz0 = m.hz, top = 2.2, face = Math.atan2(dx, dz);
    if (m.hold > 0) { /* at the feet, looking for somebody */ m.hold -= dt; const q = this.goal(i); face = Math.atan2(q.x - w.x, q.z - w.z); const f = 0.40; g.touch.lay(B, w.x + Math.sin(w.h) * f, w.z + Math.cos(w.h) * f, true); tx0 = w.x; tz0 = w.z; if (m.hold <= 0 || (m.hold < 0.25 && Math.abs(wrap(face - w.h)) < 0.2)) { m.hold = 0; this.pass(m, q); } }
    else if (i === this.who && !(mine && this.wait < 14)) { const k = clamp(d / 4.4, 0, 0.9); tx0 = B.p.x + B.v.x * k; tz0 = B.p.z + B.v.z * k; top = 4.4; if (d < 0.62 && low && m.cool <= 0) { const from = B.mine; if (from > this.g.clock - 7 && this.told === from && B.from && Math.hypot(B.from.x - w.x, B.from.z - w.z) > 2.5) { this.passes++; g.feats.add('pass'); this.cheer(w); B.from = null; } B.mine = -9; this.told = -9; if (Math.hypot(B.v.x, B.v.z) > 1.4) this.g.snd?.at('ball', B.p.x, B.p.y, B.p.z, 0.25); m.hold = 0.35 + Math.random() * 0.7; m.blocked = 0; this.to = -2; this.pick(i); } }
    else { /* find some room, a little towards the play */ const s = 0.16; tx0 = m.hx + clamp(B.p.x - this.x, -9, 9) * s; tz0 = m.hz + clamp(B.p.z - this.z, -9, 9) * s; }
    const ex = tx0 - w.x, ez = tz0 - w.z, e = Math.hypot(ex, ez), chase = top > 3; let vt = e < (chase ? 0.05 : w.v > 0.2 ? 0.25 : 0.9) ? 0 : Math.min(top, chase ? 1.2 + e * 1.6 : 0.5 + e * 0.8); if (vt > 0) face = Math.atan2(ex, ez);
    const dh = wrap(face - w.h); w.h += clamp(dh, -7 * dt, 7 * dt); if (Math.abs(dh) > 1.1) vt *= 0.25; const fx = Math.sin(w.h), fz = Math.cos(w.h);
    if ((w.chk -= dt) < 0) { w.chk = 0.16 + Math.random() * 0.06; const nx = w.x + fx * 0.8, nz = w.z + fz * 0.8, id = g.hf.id(nx, nz); D.shut = vt > 0 && (id === ID.water || id === ID.building || !g.people.free(nx, nz, 0.3) || (id === ID.asphalt && g.people.danger(nx, nz))); if (D.shut && chase) m.blocked += 0.18; else if (m.blocked > 0) m.blocked -= 0.05; }
    if (D.shut) vt = 0; w.v = damp(w.v, vt, vt > w.v ? 3.6 : 7, dt); if (w.v < 0.04) w.v = 0; let mx = fx * w.v * dt, mz = fz * w.v * dt;
    for (const o of [...this.mates.map((q) => q.w).filter((q) => q !== w), ...(P.driving ? [] : [H])]) { const ox = w.x - o.x, oz = w.z - o.z, l = Math.hypot(ox, oz); if (l < 0.62 && l > 1e-3) { mx += (ox / l) * (0.62 - l) * 4 * dt; mz += (oz / l) * (0.62 - l) * 4 * dt; } }
    w.x += mx; w.z += mz; w.y = damp(w.y, g.hf.at(w.x, w.z), 16, dt); D.sp = Math.min(6, w.v); D.talk = 0; if (D.glad > 0) D.glad -= dt;
    g.people.act(w, w.v > 1.9 ? 'jog' : w.v > 0.25 ? 'walk' : D.glad > 0 ? D.gl : this.wait > 7 && i === (this.who + 1) % this.mates.length ? 'wave' : 'idle', 0.22);
  }
  private goal(i: number): { x: number; z: number } { const t = this.to; if (t === -1) return this.g.hpos; const q = this.mates[t]; return q && t !== i ? q.w : this.mates[(i + 1) % this.mates.length].w; }
  /** you get it if you are near and have been playing, or just look interested */
  private pick(i: number) { const H = this.g.hpos, P = this.g.player, d = Math.hypot(H.x - this.x, H.z - this.z), on = !P.biking && !P.driving && P.grounded && Math.abs(H.y - this.g.hf.at(H.x, H.z)) < 0.6 && d < 13; if (on && Math.random() < (this.passes ? 0.62 : d < 8 ? 0.45 : 0.12)) { this.to = -1; return; } const n = this.mates.length; this.to = (i + 1 + Math.floor(Math.random() * (n - 1))) % n; }
  private pass(m: Mate, q: { x: number; z: number }) {
    const B = this.ball!, w = m.w, dx = q.x - B.p.x + (Math.random() - 0.5) * 0.9, dz = q.z - B.p.z + (Math.random() - 0.5) * 0.9, d = Math.hypot(dx, dz) || 1, soft = this.g.hf.id(B.p.x, B.p.z) === ID.grass || this.g.hf.id(B.p.x, B.p.z) === ID.meadow, lob = Math.random() < 0.3 && d > 5; const v = clamp((soft ? 3.6 : 2.6) + d * (soft ? 0.86 : 0.62), 3.4, 12) * (lob ? 0.8 : 1);
    this.g.touch.strike(B, (dx / d) * v, lob ? 2.6 + d * 0.12 : 0.5, (dz / d) * v); m.cool = 0.9; this.since = 0; w.ph = 0.2; this.g.snd?.at('ball', B.p.x, B.p.y, B.p.z, 0.55);
  }
  private cheer(w: Walker) { const n = this.passes; if (n === 1 || n === 5 || n % 10 === 0) { w.data.glad = 2.2; w.data.gl = n === 1 ? 'wave' : 'laugh'; const s: [string, string] = n === 1 ? ['Lekker! Güzel pas, sen de katıl.', 'Lekker! Nice pass, come and join in.'] : n === 5 ? ['Goeie bal! Beş pas oldu.', 'Goeie bal! That makes five passes.'] : [`Held! ${n} pas.`, `Held! ${n} passes.`]; this.g.quest.on.greet?.(s, null as any); } }
}
