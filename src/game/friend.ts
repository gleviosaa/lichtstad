import * as THREE from 'three';
import type { Game } from './game';
import { touchMode } from '../core/touch-mode';
import type { Agent } from './traffic';
import type { Rig } from '../world/rig';
import { CARS } from '../world/cars';
import { Bike } from './bike';
import { Hero, type Anim, type HeroState } from './hero';
import { Clothes } from './outfit';
import { Head } from './head';
import { looks, type Looks } from './looks';
import { seated, sitting } from './seat';
import { titleText } from './work';

/** face and body, clothes */
export interface Look extends Looks { coat: number; scarf: number; wear: string[]; title: string }
export type Ride =
  | { k: 'car'; /** kind */ c: number; /** paint */ t: number; /** its small differences and plate */ r: number; /** place and rotation */ q: number[]; /** steering */ s: number; /** speed */ v: number; /** lamps, see LIGHTS */ l: number; /** their seat when somebody else drives: a taxi */ b?: number }
  | { k: 'bike'; s: string; c: number }
  | { k: 'lift'; /** whose car */ o: string; s: number }
  | { k: 'sit'; h: number }
  | { k: 'bus'; /** its number for everybody in the room */ u: number; /** line */ l: number; /** 1: without a trailer */ m: number; /** metres along the line */ s: number; v: number; /** doors */ d: number; /** next stop */ x: number; /** somebody pressed the button */ b: number }
  | { k: 'rail'; u: number; /** the tracks it follows */ w: number[]; /** coaches */ m: number[]; r: number; s: number; v: number; d: number; /** side of the doors */ q: number; /** 0 on its way, 1 doors open, 2 doors closing */ f: number; /** stops still to come */ x: number; /** coach */ c: number };
/** where somebody is: p = x y z, direction, speed; a = index into ANIMS; i = the room they are in */
export interface Place { p: number[]; a: number; i: string; v: Ride | null; /** when, in ms on their own clock */ n?: number }
export interface Card { id: string; name: string; look: Look; at: Place }

/** both sides of the wire have to agree on the order */
export const ANIMS: Anim[] = ['ground', 'jump', 'fall', 'glide', 'climb', 'swim', 'roll', 'land', 'interact', 'ride', 'sit', 'dance', 'cast', 'hang', 'pull', 'drive'];
export const LIGHTS = { head: 3, brake: 4, reverse: 8, left: 16, right: 32 };
/** seconds behind: enough to always have a place on either side. An uneven connection gets more of it, up to MOST. */
const LATE = 0.12, MOST = 0.5, SEE = 180;

/** cloth, tip; name */
export const SCARFS: { d: [number[], number[]]; n: [string, string]; c: number }[] = [
  { d: [[206, 84, 44], [255, 190, 90]], n: ['Kehribar', 'Amber'], c: 0xce542c }, { d: [[68, 146, 193], [199, 241, 255]], n: ['Buz', 'Ice'], c: 0x4492c1 }, { d: [[145, 38, 32], [245, 148, 74]], n: ['Kiremit', 'Brick red'], c: 0x912620 },
  { d: [[62, 92, 58], [176, 190, 120]], n: ['Yosun', 'Moss'], c: 0x3e5c3a }, { d: [[52, 54, 60], [150, 150, 152]], n: ['Antrasit', 'Charcoal'], c: 0x34363c }, { d: [[196, 178, 140], [120, 84, 52]], n: ['Yulaf', 'Oat'], c: 0xc4b28c },
];
export const dyeScarf = (h: Hero, i: number) => { const d = SCARFS[i]?.d; if (d) h.scarf.dye(d[0], d[1]); };

const turn = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _v = new THREE.Vector3();
interface Sample { t: number; p: number[]; q: number[] | null }

