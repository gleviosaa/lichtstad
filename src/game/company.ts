import * as THREE from 'three';
import type { Game } from './game';
import type { Friend } from './friend';
import type { HomeId, Placed } from './life';
import { HOMES } from './homes';
import { ITEMS, type ItemId } from './items';
import { pieceOf } from './furniture';
import { pick, tx } from '../ui/text';

export type GameId = 'chess' | 'dam';
/** something a friend asks */
export interface Ask { f: Friend; w: 'home' | 'game'; x: string; /** clock at which it lapses */ till: number }
const DOWN = new THREE.Vector3(0, -1, 0);
export const homeName = (id: string) => { const h = HOMES.find((q) => q.id === id); return h ? pick(h.n) : ''; };

/** What friends do together: ask each other in, find each other, visit. */
export class Company {
  /** waits for an answer */ ask: Ask | null = null;
  /** what the player asked, by friend */ private asked = new Map<string, { w: string; x: string; till: number }>();
  /** whose way is shown on the map */ private follow: Friend | null = null; private pin: Game['route']['pin'] = null; private t = 0; private waiting = 0;
  on: { go?: (p: THREE.Vector3, yaw: number, name: string) => void; /** a game both agreed on; first: the player starts */ game?: (f: Friend, x: GameId, first: boolean) => void; note?: (f: Friend, m: any) => void } = {};
  constructor(private g: Game) {}
  private toast(s: string) { this.g.quest.on.toast?.(s); }

  // ---- asking
  invite(f: Friend, w: 'home' | 'game', x: string) {
    if (!this.g.friends.send({ t: 'to', id: f.id, m: { k: 'ask', w, x } })) return;
    this.asked.set(f.id, { w, x, till: this.g.clock + 75 });
    this.toast(tx(`${f.name} soruldu`, `Asked ${f.name}`));
  }
  /** nothing disturbs a riddle, a talk, a chase or a shift */
  get quiet() {
    const g = this.g, q = g.quest;
    return !!q.focus || q.talking || !!g.story.queue.length || g.police.state !== 'off' || g.rooms.busy || !!g.work.shift || g.lampRun.n > 0 || (!!q.active && !q.active.done && q.active.lanterns.some((l) => l.lit) && !q.active.free);
  }
  answer(yes: boolean) {
    const a = this.ask, g = this.g;
    if (!a) return;
    this.ask = null;
    if (!g.friends.peers.has(a.f.id)) return;
    g.friends.send({ t: 'to', id: a.f.id, m: { k: yes ? 'yes' : 'no', w: a.w, x: a.x } });
    if (!yes) return;
    if (a.w === 'home') this.waiting = g.clock + 10;
    else this.on.game?.(a.f, a.x as GameId, false);
  }
  hear(f: Friend, m: any) {
    const g = this.g, mine = this.asked.get(f.id);
    if (m.k === 'ask') { if (!g.friends.quiet(f)) this.ask = { f, w: m.w, x: m.x, till: g.clock + 60 }; return; }
    if (m.k === 'yes' || m.k === 'no') {
      if (!mine || mine.w !== m.w || mine.x !== m.x || g.clock > mine.till) return;
      this.asked.delete(f.id);
      if (m.k === 'no') { this.toast(tx(`${f.name} şimdi istemiyor`, `${f.name} would rather not right now`)); return; }
      if (m.w === 'game') { this.on.game?.(f, m.x, true); return; }
      const l = g.life.homes[m.x as HomeId];
      // pictures stay on this computer
      if (l) { g.friends.send({ t: 'to', id: f.id, m: { k: 'home', x: m.x, l: l.filter((q) => !q.p.startsWith('photo:')).slice(0, 160).map((q) => [q.p, q.x, q.y, q.z, q.r].map((v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v))) } }); this.toast(tx(`${f.name} geliyor`, `${f.name} is on the way`)); }
      return;
    }
    if (m.k === 'home') {
      if (g.clock > this.waiting) return;
      this.waiting = 0;
      const l: Placed[] = m.l.map(([p, x, y, z, r]: [string, number, number, number, number]) => ({ p, x, y, z, r })).filter((q: Placed) => (q.p.startsWith('item:') ? ITEMS[q.p.slice(5) as ItemId] : pieceOf(q.p)));
      this.visit(f, m.x, l);
      return;
    }
    this.on.note?.(f, m);
  }
  private visit(f: Friend, id: HomeId, l: Placed[]) {
    const g = this.g, h = g.homes.list.find((q) => q.def.id === id), d = h && g.rooms.doors.find((q) => q.pz === h.k && !q.inside);
    if (!h || !d) return;
    g.homes.visit = { of: f.id, name: f.name, id, l, seen: false };
    this.on.go?.(d.to.clone(), d.yaw + Math.PI, tx(`${f.name} evinde`, `${f.name}’s home`));
  }

  // ---- finding each other
  /** 'here' next to them, 'home' somewhere only they can let you in, 'way' out of reach */
  reach(f: Friend): 'here' | 'home' | 'way' {
    if (f.at.i.startsWith('home-')) return f.at.i === this.g.friends.inside ? 'here' : 'home';
    if (f.at.i && !this.g.rooms.shops.some((k) => k.id === f.at.i)) return 'way';
    return 'here';
  }
  show(f: Friend) {
    this.follow = f;
    this.pin = this.g.route.pin = { x: f.at.p[0], z: f.at.p[2], label: f.name };
    this.t = 1;
  }
  /** to a place beside them where one can stand; false when there is none */
  goTo(f: Friend) {
    const g = this.g, [x, y, z, yaw] = f.at.p;
    if (this.reach(f) !== 'here') return false;
    for (const r of f.driving ? [3, 4.5, 6] : [1.6, 2.6, 4, 6]) for (let i = 0; i < 8; i++) {
      const a = yaw + Math.PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 4), px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
      const h = g.ph.raycast(new THREE.Vector3(px, y + 1.4, pz), DOWN, 4, { movers: false }), p = new THREE.Vector3(px, h ? h.point.y + 0.03 : f.at.i ? -1e4 : g.hf.at(px, pz) + 0.03, pz);
      if (Math.abs(p.y - y) > 1.6 || (!f.at.i && g.hf.water(px, pz) > p.y + 0.3) || g.ph.overlaps(p.clone().setY(p.y + 0.4), 0.3, 1.2)) continue;
      this.on.go?.(p, Math.atan2(px - x, pz - z), f.name);
      return true;
    }
    this.show(f);
    return false;
  }

  update(dt: number) {
    const g = this.g, v = g.homes.visit;
    if (this.ask && (g.clock > this.ask.till || !g.friends.peers.has(this.ask.f.id))) this.ask = null;
    if (v) {
      const in_ = g.homes.cur?.def.id === v.id;
      if (in_) v.seen = true;
      else if (v.seen && !g.rooms.busy) g.homes.visit = null;
    }
    if (this.follow && (this.t += dt) > 1) {
      this.t = 0;
      const f = this.follow;
      if (g.route.pin !== this.pin || !g.friends.peers.has(f.id)) { if (g.route.pin === this.pin) g.route.pin = null; this.follow = null; return; }
      this.pin!.x = f.at.p[0];
      this.pin!.z = f.at.p[2];
    }
  }
}
