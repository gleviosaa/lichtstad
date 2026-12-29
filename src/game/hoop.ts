import * as THREE from 'three';
import type { Game } from './game';
import type { Friend } from './friend';
import { archMat, Geo } from '../world/geo';
import { clamp } from '../core/noise';
import { tx } from '../ui/text';

/** where they stand, with an open court in front: x, z, turn */
const AT: [number, number, number][] = [[-1134.4, -762, 0], [825.2, -567.1, 0], [25.4, 189.8, 1.571], [-296.7, 75.5, 2.356]];
/** the ring: height, distance from the pole, radius; the board in front of the pole */
const RIM = { y: 3.05, z: 1.6, r: 0.23 }, BOARD = { z: 1.2, w: 0.9, y0: 2.9, y1: 3.95 }, R = 0.121, LINE = RIM.z + 4.2, THREE_FROM = 6.75;
const TIME = 60, ANGLE = 0.96, SWING = 1.05, UP = new THREE.Vector3(0, 1, 0);
interface Hoop { x: number; y: number; z: number; yaw: number }
interface Ball { m: THREE.Mesh; p: THREE.Vector3; v: THREE.Vector3; t: number; live: boolean; in: boolean; pts: number; hit: number }

function stand(g: Geo) {
  g.solid = false;
  g.sleek = true;
  g.use('metal', 0x2f4f5a);
  g.cyl(0, 0, 0, 0.075, 0.06, 3.2, 20);
  g.cyl(0, 0, 0, 0.16, 0.16, 0.02, 20);
  for (const [y0, y1] of [[2.55, 3.05], [3.15, 3.6]]) for (const s of [-0.2, 0.2]) g.strut([0, y0, 0], [s, y1, BOARD.z - 0.03], 0.022, 10);
  g.use('plaster', 0xe9ecec);
  g.box(0, BOARD.y0, BOARD.z, BOARD.w * 2, BOARD.y1 - BOARD.y0, 0.035, { bevel: 0.006 });
  const line = (x: number, y: number, w: number, h: number) => g.box(x, y, BOARD.z + 0.019, w, h, 0.003);
  g.use('plaster', 0xb8371f);
  for (const s of [-1, 1]) { line(s * 0.875, BOARD.y0, 0.045, 1.05); line(s * 0.285, 3.12, 0.04, 0.42); }
  line(0, BOARD.y0, 1.8, 0.045); line(0, BOARD.y1 - 0.045, 1.8, 0.045); line(0, 3.12, 0.61, 0.04); line(0, 3.5, 0.61, 0.04);
  g.use('metal', 0xd4511f);
  const ring = (y: number, r: number, t: number) => g.tube(Array.from({ length: 32 }, (_, i) => new THREE.Vector3(Math.cos((i / 32) * 6.2832) * r, y, RIM.z + Math.sin((i / 32) * 6.2832) * r)), t, 8, { closed: true });
  ring(RIM.y, RIM.r, 0.0095);
  for (const s of [-1, 1]) g.strut([s * 0.06, RIM.y - 0.005, BOARD.z + 0.02], [s * 0.1, RIM.y - 0.005, RIM.z - RIM.r * 0.9], 0.009, 8);
  g.box(0, RIM.y - 0.06, BOARD.z + 0.03, 0.18, 0.1, 0.02);
  // the net: twelve strings that cross on their way down
  g.use('plaster', 0xf2f2ee);
  const at = (a: number, k: number) => { const r = RIM.r * (1 - 0.42 * Math.sin((k * Math.PI) / 2)); return new THREE.Vector3(Math.cos(a) * r, RIM.y - 0.01 - k * 0.42, RIM.z + Math.sin(a) * r); };
  for (let i = 0; i < 12; i++) for (const d of [-1, 1]) { const a = (i / 12) * 6.2832; g.tube([0, 0.25, 0.5, 0.75, 1].map((k) => at(a + d * k * 1.05, k)), 0.0032, 4); }
}
function skin() {
  const g = new Geo();
  g.solid = false;
  g.sleek = true;
  g.use('leather', 0xc8622a);
  g.sphere(0, 0, 0, R, 32);
  g.use('plaster', 0x1d1a19);
  const ring = (q: THREE.Euler, k = 1, o = 0) => { const m = new THREE.Matrix4().makeRotationFromEuler(q); g.tube(Array.from({ length: 40 }, (_, i) => new THREE.Vector3(Math.cos((i / 40) * 6.2832) * R * k, o, Math.sin((i / 40) * 6.2832) * R * k).applyMatrix4(m)), 0.0021, 5, { closed: true }); };
  ring(new THREE.Euler(0, 0, 0));
  ring(new THREE.Euler(Math.PI / 2, 0, 0));
  for (const s of [-1, 1]) ring(new THREE.Euler(0, 0, Math.PI / 2), 0.8, s * R * 0.6);
  return Geo.mk(g.arch);
}

