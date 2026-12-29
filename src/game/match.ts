import * as THREE from 'three';
import type { Game } from './game';
import type { Friend } from './friend';
import type { GameId } from './company';
import { Thinker, type BoardGame, type Move } from '../core/boardgame';
import { BISHOP, Chess, KNIGHT, QUEEN, ROOK } from '../core/chess';
import { Dam } from '../core/dam';
import { archMat, Geo } from '../world/geo';
import { CELL, damBoard, piece, TOP } from '../world/boardset';
import { L_ROOM } from '../render/globals';
import { QUALITY } from '../render/quality';
import type { Focus } from './kit';
import { tx } from '../ui/text';

export type Level = 0 | 1 | 2;
/** how far they look and how much they let slip; type: who sits there */
export const LEVELS: { n: string; what: [string, string]; type: number; chess: [number, number]; dam: [number, number] }[] = [
  { n: 'Sanne', what: ['Yeni öğreniyor', 'Still learning'], type: 2, chess: [1, 90], dam: [1, 70] },
  { n: 'Joris', what: ['Her pazar oynar', 'Plays every Sunday'], type: 1, chess: [3, 22], dam: [4, 14] },
  { n: 'Hans', what: ['Kulüp şampiyonu', 'Champion of the club'], type: 5, chess: [4, 4], dam: [7, 3] },
];
const cache = new Map<string, THREE.BufferGeometry>();
const geoOf = (id: GameId, p: number) => { const k = id + p; let g = cache.get(k); if (!g) { const b = new Geo(); piece(b, id, p); g = Geo.mk(b.arch); cache.set(k, g); } return g; };
/** a little brighter than daylight on the board, so that they read in the sun */
const mark = (color: number, a: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.2), transparent: true, opacity: a, depthWrite: false, toneMapped: false });
const M = { last: mark(0xd9b04a, 0.34), pick: mark(0x59c8ff, 0.5), to: mark(0x3fae6a, 0.72), can: mark(0x59c8ff, 0.24), over: mark(0xffffff, 0.26), check: mark(0xe5482f, 0.55) };
const RING: THREE.BufferGeometry = new THREE.CircleGeometry(0.24, 24).rotateX(-Math.PI / 2), FULL: THREE.BufferGeometry = new THREE.PlaneGeometry(0.97, 0.97).rotateX(-Math.PI / 2);
const PROMO = [QUEEN, ROOK, BISHOP, KNIGHT];
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
interface Slide { o: THREE.Object3D; path: THREE.Vector3[]; t: number; lift: number }

/** One game of chess or draughts on a table: the pieces, the player's hand, and whoever plays against them. */
export class Match {
  game: BoardGame; over = false; result = ''; private root = new THREE.Group(); private at: (THREE.Mesh | null)[]; private marks = new THREE.Group(); private hoverMark: THREE.Mesh;
  private sel: number[] = []; private promo: { from: number; to: number; men: THREE.Object3D[] } | null = null; private slides: Slide[] = []; private wait = 0.6; private brain: Thinker | null = null; private queue: { n: number; s: number[]; p: number }[] = []; private ply = 0; private lost = [0, 0]; private focus: Focus | null = null; private legal: Move[] = []; private inv = new THREE.Matrix4(); private n: number; private c: number; private y0: number; private after: (() => void) | null = null;

