import { EASE } from './ease';
import * as THREE from 'three';
import type { Game } from './game';
import { makePuzzles } from './puzzles';
import { makeRiddles } from './riddles';
import { makeSecrets } from './secrets';
import { BONUS } from './story';
import { ITEMS } from './items';
import { lang, tx } from '../ui/text';
import type { Focus, Puzzle } from './kit';
import { K, Halos } from './fx';
import { smooth } from '../core/noise';
import { lean } from '../render/lean';

export interface QuestEvents { lantern?: (p: Puzzle, i: number) => void; enter?: (p: Puzzle) => void; leave?: (p: Puzzle) => void; chest?: (p: Puzzle) => void; prompt?: (s: string | null) => void; turn?: () => void; solved?: (p: Puzzle) => void; toast?: (s: string) => void; secret?: (p: Puzzle) => void; focus?: (f: Focus | null) => void; hours?: (h: number) => void; greet?: (s: [string, string], w: { x: number; y: number; z: number }) => void }
/** Lanterns, chests, updrafts and progress. */
export class Quest {
  private tips = { hang: 0 }; list: Puzzle[] = []; active: Puzzle | null = null; found = new Set<string>(); /** the panel the player is working at */ focus: Focus | null = null; /** somebody is speaking */ talking = false; on: QuestEvents = {}; halos!: Halos; private last: { pz: Puzzle; i: number } | null = null; private acc = 0; private halo = new Map<object, number>();
  /** hidden places, found or not */ get secrets() { return this.list.filter((p) => p.hidden); }
  /** things that belong to hidden places but stand in the city */ outdoors = new THREE.Group();
  constructor(private g: Game) {}
  enterRoom(p: Puzzle) { if (p.hidden && !this.found.has(p.id)) { this.found.add(p.id); this.on.secret?.(p); } }
  *build() { const s = [...makeRiddles(this.g), ...makePuzzles(this.g), ...makeSecrets(this.g)]; this.halos = new Halos(900); this.g.scene.add(this.halos.mesh, this.outdoors); for (const b of s) { const p = b.build(); if (!p) continue; p.bonus = BONUS.includes(p.id); p.finish(this.g.scene, this.g.lampMap, this.outdoors); this.g.rooms.doors.push(...p.doors); for (const q of p.glowPts) if (this.halos.n < 880 && !p.mirror) this.halos.add(q.p.x, q.p.y, q.p.z, q.s, q.c, 0.10); this.list.push(p); yield p; } this.g.player.updraft = (p) => { let v = 0; for (const z of this.list) for (const d of z.drafts) { const r = Math.hypot(p.x - d.p.x, p.z - d.p.z); if (r < d.r && p.y > d.p.y - 1 && p.y < d.p.y + d.h) v = Math.max(v, d.v * smooth(d.r, d.r * 0.6, r)); } return v; }; }
  /** a street course goes up while the game runs */
  add(p: Puzzle) { p.finish(this.g.scene, this.g.lampMap, this.outdoors); lean(this.g.r, p.group); for (const l of p.lights) this.g.lampMap.patch(l.p.x, l.p.z, l.r); this.list.push(p); this.g.people.recheck(); }
  /** and comes down again when nobody is near, so that its memory is free */
  drop(p: Puzzle) { const g = this.g, c = new THREE.Color(); p.gone = true; for (const f of p.onDrop) f(); this.list = this.list.filter((q) => q !== p); if (this.last?.pz === p) this.last = null; if (this.active === p) { this.active = null; this.on.leave?.(p); } g.ph.dropStatic('pz-' + p.id); g.ph.dropStatic('aid-' + p.id); g.ph.movers = g.ph.movers.filter((m) => !p.movers.includes(m)); for (const l of p.lights) { g.lampMap.add(l.p.x, l.p.z, l.r, -l.i * 0.35, c.set(l.c)); g.lampMap.patch(l.p.x, l.p.z, l.r); } p.group.removeFromParent(); p.group.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.geometry.dispose(); const k = m.material as THREE.Material; if ((k as THREE.MeshBasicMaterial).isMeshBasicMaterial) k.dispose(); }); g.people.recheck(); }
  allLit(p: Puzzle) { return p.lanterns.every((l) => l.lit); }
  light(p: Puzzle, i: number, quiet = false) { const l = p.lanterns[i]; if (l.lit) return; l.lit = true; l.flame.visible = true; l.cold.visible = false; if (!quiet) { const f = this.g.fx; f.burst(l.p.x, l.p.y + 1.9, l.p.z, 40, 0xffb45a, 4); f.ring(l.p.x, l.p.y, l.p.z, 3, 0xffb45a, 0.9, 2.5); this.on.lantern?.(p, i); } }
  respawn() { const L = this.last; if (!L) return false; const l = L.pz.lanterns[L.i]; this.g.player.teleport(l.p.clone().add(new THREE.Vector3(Math.sin(l.yaw) * 0.6, 0.25, Math.cos(l.yaw) * 0.6)), l.yaw); this.g.rig.snap(); return true; }
  get canReturn() { return !!this.last; }
  open(f: Focus | null) { if (this.focus === f) return; this.focus = f; this.on.focus?.(f); }
  /** the riddle is cracked: its chest unlocks */
  crack(p: Puzzle) { if (p.solved) return; p.solved = true; if (p.free) p.lanterns.forEach((_, i) => this.light(p, i)); const c = p.free ? p.chest.p : p.goalAt ?? p.chest.p; this.g.fx.ring(c.x, c.y + 0.4, c.z, 4, 0xffd48a, 1.4, 3); this.g.fx.burst(c.x, c.y + 1, c.z, 60, 0xffd48a, 5); this.on.solved?.(p); p.onSolved?.(); }
  complete(p: Puzzle, quiet = false) { p.done = true; p.solved = true; if (quiet) p.restore?.(); p.chest.open = quiet ? 1 : 0.001; this.found.add(p.id); if (quiet) p.lanterns.forEach((_, i) => this.light(p, i, true)); else this.on.chest?.(p); }
  update(dt: number) {
    const P = this.g.player, h = this.g.hpos, fx = this.g.fx, t = this.g.clock; let best: Puzzle | null = null, bd = 1e9; let prompt: string | null = null; this.acc += dt;
    const inn = this.g.rooms.cur; for (const p of this.list) { const d = inn || p.room ? (p === inn ? 0 : 1e9) : p.bounds.distanceToPoint(h); p.group.visible = inn || p.room ? p === inn : p.bounds.distanceToPoint(this.g.cam.position) < 1500; if (p.lod && p.group.visible) p.lod(p.bounds.distanceToPoint(this.g.cam.position)); if (d < bd) { bd = d; best = p; } if (d > 60) continue;
      p.lanterns.forEach((l, i) => { const near = l.p.distanceTo(h) < 2.5; if (!l.lit && near && P.grounded) { this.light(p, i); } if (l.lit && near && P.grounded && (!this.last || this.last.pz !== p || i >= this.last.i || true)) { if (this.last?.pz !== p || this.last.i !== i) P.moves.refill(); this.last = { pz: p, i }; } if (l.lit && Math.random() < dt * 9) fx.add({ x: l.p.x, y: l.p.y + 1.85, z: l.p.z, vy: 0.5, life: 0.7, s0: 0.10, s1: 0.03, col: 0xffa040, i: 3, kind: K.flame, turb: 1 }); });
      for (const u of p.uses) if (!this.focus && u.p.distanceTo(h) < u.r && P.grounded && !P.biking && u.on()) { const lb = u.label ? u.label() : tx('Aynayı çevir', 'Turn the mirror'); if (lb === null) continue; prompt = lb; if (lb[0] !== '!' && this.g.input.enabled && this.g.input.hit('KeyE')) { P.interactT = 0.35; u.act(); this.on.turn?.(); } break; }
      const c = p.chest, may = p.solved && p.id !== 'find' && (p.free || this.allLit(p)) && c.p.distanceToSquared(h) < 14400; if (c.hot.visible !== may) { c.hot.visible = may; c.cold.visible = !may; } if (may && c.open <= 0 && c.p.distanceToSquared(h) < 1600 && Math.random() < dt * 9) { const u = Math.random() * 2 - 1, e = Math.random() < 0.5 ? -1 : 1, x = u * 0.62, z = e * 0.41, s = Math.sin(c.yaw), q = Math.cos(c.yaw); fx.add({ x: c.p.x + q * x + s * z, y: c.p.y + 0.64, z: c.p.z - s * x + q * z, vy: 0.25 + Math.random() * 0.3, life: 1.3, s0: 0.035, s1: 0.008, col: 0xffb45a, i: 5 }); }
      if (c.open > 0) { c.open = Math.min(1, c.open + dt / 1.6); const u = smooth(0, 0.6, c.open); c.lid.rotation.x = -1.9 * u; c.coil.visible = c.open > 0.25; c.coil.position.y = 0.5 + 1.35 * smooth(0.25, 1, c.open) + Math.sin(t * 1.6) * 0.06; c.coil.rotation.y = t * 0.9; for (let o: THREE.Object3D | null = c.coil; o; o = o.parent) if (o === p.group) break; c.coil.updateMatrix(); c.lid.updateMatrix(); c.coil.matrixWorldNeedsUpdate = c.lid.matrixWorldNeedsUpdate = true; if (Math.random() < dt * 24) fx.add({ x: c.p.x, y: c.p.y + 1.6, z: c.p.z, vx: (Math.random() - 0.5) * 1.4, vy: 0.8, vz: (Math.random() - 0.5) * 1.4, life: 1.2, s0: 0.06, s1: 0.01, col: 0xffb45a, i: 6 }); }
      else if (c.p.distanceTo(h) < 2.6 && P.grounded) { if (!p.solved) prompt ??= '!' + tx('Sandık kilitli. Önce bulmacayı çöz', 'Locked. Solve the riddle first'); else if (p.free || this.allLit(p)) { prompt = tx('Sandığı aç', 'Open the chest'); if (this.g.input.hit('KeyE')) { P.interactT = 0.9; this.complete(p); prompt = null; } } else prompt = '!' + p.lanterns.filter((l) => !l.lit).length + ' ' + tx('fener hâlâ sönük', 'lanterns still dark'); }
      p.tick?.(t, dt); }
    if(!prompt&&!this.focus&&!this.talking&&!P.biking&&!P.driving&&!this.g.rooms.busy&&!this.g.trip.riding)
      prompt=this.g.hoops.prompt()??this.g.scooters.prompt()??this.g.tables.prompt()??this.g.tales.prompt()??this.g.season.prompt()??this.g.sit.prompt()??this.g.cafe.prompt()??this.g.work?.prompt()??this.g.homes?.prompt()??this.g.night?.prompt()??null;
    const near0 = () => { const w = this.g.people.nearest(1.5); return !!w && w.mode === 'npc'; };
    if (!prompt && !this.focus && !P.biking && !P.driving && !this.g.rooms.busy) for (const d of this.g.rooms.doors) if (d.inside === !!inn && d.p.distanceTo(h) < d.r) { const lb = d.label(); if (!lb) continue; prompt = lb; if (lb[0] !== '!' && this.g.input.enabled && this.g.input.hit('KeyE')) { prompt = null; this.g.rooms.through(d); } break; }
    if (!inn && !prompt && !this.focus && !this.talking) { const b = this.g.touch.shot; if (b) { prompt = b; if (this.g.input.enabled && this.g.input.hit('KeyE')) this.g.touch.shoot(); } }
    { const T = this.g.trip, s = !inn && !prompt && !this.focus && !this.talking ? T.prompt() : null; if (s) { prompt = s; if (s[0] !== '!' && this.g.input.enabled && this.g.input.hit('KeyE') && T.use()) prompt = null; } }
    if (!prompt && !inn && this.g.scooters.riding) prompt = this.g.scooters.prompt();
    const D = this.g.drive, drv = !inn && !prompt && !this.focus && !this.talking && !(near0() && !P.biking) ? D.prompt() : null; if (drv) { prompt = drv; if (this.g.input.enabled && this.g.input.hit('KeyE') && D.enter()) prompt = null; }
    if(!inn&&!prompt&&!this.focus&&!this.talking&&!P.biking&&!D.in&&!near0())prompt=this.g.night.animal();
    const S = this.g.story; if (!inn && !prompt && !this.focus && !P.biking && !D.in) { const w = this.g.people.nearest(2.4, 4.4); if (w && !S.queue.length && !this.talking && !this.g.rooms.busy && !this.g.trip.riding) { const nel = w.mode === 'npc'; prompt = nel ? tx('Nel ile konuş', 'Talk to Nel') : tx('Sohbet et', 'Talk to resident'); if (this.g.input.enabled && this.g.input.hit('KeyE')) { w.data.talk = 3.5; P.yaw = Math.atan2(w.x - h.x, w.z - h.z); if (nel) S.talk(); else this.g.night.meet(w); prompt = null; } } }
    if(!inn&&!prompt&&!this.focus&&!this.talking&&!P.biking&&!D.in&&!S.queue.length)
      prompt=this.g.night.street.prompt();
    void ITEMS; void lang; const near = bd < 12 && !this.g.trip.riding ? best : null; P.moves.course = !!near && near.kind === 'jump' && !near.done; if (near !== this.active) { if (this.active) this.on.leave?.(this.active); this.active = near; if (near) { if (near.hidden && !near.room) this.enterRoom(near); else if (!near.hidden) this.on.enter?.(near); S.entered(near.id); } } { const M = P.moves; if (M.hang) { if (this.tips.hang < 9) { this.tips.hang += dt; prompt = '!<kbd>Space</kbd>' + tx('Yukarı çık', 'Climb up') + ' <kbd>A</kbd><kbd>D</kbd>' + tx('Yana kay', 'Move along') + ' <kbd>C</kbd>' + tx('Bırak', 'Let go'); } } else if (M.canPull && P.vel.y < -4.5 && !P.gliding && P.airTime > 0.45 && (M.course || P.vel.y < -11)) prompt = '!<kbd>Q</kbd>' + tx('Işık ipi', 'Rope of light') + (EASE.rope < 50 ? ` · ${M.ropes}` : ''); else if (!prompt && !inn && this.g.lampRun.target && !M.course && this.g.lampRun.total < 5) prompt = '!<kbd>Q</kbd>' + tx('İpi lambaya at', 'Throw the rope at the lamp'); } this.on.prompt?.(prompt); void this.halo;
  }
}
