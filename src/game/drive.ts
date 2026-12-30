import * as THREE from 'three';
import type { Game } from './game';
import type { NearCar, Rig } from '../world/rig';
import type { Source } from '../core/voices';
import { CARS } from '../world/cars';
import { EX, G, HX, HZ } from '../render/globals';
import { ID } from '../world/heightfield';
import { clamp, damp, lerp, sat, smooth } from '../core/noise';
import { tx } from '../ui/text';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), DOWN = V(0, -1, 0), G0 = 9.81;
/** top speed of each gear, m/s */
const GEARS = [0, 7.5, 14, 22, 31, 42, 58];
type State = 'out' | 'walk' | 'sit' | 'drive' | 'stop' | 'leave';

/**
 * Any car in the city: E gets in and out, W S A D drive, Space is the handbrake, F the horn, C the view.
 * Two axles with their own grip. The tyres let go when you ask too much of them, more so on wet asphalt and on grass.
 */
export class Drive {
  rig: Rig | null = null; state: State = 'out'; private t = 0; private from = V(); private fromYaw = 0;
  pos = V(); yaw = 0; /** world, m/s */ vx = 0; vz = 0; private vy = 0; private w = 0; steer = 0; private roll = [0, 0, 0, 0]; private air = 0; private gy = 0;
  /** along the car, m/s */ v = 0; /** 0..1 how much the tyres slide */ slip = 0; gear = 1; rpm = 0.2; load = 0; private shift = 0; hand = false; private n = V(0, 1, 0); private q = new THREE.Quaternion(); private pit = [0, 0]; private rol = [0, 0]; private hit = 0; private blinkT = 0; private blink: -1 | 0 | 1 = 0; private wetT = 0; private dry = V(); private dryYaw = 0; private wh = [0, 0, 0, 0]; view = 0; private msgT = 0; private odo = 0;
  readonly source: Source = { id: 'mine', kind: 'car', x: 0, y: 0, z: 0, k: 0 };
  on: { door?: (open: boolean) => void; crash?: (k: number) => void; horn?: (b: boolean) => void; toast?: (s: string) => void; start?: () => void; stop?: () => void } = {};
  constructor(private g: Game) {}
  private bang(k: number) { this.tHit = this.g.clock; this.on.crash?.(k); this.g.jobs.bump(k); this.g.stunts.bump(k); }
  /** bodywork and engine remember the knocks */
  private hurt(at: THREE.Vector3, push: THREE.Vector3, s: number) { const r = this.rig!, was = r.hp; r.dent(at, push, 0.05 + s * 0.30); r.hp = Math.max(0.04, was - Math.max(0, s - 0.12) * 0.55); if (was > 0.22 && r.hp <= 0.22) this.on.toast?.(tx('Motor son demlerinde. Başka bir araba bul.', 'The engine is giving up. Find another car.')); }
  private fume = 0;
  private tHit = -9; /** seconds since the last knock */ get sinceHit() { return this.g.clock - this.tHit; }
  /** speed over the ground, whichever way the nose points */ get pace() { return Math.hypot(this.vx, this.vz); }
  /** angle between the nose and the way the car really goes, rad */ get drift() { const s = this.pace; return s < 1 ? 0 : Math.atan2(this.vx * Math.cos(this.yaw) - this.vz * Math.sin(this.yaw), this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw)); }
  /** seconds with no wheel on the ground */ get flight() { return this.air; }
  get in() { return this.state !== 'out'; }
  /** -1 left, 1 right */ get signal() { return this.blink; }
  get driving() { return this.state === 'drive' || this.state === 'stop'; }
  get car() { return this.rig ? CARS[this.rig.car.kind] : null; }
  private traffic() { return this.g.traffic as any as { near(x: number, z: number, r: number): NearCar | null; take(c: NearCar): Rig | null; leave(r: Rig, x: number, y: number, z: number, yaw: number): void; player: { x: number; z: number; yaw: number; v: number; L: number; W: number } | null }; }

  /** the car one could get into from here, and what the prompt says */
  prompt(): string | null {
    const P = this.g.player, T = this.traffic(); if (this.in || typeof T.near !== 'function' || !P.grounded || P.swim || P.mover || this.g.rooms.inside) return null; const c = T.near(P.pos.x, P.pos.z, P.biking ? 0.9 : 1.15); if (!c || Math.abs(c.y - P.pos.y) > 1.2 || Math.abs(c.v) > 5) return null; this.cand = c; this.g.traffic.ahead(c.kind);
    return c.own !== undefined ? tx('Kendi arabana bin', 'Get into your car') : c.crew ? tx('Arabayı ödünç al', 'Borrow the car') : tx('Arabaya bin', 'Get in');
  }
  private cand: NearCar | null = null;
  enter() {
    const c = this.cand, P = this.g.player; if (!c || this.in) return false; const rig = this.traffic().take(c); if (!rig) return false; if (P.biking) P.mount(false); this.rig = rig; const K = rig.car; this.pos.set(K.x, K.y, K.z); this.yaw = K.yaw; this.vx = this.vz = this.vy = this.w = this.steer = 0; this.air = 0; this.gy = K.y; this.n.set(0, 1, 0); this.slip = 0; this.gear = 1; this.dry.copy(this.pos); this.dryYaw = this.yaw; this.wetT = 0; this.pit = [0, 0]; this.rol = [0, 0];
    this.state = 'walk'; this.t = 0; this.from.copy(P.pos); this.fromYaw = P.yaw; P.driving = true; P.vel.set(0, 0, 0); this.pose(0); if (c.crew) this.on.toast?.(tx('Sürücü anahtarı uzatıyor: “Tek parça geri getir!”', 'The driver hands you the keys: “Bring it back in one piece!”')); return true;
  }
  /** out, wherever that is: somebody else is moving the lamplighter */
  drop() { const r = this.rig; if (!r) return; this.state = 'out'; this.rig = null; this.g.player.driving = false; this.traffic().player = null; r.door.rotation.y = 0; r.lights(0, false, false, 0); this.traffic().leave(r, this.pos.x, this.pos.y, this.pos.z, this.yaw); this.g.hero.seat = null; this.g.rig.eye = null; this.g.pipe.rear.car = null; this.g.pipe.rear.car = null; this.on.stop?.(); this.on.horn?.(false); }
  /** at speed nobody waits for the car to stop: out of the door, over the shoulder, and the car goes on alone */
  private bail() {
    const g = this.g, P = g.player, r = this.rig!, sp = Math.hypot(this.vx, this.vz), dx = this.vx / sp, dz = this.vz / sp; for (const k of [1, -1]) {
      const p = this.side(k), cx = p.x - this.pos.x, cz = p.z - this.pos.z, q = V(p.x + Math.cos(this.yaw) * k * 0.45, p.y + 0.12, p.z - Math.sin(this.yaw) * k * 0.45); void cx; void cz; if (g.ph.overlaps(q, 0.3, 1.0) || g.ph.overlaps(V(q.x + dx * 1.5, q.y + 0.1, q.z + dz * 1.5), 0.3, 1.0)) continue;
      this.state = 'out'; this.rig = null; P.driving = false; r.door.rotation.y = k > 0 ? -0.7 : 0; r.lights(0, false, false, 0); g.traffic.release(r, this.pos.x, this.pos.y, this.pos.z, this.yaw, this.vx, this.vz, this.w); g.hero.seat = null; g.rig.eye = null; g.pipe.rear.car = null; this.on.stop?.(); this.on.horn?.(false); this.horn = false; this.on.door?.(true); g.rig.dist = 5; if (sp > 13.9) g.feats.add('bail'); P.dive(q, dx + Math.cos(this.yaw) * k * 0.35, dz - Math.sin(this.yaw) * k * 0.35); g.rig.shake = 0.6; for (let i = 0; i < 12; i++) g.fx.add({ x: q.x, y: q.y + 0.1, z: q.z, vx: dx * 3 + (Math.random() - 0.5) * 2, vy: 0.4 + Math.random(), vz: dz * 3 + (Math.random() - 0.5) * 2, life: 0.9, s0: 0.15, s1: 0.8, col: 0xa9a295, i: 1, fade: 0.3, drag: 1.6, turb: 0.5, kind: 2 }); return true; }
    return false;
  }
  private side(k: number) { const r = this.rig!; const f = r.foot, x = f.x * k, z = f.z, s = Math.sin(this.yaw), c = Math.cos(this.yaw); const p = V(this.pos.x + c * x + s * z, 0, this.pos.z - s * x + c * z); p.y = this.under(p.x, p.z, this.pos.y + 1); return p; }
  private under(x: number, z: number, y: number) { const hf = this.g.hf.ground(x, z, y); let top = y, edge = NaN; for (let k = 0; k < 5; k++) { const h = this.g.ph.raycast(V(x, top, z), DOWN, 3 - (y - top), { movers: false, terrain: false }); if (!h) break; const p = h.point.y; if (edge === edge && p < edge - 0.4) break; if (h.normal.y > 0.6) return Math.max(hf, p); if (edge !== edge) edge = p; top = p - 0.002; /* the edge of a strip on a bridge: the road lies right below it */ if (y - top > 2.9) break; } return edge - hf > 1.5 ? edge : hf; }
  private horn = false;

  update(dt: number) {
    const g = this.g, P = g.player, inp = g.input; if (!this.in) return; const r = this.rig!; this.t += dt; if (this.msgT > 0) this.msgT -= dt; const u = this.t;
    if (this.state === 'walk') { // to the door, which opens on the way
      const p = this.side(1), D = clamp(this.from.distanceTo(p) / 4.2, 0.25, 1.1), k = smooth(0, D, u); if (this.from.distanceTo(p) > 0.5 && u < D * 0.9) { P.yaw = Math.atan2(p.x - this.from.x, p.z - this.from.z); P.vel.set((p.x - this.from.x) / D, 0, (p.z - this.from.z) / D); } else { P.vel.set(0, 0, 0); P.yaw = this.near(P.yaw, this.yaw - Math.PI / 2, dt * 12); }
      P.pos.lerpVectors(this.from, p, k); P.anim = 'ground'; P.grounded = true; const o = smooth(D * 0.55, D * 0.55 + 0.45, u); if (o > 0 && r.door.rotation.y === 0) this.on.door?.(true); r.door.rotation.y = -1.12 * o; if (u > Math.max(D, D * 0.55 + 0.4)) { this.state = 'sit'; this.t = 0; this.from.copy(P.pos); this.fromYaw = P.yaw; P.vel.set(0, 0, 0); }
    } else if (this.state === 'sit') { const k = smooth(0, 0.5, u); this.body(k, dt); const o = 1 - smooth(0.42, 0.72, u); if (o === 0 && r.door.rotation.y !== 0) this.on.door?.(false); r.door.rotation.y = -1.12 * o; if (u > 0.78) { this.state = 'drive'; r.door.rotation.y = 0; this.on.start?.(); g.rig.dist = Math.max(4, Math.min(8, g.rig.dist)); } }
    else if (this.driving) {
      if (inp.enabled && inp.hit('KeyE') && this.state === 'drive') { if (Math.hypot(this.vx, this.vz) > 7 && this.air < 0.1 && this.bail()) return; this.state = 'stop'; this.t = 0; } if (inp.enabled && inp.hit('KeyC')) { this.view = (this.view + 1) % 3; g.rig.jumped = true; } const hn = inp.down('KeyF'); if (hn !== this.horn) { this.horn = hn; this.on.horn?.(hn); }
      const a = inp.axis(), stop = this.state === 'stop', V0 = inp.virtual; let thr = stop ? 0 : Math.max(0, a.y), brk = stop ? 1 : Math.max(0, -a.y); const pad = inp.pad; if (pad && !stop) { thr = Math.max(thr * (Math.abs(pad.axes[1]) > 0.18 ? 0 : 1), pad.buttons[7]?.value ?? 0); brk = Math.max(brk * (Math.abs(pad.axes[1]) > 0.18 ? 0 : 1), pad.buttons[6]?.value ?? 0); }
      this.hand = !stop && (V0 ? V0.jump : inp.jumpHeld()); const n = Math.max(1, Math.ceil(Math.min(dt, 0.05) / (1 / 100))), h = Math.min(dt, 0.05) / n; for (let i = 0; i < n; i++) this.fixed(h, thr, brk, -a.x, this.hand); this.wade(dt); this.people(dt); this.show(dt, thr, brk, -a.x); this.body(1, dt);
      if (this.state === 'stop' && Math.abs(this.v) < 0.6 && u > 0.1) { this.state = 'leave'; this.t = 0; this.vx = this.vz = this.w = 0; this.on.horn?.(false); this.horn = false; this.on.stop?.(); g.rig.eye = null; g.pipe.rear.car = null; const p = this.free(); this.from.copy(p); }
    } else if (this.state === 'leave') { const o = smooth(0, 0.35, u) * (1 - smooth(0.85, 1.15, u)); if (o > 0 && r.door.rotation.y === 0 && u < 0.4) this.on.door?.(true); r.door.rotation.y = -1.12 * o; const k = 1 - smooth(0.3, 0.8, u); this.pose(0); this.body(k, dt, this.from); if (u > 1.15) { this.on.door?.(false); const p = this.from.clone(), y = P.yaw; this.drop(); P.teleport(p.setY(p.y + 0.03), y); P.grounded = true; return; } }
    P.prev.copy(P.pos); this.traffic().player = this.in ? { x: this.pos.x, z: this.pos.z, yaw: this.yaw, v: this.v, L: r.car.L, W: r.car.W } : null;
    const S = this.source; S.kind = this.car?.voice ?? 'car'; S.x = this.pos.x; S.y = this.pos.y + 0.6; S.z = this.pos.z; S.vx = this.vx; S.vz = this.vz; S.k = this.load;
  }
  private near(a: number, b: number, m: number) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + clamp(d, -m, m); }
  /** a place beside the car where one can stand: the driver's side, the other side, behind */
  private free() { const ph = this.g.ph; const s = Math.sin(this.yaw), c = Math.cos(this.yaw), L = this.rig!.car.L; const at = [this.side(1), this.side(-1), V(this.pos.x - s * (L / 2 + 0.9), this.pos.y, this.pos.z - c * (L / 2 + 0.9)), V(this.pos.x + s * (L / 2 + 0.9), this.pos.y, this.pos.z + c * (L / 2 + 0.9))]; for (const p of at) { const q = p.clone(); q.y += 0.12; if (!ph.overlaps(q, 0.29, 1.7)) return p; } return at[0].setY(this.pos.y + 1.9); }

  // ---- how it drives ------------------------------------------------------
  private grip() { const hf = this.g.hf, id = hf.id(this.pos.x, this.pos.z); const soft = id === ID.grass || id === ID.meadow || id === ID.shrub || id === ID.forest || id === ID.flower || id === ID.crop || id === ID.heath, loose = id === ID.gravel || id === ID.dirt || id === ID.sand || id === ID.rail; return { mu: (soft ? 0.62 : loose ? 0.72 : 1.08) * (1 - (soft ? 0.25 : 0.2) * G.uWet.value), drag: soft ? 1.5 : loose ? 0.8 : 0, soft, loose }; }
  private fixed(h: number, thr: number, brk: number, st: number, hand: boolean) {
    const r = this.rig!, K = this.car!, C = r.car; const heavy = !!K.blank, fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), lx = fz, lz = -fx; let vf = this.vx * fx + this.vz * fz, vl = this.vx * lx + this.vz * lz; const sp = Math.abs(vf), S = this.grip(); const air = this.air > 0.08;
    // the wheel turns quickly when slow, calmly when fast; letting go straightens it
    // while the tail is out the front wheels may turn much further: that is what catches a slide
    const be = sp > 3 ? Math.atan2(vl, sp) : 0, bq = Math.abs(be); const mx = Math.min(0.62, lerp(0.62, 0.075, Math.pow(sat(sp / 40), 0.55)) * (hand ? 1.35 : 1) + Math.max(0, bq - 0.05) * 0.9); const want = clamp(clamp(st, -1, 1) * mx + (hand || sp < 5 ? 0 : clamp(be * 0.9 * (1 - 0.75 * Math.min(1, Math.abs(st))), -0.5, 0.5)) /* castors: hands off, the wheels follow the road */, -0.62, 0.62); const rate = (Math.abs(want) < Math.abs(this.steer) || want * this.steer < 0 ? 3.6 : 2.3) * (heavy ? 0.8 : 1); this.steer += clamp(want - this.steer, -rate * h * (0.35 + mx), rate * h * (0.35 + mx));
    // engine, brakes, resistance
    const top = (heavy ? 39 : K.ev ? 46 : 52) * Math.min(1.2, Math.sqrt(K.pow ?? 1)), hp = r.hp, sick = hp > 0.45 ? 1 : hp > 0.22 ? 0.82 : 0.5 + 0.18 * Math.sin(this.odo * 0.9) * Math.sin(this.odo * 2.3), pull = (heavy ? 4.3 : K.ev ? 7.2 : 5.9) * (K.pow ?? 1) * sick; let ax = 0; const rev = brk > 0.05 && vf < 0.6; let slide = false;
    if (!air) { if (thr > 0 && vf > -0.6) ax += thr * pull * (1 - Math.pow(sat(vf / top), 1.7)) * (0.55 + 0.45 * smooth(0, 3, sp)); else if (thr > 0) ax += thr * 9; if (brk > 0) { if (rev) ax -= this.state === 'stop' ? 0 : brk * 3.6 * (1 - sat(-vf / 9.5)); else ax -= brk * Math.min(10.2, S.mu * 9.4); } ax -= Math.sign(vf) * Math.min(sp / h, 0.22 + S.drag + (thr || brk ? 0 : 0.55) + sp * sp * 0.0011 + sp * 0.012); if (hand && sp > 0.2) { ax -= Math.sign(vf) * Math.min(sp / h, (sp > 6 ? lerp(5.2, 2.6, sat(Math.abs(st))) : 5.2) * S.mu); slide = sp > 2; } ax += G0 * (this.n.x * fx + this.n.z * fz); if (sp < 0.25 && !thr && !(brk && rev && this.state !== 'stop')) { vf *= Math.exp(-14 * h); ax *= 0.05; } }
    // two axles
    const a = C.wheelbase / 2, cap = S.mu * G0; let ay = 0, aw = 0; const kin = 1 - smooth(2, 6, sp);
    if (!air) { const s = Math.sign(vf) || 1, d = Math.max(sp, 1.5); const f0 = Math.atan2(vl + this.w * a, d) - this.steer * s, r0 = Math.atan2(vl - this.w * a, d); const stiff = 78, tyre = (al: number, lim: number) => { const x = (stiff * al) / lim; return -lim * (Math.abs(x) < 1.6 ? Math.sin(x * 0.95) : Math.sign(x) * lerp(1, 0.84, sat((Math.abs(x) - 1.6) / 4))); }; const used = Math.min(0.55, (Math.abs(ax) / cap) * 0.4); const F = tyre(f0, cap * (1 - used * 0.35)), Rr = tyre(r0, cap * (hand ? 0.26 : (1.06 - used * (heavy ? 0.1 : 0.22)) * (1 - 0.42 * thr * (0.35 + 0.65 * Math.abs(st)) * smooth(0.16, 0.34, bq)))); ay = (F * Math.cos(this.steer) + Rr) / 2; aw = ((F * Math.cos(this.steer) - Rr) / 2 / a) * (heavy ? 0.72 : 0.86) - this.w * (0.6 + (this.w * be < 0 ? 5.5 * smooth(0.42, 0.95, bq) : 0)); this.slip = damp(this.slip, Math.max(sat((Math.abs(r0) - 0.10) / 0.22), sat((Math.abs(f0) - 0.13) / 0.25), slide ? 0.6 : 0, brk > 0.9 && !rev && sp > 8 ? 0.22 : 0) * smooth(2, 7, sp), 14, h); } else this.slip = 0;
    vf += ax * h; vl += ay * h; this.w += aw * h; if (!air) { const w1 = (vf * Math.tan(this.steer)) / C.wheelbase; this.w = lerp(this.w, w1, kin * (1 - Math.exp(-22 * h))); vl = lerp(vl, 0, kin * (1 - Math.exp(-18 * h))); } this.w = clamp(this.w, -3.2, 3.2);
    this.yaw += this.w * h; this.vx = fx * vf + lx * vl; this.vz = fz * vf + lz * vl; this.v = vf;
    // springs of the body: nose dives, body leans
    const sp2 = (q: number[], t: number, k: number, c: number) => { q[1] += ((t - q[0]) * k - q[1] * c) * h; q[0] += q[1] * h; }; sp2(this.pit, clamp(-ax * 0.0052, -0.05, 0.06), 120, 13); sp2(this.rol, clamp(ay * 0.0062, -0.075, 0.075) * (heavy ? 1.3 : 1), 110, 12);
    this.load = damp(this.load, thr > 0 ? 0.35 + 0.65 * thr : rev && brk ? 0.5 : 0.05, 9, h);
    this.pos.x += this.vx * h; this.pos.z += this.vz * h; this.solid(h, thr > 0.2 || brk > 0.2); this.shoulder(h); this.ground(h); const L = 14; this.pos.x = clamp(this.pos.x, L - HX, EX - L); this.pos.z = clamp(this.pos.z, L - HZ, HZ - L); this.odo += Math.abs(vf) * h; for (let i = 0; i < 4; i++) this.roll[i] += (hand && i > 1 ? 0 : vf / C.wheelR) * h;
    // gears
    const vv = Math.abs(vf); this.shift -= h; if (K.ev) { this.gear = 1; this.rpm = damp(this.rpm, sat(vv / 46), 12, h); } else { if (this.shift < 0) { if (this.gear < 6 && vv > GEARS[this.gear] * (0.62 + 0.36 * this.load)) { this.gear++; this.shift = 0.28; } else if (this.gear > 1 && vv < GEARS[this.gear - 1] * (0.48 + 0.2 * this.load)) { this.gear--; this.shift = 0.2; } } const t = vv < 1.2 && this.load < 0.2 ? 0.14 : clamp(0.2 + 0.78 * (vv / GEARS[this.gear]), 0.2, 1) + (vv < 4 ? 0.2 * this.load : 0); this.rpm = damp(this.rpm, this.shift > 0.12 ? t * 0.8 : t, 9, h); }
  }
  /** walls, trees, posts, other cars: three round bumpers along the body */
  private solid(_h: number, push = false) { let touch = false;
    const C = this.rig!.car, R = C.W / 2, d = C.L / 2 - R, ph = this.g.ph, fx = Math.sin(this.yaw), fz = Math.cos(this.yaw); const sp = Math.hypot(this.vx, this.vz);
    for (const k of sp > 0.4 || Math.abs(this.w) > 0.05 ? (this.v >= 0 ? [d, 0, -d] : [-d, 0, d]) : [d, -d]) {
      const q = V(this.pos.x + fx * k, this.pos.y + 0.34, this.pos.z + fz * k), x0 = q.x, z0 = q.z; let cs = ph.resolve(q, R, R * 2 + 0.12); if (cs.some((c) => c.soft)) { /* through the hedge, once there is some push behind it */ touch = true; if (sp > 1.4 || this.lean > 0.3) { for (const s of cs.filter((c) => c.soft).map((c) => c.soft!)) this.tear(s.x, s.y, s.z); q.set(x0, this.pos.y + 0.34, z0); cs = ph.resolve(q, R, R * 2 + 0.12); } } const pole = cs.find((c) => c.post?.pole)?.post; if (pole && this.g.poles.knock(pole, this.vx, this.vz)) { /* a pole bends before the car does */ const s = sat(sp / 26); this.vx *= pole.h > 1 ? 0.86 : 0.95; this.vz *= pole.h > 1 ? 0.86 : 0.95; if (this.hit <= 0) { this.hit = 0.2; this.bang(0.12 + s * 0.5); this.hurt(V(pole.x, this.pos.y + 0.5, pole.z), V(-Math.sign(this.vx) * Math.abs(this.vx / sp), 0, -this.vz / sp), 0.1 + s * 0.5); this.g.rig.shake = Math.max(this.g.rig.shake, 0.4 + s); this.g.fx.burst(pole.x, this.pos.y + 0.5, pole.z, 14, 0xffc27a, 4); } continue; } let nx = q.x - x0, nz = q.z - z0; const m = Math.hypot(nx, nz); if (m < 0.002) continue; if (!cs.some((c) => c.n.y < 0.6)) continue; if (m > 0.9) { nx *= 0.9 / m; nz *= 0.9 / m; } this.pos.x += nx; this.pos.z += nz; const l = Math.hypot(nx, nz); nx /= l; nz /= l;
      const wx = this.vx + this.w * k * fz, wz = this.vz - this.w * k * fx, vn = wx * nx + wz * nz; if (vn < 0) { if (push) touch = true; if (vn < -0.9 || this.lean > 0.22) { const c = this.g.traffic.near(q.x - nx * (R + 0.25), q.z - nz * (R + 0.25), 0.3); if (c && c.parked) { if (this.g.traffic.shove(c)) { this.pos.x -= nx * 0.02; continue; } } } const e = 0.18, arm = k * (fz * nx - fx * nz), I = (C.L * C.L + C.W * C.W) / 12, j = (-(1 + e) * vn) / (1 + (arm * arm) / I); this.vx += nx * j; this.vz += nz * j; this.w += (arm * j) / I; const tx0 = -nz, tz0 = nx, vt = this.vx * tx0 + this.vz * tz0; this.vx -= tx0 * vt * Math.min(0.2, j * 0.03); this.vz -= tz0 * vt * Math.min(0.2, j * 0.03); if (-vn > 1.2 && this.hit <= 0) { const s = sat(-vn / 16); this.hit = 0.25; this.bang(s); if (s > 0.1) this.hurt(V(q.x - nx * R, this.pos.y + 0.34 + Math.min(0.35, C.L * 0.05), q.z - nz * R), V(nx, 0, nz), s); this.g.rig.shake = Math.max(this.g.rig.shake, 0.3 + s * 1.6); this.pit[1] += -vn * 0.06 * Math.sign(k || 1); const c = V(q.x - nx * R, this.pos.y + 0.6, q.z - nz * R); this.g.fx.burst(c.x, c.y, c.z, Math.round(6 + 26 * s), 0xffc27a, 2 + 4 * s); if (this.rig) this.rig.dirt = Math.min(1, this.rig.dirt + 0.05 * s); } }
    }
    this.lean = push && touch ? this.lean + _h : 0; this.hit -= _h; this.v = this.vx * fx + this.vz * fz;
  }
  /** seconds spent pushing against something that may give way */ private lean = 0; private torn = 0;
  /** a hole in a hedge: leaves fly, the car loses some speed */
  private tear(x: number, y: number, z: number) {
    const g = this.g, sp = Math.hypot(this.vx, this.vz), k = sp > 0.1 ? Math.max(0.8, 1 - 0.9 / Math.max(1, sp)) : 1; if (g.ph.gaps.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 0.36)) return; g.ph.gap(x, z, 1.15); g.police.offence(0.5); this.vx *= k; this.vz *= k; if (g.clock - this.torn > 0.25) { this.torn = g.clock; this.on.crash?.(0.12); g.rig.shake = Math.max(g.rig.shake, 0.35); }
    for (let i = 0; i < 26; i++) { const u = Math.random() - 0.5, v = Math.random() - 0.5; g.fx.add({ x: x + u * 1.5, y: Math.max(y, this.pos.y + 0.2) + Math.random() * 0.9, z: z + v * 1.5, vx: this.vx * 0.45 + u * 3, vy: 1.4 + Math.random() * 2.4, vz: this.vz * 0.45 + v * 3, life: 1.1 + Math.random() * 0.9, s0: 0.05, s1: 0.04, col: Math.random() < 0.5 ? 0x4c6b22 : 0x35501a, i: 1, fade: 0.9, grav: 4.2, drag: 1.2, turb: 1.4, kind: 2 }); }
  }
  /** cars that gave way: weight against weight */
  private shoulder(h: number) {
    const T = this.g.traffic; if (!T.loose.length) return; const C = this.rig!.car, K = this.car!, ma = K.blank ? 1.7 : 1, R = C.W / 2, d = C.L / 2 - R, fx = Math.sin(this.yaw), fz = Math.cos(this.yaw); void h;
    for (const b of T.loose) { if (Math.abs(b.x - this.pos.x) + Math.abs(b.z - this.pos.z) > 12) continue; const r2 = b.c.W / 2, d2 = b.c.L / 2 - r2, bx = Math.sin(b.yaw), bz = Math.cos(b.yaw), mb = CARS[b.c.kind].blank ? 1.7 : 1;
      for (const k of [d, d / 3, -d / 3, -d]) for (const k2 of [d2, d2 / 3, -d2 / 3, -d2]) { let nx = b.x + bx * k2 - this.pos.x - fx * k, nz = b.z + bz * k2 - this.pos.z - fz * k; const l = Math.hypot(nx, nz), o = R + r2 - l; if (o <= 0 || l < 1e-3) continue; nx /= l; nz /= l; const s = Math.min(o, 0.25); b.x += nx * s * 0.75; b.z += nz * s * 0.75; this.pos.x -= nx * s * 0.25; this.pos.z -= nz * s * 0.25; b.still = 0;
        const rx = bx * k2 - nx * r2, rz = bz * k2 - nz * r2, vn = (this.vx + this.w * k * fz - b.vx - b.w * rz) * nx + (this.vz - this.w * k * fx - b.vz + b.w * rx) * nz; if (vn <= 0) continue; const j = (1.12 * vn) / (1 / ma + 1 / mb); this.vx -= (nx * j) / ma; this.vz -= (nz * j) / ma; b.vx += (nx * j) / mb; b.vz += (nz * j) / mb; const I2 = (b.c.L ** 2 + b.c.W ** 2) / 12; b.w = clamp(b.w + (((nx * rz - nz * rx) * j) / mb / I2) * 0.8, -2.6, 2.6); const arm = k * (fz * nx - fx * nz); this.w -= ((arm * j) / ma / ((C.L ** 2 + C.W ** 2) / 12)) * 0.5;
        if (vn > 1.2 && this.hit <= 0) { const s2 = sat(vn / 18); this.hit = 0.25; this.bang(s2); const at = V(b.x + rx, this.pos.y + 0.5, b.z + rz); if (s2 > 0.1) { this.hurt(at, V(-nx, 0, -nz), s2 * 0.8); b.rig.dent(at, V(nx, 0, nz), 0.05 + s2 * 0.26); } this.g.rig.shake = Math.max(this.g.rig.shake, 0.3 + s2 * 1.5); this.g.fx.burst(at.x, at.y, at.z, Math.round(6 + 22 * s2), 0xffc27a, 2 + 4 * s2); } } }
    this.v = this.vx * fx + this.vz * fz;
  }
  /** four wheels feel for the road */
  private ground(h: number) {
    const C = this.rig!.car, a = C.wheelbase / 2, b = C.track / 2, fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), y = this.pos.y + 0.75; const at = (x: number, z: number) => this.under(this.pos.x + fz * x + fx * z, this.pos.z - fx * x + fz * z, y); const H = [at(b, a), at(-b, a), at(b, -a), at(-b, -a)]; const lo = Math.max(...H) - 0.9; for (let i = 0; i < 4; i++) if (H[i] < lo) H[i] = lo; this.wh = H;
    const m = (H[0] + H[1] + H[2] + H[3]) / 4, up = (H[0] + H[1] - H[2] - H[3]) / 2 / C.wheelbase, si = (H[0] + H[2] - H[1] - H[3]) / 2 / C.track; const y0 = this.gy; if (this.air > 0.08) this.gy = m; else this.gy = damp(this.gy, m, 22, h); const rate = clamp((this.gy - y0) / h, -12, 9);
    if (this.pos.y > this.gy + 0.10 || this.vy > rate + 2.2) { this.vy -= G0 * 1.25 * h; this.pos.y += this.vy * h; this.air += h; if (this.pos.y <= this.gy) this.land(rate); } else { this.vy = rate; this.pos.y = this.gy; this.air = 0; }
    if (this.air < 0.1) { const k = 1 - Math.exp(-13 * h), nx = -up * fx - si * fz, nz = -up * fz + si * fx; this.n.lerp(V(nx, 1, nz).normalize(), k).normalize(); }
  }
  private land(rate: number) { const f = rate - this.vy; this.pos.y = this.gy; this.vy = rate; if (this.air > 0.25 && f > 2.5) { this.bang(Math.min(0.35, f * 0.03)); this.g.rig.shake = Math.max(this.g.rig.shake, f * 0.09); } this.air = 0; }
  /** canals are deep and cars do not swim: it is pulled out where it was last dry */
  private wade(dt: number) { const g = this.g, wy = g.hf.water(this.pos.x, this.pos.z), d = wy - this.pos.y; if (d < 0.35) { if (d < 0.05 && this.air < 0.05 && Math.abs(this.v) > 1) { if (this.dry.distanceToSquared(this.pos) > 36) { this.dry.copy(this.pos); this.dryYaw = this.yaw; } } this.wetT = 0; return; } const k = Math.exp(-dt * 2.6); this.vx *= k; this.vz *= k; if (this.wetT === 0) { g.snd?.splash?.(); for (let i = 0; i < 26; i++) g.fx.add({ x: this.pos.x + (Math.random() - 0.5) * 2, y: wy, z: this.pos.z + (Math.random() - 0.5) * 3, vx: (Math.random() - 0.5) * 4, vy: 2 + Math.random() * 3, vz: (Math.random() - 0.5) * 4, life: 0.8, s0: 0.12, s1: 0.05, col: 0xcfe2ea, i: 1, fade: 0.5, grav: 6, kind: 2 }); } this.wetT += dt; if (this.wetT > 1.7 && !g.rooms.busy) { this.wetT = -9; g.rooms.fade(() => { this.pos.copy(this.dry); this.yaw = this.dryYaw; this.gy = this.pos.y; this.vx = this.vz = this.vy = this.w = 0; this.n.set(0, 1, 0); this.wetT = 0; g.rig.snap(); this.on.toast?.(tx('Bir çekici arabayı kıyıya aldı. Yüzmüyor bu.', 'A tow truck put the car back on the bank. It does not swim.')); }); } }
  /** nobody is ever run over: people see it coming and get out of the way */
  private pT = 0;
  private people(dt: number) { const P = this.g.people as any, sp = Math.abs(this.v); this.pT -= dt; const s = this.v < 0 ? this.yaw + Math.PI : this.yaw; if (sp > 1 && this.pT < 0) { this.pT = 0.2; P.bell?.(this.pos.x, this.pos.z, s); } if (P.shove) P.shove(this.pos.x, this.pos.z, this.yaw, this.rig!.car.L / 2 + 0.35 + Math.max(0, this.v) * 0.12, this.rig!.car.W / 2 + 0.35, dt); }

  // ---- what one sees ------------------------------------------------------
  private pose(dt: number) {
    const r = this.rig!, C = r.car, root = r.root; root.position.copy(this.pos); const yq = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), this.yaw), up = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), this.n); this.q.copy(up).multiply(yq); root.quaternion.copy(this.q);
    r.body.rotation.x = this.pit[0]; r.body.rotation.z = this.rol[0]; const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), a = C.wheelbase / 2, b = C.track / 2;
    r.wheels.forEach((w, i) => { const x = i % 2 ? -b : b, z = i < 2 ? a : -a, plane = this.pos.y - ((this.n.x * (fz * x + fx * z) + this.n.z * (-fx * x + fz * z)) / this.n.y); const tr = this.air > 0.05 ? -0.07 : clamp((this.wh[i] || this.pos.y) - plane, -0.08, 0.07); w.position.y = dt ? damp(w.position.y, C.wheelR + tr, 30, dt) : C.wheelR + tr; w.rotation.order = 'YXZ'; w.rotation.y = i < 2 ? this.steer : 0; w.rotation.x = this.roll[i]; }); r.steer.rotation.z = this.steer * 5.2; root.updateMatrixWorld(true);
  }
  private smokeT = 0;
  private show(dt: number, thr: number, brk: number, st: number) {
    this.pose(dt); const r = this.rig!, g = this.g, sp = Math.abs(this.v), night = G.uNight.value; void thr; const dark = night > 0.3 || G.uRain.value > 0.3 || g.hf.at(this.pos.x, this.pos.z) - this.pos.y > 2; if (Math.abs(st) > 0.5 && sp > 1.5 && sp < 13) { this.blinkT += dt; if (this.blinkT > 0.35) this.blink = st > 0 ? -1 : 1; } else { this.blinkT = Math.max(0, this.blinkT - dt * 0.8); if (this.blinkT === 0) this.blink = 0; }
    r.lights(dark ? (sp > 22 ? 2 : 1) : 0, brk > 0.05 && this.v > 0.4 || this.state === 'stop' || this.hand, this.v < -0.3, this.blink);
    // smoke from sliding tyres, dust and earth beside the road, spray in the wet
    const S = this.grip(), wet = G.uWet.value * (S.soft ? 0 : 1); const amt = this.air > 0.05 ? 0 : S.soft || S.loose ? smooth(3, 16, sp) * 0.7 + this.slip : wet > 0.35 ? smooth(6, 22, sp) * wet : this.slip > 0.35 ? this.slip : 0; this.smokeT += dt * amt * 46; const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), C = r.car;
    { const M = g.skids, rub = this.air > 0.05 || wet > 0.35 ? 0 : S.soft ? smooth(4, 14, sp) * 0.16 + this.slip * 0.22 : S.loose ? this.slip * 0.3 : smooth(0.3, 0.8, this.slip) * 0.66; for (const i of [0, 1]) { const x = ((i ? 1 : -1) * C.track) / 2, z = -C.wheelbase / 2, px = this.pos.x + fz * x + fx * z, pz = this.pos.z - fx * x + fz * z; M.mark(i, px, rub > 0.03 ? this.under(px, pz, this.pos.y + 0.6) : 0, pz, C.W > 1.95 ? 0.25 : 0.2, rub, g.clock); } }
    if (r.hp < 0.5) { const bad = 1 - r.hp / 0.5; this.fume += dt * (3 + 16 * bad); while (this.fume > 1) { this.fume--; const f = C.L * 0.36, x = (Math.random() - 0.5) * 0.7; g.fx.add({ x: this.pos.x + fx * f + fz * x, y: this.pos.y + 0.95, z: this.pos.z + fz * f - fx * x, vx: this.vx * 0.5, vy: 0.9 + Math.random() * 0.8, vz: this.vz * 0.5, life: 1.6 + bad, s0: 0.16, s1: 1.0 + bad * 0.8, col: bad > 0.7 ? 0x55524e : 0xa8a8a6, i: 1, fade: 0.10 + 0.16 * bad, drag: 1.1, turb: 0.7, kind: 2 }); } }
    while (this.smokeT > 1) { this.smokeT--; const k = Math.random() < 0.5 ? 1 : -1, x = (k * C.track) / 2, z = -C.wheelbase / 2 - 0.25; const px = this.pos.x + fz * x + fx * z, pz = this.pos.z - fx * x + fz * z, w = wet > 0.35 && !S.soft; g.fx.add({ x: px, y: this.pos.y + 0.1, z: pz, vx: this.vx * (w ? 0.35 : 0.12) + (Math.random() - 0.5), vy: w ? 0.9 + Math.random() : 0.5 + Math.random() * 0.6, vz: this.vz * (w ? 0.35 : 0.12) + (Math.random() - 0.5), life: w ? 0.55 : 1.3, s0: w ? 0.12 : 0.22, s1: w ? 0.5 : 1.3, col: S.soft ? 0x5f5238 : S.loose ? 0x9a8f7c : w ? 0xb9c4ca : 0xc9c9c9, i: 1, fade: S.soft || S.loose ? 0.3 : w ? 0.2 : 0.34, drag: 1.6, turb: 0.5, kind: 2 }); }
    const e = g.rig; if (this.view === 2 && this.state === 'drive') { if (!e.eye) e.yaw = this.yaw + Math.PI; /* first look: out of the windscreen */ e.eye = r.body.localToWorld(r.eye.clone()); g.pipe.rear.car = { root: r.root, own: r.own, glass: r.mirror }; } else { e.eye = null; g.pipe.rear.car = null; }
  }
  /** the lamplighter in the seat: k = 0 beside the car, 1 sitting */
  private body(k: number, _dt: number, to?: THREE.Vector3) {
    const r = this.rig!, P = this.g.player, out = to ?? this.from; const yaw = this.yaw, H = this.pos; if (k <= 0) { this.g.hero.seat = null; P.pos.copy(out); P.anim = 'ground'; return; }
    const base = out.clone().lerp(H, k); P.pos.copy(base); P.yaw = k < 1 ? this.near(to ? yaw + Math.PI / 2 : this.fromYaw, yaw, 9 * k) : yaw; P.vel.set(this.vx, 0, this.vz); P.grounded = true; P.anim = 'drive'; P.mover = null; P.airTime = 0; r.root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().compose(base, new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), P.yaw), V(1, 1, 1)).invert(), m = inv.clone().multiply(r.body.matrixWorld); const bi = new THREE.Matrix4().copy(r.body.matrixWorld).invert(); const hand = (s: number) => V(s * 0.165, 0.03, 0.015).applyMatrix4(r.steer.matrixWorld).applyMatrix4(bi); const hip = r.seat.clone(); hip.y -= 0.075; hip.z += 0.05; const press = this.load * 0.03; const stand = out.clone().setY(out.y + 0.98).applyMatrix4(bi); const h2 = hip.clone().lerp(stand, 1 - k); h2.y += Math.sin(k * Math.PI) * 0.05;
    const f = (s: number, z: number) => { const seat = V(hip.x + s * 0.13, hip.y - 0.27, hip.z + z), st = stand.clone().add(V(s * 0.1, -0.92, 0)); return seat.lerp(st, 1 - k); }; this.g.hero.seat = { m, hip: h2, feet: [f(1, 0.60), f(-1, 0.63 + press)], hands: [hand(1), hand(-1)], back: k };
  }
}
