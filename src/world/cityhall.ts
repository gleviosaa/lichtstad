import * as THREE from 'three';
import { Geo } from './geo';
import { ID, type Heightfield } from './heightfield';
import { lettering } from './landmarks';

/** The front of the city hall: a low stone ground floor, above it a stone storey that stands out, with a few long windows, a bronze
 * relief and a strip of glass under the roof band. x runs along the front, z away from it; heights are read off photographs. */
const A = { x: 504.6, z: 703.0 }, YAW = Math.atan2(-0.607, -0.795), LONG = 49.5, OUT = 0.9, STONE = 0x857d71, SLOTS: [number, number][] = [[0.3, 9], [11.7, 21], [21.4, 24.9], [42.6, 49.3]];
export function cityHall(hf: Heightfield) {
  const g = new Geo(); g.sleek = true; const at = (u: number, d: number) => ({ x: A.x - 0.795 * u - 0.607 * d, z: A.z + 0.607 * u - 0.795 * d });
  let y = 1e9; for (let u = 2; u < LONG; u += 4) { const p = at(u, 3); y = Math.min(y, hf.at(p.x, p.z)); } y -= 0.1;
  const slab = (a: number, b: number, y0: number, y1: number, z0: number, z1: number) => g.box((a + b) / 2, y0, (z0 + z1) / 2, b - a, y1 - y0, z1 - z0);
  /** a long window: dark room, bars, glass */
  const win = (a: number, b: number, y0: number, y1: number, step: number, bar: number, room: number) => {
    const s = g.solid; g.solid = false; g.use('plaster', room); g.quad([a, y0, 0.3], [b, y0, 0.3], [b, y1, 0.3], [a, y1, 0.3]); g.use('metal', bar); const n = Math.max(1, Math.round((b - a) / step)); for (let i = 0; i <= n; i++) g.box(a + ((b - a) * i) / n, y0, 0.52, 0.07, y1 - y0, 0.08); for (const h of [y0, y1 - 0.07]) g.box((a + b) / 2, h, 0.52, b - a, 0.07, 0.08);
    g.use('metal', 0xffffff); g.quad([a, y0, 0.5], [b, y0, 0.5], [b, y1, 0.5], [a, y1, 0.5], true, false); g.solid = s; };
  g.with(A.x, y, A.z, YAW, () => {
    g.use('plaster', 0xa39b8c); slab(0.6, 12, 0, 3.4, -0.1, 0.22); slab(21, LONG - 0.4, 0, 0.9, -0.1, 0.22); slab(21, 32.2, 0.9, 3.4, -0.1, 0.22); slab(40, LONG - 0.4, 0.9, 3.4, -0.1, 0.22); slab(32.2, 40, 2.5, 3.4, -0.1, 0.22);
    win(32.2, 40, 0.9, 2.5, 3.3, 0x15181a, 0x17191a); win(12, 21, 0, 3.4, 1.27, 0x1d2022, 0x24221e);
    g.use('plaster', STONE); slab(-0.4, LONG + 0.3, 3.4, 4.9, -0.1, OUT); slab(-0.4, LONG + 0.3, 6.25, 9.0, -0.1, OUT); let x = -0.4; for (const [a, b] of [...SLOTS, [LONG + 0.3, 0]]) { if (a - x > 0.05) slab(x, a, 4.9, 6.25, -0.1, OUT); x = b; } for (const [a, b] of SLOTS) win(a, b, 4.9, 6.25, 1.9, 0x24282a, 0x1b2022);
    win(-0.3, LONG + 0.2, 9.0, 10.3, 1.32, 0xc3c8c8, 0x5e6c74); g.use('plaster', STONE); slab(-0.5, LONG + 0.4, 10.3, 13.75, -0.1, OUT + 0.15);
    // the relief, part by part from a photograph: a flying figure with a flat head, two round forms and two thin spires on its back, a round shield, a long tail
    g.solid = false; g.with(0, -1.1, OUT + 0.32, 0, () => { g.use('metal', 0x352e28); const V = (a: number, b: number, c = 0) => new THREE.Vector3(a, b, c), B = (p: number, q: number, r: number, z = 0, squash = 1) => g.sphere(p, q, z, r, 16, { squash, solid: false }), T = (r: (t: number) => number, ...q: THREE.Vector3[]) => g.tube(q, r, 10, { solid: false }), swell = (a: number, m: number, b: number) => (t: number) => (t < 0.5 ? a + (m - a) * Math.sin(t * Math.PI) : b + (m - b) * Math.sin(t * Math.PI));
      T(swell(0.03, 0.3, 0.12), V(24.25, 6.9, 0.1), V(24.7, 6.75, 0.12), V(25.15, 6.5, 0.1), V(25.6, 6.3)); T(swell(0.05, 0.14, 0.05), V(24.3, 6.8, 0.25), V(24.8, 6.6, 0.3), V(25.3, 6.4, 0.2)); // the head, a tilted leaf
      T(swell(0.16, 0.42, 0.2), V(25.2, 6.42), V(26.1, 6.12, 0.08), V(27.2, 5.88, 0.1), V(28.2, 5.72, 0.06), V(29.1, 5.72)); T(swell(0.08, 0.2, 0.05), V(25.7, 6.05, 0.22), V(27, 5.65, 0.26), V(28.6, 5.35, 0.18), V(29, 5.1, 0.05)); for (const [a, b, r] of [[25.9, 6.35, 0.3], [27, 5.62, 0.33], [28.55, 5.5, 0.38], [28.9, 5.95, 0.3]] as const) B(a, b, r, 0.08); // the body
      B(27.4, 7.42, 0.43, 0.06); B(28.12, 7.28, 0.42, 0.1); T(swell(0.12, 0.2, 0.2), V(27.42, 7.1), V(27.3, 6.6), V(27.35, 6.0)); T(swell(0.24, 0.36, 0.22), V(28.2, 7.05, 0.05), V(28.55, 6.55, 0.1), V(28.8, 5.95)); // the round forms and what holds them
      T(swell(0.02, 0.1, 0.015), V(27.5, 7.7), V(27.52, 8.25), V(27.54, 8.8)); T(swell(0.02, 0.05, 0.01), V(27.42, 7.05, 0.2), V(27.4, 6.8, 0.22), V(27.38, 6.55, 0.2)); T(swell(0.04, 0.17, 0.012), V(29.36, 7.2), V(29.38, 8.3), V(29.42, 9.6)); B(29.34, 6.98, 0.34, 0.06);
      T(swell(0.14, 0.28, 0.16), V(28.9, 6.05), V(29.5, 6.3, 0.12), V(30.2, 6.35, 0.1), V(30.9, 6.6, 0.05)); T(swell(0.1, 0.2, 0.12), V(29.35, 6.65), V(29.9, 6.5, 0.2), V(30.5, 6.45, 0.18)); B(30.35, 6.45, 0.3, 0.1); T(swell(0.12, 0.27, 0.1), V(30.8, 6.5, 0.12), V(31.35, 6.55, 0.2), V(31.75, 6.95, 0.2), V(32.1, 7.25, 0.16)); B(31.55, 7.0, 0.3, 0.22); B(31.95, 7.25, 0.2, 0.22); // the arms, up to the shield
      g.with(31.2, 7.6, -0.02, 0, () => g.cyl(0, -0.07, 0, 0.94, 0.94, 0.15, 36), Math.PI / 2); g.with(31.2, 7.6, 0.06, 0, () => g.cyl(0, -0.05, 0, 0.8, 0.86, 0.1, 36), Math.PI / 2);
      T(swell(0.08, 0.27, 0.015), V(29.7, 5.98), V(31, 5.98, 0.06), V(32.6, 6.05, 0.05), V(34.9, 6.25)); }, 0, 0, 1.176); // the tail
  });
  // brick bands across the square, where it is still the square
  g.solid = false; g.shadow = false; g.use('klinker', 0xd9b4a8); const G = 8.4, W = 0.55, ok = (u: number, d: number) => { const p = at(u, d), h = hf.at(p.x, p.z); if (hf.id(p.x, p.z) !== ID.plaza) return null; for (const [a, b] of [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]]) { const q = at(u + a, d + b); if (hf.id(q.x, q.z) === ID.water || Math.abs(hf.at(q.x, q.z) - h) > 0.14) return null; } return h; };
  const V = (u: number, d: number): [number, number, number] => { const p = at(u, d); return [p.x, hf.at(p.x, p.z) + 0.03, p.z]; };
  for (let d = 15; d < 68; d += 1) for (let i = -1; i <= 7; i++) { const u = i * G + 0.6, w = i === 3 ? 0.85 : W; if (ok(u, d + 0.5) !== null) g.quad(V(u + w, d), V(u - w, d), V(u - w, d + 1), V(u + w, d + 1)); }
  for (let j = 0; j <= 6; j++) for (let u = -G + 0.6 - W; u < 7 * G + 0.6; u += 1) { const d = 16 + j * G; if (ok(u + 0.5, d) !== null) g.quad(V(u + 1, d - W), V(u, d - W), V(u, d + W), V(u + 1, d + W)); }
  const o: THREE.Group = g.build(), name = lettering('Stadhuis', 5.6, 1.08, null, '#2a2724', 0), p = at(6.6, 0.24); name.position.set(p.x, y + 2.7, p.z); name.rotation.y = YAW; o.add(name); o.name = 'cityhall'; return { group: o, geo: g };
}
