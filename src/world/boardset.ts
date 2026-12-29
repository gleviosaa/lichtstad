import { Geo } from './geo';
import { DAM } from '../core/dam';
import { BISHOP, KING, KNIGHT, PAWN, QUEEN, ROOK } from '../core/chess';

/** size of one square: chess, draughts */
export const CELL = { chess: 0.054, dam: 0.0455 };
export const TOP = 0.75, STOOL = 0.47, REACH = 0.74;
const LIGHT = 0xe9cf9f, DARK = 0x7a4a2a, IVORY = 0xf0dfba, EBONY = 0x2a1a13;

function inlay(g: Geo, n: number, c: number, y: number) {
  for (let i = 0; i < n * n; i++) {
    const x = i % n, z = Math.floor(i / n);
    // the near left corner is dark, seen from either side
    g.use('plaster', (x + z) % 2 === n % 2 ? LIGHT : DARK);
    g.box((x - (n - 1) / 2) * c, y, (z - (n - 1) / 2) * c, c, 0.0016, c);
  }
}
/** a table with a chess board let into it and two stools; `home`: in oak instead of concrete */
export function gameTable(g: Geo, home = false) {
  const so = g.solid;
  g.solid = false;
  g.sleek = true;
  if (home) {
    g.use('wood', 0x8a5b35);
    g.box(0, TOP - 0.032, 0, 0.8, 0.032, 0.74, { bevel: 0.01 });
    g.box(0, TOP - 0.1, 0, 0.66, 0.07, 0.6);
    for (const x of [-1, 1]) for (const z of [-1, 1]) g.strut([x * 0.33, 0, z * 0.3], [x * 0.3, TOP - 0.03, z * 0.27], 0.021, 12);
    for (const s of [-1, 1]) {
      g.use('wood', 0x8a5b35);
      g.cyl(0, STOOL - 0.055, s * REACH, 0.165, 0.17, 0.02, 32);
      for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; g.strut([Math.sin(a) * 0.17, 0, s * REACH + Math.cos(a) * 0.17], [Math.sin(a) * 0.11, STOOL - 0.05, s * REACH + Math.cos(a) * 0.11], 0.012, 10); }
      g.use('leather', 0x37565c);
      g.lathe([[0.0001, STOOL - 0.036], [0.168, STOOL - 0.036], [0.176, STOOL - 0.018], [0.16, STOOL - 0.002], [0.0001, STOOL]].map(([r, y]) => [r, y]) as [number, number][], 32);
    }
  } else {
    g.use('plaster', 0xa9a69d);
    g.box(0, TOP - 0.075, 0, 0.86, 0.075, 0.8, { bevel: 0.012 });
    g.use('concrete', 0xb9b5ab);
    g.box(0, 0, 0, 0.3, TOP - 0.07, 0.3, { bevel: 0.02 });
    g.box(0, -0.05, 0, 0.5, 0.09, 0.5, { bevel: 0.015 });
    for (const s of [-1, 1]) g.with(0, 0, s * REACH, 0, () => { g.lathe([[0.0001, STOOL], [0.17, STOOL], [0.19, STOOL - 0.018], [0.19, STOOL - 0.07], [0.12, STOOL - 0.13], [0.115, 0.06], [0.16, 0.0], [0.16, -0.05]].reverse() as [number, number][], 32); });
  }
  g.use('plaster', 0x4a2c1a);
  g.box(0, TOP - 0.001, 0, CELL.chess * 8 + 0.03, 0.0016, CELL.chess * 8 + 0.03);
  inlay(g, 8, CELL.chess, TOP);
  g.sleek = false;
  g.solid = so;
}
/** the board of the Dutch game, laid on the table */
export function damBoard(g: Geo) {
  g.solid = false;
  g.sleek = true;
  g.use('plaster', 0x4a2c1a);
  g.box(0, 0, 0, CELL.dam * 10 + 0.036, 0.012, CELL.dam * 10 + 0.036, { bevel: 0.003 });
  inlay(g, 10, CELL.dam, 0.0115);
}

