import * as THREE from 'three';
import type { Game } from './game';
import type { Friend } from './friend';
import { CARS } from '../world/cars';
import { seated, seatsOf } from './seat';
import { byHand, tx } from '../ui/text';

const V = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);

/** a free spot next to a car, first on `side` (-1 right, 1 left) */
export function beside(g: Game, o: THREE.Vector3, yaw: number, kind: number, side: number) {
  const w = CARS[kind].W / 2;
  for (const [s, z] of [[side, 0.2], [side, -1.6], [-side, 0.2], [-side, -1.6], [0, -4], [0, 4]]) {
    const a = s * (w + 0.65), x = o.x + Math.cos(yaw) * a + Math.sin(yaw) * z, zz = o.z - Math.sin(yaw) * a + Math.cos(yaw) * z;
    const h = g.ph.raycast(new THREE.Vector3(x, o.y + 1.2, zz), DOWN, 4, { movers: false }), p = new THREE.Vector3(x, (h ? h.point.y : g.hf.at(x, zz)) + 0.02, zz);
    if (Math.abs(p.y - o.y) < 1.5 && !g.ph.overlaps(p.clone().setY(p.y + 0.4), 0.3, 1.2)) return p;
  }
  return new THREE.Vector3(o.x, g.hf.at(o.x, o.z) + 0.1, o.z);
}

/** A seat in the car of a friend. Trip hands over to this. */
export class Lift {
  who: Friend | null = null; /** 1 beside the driver, 2 and 3 in the back */ n = 1; private cand: Friend | null = null; private h = 0;
  constructor(private g: Game, private o: { pos: THREE.Vector3; view: () => number; toast: (s: string) => void }) {}
  get speed() { return this.who?.driving?.v ?? 0; }
  get length() { return this.who?.car ? CARS[this.who.car.rig.kind].L : 4; }

  /** the first seat nobody sits in, 0: full */
  private free(f: Friend) {
    if (!f.driving) return 0;
    const taken = this.g.friends.list.map((p) => (p.at.v?.k === 'lift' && p.at.v.o === f.id ? p.at.v.s : 0)); taken.push(f.driving.b ?? 0);
    for (let n = 1; n < seatsOf(f.driving.c); n++) if (!taken.includes(n)) return n;
    return 0;
  }
  get ready() { return !!this.cand; }
  /** can the player get in with this friend now */
  open(f: Friend) { return !!f.driving && !!f.car && Math.abs(f.driving.v) < 2.2 && this.free(f) > 0; }

  prompt(): string | null {
    const P = this.g.player;
    this.cand = null;
    if (this.who) return tx('Arabadan in', 'Get out');
    if (P.driving || P.biking || !P.grounded || P.swim) return null;
    for (const f of this.g.friends.list) {
      if (!f.driving || !f.car || f.car.rig.root.position.distanceTo(P.pos) > 3) continue;
      if (this.open(f)) { this.cand = f; return tx(`Bin: ${f.name} kullanıyor`, `Get in with ${f.name}`); }
      if (!this.free(f)) return '!' + tx('Arabada boş yer yok', 'No free seat in this car');
    }
    return null;
  }
  use() {
    const g = this.g;
    if (g.rooms.busy) return false;
    if (this.who) {
      if (Math.abs(this.speed) > 4) this.o.toast(tx('Araba yavaşlayınca inebilirsin', 'You can get out once the car slows down'));
      else g.rooms.fade(() => this.leave());
      return true;
    }
    const f = this.cand;
    if (!f) return false;
    g.rooms.fade(() => this.board(f));
    return true;
  }
  private board(f: Friend) {
    const g = this.g, P = g.player, n = this.free(f);
    if (!n || !f.car) return;
    if (P.biking) P.mount(false);
    this.who = f;
    this.n = n;
    P.driving = true;
    P.vel.set(0, 0, 0);
    this.h = f.yaw;
    this.look();
    this.follow();
    this.o.toast(byHand(tx('C görüşü değiştirir, E ile inersin', 'C changes the view, E gets you out')));
  }
  look() {
    const r = this.g.rig;
    r.yaw = this.yaw + Math.PI;
    r.pitch = this.o.view() ? 0.02 : 0.18;
    r.snap();
  }
  private get yaw() { const c = this.who?.car; if (!c) return this.h; V.set(0, 0, 1).applyQuaternion(c.rig.root.quaternion); return Math.atan2(V.x, V.z); }
  private follow() {
    const g = this.g, P = g.player, R = this.who!.car!.rig;
    this.o.pos.copy(R.root.position);
    P.pos.copy(R.root.position);
    P.prev.copy(P.pos);
    P.yaw = this.yaw;
    P.anim = 'drive';
    P.grounded = true;
    (g.hold ??= new THREE.Vector3()).copy(P.pos);
    g.hpos.copy(P.pos);
    if (!this.o.view()) { g.rig.eye = null; return; }
    V.copy(R.eye);
    if (this.n !== 2) V.x = -V.x;
    if (this.n > 1) V.z -= 0.86;
    (g.rig.eye ??= new THREE.Vector3()).copy(R.body.localToWorld(V));
  }
  /** after the traffic has moved */
  update() {
    const f = this.who, g = this.g;
    if (!f) return;
    const here = g.friends.peers.get(f.id) === f;
    if (!here || !f.car || !f.driving) { this.leave(); if (!here) this.o.toast(tx(`${f.name} odadan çıktı`, `${f.name} left the room`)); return; }
    // two who chose the same seat in the same moment
    if (g.friends.list.some((p) => p.at.v?.k === 'lift' && p.at.v.o === f.id && p.at.v.s === this.n && p.id < g.friends.me)) {
      const n = this.free(f);
      if (!n) { this.leave(); return; }
      this.n = n;
    }
    const y = this.yaw, d = Math.atan2(Math.sin(y - this.h), Math.cos(y - this.h));
    this.h = y;
    if (this.o.view()) g.rig.yaw += d;
    this.follow();
  }
  /** the body in its seat, before it is drawn */
  pose() {
    if (!this.who?.car) return;
    this.g.hero.seat = seated(this.who.car.rig, this.n, this.g.player.yaw);
  }
  private leave() {
    const g = this.g, c = this.who?.car, o = c ? c.rig.root.position : this.o.pos, yaw = this.yaw, side = this.n === 2 ? 1 : -1;
    const at = beside(g, o, yaw, c?.rig.kind ?? 0, side);
    this.drop();
    g.player.teleport(at, yaw);
    g.player.grounded = true;
    g.rig.yaw = yaw + Math.PI;
    g.rig.pitch = 0.14;
    g.rig.snap();
  }
  drop() {
    if (!this.who) return;
    this.who = null;
    const g = this.g;
    g.player.driving = false;
    g.player.anim = 'ground';
    g.hold = null;
    g.hero.seat = null;
    g.rig.eye = null;
  }
}
