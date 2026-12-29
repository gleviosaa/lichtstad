import * as THREE from 'three';
import type { Game } from '../game';
import type { Geo } from '../../world/geo';
import type { TexName } from '../../render/textures';
import { Puzzle, V } from '../kit';
import type { RoomLamp } from '../rooms';
import { coat, deco } from '../disguise';

export const TAU = Math.PI * 2;
/** a closed room far below the city. `depth` is how far its floor lies under the street; nothing of it may come closer than 16 m to the surface */
export function room(G0: Game, o: { id: string; title: string; place: string; hint: string; stars: number; x: number; z: number; depth: number; yaw?: number; amb: [number, number, number]; exposure?: [number, number, number]; haze?: number; pit?: number }) {
  const y = G0.hf.at(o.x, o.z) - o.depth; const k = new Puzzle(o.id, o.title, o.place, o.hint, o.stars, G0.ph, o.x, y, o.z, o.yaw ?? 0); k.hidden = true;
  k.room = { lamps: [], amb: o.amb, exposure: o.exposure, haze: o.haze, pit: o.pit === undefined ? undefined : y + o.pit, box: new THREE.Box3() }; return k;
}
/** six thick slabs round an empty box; leave out sides with `skip` (n: -z, s: +z, w: -x, e: +x, t: ceiling, b: floor) */
export function shell(g: Geo, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, o: { wall: [TexName, number]; floor: [TexName, number]; ceil: [TexName, number]; skip?: string }) {
  const T = 0.4, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, k = o.skip ?? ''; g.use(...o.wall);
  if (!k.includes('n')) g.box(cx, y0, z0 - T / 2, w + T * 2, y1 - y0, T); if (!k.includes('s')) g.box(cx, y0, z1 + T / 2, w + T * 2, y1 - y0, T); if (!k.includes('w')) g.box(x0 - T / 2, y0, cz, T, y1 - y0, d); if (!k.includes('e')) g.box(x1 + T / 2, y0, cz, T, y1 - y0, d);
  if (!k.includes('b')) { g.use(...o.floor); g.box(cx, y0 - T, cz, w + T * 2, T, d + T * 2); } if (!k.includes('t')) { g.use(...o.ceil); g.box(cx, y1, cz, w + T * 2, T, d + T * 2); }
}
/** caged wall lamp: body in `fix` (throws no shadow) plus its light. yaw points into the room */
export function bulkhead(k: Puzzle, x: number, y: number, z: number, yaw: number, c = 0xffc890, r = 9, i = 3, o: Partial<RoomLamp> = {}) {
  const g = k.fix; g.with(x, y, z, yaw, () => deco(g, () => { g.use('metal', 0x3b4245); g.box(0, -0.16, 0.03, 0.26, 0.32, 0.06, { bevel: 0.02 }); g.use('plaster', c, 5); g.sphere(0, 0, 0.12, 0.085, 14); g.use('metal', 0x2c3235); for (const s of [-0.1, 0, 0.1]) g.tube([V(s, -0.14, 0.05), V(s, -0.1, 0.22), V(s, 0.1, 0.22), V(s, 0.14, 0.05)], 0.008, 5); }));
  return k.lamp(x + Math.sin(yaw) * 0.32, y, z + Math.cos(yaw) * 0.32, c, r, i, o);
}
/** lit lanterns light the room around them; call after the last lantern */
export function lanternLamps(k: Puzzle, r = 7, i = 2.2) { for (const l of k.lanterns) k.room!.lamps.push({ p: l.p.clone().add(V(0, 1.95, 0)), c: new THREE.Color(0xffb04a), r, i, f: (t) => (l.lit ? 0.9 + 0.1 * Math.sin(t * 9 + l.p.x) : 0) }); }
/** a second door near the treasure: leads to the same spot in the city, so nobody has to walk the whole way back. yaw points into the room */
export function wayOut(k: Puzzle, x: number, y: number, z: number, yaw: number, label: () => string | null, col = 0x46524e) {
  k.g.with(x, y, z, yaw, () => { const g = k.g; g.use('metal', 0x2c3336); for (const s of [-0.62, 0.62]) g.box(s, 0, 0.05, 0.1, 2.2, 0.14); g.box(0, 2.14, 0.05, 1.34, 0.1, 0.14); coat(g, 'plaster', col, () => g.box(0, 0.02, 0.04, 1.14, 2.12, 0.07)); deco(g, () => { g.use('metal', 0x8d969a); g.box(0, 1.02, 0.12, 1.0, 0.05, 0.05); for (const s of [-0.42, 0.42]) g.box(s, 0.98, 0.09, 0.05, 0.13, 0.05); }); });
  bulkhead(k, x + Math.sin(yaw) * 0.02, y + 2.5, z + Math.cos(yaw) * 0.02, yaw, 0x9fe8b0, 4.5, 0.9); const d = k.doors.find((q) => q.inside)!; k.doors.push({ ...d, p: k.w(x, y, z), label });
}
/** the doors of hidden places in the city, drawn with the door in the plane of the wall and +z pointing to the street */
export const doors = {
  /** steel service door in a shallow concrete surround with a lamp above it */
  service: (g: Geo, col = 0x4f5a5c) => { g.use('concrete', 0x9d9a92); g.box(0, 2.35, 0.18, 1.9, 0.28, 0.5, { bevel: 0.02 }); for (const s of [-1, 1]) g.box(s * 0.82, 0, 0.12, 0.26, 2.35, 0.36, { bevel: 0.015 }); coat(g, 'plaster', col, () => g.box(0, 0.03, 0.05, 1.38, 2.32, 0.08)); deco(g, () => { g.use('metal', 0x23282a); g.box(0, 0, 0.2, 1.4, 0.05, 0.4); for (const y of [0.4, 1.2, 2.0]) g.cyl(-0.64, y, 0.1, 0.03, 0.03, 0.14, 8); g.box(0.52, 0.98, 0.11, 0.05, 0.22, 0.03); g.strut([0.54, 1.08, 0.16], [0.40, 1.08, 0.16], 0.014, 6); g.use('metal', 0x6d7478); for (let i = 0; i < 7; i++) g.box(0, 0.32 + i * 0.06, 0.095, 0.8, 0.025, 0.015); }); },
};
/** something written or drawn on a wall */
export const say = (G0: Game, tr: string, en: string, tx: (a: string, b: string) => string) => G0.quest.on.toast?.(tx(tr, en));
/** looks exactly like a real chest, closed for good */
export function chestLike(k: Puzzle, x: number, y: number, z: number, yaw = 0) { const g = k.g; g.with(x, y, z, yaw, () => { g.use('wood', 0x7a4a2a); g.box(0, 0, 0, 1.3, 0.62, 0.8); g.use('brass', 0xd8a850); for (const s of [-0.62, 0, 0.62]) g.box(s, 0, 0, 0.09, 0.65, 0.86, { solid: false }); g.box(0, 0.56, 0, 1.36, 0.08, 0.86, { solid: false }); g.use('wood', 0x7a4a2a); g.with(0, 0.64, 0, Math.PI / 2, () => g.extrude(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [Math.cos(a) * 0.4, Math.sin(a) * 0.34] as [number, number]; }), 1.3)); }); }
