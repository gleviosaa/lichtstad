import * as THREE from 'three';
import { Geo, archMat } from '../world/geo';
import type { Hero } from './hero';
import type { Player } from './player';
import { clamp, damp } from '../core/noise';

type V3 = [number, number, number];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const make = (f: (g: Geo) => void) => { const g = new Geo(); g.solid = false; g.shadow = false; g.sleek = true; f(g); const m = new THREE.Mesh(Geo.mk(g.arch), archMat()); m.castShadow = true; (m as any).maxCascade = 2; return m; };
const RW = 0.345, AX = [V(0, RW, -0.56), V(0, RW, 0.60)], BB = V(0, 0.30, -0.06), PED = 0.172;
const PAINT = 0x16181a, CHROME = 0xcfd4d6, RED = 0xb8482a;

/** 28 inch wheel around its own hub: tyre, rim, hub, 32 crossed spokes */
const wheel = () => make((g) => {
  const ring = (r: number, y = 0) => Array.from({ length: 41 }, (_, i) => V(y, Math.sin((i / 40) * 6.2832) * r, Math.cos((i / 40) * 6.2832) * r));
  g.use('leather', 0x17181a); g.tube(ring(RW - 0.022), 0.022, 9, { closed: true }); g.use('metal', CHROME); g.tube(ring(RW - 0.052), 0.012, 6, { closed: true }); g.strut([-0.045, 0, 0], [0.045, 0, 0], 0.019, 12);
  for (let i = 0; i < 32; i++) { const a = (i / 32) * 6.2832, b = a + (i % 4 < 2 ? 0.75 : -0.75), s = i % 2 ? 0.034 : -0.034; g.strut([s, Math.sin(b) * 0.022, Math.cos(b) * 0.022], [0, Math.sin(a) * (RW - 0.055), Math.cos(a) * (RW - 0.055)], 0.0014, 3); }
});
/** mudguard: a thin strip that follows the tyre from angle a0 to a1 */
const guard = (g: Geo, c: THREE.Vector3, a0: number, a1: number) => { const n = 18, R = RW + 0.028; for (let i = 0; i < n; i++) { const p = (k: number) => a0 + ((a1 - a0) * k) / n; const A = p(i), B = p(i + 1); for (const x of [-0.021, 0, 0.021]) g.strut(V(x, c.y + Math.sin(A) * (R - Math.abs(x) * 0.35), c.z + Math.cos(A) * (R - Math.abs(x) * 0.35)), V(x, c.y + Math.sin(B) * (R - Math.abs(x) * 0.35), c.z + Math.cos(B) * (R - Math.abs(x) * 0.35)), 0.0125, 5); } };

