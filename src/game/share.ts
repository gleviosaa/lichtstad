import * as THREE from 'three';
import type { Game } from './game';
import type { Agent } from './traffic';
import type { Train } from './rail';
import type { Friend, Ride } from './friend';
import { freeSeat } from '../world/buscabin';
import { rowsOf, SEAT } from '../world/cabin';
import { sitting } from './seat';

export type BusTrip = Extract<Ride, { k: 'bus' }>;
export type RailTrip = Extract<Ride, { k: 'rail' }>;
const V = new THREE.Vector3(), r3 = (n: number) => Math.round(n * 1000) / 1000;
const REACH = 330;

/**
 * Buses and trains drive on their own in everybody's city. The one a friend sits in has to be the same one everywhere: it gets a number, the
 * rider with the lowest id says where it is, and in the other cities a bus of that line or a train on those tracks keeps to that.
 * Without riders it is an ordinary one again and drives on.
 */
export class Share {
  constructor(private g: Game) {}
  private get T() { return this.g.traffic; }
  private uid() { return 1 + Math.floor(Math.random() * 2e9); }

  /** what the others have to know about the ride of the player */
  mine(): Ride | null {
    const b = this.g.trip.bus.a, t = this.g.trip.train;
    if (b?.data.run) { const r = b.data.run; b.data.uid ??= this.uid(); return { k: 'bus', u: b.data.uid, l: r.line.i, m: b.model ? 1 : 0, s: r3(Math.max(0, r.off + b.s)), v: r3(b.v), d: r3(b.data.door || 0), x: Math.min(r.next, r.line.halts.length), b: b.data.req ? 1 : 0 }; }
    if (t) { t.uid ??= this.uid(); return { k: 'rail', u: t.uid, w: t.way, m: t.kinds, r: r3(t.rnd), s: r3(t.s), v: r3(t.v), d: r3(t.door), q: t.side, f: t.state === 'run' ? 0 : t.state === 'open' ? 1 : 2, x: t.stops.length, c: this.g.trip.coach }; }
    return null;
  }
  /** is somebody on their way to this door? then it stays open a little longer */
  wait(p: THREE.Vector3, r: number) { return this.g.friends.list.some((f) => !f.at.i && !f.at.v && f.pos.distanceTo(p) < r); }

  busOf(u: number): Agent | null { return this.T.list.find((a) => a.data.uid === u) ?? null; }
  trainOf(u: number): Train | null { return this.T.rail.list.find((t) => t.uid === u) ?? null; }

  /** before the traffic moves */
  step() {
    const g = this.g, F = g.friends, T = this.T, lead = new Map<number, Friend>(), stop = new Set<number>();
    for (const f of F.list) { const v = f.at.v; if (v?.k !== 'bus' && v?.k !== 'rail') continue; const o = lead.get(v.u); if (!o || f.id < o.id) lead.set(v.u, f); if (v.k === 'bus' && v.b) stop.add(v.u); }
    const own = (g.trip.bus.a ?? null)?.data.uid ?? g.trip.train?.uid;
    if (own !== undefined && F.me && F.me < (lead.get(own)?.id ?? '')) lead.delete(own);
    for (const a of T.list) if (a.data.run) { const f = lead.get(a.data.uid); if (!f) { if (a.data.lead) { a.data.lead = null; a.data.dw = a.data.door > 0 ? 1 : undefined; a.data.halt = null; } if (stop.has(a.data.uid)) a.data.req = true; } a.data.lead = f ?? null; }
    for (const t of T.rail.list) t.lead = (t.uid !== undefined && lead.get(t.uid)) || null;
    if (g.rooms.inside) return;
    for (const [u, f] of lead) {
      if (f.pos.distanceTo(g.hpos) > REACH) continue;
      const v = f.at.v!;
      if (v.k === 'bus' && !this.busOf(u)) this.enter(u, f, v);
      else if (v.k === 'rail' && !this.trainOf(u)) this.couple(u, f, v);
    }
  }
  /** the bus of a friend comes into this city: the one that stands there already, or a new one */
  private enter(u: number, f: Friend, v: BusTrip) {
    const T = this.T, B = T.buses, l = B.lines[v.l], me = this.g.trip.bus.a;
    if (!B.ready || !l) return;
    const same = T.list.find((a) => a !== me && a.data.run?.line === l && !a.data.uid && !!a.model === !!v.m && a.p.distanceTo(f.pos) < 25);
    const a = same ?? B.place(T, l, -u, Math.min(v.s, l.L - 1), true, !!v.m);
    if (!a) return;
    a.data.uid = u; a.data.lead = f;
    // no other traffic inside it
    T.list = T.list.filter((b) => b === a || b === me || b.data.me || b.data.guest || b.data.uid || b.p.distanceTo(f.pos) > (b.len + a.len) / 2);
  }
  private couple(u: number, f: Friend, v: RailTrip) {
    const R = this.T.rail, t = R.guest(v.w, v.m, v.r, v.s, v.x);
    if (!t) return;
    t.uid = u; t.lead = f;
    const own = this.g.trip.train, halt = t.stops[0]?.halt;
    for (let i = R.list.length - 1; i >= 0; i--) { const o = R.list[i]; if (o !== t && o !== own && !o.uid && (o.p.distanceTo(f.pos) < 170 || (halt && o.stops[0]?.halt === halt))) R.list.splice(i, 1); }
  }

