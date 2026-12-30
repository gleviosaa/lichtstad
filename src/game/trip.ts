import * as THREE from 'three';
import type { Game } from './game';
import type { Train } from './rail';
import { HALL, TRAIN_DOOR, TRAIN_W } from '../world/train';
import { rowsOf, SEAT, trainCabin } from '../world/cabin';
import { damp } from '../core/noise';
import { BusRide } from './busride';
import { Lift } from './lift';
import { Cab } from './cab';
import { byHand, tx } from '../ui/text';

const FLIP = new THREE.Matrix4().makeRotationY(Math.PI), _v = new THREE.Vector3();
/** A ride on the Sprinter between Eindhoven Centraal and Strijp-S: get in at an open door, look out of the window or watch from outside, get off at the next stop. */
export class Trip {
  private t: Train | null = null; private c = 0; private from = ''; private said = 0; private cand: { t: Train; c: number } | null = null; private m = new THREE.Matrix4(); private row = 0; private sd = 1; private h = 0; private cabin: THREE.Mesh | null = null;
  /** 0 from outside, 1 at the window */ view = 1; pos = new THREE.Vector3(); rides = 0;
  on: { toast?: (s: string) => void; /** arrive at once */ skip?: (p: THREE.Vector3, yaw: number, name: string, /** look for a spot with space around it */ roomy?: boolean) => void; end?: () => void } = {};
  bus: BusRide; /** in a friend's car */ lift: Lift; /** called by phone */ cab: Cab;
  constructor(private g: Game) { const o = { pos: this.pos, view: () => this.view, toast: (s: string) => this.on.toast?.(s) }; this.bus = new BusRide(g, o); this.lift = new Lift(g, o); this.cab = new Cab(g, o); this.cab.onSkip = (p, y, n) => { this.on.skip?.(p, y, n, true); }; }
  get riding() { return !!this.t || !!this.bus.a || !!this.lift.who || this.cab.in; } get speed() { return this.t?.v ?? this.bus.a?.v ?? (this.cab.in ? this.cab.speed : this.lift.speed); } get train() { return this.t; } get coach() { return this.c; }
  /** where a coach stands, the last one turned round */ coachOf(t: Train, c: number) { return this.frame(t, c, this.m2) ? this.m2 : null; } private m2 = new THREE.Matrix4();
  /** Enter jumps to the next stop */ get skips() { return !!this.t || !!this.bus.a || this.cab.in; }
  private get rail() { return this.g.traffic.rail; }
  /** the next station of a train, after the one it stands at */
  private next(t: Train) { return t.stops[t.state === 'run' ? 0 : 1]?.halt ?? null; }
  /** the coach as it is drawn: the last one runs backwards */
  private frame(t: Train, c: number, o: THREE.Matrix4) { const m = t.mats[c]; if (!m) return false; o.copy(m); if (c === t.kinds.length - 1) o.multiply(FLIP); return true; }
  private doors(t: Train, f: (c: number, p: THREE.Vector3, out: THREE.Vector3) => void) { t.kinds.forEach((k, c) => { if (!this.frame(t, c, this.m)) return; const s = c === t.kinds.length - 1 ? -t.side : t.side; for (const z of TRAIN_DOOR[k]) f(c, new THREE.Vector3((s * TRAIN_W) / 2, 0.95, z).applyMatrix4(this.m), new THREE.Vector3(s, 0, 0).transformDirection(this.m)); }); }
  prompt(): string | null {
    this.cand = null; const P = this.g.player; if (this.cab.in) return this.cab.prompt(); if (this.lift.who) return this.lift.prompt(); if (this.bus.a) return this.bus.prompt(); if (this.t) { const t = this.t; return t.state === 'open' && t.door > 0.6 ? tx('Trenden in', 'Get off') : null; } if (P.driving || !P.grounded || P.swim) return null;
    for (const t of this.rail.list) { if (t.state !== 'open' || t.door < 0.5 || t.p.distanceToSquared(P.pos) > 14400) continue; let bd = 1.9; this.doors(t, (c, p) => { const d = Math.hypot(p.x - P.pos.x, p.z - P.pos.z); if (d < bd && Math.abs(p.y - P.pos.y) < 1.6) { bd = d; this.cand = { t, c }; } }); if (this.cand) { const n = this.next(t); if (n) return tx(`Trene bin: ${n.name}`, `Board the train to ${n.name}`); this.cand = null; return '!' + (t.stops[0]?.halt.big ? tx('Bu tren şehirden çıkıyor. Strijp-S için sarı kapılı Sprinter’ı bekle', 'This train leaves the city. Wait for the Sprinter to Strijp-S') : tx('Bu tren Den Haag’a gidiyor. Merkeze dönen tren karşı kenardan kalkar', 'This train goes on to Den Haag. The one back to the centre stops across the platform')); } }
    return this.cab.prompt() ?? this.lift.prompt() ?? this.bus.prompt();
  }
  /** E: in or out */
  use() { const g = this.g; if (this.cab.in || (!this.riding && !this.cand && this.cab.ready)) return this.cab.use(); if (this.lift.who || (!this.t && !this.bus.a && !this.cand && this.lift.ready)) return this.lift.use(); if (this.bus.a || (!this.t && !this.cand)) return this.bus.use(); if (this.t) { g.rooms.fade(() => this.leave()); return true; } const q = this.cand; if (!q || g.rooms.busy) return false; q.t.dwell = Math.max(q.t.dwell, 4); g.rooms.fade(() => this.board(q.t, q.c)); return true; }
  private board(t: Train, c: number) {
    const g = this.g, P = g.player; if (P.biking) P.mount(false); this.t = t; this.c = c; this.from = t.stops[0]?.halt.name ?? ''; this.said = 0; t.dwell = g.friends.share.wait(P.pos, 30) ? 14 : Math.min(t.dwell, 5); P.driving = true; P.vel.set(0, 0, 0); const R = rowsOf(t.kinds[c]); this.row = R[0] ?? 0; this.sd = -(c === t.kinds.length - 1 ? -t.side : t.side); this.h = t.h; g.rig.dist = 8; this.rides++; this.look(); this.follow();
    this.on.toast?.(byHand(tx('C ile dışarıdan bak, Enter ile yolu atla', 'C looks from outside, Enter skips the ride')));
  }
  /** turn the eyes: out of the window and a little ahead, or from behind the train */
  private look() { const g = this.g, t = this.t!, r = g.rig; if (this.view) { this.frame(t, this.c, this.m); const s = _v.set(this.sd * 0.86, 0, -0.5).transformDirection(this.m); r.yaw = Math.atan2(-s.x, -s.z); r.pitch = 0.04; } else { r.yaw = t.h + Math.PI + 0.45; r.pitch = 0.16; } r.snap(); }
  private follow() {
    const g = this.g, t = this.t!, P = g.player; if (!this.frame(t, this.c, this.m)) return; this.pos.set(0, 1.0, 0).applyMatrix4(this.m); P.pos.copy(this.pos); P.prev.copy(this.pos); P.yaw = t.h; P.anim = 'ground'; P.grounded = true; (g.hold ??= new THREE.Vector3()).copy(this.pos); g.hpos.copy(this.pos);
    const sway = Math.min(1, t.v / 18), k = g.clock; if (this.view) { const e = _v.set(this.sd * (SEAT.x - 0.12), SEAT.y + Math.sin(k * 7.3) * 0.0035 * sway, this.row - 0.14 + Math.sin(k * 3.1) * 0.004 * sway).applyMatrix4(this.m); g.rig.eye = (g.rig.eye ?? new THREE.Vector3()).copy(e); } else g.rig.eye = null;
    const kind = t.kinds[this.c]; if (this.view) { const m = trainCabin(kind); if (this.cabin !== m) { if (this.cabin) this.rail.group.remove(this.cabin); this.rail.group.add((this.cabin = m)); } m.matrix.copy(this.m); m.matrixWorld.copy(this.m); m.visible = true; } else if (this.cabin) this.cabin.visible = false;
  }
  /** after the trains have moved */
  update(dt: number) {
    const g = this.g, t = this.t, inp = g.input; if (this.cab.active) { if (this.cab.in && inp.enabled && !g.rooms.busy && inp.hit('KeyC')) { this.view = this.view ? 0 : 1; this.cab.look(); } this.cab.update(dt); if (this.cab.in) return; } if (this.lift.who) { if (inp.enabled && !g.rooms.busy && inp.hit('KeyC')) { this.view = this.view ? 0 : 1; this.lift.look(); } this.lift.update(); return; } if (this.bus.a) { if (inp.enabled && !g.rooms.busy && inp.hit('KeyC')) { this.view = this.view ? 0 : 1; this.bus.look(); } this.bus.update(); return; } if (!t) return; if (!this.rail.list.includes(t)) { const H = this.rail.halts.find((h) => h.name !== this.from)!; this.drop(); g.player.teleport(this.floor(H.x + H.px * 3.4, g.hf.at(H.x, H.z) + 2.4, H.z + H.pz * 3.4), 0); return; }
    let d = t.h - this.h; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; this.h = t.h; if (this.view) g.rig.yaw += d; this.follow(); if (this.view) g.cam.fov = damp(g.cam.fov, g.rig.fov + 6, 5, 1 / 60);
    const n = this.next(t); if (t.state === 'run' && !(this.said & 1) && t.v > 4 && n) { this.said |= 1; this.on.toast?.(`Volgende station: ${n.name}`); } if (t.state === 'open' && t.stops[0] && t.stops[0].halt.name !== this.from) { t.dwell = Math.max(t.dwell, 4); if (!(this.said & 2)) { this.said |= 2; g.feats.add('train'); this.on.toast?.(`Station ${t.stops[0].halt.name}`); } }
    if (!inp.enabled || g.rooms.busy) return; if (inp.hit('KeyC')) { this.view = this.view ? 0 : 1; this.look(); this.follow(); } if (inp.hit('Enter') && n && t.state === 'run' && this.on.skip) { const H = n, x = H.x + H.px * 3.4, z = H.z + H.pz * 3.4, p = this.floor(x, g.hf.at(H.x, H.z) + 2.4, z); g.feats.add('train'); this.drop(); this.on.skip(p, Math.atan2(H.px, H.pz), H.name); this.on.end?.(); }
  }
  private floor(x: number, y: number, z: number) { const h = this.g.ph.raycast(new THREE.Vector3(x, y + 0.6, z), new THREE.Vector3(0, -1, 0), 6, { movers: false }); return new THREE.Vector3(x, h ? h.point.y + 0.02 : y, z); }
  private leave() {
    const g = this.g, t = this.t; if (!t) return; let best: THREE.Vector3 | null = null, out = new THREE.Vector3(), bd = 1e9; this.doors(t, (c, p, o) => { const d = Math.abs(c - this.c) * 50 + p.distanceTo(this.pos); if (d < bd) { bd = d; best = p; out = o; } }); const p = best! as THREE.Vector3; t.dwell = Math.max(2, Math.min(t.dwell, 5)); this.drop(); const at = this.floor(p.x + out.x * 1.25, p.y + 0.6, p.z + out.z * 1.25), to = t.stops[0]?.halt.big ? HALL : { x: -1128, z: -940 }, a = out.x * (to.z - at.z) - out.z * (to.x - at.x) > 0 ? 1 : -1, yaw = Math.atan2(-out.z * a, out.x * a); /* along the platform, towards the stairs */ g.player.teleport(at, yaw); g.rig.yaw = yaw + Math.PI; g.rig.pitch = 0.14; g.rig.dist = 6; g.rig.snap(); this.on.end?.();
  }
  /** out, whoever moves the lamplighter now */
  drop() { this.bus.drop(); this.lift.drop(); if (this.cab.in) this.cab.drop(); if (!this.t) return; this.t = null; const g = this.g; g.player.driving = false; g.hold = null; g.rig.eye = null; if (this.cabin) this.cabin.visible = false; }
}