/** The Lamplighter's Dutch roadster: B to mount, W to pedal, Shift to stand on it. */
export class Bike {
  group = new THREE.Group(); private steer = new THREE.Group(); private wh: THREE.Mesh[] = []; private crank!: THREE.Mesh; private ped: THREE.Mesh[] = []; private roll = 0; private ang = 0; private st = 0; private lean = 0; private k = 0; on = false;
  constructor() {
    const frame = make((g) => {
      const s = V(0, 0.80, -0.255), sp = V(0, 0.90, -0.285), h0 = V(0, 0.90, 0.36), h1 = V(0, 0.70, 0.415); g.use('plaster', PAINT);
      g.strut(BB, s, 0.017, 12); g.strut(BB, V(0, 0.735, 0.405), 0.019, 12); g.strut(V(0, 0.74, -0.237), V(0, 0.865, 0.37), 0.016, 12); g.strut(h0, h1, 0.021, 12); for (const x of [-0.05, 0.05]) { g.strut(V(x, RW, -0.56), V(x * 0.6, 0.30, -0.10), 0.010, 8); g.strut(V(x, RW, -0.56), V(x * 0.4, 0.77, -0.25), 0.009, 8); }
      guard(g, AX[0], 0.55, 3.35); g.use('metal', CHROME); g.strut(s, sp, 0.013, 10);
      // sprung leather saddle
      g.use('leather', 0x6b3f22); g.push().at(0, 0.945, -0.30); g.sphere(0, 0, -0.055, 0.105, 18, { squash: 0.36 }); g.sphere(0, 0.004, 0.06, 0.05, 14, { squash: 0.5 }); g.sphere(0, 0.006, 0.125, 0.03, 12, { squash: 0.6 }); g.pop(); g.use('metal', CHROME); for (const x of [-0.06, 0.06]) g.strut(V(x, 0.875, -0.37), V(x, 0.925, -0.37), 0.014, 8);
      // closed chain case, carrier with a rolled blanket, stand, rear lamp
      g.use('plaster', 0x202327); g.box(0.052, 0.255, -0.30, 0.022, 0.135, 0.56, { bevel: 0.01 }); g.use('metal', 0x24282a); for (const x of [-0.06, 0, 0.06]) g.strut(V(x, 0.735, -0.40), V(x, 0.735, -0.83), 0.006, 6); for (const z of [-0.42, -0.62, -0.82]) g.strut(V(-0.065, 0.735, z), V(0.065, 0.735, z), 0.006, 6); for (const x of [-0.06, 0.06]) g.strut(V(x, 0.735, -0.76), V(x, RW, -0.56), 0.005, 6); g.strut(V(-0.055, RW - 0.03, -0.54), V(-0.09, 0.40, -0.86), 0.008, 6);
      g.use('plaster', RED); g.strut(V(-0.17, 0.80, -0.62), V(0.17, 0.80, -0.62), 0.062, 16); g.use('leather', 0x4a2c1a); for (const x of [-0.10, 0.10]) g.strut(V(x - 0.012, 0.80, -0.62), V(x + 0.012, 0.80, -0.62), 0.065, 16); g.use('plaster', 0xd0271c, 1.2); g.box(0, 0.50, -0.908, 0.045, 0.06, 0.02, { bevel: 0.006 });
    });
    const bar = make((g) => {
      const o = AX[1]; g.use('plaster', PAINT); for (const x of [-0.045, 0.045]) { g.strut(V(x, 0, 0), V(x, 0.33, -0.150), 0.011, 8); } g.strut(V(-0.05, 0.335, -0.152), V(0.05, 0.335, -0.152), 0.014, 8); g.strut(V(0, 0.33, -0.15), V(0, 0.56, -0.240), 0.015, 10); g.push().at(0, -o.y, -o.z); guard(g, o, 0.35, 2.75); g.pop();
      g.use('metal', CHROME); g.strut(V(0, 0.56, -0.240), V(0, 0.70, -0.290), 0.012, 10); const bend = (k: number): V3[] => [[0, 0.70, -0.285], [k * 0.10, 0.715, -0.262], [k * 0.20, 0.725, -0.275], [k * 0.27, 0.72, -0.34], [k * 0.285, 0.71, -0.45], [k * 0.285, 0.70, -0.535]]; for (const k of [-1, 1]) { const c = new THREE.CatmullRomCurve3(bend(k).map((q) => V(...q))).getPoints(20); g.use('metal', CHROME); g.tube(c, 0.0105, 8); g.use('leather', 0x5a3520); g.strut(V(k * 0.285, 0.708, -0.46), V(k * 0.285, 0.70, -0.555), 0.0165, 10); }
      // bell and brass lamp
      g.use('brass', 0xd8ac58); g.sphere(-0.13, 0.755, -0.262, 0.027, 14, { squash: 0.8 }); g.push().at(0, 0.475, -0.12); g.sphere(0, 0, 0, 0.055, 18); g.pop(); g.use('plaster', 0xffe6bb, 2.2); g.sphere(0, 0.475, -0.092, 0.042, 16);
    });
    this.crank = make((g) => { g.use('metal', CHROME); g.strut(V(-0.085, 0, 0), V(0.085, 0, 0), 0.012, 10); for (const k of [-1, 1]) g.strut(V(k * 0.085, 0, 0), V(k * 0.092, 0, k * PED), 0.010, 8); }); this.crank.position.copy(BB);
    for (const k of [1, -1]) { const p = make((g) => { g.use('metal', 0x2a2e30); g.box(k * 0.055, -0.011, 0, 0.085, 0.022, 0.07, { bevel: 0.004 }); g.use('plaster', 0xe08a20, 0.4); g.box(k * 0.055, -0.007, 0.036, 0.05, 0.013, 0.004); }); this.ped.push(p); }
    const f = wheel(), r = wheel(); this.wh = [r, f]; r.position.copy(AX[0]); this.steer.position.copy(AX[1]); this.steer.add(bar, f); this.group.add(frame, r, this.steer, this.crank, ...this.ped);
    this.group.visible = false;
  }
  /** distance rolled drives wheels and pedals; the rider's feet and hands follow the parts they hold */
  update(dt: number, P: Player, hero: Hero) {
    this.on = P.biking; this.k = damp(this.k, this.on ? 1 : 0, 12, dt); this.group.visible = this.k > 0.05; const v = P.speed(), G = this.group; if (!this.group.visible) { hero.seat = null; return; }
    G.scale.setScalar(this.on ? Math.min(1, 0.6 + this.k * 0.42) : this.k); this.roll += (v * dt) / RW; const drive = P.pedal; this.ang += drive * Math.min(9.5, 2.2 + v * 0.62) * dt; const ang = this.ang; for (const w of this.wh) w.rotation.x = this.roll; this.crank.rotation.x = ang;
    this.st = damp(this.st, clamp(P.yawRate * (v < 3 ? 0.42 : 1.1 / Math.max(3, v)), -0.6, 0.6), 9, dt); this.steer.rotation.set(0, this.st, 0); this.lean = damp(this.lean, P.grounded ? clamp(-P.yawRate * v * 0.075, -0.42, 0.42) : 0, 7, dt);
    const slope = P.grounded ? -Math.asin(clamp(P.groundN.z * Math.cos(P.yaw) + P.groundN.x * Math.sin(P.yaw), -0.6, 0.6)) : clamp(-P.vel.y * 0.03, -0.35, 0.3); G.rotation.set(damp(G.rotation.x, -slope, 9, dt), 0, this.lean); const s = Math.sin(ang), c = Math.cos(ang); const foot = (k: number) => V(k * 0.092, BB.y - s * PED * k, BB.z + c * PED * k);
    this.ped[0].position.copy(foot(1)); this.ped[1].position.copy(foot(-1)); G.updateMatrix(); const m = G.matrix; const hand = (k: number) => V(k * 0.285, 0.72, -0.51).applyAxisAngle(V(0, 1, 0), this.st).add(AX[1]);
    hero.seat = this.on ? { m, hip: V(0, 1.03 + (P.standing ? 0.10 : 0) + Math.abs(s) * 0.008, -0.27 + (P.standing ? 0.16 : 0)), feet: [foot(1).add(V(0.055, 0.075, -0.045)), foot(-1).add(V(-0.055, 0.075, -0.045))], hands: [hand(1), hand(-1)] } : null;
  }
}
