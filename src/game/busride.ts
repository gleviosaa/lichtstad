import * as THREE from 'three';
import type { Game } from './game';
import type { Agent } from './traffic';
import type { Due, Halt, Run } from './buses';
import { BusCabin, freeSeat, half } from '../world/buscabin';
import { BUS_DOORS } from '../world/coach';
import { tx } from '../ui/text';

export const BUS_FARE = 2;
const V = new THREE.Vector3(), UP = new THREE.Vector3(0, -1, 0);
/** Riding a city bus: get in at an open door, sit at the window, ask for a stop, get off. Trip hands over to this. */
export class BusRide {
  a: Agent | null = null; private cabins: (BusCabin | undefined)[] = []; private seat = { x: -1, y: 1.5, z: 1 }; private h = 0; private said = -1; private from = -1; private cand: Agent | null = null; /** the stop the player stands at, -1: none */ stop = -1;
  /** opens the board with the next buses, or while riding the list of coming stops */ onBoard: (stop: number) => void = () => {};
  constructor(private g: Game, private o: { pos: THREE.Vector3; view: () => number; toast: (s: string) => void }) {}
  get run(): Run | null { return this.a?.data.run ?? null; }
  private net() { return this.g.traffic.buses; }
  /** the parts of a bus */ private units(a: Agent) { return a.model ? [2] : [0, 1]; }
  private show(i: number) { this.cabins.forEach((c, j) => c?.show(j === i)); }
  /** the middle of a door outside, one step away from the sill */
  private door(a: Agent, k: number, i: number, d: number, out: THREE.Vector3) { return out.set(1.275 + d, 0.34, BUS_DOORS[k][i]).applyMatrix4(k === 1 ? a.data.tm : a.m); }
  /** the name of the stop the bus drives to */
  get next() { const r = this.run; return r ? r.line.halts[r.next] ?? null : null; }

  prompt(): string | null {
    const g = this.g, P = g.player; this.cand = null; this.stop = -1;
    if (this.a) { const D = this.a.data; if (D.door > 0.6 && this.a.v < 0.1) return tx('Otobüsten in', 'Get off the bus'); return D.req || (D.halt && D.dw === undefined) ? '!' + tx('Otobüs duracak', 'The bus will stop') : tx('Durmak için düğmeye bas', 'Press the button to stop'); }
    if (P.driving || P.biking || !P.grounded || P.swim) return null;
    for (const a of g.traffic.list) { if (a.kind !== 'bus' || !a.data.run || a.data.run.over || !(a.data.door > 0.5) || (!a.model && !a.data.tm) || a.p.distanceToSquared(P.pos) > 500) continue; for (const k of this.units(a)) for (const i of [0, 1]) { this.door(a, k, i, 0.4, V); if (Math.hypot(V.x - P.pos.x, V.z - P.pos.z) < half(k, BUS_DOORS[k][i]) + 0.75 && Math.abs(V.y - P.pos.y) < 1.2) this.cand = a; } if (this.cand) { const l = a.data.run.line; return `${tx('Bin', 'Board')}: ${l.ref} ${l.to}${g.wallet.balance >= BUS_FARE ? ' · €' + BUS_FARE : ''}`; } }
    this.stop = this.net().near(P.pos.x, P.pos.z, 3.2); return this.stop >= 0 ? tx('Otobüs saatlerine bak', 'See the next buses') + ' · ' + this.net().stops[this.stop].name : null;
  }
  use() {
    const g = this.g; if (g.rooms.busy) return false;
    if (this.a) { const D = this.a.data; if (D.door > 0.6 && this.a.v < 0.1) { D.dw = Math.max(D.dw, 2); g.rooms.fade(() => this.leave()); } else if (!D.req) { D.req = true; g.traffic.say('stopbell', this.o.pos, 0.6, 20); } return true; }
    const a = this.cand; if (a) { a.data.dw = Math.max(a.data.dw ?? 0, 4); g.rooms.fade(() => this.board(a)); return true; } if (this.stop >= 0) { this.onBoard(this.stop); return true; } return false;
  }
  /** wait at the stop until this bus stands there */
  wait(d: Due) { const g = this.g; if (this.a || g.rooms.busy) return; g.rooms.fade(() => { const a = this.net().call(d); if (!a) { this.o.toast(tx('Bu otobüs şu an gelemiyor', 'This bus cannot come right now')); return; } const h = d.line.halts[d.stop], P = g.player; if (Math.hypot(P.pos.x - h.x, P.pos.z - h.z) > 6) P.teleport(new THREE.Vector3(h.x, g.hf.at(h.x, h.z) + 0.1, h.z), P.yaw); g.rig.yaw = Math.atan2(P.pos.x - a.p.x, P.pos.z - a.p.z); g.rig.pitch = 0.12; g.rig.snap(); this.o.toast(`${d.line.ref} ${d.line.to}`); }); }

