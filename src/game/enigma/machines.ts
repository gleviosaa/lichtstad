import { Board, box, disc, fade, ground, halo, H, inBox, knob, path, say, seg, TAU, W, type C2, type Say, L } from './board';
import { tx } from '../../ui/text';
type P2 = [number, number];

// ---------------------------------------------------------------- the shunting yard
export class Yard extends Board<{ t: number[][]; n: number }> {
  static CAP = [6, 3, 2, 6]; private pick = -1; constructor() { super({ t: [[1, 6, 5, 4, 3, 2], [], [], []], n: 0 }); }
  get won() { return this.s.t[3].join('') === '123456'; }
  private y(k: number) { return 90 + k * 140; } stops(): P2[] { return [0, 1, 2, 3].map((k): P2 => [500, this.y(k)]); }
  down(_x: number, y: number) { const k = [0, 1, 2, 3].find((q) => Math.abs(y - this.y(q)) < 66); if (k === undefined) return; if (this.pick < 0) { if (this.s.t[k].length) this.pick = k; return; } const a = this.pick; this.pick = -1; if (a === k) return; if (this.s.t[k].length >= Yard.CAP[k]) { this.ping = 'bad'; return; } this.mark(); this.s.t[k].push(this.s.t[a].pop()!); this.s.n++; this.ping = 'tick'; }
  fresh() { this.pick = -1; } note() { return tx(`${this.s.n} manevra · ${this.pick < 0 ? 'bir ray seç' : 'nereye gitsin?'}`, `${this.s.n} moves · ${this.pick < 0 ? 'choose a track' : 'where to?'}`); }
  draw(c: C2) {
    ground(c, 'slate'); const N = [tx('Geliş', 'Arrivals'), tx('Kısa ray', 'Short siding'), tx('Kör ray', 'Dead end'), tx('Kalkış', 'Departure')];
    for (let k = 0; k < 4; k++) { const y = this.y(k), n = Yard.CAP[k], x1 = 200 + n * 118 + 20; if (this.pick === k) box(c, 12, y - 62, 976, 124, 14, '#ffc46b22', '#ffc46b'); for (let x = 190; x < x1; x += 22) box(c, x, y + 14, 9, 44, 1, '#5b4632'); seg(c, 186, y + 24, x1, y + 24, 5, '#aeb8bd'); seg(c, 186, y + 48, x1, y + 48, 5, '#aeb8bd'); if (k !== 0) box(c, 180, y + 6, 12, 50, 2, '#c43a2e'); say(c, N[k], 92, y + 4, 23, '#f4efe4');
      this.s.t[k].forEach((v, i) => { const x = 200 + i * 118, up = this.pick === k && i === this.s.t[k].length - 1 ? 14 : 0; c.save(); c.translate(0, -up); disc(c, x + 24, y + 32, 13, '#20262a', '#89949a', 4); disc(c, x + 84, y + 32, 13, '#20262a', '#89949a', 4); box(c, x, y - 42, 108, 66, 6, `hsl(${v * 52} 38% 42%)`, '#0006', 3); for (let q = 1; q < 6; q++) seg(c, x + q * 18, y - 38, x + q * 18, y + 20, 1.5, '#0003'); disc(c, x + 54, y - 9, 24, '#f4efe4'); say(c, String(v), x + 54, y - 7, 30, '#1b2227', 'center', 700); c.restore(); }); }
    for (let i = 0; i < 6; i++) say(c, String(i + 1), 254 + i * 118, this.y(3) - 58, 18, '#ffffff66');
  }
}

// ---------------------------------------------------------------- fifteen lamps, one stays on
export const HOPS = (() => { const o: [number, number, number][] = [], x = (r: number, c: number) => (r * (r + 1)) / 2 + c; for (let r = 0; r < 5; r++) for (let c = 0; c <= r; c++) for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1]]) { const R = r + 2 * a, C = c + 2 * b; if (R >= 0 && R < 5 && C >= 0 && C <= R) o.push([x(r, c), x(r + a, c + b), x(R, C)]); } return o; })();
export class Pegs extends Board<{ p: number[] }> {
  private sel = -1; constructor() { super({ p: Array.from({ length: 15 }, (_, i) => +(i !== 4)) }); }
  at(i: number): P2 { let r = 0; while (((r + 1) * (r + 2)) / 2 <= i) r++; const k = i - (r * (r + 1)) / 2; return [500 + (k - r / 2) * 124, 96 + r * 106]; }
  get left() { return this.s.p.filter(Boolean).length; } get won() { return this.left === 1; }
  stops() { return this.s.p.map((_, i) => this.at(i)); }
  private can(a: number, b: number) { return HOPS.find(([x, y, z]) => x === a && z === b && this.s.p[x] && this.s.p[y] && !this.s.p[z]); }
  down(x: number, y: number) { const i = this.s.p.findIndex((_, k) => Math.hypot(this.at(k)[0] - x, this.at(k)[1] - y) < 54); if (i < 0) return; if (this.s.p[i]) { this.sel = this.sel === i ? -1 : i; return; } const m = this.can(this.sel, i); if (!m) return; this.mark(); this.s.p[m[0]] = this.s.p[m[1]] = 0; this.s.p[i] = 1; this.sel = HOPS.some(([a, , b]) => a === i && this.can(a, b)) ? i : -1; this.ping = 'tick'; }
  fresh() { this.sel = -1; }
  note() { const stuck = !HOPS.some(([a, , b]) => this.can(a, b)) && !this.won; return tx(`${this.left} mum yanıyor${stuck ? ' · artık atlayan yok, geri al ya da baştan başla' : ''}`, `${this.left} candles burning${stuck ? ' · no jumps left, undo or start again' : ''}`); }
  draw(c: C2, t: number) {
    ground(c, 'wood'); c.beginPath(); c.moveTo(500, 0); c.lineTo(850, 600); c.lineTo(150, 600); c.closePath(); c.fillStyle = '#2c1a0e'; c.fill(); c.lineWidth = 6; c.strokeStyle = '#a4713f'; c.stroke();
    this.s.p.forEach((v, i) => { const [x, y] = this.at(i), to = this.sel >= 0 && this.can(this.sel, i); disc(c, x, y, 40, '#1b0f07', to ? '#ffd46b' : '#6b4527', to ? 5 : 3); if (!v) return; const up = i === this.sel ? 14 : 0, f = Math.sin(t * 9 + i * 2) * 1.5; disc(c, x, y, 32, '#b98a3c', '#6f4c17', 3); box(c, x - 13, y - 26 - up, 26, 40, 5, '#f5ecd6'); halo(c, x, y - 40 - up, 62, '#ffb347', 0.75); c.beginPath(); c.ellipse(x + f, y - 40 - up, 7, 15, 0, 0, TAU); c.fillStyle = '#fff2b8'; c.fill(); });
  }
}

