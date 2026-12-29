import * as THREE from 'three';
import { HX, HZ, L_SHADOW, NX, NZ, TILE } from '../render/globals';
import type { Lod } from './scatter';
/** Instanced, LOD-sorted objects fed by map tiles. Items are packed [x,y,z,yaw,scale,tint]. */
export const ST = 6;
export class Field {
  group = new THREE.Group(); tiles = new Map<number, Float32Array>(); private im: THREE.InstancedMesh[][] = []; private lp = new THREE.Vector3(1e9, 0, 0); private lf = new THREE.Vector3(); dirty = true; scale = 1; /** the last step hands over to painted trees at a fixed distance */ keepLast = false; private max: number; count = 0;
  constructor(public lods: Lod[], private caps: number[], private step = 4) {
    this.max = lods[lods.length - 1].dist;
    lods.forEach((l, li) => this.im.push(l.meshes.map((mm) => { const m = new THREE.InstancedMesh(mm.geo, mm.mat, caps[li]); m.frustumCulled = false; m.count = 0; m.visible = false; m.castShadow = !!mm.shadow; if (mm.maxCascade !== undefined) (m as any).maxCascade = mm.maxCascade; if ((mm as any).only) m.layers.set(L_SHADOW); m.setColorAt(0, new THREE.Color(1, 1, 1)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(m); return m; })));
  }
  set(k: number, a: Float32Array) { this.tiles.set(k, a); this.dirty = true; }
  drop(k: number) { if (this.tiles.delete(k)) this.dirty = true; }
  update(cam: THREE.PerspectiveCamera) {
    const f = new THREE.Vector3(); cam.getWorldDirection(f); const P = cam.position; if (!this.dirty && P.distanceToSquared(this.lp) < this.step * this.step && f.dot(this.lf) > 0.97) return; this.dirty = false; this.lp.copy(P); this.lf.copy(f);
    const n = this.lods.map(() => 0), D2 = this.lods.map((l, i) => (l.dist * (this.keepLast && i === this.lods.length - 1 ? 1 : this.scale)) ** 2), M = this.keepLast ? this.max : this.max * this.scale; const hf = ((cam.fov * Math.PI) / 360) * Math.max(1, cam.aspect) * 1.3 + 0.22; const cf = Math.cos(Math.min(3.1, hf)); const flat = Math.abs(f.y) < 0.75; const fl = Math.hypot(f.x, f.z) || 1, fx = f.x / fl, fz = f.z / fl;
    const i0 = Math.max(0, Math.floor((P.x - M + HX) / TILE)), i1 = Math.min(NX - 1, Math.floor((P.x + M + HX) / TILE)), j0 = Math.max(0, Math.floor((P.z - M + HZ) / TILE)), j1 = Math.min(NZ - 1, Math.floor((P.z + M + HZ) / TILE));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const a = this.tiles.get(j * NX + i); if (!a) continue; for (let o = 0; o < a.length; o += ST) { const dx = a[o] - P.x, dy = (a[o + 1] - P.y) * 0.8, dz = a[o + 2] - P.z; const d = dx * dx + dy * dy + dz * dz; let l = 0; while (l < D2.length && d > D2[l]) l++; if (l >= D2.length) continue; if (flat && d > 2500) { const q = Math.sqrt(dx * dx + dz * dz); if ((dx * fx + dz * fz) / q < cf) continue; } const ims = this.im[l], c = n[l]; if (c >= this.caps[l]) continue; n[l]++; const s = a[o + 4], cy = Math.cos(a[o + 3]) * s, sy = Math.sin(a[o + 3]) * s; const t = a[o + 5]; const r = ((t >> 16) & 255) / 255, g = ((t >> 8) & 255) / 255, b = (t & 255) / 255; for (const im of ims) { const m = im.instanceMatrix.array as Float32Array, k = c * 16; m[k] = cy; m[k + 1] = 0; m[k + 2] = -sy; m[k + 3] = 0; m[k + 4] = 0; m[k + 5] = s; m[k + 6] = 0; m[k + 7] = 0; m[k + 8] = sy; m[k + 9] = 0; m[k + 10] = cy; m[k + 11] = 0; m[k + 12] = a[o]; m[k + 13] = a[o + 1]; m[k + 14] = a[o + 2]; m[k + 15] = 1; const C = im.instanceColor!.array as Float32Array; C[c * 3] = r; C[c * 3 + 1] = g; C[c * 3 + 2] = b; } } }
    this.count = n.reduce((a, b) => a + b, 0); this.im.forEach((ims, l) => ims.forEach((im) => { im.count = n[l]; im.visible = n[l] > 0; if (!n[l]) return; im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, n[l] * 16); im.instanceMatrix.needsUpdate = true; im.instanceColor!.clearUpdateRanges(); im.instanceColor!.addUpdateRange(0, n[l] * 3); im.instanceColor!.needsUpdate = true; }));
  }
}
