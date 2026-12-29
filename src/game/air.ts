import type { Game } from './game';
import { G } from '../render/globals';
import { ID } from '../world/heightfield';
import { K } from './fx';
import { terraces } from '../world/street';

const R = Math.random, r = () => R() - 0.5;

/**
 * The small things in the air: leaves the wind picks up, dust in lamp light and sunbeams, summer pollen, breath on a cold
 * morning, steam above a coffee, spray behind tyres. They share the one pool of fx.ts and step back whenever a game effect
 * needs room. Moths around the street lamps live in world/wildlife.ts.
 */
export class Air {
  private t = { leaf: 0, mote: 0, breath: 0, steam: 0, spray: 0 };
  constructor(private g: Game) {}
  update(dt: number) {
    const g = this.g, fx = Math.floor(G.uFx.value); if (fx < 1 || g.fly || g.fx.count > (fx > 2 ? 1500 : 1000)) return;
    const k = [0, 0.4, 1, 1.6][fx], t = this.t, c = g.cam.position, inside = !!g.rooms.inside, night = G.uNight.value, W = G.uWind.value, rain = G.uRain.value, h = g.atmo.hours;
    if (inside) { this.motes(dt * 9 * k, 0.55, 3.2, 0xffe6bf, 0.5); return; }
    // cold: fog, or the hours around sunrise after a clear night
    const cold = Math.max(Math.min(1, G.uMist.value.x / 0.02), h > 2.5 && h < 7.6 ? 0.8 : 0); if (cold > 0.3) this.breath(dt, cold);
    if (rain > 0.1 || G.uWet.value > 0.35) this.spray(dt * k); else {
      if (W.z > 0.35) this.leaves(dt * k * Math.min(3.5, W.z * 1.8));
      if (night < 0.2 && G.uSunDir.value.y > 0.08 && rain < 0.02) this.motes(dt * 13 * k, 0.8, 8, 0xfff3d2, 0.75); }
    if (rain < 0.05) this.steam(dt * k);
    void c; void t;
  }
  /** dust and pollen: seen where light falls on them */
  private motes(n: number, i: number, far: number, col: number, size: number) {
    this.t.mote += n; while (this.t.mote > 1) { this.t.mote--; const c = this.g.cam.position, a = R() * 6.283, d = 0.9 + R() * far, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, y = c.y + r() * 2.2;
      if (!this.g.rooms.inside) { const q = this.g.hf.id(x, z); if (q !== ID.grass && q !== ID.meadow && q !== ID.forest && q !== ID.flower && R() < 0.75) continue; }
      this.g.fx.add({ x, y, z, vx: r() * 0.08, vy: 0.01 + r() * 0.05, vz: r() * 0.08, life: 4 + R() * 4, s0: 0.006 * size + R() * 0.006, s1: 0.006, col, i: i * (0.4 + R()), fade: 0.5, turb: 0.05, drag: 0.6, kind: K.glow }); } }
  /** leaves come loose from a tree upwind and tumble past */
  private leaves(n: number) {
    this.t.leaf += n * 1.1; while (this.t.leaf > 1) { this.t.leaf--; const P = this.g.ph.posts, W = G.uWind.value, h = this.g.hpos; if (!P.length) return; const p = P[Math.floor(R() * P.length)]; if (p.h < 2.5 || Math.hypot(p.x - h.x, p.z - h.z) > 40) continue; const q = this.g.hf.id(p.x + r() * 3, p.z + r() * 3); if (q === ID.asphalt) continue;
      const a = R() * 6.283, d = 0.8 + R() * 2.6; this.g.fx.add({ x: p.x + Math.cos(a) * d, y: p.y + 3.4 + R() * 3, z: p.z + Math.sin(a) * d, vx: W.x * W.z * 1.3 + r() * 0.6, vy: -0.25, vz: W.y * W.z * 1.3 + r() * 0.6, life: 3.4 + R() * 2.5, s0: 0.045 + R() * 0.02, s1: 0.045, col: [0x6f8a34, 0x8a8f3a, 0xa8923c, 0x55732c][Math.floor(R() * 4)], i: 1, kind: K.leaf, grav: 0.42, drag: 0.55, turb: 1.6 * Math.min(1.5, W.z) }); } }
  private puff(x: number, y: number, z: number, yaw: number, k: number) { this.g.fx.add({ x: x - Math.sin(yaw) * -0.16, y, z: z - Math.cos(yaw) * -0.16, vx: Math.sin(yaw) * 0.42, vy: 0.10, vz: Math.cos(yaw) * 0.42, life: 1.1, s0: 0.035, s1: 0.20, col: 0xdfe6ea, i: 1.5, fade: 0.15 * k, drag: 2.6, turb: 0.12, kind: K.smoke }); }
  private breath(dt: number, k: number) {
    const g = this.g, P = g.player; this.t.breath += dt * (P.speed() > 5 ? 0.62 : 0.32); if (this.t.breath < 1) return; this.t.breath = 0; if (!P.driving && g.hero.root.visible) for (let i = 0; i < 3; i++) this.puff(g.hpos.x, g.hpos.y + 1.52, g.hpos.z, P.yaw + r() * 0.3, k);
    let n = 0; for (const w of [...g.people.walk, ...g.people.npc]) { if (n > 5) break; if (Math.hypot(w.x - g.hpos.x, w.z - g.hpos.z) > 12) continue; n++; for (let i = 0; i < 2; i++) this.puff(w.x, w.y + 1.52, w.z, w.yaw + r() * 0.3, k); } }
  private steam(dt: number) {
    const h = this.g.atmo.hours; if (h < 8 || h > 22.5) return; this.t.steam += dt * 7; while (this.t.steam > 1) { this.t.steam--; const L = terraces, q = L.length ? L[Math.floor(R() * L.length)] : null; if (!q || Math.hypot(q[0] - this.g.hpos.x, q[1] - this.g.hpos.z) > 16 || (Math.abs(q[0] * 7 + q[1] * 3) | 0) % 3) continue;
      const c = Math.cos(q[2]), s = Math.sin(q[2]), e = R() < 0.5 ? [0.12, 0.05] : [-0.14, -0.08]; this.g.fx.add({ x: q[0] + e[0] * c + e[1] * s, y: this.g.hf.at(q[0], q[1]) + 0.83, z: q[1] - e[0] * s + e[1] * c, vx: r() * 0.02, vy: 0.16, vz: r() * 0.02, life: 1.3, s0: 0.02, s1: 0.075, col: 0xe8ecee, i: 1.2, fade: 0.13, turb: 0.10, drag: 0.6, kind: K.smoke }); } }
  /** other people's cars; the player's own throws its spray in drive.ts */
  private spray(dt: number) {
    const wet = G.uWet.value, h = this.g.hpos; if (wet < 0.35) return; this.t.spray += dt * 60; const L = this.g.traffic.list.filter((a) => a.kind !== 'bike' && a.v > 4 && Math.abs(a.m.elements[12] - h.x) + Math.abs(a.m.elements[14] - h.z) < 45); if (!L.length) { this.t.spray = 0; return; }
    while (this.t.spray > 1) { this.t.spray--; const a = L[Math.floor(R() * L.length)], e = a.m.elements, sp = Math.min(1, a.v / 13), s = R() < 0.5 ? -0.75 : 0.75, b = a.len * 0.36; if (R() > sp) continue; const fx = -e[8], fz = -e[10], x = e[12] - fx * b + e[0] * s, z = e[14] - fz * b + e[2] * s;
      this.g.fx.add({ x, y: e[13] + 0.12, z, vx: fx * a.v * 0.45 + r() * 0.8, vy: 0.5 + R() * 0.8 * sp, vz: fz * a.v * 0.45 + r() * 0.8, life: 0.6 + R() * 0.3, s0: 0.12, s1: 0.65, col: 0xb9c4ca, i: 1, fade: 0.13 * wet * sp, drag: 1.7, turb: 0.4, kind: K.smoke }); } }
}