// ---------------------------------------------------------------- teach the robot to play
type Cmd = 'F' | 'L' | 'R' | 'A' | 'B';
export const BALLS: P2[] = [[2, 2], [3, 1], [3, 2], [4, 3], [4, 4], [5, 4], [3, 4], [3, 5], [2, 6], [2, 4], [1, 4], [0, 3]];
const FOES: P2[] = [[1, 2], [4, 2], [5, 3], [4, 5], [1, 5], [5, 1], [6, 6], [0, 0], [6, 3]];
export class Coach extends Board<{ m: Cmd[]; a: Cmd[]; b: Cmd[] }> {
  private line: 'm' | 'a' | 'b' = 'm'; private run: Cmd[] = []; private bot = { x: 1, y: 3, d: 1 }; private from = { x: 1, y: 3, d: 1 }; private got = new Set<number>(); private t = 0; private done = false; private oops = false;
  constructor() { super({ m: [], a: [], b: [] }); this.home(); }
  private home() { this.bot = { x: 1, y: 3, d: 1 }; this.from = { ...this.bot }; this.got.clear(); this.run = []; this.busy = false; this.done = this.oops = false; }
  fresh() { this.home(); } get won() { return this.done; }
  private open(l: Cmd[]): Cmd[] { return l.flatMap((q) => (q === 'A' ? this.s.a : q === 'B' ? this.open(this.s.b.filter((v) => v !== 'B')) : [q])); }
  private B: [Cmd | 'go', number, number][] = [['F', 610, 420], ['L', 700, 420], ['R', 790, 420], ['A', 880, 420], ['B', 610, 505], ['go', 805, 505]]; private Y = { m: 110, a: 210, b: 310 };
  stops(): P2[] { return [...this.B.map(([, x, y]): P2 => [x, y]), ...(['m', 'a', 'b'] as const).flatMap((l) => [0, 1, 2, 3].map((i): P2 => [660 + i * 84, this.Y[l]]))]; }
  down(x: number, y: number) {
    if (this.busy) { this.home(); return; } const b = this.B.find(([k, a, c]) => inBox(x, y, a, c, k === 'go' ? 250 : 78, 72)); if (b) { if (b[0] === 'go') { this.home(); this.run = this.open(this.s.m); this.t = 0; this.busy = this.run.length > 0; this.ping = 'tick'; return; } const l = this.s[this.line]; if (l.length > 3 || (this.line === 'a' && 'AB'.includes(b[0])) || (this.line === 'b' && b[0] === 'B')) { this.ping = 'bad'; return; } this.mark(); l.push(b[0]); this.ping = 'tick'; return; }
    for (const k of ['m', 'a', 'b'] as const) if (Math.abs(y - this.Y[k]) < 44 && x > 560) { this.line = k; const i = Math.round((x - 660) / 84); if (i >= 0 && i < this.s[k].length) { this.mark(); this.s[k].splice(i, 1); this.ping = 'tick'; } return; }
  }
  key(k: string) { const q = ({ KeyF: 'F', KeyL: 'L', KeyR: 'R' } as Record<string, Cmd>)[k]; if (!q) return false; const b = this.B.find((v) => v[0] === q)!; this.down(b[1], b[2]); return true; }
  step(dt: number) {
    if (!this.busy) return; this.t += dt * 3.4; if (this.t < 1) return; this.t = 0; this.from = { ...this.bot }; const q = this.run.shift(); if (!q) { this.busy = false; if (this.got.size === BALLS.length) this.done = true; else this.ping = 'bad'; return; }
    const D = [[0, -1], [1, 0], [0, 1], [-1, 0]]; if (q === 'L') this.bot.d = (this.bot.d + 3) % 4; else if (q === 'R') this.bot.d = (this.bot.d + 1) % 4; else { const x = this.bot.x + D[this.bot.d][0], y = this.bot.y + D[this.bot.d][1]; if (x < 0 || y < 0 || x > 6 || y > 6 || FOES.some(([a, b]) => a === x && b === y)) { this.oops = true; this.busy = false; this.ping = 'bad'; return; } this.bot.x = x; this.bot.y = y; const i = BALLS.findIndex(([a, b]) => a === x && b === y); if (i >= 0 && !this.got.has(i)) { this.got.add(i); this.ping = 'tick'; } }
  }
  note() { return this.oops ? tx('Robot çarptı. Programı düzelt ve yeniden başlat.', 'The robot bumped into something. Change the program and run it again.') : tx(`${this.got.size} / ${BALLS.length} top toplandı`, `${this.got.size} / ${BALLS.length} balls collected`); }
  draw(c: C2) {
    ground(c, 'slate'); const z = 74, X = 28, Y = 50; for (let i = 0; i < 49; i++) box(c, X + (i % 7) * z, Y + Math.floor(i / 7) * z, z, z, 0, (i + 0) % 2 ? '#2f8a4c' : '#338f51'); box(c, X, Y, z * 7, z * 7, 0, null, '#fff', 4); disc(c, X + 3.5 * z, Y + 3.5 * z, 90, null, '#ffffff88', 3); const p = (v: number, o: number) => o + (v + 0.5) * z;
    FOES.forEach(([x, y]) => { box(c, p(x, X) - 20, p(y, Y) - 20, 40, 40, 8, '#2a2f34', '#6a747b', 3); disc(c, p(x, X), p(y, Y), 9, '#c43a2e'); }); BALLS.forEach(([x, y], i) => { if (this.got.has(i)) return; disc(c, p(x, X), p(y, Y), 15, '#ffb12b', '#8c5a08', 2); });
    const k = this.busy ? Math.min(1, this.t * 1.4) : 1, a = this.from, b = this.bot; let dd = b.d - a.d; if (dd > 2) dd -= 4; if (dd < -2) dd += 4; c.save(); c.translate(p(a.x + (b.x - a.x) * k, X), p(a.y + (b.y - a.y) * k, Y)); c.rotate(((a.d + dd * k - 1) * Math.PI) / 2); box(c, -26, -26, 52, 52, 13, '#e7ebee', '#1b2227', 3); box(c, -14, -14, 28, 28, 6, '#d6483c'); c.beginPath(); c.moveTo(24, -10); c.lineTo(36, 0); c.lineTo(24, 10); c.fillStyle = '#ffd46b'; c.fill(); c.restore();
    const G: Record<Cmd, string> = { F: '↑', L: '↺', R: '↻', A: 'A', B: 'B' }, T = { m: tx('Program', 'Program'), a: 'A', b: 'B' };
    for (const l of ['m', 'a', 'b'] as const) { const y = this.Y[l]; box(c, 552, y - 46, 432, 92, 12, this.line === l ? '#ffc46b26' : '#0004', this.line === l ? '#ffc46b' : '#ffffff22'); say(c, T[l], l === 'm' ? 592 : 588, y, l === 'm' ? 15 : 32, '#ffd46b', 'center', 700); for (let i = 0; i < 4; i++) { box(c, 624 + i * 84, y - 34, 72, 68, 10, this.s[l][i] ? '#3d566b' : '#10171c', '#ffffff33'); if (this.s[l][i]) say(c, G[this.s[l][i]], 660 + i * 84, y + 2, 38); } }
    this.B.forEach(([q, x, y]) => (q === 'go' ? knob(c, this.busy ? tx('Dur', 'Stop') : tx('Başlat', 'Run'), x, y, 250, 66, true) : knob(c, G[q], x, y, 74, 66, false, (this.line === 'a' && 'AB'.includes(q)) || (this.line === 'b' && q === 'B'))));
  }
}