/** A basket on a square: sixty seconds, as many shots as you like. The first press starts the swing, the second lets go. */
export class Hoops {
  list: Hoop[] = []; on: Hoop | null = null; left = 0; score = 0; /** best so far, kept with the save */ private balls: Ball[] = []; private mesh: THREE.InstancedMesh | null = null; private t = 0; private solid = new Set<number>(); private swing = -1; private load = 0; private meter = document.createElement('div'); private zone = document.createElement('i'); private pin = document.createElement('b'); private next = 0; private tag = '';
  constructor(private g: Game) {
    this.meter.className = 'hoop off';
    this.meter.append(this.zone, this.pin);
  }
  private init() {
    const g = this.g;
    for (const [x, z, yaw] of AT) this.list.push({ x, y: g.hf.at(x, z), z, yaw });
    const b = new Geo();
    stand(b);
    const m = (this.mesh = new THREE.InstancedMesh(Geo.mk(b.arch), archMat(), Math.max(1, this.list.length)));
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    m.count = 0;
    m.name = 'hoops';
    g.scene.add(m);
    document.getElementById('ui')?.append(this.meter);
  }
  private mat(h: Hoop) { return new THREE.Matrix4().makeRotationY(h.yaw).setPosition(h.x, h.y, h.z); }
  /** where one stands to shoot */
  line(h: Hoop) { return new THREE.Vector3(0, 0.05, LINE).applyMatrix4(this.mat(h)); }
  nearest() { const p = this.g.hpos; return this.list.slice().sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0] ?? null; }
  get statusLine() { return this.on ? `${tx('Basket', 'Basketball')} · ${Math.ceil(this.left)} ${tx('sn', 's')} · ${this.score} ${tx('sayı', this.score === 1 ? 'point' : 'points')}` : ''; }

  prompt(): string | null {
    const g = this.g, P = g.player, E = () => g.input.enabled && g.input.hit('KeyE');
    if (g.rooms.inside || P.biking || P.driving || g.sit.on) return null;
    if (this.on) {
      if (this.load > 0) return '!' + tx('Top geliyor', 'Next ball');
      if (this.swing < 0) { if (E()) { this.swing = 0; g.snd?.click(); } return tx('Topu kaldır', 'Raise the ball'); }
      if (E() && this.swing > 0.12) this.shoot();
      return tx('Yeşilde bırak', 'Let go in the green');
    }
    const h = this.list.find((q) => { const l = this.line(q); return Math.abs(q.y - P.pos.y) < 1 && Math.min(Math.hypot(q.x - P.pos.x, q.z - P.pos.z) - 1, Math.hypot(l.x - P.pos.x, l.z - P.pos.z)) < 1.3; });
    if (!h) return null;
    if (E()) this.start(h);
    return tx('Basket at · 60 saniye', 'Shoot hoops · 60 seconds');
  }
  start(h: Hoop) {
    const g = this.g, P = g.player, l = this.line(h);
    if (!this.balls.length) { const geo = skin(); for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(geo, archMat()); m.castShadow = true; m.visible = false; g.scene.add(m); g.pipe.shadows.add(m); this.balls.push({ m, p: new THREE.Vector3(), v: new THREE.Vector3(), t: 0, live: false, in: false, pts: 0, hit: 0 }); } }
    if (Math.hypot(P.pos.x - h.x, P.pos.z - h.z) < 2.6) P.teleport(l, h.yaw + Math.PI);
    P.yaw = h.yaw + Math.PI;
    g.rig.yaw = h.yaw;
    g.rig.pitch = -0.02;
    this.on = h;
    this.left = TIME;
    this.score = 0;
    this.swing = -1;
    this.load = 0.3;
  }
  /** speed that would take the ball from the hand through the middle of the ring */
  private need(d: number, dy: number) { const c = Math.cos(ANGLE); return Math.sqrt((9.81 * d * d) / (2 * c * c * Math.max(0.2, d * Math.tan(ANGLE) - dy))); }
  private hand(up: number) { const P = this.g.player, y = 1.2 + 0.78 * up, f = 0.36 - 0.1 * up; return new THREE.Vector3(P.pos.x + Math.sin(P.yaw) * f, P.pos.y + y, P.pos.z + Math.cos(P.yaw) * f); }
  private ring() { return new THREE.Vector3(0, RIM.y, RIM.z).applyMatrix4(this.mat(this.on!)); }
  /** where the pointer stands: 0..1 and back */
  private get k() { return 0.5 - 0.5 * Math.cos((this.swing * Math.PI) / SWING); }
  private speed(k: number) { return 4.2 + 7.2 * k; }
  private shoot() {
    const g = this.g, b = this.balls[this.next], a = this.ring(), o = this.hand(1), dx = a.x - o.x, dz = a.z - o.z, d = Math.hypot(dx, dz), aim = Math.atan2(dx, dz), dir = g.cam.getWorldDirection(new THREE.Vector3()), look = Math.atan2(dir.x, dir.z);
    this.next = (this.next + 1) % this.balls.length;
    let off = Math.atan2(Math.sin(look - aim), Math.cos(look - aim));
    // roughly at the basket is good enough; a real miss stays a miss
    off = Math.sign(off) * Math.max(0, Math.abs(off) - 0.09) * 0.8 + off * 0.06;
    const want = this.need(d, a.y - o.y), v0 = this.speed(this.k), v = Math.abs(v0 - want) < 0.16 ? want + (v0 - want) * 0.3 : v0, c = Math.cos(ANGLE) * v;
    b.p.copy(o);
    b.v.set(Math.sin(aim + off) * c, Math.sin(ANGLE) * v, Math.cos(aim + off) * c);
    b.t = 0;
    b.live = true;
    b.in = false;
    b.pts = d > THREE_FROM ? 3 : 2;
    b.m.visible = true;
    this.swing = -1;
    this.load = 0.75;
    g.hero.throwing = 0.45;
    g.snd?.at('ball', o.x, o.y, o.z, 0.25);
  }
  /** the ball meets ring, board, pole and ground */
  private fly(b: Ball, h: Hoop, dt: number) {
    const g = this.g, inv = this.mat(h).invert(), p0 = b.p.y, bounce = (n: THREE.Vector3, e: number, deep: number) => {
      const w = n.clone().transformDirection(this.mat(h)), vn = b.v.dot(w);
      b.p.addScaledVector(w, deep);
      if (vn >= 0) return;
      b.v.addScaledVector(w, -vn * (1 + e));
      if (vn < -0.6 && b.hit <= 0) { b.hit = 0.1; g.snd?.at('ball', b.p.x, b.p.y, b.p.z, clamp(-vn / 8, 0.1, 0.8)); }
    };
    b.v.y -= 9.81 * dt;
    b.p.addScaledVector(b.v, dt);
    b.hit -= dt;
    const q = b.p.clone().applyMatrix4(inv), f = Math.hypot(q.x, q.z - RIM.z);
    if (Math.abs(q.y - RIM.y) < R + 0.02) {
      const c = f > 1e-4 ? new THREE.Vector3((q.x / f) * RIM.r, RIM.y, RIM.z + ((q.z - RIM.z) / f) * RIM.r) : new THREE.Vector3(RIM.r, RIM.y, RIM.z), n = q.clone().sub(c), l = n.length();
      if (l < R + 0.0095) bounce(n.multiplyScalar(1 / l), 0.45, R + 0.0095 - l);
    }
    if (Math.abs(q.x) < BOARD.w + R * 0.5 && q.y > BOARD.y0 - R * 0.5 && q.y < BOARD.y1 + R * 0.5 && Math.abs(q.z - BOARD.z) < R + 0.018) { const s = q.z > BOARD.z ? 1 : -1; bounce(new THREE.Vector3(0, 0, s), 0.62, R + 0.018 - Math.abs(q.z - BOARD.z)); }
    if (q.y < 3.2 && Math.hypot(q.x, q.z) < R + 0.07) { const l = Math.hypot(q.x, q.z) || 1; bounce(new THREE.Vector3(q.x / l, 0, q.z / l), 0.5, R + 0.07 - l); }
    if (!b.in && b.v.y < 0 && p0 > h.y + RIM.y && b.p.y <= h.y + RIM.y && f < RIM.r) { b.in = true; this.scored(b); }
    // through the net it loses way
    if (b.in && q.y < RIM.y && q.y > RIM.y - 0.4 && f < RIM.r) { b.v.x *= Math.exp(-7 * dt); b.v.z *= Math.exp(-7 * dt); b.v.y *= Math.exp(-3 * dt); }
    const y = g.hf.at(b.p.x, b.p.z) + R;
    if (b.p.y < y) bounce(UP.clone(), b.v.y < -0.7 ? 0.68 : 0, y - b.p.y);
    const s = Math.hypot(b.v.x, b.v.z);
    if (b.p.y < y + 0.02) { b.v.x *= Math.exp(-0.7 * dt); b.v.z *= Math.exp(-0.7 * dt); }
    if (s > 0.05) b.m.rotateOnWorldAxis(new THREE.Vector3(b.p.y < y + 0.02 ? b.v.z / s : -b.v.z / s, 0, b.p.y < y + 0.02 ? -b.v.x / s : b.v.x / s), (s / R) * dt * 0.5);
  }
  private scored(b: Ball) {
    const g = this.g;
    if (this.on) this.score = Math.min(99, this.score + b.pts);
    g.snd?.found();
    for (let i = 0; i < 10; i++) { const a = Math.random() * 6.28; g.fx.add({ x: b.p.x, y: b.p.y - 0.2, z: b.p.z, vx: Math.cos(a) * 1.1, vy: 0.4 + Math.random(), vz: Math.sin(a) * 1.1, life: 0.7, s0: 0.022, s1: 0.004, col: 0xffc46b, i: 3, kind: 0, grav: 2.5, drag: 1.5 }); }
  }
  private done() {
    const g = this.g, n = this.score, best = g.feats.tally.hoop ?? 0;
    this.on = null;
    this.swing = -1;
    g.life.feed(0, 0, Math.min(0.2, 0.05 + n * 0.01));
    if (n > best) g.feats.add('hoop', n - best);
    g.quest.on.toast?.(tx(`Süre doldu · ${n} sayı`, `Time is up · ${n} ${n === 1 ? 'point' : 'points'}`) + (n > best ? tx(' · en iyi turun', ' · your best round') : best ? tx(` · en iyin ${best}`, ` · your best is ${best}`) : ''));
    if (g.friends.online) g.friends.send({ t: 'shot', n });
  }
  hear(f: Friend, n: number) { this.g.friends.on.info?.(tx(`${f.name} bir dakikada ${n} sayı attı`, `${f.name} scored ${n} in a minute`)); }

  update(dt: number) {
    const g = this.g, P = g.player, p = P.pos;
    if (!this.mesh) this.init();
    const h = this.on;
    if (h) {
      if (Math.hypot(p.x - h.x, p.z - h.z) > 16 || g.rooms.inside || P.biking || P.driving || g.sit.on || P.swim) { this.on = null; this.swing = -1; g.quest.on.toast?.(tx('Sahadan çıktın, tur bitti', 'You left the court, the round is over')); }
      else if (g.input.enabled) {
        this.left -= dt;
        this.load = Math.max(0, this.load - dt);
        if (this.swing >= 0) this.swing += dt;
        if (this.left <= 0 && !this.balls.some((b) => b.live && !b.in && b.t < 1.6)) this.done();
        else if (this.left <= 0) { this.left = 0; this.load = 1; this.swing = -1; }
      }
    }
    // the ball in the hands
    const held = this.on && this.load <= 0, up = this.swing >= 0 ? clamp(this.swing / 0.25, 0, 1) : 0;
    g.hero.ball = held ? up : -1;
    if (held) {
      if (P.speed() < 0.6) { const r = this.ring(), a = Math.atan2(r.x - p.x, r.z - p.z), d = Math.atan2(Math.sin(a - P.yaw), Math.cos(a - P.yaw)); P.yaw += d * Math.min(1, dt * 8); }
      const b = this.balls[this.next];
      b.live = false;
      b.p.copy(this.hand(up));
      b.m.visible = true;
      b.m.position.copy(b.p);
    }
    const c = h ?? this.nearest();
    for (const b of this.balls) if (b.live && c) {
      b.t += dt;
      for (let i = 0, n = Math.min(6, Math.ceil(dt * 240)); i < n; i++) this.fly(b, c, dt / n);
      b.m.position.copy(b.p);
      if (b.t > 9) { b.live = false; b.m.visible = false; }
    } else if (!held || b !== this.balls[this.next]) b.m.visible = false;
    const show = !!this.on && this.swing >= 0 && g.input.enabled, cls = 'hoop' + (show ? '' : ' off');
    if (this.meter.className !== cls) this.meter.className = cls;
    if (show) {
      const r = this.ring(), o = this.hand(1), want = this.need(Math.hypot(r.x - o.x, r.z - o.z), r.y - o.y), z = clamp((want - 4.2) / 7.2, 0, 1), tag = Math.round(z * 200) + '';
      if (tag !== this.tag) { this.tag = tag; this.zone.style.bottom = `calc(${(z * 100).toFixed(1)}% - 7px)`; }
      this.pin.style.bottom = `calc(${(this.k * 100).toFixed(1)}% - 1px)`;
    }
    if ((this.t -= dt) > 0) return;
    this.t = 0.5;
    const m = this.mesh!;
    let n = 0;
    this.list.forEach((q, i) => {
      const near = !g.rooms.inside && Math.hypot(q.x - p.x, q.z - p.z) < 190;
      if (near) { q.y = g.hf.at(q.x, q.z); m.setMatrixAt(n++, this.mat(q)); }
      if (near === this.solid.has(i)) return;
      if (!near) { this.solid.delete(i); g.ph.dropStatic('hoop' + i); return; }
      this.solid.add(i);
      const b = new Geo();
      b.boxCol(0, 0, 0, 0.16, 3.2, 0.16);
      g.ph.addStatic(b.colliderGeometry().applyMatrix4(this.mat(q)), 'hoop' + i);
    });
    m.count = n;
    m.visible = n > 0;
    m.instanceMatrix.needsUpdate = true;
  }
}
export const HOOP_CSS = `.hoop{position:absolute;left:calc(50% + 92px);top:calc(50% - 90px);width:16px;height:180px;border-radius:9px;background:#10151bd9;border:1px solid #ffffff3a;pointer-events:none}.hoop.off{display:none}.hoop i{position:absolute;left:1px;right:1px;height:14px;border-radius:5px;background:#5fd08a}.hoop b{position:absolute;left:-5px;right:-5px;height:3px;border-radius:2px;background:#fff;box-shadow:0 0 5px #000}`;
