import type { Game } from './game';
import { smooth } from '../core/noise';
import { tx } from '../ui/text';

type Pair = [string, string]; type Kind = 'drift' | 'miss' | 'air';
const NAME: Record<Kind, Pair> = { drift: ['Kayış', 'Drift'], miss: ['Kıl payı', 'Close call'], air: ['Uçuş', 'Air'] };
/** Points for driving with style: sliding, passing others closely at speed, leaving the ground. Things done within three seconds of each other multiply; a crash loses the chain. */
export class Stunts {
  /** what the screen shows */ line = ''; /** the best chain so far */ best = 0; on: { bank?: (n: number, best: boolean) => void; miss?: (x: number, y: number, z: number, car: boolean) => void; lost?: () => void } = {};
  private sum = 0; private times = 0; private wait = 0; private last: Kind | null = null; private cur = 0; private flew = 0; private near = new Map<number, { d: number; rel: number }>(); private show = 0;
  constructor(private g: Game) {}
  private add(k: Kind, n: number) { if (this.last !== k || k === 'miss') { this.times++; this.last = k; } this.sum += n; this.cur = 3; }
  /** the car hit something */
  bump(k: number) { if (this.sum <= 0 || k < 0.08) return; const was = this.sum; this.clear(); if (was < 40) return; this.show = 1.6; this.line = tx('Zincir koptu', 'Chain lost'); this.on.lost?.(); }
  clear() { this.sum = 0; this.times = 0; this.last = null; this.cur = 0; this.wait = 0; this.near.clear(); this.flew = 0; }
  update(dt: number) {
    const D = this.g.drive; if (!D.driving) { if (this.sum) this.clear(); if (this.line) this.line = ''; return; }
    const v = Math.abs(D.v), sp = D.pace, drift = Math.abs(D.drift);
    if (sp > 7 && drift > 0.2 && D.flight <= 0.02 && D.v > 0) this.add('drift', sp * smooth(0.2, 0.75, drift) * dt * 5);
    if (D.flight > 0) this.flew = D.flight; else if (this.flew) { if (this.flew > 0.4) this.add('air', Math.round(this.flew * 130)); this.flew = 0; }
    /* passing others: the moment the gap starts to grow again counts */
    if (v > 9) { const C = D.rig!.car, fx = Math.sin(D.yaw), fz = Math.cos(D.yaw); for (const a of this.g.traffic.list) { const dx = a.p.x - D.pos.x, dz = a.p.z - D.pos.z; if (dx * dx + dz * dz > 400) { this.near.delete(a.id); continue; } if (Math.abs(a.p.y - D.pos.y) > 1.5) continue; const along = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx), gap = side - (C.W + a.wid) / 2, over = Math.abs(along) < (C.L + a.len) / 2; const ax = Math.sin(a.h) * a.v, az = Math.cos(a.h) * a.v, rel = Math.hypot(fx * D.v - ax, fz * D.v - az); const w = this.near.get(a.id); if (over && gap < 1.2 && rel > 8) { if (!w) this.near.set(a.id, { d: gap, rel }); else { w.d = Math.min(w.d, gap); w.rel = Math.max(w.rel, rel); } } else if (w && !over) { this.near.delete(a.id); if (D.sinceHit > 1) { this.add('miss', Math.round((30 + w.rel * 2.2) * smooth(1.5, 0.2, w.d) + 10)); this.on.miss?.(a.p.x, a.p.y + 1, a.p.z, a.kind !== 'train'); } } } } else this.near.clear();
    this.cur -= dt; this.show -= dt; const x = Math.min(8, this.times);
    if (this.sum >= 15) { if (this.cur <= 0) { const n = Math.round(this.sum) * x; this.clear(); if (n >= 60) { const b = n > this.best; if (b) this.best = n; this.show = 2.4; this.line = `+${n}${b ? tx(' · en iyisi', ' · your best') : ''}`; this.on.bank?.(n, b); } else this.line = ''; } else { this.line = `${tx(...NAME[this.last!])}  ${Math.round(this.sum)}${x > 1 ? ` × ${x}` : ''}`; this.show = 0.1; } } else if (this.cur <= 0 && this.sum) this.clear();
    if (this.show <= 0 && !this.sum && this.line) this.line = '';
  }
}
