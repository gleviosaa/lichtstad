// Counts positions against the published numbers for both games, and lets the computer play itself.
import { Thinker, type BoardGame } from '../src/core/boardgame';
import { Chess } from '../src/core/chess';
import { Dam } from '../src/core/dam';
const count = (g: BoardGame, d: number): number => { const L = g.moves(); if (d === 1) return L.length; let n = 0; for (const m of L) { g.play(m); n += count(g, d - 1); g.back(); } return n; };
const same = (g: BoardGame, want: number[], name: string) => want.forEach((w, i) => { const n = count(g, i + 1); if (n !== w) throw Error(`${name}: ${n} positions at depth ${i + 1}, expected ${w}`); });
same(new Chess(), [20, 400, 8902, 197281], 'chess');
same(new Chess('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -'), [48, 2039, 97862], 'chess, castling');
same(new Chess('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -'), [14, 191, 2812, 43238], 'chess, en passant');
same(new Chess('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq -'), [6, 264, 9467], 'chess, promotion');
same(new Dam(), [9, 81, 658, 4265, 27117, 167140], 'draughts');
const mate = new Chess('7k/5ppp/8/8/8/8/8/R6K w - -'), t = new Thinker(mate, 3, 0); let m = null; while (!(m = t.step(20))); if (m.s.join() !== '0,56') throw Error('missed a mate in one');
for (const [name, make] of [['chess', () => new Chess()], ['draughts', () => new Dam()]] as const) {
  const score = [0, 0, 0]; let slow = 0;
  for (let k = 0; k < 4; k++) {
    const g = make(); let n = 0, o = g.over();
    // the deeper side should not lose
    for (; !o && n < 220; n++) { const deep = (g.turn > 0) === (k % 2 === 0), q = new Thinker(g, deep ? 3 : 1, deep ? 8 : 60); let r = null; for (;;) { const t0 = performance.now(); r = q.step(7); slow = Math.max(slow, performance.now() - t0); if (r) break; } g.play(r); o = g.over(); }
    if (o === 'win') score[(-g.turn > 0) === (k % 2 === 0) ? 0 : 1]++; else score[2]++;
  }
  console.log(`${name}: deeper player ${score[0]} won, ${score[1]} lost, ${score[2]} drawn; longest step ${slow.toFixed(0)} ms`);
  if (score[1] > 1) throw Error(name + ': the deeper player loses too often');
}
console.log('Board games passed.');