  constructor(private g: Game, readonly id: GameId, table: THREE.Matrix4, readonly seat: number, readonly side: 1 | -1, /** null: somebody from the neighbourhood */ readonly vs: Friend | null, private level: Level = 1) {
    this.game = id === 'chess' ? new Chess() : new Dam();
    this.n = this.game.size;
    this.c = CELL[id];
    this.y0 = TOP + (id === 'dam' ? 0.0132 : 0.0017);
    this.at = Array(this.n * this.n).fill(null);
    // the root stands so that side 1 sits at its +z
    const flip = (seat === 0) === (side === 1) ? 0 : Math.PI;
    this.root.applyMatrix4(table.clone().multiply(new THREE.Matrix4().makeRotationY(flip)));
    this.root.updateMatrixWorld(true);
    this.inv.copy(this.root.matrixWorld).invert();
    if (id === 'dam') { const b = new Geo(); damBoard(b); const m = new THREE.Mesh(Geo.mk(b.arch), archMat()); m.position.y = TOP + 0.001; m.receiveShadow = true; this.root.add(m); }
    this.hoverMark = this.plate(M.over, FULL);
    this.hoverMark.visible = false;
    this.root.add(this.marks, this.hoverMark);
    this.game.board.forEach((p, s) => { if (p) this.at[s] = this.man(p, s); });
    this.legal = this.game.moves();
    this.layers();
    g.scene.add(this.root);
  }
  get mine() { return !this.over && this.game.turn === this.side && !this.slides.length; }
  get who() { return this.vs ? this.vs.name : LEVELS[this.level].n; }
  private layers() { this.root.traverse((o) => o.layers.enable(L_ROOM)); }
  private pos(s: number, y = this.y0) { return new THREE.Vector3(((s % this.n) - (this.n - 1) / 2) * this.c, y, -(Math.floor(s / this.n) - (this.n - 1) / 2) * this.c); }
  private man(p: number, s: number) {
    const m = new THREE.Mesh(geoOf(this.id, p), archMat());
    m.position.copy(this.pos(s));
    m.rotation.y = (p > 0 ? 0 : Math.PI) + (this.id === 'chess' && Math.abs(p) === KNIGHT ? 0.6 : 0);
    m.castShadow = m.receiveShadow = true;
    this.root.add(m);
    return m;
  }
  private plate(mat: THREE.Material, geo: THREE.BufferGeometry) { const m = new THREE.Mesh(geo, mat); m.scale.setScalar(this.c); m.layers.enable(L_ROOM); return m; }

  // ---- marks on the board
  private lastMove: Move | null = null;
  private next(q?: number) { const S = this.sel, k = S.length; return this.legal.filter((m) => S.every((s, i) => m.s[i] === s) && m.s.length > k && (q === undefined || m.s[k] === q)); }
  private draw() {
    this.marks.clear();
    const put = (s: number, mat: THREE.Material, geo = FULL, h = 0.0006) => { const m = this.plate(mat, geo); m.position.copy(this.pos(s, this.y0 + h)); this.marks.add(m); };
    if (this.lastMove) for (const s of [this.lastMove.s[0], this.lastMove.s[this.lastMove.s.length - 1]]) put(s, M.last);
    if (this.id === 'chess' && (this.game as Chess).check) put(this.game.board.indexOf(6 * this.game.turn), M.check, FULL, 0.0009);
    if (!this.mine || this.promo) return;
    if (this.sel.length) {
      for (const s of this.sel) put(s, M.pick, FULL, 0.001);
      for (const s of new Set(this.next().map((m) => m.s[this.sel.length]))) put(s, M.to, this.game.board[s] ? FULL : RING, 0.0012);
    } else if (this.id === 'dam' && this.legal[0]?.x.length) for (const s of new Set(this.legal.map((m) => m.s[0]))) put(s, M.can, FULL, 0.001);
  }

  // ---- the player's hand
  private pick(p: THREE.Vector3) {
    const q = p.clone().applyMatrix4(this.inv), x = Math.floor(q.x / this.c + this.n / 2), y = Math.floor(-q.z / this.c + this.n / 2);
    return x < 0 || y < 0 || x >= this.n || y >= this.n ? -1 : y * this.n + x;
  }
  private click(s: number) {
    if (s < 0 || !this.mine) return;
    const g = this.g;
    if (this.promo) {
      const k = Math.abs(Math.floor(this.promo.to / 8) - Math.floor(s / 8)), P = this.promo;
      if (s % 8 !== P.to % 8 || k > 3) { this.unpromote(); this.draw(); return; }
      const m = this.legal.find((q) => q.s[0] === P.from && q.s[1] === P.to && q.p === PROMO[k])!;
      this.unpromote();
      this.mineIs(m);
      return;
    }
    const N = this.sel.length ? this.next(s) : [];
    if (N.length) {
      this.sel.push(s);
      const full = N.filter((m) => m.s.length === this.sel.length);
      if (!full.length) { g.snd?.click(); this.draw(); return; }
      if (full.length > 1) { this.ask(full[0]); return; }
      this.mineIs(full[0]);
      return;
    }
    // straight to the end of a longer take, when there is only one place it can lead to
    const E = this.sel.length ? this.next().filter((m) => m.s[m.s.length - 1] === s) : [];
    if (E.length) { this.mineIs(E[0]); return; }
    this.sel = this.legal.some((m) => m.s[0] === s) ? [s] : [];
    if (this.sel.length) g.snd?.click();
    this.draw();
  }
  /** a pawn on the last row: the four pieces stand on its file to choose from */
  private ask(m: Move) {
    const [from, to] = m.s, d = this.side > 0 ? -8 : 8;
    const men = PROMO.map((p, i) => { const o = this.man(p * this.side, to + d * i); o.position.y += 0.012; o.scale.setScalar(1.12); const b = this.plate(M.pick, FULL); b.position.copy(this.pos(to + d * i, this.y0 + 0.011)); this.root.add(b); return [o, b]; }).flat();
    for (let i = 0; i < 4; i++) { const q = this.at[to + d * i]; if (q) q.visible = false; }
    this.promo = { from, to, men };
    this.layers();
    this.draw();
  }
  private unpromote() { this.promo?.men.forEach((o) => o.removeFromParent()); this.promo = null; this.sel = []; this.at.forEach((q) => q && (q.visible = true)); }
  private mineIs(m: Move) {
    if (this.vs) this.g.friends.send({ t: 'to', id: this.vs.id, m: { k: 'move', n: this.ply, s: m.s, p: m.p } });
    this.play(m);
  }

