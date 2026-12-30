import * as THREE from 'three';
import type { Game } from './game';
import type { Agent, Path, Traffic } from './traffic';
import type { Edge, Roads } from '../world/roads';
import { BUS_DOORS, BUS_SIGNS, busSign } from '../world/coach';
import { clamp } from '../core/noise';
import { bayAt, bays, writeBoards } from '../world/busstation';
import { tx } from '../ui/text';

/** What tools/geo/buslines.mjs writes: the real bus lines (OpenStreetMap, ODbL) as chains of streets with their stops. */
interface Raw { edges: number; names: string[]; stops: [number, number, number][]; lines: { ref: string; from: number; to: number; op: number; col: string; cut: number; L: number; path: number[]; stops: [number, number, number][] }[] }
export interface Halt { id: number; name: string; x: number; z: number; /** metres along the line */ s: number; pole: boolean }
export interface Line { i: number; ref: string; to: string; from: string; col: string; /** 1: comes from beyond the map, 2: goes on beyond it */ cut: number; L: number; way: [Edge, number][]; /** where each street begins */ C: number[]; halts: Halt[]; /** seconds after departure: arriving and leaving */ arr: number[]; dep: number[]; every: number; shift: number }
/** one bus on its way: which line, which departure of the day, and the stop it drives to */
export interface Run { line: Line; n: number; next: number; /** line metres minus metres of its own path */ off: number; scan: number; over: boolean }
export interface Due { line: Line; n: number; stop: number; /** seconds */ eta: number; live: Agent | null }

