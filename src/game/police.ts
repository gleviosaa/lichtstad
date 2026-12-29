import * as THREE from 'three';
import type { Game } from './game';
import type { Agent } from './traffic';
import type { Rig } from '../world/rig';
import { CARS } from '../world/cars';
import { G } from '../render/globals';
import { Geo, archMat } from '../world/geo';
import { highOf, midOf } from '../world/rig';
import { EASE } from './ease';
import { clamp, damp } from '../core/noise';
import { tx } from '../ui/text';

const KIND = 1, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** how many offences it takes, and how fast they drive (m/s) */
const HOW = { easy: { n: 4, v: 25 }, normal: { n: 3, v: 30 }, hard: { n: 2, v: 37 } } as const;
type State = 'off' | 'chase' | 'leave';

/**
 * Break the rules a few times in a row and a patrol car comes after you. It drives where you drove, a little later:
 * so it can follow anywhere, and it loses ground on whoever takes corners well. Get far away, or out of its sight, and it gives up.
 */
export class Police {
  heat = 0; state: State = 'off'; rig: Rig | null = null; pos = V(); yaw = 0; v = 0; /** straight distance to the lamplighter */ gap = 0; private calm = 0; private last = -9; private a: Agent | null = null;
  /** where my car has been: x, y, z, metres from the start */ private T: number[] = []; private s = 0; private off = 0; private bar: { l: THREE.Object3D; r: THREE.Object3D; root: THREE.Object3D } | null = null; private roll = 0; private pit = 0; private lean = 0;
  private t = 0; private lost = 0; private held = 0; private stuck = 0; private ghost = 0; private sight = 0; private seen = true; private el: HTMLElement | null = null; private txt: HTMLElement | null = null; private fill: HTMLElement | null = null; private busy = false;
  /** loudness 0..1 and pitch factor of the siren */ siren = { k: 0, f: 1 };
  on: { bust?: (at: THREE.Vector3, yaw: number) => void } = {};
  constructor(private g: Game) {}
  private say(a: string, b: string) { this.g.drive.on.toast?.(tx(a, b)); }
  /** something the police would like to talk about */
  offence(n = 1) {
    const g = this.g, H = HOW[EASE.level]; if (this.state !== 'off' || !g.drive.driving || g.quest.active || g.clock - this.last < 1.2) return; this.last = g.clock; const was = this.heat; this.heat += n; this.calm = 0; g.traffic.ahead(KIND);
    if (was < H.n - 1 && this.heat >= H.n - 1 && this.heat < H.n) this.say('Dikkat: bir kural daha çiğnersen polis gelir.', 'Careful: break one more rule and the police will come.');
  }
  private get end() { return this.T.length ? this.T[this.T.length - 1] : 0; }
  private at(s: number, o: THREE.Vector3) { const T = this.T, n = T.length / 4; let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (T[m * 4 + 3] <= s) a = m; else b = m; } const u = clamp((s - T[a * 4 + 3]) / Math.max(1e-3, T[b * 4 + 3] - T[a * 4 + 3]), 0, 1); return o.set(T[a * 4] + (T[b * 4] - T[a * 4]) * u, T[a * 4 + 1] + (T[b * 4 + 1] - T[a * 4 + 1]) * u, T[a * 4 + 2] + (T[b * 4 + 2] - T[a * 4 + 2]) * u); }
  /** the way without its little corners */
  private way(s: number, o: THREE.Vector3) { const q = V(); o.set(0, 0, 0); for (const d of [-1.6, 0, 1.6]) o.add(this.at(clamp(s + d, this.T[3], this.end), q)); return o.multiplyScalar(1 / 3); }
  private record() { const D = this.g.drive, T = this.T, n = T.length; if (!D.driving) return; const d = n ? Math.hypot(D.pos.x - T[n - 4], D.pos.z - T[n - 2]) : 9; if (n && d > 14) { T.length = 0; if (this.state === 'chase') this.quit(); } if (!n || d > 1.1 || !T.length) { T.push(D.pos.x, D.pos.y, D.pos.z, T.length ? T[T.length - 1] + d : 0); if (T.length > 2400) T.splice(0, 400); } }
  private come() {
    const g = this.g, D = g.drive, len = this.end - (this.T[3] ?? 0); if (len < 75) return; let back = Math.min(len - 6, 125); const p = V(), f = V(); g.cam.getWorldDirection(f); for (; back > 62; back -= 8) { this.way(this.end - back, p); const c = p.clone().sub(g.cam.position); if (c.dot(f) < 0 || c.length() > 115) break; } if (back <= 62) return;
    this.s = this.end - back; this.way(this.s, p); const q = this.way(this.s + 3, V()); this.pos.copy(p); this.yaw = Math.atan2(q.x - p.x, q.z - p.z); this.v = Math.min(D.pace + 5, 24); this.off = 0; this.lost = this.held = this.stuck = this.ghost = 0; this.seen = true;
    const r = g.traffic.patrol(KIND, p.x, p.y, p.z, this.yaw); this.rig = r.rig; this.a = r.a; this.rig.root.rotation.order = 'YXZ'; if (!this.bar) this.bar = this.build(); this.rig.body.add(this.bar.root); this.state = 'chase'; this.say('Polis! Uzaklaş ya da gözden kaybol.', 'The police! Get far away, or out of sight.');
  }
  /** lamps on the roof */
  private build() {
    const H = highOf(KIND), K = CARS[KIND], z = -((K.roof[0][0] + K.roof[K.roof.length - 1][0]) / 2 - midOf(KIND)) + 0.35, root = new THREE.Object3D(); const mk = (f: (q: Geo) => void) => { const q = new Geo(); q.sleek = true; f(q); const m = new THREE.Mesh(Geo.mk((q as any).arch), archMat()); m.frustumCulled = false; root.add(m); return m; };
    mk((q) => { q.use('metal', 0x15181c); q.box(0, H - 0.02, z, 1.12, 0.05, 0.2, { bevel: 0.01 }); q.use('plaster', 0x16254f); q.box(0.37, H + 0.03, z, 0.36, 0.075, 0.22, { bevel: 0.02 }); q.box(-0.37, H + 0.03, z, 0.36, 0.075, 0.22, { bevel: 0.02 }); q.use('plaster', 0xe9ecef); q.box(0, H + 0.03, z, 0.36, 0.06, 0.2, { bevel: 0.01 }); });
    const lamp = (k: number) => mk((q) => { q.use('plaster', 0x3a6bff, 60); q.box(0.37 * k, H + 0.028, z, 0.366, 0.079, 0.226, { bevel: 0.02 }); }); return { l: lamp(1), r: lamp(-1), root };
  }
  private quit() { this.state = this.state === 'chase' ? 'leave' : this.state; this.heat = 0; this.t = 0; }
  private gone() { if (this.bar) this.bar.root.removeFromParent(); if (this.rig && this.a) { this.rig.root.rotation.order = 'XYZ'; this.g.traffic.unpatrol(this.rig, this.a); } this.rig = null; this.a = null; this.state = 'off'; this.g.fx.glows.off('police'); this.siren.k = 0; }
  /** after the talk: everything is as if nothing had happened */
  settle() { this.gone(); this.heat = 0; this.T.length = 0; this.busy = false; }
  update(dt: number) {
    const g = this.g, D = g.drive, P = g.hpos; this.t += dt; if (g.rooms.inside || g.trip.riding) { if (this.state !== 'off') this.gone(); this.hud(false); return; } this.record();
    if (this.state === 'off') { this.hud(false); if (this.heat > 0) { this.calm += dt; if (this.calm > 18) this.heat = Math.max(0, this.heat - dt / 25); if (this.heat >= HOW[EASE.level].n && D.driving && !g.quest.active) this.come(); else if (!D.driving && this.calm > 40) this.heat = 0; } return; }
    const r = this.rig!, a = this.a!; this.gap = Math.hypot(P.x - this.pos.x, P.z - this.pos.z); if (this.gap > 420) { this.gone(); this.heat = 0; this.hud(false); return; } const chase = this.state === 'chase'; if (chase && g.quest.active) this.quit();
    // ---- how fast: up to the bumper of the car ahead, slower where the way bends, careful around everybody else
    const S = HOW[EASE.level], left = this.end - this.s, pv = D.driving ? D.pace : 0; let want = chase ? Math.min(S.v, Math.max(0, pv + (left - (D.driving ? 9.5 : 6)) * 0.42)) : Math.min(9, Math.max(0, (left - 6) * 0.4)); if (left < 7) want = 0; if (this.gap < 7 && pv < 4) want = 0; const p0 = V(), p1 = V(), p2 = V();
    for (const d of [4, 9, 15, 23, 33, 46]) { if (this.s + d + 7 > this.end) break; this.way(this.s + d - 6, p0); this.way(this.s + d, p1); this.way(this.s + d + 6, p2); const t = Math.atan2(p2.x - p1.x, p2.z - p1.z) - Math.atan2(p1.x - p0.x, p1.z - p0.z), k = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) / 6; if (k > 0.012) want = Math.min(want, Math.sqrt(((9.5 + 6 * clamp((left - 35) / 50, 0, 1)) * (1 - 0.3 * G.uWet.value)) / k + 2 * 6.5 * Math.max(0, d - 6))); }
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw); let side = 0; this.ghost -= dt; if (this.ghost <= 0) for (const b of g.traffic.list) { if (b === a || (b.data.me && !b.data.left) || Math.abs(b.p.y - this.pos.y) > 3) continue; const x = b.p.x - this.pos.x, z = b.p.z - this.pos.z, f = x * fx + z * fz, l = x * fz - z * fx; const l0 = l + this.off; if (f < -5.5 || f > 12 + this.v * 1.3 || Math.abs(l0) > 2.3) continue; /* past it on the side already chosen, else on the left */ side = Math.abs(this.off) > 0.5 ? Math.sign(this.off) * 2.7 : l0 < -0.9 ? -2.7 : 2.7; if (f < 0.5) continue; const bv = Math.max(0, b.v * Math.cos(b.h - this.yaw)); if (Math.abs(l) < 1.75) want = Math.min(want, bv + Math.max(0, f - 6) * 0.9 + 1.5); }
    this.off = damp(this.off, side, this.v > 1 ? 2.6 : 0, dt); if (this.v < 0.8 && left > 14 && chase) { if ((this.stuck += dt) > 1.6) { this.stuck = 0; this.ghost = 2.5; } } else this.stuck = 0;
    this.v += clamp(want - this.v, -10 * dt, 6.4 * dt); if (this.v < 0.05 && want < 0.1) this.v = 0; this.s = Math.min(this.end, this.s + this.v * dt);
    // ---- on the road
    const wb = r.car.wheelbase; this.way(this.s + wb / 2, p1); this.way(this.s - wb / 2, p0); const ang = Math.atan2(p1.x - p0.x, p1.z - p0.z); if (this.v > 0.2) { const e = Math.atan2(Math.sin(ang - this.yaw), Math.cos(ang - this.yaw)), y0 = this.yaw; this.yaw += e * (1 - Math.exp(-9 * dt)); this.lean = damp(this.lean, clamp(((this.yaw - y0) / Math.max(dt, 1e-3)) * this.v * 0.006, -0.05, 0.05), 6, dt); }
    const X = (p0.x + p1.x) / 2 + Math.cos(this.yaw) * this.off, Z = (p0.z + p1.z) / 2 - Math.sin(this.yaw) * this.off, hy = (x: number, z: number) => g.hf.ground(x, z, (p0.y + p1.y) / 2 + 0.9), yf = hy(X + fx * wb * 0.5, Z + fz * wb * 0.5), yr = hy(X - fx * wb * 0.5, Z - fz * wb * 0.5); this.pos.set(X, damp(this.pos.y, (yf + yr) / 2, 16, dt), Z); this.pit = damp(this.pit, -Math.atan2(yf - yr, wb), 10, dt);
    r.root.position.copy(this.pos); r.root.rotation.set(this.pit, this.yaw, 0); r.body.rotation.z = this.lean; this.roll += (this.v * dt) / r.car.wheelR; r.wheels.forEach((w) => { w.rotation.order = 'YXZ'; w.rotation.x = this.roll; }); r.lights(G.uNight.value > 0.08 || G.uWet.value > 0.5 ? 2 : 1, want < this.v - 0.8, false, 0); r.root.updateMatrixWorld(true); g.traffic.patrolled(a, r, this.pos, this.yaw, this.v, dt);
    // ---- lamps and siren
    const lit = chase || this.t < 0.4, u = (g.clock * 2.6) % 1, fl = (q: number) => (q < 0.09 || (q > 0.16 && q < 0.25)); const L = lit && fl(u), R = lit && fl((u + 0.5) % 1); this.bar!.l.visible = L; this.bar!.r.visible = R; const n = G.uNight.value; if (lit) g.fx.glows.set('police', V(this.pos.x, this.pos.y + highOf(KIND) + 0.35, this.pos.z), 0x2b55ff, (L || R ? 1 : 0.12) * (0.5 + 3.6 * n), 17); else g.fx.glows.off('police');
    const cd = g.cam.position.distanceTo(this.pos), cp = g.cam.position, vr = cd > 1 ? ((cp.x - this.pos.x) * (fx * this.v - D.vx * (D.driving ? 1 : 0)) + (cp.z - this.pos.z) * (fz * this.v - D.vz * (D.driving ? 1 : 0))) / cd : 0; this.siren.k = chase && !(this.v < 0.5 && this.gap < 14) ? 1 / (1 + (cd / 26) ** 1.7) : 0; this.siren.f = 343 / (343 - clamp(vr, -60, 60));
    if (this.v > 2) (g.people as any).shove?.(this.pos.x, this.pos.z, this.yaw, r.car.L / 2 + 0.4 + this.v * 0.14, r.car.W / 2 + 0.4, dt);
    // ---- away, or caught
    if (this.state === 'chase') {
      if ((this.sight -= dt) < 0) { this.sight = 0.25; const e = V(this.pos.x, this.pos.y + 1.4, this.pos.z), d = V(P.x, P.y + 1.1, P.z).sub(e), m = d.length(); this.seen = m < 12 || !g.ph.raycast(e, d.normalize(), m - 2.5); }
      const away = this.gap > 135 || (!this.seen && this.gap > (D.driving ? 62 : 26)); this.lost = clamp(this.lost + (away ? dt : -dt * 0.7), 0, 9); if (this.lost > 5.5) { this.quit(); g.feats.add('slip'); this.say('İzini kaybettirdin.', 'You shook them off.'); }
      const near = this.gap < (D.driving ? 11 : 9) && this.v < 2.5 && (D.driving ? pv < 1.3 : D.state === 'out'); this.held = near ? this.held + dt : Math.max(0, this.held - dt * 2); if (this.held > 2 && !this.busy) { this.busy = true; if (this.on.bust) this.on.bust(P.clone(), this.yaw); else this.settle(); }
    } else { const c = this.pos.clone().sub(g.cam.position), f = g.cam.getWorldDirection(V()); if (this.t > 3 && (c.dot(f) < 0 ? c.length() > 25 : c.length() > 170 || (this.t > 25 && c.length() > 70))) this.gone(); }
    this.hud(this.state === 'chase');
  }
  private hud(on: boolean) {
    if (!on) { if (this.el) this.el.style.opacity = '0'; return; } const root: HTMLElement | undefined = (this.g.ui as any)?.root; if (!root) return;
    if (!this.el) { const e = (this.el = document.createElement('div')); e.style.cssText = 'position:absolute;left:50%;top:22px;transform:translateX(-50%);min-width:190px;padding:7px 16px 9px;border-radius:9px;background:rgba(14,17,21,.72);color:#fff;font:600 15px/1.25 inherit;font-family:inherit;text-align:center;transition:opacity .3s;pointer-events:none;overflow:hidden'; this.txt = document.createElement('div'); const b = document.createElement('div'); b.style.cssText = 'height:4px;margin-top:6px;border-radius:2px;background:rgba(255,255,255,.18);overflow:hidden'; this.fill = document.createElement('div'); this.fill.style.cssText = 'height:100%;width:0;border-radius:2px'; b.append(this.fill); e.append(this.txt, b); root.append(e); }
    this.el.style.opacity = '1'; const u = (this.g.clock * 2.6) % 1 < 0.5; this.el.style.boxShadow = u ? 'inset 5px 0 0 #3a6bff,inset -5px 0 0 rgba(255,60,50,.25)' : 'inset 5px 0 0 rgba(58,107,255,.25),inset -5px 0 0 #ff4a3d'; const bust = this.held > 0.15, s = bust ? tx('Yakalanıyorsun', 'They have got you') : this.lost > 0.2 ? tx('Seni gözden kaybediyorlar', 'They are losing you') : `${tx('Polis', 'Police')} · ${Math.round(this.gap / 5) * 5} m`; if (this.txt!.textContent !== s) this.txt!.textContent = s; this.fill!.style.width = `${((bust ? this.held / 2 : this.lost / 5.5) * 100).toFixed(0)}%`; this.fill!.style.background = bust ? '#ff4a3d' : '#ffc46b';
  }
}
