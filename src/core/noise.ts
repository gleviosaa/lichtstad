// Deterministic random + gradient noise used by every procedural system on the CPU.
export function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export type Rng = () => number;
export const rr = (r: Rng, a: number, b: number) => a + (b - a) * r();
export const pick = <T>(r: Rng, a: T[]) => a[Math.floor(r() * a.length) % a.length];

const P = new Uint8Array(512);
{
  const r = mulberry(1891); // the year Philips lit its first bulb in Eindhoven
  const p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
}
export function hash2(x: number, y: number) { return P[(P[x & 255] + y) & 255] / 255; }
const G = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1.414, 0], [-1.414, 0], [0, 1.414], [0, -1.414]];
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
export function perlin(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const X = xi & 255, Y = yi & 255, u = fade(xf), v = fade(yf);
  const g = (h: number, a: number, b: number) => { const q = G[h & 7]; return q[0] * a + q[1] * b; };
  const n00 = g(P[P[X] + Y], xf, yf), n10 = g(P[P[X + 1] + Y], xf - 1, yf);
  const n01 = g(P[P[X] + Y + 1], xf, yf - 1), n11 = g(P[P[X + 1] + Y + 1], xf - 1, yf - 1);
  const a = n00 + (n10 - n00) * u, b = n01 + (n11 - n01) * u;
  return (a + (b - a) * v) * 0.7;
}
export function fbm(x: number, y: number, oct = 5, lac = 2.03, gain = 0.5) {
  let s = 0, a = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * perlin(x, y); n += a; a *= gain; x = x * lac + 17.3; y = y * lac - 9.1; }
  return s / n;
}
export function ridged(x: number, y: number, oct = 5) {
  let s = 0, a = 0.5, prev = 1;
  for (let i = 0; i < oct; i++) {
    let n = 1 - Math.abs(perlin(x, y) * 1.6); n *= n;
    s += n * a * prev; prev = n; a *= 0.5; x = x * 2.07 + 5.2; y = y * 2.07 + 1.3;
  }
  return s;
}
export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const sat = (x: number) => clamp(x, 0, 1);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);
export const angDiff = (a: number, b: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
