import * as THREE from 'three';
import type { Game } from './game';
import type { Puzzle, Node } from './kit';
import { PH } from './player';
import { EASE } from './ease';

/** Plays a puzzle with the ordinary controls (virtual stick + jump button). If the bot can finish it, a person can. */
export class Bot {
  i = 0; t = 0; tn = 0; tries = 0; log: string[] = []; done = false; failed = false; private air = false; private last = new THREE.Vector3(); private stuck = 0; private back = 0; falls = 0; skips = 0; private drops = 0; hold = 0; private lastY = -1e9;
  constructor(private g: Game, public pz: Puzzle, from = 0) { this.i = from; g.input.virtual = { x: 0, y: 0, jump: false, sprint: false }; }
  target(n: Node, dt = 0) { if (n.m) { const m = n.m, M = new THREE.Matrix4(); const e = m.enabled; m.pose(this.g.ph.time + dt * EASE.clock, M); m.enabled = e; return new THREE.Vector3(...(n.l || [0, 0, 0])).applyMatrix4(M); } return new THREE.Vector3(...n.p!).applyMatrix4(this.pz.m); }
  private solidAt(n: Node, dt: number) { if (!n.m || !n.m.data.timed) return true; const e = n.m.enabled; const M = new THREE.Matrix4(); n.m.pose(this.g.ph.time + dt * EASE.clock, M); const ok = n.m.data.k > 0.95; n.m.enabled = e; return ok; }
  private steer(d: THREE.Vector3, mag: number) { const v = this.g.input.virtual!; const l = Math.hypot(d.x, d.z) || 1; const f = this.g.rig.yaw + Math.PI; const dx = d.x / l, dz = d.z / l; const y = Math.sin(f) * dx + Math.cos(f) * dz, x = -Math.cos(f) * dx + Math.sin(f) * dz; v.x = x * mag; v.y = y * mag; }
  step(dt: number) {
    if (this.done || this.failed) return; const g = this.g, P = g.player, v = g.input.virtual!; this.t += dt; this.tn += dt; const n = this.pz.nodes[this.i]; if (!n) { this.finish(); return; } const T = this.target(n), d = T.clone().sub(P.pos), h = Math.hypot(d.x, d.z);
    const onIt = P.grounded && (n.m ? P.mover === n.m : h < (n.r || 0.75) && Math.abs(d.y) < 0.6) && !P.climb && !P.moves.busy;
    // somebody who climbs well also takes two steps at once
    if (!onIt && P.grounded && !P.climb && !P.moves.busy && !n.until) for (let j = this.i + 1; j < Math.min(this.pz.nodes.length, this.i + 5); j++) { const q = this.pz.nodes[j]; if (q.until || q.how === 'ride') break; if (q.m ? P.mover === q.m : Math.hypot(P.pos.x - this.target(q).x, P.pos.z - this.target(q).z) < (q.r || 0.75) + 0.3 && Math.abs(P.pos.y - this.target(q).y) < 0.4) { this.i = j; this.skips++; return; } }
    if (onIt) { this.lastY = P.pos.y; if (n.until && !n.until(g.ph.time)) { this.steer(d, h > 0.15 ? Math.min(0.4, h) : 0); v.jump = false; this.tn = 0; return; } this.i++; this.tn = 0; this.tries = 0; this.back = 0; v.jump = false; if (this.i >= this.pz.nodes.length) this.finish(); return; }
    if (this.tn > 24) { this.failed = true; this.log.push(`stuck at node ${this.i} ${n.how} target ${T.toArray().map((q) => q.toFixed(1))} me ${P.pos.toArray().map((q) => q.toFixed(1))} grounded ${P.grounded}`); this.release(); return; }
    // fell off: go back to the last lantern, like a player pressing R; in a deep room the picture fades first
    if (P.frozen && g.rooms.busy) { g.rooms.wake(); this.lastY = P.pos.y + 9; P.grounded = true; }
    if (P.grounded && P.pos.y < this.lastY - 1.6) { this.falls++; this.log.push(`fell before node ${this.i} (${T.toArray().map((q) => q.toFixed(1))}) at ${P.pos.toArray().map((q) => q.toFixed(1))}`); let L = -1; this.pz.lanterns.forEach((l, k) => { if (l.node <= this.i) L = k; }); if (this.falls > 14 || L < 0) { this.failed = true; this.release(); return; } const l = this.pz.lanterns[L]; P.teleport(l.p.clone().add(new THREE.Vector3(0, 0.2, 0)), l.yaw); this.i = l.node; this.lastY = l.p.y; this.tn = 0; this.air = false; return; }
    if (P.climb) { this.steer(d, 1); return; }
    if (P.moves.hang) { this.steer(d, 0); v.jump = false; const h = P.moves.hang; if (h.t > 0.3) { const near = this.pz.nodes.slice(this.i, this.i + 5).some((q) => (q.m ? h.mover === q.m : Math.hypot(h.p.x - this.target(q).x, h.p.z - this.target(q).z) < 1.6 && Math.abs(h.p.y - this.target(q).y) < 0.35)); if (near || this.drops > 2) { P.moves.jump(new THREE.Vector3(), 0); this.drops = 0; } else { P.moves.drop(); this.drops++; } } return; } if (P.moves.rope) return;
    if (P.grounded || P.swim) { this.air = false; v.sprint = false;
      if (n.how === 'walk' && !n.m) { /* a straight line may leave the beam: first back to its middle */ const u = d.clone().setY(0).normalize(), o = P.pos.clone().addScaledVector(u, 0.4); o.y += 0.4; const pv = this.pz.nodes[this.i - 1]; if (h > 0.6 && pv && !pv.m && !g.ph.raycast(o, new THREE.Vector3(0, -1, 0), 1.3)) this.back = 0.8; if ((this.back -= dt) > 0 && pv && !pv.m) { const q = this.target(pv).sub(P.pos); if (Math.hypot(q.x, q.z) > 0.12) { this.steer(q, 0.35); return; } this.back = 0; } }
      if ((n.how === 'walk' && !(d.y > 0.6 && this.tn > 2.5)) || n.how === 'ride') { this.steer(d, Math.min(1, Math.max(0.25, h * 1.4))); if (P.pos.distanceTo(this.last) < 0.004 && h > 0.8) this.stuck += dt; else this.stuck = 0; this.last.copy(P.pos); v.jump = this.stuck > 0.35 && this.stuck < 0.6; if (this.stuck > 1.2) this.stuck = 0; return; }
      // already above the step: if that is the floor a later step leads to, go on from there; otherwise walk off, jumping on the spot leads nowhere
      if (d.y < -0.7 && h < 1.9) { for (let j = this.i + 1; j < Math.min(this.pz.nodes.length, this.i + 4); j++) { const q = this.pz.nodes[j]; if (q.until || q.m) break; const t2 = this.target(q); if (Math.abs(t2.y - P.pos.y) < 0.35 && Math.hypot(t2.x - P.pos.x, t2.z - P.pos.z) < 2.4) { this.i = j; this.skips++; this.tn = 0; return; } } if (h < 0.9) { const pv = this.pz.nodes[this.i - 1], a = pv ? this.target(pv).sub(P.pos) : new THREE.Vector3(1, 0, 0); this.steer(a.setY(0), 0.4); v.jump = false; return; } }
      // jump: how long will it take, and can we cover the ground in that time?
      const fl = (dy: number) => { const ap = (PH.JUMP * PH.JUMP) / (2 * PH.GUP); if (dy > ap - 0.04) return PH.JUMP / PH.GUP; return PH.JUMP / PH.GUP + Math.sqrt((2 * (ap - dy)) / PH.GDOWN); };
      let Tf = fl(d.y); const q = this.target(n, Tf + 0.05); const dq = q.clone().sub(P.pos); Tf = fl(dq.y); const hq = Math.hypot(dq.x, dq.z); const grab = dq.y > 1.7; const reach = (P_SP: number) => P_SP * Math.max(0.1, Tf - 0.10); const okH = hq <= reach(PH.RUN) || (hq <= reach(PH.SPRINT) + (this.tn > 2 ? 0.75 : 0)); const under = !!n.m && d.y > 1.3 && dq.y < d.y - 0.25 && h < 2.6; /* a lift on its way down: wait for it, or the head meets its floor */ const ok = okH && !under && dq.y < 2.9 && this.solidAt(n, Tf) && this.solidAt(n, Tf + 0.22) && (!grab || hq < 2.9);
      // right below the step there is no way up: a step back first
      if (dq.y > 0.9 && hq < 1.3) { const o = P.pos.clone(); o.y += 1.0; if (this.back <= 0 && this.tries < 6 && g.ph.raycast(o, new THREE.Vector3(0, 1, 0), dq.y + 1.2, { terrain: false })) { this.back = 0.35; this.tries++; } } if ((this.back -= dt) > 0) { const pv = this.pz.nodes[this.i - 1], a = pv && !pv.m ? this.target(pv).sub(this.target(n)) : d.clone().negate(); this.steer(a.setY(0), 0.8); v.jump = false; return; }
      if (ok && this.tn > 0.12) { v.sprint = hq > reach(PH.RUN) * 0.92; this.steer(dq, 1); v.jump = true; P.jumpPress(); this.air = true; this.hold = 0; return; }
      // walk to the edge nearest to the target, but never over it
      const dir = d.clone().setY(0).normalize(); const o = P.pos.clone().addScaledVector(dir, 0.42); o.y += 0.5; const fh = g.ph.raycast(o, new THREE.Vector3(0, -1, 0), 1.2); const edge = !fh; if (edge) { const m = P.mover; void m; this.steer(dir.clone().negate(), P.speed() > 0.6 ? 0.5 : 0); v.jump = false; } else { this.steer(d, hq > 3 ? 0.55 : 0.3); v.jump = false; } return; }
    // in the air: aim for where the target will be when we come down
    v.jump = P.vel.y > 0; const dyT = P.pos.y - T.y; const vy = P.vel.y; const gd = PH.GDOWN; let tl: number; if (vy > 0) { const tu = vy / PH.GUP, ap = dyT + (vy * vy) / (2 * PH.GUP); tl = tu + Math.sqrt((2 * Math.max(0, ap)) / gd); } else tl = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * gd * dyT))) / gd || 0.05; const q = this.target(n, Math.max(0.02, tl)); const e = q.sub(P.pos); const eh = Math.hypot(e.x, e.z); const want = eh / Math.max(0.09, tl); v.sprint = want > PH.RUN; const top = v.sprint ? PH.SPRINT : PH.RUN; this.steer(e, Math.min(1, eh < 0.08 ? 0.06 : want / top / 1.15 + 0.02)); if (v.sprint) { const s = Math.min(1, want / top); const l = Math.hypot(v.x, v.y) || 1; v.x *= s / l; v.y *= s / l; }
    /* coming down onto the step: a light hand on the stick, so the hands do not reach for something else */ if (vy < 0 && dyT > 0.2 && dyT < 2 && eh < 0.9) { const l = Math.hypot(v.x, v.y); if (l > 0.27) { v.x *= 0.27 / l; v.y *= 0.27 / l; } }
  }
  private release() { this.g.input.virtual = null; }
  private finish() { this.done = true; this.release(); }
}
/** run headless at high speed; returns a report line */
export function runBot(g: Game, pz: Puzzle, max = 400, from = 0) {
  if (pz.auto && !pz.solved && !pz.free) for (let i = 0; i < 3000 && !pz.auto(); i++) pz.tick?.(i / 60, 1 / 60);
  const L = [...pz.lanterns].reverse().find((l) => l.node <= from) || pz.lanterns[0]; g.player.teleport(L.p.clone().add(new THREE.Vector3(0.0, 0.2, 0.0)), L.yaw); const b = new Bot(g, pz, L.node); let t = 0, far = 0; g.player.moves.course = true; g.player.moves.catches = 0; const h = 1 / 60;
  while (!b.done && !b.failed && t < max) { b.step(h); g.input.poll(); g.player.update(h, g.input, g.rig.yaw); pz.tick?.(t, h); g.input.end(); t += h; far = Math.max(far, b.i); }
  g.input.virtual = null; return { id: pz.id, ok: b.done, t: +t.toFixed(1), node: far, of: pz.nodes.length, falls: b.falls, caught: g.player.moves.catches, skips: b.skips, level: EASE.level, log: b.log.slice(-6) };
}
