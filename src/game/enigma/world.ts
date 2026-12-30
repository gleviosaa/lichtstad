import { Collection, type CollectionSave } from './collection';
import { Companion } from './companion';
import * as THREE from 'three';
import type { Game } from '../game';
import { openSpot } from '../places';
import { Halos } from '../fx';
import { archMat, Geo } from '../../world/geo';
import { ID } from '../../world/heightfield';
import { G } from '../../render/globals';
import { ENIGMAS, type Enigma } from './list';
import { L } from './board';
import { tx } from '../../ui/text';

export interface EnigmaSave extends CollectionSave { done: string[]; /** puzzles that were left half finished */ at: Record<string, object> }
export interface Cabinet { e: Enigma; x: number; y: number; z: number; yaw: number }
const SEE = 260, UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);

/** a little wooden house on a post with a glass door and a lamp inside, like the ones people swap books from */
function cabinet(g: Geo) {
  g.solid = false; g.sleek = true;
  g.use('metal', 0x2c3236); g.cyl(0, 0, 0, 0.17, 0.2, 0.03, 24); g.cyl(0, 0.03, 0, 0.045, 0.045, 0.82, 16);
  g.use('wood', 0x2f5f63); g.box(0, 0.85, 0, 0.62, 0.05, 0.4, { bevel: 0.008 }); g.box(0, 0.9, -0.17, 0.56, 0.62, 0.03); for (const s of [-1, 1]) g.box(s * 0.275, 0.9, 0, 0.03, 0.62, 0.36, { bevel: 0.006 }); g.box(0, 1.5, 0, 0.62, 0.035, 0.42, { bevel: 0.006 });
  for (const s of [-1, 1]) g.with(s * 0.185, 1.655, 0, 0, () => g.box(0, -0.0125, 0, 0.45, 0.025, 0.52, { bevel: 0.006 }), 0, -s * 0.62); g.use('wood', 0x244a4d); g.box(0, 1.53, 0, 0.34, 0.12, 0.36); g.box(0, 1.53, 0, 0.16, 0.22, 0.36);
  // the door frame, what lies inside, and the light on it
  g.use('wood', 0xe8dcc0); g.box(-0.235, 0.92, 0.18, 0.04, 0.57, 0.02); g.box(0.235, 0.92, 0.18, 0.04, 0.57, 0.02); g.box(0, 0.92, 0.18, 0.43, 0.04, 0.02); g.box(0, 1.45, 0.18, 0.43, 0.04, 0.02); g.use('metal', 0xc9a35c); g.box(0.235, 1.17, 0.2, 0.014, 0.07, 0.02);
  g.use('wood', 0xb98a4b); g.box(0, 1.17, -0.02, 0.51, 0.018, 0.28); const K = [0xb5533c, 0xd9ab4a, 0x3f6f8f, 0x5c8f55, 0xefe4cb, 0x7c5a86]; for (let i = 0; i < 9; i++) { g.use('plaster', K[(i * 5) % 6]); g.box(-0.2 + i * 0.043, 1.188, -0.04, 0.034, 0.17 + ((i * 7) % 4) * 0.016, 0.14); } for (let i = 0; i < 3; i++) { g.use('plaster', K[(i * 2 + 1) % 6]); g.box(-0.1 + i * 0.012, 0.9 + i * 0.045, 0, 0.26, 0.042, 0.2); }
  g.use('plaster', 0xffd9a0, 200); g.box(0, 1.462, 0.02, 0.36, 0.014, 0.05);
}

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

/** The puzzle cabinets of the city: thirty-two of them, each beside a place that has something to do with what is inside. */
export class Enigmas {
  album=new Collection();
  private companion=new Companion();
  private nextDayCheck=0;
  special(e:Enigma){return this.album.slots.includes(ENIGMAS.indexOf(e));}
  follow(key:string){this.album.companion=key;this.on.store?.();}
  moon(e:Enigma,day:number){
    const first=this.album.record(e.id,day);
    this.lamps();this.on.store?.();return first;
  }
  list: Cabinet[] = []; done = new Set<string>(); at: Record<string, object> = {}; private stands: Stands | null = null; private halo: Halos | null = null;
  on: { open?: (e: Enigma) => void; store?: () => void } = {};
  constructor(private g: Game) {}
  load(s?: Partial<EnigmaSave>) { this.done = new Set((Array.isArray(s?.done) ? s!.done : []).filter((id) => ENIGMAS.some((e) => e.id === id))); this.at = s?.at && typeof s.at === 'object' ? { ...s.at } : {}; this.album.load(s,this.done); this.lamps(); }
  save(): EnigmaSave { return { done: [...this.done], at: this.at, ...this.album.save() }; }
  pay(e: Enigma) { return 5 + e.stars * 5; }
  /** solved for the first time: true */
  finish(e: Enigma) { delete this.at[e.id]; if (this.done.has(e.id)) { this.on.store?.(); return false; } this.done.add(e.id); if(this.done.size===1&&!this.album.companion)this.album.companion=e.id; this.g.wallet.earn(this.pay(e)); this.lamps(); this.on.store?.(); return true; }
  private init() {
    const g = this.g;
    for (const e of ENIGMAS) this.list.push({ e, ...plant(g, e.x, e.z) });
    this.stands = new Stands(g, this.list, cabinet, [0.6, 1.75, 0.42], 'cabinet');
    this.halo = new Halos(this.list.length); g.scene.add(this.halo.mesh); this.list.forEach((c) => this.halo!.add(c.x + Math.sin(c.yaw) * 0.12, c.y + 1.3, c.z + Math.cos(c.yaw) * 0.12, 0.8, 0xffc46b, 0)); this.lamps();
  }
  private lamps() { const n = G.uNight.value; this.list.forEach((c, i) => this.halo?.set(i, this.special(c.e)&&!this.album.completed(c.e.id) ? .65+.3*n : this.done.has(c.e.id) ? 0.05 + 0.1 * n : 0.16 + 0.42 * n)); }
  where(e: Enigma) { return this.list.find((c) => c.e === e); }
  approach(c: Cabinet) { return new THREE.Vector3(c.x + Math.sin(c.yaw) * 1.3, c.y + 0.08, c.z + Math.cos(c.yaw) * 1.3); }
  prompt(): string | null {
    const g = this.g, P = g.player, h = g.hpos; if (g.rooms.inside || P.biking || P.driving || !P.grounded || g.scooters.riding) return null; let b: Cabinet | null = null, bd = 1.7; for (const c of this.list) { if (Math.abs(c.y - h.y) > 1.3) continue; const d = Math.hypot(c.x - h.x, c.z - h.z); if (d < bd) { bd = d; b = c; } } if (!b) return null;
    if (g.input.enabled && g.input.hit('KeyE')) { this.on.open?.(b.e); return null; } return (this.special(b.e)?'☾ ':'') + (this.done.has(b.e.id) ? '✓ ' : '') + tx('Bulmaca · ', 'Puzzle · ') + L(b.e.name);
  }
  private n = -1;
  update() {
    if (!this.stands) this.init();
    if(this.g.clock>=this.nextDayCheck){
      this.nextDayCheck=this.g.clock+5;
      if(this.album.refresh())this.lamps();
    }
    const out = !this.g.rooms.inside;
    this.companion.update(this.g,this.album,out); this.halo!.mesh.visible = out; this.stands!.update(out); const n = Math.round(G.uNight.value * 20); if (out && n !== this.n) { this.n = n; this.lamps(); }
  }
}
