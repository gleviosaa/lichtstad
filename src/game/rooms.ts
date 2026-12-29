import * as THREE from 'three';
import { G, L_ROOM } from '../render/globals';
import { DEEP } from '../world/heightfield';
import { smooth } from '../core/noise';
import { tx } from '../ui/text';
import type { Game } from './game';
import type { Puzzle } from './kit';

/** a lamp inside a closed room; `f` flickers it (0..1), `key` marks the one that throws shadows */
export interface RoomLamp { p: THREE.Vector3; c: THREE.Color; r: number; i: number; f?: (t: number) => number; key?: boolean }
export interface RoomDef { lamps: RoomLamp[]; amb: [number, number, number]; exposure?: [number, number, number]; haze?: number; /** height (world) below which you have fallen */ pit?: number; box: THREE.Box3 }
/** a way in or out: `to` is where you come out, `yaw` where you look */
export interface Door { p: THREE.Vector3; r: number; to: THREE.Vector3; yaw: number; label: () => string | null; pz: Puzzle; inside: boolean }
/** what gives a hidden place away */
export interface Lure { p: THREE.Vector3; r: number; kind: 'hum' | 'tick' | 'drip' | 'clank' | 'wind' | 'chime'; say: [string, string] }

/** Closed rooms far below the city: own light, own shadows, nothing of the world above is drawn. Also the sound that leads you to them. */
export class Rooms {
  shops: Puzzle[]=[]; cur: Puzzle | null = null; doors: Door[] = []; private cube = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, format: THREE.RedFormat, generateMipmaps: false }); private cam = new THREE.CubeCamera(0.05, 60, this.cube); private sh = new THREE.Scene(); private mat: THREE.ShaderMaterial; private far = { value: 24 }; private at = { value: new THREE.Vector3() };
  private job: { t: number; go: () => void; done: boolean } | null = null; heard = new Set<string>(); private pick: RoomLamp[] = [];
  constructor(private g: Game) {
    this.mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uL: this.at, uF: this.far }, vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: 'varying vec3 w; uniform vec3 uL; uniform float uF; void main(){ gl_FragColor=vec4(distance(w,uL)/uF,0.,0.,1.); }' });
    this.sh.overrideMaterial = this.mat; this.sh.matrixAutoUpdate = false; this.cam.children.forEach((c) => { c.layers.set(L_ROOM); }); this.cam.layers.set(L_ROOM); G.uInCube.value = this.cube.texture;
  }
  /** black out, do something, come back */
  fade(go: () => void) { if (this.job) return; this.job = { t: 0, go, done: false }; this.g.player.frozen = true; }
  get busy() { return !!this.job; }
  /** ends the fade at once; the test player has no time for it */ wake() { this.job = null; this.g.player.frozen = false; this.g.pipe.fade.value = 0; }
  through(d: Door) { this.g.snd?.door(); this.fade(() => { const P = this.g.player, r = this.g.rig; P.teleport(d.to.clone(), d.yaw); r.yaw = d.yaw + Math.PI; r.pitch = 0.12; r.snap(); }); }
  private world(on: boolean) { const g = this.g; for (const o of [g.terrain.group, g.grass.group, g.water.mesh, g.paint.group, g.forest.group, g.shrubs.group, g.lmGroup, g.lampMap.glow, g.city.group, g.traffic.group, g.people.group, g.wildlife.group, g.atmo.dome, g.quest.outdoors]) if (o) o.visible = on; g.pipe.indoor = !on; if (on) { g.pipe.shadows.force = 4; g.atmo.invalidate(); } }
  private set(p: Puzzle | null) {
    if (p === this.cur) return; if (!this.cur || !p) this.world(!p); this.home(p); this.cur = p; for(const q of this.shops)q.group.visible=q===p; this.g.people.group.visible=!p||this.shops.includes(p); G.uIn.value = p ? 1 : 0; const e = this.g.pipe.expRange.value; const r = p?.room; if (r) { e.set(...(r.exposure ?? [0.4, 3.0, 0.11])); G.uInA.value.set(...r.amb); G.uInK.value.z = r.haze ?? 0.008; if(!this.shops.includes(p!))this.g.quest.enterRoom(p!); } else e.set(0.05, 2.6, 0.135);
    this.g.pipe.frame = 0; /* the eye does not have to adapt across a cut */
  }
  /** falling or R inside a room must lead to a lantern of that room, and outside again to the one from before */
  private home(p: Puzzle | null) { const q = this.g.quest; if (!this.cur) this.before = q['last']; if (!p) { if (q['last']?.pz.room) q['last'] = this.before; } else if (q['last']?.pz !== p && p.lanterns.length) { let i = p.lanterns.length - 1; while (i > 0 && !p.lanterns[i].lit) i--; q['last'] = { pz: p, i }; } }
  private before: { pz: Puzzle; i: number } | null = null;
  /** true when the world above does not need to be updated */
  get inside() { return !!this.cur; }
  update(dt: number) {
    const g = this.g, h = g.hpos, J = this.job;
    if (J) { J.t += dt; const k = J.t < 0.32 ? J.t / 0.32 : 1 - smooth(0.5, 0.95, J.t); g.pipe.fade.value = Math.min(1, Math.max(0, k)); if (J.t >= 0.32 && !J.done) { J.done = true; g.player.frozen = false; J.go(); } if (J.t > 0.95) { g.pipe.fade.value = 0; this.job = null; } }
    const deep = g.player.pos.y < g.hf.at(g.player.pos.x, g.player.pos.z) - DEEP; const at = deep ? this.shops.find(p=>p.room!.box.containsPoint(g.player.pos)) ?? g.quest.list.find((p) => p.room && p.room.box.containsPoint(g.player.pos)) ?? this.cur : null; this.set(at ?? null); if (!this.cur) return this.lure(dt);
    // the nearest lamps, the one with the shadow first
    const R = this.cur.room!, C = g.cam.position; const on = R.lamps.filter((l) => (l.f ? l.f(g.clock) : 1) * l.i > 0.001 && l.p.distanceTo(C) < l.r + 45); on.sort((a, b) => (a.key ? -1e6 : a.p.distanceTo(C) - a.r) - (b.key ? -1e6 : b.p.distanceTo(C) - b.r)); const L = (this.pick = on.slice(0, 14)); G.uInN.value = L.length;
    L.forEach((l, i) => { const f = l.i * (l.f ? l.f(g.clock) : 1); G.uInP.value[i].set(l.p.x, l.p.y, l.p.z, l.r); G.uInC.value[i].set(l.c.r * f, l.c.g * f, l.c.b * f); });
    const key = !!L[0]?.key; G.uInK.value.y = key ? 1 : 0; if (key) { this.far.value = L[0].r + 1; G.uInK.value.x = this.far.value; this.at.value.copy(L[0].p); this.cam.position.copy(L[0].p); this.sh.children = [this.cur.group]; this.cam.updateMatrixWorld(true); const c0 = g.r.getClearColor(new THREE.Color()).clone(), a0 = g.r.getClearAlpha(); g.r.setClearColor(0xffffff, 1); this.cam.update(g.r, this.sh); g.r.setClearColor(c0, a0); this.sh.children = []; }
    if (R.pit !== undefined && g.player.pos.y < R.pit && !this.job) { g.snd?.splash(); this.fade(() => { this.cur?.onFall?.(); if (!g.quest.respawn()) { const d = this.doors.find((q) => q.pz === this.cur && !q.inside); if (d) g.player.teleport(d.to.clone(), d.yaw); } }); }
  }
  /** hidden places are not on any map: you hear them before you see them */
  private lure(_dt: number) {
    const g = this.g, h = g.hpos; for (const p of g.quest.list) { const l = p.lure; if (!l || p.done || g.quest.found.has(p.id)) continue; const d = l.p.distanceTo(h); if (d > l.r) continue; const k = 1 - d / l.r; const a = Math.atan2(l.p.x - h.x, l.p.z - h.z) - g.rig.yaw - Math.PI; g.snd?.lure(l.kind, k * k, Math.max(-0.9, Math.min(0.9, -Math.sin(a))));
      if (k > 0.3 && !this.heard.has(p.id)) { this.heard.add(p.id); g.quest.on.toast?.(tx(...l.say)); } }
  }
}