  /** instead of what the driver would do: after the bus has chosen its speed, before it moves */
  steer(a: Agent, dt: number) {
    const f: Friend = a.data.lead, v = f.at.v, D = a.data, r = D.run;
    if (v?.k !== 'bus') return;
    const x = f.pos.x - a.p.x, z = f.pos.z - a.p.z, on = Math.sin(a.h) * x + Math.cos(a.h) * z; // the news is about a spot near the middle of the bus
    const off = V.set(0, 1, 1).applyMatrix4(a.m).sub(a.p), gap = on - (Math.sin(a.h) * off.x + Math.cos(a.h) * off.z);
    if (Math.hypot(x, z) > 45) { if (!D.ride) { a.data.gone = true; a.data.lead = null; a.data.uid = 0; return; } }
    a.v = Math.max(0, v.v + Math.max(-7, Math.min(7, gap * 1.6)));
    if (v.v < 0.05 && Math.abs(gap) < 0.15) a.v = 0;
    a.stuck = 0; D.halt = null; r.next = Math.min(v.x, r.line.halts.length); r.over = r.next >= r.line.halts.length;
    const door = D.door || 0; D.door = door + Math.max(-dt / 1.4, Math.min(dt / 1.4, v.d - door)); D.dw = v.d > 0 || D.door > 0.02 ? 1 : undefined;
    if (!door && D.door > 0) this.T.say('doors', a.p, 0.7, 45);
  }
  /** the same for a train */
  haul(t: Train, dt: number) {
    const v = t.lead!.at.v;
    if (v?.k !== 'rail') return;
    const gap = v.s + v.v * 0.05 - t.s;
    if (Math.abs(gap) > 40) t.s = v.s;
    t.v = Math.max(0, v.v + Math.max(-6, Math.min(6, gap * 1.4)));
    if (v.v < 0.05 && Math.abs(gap) < 0.1) t.v = 0;
    while (t.stops.length > v.x) t.stops.shift();
    t.state = v.f === 0 ? 'run' : v.f === 1 ? 'open' : 'close'; t.side = v.q; t.dwell = Math.max(t.dwell, 0.5); t.horn = v.f !== 0 || t.horn;
    t.door += Math.max(-dt / 1.7, Math.min(dt / 1.7, v.d - t.door));
  }

  /** the seat of a friend: where their feet are, which way they look, how they sit. Null when the bus or train is not here. */
  seat(f: Friend, out: THREE.Vector3): { yaw: number; seat: ReturnType<typeof sitting> } | null {
    const v = f.at.v;
    if (v?.k === 'bus') {
      const a = this.busOf(v.u); if (!a) return null;
      const s = freeSeat(a.rnd, a.model ? 2 : 0, this.order(f, v.u, this.g.trip.bus.a === a));
      out.set(s.x, s.y - 1.2, s.z).applyMatrix4(a.m);
      return { yaw: a.h, seat: sitting(0.45, 1, 0) };
    }
    if (v?.k === 'rail') {
      const t = this.trainOf(v.u), m = t && this.g.trip.coachOf(t, v.c); if (!t || !m) return null;
      const rows = rowsOf(t.kinds[v.c]), z = rows[this.order(f, v.u, this.g.trip.train === t) % Math.max(1, rows.length)] ?? 0;
      out.set(SEAT.x - 0.1, SEAT.y - 1.16, z).applyMatrix4(m);
      return { yaw: Math.atan2(-m.elements[8], -m.elements[10]), seat: sitting(0.45, 1, 0) };
    }
    return null;
  }
  /** the player has the best seat, the others follow in the order of their ids */
  private order(f: Friend, u: number, me: boolean) { let n = me ? 1 : 0; for (const o of this.g.friends.list) { const v = o.at.v; if (o.id < f.id && (v?.k === 'bus' || v?.k === 'rail') && v.u === u) n++; } return n; }
}
