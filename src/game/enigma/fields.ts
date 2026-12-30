import { ARROWS, Board, box, disc, fade, Grid, ground, H, halo, inBox, knob, path, rng, say, seg, swipe, W, type C2 } from './board';
import { tx } from '../../ui/text';

// ---------------------------------------------------------------- the bus that cannot get out
type Car = [number, number, number, number];
export const CARS: Car[] = [[0, 2, 3, 0], [2, 5, 2, 0], [5, 2, 3, 1], [0, 1, 2, 0], [0, 0, 2, 0], [3, 1, 2, 1], [4, 1, 2, 1], [1, 4, 3, 0], [5, 0, 2, 1], [4, 3, 2, 1], [0, 3, 2, 1], [2, 0, 2, 0]];
const PAINT = ['#d8433b', '#5b7f9c', '#c9b37a', '#7d8b91', '#3f6f5c', '#8d5a44', '#a9b2b6', '#4c5a86', '#b98a4b', '#6e8f6a', '#8a7390', '#5d6b73'];
export class Rush extends Board<{ p: number[]; n: number }> {
  g = new Grid(6, 6, 92, 180, 34); private held = -1; private off = 0; private lo = 0; private hi = 0; private at = 0; private from = 0;
  constructor() { super({ p: CARS.map((c) => (c[3] ? c[1] : c[0])), n: 0 }); }
  get won() { return this.s.p[0] === 3; }
  private cells(i: number, v = this.s.p[i]) { const c = CARS[i]; return Array.from({ length: c[2] }, (_, k) => (c[3] ? (v + k) * 6 + c[0] : c[1] * 6 + v + k)); }
  down(x: number, y: number) {
    const i = this.g.at(x, y); if (i < 0) return; const k = CARS.findIndex((_, n) => this.cells(n).includes(i)); if (k < 0) return;
    const c = CARS[k], full = new Set<number>(); CARS.forEach((_, n) => { if (n !== k) this.cells(n).forEach((q) => full.add(q)); }); const ok = (v: number) => v >= 0 && v + c[2] <= 6 && this.cells(k, v).every((q) => !full.has(q));
    this.mark(); this.held = k; this.from = this.at = this.lo = this.hi = this.s.p[k]; while (ok(this.lo - 1)) this.lo--; while (ok(this.hi + 1)) this.hi++; this.off = (c[3] ? y : x) - this.at * 92;
  }
  move(x: number, y: number) { if (this.held < 0) return; const c = CARS[this.held]; this.at = Math.min(this.hi, Math.max(this.lo, ((c[3] ? y : x) - this.off) / 92)); }
  up() { if (this.held < 0) return; const v = Math.round(this.at); if (v !== this.from) { this.s.p[this.held] = v; this.s.n++; this.ping = 'tick'; } this.held = -1; }
  fresh() { this.held = -1; }
  stops() { return this.g.stops; }
  note() { return tx(`${this.s.n} hamle`, `${this.s.n} moves`); }
  draw(c: C2) {
    ground(c, 'slate'); const g = this.g, z = 92; box(c, g.ox - 14, g.oy - 14, 580, 580, 14, '#3a4248', '#f0c04a', 4); c.fillStyle = '#3a4248'; c.fillRect(g.ox + 556, g.oy + 2 * z, 16, z); c.setLineDash([14, 14]);
    for (let i = 1; i < 6; i++) { seg(c, g.ox + i * z, g.oy, g.ox + i * z, g.oy + 552, 1.5, '#ffffff22'); seg(c, g.ox, g.oy + i * z, g.ox + 552, g.oy + i * z, 1.5, '#ffffff22'); } c.setLineDash([]);
    say(c, '→', 800, g.oy + 2.5 * z, 60, '#ffd46b'); say(c, tx('ÇIKIŞ', 'UITRIT'), 800, g.oy + 3.1 * z, 20, '#ffd46b');
    CARS.forEach((k, i) => {
      const v = i === this.held ? this.at : this.s.p[i], w = k[3] ? z : z * k[2], h = k[3] ? z * k[2] : z, x = g.ox + (k[3] ? k[0] : v) * z, y = g.oy + (k[3] ? v : k[1]) * z;
      c.save(); c.shadowColor = '#000a'; c.shadowBlur = 10; c.shadowOffsetY = 4; box(c, x + 8, y + 8, w - 16, h - 16, 14, PAINT[i]); c.restore(); box(c, x + 8, y + 8, w - 16, h - 16, 14, null, '#ffffff33');
      c.save(); c.translate(x + w / 2, y + h / 2); if (k[3]) c.rotate(Math.PI / 2); const l = z * k[2] - 16; if (k[2] === 3) { for (let q = 0; q < 5; q++) box(c, -l / 2 + 20 + q * 42, -30, 34, 9, 3, '#17212a'), box(c, -l / 2 + 20 + q * 42, 21, 34, 9, 3, '#17212a'); if (!i) say(c, '401', 0, 1, 26, '#fff'); else box(c, -l / 2 + 40, -9, l - 80, 18, 6, '#ffffff22'); } else { box(c, -l * 0.28, -26, l * 0.18, 52, 8, '#17212a'); box(c, l * 0.14, -26, l * 0.16, 52, 8, '#17212a'); } disc(c, l / 2 - 7, -24, 5, '#ffe9ad'); disc(c, l / 2 - 7, 24, 5, '#ffe9ad'); c.restore();
    });
  }
}