// ---------------------------------------------------------------- one match in the wrong place
const SEG: Record<string, number> = { '0': 0b1110111, '1': 0b0100100, '2': 0b1011101, '3': 0b1101101, '4': 0b0101110, '5': 0b1101011, '6': 0b1111011, '7': 0b0100101, '8': 0b1111111, '9': 0b1101111 };
/** top 1, upper left 2, upper right 4, middle 8, lower left 16, lower right 32, bottom 64 */ const digit = (m: number) => { for (const k in SEG) if (SEG[k] === m) return +k; return -1; };
export const SUMS: [string, string, string, string][] = [['6', '+', '4', '4'], ['5', '+', '7', '2'], ['9', '-', '5', '8'], ['3', '+', '3', '9']];
export class Matches extends Board<{ r: number; d: number[]; v: number; held: number }> {
  constructor() { super({ r: 0, ...Matches.sum(0), held: -1 }); }
  private static sum(r: number) { const [a, o, b, e] = SUMS[r]; return { d: [SEG[a], SEG[b], SEG[e]], v: +(o === '+') }; }
  get won() { return this.s.r >= SUMS.length; }
  /** place number k: 0..20 the bars of the digits, 21 the upright of the plus */
  bar(k: number): [number, number, boolean] { if (k === 21) return [342, 310, true]; const X = [180, 510, 830][Math.floor(k / 7)], q = [[0, -130, 0], [-58, -66, 1], [58, -66, 1], [0, 0, 0], [-58, 66, 1], [58, 66, 1], [0, 130, 0]][k % 7]; return [X + q[0], 310 + q[1], !!q[2]]; }
  private has(k: number) { return k === 21 ? !!this.s.v : !!(this.s.d[Math.floor(k / 7)] & (1 << (k % 7))); } private put(k: number) { if (k === 21) this.s.v ^= 1; else this.s.d[Math.floor(k / 7)] ^= 1 << (k % 7); }
  stops(): P2[] { return Array.from({ length: 22 }, (_, k) => { const b = this.bar(k); return [b[0], b[1]]; }); }
  private true() { const [a, b, e] = this.s.d.map(digit); return a >= 0 && b >= 0 && e >= 0 && (this.s.v ? a + b : a - b) === e; }
  down(x: number, y: number) {
    let k = -1, d = 48; for (let i = 0; i < 22; i++) { const [a, b, up] = this.bar(i), q = Math.hypot((a - x) * (up ? 1 : 0.6), (b - y) * (up ? 0.6 : 1)); if (q < d) { d = q; k = i; } } if (k < 0) return; const s = this.s;
    if (s.held < 0) { if (this.has(k)) { this.mark(); this.put(k); s.held = k; this.ping = 'tick'; } return; } if (this.has(k)) return; this.put(k); const same = k === s.held; const from = s.held; s.held = -1; if (same) return; if (this.true()) { this.ping = 'good'; s.r++; if (s.r < SUMS.length) Object.assign(s, Matches.sum(s.r)); } else { this.ping = 'bad'; this.put(k); this.put(from); }
  }
  note() { return this.won ? '' : tx(`Hesap ${this.s.r + 1} / ${SUMS.length} · ${this.s.held < 0 ? 'bir kibrit al' : 'nereye koyacaksın?'}`, `Sum ${this.s.r + 1} / ${SUMS.length} · ${this.s.held < 0 ? 'pick up one match' : 'where does it go?'}`); }
  draw(c: C2) {
    ground(c, 'wood'); const M = (x: number, y: number, up: boolean, a = 1) => { c.save(); c.translate(x, y); if (!up) c.rotate(Math.PI / 2); c.globalAlpha = a; if (a === 1) box(c, -4, -49, 15, 104, 5, '#0006'); box(c, -6, -50, 12, 100, 3, fade(c, -6, 0, 6, 0, '#f1d9a6', '#c79c5b')); c.beginPath(); c.ellipse(0, -50, 9, 14, 0, 0, TAU); c.fillStyle = '#b3271c'; c.fill(); c.restore(); };
    for (let k = 0; k < 22; k++) { const [x, y, up] = this.bar(k); if (this.has(k)) M(x, y, up); else M(x, y, up, this.s.held >= 0 ? 0.2 : 0.05); } M(342, 310, false); M(672, 288, false); M(672, 332, false); if (this.s.held >= 0) M(500, 560, false); box(c, 30, 24, 150, 62, 6, '#b3271c', '#e9cf98', 4); say(c, 'LUCIFERS', 105, 56, 23, '#f7e9c5', 'center', 700);
  }
}

