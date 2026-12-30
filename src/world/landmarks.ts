import { leanTexture } from '../render/lean';
import { touchMode } from '../core/touch-mode';
import { cityHall } from './cityhall';
import { STN, station } from './station';
import { EVO, EVO_MAST, evoluon, evoMast } from './evoluon';
import { vestedaTower } from './vesteda';
import { trudoTower } from './trudo';
import * as THREE from 'three';
import { buildSquare } from './square';
import { Airport } from './airport';
import { busStation } from './busstation';
import { klokgebouw, klokTick } from './klok';
import { Statues } from './statues';
import { buildStadium, STAD } from './stadium';
import { G, L_TRANS } from '../render/globals';
import { makeMat } from '../render/material';
import { Geo } from './geo';
import { proxy, railing, sides } from './arch';
import { lerp } from '../core/noise';
import type { Physics } from '../game/physics';
import type { Heightfield } from './heightfield';
import type { LampMap } from './props';

/** Kept outside the builders: a function made inside one would hold its whole raw model for as long as the material lives. */
const keyOf = (s: string) => () => s;

type V3 = [number, number, number];
export { EVO, EVO_DOME } from './evoluon';
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export type LampFn = (x: number, y: number, z: number, col: number, r: number, i: number) => void;
const noCol = (g: Geo, f: () => void) => { const s = g.solid; g.solid = false; f(); g.solid = s; };
const ring = (n: number, f: (a: number, i: number) => void, o = 0) => { for (let i = 0; i < n; i++) f(((i + o) / n) * Math.PI * 2, i); };

// ---------------------------------------------------------------- Hovenring: the measured deck comes from the map; pylon, 24 stays and light halo are ours
export const HOV = { x: -3767.6, z: 924.4, ri: 27.1, ro: 36.2, top: 70 };
export function hovenring(g: Geo, lamp: LampFn, deck: (a: number, r: number) => number) {
  g.sleek = true; const { ri, ro, top } = HOV; const N = 120; const P = (a: number, r: number, h: number): V3 => [Math.cos(a) * r, deck(a, (ri + ro) / 2) + h, Math.sin(a) * r];
  noCol(g, () => { for (let i = 0; i < N; i++) { const a = (i / N) * 6.28319, b = ((i + 1) / N) * 6.28319; g.use('metal', 0xd4d8da); g.quad(P(a, ri, -0.05), P(b, ri, -0.05), P(b, ri, -0.75), P(a, ri, -0.75)); g.quad(P(b, ri, -0.75), P(b, ro, -0.75), P(a, ro, -0.75), P(a, ri, -0.75)); g.quad(P(a, ri, -0.75), P(a, ro, -0.75), P(b, ro, -0.75), P(b, ri, -0.75)); g.quad(P(b, ro, -0.05), P(a, ro, -0.05), P(a, ro, -0.75), P(b, ro, -0.75)); g.use('plaster', 0xe6f3ff, 5); g.quad(P(b, ri - 0.03, -0.35), P(b, ri - 0.03, -0.5), P(a, ri - 0.03, -0.5), P(a, ri - 0.03, -0.35)); g.quad(P(a, ri - 0.03, -0.35), P(a, ri - 0.03, -0.5), P(b, ri - 0.03, -0.5), P(b, ri - 0.03, -0.35)); g.quad(P(a, ro + 0.03, -0.35), P(a, ro + 0.03, -0.5), P(b, ro + 0.03, -0.5), P(b, ro + 0.03, -0.35)); g.quad(P(b, ro + 0.03, -0.35), P(b, ro + 0.03, -0.5), P(a, ro + 0.03, -0.5), P(a, ro + 0.03, -0.35)); } });
  /* one even deck of red cycle asphalt over the measured pieces, with a steel edge */
  noCol(g, () => { g.shadow = false; for (let i = 0; i < N; i++) { const a = (i / N) * 6.28319, b = ((i + 1) / N) * 6.28319; g.use('asphalt', 0xa8604c); g.quad(P(a, ri + 0.1, 0.03), P(b, ri + 0.1, 0.03), P(b, ro - 0.1, 0.03), P(a, ro - 0.1, 0.03)); if (i % 2) { g.use('plaster', 0xe9e7e0); const m = (ri + ro) / 2; g.quad(P(a, m - 0.05, 0.036), P(b, m - 0.05, 0.036), P(b, m + 0.05, 0.036), P(a, m + 0.05, 0.036)); } g.use('metal', 0xc9ced1); for (const [r0, r1] of [[ri - 0.04, ri + 0.1], [ro - 0.1, ro + 0.04]]) { g.quad(P(a, r0, 0.055), P(b, r0, 0.055), P(b, r1, 0.055), P(a, r1, 0.055)); g.quad(P(a, r0, -0.06), P(b, r0, -0.06), P(b, r0, 0.055), P(a, r0, 0.055)); g.quad(P(b, r1, -0.06), P(a, r1, -0.06), P(a, r1, 0.055), P(b, r1, 0.055)); } } g.shadow = true; });
  g.use('metal', 0xe4e8ea); g.lathe([[1.7, -1.5], [1.6, 14], [1.3, 42], [0.8, top]], 32); g.use('plaster', 0xa9a69f); g.cyl(0, -0.6, 0, 5.2, 4.6, 1.4, 40); g.use('metal', 0xd4d8da); g.lathe([[8.2, 5.0], [8.2, 5.7], [9.2, 5.7], [9.2, 5.0], [8.2, 5.0]], 72, 0, Math.PI * 2, { hard: true, inside: true });
  ring(24, (a, i) => { const c = Math.cos(a), s = Math.sin(a), d = deck(a, (ri + ro) / 2); noCol(g, () => { g.use('metal', 0xc8ced2); g.strut([c * 0.85, top - 2 - (i % 3) * 1.1, s * 0.85], [c * ri, d + 0.05, s * ri], 0.07, 6); g.strut([c * ri, d - 0.6, s * ri], [c * 9.1, 5.35, s * 9.1], 0.05, 6); }); lamp(c * 32, 5, s * 32, 0xdcecff, 13, 0.7); }, 0.5); g.sleek = false;
}

