import type { BoardGame, End, Move } from './boardgame';

export const MAN = 1, DAM = 2;
const DIR = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
interface Was { m: Move; moved: number; took: number[]; quiet: number }

/** Draughts as the Dutch play it: ten by ten, taking is compulsory and the longest take goes first, a dam flies. Square 0 is the near left corner of side 1. */
export class Dam implements BoardGame {
  readonly size = 10; board = new Int8Array(100); turn: 1 | -1 = 1; private quiet = 0; private log: Was[] = []; private keys: string[] = [];
  constructor(empty = false) {
    if (!empty) for (let s = 0; s < 100; s++) { const y = Math.floor(s / 10); if ((s % 10 + y) % 2 === 0) this.board[s] = y < 4 ? 1 : y > 5 ? -1 : 0; }
    this.keys.push(this.key());
  }
  private key() { return this.board.join('') + this.turn; }

  /** every way to go on taking from s; pieces that were jumped stay until the end but cannot be jumped twice */
  private takes(s: number, king: boolean, path: number[], x: number[], out: Move[]) {
    const B = this.board, t = this.turn;
    let more = false;
    for (const [a, b] of DIR) {
      let u = (s % 10) + a, v = Math.floor(s / 10) + b;
      const in_ = () => u >= 0 && u < 10 && v >= 0 && v < 10;
      if (king) while (in_() && !B[v * 10 + u]) { u += a; v += b; }
      if (!in_()) continue;
      const hit = v * 10 + u;
      if (B[hit] * t >= 0 || x.includes(hit)) continue;
      u += a; v += b;
      while (in_() && !B[v * 10 + u]) {
        more = true;
        const to = v * 10 + u;
        path.push(to); x.push(hit);
        this.takes(to, king, path, x, out);
        path.pop(); x.pop();
        if (!king) break;
        u += a; v += b;
      }
    }
    if (!more && x.length) out.push({ s: path.slice(), x: x.slice(), p: 0 });
  }
  moves() {
    const B = this.board, t = this.turn, out: Move[] = [];
    for (let s = 0; s < 100; s++) {
      const p = B[s] * t;
      if (p <= 0) continue;
      B[s] = 0;
      this.takes(s, p === DAM, [s], [], out);
      B[s] = p * t;
    }
    if (out.length) { const n = Math.max(...out.map((m) => m.x.length)); return out.filter((m) => m.x.length === n); }
    for (let s = 0; s < 100; s++) {
      const p = B[s] * t;
      if (p <= 0) continue;
      for (const [a, b] of DIR) {
        if (p === MAN && b !== t) continue;
        for (let u = (s % 10) + a, v = Math.floor(s / 10) + b; u >= 0 && u < 10 && v >= 0 && v < 10 && !B[v * 10 + u]; u += a, v += b) {
          out.push({ s: [s, v * 10 + u], x: [], p: 0 });
          if (p === MAN) break;
        }
      }
    }
    return out;
  }
  play(m: Move) {
    const B = this.board, a = m.s[0], b = m.s[m.s.length - 1], p = B[a], t = this.turn;
    this.log.push({ m, moved: p, took: m.x.map((s) => B[s]), quiet: this.quiet });
    B[a] = 0;
    for (const s of m.x) B[s] = 0;
    B[b] = Math.abs(p) === MAN && Math.floor(b / 10) === (t > 0 ? 9 : 0) ? DAM * t : p;
    this.quiet = m.x.length || Math.abs(p) === MAN ? 0 : this.quiet + 1;
    this.turn = -t as 1 | -1;
    this.keys.push(this.key());
  }
  back() {
    const w = this.log.pop()!, B = this.board;
    this.keys.pop();
    this.turn = -this.turn as 1 | -1;
    B[w.m.s[w.m.s.length - 1]] = 0;
    B[w.m.s[0]] = w.moved;
    w.m.x.forEach((s, i) => (B[s] = w.took[i]));
    this.quiet = w.quiet;
  }
  over(): End | null {
    if (!this.moves().length) return 'win';
    if (this.quiet >= 50) return 'draw';
    const k = this.keys[this.keys.length - 1];
    if (this.quiet > 7 && this.keys.filter((q) => q === k).length > 2) return 'draw';
    // one dam each: nobody can force the other
    let men = 0, a = 0, b = 0;
    for (const p of this.board) { if (Math.abs(p) === MAN) men++; else if (p > 0) a++; else if (p < 0) b++; }
    return !men && a === 1 && b === 1 && !this.moves()[0].x.length ? 'draw' : null;
  }
  value() {
    let v = 0;
    for (let s = 0; s < 100; s++) {
      const p = this.board[s];
      if (!p) continue;
      const g = Math.sign(p), y = Math.floor(s / 10), x = s % 10, up = p > 0 ? y : 9 - y;
      v += Math.abs(p) === DAM ? g * 300 : g * (100 + up * 3 + (x > 1 && x < 8 ? 3 : 0) + (up === 0 ? 7 : 0));
    }
    return v * this.turn;
  }
  loud(m: Move) { return m.x.length > 0; }
  rank(m: Move) { return m.x.length * 100; }
}