// ---------------------------------------------------------------- one sculpture, two shadows
export const SHAPE = { E: ['###', '#..', '##.', '#..', '###'], H: ['#.#', '#.#', '###', '#.#', '#.#'] }, STONES = 13;
export class Shadows extends Board<{ v: number[] }> {
  constructor() { super({ v: Array(45).fill(0) }); }
  /** layer from the top, x, z */ private on(y: number, x: number, z: number) { return this.s.v[y * 9 + z * 3 + x]; }
  private cast(y: number, k: number, side: boolean) { return [0, 1, 2].some((q) => (side ? this.on(y, q, k) : this.on(y, k, q))); } private get used() { return this.s.v.filter(Boolean).length; }
  get won() { return this.used <= STONES && SHAPE.E.every((r, y) => [0, 1, 2].every((k) => (r[k] === '#') === this.cast(y, k, false) && (SHAPE.H[y][k] === '#') === this.cast(y, k, true))); }
  cell(i: number): P2 { return [80 + (i % 3) * 34, 58 + Math.floor(i / 9) * 116 + (Math.floor(i / 3) % 3) * 34]; }
  stops() { return this.s.v.map((_, i) => this.cell(i)); }
  down(x: number, y: number) { const i = this.s.v.findIndex((_, k) => Math.abs(this.cell(k)[0] - x) < 18 && Math.abs(this.cell(k)[1] - y) < 18); if (i < 0) return; if (!this.s.v[i] && this.used >= STONES) { this.ping = 'bad'; return; } this.mark(); this.s.v[i] ^= 1; this.ping = 'tick'; }
  note() { return tx(`${STONES - this.used} taş kaldı`, `${STONES - this.used} stones left`); }
  draw(c: C2) {
    c.fillStyle = fade(c, 0, 0, 0, H, '#d9d3c6', '#aaa392'); c.fillRect(0, 0, W, H); say(c, tx('Katlar', 'Floors'), 114, 20, 20, '#3a352a'); this.s.v.forEach((v, i) => { const [x, y] = this.cell(i); box(c, x - 16, y - 16, 32, 32, 4, v ? '#b5533c' : '#f3eee1', '#8d846f', 1.5); }); [0, 1, 2, 3, 4].forEach((k) => say(c, String(5 - k), 40, 92 + k * 116, 24, '#6b634f'));
    // the corner of a white room: left wall takes the shadow from one lamp, right wall from the other
    const O: P2 = [600, 372], u = 55, P = (x: number, y: number, z: number): P2 => [O[0] + (x - z) * u * 0.87, O[1] + (x + z) * u * 0.5 - y * u * 0.92], face = (q: P2[], f: string) => { c.beginPath(); c.moveTo(...q[0]); q.slice(1).forEach((v) => c.lineTo(...v)); c.closePath(); c.fillStyle = f; c.fill(); c.strokeStyle = '#0002'; c.lineWidth = 1; c.stroke(); };
    const far = -1.6, top = 5.3; face([P(far, -0.0, far), P(far + 6, 0, far), P(far + 6, 0, far + 6), P(far, 0, far + 6)], '#c9c2b2'); face([P(far, 0, far), P(far + 6, 0, far), P(far + 6, top, far), P(far, top, far)], '#f5f1e6'); face([P(far, 0, far), P(far, 0, far + 6), P(far, top, far + 6), P(far, top, far)], '#e8e2d3');
    for (let y = 0; y < 5; y++) for (let k = 0; k < 3; k++) { const h = 4 - y; if (this.cast(y, k, false)) face([P(k, h, far), P(k + 1, h, far), P(k + 1, h + 1, far), P(k, h + 1, far)], '#4b4a52'); if (SHAPE.E[y][k] === '#') { c.setLineDash([5, 5]); path(c, [P(k, h, far), P(k + 1, h, far), P(k + 1, h + 1, far), P(k, h + 1, far), P(k, h, far)], 2, '#b5533c'); } if (this.cast(y, k, true)) { c.setLineDash([]); face([P(far, h, k), P(far, h, k + 1), P(far, h + 1, k + 1), P(far, h + 1, k)], '#4b4a52'); } if (SHAPE.H[y][k] === '#') { c.setLineDash([5, 5]); path(c, [P(far, h, k), P(far, h, k + 1), P(far, h + 1, k + 1), P(far, h + 1, k), P(far, h, k)], 2, '#b5533c'); } c.setLineDash([]); }
    for (let h = 0; h < 5; h++) for (let z = 0; z < 3; z++) for (let x = 0; x < 3; x++) if (this.on(4 - h, x, z)) { face([P(x, h, z + 1), P(x + 1, h, z + 1), P(x + 1, h + 1, z + 1), P(x, h + 1, z + 1)], '#b5533c'); face([P(x + 1, h, z), P(x + 1, h, z + 1), P(x + 1, h + 1, z + 1), P(x + 1, h + 1, z)], '#8d3d2b'); face([P(x, h + 1, z), P(x + 1, h + 1, z), P(x + 1, h + 1, z + 1), P(x, h + 1, z + 1)], '#d77a5f'); }
  }
}

// ---------------------------------------------------------------- the gearbox
const GR = [40, 80, 50, 70, 60, 90];
export const PEGS: P2[] = (() => { const o: P2[] = [], R = [62, 40, 80, 50, 70, 60], A = [-0.9, 0.55, -0.75, 0.95, -0.5]; let p: P2 = [130, 300]; for (let i = 0; i < 5; i++) { const d = R[i] + R[i + 1]; p = [p[0] + Math.cos(A[i]) * d, p[1] + Math.sin(A[i]) * d]; o.push(p); } o.push([o[1][0] - 40, o[1][1] + 168]); return o; })();
const OUT: P2 = [PEGS[4][0] + Math.cos(0.35) * 142, PEGS[4][1] + Math.sin(0.35) * 142];
export class Gears extends Board<{ p: number[] }> {
  private held = -1; private hx = 0; private hy = 0; private a = 0; constructor() { super({ p: GR.map(() => -1) }); this.busy = true; }
  tray(k: number): P2 { return [90 + k * 164, 545]; }
  private wheels() { const w: { x: number; y: number; r: number; k: number }[] = [{ x: 130, y: 300, r: 62, k: -1 }, { x: OUT[0], y: OUT[1], r: 82, k: -2 }]; this.s.p.forEach((g, k) => { if (g >= 0) w.push({ x: PEGS[g][0], y: PEGS[g][1], r: GR[k], k }); }); return w; }
  private spin() { const w = this.wheels(), s = new Map<number, number>([[0, 1]]), q = [0]; let jam = false; for (let i = 0; i < w.length; i++) for (let j = 0; j < i; j++) if (Math.hypot(w[i].x - w[j].x, w[i].y - w[j].y) < w[i].r + w[j].r - 4) jam = true; while (q.length) { const i = q.pop()!; w.forEach((b, j) => { if (j === i || Math.abs(Math.hypot(w[i].x - b.x, w[i].y - b.y) - w[i].r - b.r) > 4) return; const v = (-s.get(i)! * w[i].r) / b.r; if (s.has(j)) { if (Math.abs(s.get(j)! - v) > 0.01) jam = true; } else { s.set(j, v); q.push(j); } }); } return { w, s, jam }; }
  get won() { const { s, jam } = this.spin(); return this.held < 0 && !jam && s.has(1); }
  stops(): P2[] { return [...PEGS, ...GR.map((_, k) => this.tray(k))]; }
  down(x: number, y: number) { let k = this.s.p.findIndex((g, i) => g >= 0 && Math.hypot(PEGS[g][0] - x, PEGS[g][1] - y) < Math.max(36, GR[i])); if (k < 0) k = this.s.p.findIndex((g, i) => g < 0 && Math.hypot(this.tray(i)[0] - x, this.tray(i)[1] - y) < 70); if (k < 0) return; this.mark(); this.s.p[k] = -1; this.held = k; this.hx = x; this.hy = y; }
  move(x: number, y: number) { this.hx = x; this.hy = y; }
  up(x: number, y: number) { if (this.held < 0) return; let b = -1, d = 60; PEGS.forEach((p, i) => { const q = Math.hypot(p[0] - x, p[1] - y); if (q < d && !this.s.p.includes(i)) { d = q; b = i; } }); this.s.p[this.held] = b; this.held = -1; this.ping = 'tick'; }
  fresh() { this.held = -1; } step(dt: number) { if (!this.spin().jam) this.a += dt; }
  note() { return this.spin().jam ? tx('Dişliler birbirine geçmiş, motor zorlanıyor.', 'Two gears overlap and the motor is stuck.') : tx('Motordan gelen dönüşü tekerleğe ulaştır.', 'Carry the turning from the motor to the wheel.'); }
  draw(c: C2) {
    ground(c, 'steel'); box(c, 0, 455, W, 165, 0, '#12171b'); const { w, s, jam } = this.spin(); PEGS.forEach(([x, y]) => { disc(c, x, y, 13, '#15191c', '#aab4ba', 4); });
    const G = (x: number, y: number, r: number, a: number, col: string) => { const n = Math.round(r / 4); c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); for (let i = 0; i < n; i++) for (const [q, R] of [[0, r - 5], [0.25, r - 5], [0.35, r + 5], [0.65, r + 5], [0.75, r - 5]]) { const t = ((i + q) / n) * TAU; c.lineTo(Math.cos(t) * R, Math.sin(t) * R); } c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = 2; c.strokeStyle = '#0008'; c.stroke(); for (let i = 0; i < 5; i++) disc(c, Math.cos((i / 5) * TAU) * r * 0.56, Math.sin((i / 5) * TAU) * r * 0.56, r * 0.17, '#0005'); disc(c, 0, 0, 11, '#20262a', '#e8edf0', 3); c.restore(); };
    w.forEach((g, i) => { const v = s.get(i); G(g.x, g.y, g.r, (jam ? 0 : (v ?? 0) * this.a * 1.6) + (i ? 0.1 * i : 0), g.k === -1 ? '#c43a2e' : g.k === -2 ? '#3f8fc4' : v !== undefined ? '#d9ab4a' : '#8e999f'); }); say(c, 'M', 130, 300, 18, '#fff'); GR.forEach((r, k) => { const [x, y] = this.tray(k); if (this.s.p[k] < 0 && k !== this.held) G(x, y, r * 0.8, 0.2, '#8e999f'); }); if (this.held >= 0) G(this.hx, this.hy, GR[this.held], 0.2, '#f0c860'); say(c, tx('motor', 'motor'), 130, 388, 18, '#ffffff99'); say(c, tx('tekerlek', 'wheel'), OUT[0], OUT[1] + 104, 18, '#ffffff99');
  }
}

