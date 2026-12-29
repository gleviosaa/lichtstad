import * as THREE from 'three';
import type { Game } from './game';
import { Halos } from './fx';
import { G } from '../render/globals';
import { PLACES } from './places';
import { archMat, Geo } from '../world/geo';
import { ID } from '../world/heightfield';
import { mulberry } from '../core/noise';
import { tx } from '../ui/text';

export const LIGHTS = 20, TIME = 300;
const WAIT = 6, FAR = 145, REACH = 1.9;
const WALK = new Set<number>([ID.plaza, ID.tiles, ID.klinker, ID.grass, ID.gravel, ID.concrete, ID.cycletile, ID.cycle, ID.asphalt, ID.dirt, ID.parking]);
const HIDE = new Set<number>([ID.plaza, ID.tiles, ID.klinker, ID.grass, ID.gravel, ID.concrete, ID.dirt]);
const HUES = [0xffc46b, 0x7fd0ff, 0xff9ac4, 0xa8ec8f];

/** Twenty lights hidden round 18 Septemberplein, five minutes: everybody in the room looks for the same ones. The places follow from one number, so nobody has to send them. */
export class Hunt {
  /** seconds left; above TIME: about to begin */ left = 0; got = new Map<number, string>(); /** open only to this player */ solo = false; spots: THREE.Vector3[] = []; private mesh: THREE.InstancedMesh | null = null; private halo: Halos | null = null; private asked = new Map<number, number>(); private told = false;
  constructor(private g: Game) {}
  get on() { return this.left > 0; }
  private get centre() { const p = PLACES.find((q) => q.id === 'plein')!; return p.start!; }
  /** where one is taken to look for them */
  get door(): [number, number] { return this.centre; }
  private get away() { const [x, z] = this.centre; return Math.hypot(this.g.hpos.x - x, this.g.hpos.z - z); }

