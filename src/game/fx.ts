import * as THREE from 'three';
import { G, L_LATE, L_TRANS } from '../render/globals';
import { NOISE_GLSL } from '../render/glsl';
import { rr, clamp } from '../core/noise';
import { Glows } from '../render/glows';

export const enum K { glow = 0, flame = 1, smoke = 2, streak = 3, ring = 4, leaf = 5 }
export interface PO { x: number; y: number; z: number; vx?: number; vy?: number; vz?: number; life?: number; s0?: number; s1?: number; col?: number | THREE.Color; i?: number; kind?: K; drag?: number; grav?: number; turb?: number; fade?: number }
const MAX = 3600; const c0 = new THREE.Color(); const R = Math.random;
export const SOFT_PARS = `uniform sampler2D uDepthTex; uniform vec2 uResV,uNFv; float linZ(float d){ float n=uNFv.x,f=uNFv.y; return 2.*n*f/(f+n-(d*2.-1.)*(f-n)); } float soft(float k){ float zb=linZ(texture(uDepthTex,gl_FragCoord.xy/uResV).r); return clamp((zb-linZ(gl_FragCoord.z))/k,0.,1.); }`;
export const softU = { uDepthTex: G.uDepthTex, uResV: G.uResV, uNFv: G.uNFv, uTime: G.uTime, uNight: G.uNight, uSunCol: G.uSunCol };
/** One pooled, instanced particle system for sparks, fire, smoke, leaves and light. */
export class FX {
  /** small movable lights (also `game.glows`) */ glows = new Glows();
  group = new THREE.Group(); private p = new Float32Array(MAX * 3); private v = new Float32Array(MAX * 3); private a = new Float32Array(MAX * 4); private c = new Float32Array(MAX * 4); private d = new Float32Array(MAX * 4); private life = new Float32Array(MAX); private age = new Float32Array(MAX); private o = new Float32Array(MAX * 6); private n = 0; private geo = new THREE.InstancedBufferGeometry(); mesh: THREE.Mesh; private vel = new Float32Array(MAX * 3); cam = new THREE.Vector3();
  constructor() {
    const g = this.geo; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const at = (n: string, a: Float32Array, k: number) => { const b = new THREE.InstancedBufferAttribute(a, k); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); }; at('iP', this.p, 3); at('iA', this.a, 4); at('iC', this.c, 4); at('iV', this.vel, 3);
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: softU as any,
      vertexShader: `in vec3 iP,iV; in vec4 iA,iC; out vec2 u; out vec4 c; flat out vec3 k; out vec3 wq; out float vz; flat out vec4 ip; void main(){ u=position.xy; c=iC; k=vec3(iA.y,iA.z,iA.w); vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),t=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); int kd=int(iA.y+.5); vec3 w;
        if(kd==3){ vec3 d=iV; float l=length(d); vec3 dn=l>1e-3?d/l:t; vec3 sd=normalize(cross(dn,cameraPosition-iP)); w=iP+dn*u.y*iA.x*(1.+min(l*.55,9.))+sd*u.x*iA.x; }
        else if(kd==4){ w=iP+vec3(u.x,0.,u.y)*iA.x*1.3; }
        else { float a=iA.w*(kd==1?.0:1.); if(kd==5) a+=iA.z*6.; float s=sin(a),q=cos(a); vec2 p=vec2(u.x*q-u.y*s,u.x*s+u.y*q); if(kd==5) p.x*=.35+.65*abs(sin(iA.z*21.+iA.w)); w=iP+(r*p.x+t*p.y)*iA.x; }
        vec4 vp=viewMatrix*vec4(w,1.); wq=w; vz=-vp.z; ip=vec4(iP,iA.x); gl_Position=projectionMatrix*vp; if(kd==4) gl_Position.z=-gl_Position.w*.995; /* rings are painted on whatever is there */ }`,
      fragmentShader: `precision highp float; precision highp sampler2D; in vec2 u; in vec4 c; flat in vec3 k; in vec3 wq; in float vz; flat in vec4 ip; layout(location=0) out vec4 o; uniform float uTime,uNight; uniform vec3 uSunCol; ${SOFT_PARS} ${NOISE_GLSL}
        void main(){ int kd=int(k.x+.5); float r=length(u); float a=0.; vec3 col=c.rgb; float add=1.,c4=1.;
          if(kd==0){ a=exp(-r*r*5.5)*.55+exp(-r*r*60.)*1.2; a*=smoothstep(1.,.75,r); a*=c.a; }
          else if(kd==1){ float n=fbm2(u*1.5+vec2(k.z*9.,-uTime*1.9+k.z*5.)); float e=k.y; float b=smoothstep(1.,.15,r+(n-.5)*1.25+e*.55); a=b*c.a; col*=mix(vec3(1.,.22,.05),vec3(1.7,1.25,.75),smoothstep(.35,1.,b)*(1.-e*.8)); add=1.-e*.35; }
          else if(kd==2){ float n=fbm2(u*1.3+k.z*17.+uTime*.12); a=smoothstep(1.,.1,r+(n-.5)*1.1)*c.a; col*=(.25+.35*uSunCol*(.5+.5*u.y)*(1.-uNight)); add=0.; }
          else if(kd==3){ a=smoothstep(1.,0.,abs(u.x))*smoothstep(1.,.1,abs(u.y))*c.a; a*=a; }
          else if(kd==4){ vec3 P=cameraPosition+(wq-cameraPosition)*(linZ(texture(uDepthTex,gl_FragCoord.xy/uResV).r)/max(vz,.01)); r=length(P.xz-ip.xz)/ip.w; if(r>1.) discard; c4=smoothstep(1.1,.35,abs(P.y-ip.y)); float t=smoothstep(.72,.93,r)*smoothstep(1.,.95,r); a=(t+.25*smoothstep(1.,.0,r)*smoothstep(.2,.9,r))*c.a*c4; }
          else { float l=smoothstep(1.,.85,length(u*vec2(1.6,1.))+abs(u.x)*.3); a=l*c.a; col*=(.35+.5*uSunCol*(1.-uNight*.8)); add=0.; }
          if(a<.003) discard; if(kd!=4) a*=soft(kd==2?1.2:.25); o=vec4(col*a,a*(1.-add)*1.); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.layers.set(L_LATE); this.mesh.renderOrder = 20; this.group.add(this.mesh); g.instanceCount = 0;
  }
  add(q: PO) { let i = this.n; if (i >= MAX) i = Math.floor(R() * MAX); else this.n++; const j = i * 3, k = i * 4, l = i * 6; this.p[j] = q.x; this.p[j + 1] = q.y; this.p[j + 2] = q.z; this.v[j] = q.vx || 0; this.v[j + 1] = q.vy || 0; this.v[j + 2] = q.vz || 0; if (q.col instanceof THREE.Color) c0.copy(q.col); else c0.set(q.col ?? 0xffffff); const it = q.i ?? 1; this.d[k] = c0.r * it; this.d[k + 1] = c0.g * it; this.d[k + 2] = c0.b * it; this.d[k + 3] = q.fade ?? 1; this.a[k + 1] = q.kind ?? K.glow; this.a[k + 3] = R() * 6.283; this.life[i] = q.life ?? 1; this.age[i] = 0; this.o[l] = q.s0 ?? 0.1; this.o[l + 1] = q.s1 ?? q.s0 ?? 0.1; this.o[l + 2] = q.drag ?? 0; this.o[l + 3] = q.grav ?? 0; this.o[l + 4] = q.turb ?? 0; }
  update(dt: number, wind: THREE.Vector4) {
    let n = this.n; const { p, v, a, c, d, o, life, age, vel } = this; const t = G.uTime.value;
    for (let i = 0; i < n; i++) { age[i] += dt; const j = i * 3, k = i * 4, l = i * 6; if (age[i] >= life[i]) { n--; if (i !== n) { const J = n * 3, Q = n * 4, L = n * 6; for (let x = 0; x < 3; x++) { p[j + x] = p[J + x]; v[j + x] = v[J + x]; } for (let x = 0; x < 4; x++) { a[k + x] = a[Q + x]; d[k + x] = d[Q + x]; } for (let x = 0; x < 6; x++) o[l + x] = o[L + x]; life[i] = life[n]; age[i] = age[n]; } i--; continue; }
      const dr = Math.exp(-o[l + 2] * dt), tb = o[l + 4]; if (tb) { const s = i * 1.7 + a[k + 3]; v[j] += (Math.sin(t * 2.1 + s + p[j + 1] * 0.8) * tb + wind.x * tb * 0.35) * dt; v[j + 1] += Math.sin(t * 2.7 + s * 1.3) * tb * 0.5 * dt; v[j + 2] += (Math.cos(t * 1.8 + s + p[j + 1] * 0.7) * tb + wind.y * tb * 0.35) * dt; } v[j] *= dr; v[j + 1] = v[j + 1] * dr - o[l + 3] * dt; v[j + 2] *= dr; p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt; vel[j] = v[j]; vel[j + 1] = v[j + 1]; vel[j + 2] = v[j + 2];
      const u = age[i] / life[i]; a[k] = o[l] + (o[l + 1] - o[l]) * Math.sqrt(u); a[k + 2] = u; const f = Math.min(1, u * 9) * (1 - u) * (1 + u * 0.6); c[k] = d[k]; c[k + 1] = d[k + 1]; c[k + 2] = d[k + 2]; c[k + 3] = f * d[k + 3]; }
    this.n = n; const g = this.geo; g.instanceCount = n; for (const q of ['iP', 'iA', 'iC', 'iV']) { const b = g.attributes[q] as THREE.InstancedBufferAttribute; b.clearUpdateRanges(); b.addUpdateRange(0, n * b.itemSize); b.needsUpdate = true; } this.mesh.visible = n > 0;
  }
  burst(x: number, y: number, z: number, n: number, col: number, sp = 4, o: Partial<PO> = {}) { for (let i = 0; i < n; i++) { const a = R() * 6.283, u = R() * 2 - 1, q = Math.sqrt(1 - u * u), s = sp * (0.35 + 0.65 * R()); this.add({ x, y, z, vx: Math.cos(a) * q * s, vy: u * s + sp * 0.35, vz: Math.sin(a) * q * s, life: 0.6 + R() * 1.1, s0: 0.05 + R() * 0.05, s1: 0.01, col, i: 6, kind: K.streak, drag: 1.8, grav: 5, ...o }); } }
  ring(x: number, y: number, z: number, r: number, col: number, life = 0.8, i = 2) { this.add({ x, y: y + 0.05, z, s0: 0.2, s1: r, col, i, kind: K.ring, life }); }
  dust(x: number, y: number, z: number, n: number, sp = 1.6) { for (let i = 0; i < n; i++) { const a = R() * 6.283; this.add({ x: x + Math.cos(a) * 0.2, y: y + 0.08, z: z + Math.sin(a) * 0.2, vx: Math.cos(a) * sp * R(), vy: 0.3 + R() * 0.5, vz: Math.sin(a) * sp * R(), life: 0.5 + R() * 0.5, s0: 0.10, s1: 0.45, col: 0xb8ab98, i: 1, kind: K.smoke, drag: 2.5, fade: 0.22 }); } }
  get count() { return this.n; }
}
void clamp; void rr;
/** faint additive glow sprites that never move, all in one draw call */
export class Halos {
  mesh: THREE.InstancedMesh; private m = new THREE.Matrix4(); n = 0; col: THREE.InstancedBufferAttribute;
  constructor(max: number) { const g = new THREE.PlaneGeometry(2, 2); this.col = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); g.setAttribute('iCol', this.col); const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: softU as any, vertexShader: 'in vec4 iCol; out vec2 u; out vec4 c; void main(){ u=position.xy; c=iCol; vec4 p=viewMatrix*vec4(instanceMatrix[3].xyz,1.); float s=instanceMatrix[0][0]; p.xy+=u*s; p.z+=.3; gl_Position=projectionMatrix*p; }', fragmentShader: `precision highp float; precision highp sampler2D; in vec2 u; in vec4 c; layout(location=0) out vec4 o; uniform float uTime,uNight; ${SOFT_PARS} void main(){ float r=dot(u,u); float a=exp(-r*4.5)-.011; if(a<.002) discard; o=vec4(c.rgb*c.a*a*soft(.8)*(.25+.75*uNight),0.); }` }); this.mesh = new THREE.InstancedMesh(g, mat, max); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.layers.set(L_TRANS); this.mesh.renderOrder = 15; }
  add(x: number, y: number, z: number, s: number, col: number, i: number) { const k = this.n++; this.m.makeScale(s, s, s).setPosition(x, y, z); this.mesh.setMatrixAt(k, this.m); this.mesh.count = this.n; c0.set(col); this.col.setXYZW(k, c0.r, c0.g, c0.b, i); this.col.needsUpdate = true; this.mesh.instanceMatrix.needsUpdate = true; return k; }
  set(k: number, i: number) { this.col.setW(k, i); this.col.needsUpdate = true; }
}
