import { touchMode } from '../core/touch-mode';
import { relist, thin } from '../render/thin';
import * as THREE from 'three';
import { makeMat } from '../render/material';
import { mulberry } from '../core/noise';
import { CREW, type Cabin } from './crew';
import type { Lod } from './scatter';

/**
 * Cars at real dimensions, built from the lines a car is drawn with: an outline seen from above, a side section with a
 * shoulder crease, a bonnet with its own creases, a glasshouse with tumblehome and a crowned roof. Wheel arches have lips,
 * wheels are modelled, and what sits behind glass (seats, wheel, driver, lamp reflectors, grille) is ray-traced in the
 * fragment shader, so it has real depth from every side. Number plates are printed sheet metal: they never glow.
 */
type P2 = [number, number];
export interface Car {
  L: number; W: number; ax: P2; wr: number; sill: number;
  /** centre line seen from the side: bonnet, roof, boot (z, y), front = -z */ hood: P2[]; roof: P2[]; deck: P2[]; top: P2[];
  /** plan corners: front rx, rz, bow, rear rx, rz, bow */ plan: [number, number, number, number, number, number];
  roofW: number; /** windscreen bow, corner; rear window bow, corner */ glass: [number, number, number, number];
  B: number; C: number; /** side glass: front inset, rear end at the belt, rear slope */ win: [number, number, number];
  /** head and tail lamps: arc from the middle, height, half width, half height, slant */ hl: [number, number, number, number, number]; tl: [number, number, number, number, number];
  /** grille half width, height, half height; lower intake height */ gr: [number, number, number, number]; plateR: number; seat: number; rim: number; round?: number; sh?: number;
  clad?: boolean; blank?: boolean; rails?: boolean; ev?: boolean; taxi?: boolean; post?: boolean; tint?: number;
  /** 1 upright grille with bright slats, 2 low wide mouth with mesh, 3 tall mesh grille */ face?: number; two?: boolean; /** rim against tyre radius */ rr?: number; /** depth of the lines along the flank */ line?: number; /** engine against an ordinary car */ pow?: number; name?: [string, string];
  /** how it sounds, 'car' when left out */ voice?: 'car' | 'ev' | 'van';
}
const car = (c: Omit<Car, 'top'>): Car => ({ ...c, top: [[-c.L / 2, c.hood[0][1] - 0.12], ...c.hood, ...c.roof, ...c.deck, [c.L / 2, c.deck[c.deck.length - 1][1] - 0.12]] });
const ESTATE: Omit<Car, 'top'> = { L: 4.70, W: 1.83, ax: [-1.45, 1.30], wr: 0.332, sill: 0.17, hood: [[-2.25, 0.735], [-2.0, 0.825], [-1.6, 0.905], [-1.16, 0.975]], roof: [[-0.40, 1.385], [-0.05, 1.435], [0.5, 1.46], [1.3, 1.445], [1.98, 1.385]], deck: [[2.18, 1.03], [2.26, 0.985]], plan: [0.50, 0.46, 0.10, 0.30, 0.26, 0.05], roofW: 0.575, glass: [0.20, 0.08, 0.05, 0.10], B: 0.12, C: 1.02, win: [0.10, 1.86, 0.55], hl: [0.80, 0.665, 0.215, 0.050, 0.10], tl: [0.72, 0.905, 0.24, 0.055, 0.02], gr: [0.46, 0.645, 0.048, 0.30], plateR: 0.80, seat: 0.55, rim: 1, rails: true, tint: 0.4 };
export const CARS: Car[] = [
  car({ L: 4.28, W: 1.79, ax: [-1.27, 1.35], wr: 0.318, sill: 0.17, hood: [[-2.03, 0.745], [-1.8, 0.83], [-1.42, 0.915], [-1.02, 0.985]], roof: [[-0.29, 1.395], [0.05, 1.45], [0.5, 1.47], [1.1, 1.45], [1.62, 1.39]], deck: [[1.90, 1.03], [2.01, 0.985]], plan: [0.48, 0.44, 0.09, 0.32, 0.28, 0.05], roofW: 0.575, glass: [0.19, 0.08, 0.05, 0.10], B: 0.14, C: 0.98, win: [0.10, 1.34, 0.50], hl: [0.77, 0.675, 0.20, 0.055, 0.10], tl: [0.70, 0.90, 0.20, 0.072, 0.04], gr: [0.45, 0.66, 0.030, 0.31], plateR: 0.56, seat: 0.56, rim: 0 }),
  car(ESTATE),
  car({ L: 4.42, W: 1.85, ax: [-1.30, 1.36], wr: 0.355, sill: 0.23, hood: [[-2.10, 0.90], [-1.88, 0.985], [-1.5, 1.05], [-1.12, 1.105]], roof: [[-0.42, 1.55], [-0.05, 1.605], [0.45, 1.63], [1.1, 1.61], [1.70, 1.55]], deck: [[1.97, 1.16], [2.08, 1.11]], plan: [0.44, 0.40, 0.08, 0.30, 0.26, 0.05], roofW: 0.60, glass: [0.18, 0.08, 0.05, 0.10], B: 0.12, C: 1.00, win: [0.10, 1.42, 0.55], hl: [0.80, 0.835, 0.19, 0.042, 0.08], tl: [0.72, 1.03, 0.22, 0.06, 0.02], gr: [0.52, 0.76, 0.085, 0.38], plateR: 0.86, seat: 0.70, rim: 2, clad: true, rails: true, tint: 0.35 }),
  car({ L: 3.58, W: 1.64, ax: [-1.14, 1.20], wr: 0.290, sill: 0.16, hood: [[-1.68, 0.765], [-1.5, 0.855], [-1.22, 0.93], [-0.94, 0.99]], roof: [[-0.33, 1.415], [0.0, 1.475], [0.4, 1.495], [0.9, 1.475], [1.34, 1.42]], deck: [[1.58, 1.04], [1.67, 0.995]], plan: [0.44, 0.36, 0.09, 0.28, 0.24, 0.05], roofW: 0.545, glass: [0.18, 0.08, 0.04, 0.09], B: 0.26, C: 1.02, win: [0.09, 1.12, 0.42], hl: [0.70, 0.70, 0.145, 0.088, 0.14], tl: [0.62, 0.88, 0.09, 0.115, 0.0], gr: [0.36, 0.665, 0.022, 0.33], plateR: 0.54, seat: 0.58, rim: 3, round: 0.75 }),
  car({ L: 4.95, W: 1.92, ax: [-1.60, 1.42], wr: 0.338, sill: 0.20, hood: [[-2.36, 0.985], [-2.18, 1.065], [-1.92, 1.13], [-1.66, 1.175]], roof: [[-0.86, 1.83], [-0.5, 1.905], [0.3, 1.955], [1.4, 1.955], [2.26, 1.90]], deck: [[2.375, 1.10], [2.41, 1.06]], plan: [0.40, 0.34, 0.09, 0.10, 0.10, 0.03], roofW: 0.76, glass: [0.18, 0.08, 0.02, 0.07], B: -0.14, C: 1.2, win: [0.12, -0.20, 0.0], hl: [0.78, 0.885, 0.165, 0.085, 0.16], tl: [0.86, 1.05, 0.055, 0.23, 0.0], gr: [0.50, 0.84, 0.055, 0.40], plateR: 0.62, seat: 0.86, rim: 4, blank: true, sh: 0.4, voice: 'van' }),
  car({ L: 4.72, W: 1.86, ax: [-1.46, 1.42], wr: 0.338, sill: 0.16, hood: [[-2.24, 0.70], [-2.0, 0.80], [-1.6, 0.885], [-1.18, 0.95]], roof: [[-0.22, 1.375], [0.1, 1.43], [0.45, 1.445], [0.8, 1.42], [1.10, 1.355]], deck: [[1.78, 1.075], [2.0, 1.06], [2.22, 1.035]], plan: [0.52, 0.48, 0.11, 0.36, 0.34, 0.07], roofW: 0.565, glass: [0.22, 0.09, 0.12, 0.12], B: 0.20, C: 1.00, win: [0.10, 1.40, 0.95], hl: [0.80, 0.65, 0.20, 0.042, 0.16], tl: [0.70, 0.90, 0.22, 0.050, 0.05], gr: [0.0, 0.62, 0.0, 0.28], plateR: 0.78, seat: 0.54, rim: 5, ev: true, voice: 'ev' }),
  car({ L: 3.96, W: 1.78, ax: [-1.28, 1.30], wr: 0.325, sill: 0.17, hood: [[-1.88, 0.825], [-1.72, 0.90], [-1.42, 0.95], [-1.10, 0.995]], roof: [[-0.52, 1.43], [-0.15, 1.485], [0.3, 1.50], [0.95, 1.485], [1.46, 1.435]], deck: [[1.76, 1.07], [1.86, 1.02]], plan: [0.32, 0.28, 0.06, 0.24, 0.20, 0.04], roofW: 0.60, glass: [0.15, 0.08, 0.04, 0.09], B: 0.10, C: 0.98, win: [0.09, 1.20, 0.55], hl: [0.70, 0.735, 0.135, 0.072, 0.0], tl: [0.74, 0.86, 0.075, 0.150, 0.0], gr: [0.0, 0.70, 0.0, 0.31], plateR: 0.56, seat: 0.60, rim: 6, ev: true, voice: 'ev' }),
  car({ L: 5.93, W: 2.02, ax: [-1.96, 1.70], wr: 0.345, sill: 0.24, hood: [[-2.84, 1.05], [-2.72, 1.13], [-2.52, 1.20], [-2.32, 1.25]], roof: [[-1.50, 2.24], [-1.1, 2.50], [-0.6, 2.60], [1.4, 2.62], [2.80, 2.58]], deck: [[2.885, 1.18], [2.91, 1.14]], plan: [0.36, 0.30, 0.09, 0.08, 0.08, 0.02], roofW: 0.86, glass: [0.16, 0.08, 0.01, 0.06], B: -0.80, C: 1.2, win: [0.12, -0.86, 0.0], hl: [0.86, 0.93, 0.135, 0.115, 0.10], tl: [0.95, 1.00, 0.045, 0.26, 0.0], gr: [0.56, 0.92, 0.085, 0.42], plateR: 0.66, seat: 0.98, rim: 4, blank: true, sh: 0.3, post: true, voice: 'van' }),
  car({ ...ESTATE, taxi: true, ev: true, gr: [0, 0.645, 0, 0.30], rails: false, rim: 5, voice: 'ev' }),
  car({ L: 5.22, W: 1.92, ax: [-1.72, 1.42], wr: 0.362, sill: 0.17, hood: [[-2.50, 0.80], [-2.26, 0.905], [-1.75, 0.985], [-1.16, 1.045]], roof: [[-0.20, 1.425], [0.14, 1.48], [0.55, 1.50], [1.0, 1.485], [1.44, 1.425]], deck: [[2.02, 1.13], [2.26, 1.12], [2.48, 1.085]], plan: [0.44, 0.40, 0.07, 0.34, 0.32, 0.06], roofW: 0.60, glass: [0.20, 0.09, 0.10, 0.12], B: 0.30, C: 1.20, win: [0.10, 1.62, 0.80], hl: [0.77, 0.745, 0.19, 0.046, 0.08], tl: [0.62, 0.965, 0.27, 0.036, 0.03], gr: [0.37, 0.715, 0.135, 0.33], plateR: 0.70, seat: 0.57, rim: 7, rr: 0.76, face: 1, tint: 0.3, line: 1.25, pow: 1.25 }),
  car({ L: 4.52, W: 1.90, ax: [-1.36, 1.28], wr: 0.345, sill: 0.13, hood: [[-2.13, 0.625], [-1.92, 0.725], [-1.48, 0.835], [-0.84, 0.92]], roof: [[0.02, 1.235], [0.24, 1.28], [0.5, 1.295], [0.8, 1.275], [1.04, 1.23]], deck: [[1.84, 0.985], [2.0, 0.985], [2.17, 0.955]], plan: [0.56, 0.50, 0.12, 0.42, 0.36, 0.08], roofW: 0.525, glass: [0.24, 0.09, 0.14, 0.12], B: 0.62, C: 1.02, win: [0.09, 1.28, 0.95], hl: [0.75, 0.640, 0.17, 0.040, 0.18], tl: [0.60, 0.845, 0.32, 0.026, 0.03], gr: [0.44, 0.45, 0.080, 0.24], plateR: 0.56, seat: 0.42, rim: 8, rr: 0.80, face: 2, tint: 0.5, line: 1.5, two: true, pow: 1.5 }),
  car({ L: 5.05, W: 2.00, ax: [-1.55, 1.42], wr: 0.392, sill: 0.30, hood: [[-2.42, 1.02], [-2.2, 1.115], [-1.75, 1.165], [-1.26, 1.20]], roof: [[-0.55, 1.755], [-0.2, 1.81], [0.5, 1.83], [1.3, 1.81], [2.02, 1.745]], deck: [[2.31, 1.23], [2.42, 1.18]], plan: [0.34, 0.30, 0.06, 0.22, 0.20, 0.04], roofW: 0.70, glass: [0.16, 0.08, 0.04, 0.09], B: 0.04, C: 1.04, win: [0.10, 1.82, 0.32], hl: [0.80, 0.955, 0.17, 0.046, 0.0], tl: [0.80, 1.06, 0.09, 0.15, 0.0], gr: [0.45, 0.875, 0.105, 0.42], plateR: 0.80, seat: 0.86, rim: 7, rr: 0.74, face: 3, rails: true, tint: 0.28, line: 1.1, pow: 1.25 }),
  car({ L: 3.85, W: 1.66, ax: [-1.22, 1.22], wr: 0.285, sill: 0.17, hood: [[-1.80, 0.73], [-1.62, 0.80], [-1.3, 0.865], [-0.95, 0.925]], roof: [[-0.36, 1.34], [0.0, 1.395], [0.4, 1.41], [1.0, 1.39], [1.42, 1.335]], deck: [[1.74, 0.95], [1.83, 0.90]], plan: [0.28, 0.24, 0.06, 0.22, 0.18, 0.04], roofW: 0.56, glass: [0.12, 0.07, 0.03, 0.08], B: 0.18, C: 0.94, win: [0.08, 1.22, 0.35], hl: [0.60, 0.655, 0.15, 0.062, 0.0], tl: [0.68, 0.80, 0.075, 0.115, 0.0], gr: [0.40, 0.655, 0.045, 0.30], plateR: 0.55, seat: 0.53, rim: 3, clad: false, line: 0.8, pow: 0.8 }),
];
export const TAXI = 8, PARCEL = 7, LIMO = 9, COUPE = 10, LUX = 11, OLD = 12;
/** share of each body in Dutch streets, indexed by the 4 low bits of the variant byte; taxis only drive or wait at the station */
export const CARMIX = [0, 12, 0, 6, 1, 1, 2, 2, 11, 3, 3, 3, 5, 9, 7, 4];
/** which body the variant byte of a parked car stands for: the dear ones share their place with ordinary ones */
export const kindOf = (v: number) => { const k = CARMIX[v & 15], u = v >> 4; return k === LUX ? (u % 5 < 2 ? LUX : 2) : k === LIMO ? (u % 5 < 2 ? LIMO : u % 5 === 2 ? COUPE : 6) : k; };
export const CARCOL = [0x8f9396, 0xa9adb0, 0x3b3f43, 0x15171a, 0x51616d, 0xd7d8d5, 0xe4e4e1, 0x74787c, 0x1a2740, 0x225593, 0x801927, 0xbc3025, 0x3c474c, 0x1b5045, 0xb69b77, 0x527c94];
/** lamps of a moving vehicle, added up in the third number of aMx */
export const LAMP = { left: 1, right: 2, beam: 4, reverse: 8 } as const;

