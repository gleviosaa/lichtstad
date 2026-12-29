import * as THREE from 'three';
import type { Mover } from './physics';
import type { Player } from './player';
import { EASE } from './ease';
import { clamp, sat, smooth } from '../core/noise';

const DOWN = new THREE.Vector3(0, -1, 0), TAU = Math.PI * 2, R = 0.31;
/** hands on the edge: the feet are this far below it */
export const HANG = 1.93;
interface Ledge { /** a point on the edge, at the height of the top */ p: THREE.Vector3; /** away from the wall */ n: THREE.Vector3; mover: Mover | null }
interface Rope { a: THREE.Vector3; b: THREE.Vector3; mover: Mover | null; t: number; dur: number; top: number }

/** What the lamplighter can do besides jumping: hang, move along an edge, pull up, let go, jump off walls, vault, and be hauled back by the rope of light. */
export class Moves {
  hang: (Ledge & { t: number; push: number; side: number }) | null = null; rope: Rope | null = null; ropes = EASE.rope; /** where the light rope ends, for the picture */ aim: THREE.Vector3 | null = null;
  on: { hang?: () => void; pull?: () => void; wall?: () => void; vault?: () => void; rope?: () => void; empty?: () => void; let?: () => void } = {}; /** on a climbing course */ course = false;
  /** wall jumps so far */ leaps = 0; /** a wall jump asked for a moment too early */ private soon = 0; private cool = 0; private lastN: THREE.Vector3 | null = null; private n = 0; private hold = 0; private safe: { p: THREE.Vector3; m: Mover | null; t: number } | null = null; private tSafe = 0; private rest = 0; private edge = 9; catches = 0;
  constructor(private P: Player) {}
  /** hauled to a street lamp by the rope of light */ zip: { to: THREE.Vector3; at: THREE.Vector3; v: number; t: number } | null = null;
  clear() { this.soon = 0; this.zip = null; this.hang = null; this.rope = null; this.aim = null; this.cool = 0; this.lastN = null; this.hold = 0; this.safe = null; this.edge = 9; }
  get busy() { return !!this.hang || !!this.rope || !!this.zip; }