// ---------------------------------------------------------------- cables that fill the whole board
export const WIRES = [[24, 16, 17, 18, 10, 9], [8, 0, 1, 2, 3, 11, 19, 27, 26], [25, 33, 41, 42, 34, 35, 36, 37, 45], [46, 38, 30, 22, 14, 13, 21, 29], [28, 20, 12, 4, 5, 6, 7], [15, 23, 31, 39, 47, 55, 54, 53, 52], [44, 43, 51, 50, 49, 48, 40, 32]];
const WIRE = ['#ff6b5e', '#ffc24a', '#5ec8ff', '#7ee08a', '#c98bff', '#ff9ad1', '#e8edf0'];
export class Cables extends Board<{ w: number[][] }> {
  g = new Grid(8, 7, 78); private cur = -1; private last = -1;
  constructor() { super({ w: WIRES.map(() => []) }); }
  private ends(k: number) { return [WIRES[k][0], WIRES[k][WIRES[k].length - 1]]; }
  private done(k: number) { const p = this.s.w[k], [a, b] = this.ends(k); return p.length > 1 && [a, b].includes(p[0]) && [a, b].includes(p[p.length - 1]) && p[0] !== p[p.length - 1]; }
  get won() { return this.cur < 0 && WIRES.every((_, k) => this.done(k)) && this.s.w.flat().length === 56; }
  stops() { return this.g.stops; }
  down(x: number, y: number) {
    const i = this.g.at(x, y); if (i < 0) return; const e = WIRES.findIndex((_, k) => this.ends(k).includes(i));
    if (e >= 0) { this.mark(); this.s.w[e] = [i]; this.cur = e; } else { const k = this.s.w.findIndex((p) => p.includes(i)); if (k < 0) return; this.mark(); this.s.w[k] = this.s.w[k].slice(0, this.s.w[k].indexOf(i) + 1); this.cur = k; } this.last = i;
  }
  move(x: number, y: number, held: boolean) {
    if (!held || this.cur < 0) return; const to = this.g.at(x, y); if (to < 0) return; const w = this.s.w; let n = 0;
    // a quick finger skips squares: walk there one by one
    while (this.last !== to && n++ < 14) { const p = w[this.cur], a = this.last, dx = (to % 8) - (a % 8), dy = Math.floor(to / 8) - Math.floor(a / 8), i = Math.abs(dx) >= Math.abs(dy) ? a + Math.sign(dx) : a + 8 * Math.sign(dy); const k = p.indexOf(i); if (k >= 0) { w[this.cur] = p.slice(0, k + 1); this.last = i; continue; } if (p.length > 1 && this.ends(this.cur).includes(a)) return; if (WIRES.some((_, q) => q !== this.cur && this.ends(q).includes(i))) return; w.forEach((q, j) => { if (j !== this.cur && q.includes(i)) w[j] = q.slice(0, q.indexOf(i)); }); p.push(i); this.last = i; if (this.done(this.cur)) this.ping = 'good'; }
  }
  up() { this.cur = -1; }
  fresh() { this.cur = -1; }
  note() { return tx(`${WIRES.filter((_, k) => this.done(k)).length} / 7 kablo · ${this.s.w.flat().length} / 56 kare`, `${WIRES.filter((_, k) => this.done(k)).length} / 7 cables · ${this.s.w.flat().length} / 56 squares`); }
  draw(c: C2, t: number) {
    ground(c, 'green'); const g = this.g; for (let i = 0; i < 56; i++) box(c, g.x(i) - 36, g.y(i) - 36, 72, 72, 8, '#0b251c', '#ffffff14');
    this.s.w.forEach((p, k) => { const q = p.map((i): [number, number] => [g.x(i), g.y(i)]); path(c, q, 26, '#0009'); path(c, q, 20, WIRE[k]); path(c, q, 5, '#ffffff66'); });
    WIRES.forEach((_, k) => this.ends(k).forEach((i) => { const on = this.done(k); if (on) halo(c, g.x(i), g.y(i), 60, WIRE[k], 0.4 + 0.1 * Math.sin(t * 4)); disc(c, g.x(i), g.y(i), 27, WIRE[k], '#071a13', 5); say(c, String(k + 1), g.x(i), g.y(i) + 1, 24, '#10201a'); }));
  }
}

// ---------------------------------------------------------------- lamps on the façade of the Witte Dame
export const PANES = [-1, 2, -1, -1, -1, 5, -1, -1, -1, -1, 5, -1, -1, -1, 2, -1, -1, -1, -1, 3, -1, -1, 5, -1, -1, 0, -1, -1, -1, -1, 5, -1, -1, 1, -1, -1, 2, -1, -1, -1, -1, 1, -1, -1, -1, 4, -1, -1, -1, -1, 5, -1, -1, -1, 5, -1];
export class Panes extends Board<{ l: number[] }> {
  g = new Grid(8, 7, 80); constructor() { super({ l: PANES.map(() => 0) }); }
  private see(i: number) { const o: number[] = []; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let x = (i % 8) + dx, y = Math.floor(i / 8) + dy; while (x >= 0 && y >= 0 && x < 8 && y < 7 && PANES[y * 8 + x] < 0) { o.push(y * 8 + x); x += dx; y += dy; } } return o; }
  private lit() { const n = PANES.map(() => 0); this.s.l.forEach((v, i) => { if (v === 1) { n[i]++; this.see(i).forEach((j) => n[j]++); } }); return n; }
  private clash(i: number) { return this.see(i).some((j) => this.s.l[j] === 1); }
  private near(i: number) { return this.g.near(i).filter((j) => this.s.l[j] === 1).length; }
  get won() { const n = this.lit(); return PANES.every((v, i) => (v < 0 ? n[i] > 0 && !(this.s.l[i] === 1 && this.clash(i)) : v > 4 || this.near(i) === v)); }
  stops() { return this.g.stops; }
  down(x: number, y: number, right = false) { const i = this.g.at(x, y); if (i < 0 || PANES[i] >= 0) return; this.mark(); const v = this.s.l[i]; this.s.l[i] = right ? (v === 2 ? 0 : 2) : (v + 1) % 3; this.ping = 'tick'; }
  note() {
    const n=this.lit(), dark=PANES.filter((v,i)=>v<0&&!n[i]).length;
    const clash=this.s.l.filter((v,i)=>v===1&&this.clash(i)).length;
    const wrong=PANES.filter((v,i)=>v>=0&&v<=4&&this.near(i)!==v).length;
    return tx(`Karanlık: ${dark} · Çakışan lambalar: ${clash} · Eksik veya fazla: ${wrong}`,
      `Dark windows ${dark} · Conflicting lamps ${clash} · Unmatched clues ${wrong}`);
  }
  draw(c: C2) {
    ground(c, 'night'); const g = this.g, n = this.lit(); box(c, g.ox - 16, g.oy - 16, 672, 592, 6, '#d9d4c8');
    PANES.forEach((v, i) => { const x = g.x(i), y = g.y(i); if (v < 0) { box(c, x - 36, y - 36, 72, 72, 3, n[i] ? '#ffd684' : '#1d2a3d', '#8b8779'); c.globalAlpha = 0.25; seg(c, x, y - 36, x, y + 36, 2, '#000'); seg(c, x - 36, y - 6, x + 36, y - 6, 2, '#000'); c.globalAlpha = 1; if (this.s.l[i] === 1) { const bad = this.clash(i); halo(c, x, y, 70, bad ? '#ff4030' : '#ffe9b0', 0.8); disc(c, x, y - 2, 17, bad ? '#ff6a58' : '#fffdf2', '#7a5a1e', 3); box(c, x - 8, y + 13, 16, 10, 2, '#7a7a7a'); } else if (this.s.l[i] === 2) disc(c, x, y, 5, n[i] ? '#8a6a2a' : '#7c8aa0'); } else { const k = v > 4 ? 0 : this.near(i) - v; box(c, x - 36, y - 36, 72, 72, 3, '#b9b3a4'); if (v < 5) say(c, String(v), x, y + 2, 38, k > 0 ? '#c22d20' : k === 0 ? '#2c7a46' : '#2a2822'); } });
  }
}

