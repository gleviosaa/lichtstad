import * as THREE from 'three';
import type { Game } from './game';
import type { Hero } from './hero';
import type { Slot } from './life';
import { VEIL } from './hero';
import { Geo } from '../world/geo';
import { soft } from './furniture';


export interface Garment { id: string; slot: Slot; n: [string, string]; price: number; /** 1 HEMA, 0 De Bijenkorf */ shop: number; /** colour on the chip */ c: number; /** weave: 1 plain, 2 stripes, 3 cable knit, 4 check, 5 denim; shoes: 1 low, 2 boots */ w?: number; /** the body stays covered by the bedroll, or not */ pack?: boolean; build?: (g: Geo, at: Body) => void }
/** how far the clothes reach from the middle of the body, at height y in direction a */
type Body = (y: number, a: number) => number;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), PI = Math.PI;
/** the head under a hat is a little deeper than wide */
const crown = (g: Geo, y: number, f: () => void) => g.with(0, y, -0.005, 0, f, 0, 0, [1, 1, 1.14]);
const ring = (g: Geo, r: number, y: number, t: number) => g.tube(Array.from({ length: 29 }, (_, i) => V(Math.cos((i / 28) * 2 * PI) * r, y, Math.sin((i / 28) * 2 * PI) * r)), t, 8);
/** a strap over the shoulder and round the body: height by direction */
function strap(g: Geo, at: Body, y: (a: number) => number, a0: number, a1: number, w: number) {
  const n = 40, p: number[] = [], q: number[] = [], ix: number[] = []; for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n, h = y(a), r = at(h, a) + 0.007; for (const s of [-1, 1]) { p.push(Math.sin(a) * r, h + (s * w) / 2, Math.cos(a) * r); q.push(Math.sin(a), 0, Math.cos(a)); } if (i < n) { const k = i * 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } } g.raw(p, q, ix);
}
const pack = (c: number, trim: number) => (g: Geo, at: Body) => {
  const z = -at(1.25, PI) - 0.075; g.use('plaster', c); soft(g, 0, 1.02, z, 0.3, 0.42, 0.15, 0.06, 0.02); soft(g, 0, 1.06, z - 0.08, 0.23, 0.18, 0.06, 0.028, 0.008); soft(g, 0, 1.35, z - 0.005, 0.28, 0.1, 0.17, 0.045, 0.008);
  g.use('leather', trim); for (const s of [-1, 1]) { g.box(s * 0.07, 1.14, z - 0.113, 0.022, 0.24, 0.006); g.tube([V(s * 0.09, 1.41, z + 0.08), V(s * 0.115, 1.5, -0.05), V(s * 0.12, 1.49, 0.05), V(s * 0.125, 1.38, at(1.38, s * 0.8) * 0.75 + 0.012), V(s * 0.135, 1.24, at(1.24, s * 0.9) * 0.68 + 0.012), V(s * 0.165, 1.12, 0.03), V(s * 0.13, 1.08, z + 0.07)], 0.013, 8); }
  g.tube([V(-0.03, 1.43, z), V(-0.03, 1.47, z), V(0.03, 1.47, z), V(0.03, 1.43, z)], 0.006, 6);
};
const side = (c: number, flap: number, w: number, h: number) => (g: Geo, at: Body) => { const x = at(0.9, PI / 2) + 0.055; g.use('leather', c); g.with(x, 0.9 - h / 2, -0.02, PI / 2, () => { soft(g, 0, 0, 0, w, h, 0.085, 0.028, 0.008); g.use('leather', flap); soft(g, 0, h * 0.42, 0.012, w + 0.008, h * 0.6, 0.082, 0.026, 0.006); g.use('brass', 0xd8b060); g.box(0, h * 0.44, 0.056, 0.03, 0.028, 0.008); }); g.use('leather', flap); strap(g, at, (a) => 1.225 - 0.262 * Math.sin(a), -PI, PI, 0.032); };

const beanie = (c: number, ball = false) => (g: Geo) => crown(g, 1.752, () => { g.use('plaster', c); g.sphere(0, 0.012, 0, 0.113, 28, { squash: 0.98, from: -0.05 }); ring(g, 0.111, 0.012, 0.019); if (ball) g.sphere(0, 0.132, 0, 0.03, 14); });

