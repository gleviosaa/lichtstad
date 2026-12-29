import * as THREE from 'three';
import type { Game } from './game';
import type { Friend } from './friend';
import type { Walker } from './people';
import type { GameId } from './company';
import { archMat, Geo } from '../world/geo';
import { gameTable, REACH, STOOL } from '../world/boardset';
import { L_ROOM } from '../render/globals';
import { Match, LEVELS, type Level } from './match';
import { tx } from '../ui/text';

/** a table for two; the seats stand at +z and -z of it */
export interface Table { x: number; y: number; z: number; yaw: number; home: string }
const SEE = 170, V = () => new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
/** where the tables stand: flat, free of trees, bicycles and lamp posts, beside the paths. x, z, turn */
const AT: [number, number, number][] = [[324, 35, 1.1], [566.7, 838.2, 2.6], [851.9, -579.1, 0.4], [1778, -1225, 5.1], [-1862.6, -266, 3.3], [-187, 2043, 0.9], [28.5, 209.4, 2.2]];

/** Tables with a chess board in parks, on squares and at home: sit down, choose a game, play a friend or somebody from the neighbourhood. */
export class Tables {
  list: Table[] = []; match: Match | null = null; /** seat of the player: 0 at +z, 1 at -z */ seat = 0; at: Table | null = null; /** who sits across when the computer plays */ partner: Walker | null = null;
  private mesh: THREE.InstancedMesh | null = null; private t = 0; private solid = new Set<number>(); private due: { f: Friend; x: GameId; at: Table; seat: number } | null = null;
  on: { choose?: () => void } = {};
  constructor(private g: Game) {}

