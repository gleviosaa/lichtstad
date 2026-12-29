import type { BoardGame, End, Move } from './boardgame';

/** pieces; the sign is the side */
export const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
const WORTH = [0, 100, 320, 330, 500, 900, 0];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], LINE = [[1, 0], [-1, 0], [0, 1], [0, -1]], ALL = [...DIAG, ...LINE];
const HOP = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
// what a square is worth to a piece, seen from side 1, last row first
const SQ: Record<number, number[]> = {
  1: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
  2: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
  3: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
  4: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
  5: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
  6: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
};
interface Was { m: Move; took: number; castle: number; ep: number; half: number; moved: number }

/** Chess with all its rules. Square 0 is a1, 7 is h1, 63 is h8. */
export class Chess implements BoardGame {
  readonly size = 8; board = new Int8Array(64); turn: 1 | -1 = 1;
  /** bits: 1 and 2 side 1 to the h and the a side, 4 and 8 side -1 */ private castle = 15; private ep = -1; private half = 0; private log: Was[] = []; private keys: string[] = []; private king = [4, 60];
  constructor(fen?: string) {
    const [rows, t, c, e] = (fen ?? 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -').split(' ');
    rows.split('/').forEach((row, i) => {
      let x = 0;
      for (const ch of row) {
        if (ch >= '1' && ch <= '8') { x += +ch; continue; }
        const k = ' pnbrqk'.indexOf(ch.toLowerCase()), side = ch === ch.toUpperCase() ? 1 : -1, s = (7 - i) * 8 + x++;
        this.board[s] = k * side;
        if (k === KING) this.king[side > 0 ? 0 : 1] = s;
      }
    });
    this.turn = t === 'b' ? -1 : 1;
    this.castle = (c.includes('K') ? 1 : 0) | (c.includes('Q') ? 2 : 0) | (c.includes('k') ? 4 : 0) | (c.includes('q') ? 8 : 0);
    this.ep = e && e !== '-' ? e.charCodeAt(0) - 97 + (+e[1] - 1) * 8 : -1;
    this.keys.push(this.key());
  }
  private key() { return this.board.join('') + this.turn + this.castle + this.ep; }

  /** does `side` strike at square s */
  hits(s: number, side: number) {
    const B = this.board, x = s & 7, y = s >> 3;
    const at = (a: number, b: number) => (a >= 0 && a < 8 && b >= 0 && b < 8 ? B[b * 8 + a] : 0);
    if (at(x - 1, y - side) === PAWN * side || at(x + 1, y - side) === PAWN * side) return true;
    for (const [a, b] of HOP) if (at(x + a, y + b) === KNIGHT * side) return true;
    for (const [a, b] of ALL) if (at(x + a, y + b) === KING * side) return true;
    for (let i = 0; i < 8; i++) {
      const [a, b] = ALL[i];
      for (let u = x + a, v = y + b; u >= 0 && u < 8 && v >= 0 && v < 8; u += a, v += b) {
        const p = B[v * 8 + u];
        if (!p) continue;
        if (p === QUEEN * side || p === (i < 4 ? BISHOP : ROOK) * side) return true;
        break;
      }
    }
    return false;
  }
  get check() { return this.hits(this.king[this.turn > 0 ? 0 : 1], -this.turn); }

  private raw() {
    const B = this.board, t = this.turn, out: Move[] = [];
    for (let s = 0; s < 64; s++) {
      if (B[s] * t <= 0) continue;
      const k = B[s] * t, x = s & 7, y = s >> 3;
      if (k === PAWN) {
        const go = (to: number, took: number[]) => {
          if ((to >> 3) === (t > 0 ? 7 : 0)) for (const p of [QUEEN, KNIGHT, ROOK, BISHOP]) out.push({ s: [s, to], x: took, p });
          else out.push({ s: [s, to], x: took, p: 0 });
        };
        const f = s + 8 * t;
        if (!B[f]) { go(f, []); if (y === (t > 0 ? 1 : 6) && !B[f + 8 * t]) go(f + 8 * t, []); }
        for (const d of [-1, 1]) {
          if (x + d < 0 || x + d > 7) continue;
          const to = f + d;
          if (B[to] * t < 0) go(to, [to]);
          else if (to === this.ep) go(to, [s + d]);
        }
        continue;
      }
      const far = k === BISHOP || k === ROOK || k === QUEEN;
      for (const [a, b] of k === KNIGHT ? HOP : k === BISHOP ? DIAG : k === ROOK ? LINE : ALL) {
        for (let u = x + a, v = y + b; u >= 0 && u < 8 && v >= 0 && v < 8; u += a, v += b) {
          const to = v * 8 + u;
          if (B[to] * t > 0) break;
          out.push({ s: [s, to], x: B[to] ? [to] : [], p: 0 });
          if (B[to] || !far) break;
        }
      }
      if (k === KING) {
        const h = t > 0 ? 0 : 56, c = t > 0 ? this.castle : this.castle >> 2;
        if (s === h + 4 && c & 3 && !this.hits(s, -t)) {
          if (c & 1 && !B[h + 5] && !B[h + 6] && !this.hits(h + 5, -t)) out.push({ s: [s, h + 6], x: [], p: 0 });
          if (c & 2 && !B[h + 3] && !B[h + 2] && !B[h + 1] && !this.hits(h + 3, -t)) out.push({ s: [s, h + 2], x: [], p: 0 });
        }
      }
    }
    return out;
  }
  moves() {
    const t = this.turn;
    return this.raw().filter((m) => {
      this.put(m);
      const ok = !this.hits(this.king[t > 0 ? 0 : 1], -t);
      this.undo();
      return ok;
    });
  }
  /** where the rook goes when the king castles */
  rook(m: Move): [number, number] | null {
    const [a, b] = m.s;
    return Math.abs(this.board[a]) === KING && Math.abs(a - b) === 2 ? (b > a ? [b + 1, b - 1] : [b - 2, b + 1]) : null;
  }
  private put(m: Move) {
    const B = this.board, [a, b] = m.s, p = B[a], t = this.turn, took = m.x.length ? B[m.x[0]] : 0, r = this.rook(m);
    this.log.push({ m, took, castle: this.castle, ep: this.ep, half: this.half, moved: p });
    if (m.x.length) B[m.x[0]] = 0;
    B[a] = 0;
    B[b] = m.p ? m.p * t : p;
    if (r) { B[r[1]] = B[r[0]]; B[r[0]] = 0; }
    if (Math.abs(p) === KING) { this.king[t > 0 ? 0 : 1] = b; this.castle &= t > 0 ? 12 : 3; }
    for (const s of [a, b]) this.castle &= s === 0 ? ~2 : s === 7 ? ~1 : s === 56 ? ~8 : s === 63 ? ~4 : ~0;
    this.ep = Math.abs(p) === PAWN && Math.abs(a - b) === 16 ? (a + b) / 2 : -1;
    this.half = Math.abs(p) === PAWN || took ? 0 : this.half + 1;
    this.turn = -t as 1 | -1;
  }
  private undo() {
    const w = this.log.pop()!, B = this.board, [a, b] = w.m.s;
    this.turn = -this.turn as 1 | -1;
    B[b] = 0;
    B[a] = w.moved;
    if (w.m.x.length) B[w.m.x[0]] = w.took;
    const r = this.rook(w.m);
    if (r) { B[r[0]] = B[r[1]]; B[r[1]] = 0; }
    if (Math.abs(w.moved) === KING) this.king[w.moved > 0 ? 0 : 1] = a;
    this.castle = w.castle; this.ep = w.ep; this.half = w.half;
  }
  play(m: Move) { this.put(m); this.keys.push(this.key()); }
  back() { this.undo(); this.keys.pop(); }

  over(): End | null {
    if (!this.moves().length) return this.check ? 'win' : 'draw';
    if (this.half >= 100) return 'draw';
    const k = this.keys[this.keys.length - 1];
    if (this.half > 7 && this.keys.filter((q) => q === k).length > 2) return 'draw';
    let light = 0;
    for (const p of this.board) { const a = Math.abs(p); if (a === PAWN || a === ROOK || a === QUEEN) return null; if (a === KNIGHT || a === BISHOP) light++; }
    return light < 2 ? 'draw' : null;
  }
  value() {
    let v = 0, men = 0;
    for (const p of this.board) men += Math.abs(p) > PAWN && Math.abs(p) < KING ? 1 : 0;
    for (let s = 0; s < 64; s++) {
      const p = this.board[s];
      if (!p) continue;
      const k = Math.abs(p), i = p > 0 ? (7 - (s >> 3)) * 8 + (s & 7) : s, x = s & 7, y = s >> 3;
      const q = k === KING && men < 6 ? 30 - 10 * (Math.abs(x - 3.5) + Math.abs(y - 3.5)) : SQ[k][i];
      v += (WORTH[k] + q) * Math.sign(p);
    }
    return v * this.turn;
  }
  loud(m: Move) { return m.x.length > 0 || m.p === QUEEN; }
  rank(m: Move) { return (m.x.length ? 10 * WORTH[Math.abs(this.board[m.x[0]])] - WORTH[Math.abs(this.board[m.s[0]])] / 10 + 1000 : 0) + m.p * 100; }
}
