import { Geo } from '../world/geo';

const GREEN = 0x23392f, BRASS = 0xcf9c48, TAU = Math.PI * 2;
/** six flat faces between two heights */
const hex = (g: Geo, r0: number, y0: number, r1: number, y1: number, inn = false) => { for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, b = ((i + 1) / 6) * TAU, P = (r: number, y: number, t: number): [number, number, number] => [Math.cos(t) * r, y, Math.sin(t) * r]; const q = [P(r0, y0, b), P(r0, y0, a), P(r1, y1, a), P(r1, y1, b)] as const; inn ? g.quad(q[1], q[0], q[3], q[2]) : g.quad(q[0], q[1], q[2], q[3]); } };
const ring = (g: Geo, y: number, r: number, h: number, seg = 24) => g.lathe([[r * 0.78, y - h / 2], [r * 0.96, y - h * 0.3], [r, y], [r * 0.96, y + h * 0.3], [r * 0.78, y + h / 2]], seg);
/** An old gas lantern of cast iron, painted the green of the city, on a stone foot. The light sits 1.88 m above the ground. */
export function lampPost(g: Geo) {
  const so = g.solid, sh = g.shadow; g.use('ashlar', 0xb9b2a2); g.lathe([[0.29, 0], [0.29, 0.10], [0.265, 0.125], [0.0005, 0.125]], 20, 0, TAU, { hard: true }); g.shadow = false; g.boxCol(0, 0.12, 0, 0.12, 1.5, 0.12); g.shadow = sh; g.solid = false; const us = g.uvScale; g.uvScale = 0.3;
  g.use('metal', GREEN); g.lathe([[0.17, 0.125], [0.17, 0.15], [0.15, 0.175], [0.125, 0.19], [0.12, 0.27], [0.135, 0.29], [0.13, 0.31], [0.085, 0.36], [0.066, 0.44], [0.06, 0.5]], 24);
  /* fluted shaft */ for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; g.strut([Math.cos(a) * 0.041, 0.5, Math.sin(a) * 0.041], [Math.cos(a) * 0.031, 1.36, Math.sin(a) * 0.031], 0.0125, 6); } g.cyl(0, 0.48, 0, 0.044, 0.034, 0.9, 14);
  g.shadow = false; ring(g, 0.5, 0.074, 0.05); ring(g, 1.36, 0.06, 0.045); g.lathe([[0.034, 1.36], [0.036, 1.44], [0.055, 1.50], [0.078, 1.56], [0.05, 1.585], [0.095, 1.62], [0.118, 1.645]], 20);
  /* the bar the lamplighter leans the ladder on */ g.strut([-0.24, 1.425, 0], [0.24, 1.425, 0], 0.013, 10); g.use('brass', BRASS); for (const s of [-1, 1]) g.sphere(s * 0.25, 1.425, 0, 0.022, 12); ring(g, 0.94, 0.047, 0.022); ring(g, 0.325, 0.122, 0.02);
  /* the head: narrow below, wide above */ g.use('metal', GREEN); g.shadow = sh; hex(g, 0.118, 1.645, 0.145, 1.655); hex(g, 0.145, 1.655, 0.145, 1.682); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, c = Math.cos(a), s = Math.sin(a); g.strut([c * 0.142, 1.67, s * 0.142], [c * 0.212, 2.09, s * 0.212], 0.0105, 6); } g.shadow = false;
  hex(g, 0.205, 2.075, 0.232, 2.085); hex(g, 0.232, 2.085, 0.232, 2.112); hex(g, 0.232, 2.112, 0.13, 2.215); g.shadow = sh; hex(g, 0.13, 2.215, 0.095, 2.235); hex(g, 0.095, 2.235, 0.095, 2.285); hex(g, 0.118, 2.285, 0.118, 2.297); hex(g, 0.118, 2.297, 0.03, 2.36); hex(g, 0.095, 2.285, 0.118, 2.285); g.shadow = false; hex(g, 0.0005, 2.062, 0.205, 2.075);
  g.use('brass', BRASS); g.lathe([[0.03, 2.355], [0.018, 2.375], [0.032, 2.40], [0.034, 2.415], [0.02, 2.44], [0.006, 2.475], [0.0005, 2.49]], 16); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.sphere(Math.cos(a) * 0.232, 2.12, Math.sin(a) * 0.232, 0.013, 8); }
  g.uvScale = us; g.solid = so; g.shadow = sh;
}
/** what is behind the glass: burning, or cold and milky */
export function lampGlass(g: Geo, lit: boolean) {
  g.uvScale = 0.08; const N = lit ? 16 : 1; for (let i = 0; i < N; i++) { const u = i / N, w = (i + 1) / N, R = (k: number) => 0.134 + 0.069 * k, Y = (k: number) => 1.684 + 0.388 * k, m = Math.abs((u + w) / 2 - 0.45); g.use('plaster', lit ? 0xffb861 : 0x7d837b, lit ? 7.5 * Math.exp(-m * m * 7) + 1.2 : 0); hex(g, R(u), Y(u), R(w), Y(w)); } g.use('plaster', lit ? 0xffcf8a : 0x565b55, lit ? 9 : 0); hex(g, 0.0005, 1.6835, 0.134, 1.684, true); 
}