const SPEED = 6.6, DWELL = 11, TURN = 26;
/** from the middle of the bus to its front door */ const front = (a: Agent) => -BUS_DOORS[a.model ? 2 : 0][0];
/** the fast lines 400-408 run with the long buses in silver, the town lines mostly with short ones */ const long = (l: Line, n: number) => (fast(l) ? hash(n, l.i) < 0.85 : hash(n, l.i) < 0.2), fast = (l: Line) => +l.ref >= 400 && +l.ref < 410;
const hash = (a: number, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
/** The timetable runs by itself; only the buses near the player are real vehicles. */
export class BusNet {
  lines: Line[] = []; stops: { x: number; z: number; name: string; /** letter of the platform in the bus station */ bay: string; at: [Line, number][] }[] = []; ready = false;
  /** seconds on the clock of the timetable */ private t0 = 7200; private slots: string[] = Array(BUS_SIGNS).fill(''); private wait = 0;
  constructor(private g: Game, private roads: Roads) { void this.load().catch((e) => console.warn('bus lines', e)); }
  get now() { return this.t0 + this.g.clock; }
  private async load() {
    const q: Raw = await (await fetch(import.meta.env.BASE_URL + 'world/bus.json')).json(), E = this.roads.E; if (q.edges !== E.length) { console.warn('bus.json belongs to another street file'); return; }
    this.stops = q.stops.map(([x, z, n]) => ({ x, z, name: q.names[n], bay: bayAt(x, z), at: [] }));
    q.lines.forEach((r, i) => {
      const way = r.path.map((v): [Edge, number] => [E[Math.abs(v) - 1], Math.sign(v)]), C: number[] = []; let s = 0; for (const [e] of way) { C.push(s); s += e.L; }
      const halts = r.stops.map(([id, at, p]) => ({ id, name: this.stops[id].name, x: this.stops[id].x, z: this.stops[id].z, s: at, pole: !!p }));
      const k = +r.ref, every = k >= 400 && k < 410 ? 300 : k < 20 ? 600 : k > 600 ? 1500 : 900, arr: number[] = [], dep: number[] = []; let t = 0, p = r.cut & 1 ? 0 : halts[0].s; for (const h of halts) { t += Math.max(0, h.s - p) / SPEED; arr.push(t); t += DWELL; dep.push(t); p = h.s; }
      const l: Line = { i, ref: r.ref, to: q.names[r.to], from: q.names[r.from], col: r.col, cut: r.cut, L: s, way, C, halts, arr, dep, every, shift: hash(i, 3) * every }; this.lines.push(l); halts.forEach((h, j) => this.stops[h.id].at.push([l, j]));
    });
    this.ready = true;
  }
  /** the end of the trip in seconds after departure */ private length(l: Line) { return l.dep[l.dep.length - 1] + (l.cut & 2 ? (l.L - l.halts[l.halts.length - 1].s) / SPEED : 0); }
  /** line metres of a trip t seconds after it left */
  private where(l: Line, t: number) { const H = l.halts; let p = l.cut & 1 ? 0 : H[0].s, t0 = 0; for (let i = 0; i < H.length; i++) { if (t < l.arr[i]) return p + ((H[i].s - p) * (t - t0)) / Math.max(0.1, l.arr[i] - t0); if (t < l.dep[i]) return H[i].s; p = H[i].s; t0 = l.dep[i]; } return Math.min(l.L, p + (t - t0) * SPEED); }
  private *trips(l: Line): Generator<[number, number]> { const T = this.now - l.shift, len = this.length(l), late = this.g.atmo.hours > 0.6 && this.g.atmo.hours < 5.4; for (let n = Math.ceil((T - len) / l.every); n <= Math.floor((T + (l.cut & 1 ? 0 : TURN)) / l.every); n++) if (!late || n % 2 === 0) yield [n, T - n * l.every]; }
  private index(l: Line, s: number) { let k = 0; while (k < l.C.length - 1 && l.C[k + 1] <= s) k++; return k; }
  /** the spot on the street, without lanes */
  private spot(l: Line, s: number, o: THREE.Vector3) { const k = this.index(l, s), [e, d] = l.way[k], u = clamp(s - l.C[k], 0, e.L), v = d > 0 ? u : e.L - u; let i = 0; while (i < e.D.length - 2 && e.D[i + 1] < v) i++; const f = (v - e.D[i]) / Math.max(1e-6, e.D[i + 1] - e.D[i]); return o.set(e.P[i * 2] + (e.P[i * 2 + 2] - e.P[i * 2]) * f, 0, e.P[i * 2 + 1] + (e.P[i * 2 + 3] - e.P[i * 2 + 1]) * f); }

  private slot(text: string, key: string, T: Traffic) { const used = new Set(T.list.map((a) => a.data.sign as number)); let i = this.slots.findIndex((k, j) => k === key && !used.has(j)); if (i < 0) i = this.slots.findIndex((_, j) => !used.has(j)); if (i < 0) i = Math.floor(Math.random() * BUS_SIGNS); this.slots[i] = key; busSign(i, text); return i; }
  /** what is written over the windscreen from now on */
  sign(a: Agent, ref: string, to: string) { const T = this.g.traffic, i = (a.data.sign = this.slot(ref + '|' + to, ref + to, T)); a.rnd = (i + 0.15 + 0.7 * hash(a.id, 5)) / BUS_SIGNS; }

  /** puts a trip on the street s metres along its line; null when there is no room */
  place(T: Traffic, l: Line, n: number, s: number, free = false, solo = !long(l, n)): Agent | null {
    const k0 = this.index(l, Math.max(0, s - 24)), [e, d] = l.way[k0], a = T.bus(e, d, l.way.slice(k0 + 1), solo, fast(l)); a.s = Math.max(1, s - l.C[k0]); while (!a.path.end && a.path.len < a.s + 70) a.path.extend(T.rnd); a.s = Math.min(a.s, a.path.len - 2);
    a.path.at(a.s, a.p); if (!free && T.list.some((b) => b.p.distanceToSquared(a.p) < (a.len / 2 + b.len / 2 + 14) ** 2)) return null;
    let next = l.halts.findIndex((h) => h.s > s - 3); if (next < 0) next = l.halts.length; const run: Run = { line: l, n, next, off: l.C[k0], scan: 0, over: next >= l.halts.length }; a.data.run = run; this.sign(a, l.ref, l.to); T.list.push(a); return a;
  }
  /** fills the streets around the camera with the buses that the timetable has there */
  spawn(T: Traffic, room: number, jump: boolean) {
    if (this.ready) this.boards(); if (!this.ready || room <= 0 || (!jump && --this.wait > 0)) return; this.wait = 2; const C = this.g.cam.position, p = new THREE.Vector3(), live = new Set(T.list.filter((a) => a.data.run).map((a) => a.data.run.line.i + ':' + a.data.run.n)), L: [number, Line, number, number][] = [];
    for (const l of this.lines) for (const [n, t] of this.trips(l)) { if (live.has(l.i + ':' + n)) continue; const s = this.where(l, t); this.spot(l, s, p); const d = Math.hypot(p.x - C.x, p.z - C.z); if (d > 330 || d < (jump ? 26 : 165)) continue; L.push([d, l, n, s]); }
    L.sort((a, b) => a[0] - b[0]); for (const [, l, n, s] of L) { if (room <= 0) break; if (this.place(T, l, n, s)) { room--; if (!jump) break; } }
  }

  private shown = -99;
  /** the departure boards of the bus station, while somebody is near enough to read them */
  private boards() { const C = this.g.cam.position; if (Math.abs(this.g.clock - this.shown) < 8 || Math.hypot(C.x - 340, C.z + 235) > 170) return; this.shown = this.g.clock; const by = new Map<string, Due[]>(bays.map((b) => [b.letter, []])); this.stops.forEach((s, i) => { if (s.bay) by.get(s.bay)!.push(...this.board(i, 4, true)); }); writeBoards((k) => by.get(k)!.sort((a, b) => a.eta - b.eta).map((d) => [d.line.ref, d.line.to, d.eta < 25 ? 'vertrekt nu' : Math.max(1, Math.round(d.eta / 60)) + ' min'])); }

  /** driving from stop to stop: the speed that the next stop allows */
  halt(T: Traffic, a: Agent, dt: number, decel: number): number {
    if (a.data.lead) return 99; const D = a.data, P: Path = a.path, r: Run = D.run, l = r.line; D.door ||= 0;
    if (D.dw !== undefined) {
      const o = D.door; D.dw -= dt; D.door = clamp(D.door + (D.dw > 0 ? dt / 1.4 : -dt / 1.6), 0, 1); if (!o && D.door > 0) T.say('doors', a.p, 0.7, 45); if (o === 1 && D.door < 1) T.say('doors', a.p, 0.8, 45);
      if (D.dw < -2.4) { D.dw = undefined; D.door = 0; D.req = false; if (D.halt) r.off = l.halts[r.next].s - D.halt.s; D.halt = null; r.next++; if (r.next >= l.halts.length) { r.over = true; if (!(l.cut & 2)) this.sign(a, '', tx('Geen dienst', 'Geen dienst')); } } return 0;
    }
    const h = l.halts[r.next]; if (!h) { r.over = true; return 99; }
    if (!D.halt && (r.scan -= dt) < 0) {
      r.scan = 0.35; const at = h.s - r.off; /* roughly where it lies on the own path */ if (at < a.s - 40) { r.next++; return 99; } const see = Math.max(78, a.v * a.v * 0.75); if (at > a.s + see + 50) return 99;
      let bi = -1, bd = h.pole ? 17 : 11; for (let i = P.idx(a.s); i < P.D.length && P.D[i] < a.s + see; i++) { const d = Math.hypot(P.X[i] - h.x, P.Z[i] - h.z); if (d < bd) { bd = d; bi = i; } } if (bi < 1 || bi >= P.D.length - 1) return 99;
      const s = Math.max(P.D[bi] - front(a), a.s + 0.1); if (P.D[bi] - front(a) < a.s - 9) { r.next++; return 99; } if (s - a.s < (a.v * a.v) / (2 * decel * 0.8) - 2) return 99;
      if (!this.wanted(a, r, h)) { if (P.D[bi] - front(a) - a.s < 22) { r.off = h.s - s; r.next++; } return 99; } D.halt = { s, k: r.next };
    }
    if (!D.halt) return 99; const gap = D.halt.s - a.s; if (gap < -4) { D.halt = null; r.next++; return 99; }
    if (gap < 0.35 && a.v < 0.5) { const last = r.next === l.halts.length - 1; D.dw = last || r.next === 0 ? 14 : 7 + hash(r.n, r.next) * 6; return 0; } return Math.max(gap > 0.3 ? 0.4 : 0, Math.sqrt(Math.max(0, 2 * decel * 0.5 * gap)));
  }
  /** nobody gets on or off everywhere */
  private wanted(a: Agent, r: Run, h: Halt) { const H = this.g.hpos; if (r.next === 0 || r.next === r.line.halts.length - 1 || a.data.req) return true; if (!a.data.ride && Math.hypot(h.x - H.x, h.z - H.z) < 28) return true; return hash(r.n * 7 + r.line.i, r.next) < 0.7; }

  /** the stop somebody stands at */
  near(x: number, z: number, r: number) { let b = -1, bd = r; this.stops.forEach((s, i) => { if (!s.at.length) return; const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; b = i; } }); return b; }
  /** the next buses at a stop and its neighbours with the same name, soonest first */
  board(stop: number, max = 12, only = false): Due[] {
    const S = this.stops[stop], o: Due[] = [], T = this.g.traffic; if (!S) return o; for (const s of this.stops) { if (s !== S && (only || s.name !== S.name || Math.hypot(s.x - S.x, s.z - S.z) > 190)) continue;
      for (const [l, i] of s.at) { if (i === l.halts.length - 1) continue; let best: Due | null = null; const T0 = this.now - l.shift; for (let n = Math.ceil((T0 - l.dep[i] - 90) / l.every); ; n++) { const live = T.list.find((a) => a.data.run?.line === l && a.data.run.n === n) ?? null, eta = live ? (live.data.run.next > i ? -1 : live.data.run.next === i && live.data.door > 0 ? 0 : Math.max(1, (l.halts[i].s - live.s - live.data.run.off) / 7)) : l.dep[i] - T0 + n * l.every; if (eta < 0) continue; best = { line: l, n, stop: i, eta, live }; break; }
        const had = o.findIndex((d) => d.line.ref === l.ref && d.line.to === l.to); if (had < 0) o.push(best!); else if (o[had].eta > best!.eta) o[had] = best!; } }
    return o.sort((a, b) => a.eta - b.eta).slice(0, max);
  }
  /** skips the time until this bus stands at its stop with open doors */
  call(d: Due): Agent | null {
    const T = this.g.traffic, l = d.line, h = l.halts[d.stop]; this.t0 += Math.max(0, d.eta - 3); T.list = T.list.filter((a) => a.kind !== 'bus' && Math.hypot(a.p.x - h.x, a.p.z - h.z) > 30); const a = this.place(T, l, d.n, h.s - 4.6, true); if (!a) return null;
    const P = a.path; let bi = 0, bd = 1e9; for (let i = 0; i < P.D.length; i++) { const q = Math.hypot(P.X[i] - h.x, P.Z[i] - h.z); if (q < bd && Math.abs(P.D[i] - a.s) < 45) { bd = q; bi = i; } } a.s = clamp(P.D[bi] - front(a), 1, P.len - 6); a.v = 0; a.data.run.next = d.stop; a.data.halt = { s: a.s, k: d.stop }; a.data.dw = 16; a.data.door = 0.05; return a;
  }
}