const spl = (T: P2[], x: number) => { const n = T.length; if (x <= T[0][0]) return T[0][1]; if (x >= T[n - 1][0]) return T[n - 1][1]; let i = 0; while (x > T[i + 1][0]) i++; const s = (k: number) => { if (k <= 0 || k >= n - 1) { const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1); return (T[b][1] - T[a][1]) / (T[b][0] - T[a][0]); } const d0 = (T[k][1] - T[k - 1][1]) / (T[k][0] - T[k - 1][0]), d1 = (T[k + 1][1] - T[k][1]) / (T[k + 1][0] - T[k][0]); return d0 * d1 <= 0 ? 0 : (2 * d0 * d1) / (d0 + d1); }; const h = T[i + 1][0] - T[i][0], t = (x - T[i][0]) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * T[i][1] + (t3 - 2 * t2 + t) * h * s(i) + (-2 * t3 + 3 * t2) * T[i + 1][1] + (t3 - t2) * h * s(i + 1); };
const cl = (x: number) => Math.max(0, Math.min(1, x)), ss = (a: number, b: number, x: number) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, t: number) => a + (b - a) * t;
type Pt = { x: number; z: number; nx: number; nz: number; a: number };
type V = [number, number, number];

/** every surface of one body as functions, shared by all levels of detail and by the parts that sit on it */
export function shape(K: Car) {
  const h = K.L / 2, hw = K.W / 2, [rx, rz, bow, qx, qz, bw2] = K.plan, sh = K.sh ?? 1; const cow = K.hood[K.hood.length - 1], hdr = K.roof[0], rr = K.roof[K.roof.length - 1], tl = K.deck[0];
  const [cb, cr, rb, rc] = K.glass; const zA = cow[0] + cb + cr, zD = tl[0] - rb - rc, zHA = hdr[0] + cb * 0.8 + cr, zHD = rr[0] - rb - rc;
  const crown = 0.055 * (0.6 + 0.4 * sh); const hoodY = (x: number, z: number) => { const q = Math.min(1.1, Math.abs(x) / (hw * 0.9)), c = mix(0.40, 0.60, cl((z + h) / (cow[0] + h))) * hw / 0.9; return spl(K.hood, z) + Math.max(0, z - cow[0]) * 0.10 - crown * Math.pow(q, 2.6) + 0.011 * ss(c + 0.05, c - 0.05, Math.abs(x)) * ss(-h + 0.1, -h + 0.6, z); };
  const deckY = (x: number, z: number) => spl(K.deck, z) - 0.03 * sh * Math.pow(Math.abs(x) / hw, 2);
  const taper = (z: number) => 1 - (K.blank ? 0.012 : 0.034) * Math.pow(Math.abs(z - 0.25) / h, 2.4); const TOP = 0.072 * sh + 0.004;
  const bF = hoodY(hw - TOP, zA), bR = deckY(hw - TOP, zD); const belt = (z: number) => mix(bF, bR, cl((z - zA) / (zD - zA)));
  const pt = (x: number, z: number): Pt => ({ x: x * taper(z), z, nx: 0, nz: 0, a: 0 });
  /** outline from the middle of the nose to the middle of the tail */
  const outline = (n: [number, number, number, number, number]): Pt[] => {
    const o: Pt[] = [], xf = hw - rx, xr = hw - qx; const e = 2 / 2.35; for (let i = 0; i < n[0]; i++) { const x = (i / n[0]) * xf; o.push(pt(x, -h + bow * (x / hw) ** 2)); } for (let i = 0; i <= n[1]; i++) { const q = (i / n[1]) * Math.PI / 2, x = xf + rx * Math.pow(Math.sin(q), e); o.push(pt(x, -h + bow * (x / hw) ** 2 + rz * (1 - Math.pow(Math.max(0, Math.cos(q)), e)))); }
    const z0 = -h + bow + rz, z1 = h - bw2 - qz; const Z: number[] = []; for (let i = 1; i < n[2]; i++) Z.push(mix(z0, z1, i / n[2])); for (const q of [zA, zD]) { let b = 0; Z.forEach((z, i) => { if (Math.abs(z - q) < Math.abs(Z[b] - q)) b = i; }); if (q > z0 + 0.02 && q < z1 - 0.02) Z[b] = q; } for (const z of Z) o.push(pt(hw, z));
    for (let i = n[3]; i >= 0; i--) { const q = (i / n[3]) * Math.PI / 2, x = xr + qx * Math.pow(Math.sin(q), e); o.push(pt(x, h - bw2 * (x / hw) ** 2 - qz * (1 - Math.pow(Math.max(0, Math.cos(q)), e)))); } for (let i = n[4] - 1; i >= 0; i--) { const x = (i / n[4]) * xr; o.push(pt(x, h - bw2 * (x / hw) ** 2)); }
    o.forEach((p, i) => { const a = o[Math.max(0, i - 1)], b = o[Math.min(o.length - 1, i + 1)]; let tx = b.x - a.x, tz = b.z - a.z; if (i === 0) tz = 0; if (i === o.length - 1) tz = 0; const l = Math.hypot(tx, tz) || 1; p.nx = tz / l; p.nz = -tx / l; if (i === 0) { p.nx = 0; p.nz = -1; } if (i === o.length - 1) { p.nx = 0; p.nz = 1; } p.a = i ? o[i - 1].a + Math.hypot(p.x - o[i - 1].x, p.z - o[i - 1].z) : 0; }); return o;
  };
  const yN = K.hood[0][1], yD = K.deck[K.deck.length - 1][1], yL = K.sill + 0.02;
  /** section of the lower body at one point of the outline: 16 (inset, height) pairs from the floor to the shoulder */
  const rows = (p: Pt): P2[] => {
    const wf = ss(0.30, 0.95, -p.nz), wr = ss(0.30, 0.95, p.nz), ws = 1 - wf - wr; const xT = (hw - TOP) * taper(p.z); const T = p.z < zA ? hoodY(xT, p.z) : p.z > zD ? mix(belt(zD), deckY(xT, p.z), ss(zD, h - 0.1, p.z)) : belt(p.z); const yc = T - mix(0.075, 0.125, ss(-h + 0.5, 0.6, p.z)) - (K.blank ? 0.02 : 0); const s = K.sill, k = sh;
    const u = (K.blank ? 0.3 : 0.016 * (K.line ?? 1) / 0.016) * ss(0, 0.5, Math.min(Math.abs(p.z - K.ax[0]), Math.abs(p.z - K.ax[1])) - K.wr * 0.9); /* the hollow of the doors runs out before the arches */
    let fl = 0; const S: P2[] = [[0.16, s + 0.03], [0.06, s], [0.028, s + 0.02], [0.012, s + 0.09], [0.013 + 0.010 * u, s + 0.12], [(0.014 + 0.022 * u) * k, mix(s + 0.12, yc, 0.27)], [(0.008 + 0.022 * u) * k, mix(s + 0.12, yc, 0.52)], [(0.003 + 0.013 * u) * k, mix(s + 0.12, yc, 0.76)], [(0.001 + 0.004 * u) * k, mix(s + 0.12, yc, 0.93)], [0, yc - 0.006], [0.002 * k, yc], [0.013 * k, yc + 0.008], [0.026 * k, mix(yc, T, 0.35)], [0.038 * k, mix(yc, T, 0.68)], [0.050 * k, T - 0.018], [TOP, T]]; void fl;
    for (const a of K.ax) for (let i = 2; i < 11; i++) { const d = Math.hypot(p.z - a, S[i][1] - K.wr) - (K.wr + 0.05); fl = 0.019 * Math.exp(-((Math.max(0, d) / 0.085) ** 2)); S[i][0] -= fl; }
    const f = (t: number) => yL + t * (yN - yL); const F: P2[] = [[0.30, yL + 0.02], [0.10, yL], [0.060, yL + 0.025], [0.045, f(0.15)], [0.030, f(0.22)], [0.012, f(0.35)], [0, f(0.50)], [0, f(0.62)], [0.006, f(0.72)], [0.010, f(0.77)], [0.015, f(0.805)], [0.022, f(0.845)], [0.034, f(0.89)], [0.052, f(0.935)], [0.078, f(0.975)], [0.112, hoodY(p.x * 0.9, p.z + 0.112)]];
    const g = (t: number) => yL + 0.04 + t * (yD - yL - 0.04), v = K.blank ? 0.35 : 1; const Q: P2[] = [[0.25, yL + 0.05], [0.09, yL + 0.04], [0.05 * v, g(0.05)], [0.030 * v, g(0.12)], [0.012 * v, g(0.16)], [0, g(0.30)], [0, g(0.41)], [0.003, g(0.475)], [0.012 * v, g(0.505)], [0.036 * v, g(0.525)], [0.043 * v, g(0.56)], [0.045 * v, g(0.64)], [0.052 * v, g(0.76)], [0.064 * v, g(0.88)], [0.080 * v, g(0.965)], [0.110 * v, deckY(p.x * 0.9, p.z - 0.11 * v)]];
    return S.map((q, i) => [q[0] * ws + F[i][0] * wf + Q[i][0] * wr, q[1] * ws + F[i][1] * wf + Q[i][1] * wr] as P2);
  };
  const place = (p: Pt, q: P2): V => [p.x - p.nx * q[0], q[1], p.z - p.nz * q[0]];
  /** half width of the flank at (z, y) */
  const flank = (z: number, y: number) => { const p: Pt = { x: hw * taper(z), z, nx: 1, nz: 0, a: 0 }, R = rows(p); let i = 1; while (i < 14 && R[i + 1][1] < y) i++; const t = cl((y - R[i][1]) / (R[i + 1][1] - R[i][1] || 1)); return p.x - mix(R[i][0], R[i + 1][0], t); };
  // the glasshouse: base ring and roof ring, both walked by s: 0..1 windscreen, 1..2 side, 2..3 rear window
  const baseX = (z: number) => (hw - TOP) * taper(z) - 0.020 * (0.4 + 0.6 * sh), roofX = (z: number) => K.roofW * (1 - 0.05 * Math.pow(Math.max(0, z - 0.3) / 2, 2)) + 0.045; const cor = (q: number) => 1 - Math.pow(Math.max(0, 1 - Math.pow(q, 5)), 0.2);
  const roofC = (z: number) => spl(K.roof, z); const roofY = (x: number, z: number) => roofC(z) - 0.034 * Math.pow(Math.abs(x) / K.roofW, 2.2);
  const base = (s: number): V => { if (s <= 1) { const x = baseX(zA) * s; return [x, hoodY(x, cow[0] + cb * s * s + cr * cor(s)) + 0.004, cow[0] + cb * s * s + cr * cor(s)]; } if (s <= 2) { const z = mix(zA, zD, s - 1); return [baseX(z), belt(z) + 0.004, z]; } const q = 3 - s, x = baseX(zD) * q; return [x, mix(tl[1], belt(zD), q * q * q) + 0.004, tl[0] - rb * q * q - rc * cor(q)]; };
  const cant = (s: number): V => { let x: number, z: number, w = 1; if (s <= 1) { x = roofX(zHA) * s; z = hdr[0] + cb * 0.8 * s * s + cr * cor(s); w = Math.pow(s, 4); } else if (s <= 2) { z = mix(zHA, zHD, s - 1); x = roofX(z); } else { const q = 3 - s; x = roofX(zHD) * q; z = rr[0] - rb * q * q - rc * cor(q); w = Math.pow(q, 4); } return [x, roofC(z) - mix(0.012, 0.082, w), z]; };
  /** a point of the glasshouse wall: f = 0 at the belt, 1 under the roof edge */
  const wall = (s: number, f: number): V => { const a = base(s), b = cant(s), k = 4 * f * (1 - f); const side = s > 1 && s < 2 ? 1 : s <= 1 ? Math.pow(s, 6) : Math.pow(3 - s, 6); const o: V = [mix(a[0], b[0], f) + k * 0.026 * side, mix(a[1], b[1], f) + k * 0.016 * (1 - side), mix(a[2], b[2], f)]; if (s <= 1) o[2] -= k * 0.016 * (1 - side); if (s >= 2) o[2] += k * 0.014 * (1 - side); return o; };
  return { h, hw, zA, zD, zHA, zHD, bF, bR, belt, outline, rows, place, flank, base, cant, wall, roofY, roofC, hoodY, deckY, hdr, rr, tl, cow, TOP, baseX, roofX };
}
type Shape = ReturnType<typeof shape>;

/** alloys, steel covers and aero discs: an outline of one spoke in (angle, radius), repeated */
const RIMS: { n: number; w0: number; w1: number; twin?: number; dish: number; flat?: boolean }[] = [{ n: 5, w0: 0.105, w1: 0.070, dish: 0.022, twin: 0.10 }, { n: 10, w0: 0.050, w1: 0.040, dish: 0.018 }, { n: 5, w0: 0.115, w1: 0.095, dish: 0.028 }, { n: 7, w0: 0.115, w1: 0.150, dish: 0.004, flat: true }, { n: 9, w0: 0.075, w1: 0.105, dish: 0.004, flat: true }, { n: 5, w0: 0.090, w1: 0.170, dish: 0.012 }, { n: 6, w0: 0.120, w1: 0.110, dish: 0.010 }, { n: 10, w0: 0.034, w1: 0.030, dish: 0.020, twin: 0.085 }, { n: 5, w0: 0.070, w1: 0.060, dish: 0.034, twin: 0.17 }];