// ---------------------------------------------------------------- Sint-Catharinakerk (1867). Plan taken from the footprint; -z is the tower front.
export const CAT = { x: 423.0, z: 509.9, yaw: -0.9157, tx: 8.2, tz: -0.7, tw: 8.2, belf: 33, th: 47, spire: 25, nw: 11, eave: 22, ridge: 30, z0: 3.4, zc: 34, z1: 56, aisle: 11.8, ah: 13 };
const STONE = 0xc9bda2, CB = 0x74645c, SLATE = 0x4d5560;
export function lancet(g: Geo, x: number, y: number, z: number, w: number, h: number, ry: number, glow = 0x000000) {
  g.with(x, y, z, ry, () => noCol(g, () => { const n = 8; const arc: [number, number][] = [[-w / 2, 0], [w / 2, 0], [w / 2, h - w * 0.87]]; for (let i = 1; i <= n; i++) { const a = (i / n) * (Math.PI / 3); arc.push([-w / 2 + w * Math.cos(a), h - w * 0.87 + w * Math.sin(a)]); } for (let i = n - 1; i >= 0; i--) { const a = (i / n) * (Math.PI / 3); arc.push([w / 2 - w * Math.cos(a), h - w * 0.87 + w * Math.sin(a)]); }
    g.use('metal', 0xffffff, 0); { const n0 = g.nightOnly; g.nightOnly = 5; g.poly(arc.map((p) => [p[0], p[1], 0.03] as [number, number, number]), [0, 0], true, false); g.nightOnly = n0; } g.use('ashlar', STONE); for (let i = 0; i < arc.length; i++) { const p = arc[i], q = arc[(i + 1) % arc.length]; g.strut([p[0], p[1], 0.05], [q[0], q[1], 0.05], 0.12, 5); } const m = Math.max(1, Math.round(w / 0.9) - 1); for (let k = 1; k <= m; k++) { const px = -w / 2 + (w * k) / (m + 1); g.strut([px, 0, 0.06], [px, h - w * 0.55, 0.06], 0.055, 4); } g.strut([-w / 2, h * 0.45, 0.06], [w / 2, h * 0.45, 0.06], 0.05, 4); void glow; }));
}

