import * as THREE from 'three';
import type { Physics } from '../game/physics';
import type { Heightfield } from './heightfield';
import type { LampMap } from './props';
import { Geo } from './geo';
import { BAYS } from './busstation-data';

/** The bus station north of the railway station (Neckerspoel): narrow platforms B to M with a railing and posters, a white tube across all of
 * them that carries a departure board for each, hung from two masts, and the ramp up to the bridge that every bus leaves by. */
type P2 = [number, number];
const O = { x: 340, z: -238 };
/** the bays run along U (towards the station), V points from a platform to the bus beside it */
const U: P2 = [0.225, 0.974], V: P2 = [0.974, -0.225];
const u = (p: P2) => p[0] * U[0] + p[1] * U[1], v = (p: P2) => p[0] * V[0] + p[1] * V[1], back = (a: number, b: number): P2 => [a * U[0] + b * V[0], a * U[1] + b * V[1]];
/** the tube: where it crosses the bays */
const TUBE: P2 = [320.3, -227], LEFT = -14.6, RIGHT = 57.6, HIGH = 4.55;
/** the way up: middle of the road with the scanned height, east part first */
const RAMP: [number, number, number][][] = [[[302.2, -264.8, 2.78], [307, -266, 2.55], [314, -268, 2.17], [322, -270.6, 1.77], [329, -272.8, 1.5], [337, -275, 1.05], [345, -277.6, 0.6], [350, -279, 0.42]], [[263, -254.7, 2.1], [266, -255.6, 2.35], [270, -256.6, 2.47], [275, -257.6, 2.65], [279, -258.5, 2.76]]];

export interface Bay { letter: string; /** middle of the platform */ x: number; z: number; /** places to stand and wait */ wait: P2[] }
export const bays: Bay[] = Object.entries(BAYS).map(([letter, r]) => { const a = r.map(u), b = r.map(v), u0 = Math.min(...a), u1 = Math.max(...a), v1 = (Math.min(...b) + Math.max(...b)) / 2 - 0.3; const m = back((u0 + u1) / 2, v1); return { letter, x: m[0], z: m[1], wait: [0.62, 0.7, 0.8, 0.87, 0.5].map((q) => back(u0 + (u1 - u0) * q, v1)) }; });
/** the letter of the platform at a stop */
export const bayAt = (x: number, z: number) => { const p: P2 = [x, z]; for (const [k, r] of Object.entries(BAYS)) { const b = r.map(v), a = r.map(u); if (v(p) > Math.min(...b) - 0.4 && v(p) < Math.max(...b) + 0.4 && u(p) > Math.min(...a) - 2 && u(p) < Math.max(...a) + 2) return k; } return ''; };

const CW = 170, CH = 430; let sheet: { c: CanvasRenderingContext2D; t: THREE.CanvasTexture } | null = null;
function canvas() { if (sheet) return sheet; const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return (sheet = { c: c.getContext('2d')!, t }); }
/** writes the next departures on the boards: for every platform line, destination and time */
export function writeBoards(rows: (letter: string) => [string, string, string][]) {
  const { c, t } = canvas(); c.fillStyle = '#050607'; c.fillRect(0, 0, 1024, 1024); c.textBaseline = 'middle';
  bays.forEach((b, i) => { const x = (i % 6) * CW, y = Math.floor(i / 6) * CH, R = rows(b.letter).slice(0, 4); c.save(); c.beginPath(); c.rect(x, y, CW, CH); c.clip(); c.fillStyle = '#0c0e10'; c.fillRect(x + 5, y + 5, CW - 10, CH / 2 - 9); c.fillRect(x + 5, y + CH / 2 + 4, CW - 10, CH / 2 - 9);
    R.forEach(([ref, to, at], k) => { const q = y + 14 + k * (CH / 4); c.fillStyle = '#ffb52e'; c.textAlign = 'center'; c.font = '700 34px Arial, sans-serif'; c.fillText(ref, x + CW / 2, q + 14); c.font = '600 18px Arial, sans-serif'; const w = to.split(/[ ,]+/), l = ['', '']; for (const s of w) { const n = c.measureText(l[0] + ' ' + s).width < CW - 22 && !l[1] ? 0 : 1; l[n] = (l[n] + ' ' + s).trim(); } c.fillText(l[0], x + CW / 2, q + 42, CW - 18); c.fillText(l[1] ? l[1] : at, x + CW / 2, q + 62, CW - 18); if (l[1]) c.fillText(at, x + CW / 2, q + 82); }); c.restore(); }); t.needsUpdate = true;
}

