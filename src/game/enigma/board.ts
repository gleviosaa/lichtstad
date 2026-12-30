import { tx } from '../../ui/text';

/** the drawing area every puzzle works in, whatever the size of the screen */
export const W = 1000, H = 620, TAU = Math.PI * 2;
export type C2 = CanvasRenderingContext2D;
export type Say = [string, string];

/** One puzzle that is played in a window: a state that can be written down, a picture, and what a finger does to it. */
export abstract class Board<S extends object = any> {
  s: S; private past: string[] = []; private first: string;
  /** a thing that is moving on its own, so the picture has to be drawn again */ busy = false; /** sounds asked for since the last picture */ pings: string[] = [];
  set ping(v: string) { this.pings.push(v); }
  constructor(s: S) { this.s = s; this.first = JSON.stringify(s); }
  abstract draw(c: C2, t: number): void;
  abstract get won(): boolean;
  down(_x: number, _y: number, _right = false) {}
  move(_x: number, _y: number, _held = false) {}
  up(_x: number, _y: number) {}
  key(_code: string): boolean { return false; }
  step(_dt: number) {}
  /** where the arrow keys take the pointer */ stops(): [number, number][] { return []; }
  /** one line under the picture */ note() { return ''; }
  /** remember the state before a move */
  protected mark() { const j = JSON.stringify(this.s); if (this.past[this.past.length - 1] !== j) this.past.push(j); if (this.past.length > 400) this.past.shift(); }
  get changed() { return JSON.stringify(this.s) !== this.first; }
  get canUndo() { return this.past.length > 0; }
  undo() { const j = this.past.pop(); if (j) { this.s = JSON.parse(j); this.fresh(); } }
  reset() { this.past = []; this.s = JSON.parse(this.first); this.fresh(); }
  /** after the state was put back: forget what was half done */ protected fresh() {}
}

export const rng = (s: number) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const mix = <T,>(r: () => number, a: T[]) => { const o = a.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };

// ---- drawing
export const box = (c: C2, x: number, y: number, w: number, h: number, r: number, fill?: string | CanvasGradient | null, line?: string | null, lw = 2) => { c.beginPath(); c.roundRect(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.lineWidth = lw; c.strokeStyle = line; c.stroke(); } };
export const disc = (c: C2, x: number, y: number, r: number, fill?: string | CanvasGradient | null, line?: string | null, lw = 2) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.lineWidth = lw; c.strokeStyle = line; c.stroke(); } };
export const say = (c: C2, s: string, x: number, y: number, size = 24, col = '#f4efe4', al: CanvasTextAlign = 'center', w = 600) => { c.font = `${w} ${size}px "Instrument Sans", system-ui, sans-serif`; c.fillStyle = col; c.textAlign = al; c.textBaseline = 'middle'; c.fillText(s, x, y); };
export const seg = (c: C2, x: number, y: number, X: number, Y: number, w: number, col: string, cap: CanvasLineCap = 'round') => { c.beginPath(); c.moveTo(x, y); c.lineTo(X, Y); c.lineWidth = w; c.lineCap = cap; c.strokeStyle = col; c.stroke(); };
export const path = (c: C2, p: [number, number][], w: number, col: string) => { if (!p.length) return; c.beginPath(); c.moveTo(...p[0]); for (const q of p.slice(1)) c.lineTo(...q); c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = col; c.stroke(); };
export const fade = (c: C2, x: number, y: number, X: number, Y: number, ...cols: string[]) => { const g = c.createLinearGradient(x, y, X, Y); cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), k)); return g; };
export const halo = (c: C2, x: number, y: number, r: number, col: string, a = 1) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); };
/** a table to work on: wood, slate, brass, paper, night */
export const ground = (c: C2, k: 'wood' | 'slate' | 'paper' | 'night' | 'green' | 'steel') => {
  const K = { wood: ['#6b4527', '#4a2d18', '#7d5432'], slate: ['#232c33', '#161d23', '#303b43'], paper: ['#efe4cb', '#dfcfad', '#c9b68e'], night: ['#0d1830', '#070c1a', '#18264a'], green: ['#1f5a44', '#123a2c', '#2b7257'], steel: ['#434c53', '#2b3238', '#59646c'] }[k];
  c.fillStyle = fade(c, 0, 0, 0, H, K[0], K[1]); c.fillRect(0, 0, W, H); c.save(); c.globalAlpha = k === 'wood' ? 0.34 : 0.16; c.strokeStyle = K[2]; c.lineWidth = k === 'wood' ? 2 : 1; const r = rng(k.length * 91);
  if (k === 'wood') for (let i = 0; i < 46; i++) { const y = r() * H, a = r() * 9; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(W * 0.3, y + a, W * 0.6, y - a, W, y + a * 0.6); c.stroke(); }
  else if (k === 'paper') for (let i = 0; i < 900; i++) { c.fillStyle = K[2]; c.fillRect(r() * W, r() * H, 1 + r() * 2, 1); }
  else if (k === 'night') for (let i = 0; i < 90; i++) { c.fillStyle = '#fff'; c.fillRect(r() * W, r() * H, 1.4, 1.4); }
  else for (let i = 0; i < 500; i++) { c.fillStyle = i % 2 ? '#fff' : '#000'; c.fillRect(r() * W, r() * H, 1 + r() * 14, 1); }
  c.restore();
};
/** a button inside the picture */
export const knob = (c: C2, s: string, x: number, y: number, w: number, h: number, on = false, dim = false) => { c.save(); if (dim) c.globalAlpha = 0.4; box(c, x - w / 2, y - h / 2, w, h, 12, on ? '#ffc46b' : '#1b242bdd', on ? '#fff1d2' : '#ffffff55', 2); say(c, s, x, y + 1, Math.min(24, h * 0.44), on ? '#14181d' : '#f4efe4'); c.restore(); };
export const inBox = (px: number, py: number, x: number, y: number, w: number, h: number) => Math.abs(px - x) <= w / 2 && Math.abs(py - y) <= h / 2;
export const L = (p: Say) => tx(p[0], p[1]);
/** which way a finger went */
export const swipe = (dx: number, dy: number): [number, number] | null => (Math.hypot(dx, dy) < 26 ? null : Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]);
export const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };
/** a field of squares in the picture */
export class Grid {
  constructor(public w: number, public h: number, public size: number, public ox = (W - w * size) / 2, public oy = (H - h * size) / 2) {}
  at(x: number, y: number) { const a = Math.floor((x - this.ox) / this.size), b = Math.floor((y - this.oy) / this.size); return a < 0 || b < 0 || a >= this.w || b >= this.h ? -1 : b * this.w + a; }
  x(i: number) { return this.ox + ((i % this.w) + 0.5) * this.size; }
  y(i: number) { return this.oy + (Math.floor(i / this.w) + 0.5) * this.size; }
  /** squares that share a side */
  near(i: number) { const x = i % this.w, o: number[] = []; if (x) o.push(i - 1); if (x < this.w - 1) o.push(i + 1); if (i >= this.w) o.push(i - this.w); if (i + this.w < this.w * this.h) o.push(i + this.w); return o; }
  get stops(): [number, number][] { return Array.from({ length: this.w * this.h }, (_, i) => [this.x(i), this.y(i)]); }
}