// ---------------------------------------------------------------- street names that share one sheet of letters
export const NAMES: [string, number[]][] = [['GLOW', [29, 37, 36, 28]], ['HOVENRING', [27, 35, 43, 44, 45, 46, 47, 39, 38]], ['STRIJP', [30, 31, 23, 22, 21, 13]], ['EVOLUON', [14, 15, 7, 6, 5, 4, 12]], ['WOENSEL', [20, 19, 11, 3, 2, 1, 0]], ['MARKT', [8, 16, 24, 25, 17]], ['DOMMEL', [9, 10, 18, 26, 34, 33]], ['KLOK', [32, 40, 41, 42]]];
const LET = (() => { const o = Array(48).fill(''); NAMES.forEach(([w, p]) => p.forEach((i, k) => (o[i] = w[k]))); return o as string[]; })(), INK = ['#e2574c', '#3f8fc4', '#57a65b', '#c98a2b', '#9b6bc4', '#d06a9a', '#3aa39a', '#8b7a55'];
export class Names extends Board<{ f: string[]; p: number[][] }> {
  g = new Grid(8, 6, 84, 60, 58); private cur: number[] = []; constructor() { super({ f: [], p: [] }); }
  get won() { return this.s.p.flat().length === 48; }
  stops() { return this.g.stops; }
  down(x: number, y: number) { const i = this.g.at(x, y); if (i < 0) return; const k = this.s.p.findIndex((p) => p.includes(i)); if (k >= 0) { this.mark(); this.s.p.splice(k, 1); this.s.f.splice(k, 1); return; } this.cur = [i]; }
  move(x: number, y: number, held: boolean) { if (!held || !this.cur.length) return; const i = this.g.at(x, y), c = this.cur; if (i < 0 || i === c[c.length - 1]) return; if (i === c[c.length - 2]) { c.pop(); return; } if (Math.hypot(x - this.g.x(i), y - this.g.y(i)) > 38 || !this.g.near(c[c.length - 1]).includes(i) || c.includes(i) || this.s.p.some((p) => p.includes(i))) return; c.push(i); }
  up() { const w = this.cur.map((i) => LET[i]).join(''), r = [...w].reverse().join(''), n = NAMES.find(([q]) => (q === w || q === r) && !this.s.f.includes(q)); if (n) { this.mark(); this.s.f.push(n[0]); this.s.p.push(this.cur); this.ping = 'good'; } else if (this.cur.length > 2) this.ping = 'bad'; this.cur = []; }
  fresh() { this.cur = []; }
  note() { return tx(`${this.s.f.length} / 8 ad`, `${this.s.f.length} / 8 names`); }
  draw(c: C2) {
    ground(c, 'paper'); const g = this.g, P = (p: number[]) => p.map((i): [number, number] => [g.x(i), g.y(i)]); this.s.p.forEach((p, k) => { const col = INK[NAMES.findIndex((n) => n[0] === this.s.f[k])]; c.globalAlpha = 0.55; path(c, P(p), 58, col); c.globalAlpha = 1; }); c.globalAlpha = 0.5; path(c, P(this.cur.length === 1 ? [this.cur[0], this.cur[0]] : this.cur), 58, '#f0a72e'); c.globalAlpha = 1;
    LET.forEach((l, i) => say(c, l, g.x(i), g.y(i) + 2, 40, '#2b2417', 'center', 700)); NAMES.forEach(([w], k) => { const on = this.s.f.includes(w); say(c, on ? w : '• '.repeat(w.length).trim(), 860, 90 + k * 62, on ? 28 : 24, on ? INK[k] : '#8d7f63', 'center', 700); });
  }
}

