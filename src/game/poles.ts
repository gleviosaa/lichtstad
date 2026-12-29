import * as THREE from 'three';
import type { Game } from './game';
import { G, HX, HZ, NX, TILE } from '../render/globals';
import { ST, type Field } from '../world/field';
import { P } from '../world/props';
import { K } from '../world/street';
const MAT = 'aMat';

export interface Post { x: number; y: number; z: number; r: number; h: number; /** a pole that a fast car knocks over */ pole?: { f: Field; k: number; o: number } }
interface Fallen { im: THREE.InstancedMesh; p: THREE.Vector3; yaw: number; s: number; ax: THREE.Vector3; a: number; w: number; end: number; t: number; len: number; /** the same thing with its lamp broken */ dark: THREE.BufferGeometry | null; lit: THREE.BufferGeometry }
const SIZE: Record<number, [number, number]> = { [P.lamp]: [0.1, 4], [P.light]: [0.08, 3.2], [P.sign]: [0.05, 2.4], [P.bollard]: [0.08, 0.92], [P.flag]: [0.07, 6] };
/** things you only bump into on foot: radius and height */
const ALSO: Record<number, [number, number]> = { [P.art]: [0.62, 2], [K.bin]: [0.24, 0.86], [K.stop]: [0.06, 2.9] };
/** bicycles side by side in the four kinds of rack */ const ROW = [2, 3, 1, 4];
const Y = new THREE.Vector3(0, 1, 0);
/** Lamp posts, traffic lights, road signs, bollards and flagpoles stand in your way; a car that hits one hard enough lays it flat. */
export class Poles {
  private down: Fallen[] = []; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private q2 = new THREE.Quaternion(); private sc = new THREE.Vector3();
  constructor(private g: Game) {}
  fill(x: number, z: number, r: number, out: Post[]) {
    const i0 = Math.floor((x - r + HX) / TILE), i1 = Math.floor((x + r + HX) / TILE), j0 = Math.floor((z - r + HZ) / TILE), j1 = Math.floor((z + r + HZ) / TILE);
    for (const p of this.g.city.props) { const S = SIZE[p.t]; if (!S) continue; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * NX + i, a = p.f.tiles.get(k); if (!a) continue; for (let o = 0; o < a.length; o += ST) if (Math.abs(a[o] - x) < r && Math.abs(a[o + 2] - z) < r && a[o + 1] > -900) out.push({ x: a[o], y: a[o + 1], z: a[o + 2], r: S[0] * a[o + 4], h: S[1], pole: { f: p.f, k, o } }); } }
  }
  /** bicycles in their racks, litter bins and sculptures */
  bulk(x: number, z: number, r: number, out: Post[]) {
    const near = (a: Float32Array, o: number) => Math.abs(a[o] - x) < r + 2 && Math.abs(a[o + 2] - z) < r + 2 && a[o + 1] > -900 && a[o + 4] > 0;
    for (const p of this.g.city.props) { const S = ALSO[p.t]; if (!S && p.t !== P.bikes) continue; const n = S ? 0 : ROW[[0, 1, 2, 3].find((v) => p.v?.(v)) ?? 0];
      for (const a of p.f.tiles.values()) for (let o = 0; o < a.length; o += ST) { if (!near(a, o)) continue; if (S) { out.push({ x: a[o], y: a[o + 1], z: a[o + 2], r: S[0], h: S[1] }); continue; }
        const c = Math.cos(a[o + 3]), s = Math.sin(a[o + 3]); for (let i = 0; i < n; i++) for (const w of [-0.5, 0, 0.5]) { const u = (i - (n - 1) / 2) * 0.62; out.push({ x: a[o] + u * c + w * s, y: a[o + 1], z: a[o + 2] - u * s + w * c, r: w ? 0.2 : 0.24, h: 0.85 }); } } }
  }
  /** true when it gives way */
  knock(t: Post, vx: number, vz: number) {
    const v = Math.hypot(vx, vz), q = t.pole; if (!q || v < 4.5) return false; const a = q.f.tiles.get(q.k); if (!a || a[q.o + 1] < -900) return true; const y = a[q.o + 1]; const L = q.f.lods[0].meshes[0], im = new THREE.InstancedMesh(L.geo, L.mat, 1), c = a[q.o + 5]; im.setColorAt(0, new THREE.Color().setRGB(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255)); im.castShadow = !!L.shadow; im.frustumCulled = false;
    this.down.push({ im, p: new THREE.Vector3(t.x, y, t.z), yaw: a[q.o + 3], s: a[q.o + 4], ax: new THREE.Vector3(vz / v, 0, -vx / v), a: 0.05, w: Math.min(3.4, 0.6 + (v * 1.5) / Math.max(1, t.h)), end: 0, t: 0, len: this.length(L.geo) * a[q.o + 4], lit: L.geo, dark: this.out(L.geo) }); a[q.o + 1] = -9999; q.f.dirty = true; this.g.feats.add('poles'); this.g.police.offence(); { const b = this.g.lampMap.kill(t.x, t.z); if (b && G.uNight.value > 0.2) { this.g.fx.burst(b.x, b.y, b.z, 22, 0xffe2a8, 5); this.g.fx.burst(b.x, b.y - 0.2, b.z, 8, 0xfff6dc, 2); } } this.g.scene.add(im); (this.g as any).pipe?.shadows?.add?.(im); const i = this.g.ph.posts.indexOf(t as any); if (i >= 0) this.g.ph.posts.splice(i, 1); this.pose(this.down[this.down.length - 1]); if (this.down.length > 14) this.clear(0); return true;
  }
  private cache = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry | false>();
  private length(g: THREE.BufferGeometry) { if (!g.boundingBox) g.computeBoundingBox(); return Math.max(0.8, g.boundingBox!.max.y); }
  private out(g: THREE.BufferGeometry) {
    let c = this.cache.get(g); if (c === undefined) { const m = g.getAttribute(MAT); let any = false; for (let i = 0; m && i < m.count; i++) if (m.getY(i) > 0) { any = true; break; } if (!any) c = false; else { c = new THREE.BufferGeometry(); c.index = g.index; for (const k in g.attributes) c.setAttribute(k, g.attributes[k]); const n = m.clone() as THREE.BufferAttribute; for (let i = 0; i < n.count; i++) n.setY(i, 0); c.setAttribute(MAT, n); c.boundingBox = g.boundingBox; c.boundingSphere = g.boundingSphere; } this.cache.set(g, c); } return c || null;
  }
  private clear(i: number) { const d = this.down.splice(i, 1)[0]; (this.g as any).pipe?.shadows?.remove?.(d.im); this.g.scene.remove(d.im); d.im.dispose(); }
  private pose(d: Fallen) { this.q.setFromAxisAngle(d.ax, d.a); this.q2.setFromAxisAngle(Y, d.yaw); this.q.multiply(this.q2); this.m.compose(d.p, this.q, this.sc.setScalar(d.s)); d.im.setMatrixAt(0, this.m); d.im.instanceMatrix.needsUpdate = true; }
  update(dt: number) {
    for (let i = this.down.length - 1; i >= 0; i--) { const d = this.down[i]; d.t += dt; if (d.dark) { /* the lamp splutters and goes out */ if (d.t > 0.9) { d.im.geometry = d.dark; d.dark = null; } else d.im.geometry = d.t > 0.12 && Math.sin(d.t * 71) + Math.sin(d.t * 43) > 0.1 ? d.dark : d.lit; } if (d.t > 20 && d.p.distanceToSquared(this.g.cam.position) > 220 * 220) { this.clear(i); continue; } if (d.end) continue; const fx = -d.ax.z, fz = d.ax.x; /* it falls the way the car went and stops on the ground there */ const far = d.len * 0.92, lie = Math.PI / 2 - Math.atan2(this.g.hf.at(d.p.x + fx * far, d.p.z + fz * far) - d.p.y, far) - 0.03; d.w += Math.sin(d.a) * 7 * dt; d.a += d.w * dt; if (d.a >= lie) { d.a = lie; d.w *= -0.16; if (Math.abs(d.w) < 0.35) d.end = 1; else this.g.fx.burst(d.p.x + fx * 2.4, d.p.y + 0.15, d.p.z + fz * 2.4, 6, 0xc9c2b4, 1.4); } this.pose(d); }
  }
}
