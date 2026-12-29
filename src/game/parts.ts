import type { Geo } from '../world/geo';

/** A church bell hanging from its origin: crown, shoulder, waist and sound bow, with raised lines like the founders cast them. `r` is the radius at the lip, twice that its height. */
export function castBell(g: Geo, r: number, c: number) {
  const us = g.uvScale; g.uvScale = 0.22; g.use('brass', c); const P: [number, number][] = [[0.985, -2.0], [1.0, -1.965], [0.985, -1.90], [0.93, -1.80], [0.86, -1.68], [0.795, -1.55], [0.735, -1.40], [0.69, -1.22], [0.655, -1.0], [0.63, -0.78], [0.61, -0.58], [0.59, -0.44], [0.55, -0.34], [0.46, -0.265], [0.30, -0.225], [0.12, -0.205], [0.02, -0.20]];
  g.lathe(P.map(([a, b]) => [a * r, b * r]), 48); g.lathe(P.slice(0, 13).map(([a, b]) => [Math.max(0.01, a - (b < -1.8 ? 0.03 : 0.10)) * r, b * r] as [number, number]), 40, 0, Math.PI * 2, { inside: true });
  for (const [a, b, w] of [[0.642, -0.70, 0.022], [0.650, -0.77, 0.014], [0.617, -0.50, 0.018], [0.835, -1.60, 0.022], [0.875, -1.67, 0.014]]) g.lathe([[(a - 0.01) * r, (b - w) * r], [(a + w * 0.9) * r, (b - w * 0.5) * r], [(a + w * 0.9) * r, (b + w * 0.5) * r], [(a - 0.02) * r, (b + w) * r]], 44);
  /* the crown it hangs by */ for (let i = 0; i < 4; i++) { const t = (i / 4) * Math.PI * 2 + 0.785, k = r * 0.2; g.strut([Math.cos(t) * k, -0.215 * r, Math.sin(t) * k], [Math.cos(t) * k * 0.45, 0.02 * r, Math.sin(t) * k * 0.45], r * 0.05, 8); } g.cyl(0, -0.02 * r, 0, r * 0.13, r * 0.11, r * 0.07, 14); g.uvScale = us;
}
