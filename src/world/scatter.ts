import * as THREE from 'three';
export interface Inst { x: number; y: number; z: number; ry: number; s: number; tint?: number }
export interface Lod { meshes: { geo: THREE.BufferGeometry; mat: THREE.Material; shadow?: boolean; maxCascade?: number; only?: boolean }[]; dist: number }
/** Distance-based LOD for large instanced sets, rebuilt a few times per second instead of every frame. */
export class Scatter {
  group = new THREE.Group(); private im: THREE.InstancedMesh[][] = []; private cells = new Map<number, Inst[]>(); private C = 64; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private p = new THREE.Vector3(); private sc = new THREE.Vector3(); total = 0; private lastP = new THREE.Vector3(1e9, 0, 0); private lastF = new THREE.Vector3();
  constructor(public list: Inst[], public lods: Lod[], caps: number[], public scale = 1) {
    this.total = list.length; for (const i of list) { const k = Math.floor((i.x + 2048) / this.C) * 1000 + Math.floor((i.z + 2048) / this.C); let a = this.cells.get(k); if (!a) this.cells.set(k, (a = [])); a.push(i); }
    lods.forEach((l, li) => this.im.push(l.meshes.map((mm) => { const m = new THREE.InstancedMesh(mm.geo, mm.mat, Math.min(caps[li], list.length)); m.frustumCulled = false; m.count = 0; m.castShadow = !!mm.shadow; if (mm.maxCascade !== undefined) (m as any).maxCascade = mm.maxCascade; m.setColorAt(0, new THREE.Color(1, 1, 1)); this.group.add(m); return m; })));
  }
  update(cam: THREE.PerspectiveCamera, force = false) {
    const f = new THREE.Vector3(); cam.getWorldDirection(f); if (!force && cam.position.distanceToSquared(this.lastP) < 9 && f.dot(this.lastF) > 0.985) return; this.lastP.copy(cam.position); this.lastF.copy(f);
    const n = this.lods.map(() => 0); const px = cam.position.x, py = cam.position.y, pz = cam.position.z; const max = this.lods[this.lods.length - 1].dist * this.scale; const R = this.C * 0.72; const cosf = Math.cos((cam.fov * Math.PI) / 360 * Math.max(1, cam.aspect) * 1.25 + 0.15); const col = new THREE.Color();
    for (const [k, a] of this.cells) { const cx = Math.floor(k / 1000) * this.C - 2048 + this.C / 2, cz = (k % 1000) * this.C - 2048 + this.C / 2; const dx = cx - px, dz = cz - pz, d = Math.hypot(dx, dz); if (d - R > max) continue; if (d > 110) { const c = (dx * f.x + dz * f.z) / d; if (c < cosf - R / d && Math.abs(f.y) < 0.7) continue; }
      for (const i of a) { const D = Math.hypot(i.x - px, i.z - pz, (i.y - py) * 0.8); let l = 0; while (l < this.lods.length && D > this.lods[l].dist * this.scale) l++; if (l >= this.lods.length) continue; const ims = this.im[l]; const c = n[l]; if (c >= ims[0].instanceMatrix.count) continue; this.m.compose(this.p.set(i.x, i.y, i.z), this.q.setFromEuler(this.e.set(0, i.ry, 0)), this.sc.setScalar(i.s)); col.setHex(i.tint ?? 0xffffff); for (const im of ims) { im.setMatrixAt(c, this.m); im.setColorAt(c, col); } n[l]++; } }
    this.im.forEach((ims, l) => ims.forEach((im) => { im.count = n[l]; im.visible = n[l] > 0; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }));
  }
}