// ---------------------------------------------------------------- twelve cheeses, one of them odd
export class Cheeses extends Board<{ at: number[]; c: number[]; log: string[]; n: number; pick: number; tilt: number; miss: number }> {
  constructor() { super({ at: Array(12).fill(0), c: Array.from({ length: 24 }, (_, i) => i), log: [], n: 0, pick: -1, tilt: 0, miss: 0 }); }
  private ok = false; get won() { return this.ok; }
  xy(i: number): P2 { const a = this.s.at[i], k = this.s.at.slice(0, i).filter((v) => v === a).length; return a === 0 ? [90 + i * 74.5, 545] : [(a === 1 ? 250 : 750) + ((k % 4) - 1.5) * 62, 268 - Math.floor(k / 4) * 50 + (a === 1 ? 1 : -1) * this.s.tilt * -34]; }
  stops(): P2[] { return [...this.s.at.map((_, i) => this.xy(i)), [500, 420], [330, 420], [670, 420]]; }
  /** the scales answer so that luck never helps: whatever leaves the most cheeses under suspicion */
  private weigh() { const s = this.s, w = (q: number) => { const i = q >> 1, h = q & 1 ? 1 : -1; return s.at[i] === 1 ? -h : s.at[i] === 2 ? h : 0; }; const g = [-1, 0, 1].map((r) => s.c.filter((q) => w(q) === r)); const k = [1, 0, 2].reduce((a, b) => (g[b].length > g[a].length ? b : a), 1); s.c = g[k]; s.tilt = k - 1; s.n++; const N = (a: number) => s.at.map((v, i) => (v === a ? i + 1 : 0)).filter(Boolean).join(' '); s.log.push(`${N(1)}   ${'>=<'[k]}   ${N(2)}`); this.ping = 'tick'; }
  down(x: number, y: number) {
    const s = this.s; if (s.n < 3) { const i = s.at.findIndex((_, k) => Math.hypot(this.xy(k)[0] - x, this.xy(k)[1] - y) < 34); if (i >= 0) { this.mark(); s.at[i] = (s.at[i] + 1) % 3; s.tilt = 0; this.ping = 'tick'; return; } if (inBox(x, y, 500, 420, 220, 64)) { const a = s.at.filter((v) => v === 1).length; if (!a || a !== s.at.filter((v) => v === 2).length) { this.ping = 'bad'; return; } this.mark(); this.weigh(); if (s.n === 3) { s.at.fill(0); s.tilt = 0; } } return; }
    const i = s.at.findIndex((_, k) => Math.hypot(this.xy(k)[0] - x, this.xy(k)[1] - y) < 34); if (i >= 0) { s.pick = i; return; } const h = inBox(x, y, 330, 420, 260, 64) ? 1 : inBox(x, y, 670, 420, 260, 64) ? 0 : -1; if (h < 0 || s.pick < 0) return; if (s.c.length === 1 && s.c[0] === s.pick * 2 + h) this.ok = true; else { this.ping = 'bad'; const m = s.miss + 1; this.reset(); this.s.miss = m; }
  }
  fresh() { this.ok = false; }
  note() { const s = this.s; return s.n < 3 ? tx(`${s.n} / 3 tartım${s.miss ? ' · yanlıştı, peynirci yenilerini dizdi' : ''}`, `${s.n} / 3 weighings${s.miss ? ' · that was wrong, a fresh dozen is on the table' : ''}`) : tx('Farklı olan hangisi, ağır mı hafif mi?', 'Which one is odd, and is it heavier or lighter?'); }
  draw(c: C2) {
    ground(c, 'wood'); const s = this.s, d = s.tilt * 34, l: P2 = [250, 180 - d], r: P2 = [750, 180 + d]; seg(c, 500, 150, 500, 372, 16, '#b98a3c'); box(c, 400, 366, 200, 14, 6, '#b98a3c'); seg(c, 250, 120 - d, 750, 120 + d, 12, '#d9ab4a'); disc(c, 500, 120, 17, '#d9ab4a', '#6f4c17', 3); for (const [x, y] of [l, r]) { seg(c, x, y - 60, x - 120, y + 122, 3, '#d9ab4a'); seg(c, x, y - 60, x + 120, y + 122, 3, '#d9ab4a'); box(c, x - 140, y + 118, 280, 16, 8, '#b98a3c'); }
    s.at.forEach((_, i) => { const [x, y] = this.xy(i); disc(c, x + 2, y + 5, 31, '#0005'); disc(c, x, y, 30, i === s.pick && s.n > 2 ? '#ffe28a' : '#e8a92e', '#9c6a10', 3); disc(c, x, y, 22, null, '#c98a1c', 2); say(c, String(i + 1), x, y + 1, 24, '#4a2f05', 'center', 700); }); if (s.n < 3) knob(c, tx('Tart', 'Weigh'), 500, 420, 220, 60, true); else { knob(c, tx('Daha ağır', 'Heavier'), 330, 420, 250, 60, s.pick >= 0, s.pick < 0); knob(c, tx('Daha hafif', 'Lighter'), 670, 420, 250, 60, s.pick >= 0, s.pick < 0); } s.log.forEach((q, i) => say(c, q, 500, 24 + i * 25, 19, '#f7e9c5'));
  }
}

