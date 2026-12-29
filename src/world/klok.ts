import * as THREE from 'three';
import type { Heightfield } from './heightfield';
import type { LampMap } from './props';
import { G } from '../render/globals';
import { Geo } from './geo';
import { lettering } from './landmarks';

/** The head of the Klokgebouw's tower at Strijp-S: a grey louvred box with a gallery under it, a clock on the two short sides,
 * the blue sign on the roof and a mast. It is hung around the top of the surveyed tower. */
const W0 = { x: -1156.5, z: -834.4 }, YAW = Math.atan2(0.641, 0.768), LONG = 22.1, DEEP = 10.0, LOW = 41.9, TOP = 53.0, R = 3.95;
/** hour and minute hands of the clocks */
const hands: [THREE.Object3D, THREE.Object3D][] = [];

export function klokgebouw(hf: Heightfield, lm: LampMap) {
  void hf; // the tower's height is surveyed
  const g = new Geo(); g.sleek = true; g.solid = false;
  // x runs along the front from the west corner, z into the building
  const x0 = -0.95, x1 = LONG + 0.45, z0 = -0.45, z1 = DEEP + 0.45, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, H = TOP - LOW;
  const side = (f: (len: number) => void) => { for (const [x, z, a, l] of [[mx, z0, Math.PI, x1 - x0], [mx, z1, 0, x1 - x0], [x0, mz, -Math.PI / 2, z1 - z0], [x1, mz, Math.PI / 2, z1 - z0]] as const) g.with(x, LOW, z, a, () => f(l)); };
  side((l) => {
    g.use('plaster', 0x868c89); g.box(0, 0, -0.06, l, H, 0.12);
    g.use('plaster', 0xb9bebb); for (let y = 0.15; y < H - 0.2; y += 0.42) g.with(0, y, 0.07, 0, () => g.box(0, 0, 0, l, 0.30, 0.035), -0.42);
    g.use('plaster', 0x9da3a0); const n = Math.round(l / 2.45); for (let i = 0; i <= n; i++) g.box(-l / 2 + (i / n) * l, 0, 0.12, 0.11, H, 0.13); for (const y of [0, H / 2, H - 0.16]) g.box(0, y, 0.12, l, 0.16, 0.14);
    // gallery below, narrower one at the roof, each with its brackets and railing
    for (const [y, w] of [[-0.12, 1.15], [H, 0.75]] as const) {
      g.use('plaster', 0x4c5453); g.box(0, y, w / 2, l + w * 2, 0.10, w); const m = Math.round(l / 1.85), e = l / 2 + w; for (let i = 0; i <= m; i++) { const x = -l / 2 + (i / m) * l; g.strut([x, y - 0.75, 0.05], [x, y, w - 0.05], 0.035, 4); }
      g.use('plaster', 0x7d8583); for (const h of [0.55, 1.05]) g.strut([-e, y + h, w], [e, y + h, w], 0.022, 4); const k = Math.round((2 * e) / 1.8); for (let i = 0; i <= k; i++) g.strut([-e + (i / k) * 2 * e, y + 0.1, w], [-e + (i / k) * 2 * e, y + 1.05, w], 0.022, 4);
    }
  });
  g.use('metal', 0x6d7472); g.box(mx, TOP - 0.12, mz, x1 - x0, 0.12, z1 - z0);
  g.use('metal', 0xb9bebd); g.cyl(LONG * 0.42, TOP, DEEP * 0.7, 0.09, 0.03, 9.5, 8);
  // clocks at the northern end of both short sides
  const cy = LOW + H / 2 + 0.1, faces: [number, number, number][] = [[LONG - R - 0.45, z0 - 0.42, Math.PI], [LONG - R - 0.45, z1 + 0.42, 0]];
  for (const [x, z, a] of faces) g.with(x, cy, z, a, () => {
    g.push().at(0, 0, 0, 0, Math.PI / 2); g.use('plaster', 0xf4f6f5, 0.5); g.cyl(0, -0.3, 0, R, R, 0.34, 72); g.use('metal', 0xe3e7e8); g.lathe([[R, -0.34], [R + 0.13, -0.34], [R + 0.13, 0.10], [R, 0.10], [R, 0.02]], 72, 0, Math.PI * 2, { hard: true });
    g.use('plaster', 0x2f78b4, 0.5); for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2; g.cyl(Math.sin(t) * R * 0.77, 0.03, Math.cos(t) * R * 0.77, R * 0.085, R * 0.085, 0.07, 20); } g.pop();
  });
  const o = g.build(); o.name = 'klokgebouw';
  const h = new Geo(); h.sleek = true; h.solid = false; h.use('metal', 0x2a5f8c); h.box(0, -R * 0.14, 0, 0.42, R * 0.66, 0.07);
  const m = new Geo(); m.sleek = true; m.solid = false; m.use('metal', 0x2a5f8c); m.box(0, -R * 0.16, 0, 0.30, R * 0.94, 0.07); m.push().at(0, 0, 0.02, 0, Math.PI / 2); m.cyl(0, 0, 0, 0.32, 0.32, 0.09, 24); m.pop();
  for (const [x, z, a] of faces) { const s = Math.cos(a) > 0 ? 1 : -1, hh = h.build(), mm = m.build(); hh.position.set(x, cy, z + s * 0.16); mm.position.set(x, cy, z + s * 0.27); hh.rotation.order = mm.rotation.order = 'YXZ'; hh.rotation.y = mm.rotation.y = a; o.add(hh, mm); hands.push([hh, mm]); }
  // the sign on the roof, readable from both sides
  const b = new Geo(); b.sleek = true; b.solid = false; b.use('plaster', 0x1c66ad, 0.35); b.extrude([[-1.35, 0.9], [-1.2, 0.35], [-0.7, -0.15], [0, -0.45], [0.7, -0.15], [1.2, 0.35], [1.35, 0.9], [1.35, 3.6], [-1.35, 3.6]], 0.3, 0, {}); b.use('metal', 0x59615f); for (const q of [-0.6, 0.6]) b.strut([q, -1.1, 0], [q, 0.6, 0], 0.06, 6);
  const sign = b.build(); sign.position.set(LONG * 0.62, TOP + 1.2, z0 + 1.2); for (const s of [1, -1]) { const l = lettering('PHILIPS', 2.4, 0.62, null, '#f4f8fb', 0.9); l.position.set(0, 2.9, s * 0.17); l.rotation.y = s > 0 ? 0 : Math.PI; sign.add(l); } o.add(sign);
  o.position.set(W0.x, 0, W0.z); o.rotation.y = YAW; o.updateMatrixWorld(true); klokTick();
  const c = new THREE.Color(0xffffff); for (const [x, z] of faces) { const p = new THREE.Vector3(x, 0, z).applyMatrix4(o.matrixWorld); lm.add(p.x, p.z, 12, 0.25, c); }
  return o;
}
let last = -1;
/** sets the hands to the time of day in the game */
export function klokTick() { const h = G.uHour.value as number; if (!hands.length || Math.abs(h - last) < 1 / 240) return; last = h; for (const [a, b] of hands) { a.rotation.z = -((h % 12) / 12) * Math.PI * 2; b.rotation.z = -(h % 1) * Math.PI * 2; } }
