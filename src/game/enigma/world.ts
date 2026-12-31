import { PuzzleProgress } from './progress';
import { Companion } from './companion';
import { touchMode } from '../../core/touch-mode';
import * as THREE from 'three';
import type { Game } from '../game';
import { openSpot } from '../places';
import { archMat, Geo } from '../../world/geo';
import { ID } from '../../world/heightfield';
import type { Enigma } from './list';
import { dayNumber } from './flight';
import { raise, stops, type Stop } from '../courses';
import type { Puzzle } from '../kit';

export type { EnigmaSave } from './progress';
const SEE = 260, UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);

/** where a thing on a post can stand: open ground, its front towards the most room */
export function plant(g: Game, X: number, Z: number) {
  const hf = g.hf, [x, z] = openSpot(g, X, Z, 60); let yaw = 0, far = -1;
  for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; let d = 0; while (d < 9) { const u = x + Math.sin(a) * (d + 0.6), v = z + Math.cos(a) * (d + 0.6), i = hf.id(u, v); if (i === ID.building || i === ID.water || Math.abs(hf.at(u, v) - hf.at(x, z)) > 0.5) break; d += 0.6; } if (d > far + 0.1) { far = d; yaw = a; } }
  return { x, y: hf.at(x, z), z, yaw };
}
export interface Spot { x: number; y: number; z: number; yaw: number }
/** the same small thing at many places: drawn and solid only near the player */
export class Stands {
  private mesh: THREE.InstancedMesh; private solid = new Set<number>(); private at = new THREE.Vector2(1e9, 0);
  constructor(private g: Game, private list: Spot[], build: (b: Geo) => void, private size: [number, number, number], private tag: string) { const b = new Geo(); build(b); const m = (this.mesh = new THREE.InstancedMesh(Geo.mk(b.arch), archMat(), list.length)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.name = tag; m.count = 0; g.scene.add(m); }
  update(out: boolean) {
    const g = this.g, h = g.hpos, m = this.mesh; m.visible = out; if (!out || Math.hypot(h.x - this.at.x, h.z - this.at.y) < 15) return; this.at.set(h.x, h.z); let k = 0; const [w, t, d] = this.size;
    this.list.forEach((c, i) => { const tag = this.tag + i; if (Math.hypot(c.x - h.x, c.z - h.z) < SEE) { const M = new THREE.Matrix4().compose(new THREE.Vector3(c.x, c.y, c.z), new THREE.Quaternion().setFromAxisAngle(UP, c.yaw), ONE); m.setMatrixAt(k++, M); if (!this.solid.has(i)) { this.solid.add(i); g.ph.addStatic(new THREE.BoxGeometry(w, t, d).translate(0, t / 2, 0).applyMatrix4(M), tag); } } else if (this.solid.delete(i)) g.ph.dropStatic(tag); });
    m.count = k; m.instanceMatrix.needsUpdate = true;
  }
}

/** a course is put up when the player comes this near, and taken down when they are that far */
const UP_AT = touchMode ? 140 : 320, DOWN_AT = UP_AT * 1.6;
/** The street courses: thirty-two of them, each beside a place that gave it its idea. Nothing of them exists until somebody comes near. */
export class Enigmas extends PuzzleProgress {
  private companion = new Companion();
  private nextDayCheck = 0;
  private wait = 0; /** a phone first gets the street itself on screen */ later(s: number) { this.wait = Math.max(this.wait, this.g.clock + s); }
  private known: Stop[] | null = null;
  constructor(private g: Game) { super(amount => g.wallet.earn(amount)); }
  get list() { return (this.known ??= stops(this.g)); }
  protected changed() {}
  where(e: Enigma) { return this.list.find((c) => c.e === e); }
  /** where to walk to: the first lamp, once the course stands */
  door(c: Stop) { const l = c.p?.lanterns[0].p; return { x: l?.x ?? c.x, z: l?.z ?? c.z }; }
  place(e: Enigma) { return this.where(e)?.c.place ?? e.place; }
  private stop(p: Puzzle) { return this.list.find((c) => c.p === p)!; }
  /** its lamps are dark again today */
  night(p: Puzzle) { const e = this.stop(p)?.e; return !!e && this.climbed.has(e.id) && this.special(e) && !this.album.completed(e.id); }
  /** a lamp was lit: remember it */
  lamp(p: Puzzle) { this.at[p.id] = { lit: p.lanterns.flatMap((l, i) => (l.lit ? [i] : [])), day: dayNumber() }; this.on.store?.(); }
  /** the chest of a course */
  opened(p: Puzzle) { const c = this.stop(p), e = c.e, moon = this.special(e) && !this.album.completed(e.id), first = this.climb(e, c.c.stars); if (moon) this.moon(e, dayNumber()); return { moon, pay: first ? 5 + c.c.stars * 5 : 0 }; }
  /** puts one up now */
  raise(c: Stop) {
    if (c.p) return c.p; const q = this.g.quest, p = raise(this.g, c); q.add(p); const again = this.night(p);
    if (this.climbed.has(c.e.id) && !again) q.complete(p, true); else { const s = this.at[p.id] as { lit?: number[]; day?: number } | undefined; if (s && (!again || s.day === dayNumber())) for (const i of s.lit ?? []) if (p.lanterns[i]) q.light(p, i, true); }
    return p;
  }
  drop(c: Stop) { if (c.p) { this.g.quest.drop(c.p); c.p = null; } }
  update() {
    const g = this.g, t = g.clock, out = !g.rooms.inside;
    if (t >= this.nextDayCheck) { this.nextDayCheck = t + 5; if (this.album.refresh()) for (const c of this.list) if (c.p && this.special(c.e) && g.quest.active !== c.p) this.drop(c); }
    this.companion.update(g, this.album, out); if (!out || t < this.wait) return; this.wait = t + (touchMode ? 3 : 0.4);
    const h = g.hpos; let near: Stop | null = null, nd = UP_AT;
    for (const c of this.list) { const d = Math.hypot(c.x - h.x, c.z - h.z); if (c.p) { if (d > DOWN_AT) this.drop(c); } else if (d < nd) { nd = d; near = c; } }
    if (near) this.raise(near); // one at a time, so that no frame carries two
  }
}