  private board(a: Agent) {
    const g = this.g, P = g.player; if (!g.traffic.list.includes(a)) return; if (P.biking) P.mount(false); this.a = a; a.data.ride = true; a.data.req = false; a.data.dw = g.friends.share.wait(P.pos, 25) ? 14 : Math.min(a.data.dw ?? 3, 5); this.from = a.data.run.next; this.said = -1; P.driving = true; P.vel.set(0, 0, 0); this.seat = freeSeat(a.rnd, a.model ? 2 : 0); /* friends in the same bus take the next ones */ this.h = a.h;
    this.o.toast(g.wallet.spend(BUS_FARE) ? `${a.data.run.line.ref} ${a.data.run.line.to} · €${BUS_FARE}` : tx('Paran yetmedi, şoför bu sefer ücret almadı', 'Not enough money: the driver lets you ride for free this time')); g.traffic.say('checkin', a.p, 0.6, 30); this.look(); this.follow();
  }
  look() { const g = this.g, a = this.a!, r = g.rig; if (this.o.view()) { V.set(Math.sign(this.seat.x) * 0.42, 0, -0.91).transformDirection(a.m); r.yaw = Math.atan2(-V.x, -V.z); r.pitch = 0.03; } else { r.yaw = a.h + Math.PI + 0.45; r.pitch = 0.16; } r.snap(); }
  private follow() {
    const g = this.g, a = this.a!, P = g.player; this.o.pos.set(0, 1.0, 1).applyMatrix4(a.m); P.pos.copy(this.o.pos); P.prev.copy(this.o.pos); P.yaw = a.h; P.anim = 'ground'; P.grounded = true; (g.hold ??= new THREE.Vector3()).copy(this.o.pos); g.hpos.copy(this.o.pos);
    const n = a.model ? 1 : 0, c = (this.cabins[n] ??= this.make(!!n)), inn = !!this.o.view(); this.show(inn ? n : -1); if (!inn) { g.rig.eye = null; return; } const q = this.seat, w = Math.min(1, a.v / 11), t = g.clock; (g.rig.eye ??= new THREE.Vector3()).set(q.x, q.y + Math.sin(t * 9.1) * 0.0035 * w + Math.sin(t * 2.3) * 0.004 * w, q.z - 0.12).applyMatrix4(a.m); c.pose(a.m, a.data.tm ?? null, a.data.door || 0);
    const r = this.run!, l = r.line; c.screen(r.over ? '' : l.ref, r.over ? 'Eindpunt' : l.to, l.halts.slice(r.next, r.next + 3).map((h) => h.name), l.col, !!(a.data.req || (a.data.halt && a.data.dw === undefined)));
  }
  private make(solo: boolean) { const c = new BusCabin(solo); for (const p of c.parts) this.g.traffic.group.add(p); return c; }
  update() {
    const g = this.g, a = this.a, inp = g.input; if (!a) return; if (!g.traffic.list.includes(a)) { this.drop(); g.player.teleport(new THREE.Vector3(a.p.x, g.hf.at(a.p.x, a.p.z) + 0.2, a.p.z), a.h); return; }
    let d = a.h - this.h; d = Math.atan2(Math.sin(d), Math.cos(d)); this.h = a.h; if (this.o.view()) g.rig.yaw += d; this.follow(); if (this.o.view()) g.cam.fov += (g.rig.fov + 8 - g.cam.fov) * 0.08;
    const r = this.run!, D = a.data, H = r.line.halts, last = r.next >= H.length - 1;
    if (this.said !== r.next && a.v > 3 && H[r.next]) { this.said = r.next; g.traffic.say('chime', this.o.pos, 0.5, 20); this.o.toast(`Volgende halte: ${H[r.next].name}`); }
    if (last && D.door > 0.6 && r.next !== this.from && !g.rooms.busy) { D.dw = Math.max(D.dw, 3); this.o.toast(r.line.cut & 2 ? tx(`Haritadaki son durak. Hat gerçekte ${r.line.to} yönüne devam ediyor.`, `The last stop on this map. The real line goes on to ${r.line.to}.`) : tx('Son durak', 'Last stop')); g.rooms.fade(() => this.leave()); return; }
    if (inp.enabled && !g.rooms.busy && inp.hit('Enter') && H[r.next]) this.onBoard(-1);
  }
  /** the stops that are still to come */
  get coming() { const r = this.run; return r ? r.line.halts.slice(r.next) : []; }
  /** where somebody who skips the ride gets off */
  at(h: Halt): [THREE.Vector3, number, string] { const g = this.g; g.feats.add('bus'); return [new THREE.Vector3(h.x, g.hf.at(h.x, h.z) + 0.1, h.z), 0, h.name]; }
  private floor(x: number, y: number, z: number) { const h = this.g.ph.raycast(new THREE.Vector3(x, y + 1, z), UP, 4, { movers: false }); return new THREE.Vector3(x, h ? h.point.y + 0.02 : this.g.hf.at(x, z) + 0.02, z); }
  private leave() {
    const g = this.g, a = this.a; if (!a) return; let at = this.floor(a.p.x, a.p.y, a.p.z), ok = false; for (const [k, i] of a.model ? [[2, 1], [2, 0]] : [[0, 1], [0, 0], [1, 0], [1, 1]]) { for (const d of [0.9, 1.4]) { this.door(a, k, i, d, V); const p = this.floor(V.x, V.y, V.z); if (!ok && !g.ph.overlaps(p.clone().setY(p.y + 0.4), 0.3, 1.2)) { at = p; ok = true; } } if (ok) break; }
    if (a.data.run.next !== this.from) g.feats.add('bus'); this.drop(); g.player.teleport(at, a.h - Math.PI / 2); g.player.grounded = true; g.rig.yaw = a.h + Math.PI / 2 + 0.5; g.rig.pitch = 0.12; g.rig.snap();
  }
  drop() { const a = this.a; if (!a) return; this.a = null; a.data.ride = false; const g = this.g; g.player.driving = false; g.hold = null; g.rig.eye = null; this.show(-1); }
}
