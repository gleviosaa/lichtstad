import * as THREE from 'three';
import type { Game } from './game';
import { tx } from '../ui/text';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Sitting down on a chair, a sofa or a café stool; any step gets the player up again. */
export class Sit {
  on = false; private at = V(0, 0, 0); private from = V(0, 0, 0); private yaw = 0; private back = 0; private h = 0.46; private k = 0; private t = 0; /** something else to do while seated, before getting up */ extra: (() => string | null) | null = null; onUp: (() => void) | null = null;
  /** of the seat */ get height() { return this.h; }
  constructor(private g: Game) {}
  /** p: floor under the seat, h: height of the seat */
  down(p: THREE.Vector3, yaw: number, h: number) { const P = this.g.player; if (this.on || P.driving) return; if (P.biking) P.mount(false); this.from.copy(P.pos); this.back = P.yaw; this.at.copy(p); this.yaw = yaw; this.h = h; this.on = true; this.k = 0; this.t = 0; }
  up() { if (!this.on) return; const g = this.g; this.on = false; g.hold = null; g.hero.seat = null; g.player.teleport(this.from.clone(), this.back); this.extra = null; const f = this.onUp; this.onUp = null; f?.(); }
  prompt(): string | null {
    if (!this.on) return null; const s = this.extra?.(); if (s) return s; const i = this.g.input; if (i.enabled && this.t > 0.6 && i.hit('KeyE')) { this.up(); return null; } return tx('Kalk', 'Stand up');
  }
  /** after the bicycle and before the body is posed */
  update(dt: number) {
    if (!this.on) return; const g = this.g, i = g.input, a = i.axis(); this.t += dt; if (i.enabled && this.t > 0.6 && (Math.hypot(a.x, a.y) > 0.3 || i.hit('Space'))) { this.up(); return; }
    this.k = Math.min(1, this.k + dt * 2.4); const k = this.k * this.k * (3 - 2 * this.k), P = g.player; (g.hold ??= V(0, 0, 0)).lerpVectors(this.from, this.at, k); P.yaw = this.yaw; P.anim = 'ground'; g.life.rest = Math.min(1, g.life.rest + dt / 45); g.life.joy = Math.min(1, g.life.joy + dt / 160);
    const b = 0.006 * Math.sin(g.clock * 1.5), y = 0.92 + (this.h + 0.085 - 0.92) * k; g.hero.seat = { m: new THREE.Matrix4(), hip: V(0, y + b, -0.02 * k), feet: [V(0.12, 0.085, 0.12 + 0.3 * k), V(-0.12, 0.085, 0.12 + 0.26 * k)], hands: [V(0.17, y + 0.12 + b, 0.12 + 0.2 * k), V(-0.17, y + 0.12 + b, 0.12 + 0.2 * k)], back: k };
  }
}