// ---------------------------------------------------------------- towers seen from the street
export const SKY = [[3, 0, 0, 0, 0], [0, 0, 2, 0, 0], [3, 3, 1, 4, 0], [0, 0, 0, 0, 3]];
export class Towers extends Board<{ v: number[] }> {
  g = new Grid(5, 5, 88); constructor() { super({ v: Array(25).fill(0) }); }
  private row(k: number, side: number) { const o = [0, 1, 2, 3, 4].map((i) => (side < 2 ? this.s.v[k * 5 + i] : this.s.v[i * 5 + k])); return side % 2 ? o.reverse() : o; }
  private seen(l: number[]) { let m = 0, n = 0; for (const v of l) if (v > m) { m = v; n++; } return n; }
  private twice(i: number) { const v = this.s.v[i]; return !!v && this.s.v.some((q, j) => j !== i && q === v && (j % 5 === i % 5 || Math.floor(j / 5) === Math.floor(i / 5))); }
  private wrong(s: number, k: number) { const r = this.row(k, s); return !!SKY[s][k] && r.every(Boolean) && this.seen(r) !== SKY[s][k]; }
  get won() { return this.s.v.every((v, i) => v && !this.twice(i)) && SKY.every((a, s) => a.every((v, k) => !v || this.seen(this.row(k, s)) === v)); }
  note(){
    if(this.s.v.some((_,i)=>this.twice(i)))return tx('Aynı sıra veya sütunda iki eşit kule var.','Two towers in the same row or column have the same height.');
    if(SKY.some((row,s)=>row.some((_,k)=>this.wrong(s,k))))return tx('Kırmızı sayıdan bak. Uzun kuleler kısa olanları gizler.','Look from the red clue. Taller towers hide shorter ones behind them.');
    const n=[0,2].flatMap(s=>SKY[s].map((_,k)=>this.row(k,s))).filter(row=>row.every(Boolean)).length;
    return tx(`${n} / 10 sıra ve sütun doğru`,`${n} / 10 rows and columns complete`);
  }
  stops() { return this.g.stops; } private cell = 0;
  down(x: number, y: number, right = false) { const i = this.g.at(x, y); if (i < 0) return; this.mark(); this.cell = i; this.s.v[i] = (this.s.v[i] + (right ? 5 : 1)) % 6; this.ping = 'tick'; }
  move(x: number, y: number) { const i = this.g.at(x, y); if (i >= 0) this.cell = i; }
  key(k: string) { const m = /^(?:Digit|Numpad)([0-5])$/.exec(k); if (!m) return false; this.mark(); this.s.v[this.cell] = +m[1]; this.ping = 'tick'; return true; }
  draw(c: C2) {
    ground(c, 'slate'); const g = this.g; box(c, g.ox - 8, g.oy - 8, 456, 456, 8, '#4d5a50');
    SKY.forEach((a, s) => a.forEach((v, k) => { if (!v) return; const x = s === 0 ? g.ox - 46 : s === 1 ? g.ox + 486 : g.ox + 44 + k * 88, y = s === 2 ? g.oy - 46 : s === 3 ? g.oy + 486 : g.oy + 44 + k * 88; disc(c, x, y, 27, this.wrong(s, k) ? '#8c2e25' : '#1c262e', '#ffc46b', 2); say(c, String(v), x, y + 1, 30, '#ffc46b'); }));
    this.s.v.forEach((v, i) => { const x = g.x(i), y = g.y(i), bad = this.twice(i); box(c, x - 41, y - 41, 82, 82, 4, '#68776b'); if (!v) return; const q = 7 * v; c.fillStyle = bad ? '#7d3029' : '#56616b'; c.beginPath(); c.moveTo(x - 30, y + 34); c.lineTo(x + 30, y + 34); c.lineTo(x + 30 + 0, y + 34 - q); c.lineTo(x - 30, y + 34 - q); c.fill(); box(c, x - 30, y + 24 - q - 24, 60, 34, 3, bad ? '#c04b40' : `hsl(${205 - v * 8} 20% ${46 + v * 7}%)`, '#ffffff44', 1.5); for (let f = 0; f < v; f++) for (let w = 0; w < 4; w++) box(c, x - 24 + w * 13, y + 29 - f * 7, 8, 3, 0, '#ffdf9a'); say(c, String(v), x, y + 18 - q, 26, '#12181d', 'center', 700); });
  }
}

// ---------------------------------------------------------------- one closed walk round the park
export const LOOP = [-1, 3, -1, -1, 1, -1, -1, 0, 2, 2, -1, -1, 3, -1, -1, -1, -1, 3, 3, 1, 3, -1, 3, -1, 2, -1, -1, 1, 2, 2];
export const EDGES: [number, number][] = (() => { const e: [number, number][] = []; for (let y = 0; y <= 5; y++) for (let x = 0; x < 6; x++) e.push([y * 7 + x, y * 7 + x + 1]); for (let y = 0; y < 5; y++) for (let x = 0; x <= 6; x++) e.push([y * 7 + x, (y + 1) * 7 + x]); return e; })();
const round = (i: number) => { const x = i % 6, y = Math.floor(i / 6); return [y * 6 + x, (y + 1) * 6 + x, 36 + y * 7 + x, 36 + y * 7 + x + 1]; };
export class Walk extends Board<{ e: number[] }> {
  private z = 100; private ox = 200; private oy = 60; constructor() { super({ e: EDGES.map(() => 0) }); }
  private p(v: number): [number, number] { return [this.ox + (v % 7) * this.z, this.oy + Math.floor(v / 7) * this.z]; }
  mid(i: number): [number, number] { const [a, b] = EDGES[i], p = this.p(a), q = this.p(b); return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; }
  private n(i: number) { return round(i).filter((e) => this.s.e[e] === 1).length; }
  get won() {
    if (!LOOP.every((v, i) => v < 0 || this.n(i) === v)) return false; const on = EDGES.map((_, i) => i).filter((i) => this.s.e[i] === 1); if (!on.length) return false; const at = new Map<number, number[]>(); on.forEach((i) => EDGES[i].forEach((v) => at.set(v, [...(at.get(v) ?? []), i]))); if ([...at.values()].some((l) => l.length !== 2)) return false;
    let e = on[0], v = EDGES[e][1], n = 1; while (v !== EDGES[on[0]][0]) { e = at.get(v)!.find((k) => k !== e)!; v = EDGES[e][0] === v ? EDGES[e][1] : EDGES[e][0]; n++; } return n === on.length;
  }
  stops() { return EDGES.map((_, i) => this.mid(i)); }
  down(x: number, y: number, right = false) { let b = -1, d = 44; EDGES.forEach((_, i) => { const m = this.mid(i), k = Math.hypot(m[0] - x, m[1] - y); if (k < d) { d = k; b = i; } }); if (b < 0) return; this.mark(); const v = this.s.e[b]; this.s.e[b] = right ? (v === 2 ? 0 : 2) : (v + 1) % 3; this.ping = 'tick'; }
  draw(c: C2) {
    ground(c, 'green'); const r = rng(5); for (let i = 0; i < 60; i++) { const x = r() * W, y = r() * H; if (x > 170 && x < 830) continue; disc(c, x, y, 14 + r() * 22, `hsl(${120 + r() * 30} 32% ${20 + r() * 12}%)`); }
    EDGES.forEach(([a, b], i) => { const p = this.p(a), q = this.p(b), v = this.s.e[i]; c.setLineDash(v === 1 ? [] : [3, 13]); if (v !== 2) seg(c, ...p, ...q, v === 1 ? 15 : 3, v === 1 ? '#e8d5a4' : '#ffffff40'); c.setLineDash([]); if (v === 2) { const m = this.mid(i); say(c, '×', m[0], m[1], 24, '#ffffff66'); } });
    for (let v = 0; v < 42; v++) disc(c, ...this.p(v), 7, '#f4efe4'); LOOP.forEach((v, i) => { if (v < 0) return; const n = this.n(i), x = this.ox + ((i % 6) + 0.5) * 100, y = this.oy + (Math.floor(i / 6) + 0.5) * 100; say(c, String(v), x, y + 2, 40, n > v ? '#ff8d7c' : n === v ? '#ffd46b' : '#f4efe4'); });
  }
}

