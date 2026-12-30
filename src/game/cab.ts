import * as THREE from 'three';
import type { Game } from './game';
import type { Agent } from './traffic';
import { midOf, type Rig } from '../world/rig';
import { CARS, TAXI } from '../world/cars';
import type { Edge } from '../world/roads';
import { G } from '../render/globals';
import { Route } from './route';
import { beside } from './lift';
import { seated } from './seat';
import { plant } from './enigma/world';
import { byHand, tx } from '../ui/text';

export interface Goal { x: number; z: number; name: string; /** where to stand after skipping the ride */ at?: { pos: THREE.Vector3; yaw: number } }
interface Leg { e: Edge; d: number; /** along the edge as it is drawn */ s0: number; s1: number }
/** a point the car has to stop at: known on its own path once that street has been laid out */
interface Halt { x: number; z: number; /** streets of the plan that come after it */ rest: number; s: number }

const V = new THREE.Vector3(), M = new THREE.Matrix4(), SEAT = 3;
const dirOf = (l: Leg) => (l.s1 >= l.s0 ? 1 : -1);
const legal = (l: Leg) => (dirOf(l) > 0 ? l.e.nf : l.e.nb) > 0;
const km = (m: number) => (m < 950 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`);
export const fareTo = (m: number) => 3 + Math.round(m / 700);

/**
 * A taxi that is called by phone. It is an ordinary car of the traffic with a plan: it drives up over the street
 * network, waits, takes the player in the back seat to the goal by the same rules as everybody else, and drives off.
 */
export class Cab {
  /** the car while it is on its way or carries the player */ private a: Agent | null = null; private rig: Rig | null = null;
  state: 'off' | 'come' | 'wait' | 'ride' | 'there' = 'off'; goal: Goal | null = null;
  private way: Route | null = null; private near: Halt | null = null; private far: Halt | null = null; private t = 0; private h = 0; private left = 0; private tick = 0; private paid = false; private pinned = false; private fareNow = 0;
  constructor(private g: Game, private o: { pos: THREE.Vector3; view: () => number; toast: (s: string) => void }) {}
  get in() { return this.state === 'ride' || this.state === 'there'; }
  get speed() { return this.a?.v ?? 0; }
  get length() { return CARS[TAXI].L; }
  get active() { return this.state !== 'off'; }
  /** for friends: the car as it is drawn */ get car() { return this.in ? this.rig : null; } get steer() { return this.a?.steer ?? 0; }
  fare(q: { x: number; z: number }) { const H = this.g.hpos; return fareTo(Math.hypot(q.x - H.x, q.z - H.z) * 1.35); }

  /** why no taxi can come now, or '' */
  private no() {
    const g = this.g, P = g.player;
    if (g.rooms.inside) return tx('Taksi çağırmak için önce dışarı çık', 'Go outside first, then call a taxi');
    if (P.driving || g.trip.riding) return tx('Önce araçtan in', 'Get out of the vehicle first');
    if (g.police.state === 'chase') return tx('Peşinde polis varken taksi gelmiyor', 'No taxi comes while the police are after you');
    return '';
  }
  call(goal: Goal): boolean {
    const g = this.g, H = g.hpos, no = this.no(); if (no) { this.o.toast(no); return false; }
    this.cancel(); const R = (this.way ??= new Route(g, g.traffic.roads)); const roads = g.traffic.roads;
    const near = roads.near(H.x, H.z, 330, (e) => e.k === 0 && e.L > 18 && !e.br && Math.hypot(e.mx - H.x, e.mz - H.z) > 120).sort((a, b) => Math.hypot(a.mx - H.x, a.mz - H.z) - Math.hypot(b.mx - H.x, b.mz - H.z));
    let up: Leg[] = [], best = 1e9;
    for (let k = 0; k < 14 && near.length; k++) {
      const e = near.splice(Math.floor((near.length * k) / 28), 1)[0], L = this.legs(R, e.mx, e.mz, H.x, H.z); if (!L || !L.every(legal)) continue;
      const l = this.total(L); if (l > 90 && l < best) { best = l; up = L; if (l < 260) break; }
    }
    if (!up.length) { this.o.toast(tx('Buraya taksi gelemiyor, bir sokağa yaklaş', 'No taxi can get here, move closer to a street')); return false; }
    const p = this.end(up), l = up[up.length - 1], go = this.legs(R, p.x, p.z, goal.x, goal.z, { e: l.e, s: p.s, d: dirOf(l) });
    if (!go) { this.o.toast(tx('Taksi oraya gidemiyor', 'A taxi cannot get there')); return false; }
    this.goal = goal; this.set(up, go); this.state = 'come'; this.t = 0; this.paid = false; this.left = this.total(go); this.fareNow = fareTo(this.left);
    if (!g.route.pin) { g.route.pin = { x: this.near!.x, z: this.near!.z, label: tx('Taksi', 'Taxi') }; this.pinned = true; }
    this.o.toast(`${tx('Taksi yolda', 'Your taxi is on its way')}: ${goal.name} · €${this.fareNow}`); return true;
  }
  /** the streets from one point to another, or null */
  private legs(R: Route, x: number, z: number, X: number, Z: number, from?: { e: Edge; s: number; d: number }): Leg[] | null {
    if (!R.find(x, z, X, Z, 'car', from).length) return null; const L = R.legs.filter((q) => Math.abs(q[2] - q[1]) > 0.01).map(([e, s0, s1]) => ({ e, d: s1 >= s0 ? 1 : -1, s0, s1 })); return L.length ? L : null;
  }
  private total(L: Leg[]) { return L.reduce((n, l) => n + Math.abs(l.s1 - l.s0), 0); }
  /** where to stop in the last street: not on the junction itself */
  private end(L: Leg[]) {
    const { e, s1 } = L[L.length - 1], m = Math.min(13, e.L * 0.4), s = Math.max(m, Math.min(e.L - m, s1)); let k = 1; while (k < e.D.length - 1 && e.D[k] < s) k++; const u = (s - e.D[k - 1]) / Math.max(1e-6, e.D[k] - e.D[k - 1]);
    return { x: e.P[k * 2 - 2] + (e.P[k * 2] - e.P[k * 2 - 2]) * u, z: e.P[k * 2 - 1] + (e.P[k * 2 + 1] - e.P[k * 2 - 1]) * u, s };
  }
  /** puts the car on the street with everything it will drive */
  private set(up: Leg[], go: Leg[]) {
    const rest = go[0].e === up[up.length - 1].e ? go.slice(1) : go, f = up[0], p = this.end(up), q = this.end(go);
    const a = (this.a = this.g.traffic.cab(f.e, dirOf(f), [...up.slice(1), ...rest].map((l) => [l.e, dirOf(l)] as [Edge, number]), dirOf(f) > 0 ? f.s0 : f.e.L - f.s0));
    this.near = { x: p.x, z: p.z, rest: rest.length, s: -1 }; this.far = { x: q.x, z: q.z, rest: 0, s: -1 }; a.data.stop = 1e9;
  }
  /** finds a stop on the path as soon as its street is there */
  private find(h: Halt) {
    const a = this.a!, P = a.path; if (h.s >= 0) return h.s; if (P.plan.length > h.rest) return -1;
    let bd = 1e9, bs = -1; for (let i = P.D.length - 1; i > 0; i--) { if (P.D[i] < a.s) break; const x0 = P.X[i - 1], z0 = P.Z[i - 1], dx = P.X[i] - x0, dz = P.Z[i] - z0, u = Math.max(0, Math.min(1, ((h.x - x0) * dx + (h.z - z0) * dz) / Math.max(1e-6, dx * dx + dz * dz))), d = Math.hypot(x0 + dx * u - h.x, z0 + dz * u - h.z); if (d < bd) { bd = d; bs = P.D[i - 1] + (P.D[i] - P.D[i - 1]) * u; } }
    return bd < 14 ? (h.s = bs) : -1;
  }
  private open() { const P = this.g.player; return this.state === 'wait' && !!this.a && !P.biking && !P.driving && P.grounded && !P.swim && Math.hypot(this.a.p.x - P.pos.x, this.a.p.z - P.pos.z) < 3.6 && Math.abs(this.a.p.y - P.pos.y) < 2; }
  get ready() { return this.open(); }
  prompt(): string | null {
    if (this.in) return this.state === 'there' ? tx('Taksiden in', 'Get out of the taxi') : tx('Burada in', 'Get out here');
    return this.open() ? `${tx('Taksiye bin', 'Get in the taxi')}: ${this.goal!.name} · €${this.fareNow}` : null;
  }
  use() {
    const g = this.g, a = this.a; if (g.rooms.busy || !a) return false;
    if (this.in) { if (a.v < 0.4) g.rooms.fade(() => this.leave()); else { a.data.stop = a.s + (a.v * a.v) / 3 + 4; this.far!.s = a.data.stop; this.o.toast(tx('Şoför kenara çekiyor', 'The driver is pulling over')); } return true; }
    if (!this.open()) return false; g.rooms.fade(() => this.board()); return true;
  }
  private board() {
    const g = this.g, P = g.player, a = this.a; if (!a || this.state !== 'wait') return; if (P.biking) P.mount(false);
    const r = (this.rig = g.traffic.guise(a)); r.root.rotation.order = 'XYZ'; this.state = 'ride'; this.t = 0; a.data.ride = true; P.driving = true; P.vel.set(0, 0, 0); this.unpin(); this.h = a.h; this.pose(0); this.look(); this.follow();
    if (!this.paid) { this.paid = true; this.o.toast(byHand(g.wallet.spend(this.fareNow) ? `€${this.fareNow} · ` + tx('C görüşü değiştirir, Enter yolu atlar', 'C changes the view, Enter skips the ride') : tx('Paran yetmedi, şoför bu seferlik ücret almadı. Enter yolu atlar', 'Not enough money: the driver takes you for free this time. Enter skips the ride'))); }
  }
  /** the car with doors and seats follows the one of the traffic */
  private pose(dt: number) {
    const a = this.a!, r = this.rig!; if (!r) return; M.makeRotationY(Math.PI).setPosition(0, 0, midOf(TAXI)).invert().premultiply(a.m).decompose(r.root.position, r.root.quaternion, V);
    r.wheels.forEach((w, i) => { w.rotation.order = 'YXZ'; w.rotation.y = i < 2 ? a.steer : 0; w.rotation.x = -a.roll; }); r.steer.rotation.z = a.steer * 5.2; r.body.rotation.z = a.data.lean || 0;
    const n = G.uNight.value; r.lights(n > 0.1 || G.uWet.value > 0.55 || G.uRain.value > 0.12 ? 2 : 1, a.brake > 0.5, false, (Math.sign(a.data.ind || 0) as -1 | 0 | 1)); r.root.updateMatrixWorld(true); r.tick(dt, n, a.v, true);
    const p = r.root.position; Object.assign(r.car, { x: p.x, y: p.y, z: p.z, yaw: a.h, v: a.v });
  }
  look() { const r = this.g.rig; r.yaw = this.h + Math.PI; r.pitch = this.o.view() ? 0.03 : 0.18; r.snap(); }
  private follow() {
    const g = this.g, P = g.player, R = this.rig!; this.o.pos.copy(R.root.position); P.pos.copy(this.o.pos); P.prev.copy(P.pos); P.yaw = this.h; P.anim = 'drive'; P.grounded = true; (g.hold ??= new THREE.Vector3()).copy(P.pos); g.hpos.copy(P.pos);
    if (!this.o.view()) { g.rig.eye = null; return; } V.copy(R.eye); V.x = -V.x * 0.12; V.z -= 0.74; (g.rig.eye ??= new THREE.Vector3()).copy(R.body.localToWorld(V));
  }
  /** after the traffic has moved */
  update(dt: number) {
    const g = this.g, a = this.a; if (!a || !this.goal) return; this.t += dt; const H = g.hpos;
    if (!g.traffic.list.includes(a)) { const inn = this.in; if (inn) this.skip(); else this.cancel(); return; }
    if (this.state === 'come' || this.state === 'wait') {
      const s = this.find(this.near!); if (s >= 0) a.data.stop = s; const d = Math.hypot(a.p.x - H.x, a.p.z - H.z);
      if (this.state === 'come' && s >= 0 && Math.abs(s - a.s) < 1.6 && a.v < 0.3) { this.state = 'wait'; this.t = 0; this.pin(a.p.x, a.p.z); g.traffic.say('horn', a.p, 0.35, 90); this.o.toast(tx('Taksin geldi', 'Your taxi is here')); }
      // stuck behind something for too long: it is simply there the next time nobody looks
      if (this.state === 'come' && this.t > 70 && s >= 0 && a.s < s - 6 && Math.hypot(this.near!.x - g.cam.position.x, this.near!.z - g.cam.position.z) > 30 && d > 40) { a.s = s - 2; a.v = 0; this.t = 0; }
      if ((this.state === 'wait' && this.t > 240) || d > 520 || g.trip.riding || g.drive.in) { this.o.toast(tx('Taksi başka bir müşteriye gitti', 'The taxi left for another customer')); this.cancel(); }
      return;
    }
    const s = this.find(this.far!); a.data.stop = s >= 0 ? s : 1e9; const y = Math.atan2(Math.sin(a.h - this.h), Math.cos(a.h - this.h)); this.h = a.h; this.pose(dt); if (this.o.view()) g.rig.yaw += y; this.follow(); if (this.o.view()) g.cam.fov += (g.rig.fov + 6 - g.cam.fov) * Math.min(1, dt * 5);
    this.left = Math.max(0, this.left - a.v * dt); if (this.state === 'ride' && s >= 0 && Math.abs(s - a.s) < 1.6 && a.v < 0.3) { this.state = 'there'; this.t = 0; this.o.toast(`${tx('Geldik', 'Here we are')}: ${this.goal.name}`); }
    if (this.state === 'there' && this.t > 1.6 && !g.rooms.busy) { this.t = 0; g.rooms.fade(() => this.leave()); return; }
    if (g.input.enabled && !g.rooms.busy && g.input.hit('Enter')) this.skip();
  }
  /** what the screen says */
  get line() {
    if (!this.goal || !this.a) return ''; const T = tx('Taksi', 'Taxi'); if (this.state === 'come') return `${T}: ${tx('geliyor', 'on its way')} · ${km(Math.hypot(this.a.p.x - this.near!.x, this.a.p.z - this.near!.z))}`; if (this.state === 'wait') return `${T}: ${tx('seni bekliyor', 'waiting for you')} · ${km(Math.hypot(this.a.p.x - this.g.hpos.x, this.a.p.z - this.g.hpos.z))}`;
    return this.state === 'ride' ? `${this.goal.name} · ${km(this.left)}` : '';
  }
  /** the body in its seat, before it is drawn */
  sit() { if (!this.in || !this.rig) return; this.g.hero.seat = seated(this.rig, SEAT, this.g.player.yaw); }
  onSkip: (p: THREE.Vector3, yaw: number, name: string) => void = () => {};
  private skip() { const q = this.goal!, g = this.g; this.g.feats.add('cab'); this.drop(); if (q.at) this.onSkip(q.at.pos, q.at.yaw, q.name); else { const p = plant(g, q.x, q.z); this.onSkip(new THREE.Vector3(p.x, p.y + 0.1, p.z), p.yaw, q.name); } }
  private leave() {
    const g = this.g, q = this.goal, r = this.rig; if (!r || !this.in) return; const o = r.root.position.clone(), yaw = this.h, there = this.state === 'there', at = beside(g, o, yaw, TAXI, -1); if (there) g.feats.add('cab');
    this.drop(); g.player.teleport(at, yaw); g.player.grounded = true; g.rig.yaw = yaw + Math.PI; g.rig.pitch = 0.14; g.rig.snap(); if (there && q && Math.hypot(q.x - at.x, q.z - at.z) > 35 && !g.route.pin) g.route.pin = { x: q.x, z: q.z, label: q.name };
  }
  private pin(x: number, z: number) { const p = this.g.route.pin; if (this.pinned && p) { p.x = x; p.z = z; } }
  private unpin() { if (this.pinned) { this.pinned = false; this.g.route.pin = null; } }
  /** the car goes on as one of the others */
  cancel() { this.drop(); }
  /** out, whoever moves the lamplighter now */
  drop() {
    const g = this.g, a = this.a, was = this.in; this.unpin(); this.state = 'off'; this.a = null; this.goal = null; this.near = this.far = null;
    if (a) { if (this.rig) g.traffic.unguise(this.rig); a.data.rig = null; a.data.ride = a.data.cab = false; a.data.stop = undefined; a.path.plan.length = 0; a.path.fixed = false; } this.rig = null;
    if (!was) return; g.player.driving = false; g.player.anim = 'ground'; g.hold = null; g.hero.seat = null; g.rig.eye = null;
  }
}