// ---------------------------------------------------------------- three lamps make every colour
export const HUES = [[8, 5, 0], [0, 6, 8], [7, 1, 5], [5, 7, 2]];
export class Mixer extends Board<{ v: number[]; r: number }> {
  private held = -1; constructor() { super({ v: [4, 4, 4], r: 0 }); }
  get won() { return this.s.r >= HUES.length; } private css(v: number[]) { return `rgb(${v.map((q) => Math.round(Math.sqrt(q / 8) * 255)).join(' ')})`; }
  stops(): P2[] { return [...[0, 1, 2].flatMap((k) => Array.from({ length: 9 }, (_, i): P2 => [600 + i * 40, 150 + k * 110])), [760, 510]]; }
  down(x: number, y: number) { if (this.won) return; if (inBox(x, y, 760, 510, 320, 70)) { const T = HUES[this.s.r], e = T.map((t, i) => Math.abs(t - this.s.v[i])); if (Math.max(...e) <= 1) { this.mark(); this.s.r++; this.ping = 'good'; } else this.ping = 'bad'; return; } const k = [0, 1, 2].find((q) => Math.abs(y - 150 - q * 110) < 44); if (k === undefined || x < 560) return; this.mark(); this.held = k; this.move(x, y); }
  move(x: number, _y: number) { if (this.held >= 0) this.s.v[this.held] = Math.min(8, Math.max(0, Math.round((x - 600) / 40))); } up() { if (this.held >= 0) this.ping = 'tick'; this.held = -1; }
  note() { return this.won ? '' : tx(`Renk ${this.s.r + 1} / ${HUES.length}`, `Colour ${this.s.r + 1} / ${HUES.length}`); }
  draw(c: C2) {
    c.fillStyle = '#07090d'; c.fillRect(0, 0, W, H); const T = HUES[Math.min(this.s.r, HUES.length - 1)]; for (const [v, x, n] of [[T, 40, tx('Sahnenin istediği', 'The stage wants')], [this.s.v, 290, tx('Senin ışığın', 'Your light')]] as [number[], number, string][]) { box(c, x, 90, 240, 380, 10, '#15181d'); c.fillStyle = this.css(v); c.fillRect(x + 10, 100, 220, 360); halo(c, x + 120, 200, 150, '#ffffff', 0.12); say(c, n, x + 120, 500, 21); }
    (['#ff3b30', '#35d65a', '#3f7bff'] as const).forEach((col, k) => { const y = 150 + k * 110; seg(c, 600, y, 920, y, 12, '#20262d'); seg(c, 600, y, 600 + this.s.v[k] * 40, y, 12, col); for (let i = 0; i < 9; i++) disc(c, 600 + i * 40, y, 3, '#ffffff66'); const x = 600 + this.s.v[k] * 40; halo(c, x, y, 60, col, this.s.v[k] / 9); disc(c, x, y, 25, '#f4efe4', col, 7); }); knob(c, tx('Karşılaştır', 'Compare'), 760, 510, 310, 66, true); HUES.forEach((_, i) => disc(c, 700 + i * 40, 580, 9, i < this.s.r ? '#ffc46b' : '#2b323a'));
  }
}

// ---------------------------------------------------------------- one lantern, four walkers
const WALK: [Say, number, string][] = [[['Mees', 'Mees'], 1, '#d6483c'], [['Noor', 'Noor'], 2, '#3f8fc4'], [['Ria', 'Ria'], 5, '#57a65b'], [['Opa Jan', 'Grandpa Jan'], 10, '#9b7a4a']];
export class Lantern extends Board<{ side: number[]; l: number; t: number; go: number[] }> {
  private k = 1; constructor() { super({ side: [0, 0, 0, 0], l: 0, t: 0, go: [] }); }
  get won() { return this.s.side.every(Boolean) && this.s.t <= 17 && this.k >= 1; } private x(i: number): number { const s = this.s.side[i]; return s ? 760 + i * 66 : 60 + i * 66; }
  stops(): P2[] { return [...[0, 1, 2, 3].map((i): P2 => [this.x(i), 330]), [500, 545]]; }
  down(x: number, y: number) { const s = this.s; if (this.k < 1) return; if (inBox(x, y, 500, 545, 320, 74)) { if (!s.go.length) return; this.mark(); s.t += Math.max(...s.go.map((i) => WALK[i][1])); s.go.forEach((i) => (s.side[i] ^= 1)); s.l ^= 1; s.go = []; this.ping = s.side.every(Boolean) && s.t > 17 ? 'bad' : 'tick'; return; } const i = [0, 1, 2, 3].find((q) => Math.abs(this.x(q) - x) < 33 && y > 220 && y < 440); if (i === undefined || s.side[i] !== s.l) return; if (s.go.includes(i)) s.go = s.go.filter((q) => q !== i); else if (s.go.length < 2) s.go.push(i); }
  note() { return tx(`${this.s.t} / 17 dakika${this.s.t > 17 ? ' · fener söndü, baştan dene' : ''}`, `${this.s.t} / 17 minutes${this.s.t > 17 ? ' · the lantern went out, try again' : ''}`); }
  draw(c: C2, t: number) {
    ground(c, 'night'); c.fillStyle = '#12241c'; c.fillRect(0, 400, 330, 220); c.fillRect(670, 400, 330, 220); c.fillStyle = fade(c, 0, 440, 0, H, '#16304a', '#0a1626'); c.fillRect(330, 440, 340, 180); for (let i = 0; i < 8; i++) seg(c, 350 + i * 40, 470 + (i % 3) * 30 + Math.sin(t + i) * 3, 380 + i * 40, 470 + (i % 3) * 30, 2, '#5d86a844'); path(c, Array.from({ length: 21 }, (_, i): P2 => [320 + i * 18, 402 + Math.sin((i / 20) * Math.PI) * 26]), 14, '#6b4a2c'); path(c, Array.from({ length: 21 }, (_, i): P2 => [320 + i * 18, 340 + Math.sin((i / 20) * Math.PI) * 26]), 4, '#a4713f'); for (let i = 0; i < 9; i++) seg(c, 340 + i * 40, 345 + Math.sin((i / 8) * Math.PI) * 24, 340 + i * 40, 405 + Math.sin((i / 8) * Math.PI) * 24, 3, '#a4713f');
    const lx = this.s.l ? 712 : 312; halo(c, lx, 350, 190, '#ffb347', 0.75 + Math.sin(t * 8) * 0.04); box(c, lx - 12, 330, 24, 36, 5, '#ffe9ad', '#5a4212', 4); path(c, [[lx - 9, 330], [lx, 312], [lx + 9, 330]], 3, '#5a4212');
    WALK.forEach(([n, m, col], i) => { const x = this.x(i), up = this.s.go.includes(i) ? 16 : 0, h = i === 0 ? 96 : i === 3 ? 122 : 134; c.save(); if (this.s.side[i] !== this.s.l) c.globalAlpha = 0.55; box(c, x - 17, 402 - h * 0.62 - up, 34, h * 0.62, 12, col, up ? '#ffd46b' : '#0006', 3); disc(c, x, 402 - h * 0.62 - 16 - up, 17, '#ecc39c'); if (i === 3) { box(c, x - 18, 402 - h * 0.62 - 38 - up, 36, 13, 5, '#4a4238'); seg(c, x + 22, 402 - up, x + 22, 350 - up, 4, '#a4713f'); } say(c, L(n), x, 428, 15); say(c, `${m}'`, x, 220 - (i === 0 ? -30 : 0) + 20 - up, 22, '#ffd46b', 'center', 700); c.restore(); });
    knob(c, this.s.l ? tx('← Geri dön', '← Walk back') : tx('Köprüyü geç →', 'Cross the bridge →'), 500, 545, 320, 66, this.s.go.length > 0, !this.s.go.length); say(c, `${this.s.t}'`, 500, 90, 60, this.s.t > 17 ? '#ff7a68' : '#f4efe4'); for (let i = 0; i < 17; i++) box(c, 288 + i * 25, 140, 20, 12, 3, i < this.s.t ? '#ff9d4a' : '#ffffff22');
  }
}