  // ---- moves
  private play(m: Move) {
    const G = this.game, a = m.s[0], b = m.s[m.s.length - 1], o = this.at[a]!, rook = this.id === 'chess' ? (G as Chess).rook(m) : null, hop = this.id === 'dam' || Math.abs(G.board[a]) === KNIGHT;
    this.sel = [];
    this.lastMove = m;
    this.hoverMark.visible = false;
    const gone = m.x.map((s) => { const q = this.at[s]!, p = G.board[s]; this.at[s] = null; return [q, p] as const; });
    this.at[a] = null;
    this.at[b] = o;
    this.slides.push({ o, path: m.s.map((s) => this.pos(s)), t: 0, lift: m.x.length || hop ? 0.05 : 0.014 });
    if (rook) { const r = this.at[rook[0]]!; this.at[rook[0]] = null; this.at[rook[1]] = r; this.slides.push({ o: r, path: [this.pos(rook[0]), this.pos(rook[1])], t: -0.15, lift: 0.06 }); }
    G.play(m);
    this.ply++;
    this.after = () => {
      for (const [q, p] of gone) this.aside(q, p);
      const p = G.board[b];
      if (o.geometry !== geoOf(this.id, p)) o.geometry = geoOf(this.id, p);
      this.g.snd?.at('step', ...(this.root.localToWorld(this.pos(b)).toArray() as [number, number, number]), 0.6);
      this.legal = G.moves();
      const e = G.over();
      if (e) this.finish(e === 'draw' ? 0 : G.turn === this.side ? -1 : 1);
      this.wait = 0.55;
      this.draw();
    };
    this.draw();
  }
  /** taken pieces stand beside the board, on the side of whoever took them */
  private aside(o: THREE.Object3D, p: number) {
    const s = p > 0 ? 1 : 0, i = this.lost[s]++, dir = p > 0 ? -1 : 1, w = (this.n * this.c) / 2 + 0.034;
    if (this.id === 'dam') o.position.set(dir * -w - dir * 0.012, TOP + 0.001 + (i % 5) * 0.0095, dir * (0.2 - Math.floor(i / 5) * 0.045));
    else o.position.set(dir * -(w + Math.floor(i / 8) * 0.04), TOP, dir * (0.2 - (i % 8) * 0.045));
  }
  private finish(r: number) {
    const g = this.g, chess = this.id === 'chess', mate = r !== 0;
    this.end((chess && mate ? tx('Şah mat. ', 'Checkmate. ') : '') + (r > 0 ? tx('Kazandın', 'You won') : r < 0 ? tx(`${this.who} kazandı`, `${this.who} won`) : tx('Berabere', 'A draw')), true);
    g.life.feed(0, 0, r > 0 ? 0.25 : 0.12);
    if (r > 0) { g.snd?.found(); g.feats.add('board'); }
  }
  /** nothing more will be played; `done`: it was played to the end */
  end(s: string, done: boolean) {
    if (this.over) return;
    this.over = true;
    this.result = s;
    this.brain = null;
    this.unpromote();
    if (!done) this.g.quest.on.toast?.(s);
  }
  receive(m: { n: number; s: number[]; p: number }) { this.queue.push(m); }