/** Everything besides the coats, which came first and keep their own list in wardrobe.ts. */
export const GARMENTS: Garment[] = [
  { id: 'top-breton', slot: 'top', n: ['Denizci çizgili kazak', 'Breton stripe jumper'], price: 9, shop: 1, c: 0xe9e4d6, w: 2 },
  { id: 'top-cable', slot: 'top', n: ['Krem saç örgüsü kazak', 'Cream cable-knit jumper'], price: 16, shop: 0, c: 0xe3d6bb, w: 3 },
  { id: 'top-black', slot: 'top', n: ['Siyah boğazlı', 'Black roll-neck'], price: 12, shop: 0, c: 0x1b1c1f, w: 1 },
  { id: 'top-orange', slot: 'top', n: ['Turuncu bayram kazağı', 'Orange King’s Day jumper'], price: 7, shop: 1, c: 0xf07a1c, w: 1 },
  { id: 'top-flannel', slot: 'top', n: ['Kırmızı oduncu gömleği', 'Red flannel shirt'], price: 11, shop: 1, c: 0xa52a26, w: 4 },
  { id: 'low-jeans', slot: 'bottom', n: ['Mavi kot', 'Blue jeans'], price: 10, shop: 1, c: 0x44566e, w: 5 },
  { id: 'low-black', slot: 'bottom', n: ['Siyah kot', 'Black jeans'], price: 10, shop: 1, c: 0x222327, w: 5 },
  { id: 'low-chino', slot: 'bottom', n: ['Kum rengi chino', 'Sand chinos'], price: 13, shop: 0, c: 0xb39a6d, w: 1 },
  { id: 'low-check', slot: 'bottom', n: ['Gri kareli kumaş pantolon', 'Grey checked trousers'], price: 17, shop: 0, c: 0x74777c, w: 4 },
  { id: 'shoe-white', slot: 'shoes', n: ['Beyaz spor ayakkabı', 'White sneakers'], price: 12, shop: 1, c: 0xeeece6, w: 1 },
  { id: 'shoe-red', slot: 'shoes', n: ['Kırmızı spor ayakkabı', 'Red sneakers'], price: 12, shop: 1, c: 0xb8352c, w: 1 },
  { id: 'shoe-black', slot: 'shoes', n: ['Siyah deri bot', 'Black leather boots'], price: 18, shop: 0, c: 0x24221f, w: 2 },
  { id: 'shoe-rain', slot: 'shoes', n: ['Sarı yağmur çizmesi', 'Yellow rain boots'], price: 9, shop: 1, c: 0xe8b321, w: 2 },
  { id: 'hat-beanie', slot: 'hat', n: ['Hardal bere', 'Mustard beanie'], price: 6, shop: 1, c: 0xc68a22, build: beanie(0xc68a22, true) },
  { id: 'hat-cap', slot: 'hat', n: ['Lacivert şapka', 'Navy cap'], price: 7, shop: 1, c: 0x22304d, build: (g) => { crown(g, 1.768, () => { g.use('plaster', 0x22304d); g.sleek = true; g.sphere(0, 0, 0, 0.114, 28, { squash: 0.82, from: 0 }); ring(g, 0.113, 0.003, 0.004); g.sphere(0, 0.093, 0, 0.008, 8); g.sleek = false; }); g.push().at(0, 1.77, 0.09, 0, 0.16); g.slab(Array.from({ length: 13 }, (_, i): [number, number] => [Math.cos((i / 12) * PI) * 0.094, Math.sin((i / 12) * PI) * 0.112]), 0, 0.007); g.pop(); } },
  { id: 'hat-bowler', slot: 'hat', n: ['Siyah melon şapka', 'Black bowler'], price: 22, shop: 0, c: 0x1c1c1e, build: (g) => crown(g, 1.775, () => { g.use('plaster', 0x1c1c1e); g.sleek = true; g.lathe([[0.112, -0.004], [0.158, 0.004], [0.166, 0.018], [0.16, 0.012], [0.113, 0.006], [0.112, 0.05], [0.1, 0.092], [0.07, 0.117], [0.03, 0.125], [0.0001, 0.126]], 36); g.sleek = false; g.use('leather', 0x3a302a); g.lathe([[0.1145, 0.008], [0.1145, 0.032]], 36); }) },
  { id: 'hat-straw', slot: 'hat', n: ['Hasır şapka', 'Straw hat'], price: 9, shop: 1, c: 0xd9bb7a, build: (g) => crown(g, 1.775, () => { g.use('wood', 0xe2c684); g.lathe([[0.112, -0.004], [0.19, -0.012], [0.232, -0.006], [0.19, -0.006], [0.113, 0.006], [0.108, 0.075], [0.096, 0.09], [0.0001, 0.094]], 40); g.use('plaster', 0x9a3428); g.lathe([[0.1145, 0.008], [0.1125, 0.036]], 36); }) },
  { id: 'hat-helmet', slot: 'hat', n: ['Scooter kaskı', 'Scooter helmet'], price: 14, shop: 0, c: 0xf0ede4, build: (g) => crown(g, 1.752, () => { g.use('plaster', 0xf0ede4); g.sleek = true; g.sphere(0, 0.018, 0, 0.133, 34, { squash: 0.98, from: 0 }); g.lathe([[0.112, -0.095], [0.128, -0.075], [0.133, 0.018]], 30, 0.62 * -PI / 2 - PI / 2 - 0.3, 0.62 * PI / 2 - PI / 2 + 0.3); g.sleek = false; g.use('leather', 0x1d1e20); ring(g, 0.1325, 0.018, 0.0045); g.with(0, 0.05, 0.118, 0, () => g.slab(Array.from({ length: 11 }, (_, i): [number, number] => [Math.cos((i / 10) * PI) * 0.09, Math.sin((i / 10) * PI) * 0.055]), 0, 0.006), 0.2); }) },
  { id: 'bag-pack', slot: 'bag', n: ['Yeşil sırt çantası', 'Green backpack'], price: 15, shop: 1, c: 0x3f5a40, pack: true, build: pack(0x3f5a40, 0x6e4526) },
  { id: 'bag-city', slot: 'bag', n: ['Siyah şehir çantası', 'Black city backpack'], price: 24, shop: 0, c: 0x26282c, pack: true, build: pack(0x26282c, 0x16171a) },
  { id: 'bag-post', slot: 'bag', n: ['Deri postacı çantası', 'Leather messenger bag'], price: 19, shop: 0, c: 0x8a5229, build: side(0x8a5229, 0x6f3f1e, 0.32, 0.24) },
  { id: 'bag-tape', slot: 'bag', n: ['Kırmızı omuz çantası', 'Red shoulder bag'], price: 8, shop: 1, c: 0xa8332b, build: side(0xa8332b, 0x8a251f, 0.24, 0.18) },
  // everybody owns these from the start: the outfits of the character page are made of them, see sets.ts
  { id: 'top-tribune', slot: 'top', n: ['Kırmızı beyaz çizgili kazak', 'Red and white striped jumper'], price: 0, shop: -1, c: 0x9c211f, w: 6 },
  { id: 'top-work', slot: 'top', n: ['Mavi iş gömleği', 'Blue work shirt'], price: 0, shop: -1, c: 0x4f6c8f, w: 5 },
  { id: 'top-plum', slot: 'top', n: ['Mürdüm kazak', 'Plum jumper'], price: 0, shop: -1, c: 0x5a2a42, w: 1 },
  { id: 'top-moss', slot: 'top', n: ['Yosun yeşili kazak', 'Moss green jumper'], price: 0, shop: -1, c: 0x56633f, w: 3 },
  { id: 'top-rust', slot: 'top', n: ['Kiremit rengi örgü kazak', 'Rust knitted jumper'], price: 0, shop: -1, c: 0x9a4f2c, w: 3 },
  { id: 'top-oat', slot: 'top', n: ['Yulaf rengi kazak', 'Oat jumper'], price: 0, shop: -1, c: 0xc8b896, w: 1 },
  { id: 'low-wash', slot: 'bottom', n: ['Açık mavi kot', 'Washed jeans'], price: 0, shop: -1, c: 0x70859e, w: 5 },
  { id: 'low-soot', slot: 'bottom', n: ['Antrasit pantolon', 'Charcoal trousers'], price: 0, shop: -1, c: 0x313236, w: 1 },
  { id: 'low-earth', slot: 'bottom', n: ['Toprak rengi pantolon', 'Earth brown trousers'], price: 0, shop: -1, c: 0x5f4a36, w: 1 },
  { id: 'low-navy', slot: 'bottom', n: ['Lacivert pantolon', 'Navy trousers'], price: 0, shop: -1, c: 0x2a3550, w: 1 },
  { id: 'shoe-canvas', slot: 'shoes', n: ['Bez ayakkabı', 'Canvas shoes'], price: 0, shop: -1, c: 0x8f8672, w: 1 },
  { id: 'shoe-brown', slot: 'shoes', n: ['Kahverengi bot', 'Brown boots'], price: 0, shop: -1, c: 0x56391f, w: 2 },
  { id: 'hat-wool', slot: 'hat', n: ['Gri bere', 'Grey beanie'], price: 0, shop: -1, c: 0x5b5d61, build: beanie(0x5b5d61) },
  { id: 'bag-none', slot: 'bag', n: ['Çantasız', 'No bag'], price: 0, shop: -1, c: 0x3a4148, pack: true },
];
/** what nobody has to buy */
export const STARTERS = GARMENTS.filter((q) => q.shop < 0).map((q) => q.id);
export const garment = (id?: string) => GARMENTS.find((q) => q.id === id);