/** pitched roof over [-w/2,w/2], ridge along z from a to b */
const pitch = (g: Geo, w: number, a: number, b: number, eave: number, ridge: number, hipB = 0) => { const h = w / 2 + 0.45, e = eave - 0.35; g.use('slate', SLATE); g.quad([h, e, b], [h, e, a], [0, ridge, a], [0, ridge, b - hipB]); g.quad([-h, e, a], [-h, e, b], [0, ridge, b - hipB], [0, ridge, a]); };
export function church(g: Geo, lamp: LampFn) {
  const C = CAT, NW = C.nw, st = () => g.use('ashlar', STONE), br = () => g.use('brick', CB); const pinn = (x: number, y: number, z: number, k = 1) => g.with(x, y, z, Math.PI / 4, () => { st(); g.lathe([[0.62 * k, 0], [0.45 * k, 0.9 * k], [0.02, 3.2 * k]], 4, 0, Math.PI * 2, { hard: true }); });
  // nave, crossing and choir
  br(); g.box(0, -1, (C.z0 + C.z1) / 2, NW, C.eave + 1, C.z1 - C.z0); g.with(0, 0, 0, 0, () => pitch(g, NW, C.z0, C.z1, C.eave, C.ridge));
  // transept with traceried gables
  const tz = C.zc, tl = 37.2, tw = 10.6; br(); g.box(0, -1, tz, tl, C.eave + 1, tw); g.with(0, 0, tz, Math.PI / 2, () => { pitch(g, tw, -tl / 2, tl / 2, C.eave, C.ridge); for (const s of [-1, 1]) { br(); g.with(0, 0, (s * tl) / 2, s > 0 ? 0 : Math.PI, () => { g.poly([[-tw / 2, C.eave - 0.4, 0], [tw / 2, C.eave - 0.4, 0], [0, C.ridge, 0]]); lancet(g, 0, 6.5, 0.02, 5.2, 14.5, 0); lancet(g, -3.9, 7, 0.02, 1.2, 9, 0); lancet(g, 3.9, 7, 0.02, 1.2, 9, 0); noCol(g, () => { st(); for (const q of [-1, 1]) g.strut([q * (tw / 2 + 0.3), C.eave - 0.5, 0.05], [0, C.ridge + 0.3, 0.05], 0.22, 5); g.with(0, 24.5, 0.1, 0, () => { g.tube(Array.from({ length: 25 }, (_, i) => V(Math.cos((i / 24) * 6.2832) * 1.3, Math.sin((i / 24) * 6.2832) * 1.3, 0)), 0.16, 5); }); }); }); } }); for (const a of [-1, 1]) for (const b of [-1, 1]) { br(); g.box((a * tl) / 2, -1, tz + (b * tw) / 2, 1.5, 21, 1.5); pinn((a * tl) / 2, 20, tz + (b * tw) / 2, 1.2); }
  // side chapels in the corner of transept and choir
  for (const s of [-1, 1]) { br(); g.box(s * 10.6, -1, 45.5, 10, 14, 12.6); g.use('slate', SLATE); g.with(s * 10.6, 13, 45.5, 0, () => { const h = 5.4, l = 6.7; g.quad([-h, 0, l], [h, 0, l], [h * 0.35, 3.6, l * 0.5], [-h * 0.35, 3.6, l * 0.5]); g.quad([h, 0, -l], [-h, 0, -l], [-h * 0.35, 3.6, -l * 0.5], [h * 0.35, 3.6, -l * 0.5]); g.quad([h, 0, l], [h, 0, -l], [h * 0.35, 3.6, -l * 0.5], [h * 0.35, 3.6, l * 0.5]); g.quad([-h, 0, -l], [-h, 0, l], [-h * 0.35, 3.6, l * 0.5], [-h * 0.35, 3.6, -l * 0.5]); g.quad([-h * 0.35, 3.6, l * 0.5], [h * 0.35, 3.6, l * 0.5], [h * 0.35, 3.6, -l * 0.5], [-h * 0.35, 3.6, -l * 0.5]); }); for (const z of [42, 45.5, 49]) lancet(g, s * 15.6, 3, z, 1.6, 7, (s * Math.PI) / 2); }
  // aisles, buttresses and flying buttresses
  const za = C.z0 + 0.8, zb = tz - tw / 2, bays = 5; for (const s of [-1, 1]) { const x0 = (s * NW) / 2, x1 = s * C.aisle; br(); g.box((x0 + x1) / 2, -1, (za + zb) / 2, Math.abs(x1 - x0), 10.4, zb - za); const a: V3 = [x1 + s * 0.35, 9.2, zb], b: V3 = [x1 + s * 0.35, 9.2, za], c: V3 = [x0, C.ah, za], d: V3 = [x0, C.ah, zb]; g.use('slate', SLATE); s > 0 ? g.quad(a, b, c, d) : g.quad(b, a, d, c);
    for (let i = 0; i <= bays; i++) { const z = lerp(za + 1, zb - 1, i / bays); br(); g.box(x1 + s * 0.6, -1, z, 1.7, 11.8, 1.1); st(); g.box(x1 + s * 0.6, 10.8, z, 2.0, 0.3, 1.4); pinn(x1 + s * 0.6, 11.1, z); const pts = Array.from({ length: 8 }, (_, k) => { const u = k / 7; return V(lerp(x1 + s * 0.2, x0 + s * 0.1, u), 11.2 + 6.4 * Math.sin(u * Math.PI * 0.5), z); }); st(); for (let k = 0; k < 7; k++) g.strut(pts[k], pts[k + 1], 0.33, 6, { square: true }); if (i < bays) { const zm = lerp(za + 1, zb - 1, (i + 0.5) / bays); lancet(g, x1, 1.8, zm, 2.4, 6.0, (s * Math.PI) / 2); lancet(g, x0, 14.0, zm, 2.6, 6.6, (s * Math.PI) / 2); } } st(); g.box(s * (NW / 2 + 0.3), C.eave - 0.45, (C.z0 + zb) / 2, 0.8, 0.4, zb - C.z0); }
  // choir with ambulatory
  g.with(0, 0, C.z1, 0, () => { br(); g.lathe([[NW / 2, -1], [NW / 2, C.eave - 1]], 10, 0, Math.PI, { hard: true }); g.use('slate', SLATE); g.lathe([[NW / 2 + 0.5, C.eave - 1.3], [0.05, C.ridge]], 10, 0, Math.PI, { hard: true }); br(); g.lathe([[10.2, -1], [10.2, 9.4]], 10, 0, Math.PI, { hard: true }); g.use('slate', SLATE); g.lathe([[10.6, 9.2], [NW / 2, 14]], 10, 0, Math.PI, { hard: true }); for (let i = 0; i < 5; i++) { const a = ((i + 0.5) / 5) * Math.PI; lancet(g, Math.cos(a) * 9.97, 2, Math.sin(a) * 9.97, 2.0, 6.2, Math.PI / 2 - a); lancet(g, Math.cos(a) * 5.35, 14.6, Math.sin(a) * 5.35, 1.6, 5.2, Math.PI / 2 - a); } for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI; br(); g.with(Math.cos(a) * 10.6, 0, Math.sin(a) * 10.6, -a, () => { g.box(0, -1, 0, 1.6, 11.6, 1.0); pinn(0, 10.6, 0, 0.9); }); } });
  // ridge turret above the crossing
  g.with(0, C.ridge - 1.5, tz, 0, () => { g.use('wood', 0x59605c); g.lathe([[1.5, 0], [1.2, 3.2]], 8, 0, Math.PI * 2, { hard: true }); g.use('slate', SLATE); g.lathe([[1.6, 3.2], [0.05, 13]], 8, 0, Math.PI * 2, { hard: true }); g.use('brass', 0xe0b050); g.cyl(0, 12.8, 0, 0.06, 0.04, 1.6, 6, { solid: false }); });
  // west front
  br(); g.box(0, -1, C.tz + 0.6, C.tx * 2 - C.tw + 0.4, C.eave + 5, 6.4); g.with(0, C.eave + 4, C.tz + 0.6, 0, () => { br(); g.extrude([[-4.2, 0], [4.2, 0], [0, 6.4]], 6.4); noCol(g, () => { st(); g.strut([-4.3, 0, -3.3], [0, 6.6, -3.3], 0.2, 5); g.strut([4.3, 0, -3.3], [0, 6.6, -3.3], 0.2, 5); }); });
  g.with(0, 0, C.tz + 0.6 - 3.2, Math.PI, () => noCol(g, () => {
    for (let k = 0; k < 4; k++) { const w = 4.8 - k * 0.7, z = 0.8 - k * 0.22; g.use('ashlar', k % 2 ? 0xb4a88e : STONE); const n = 8, h = 7.2 - k * 0.5; const p: [number, number][] = [[w / 2, 0], [w / 2, h - w * 0.87]]; for (let i = 1; i <= n; i++) { const a = (i / n) * (Math.PI / 3); p.push([-w / 2 + w * Math.cos(a), h - w * 0.87 + w * Math.sin(a)]); } for (let i = 0; i < p.length - 1; i++) { g.strut([p[i][0], p[i][1], z], [p[i + 1][0], p[i + 1][1], z], 0.19, 6); g.strut([-p[i][0], p[i][1], z], [-p[i + 1][0], p[i + 1][1], z], 0.19, 6); } }
    g.use('wood', 0x4a2c1c); g.box(0, 0, 0.03, 2.4, 4.4, 0.12); st(); g.with(0, 15.5, 0.1, 0, () => { for (const [R, q] of [[3.0, 0.26], [2.5, 0.12], [0.8, 0.12]]) g.tube(Array.from({ length: 41 }, (_, i) => V(Math.cos((i / 40) * 6.2832) * R, Math.sin((i / 40) * 6.2832) * R, 0)), q, 6); ring(12, (a) => { g.strut([Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0], [Math.cos(a) * 2.5, Math.sin(a) * 2.5, 0], 0.08, 5); g.tube(Array.from({ length: 9 }, (_, k) => { const b = a + 0.262 + ((k / 8) * 2 - 1) * 1.5; return V(Math.cos(a + 0.262) * 2.05 + Math.cos(b) * 0.44, Math.sin(a + 0.262) * 2.05 + Math.sin(b) * 0.44, 0); }), 0.05, 4); }); g.use('metal', 0xff9a5a, 0); g.seed = 40; g.poly(Array.from({ length: 24 }, (_, i) => [Math.cos((i / 24) * 6.2832) * 2.7, Math.sin((i / 24) * 6.2832) * 2.7, -0.02] as V3), [0, 0], true, false); }); }));
  // towers "David" and "Maria", hollow above the belfry floor
  for (const s of [-1, 1]) g.with(s * C.tx, 0, C.tz, 0, () => { const t = C.tw, h = C.th, by = C.belf; br(); g.box(0, -1, 0, t, by + 1, t);
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { br(); g.box((a * (t - 1.7)) / 2, by, (b * (t - 1.7)) / 2, 1.7, h - by, 1.7); st(); g.box((a * (t + 0.3)) / 2, -1, (b * (t + 0.3)) / 2, 1.5, 25, 1.5); g.with((a * (t + 0.3)) / 2, 24, (b * (t + 0.3)) / 2, Math.PI / 4, () => g.lathe([[1.0, 0], [0.02, 2.6]], 4, 0, Math.PI * 2, { hard: true })); g.with((a * (t - 0.8)) / 2, h + 1.1, (b * (t - 0.8)) / 2, 0, () => { g.lathe([[0.75, 0], [0.6, 1.6], [0.03, 5.6]], 8, 0, Math.PI * 2, { hard: true }); }); }
    for (const y of [10.5, 21.5, by - 0.4, h]) { st(); g.box(0, y, 0, t + (y === h ? 1.3 : 0.7), y === h ? 0.6 : 0.4, t + (y === h ? 1.3 : 0.7)); } br(); g.box(0, h - 1.8, 0, t, 1.8, t);
    sides(g, t, t, () => { lancet(g, 0, 2.6, 0.0, 1.6, 6.4, 0); for (const q of [-1.5, 1.5]) { lancet(g, q, 12, 0, 1.3, 8, 0); lancet(g, q, 23, 0, 1.3, 8.4, 0); } st(); const p = Array.from({ length: 9 }, (_, k) => { const a = (k / 8) * Math.PI; return V(Math.cos(a) * 2.4, h - 4.4 + Math.sin(a) * 2.5, -0.4); }); noCol(g, () => g.tube(p, 0.24, 6)); });
    sides(g, t + 1.0, t + 1.0, (w) => { noCol(g, () => { st(); for (let k = 0; k < 9; k++) g.box(-w / 2 + 0.6 + (k * (w - 1.2)) / 8, h + 0.6, -0.15, 0.2, 0.9, 0.2); g.box(0, h + 1.45, -0.15, w, 0.18, 0.3); }); proxy(g, 0, h + 0.6, -0.15, w, 1.0, 0.25); });
    g.with(0, h + 0.6, 0, Math.PI / 8, () => { g.use('slate', SLATE); g.lathe([[3.7, 0], [3.1, 1.6], [0.12, C.spire]], 8, 0, Math.PI * 2, { hard: true }); g.use('brass', 0xe0b050); g.cyl(0, C.spire - 0.2, 0, 0.09, 0.05, 2.6, 6); g.box(0, C.spire + 1.4, 0, 0.9, 0.1, 0.1, { solid: false }); g.sphere(0, C.spire, 0, 0.3, 10); });
  });
  lamp(0, 4, C.tz - 8, 0xffb060, 14, 1.3); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) lamp(s * 16, 3, 6 + i * 12, 0xffb060, 10, 0.8);
}