  // ---------------------------------------------------------------- edges
  /** the edge in a direction whose top is between `lo` and `hi` above the feet */
  ledge(dir: THREE.Vector3, lo: number, hi: number, reach: number, at = this.P.pos): Ledge | null {
    const ph = this.P.ph, o = new THREE.Vector3(); const top = (d: number) => { o.set(at.x + dir.x * d, at.y + hi + 0.1, at.z + dir.z * d); const h = ph.raycast(o, DOWN, hi - lo + 0.1, { terrain: false }); return h && h.normal.y > 0.72 ? h : null; };
    let b = 0, hit: ReturnType<typeof top> = null; for (const d of [R + 0.06, R + reach * 0.5, R + reach]) { hit = top(d); if (hit) { b = d; break; } } if (!hit || top(0)) return null; let a = 0; for (let i = 0; i < 6; i++) { const m = (a + b) / 2, q = top(m); if (q && Math.abs(q.point.y - hit.point.y) < 0.2) { b = m; hit = q; } else a = m; }
    const y = hit.point.y; o.set(at.x, y + 0.13, at.z); if (ph.raycast(o, dir, b + 0.16, { terrain: false })) return null; /* a wall stands on the edge */
    o.set(at.x, y - 0.03, at.z); const f = ph.raycast(o, dir, b + 0.2, { terrain: false }); const n = dir.clone().negate(); if (f && Math.abs(f.normal.y) < 0.6) n.set(f.normal.x, 0, f.normal.z).normalize(); if (n.dot(dir) > -0.35) return null;
    return { p: new THREE.Vector3(at.x + dir.x * b, y, at.z + dir.z * b), n, mover: hit.mover };
  }
  private body(l: Ledge, out = new THREE.Vector3()) { return out.copy(l.p).addScaledVector(l.n, R + 0.05).setY(l.p.y - HANG); }
  private fits(p: THREE.Vector3, k = 0.72) { const q = p.clone(); q.y += 0.04; return !this.P.ph.overlaps(q, R * k, 1.66); }
  /** where you stand after pulling up, if there is room */
  private stand(l: Ledge) { for (const d of [0.34, 0.2, 0.1]) { const to = l.p.clone().addScaledVector(l.n, -d); to.y += 0.03; const c = to.clone(); c.y += 0.08; if (!this.P.ph.overlaps(c, R * 0.62, 1.7)) return to; } return null; }
  private grab(l: Ledge, caught = false) {
    const P = this.P, b = this.body(l); if (!this.fits(b) || P.clearBelow(b) < 0.3 || !this.stand(l)) return false; this.hang = { ...l, t: 0, push: 0, side: 0 }; P.vel.set(0, 0, 0); P.gliding = false; P.rollT = 0; this.lastN = null; this.hold = 0; if (caught) this.catches++; this.on.hang?.(); return true;
  }
  /** in the air: hands reach for an edge above the head */
  tryHang(wish: THREE.Vector3, L: number, held: boolean) {
    const P = this.P; if (this.cool > 0 || held || P.gliding || P.vel.y > 1.4 || P.airTime < 0.12) return; this.n++; if (L > 0.3) { const l = this.ledge(wish, 1.4, 2.12, EASE.reach); if (l && this.grab(l, P.vel.y < -4)) return; }
    if (!EASE.auto || P.vel.y > -2.5 || this.n % 2) return; const y0 = P.yaw; for (let i = 0; i < 4; i++) { const a = y0 + ((this.n >> 1) % 2 ? 0 : Math.PI / 4) + (i * Math.PI) / 2, d = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)); const l = this.ledge(d, 1.45, 2.12, EASE.reach * 0.75); if (l && this.grab(l, true)) return; }
  }
  /** let yourself down over the edge in front of you */
  lower(dir: THREE.Vector3) {
    const P = this.P, ph = P.ph; if (P.mover?.data.timed) return false; const at = P.pos.clone().addScaledVector(dir, 1.15); at.y -= 1.75; const back = dir.clone().negate(); const l = this.ledge(back, 1.35, 2.15, 1.0, at); if (!l || Math.abs(l.p.y - P.pos.y) > 0.3) return false; const b = this.body(l); if (ph.raycast(P.pos.clone().setY(P.pos.y + 0.9), dir, 0.9, { terrain: false })) return false; if (!this.fits(b) || P.clearBelow(b) < 0.5) return false; if (!this.grab(l)) return false; this.hang!.t = -0.1; return true;
  }
  private pullUp() {
    const P = this.P, l = this.hang!, to = this.stand(l); if (!to) return false; { P.climb = { from: P.pos.clone(), to, t: 0, mover: l.mover, dur: 0.62 }; if (l.mover) { P.climb.from.applyMatrix4(l.mover.inv); P.climb.to.applyMatrix4(l.mover.inv); } this.hang = null; this.on.pull?.(); } return true;
  }
  drop() { if (!this.hang) return; this.hang = null; this.cool = 0.45; this.P.vel.set(0, -0.5, 0); this.on.let?.(); }
  /** the jump key while hanging, or in the air beside a wall. True: it was used */
  jump(wish: THREE.Vector3, L: number) {
    const P = this.P; if (this.hang) { const n = this.hang.n; if (L > 0.3 && wish.dot(n) > 0.35) { this.leap(n, wish, 5.0, 7.7); this.cool = 0.3; } else this.pullUp(); return true; }
    if (this.rope || this.zip || P.grounded || P.climb || P.gliding || P.swim || P.biking || P.airTime < 0.14 || P.endurance < 0.12) return false; if (this.kick(wish, L)) return true; /* a moment too early: a high wall lies straight ahead and will be there in a blink */ const v = Math.hypot(P.vel.x, P.vel.z); if (v < 3) return false; const d = new THREE.Vector3(P.vel.x / v, 0, P.vel.z / v), a = P.pos.clone(); a.y += 0.85; const w = P.ph.raycast(a, d, R + 0.3 + v * 0.17, { terrain: false }); if (!w || Math.abs(w.normal.y) > 0.35 || w.normal.dot(d) > -0.6 || (this.lastN && w.normal.dot(this.lastN) > 0.5)) return false; a.y += 1.45; if (!P.ph.raycast(a, d, R + 0.6 + v * 0.17, { terrain: false })) return false; this.soon = 0.2; return true;
  }
  /** off the wall beside you, if there is one that was not the last */
  private kick(wish: THREE.Vector3, L: number) {
    const P = this.P; let best: THREE.Vector3 | null = null, bd = R + 0.3; const o = P.pos.clone(); o.y += 0.85; for (let i = 0; i < 8; i++) { const a = P.yaw + (i / 8) * TAU, d = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)); const h = P.ph.raycast(o, d, bd, { terrain: false }); if (h && Math.abs(h.normal.y) < 0.35) { bd = h.dist; best = h.normal.clone().setY(0).normalize(); } }
    if (!best || (this.lastN && best.dot(this.lastN) > 0.5)) return false; this.lastN = best; P.endurance -= 0.1; this.leap(best, wish, 4.6, 7.9, L); return true;
  }
  private leap(n: THREE.Vector3, wish: THREE.Vector3, out: number, up: number, L = 0) { const P = this.P; this.hang = null; P.vel.set(n.x * out, up, n.z * out); if (L > 0.3) { const t = wish.clone().addScaledVector(n, -wish.dot(n)); P.vel.addScaledVector(t, 3.2); } P.yaw = Math.atan2(P.vel.x, P.vel.z); P.airTime = 0.09; P.leapt(); this.on.wall?.(); this.leaps++; }

  // ---------------------------------------------------------------- rope of light
  get canPull() { const P = this.P, s = this.safe; return !!s && this.ropes > 0 && !P.grounded && !P.climb && !this.busy && !P.swim && P.airTime > 0.25 && this.spot(s).distanceTo(P.pos) < 26; }
  private spot(s: { p: THREE.Vector3; m: Mover | null }) { return s.m ? s.p.clone().applyMatrix4(s.m.m) : s.p.clone(); }
  pull() { if (!this.canPull) { if (!this.P.grounded && this.ropes < 1 && EASE.rope > 0) this.on.empty?.(); return false; } const P = this.P, s = this.safe!, b = this.spot(s); if (s.m && !s.m.enabled) return false; const d = b.distanceTo(P.pos); this.ropes--; this.rope = { a: P.pos.clone(), b: s.p.clone(), mover: s.m, t: 0, dur: clamp(d / 15, 0.42, 1.25), top: Math.max(P.pos.y, b.y) + 0.7 }; P.gliding = false; P.vel.set(0, 0, 0); P.yaw = Math.atan2(b.x - P.pos.x, b.z - P.pos.z); this.on.rope?.(); return true; }
  /** haul the body to a point, then throw it on */
  fling(to: THREE.Vector3, at: THREE.Vector3) { const P = this.P; this.zip = { to, at: at.clone(), v: Math.max(9, Math.min(16, P.vel.length())), t: 0 }; this.hang = null; P.gliding = false; P.rollT = 0; P.grounded = false; P.mover = null; }
  private zipStep(h: number, wish: THREE.Vector3, L: number) {
    const P = this.P, z = this.zip!; z.t += h; z.v = Math.min(27, z.v + 48 * h); const d = z.to.clone().sub(P.pos), l = d.length(); d.divideScalar(l || 1); this.aim = z.at; const s = z.v * h, o = P.pos.clone(); o.y += 1; const wall = P.ph.raycast(o, d, 0.5 + s, { movers: false }); const flat = Math.hypot(d.x, d.z); P.airTime = 0.2; P.peakY = P.pos.y;
    if (wall || l < 0.5 + s || z.t > 2.4) { this.zip = null; this.aim = null; const out = wall ? 1.5 : clamp(z.v * 0.5, 7.5, 12.5), n = new THREE.Vector3(d.x / (flat || 1), 0, d.z / (flat || 1)); if (!wall && L > 0.3 && wish.dot(n) > -0.2) n.lerp(wish, 0.55).normalize(); P.vel.set(n.x * out, wall ? 2 : 8.6, n.z * out); P.yaw = Math.atan2(n.x, n.z); P.airTime = 0.12; P.leapt(); return; }
    P.pos.addScaledVector(d, s); P.vel.copy(d).multiplyScalar(z.v); if (flat > 0.2) { const y = Math.atan2(d.x, d.z); let q = (y - P.yaw) % TAU; if (q > Math.PI) q -= TAU; if (q < -Math.PI) q += TAU; P.yaw += q * (1 - Math.exp(-14 * h)); }
  }
  refill() { this.ropes = EASE.rope; }

  // ---------------------------------------------------------------- every step
  /** true while one of these moves has the body to itself */
  step(h: number, wish: THREE.Vector3, L: number) {
    const P = this.P; this.cool -= h; if (this.soon > 0) { this.soon -= h; if (P.grounded || P.climb || this.hang || this.kick(wish, L)) this.soon = 0; else if (this.soon <= 0) P.wantGlide = !P.gliding; } if (this.zip) { this.zipStep(h, wish, L); return true; } if (this.rope) { this.ropeStep(h); return true; } this.aim = null; const l = this.hang; if (!l) return false;
    if (l.mover) { if (!l.mover.enabled) { this.drop(); return false; } const D = new THREE.Matrix4().copy(l.mover.prev).invert().premultiply(l.mover.m); l.p.applyMatrix4(D); l.n.transformDirection(D).setY(0).normalize(); }
    l.t += h; const to = L > 0.2 ? -wish.dot(l.n) : 0, tx = l.n.z, tz = -l.n.x, s = L > 0.2 ? wish.x * tx + wish.z * tz : 0; let go = 0;
    if (Math.abs(s) > 0.4 && l.t > 0.18) { const v = Math.sign(s) * 1.35 * h, q = l.p.clone(); q.x += tx * v; q.z += tz * v; const at = q.clone().addScaledVector(l.n, R + 0.05).setY(q.y - HANG); const e = this.ledge(l.n.clone().negate(), HANG - 0.14, HANG + 0.14, 0.3, at); if (e && e.mover === l.mover && e.n.dot(l.n) > 0.8 && this.fits(this.body(e))) { l.p.copy(e.p); l.n.lerp(e.n, 0.3).normalize(); go = Math.sign(s); } }
    l.side += (go - l.side) * Math.min(1, 10 * h); l.push = to > 0.6 && Math.abs(s) < 0.75 && l.t > 0.3 ? l.push + h : 0; const b = this.body(l); const k = 1 - Math.exp(-22 * h); if (l.t < 0.25) P.pos.lerp(b, k); else P.pos.copy(b); P.vel.set(0, 0, 0); const y = Math.atan2(-l.n.x, -l.n.z); let d = (y - P.yaw) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; P.yaw += d * k; P.yawRate = 0; P.airTime = 0; P.grounded = false; P.peakY = P.pos.y;
    if (EASE.tire) { P.endurance -= h / 10; if (P.endurance <= 0) { this.drop(); return true; } } else P.endurance = Math.min(1, P.endurance + h * 0.15); if (l.push > 0.16) this.pullUp(); return true;
  }
  private ropeStep(h: number) {
    const P = this.P, r = this.rope!; r.t += h / r.dur; if (r.mover && !r.mover.enabled) { this.rope = null; return; } const b = r.mover ? r.b.clone().applyMatrix4(r.mover.m) : r.b; this.aim = b.clone().setY(b.y + 0.9); const u = smooth(0, 1, r.t), up = 4 * u * (1 - u); P.pos.lerpVectors(r.a, b, u); P.pos.y += up * Math.max(0.35, r.top - (r.a.y + b.y) / 2) * 0.55; P.vel.set(0, 0, 0); P.airTime = 0.3; P.peakY = P.pos.y;
    if (r.t >= 1) { this.rope = null; this.aim = null; P.pos.copy(b); P.pos.y += 0.02; P.grounded = true; P.mover = r.mover; P.airTime = 0; this.cool = 0.2; this.edge = 9; }
  }
  /** on the ground: remember safe places, and keep the feet from running over an edge. Returns the speed the edge allows */
  ground(h: number, wish: THREE.Vector3, L: number, v: THREE.Vector3, sprint: boolean) {
    const P = this.P; this.lastN = null; this.rest += h; if (this.rest > 9 && this.ropes < EASE.rope) { this.rest = 0; this.ropes++; } this.tSafe -= h; const open = (x: number, z: number, dep: number) => { const q = P.pos.clone(); q.x += x; q.z += z; q.y += 0.35; return !P.ph.raycast(q, DOWN, dep + 0.35); };
    if (this.tSafe <= 0) { this.tSafe = 0.1; let k = 0; for (const [x, z] of [[0.24, 0], [-0.24, 0], [0, 0.24], [0, -0.24]]) if (!open(x, z, 0.3)) k++; if (k >= 3 || !this.safe || P.t - this.safe.t > 1.2) { const m = P.mover, q = P.pos.clone(); this.safe = { p: m ? q.applyMatrix4(m.inv) : q, m, t: P.t }; } }
    const g = EASE.guard && (EASE.everywhere || this.course) ? EASE.guard : 0; if (!g || sprint || P.rollT > 0 || L < 0.05) { this.hold = 0; this.edge = 9; return Infinity; } const sp = Math.hypot(v.x, v.z), dx = wish.x, dz = wish.z; this.n++; if (this.n % 2 === 0) { this.edge = 9; for (const d of [0.1, 0.22, 0.36, 0.55, 0.8, 1.1]) if (open(dx * d, dz * d, 1.25)) { this.edge = d; break; } if (this.edge === 0.1 && open(0, 0, 1.25)) this.edge = 9; /* already half over it */ }
    if (this.edge > 8) { this.hold = 0; return Infinity; } const max = Math.max(0, this.edge - 0.1) * 7; if (max < 0.9) { this.hold += h; if (this.hold > g) { this.hold = 0; if (this.lower(wish)) return 0; if (!this.course) this.hold = -1e3; /* in the city you may walk off; on a course only a jump or a sprint takes you over the edge */ } } if (this.hold < -1) return Infinity; void sp; return max;
  }
  get strength() { return sat(this.ropes / Math.max(1, Math.min(9, EASE.rope))); }
}