// ---------------------------------------------------------------- inside a chip
type Gate = [string, number, number, number, number];
/** kind, two inputs (0-5 the switches, 6.. the gates), place */ export const CHIP: Gate[] = [['XOR', 0, 1, 330, 90], ['NAND', 1, 2, 330, 230], ['OR', 3, 4, 330, 370], ['NOR', 4, 5, 330, 510], ['AND', 6, 7, 580, 130], ['XOR', 7, 8, 580, 310], ['AND', 8, 9, 580, 480]];
export const chip = (v: number[]) => { const o = v.slice(); for (const [k, a, b] of CHIP) { const x = o[a], y = o[b]; o.push(k === 'AND' ? x & y : k === 'OR' ? x | y : k === 'XOR' ? x ^ y : k === 'NAND' ? 1 - (x & y) : 1 - (x | y)); } return [o[10], 1 - o[11], o[12]]; };
export class Chip extends Board<{ v: number[]; n: number; last: number[] | null }> {
  private ok = false; constructor() { super({ v: [0, 0, 0, 0, 0, 0], n: 0, last: null }); } get won() { return this.ok; } fresh() { this.ok = false; }
  private sy(i: number) { return 60 + i * 98; } stops(): P2[] { return [...[0, 1, 2, 3, 4, 5].map((i): P2 => [90, this.sy(i)]), [840, 560]]; }
  down(x: number, y: number) { const i = [0, 1, 2, 3, 4, 5].find((q) => inBox(x, y, 90, this.sy(q), 130, 76)); if (i !== undefined) { this.mark(); this.s.v[i] ^= 1; this.s.last = null; this.ping = 'tick'; } else if (inBox(x, y, 840, 560, 270, 72)) { this.s.n++; this.s.last = chip(this.s.v); if (this.s.last.every(Boolean)) this.ok = true; else this.ping = 'bad'; } }
  note() { return tx(`${this.s.n} deneme`, `${this.s.n} tests`); }
  draw(c: C2) {
    ground(c, 'green'); const out = (i: number): P2 => (i < 6 ? [150, this.sy(i)] : [CHIP[i - 6][3] + 62, CHIP[i - 6][4]]); const wire = (a: P2, b: P2, k: number) => { const m = a[0] + 34 + (k % 6) * 13; path(c, [a, [m, a[1]], [m, b[1]], b], 4, '#d9ab4a'); };
    CHIP.forEach(([, a, b, x, y], k) => { wire(out(a), [x - 60, y - 20], a); wire(out(b), [x - 60, y + 20], b + k); }); [10, 11, 12].forEach((g, k) => wire(out(g), [800, [130, 310, 480][k]], k));
    CHIP.forEach(([k, , , x, y]) => { box(c, x - 62, y - 42, 124, 84, 10, '#14181b', '#c9d1d6', 3); say(c, k, x, y + 2, 28, '#f4efe4', 'center', 700); }); say(c, '≠1', 712, 290, 0.1); this.s.v.forEach((v, i) => { const y = this.sy(i); box(c, 34, y - 30, 112, 60, 30, v ? '#ffc46b' : '#0c2019', '#c9d1d6', 3); disc(c, v ? 116 : 64, y, 23, '#f4efe4'); say(c, String(v), v ? 66 : 114, y + 2, 26, v ? '#14181d' : '#8fa79c', 'center', 700); }); [0, 1, 2].forEach((k) => { const y = [130, 310, 480][k], on = this.s.last?.[k]; if (on) halo(c, 840, y, 90, '#ffe08a'); disc(c, 840, y, 36, on ? '#fff3c4' : this.s.last ? '#5c1c16' : '#2a3a33', '#c9d1d6', 4); if (k === 1) { disc(c, 798, y, 9, '#14181b', '#c9d1d6', 3); say(c, 'NOT', 770, y - 22, 16); } }); knob(c, tx('Akım ver', 'Power on'), 840, 560, 262, 64, true);
  }
}

// ---------------------------------------------------------------- the loom
const CN = 12, RN = 10; const up = (s: number, r: number) => +((s - r + 8) % 4 < 2);
export const CLOTH = { c: [0, 1, 2, 3, 3, 2, 1, 0, 0, 1, 2, 3], r: [0, 1, 2, 3, 2, 1, 0, 3, 2, 1] };
export class Loom extends Board<{ c: number[]; r: number[] }> {
  constructor() { super({ c: Array(CN).fill(0), r: Array(RN).fill(0) }); }
  private wrong() { let n = 0; for (let y = 0; y < RN; y++) for (let x = 0; x < CN; x++) if (up(this.s.c[x], this.s.r[y]) !== up(CLOTH.c[x], CLOTH.r[y])) n++; return n; } get won() { return !this.wrong(); }
  stops(): P2[] { return [...this.s.c.map((_, i): P2 => [455 + i * 40, 62]), ...this.s.r.map((_, i): P2 => [945, 140 + i * 44])]; }
  down(x: number, y: number, right = false) { const a = Math.floor((x - 435) / 40), b = Math.floor((y - 118) / 44); this.mark(); if (y < 112 && a >= 0 && a < CN) this.s.c[a] = (this.s.c[a] + (right ? 3 : 1)) % 4; else if (x > 915 && b >= 0 && b < RN) this.s.r[b] = (this.s.r[b] + (right ? 3 : 1)) % 4; else return; this.ping = 'tick'; }
  note() { return tx(`${this.wrong()} yanlış düğüm`, `${this.wrong()} wrong crossings`); }
  draw(c: C2) {
    ground(c, 'wood'); const K = ['#e2574c', '#ffc24a', '#5ec8ff', '#7ee08a'], cloth = (X: number, Y: number, u: number, v: number, C: number[], R: number[], err: boolean) => { box(c, X - 6, Y - 6, CN * u + 12, RN * v + 12, 4, '#20140a'); for (let y = 0; y < RN; y++) for (let x = 0; x < CN; x++) { const q = up(C[x], R[y]); c.fillStyle = q ? '#24476b' : '#efe4cb'; c.fillRect(X + x * u + 1, Y + y * v + 1, u - 2, v - 2); c.fillStyle = '#ffffff22'; if (q) c.fillRect(X + x * u + u * 0.3, Y + y * v + 1, 2, v - 2); else c.fillRect(X + x * u + 1, Y + y * v + v * 0.4, u - 2, 2); if (err && q !== up(CLOTH.c[x], CLOTH.r[y])) disc(c, X + (x + 0.5) * u, Y + (y + 0.5) * v, 5, '#e2574c'); } };
    cloth(40, 160, 28, 30, CLOTH.c, CLOTH.r, false); say(c, tx('Eski masa örtüsü', 'The old tablecloth'), 208, 496, 22, '#f7e9c5'); cloth(435, 118, 40, 44, this.s.c, this.s.r, true); this.s.c.forEach((v, i) => { seg(c, 455 + i * 40, 84, 455 + i * 40, 112, 3, '#efe4cb'); disc(c, 455 + i * 40, 62, 18, K[v], '#0007', 2); say(c, String(v + 1), 455 + i * 40, 63, 18, '#14181d', 'center', 700); }); this.s.r.forEach((v, i) => { box(c, 921, 122 + i * 44, 52, 36, 8, K[v], '#0007', 2); say(c, String(v + 1), 947, 141 + i * 44, 20, '#14181d', 'center', 700); });
  }
}

