import * as THREE from 'three';
import type { Game } from './game';
import type { Halt, Train } from './rail';
import type { Walker } from './people';
import { TRAIN_DOOR, TRAIN_W } from '../world/train';
import { inStop, STOP, stopSD, stopXZ } from '../world/stop-data';
import { clamp, damp } from '../core/noise';

type P2 = [number, number];
interface Trek { w: Walker; to: P2[]; inn: boolean; wait: number; y: number; chk: number; turn: number; stuck: number; best: number }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const FLIP = new THREE.Matrix4().makeRotationY(Math.PI), M = new THREE.Matrix4(), V = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);

/** Passengers: whoever waits on the platform steps into the train that stops there, and others get off and walk to the stairs. */
export class Boarding {
  private treks: Trek[] = []; private done = new Map<number, string>(); boarded = 0; alighted = 0;
  constructor(private g: Game) {}
  /** the doors on the platform side: the sill, the way out, the way along the coach */
  private doors(t: Train) { const o: { p: THREE.Vector3; o: THREE.Vector3; a: THREE.Vector3 }[] = []; t.kinds.forEach((k, c) => { const m = t.mats[c]; if (!m) return; M.copy(m); const last = c === t.kinds.length - 1; if (last) M.multiply(FLIP); const s = last ? -t.side : t.side; for (const z of TRAIN_DOOR[k]) o.push({ p: new THREE.Vector3((s * TRAIN_W) / 2, 0.95, z).applyMatrix4(M), o: new THREE.Vector3(s, 0, 0).transformDirection(M), a: new THREE.Vector3(0, 0, 1).transformDirection(M) }); }); return o; }
  private floor(x: number, y: number, z: number) { const h = this.g.ph.raycast(new THREE.Vector3(x, y + 1.1, z), DOWN, 3.4, { movers: false }); return h ? h.point.y : NaN; }
  update(dt: number) {
    const g = this.g; if (!g.people.ready) return; const H = g.hpos;
    for (const t of g.traffic.rail.list) {
      if (t.state !== 'open' || t.door < 0.55 || !t.stops[0]) continue; const h = t.stops[0].halt, key = h.name + h.x; if (this.done.get(t.id) === key || Math.hypot(h.x - H.x, h.z - H.z) > 130) continue; this.done.set(t.id, key); const D = this.doors(t); if (!D.length) continue; let last = 0;
      for (const w of g.people.walk) { if (!w.data.rail || w.data.play || w.data.gone || (w.data.rail as Halt) !== h || Math.random() < 0.12) continue; let b = D[0], bd = 1e9; for (const d of D) { const l = Math.hypot(d.p.x - w.x, d.p.z - w.z); if (l < bd) { bd = l; b = d; } } if (bd > 26) continue; const s = Math.random() < 0.5 ? 1 : -1, wait = Math.random() * 2.2; last = Math.max(last, wait + bd / 1.4 + 2); this.send(w, [[b.p.x + b.o.x * 1.0, b.p.z + b.o.z * 1.0], [b.p.x - b.o.x * 0.75, b.p.z - b.o.z * 0.75], [b.p.x - b.o.x * 0.95 + b.a.x * 2 * s, b.p.z - b.o.z * 0.95 + b.a.z * 2 * s]], true, wait); }
      if (last) t.dwell = Math.max(t.dwell, Math.min(16, last));
      const n = Math.min(6, Math.floor(Math.random() * 3 + (h.big ? 2 : 1))); for (let i = 0; i < n; i++) { const b = D[Math.floor(Math.random() * D.length)], s = Math.random() < 0.5 ? 1 : -1, x = b.p.x - b.o.x * 0.95 + b.a.x * 1.9 * s, z = b.p.z - b.o.z * 0.95 + b.a.z * 1.9 * s, w = g.people.recruit(Math.random() < 0.5 ? 'commuter' : 'stroll', x, z, Math.atan2(b.o.x, b.o.z)); w.y = b.p.y; w.pace = 1.2 + Math.random() * 0.4; this.alighted++; this.send(w, [[b.p.x - b.o.x * 0.7, b.p.z - b.o.z * 0.7], [b.p.x + b.o.x * 1.3, b.p.z + b.o.z * 1.3], ...this.out(h, b.p.x + b.o.x * 1.9, b.p.z + b.o.z * 1.9)], false, 0.5 + i * 0.9 + Math.random()); }
    }
    if (this.done.size > 40) this.done.clear(); this.treks = this.treks.filter((k) => g.people.walk.includes(k.w));
    for (const k of this.treks) if (k.w.data.aboard) { const i = g.people.walk.indexOf(k.w); if (i >= 0) g.people.walk.splice(i, 1); this.boarded++; }
  }
  /** from the platform edge to the way out */
  private out(h: Halt, x: number, z: number): P2[] {
    if (inStop(x, z)) { const [s, d] = stopSD(x, z), f = d > STOP.mid ? 1 : -1, j = (Math.random() - 0.5) * 0.5, L = STOP.mid + f * (2.35 + j * 0.4); return [stopXZ(s + 1.5, L), stopXZ(28.6, L), stopXZ(30.6, STOP.mid + f * 0.75 + j), stopXZ(STOP.door + 5.6, STOP.mid + f * 0.7 + j)] as P2[]; }
    /* Centraal: the glazed heads of the stairs */ const tx = 0.9761, tz = -0.2172, X = Math.abs(x - 500) < Math.abs(x - 528) ? 500 : 528, side = X + (x < X ? -6.4 : 6.4), u = (side - x) / tx; return [[x + tx * u, z + tz * u], [x + tx * u + h.px * 0.9, z + tz * u + h.pz * 0.9]];
  }
  private send(w: Walker, to: P2[], inn: boolean, wait: number) { const k: Trek = { w, to, inn, wait, y: w.y, chk: 0, turn: 0, stuck: 0, best: 1e9 }; delete w.data.y; w.data.play = (q: Walker, dt: number) => this.walk(k, q, dt); this.treks.push(k); }
  private walk(k: Trek, w: Walker, dt: number) {
    const g = this.g, D = w.data, H = g.hpos; if ((k.wait -= dt) > 0) { D.sp = 0; w.v = 0; return; } const q = k.to[0];
    if (!q) { if (k.inn) { D.aboard = true; return; } /* on the street they are like anybody else */ delete D.play; D.gone = !inStop(w.x, w.z) || w.y > 6; w.mode = 'idle'; D.home = w.h; if (D.gone) { D.y = w.y; D.stay = 1e9; } else D.stay = 0.2; w.v = 0; g.people.act(w, D.gone ? 'phone' : 'idle'); return; }
    const inside = k.inn ? k.to.length <= 2 : k.to.length > 3 || (k.to.length === 3 && !inStop(w.x, w.z)); const dx = q[0] - w.x, dz = q[1] - w.z, l = Math.hypot(dx, dz); if (l < (k.to.length > 1 ? 0.35 : 0.2)) { k.to.shift(); k.best = 1e9; k.stuck = 0; return; }
    if ((k.chk -= dt) < 0) { k.chk = 0.14; const f = this.floor(w.x + Math.sin(w.h) * 0.15, w.y, w.z + Math.cos(w.h) * 0.15); if (Number.isFinite(f) && !inside && f > w.y - 1.2) k.y = f; const a0 = Math.atan2(dx, dz); k.turn = 0; if (!inside) for (const a of [0, 0.55, -0.55, 1.1, -1.1]) { const x = w.x + Math.sin(a0 + a) * 0.62, z = w.z + Math.cos(a0 + a) * 0.62; if (!g.ph.overlaps(V.set(x, k.y + 0.42, z), 0.24, 1.2)) { k.turn = a; break; } } }
    const face = Math.atan2(dx, dz) + k.turn, dh = wrap(face - w.h); w.h += clamp(dh, -5 * dt, 5 * dt); const near = Math.hypot(H.x - w.x - Math.sin(w.h) * 0.6, H.z - w.z - Math.cos(w.h) * 0.6) < 0.55 && Math.abs(H.y - w.y) < 1; const vt = near ? 0 : w.pace * (Math.abs(dh) > 1 ? 0.25 : 1) * (k.inn && !inside ? 1.15 : 1);
    w.v = damp(w.v, vt, vt > w.v ? 3 : 7, dt); const x0 = w.x, z0 = w.z; w.x += Math.sin(w.h) * w.v * dt; w.z += Math.cos(w.h) * w.v * dt; w.y = damp(w.y, k.y, 14, dt); D.sp = Math.hypot(w.x - x0, w.z - z0) / dt; D.talk = 0; if (l < k.best - 0.25) { k.best = l; k.stuck = 0; } else if ((k.stuck += dt) > 8) { k.to.shift(); k.best = 1e9; k.stuck = 0; }
    g.people.act(w, w.v > 0.25 ? 'walk' : 'idle', 0.25);
  }
}