export function carGeo(kind: number, lod: number) {
  const K = CARS[kind], S = shape(K), { h, hw } = S; const pos: number[] = [], id: number[] = [], aux: number[] = [], nrm: number[] = [], idx: number[] = [];
  /** a grid of points, mirrored to the other side; normals are smooth inside one patch */
  const patch = (G: V[][], X: P2[][], k: number, mirror = true) => {
    const n = G.length, m = G[0].length; const P: number[] = [], I: number[] = []; for (const r of G) for (const q of r) P.push(...q); for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = a + m, d = c + 1; I.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const N = g.attributes.normal.array as Float32Array;
    for (const s of mirror ? [1, -1] : [1]) { const q = pos.length / 3; for (let i = 0; i < n * m; i++) { let nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2]; if (mirror && P[i * 3] < 1e-4) { nx = 0; const l = Math.hypot(ny, nz) || 1; ny /= l; nz /= l; } pos.push(P[i * 3] * s, P[i * 3 + 1], P[i * 3 + 2]); nrm.push(nx * s, ny, nz); id.push(k); if(X.length)aux.push(...X[(i / m) | 0][i % m]);else aux.push(0,0); } for (let i = 0; i < I.length; i += 3) s > 0 ? idx.push(I[i] + q, I[i + 1] + q, I[i + 2] + q) : idx.push(I[i] + q, I[i + 2] + q, I[i + 1] + q); }
  };
  const add = (g: THREE.BufferGeometry, k: number, au: P2 | ((i: number) => P2) = [0, 0]) => { if (!g.attributes.normal) g.computeVertexNormals(); const q = pos.length / 3, c = g.attributes.position.count; pos.push(...(g.attributes.position.array as any)); nrm.push(...(g.attributes.normal.array as any)); for (let i = 0; i < c; i++) { id.push(k); aux.push(...(typeof au === 'function' ? au(i) : au)); } if (g.index) for (const v of g.index.array as any) idx.push(v + q); else for (let i = 0; i < c; i++) idx.push(q + i); };
  // lower body: outline by section
  const O = S.outline(([[10, 12, 66, 9, 9], [4, 5, 26, 4, 4], [2, 3, 9, 2, 2]] as [number, number, number, number, number][])[lod]); const len = O[O.length - 1].a, pick = [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], [1, 3, 4, 6, 8, 10, 11, 13, 14, 15], [1, 6, 10, 14, 15]][lod];
  const R = O.map((p) => { const r = S.rows(p); return pick.map((i) => S.place(p, r[i])); }); patch(R, O.map((p) => pick.map(() => [p.a, len - p.a] as P2)), 0);
  // bonnet, shoulder and boot lid: from the shoulder to the foot of the glass
  const iA = O.reduce((b, p, i) => (p.nx > 0.7 && Math.abs(p.z - S.zA) < Math.abs(O[b].z - S.zA) ? i : b), O.findIndex((p) => p.nx > 0.7)); const iD = O.reduce((b, p, i) => (p.nx > 0.7 && Math.abs(p.z - S.zD) < Math.abs(O[b].z - S.zD) ? i : b), iA);
  const sOf = (i: number) => { const T = R[i][R[i].length - 1]; if (i <= iA) { const f = (k: number) => { const t = R[k][R[k].length - 1]; return t[0] * 0.75 + (t[2] + h) * 0.35; }; return cl((f(i) - f(0)) / (f(iA) - f(0))); } if (i <= iD) return 1 + cl((T[2] - S.zA) / (S.zD - S.zA)); return 2 + cl((i - iD) / (O.length - 1 - iD)); };
  const s1 = O.map((_, i) => sOf(i)); { const m = [9, 4, 2][lod]; const D: V[][] = [], X: P2[][] = []; O.forEach((_, i) => { const T = R[i][R[i].length - 1], B = S.base(s1[i]); const r: V[] = [], x: P2[] = []; for (let j = 0; j <= m; j++) { let t = j / m; if (i < iA) t = t * 0.75 + t * t * 0.25; const X0 = mix(T[0], B[0], t), Z0 = mix(T[2], B[2], t); let y = i <= iA ? mix(S.hoodY(X0, Z0), mix(T[1], B[1], t), ss(0.94, 1.0, s1[i])) : i >= iD ? mix(S.deckY(X0, Z0), mix(T[1], B[1], t), ss(2.4, 2.0, s1[i])) : mix(T[1], B[1], t); if (j === 0) y = T[1]; r.push([X0, y, Z0]); x.push([Math.hypot(X0 - T[0], Z0 - T[2]), Math.hypot(X0 - B[0], Z0 - B[2])]); } D.push(r); X.push(x); }); patch(D, X, 10); }
  // glasshouse walls and roof in one skin
  { const F = [[0, 0.04, 0.12, 0.3, 0.5, 0.7, 0.88, 0.96, 1], [0, 0.12, 0.5, 0.88, 1], [0, 1]][lod], cap = [[0.035, 0.09, 0.2, 0.45, 0.72, 1], [0.05, 0.3, 1], [0.12, 1]][lod]; const W: V[][] = [], X: P2[][] = []; s1.forEach((s) => { const r: V[] = [], x: P2[] = []; for (const f of F) { r.push(S.wall(s, f)); x.push([s, f]); } const c = S.cant(s), zs = Math.max(S.hdr[0] + 0.22, Math.min(S.rr[0] - 0.22, c[2])); cap.forEach((t, j) => { const X0 = c[0] * (1 - t), Z0 = mix(c[2], zs, Math.min(1, t * 1.15)); let y = S.roofY(X0, Z0); if (j === 0 && lod < 2) y = mix(c[1], y, 0.78); r.push([X0, y, Z0]); x.push([s, 1 + t]); }); W.push(r); X.push(x); }); patch(W, X, 11); }
  // floor
  { const f = new THREE.PlaneGeometry(K.W * 0.80, K.L * 0.90); f.rotateX(Math.PI / 2); f.translate(0, K.sill + 0.05, 0); add(f, 5); }
  const Rw = K.wr, Ra = Rw + 0.045; const seg = [32, 14, 8][lod];
  for (const z of K.ax) for (const s of [1, -1]) {
    if (lod < 2) { // wheel house and the lip of the arch
      const well = new THREE.CylinderGeometry(Ra - 0.004, Ra - 0.004, 0.36, lod ? 10 : 22, 1, true, -Math.PI * 0.62, Math.PI * 1.24); well.rotateZ(Math.PI / 2); well.translate(s * (hw - 0.23), Rw, z); const q = well.attributes.position as THREE.BufferAttribute; void q; add(well, 5); const back = new THREE.CircleGeometry(Ra, lod ? 10 : 20); back.rotateY(s * Math.PI / 2); back.translate(s * (hw - 0.40), Rw, z); add(back, 5);
      const n = lod ? 12 : 30, a0 = -Math.asin(cl((Rw - K.sill - 0.015) / Ra)); const cs: P2[] = K.clad ? [[0.075, -0.004], [0.070, 0.010], [0.012, 0.018], [0.002, 0.010], [-0.004, -0.03], [-0.004, -0.10]] : [[0.034, -0.003], [0.022, 0.007], [0.008, 0.010], [0.000, 0.004], [-0.004, -0.03], [-0.004, -0.10]]; const G: V[][] = []; for (let i = 0; i <= n; i++) { const a = mix(a0, Math.PI - a0, i / n), r: V[] = []; for (const [dr, dx] of cs) { const zz = z - Math.cos(a) * (Ra + dr), y = Rw + Math.sin(a) * (Ra + dr); r.push([S.flank(z - Math.cos(a) * (Ra + Math.max(0, dr)), Math.max(K.sill, Rw + Math.sin(a) * (Ra + Math.max(0, dr)))) + dx, y, zz]); } G.push(r); } if (s > 0) { patch(G, G.map((r) => r.map(() => [0, 0] as P2)), K.clad ? 7 : 6); }
    }
    const xo = s * (hw - 0.016), T = K.blank ? 0.215 : 0.205; const rim = Rw * (K.rr ?? 0.72); const tyre: P2[] = lod === 2 ? [[rim, 0], [Rw, 0.01], [Rw, T]] : lod ? [[rim, 0.006], [Rw * 0.97, 0.004], [Rw, 0.03], [Rw, T]] : [[rim * 0.985, 0.020], [rim * 1.005, 0.006], [rim * 1.05, 0.001], [Rw * 0.86, -0.004], [Rw * 0.93, 0.0], [Rw * 0.975, 0.010], [Rw * 0.996, 0.028], [Rw, 0.05], [Rw, T - 0.03], [Rw * 0.9, T]];
    const lathe = (pr: P2[], k: number) => { const pp: number[] = [], ii: number[] = []; for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; for (const [r, x] of pr) pp.push(xo - s * x, Rw + Math.cos(a) * r, z + Math.sin(a) * r); } const c = pr.length; for (let i = 0; i < seg; i++) for (let j = 0; j < c - 1; j++) { const a = i * c + j; s > 0 ? ii.push(a, a + 1, a + c, a + 1, a + c + 1, a + c) : ii.push(a, a + c, a + 1, a + 1, a + c, a + c + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); g.setIndex(ii); g.computeVertexNormals(); add(g, k); };
    lathe(tyre, 1); if (lod === 2) { const d = new THREE.CircleGeometry(rim, seg); d.rotateY(s * Math.PI / 2); d.translate(xo + s * 0.001, Rw, z); add(d, 4); continue; }
    lathe(lod ? [[rim, 0.004], [rim * 0.93, 0.014]] : [[rim * 1.005, 0.010], [rim * 0.985, 0.002], [rim * 0.955, 0.004], [rim * 0.94, 0.016], [rim * 0.93, 0.13]], 2); if (lod) { const d = new THREE.CircleGeometry(rim * 0.94, seg); d.rotateY(s * Math.PI / 2); d.translate(xo - s * 0.014, Rw, z); add(d, 4); continue; }
    lathe([[rim * 0.93, 0.12], [0.001, 0.125]], 5); lathe([[rim * 0.80, 0.082], [rim * 0.79, 0.074], [rim * 0.42, 0.074], [rim * 0.40, 0.060], [0.001, 0.060]], 3); { const c = new THREE.BoxGeometry(0.06, rim * 0.62, rim * 0.30); c.translate(xo - s * 0.085, Rw + 0.02, z + rim * 0.62 * (z < 0 ? 1 : -1)); add(c, 12); }
    const D = RIMS[K.rim], spoke = (a: number, w0: number, w1: number) => { const G: V[][] = []; const nr = 5; for (let i = 0; i <= nr; i++) { const t = i / nr, r = mix(rim * 0.12, rim * 0.965, t), w = mix(w0, w1, t) * 0.5 * (D.flat ? 1 : 1 - 0.18 * Math.sin(t * Math.PI)), x = 0.022 + D.dish * (1 - t) * (1 - t) - 0.014 * Math.sin(t * Math.PI); const row: V[] = []; for (const [e, dx] of [[-1, 0.028], [-1, 0.006], [-0.72, 0], [0.72, 0], [1, 0.006], [1, 0.028]]) { const u = e * w; const cy = Math.cos(a) * r - Math.sin(a) * u, cz = Math.sin(a) * r + Math.cos(a) * u; row.push([xo - s * (x + dx), Rw + cy, z + cz]); } G.push(s > 0 ? row : row.reverse()); } patch(G, G.map((r) => r.map(() => [0, 0] as P2)), 2, false); };
    for (let i = 0; i < D.n; i++) { const a = (i / D.n) * Math.PI * 2; if (D.twin) { spoke(a - D.twin, D.w0 * 0.5, D.w1 * 0.55); spoke(a + D.twin, D.w0 * 0.5, D.w1 * 0.55); } else spoke(a, D.w0, D.w1); }
    { const hub = new THREE.CylinderGeometry(rim * 0.20, rim * 0.26, 0.02, 20); hub.rotateZ(-s * Math.PI / 2); hub.translate(xo - s * (0.030 + D.dish), Rw, z); add(hub, 2); const cap = new THREE.CylinderGeometry(0.026, 0.030, 0.012, 16); cap.rotateZ(-s * Math.PI / 2); cap.translate(xo - s * (0.016 + D.dish), Rw, z); add(cap, 2); for (let i = 0; i < 5; i++) { const a = i * 1.2566 + 0.63; const b = new THREE.CylinderGeometry(0.0085, 0.0085, 0.012, 6); b.rotateZ(Math.PI / 2); b.translate(xo - s * (0.019 + D.dish), Rw + Math.cos(a) * 0.048, z + Math.sin(a) * 0.048); add(b, 3); } }
  }
  const box = (w: number, hh: number, d: number, r: number, f: (g: THREE.BufferGeometry) => void, k: number, au?: (p: THREE.Vector3) => P2) => { // rounded box
    const g = new THREE.BoxGeometry(w, hh, d, lod ? 1 : 4, lod ? 1 : 4, lod ? 1 : 4); const q = g.attributes.position as THREE.BufferAttribute, N = g.attributes.normal as THREE.BufferAttribute, v = new THREE.Vector3(), c = new THREE.Vector3(); const A: P2[] = []; for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); if (r && !lod) { const e = (x: number, m: number) => { const u = x / m; return Math.abs(u) > 0.99 ? Math.sign(u) * m : Math.sign(u) * (Math.abs(u) > 0.4 ? m - r : Math.abs(u) > 0.1 ? 0.5 * m : 0); }; v.set(e(v.x, w / 2), e(v.y, hh / 2), e(v.z, d / 2)); c.set(Math.max(-w / 2 + r, Math.min(w / 2 - r, v.x)), Math.max(-hh / 2 + r, Math.min(hh / 2 - r, v.y)), Math.max(-d / 2 + r, Math.min(d / 2 - r, v.z))); const o = v.clone().sub(c); if (o.lengthSq() > 1e-10) { o.normalize(); N.setXYZ(i, o.x, o.y, o.z); v.copy(c).addScaledVector(o, r); } q.setXYZ(i, v.x, v.y, v.z); } A.push(au ? au(v) : [0, 0]); } f(g); add(g, k, (i) => A[i]);
  };
  const strut = (a: V, b: V, r0: number, r1: number, k: number) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b); const g = new THREE.CylinderGeometry(r1, r0, A.distanceTo(B), lod ? 4 : 7); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); const c = A.add(B).multiplyScalar(0.5); g.translate(c.x, c.y, c.z); add(g, k); };
  // number plates: thin sheets of metal with rounded corners
  const plate = (y: number, back: boolean) => { const p: Pt = back ? { x: 0, z: h, nx: 0, nz: 1, a: 0 } : { x: 0, z: -h, nx: 0, nz: -1, a: 0 }, r = S.rows(p); const at = (yy: number) => { let i = 1; while (i < 14 && r[i + 1][1] < yy) i++; return mix(r[i][0], r[i + 1][0], cl((yy - r[i][1]) / (r[i + 1][1] - r[i][1] || 1))); }; const a = at(y - 0.05), b = at(y + 0.05), sg = back ? 1 : -1; const out = Math.min(a, b) + 0.0; const tilt = Math.atan2((b - a) * 0.6, 0.10); box(0.544, 0.134, 0.012, 0.004, (g) => { g.rotateX(-sg * tilt); g.translate(0, y, sg * (h - out + 0.004)); }, 7); box(0.52, 0.11, 0.008, 0.002, (g) => { g.rotateX(-sg * tilt); g.translate(0, y, sg * (h - out + 0.012)); }, 9, (v) => [(sg * v.x) / 0.52 + 0.5, v.y / 0.11 + 0.5]); };
  if (lod < 2) {
    // Follow the actual bumper cross sections. The same geometry is reused by street
    // furniture, traffic, and the drivable rig, including when the body rolls.
    const skin=(rear:boolean,arc:number,y:number,out:number):V=>{
      const a=rear?len-arc:arc;
      let j=0;while(j<O.length-2&&O[j+1].a<a)j++;
      const l=O[j],r=O[j+1],u=cl((a-l.a)/(r.a-l.a||1));
      const p={a,x:mix(l.x,r.x,u),z:mix(l.z,r.z,u),nx:mix(l.nx,r.nx,u),nz:mix(l.nz,r.nz,u)};
      const rows=S.rows(p);let i=1;while(i<14&&rows[i+1][1]<y)i++;
      const q=rows[i],b=rows[i+1];
      return S.place(p,[mix(q[0],b[0],cl((y-q[1])/(b[1]-q[1]||1)))-out,y]);
    };
    const lip=(rear:boolean,start:number,end:number,height:(u:number)=>number,width:number,offset:number,k:number)=>{
      const a:V[][]=[],n=lod?6:14;
      for(let j=0;j<=n;j++){
        const t=j/n,y=height(t),x=mix(start,end,t);
        a.push([skin(rear,x,y-width*.58,offset*.34),skin(rear,x,y-width*.26,offset),skin(rear,x,y+width*.34,offset*.92),skin(rear,x,y+width*.55,.001)]);
      }
      patch(rear?a.reverse():a,[],k);
    };
    const sport=kind===5||kind===COUPE, bright=kind===1||kind===8||kind===LIMO||kind===LUX;
    lip(false,0,hw*.98,u=>K.sill+.050+.012*u**4,.030,sport?.026:.012,7);
    lip(true,0,hw*.92,u=>K.sill+.075+.020*u**3,.040,.012,7);
    if(!K.blank)lip(true,0,hw*.99,u=>K.sill+.197+.034*u*u,.014,.024,bright?8:7);
    const [gw,gy,gh,lower]=K.gr;
    if(gw>.12){
      lip(false,0,gw,u=>gy+gh*(1-.25*u)+.003,.014,.012,bright?8:7);
      if(!lod)if(!K.face)for(const d of (gh>.05?[-.47,0,.47]:[0]))lip(false,.012,gw-.019,u=>gy+gh*d*(1-.28*u),.011,.008,bright&&d===0?8:7);
    }
    if(!lod){
      for(const d of [-1,1])lip(false,0,hw*(K.ev?.46:.55),u=>lower-.04+d*.022+.006*u*u,.009,.009,7);
      for(const rear of [false,true]){
        const [cx,cy,w,b,slope]=rear?K.tl:K.hl;
        if(b>w)continue;
        lip(rear,cx-w*.88,cx+w*.85,u=>cy+(u-.5)*1.73*w*slope+b*(.86-.15*Math.sin(Math.PI*u)),.012,.013,bright?8:7);
      }
    }
    const a=K.ax[0]+Ra+.018,b=K.ax[1]-Ra-.018;
    const rocker:V[][]=[];
    for(let n=0;n<=12;n++){
      const u=n/12,z=mix(a,b,u),y=K.sill+.038+.023*(2*u-1)**4;
      rocker.push([[S.flank(z,y)-.045,y-.022,z],[S.flank(z,y)+.015,y,z],[S.flank(z,y+.035)+.012,y+.035,z],[S.flank(z,y+.054)-.01,y+.054,z]]);
    }
    patch(rocker,[],bright?8:7);
    if(!lod&&!K.blank){
      // Narrow polished belt moulding along the bottom of the windows.
      const bead:V[][]=[];
      for(let n=0;n<=22;n++){
        const z=mix(S.zA+.022,S.zD-.02,n/22),y=S.belt(z)-.021;
        bead.push([-.011,0,.011].map(d=>[S.flank(z,y+d)+(d?.004:.012),y+d,z] as V));
      }
      patch(bead,[],bright?8:7);
    }
    if(!K.blank&&!K.taxi&&!lod&&S.tl[0]-S.rr[0]<.56){
      const blade:V[][]=[];
      for(let j=0;j<=16;j++){
        const u=j/16,x=u*(S.roofX(S.zHD)-.026),z=S.zHD-.105*u**4,y=S.roofY(x,z);
        blade.push([[x,y-.051,z-.06],[x,y+.003,z-.056],[x,y+.012,z+.046],[x,y-.004,z+.178],[x,y-.024,z+.174],[x,y-.051,z-.06]]);
      }
      patch(blade.reverse(),[],7);
    }
    const pf = K.blank ? K.gr[3] + 0.10 : K.sill + 0.265; plate(pf, false); plate(K.plateR, true);
    for (const s of [1, -1]) { // door mirrors, handles, rails
      const zm = S.zA + 0.10, ym = S.belt(zm) + (K.blank ? 0.16 : 0.085), xm = S.baseX(zm) + (K.blank ? 0.17 : 0.155), hh = K.blank ? 0.20 : 0.125; box(0.205, hh, 0.085, 0.036, (g) => { const q = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < q.count; i++) { const x = q.getX(i) * s, z = q.getZ(i); if (z < 0) q.setZ(i, z * (1.25 - 0.9 * Math.max(0, x) / 0.2)); q.setY(i, q.getY(i) * (1 - 0.22 * Math.max(0, x) / 0.1)); } g.translate(s * xm, ym, zm); }, 6, () => [1, 0]); strut([s * (S.baseX(zm) - 0.01), ym - hh * 0.55, zm + 0.02], [s * (xm - 0.03), ym - hh * 0.42, zm + 0.005], 0.022, 0.018, 7);
      if (lod) continue; for (const zh of K.blank ? [K.B - 0.16] : K.two ? [K.B - 0.14] : [K.B - 0.14, K.C - 0.02]) { const y = S.belt(zh) - 0.165, x = S.flank(zh, y); const n = 14; const G: V[][] = []; for (let i = 0; i <= n; i++) { const u = i / n, zz = zh - 0.112 + u * 0.215, out = 0.034 * Math.pow(Math.max(0, Math.sin(Math.PI * u)), 0.35) - 0.012; const row: V[] = []; for (let j = 0; j <= 10; j++) { const a = -(j / 10) * Math.PI * 2; row.push([x + out + Math.cos(a) * 0.0085, y - Math.sin(a) * 0.0145 * (1 - 0.25 * u), zz]); } G.push(row); } if (s > 0) patch(G, G.map((r) => r.map(() => [0, 0] as P2)), 6); }
      if (K.rails && s > 0) { const G: V[][] = [], n = 24; for (let i = 0; i <= n; i++) { const t = i / n, z = mix(S.zHA + 0.10, S.zHD - 0.05, t), e = Math.min(1, Math.min(t, 1 - t) * 10), x = S.roofX(z) - 0.075, y = S.roofY(x, z) - 0.006 + 0.040 * Math.sqrt(e); const row: V[] = []; for (let j = 0; j <= 8; j++) { const a = (j / 8) * Math.PI * 2; row.push([x + Math.cos(a) * 0.014, y - Math.sin(a) * 0.012, z]); } G.push(row); } patch(G, G.map((r) => r.map(() => [0, 0] as P2)), 8); }
    }
    if (K.taxi) box(0.40, 0.13, 0.13, 0.03, (g) => g.translate(0, S.roofC(0.05) + 0.055, 0.05), 13, (v) => [v.x / 0.40 + 0.5, v.y / 0.13 + 0.5]);
  }
  if (!lod) {
    // wipers lie on the glass; aerial fin; rear wiper; tail pipe
    const W = (x: number, f: number, o: number): V => { const w = S.wall(Math.min(1, Math.abs(x) / S.baseX(S.zA)), f); const e = (S.hdr[0] - S.cow[0]) || 1, u = (S.hdr[1] - S.cow[1]); const l = Math.hypot(e, u); return [x, w[1] + (o * e) / l, w[2] - (o * u) / l]; };
    for (const [px, tx, a, b] of [[0.10, -0.20, -0.62, 0.02], [0.66, 0.38, 0.02, 0.62]] as const) { strut(W(px, 0.005, 0.016), W(tx, 0.085, 0.024), 0.008, 0.005, 7); const n = 6; for (let i = 0; i < n; i++) { const x0 = mix(a, b, i / n), x1 = mix(a, b, (i + 1) / n), fy = (x: number) => 0.055 + 0.05 * cl((b - x) / (b - a)); strut(W(x0, fy(x0), 0.012), W(x1, fy(x1), 0.012), 0.0065, 0.0065, 7); } }
    const zf = S.rr[0] - 0.24; const f = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); f.scale(0.026, 0.055, 0.085); { const q = f.attributes.position as THREE.BufferAttribute; for (let i = 0; i < q.count; i++) q.setZ(i, q.getZ(i) + q.getY(i) * 0.9); f.computeVertexNormals(); } f.translate(0, S.roofY(0, zf) - 0.004, zf); add(f, 6);
    if (!K.blank && K.deck[0][0] - K.roof[K.roof.length - 1][0] < 0.4) { const P = (s0: number, ff: number, x: number): V => { const w = S.wall(s0, ff); return [x, w[1] + 0.006, w[2] + 0.016]; }; strut(P(3, 0.02, 0), P(2.72, 0.10, 0.36), 0.009, 0.005, 7); strut(P(2.98, 0.13, 0.02), P(2.55, 0.13, 0.42), 0.006, 0.006, 7); }
    if (!K.ev) for (const s of K.rim === 2 ? [1, -1] : [1]) { const e = new THREE.CylinderGeometry(0.032, 0.032, 0.12, 14, 1, true); e.rotateX(Math.PI / 2); e.translate(s * hw * 0.60, K.sill + 0.085, h - 0.13); add(e, 8); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('aId', new THREE.Float32BufferAttribute(id, 1)); g.setAttribute('aX', new THREE.Float32BufferAttribute(aux, 2)); g.setIndex(idx); return g;
}

