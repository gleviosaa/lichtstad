import * as THREE from 'three';
import { L_LATE, L_TRANS } from './globals';
import type { Shadows } from './shadows';

/** The first time a material is drawn the driver has to build it, and the picture stands still for up to a second: the first tram, the first beech.
 *  This draws one mesh of every material into a picture of 8 by 8 points while the game is loading, first letting the driver build them side by side. */
export class Warm {
  private seen = new Set<string>(); private ws = new THREE.Scene(); private t: Record<string, THREE.WebGLRenderTarget> = {};
  constructor(private r: THREE.WebGLRenderer, private scene: THREE.Scene, private cam: THREE.PerspectiveCamera, private sh: Shadows, private like: { A: THREE.WebGLRenderTarget; B: THREE.WebGLRenderTarget; F: THREE.WebGLRenderTarget }) { this.ws.matrixWorldAutoUpdate = false; }
  /** leaves out what the first picture does not show */ wants: (m: THREE.Mesh) => boolean = () => true;
  private target(k: 'A' | 'B' | 'F' | 'S') { if (this.t[k]) return this.t[k]; const s = k === 'S' ? this.sh.rt : this.like[k], c = new THREE.WebGLRenderTarget(8, 8, { format: s.texture.format as any, type: s.texture.type, internalFormat: s.texture.internalFormat, colorSpace: s.texture.colorSpace as any, samples: s.samples, depthBuffer: s.depthBuffer, generateMipmaps: false }); if (s.depthTexture) { c.depthTexture = new THREE.DepthTexture(8, 8, s.depthTexture.type); c.depthTexture.format = s.depthTexture.format; } return (this.t[k] = c); }
  /** only what hangs below this */ root: THREE.Object3D | null = null;
  private jobs() {
    const out: { m: THREE.Mesh; mat: THREE.Material; k: 'A' | 'B' | 'F' | 'S' }[] = []; const kind = (o: any) => (o.isInstancedMesh ? 'i' + (o.instanceColor ? 'c' : '') : '') + (o.isSkinnedMesh ? 's' : '') + (o.geometry?.isInstancedBufferGeometry ? 'b' : '') + Object.keys(o.geometry?.attributes || {}).length;
    (this.root ?? this.scene).traverse((o: any) => { if (!(o.isMesh || o.isPoints || o.isLine) || !o.material || Array.isArray(o.material) || !o.geometry?.attributes?.position || !this.wants(o)) return; const k = o.layers.mask & (1 << L_LATE) ? 'F' : o.layers.mask & (1 << L_TRANS) ? 'B' : 'A';
      const put = (mat: THREE.Material, w: 'A' | 'B' | 'F' | 'S') => { const q = mat as any, id = [q.type, q.name, q.type === 'ShaderMaterial' ? q.uuid : q.customProgramCacheKey(), JSON.stringify(q.defines || 0), q.side, q.transparent, !!q.map, q.vertexColors, q.alphaTest > 0, q.alphaToCoverage, q.toneMapped, q.fog, q.blending, q.depthWrite, w, kind(o)].join(); if (this.seen.has(id)) return; this.seen.add(id); out.push({ m: o, mat, k: w }); }; put(o.material, k); if (this.sh.casters.has(o)) { const d = o.customShadow || o.material.depthMat; if (d) put(d, 'S'); } });
    return out;
  }
  /** the small pictures are not needed any more */ free() { for (const k in this.t) { this.t[k].depthTexture?.dispose(); this.t[k].dispose(); } this.t = {}; }
  private lights() { const l: THREE.Object3D[] = []; this.scene.traverseVisible((o: any) => { if (o.isLight) l.push(o); }); return l; }
  /** build everything the scene holds that has not been drawn yet */
  async run(step: (f: number) => void, /** one at a time, never many waiting in the driver */ single = false, /** longest wait for one of them, ms */ most = 4000) {
    const { r, ws, scene } = this, J = this.jobs(), cam = this.cam.clone(); cam.layers.enableAll(); const L = this.lights(), prop = (r as any).properties; ws.fog = scene.fog; ws.environment = scene.environment;
    const use = (j: (typeof J)[0], f: () => void) => { const m = j.m as any, old = { mat: m.material, v: m.visible, fc: m.frustumCulled, n: m.count, ic: m.geometry.instanceCount }; m.material = j.mat; m.visible = true; m.frustumCulled = false; if (m.isInstancedMesh && !m.count) m.count = 1; if (m.geometry.isInstancedBufferGeometry) m.geometry.instanceCount = 1; ws.children = j.k === 'S' ? [m] : [...L, m]; const fog = ws.fog, env = ws.environment; if (j.k === 'S') { ws.fog = null; ws.environment = null; } const ch = m.children; m.children = []; try { r.setRenderTarget(this.target(j.k)); f(); } finally { m.children = ch; m.material = old.mat; m.visible = old.v; m.frustumCulled = old.fc; if (m.isInstancedMesh) m.count = old.n; if (m.geometry.isInstancedBufferGeometry) m.geometry.instanceCount = old.ic; ws.fog = fog; ws.environment = env; ws.children = []; r.setRenderTarget(null); } };
    const wait = () => new Promise((a) => setTimeout(a, 0)); let t = performance.now(); const breathe = async () => { if (performance.now() - t > 40) { await wait(); t = performance.now(); } };
    if (single) { const done = new Set<string>(); for (let i = 0; i < J.length; i++) { use(J[i], () => r.compile(ws, cam)); const p = prop.get(J[i].mat).currentProgram, end = performance.now() + most; while (p && !p.isReady() && performance.now() < end) await new Promise((a) => setTimeout(a, 8)); const id = (p ? p.id : J[i].mat.uuid) + J[i].k; if (!done.has(id)) { done.add(id); use(J[i], () => r.render(ws, cam)); } step((i + 1) / J.length); await wait(); } return [J.length, done.size]; }
    for (let i = 0; i < J.length; i++) { use(J[i], () => r.compile(ws, cam)); step((i / J.length) * 0.4); await breathe(); }
    const T = [performance.now()]; const until = performance.now() + 12000, prog = (j: (typeof J)[0]) => prop.get(j.mat).currentProgram; for (let i = 0; i < J.length; i++) { const p = prog(J[i]); while (p && !p.isReady() && performance.now() < until) await new Promise((a) => setTimeout(a, 15)); step(0.4 + (i / J.length) * 0.4); }
    T.push(performance.now()); const done = new Set<string>(); for (let i = 0; i < J.length; i++) { const p = prog(J[i]), id = (p ? p.id : J[i].mat.uuid) + J[i].k + J[i].mat.side + J[i].mat.blending + +J[i].mat.alphaToCoverage + +J[i].mat.depthWrite + Object.keys(J[i].m.geometry.attributes).length; if (done.has(id)) continue; done.add(id); use(J[i], () => r.render(ws, cam)); step(0.8 + (i / J.length) * 0.2); await breathe(); }
    T.push(performance.now()); if ((window as any).WARMLOG) { const c: Record<string, number> = {}; for (const j of J) c[(j.mat.name || j.mat.type) + j.k] = (c[(j.mat.name || j.mat.type) + j.k] || 0) + 1; console.log('[boot] kinds ' + JSON.stringify(Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 40)) + ' compile ' + T.join('/')); } return [J.length, done.size];
  }
}