// ---------------------------------------------------------------- the Lichttoren's light crown: a glazed room where lamps were life-tested day and night
export const LT = { x: 118, z: 111, top: 0 };
export function lightCrown(g: Geo, r: number, h: number) {
  g.use('metal', 0x39464a); ring(10, (a) => g.cyl(Math.cos(a) * r, 0, Math.sin(a) * r, 0.12, 0.12, h, 6, { solid: false })); noCol(g, () => { g.use('metal', 0xffe2a8, 1.6); g.lathe([[r - 0.1, 0.4], [r - 0.1, h - 0.2]], 36, 0, Math.PI * 2, { glass: true }); g.use('metal', 0x39464a); for (const k of [0.3, h * 0.35, h * 0.68, h - 0.2]) g.tube(Array.from({ length: 37 }, (_, i) => V(Math.cos((i / 36) * 6.2832) * r, k, Math.sin((i / 36) * 6.2832) * r)), 0.07, 5);
    ring(7, (a, i) => { const q = i ? r * 0.55 : 0; g.use('brass', 0xd8a850); g.cyl(Math.cos(a) * q, 0.2, Math.sin(a) * q, 0.10, 0.10, h * 0.42 - 0.2, 6); g.use('plaster', 0xffd79a, 9); g.sphere(Math.cos(a) * q, h * 0.42 + 0.4, Math.sin(a) * q, 0.42, 12); }); }); proxy(g, 0, 0, 0, r * 1.5, h, r * 1.5); g.use('metal', 0x39464a); g.lathe([[r + 0.4, h], [r + 0.4, h + 0.3], [0.05, h + 1.0]], 36, 0, Math.PI * 2, { hard: true });
}
// ---------------------------------------------------------------- De Blob (2010): triangulated glass skin inside its real 22 x 60 x 25 m envelope
export const BLOB = { x: 173, z: 95 };
export function blob(g: Geo, lamp: LampFn) {
  const N = 26, M = 11; const P = (i: number, j: number) => { const a = (i / N) * Math.PI * 2, b = (j / M) * Math.PI * 0.5; const bulge = 1 + 0.07 * Math.sin(b * 2 + a) + 0.05 * Math.sin(a * 3 + 2); return V(Math.cos(a) * Math.pow(Math.cos(b * 0.985), 0.72) * 10.9 * bulge, Math.pow(Math.sin(b), 0.9) * 24.6 * (1 + 0.05 * Math.sin(a + 0.5)) - 0.2, Math.sin(a) * Math.pow(Math.cos(b * 0.985), 0.72) * 29.4 * bulge); };
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); const A = a.toArray() as V3, B = b.toArray() as V3, C = c.toArray() as V3, D = d.toArray() as V3; const door = j < 2 && (i === 6 || i === 19 || i === 0); if (!door) { g.use('metal', 0xd8efe6); g.seed = i * 3 + j; g.poly([B, A, C], [0, 0], true, true); g.poly([A, D, C], [0, 0], true, true); } noCol(g, () => { g.use('metal', 0xe8ecec); if (j || !door) g.strut(a, b, 0.09, 5); g.strut(a, d, 0.09, 5); if (!door) g.strut(a, c, 0.09, 5); }); }
  ring(8, (a) => lamp(Math.cos(a) * 8, 4, Math.sin(a) * 24, 0xbfeaff, 13, 1.1));
}
/** One open space behind the glass: floor plates, a white core and goods, traced from the pane into the room, so the light runs on from panel to panel. */
function blobMat(y0: number) {
  const FY = [0, 5, 9.6, 14.2, 18.6], ax = FY.map((y) => { const k = Math.cos(Math.asin(Math.pow(y / 24.6, 1 / 0.9)) * 0.985) ** 0.72; return [k * 9.8 - 1.1, k * 26.5 - 1.4]; }); const f = (v: number) => v.toFixed(3);
  return makeMat({ name: 'blob-glass', physical: true, params: { roughness: 0.05, metalness: 0, ior: 1.9 }, vertPars: 'attribute vec4 aMat; flat varying float vSd;', vert: 'vSd=aMat.z;', fragPars: `flat varying float vSd; const float FY[5]=float[5](${FY.map(f).join(',')}); const vec2 FA[5]=vec2[5](${ax.map((a) => `vec2(${f(a[0])},${f(a[1])})`).join(',')});`,
    surface: /* glsl */ `
      diffuseColor.rgb=vec3(.010,.014,.014); gRough=.05; gAO=1.; vec3 o=vWPos-vec3(${f(BLOB.x)},${f(y0)},${f(BLOB.z)}),V=normalize(vWPos-cameraPosition); float T=60.; vec3 al=vec3(0.),N0=normalize(vWNrm); float E=0.,sp=0.;
      { vec2 e=vec2(10.6,28.6),q=o.xz/e,k=V.xz/e; float A=dot(k,k)+1e-6,B=dot(q,k),C=dot(q,q)-1.,D=B*B-A*C; if(D>0.) T=min(T,max((-B+sqrt(D))/A,.4)); }
      for(int i=0;i<5;i++){ float y=FY[i]; vec2 e=FA[i];
        if(V.y<-.001){ float t=(y+.22-o.y)/V.y; vec2 p=o.xz+V.xz*t; if(t>0.&&t<T&&dot(p/e,p/e)<1.){ T=t; vec2 g=floor(p/vec2(1.5,2.1)); float a=h12(g+y); al=mix(vec3(.46,.40,.33),mix(vec3(.34),h33(vec3(g,y)),.4)*.8,step(.55,a)*step(max(abs(fract(p.x/1.5)-.5),abs(fract(p.y/2.1)-.5)),.36)); E=.95; sp=0.; } }
        if(i>0){ if(V.y>.001){ float t=(y-.22-o.y)/V.y; vec2 p=o.xz+V.xz*t; if(t>0.&&t<T&&dot(p/e,p/e)<1.){ T=t; al=vec3(.80,.79,.76); E=.62; vec2 g=(fract(p/2.4)-.5)*2.4; sp=smoothstep(.22,.10,length(g))*2.2; } }
          vec2 q=o.xz/e,k=V.xz/e; float A=dot(k,k)+1e-6,B=dot(q,k),C=dot(q,q)-1.,D=B*B-A*C; if(D>0.&&C>0.){ float t=(-B-sqrt(D))/A,yy=o.y+V.y*t; if(t>0.&&t<T&&abs(yy-y)<.22){ T=t; al=vec3(.88,.87,.84); E=1.05; sp=0.; } } } }
      { vec3 hb=vec3(2.3,19.,5.2),c=o-vec3(0.,9.,2.),iv=1./(V+vec3(1e-5)),n=-c*iv,k=abs(iv)*hb; vec3 a=n-k,b=n+k; float t=max(max(a.x,a.y),a.z),u=min(min(b.x,b.y),b.z); if(t<u&&t>0.&&t<T){ T=t; al=vec3(.78,.75,.70); E=.70; sp=0.; } }
      vec3 h=o+V*T; float lo=9.; for(int i=0;i<5;i++) lo=min(lo,abs(h.y-FY[i])); E*=.55+.75*exp(-lo*.75); float ne=smoothstep(0.,.3,uNight)*uPower; vec3 L=vec3(1.,.87,.68); float fall=1./(1.+T*.05); float hz=1.-exp(-T*.05);
      vec3 lit=al*E*(L*ne*1.25*(.75+.25*fall)+uSunCol*.030*fall+vec3(.10,.125,.15)*(1.-uNight)*(.4+.6*fall))+L*ne*(.13*hz+sp)+vec3(1.,.95,.86)*sp*.3*(1.-uNight)*uPower;
      float fr=pow(1.-clamp(dot(-V,N0),0.,1.),4.); gEmi=lit*vec3(.90,1.,.95)*(.97+.06*fract(vSd*.37))*(1.-fr)*.9;` });
}
/** clock face, 24-hour lit; hands are drawn at ten past ten */
export function clockFace(g: Geo, R: number) { noCol(g, () => { g.with(0, 0, 0, 0, () => { g.use('plaster', 0xf6f2e6, 0.6); g.cyl(0, 0, 0, R, R, 0.16, 48); g.use('metal', 0x23292b); g.lathe([[R, 0], [R, 0.34], [R * 1.08, 0.34], [R * 1.08, 0]], 48, 0, Math.PI * 2, { hard: true }); ring(60, (a, i) => { const b = i % 5 === 0; g.with(Math.sin(a) * R * 0.88, 0.17, -Math.cos(a) * R * 0.88, -a, () => g.box(0, 0, 0, b ? 0.045 * R : 0.018 * R, 0.03, b ? 0.16 * R : 0.07 * R)); }); }, Math.PI / 2); }); }
export const hand = (g: Geo, L: number, w: number) => { g.use('metal', 0x15191b); g.box(0, 0, 0, w, 0.08, 0.08); g.strut([0, -L * 0.18, 0], [0, L, 0], w, 4, { square: true }); };