/** Somebody else in the room: their walker, bicycle or car, moving a moment behind the news about them. */
export class Friend {
  readonly id: string; name: string; look: Look; at: Place;
  hero = new Hero(); /** its body is there */ private loaded = false; /** and can be drawn at once */ ready = false; label = document.createElement('span'); private words = document.createElement('i'); private title = document.createElement('span'); private until = 0;
  /** where they are drawn */ pos = new THREE.Vector3(); yaw = 0; speed = 0; /** on the screen and in the same room */ near = false;
  /** the car they drive, or left standing */ car: { rig: Rig; a: Agent } | null = null;
  private news: Sample[] = []; /** their clock to ours, by the quickest message */ private clock = NaN; /** how much later the others come, s */ private slip = 0; private behind = LATE; private bike: Bike | null = null; private clothes: Clothes; private head: Head; private hat = false; private dressed = ''; private vel = new THREE.Vector3(); private yawRate = 0; private roll = 0; private gone = false; private bench = new THREE.Vector3();

  constructor(private g: Game, c: Card) {
    this.id = c.id; this.name = c.name; this.look = c.look; this.at = c.at;
    this.clothes = new Clothes(this.hero, (on) => { this.hat = on; this.dressed = ''; });
    this.head = new Head(this.hero, g.heads(touchMode));
    this.label.className = 'friend';
    this.title.textContent = c.name;
    this.label.append(this.words, this.title);
    { const ui = document.getElementById('ui'); if (ui) ui.before(this.label); else document.body.append(this.label); } // below menus and sheets
    this.move(c.at);
    this.pos.fromArray(c.at.p);
    this.yaw = c.at.p[3];
    this.hero.load(import.meta.env.BASE_URL).then(async () => {
      if (this.gone) return;
      this.loaded = true;
      this.dress(this.look);
      const all = new THREE.Group();
      all.add(this.hero.root, this.hero.scarf.mesh);
      g.pipe.shadows.add(all); // otherwise the shadow is drawn with the whole coat
      await g.warm(all);
      if (this.gone) return;
      this.ready = true;
      g.scene.add(this.hero.root, this.hero.scarf.mesh);
    }).catch(() => this.remove());
  }

  get driving() { return this.at.v?.k === 'car' ? this.at.v : null; }

  dress(l: Look) {
    this.look = l;
    const t = titleText(l.title), s = this.name + (t ? '\n' + t : '');
    if (this.title.textContent !== s) this.title.textContent = s;
    if (!this.loaded) return;
    this.hero.coat.value = l.coat;
    const w = looks(l);
    this.hero.shape(w.build, w.tall);
    this.clothes.wear(l.wear);
    const k = [...Object.values(w), l.scarf, this.hat].join();
    if (k === this.dressed) return;
    this.dressed = k;
    void this.head.wear(w, this.hat).catch(() => {});
    dyeScarf(this.hero, l.scarf);
  }

  /** a bubble over the head */
  say(s: string) { this.words.textContent = s; this.label.classList.toggle('talk', !!s); this.until = performance.now() + 3500 + s.length * 70; }

  /** the latest news */
  move(at: Place) {
    this.at = at;
    const q = at.v?.k === 'car' ? at.v.q : null, last = this.news[this.news.length - 1];
    // another place altogether: do not fly there
    if (last && Math.hypot(at.p[0] - last.p[0], at.p[2] - last.p[2]) > 25) this.news.length = 0;
    const now = performance.now() / 1000;
    let t = now;
    if (at.n !== undefined) {
      const off = now - at.n / 1000;
      // the two clocks may drift a little, and a phone that slept starts anew
      this.clock = !(Math.abs(off - this.clock) < 5) ? off : Math.min(off, this.clock + 0.002);
      t = at.n / 1000 + this.clock;
      this.slip = Math.max(Math.min(1, now - t), this.slip * 0.985);
    }
    if (last && t <= last.t) t = last.t + 0.001;
    this.news.push({ t, p: at.p, q });
    if (this.news.length > 14) this.news.shift();
  }

