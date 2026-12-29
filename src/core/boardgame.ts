/** A move: the squares it goes over from start to end, what it takes, and what a pawn turns into (0: nothing). */
export interface Move { s: number[]; x: number[]; p: number }
export type End = 'win' | 'draw';

/** A game on a board for two. Side 1 starts, side -1 answers; a piece is a number whose sign is its side. */
export interface BoardGame {
  readonly size: number; board: Int8Array; turn: 1 | -1;
  moves(): Move[];
  play(m: Move): void;
  back(): void;
  /** 'win': the side that just moved has won */ over(): End | null;
  /** how good it is for the side to move */ value(): number;
  /** worth looking further than the planned depth */ loud(m: Move): boolean;
  /** good moves first */ rank(m: Move): number;
}

const BIG = 1e6;
/** Looks for a move a little at a time, so that the picture does not stop. Call step() every frame until it gives one. */
export class Thinker {
  private list: { m: Move; v: number }[]; private i = 0; private d = 1; private best = -BIG * 2; private pick: Move; private spent = 0; private nodes = 0;
  constructor(private g: BoardGame, private depth: number, /** how far the choice may be from the best */ private loose: number, private most = 1400, private rnd = Math.random) {
    this.list = g.moves().map((m) => ({ m, v: g.rank(m) })).sort((a, b) => b.v - a.v);
    this.pick = this.list[0]?.m;
  }
  step(ms = 7): Move | null {
    const t0 = performance.now();
    if (this.list.length < 2) return this.pick;
    while (performance.now() - t0 < ms) {
      if (this.i >= this.list.length) {
        this.list.sort((a, b) => b.v - a.v);
        this.pick = this.list[0].m;
        if (this.d >= this.depth || this.spent + performance.now() - t0 > this.most || Math.abs(this.list[0].v) > BIG / 2) return this.choose();
        this.d++;
        this.i = 0;
        this.best = -BIG * 2;
      }
      const e = this.list[this.i++], g = this.g;
      g.play(e.m);
      // a window around the best keeps true values for everything that could still be chosen
      e.v = -this.look(this.d - 1, -BIG * 2, -(this.best - this.loose - 1), 1);
      g.back();
      if (e.v > this.best) this.best = e.v;
    }
    this.spent += performance.now() - t0;
    return null;
  }
  private choose() {
    const near = this.list.filter((e) => e.v >= this.list[0].v - this.loose);
    return near[Math.floor(this.rnd() * near.length)].m;
  }
  private look(d: number, a: number, b: number, ply: number): number {
    const g = this.g, o = g.over();
    this.nodes++;
    if (o === 'win') return -BIG + ply;
    if (o) return 0;
    let v = -BIG * 2;
    if (d <= 0) {
      v = g.value();
      if (v >= b || ply > 14) return v;
      if (v > a) a = v;
    }
    const L = g.moves();
    const M = d > 0 ? L : L.filter((m) => g.loud(m));
    if (!M.length) return v;
    M.sort((p, q) => g.rank(q) - g.rank(p));
    for (const m of M) {
      g.play(m);
      const w = -this.look(d - 1, -b, -a, ply + 1);
      g.back();
      if (w > v) v = w;
      if (v > a) a = v;
      if (a >= b) break;
    }
    return v;
  }
}