// ---------------------------------------------------------------- skating without brakes
export const ICE = { s: 0, e: 76, F: [21, 66, 33], g: [11, 17, 24, 27, 31, 32, 42, 50, 56, 57, 59, 71] };
export class Ice extends Board<{ p: number; f: number[]; n: number }> {
  g = new Grid(11, 7, 78); private a: [number, number][] = []; private from: [number, number] | null = null; private hopt = 0; constructor() { super({ p: ICE.s, f: [], n: 0 }); }
  get won() { return this.s.p === ICE.e && this.s.f.length === 3 && !this.a.length; }
  go(dx: number, dy: number) { if (this.a.length) return; let x = this.s.p % 11, y = Math.floor(this.s.p / 11); const st = this.s.p, got = this.s.f.slice(); for (;;) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X > 10 || Y > 6 || ICE.g.includes(Y * 11 + X)) break; x = X; y = Y; const i = y * 11 + x; if (ICE.F.includes(i) && !got.includes(i)) got.push(i); } const to = y * 11 + x; if (to === st) return; this.mark(); this.s.f = got; this.s.p = to; this.s.n++; this.a = [[this.g.x(st), this.g.y(st)], [this.g.x(to), this.g.y(to)]]; this.hopt = 0; this.busy = true; this.ping = 'slide'; }
  step(dt: number) { if (!this.a.length) return; const [a, b] = this.a; this.hopt += (dt * 1100) / Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])); if (this.hopt >= 1) { this.a = []; this.busy = false; } }
  fresh() { this.a = []; this.busy = false; }
  key(k: string) { const d = ARROWS[k]; if (!d) return false; this.go(...d); return true; }
  down(x: number, y: number) { this.from = [x, y]; }
  up(x: number, y: number) { if (!this.from) return; const d = swipe(x - this.from[0], y - this.from[1]) ?? swipe(x - this.g.x(this.s.p), y - this.g.y(this.s.p)); this.from = null; if (d) this.go(...d); }
  note() { return tx(`${this.s.f.length} / 3 eldiven · ${this.s.n} kayış`, `${this.s.f.length} / 3 mittens · ${this.s.n} slides`); }
  draw(c: C2) {
    c.fillStyle = fade(c, 0, 0, 0, H, '#c7dfe9', '#9fc3d4'); c.fillRect(0, 0, W, H); const g = this.g, r = rng(8); for (let i = 0; i < 70; i++) { const x = r() * W, y = r() * H, a = r() * 6; seg(c, x, y, x + Math.cos(a) * 90, y + Math.sin(a) * 90, 1, '#ffffff77'); } box(c, g.ox - 8, g.oy - 8, 874, 562, 20, null, '#d6483c', 8);
    ICE.g.forEach((i) => { box(c, g.x(i) - 34, g.y(i) - 30, 68, 64, 14, '#6b7f8a'); box(c, g.x(i) - 34, g.y(i) - 34, 68, 56, 14, '#f7fbfd', '#aebfca'); }); disc(c, g.x(ICE.e), g.y(ICE.e), 33, '#2c7a4666', '#2c7a46', 4); say(c, tx('ÇIKIŞ', 'UIT'), g.x(ICE.e), g.y(ICE.e), 18, '#123d23', 'center', 700);
    ICE.F.forEach((i) => { if (this.s.f.includes(i)) return; const x = g.x(i), y = g.y(i); box(c, x - 13, y - 18, 24, 32, 10, '#d6483c'); disc(c, x + 15, y, 7, '#d6483c'); box(c, x - 14, y + 10, 26, 10, 3, '#fff'); });
    let x = g.x(this.s.p), y = g.y(this.s.p); if (this.a.length) { const k = 1 - (1 - Math.min(1, this.hopt)) ** 2, [a, b] = this.a; x = a[0] + (b[0] - a[0]) * k; y = a[1] + (b[1] - a[1]) * k; } disc(c, x + 3, y + 9, 24, '#0003'); disc(c, x, y, 25, '#2f5d8a', '#14283c', 3); disc(c, x, y - 4, 15, '#f0c8a4'); c.beginPath(); c.arc(x, y - 7, 16, Math.PI, 0); c.fillStyle = '#f08a24'; c.fill(); disc(c, x, y - 24, 6, '#fff');
  }
}