  /** the same places for the same number, on every computer */
  static places(hf: Game['hf'], cx: number, cz: number, seed: number) {
    const r = mulberry(seed), N = 160, C = N / 2, seen = new Uint8Array(N * N), todo = [C * N + C], at = (i: number): [number, number] => [cx + ((i % N) - C) * 2, cz + (Math.floor(i / N) - C) * 2], open: number[] = [];
    seen[todo[0]] = 1;
    // only what can be walked to from the square
    while (todo.length) {
      const i = todo.pop()!, [x, z] = at(i), X = i % N;
      if (Math.hypot(x - cx, z - cz) > FAR + 6) continue;
      open.push(i);
      for (const j of [X > 0 ? i - 1 : -1, X < N - 1 ? i + 1 : -1, i - N, i + N]) if (j >= 0 && j < N * N && !seen[j]) { const [u, v] = at(j); if (WALK.has(hf.id(u, v))) { seen[j] = 1; todo.push(j); } }
    }
    open.sort((a, b) => a - b);
    const out: [number, number][] = [], id = (x: number, z: number) => hf.id(x, z);
    for (let k = 0; k < 6000 && out.length < LIGHTS; k++) {
      const [x, z] = at(open[Math.floor(r() * open.length)]), d = Math.hypot(x - cx, z - cz);
      if (d < 16 || d > FAR || !HIDE.has(id(x, z)) || out.some(([u, v]) => Math.hypot(u - x, v - z) < (k < 4000 ? 17 : 9))) continue;
      let wall = false, tight = false;
      for (let a = 0; a < 8; a++) { const c = Math.cos(a * 0.785), s = Math.sin(a * 0.785); if (id(x + c * 5, z + s * 5) === ID.building) wall = true; if (!WALK.has(id(x + c * 1.5, z + s * 1.5))) tight = true; }
      if (tight || (!wall && k < 4000 && r() > 0.15)) continue;
      out.push([x, z]);
    }
    return out;
  }
  /** asked for by this player */
  begin() {
    const g = this.g;
    if (this.on) return;
    if (g.friends.online) g.friends.send({ t: 'hunt', go: true });
    else { this.start(Math.floor(Math.random() * 1e9), TIME + WAIT, []); this.solo = true; }
  }
  start(seed: number, left: number, got: [number, string][]) {
    const g = this.g, [x, z] = this.centre;
    this.solo = false;
    this.told = false;
    this.left = left;
    this.got = new Map(got);
    this.asked.clear();
    this.spots = Hunt.places(g.hf, x, z, seed).map(([u, v]) => new THREE.Vector3(u, g.hf.at(u, v) + 1.15, v));
  }
  /** somebody was first at a light */
  found(i: number, id: string) {
    const g = this.g, p = this.spots[i];
    if (!p || this.got.has(i)) return;
    this.got.set(i, id);
    const me = id === g.friends.me || this.solo;
    if (me) { g.snd?.found(); g.feats.add('hunt'); g.life.feed(0, 0, 0.01); }
    if (!g.rooms.inside && p.distanceTo(g.cam.position) < 90) for (let k = 0; k < 26; k++) { const a = Math.random() * 6.28, u = Math.random(); g.fx.add({ x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * 2 * u, vy: 0.6 + Math.random() * 2, vz: Math.sin(a) * 2 * u, life: 0.9 + Math.random() * 0.6, s0: 0.03, s1: 0.004, col: HUES[i % 4], i: 5, kind: 0, grav: 1.2, drag: 1.4 }); }
    if (this.solo && this.got.size === this.spots.length) this.end([]);
  }
  /** the last word: how many each of them found */
  end(won: [string, number][]) {
    if (!this.spots.length) return;
    const g = this.g, mine = this.solo ? this.got.size : won.find(([id]) => id === g.friends.me)?.[1] ?? 0;
    if (this.solo) { this.g.quest.on.toast?.(this.got.size === this.spots.length ? tx(`Bütün ışıklar bulundu · ${this.clock} kala`, `Every light found with ${this.clock} to go`) : tx(`Süre doldu · ${mine} / ${this.spots.length} ışık`, `Time is up · ${mine} of ${this.spots.length} lights`)); }
    else {
      const name = (id: string) => (id === g.friends.me ? tx('Sen', 'You') : g.friends.peers.get(id)?.name ?? '…'), l = won.slice().sort((a, b) => b[1] - a[1]);
      g.friends.on.info?.(l.length ? tx('Işık avı bitti: ', 'The light hunt is over: ') + l.map(([id, n]) => name(id) + ' ' + n).join(' · ') : tx('Işık avı bitti, kimse ışık bulamadı', 'The light hunt is over, nobody found a light'));
      if (l.length && l[0][0] === g.friends.me && (l.length === 1 || l[0][1] > l[1][1])) g.quest.on.toast?.(tx('Avı sen kazandın', 'You won the hunt'));
    }
    this.clear();
  }
  clear() { this.left = 0; this.spots = []; this.got.clear(); if (this.mesh) { this.mesh.count = 0; this.mesh.visible = false; this.halo!.mesh.count = 0; } }
  private get clock() { const s = Math.max(0, Math.ceil(Math.min(TIME, this.left))); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  get line() {
    if (!this.on || this.away > 420) return '';
    const g = this.g;
    if (this.left > TIME) return tx('Işık avı başlıyor · ', 'The light hunt begins in ') + Math.ceil(this.left - TIME);
    const n = new Map<string, number>();
    for (const id of this.got.values()) n.set(id, (n.get(id) ?? 0) + 1);
    const best = this.solo ? null : [...n].filter(([id]) => id !== g.friends.me).sort((a, b) => b[1] - a[1])[0], mine = this.solo ? this.got.size : n.get(g.friends.me) ?? 0;
    return `${tx('Işık avı', 'Light hunt')} · ${this.clock} · ${tx('sen', 'you')} ${mine}${best ? ` · ${g.friends.peers.get(best[0])?.name ?? '…'} ${best[1]}` : ''} · ${tx('kalan', 'left')} ${this.spots.length - this.got.size}`;
  }
  /** in the last minute the map gives the rest away */
  get hints() { return this.on && this.left < 60 ? this.spots.filter((_, i) => !this.got.has(i)) : []; }

  update(dt: number) {
    if (!this.on) return;
    const g = this.g, h = g.hpos;
    if (!this.solo && !g.friends.online) { this.clear(); return; }
    // alone the clock stands still while the game does
    if (!this.solo || g.input.enabled) this.left -= dt;
    if (this.left <= 0) { if (this.solo) this.end([]); else if (this.mesh) { this.mesh.visible = false; this.halo!.mesh.count = 0; } /* the room has the last word */ return; }
    if (!this.mesh) {
      const b = new Geo();
      b.solid = false;
      b.sleek = true;
      b.use('plaster', 0xffc978, 9);
      b.sphere(0, 0.02, 0, 0.1, 20);
      b.use('brass', 0xcda35a);
      b.cyl(0, -0.16, 0, 0.034, 0.05, 0.08, 16);
      this.mesh = new THREE.InstancedMesh(Geo.mk(b.arch), archMat(), LIGHTS);
      this.mesh.frustumCulled = false;
      this.mesh.name = 'hunt';
      this.halo = new Halos(LIGHTS);
      g.scene.add(this.mesh, this.halo.mesh);
    }
    const H = this.halo!, glow = 2 + 5 * (1 - G.uNight.value);
    H.n = 0;
    H.mesh.count = 0;
    const m = this.mesh, go = this.left <= TIME && !g.rooms.inside, M = new THREE.Matrix4();
    let n = 0, near = 1e9, close: THREE.Vector3 | null = null;
    if (go) this.spots.forEach((p, i) => {
      if (this.got.has(i)) return;
      const d = Math.hypot(p.x - h.x, p.z - h.z);
      m.setMatrixAt(n++, M.makeRotationY(g.clock * 0.7 + i).setPosition(p.x, p.y + Math.sin(g.clock * 1.6 + i) * 0.06, p.z));
      H.add(p.x, p.y + 0.02 + Math.sin(g.clock * 1.6 + i) * 0.06, p.z, 0.42, HUES[i % 4], glow * (0.85 + 0.15 * Math.sin(g.clock * 3 + i)));
      if (d < near) { near = d; close = p; }
      if (d < 60 && Math.random() < dt * 7) g.fx.add({ x: p.x + (Math.random() - 0.5) * 0.4, y: p.y - 0.1 + Math.random() * 0.3, z: p.z + (Math.random() - 0.5) * 0.4, vy: 0.25 + Math.random() * 0.3, life: 1.6, s0: 0.022, s1: 0.004, col: HUES[i % 4], i: 3.5, kind: 0, drag: 0.4 });
      if (d < REACH && Math.abs(p.y - 0.9 - h.y) < 2 && (this.asked.get(i) ?? 0) < g.clock) {
        this.asked.set(i, g.clock + 1.5);
        if (this.solo) this.found(i, 'me');
        else g.friends.send({ t: 'hunt', i });
      }
    });
    m.count = n;
    m.visible = n > 0;
    m.instanceMatrix.needsUpdate = true;
    if (close && near < 30 && g.input.enabled) { const c = close as THREE.Vector3, a = Math.atan2(c.x - g.cam.position.x, c.z - g.cam.position.z) - g.rig.yaw; g.snd?.lure('light', (1 - near / 30) ** 2 * 0.8, Math.max(-0.8, Math.min(0.8, Math.sin(a + Math.PI) * -1))); }
    if (this.left < 60 && !this.told && this.away < 420) { this.told = true; g.quest.on.toast?.(tx('Son bir dakika: kalan ışıklar haritada', 'One minute left: the rest are on the map')); }
  }
}