export function busStation(hf: Heightfield, ph: Physics, lm: LampMap) {
  const y0 = hf.at(O.x, O.z), at = (p: P2) => hf.at(p[0], p[1]) - y0, L = (p: P2): P2 => [p[0] - O.x, p[1] - O.z], g = new Geo(), yaw = Math.atan2(V[0], V[1]) - Math.PI / 2; g.sleek = true; const P = (p: P2, y: number) => new THREE.Vector3(p[0] - O.x, y, p[1] - O.z);
  const tube = (s: number): P2 => [TUBE[0] + V[0] * s, TUBE[1] + V[1] * s], tu = u(TUBE), tv = v(TUBE);
  const uv: number[] = [], pos: number[] = [], idx: number[] = []; const posters: [THREE.Vector3, number][] = [];
  bays.forEach((b, i) => {
    const r = BAYS[b.letter], vs = r.map(v), us = r.map(u), v0 = Math.min(...vs), v1 = Math.max(...vs), u0 = Math.min(...us), u1 = Math.max(...us), w = v0 + (v1 - v0) * 0.24;
    // the kerbed strip; the bus stands close beside it, so it ends a little earlier than on the map
    const out = r.map((p): P2 => back(u(p), Math.min(v(p), v1 - 0.85))), y = Math.max(...out.map(at)); g.use('concrete', 0xb4b1a9); g.slab(out.map(L), y - 0.35, 0.49); g.solid = false; g.use('plaster', 0xe3e1d8); { const e = v1 - 1.0, a: P2 = back(u0 + 1.5, e), c: P2 = back(u1 - 1.5, e); g.strut(P(a, y + 0.142), P(c, y + 0.142), 0.05, 8, { square: true }); } g.solid = true;
    // railing on the far side
    g.use('metal', 0x24282b); for (let s = u0 + 2; s < u1 - 2.4; s += 2.1) { const p = back(s, w); g.cyl(p[0] - O.x, y + 0.1, p[1] - O.z, 0.03, 0.03, 0.98, 8); } for (const h of [0.6, 1.08]) g.strut(P(back(u0 + 2, w), y + h), P(back(u0 + 2 + 2.1 * Math.floor((u1 - u0 - 4.4) / 2.1), w), y + h), 0.028);
    // two frames with a poster
    for (const s of [u0 + 4.6, u1 - 4.2]) { const p = back(s, w); g.with(p[0] - O.x, y + 0.14, p[1] - O.z, yaw + Math.PI / 2, () => { g.use('metal', 0x3a4044); g.box(0, 0.42, 0, 1.3, 1.95, 0.13); g.box(0, 0, 0, 1.0, 0.42, 0.09); }); for (const q of [-1, 1]) posters.push([P(back(s, w + q * 0.072), y + 0.14 + 1.395), q]); }
    // the board on the tube, letter below it
    const m = tube((v0 + v1) / 2 - tv), base = at(m) + HIGH; g.with(m[0] - O.x, base + 0.24, m[1] - O.z, yaw, () => { g.solid = false; g.use('plaster', 0xf1f2f0); for (const q of [-0.64, 0.64]) g.box(q, 0, 0, 0.09, 3.1, 0.2); for (const q of [0, 1.5, 3.0]) g.box(0, q, 0, 1.2, 0.1, 0.2); g.use('metal', 0x17191b); g.box(0, 0.05, 0, 1.2, 2.95, 0.12); g.use('metal', 0x9ba1a4); for (const q of [-0.55, 0.55]) g.cyl(q, 3.1, 0, 0.015, 0.015, hang((v0 + v1) / 2 - tv + q) - HIGH - 3.34, 6); g.solid = true; });
    for (const q of [1, -1]) { const n = pos.length / 3, U0 = (i % 6) * CW / 1024, U1 = U0 + CW / 1024, V0 = 1 - (Math.floor(i / 6) * CH) / 1024, V1 = V0 - CH / 1024; for (const [a, h, s, t] of [[-0.57, 0.3, U0, V1], [0.57, 0.3, U1, V1], [0.57, 3.2, U1, V0], [-0.57, 3.2, U0, V0]]) { const c = tube((v0 + v1) / 2 - tv + a * q); pos.push(c[0] + U[0] * 0.075 * q - O.x, base + h, c[1] + U[1] * 0.075 * q - O.z); uv.push(s, t); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); }
    const s = plate(b.letter); for (const q of [1, -1]) { const k = new THREE.Mesh(LET, s); k.position.copy(P([m[0] + U[0] * 0.21 * q, m[1] + U[1] * 0.21 * q], base)); k.rotation.y = yaw + (q < 0 ? Math.PI : 0); letters.push(k); }
  });
  // tube, masts with their lamps, the rope and its stays
  g.solid = false; g.use('plaster', 0xf4f5f3); const E0 = tube(LEFT), E1 = tube(RIGHT), a0 = at(E0), a1 = at(E1); g.strut(P(E0, a0 + HIGH), P(E1, a1 + HIGH), 0.17); for (let s = LEFT + 6; s < RIGHT - 3; s += 11.6) { const a = tube(s - 0.12), b = tube(s + 0.12), h = a0 + (a1 - a0) * ((s - LEFT) / (RIGHT - LEFT)) + HIGH; g.strut(P(a, h), P(b, h), 0.215); }
  for (const e of [E0, E1]) { const y = at(e); g.solid = true; g.cyl(e[0] - O.x, y - 0.3, e[1] - O.z, 0.2, 0.13, 14.4, 16); g.use('concrete', 0x8f8f8b); g.cyl(e[0] - O.x, y - 0.3, e[1] - O.z, 0.42, 0.42, 0.5, 16); g.solid = false; g.use('plaster', 0xf4f5f3); for (let k = 0; k < 6; k++) { const t = (k * Math.PI) / 3, c = Math.cos(t), s = Math.sin(t); g.strut(new THREE.Vector3(e[0] - O.x, y + 14, e[1] - O.z), new THREE.Vector3(e[0] - O.x + c * 1.15, y + 14.1, e[1] - O.z + s * 1.15), 0.035); g.cyl(e[0] - O.x + c * 1.3, y + 13.9, e[1] - O.z + s * 1.3, 0.24, 0.18, 0.22, 12); }
    g.shadow = false; g.use('plaster', 0xfff1d8, 1.7); for (let k = 0; k < 6; k++) { const t = (k * Math.PI) / 3; g.cyl(e[0] - O.x + Math.cos(t) * 1.3, y + 13.87, e[1] - O.z + Math.sin(t) * 1.3, 0.2, 0.2, 0.03, 12); } g.shadow = true; lm.add(e[0], e[1], 26, 0.75, new THREE.Color(0xffe9c8)); g.use('metal', 0xa9afb2); const q = e === E0 ? -1 : 1; for (const s of [-1, 1]) g.strut(P(e, y + 13.6), P([e[0] + U[0] * s * 7 + V[0] * q * 1.2, e[1] + U[1] * s * 7 + V[1] * q * 1.2], y), 0.016); g.use('plaster', 0xf4f5f3); }
  for (const s of [8, 24, 40]) { const p = tube(s); lm.add(p[0], p[1], 15, 0.5, new THREE.Color(0xffe9c8)); }
  g.use('metal', 0xa9afb2); for (let s = LEFT; s < RIGHT - 0.1; s += (RIGHT - LEFT) / 24) { const t = s + (RIGHT - LEFT) / 24; g.strut(P(tube(s), a0 + hang(s)), P(tube(t), a0 + hang(t)), 0.022); } g.solid = true;
  // the ramp's own surface, smooth where the ground of the map has steps of two metres
  const ry: number[] = [], ri: number[] = [], rt: number[] = []; for (const way of RAMP) { let s = 0; way.forEach(([x, z, y], i) => { const a = way[Math.max(0, i - 1)], b = way[Math.min(way.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, n = ry.length / 3; if (i) s += Math.hypot(x - way[i - 1][0], z - way[i - 1][1]); for (const q of [-4.4, 4.4]) { ry.push(x + nx * q - O.x, y + 0.03 - y0, z + nz * q - O.z); rt.push(q / 4, s / 4); } if (i) ri.push(n - 2, n, n - 1, n - 1, n, n + 1); }); }
  const road = new THREE.BufferGeometry(); road.setAttribute('position', new THREE.Float32BufferAttribute(ry, 3)); road.setAttribute('uv', new THREE.Float32BufferAttribute(rt, 2)); road.setIndex(ri); road.computeVertexNormals(); if (road.attributes.normal.getY(0) < 0) { for (let i = 0; i < ri.length; i += 3) [ri[i], ri[i + 1]] = [ri[i + 1], ri[i]]; road.setIndex(ri); road.computeVertexNormals(); }
  const o = g.build(); o.name = 'neckerspoel'; const way = new THREE.Mesh(road, new THREE.MeshStandardMaterial({ map: asphalt(), roughness: 0.94 })); way.receiveShadow = true; o.add(way, ...letters);
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); bg.setIndex(idx); writeBoards(() => []); o.add(new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ map: canvas().t })));
  const pg = new THREE.PlaneGeometry(1.16, 1.75), pm = [0, 1, 2, 3].map(poster); posters.forEach(([p, q], i) => { const k = new THREE.Mesh(pg, pm[(i * 7 + (i >> 2)) % 4]); k.position.copy(p); k.rotation.y = yaw + (q > 0 ? Math.PI / 2 : -Math.PI / 2); o.add(k); });
  o.position.set(O.x, y0, O.z); o.updateMatrixWorld(true); const c = g.colliderGeometry(); c.applyMatrix4(o.matrixWorld); ph.addStatic(c, 'neckerspoel'); const rc = new THREE.BufferGeometry(); rc.setAttribute('position', road.attributes.position.clone()); rc.setIndex(ri); rc.applyMatrix4(o.matrixWorld); ph.addStatic(rc, 'neckerspoel'); letters.length = 0; return o;
}
/** height of the rope above the ground, s metres along the tube */
function hang(s: number) { const t = (s - LEFT) / (RIGHT - LEFT); return 13.4 - 4.3 * (1 - (2 * t - 1) ** 2); }
const letters: THREE.Mesh[] = [], LET = new THREE.PlaneGeometry(0.3, 0.3);
function plate(s: string) { const c = document.createElement('canvas'); c.width = c.height = 64; const k = c.getContext('2d')!; k.fillStyle = '#f4f5f3'; k.fillRect(0, 0, 64, 64); k.fillStyle = '#111'; k.font = '700 54px Arial, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(s, 32, 35); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }); }
/** grey tar with grit, wheel tracks and a few mended cracks; one tile is 4 m */
function asphalt() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const k = c.getContext('2d')!; k.fillStyle = '#6b6a68'; k.fillRect(0, 0, 512, 512); let n = 7; const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) { const x = r() * 512, y = r() * 512, q = 40 + r() * 90, g = k.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, r() < 0.5 ? 'rgba(40,40,40,.16)' : 'rgba(150,146,138,.13)'); g.addColorStop(1, 'rgba(0,0,0,0)'); k.fillStyle = g; for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { k.setTransform(1, 0, 0, 1, dx, dy); k.fillRect(x - q, y - q, q * 2, q * 2); } } k.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < 26000; i++) { const v = 60 + r() * 110; k.fillStyle = `rgba(${v},${v},${v - 4},.5)`; k.fillRect(r() * 512, r() * 512, 1.6, 1.6); } k.strokeStyle = 'rgba(38,38,38,.55)'; k.lineWidth = 2; for (let i = 0; i < 2; i++) { let x = 90 + r() * 330, y = 60 + r() * 160; k.beginPath(); k.moveTo(x, y); for (let j = 0; j < 9; j++) k.lineTo((x += (r() - 0.5) * 34), (y += 14 + r() * 14)); k.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** made-up posters: no real brands */
function poster(i: number) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 384; const k = c.getContext('2d')!, [a, b, t, s] = [['#13294b', '#f2a03d', 'LICHTSTAD', 'elke avond aan'], ['#7a1f3d', '#ffd9c7', 'VAN GOGH', 'fietspad bij nacht'], ['#0f5c4a', '#d8f3e2', 'DOMMEL', 'wandel langs het water'], ['#2b2b30', '#ffcf33', 'NIGHT SHIFT', 'live op Stratumseind']][i]; const q = k.createLinearGradient(0, 0, 0, 384); q.addColorStop(0, a); q.addColorStop(1, '#000'); k.fillStyle = q; k.fillRect(0, 0, 256, 384);
  k.fillStyle = b; for (let j = 0; j < 9; j++) { k.globalAlpha = 0.25 + j * 0.07; k.beginPath(); if (i % 2) k.arc(128, 170, 104 - j * 11, 0, 7); else k.rect(26 + j * 12, 80 + j * 13, 204 - j * 24, 8); k.fill(); } k.globalAlpha = 1; k.textAlign = 'center'; k.font = '800 33px Arial, sans-serif'; k.fillText(t, 128, 52, 230); k.font = '500 20px Arial, sans-serif'; k.fillText(s, 128, 348, 230); const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: x, roughness: 0.35, emissiveMap: x, emissive: 0xffffff, emissiveIntensity: 0.12 });
}