  /** body and car to where they are now; before the traffic moves */
  step(dt: number) {
    const N = this.news, now = performance.now() / 1000 - (this.behind += (Math.max(LATE, Math.min(MOST, this.slip + 0.09)) - this.behind) * Math.min(1, dt * 0.8));
    let i = N.length - 1;
    while (i > 0 && N[i - 1].t > now) i--;
    const b = N[i], a = N[Math.max(0, i - 1)], last = N[N.length - 1];
    let k = b === a ? 1 : (now - a.t) / Math.max(0.02, b.t - a.t);
    // a little further along the same way when news is late, then stand still
    k = Math.max(0, Math.min(k, last.p[4] > 0.3 ? 1 + 0.25 / Math.max(0.05, b.t - a.t) : 1));
    if (b === a) k = 1;
    const x = mix(a.p[0], b.p[0], k), y = mix(a.p[1], b.p[1], Math.min(1, k)), z = mix(a.p[2], b.p[2], k), yaw = turn(a.p[3], b.p[3], Math.min(1, k));
    if (dt > 0) {
      _v.set(x - this.pos.x, y - this.pos.y, z - this.pos.z).divideScalar(dt);
      if (_v.length() > 80) _v.set(0, 0, 0);
      this.vel.lerp(_v, 1 - Math.exp(-14 * dt));
      this.yawRate = mix(this.yawRate, Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) / dt, 1 - Math.exp(-10 * dt));
    }
    this.pos.set(x, y, z);
    this.yaw = yaw;
    this.speed = now - last.t > 0.6 ? 0 : mix(a.p[4], b.p[4], Math.min(1, k));
    this.drive(dt, a, b, k);
  }

  private drive(dt: number, a: Sample, b: Sample, k: number) {
    const v = this.driving, g = this.g, T = g.traffic;
    if (this.car && (v ? v.c !== this.car.rig.kind || v.t !== this.car.rig.car.tint : false)) this.shed();
    if (this.car && this.car.rig.root.position.distanceTo(g.hpos) > 420) this.shed();
    if (!v) {
      // the car stays where they left it, until they take another one
      const c = this.car;
      if (c && !g.rooms.inside) { c.rig.lights(0, false, false, 0); T.patrolled(c.a, c.rig, c.rig.root.position, c.rig.root.rotation.y, 0, dt); }
      return;
    }
    if (!CARS[v.c] || Math.hypot(v.q[0] - g.hpos.x, v.q[2] - g.hpos.z) > 400) return;
    const c = (this.car ??= T.guest(v.c, v.t, Math.abs(v.r) % 0.999, v.q[0], v.q[1], v.q[2], b.p[3])), R = c.rig, qa = a.q ?? b.q ?? v.q, qb = b.q ?? v.q;
    R.root.position.set(mix(qa[0], qb[0], k), mix(qa[1], qb[1], Math.min(1, k)), mix(qa[2], qb[2], k));
    R.root.quaternion.copy(_q.set(qa[3], qa[4], qa[5], qa[6]).slerp(_r.set(qb[3], qb[4], qb[5], qb[6]), Math.min(1, k))).normalize();
    c.a.data.hired = !!v.b;
    const fwd = _v.set(0, 0, 1).applyQuaternion(R.root.quaternion), yaw = Math.atan2(fwd.x, fwd.z);
    this.roll += (v.v * dt) / R.car.wheelR;
    R.wheels.forEach((w, i) => { w.rotation.order = 'YXZ'; w.rotation.y = i < 2 ? v.s : 0; w.rotation.x = this.roll; });
    R.steer.rotation.z = v.s * 5.2;
    R.lights(Math.min(2, v.l & LIGHTS.head) as 0 | 1 | 2, !!(v.l & LIGHTS.brake), !!(v.l & LIGHTS.reverse), v.l & LIGHTS.left ? -1 : v.l & LIGHTS.right ? 1 : 0);
    R.root.updateMatrixWorld(true);
    if (!g.rooms.inside) T.patrolled(c.a, R, R.root.position, yaw, v.v, dt);
    R.car.x = R.root.position.x; R.car.y = R.root.position.y; R.car.z = R.root.position.z; R.car.yaw = yaw; R.car.v = v.v;
  }
  private shed() { if (!this.car) return; this.g.traffic.unpatrol(this.car.rig, this.car.a); this.car = null; }

  /** the walker; after the player's own */
  update(s: HeroState, shown: boolean) {
    if (!this.ready) return;
    if (!this.dressed) this.dress(this.look);
    const h = this.hero, g = this.g, v = this.at.v, room = this.at.i === g.friends.inside;
    const bench = v?.k === 'bus' || v?.k === 'rail' ? g.friends.share.seat(this, this.bench) : null;
    const on = (this.near = shown && room && (!!bench || (v?.k !== 'bus' && v?.k !== 'rail')) && g.hpos.distanceTo(this.pos) < SEE);
    h.root.visible = h.scarf.mesh.visible = on;
    this.label.style.display = 'none';
    if (this.until && performance.now() > this.until) { this.until = 0; this.say(''); this.until = 0; }
    if (!on) return;
    let anim: Anim = ANIMS[this.at.a] ?? 'ground', yaw = this.yaw;
    h.seat = null;
    const rig = v?.k === 'car' ? this.car?.rig ?? null : v?.k === 'lift' ? g.friends.rigOf(v.o) : null;
    if (rig && (v!.k === 'lift' || anim === 'drive')) {
      yaw = _v.set(0, 0, 1).applyQuaternion(rig.root.quaternion).setY(0).normalize() && Math.atan2(_v.x, _v.z);
      h.root.position.copy(rig.root.position);
      h.seat = seated(rig, v!.k === 'lift' ? v!.s : (v as { b?: number }).b ?? 0, yaw);
      anim = 'drive';
      h.scarf.mesh.visible = false;
    } else if (bench) {
      h.root.position.copy(this.bench); yaw = bench.yaw; h.seat = bench.seat; anim = 'drive';
      h.scarf.mesh.visible = false;
    } else {
      h.root.position.copy(this.pos);
      if (v?.k === 'sit') h.seat = sitting(v.h, 1, 0);
    }
    h.root.rotation.y = yaw;
    this.head.update(s.dt);
    this.cycle(s.dt, v?.k === 'bike' ? v : null);
    const glide = anim === 'glide';
    h.update({ ...s, anim, speed: h.seat ? 0 : this.speed, vel: this.vel, vy: this.vel.y, grounded: anim === 'ground' || anim === 'land', yawRate: glide || anim === 'ground' ? this.yawRate : 0, bank: glide ? -this.yawRate * 0.42 : 0, pitch: glide ? Math.max(0, Math.min(1, -this.vel.y / 14)) : 0, side: 0, slope: 0, aim: null, hand: undefined, vault: -1 });
    const p = (h.seat ? h.boneWorld('head', _v) : _v.copy(this.pos).setY(this.pos.y + 1.76));
    p.y += 0.37;
    p.project(g.cam);
    if (p.z < 1 && p.z > 0 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1) {
      this.label.style.display = 'block';
      this.label.style.left = (p.x + 1) * 50 + '%';
      this.label.style.top = (1 - p.y) * 50 + '%';
    }
  }
  private cycle(dt: number, v: { s: string; c: number } | null) {
    if (!v && !this.bike?.group.visible) return;
    if (!this.bike) { this.bike = new Bike(); this.hero.root.add(this.bike.group); }
    if (v) this.bike.use(v.s, v.c);
    const speed = this.speed, seat = this.hero.seat;
    this.bike.update(dt, { biking: !!v, speed: () => speed, pedal: speed > 0.6 ? 1 : 0, yawRate: this.yawRate, grounded: true, groundN: new THREE.Vector3(0, 1, 0), yaw: this.yaw, vel: this.vel, standing: false }, this.hero);
    if (!v) this.hero.seat = seat;
  }

  remove() {
    this.gone = true;
    this.shed();
    this.head.dispose();
    this.label.remove();
    this.g.pipe.shadows.remove(this.hero.root);
    if (this.hero.scarf) { this.g.pipe.shadows.remove(this.hero.scarf.mesh); this.hero.scarf.mesh.removeFromParent(); }
    this.hero.root.removeFromParent();
  }
}