/** what is printed on the sixteen plates */
export const PLATES: string[] = [];
/** the number a parked car draws its looks from (the shader has the same sum); plate = floor(16 r) */
export const rndAt = (x: number, z: number) => { const X = Math.floor(Math.fround(x) * 4) + 65536, Z = Math.floor(Math.fround(z) * 4) + 65536; let h = (Math.imul(X, 374761393) + Math.imul(Z, 668265263)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return ((h ^ (h >>> 16)) & 65535) / 65536; };
let plates: THREE.CanvasTexture | null = null; const OWN: string[] = [], PH = 128, OWN_ROWS = 3;
/** one printed plate; 0..15 belong to the street, 16..21 to the cars the player owns, in the rows above */
function printPlate(x: CanvasRenderingContext2D, k: number, t: string) {
  const px = (k % 2) * 512, r = k >> 1, py = (r < 8 ? r + OWN_ROWS : 10 - r) * PH; x.fillStyle = '#e8b01e'; x.fillRect(px, py, 512, PH); x.fillStyle = '#1f3f94'; x.fillRect(px + 8, py + 8, 48, 112); x.fillStyle = '#e8c21c'; for (let q = 0; q < 12; q++) { x.beginPath(); x.arc(px + 32 + Math.cos(q * 0.5236) * 13, py + 40 + Math.sin(q * 0.5236) * 13, 2.2, 0, 7); x.fill(); } x.fillStyle = '#fff'; x.font = 'bold 26px Arial'; x.textAlign = 'center'; x.fillText('NL', px + 32, py + 102); x.fillStyle = '#141414'; x.font = 'bold 96px "Arial Narrow", Arial'; x.fillText(t, px + 280, py + 98, 420);
}
/** the plate of the player's i-th car */
export function ownPlate(i: number, t: string) { OWN[i] = PLATES[16 + i] = t; if (!plates) return; printPlate((plates.image as HTMLCanvasElement).getContext('2d')!, 16 + i, t); plates.needsUpdate = true; }
/** sixteen printed Dutch plates (matte yellow, EU band, black characters), six for the player and one row of lettering: taxi sign, parcel van */
export function plateTex() {
  if (plates) return plates; const c = document.createElement('canvas'); const half = touchMode ? 0.5 : 1; c.width = 1024 * half; c.height = 12 * PH * half; const x = c.getContext('2d')!; x.scale(half, half); const r = mulberry(404); const LT = 'BDFGHJKLNPRSTVXZ', L = () => LT[Math.floor(r() * 16)], D = () => String(Math.floor(r() * 10));
  for (let i = 0; i < 16; i++) printPlate(x, i, (PLATES[i] = [`${L()}-${D()}${D()}${D()}-${L()}${L()}`, `${D()}${D()}-${L()}${L()}${L()}-${D()}`, `${L()}${L()}-${D()}${D()}${D()}-${L()}`, `${D()}-${L()}${L()}${L()}-${D()}${D()}`][i % 4]));
  for (let i = 0; i < 6; i++) printPlate(x, 16 + i, OWN[i] ?? '');
  const y = 11 * PH; x.fillStyle = '#000'; x.fillRect(0, y, 1024, PH); x.fillStyle = '#fff'; x.font = '900 104px Arial'; x.textAlign = 'center'; x.fillText('TAXI', 256, y + 102, 440); x.font = 'italic 900 84px Arial'; x.fillText('brabantpost', 768, y + 90, 490);
  const t = (plates = new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
/** the glass writes the depth of what is seen through it, so that real figures can sit between the seats behind it */
export const HITDEPTH = ' gl_FragDepth=gl_FragCoord.z; if(gHit>0.){ float dv=length(vViewPosition),vz=-vViewPosition.z*(dv+gHit)/dv; gl_FragDepth=clamp(.5-.5*(vPz.x*vz+vPz.y)/vz,0.,1.); }';
const cabins: (Cabin & { sy: number; cz: number; sc: number; van: boolean; roof: number })[] = [];
/** where the seats, the windows and the roof of a body are */
export const cabinOf = (k: number) => (cabins[k] ||= (() => { const K = CARS[k], S = shape(K); return { W: S.hw * 0.9, yb: S.bF + 0.04, yt: K.roof[2][1] - 0.02, zf: (S.cow[0] + S.hdr[0]) / 2, sy: K.seat, cz: S.cow[0], sc: S.hw / 0.9, van: !!K.blank, roof: S.roofC(0.3) - 0.075 }; })());
const mats: THREE.Material[] = [];
/** how a window lets through: with smoothing over time some of its pixels are left out, others in every frame; without it, some of the samples */
export const uTaa = { value: 1 };
/** every material with windows in it */
export const PANES: THREE.Material[] = [];
export const glassMode = (taa: boolean) => { if ((uTaa.value > 0.5) === taa) return; uTaa.value = taa ? 1 : 0; for (const m of PANES) { m.alphaToCoverage = !taa; m.needsUpdate = true; } };
/** part 0: body near by; 1: the glasshouse near by, where part of the samples stay open; 2: the whole car further away, opaque and cheap; 3: clear glass in front of a cabin that is really there (rig.ts) */
export function carMat(k: number, part = 0) {
  const key = k * 4 + part; if (mats[key]) return mats[key]; const K = CARS[k], S = shape(K); const v4 = (a: number, b: number, c: number, d: number) => new THREE.Vector4(a, b, c, d); const b = (v?: boolean) => (v ? 1 : 0);
  const uK = { value: [v4(S.h, S.hw, K.ax[0], K.ax[1]), v4(K.wr, S.cow[0], S.hdr[0], S.rr[0]), v4(S.tl[0], K.roofW, K.B, K.C), v4(S.zA, S.zHA, S.zD, S.zHD), v4(S.bF, S.bR, S.cow[1], S.tl[1]), v4(...(K.hl.slice(0, 4) as [number, number, number, number])), v4(...(K.tl.slice(0, 4) as [number, number, number, number])), v4(b(K.clad), b(K.blank), K.sill, b(K.ev)), v4(...K.gr), v4(K.win[0], K.win[1], K.win[2], K.tint ?? 0.75), v4(S.baseX(S.zA), S.roofX(S.zHA), S.baseX(S.zD), S.roofX(S.zHD)), v4(K.hl[4], K.tl[4], K.round ?? 0, K.seat), v4(S.hdr[1], S.rr[1], b(K.taxi), b(K.post)), v4(S.roofC(0.3), K.plateR, K.rim, S.TOP), v4(K.face ?? 0, b(K.two), K.rr ?? 0.72, 0)] };
  const m = (mats[key] = makeMat({ name: ['car', 'carglass', 'carfar', 'carrig'][part], defines: part === 2 ? { FAR: 1 } : part === 3 ? { REAL: 1 } : {}, physical: true, params: { side: THREE.DoubleSide, clearcoat: 1, clearcoatRoughness: 0.03, alphaToCoverage: (part === 1 || part === 3) && uTaa.value < 0.5 }, uniforms: { uK, uTaa, uPlate: { value: plateTex() }, uFig: CREW.uFig },
    vertPars: 'uniform vec4 uK[15]; attribute vec4 aMv; attribute vec4 aMx; flat varying vec4 vMv; attribute float aId; attribute vec2 aX; varying vec3 vO; varying vec3 vOn; varying vec2 vX; varying vec3 vCo; flat varying float vId; flat varying float vRnd; flat varying vec3 vXa; flat varying vec3 vZa; flat varying vec2 vPz;',
    // aMv drives the ones in traffic: wheel angle, steering angle, 1 + random, braking; aMx: roll, pitch, lamps, -. Parked cars have neither (0,0,0,1).
    vert: /* glsl */ `vPz=vec2(projectionMatrix[2][2],projectionMatrix[3][2]); vO=position; vOn=normal; vId=aId; vX=aX; vRnd=0.; vMv=vec4(0.); vXa=vec3(1.,0.,0.); vZa=vec3(0.,0.,1.);
if(aMv.z>.5){ vMv=vec4(1.-aMx.w,aMv.w,aMx.z,0.);
 if((aId>.5&&aId<4.5)||(aId>11.5&&aId<12.5)){ vec3 ax=vec3(sign(position.x)*(uK[0].y-.11),uK[1].x,position.z<0.?uK[0].z:uK[0].w); vec3 q=transformed-ax; if(aId<4.5){ float a=aMv.x,c=cos(a),s=sin(a); q.yz=mat2(c,s,-s,c)*q.yz; objectNormal.yz=mat2(c,s,-s,c)*objectNormal.yz; } if(position.z<0.){ float b=aMv.y,d=cos(b),e=sin(b); q.xz=mat2(d,-e,e,d)*q.xz; objectNormal.xz=mat2(d,-e,e,d)*objectNormal.xz; } transformed=ax+q; }
 else { transformed.y+=transformed.x*aMx.x-transformed.z*aMx.y; transformed.x-=(position.y-.4)*aMx.x; transformed.z+=(position.y-.4)*aMx.y; } }
#ifdef FAR
 if(aId>.5&&aId<4.5) transformed.x+=sign(position.x)*.026;
#endif
#ifdef USE_INSTANCING
 vXa=normalize(instanceMatrix[0].xyz); vZa=normalize(instanceMatrix[2].xyz);
 vCo=transpose(mat3(instanceMatrix))*(cameraPosition-instanceMatrix[3].xyz); if(aMv.z>.5) vRnd=aMv.z-1.; else { uvec2 k=uvec2(ivec2(floor(instanceMatrix[3].xz*4.))+65536); uint h=k.x*374761393u+k.y*668265263u; h=(h^(h>>13u))*1274126177u; vRnd=float((h^(h>>16u))&65535u)/65536.; }
#else
 vCo=vec3(3.,2.,3.);
#endif
`,
    fragPars: /* glsl */ `uniform vec4 uK[15]; uniform float uRain; flat varying vec4 vMv; uniform sampler2D uPlate; varying vec3 vO; varying vec3 vOn; varying vec2 vX; varying vec3 vCo; flat varying float vId; flat varying float vRnd; flat varying vec3 vXa; flat varying vec3 vZa; flat varying vec2 vPz; uniform float uFig,uTaa;
float gClear,gThru,gH,gCabin,gHit; vec3 gNo,gRd;
float sl(float d,float w){return smoothstep(w,-w,d);} float rb(vec2 p,vec2 h,float r){vec2 q=abs(p)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;} float rb3(vec3 p,vec3 h,float r){vec3 q=abs(p)-h+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float sx(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return max(a,b)+h*h*k*.25; } float cap(vec3 p,vec3 a,vec3 b,float r){ vec3 q=p-a,d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r; }
float beltY(float z){ return mix(uK[4].x,uK[4].y,clamp((z-uK[3].x)/(uK[3].z-uK[3].x),0.,1.)); }
// distance to the edge of the side glass; f runs from the belt (0) to the roof edge (1)
float roofE(float z){ float t=clamp((z-uK[3].y)/(uK[3].w-uK[3].y),0.,1.); float r=mix(uK[12].x,uK[12].y,t)+(uK[13].x-mix(uK[12].x,uK[12].y,.45))*4.*t*(1.-t); return min(r,uK[13].x+.01)-.082; }
float sideWin(float z,float y){ float b=beltY(z),t=roofE(z),f=(y-b)/(t-b); float d=sx(b+.020-y,y-t+.030,.03); d=sx(d,mix(uK[3].x,uK[3].y,f)+uK[9].x-z,.05); if(uK[7].y<.5) d=sx(d,z-(uK[9].y-f*f*uK[9].z*.75),.10); else d=sx(d,z-uK[9].y,.05); return d; }
// what stands inside the cabin
vec2 mn(vec2 a,vec2 b){ return a.x<b.x?a:b; }
vec2 cabin(vec3 q){ float sy=uK[11].w,cz=uK[1].y,zs=cz+(uK[7].y>.5?1.02:1.24); float bl=uK[4].x; float x=abs(q.x)-.36*(uK[0].y/.9); float sc=uK[0].y/.9;
 vec3 b=vec3(x,q.y-sy-.36,q.z-zs-.26); b.z-=b.y*.24; float front=min(min(rb3(vec3(x,q.y-sy,q.z-zs),vec3(.24,.08,.26),.06),rb3(b,vec3(.225-.03*smoothstep(0.,.35,b.y),.34,.065),.055)),rb3(vec3(x,b.y-.44,b.z),vec3(.125,.085,.045),.04)); vec2 r=vec2(front,1.);
 if(uK[7].y<.5){ float zr=zs+.86; vec3 c=vec3(q.x,q.y-sy-.36,q.z-zr-.27); c.z-=c.y*.30; float hr=rb3(vec3(abs(c.x)-.36*sc,c.y-.40,c.z),vec3(.13,.07,.045),.04); r=mn(r,vec2(min(hr,min(rb3(vec3(q.x,q.y-sy+.01,q.z-zr),vec3(.60*sc,.09,.25),.06),rb3(c,vec3(.60*sc,.32,.07),.06))),1.)); } else r=mn(r,vec2(rb3(vec3(q.x,q.y-bl-.1,q.z-uK[2].z-.02),vec3(1.,1.,.02),.01),2.));
 r=mn(r,vec2(min(rb3(vec3(q.x,q.y-bl+.11,q.z-cz-.34),vec3(uK[0].y*.80,.11,.22),.07),rb3(vec3(q.x+.36*sc,q.y-bl-.0,q.z-cz-.46),vec3(.16,.055,.07),.04)),2.)); r=mn(r,vec2(rb3(vec3(q.x,q.y-bl-.02,q.z-cz-.52),vec3(.13,.075,.012),.01),7.));
 vec3 w=q-vec3(-.36*sc,sy+.40,cz+(uK[7].y>.5?.62:.72)); float ca=.88,sa=.475; w.yz=mat2(ca,sa,-sa,ca)*w.yz; float to=length(vec2(length(w.xy)-.182,w.z))-.015; to=min(to,rb3(w-vec3(0.,0.,-.01),vec3(.17,.018,.012),.01)); to=min(to,length(w*vec3(1.,1.,1.6))-.055); r=mn(r,vec2(to,2.));
 r=mn(r,vec2(rb3(vec3(q.x,q.y-uK[12].x+.10,q.z-uK[1].z-.02),vec3(.12,.035,.015),.012),2.));
 if(vMv.x>.5&&uFig<.5){ for(int i=0;i<2;i++){ if(i==1&&fract(vRnd*7.3)>.42) break; vec3 p=q-vec3((i==0?-.36:.36)*sc,sy,zs+.12); float hd=length((p-vec3(0.,.79,.035))*vec3(1.18,.92,1.))-.112; float hair=length((p-vec3(0.,.825,.060))*vec3(1.10,1.,1.))-.112; if(p.z<-.02&&p.y<.84) hair=.5; r=mn(r,vec2(min(hd,cap(p,vec3(0.,.58,.05),vec3(0.,.72,.04),.055)),4.)); r=mn(r,vec2(hair,6.)); float to2=rb3(p-vec3(0.,.36,.06),vec3(.19-.05*smoothstep(.3,.55,p.y),.25,.12),.10); vec3 e=vec3(sign(p.x),1.,1.); vec3 pm=vec3(abs(p.x),p.yz); vec3 hand=i==0?vec3(.155,.44,cz+(uK[7].y>.5?.66:.75)-zs-.12):vec3(.08,.18,-.28); float ar=min(cap(pm,vec3(.20,.52,.07),vec3(.25,.27,-.08),.052),cap(pm,vec3(.25,.27,-.08),hand,.038)); r=mn(r,vec2(min(to2,ar),5.)); r=mn(r,vec2(length(pm-hand)-.045,4.)); } }
 return r; }
/** a hole with depth: where the view ray meets a plane d behind the surface */
vec2 par(vec2 q,vec3 v,float d){ return q+v.xy/max(v.z,.22)*d; }`,
    surface: /* glsl */ `
  float w=max(length(dFdx(vO)),length(dFdy(vO)))*.6+.0006; vec3 paint=vec3(.5); gThru=0.; gH=0.; gHit=0.; gCabin=0.; gNo=vec3(0.,1.,0.); gRd=vec3(0.,0.,1.);
  #if defined(USE_INSTANCING_COLOR)||defined(USE_COLOR)
   paint=vColor.rgb*vColor.rgb; float cop=step(1.5,vColor.r);
  #else
   float cop=0.;
  #endif
  if(uK[12].z>.5) paint=mix(vec3(.012,.013,.015),vec3(.62,.62,.60),step(.55,vRnd)); if(uK[12].w>.5) paint=vec3(.66,.66,.64);
  if(cop>.5){ /* white, with slanting stripes along the flanks */ float u=fract((vO.z*sign(vO.x+1e-5)*.0+abs(vO.z+.1)-vO.y*.75)/.62),e=max(fwidth(vO.z)+fwidth(vO.y),.002)/.62; float bd=smoothstep(.40,.42,vO.y)*smoothstep(.74,.72,vO.y)*smoothstep(uK[0].y*.70,uK[0].y*.74,abs(vO.x)); float b1=smoothstep(.0,e,u)*smoothstep(.34+e,.34,u),b2=smoothstep(.46,.46+e,u)*smoothstep(.72+e,.72,u); paint=mix(vec3(.74),vec3(.012,.055,.30),bd*b1); paint=mix(paint,vec3(.62,.035,.02),bd*b2); }
  vec3 p=vO; float ax=abs(p.x),sg=sign(p.x+1e-5),hL=uK[0].x,hw=uK[0].y,R=uK[1].x,sill=uK[7].z; float lamps=vMv.z; float beam=vMv.x>.5?step(4.,mod(lamps,8.)):0.; float bl=mod(lamps,2.)>=1.?1.:0.,br=mod(lamps,4.)>=2.?1.:0.; float blink=p.x<0.?bl:br; float rev=step(8.,lamps);
  float sat0=max(paint.r,max(paint.g,paint.b))-min(paint.r,min(paint.g,paint.b)); float met=step(max(paint.r,max(paint.g,paint.b)),.55)*(.25+.45*step(.4,fract(vRnd*13.7)))*(1.-uK[12].z);
  diffuseColor.rgb=paint; gRough=.29+.06*fract(vRnd*7.31); gMetal=.06+met*.68;
  // Fine pearl in the base coat, faded before the flake pattern undersamples.
  if(w<.004&&vId<.5) diffuseColor.rgb*=1.+(vn3(p*296.)-.5)*met*.36*(1.-smoothstep(.001,.004,w)); gAO=mix(.30,1.,smoothstep(.10,.62,p.y)); gClear=1.;
  if(w<.004){ float fl=h13(floor(vO*900.)); gRough=mix(gRough,mix(.25,.6,fl),met); diffuseColor.rgb*=1.+met*(fl-.5)*.35*smoothstep(.004,.001,w); }
  float axz=p.z<0.?uK[0].z:uK[0].w; float da=length(vec2(p.z-axz,p.y-R)); vec3 rd=normalize(p-vCo); vec3 No=normalize(vOn); float glass=0.; float dirt=1.;
  if(vId>.5&&vId<9.5||vId>11.5){ gClear=0.;
   if(vId>13.5){ gClear=.7; gAO=.5; dirt=.4; } // edges of doors and door frames
   else if(vId<1.5){ float lr=da/R; float side=step(.5,abs(No.x)); diffuseColor.rgb=vec3(.022,.022,.023); float an=atan(p.y-R,p.z-axz); if(side>.5){ diffuseColor.rgb*=1.+.35*step(.78,lr)*step(lr,.80)+.25*step(.90,lr)*step(.5,fract(an*23.)); gH=.0012*sin(lr*90.)*smoothstep(.72,.75,lr)*smoothstep(.004,.001,w); float tx=smoothstep(.55,.6,vn2(vec2(an*22.,lr*60.)))*step(.83,lr)*step(lr,.875)*step(.6,sin(an*2.+1.)); diffuseColor.rgb+=.012*tx*smoothstep(.003,.001,w); } else { float gr=max(step(.42,abs(fract(p.x*19.)-.5)),step(.40,abs(fract(an*30.+abs(p.x)*9.)-.5))*.8); diffuseColor.rgb*=1.-.75*gr*smoothstep(.006,.002,w); gH=-.004*gr*smoothstep(.004,.001,w); } diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.070,.063,.054),.35*smoothstep(.80,1.,lr)+.10); gRough=.88; gAO=max(gAO,.45); }
   else if(vId<2.5){ float pt=step(.70,fract(vRnd*5.1)); diffuseColor.rgb=mix(vec3(.40,.41,.42),vec3(.018),pt); gRough=.205; gMetal=.88-.43*pt; gClear=.83; gAO=.89;
    float cutEdge=smoothstep(uK[14].z-.048,uK[14].z-.030,da/R);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.59,.62,.65),cutEdge*.87); float bk=smoothstep(.02,.07,abs(abs(p.x)-hw+.016)); diffuseColor.rgb*=1.-.75*bk; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.045,.04),.25); }
   else if(vId<3.5){ float dr=da/R; diffuseColor.rgb=mix(vec3(.05,.045,.04),vec3(.30,.29,.28),step(.28,dr)); gRough=.38+.25*vn2(vec2(dr*160.,3.)); gMetal=.85; gAO=.45; }
   else if(vId<4.5){ float an=atan(p.y-R,p.z-axz),dr=da/R; float n=uK[13].z<.5?5.:uK[13].z<1.5?10.:uK[13].z<2.5?5.:uK[13].z<3.5?7.:uK[13].z<4.5?9.:uK[13].z<5.5?5.:uK[13].z<6.5?6.:10.; float sp=max(smoothstep(.15,.45,cos(an*n)+(uK[13].z>2.5?.35:-.05)),max(step(dr,.16),step(uK[14].z-.045,dr))); diffuseColor.rgb=mix(vec3(.012),mix(vec3(.34),vec3(.03),step(.70,fract(vRnd*5.1))),sp); gRough=.4; gMetal=.6*sp; gAO=.8; }
   else if(vId<5.5){ diffuseColor.rgb=vec3(.008); gRough=.95; gAO=.12; dirt=.3; }
   else if(vId<6.5){ gClear=1.; if(vX.x>.5){ gAO=1.; if(No.z>.75){ diffuseColor.rgb=vec3(.02); gRough=.02; gClear=1.; gMetal=.0; } else if(No.y<-.35||p.y<beltY(p.z)+(uK[7].y>.5?.075:.045)){ diffuseColor.rgb=vec3(.02); gClear=0.; gRough=.55; } if(No.z<.2&&abs(p.y-beltY(p.z)-(uK[7].y>.5?.10:.075))<.006&&ax>uK[10].x+.10){ diffuseColor.rgb=mix(vec3(.10,.035,.012),vec3(.9,.35,.02),blink); gEmi+=vec3(1.,.34,.02)*blink*(1.5+uNight*5.); } } }
   else if(vId<7.5){ diffuseColor.rgb=vec3(.019); gRough=.56; dirt=uK[7].x>.5?1.:.4; } else if(vId<8.5){ diffuseColor.rgb=vec3(.55,.57,.60); gRough=.20; gMetal=.92; gClear=.52; }
   else if(vId<9.5){ float k=floor(vRnd*16.); vec3 pc=texture(uPlate,(vec2(mod(k,2.),(k<15.5?8.-floor(k*.5):1.+floor(k*.5)))+clamp(vX,.005,.995))*vec2(.5,.083333)).rgb; float yl=smoothstep(.05,.25,pc.r-pc.b); if(uK[12].z>.5) pc=mix(pc,vec3(.10,.36,.70)*max(pc.r,.1),yl); float ed=rb((vX-.5)*vec2(.52,.11),vec2(.252,.047),.006); pc=mix(pc,vec3(.02),sl(abs(ed)-.0016,w)); diffuseColor.rgb=pc*.55; gRough=.62; gAO=1.; gMetal=0.; dirt=.6; }
   else if(vId<12.5){ diffuseColor.rgb=mix(vec3(.30),vec3(.36,.02,.015),step(4.5,uK[13].z)*step(uK[13].z,5.5)); gRough=.5; gMetal=.3; gAO=.5; }
   else { float t=texture(uPlate,vec2(clamp(1.-vX.x,0.,1.)*.5,clamp((vX.y-.5)*1.05+.5,0.,1.)*.083333)).r*step(.5,abs(No.z)); if(No.z>0.) t=texture(uPlate,vec2(clamp(vX.x,0.,1.)*.5,clamp((vX.y-.5)*1.05+.5,0.,1.)*.083333)).r*step(.5,No.z); diffuseColor.rgb=mix(vec3(.72,.72,.68),vec3(.02),t); gRough=.4; gClear=.5; gEmi+=vec3(1.,.86,.6)*(1.-t)*vMv.x*step(.35,fract(vRnd*3.7))*(.25+uNight*1.6); gAO=1.; dirt=.2; }
  } else {
#ifdef FAR
   float arch=da<R+.044&&ax>hw*.60&&vId<.5?1.:0.;
#else
   if(da<R+.044&&ax>hw*.60&&p.y<R*2.+.10&&vId<.5) discard;
#endif
   float arcF=vX.x,arcR=vX.y; bool low=vId<.5,dk=vId>9.5&&vId<10.5,gh=vId>10.5; float be=beltY(p.z); float bk=0.,seam=0.; float pl=0.;
   vec3 T; vec3 nn=normalize(vec3(No.x,0.,No.z)+1e-5); 
   if(gh){ float s=vX.x,f=vX.y; bk=0.; float dw=1e3; bool sideW=s>1.02&&s<1.98&&abs(No.x)>.35;
    if(s<=1.02&&f<1.06){ float hx=mix(uK[10].x,uK[10].y,f); float len=.62*max(.6,(uK[12].x-uK[4].z)*2.); dw=sx(ax-hx+.062,max((.035-f)*len,(f-.955)*len),.07); bk=sl(dw-.030,w); glass=sl(dw,w); if(s>.93&&dw>.030) bk=0.; }
    else if(s>=1.98&&f<1.10){ float hx=mix(uK[10].z,uK[10].w,f); float van=uK[7].y; float len=.5; float lo=van>.5?mix(.04,.10,1.):.10; dw=sx(ax-hx+(van>.5?.10:.075),max((lo-f)*len*(van>.5?1.6:1.),(f-.90)*len),.07); if(van>.5) dw=max(dw,.024-ax); bk=sl(dw-.022,w); glass=sl(dw,w); if(uK[12].w>.5){ bk=0.; glass=0.; dw=1.; } if(van<.5&&f>.90&&f<1.02) bk=max(bk,step(ax,hx-.05)); }
    else if(sideW&&f<1.){ dw=sideWin(p.z,p.y); float edge=sl(dw-.020,w); glass=sl(dw,w); float pil=1e3; if(uK[7].y<.5){ pil=min(abs(p.z-uK[2].z-.01)-.048,uK[9].y-uK[2].w>.52?abs(p.z-uK[2].w-.06)-.028:9.); pil=min(pil,abs(p.z-uK[3].x-.24-.0*f)-(uK[9].x>.0?.011:-1.)+step(.55,f)*9.); } glass*=1.-sl(pil,w); bk=edge; float ch=sl(abs(p.y-be-.012)-.006,w)*step(dw,.02)*step(.5,fract(vRnd*9.1)); if(ch>.5){ bk=0.; diffuseColor.rgb=vec3(.55); gMetal=.95; gRough=.18; gClear=0.; } }
    if(uK[7].y>.5&&s>1.02&&s<1.98){ seam=max(seam,sl(abs(p.z-uK[2].z-.05)-.0028,w)*step(p.y,roofE(p.z)+.02)); seam=max(seam,sl(abs(p.z-uK[2].z-1.16)-.0028,w)*step(p.y,roofE(p.z)-.02)*step(0.,p.x)); gH-=.006*sl(rb(vec2(p.z-mix(uK[2].z,hL,.55),p.y-mix(be,roofE(p.z),.5)),vec2((hL-uK[2].z)*.42,(roofE(p.z)-be)*.36),.08),.02); if(uK[12].w>.5){ vec2 u=vec2((p.z-uK[2].z-.35)/2.6,(p.y-1.72)/.58); if(p.x>0.) u.x=1.-u.x; float t=0.; if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.) t=texture(uPlate,vec2(.5+.5*u.x,u.y*.083333)).r; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.16,.012),t); } }
    if(s>=1.98&&uK[7].y>.5&&f<1.) seam=max(seam,sl(ax-.0035,w));
    if(f>1.&&w<.02) seam=max(seam,sl(abs(ax-uK[2].y*.93)-.004,w)*step(1.02,s)*step(s,1.98)*.8);
    float bl2=bk*(1.-glass); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.010),bl2); gRough=mix(gRough,.28,bl2); gMetal*=1.-bl2; dirt=1.-bk*.8;
#ifdef FAR
    if(glass>.01){ vec3 q=p+rd*(.55/max(max(abs(rd.x),abs(rd.z)*.7),.2)); float sy=uK[11].w; float zs=uK[1].y+1.36; float st=sl(rb(vec2(q.z-zs-(q.y-sy)*.2,q.y-sy-.42),vec2(.09,.42),.08),.03); if(uK[7].y<.5) st=max(st,sl(rb(vec2(q.z-zs-.86-(q.y-sy)*.2,q.y-sy-.40),vec2(.09,.38),.08),.03)); float thruF=smoothstep(be-.02,be+.10,q.y)*(1.-st)*step(uK[7].y,.5); vec3 al=mix(vec3(.014),vec3(.030,.029,.028),st)+vec3(.040,.046,.050)*thruF*(1.-uNight); if(uK[7].y>.5&&p.z>uK[2].z) al=vec3(.012); diffuseColor.rgb=mix(diffuseColor.rgb,al,glass); gRough=mix(gRough,.05,glass); gMetal*=1.-glass; gAO=mix(gAO,.8,glass); dirt*=1.-glass; gClear=1.; }
#elif defined(REAL)
    if(glass>.5&&!gl_FrontFacing) discard;
    if(glass>.01){ float pv=(s>=1.98||(sideW&&p.z>uK[2].z+.04))?uK[9].w:.80; gThru=glass; if(uTaa>.5){ float o=mod(floor(gl_FragCoord.x)+2.*floor(gl_FragCoord.y)+uFrame,3.); if(pv<.6?o<.5:o>.5) discard; diffuseColor.a=pv<.6?.667:.333; } else diffuseColor.a=pv<.6?.75:.5; diffuseColor.rgb*=1.-glass; gRough=mix(gRough,.05,glass); gMetal*=1.-glass; gAO=mix(gAO,.8,glass); dirt*=1.-glass; gClear=1.; }
#else
    if(glass>.5&&!gl_FrontFacing) discard; // the far window seen from inside: the near one has done the tinting
    if(glass>.01){ // look into the car; where the view leaves through another window, part of the samples stay open and the real street shows
     vec3 o=p+rd*.012;
     float xw=hw*.86; float tx=(sign(rd.x)*xw-o.x)/(abs(rd.x)<1e-4?1e-4:rd.x); if(tx<.03) tx=1e3; float ty=((rd.y>0.?uK[13].x-.07:sill+.14)-o.y)/(abs(rd.y)<1e-4?1e-4:rd.y); if(ty<.0) ty=1e3; vec2 nf=vec2(uK[12].x-uK[4].z,-(uK[1].z-uK[1].y)); float tf=dot(vec2(uK[1].y+.02-o.z,uK[4].z-o.y),nf)/dot(rd.zy,nf); if(tf<.10||rd.z>0.) tf=1e3; vec2 nb=vec2(uK[12].y-uK[4].w,-(uK[1].w-uK[2].x)); float tb=dot(vec2(uK[2].x-.02-o.z,uK[4].w-o.y),nb)/dot(rd.zy,nb); if(tb<.10||rd.z<0.) tb=1e3; float te=min(min(tx,ty),min(tf,tb));
     float t=0.; vec2 hit=vec2(1e3,0.); int n=w<.004?26:w<.012?16:8; bool got=false; vec3 q=o; for(int i=0;i<n;i++){ q=o+rd*t; hit=cabin(q); if(hit.x<.005+t*.002){ got=true; break; } t+=max(hit.x*1.03,.008); if(t>te+.1) break; } if(got){ t+=hit.x; q=o+rd*t; }
     vec3 al=vec3(.03); vec3 No2=vec3(0.,1.,0.); bool out1=false; if(got&&t<te+.12){ float id=hit.y; al=id<1.5?mix(vec3(.030,.030,.032),vec3(.085,.075,.062),step(.72,fract(vRnd*3.3))):id<2.5?vec3(.016,.016,.017):id<4.5?mix(vec3(.42,.24,.16),vec3(.12,.06,.035),step(.7,fract(vRnd*11.))):id<5.5?.5*vec3(fract(vRnd*17.),fract(vRnd*23.),fract(vRnd*31.))*.6+.02:id<6.5?mix(vec3(.03,.018,.01),vec3(.16,.10,.045),fract(vRnd*19.)):vec3(.01); if(id>1.4&&id<1.6) al=vec3(.02); if(id<1.5&&w<.004) al*=.86+.28*step(.12,abs(fract(q.x*9.)-.5)); if(id>6.5) gEmi+=vec3(.10,.22,.34)*vMv.x*step(cos(q.x*40.),.9)*(.10+.12*uNight); if(w<.02){ vec2 e=vec2(.006,-.006); No2=normalize(e.xyy*cabin(q+e.xyy).x+e.yyx*cabin(q+e.yyx).x+e.yxy*cabin(q+e.yxy).x+e.xxx*cabin(q+e.xxx).x); } }
     else { vec3 qe=o+rd*te; float zf=qe.z; if(te==tx){ No2=vec3(-sign(rd.x),0.,0.); out1=sideWin(qe.z,qe.y)<0.&&!(uK[7].y>.5&&qe.z>uK[2].z); al=vec3(.028); } else if(te==ty){ No2=vec3(0.,-sign(rd.y),0.); al=rd.y>0.?vec3(.30,.29,.27):vec3(.012); } else { No2=vec3(0.,0.,-sign(rd.z)); out1=qe.y>beltY(qe.z)+.03&&qe.y<uK[13].x-.10&&abs(qe.x)<mix(uK[10].x,uK[10].y,.5)-.08; al=vec3(.022); } if(uK[7].y>.5&&rd.z>0.&&te==tb){ out1=false; } q=qe; }
     gHit=glass>.5&&vMv.x>.5&&uFig>.5?.012+(got?min(t,te):te):0.;
     float privacy=gh&&(s>=1.98||(sideW&&p.z>uK[2].z+.04))?uK[9].w:.80; if(out1){ gThru=glass; if(uTaa>.5){ float o=mod(floor(gl_FragCoord.x)+2.*floor(gl_FragCoord.y)+uFrame,3.); if(privacy<.6?o<.5:o>.5) discard; diffuseColor.a=privacy<.6?.667:.333; } else diffuseColor.a=privacy<.6?.75:.5; al=vec3(.0); }
     // does the sun reach this spot through a window?
     vec3 sd=normalize(vec3(dot(uSunDir,vXa),dot(uSunDir,cross(vZa,vXa)),dot(uSunDir,vZa))); float ts=(sign(sd.x)*xw-q.x)/(abs(sd.x)<1e-4?1e-4:sd.x); vec3 qs=q+sd*ts; bool su=sideWin(qs.z,qs.y)<0.; if(!su&&sd.z<0.){ float tq=dot(vec2(uK[1].y-q.z,uK[4].z-q.y),nf)/dot(sd.zy,nf); vec3 q3=q+sd*tq; su=q3.y>uK[4].z+.02&&q3.y<uK[12].x-.02&&abs(q3.x)<uK[10].y; }
     float dep=smoothstep(uK[4].x-.75,uK[12].x,q.y); diffuseColor.rgb=mix(diffuseColor.rgb,al*privacy*1.25,glass); gRough=mix(gRough,.85,glass); gMetal*=1.-glass; gAO=mix(gAO,.12+.55*dep,glass); gSelf=mix(gSelf,su?.75:0.,step(.5,glass)); gClear=1.; gCabin=step(.5,glass); gNo=No2; dirt*=1.-glass; gEmi+=al*vec3(1.,.9,.7)*uNight*.04*glass*vMv.x; }
#endif
   } else {
    // shut lines, creases and plastics of the painted body
    float yb=sill+.13; float side=smoothstep(.55,.85,abs(No.x));
    if(low){ if(ax>hw*.72&&p.y>yb){ float df=uK[3].x-.035+.09*smoothstep(be,be-.5,p.y)+.05*smoothstep(sill+.55,sill+.1,p.y); float ra=R+.075; if(p.y-R<ra) df=max(df,uK[0].z+sqrt(max(0.,ra*ra-(p.y-R)*(p.y-R)))); float dr=uK[7].y>.5?uK[2].z+1.16:uK[2].w+.13; dr=min(dr,uK[0].w-sqrt(max(0.,pow(R+.075,2.)-pow(min(p.y-R,R),2.)))+.02); float s1=min(abs(p.z-df),min(abs(p.z-uK[2].z-(uK[7].y>.5?.05:.01)),abs(p.z-dr)+(uK[14].y>.5||uK[7].y>.5&&p.x<0.?9.:0.)))-.0022; seam=max(seam,sl(s1,w)); gH-=.004*sl(s1-.002,.002); if(uK[7].y>.5) seam=max(seam,sl(abs(p.y-(be-.10))-.007,w)*step(uK[2].z+.05,p.z)*step(p.z,hL-.35)*step(0.,p.x)); }
     if(ax>hw*.7){ float s2=abs(p.y-yb)-.0020; seam=max(seam,sl(s2,w)*step(uK[0].z+R,p.z)*step(p.z,uK[0].w-R)); }
     // cups behind the door handles, filler flap or charging port
     for(int i=0;i<2;i++){ if(i==1&&(uK[7].y>.5||uK[14].y>.5)) break; float zh=i==0?(uK[7].y>.5?uK[2].z-.16:uK[2].z-.14):uK[2].w-.02; float hd=length((vec2(p.z-zh+.01,p.y-beltY(zh)+.172))*vec2(1.,1.35))-.050; float c=sl(hd,w)*step(hw*.7,ax); c*=smoothstep(-.062,-.004,hd)*.4+.6; diffuseColor.rgb*=1.-.34*c; gAO*=1.-.35*c; }
     if(p.x>0.||uK[7].w>.5&&p.x<0.){ float fp=abs(rb(vec2(p.z-uK[0].w-.04-(uK[7].y>.5?-.75:0.),p.y-be+.17),vec2(.085,.075),.03))-.0016; if((p.x>0.)!=(uK[7].w>.5)) seam=max(seam,sl(fp,w)*step(hw*.7,ax)*(uK[7].y>.5?0.:1.)); }
    } else { float f0=step(p.z,uK[3].x-.02),r0=step(uK[3].z+.02,p.z); float hx=abs(vX.x-.050)-.0024; if(f0>.5){ seam=max(seam,sl(hx,w)); gH-=.004*sl(hx-.002,.002); float cw=sl(vX.y-.060,w)*step(ax,uK[10].x-.01); pl=max(pl,cw); if(cw>.5) gAO*=.45; } if(r0>.5&&uK[7].y<.5) seam=max(seam,sl(abs(vX.x-.035)-.0022,w)*step(.09,vX.y)); }
    // ---- nose
    if(p.z<0.&&(low?arcF<1.5:vX.x<.001)&&low){ vec3 v=vec3(dot(rd,vec3(-nn.z,0.,nn.x)*sg),rd.y,-dot(rd,nn)); vec2 q=vec2(arcF,p.y); float yN=uK[8].y; float lh=uK[8].w; float bh=lh+.085;
      // lower intake with bars and side vents, plate bay above it
      float in0=rb(vec2(arcF,p.y-lh+.040),vec2(hw*(uK[7].w>.5?.50:.60),(uK[7].w>.5?.036:.060)+.02*uK[7].x),.03); float in1=rb(vec2(arcF-hw*.92,p.y-lh-.02-.05*(arcF-hw*.92)),vec2(.085,.060),.025); if(uK[14].x>.5) in1=rb(vec2(arcF-hw*.90,p.y-lh-.035+.35*(arcF-hw*.90)),vec2(.115,.034),.02); if(uK[7].w>.5) in1=rb(vec2(arcF-hw*.92,p.y-lh-.02),vec2(.020,.075),.015); float ind=min(in0,in1); float im=sl(ind,w); if(ind>0.&&ind<.02) gH-=.006*(1.-ind/.02);
      float low2=sl(p.y-sill-.075,w); pl=max(pl,low2);
      if(im>.01){ vec2 q1=par(q,v,.018),q2=par(q,v,.07); float bar=step(.30,abs(fract(q1.y*26.)-.5)); float ins=sl(min(rb(vec2(q2.x,q2.y-lh+.040),vec2(hw*(uK[7].w>.5?.50:.60),(uK[7].w>.5?.036:.060)+.02*uK[7].x),.03),in1+.01),w); vec3 c=mix(vec3(.006),vec3(.020),bar*(1.-smoothstep(.004,.012,w))+.4*smoothstep(.004,.012,w)); c*=mix(.6,1.,ins); diffuseColor.rgb=mix(diffuseColor.rgb,c,im); gRough=mix(gRough,.6,im); gMetal*=1.-im; gClear*=1.-im; gAO=mix(gAO,.35,im); if(uK[14].x<.5&&(uK[7].x>.5||uK[7].w<.5)){ float fg=length(q-vec2(hw*.92,lh+.02))-.034; float fm=sl(fg,w); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.035,.040,.046),vec3(.42),smoothstep(-.008,-.003,fg)),fm); gClear=max(gClear,fm); gRough=mix(gRough,.08,fm); } }
      // grille
      if(uK[8].x>.01){ float gh2=uK[8].z*(1.-.25*smoothstep(0.,uK[8].x,arcF)); float g=rb(vec2(arcF,p.y-uK[8].y),vec2(uK[8].x,gh2),.018); float gm=sl(g,w); float rim2=sl(abs(g-.004)-.004,w)*step(.35,fract(vRnd*6.7)); if(gm>.01){ vec2 a=par(q,v,.012),b=par(q,v,.055); float lines=smoothstep(.16,.30,abs(fract(a.y*(uK[7].x>.5?28.:44.))-.5)); float ver=uK[7].x>.5?smoothstep(.36,.44,abs(fract(a.x*14.)-.5)):0.; float far=smoothstep(.003,.010,w); if(uK[14].x>.5){ float cell=uK[14].x<2.5?46.:30.; lines=uK[14].x<1.5?smoothstep(.20,.27,abs(fract(a.x*21.)-.5)):max(smoothstep(.27,.36,abs(fract((a.x+a.y*1.4)*cell)-.5)),smoothstep(.27,.36,abs(fract((a.x-a.y*1.4)*cell)-.5))); ver=0.; } vec3 c=mix(vec3(.005),vec3(.040),mix(max(lines,ver),.45,far)); float ins=rb(vec2(b.x,b.y-uK[8].y),vec2(uK[8].x,gh2),.018); if(lines<.5&&ins>0.) c=vec3(.012); diffuseColor.rgb=mix(diffuseColor.rgb,c,gm); gRough=mix(gRough,.38,gm); gMetal*=1.-gm; gClear*=1.-gm; gAO=mix(gAO,.6,gm); if(uK[14].x>.5&&uK[14].x<1.5){ float sv=gm*mix(lines,.5,far); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.56,.58),sv); gMetal=mix(gMetal,.95,sv); gRough=mix(gRough,.2,sv); } } if(uK[14].x>.5&&uK[14].x<1.5) rim2=sl(abs(g-.007)-.009,w); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55),rim2); gMetal=mix(gMetal,.95,rim2); gRough=mix(gRough,.18,rim2); }
      else { float s3=abs(rb(vec2(arcF,p.y-uK[8].y+.02),vec2(uK[5].x-uK[5].z-.03,.030),.028))-.0018; gH-=.003*sl(s3,.004); }
      // head lamps
      { vec4 H=uK[5]; float t0=(arcF-H.x)/H.z; float yc=H.y+uK[11].x*(arcF-H.x); float hh=H.w*mix(.62+.38*smoothstep(-1.,.5,t0),1.,uK[11].z); vec2 l=vec2(arcF-H.x,p.y-yc); float hd=rb(l,vec2(H.z,hh),hh*mix(.55,.98,uK[11].z)); float hm=sl(hd,w); seam=max(seam,sl(abs(hd-.002)-.0016,w));
       if(hm>.01){ vec2 a=par(l,v,.014),b=par(l,v,.055); float hdA=rb(a,vec2(H.z,hh)-.004,hh*mix(.55,.95,uK[11].z)); float wall0=smoothstep(-.002,.012,rb(b,vec2(H.z,hh),hh*.5)); vec3 c=mix(vec3(.014,.015,.017),vec3(.060,.063,.068),wall0); c+=.030*smoothstep(.25,.5,abs(fract(b.x*38.)-.5))*smoothstep(-.2*hh,-hh*.7,b.y)*(1.-smoothstep(.002,.008,w)); vec3 e=vec3(0.); float far=smoothstep(.004,.02,w);
         float lr=min(hh*.66,.032); float stp=lr*2.9; float x0=uK[11].z>.5?0.:-H.z*.02; float ld=1e3; vec2 lc=b; for(int i=0;i<2;i++){ if(uK[11].z>.5&&i>0) break; vec2 cc=vec2(x0+(float(i)-.0)*stp,0.); vec2 r2=b-cc; float R2=uK[11].z>.5?hh*.62:lr*.78; float d=length(r2)-R2; if(d<ld){ ld=d; lc=r2/R2; } } float lm=sl(ld,max(w,.001)); vec3 ln=vec3(lc*.8,sqrt(max(0.,1.-dot(lc,lc)*.64))); float hi=pow(max(0.,dot(ln,normalize(vec3(-.4,.6,.7)))),18.); vec3 lens=mix(vec3(.010,.014,.022),vec3(.16,.19,.24),smoothstep(.50,1.,length(lc))*.45+hi*1.4); c=mix(c,vec3(.13,.135,.145)*(1.+.8*smoothstep(-.01,.02,lc.y)),sl(abs(ld-.0035)-.0025,max(w,.001))*(1.-.5*far)); c=mix(c,lens,lm);
         float drl=uK[11].z>.5?abs(length(a)-hh*.84)-.0065:min(abs(hdA+.010)-.0050,1e3); if(uK[11].z<.5) drl=max(drl,-(a.y+hh*.10)*step(H.z*-.55,a.x)*step(a.x,H.z*.7)*1.); // Daytime running lights use a continuous upper edge on EVs and split optics on estates.
         float sig=sl(max(abs(a.y-hh*.53)-.008,abs(a.x)-H.z*.87),w);
         if(uK[7].w>.5)drl=min(drl,abs(a.y-hh*.53)-.007);
         float dm=max(sl(drl,max(w*.8,.0012)),sig*step(.5,uK[7].w));
         c+=vec3(.22,.255,.29)*sig+.12*vec3(.68,.76,.88)*smoothstep(.1,.94,a.y/hh); c=mix(c,vec3(.30,.31,.33),dm); float on=vMv.x; e+=vec3(.91,.97,1.)*dm*on*(1.95+uNight*2.6+beam*.6)*(1.-blink); e+=vec3(1.,.36,.03)*dm*blink*(2.2+uNight*4.); e+=vec3(1.,.95,.86)*max(lm,far*.5)*beam*(1.6+uNight*22.)*(.45+.55*smoothstep(1.,.2,length(lc))); e+=vec3(1.,.95,.86)*beam*uNight*.35*(1.-lm); diffuseColor.rgb=mix(diffuseColor.rgb,c,hm); gRough=mix(gRough,.30,hm); gMetal=mix(gMetal,.35*(1.-lm),hm); gClear=1.; gAO=mix(gAO,.85,hm); gEmi+=e*hm; dirt=mix(dirt,.25,hm); pl*=1.-hm; } } }
    // ---- tail
    if(p.z>0.&&low&&arcR<1.5){ vec3 v=vec3(dot(rd,vec3(nn.z,0.,-nn.x)*sg),rd.y,-dot(rd,nn)); vec4 Q=uK[6]; float van=uK[7].y; float lowb=sl(p.y-sill-.20,w)*sl(arcR-hw*1.05,.01); pl=max(pl,lowb); float rf=sl(rb(vec2(arcR-hw*.80,p.y-sill-.235),vec2(.09,.017),.012),w); 
      if(van<.5){ float gw=hw*.80; float s4=max(abs(rb(vec2(arcR,p.y-(sill+.42)-.6),vec2(gw,.62),.10))-.0024,-1.); seam=max(seam,sl(s4,w)); gH-=.004*sl(s4-.002,.002); } else { float s5=min(abs(ax)-.0035,max(abs(abs(ax)-hw*.86)-.003,sill+.42-p.y)); seam=max(seam,sl(s5,w)*step(sill+.42,p.y)); seam=max(seam,sl(abs(p.y-sill-.42)-.003,w)*step(ax,hw*.86)); }
      float ya=p.y-Q.y-uK[11].y*(arcR-Q.x); vec2 l=vec2(arcR-Q.x,ya); float td=rb(l,vec2(Q.z,Q.w),min(Q.z,Q.w)*.6); if(uK[7].w>.5&&uK[2].x>1.7) td=min(td,max(abs(ya)-.014,arcR-Q.x)); float tm=sl(td,w); 
      if(tm>.01){ vec2 a=par(l,v,.012),b=par(l,v,.040); vec2 hs=Q.zw; float up=step(hs.x,hs.y); vec3 c=vec3(.085,.004,.004); vec2 pr=fract(b*140.)-.5; c*=mix(1.,.55+.9*step(0.,pr.x*pr.y),smoothstep(.004,.0015,w)); vec3 e=vec3(0.); float gd=abs(rb(a,hs-.016,min(hs.x,hs.y)*.4))-.0055; float gm=sl(gd,max(w,.0012));
        float bar=sl(max(abs(a.y-.33*hs.y)-.008,abs(a.x)-hs.x*.85),w);
        gm=max(gm,bar); c=mix(c,vec3(.42,.012,.007),gm);
        c+=vec3(.092,.007,.004)*(1.-smoothstep(.0,.87,abs(a.y)/hs.y));
        e+=vec3(1.,.025,.009)*bar*vMv.x*(.52+1.6*vMv.y); vec2 nrm2=a/hs; float seg=up>.5?nrm2.y:-nrm2.x; float amb=step(seg,-.35)*step(-.72,seg)*step(rb(a,hs-.020,.01),0.),wh=step(seg,-.72)*step(rb(a,hs-.020,.01),0.); c=mix(c,vec3(.17,.045,.012),amb); c=mix(c,vec3(.20,.17,.16),wh); float brk=vMv.x*vMv.y; float core=1.-smoothstep(-.03,.0,rb(a,hs-.012,min(hs.x,hs.y)*.4)); e+=vec3(1.,.022,.012)*gm*vMv.x*(.10+max(uNight,beam)*1.5); e+=vec3(1.,.018,.010)*core*(1.-amb)*(1.-wh)*(vMv.x*max(uNight,beam)*.10+brk*(1.1+uNight*1.8)); e+=vec3(1.,.34,.02)*amb*blink*(2.+uNight*3.5); e+=vec3(1.,.96,.9)*wh*rev*(1.4+uNight*3.); diffuseColor.rgb=mix(diffuseColor.rgb,c,tm); gRough=mix(gRough,.35,tm); gMetal*=1.-tm; gClear=1.; gEmi+=e*tm; gAO=mix(gAO,.95,tm); dirt=mix(dirt,.35,tm); pl*=1.-tm; seam*=1.-tm; seam=max(seam,sl(abs(td-.002)-.0016,w)); } else seam=max(seam,sl(abs(td-.002)-.0016,w));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.22,.010,.008),rf); 
      // plate bay and the lamp above the plate
      float pb=rb(vec2(ax,p.y-uK[13].y-.012),vec2(.30,.082),.03); gH-=.012*sl(pb,.012); diffuseColor.rgb*=1.-.35*sl(pb,w*2.); gEmi+=vec3(1.,.95,.85)*sl(pb,w)*vMv.x*max(uNight,beam*.3)*.05; }
    if(uK[7].x>.5&&low){ float cl0=max(sl(p.y-sill-.155,w),0.); pl=max(pl,cl0); }
    pl=clamp(pl,0.,1.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.020,.020,.021),pl); gRough=mix(gRough,.60,pl); gMetal*=1.-pl; gClear*=1.-pl;
   }
#ifdef FAR
   if(arch>.5){ diffuseColor.rgb=vec3(.006); gRough=.95; gClear=0.; gMetal=0.; gAO=.2; seam=0.; dirt=.3; gEmi=vec3(0.); }
#endif
   float vis=smoothstep(.022,.004,w); diffuseColor.rgb*=1.-.93*seam*vis; gRough=mix(gRough,.8,seam*vis); gClear*=1.-seam*vis;
  }
  // road dirt low down and behind the wheels, washed dark by rain
  { float beh=exp(-pow(max(0.,abs(p.z-axz-.42*(p.z<0.?1.:1.))-.10)*3.2,2.))*smoothstep(.75,.25,p.y); float ds=(.012+.26*smoothstep(.55,.16,p.y)+.20*beh)*(.45+.9*fract(vRnd*4.3))*dirt; ds*=.55+.9*vn2(vec2(p.z*7.+vRnd*40.,p.y*9.+p.x*3.)); if(w<.01) ds*=.8+.4*vn3(p*46.); ds=clamp(ds,0.,.8)*(1.-gCabin); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.152,.128)*(1.-.55*uWet),ds*.43); gRough=mix(gRough,.75,ds); gClear*=1.-ds*.55*(1.-.7*uWet); }
  if(uWet>.01){ gRough=mix(gRough,min(gRough,.30),uWet*.8*(1.-gCabin)); gClear=max(gClear,uWet*.75); }
  
#ifndef FAR
  // the inner side of the shell, seen through the glass: dark lining instead of paint
  if(!gl_FrontFacing&&(vId<.5||vId>9.5&&vId<11.5)){ diffuseColor.rgb=p.y>uK[4].x+.10?vec3(.20,.194,.18):vec3(.022); gClear=0.; gRough=.9; gMetal=0.; gAO=.28;
#ifdef REAL
   if(p.y>beltY(p.z)+.04){ diffuseColor.rgb=vec3(.24,.232,.215); gAO=.55; }
#endif
   gSelf=0.; gEmi*=0.; }
#endif
`, normal: /* glsl */ `if(dot(normal,normalize(vViewPosition))<-.02){ normal=-normal; nonPerturbedNormal=-nonPerturbedNormal; }
  float wN=max(length(dFdx(vO)),length(dFdy(vO))); if(gH!=0.&&wN<.0032){ vec3 b0=bumpN(normal,gH*smoothstep(.0032,.0012,wN),1.); normal=b0; nonPerturbedNormal=b0; }
  if(uWet>.3&&wN<.006&&vId!=5.){ // beads of rain on lacquer and glass, running down where it is steep
   vec3 aN=abs(vOn); vec2 u=aN.y>.6?vO.xz:aN.x>aN.z?vO.zy:vO.xy; float st=1.-smoothstep(.35,.75,aN.y); float s0=0.; vec2 g0=vec2(0.); for(int i=0;i<2;i++){ float sc=i==0?85.:150.; vec2 q=u*sc*vec2(1.,mix(1.,.55,st)); vec2 c=floor(q); vec2 r=h22(c+float(i)*17.); vec2 d=fract(q)-.5-(r-.5)*.5; float R2=mix(.10,.34,r.x*r.x)*step(r.y,.12+.36*uWet); float l=length(d); if(l<R2){ g0+=d/R2*.55; s0=1.; } } if(s0>.5){ vec3 tX=normalize(toView(aN.x>aN.z&&aN.y<.6?vZa:vXa)),tY=normalize(cross(normal,tX)); vec3 dn=normalize(nonPerturbedNormal+(tX*g0.x+tY*g0.y)*smoothstep(.006,.002,wN)*min(1.,uWet*1.3)); nonPerturbedNormal=dn; if(gCabin<.5) normal=dn; } }
  if(gCabin>.5){ vec3 g=gNo; normal=normalize(toView(vXa*g.x+cross(vZa,vXa)*g.y+vZa*g.z)); }`, coat: 'gClear',
    light: /* glsl */ `{ // the street mirrored in the lacquer: ground below, a ragged line of houses and trees, sky above
   vec3 cR=(vec4(reflect(-geometryViewDir,geometryClearcoatNormal),0.)*viewMatrix).xyz; float az=atan(cR.z,cR.x)+vWPos.x*.013+vWPos.z*.011; float sk=.13+.05*sin(az*3.)+.03*sin(az*7.+2.); float up=smoothstep(-.03,.035,cR.y-sk),gd=smoothstep(.008,-.012,cR.y); vec3 am=getIBLIrradiance(normalize(toView(vec3(0.,1.,0.))))*.3183; vec3 hous=am*(.16+.16*smoothstep(.42,.5,abs(fract(az*6.)-.5))+.05*step(.55,fract(cR.y*38.)))+uSunCol*.014; vec3 grd=(am*.20+uSunCol*.050*(.35+.65*gSunVis)*max(uSunDir.y,0.))*mix(.45,1.,smoothstep(0.,-.35,cR.y))*(1.-.4*uWet)+lampLight(vWPos,vec3(0.,1.,0.))*.10; vec3 low=mix(hous,grd,gd); vec3 F=EnvironmentBRDF(geometryClearcoatNormal,geometryViewDir,material.clearcoatF0,material.clearcoatF90,material.clearcoatRoughness);
   // Break up the horizon with individual bays, sky strips and dark shop awnings.
   vec2 bay=vec2(az*12.,cR.y*26.);
   float block=h11(floor(az*2.));
   float bayPane=(1.-smoothstep(.32,.44,abs(fract(bay.x)-.5)))*(1.-smoothstep(.24,.39,abs(fract(bay.y)-.5)));
   float street=1.-smoothstep(sk-.02,sk+.025,cR.y);
   vec3 tint=mix(vec3(.63,.75,.88),vec3(1.,.81,.63),block);
   low=mix(low,am*tint*(.092+.18*block+bayPane*(.15+.24*block)),street*(1.-gd)*.82);
   vec3 horizon=am*vec3(.92,.97,1.)*(1.-smoothstep(.004,.045,abs(cR.y-sk-.03)));
   clearcoatSpecularIndirect=mix(low*F,clearcoatSpecularIndirect,up)*1.45+horizon*F*.42; if(uLampI>.01){ // street lamps and lit windows, drawn out along the curves of the body
    float a1=az*2.2,k1=floor(a1); float s1=exp(-pow((fract(a1)-.5)*9.,2.))*exp(-pow((cR.y-.42-.25*h11(k1))*7.,2.)); float s2=step(.72,h12(floor(vec2(az*26.,cR.y*22.))))*smoothstep(.03,.06,cR.y)*smoothstep(sk+.12,sk,cR.y); vec3 lp=lampLight(vWPos,vec3(0.,1.,0.)); clearcoatSpecularIndirect+=F*(lp*s1*16.+(lp*1.2+vec3(.10,.07,.04)*uNight)*s2*uPower); } float pane=(1.-gCabin)*(1.-step(.5,gThru)); reflectedLight.indirectSpecular*=mix(mix(.35,.55,gd),1.,up)*pane; reflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(6.))*pane; clearcoatSpecularDirect=min(clearcoatSpecularDirect,vec3(14.));
}`, final: 'if(gThru>.5) outgoingLight/=diffuseColor.a; else diffuseColor.a=1.;' + (part === 1 ? HITDEPTH : '') } as any)); if (part === 1 || part === 3) PANES.push(m); return m;
}
const cache: Lod[][] = [];
/** can there be a window in this triangle of the glasshouse? Roofs and the closed sides of vans are plain bodywork. s, f: its place on the glasshouse; z: its front end */
export const paned = (k: number, s: number, f: number, z: number) => { const K = CARS[k]; return f < 0.995 && !(K.blank && ((s > 1.02 && s < 1.98 && z > K.B + 0.06) || (K.post && s >= 1.98))); };
/** the glasshouse (part 11) apart from the rest: only it needs the costly see-through surface */
function split(g: THREE.BufferGeometry, k: number): [THREE.BufferGeometry, THREE.BufferGeometry] { const id = g.attributes.aId.array, X = g.attributes.aX.array, Q = g.attributes.position.array, I = g.index!.array, a: number[] = [], b: number[] = []; for (let i = 0; i < I.length; i += 3) (id[I[i]] === 11 && paned(k, (X[I[i] * 2] + X[I[i + 1] * 2] + X[I[i + 2] * 2]) / 3, Math.min(X[I[i] * 2 + 1], X[I[i + 1] * 2 + 1], X[I[i + 2] * 2 + 1]), Math.min(Q[I[i] * 3 + 2], Q[I[i + 1] * 3 + 2], Q[I[i + 2] * 3 + 2])) ? b : a).push(I[i], I[i + 1], I[i + 2]); return [a, b].map((q) => { const o = new THREE.BufferGeometry(); for (const k of Object.keys(g.attributes)) o.setAttribute(k, g.attributes[k]); o.setIndex(q); return o; }) as [THREE.BufferGeometry, THREE.BufferGeometry]; }
export const carLods = (k: number): Lod[] => { if (cache[k]) return cache[k]; const [body, glass] = split(carGeo(k, 0), k), mid = carGeo(k, 1), low = carGeo(k, 2), far = carMat(k, 2), s0 = relist(mid, thin(mid, 0.05, 'aId')), s1 = relist(mid, thin(mid, 0.10, 'aId')), s2 = relist(low, thin(low, 0.14, 'aId')); return (cache[k] = [{ dist: 26, meshes: [{ geo: body, mat: carMat(k, 0) }, { geo: glass, mat: carMat(k, 1) }, { geo: s0, mat: far, shadow: true, maxCascade: 1, only: true }] }, { dist: 75, meshes: [{ geo: mid, mat: far }, { geo: s1, mat: far, shadow: true, maxCascade: 2, only: true }] }, { dist: 420, meshes: [{ geo: low, mat: far }, { geo: s2, mat: far, shadow: true, maxCascade: 2, only: true }] }] as Lod[]); };