// ---------------------------------------------------------------- six odd cases in one car boot
type P2 = [number, number];
const PENT: P2[][] = [[[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]], [[0, 0], [0, 1], [0, 2], [0, 3], [1, 3]], [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]], [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2]], [[1, 0], [1, 1], [0, 1], [0, 2], [0, 3]], [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]]];
/** piece, quarter turns, square */ export const BOOT = [[3, 0, 0, 0], [0, 0, 2, 0], [2, 1, 3, 0], [1, 0, 0, 1], [5, 1, 3, 2], [4, 3, 1, 3]];
export const turned = (k: number, n: number) => { let s = PENT[k]; for (let i = 0; i < n % 4; i++) { const q = s.map(([x, y]): P2 => [-y, x]), a = Math.min(...q.map((p) => p[0])), b = Math.min(...q.map((p) => p[1])); s = q.map(([x, y]): P2 => [x - a, y - b]); } return s; };
const CASE = ['#a5533a', '#3f6f8f', '#c79a3e', '#5c7d4b', '#7c5a86', '#9a9186'];
export class Boot extends Board<{ p: [number, number, number][] }> {
  z = 68; ox = 296; oy = 30; private held = -1; private dx = 0; private dy = 0; private moved = 0; private x0 = 0; private y0 = 0;
  constructor() { super({ p: [[40, 40, 1], [780, 40, 2], [60, 330, 3], [780, 330, 2], [300, 420, 1], [560, 400, 0]] }); }
  private cells(k: number) { const [x, y, r] = this.s.p[k]; return turned(k, r).map(([a, b]): P2 => [Math.round((x - this.ox) / this.z) + a, Math.round((y - this.oy) / this.z) + b]); }
  private inside(k: number) { return this.cells(k).every(([x, y]) => x >= 0 && y >= 0 && x < 6 && y < 5); }
  get won() { if (this.held >= 0) return false; const s = new Set<string>(); return this.s.p.every((_, k) => this.inside(k) && this.cells(k).every((q) => { const h = q.join(); if (s.has(h)) return false; s.add(h); return true; })); }
  down(x: number, y: number, right = false) { for (let k = 5; k >= 0; k--) { const [a, b, r] = this.s.p[k]; if (turned(k, r).some(([u, v]) => x > a + u * this.z && x < a + (u + 1) * this.z && y > b + v * this.z && y < b + (v + 1) * this.z)) { this.mark(); if (right) { this.spin(k); return; } this.held = k; this.dx = x - a; this.dy = y - b; this.moved = 0; this.x0 = x; this.y0 = y; return; } } }
  private spin(k: number) { const p = this.s.p[k]; p[2] = (p[2] + 1) % 4; const s = turned(k, p[2]); p[0] = Math.min(p[0], W - (Math.max(...s.map((q) => q[0])) + 1) * this.z); p[1] = Math.min(p[1], H - (Math.max(...s.map((q) => q[1])) + 1) * this.z); this.snap(k); this.ping = 'tick'; }
  private snap(k: number) { const p = this.s.p[k]; if (this.inside(k)) { p[0] = Math.round((p[0] - this.ox) / this.z) * this.z + this.ox; p[1] = Math.round((p[1] - this.oy) / this.z) * this.z + this.oy; } }
  move(x: number, y: number) { if (this.held < 0) return; this.moved = Math.max(this.moved, Math.hypot(x - this.x0, y - this.y0)); if (this.moved < 7) return; const p = this.s.p[this.held], s = turned(this.held, p[2]); p[0] = Math.min(W - (Math.max(...s.map((q) => q[0])) + 1) * this.z, Math.max(0, x - this.dx)); p[1] = Math.min(H - (Math.max(...s.map((q) => q[1])) + 1) * this.z, Math.max(0, y - this.dy)); }
  up() { const k = this.held; if (k < 0) return; this.held = -1; if (this.moved < 7) this.spin(k); else { this.snap(k); this.ping = 'tick'; } }
  fresh() { this.held = -1; }
  stops() { return this.s.p.map(([x, y, r], k): P2 => { const q = turned(k, r)[0]; return [x + (q[0] + 0.5) * this.z, y + (q[1] + 0.5) * this.z]; }).concat(new Grid(6, 5, this.z, this.ox, this.oy).stops); }
  draw(c: C2) {
    ground(c, 'steel'); const z = this.z; box(c, this.ox - 18, this.oy - 18, 6 * z + 36, 5 * z + 36, 20, '#15191c', '#8a959c', 5); for (let i = 0; i < 30; i++) box(c, this.ox + (i % 6) * z + 2, this.oy + Math.floor(i / 6) * z + 2, z - 4, z - 4, 4, '#262c31');
    this.s.p.forEach(([x, y, r], k) => { const s = turned(k, r); c.save(); if (k === this.held) { c.shadowColor = '#000'; c.shadowBlur = 24; } c.beginPath(); s.forEach(([a, b]) => c.rect(x + a * z + 1, y + b * z + 1, z - 2, z - 2)); s.forEach(([a, b]) => { if (s.some(([u, v]) => u === a + 1 && v === b)) c.rect(x + a * z + z - 4, y + b * z + 1, 8, z - 2); if (s.some(([u, v]) => u === a && v === b + 1)) c.rect(x + a * z + 1, y + b * z + z - 4, z - 2, 8); }); c.fillStyle = CASE[k]; c.fill(); c.restore(); s.forEach(([a, b]) => box(c, x + a * z + 12, y + b * z + 12, z - 24, z - 24, 6, null, '#ffffff30')); });
  }
}

// ---------------------------------------------------------------- molehills
export const MOLES = [0, 2, 5, 19, 39, 41, 48, 51, 57, 63, 64, 65, 66, 76];
export class Moles extends Board<{ o: number[]; f: number[]; hit: number }> {
  g = new Grid(11, 7, 76); private t0 = 0; private p = -1; private flag = false; constructor() { super({ o: [], f: [], hit: 0 }); this.g.oy=28;this.open(34); this.first2(); }
  private first2() { (this as any).first = JSON.stringify(this.s); }
  private round(i: number) { const o: number[] = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const x = (i % 11) + a, y = Math.floor(i / 11) + b; if ((a || b) && x >= 0 && y >= 0 && x < 11 && y < 7) o.push(y * 11 + x); } return o; }
  private n(i: number) { return this.round(i).filter((j) => MOLES.includes(j)).length; }
  private open(i: number) { if (this.s.o.includes(i) || this.s.f.includes(i) || MOLES.includes(i)) return; this.s.o.push(i); if (!this.n(i)) this.round(i).forEach((j) => this.open(j)); }
  get won() { return this.s.o.length === 77 - MOLES.length; }
  stops() { return [...this.g.stops, [500, 598] as [number, number]]; }
  down(x: number, y: number, right = false) { if (inBox(x, y, 500, 598, 420, 40)) { this.flag = !this.flag; this.ping = 'tick'; return; } const i = this.g.at(x, y); if (i < 0 || this.s.o.includes(i)) return; this.p = i; this.t0 = performance.now(); if (right) { this.mk(i); this.p = -1; } }
  fresh(){this.p=-1;this.flag=false;}
  private mk(i: number) { this.mark(); this.s.f = this.s.f.includes(i) ? this.s.f.filter((j) => j !== i) : [...this.s.f, i]; this.ping = 'tick'; }
  up() { const i = this.p; this.p = -1; if (i < 0) return; if (this.flag || performance.now() - this.t0 > 420) { this.mk(i); return; } if (this.s.f.includes(i)) return; if (MOLES.includes(i)) { this.mark(); this.s.hit++; this.s.f.push(i); this.ping = 'bad'; return; } this.mark(); this.open(i); this.ping = 'tick'; }
  note() { return tx(`14 köstebek, ${this.s.f.length} işaretli${this.s.hit ? ` · ${this.s.hit} köstebek uyandı` : ''}`, `14 moles, ${this.s.f.length} marked${this.s.hit ? ` · ${this.s.hit} woken` : ''}`); }
  draw(c: C2) {
    ground(c, 'green'); const g = this.g; for (let i = 0; i < 77; i++) { const x = g.x(i), y = g.y(i), o = this.s.o.includes(i), n = this.n(i); box(c, x - 35, y - 35, 70, 70, 8, o ? '#a9855a' : (i + Math.floor(i / 11)) % 2 ? '#4f9450' : '#478a49', o ? '#8a6a45' : '#5ea65e'); if (o && n) say(c, String(n), x, y + 2, 34, ['', '#183f8c', '#1f5c2c', '#9c2318', '#5a1f7a', '#7a3a00', '#0a6a6a'][n] ?? '#222', 'center', 700); if (this.s.f.includes(i)) { seg(c, x - 8, y + 22, x - 8, y - 22, 4, '#f4efe4'); c.beginPath(); c.moveTo(x - 6, y - 23); c.lineTo(x + 20, y - 12); c.lineTo(x - 6, y - 2); c.fillStyle = '#e0463a'; c.fill(); } }
    knob(c, this.flag ? tx('Bayrak dikiyorsun', 'Planting flags') : tx('Kazıyorsun · bayrağa geç', 'Digging · switch to flags'), 500, 598, 420, 36, this.flag);
  }
}

