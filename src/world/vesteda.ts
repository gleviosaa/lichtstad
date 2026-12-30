import { Geo } from './geo';

/** The Vesteda tower: at both rounded ends every floor stands out as a curved slab with a balcony of glass on it. */
const AT = { x: 620, z: 449, foot: 0.46, floor: 2.85, from: 4, to: 31 };
const ENDS: [number, number][][] = [
  [[8.19, 15.08], [9.11, 15.77], [10.15, 16.56], [11.24, 17.31], [12.05, 17.53], [12.72, 17.51], [13.31, 17.34], [13.81, 17.05], [14.22, 16.65], [14.55, 16.16], [14.76, 15.55], [14.8, 14.8], [14.46, 13.73], [13.98, 12.59], [13.55, 11.57]],
  [[-7.36, -15.44], [-8.17, -16.04], [-9.07, -16.7], [-10.08, -17.46], [-11.1, -18.11], [-11.86, -18.27], [-12.52, -18.22], [-13.09, -18.02], [-13.58, -17.69], [-13.98, -17.26], [-14.28, -16.71], [-14.43, -16.03], [-14.05, -15.05], [-13.62, -14.0], [-13.22, -12.9]],
];
export function vestedaTower() {
  const g = new Geo(); g.sleek = true; g.solid = false; type P = [number, number];
  for (const E of ENDS) {
    const n = E.length, s = Math.sign(E.reduce((a, p, i) => (i ? a + E[i - 1][0] * p[1] - p[0] * E[i - 1][1] : a), 0)) || 1;
    // the slab stands out most in the middle of the curve and runs flush into the long sides
    const line = (out: number): P[] => E.map((p, i) => { const a = E[Math.max(0, i - 1)], b = E[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, k = out * Math.sin((Math.PI * i) / (n - 1)) ** 0.6; return [p[0] + (s * dz * k) / l, p[1] - (s * dx * k) / l]; });
    const A = line(-0.25), B = line(0.95), R = line(0.86);
    const flat = (y: number, up: boolean) => { for (let i = 0; i < n - 1; i++) { const q = [A[i], B[i], B[i + 1], A[i + 1]].map(([x, z]) => [AT.x + x, y, AT.z + z] as [number, number, number]); if ((s > 0) === up) q.reverse(); g.quad(q[0], q[1], q[2], q[3]); } };
    const edge = (L: P[], y0: number, y1: number) => { for (let i = 0; i < n - 1; i++) { const a = L[i], b = L[i + 1], q = [[AT.x + a[0], y0, AT.z + a[1]], [AT.x + b[0], y0, AT.z + b[1]], [AT.x + b[0], y1, AT.z + b[1]], [AT.x + a[0], y1, AT.z + a[1]]] as [number, number, number][]; if (s > 0) q.reverse(); g.quad(q[0], q[1], q[2], q[3]); } };
    for (let f = AT.from; f <= AT.to; f++) { const y = AT.foot + f * AT.floor; g.use('concrete', 0xc9bfae); flat(y + 0.1, true); flat(y - 0.24, false); edge(B, y - 0.24, y + 0.1); if (f < AT.to) { g.use('metal', 0x8f979b); edge(R, y + 1.06, y + 1.11); g.use('plaster', 0x9fb0b4); edge(R, y + 0.16, y + 1.0); } }
  }
  const o = g.build(); o.name = 'vesteda'; return o;
}