// ---------------------------------------------------------------- three cushions
export const RACK: [P2, P2][] = [[[300, 420], [760, 200]], [[640, 180], [240, 230]], [[210, 210], [500, 460]]]; const TB = { x0: 90, y0: 90, x1: 910, y1: 500, r: 17 };
export const shot = (k: number, a: number) => { let [x, y] = RACK[k][0]; const T = RACK[k][1], p: P2[] = [[x, y]]; let dx = Math.cos(a), dy = Math.sin(a), n = 0, d = 0; const X0 = TB.x0 + 17, X1 = TB.x1 - 17, Y0 = TB.y0 + 17, Y1 = TB.y1 - 17; while (d < 3400 && n < 8) { const tx = dx > 0 ? (X1 - x) / dx : dx < 0 ? (X0 - x) / dx : 1e9, ty = dy > 0 ? (Y1 - y) / dy : dy < 0 ? (Y0 - y) / dy : 1e9, t = Math.min(tx, ty), b = (x - T[0]) * dx + (y - T[1]) * dy, q = b * b - ((x - T[0]) ** 2 + (y - T[1]) ** 2 - 34 * 34); if (q > 0) { const h = -b - Math.sqrt(q); if (h > 0 && h < t) { p.push([x + dx * h, y + dy * h]); return { p, n, hit: true }; } } x += dx * t; y += dy * t; d += t; p.push([x, y]); n++; if (tx <= ty) dx = -dx; else dy = -dy; } return { p, n, hit: false }; };
export class Cue extends Board<{ r: number; a: number; n: number }> {
  private run: { p: P2[]; n: number; hit: boolean } | null = null; private d = 0; private aim = false; private msg = 0; constructor() { super({ r: 0, a: -0.4, n: 0 }); }
  get won() { return this.s.r >= RACK.length; } stops(): P2[] { return [[500, 576], [300, 576], [700, 576]]; }
  down(x: number, y: number) { if (this.busy || this.won) return; if (inBox(x, y, 500, 576, 220, 58)) { this.mark(); this.run = shot(this.s.r, this.s.a); this.d = 0; this.busy = true; this.s.n++; this.ping = 'tick'; return; } if (inBox(x, y, 300, 576, 90, 58)) { this.s.a -= 0.0087; return; } if (inBox(x, y, 700, 576, 90, 58)) { this.s.a += 0.0087; return; } this.aim = true; this.move(x, y, true); }
  move(x: number, y: number, held: boolean) { if (!held || !this.aim || this.busy || y > 520) return; const [a, b] = RACK[this.s.r][0]; if (Math.hypot(x - a, y - b) > 24) this.s.a = Math.atan2(y - b, x - a); } up() { this.aim = false; } fresh() { this.run = null; this.busy = this.aim = false; this.msg=this.d=0; }
  key(k: string) { if (this.busy || this.won) return false; if (k === 'ArrowLeft') this.s.a -= 0.0087; else if (k === 'ArrowRight') this.s.a += 0.0087; else if (k === 'Space' || k === 'Enter') this.down(500, 576); else return false; return true; }
  step(dt: number) { if (!this.run) return; const was = this.d; this.d += dt * 1150; let l = 0; for (let i = 1; i < this.run.p.length; i++) { l += Math.hypot(this.run.p[i][0] - this.run.p[i - 1][0], this.run.p[i][1] - this.run.p[i - 1][1]); if (was < l && this.d >= l) this.ping = 'tick'; } if (this.d >= l) { const { n, hit } = this.run; this.run = null; this.busy = false; if (hit && n === 3) { this.s.r++; this.msg = 0; this.ping = 'good'; } else { this.msg = hit ? 1 : 2; this.ping = 'bad'; } } }
  note() { return this.msg === 1 ? tx('Topa değdi, ama tam üç bant olmalıydı.', 'It hit the ball, but it has to be exactly three cushions.') : this.msg === 2 ? tx('Üç bant tamam değil ya da top kaçtı. Açıyı biraz değiştir.', 'It missed. Change the angle a little.') : tx(`Atış ${Math.min(3, this.s.r + 1)} / 3 · çizgi yalnız ilk iki bandı gösterir`, `Shot ${Math.min(3, this.s.r + 1)} / 3 · the line shows only the first two cushions`); }
  draw(c: C2) {
    c.fillStyle = '#1b120b'; c.fillRect(0, 0, W, H); box(c, 50, 50, 900, 490, 22, '#5a3218', '#2c170a', 4); box(c, 80, 80, 840, 430, 6, '#1d5f86'); box(c, 90, 90, 820, 410, 2, '#2876a3'); for (let i = 0; i < 9; i++) for (const y of [66, 524]) disc(c, 90 + i * 102.5, y, 4, '#f4efe4'); if (this.won) return; const [w, r] = RACK[this.s.r], ball = (x: number, y: number, col: string) => { disc(c, x + 5, y + 7, 17, '#0005'); disc(c, x, y, 17, col); disc(c, x - 6, y - 6, 4, '#fff9'); }; let at = w as P2;
    if (this.run) { let l = this.d; for (let i = 1; i < this.run.p.length; i++) { const a = this.run.p[i - 1], b = this.run.p[i], q = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l <= q) { at = [a[0] + ((b[0] - a[0]) * l) / q, a[1] + ((b[1] - a[1]) * l) / q]; break; } l -= q; at = b; } } else { const p = shot(this.s.r, this.s.a).p.slice(0, 3); c.setLineDash([8, 10]); path(c, p, 3, '#ffffff99'); c.setLineDash([]); const a = this.s.a; seg(c, w[0] - Math.cos(a) * 34, w[1] - Math.sin(a) * 34, w[0] - Math.cos(a) * 300, w[1] - Math.sin(a) * 300, 9, '#d7b06a'); }
    ball(r[0], r[1], '#c42a20'); ball(at[0], at[1], '#fbf7ea'); knob(c, tx('Vur', 'Shoot'), 500, 576, 220, 54, true, this.busy); knob(c, '‹', 300, 576, 90, 54); knob(c, '›', 700, 576, 90, 54);
  }
}
