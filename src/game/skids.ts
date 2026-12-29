import * as THREE from 'three';
import { G, L_TRANS } from '../render/globals';

const N = 1400, LIFE = 70;
/** Rubber on the road and tracks in the grass: one ribbon per wheel, the oldest pieces are used again. */
export class Skids {
  mesh: THREE.Mesh; private p = new Float32Array(N * 12); private a = new Float32Array(N * 12); private at = 0; private last: ({ l: THREE.Vector3; r: THREE.Vector3; k: number; c: THREE.Vector3 } | null)[] = [null, null]; private pos: THREE.BufferAttribute; private inf: THREE.BufferAttribute;
  constructor() {
    const g = new THREE.BufferGeometry(), idx = new Uint32Array(N * 6); for (let i = 0; i < N; i++) idx.set([0, 1, 2, 2, 1, 3].map((q) => q + i * 4), i * 6); this.pos = new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage); this.inf = new THREE.BufferAttribute(this.a, 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.pos); g.setAttribute('inf', this.inf); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.setDrawRange(0, 0);
    /* x how dark, y when it was made, z across; the picture below is multiplied */
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uTime: G.uTime },
      vertexShader: 'attribute vec3 inf; varying vec3 v; varying vec3 w; varying float d; void main(){ v=inf; w=position; vec4 q=viewMatrix*vec4(position,1.); d=-q.z; gl_Position=projectionMatrix*q; }',
      fragmentShader: `uniform float uTime; varying vec3 v; varying vec3 w; varying float d; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y); }
      void main(){ float e=1.-smoothstep(.62,1.,abs(v.z)); float rib=.82+.18*cos(v.z*14.); float a=v.x*e*rib*(.62+.38*n(w.xz*34.))*(1.-smoothstep(${(LIFE * 0.6).toFixed(1)},${LIFE.toFixed(1)},uTime-v.y))*(1.-smoothstep(70.,130.,d)); if(a<.004)discard; gl_FragColor=vec4(vec3(1.-a),1.); }` }));
    this.mesh.frustumCulled = false; this.mesh.layers.set(L_TRANS); this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = -5;
  }
  /** wheel i (0 or 1) slides over this point; k 0..1 how much rubber stays */
  mark(i: number, x: number, y: number, z: number, wid: number, k: number, t: number) {
    const L = this.last[i]; if (k <= 0.03) { this.last[i] = null; return; } const c = new THREE.Vector3(x, y + 0.012, z); if (!L) { this.last[i] = { l: c.clone(), r: c.clone(), k: 0, c }; return; }
    const d = c.clone().sub(L.c), l = Math.hypot(d.x, d.z); if (l < 0.16) return; if (l > 3) { this.last[i] = null; return; } const n = new THREE.Vector3(-d.z / l, 0, d.x / l).multiplyScalar(wid / 2), a = c.clone().add(n), b = c.clone().sub(n); if (L.k === 0) { L.l.copy(L.c).add(n); L.r.copy(L.c).sub(n); }
    const o = (this.at % N) * 12; this.p.set([L.l.x, L.l.y, L.l.z, L.r.x, L.r.y, L.r.z, a.x, a.y, a.z, b.x, b.y, b.z], o); this.a.set([L.k, t, 1, L.k, t, -1, k, t, 1, k, t, -1], o); this.at++; for (const q of [this.pos, this.inf]) { q.addUpdateRange(o, 12); q.needsUpdate = true; } this.mesh.geometry.setDrawRange(0, Math.min(this.at, N) * 6); this.last[i] = { l: a, r: b, k, c };
  }
  lift() { this.last[0] = this.last[1] = null; }
}