  // ---- the close-up
  look() {
    const g = this.g, w = (x: number, y: number, z: number) => new THREE.Vector3(x, y, this.side > 0 ? z : -z).applyMatrix4(this.root.matrixWorld), wide = innerWidth / innerHeight < 1;
    const mid = w(0, this.y0, 0), up = new THREE.Vector3(0, 1, 0);
    this.focus = {
      cam: w(0, TOP + 0.8, 0.5), look: w(0, TOP - 0.02, -0.012), fov: wide ? 46 : 34, hover: -1, targets: [],
      hint: () => this.hint(),
      click: (s) => this.click(s),
      plane: () => ({ p: mid, n: up }),
      pick: (p) => this.pick(p),
    };
    g.quest.open(this.focus);
    this.draw();
  }
  private hint() {
    const name = this.id === 'chess' ? tx('Satranç', 'Chess') : tx('Dama', 'Draughts'), who = `${name} · ${esc(this.who)}`;
    if (this.over) return `${who} · <b>${esc(this.result)}</b>`;
    if (this.promo) return `${who} · ${tx('Piyon ne olsun? Birini seç', 'What should the pawn become? Pick one')}`;
    if (this.game.turn !== this.side) return `${who} · ${tx('Sıra onda', 'Their turn')}`;
    const chk = this.id === 'chess' && (this.game as Chess).check ? tx('Şah! ', 'Check! ') : '', take = this.id === 'dam' && this.legal[0]?.x.length ? tx(' · Taş almak zorunlu', ' · You have to take') : '';
    return `${who} · ${chk}${this.sel.length ? tx('Nereye?', 'Where to?') : tx('Sıra sende: bir taş seç', 'Your turn: pick a piece')}${take}`;
  }

  update(dt: number) {
    const G = this.game, f = this.focus && this.g.quest.focus === this.focus ? this.focus : null;
    if (this.vs && !this.over && this.g.friends.peers.get(this.vs.id) !== this.vs) this.end(tx(`${this.vs.name} odadan çıktı`, `${this.vs.name} left the room`), false);
    if (this.slides.length) {
      for (const s of this.slides) {
        s.t += dt / 0.34;
        const k = Math.max(0, Math.min(s.path.length - 1, s.t)), i = Math.min(s.path.length - 2, Math.floor(k)), u = k - i, e = u * u * (3 - 2 * u);
        s.o.position.lerpVectors(s.path[i], s.path[i + 1], e);
        s.o.position.y += Math.sin(Math.PI * u) * s.lift;
      }
      this.slides = this.slides.filter((s) => s.t < s.path.length - 1 || (s.o.position.copy(s.path[s.path.length - 1]), false));
      if (!this.slides.length) { const a = this.after; this.after = null; a?.(); }
      return;
    }
    if (f) { const s = f.hover, on = s >= 0 && this.mine; this.hoverMark.visible = on; if (on) this.hoverMark.position.copy(this.pos(s, this.y0 + 0.0014)); } else this.hoverMark.visible = false;
    if (this.over || G.turn === this.side) return;
    if ((this.wait -= dt) > 0) return;
    if (this.vs) {
      const q = this.queue.shift();
      if (!q) return;
      const m = q.n === this.ply && this.legal.find((l) => l.p === q.p && l.s.length === q.s.length && l.s.every((s, i) => s === q.s[i]));
      if (m) this.play(m);
      else { this.g.friends.send({ t: 'to', id: this.vs.id, m: { k: 'quit' } }); this.end(tx('Tahtalar birbirini tutmuyor, oyun durdu', 'The boards no longer match, the game has stopped'), false); }
      return;
    }
    const L = LEVELS[this.level], [d, loose] = L[this.id];
    // the first moves differ from game to game
    this.brain ??= new Thinker(G, d, this.ply < 4 ? Math.max(loose, 18) : loose, QUALITY.preset === 'low' ? 900 : 1500);
    const m = this.brain.step(QUALITY.preset === 'low' ? 5 : 7);
    if (m) { this.brain = null; this.play(m); }
  }
  /** put away; tells the other player when it was not over */
  close() {
    if (this.vs && !this.over && this.g.friends.peers.has(this.vs.id)) this.g.friends.send({ t: 'to', id: this.vs.id, m: { k: 'quit' } });
    this.over = true;
    this.brain = null;
    if (this.focus && this.g.quest.focus === this.focus) this.g.quest.open(null);
    this.root.removeFromParent();
  }
}