type Prof = [number, number][];
const foot = (r: number): Prof => [[0.0001, 0], [r, 0], [r, 0.004], [r * 0.93, 0.0065], [r * 0.93, 0.009], [r * 0.72, 0.012]];
/** one piece, standing at the origin and looking along -z */
export function piece(g: Geo, game: 'chess' | 'dam', p: number) {
  const k = Math.abs(p);
  g.solid = false;
  g.sleek = true;
  g.use(game === 'dam' ? 'plaster' : 'wood', p > 0 ? IVORY : EBONY);
  if (game === 'dam') {
    const disc = (y: number) => { const r = 0.0182; g.with(0, y, 0, 0, () => g.lathe([[0.0001, 0], [r, 0], [r + 0.0008, 0.002], [r, 0.0045], [r + 0.0008, 0.007], [r - 0.0015, 0.009], [r * 0.78, 0.009], [r * 0.74, 0.0078], [r * 0.5, 0.0078], [r * 0.46, 0.009], [0.0001, 0.009]], 30)); };
    disc(0);
    if (k === DAM) disc(0.0092);
    return;
  }
  const turn = (p: Prof) => g.lathe(p, 28);
  if (k === PAWN) turn([...foot(0.0165), [0.007, 0.02], [0.0062, 0.03], [0.0105, 0.0325], [0.0105, 0.0345], [0.006, 0.036], [0.0092, 0.041], [0.0098, 0.0455], [0.0078, 0.0505], [0.004, 0.0535], [0.0001, 0.0542]]);
  else if (k === ROOK) {
    turn([...foot(0.019), [0.0115, 0.02], [0.0105, 0.042], [0.0145, 0.046], [0.0145, 0.06], [0.0105, 0.06], [0.0105, 0.055], [0.0001, 0.055]]);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.2832; g.with(Math.sin(a) * 0.0125, 0.0595, Math.cos(a) * 0.0125, a, () => g.box(0, 0, 0, 0.0075, 0.0055, 0.0042)); }
  } else if (k === BISHOP) {
    turn([...foot(0.0185), [0.0085, 0.022], [0.0068, 0.044], [0.0125, 0.047], [0.0125, 0.0495], [0.007, 0.0515], [0.0104, 0.059], [0.0092, 0.067], [0.0045, 0.0745], [0.0022, 0.0765], [0.0036, 0.0795], [0.0022, 0.0825], [0.0001, 0.083]]);
  } else if (k === QUEEN) {
    turn([...foot(0.0205), [0.0098, 0.025], [0.0075, 0.056], [0.0142, 0.0595], [0.0142, 0.062], [0.0085, 0.0645], [0.0145, 0.082], [0.0125, 0.082], [0.0095, 0.078], [0.0055, 0.0835], [0.0001, 0.084]]);
    g.sphere(0, 0.0865, 0, 0.0034, 12);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832; g.sphere(Math.sin(a) * 0.0136, 0.0828, Math.cos(a) * 0.0136, 0.0019, 8); }
  } else if (k === KING) {
    turn([...foot(0.0212), [0.0102, 0.026], [0.008, 0.061], [0.0148, 0.0645], [0.0148, 0.067], [0.009, 0.0695], [0.0138, 0.086], [0.0118, 0.09], [0.0045, 0.0925], [0.0001, 0.093]]);
    g.box(0, 0.092, 0, 0.0034, 0.0135, 0.0034);
    g.box(0, 0.098, 0, 0.0102, 0.0034, 0.0034);
  } else if (k === KNIGHT) {
    turn([...foot(0.019), [0.0125, 0.0165], [0.0001, 0.0175]]);
    // the head of a horse, narrower towards the nose
    const out: Prof = [[-0.0125, 0.0155], [-0.0138, 0.027], [-0.0115, 0.041], [-0.0055, 0.0525], [-0.001, 0.0565], [0.001, 0.0632], [0.0042, 0.0575], [0.0105, 0.0525], [0.0178, 0.0445], [0.0192, 0.0395], [0.0165, 0.0365], [0.0118, 0.0385], [0.0068, 0.0375], [0.0055, 0.0345], [0.0112, 0.0262], [0.0128, 0.0155]];
    g.with(0, 0, 0, Math.PI / 2, () => { g.extrude(out, 0.0118); g.extrude(out.map(([x, y]) => [x * 0.9 - 0.0004, 0.0165 + (y - 0.0155) * 0.945]), 0.0152); for (const s of [-1, 1]) g.sphere(0.0068, 0.0478, s * 0.0062, 0.0017, 8); });
  }
}
