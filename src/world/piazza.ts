import * as THREE from 'three';
import { makeMat } from '../render/material';
import type { Geo } from './geo';

/** Kept outside the builders: a function made inside one would hold its whole raw model for as long as the material lives. */
const keyOf = (s: string) => () => s;

/**
 * What hangs and stands round the Piazza on 18 Septemberplein: the lit banner under the glass roof, the loose letters
 * along its western edge, the folded steel columns, and the stone pier, box windows and awning of the green store.
 * Placed by the footprints of both buildings. The pictures on the banner are drawn here.
 */
type V3 = [number, number, number];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const RUST = 0x5b2b20, STEEL = 0x454c50;

/** a column folded from steel plate: wide at the foot, slim at two thirds, wide again under the roof */
export function column(g: Geo, x: number, y0: number, z: number, y1: number, turn: number) {
  const H = y1 - y0, R: [number, number][] = [[0.86, 0], [0.8, 0.03 * H], [0.52, 0.68 * H], [0.5, 0.74 * H], [0.68, 0.965 * H], [0.68, H]];
  const ring = ([r, h]: [number, number]): V3[] => [[1, 0.42], [0.42, 0.72], [-0.42, 0.72], [-1, 0.42], [-1, -0.42], [-0.42, -0.72], [0.42, -0.72], [1, -0.42]].map(([a, b]) => [a * r, h, b * r]);
  g.use('plaster', RUST); g.push().at(x, y0, z, turn); for (let i = 1; i < R.length; i++) { const a = ring(R[i - 1]), b = ring(R[i]); for (let k = 0; k < 8; k++) { const n = (k + 1) % 8; g.quad(a[k], a[n], b[n], b[k]); } } g.use('metal', 0x3a3f42); g.box(0, H, 0, 1.9, 0.14, 1.3); g.pop();
}
/** girders of the glass roof: two chords with a zigzag between them */
export function girder(g: Geo, a: V3, b: V3, deep: number, n: number) {
  g.use('metal', STEEL); const A = V(...a), B = V(...b), D = V(0, -deep, 0); g.strut(A, B, 0.15, 4, { square: true }); g.strut(A.clone().add(D), B.clone().add(D), 0.11, 4, { square: true });
  for (let i = 0; i < n; i++) { const p = A.clone().lerp(B, i / n), q = A.clone().lerp(B, (i + 1) / n); g.strut(i % 2 ? p.clone().add(D) : p, i % 2 ? q : q.clone().add(D), 0.055, 5); }
}
/** P I A Z Z A, 1.6 m high, one Z in orange; read from the west */
export function letters(g: Geo, x: number, y: number, z: number, turn: number) {
  const H = 1.6, W = 0.11, bar = (a: [number, number], b: [number, number]) => { const A = V(a[0], a[1], 0), d = V(b[0] - a[0], b[1] - a[1], 0), L = d.length(); g.with(A.x, A.y, 0, 0, () => g.box(L / 2, -W, 0, L, W * 2, 0.17), 0, Math.atan2(d.y, d.x)); };
  const w = [1.0, 0.2, 1.35, 1.2, 1.2, 1.35], gap = 0.62; let u = 0; g.push().at(x, y, z, turn);
  [...'PIAZZA'].forEach((c, i) => {
    g.use('plaster', i === 4 ? 0xe0781c : 0x17191b, i === 4 ? 0.25 : 0); const X = u, R = u + w[i]; if (c === 'P') { bar([X + W, 0], [X + W, H]); const r = 0.42, y0 = H - r - W * 0.2; bar([X + W, y0 + r], [X + 0.6, y0 + r]); bar([X + W, y0 - r], [X + 0.6, y0 - r]); for (let k = 0; k < 9; k++) { const a = -Math.PI / 2 + (k / 9) * Math.PI, b = a + Math.PI / 9; bar([X + 0.58 + Math.cos(a) * r, y0 + Math.sin(a) * r], [X + 0.58 + Math.cos(b) * r, y0 + Math.sin(b) * r]); } }
    else if (c === 'I') bar([X + W, 0], [X + W, H]); else if (c === 'A') { bar([X, 0], [(X + R) / 2, H]); bar([(X + R) / 2, H], [R, 0]); bar([X + 0.27, 0.5], [R - 0.27, 0.5]); } else { bar([X, H - W], [R, H - W]); bar([R - 0.06, H - W], [X + 0.06, W]); bar([X, W], [R, W]); }
    g.use('metal', 0x9aa1a4); for (const s of w[i] < 0.5 ? [0.5] : [0.22, 0.78]) g.strut([X + w[i] * s, H - 0.1, 0], [X + w[i] * s, H + 0.85, 0], 0.018, 5); u = R + gap;
  }); g.pop();
}
/** a lit banner seen from both sides; its picture changes every nine seconds */
export class Banner {
  mesh: THREE.Group; private x: CanvasRenderingContext2D; private t: THREE.CanvasTexture; private at = -1;
  constructor(readonly w: number, readonly h: number) {
    const c = document.createElement('canvas'); c.width = 768; c.height = Math.round((768 * h) / w); this.x = c.getContext('2d')!; this.t = new THREE.CanvasTexture(c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 8; this.draw(0);
    const m = makeMat({ name: 'banner', params: { map: this.t }, surface: 'gRough=.35; gAO=1.; gEmi=diffuseColor.rgb*(.42+uNight*.75);' }); m.customProgramCacheKey = keyOf('banner'); const q = new THREE.PlaneGeometry(w, h); this.mesh = new THREE.Group(); for (const s of [0, 1]) { const o = new THREE.Mesh(q, m); o.rotation.y = s * Math.PI; o.position.z = s ? -0.17 : 0.17; this.mesh.add(o); }
  }
  private draw(i: number) {
    const x = this.x, W = x.canvas.width, H = x.canvas.height, text = (s: string, y: number, size: number, c: string, weight = 700, fit = 0.86) => { x.font = `${weight} ${size}px "Avenir Next Condensed", "Helvetica Neue", Arial`; const k = Math.min(1, (W * fit) / x.measureText(s).width); x.font = `${weight} ${Math.round(size * k)}px "Avenir Next Condensed", "Helvetica Neue", Arial`; x.fillStyle = c; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, W / 2, y); };
    x.fillStyle = ['#f3f7fb', '#15283a', '#f6ead6'][i]; x.fillRect(0, 0, W, H); const band = H * 0.15;
    { const n = [...'PIAZZA'], s = W * 0.17, w0 = W * 0.125; x.font = `300 ${s}px "Helvetica Neue", Arial`; x.textAlign = 'center'; x.textBaseline = 'middle'; n.forEach((c, k) => { x.fillStyle = k === 4 ? '#e0781c' : i === 1 ? '#f3f7fb' : '#17191b'; x.fillText(c, W / 2 + (k - 2.5) * w0, H * 0.11); }); }
    if (i === 0) { text('WELKOM', H * 0.4, W * 0.27, '#cf7a2e'); text('IN PIAZZA', H * 0.53, W * 0.27, '#cf7a2e'); }
    else if (i === 1) { text('EINDHOVEN', H * 0.56, W * 0.2, '#f3f7fb', 600); text('LICHTSTAD', H * 0.65, W * 0.2, '#ffc46b', 700); const a = x.createRadialGradient(W / 2, H * 0.34, 6, W / 2, H * 0.34, W * 0.36); a.addColorStop(0, 'rgba(255,214,140,1)'); a.addColorStop(0.3, 'rgba(255,190,96,.55)'); a.addColorStop(1, 'rgba(255,190,96,0)'); x.fillStyle = a; x.fillRect(0, H * 0.16, W, H * 0.36); x.strokeStyle = '#ffe9c4'; x.lineWidth = 9; x.beginPath(); x.arc(W / 2, H * 0.33, W * 0.13, 0.8 * Math.PI, 2.2 * Math.PI); x.lineTo(W * 0.56, H * 0.415); x.lineTo(W * 0.44, H * 0.415); x.closePath(); x.stroke(); }
    else { text('WINKELEN', H * 0.33, W * 0.22, '#7c2f22'); text('ETEN', H * 0.45, W * 0.22, '#cf7a2e'); text('FILM', H * 0.57, W * 0.22, '#245a4c'); text('elke dag open', H * 0.7, W * 0.12, '#17191b', 400); }
    x.fillStyle = '#b4624a'; x.fillRect(0, H - band, W, band); text(['GRAND OPENING', '18 SEPTEMBERPLEIN', 'TOT 20:00 UUR'][i], H - band / 2, W * 0.12, '#fbf4ea', 400); this.t.needsUpdate = true;
  }
  update(near: boolean) { if (!near) return; const i = Math.floor(performance.now() / 9000) % 3; if (i !== this.at) { this.at = i; this.draw(i); } }
}
/** frame, hangers and the green and red edge of the banner; local origin in its middle */
export function frame(g: Geo, w: number, h: number, up: number) {
  g.use('metal', 0x16181a); for (const s of [-1, 1]) { g.box(s * (w / 2 + 0.06), -h / 2 - 0.12, 0, 0.12, h + 0.24, 0.4); g.box(0, s > 0 ? h / 2 : -h / 2 - 0.12, 0, w, 0.12, 0.4); for (const k of [-1, 1]) g.strut([s * w * 0.36, h / 2 + 0.1, k * 0.1], [s * w * 0.4, up, k * 0.5], 0.02, 5); }
  g.box(0, -h / 2, 0, w, h, 0.32); for (const [c, y] of [[0x1f7a45, h * 0.17], [0xc8281f, -h * 0.38]] as const) { g.use('plaster', c, 0.4); g.box(w / 2 + 0.15, y, 0, 0.05, h * 0.36, 0.3); }
}
/** small floodlights on arms along the edge of the roof */
export function spots(g: Geo, a: V3, b: V3, out: [number, number], every: number) {
  const A = V(...a), B = V(...b), n = Math.max(1, Math.round(A.distanceTo(B) / every)); for (let i = 0; i <= n; i++) { const p = A.clone().lerp(B, i / n), q = V(p.x + out[0] * 0.55, p.y + 0.38, p.z + out[1] * 0.55), t = V(q.x + out[0] * 0.42, q.y - 0.2, q.z + out[1] * 0.42); g.use('metal', 0x6d7476); g.strut(p, q, 0.03, 6); g.use('metal', 0x9aa2a4); g.strut(V(q.x - out[0] * 0.1, q.y + 0.05, q.z - out[1] * 0.1), t, 0.13, 12); }
}
/** along the south wall of the green store: s metres from its western corner */
export function store(g: Geo, G0: number) {
  const X = 231, Z = 17.9, d = V(52, 0, -5.6).normalize(), yaw = Math.atan2(-d.z, d.x); g.push().at(X, G0, Z, yaw);
  g.use('plaster', 0xd8d4ca); g.box(-0.35, 0, -0.35, 1.5, 24.2, 1.6, { bevel: 0.04 }); g.use('plaster', 0xbab6ac); for (let y = 2.9; y < 24; y += 2.9) g.box(-0.35, y, -0.35, 1.52, 0.025, 1.62);
  for (const [s, y, w, h] of [[5.2, 17.4, 3.6, 2.7], [3.6, 11.2, 4.2, 2.3], [17.5, 14.6, 3.6, 2.6], [29, 10.6, 4.4, 2.3]]) { g.use('plaster', 0xf1f1ec); g.box(s, y, 0.3, w, 0.16, 0.95); g.box(s, y + h - 0.16, 0.3, w, 0.16, 0.95); for (const k of [-1, 1]) g.box(s + k * (w / 2 - 0.08), y, 0.3, 0.16, h, 0.95); g.use('plaster', 0xcfd9de, 0.3); g.box(s, y + 0.16, 0.5, w - 0.3, h - 0.32, 0.03); }
  g.use('metal', 0x33302f); g.box(17.2, 4.55, 1.5, 36, 0.34, 3.4, { bevel: 0.03 }); g.use('plaster', 0xfff0d8, 1.2); for (let s = 1.5; s < 34; s += 3) g.box(s, 4.53, 1.6, 0.26, 0.02, 0.26); g.pop();
}
