import * as THREE from 'three';
import { blit, fsMat, rt } from './fullscreen';
import type { Game } from '../game/game';

/**
 * How far everything has moved on screen since the last frame, for the smoothing over time.
 * The still city follows from depth alone; people, vehicles, platforms and the player are boxes that carry their own movement.
 */
const CAP = 640;
/** Parts of a body that swing by themselves: joint, half width, from and to along the bone, half depth. Later ones win where two overlap. */
const LIMBS: [string, number, number, number, number][] = [
  ['hips', 0.27, -0.42, 0.2, 0.27], ['spine.003', 0.27, -0.24, 0.24, 0.25], ['head', 0.17, -0.1, 0.32, 0.18],
  ...['.L', '.R'].flatMap((s): [string, number, number, number, number][] => [['thigh' + s, 0.12, 0.12, 0.42, 0.13], ['shin' + s, 0.1, -0.03, 0.42, 0.11], ['foot' + s, 0.08, -0.04, 0.17, 0.09], ['toe' + s, 0.08, -0.02, 0.13, 0.07]]),
  ...['.L', '.R'].flatMap((s): [string, number, number, number, number][] => [['upper_arm' + s, 0.09, 0, 0.29, 0.09], ['forearm' + s, 0.08, -0.03, 0.28, 0.08], ['hand' + s, 0.08, -0.02, 0.21, 0.08]]),
];
export class Motion {
  target: THREE.WebGLRenderTarget | null = null; private scene = new THREE.Scene(); private geo = new THREE.InstancedBufferGeometry(); private mat: THREE.ShaderMaterial; private a: Record<string, Float32Array> = {}; private n = 0; private was = new WeakMap<object, { m: Float64Array; f: number }>(); private f = 0; private M = new THREE.Matrix4(); private cam = new THREE.Camera(); private clr = fsMat('void main(){ o=vec4(0.); }', {});
  constructor(inv: { value: THREE.Matrix4 }, now: { value: THREE.Matrix4 }, prev: { value: THREE.Matrix4 }) {
    const b = new THREE.BoxGeometry(2, 2, 2); this.geo.index = b.index; this.geo.setAttribute('position', b.attributes.position); for (const k of ['iM0', 'iM1', 'iM2', 'iP0', 'iP1', 'iP2', 'iH', 'iC']) { const arr = (this.a[k] = new Float32Array(CAP * 4)); const at = new THREE.InstancedBufferAttribute(arr, 4); at.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute(k, at); }
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: { uDepth: { value: null }, uInv: inv, uNow: now, uPrev: prev },
      vertexShader: 'in vec4 iM0,iM1,iM2,iP0,iP1,iP2,iH,iC; uniform mat4 uNow; flat out vec4 m0,m1,m2,p0,p1,p2; flat out vec4 h,c; void main(){ m0=iM0;m1=iM1;m2=iM2;p0=iP0;p1=iP1;p2=iP2;h=iH;c=iC; vec4 l=vec4(position*(iH.xyz*1.05+.05)+iC.xyz,1.); gl_Position=uNow*vec4(dot(iM0,l),dot(iM1,l),dot(iM2,l),1.); }',
      fragmentShader: 'precision highp float; precision highp sampler2D; layout(location=0) out vec4 o; flat in vec4 m0,m1,m2,p0,p1,p2; flat in vec4 h,c; uniform sampler2D uDepth; uniform mat4 uInv,uNow,uPrev; void main(){ ivec2 i=ivec2(gl_FragCoord.xy); float d=texelFetch(uDepth,i,0).r; if(d>.99999) discard; vec2 uv=gl_FragCoord.xy/vec2(textureSize(uDepth,0)); vec4 q=uInv*vec4(uv*2.-1.,d*2.-1.,1.); vec3 w=q.xyz/q.w-vec3(m0.w,m1.w,m2.w); vec3 l=vec3(dot(vec3(m0.x,m1.x,m2.x),w),dot(vec3(m0.y,m1.y,m2.y),w),dot(vec3(m0.z,m1.z,m2.z),w)); vec3 a=abs(l-c.xyz)-h.xyz; if(max(a.x,max(a.y,a.z))>0.||l.y-c.y<h.w) discard; vec4 L=vec4(l,1.); vec4 n=uNow*q; vec4 p=uPrev*vec4(dot(p0,L),dot(p1,L),dot(p2,L),1.); o=vec4((n.xy/n.w-p.xy/p.w)*.5,0.,1.); }' });
    const m = new THREE.Mesh(this.geo, this.mat); m.frustumCulled = false; this.scene.add(m); this.scene.matrixWorldAutoUpdate = false;
  }
  resize(w: number, h: number) { this.target?.dispose(); this.target = rt(w, h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); }
  /** box of half size (hx,hy,hz) around the local point (0,cy,0); `foot`: height above its lower side below which pixels belong to the ground */
  private add(key: object, m: THREE.Matrix4, hx: number, hy: number, hz: number, cx: number, cy: number, cz: number, foot: number) {
    const e = m.elements; let w = this.was.get(key); const fresh = !w || w.f !== this.f - 1; if (!w) this.was.set(key, (w = { m: new Float64Array(12), f: 0 })); const p = w.m; const c = [e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]]; if (!fresh && this.n < CAP) {
      const k = this.n++ * 4; for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) { const o = i === 3 ? this.o[r] : 0; this.a['iM' + r][k + i] = c[r * 4 + i] - o; this.a['iP' + r][k + i] = p[r * 4 + i] - o; } this.a.iH.set([hx, hy, hz, foot - hy], k); this.a.iC.set([cx, cy, cz, 0], k); }
    p.set(c); w.f = this.f;
  }
  private parts = new WeakMap<object, object[]>();
  /** the limbs of one body; `at` puts the world matrix of a joint into M, or says there is none */
  private body(key: object, at: (joint: string, m: THREE.Matrix4) => boolean) {
    let k = this.parts.get(key); if (!k) this.parts.set(key, (k = LIMBS.map(() => ({}))));
    LIMBS.forEach(([n, x, a, b, z], i) => { if (at(n, this.M)) this.add(k![i], this.M, x, (b - a) / 2, z, 0, (a + b) / 2, 0, 0); });
  }
  /** everything is measured from the camera, so that small steps stay exact far from the middle of the map */ private o = [0, 0, 0]; private V = new THREE.Vector3(); private Y = new THREE.Vector3(0, 1, 0); private Q = new THREE.Quaternion(); private S = new THREE.Vector3(1, 1, 1);
  private collect(g: Game) {
    const C = g.cam.position; this.o[0] = C.x; this.o[1] = C.y; this.o[2] = C.z; const near = (x: number, z: number, r: number) => (x - C.x) ** 2 + (z - C.z) ** 2 < r * r; const M = this.M;
    if (g.hero.root.visible) { M.compose(g.hero.root.position, this.Q.setFromAxisAngle(this.Y, g.player.yaw), this.S); const b = g.player.biking; this.add(g.hero, M, b ? 0.55 : 0.75, 1.15, b ? 1.15 : 0.75, 0, 1.15, 0, 0.03); this.body(g.hero, (n, m) => { const q = g.hero.an.bones[g.hero.an.idx[n]]; if (!q) return false; m.copy(q.matrixWorld); return true; }); g.hero.scarf.links((k, m, h) => this.add(k, m, 0.11, h, 0.07, 0, 0, 0, 0)); }
    let near14 = 0; for (const w of g.people.walk) if (near(w.x, w.z, 60)) { M.compose(this.V.set(w.x, w.y, w.z), this.Q.setFromAxisAngle(this.Y, w.h), this.S); this.add(w, M, 0.55, 1.0, 0.55, 0, 1.0, 0, 0.03); if (near14 < 14 && near(w.x, w.z, 16)) { near14++; this.body(w, (n, m) => g.people.limb(w, n, m)); } }
    for (const a of g.traffic.list) if (a.kind !== 'train' && near(a.p.x, a.p.z, 130)) { const hy = a.kind === 'bus' ? 1.7 : a.kind === 'bike' ? 1.0 : 0.95; this.add(a, a.m, a.wid / 2 + 0.12, hy, a.len / 2 + 0.15, 0, hy, 0, 0.03); }
    for (const m of g.ph.movers) if (m.center.distanceToSquared(C) < 4900) { const b = m.local; this.add(m, m.m, (b.max.x - b.min.x) / 2 + 0.05, (b.max.y - b.min.y) / 2 + 0.05, (b.max.z - b.min.z) / 2 + 0.05, (b.max.x + b.min.x) / 2, (b.max.y + b.min.y) / 2, (b.max.z + b.min.z) / 2, 0); }
  }
  render(r: THREE.WebGLRenderer, depth: THREE.Texture, g: Game | null) {
    this.f++; this.n = 0; if (g) this.collect(g); this.geo.instanceCount = this.n; for (const k in this.a) { const at = this.geo.attributes[k] as THREE.InstancedBufferAttribute; at.clearUpdateRanges(); at.addUpdateRange(0, this.n * 4); at.needsUpdate = true; }
    blit(r, this.clr, this.target); if (this.n) { this.mat.uniforms.uDepth.value = depth; const ac = r.autoClear; r.autoClear = false; r.setRenderTarget(this.target); r.render(this.scene, this.cam); r.autoClear = ac; } return this.target!.texture;
  }
}