/** what is worn, by slot: top, bottom, shoes, hat, bag */
export const SLOTS = ['top', 'bottom', 'shoes', 'hat', 'bag'] as const;

/** Dresses one walker. Cloth is recoloured where it is; hats and bags are little models on a bone. */
export class Clothes {
  private on = ''; /** the body the bag was made for */ private fit = 0; private hat: THREE.Object3D | null = null; private bag: THREE.Object3D | null = null; private static body: Body | null = null;
  /** `hatted`: a hat needs hair under it instead of the hood */
  constructor(private h: Hero, private hatted: (on: boolean) => void) {}
  /** how far the body reaches out, by height and direction; everybody has the same one, some a little wider */
  private static reach(h: Hero): Body {
    const wide = (b: Body): Body => (y, a) => b(y, a) * h.girth(y); if (Clothes.body) return wide(Clothes.body); const P = h.mesh.geometry.attributes.position.array, M = h.mesh.geometry.attributes.aMat.array, N = 48, H = 60, T = new Float32Array(N * H).fill(0.1);
    for (let i = 0; i < P.length / 3; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], j = Math.floor((y - 0.7) / 0.015); if (j < 0 || j >= H || Math.abs(x) > 0.23 || (M[i * 4 + 2] === 0 ? M[i * 4] !== 19 || z < -0.19 : M[i * 4 + 3] === 4)) continue; const k = Math.floor(((Math.atan2(x, z) / (2 * PI) + 1) % 1) * N); T[j * N + k] = Math.max(T[j * N + k], Math.hypot(x, z)); }
    return wide(Clothes.body = (y, a) => { const j = Math.min(H - 2, Math.max(1, Math.floor((y - 0.7) / 0.015))), k = Math.floor((((a / (2 * PI)) % 1) + 1) * N); let r = 0; for (let d = -1; d <= 1; d++) for (let e = -1; e <= 1; e++) r = Math.max(r, T[(j + d) * N + ((k + e + N) % N)]); return r; });
  }
  private hang(bone: string, q?: Garment) {
    const h = this.h; if (!q?.build) return null; const g = new Geo(); g.solid = false; q.build(g, Clothes.reach(h)); const m = g.build({ shadow: 'visual' }), sk = h.mesh.skeleton, i = sk.bones.findIndex((b) => b.name === bone); const w = new THREE.Group(); w.add(m); w.applyMatrix4(sk.boneInverses[i]); sk.bones[i].add(w); return w;
  }
  private drop(o: THREE.Object3D | null) { if (!o) return; o.removeFromParent(); o.traverse((q) => { if (q instanceof THREE.Mesh) q.geometry.dispose(); }); }
  show(on: boolean) { for (const o of [this.hat, this.bag]) if (o) o.visible = on; }
  wear(ids: readonly (string | undefined)[]) {
    const h = this.h, W = SLOTS.map((s, i) => { const q = garment(ids[i]); return q?.slot === s ? q : undefined; }), fits = this.fit === h.figure, key = W.map((q) => q?.id ?? '').join(); if ((key === this.on && fits) || !h.mesh) return; this.fit = h.figure; const was = this.on.split(','); this.on = key;
    const set = (v: THREE.Vector4, q?: Garment) => { if (!q) { v.set(0, 0, 0, 0); return; } const c = new THREE.Color(q.c); v.set(c.r, c.g, c.b, q.w ?? 1); }; set(h.top.value, W[0]); set(h.low.value, W[1]); set(h.shoe.value, W[2]);
    if ((was[3] ?? '') !== (W[3]?.id ?? '')) { this.drop(this.hat); this.hat = this.hang('head', W[3]); this.hatted(!!W[3]); }
    if ((was[4] ?? '') !== (W[4]?.id ?? '') || !fits) { this.drop(this.bag); this.bag = this.hang(W[4]?.pack ? 'spine.003' : 'spine.002', W[4]); h.pack = !!W[4]?.pack; h.scarf.back = h.pack ? -0.4 : 0; }
  }
}

/** Puts the clothes of the wardrobe on the player's walker; the coats came first and keep their own list in wardrobe.ts. */
export class Outfit {
  private clothes: Clothes | null = null;
  /** worn while trying on; the save decides otherwise */ trial: Partial<Record<Slot, string>> | null = null;
  constructor(private g: Game) {}
  /** the ids by slot, as friends see them */
  get ids() { const W = this.trial ?? this.g.life.wear; return SLOTS.map((s) => (s === 'hat' && this.g.scooters.riding ? 'hat-helmet' : W[s] ?? '')); }
  update() {
    const h = this.g.hero; if (!h.mesh || !this.g.friends) return; this.clothes ??= new Clothes(h, (on) => this.g.friends.hatted(on)); this.clothes.wear(this.ids); this.clothes.show(VEIL.value < 0.4);
  }
}