  private init() {
    const g = this.g;
    for (const [x, z, yaw] of AT) this.list.push({ x, y: g.hf.at(x, z), z, yaw, home: '' });
    const b = new Geo();
    gameTable(b);
    const m = (this.mesh = new THREE.InstancedMesh(Geo.mk(b.arch), archMat(), this.list.length));
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    m.name = 'game-tables';
    m.count = 0;
    g.scene.add(m);
  }
  matrix(t: Table) { return new THREE.Matrix4().compose(new THREE.Vector3(t.x, t.y, t.z), new THREE.Quaternion().setFromAxisAngle(UP, t.yaw), ONE); }
  private spot(t: Table, seat: number) { return V().set(0, 0, seat ? -REACH : REACH).applyMatrix4(this.matrix(t)); }
  /** beside the free seat, for somebody who comes from elsewhere */
  approach(t: Table) { return V().set(0.3, 0.05, REACH + 0.6).applyMatrix4(this.matrix(t)); }
  /** the board of a home the player is in */
  private indoor(): Table[] {
    const g = this.g, h = g.homes.cur;
    if (!h) return [];
    return g.homes.placed(h).filter((q) => q.p === 'gametable').map((q) => { const p = h.k.w(q.x, 0, q.z); return { x: p.x, y: p.y, z: p.z, yaw: q.r, home: h.def.id }; });
  }
  nearest() { const h = this.g.hpos; return this.list.slice().sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0] ?? null; }
  private find(p: THREE.Vector3, r: number): [Table, number] | null {
    let b: [Table, number] | null = null, bd = r;
    for (const t of this.g.rooms.inside ? this.indoor() : this.list) {
      if (Math.abs(t.y - p.y) > 1.2 || Math.hypot(t.x - p.x, t.z - p.z) > 3) continue;
      for (const s of [0, 1]) { const q = this.spot(t, s), d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; b = [t, s]; } }
    }
    return b;
  }
  private taken(t: Table, s: number) { const q = this.spot(t, s); return this.g.friends.list.some((f) => f.near && f.at.v?.k === 'sit' && f.pos.distanceTo(q) < 0.5); }

  prompt(): string | null {
    const g = this.g, P = g.player;
    if (g.sit.on || P.biking || P.driving || !P.grounded) return null;
    const b = this.find(P.pos, 0.85);
    if (!b) return null;
    if (this.taken(...b)) return null;
    if (g.input.enabled && g.input.hit('KeyE')) this.sit(...b);
    return tx('Otur · Satranç ve dama', 'Sit down · Chess and draughts');
  }
  private sit(t: Table, s: number) {
    const g = this.g;
    this.at = t;
    this.seat = s;
    g.sit.down(this.spot(t, s), t.yaw + (s ? 0 : Math.PI), STOOL);
    g.sit.extra = () => this.seated();
    g.sit.onUp = () => { this.stop(); this.at = null; };
    g.rig.yaw = t.yaw + (s ? Math.PI : 0) + 0.5;
  }
  private seated() {
    const g = this.g, M = this.match, hit = () => g.input.enabled && g.input.hit('KeyE');
    if (g.quest.focus) return '!';
    if (M && !M.over) { if (hit()) M.look(); return M.mine ? tx('Tahtaya bak · Sıra sende', 'Look at the board · Your turn') : tx('Tahtaya bak', 'Look at the board'); }
    if (hit()) this.on.choose?.();
    return M ? M.result + ' · ' + tx('Yeni oyun', 'New game') : tx('Oyun seç', 'Choose a game') + ' · ' + tx('yürüyünce kalkarsın', 'walk to get up');
  }

  // ---- games
  /** against somebody from the neighbourhood */
  local(x: GameId, level: Level) {
    const t = this.at, last = this.match;
    if (!t) return;
    const side = last && last.vs === null && last.over && last.id === x ? (-last.side as 1 | -1) : 1;
    this.stop();
    this.match = new Match(this.g, x, this.matrix(t), this.seat, side, null, level);
    const w = this.g.people.partner(this.spot(t, 1 - this.seat), t.yaw + (this.seat ? Math.PI : 0), STOOL, LEVELS[level].type, !!this.g.rooms.inside);
    this.partner = w;
    this.match.look();
  }
  /** both said yes; the one who asked begins */
  agreed(f: Friend, x: GameId, first: boolean) {
    const g = this.g;
    if (first) {
      if (!this.at) { g.friends.send({ t: 'to', id: f.id, m: { k: 'quit' } }); return; }
      this.stop();
      this.match = new Match(g, x, this.matrix(this.at), this.seat, 1, f);
      this.match.look();
      return;
    }
    const at = new THREE.Vector3(...(f.at.p as [number, number, number]));
    const b = f.at.i === g.friends.inside ? this.find(at, 1.2) : f.at.i ? null : this.list.map((t): [Table, number] => [t, this.spot(t, 0).distanceTo(at) < this.spot(t, 1).distanceTo(at) ? 0 : 1]).find(([t]) => Math.hypot(t.x - at.x, t.z - at.z) < 2) ?? null;
    if (!b) { g.friends.send({ t: 'to', id: f.id, m: { k: 'quit' } }); g.quest.on.toast?.(tx('O masaya şu an gidilemiyor', 'That table is out of reach right now')); return; }
    const [t, s] = b;
    if (this.at) g.sit.up();
    this.stop();
    this.match = new Match(g, x, this.matrix(t), 1 - s, -1, f);
    this.due = { f, x, at: t, seat: 1 - s };
    if (!g.rooms.inside && Math.hypot(t.x - g.hpos.x, t.z - g.hpos.z) > 6) { const p = this.spot(t, 1 - s); p.y += 0.05; g.company.on.go?.(p, t.yaw + (1 - s ? Math.PI : 0), f.name); }
  }
  hear(f: Friend, m: any) {
    const M = this.match;
    if (!M || M.vs !== f) return;
    if (m.k === 'move') M.receive(m);
    else if (m.k === 'quit') M.end(tx(`${f.name} masadan kalktı`, `${f.name} left the table`), false);
  }
  private stop() {
    if (this.match) { this.match.close(); this.match = null; }
    if (this.partner) { this.g.people.dismiss(this.partner); this.partner = null; }
  }

  update(dt: number) {
    const g = this.g, h = g.hpos;
    if (!this.mesh) this.init();
    if (this.due && !g.rooms.busy && g.input.enabled && !g.player.driving) {
      const d = this.due;
      this.due = null;
      if (g.player.biking) g.player.mount(false);
      if (this.match?.vs === d.f) { const M = this.match; this.sit(d.at, d.seat); this.match = M; M.look(); }
    }
    this.match?.update(dt);
    if ((this.t -= dt) > 0) return;
    this.t = 0.5;
    const m = this.mesh!;
    let n = 0;
    this.list.forEach((t, i) => {
      const near = !g.rooms.inside && Math.hypot(t.x - h.x, t.z - h.z) < SEE;
      if (near) { t.y = g.hf.at(t.x, t.z); m.setMatrixAt(n++, this.matrix(t)); }
      if (near === this.solid.has(i)) return;
      if (!near) { this.solid.delete(i); g.ph.dropStatic('gt' + i); return; }
      this.solid.add(i);
      const b = new Geo();
      b.boxCol(0, 0, 0, 0.86, 0.75, 0.8);
      for (const s of [-1, 1]) b.boxCol(0, 0, s * REACH, 0.3, STOOL, 0.3);
      g.ph.addStatic(b.colliderGeometry().applyMatrix4(this.matrix(t)), 'gt' + i);
    });
    m.count = n;
    m.visible = n > 0;
    m.instanceMatrix.needsUpdate = true;
  }
}
/** pieces and marks are drawn in rooms and in the street alike */
export const both = (o: THREE.Object3D) => { o.traverse((c) => c.layers.enable(L_ROOM)); return o; };