// ---------------------------------------------------------------- a picture woven from numbers
export const ART = ['#............#', '.....####.....', '...########...', '.############.', '##############', '.############.', '...########...', '.....#..#.....', '....##..##....', '...##....##...', '##############'].map((r) => [...r].map((q) => +(q === '#')));
const runs = (l: number[]) => { const o: number[] = []; let n = 0; for (const v of [...l, 0]) { if (v) n++; else if (n) { o.push(n); n = 0; } } return o.length ? o : [0]; };
export const ROWS = ART.map(runs), COLS = ART[0].map((_, x) => runs(ART.map((r) => r[x])));
export class Mosaic extends Board<{ v: number[] }> {
  g = new Grid(14, 11, 41, 280, 142); private pen = -1; constructor() { super({ v: Array(154).fill(0) }); }
  private r(y: number) { return runs(this.s.v.slice(y * 14, y * 14 + 14).map((v) => +(v === 1))); }
  private c(x: number) { return runs(ART.map((_, y) => +(this.s.v[y * 14 + x] === 1))); }
  get won() { return ROWS.every((a, y) => a.join() === this.r(y).join()) && COLS.every((a, x) => a.join() === this.c(x).join()); }
  stops() { return this.g.stops; }
  down(x: number, y: number, right = false) { const i = this.g.at(x, y); if (i < 0) return; this.mark(); const v = this.s.v[i]; this.pen = right ? (v === 2 ? 0 : 2) : (v + 1) % 3; this.s.v[i] = this.pen; this.ping = 'tick'; }
  move(x: number, y: number, held: boolean) { const i = this.g.at(x, y); if (held && this.pen >= 0 && i >= 0) this.s.v[i] = this.pen; }
  up() { this.pen = -1; } fresh() { this.pen = -1; }
  draw(c: C2) {
    ground(c, 'paper'); const g = this.g; this.s.v.forEach((v, i) => { box(c, g.x(i) - 19.5, g.y(i) - 19.5, 39, 39, 4, v === 1 ? '#2d5f86' : '#fbf5e6', '#cbbd98', 1); if (v === 1) box(c, g.x(i) - 16, g.y(i) - 16, 32, 10, 3, '#ffffff33'); if (v === 2) disc(c, g.x(i), g.y(i), 4, '#b09f78'); });
    ROWS.forEach((a, y) => { const ok = a.join() === this.r(y).join(); say(c, a.join('  '), g.ox - 14, g.y(y * 14) + 1, 24, ok ? '#a99a78' : '#33291a', 'right', 700); }); COLS.forEach((a, x) => { const ok = a.join() === this.c(x).join(); a.forEach((n, k) => say(c, String(n), g.x(x), g.oy - 18 - (a.length - 1 - k) * 25, 23, ok ? '#a99a78' : '#33291a', 'center', 700)); });
    for (const q of [5, 10]) { seg(c, g.ox + q * 41, g.oy, g.ox + q * 41, g.oy + 451, 2, '#8d7f63'); seg(c, g.ox, g.oy + q * 41, g.ox + 574, g.oy + q * 41, 2, '#8d7f63'); }
  }
}

