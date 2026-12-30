// Eindhoven station (Koen van der Gaast, 1956): a glass front in a cream frame under a thin roof with a folded underside,
// an openwork wall at the east end and a slim tower beside it. Origin on the south wall, z towards the square. From photographs.
import { Geo } from './geo';

type LampFn = (x: number, y: number, z: number, col: number, r: number, i: number) => void;
export const STN = { x: 449, z: -61.15, yaw: 0.1045 };
const noCol = (g: Geo, f: () => void) => { const s = g.solid; g.solid = false; f(); g.solid = s; };
const CREAM = 0xdfd6bd, W = 24.3, Y0 = 4.15, Y1 = 11.35, X1 = 14.4, ZG = 0.95;

export function station(g: Geo, lamp: LampFn) {
  // frame, canopy and roof
  g.sleek = true; g.use('plaster', CREAM);
  g.box(0, 3.72, 2.35, W * 2 + 0.9, 0.36, 5.0); g.box(0, Y1, 0.85, W * 2 + 0.9, 0.42, 1.9);
  for (const s of [-1, 1]) g.box(s * (W + 0.2), 4.05, 0.85, 0.5, Y1 - 4.05, 1.9);
  g.box(0, 12.12, 0.9, W * 2 + 3.4, 0.26, 4.6);
  noCol(g, () => {
    g.use('plaster', 0x8f8468); const n = 92; for (let i = 0; i < n; i++) { const x = -W - 1.5 + ((i + 0.5) / n) * (W * 2 + 3); g.box(x, 11.8, 1.6, 0.2, 0.33, 3.1); }
    g.use('metal', 0xf1ecdc); g.box(0, 12.08, 3.22, W * 2 + 3.42, 0.34, 0.06); g.box(0, 3.76, 4.87, W * 2 + 0.92, 0.14, 0.06);
  });
  // the hall behind the glass, dim by day
  noCol(g, () => {
    const w = X1 + W - 0.05, cx = (X1 - W) / 2; g.use('plaster', 0x7d8a84); g.box(cx, 6.3, ZG - 0.02, w, 0.22, 0.05);
    g.use('plaster', 0xffe0a8, 4); for (let i = 0; i < 17; i++) g.box(-W + 1.6 + i * 2.25, 8.1, ZG, 0.5, 0.14, 0.04); // lamps of the hall showing through
    g.use('metal', 0x6e7977); g.quad([-W, Y0, ZG], [X1, Y0, ZG], [X1, Y1, ZG], [-W, Y1, ZG]);
    // glazing bars: every bay divided at its own height
    g.use('metal', 0xd5d3c6); const N = 22, b = (X1 + W) / N; const cut = [[1.7, 4.4], [2.6, 5.2], [1.7, 5.2], [2.6, 4.4]];
    for (let i = 0; i <= N; i++) g.box(-W + i * b, Y0, ZG + 0.05, i % 5 ? 0.07 : 0.13, Y1 - Y0, 0.14);
    for (let i = 0; i < N; i++) for (const h of [0.75, ...cut[(i * 7 + (i >> 2)) % 4]]) g.box(-W + (i + 0.5) * b, Y0 + h, ZG + 0.04, b, 0.06, 0.1);
    // the ring clock hanging behind the first bays
    g.with(-W + 3.4, 8.75, ZG + 0.16, 0, () => { g.use('plaster', 0xf5f4ee, 0.6); g.lathe([[0.92, 0], [1.22, 0], [1.22, 0.08], [0.92, 0.08]], 48, 0, Math.PI * 2, { hard: true }); g.use('metal', 0x1d2226); for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.strut([Math.cos(a) * 0.98, 0.1, Math.sin(a) * 0.98], [Math.cos(a) * 1.16, 0.1, Math.sin(a) * 1.16], 0.035, 4); } g.use('plaster', 0xf5f4ee, 0.6); g.strut([0, 0.12, 0], [0.42, 0.12, -0.38], 0.05, 4); g.strut([0, 0.14, 0], [-0.3, 0.14, -0.84], 0.035, 4); }, Math.PI / 2);
  });
  // openwork wall in the recess at the east end
  noCol(g, () => {
    g.use('plaster', 0x24211d); g.box((X1 + W) / 2, Y0, 0.14, W - X1, Y1 - Y0, 0.12); g.use('plaster', CREAM); g.box(X1, Y0, 0.5, 0.18, Y1 - Y0, 1.05);
    g.use('plaster', 0xb8ad90); const nx = 12, ny = 11, bw = (W - 0.2 - X1) / nx, bh = (Y1 - Y0) / ny;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = X1 + 0.1 + (i + 0.5) * bw, y = Y0 + j * bh; if ((i + j) % 2) g.box(x, y + bh * 0.42, 0.26, bw * 1.36, 0.11, 0.16); else g.box(x, y - bh * 0.12, 0.26, 0.12, bh * 1.24, 0.16); }
    g.use('brick', 0xd8b878); g.box(W - 0.08, Y0, 0.8, 0.1, Y1 - Y0, 1.7); g.use('metal', 0xb9bdbc); for (const h of [0.5, 0.95]) g.box((X1 + W) / 2, Y0 + h, 1.5, W - X1, 0.05, 0.05);
  });
  // under the canopy: columns, lamps, and yellow brick beside the doors
  g.sleek = false; g.use('brick', 0xcfa566); g.box(16.6, 0, 0.12, 15, 3.72, 0.3);
  for (let i = 0; i < 8; i++) { const x = -21.5 + i * 6.15; g.use('metal', 0x3c4144); g.cyl(x, 0, 4.2, 0.11, 0.11, 3.74, 12); noCol(g, () => { g.use('plaster', 0xfff0d0, 5); g.cyl(x + 1.6, 3.67, 2.6, 0.26, 0.26, 0.05, 16); }); if (i % 2) lamp(x, 2, 3, 0xffe2b0, 9, 0.9); }
  // letters stand on the roof on thin posts (their face is added by landmarks.ts)
  noCol(g, () => { g.use('metal', 0x6d7275); for (let i = 0; i < 12; i++) g.box(-4.6 + i * 1.25, 12.38, 2.42, 0.05, 1.15, 0.05); g.box(2.3, 12.6, 2.4, 14.6, 0.05, 0.05); });
  // the tower: two brick cheeks, a dark slot with ribs between them, and an open top
  const tx = -W - 4.2, tz = -2.2, TH = 21.6;
  g.use('brick', 0xdcc99a); g.box(tx - 1.12, 0, tz, 0.62, TH, 3.0); g.box(tx + 1.12, 0, tz, 0.62, TH, 3.0); g.use('metal', 0x2a2d2e); g.box(tx, 0, tz, 1.62, 15.8, 2.3);
  noCol(g, () => {
    g.sleek = true; g.use('plaster', CREAM); for (const s of [-1, 1]) { for (const k of [-1, 1]) g.box(tx + s * 1.12, 0, tz + k * 1.52, 0.7, TH, 0.08); }
    for (const k of [-1, 1]) { g.use('plaster', 0x8b8674); for (const x of [-0.4, 0, 0.4]) g.box(tx + x, 0, tz + k * 1.2, 0.09, 15.8, 0.12); g.use('plaster', CREAM); g.box(tx, 15.8, tz + k * 1.2, 1.64, 1.0, 0.5); g.use('metal', 0x33383a); for (const x of [-0.45, 0, 0.45]) g.box(tx + x, 16.1, tz + k * 1.47, 0.26, 0.36, 0.04); g.use('plaster', CREAM); for (const x of [-0.28, 0.28]) g.box(tx + x, 16.8, tz + k * 1.1, 0.1, TH - 16.8, 0.1); }
    g.use('plaster', CREAM); g.box(tx, TH - 0.25, tz, 2.9, 0.25, 3.0); g.use('metal', 0x59605f); // small square openings, two by two up the cheeks
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) for (const k of [-0.42, 0.42]) g.box(tx + s * 1.435, 2.4 + i * 2.1 + (k > 0 ? 0.6 : 0), tz + k, 0.02, 0.3, 0.3);
    g.use('metal', 0xd9dbda); g.cyl(tx, 16.8, tz, 0.1, 0.04, 13, 8); g.use('plaster', 0xff5a3a, 6); g.sphere(tx, 29.9, tz, 0.1, 8); g.sleek = false;
  });
  lamp(tx, 2, tz + 3, 0xffe2b0, 10, 0.9);
}
