import type { Game } from './game';
import * as THREE from 'three';
import { ID } from '../world/heightfield';

/** Landmarks of the city: shown on the minimap and the map, and usable as a starting point. */
export interface Place { id: string; name: string; tr: string; en: string; icon: string; x: number; z: number; r: number; start?: [number, number]; lookY: number; puzzle?: string; /** nearest and farthest viewing distance, radius of the landmark itself */ view?: [number, number, number] }
export const PLACES: Place[] = [
  { id: 'plein', name: '18 Septemberplein', tr: 'Bisiklet otoparkının beyaz kabukları', en: 'White shells of the cycle park', icon: 'shell', x: 276, z: 38, r: 60, start: [309, 27], lookY: 2.5, view: [30, 44, 18] },
  { id: 'licht', name: 'Lichttoren', tr: 'Philips lambalarının test edildiği kule', en: 'Tower where Philips tested its lamps', icon: 'tower', x: 117, z: 110, r: 70, lookY: 26, puzzle: 'licht', view: [34, 80, 16] },
  { id: 'blob', name: 'De Blob', tr: 'Fuksas’ın cam damlası', en: 'Fuksas’ glass drop', icon: 'blob', x: 173, z: 95, r: 55, start: [204, 62], lookY: 11, view: [44, 70, 32] },
  { id: 'dame', name: 'De Witte Dame', tr: 'Eski ampul fabrikası, bugün kütüphane', en: 'Former bulb factory, now the library', icon: 'factory', x: 86, z: 211, r: 70, start: [32, 205], lookY: 14, view: [46, 90, 30] },
  { id: 'stadion', name: 'Philips Stadion', tr: '35.000 koltuk, dört köşe direği', en: '35,000 seats under four corner fans', icon: 'stadium', x: -421, z: -9, r: 150, start: [-311, 70], lookY: 16, view: [128, 160, 108] },
  { id: 'church', name: 'Sint-Catharinakerk', tr: 'İkiz kuleler: David ve Maria', en: 'Twin towers David and Maria', icon: 'church', x: 423, z: 510, r: 70, lookY: 30, puzzle: 'church', view: [48, 90, 40] },
  { id: 'evoluon', name: 'Evoluon', tr: '1966’dan uçan daire', en: 'The flying saucer of 1966', icon: 'saucer', x: -1852.6, z: -206.1, r: 130, lookY: 16, puzzle: 'evoluon', view: [62, 96, 42] },
  { id: 'hoven', name: 'Hovenring', tr: 'Havada asılı bisiklet kavşağı', en: 'Cycle roundabout hung from the sky', icon: 'ring', x: -3767.6, z: 924.4, r: 130, lookY: 20, puzzle: 'hoven', view: [60, 110, 45] },
  { id: 'klok', name: 'Klokgebouw, Strijp-S', tr: 'Philips radyo fabrikası', en: 'The Philips radio works', icon: 'clock', x: -1143, z: -816, r: 100, lookY: 18, puzzle: 'klok', view: [60, 120, 55] },
  { id: 'mill', name: 'Genneper Watermolen', tr: 'Van Gogh’un çizdiği su değirmeni', en: 'The water mill Van Gogh drew', icon: 'mill', x: -217, z: 2067, r: 90, lookY: 4, puzzle: 'mill', view: [34, 70, 24] },
  { id: 'starry', name: 'Van Gogh-pad, Nuenen', tr: 'Karanlıkta parlayan bisiklet yolu', en: 'The cycle path that glows at night', icon: 'star', x: 3762, z: -1251, r: 120, lookY: 3, puzzle: 'starry', view: [8, 30, 2] },
  { id: 'mirror', name: 'Karpendonkse Plas', tr: 'Aynalı göl', en: 'The mirror lake', icon: 'wave', x: 1890, z: -1225, r: 170, lookY: 1, puzzle: 'mirror', view: [70, 200, 90] },
  { id: 'station', name: 'Eindhoven Centraal', tr: 'Radyo biçimli istasyon', en: 'The station shaped like a radio', icon: 'train', x: 456, z: -82, r: 80, start: [470, -40], lookY: 9, view: [34, 70, 24] },
  { id: 'pins', name: 'Flying Pins', tr: 'Oldenburg’un dev bowlingi', en: 'Oldenburg’s giant bowling pins', icon: 'pin', x: 494, z: -405, r: 60, start: [515, -385], lookY: 5, view: [20, 34, 12] },
  { id: 'tue', name: 'TU/e Atlas', tr: 'Teknik Üniversite', en: 'University of Technology', icon: 'book', x: 877, z: -695, r: 120, puzzle: 'tue', start: [830, -655], lookY: 20, view: [60, 130, 60] },
  { id: 'abbe', name: 'Van Abbemuseum', tr: 'Dommel kıyısında modern sanat', en: 'Modern art on the Dommel', icon: 'art', x: 612, z: 778, r: 80, start: [572, 850], lookY: 12, view: [52, 100, 46] },
  { id: 'airport', name: 'Eindhoven Airport', tr: 'Dallanan sütunlu yeni terminal ve 3 km pist', en: 'New terminal on branching columns, 3 km of runway', icon: 'plane', x: -5684, z: -1782, r: 190, start: [-5648, -1738], lookY: 8, view: [36, 80, 14] },
  { id: 'bus', name: 'Neckerspoel', tr: 'Busstation: şehir otobüsleri buradan kalkar', en: 'The bus station: city buses leave from here', icon: 'bus', x: 341, z: -226, r: 55, start: [341, -190], lookY: 3.5, view: [24, 44, 26] },
];
const WALK = new Set<number>([ID.plaza, ID.tiles, ID.grass, ID.klinker, ID.gravel, ID.dirt, ID.concrete, ID.meadow, ID.cycle]); const GOOD = new Set<number>([ID.plaza, ID.tiles, ID.grass]);
/** nearest open spot to stand on */
export function openSpot(g: Game, x: number, z: number, max = 70): [number, number] {
  const free = (a: number, b: number, set: Set<number>, r: number) => { for (let k = 0; k < 8; k++) { const id = g.hf.id(a + Math.cos(k * 0.785) * r, b + Math.sin(k * 0.785) * r); if (id === ID.building || id === ID.water) return false; } return set.has(g.hf.id(a, b)); };
  for (const [set, rr] of [[GOOD, 4], [WALK, 3], [WALK, 1.2]] as const) for (let r = 0; r <= max; r += 2) for (let k = 0; k < Math.max(1, r * 2); k++) { const a = (k / Math.max(1, r * 2)) * 6.2832; const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (free(px, pz, set, rr)) return [px, pz]; } return [x, z];
}
/** nothing built between two points, except the landmark itself (the last `near` metres) */
function clear(g: Game, x: number, z: number, tx: number, tz: number, near: number) { const d = Math.hypot(tx - x, tz - z), n = Math.ceil(d - near); for (let i = 2; i < n; i++) { const a = x + ((tx - x) * i) / d, b = z + ((tz - z) * i) / d; for (const o of [-2, 0, 2]) { const id = g.hf.id(a - ((tz - z) / d) * o, b + ((tx - x) / d) * o); if (id === ID.building || (i < 14 && (id === ID.shrub || id === ID.forest))) return false; } } return true; }
/** an open spot from which the landmark can be seen, as close as possible to where its puzzle begins */
export function startOf(g: Game, p: Place): { pos: THREE.Vector3; yaw: number; pitch: number } {
  const q = p.puzzle && g.quest.list.find((l) => l.id === p.puzzle); const l = q ? q.lanterns[0].p : null; const wx = l ? l.x : p.start?.[0] ?? p.x, wz = l ? l.z : p.start?.[1] ?? p.z; let best = -1e9, x = wx, z = wz; const [d0, d1, body] = p.view ?? [30, 60, 14];
  for (let d = d0; d <= d1; d += 4) for (let k = 0; k < 48; k++) { const a = (k / 48) * 6.2832, px = p.x + Math.cos(a) * d, pz = p.z + Math.sin(a) * d; const id = g.hf.id(px, pz); if (!WALK.has(id)) continue; let ok = true; for (let m = 0; m < 8 && ok; m++) for (const r of [2, 4.5]) { const e = g.hf.id(px + Math.cos(m * 0.785) * r, pz + Math.sin(m * 0.785) * r); if (e === ID.building || e === ID.water || e === ID.shrub || e === ID.none) ok = false; } if (!ok || !clear(g, px, pz, p.x, p.z, body)) continue; const s = -Math.hypot(px - wx, pz - wz) + (GOOD.has(id) ? 8 : 0); if (s > best) { best = s; x = px; z = pz; } }
  if (best < -1e8) [x, z] = openSpot(g, wx, wz); const D = Math.hypot(p.x - x, p.z - z); const y = g.hf.at(x, z);
  return { pos: new THREE.Vector3(x, y + 0.15, z), yaw: Math.atan2(-(p.x - x), -(p.z - z)), pitch: Math.max(-0.055, Math.min(0.12, 0.10 - Math.atan2(Math.max(0, p.lookY - 3), D) * 0.62)) };
}
/** the nearest place to `pos` with nothing in the way: no bench underfoot, no lamp post or bicycles between you and the picture. Once the street is there. */
export function roomAt(g: Game, pos: THREE.Vector3, yaw: number) {
  const back = new THREE.Vector3(Math.sin(yaw), 0.08, Math.cos(yaw)).normalize(), side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), q = new THREE.Vector3(), o = new THREE.Vector3();
  /* lamp posts and parked bicycles have no body: they are looked up in what the street is made of */ const thin = g.city.thin(pos.x, pos.z, 26);
  const free = (x: number, z: number) => { for (const [a, b, w] of thin) { const u = Math.max(-1.2, Math.min(6.2, (a - x) * back.x + (b - z) * back.z)); if (Math.hypot(x + back.x * u - a, z + back.z * u - b) < w) return false; } const y = g.hf.at(x, z); if (!WALK.has(g.hf.id(x, z)) || Math.abs(y - pos.y) > 1.2 || g.ph.overlaps(q.set(x, y + 0.3, z), 0.75, 1.5)) return false; for (const h of [0.55, 1.4]) for (const s of [-0.7, -0.25, 0.25, 0.7]) if (g.ph.raycast(o.set(x, y + h, z).addScaledVector(side, s), back, 6.4)) return false; return !g.ph.raycast(o.set(x, y + 1.3, z), q.copy(back).setY(0).negate(), 2.6); };
  for (let k = 0; k < 420; k++) { const a = k * 2.4, r = 0.62 * Math.sqrt(k), x = pos.x + Math.cos(a) * r, z = pos.z + Math.sin(a) * r; if (free(x, z)) return new THREE.Vector3(x, g.hf.at(x, z) + 0.15, z); }
  return pos;
}