// ---------------------------------------------------------------- crates in a cramped store
export const STORE = ['#########', '#  # #  #', '# .     #', '#.$# . .#', '## #$   #', '#  #@## #', '#  $$# ##', '#       #', '#########'];
export class Store extends Board<{ p: number; b: number[]; n: number }> {
  g = new Grid(9, 9, 66); private from: P2 | null = null;
  constructor() { const all = STORE.join(''); super({ p: all.indexOf('@'), b: [...all].flatMap((q, i) => ('$*'.includes(q) ? [i] : [])), n: 0 }); }
  private ch(i: number) { return STORE[Math.floor(i / 9)][i % 9]; }
  get won() { return this.s.b.every((i) => '.*'.includes(this.ch(i))); }
  go(dx: number, dy: number) { const d = dx + dy * 9, to = this.s.p + d; if (this.ch(to) === '#') return; const k = this.s.b.indexOf(to); if (k >= 0 && (this.ch(to + d) === '#' || this.s.b.includes(to + d))) { this.ping = 'bad'; return; } this.mark(); if (k >= 0) { this.s.b[k] = to + d; this.ping = 'tick'; } this.s.p = to; this.s.n++; }
  key(k: string) { const d = ARROWS[k]; if (!d) return false; this.go(...d); return true; }
  down(x: number, y: number) { this.from = [x, y]; }
  up(x: number, y: number) { if (!this.from) return; const d = swipe(x - this.from[0], y - this.from[1]) ?? swipe(x - this.g.x(this.s.p), y - this.g.y(this.s.p)); this.from = null; if (d) this.go(...d); }
  note() { return tx(`${this.s.b.filter((i) => '.*'.includes(this.ch(i))).length} / ${this.s.b.length} sandık yerinde · ${this.s.n} adım`, `${this.s.b.filter((i) => '.*'.includes(this.ch(i))).length} / ${this.s.b.length} crates in place · ${this.s.n} steps`); }
  draw(c: C2) {
    ground(c, 'slate'); const g = this.g; for (let i = 0; i < 81; i++) { const q = this.ch(i), x = g.x(i), y = g.y(i); if (q === '#') { box(c, x - 33, y - 33, 66, 66, 2, '#8b4a34'); for (let k = 0; k < 4; k++) { seg(c, x - 33, y - 16 + k * 16, x + 33, y - 16 + k * 16, 1.5, '#5c2d1e', 'butt'); seg(c, x + (k % 2 ? 0 : -16), y - 32 + k * 16, x + (k % 2 ? 0 : -16), y - 16 + k * 16, 1.5, '#5c2d1e', 'butt'); } } else { box(c, x - 33, y - 33, 66, 66, 0, '#9a968c'); if ('.*'.includes(q)) { box(c, x - 24, y - 24, 48, 48, 4, null, '#f0c04a', 5); } } }
    this.s.b.forEach((i) => { const x = g.x(i), y = g.y(i), ok = '.*'.includes(this.ch(i)); box(c, x - 26, y - 26, 52, 52, 4, ok ? '#6f9a52' : '#b98a4b', '#4e371b', 3); seg(c, x - 22, y - 22, x + 22, y + 22, 5, '#0003'); say(c, 'P', x, y + 1, 24, '#2b1d0c', 'center', 700); }); const x = g.x(this.s.p), y = g.y(this.s.p); disc(c, x, y + 4, 23, '#2f4d6a', '#16263a', 3); disc(c, x, y - 2, 14, '#e6b88e'); c.beginPath(); c.arc(x, y - 4, 15, Math.PI, 0); c.fillStyle = '#ffc93c'; c.fill();
  }
}

// ---------------------------------------------------------------- pipes under the swimming pool
const PW = 9, PH = 6;
/** open sides of every piece in the solved net: 1 up, 2 right, 4 down, 8 left */
export const PIPE = (() => { const r = rng(17), n = PW * PH, m = Array(n).fill(0), seen = new Set([PW * 3]); const todo = [PW * 3]; while (todo.length) { const i = todo[Math.floor(r() * todo.length * 0.999)], x = i % PW, o: [number, number, number][] = []; if (i >= PW) o.push([i - PW, 1, 4]); if (x < PW - 1) o.push([i + 1, 2, 8]); if (i < n - PW) o.push([i + PW, 4, 1]); if (x) o.push([i - 1, 8, 2]); const f = o.filter(([j]) => !seen.has(j)); const deg = [1, 2, 4, 8].filter((b) => m[i] & b).length; if (!f.length || deg > 2) { todo.splice(todo.indexOf(i), 1); continue; } const [j, a, b] = f[Math.floor(r() * f.length)]; m[i] |= a; m[j] |= b; seen.add(j); todo.push(j); } return m as number[]; })();
const rot = (v: number, k: number) => { for (let i = 0; i < k; i++) v = ((v << 1) & 15) | (v >> 3); return v; };
export const TWIST = (() => { const r = rng(99); return PIPE.map(() => Math.floor(r() * 4)); })();
export class Pipes extends Board<{ r: number[] }> {
  g = new Grid(PW, PH, 92); constructor() { super({ r: TWIST.slice() }); }
  private wet() { const n = PIPE.length, v = PIPE.map((p, i) => rot(p, this.s.r[i])), s = new Set([PW * 3]), q = [PW * 3]; let leak = 0; while (q.length) { const i = q.pop()!, x = i % PW; for (const [b, j, o, ok] of [[1, i - PW, 4, i >= PW], [2, i + 1, 8, x < PW - 1], [4, i + PW, 1, i < n - PW], [8, i - 1, 2, x > 0]] as [number, number, number, boolean][]) { if (!(v[i] & b)) continue; if (!ok || !(v[j] & o)) { leak++; continue; } if (!s.has(j)) { s.add(j); q.push(j); } } } return { s, leak }; }
  get won() { const { s, leak } = this.wet(); return s.size === PIPE.length && !leak; }
  stops() { return this.g.stops; }
  down(x: number, y: number, right = false) { const i = this.g.at(x, y); if (i < 0) return; this.mark(); this.s.r[i] = (this.s.r[i] + (right ? 3 : 1)) % 4; this.ping = 'tick'; }
  note() { const { s, leak } = this.wet(); return tx(`${s.size} / ${PIPE.length} boruda su · ${leak} sızıntı`, `Water in ${s.size} / ${PIPE.length} pipes · ${leak} leaks`); }
  draw(c: C2, t: number) {
    ground(c, 'steel'); const g = this.g, { s } = this.wet(); PIPE.forEach((p, i) => { const x = g.x(i), y = g.y(i), v = rot(p, this.s.r[i]), on = s.has(i), D = [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0]]; box(c, x - 44, y - 44, 88, 88, 6, '#1f272c', '#ffffff14'); for (const [w, col] of [[30, '#0b0f12'], [24, '#b3bcc1'], [13, on ? '#38a7dd' : '#5b666c']] as [number, string][]) { for (const [b, dx, dy] of D) if (v & b) seg(c, x, y, x + dx * 45, y + dy * 45, w, col, 'butt'); disc(c, x, y, w / 2, col); } if ([1, 2, 4, 8].includes(v)) { disc(c, x, y, 20, on ? '#38a7dd' : '#6d787e', '#d8dee1', 4); } if (on) disc(c, x + Math.sin(t * 2 + i) * 4, y, 3, '#d6f3ff'); if (i === PW * 3) { disc(c, x, y, 24, '#d6483c', '#fff', 4); say(c, 'P', x, y + 1, 24, '#fff', 'center', 700); } });
  }
}