export function wheel(g: Geo, R: number, w: number) { for (const s of [-1, 1]) { g.use('wood', 0x5b4230); g.tube(Array.from({ length: 33 }, (_, i) => V((s * w) / 2, Math.cos((i / 32) * 6.28319) * R, Math.sin((i / 32) * 6.28319) * R)), 0.13, 5); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28319; g.strut([(s * w) / 2, 0, 0], [(s * w) / 2, Math.cos(a) * R, Math.sin(a) * R], 0.08, 4, { square: true }); } } g.use('metal', 0x5d5a55); g.strut([-w / 2 - 0.6, 0, 0], [w / 2 + 0.6, 0, 0], 0.2, 12); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.28319; g.use('wood', 0x7a5a3e); g.with(0, Math.cos(a) * (R - 0.15), Math.sin(a) * (R - 0.15), 0, () => g.box(0, -0.05, 0, w, 0.1, 0.85), a + 0.35); } }
export function flyingPins(g: Geo, lamp: LampFn) { const pin = (x: number, y: number, z: number, rx: number, ry: number, k = 1) => g.with(x, y, z, ry, () => { g.use('plaster', 0xf0c21a); g.lathe([[0.55, 0], [0.75, 0.3], [1.15, 2.0], [1.22, 2.9], [0.95, 4.4], [0.55, 5.6], [0.46, 6.2], [0.58, 6.9], [0.66, 7.4], [0.5, 8.0], [0.05, 8.35]], 24); noCol(g, () => { g.use('plaster', 0xc4212a); g.lathe([[0.60, 5.55], [0.52, 5.85]], 24); g.lathe([[0.50, 6.15], [0.50, 6.4]], 24); }); }, rx, 0, k); pin(0, -0.3, 0, 0.12, 0.3); pin(4.5, -0.4, 2.5, 0.5, 1.4); pin(-4, 0.4, 3.2, 1.25, 2.6); pin(3.5, 0.9, -4.8, -1.4, 0.7); pin(-5.5, -0.5, -3.4, -0.35, 0.2); pin(8.5, 1.0, -2, 1.5, 0.4); pin(-9.5, 0.8, 1, 1.46, 5.2); pin(0.5, 1.2, 8.8, 1.62, 1.0); pin(-8.6, -0.5, 6.4, 0.3, 3.9); pin(7.2, 0.9, 6.2, 1.42, 2.2); g.use('plaster', 0x1b2a6b); g.sphere(-2.5, 0.4, -10.5, 2.5, 32); for (let i = 0; i < 4; i++) lamp(Math.cos(i * 1.57) * 8, 0.5, Math.sin(i * 1.57) * 8, 0xffe9a8, 9, 1); }

