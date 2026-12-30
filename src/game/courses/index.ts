import type { Game } from '../game';
import { Puzzle } from '../kit';
import { ENIGMAS, type Enigma } from '../enigma/list';
import { tx } from '../../ui/text';
import { Site, type Course } from './site';
import { A } from './a';
import { B } from './b';
import { C } from './c';
import { D } from './d';

/** where each course stands: x, z and the way its length runs. Open ground that was checked for walls, water, trees and slopes. */
const AT: Record<string, [number, number, number]> = { rush: [357.5, -52.5, 0],cables: [-1135.5, -707.5, 0],panes: [56.5, 236.5, 1.309],names: [135.5, 300.5, 1.309],towers: [53.5, 426.5, 2.3562],walk: [600.5, 1708.5, 0.2618],ice: [351.5, 2441.5, 0],boot: [-5617.5, -1641.5, 0.5236],moles: [-2043.5, -1733.5, 1.0472],mosaic: [-279.5, 92.5, 1.8326],store: [-1872.5, -853.5, 0.5236],pipes: [388.5, 2936.5, 1.5708],yard: [395.5, -53.5, 0],pegs: [452.5, 502.5, 2.3562],coach: [915.5, -613.5, 0],matches: [214.5, 702.5, 0.2618],shadows: [577.5, 690.5, 0.7854],gears: [1107.5, 486.5, 2.618],cheeses: [-79.5, -1189.5, 0.2618],mixer: [814.5, 1368.5, 0],lantern: [633.8, 778.6, 1.309],chip: [-1335.5, -501.5, 1.0472],loom: [468.5, 86.5, 1.8326],cue: [414.5, 654.5, 1.8326],morse: [-1151.5, -859.5, 0.7854],village: [-642.5, -237.5, 2.618],liars: [393.5, 602.5, 1.309],horse: [351.5, 292.5, 0.2618],quad: [-1785.5, -125.5, 0.7854],beat: [656.5, 12.5, 0.7854],knot: [428.5, 473.5, 1.5708],photos: [607.5, -425.5, 0] };
export const COURSES = new Map([...A, ...B, ...C, ...D].map((c) => [c.id, c] as const));
export interface Stop { e: Enigma; c: Course; x: number; y: number; z: number; yaw: number; /** built, once the player has come near */ p: Puzzle | null }
export const stops = (g: Game): Stop[] => ENIGMAS.map((e) => { const [x, z, yaw] = AT[e.id]; return { e, c: COURSES.get(e.id)!, x, z, yaw, y: g.hf.at(x, z), p: null }; });
/** builds one course; everything it needs is made here and nothing before */
export function raise(g: Game, s: Stop) {
  const { c, e } = s, k = new Puzzle('c-' + c.id, tx(...c.name), c.place ?? e.place, tx(...c.hint), c.stars, g.ph, s.x, s.y, s.z, s.yaw); k.city = e.id; k.say = { name: c.name, hint: c.hint }; const w = new Site(g, k); c.build(w); k.nodes.forEach((n) => { if (n.p && n.p[1] === 0) n.p[1] = w.gy(n.p[0], n.p[2]); }); return (s.p = k);
}