/** flat lettering, lit from within after dark */
export function lettering(text: string, w: number, h: number, bg: string | null, fg: string, glow = 0.5) { const c = document.createElement('canvas'); c.width = touchMode ? 512 : 2048; c.height = Math.max(32, Math.round((c.width * h) / w)); const x = c.getContext('2d')!; if (bg) { x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); } x.fillStyle = fg; x.font = `700 ${Math.round(c.height * 0.72)}px "Helvetica Neue", Arial`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, c.width / 2, c.height * 0.53, c.width * 2000 / 2048); const t = leanTexture(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = makeMat({ name: 'lettering', params: { map: t, alphaTest: bg ? 0 : 0.4 }, surface: `gRough=.5; gAO=1.; gEmi=diffuseColor.rgb*(.05+uNight*${glow.toFixed(2)});` }); m.customProgramCacheKey = keyOf('lettering' + (bg ? 1 : 0) + glow); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); }
/** the clock on the little tower above the old museum's entrance (Kropholler, 1936), its copper bell cage and stone doorway */
export function museumClock(g: Geo, lamp: LampFn) { clockFace(g, 1.25); noCol(g, () => { g.with(0, 0, 0.24, 0, () => hand(g, 0.7, 0.13), 0, 0.94); g.with(0, 0, 0.30, 0, () => hand(g, 1.02, 0.09), 0, -1.05); g.use('plaster', 0xbdb5a3); g.box(0, -2.0, 0.05, 4.2, 0.22, 0.25); g.box(0, 1.75, 0.05, 4.2, 0.22, 0.25); }); lamp(0, -13, 5, 0xffdca0, 11, 0.8); }

export interface Placed { name: string; group: THREE.Group; x: number; y: number; z: number; yaw: number }
/** builds the hand-made landmarks at their surveyed positions */
export function placeLandmarks(hf: Heightfield, ph: Physics, lm: LampMap): { group: THREE.Group; at: Record<string, Placed>; steps: (() => void)[]; update: (c: THREE.Vector3, dt?: number) => void } {
  const sq = buildSquare(hf, ph, lm), air = new Airport(hf, ph, lm);
  const group = new THREE.Group(), at: Record<string, Placed> = {}; const c = new THREE.Color();
  const put = (name: string, x: number, z: number, yaw: number, y: number, f: (g: Geo, l: LampFn) => void) => () => { const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z); const g = new Geo(); f(g, (a, b, d, col, r, i) => { const p = V(a, b, d).applyMatrix4(m); lm.add(p.x, p.z, r, i * 0.55, c.set(col)); }); const o = g.build(); o.position.set(x, y, z); o.rotation.y = yaw; o.name = name; o.updateMatrixWorld(true); group.add(o); if (g.colI.length) { const cg = g.colliderGeometry(); cg.applyMatrix4(m); ph.addStatic(cg, 'lm-' + name); } at[name] = { name, group: o, x, y, z, yaw }; };
  const deck = (a: number, r: number) => { const h = HOVH; const k = ((a / 6.28319) * h.length + h.length) % h.length, i = Math.floor(k), f = k - i; void r; return lerp(h[i % h.length], h[(i + 1) % h.length], f) - hf.at(HOV.x, HOV.z); };
  const evoName = () => { const m = lettering('evoluon', 5.4, 1.25, '#b9bab4', '#4f5254', 0.15); const b = new Geo(); b.use('plaster', 0xb4b5af); b.box(0, -0.75, -0.19, 5.6, 1.5, 0.34); const o = b.build(); o.add(m); o.position.set(-1864.6, 4.95, -241.6); o.rotation.y = -2.47; o.name = 'letters'; o.updateMatrixWorld(true); group.add(o); };
  // on the grey hall of the Parktheater, towards the street: the first letter and the heart, then the name
  const theatre = () => { const nx = 0.735, nz = -0.678, at = (u: number, m: THREE.Mesh) => { m.position.set(747.3 - nz * u + nx * 0.8, 24.0, 1418.1 + nx * u + nz * 0.8); m.rotation.y = Math.atan2(nx, nz); m.name = 'letters'; group.add(m); }; at(9.6, lettering('PARKTHEATER', 16, 2.55, null, '#eef0f0', 0.6)); at(20.6, lettering('I', 1.3, 2.55, null, '#eef0f0', 0.6)); at(18.9, lettering('♥', 2.5, 2.5, null, '#d8242b', 0.7)); };
  const steps = [put('evoluon', EVO.x, EVO.z, 0.09, 2.71, evoluon), evoName, theatre, put('evomast', EVO_MAST.x, EVO_MAST.z, 0, hf.at(EVO_MAST.x, EVO_MAST.z + 3), evoMast), put('church', CAT.x, CAT.z, CAT.yaw, 1.26, church), put('hovenring', HOV.x, HOV.z, 0, hf.at(HOV.x, HOV.z), (g, l) => hovenring(g, l, deck)), put('blob', BLOB.x, BLOB.z, 0, hf.at(BLOB.x, BLOB.z), blob), () => { const m = blobMat(hf.at(BLOB.x, BLOB.z)); at.blob.group.traverse((o) => { const q = o as THREE.Mesh; if (q.isMesh && (q.material as THREE.Material).name === 'glass') q.material = m; }); }, put('pins', 494, -405, 0.4, hf.at(494, -405), flyingPins), put('station', STN.x, STN.z, STN.yaw, hf.at(449, -58), station), put('museumclock', 580.16, 804.32, -0.466, 15.6, museumClock),
    () => { const y = hf.at(449, -58), c = Math.cos(STN.yaw), n = Math.sin(STN.yaw); const add = (m: THREE.Mesh, u: number, v: number, w: number) => { m.position.set(STN.x + c * u + n * w, y + v, STN.z - n * u + c * w); m.rotation.y = STN.yaw; m.name = 'letters'; group.add(m); }; add(lettering('Eindhoven Centraal', 20, 2.2, null, '#fbfbf8', 1.2), 2.3, 13.45, 2.46); }];
  group.add(sq.group, air.group); steps.push(...sq.steps, ...air.steps, () => { group.add(busStation(hf, ph, lm)); }, () => { group.add(klokgebouw(hf, lm)); }, () => { group.add(trudoTower(), vestedaTower()); }, () => { const c = cityHall(hf); group.add(c.group); ph.addStatic(c.geo.colliderGeometry(), 'lm-cityhall'); }, () => { men = new Statues(hf, ph); group.add(men.group); }); let men: Statues | null = null; let seats: THREE.InstancedMesh | null = null;
  steps.push(() => { const m = new THREE.Matrix4().makeRotationY(STAD.yaw).setPosition(STAD.x, STAD.y, STAD.z); let y = -1e9; for (let i = -50; i <= 50; i += 10) for (let j = -30; j <= 30; j += 10) { const p = V(i, 0, j).applyMatrix4(m); y = Math.max(y, hf.at(p.x, p.z)); } const s = buildStadium(y - STAD.y + 0.05); const o = s.visual.build(); o.add(s.extra, s.seats); o.position.set(STAD.x, STAD.y, STAD.z); o.rotation.y = STAD.yaw; o.name = 'stadium'; o.updateMatrixWorld(true); group.add(o); const cg = s.visual.colliderGeometry(); cg.applyMatrix4(m); ph.addStatic(cg, 'lm-stadium'); seats = s.seats; at.stadium = { name: 'stadium', group: o, x: STAD.x, y: STAD.y, z: STAD.z, yaw: STAD.yaw }; for (const [a, b, d] of s.lamps) { const p = V(a, b, d).applyMatrix4(m); lm.add(p.x, p.z, 18, 1.1, c.set(0xf2f7ff)); } });
  return { group, at, steps, update: (p, dt) => { sq.update(p); air.update(p, dt); klokTick(); men?.update(p); if (seats) seats.visible = Math.hypot(p.x - STAD.x, p.z - STAD.z) < 210; } };
}
/** surveyed deck heights every 45 degrees */
/** height of the cycle deck at an angle around the pylon */
export const hovDeck = (a: number) => { const n = DECK.length, k = (((a / 6.28319) * n) % n + n) % n, i = Math.floor(k); return lerp(DECK[i], DECK[(i + 1) % n], k - i); };
/** highest walkable surface of the ring, measured every 11.25 degrees */
const DECK = [7.54,7.52,7.51,7.52,7.49,7.47,7.49,7.76,7.85,7.99,8.1,8.2,8.23,8.14,7.95,7.7,7.41,7.35,7.22,7.18,7.22,7.23,7.41,7.61,7.83,8.04,8.13,8.18,8.22,8.1,7.93,7.74];
const HOVH = [7.54,7.49,7.85,8.23,7.41,7.22,7.83,8.22]; void G; void L_TRANS; void railing;
