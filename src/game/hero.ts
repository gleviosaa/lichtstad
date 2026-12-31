import * as THREE from 'three';
import { loadBin, toGeometry } from '../core/bin';
import { makeMat } from '../render/material';
import { G, L_SHADOW } from '../render/globals';
import { relist, thin } from '../render/thin';
import { LAYERS, TILE_M } from '../render/textures';
import { angDiff, clamp, damp, lerp, perlin, sat, smooth } from '../core/noise';

export type Anim = 'ground' | 'jump' | 'fall' | 'glide' | 'climb' | 'swim' | 'roll' | 'land' | 'interact' | 'ride' | 'sit' | 'dance' | 'cast' | 'hang' | 'pull' | 'drive';
import { SPAN } from './signs';
export interface HeroState { anim: Anim; speed: number; vy: number; yawRate: number; t: number; dt: number; grounded: boolean; slope: number; wind: THREE.Vector3; vel: THREE.Vector3; bank: number; pitch: number; /** moving along an edge: -1..1 */ side?: number; /** what the right hand holds on to, in the world */ aim?: THREE.Vector3 | null; /** 0..1 while going over a low wall, otherwise -1, and the edge the hand lands on */ vault?: number; hand?: THREE.Vector3 }

const triPars = `attribute vec4 aCol; attribute vec4 aMat; varying vec3 vRest,vRN; varying vec4 vCol; flat varying vec4 vMat;`;
/** Woven cloth without a pattern that repeats. Everything is a function of the rest position, so there are no seams between projections:
 *  threads only where a pixel is smaller than a thread, yarn that is thicker here and thinner there, folds from slow noise, real sewn seams.
 *  aMat.w: 1 hood, 2 coat, 3 trousers, 4 bedroll, 5 face scarf, 6 loose scarf */
const CLOTH = /* glsl */ `
float cloH,cloF; float foldy(vec3 p){ float n=vn3(p+1.6*vn3(p*.55+7.3)); n=1.-abs(2.*n-1.); return n*n; }
void cloth(vec3 r,int P,vec3 tint,float px,inout vec3 col){
  vec3 q=(P==4||(P==2&&abs(r.x)>.2))?r.yxz:r; // threads and gathers follow the sleeve, not the room
  float f=P==4?foldy(q*vec3(9.,7.,9.)):P==6?.4:foldy(q*(P==3?vec3(11.,15.,11.):P==1?vec3(17.,10.,17.):vec3(12.,17.,12.)));
  float s=vn3(q*31.+4.); cloH=f*(P==1?.0032:P==4?.0035:P==6?0.:.0062)+s*.0022+vn3(q*83.)*.0006;
  float sl=1.-smoothstep(.0012,.0034,px),th=1.-smoothstep(.0003,.0008,px);
  float wa=vn3(vec3(q.x*330.,q.y*22.,q.z*330.)),we=vn3(vec3(q.x*22.,q.y*330.,q.z*22.)); float yarn=(wa+we-1.)*sl;
  float ty=sin(q.y*6283.),tx=sin((abs(q.x)>abs(q.z)?q.z:q.x)*6283.); cloH+=(ty*tx*.00006+yarn*.00016)*max(th,sl*.6);
  float m=fbm3(r*13.); float seam=0.,groove=0.,stitch=0.;
  if(P==1){ // two panels joined over the crown and down the back, a gathered neck seam
    float back=1.-smoothstep(.05,.09,r.z),d=abs(r.x+.0016*(vn3(r*40.)-.5)); seam=smoothstep(.0062,.0048,d)*back; groove=exp(-pow((d-.0062)/.0013,2.))*back;
    float u=atan(r.y-1.68,r.z)*.17; stitch=smoothstep(.0011,.0005,abs(d-.0043))*step(.34,fract(u*230.))*back*(1.-smoothstep(.0009,.0018,px));
    float ny=r.y-1.522-.006*sin(atan(r.x,r.z)*3.); groove=max(groove,exp(-pow(ny/.0028,2.))*.8); }
  else if(P==2&&abs(r.x)<.2){ float d=abs(r.x+.002); float back=step(r.z,0.); groove=exp(-pow(d/.0016,2.))*back*.8; }
  else if(P==2){ float d=length(vec2(r.y-1.385,r.z+.07)); groove=exp(-pow(d/.004,2.))*.6; }
  cloH+=seam*.0011-groove*.0016+stitch*.0004; cloF=f;
  float worn=smoothstep(.45,1.,f)*.5*m+seam*.55*vn3(r*190.); float dust=(P==2||P==3)?(1.-smoothstep(.28,.85,r.y))*(.35+.65*m):0.;
  col=tint*(.50+.30*m+.13*(s-.5)+.17*yarn+.05*ty*tx*th); col=mix(col,col*1.55+.006,worn*.42); col=mix(col,vec3(.115,.095,.072)*(.6+.6*m),dust*.30); col*=1.-.5*groove; col=mix(col,tint*1.9+.02,stitch*.7);
  gRough=1.; gAO*=(.74+.26*smoothstep(0.,.42,f+.25*s))*(1.-.45*groove);
}`;
/** fuzz on the outline: it can only pass on light that is really there */
const FUZZ = 'outgoingLight+=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.)*(vMat.z>.5?.9:.25)*(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse);';
export function organicMat(name: string, o: { scale?: number; extraSurface?: string; pars?: string; uniforms?: any; light?: string; final?: string; bump?: number; rest?: string; /** more for the vertex shader */ vertPars?: string; vert?: string } = {}) {
  return makeMat({ indoor: true,
    name, uniforms: o.uniforms, vertPars: triPars + (o.rest ? 'attribute vec3 aRest;' : '') + (o.vertPars ?? ''), vert: `vRest=${o.rest ?? 'position'}; vRN=normal; vCol=aCol; vMat=aMat;${o.vert ?? ''}`,
    fragPars: `varying vec3 vRest,vRN; varying vec4 vCol; flat varying vec4 vMat; const float TILE[${LAYERS}]=float[${LAYERS}](${TILE_M.map((x) => x.toFixed(3)).join(',')}); vec2 tN2; vec2 uvSel; ${CLOTH} ${o.pars || ''}`,
    surface: `int L=int(vMat.x+.5); float sc=1./(TILE[L]*${(o.scale ?? 1).toFixed(3)}); if(L==19) sc*=2.1; vec3 aw=abs(vRN); uvSel=aw.x>aw.y&&aw.x>aw.z?vRest.zy:(aw.y>aw.z?vRest.xz:vRest.xy); uvSel*=sc; vec2 g1=dFdx(uvSel),g2=dFdy(uvSel); if(dot(g1,g1)>.05) {g1=dFdx(vRest.xy)*sc;g2=dFdy(vRest.xy)*sc;} vec4 a=textureGrad(uTexA,vec3(uvSel,float(L)),g1,g2),b=textureGrad(uTexB,vec3(uvSel,float(L)),g1,g2);
      vec3 tint=vCol.rgb*vCol.rgb; diffuseColor.rgb=a.rgb*a.rgb*tint*(.72+.5*fbm3(vRest*17.)); tN2=(b.rg*2.-1.)*${(o.bump ?? 1).toFixed(2)}; gRough=b.b*(L==19?.92:1.); gAO=b.a*vCol.a; gMetal=L==20?1.:(L==13?.9:0.); cloH=0.; cloF=0.; float cpx=max(length(dFdx(vRest)),length(dFdy(vRest)));
      if(vMat.z>.5){ tN2=vec2(0.); gAO=vCol.a; cloth(vRest,int(vMat.w+.5),tint,cpx,diffuseColor.rgb); } float em=vMat.y/20.; gEmi=tint*em; ${o.extraSurface || ''}`,
    normal: `{ vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec3 q1p=cross(q1,normal),q0p=cross(normal,q0); vec3 T=q1p*g1.x+q0p*g2.x,B=q1p*g1.y+q0p*g2.y; float det=max(dot(T,T),dot(B,B)); if(det>0.) normal=normalize((T*tN2.x+B*tN2.y)*inversesqrt(det)+normal*.9); vec3 nb=bumpN(normal,cloH,1.); if(vMat.z>.5) normal=nb; }`,
    light: o.light, final: o.final,
  });
}

/** The hood comes out of the modeller as a smooth egg. Pull it into two sewn panels with a peak, and let the cloth sag into folds at the neck. */
function drape(g: THREE.BufferGeometry) {
  const P = g.attributes.position.array as Float32Array, N = g.attributes.normal.array as Int8Array, C = g.attributes.aCol.array as Uint8Array, M = g.attributes.aMat.array as Uint8Array, ix = g.index!.array as Uint32Array; const n = P.length / 3;
  const KIND: Record<string, number> = { '40,59,68': 1, '48,72,82': 2, '145,105,51': 2, '52,52,55': 3, '197,177,134': 4, '67,41,24': 4, '160,65,30': 4, '112,52,32': 5 }; const hood = new Uint8Array(n);
  /* leather, brass and skin that can be left out: 11 the head, 12 goggles, 13 cape, 14 strap and pouches */ const PART: Record<string, (y: number, z: number) => number> = { '160,107,82': () => 11, '255,171,64': () => 12, '39,27,20': () => 12, '211,153,67': (y, z) => (y > 1.65 && y < 1.77 && z > 0.06 ? 12 : 0), '101,67,40': () => 13, '168,129,67': () => 13, '52,34,22': (y) => (y > 1.035 ? 14 : 0), '107,72,43': () => 14 };
  const no = (x: number, y: number, z: number) => perlin(x * 1.7 + z * 0.9 + 31.4, y * 1.7 - z * 1.3 + 12.7); const ridge = (v: number) => { const t = Math.cos(v) * 0.5 + 0.5; return Math.pow(t, 1.7); };
  for (let i = 0; i < n; i++) { if (M[i * 4 + 2]) M[i * 4 + 3] = KIND[C[i * 4] + ',' + C[i * 4 + 1] + ',' + C[i * 4 + 2]] ?? 2; else M[i * 4 + 3] = PART[C[i * 4] + ',' + C[i * 4 + 1] + ',' + C[i * 4 + 2]]?.(P[i * 3 + 1], P[i * 3 + 2]) ?? 0; if (M[i * 4 + 3] !== 1) continue; hood[i] = 1; const k = i * 3; let x = P[k], y = P[k + 1], z = P[k + 2]; const x0 = x, y0 = y, z0 = z;
    const a = Math.atan2(x0, -(z0 - 0.01)), back = smooth(2.2, 1.2, Math.abs(a)), r = Math.hypot(x0, z0 - 0.01) || 1e-3;
    const pk = Math.exp(-((x0 / 0.055) ** 2 + ((y0 - 1.805) / 0.055) ** 2 + ((z0 + 0.105) / 0.075) ** 2)); z -= 0.068 * pk; y += (0.02 - 0.03 * pk) * pk; x *= 1 - 0.4 * pk; // the point where the two panels end
    x *= 1 - 0.085 * smooth(1.70, 1.84, y0) * smooth(0.10, -0.02, z0); // the panels lean towards their seam
    const crease = back * Math.exp(-((x0 / 0.011) ** 2)) * smooth(1.53, 1.60, y0); let out = 0.0035 * crease;
    const low = smooth(1.475, 1.50, y0) * smooth(1.665, 1.56, y0); out += low * (0.35 + 0.65 * back) * (0.017 * ridge(y0 * 128 + 2.2 * Math.cos(a) + 3.4 * no(x0 * 6, y0 * 3, z0 * 6)) * (0.55 + 0.9 * Math.abs(no(x0 * 7 + 3, y0 * 4, z0 * 7 + 8))) - 0.002); // gathers that hang round the neck
    out += 0.013 * smooth(1.81, 1.66, y0) * back * (ridge(a * 5.2 + 0.9 + 2.6 * no(x0 * 4, y0 * 4, z0 * 4)) - 0.3); // long pulls from the crown
    out += 0.012 * no(x0 * 8 + 5, y0 * 6, z0 * 8) * back; x += (x0 / r) * out; z += ((z0 - 0.01) / r) * out; y -= low * out * 0.35;
    P[k] = x; P[k + 1] = y; P[k + 2] = z; }
  const A = new Float32Array(n * 3); for (let t = 0; t < ix.length; t += 3) { const a = ix[t], b = ix[t + 1], c = ix[t + 2]; if (!hood[a]) continue; const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2]; const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const q of [a, b, c]) { A[q * 3] += nx; A[q * 3 + 1] += ny; A[q * 3 + 2] += nz; } }
  for (let i = 0; i < n; i++) if (hood[i]) { const l = Math.hypot(A[i * 3], A[i * 3 + 1], A[i * 3 + 2]); if (l > 0) for (let k = 0; k < 3; k++) N[i * 4 + k] = Math.round((A[i * 3 + k] / l) * 127); }
}

/** Bodies: how wide the chest, waist and hips are, how round the belly (m), then arms, legs and shoulders. The clothes stretch along. */
export const BUILDS: { n: [string, string]; d: [string, string]; k: [number, number, number, number]; l: [number, number, number] }[] = [
  { n: ['Normal', 'Regular'], d: ['Fenercinin kendi ölçüsü', 'The lamplighter as always'], k: [1, 1, 1, 0], l: [1, 1, 1] },
  { n: ['İnce', 'Slim'], d: ['Dar omuz, ince kol ve bacak', 'Narrow shoulders, thin limbs'], k: [0.87, 0.86, 0.88, 0], l: [0.78, 0.82, 0.92] },
  { n: ['Atletik', 'Athletic'], d: ['Geniş omuz, güçlü kol', 'Broad shoulders, strong arms'], k: [1.16, 0.98, 0.98, 0], l: [1.32, 1.12, 1.12] },
  { n: ['Kıvrımlı', 'Curvy'], d: ['İnce bel, geniş kalça', 'Small waist, wide hips'], k: [0.93, 0.83, 1.14, 0], l: [0.82, 1.06, 0.89] },
  { n: ['Dolgun', 'Round'], d: ['Yuvarlak göbek, kalın kol ve bacak', 'Round belly, sturdy limbs'], k: [1.18, 1.28, 1.25, 0.075], l: [1.28, 1.24, 1.05] },
];
/** height of the walker by choice: short, medium, tall */
export const TALL = [0.95, 1, 1.05];
const ss = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** how much wider this body is at a height; the same sum as in SHAPE */
export const girth = (k: readonly number[], y: number) => { const m = (a: number, b: number, t: number) => a + (b - a) * t; return m(m(m(k[2], k[1], ss(0.9, 1.08, y)), k[0], ss(1.08, 1.3, y)), 1, ss(1.45, 1.54, y)); };
const SHAPE = /* glsl */ `uniform vec4 uBuild; uniform vec3 uLimb;
vec3 shaped(vec3 p,vec4 m){ float k=mix(mix(mix(uBuild.z,uBuild.y,smoothstep(.9,1.08,p.y)),uBuild.x,smoothstep(1.08,1.3,p.y)),1.,smoothstep(1.45,1.54,p.y));
  float ax=abs(p.x),arm=smoothstep(.18,.27,ax)*step(1.32,p.y)*(m.z<.5&&m.w<.5||m.z>.5&&m.w<2.5&&m.w>1.5?1.:0.); vec3 q=vec3(p.x*k,p.y,(p.z+.01)*k-.01); q.z+=uBuild.w*exp(-pow((p.y-1.08)/.15,2.))*smoothstep(-.02,.11,p.z);
  float leg=m.z>.5&&m.w>2.5&&m.w<3.5||m.z<.5&&p.y<.5?1.-smoothstep(.78,.95,p.y):0.; float c=sign(p.x)*.089,lk=mix(1.,uLimb.y,smoothstep(.05,.2,p.y)); q=mix(q,vec3(c+(p.x-c)*lk,p.y,p.z*lk),leg);
  float a=mix(uLimb.x,1.,smoothstep(.6,.72,ax)); return mix(q,vec3(p.x,1.441+(p.y-1.441)*a,-.066+(p.z+.066)*a),arm); }`;
interface Clip { dur: number; n: number; q: number }
export class Animator {
  bones: THREE.Bone[] = []; idx: Record<string, number> = {}; clips!: Record<string, Clip>; Q!: Int16Array; T!: Float32Array; nj = 0; cur!: Float32Array; hips = new THREE.Vector3(); root = new THREE.Vector3(); rest!: Float32Array; private acc!: Float32Array; private hp = new THREE.Vector3(); private wt = 0;
  begin() { this.acc.fill(0); this.hp.set(0, 0, 0); this.wt = 0; }
  add(name: string, t: number, w: number, loop = true) {
    if (w < 0.002) return; const c = this.clips[name]; let u = loop ? (((t / c.dur) % 1) + 1) % 1 : sat(t / c.dur); u *= c.n - 1; const f = Math.min(Math.floor(u), c.n - 2), k = u - f; const n = this.nj, A = this.acc, Q = this.Q; const o0 = (c.q + f) * n * 4, o1 = o0 + n * 4;
    for (let j = 0; j < n * 4; j += 4) { const d01 = Q[o0 + j] * Q[o1 + j] + Q[o0 + j + 1] * Q[o1 + j + 1] + Q[o0 + j + 2] * Q[o1 + j + 2] + Q[o0 + j + 3] * Q[o1 + j + 3]; const s1 = d01 < 0 ? -k : k, s0 = 1 - k; const x = Q[o0 + j] * s0 + Q[o1 + j] * s1, y = Q[o0 + j + 1] * s0 + Q[o1 + j + 1] * s1, z = Q[o0 + j + 2] * s0 + Q[o1 + j + 2] * s1, q = Q[o0 + j + 3] * s0 + Q[o1 + j + 3] * s1; const dd = x * A[j] + y * A[j + 1] + z * A[j + 2] + q * A[j + 3]; const s = ((dd < 0 ? -1 : 1) * w) / 32767; A[j] += x * s; A[j + 1] += y * s; A[j + 2] += z * s; A[j + 3] += q * s; }
    const fr = c.q + f; const ti = fr * 6 + 3; const T = this.T; this.hp.x += lerp(T[ti], T[ti + 6], k) * w; this.hp.y += lerp(T[ti + 1], T[ti + 7], k) * w; this.hp.z += lerp(T[ti + 2], T[ti + 8], k) * w; this.wt += w;
  }
  apply(blend = 1) {
    const A = this.acc, C = this.cur; const q = new THREE.Quaternion(), p = new THREE.Quaternion(); for (let j = 0; j < this.nj; j++) { q.fromArray(A, j * 4).normalize(); if (blend < 1) { p.fromArray(C, j * 4); p.slerp(q, blend); q.copy(p); } q.toArray(C, j * 4); this.bones[j].quaternion.copy(q); }
    this.hp.multiplyScalar(1 / Math.max(this.wt, 1e-4)); this.hips.lerp(this.hp, blend); this.bones[1].position.copy(this.hips);
  }
}

/** the wardrobe's own cloth: colour and weave from one vector, on top of the folds the cloth already has */
const WEAVE = /* glsl */ `uniform float uCoat,uUnhood; uniform vec4 uBare; uniform vec4 uTop,uLow,uShoe;
void weave(vec4 g,vec3 p,inout vec3 col){
  float f=clamp(.62+.42*cloF+.16*(fbm3(p*13.)-.5),.4,1.2); vec3 c=g.rgb; bool arm=abs(p.x)>.2&&p.y>1.; float along=arm?p.x:p.y, round_=arm?atan(p.y-1.385,p.z)*.055:atan(p.x,p.z)*.16;
  if(g.w>5.5){ float s=smoothstep(.44,.47,abs(fract(along*11.)-.5)*1.9); c=mix(c,vec3(.76,.72,.63),s); }
  else if(g.w>4.5){ c*=.74+.5*vn3(p*vec3(260.,40.,260.)); c=mix(c,c*1.7+.02,.45*smoothstep(.12,.0,abs(abs(p.x)-.1))*smoothstep(.45,.75,p.y)*step(p.y,1.)); float d=abs(p.z+.004); c=mix(c,c*.45,(1.-smoothstep(.0015,.003,d))); }
  else if(g.w>3.5){ vec2 q=abs(fract(vec2(round_,along)*(p.y<1.?22.:14.))-.5); float a=smoothstep(.2,.23,q.x),b=smoothstep(.2,.23,q.y); c*=mix(1.,.22,.5*(a+b)); c+=.05*(1.-smoothstep(.015,.03,abs(q.x-.1)))*step(1.,p.y); }
  else if(g.w>2.5){ float r=round_*62.; cloH+=.0028*abs(sin(r*1.6))+.0035*abs(sin(along*62.+2.2*sin(r*.8)))*smoothstep(.3,.9,cos(r*.4)); }
  else if(g.w>1.5){ float s=smoothstep(.42,.47,abs(fract(along*24.)-.5)*1.45); c=mix(c,vec3(.016,.03,.085),s*step(arm?0.:.9,arm?1.:p.y)*step(p.y,arm?9.:1.42)); }
  col=c*f;
}`;
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _m = new THREE.Matrix4();
/** the walker can fade away when a wall pushes the lens up to the back of the head */
export const VEIL = { value: 0 };
export function veiled<T extends THREE.Material>(m: T): T {
  const o = m.onBeforeCompile, k = m.customProgramCacheKey; m.onBeforeCompile = (s, r) => { o.call(m, s, r); s.uniforms.uVeil = VEIL; s.uniforms.uVeilF = G.uFrame; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uVeil,uVeilF;\nvoid main() {\n if(uVeil>.004&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+mod(uVeilF,64.)*.61803399)<uVeil) discard;'); }; m.customProgramCacheKey = () => k.call(m) + '-veil'; return m;
}
function unpack(g: THREE.BufferGeometry) {
  const P = g.attributes.position.array, I = g.index!.array, n = P.length / 3, par = Int32Array.from({ length: n }, (_, i) => i), key = new Map<string, number>(); const f = (i: number) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
  for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 2000)},${Math.round(P[i * 3 + 1] * 2000)},${Math.round(P[i * 3 + 2] * 2000)}`, o = key.get(k); if (o === undefined) key.set(k, i); else par[f(i)] = f(o); } for (let t = 0; t < I.length; t += 3) { par[f(I[t])] = f(I[t + 1]); par[f(I[t + 1])] = f(I[t + 2]); }
  const hi = new Float32Array(n).fill(-9); for (let i = 0; i < n; i++) { const r = f(i); hi[r] = Math.max(hi[r], P[i * 3 + 2]); } const a: number[] = [], b: number[] = []; for (let t = 0; t < I.length; t += 3) (hi[f(I[t])] < -0.12 ? b : a).push(I[t], I[t + 1], I[t + 2]); I.set(a.concat(b)); return { bare: a.length, all: I.length };
}
/** The body is worked out once. Everybody in a room wears the same one, so a friend who comes in costs no second reading, folding and thinning. */
let bodies: Promise<Awaited<ReturnType<typeof make>>> | null = null;
async function make(base: string) {
  const [h, a] = await Promise.all([loadBin(base + 'models/hero.bin'), loadBin(base + 'models/anims.bin')]);
  const g = toGeometry(h.arrays); drape(g); const { bare, all } = unpack(g); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.2);
  const p = thin(g, 0.022, undefined, 0, bare), q = thin(g, 0.022, undefined, bare), sg = relist(g, [...p, ...q]); sg.boundingSphere = g.boundingSphere;
  return { h, a, g, sg, bare, all, shadeBare: p.length };
}
const body = (base: string) => (bodies ??= make(base).catch((e) => { bodies = null; throw e; }));
/** the same points on the graphics card, with a range of its own to draw */
function twin(g: THREE.BufferGeometry) { const t = new THREE.BufferGeometry(); for (const k in g.attributes) t.setAttribute(k, g.attributes[k]); t.setIndex(g.index); t.boundingSphere = g.boundingSphere; return t; }
export class Hero {
  readonly unhood={value:0};
  readonly coat={value:0};
  /** other clothes: colour and weave (0 = the lamplighter's own) */ readonly top={value:new THREE.Vector4()};readonly low={value:new THREE.Vector4()};readonly shoe={value:new THREE.Vector4()};
  /** left out: 1 the head of the statue (a real one is there), 2 mask, 4 goggles, 8 cape, strap and pouches */ readonly without={value:new THREE.Vector4()};
  private build={value:new THREE.Vector4(1,1,1,0)};private limb={value:new THREE.Vector3(1,1,1)};/** height, 1 is the usual one */ tall=1;/** which body, see BUILDS */ figure=0;/** how much wider than usual, by height */ girth:(y:number)=>number=()=>1;
  /** another body: the shader stretches it, and the shoulders move */
  shape(i:number,tall:number){const b=BUILDS[i]??BUILDS[0];this.figure=i;this.girth=(y)=>girth(b.k,y)+(b.k[3]?Math.exp(-(((y-1.08)/.15)**2))*b.k[3]*5:0);this.tall=TALL[tall]??1;this.build.value.fromArray(b.k);this.limb.value.fromArray(b.l);for(const s of ['L','R']){const j=this.an.idx['upper_arm.'+s];if(j!==undefined)this.an.bones[j].position.copy(this.arms[s]).multiplyScalar(b.l[2]);}}
  private arms:Record<string,THREE.Vector3>={};
  /** a backpack takes the place of bedroll and lamp pole */ pack=false;
  /** the colour of the lantern's light, also of the rope */ tone = new THREE.Color(0xffbf85); dye(d: { cloth: number[]; tip: number[]; light: number }) { this.tone.set(d.light); this.lantern.color.set(d.light); this.scarf.dye(d.cloth, d.tip); }
  /** something said with the hands, see signs.ts */ gesture: { k: number; t: number } | null = null; /** a basketball in both hands: 0 at the chest .. 1 above the head, -1 none */ ball = -1; /** seconds left of the follow-through */ throwing = 0;
  root = new THREE.Group(); body = new THREE.Group(); mesh!: THREE.SkinnedMesh; an = new Animator(); lantern = new THREE.PointLight(0xffbf85, 0, 14, 1.7); lanternPos = new THREE.Vector3(); private phase = 0; private w: Record<string, number> = {}; private lean = 0; private pitch = 0; private lastAnim: Anim = 'ground'; private animT = 0; private idleT = 0; glider!: THREE.Group; private gl = 0; scarf!: Scarf; private look = 0; footCb: ((side: number) => void) | null = null; private lastFoot = 0; squash = 0; hipDrop = 0; /** where the saddle, pedals and grips are, in the hero's own space */ seat: { m: THREE.Matrix4; hip: THREE.Vector3; feet: THREE.Vector3[]; hands: THREE.Vector3[]; /** leaning towards the bar */ fwd?: number; /** 1 = leaning back in a car seat */ back?: number } | null = null;
  async load(base = '') {
    const { h, a, g: shape, sg, bare, all, shadeBare } = await body(base); this.bare = bare; this.all = all; this.shadeBare = shadeBare; const an = this.an; an.nj = h.meta.joints.length;
    h.meta.joints.forEach((j: any, i: number) => { const b = new THREE.Bone(); b.name = j.name; b.position.fromArray(j.t); b.quaternion.fromArray(j.r); an.bones.push(b); an.idx[j.name] = i; if (j.parent >= 0) an.bones[j.parent].add(b); });
    an.clips = a.meta.clips; an.Q = a.arrays.q; an.T = a.arrays.t; an.cur = new Float32Array(an.nj * 4); (an as any).acc = new Float32Array(an.nj * 4); h.meta.joints.forEach((j: any, i: number) => an.cur.set(j.r, i * 4)); an.rest = an.cur.slice(); for (const q of ['L', 'R']) this.arms[q] = an.bones[an.idx['upper_arm.' + q]].position.clone(); an.hips.copy(an.bones[1].position);
    const g = twin(shape);
    const mat = veiled(organicMat('hero', { bump: 0.8, uniforms:{uCoat:this.coat,uUnhood:this.unhood,uTop:this.top,uLow:this.low,uShoe:this.shoe,uBare:this.without,uBuild:this.build,uLimb:this.limb},pars:WEAVE,vertPars:SHAPE,vert:'transformed=shaped(transformed,aMat);',extraSurface:`
      if(vMat.z<.5?(vMat.w>10.5&&(vMat.w<11.5?uBare.x:vMat.w<12.5?uBare.z:uBare.w)>.5):(uBare.y>.5&&vMat.w>4.5&&vMat.w<5.5))discard;
      if(uUnhood>.5&&vMat.z>.5&&abs(vMat.w-1.)<.1)discard;
      if(L==19&&vMat.z<.5) diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.5+.012,smoothstep(.5,1.,a.a)*.35);
      bool own=vMat.z>.5&&vMat.w>1.5&&vMat.w<2.5, open=uTop.w>.5&&(uCoat<-.5||(uCoat>4.5&&vRest.z>0.&&vRest.y>.8&&abs(vRest.x)<.012+.075*smoothstep(1.02,1.47,vRest.y)));
      if(own&&abs(vRest.x)<.3&&vRest.y<(uCoat<-.5?.895:(uCoat>4.5&&uCoat<6.5)||abs(uCoat-8.)<.5?.875:-1.)+.004*sin(vRest.x*70.))discard;
      if(own&&open)weave(uTop,vRest,diffuseColor.rgb);
      else if(uLow.w>.5&&vMat.z>.5&&vMat.w>2.5&&vMat.w<3.5)weave(uLow,vRest,diffuseColor.rgb);
      else if(uShoe.w>.5&&vMat.z<.5&&L==19&&vRest.y<.62&&abs(vRest.x)<.4){
        float top=uShoe.w<1.5?.118:.42,sole=1.-smoothstep(.024,.027,vRest.y);
        if(vRest.y>top){ tN2*=.25; cloth(vRest,3,vec3(.04,.04,.045),cpx,diffuseColor.rgb); if(uLow.w>.5)weave(uLow,vRest,diffuseColor.rgb); }
        else { float lum=dot(a.rgb*a.rgb,vec3(.3,.5,.2)); diffuseColor.rgb=mix(uShoe.rgb*(.72+.55*lum),uShoe.w<1.5?vec3(.78):vec3(.03),sole); gRough=uShoe.w<1.5?.62:.34; tN2*=uShoe.w<1.5?.35:.6; }
      }
      else if(vMat.z>.5&&vMat.w>.5&&(vMat.w<2.5||(vMat.w<3.5&&uCoat>.5&&uCoat<4.5))){
        vec3 p=vRest;float hem=abs(p.y-.806);
        float thread=1.-smoothstep(.002,.006,abs(hem-.016));
        float folds=clamp(dot(diffuseColor.rgb,vec3(.22,.7,.08))/max(.004,dot(tint,vec3(.22,.7,.08))),.2,1.35);
        if(uCoat>.5){
          vec3 dye=uCoat<1.5?vec3(.021,.235,.20):uCoat<2.5?vec3(.97,.46,.022):uCoat<3.5?vec3(.415,.036,.053):uCoat<4.5?vec3(.023,.042,.137):uCoat<5.5?vec3(.028,.03,.034):uCoat<6.5?vec3(.05,.105,.215):uCoat<7.5?vec3(.42,.235,.095):uCoat<8.5?vec3(.088,.098,.047):vec3(.175,.175,.18);
          if(uCoat>4.5&&vMat.w<1.5)dye=uCoat<5.5?vec3(.028,.03,.034):uCoat<6.5?vec3(.3,.28,.25):uCoat<7.5?vec3(.16,.1,.06):uCoat<8.5?vec3(.2,.13,.07):vec3(.06,.06,.065);
          if(vMat.w>2.5)dye=uCoat<1.5?vec3(.105,.066,.04):vec3(.026,.034,.052);
          else if(uCoat<1.5){
            if(p.y>1.31)dye*=vec3(.4,.55,.57);
            dye=mix(dye,vec3(.68,.42,.16),thread);
          }else if(uCoat<2.5){
            float band=1.-smoothstep(.014,.019,abs(p.y-1.255));
            dye=mix(dye,vec3(.83,.88,.84),band);gRough=.41;gEmi+=vec3(.1)*band;
          }else if(uCoat<3.5){
            vec2 grid=abs(fract(vec2(p.x+p.z,p.y)*9.)-.5);
            dye*=.48+.52*smoothstep(.095,.12,min(grid.x,grid.y));
            dye+=vec3(.21,.12,.064)*(1.-smoothstep(.009,.032,abs(max(grid.x,grid.y)-.35)));
          }else if(uCoat>4.5){
            if(uCoat<5.5&&vMat.w>1.5){float q=(abs(p.x)>.2?p.x:p.y)/.072;float bulge=sqrt(abs(sin(q*3.14159)));cloH=.011*bulge+vn3(p*40.)*.0012;dye*=.62+.5*bulge;folds=mix(folds,1.,.6);gRough=.42;}
            else if(uCoat<6.5&&vMat.w>1.5){float d=min(abs(abs(p.x)-.088),abs(p.y-1.3));dye=mix(dye*(.8+.5*vn3(p*60.)),vec3(.44,.25,.07),(1.-smoothstep(.0012,.003,abs(d-.004)))*.7*step(abs(p.x),.2)*step(p.y,1.31));}
            else if(uCoat>7.5&&uCoat<8.5&&vMat.w>1.5)dye*=.8+.4*vn3(p*vec3(34.,34.,34.));
            else if(uCoat>8.5&&vMat.w>1.5){float u=(abs(p.x)>.2?p.y+p.z:p.x+p.z)*34.;dye*=.72+.5*smoothstep(.2,.8,fract(p.y*170.*(abs(p.x)>.2?0.:1.)+(abs(p.x)>.2?p.x*170.:0.)+abs(fract(u)-.5)*3.));}
          }else{
            float trim=1.-smoothstep(.005,.01,abs(hem-.021));
            float crest=abs(abs(p.x)+abs(p.y-1.30)-.117);
            dye=mix(dye,vec3(.93,.51,.087),max(trim,1.-smoothstep(.004,.01,crest)));
          }
          diffuseColor.rgb=dye*folds;
        }else if(uCoat>-.5&&vMat.w>1.5&&vMat.w<2.5){
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.63,.285,.063)*folds,thread*.92);
        }
      }`, final: FUZZ }));
    this.mesh = new THREE.SkinnedMesh(g, mat); this.mesh.frustumCulled = false; this.body.add(an.bones[0], this.mesh); const inv = []; for (let i = 0; i < an.nj; i++) inv.push(new THREE.Matrix4().fromArray(h.meta.ibm, i * 16)); this.mesh.bind(new THREE.Skeleton(an.bones, inv), new THREE.Matrix4());
    { /* a light twin throws the shadow */ const s = (this.shade = new THREE.SkinnedMesh(twin(sg), mat)); s.name = 'hero-shade'; s.castShadow = true; (s as any).maxCascade = 2; s.frustumCulled = false; s.layers.set(L_SHADOW); s.bind(this.mesh.skeleton, new THREE.Matrix4()); this.mesh.add(s); }
    this.root.add(this.body); this.lanternPos.fromArray(h.meta.lantern); this.lantern.layers.enableAll(); this.scarf = new Scarf(); this.makeGlider();
  }
  /** bedroll and lamp pole go to the end of the list of triangles, so that they can be left out in a car seat */
  private all = 0; private bare = 0; private shade!: THREE.SkinnedMesh; private shadeBare = 0;
  private makeGlider() {
    // canvas wing in the shape of a Dutch barn swift: battens, cambered cloth, brass tips
    const g = new THREE.Group(); const N = 14, M = 7; const p: number[] = [], n: number[] = [], c: number[] = [], m: number[] = [], ix: number[] = []; const P = (i: number, j: number) => { const u = (i / N) * 2 - 1, v = j / M, a = Math.abs(u); const span = 2.35 * u; const chord = lerp(1.15, 0.28, Math.pow(a, 1.3)); const z0 = 0.62 - 0.62 * Math.pow(a, 1.6); const scal = 0.10 * Math.abs(Math.sin(u * Math.PI * 3.5)) * v * v; const z = z0 - chord * v + scal; const cam = 0.17 * Math.sin(Math.PI * Math.min(1, v * 1.15)) * (1 - a * 0.6); const y = cam + 0.18 * Math.cos(u * 1.5) - 0.04 * Math.abs(Math.sin(u * Math.PI * 3.5)) * (1 - v * 0.5); return [span, y, z]; };
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const q = P(i, j); p.push(...q); const a = P(i + 0.1, j), b = P(i, j - 0.1); _v.set(a[0] - q[0], a[1] - q[1], a[2] - q[2]); _v2.set(b[0] - q[0], b[1] - q[1], b[2] - q[2]); const k = _v2.cross(_v).normalize().negate(); n.push(k.x, k.y, k.z); const st = Math.abs((i / N) * 2 - 1); const red = st > 0.80 || (st < 0.09); const col = red ? [178, 78, 44] : [226, 208, 170]; c.push(...col, 255); m.push(19, 0, 0, 0); }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; ix.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); geo.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(c), 4, true)); geo.setAttribute('aMat', new THREE.BufferAttribute(new Uint8Array(m), 4)); geo.setIndex(ix);
    const mt = organicMat('canvas', { light: 'float bk=max(dot(-nW,uSunDir)*(gl_FrontFacing?1.:1.),0.); reflectedLight.directDiffuse+=material.diffuseContribution*uSunCol*gSunVis*bk*.22;' }); mt.side = THREE.DoubleSide; (mt as any).depthMat.side = THREE.DoubleSide; const cloth = new THREE.Mesh(geo, mt); cloth.castShadow = true; g.add(cloth);
    const rod = (a: number[], b: number[], r: number, col: number[], lay: number) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b); const L = A.distanceTo(B); const cg = new THREE.CylinderGeometry(r, r, L, 7); const k = cg.attributes.position.count; const cc = new Uint8Array(k * 4), mm = new Uint8Array(k * 4); for (let i = 0; i < k; i++) { cc.set([...col, 255], i * 4); mm.set([lay, 0, 0, 0], i * 4); } cg.setAttribute('aCol', new THREE.BufferAttribute(cc, 4, true)); cg.setAttribute('aMat', new THREE.BufferAttribute(mm, 4)); const o = new THREE.Mesh(cg, mt); o.position.copy(A).add(B).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); o.castShadow = true; g.add(o); };
    for (let i = 0; i < N; i++) rod(P(i, 0), P(i + 1, 0), 0.018, [140, 96, 60], 14); for (const i of [2, 5, 7, 9, 12]) for (let j = 0; j < M; j++) rod(P(i, j), P(i, j + 1), 0.009, [140, 96, 60], 14); rod([-0.34, -0.42, 0.06], [0.34, -0.42, 0.06], 0.016, [205, 160, 80], 20); for (const s of [-1, 1]) { rod([s * 0.34, -0.42, 0.06], [s * 0.86, 0.14, 0.34], 0.011, [205, 160, 80], 20); rod([s * 0.34, -0.42, 0.06], [s * 0.6, 0.18, -0.3], 0.011, [205, 160, 80], 20); }
    g.visible = false; this.glider = g; this.body.add(g);
  }
  boneWorld(n: string, out = new THREE.Vector3()) { return out.setFromMatrixPosition(this.an.bones[this.an.idx[n]].matrixWorld); }
  private rot(name: string, x: number, y: number, z: number, w = 1) { const b = this.an.bones[this.an.idx[name]]; _q.setFromEuler(_e.set(x * w, y * w, z * w)); b.quaternion.multiply(_q); }
  /** rotate a bone about a body-space axis, independent of the rig's odd local frames */
  private vOn = false; private vl = 0; private vH = new THREE.Vector3();
  private rotM(name: string, ax: THREE.Vector3, a: number) { const b = this.an.bones[this.an.idx[name]]; if (!b.parent || Math.abs(a) < 1e-4) return; const P = _q.identity(); let o: any = b.parent; const chain: THREE.Quaternion[] = []; while (o && o !== this.body) { chain.push(o.quaternion); o = o.parent; } for (let i = chain.length - 1; i >= 0; i--) P.multiply(chain[i]); const inv = P.clone().invert(); const r = new THREE.Quaternion().setFromAxisAngle(ax, a); b.quaternion.premultiply(P).premultiply(r).premultiply(inv); }
  update(s: HeroState) {
    const an = this.an, dt = s.dt; if (s.anim !== this.lastAnim) { this.animT = 0; this.lastAnim = s.anim; } this.animT += dt; const sp = s.speed; const tg: Record<string, number> = {}; const g = s.anim === 'ground' || s.anim === 'land';
    if (g) { const mv = smooth(0.15, 1.6, sp); tg.idle = 1 - mv; const wj = smooth(2.2, 4.4, sp), js = smooth(6.6, 8.8, sp); tg.walk = mv * (1 - wj); tg.jog = mv * wj * (1 - js); tg.sprint = mv * wj * js; } else if (s.anim === 'jump' || s.anim === 'fall' || s.anim === 'pull') tg.air = 1; else tg[s.anim] = 1;
    let sum = 0; for (const k of new Set([...Object.keys(tg), ...Object.keys(this.w)])) { this.w[k] = damp(this.w[k] ?? 0, tg[k] ?? 0, k === 'air' ? 16 : 11, dt); if (this.w[k] < 0.004) delete this.w[k]; else sum += this.w[k]; }
    const stride = lerp(lerp(1.55, 3.35, smooth(1.5, 5.5, sp)), 4.9, smooth(6, 9.2, sp)); const rate = clamp(sp / stride, 0.6, 2.4); this.phase = (this.phase + rate * dt) % 1; if (sp < 0.2) this.phase = 0; this.idleT += dt;
    if (g && sp > 0.8) { const f = Math.floor(this.phase * 2 + 0.25); if (f !== this.lastFoot) { this.lastFoot = f; this.footCb?.(f % 2 ? 1 : -1); } }
    const W = this.w; an.begin(); const n = 1 / Math.max(sum, 0.01); const C = an.clips;
    if (W.idle) an.add('idle', this.idleT, W.idle * n); if (W.walk) an.add('walk', this.phase * C.walk.dur, W.walk * n); if (W.jog) an.add('jog', this.phase * C.jog.dur, W.jog * n); if (W.sprint) an.add('sprint', this.phase * C.sprint.dur, W.sprint * n);
    if (W.air) { const up = smooth(-2, 5, s.vy); an.add('jumpStart', 0.62, W.air * n * up, false); an.add('jumpLoop', this.idleT, W.air * n * (1 - up)); }
    if (W.glide) an.add('jumpLoop', 0.3, W.glide * n); if (W.hang) an.add('jumpLoop', 0.3, W.hang * n); if (W.climb) an.add('jumpStart', 0.5, W.climb * n, false); if (W.swim) { const k = smooth(0.4, 1.5, sp); an.add('swim', this.idleT * 1.15, W.swim * n * k); an.add('tread', this.idleT, W.swim * n * (1 - k)); } if (W.roll) an.add('roll', lerp(0.12, 1.15, sat(this.animT / 0.62)), W.roll * n, false); if (W.interact) an.add('interact', this.animT * 1.2, W.interact * n, false); if (W.ride) an.add('drive', this.idleT, W.ride * n); if (W.sit) an.add('sit', this.idleT, W.sit * n); if (W.dance) an.add('dance', this.idleT, W.dance * n); if (W.cast) an.add('cast', this.animT, W.cast * n, false);
    an.apply(1);
    // --- procedural layer: weight, balance and intent on top of the clips
    const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1); const lt = g ? clamp(-s.yawRate * sp * 0.012, -0.32, 0.32) : 0; this.lean = damp(this.lean, lt, 7, dt); this.squash = damp(this.squash, 0, 9, dt);
    const hb = an.bones[1]; const sq = this.squash; hb.position.z += 0; // bones live in z-up root space
    if (sq > 0.01) { this.rotM('thigh.L', X, -sq * 0.9); this.rotM('thigh.R', X, -sq * 0.9); this.rotM('shin.L', X, sq * 1.7); this.rotM('shin.R', X, sq * 1.7); this.rotM('foot.L', X, -sq * 0.8); this.rotM('foot.R', X, -sq * 0.8); this.rotM('spine.001', X, sq * 0.5); }
    this.hipDrop = -sq * 0.30;
    if (W.air) { const a = W.air * n; const fall = smooth(-3, -14, s.vy); for (const [q, k] of [['L', 1], ['R', -1]] as const) { this.rotM('upper_arm.' + q, Z, k * (0.35 + fall * 0.55) * a); this.rotM('upper_arm.' + q, X, Math.sin(this.idleT * 9 + k) * 0.22 * fall * a); this.rotM('thigh.' + q, X, (k > 0 ? -0.35 : 0.12) * a * (1 - fall * 0.4)); this.rotM('shin.' + q, X, (k > 0 ? 0.45 : 0.25) * a); } }
    if (W.glide) { const a = W.glide * n; const sw = Math.sin(this.idleT * 1.7) * 0.08; for (const [q, k] of [['L', 1], ['R', -1]] as const) { this.pointArm(q, new THREE.Vector3(k * 0.30, 2.06, 0.14), a); this.rotM('thigh.' + q, X, (0.42 + sw * k) * a); this.rotM('shin.' + q, X, 0.35 * a); } }
    if (W.hang) { const a = W.hang * n, sd = s.side ?? 0, k0 = Math.sin(this.idleT * 7.5) * Math.abs(sd), sw = Math.sin(this.idleT * 1.5) * 0.05 * (1 - Math.abs(sd)); for (const [q, k] of [['L', 1], ['R', -1]] as const) { const m = Math.max(0, k0 * k); this.pointArm(q, new THREE.Vector3(k * 0.23 + sd * k0 * k * 0.09, 1.965 + m * 0.05, 0.36 - m * 0.05), a); this.rotM('thigh.' + q, X, (-0.42 - (k > 0 ? 0.22 : 0) - k0 * k * 0.18 + sw) * a); this.rotM('thigh.' + q, Z, sd * 0.2 * a); this.rotM('shin.' + q, X, (0.75 + (k > 0 ? 0.25 : 0)) * a); this.rotM('foot.' + q, X, 0.25 * a); } this.rotM('head', X, -0.35 * a); }
    if (s.anim === 'pull' && s.aim) { const t = this.body.worldToLocal(s.aim.clone()); t.sub(new THREE.Vector3(-0.2, 1.4, 0)).setLength(0.62).add(new THREE.Vector3(-0.2, 1.4, 0)); this.pointArm('R', t, 1); this.rotM('thigh.L', X, -0.5); this.rotM('shin.L', X, 0.8); }
    if (W.climb && !this.vOn) { const a = (W.climb || 0) * n; const u = sat(this.animT / 0.42); for (const [q, k] of [['L', 1], ['R', -1]] as const) { this.pointArm(q, new THREE.Vector3(k * 0.24, lerp(2.0, 0.85, smooth(0.15, 1, u)), 0.42), a); this.rotM('thigh.' + q, X, (k > 0 ? -1.25 : -0.3) * Math.sin(u * Math.PI) * a); this.rotM('shin.' + q, X, (k > 0 ? 1.5 : 0.8) * Math.sin(u * Math.PI) * a); } }
    const gT = s.anim === 'glide' ? 1 : 0; this.gl = damp(this.gl, gT, gT ? 9 : 14, dt); this.glider.visible = this.gl > 0.03; if (this.glider.visible) { const k = this.gl; this.glider.position.set(0, 2.42, 0.02); this.glider.scale.set(lerp(0.12, 1, smooth(0, 1, k)), 1, lerp(0.3, 1, k)); this.glider.rotation.set(0.10 + Math.sin(this.idleT * 2.3) * 0.02, 0, Math.sin(this.idleT * 1.4) * 0.02); }
    const pt = s.anim === 'glide' ? clamp(0.30 + s.pitch, -0.3, 0.9) : s.anim === 'swim' ? smooth(0.5, 2, sp) * 0.15 : g ? smooth(5.5, 9, sp) * 0.08 : 0; this.pitch = damp(this.pitch, pt, 6, dt); this.body.rotation.set(this.pitch, 0, this.lean + s.bank); this.body.position.y = this.hipDrop; this.body.position.x = 0;
    if ((s.vault ?? -1) >= 0) { this.vOn = true; this.vl = s.vault!; if (s.hand) this.vH.copy(s.hand); } else if (this.vOn && (this.vl += dt / 0.34) > 1.4) this.vOn = false;
    if (this.vOn) { /* over a wall: low and sideways, one hand on the stone, the legs swing past on the right */ const k = Math.sin(Math.PI * sat(this.vl / 1.4)), th = -0.92 * k; this.body.rotation.z += th; this.body.rotation.x += 0.22 * k; this.body.position.x = Math.sin(th) * 0.95; this.body.position.y += 0.95 * (1 - Math.cos(th)) - 0.42 * k; this.body.updateWorldMatrix(true, false);
      this.rotM('thigh.L', X, -0.95 * k); this.rotM('thigh.R', X, -0.45 * k); this.rotM('shin.L', X, 1.05 * k); this.rotM('shin.R', X, 0.65 * k); for (const q of ['L', 'R']) this.rotM('thigh.' + q, Z, -0.22 * k); this.pointArm('L', this.body.worldToLocal(this.vH.clone()), sat(k * 1.7)); this.pointArm('R', new THREE.Vector3(-0.5, 1.25, 0.34), k * 0.75); }
    this.look = damp(this.look, clamp(-s.yawRate * 0.25, -0.5, 0.5), 5, dt); this.rotM('head', Y, -this.look); this.rotM('spine.003', Y, -this.look * 0.4);
    if (this.seat) this.ride(this.seat, X); else { /* hands on an edge have to reach it: there everybody has the same height */ const k = lerp(this.tall, 1, sat(((W.hang ?? 0) + (W.climb ?? 0)) * n)); if (this.body.scale.x !== k) this.body.scale.setScalar(k); } if (this.gesture) this.gesticulate(this.gesture, dt); if (this.ball >= 0 || this.throwing > 0) this.dribble(dt); if (this.pack) this.mesh.geometry.setDrawRange(0, this.bare); else if (!this.seat?.back && this.mesh.geometry.drawRange.count !== Infinity) this.mesh.geometry.setDrawRange(0, Infinity);
    this.shade.geometry.setDrawRange(0, this.mesh.geometry.drawRange.count === Infinity ? Infinity : this.shadeBare);
    this.root.updateMatrixWorld(true); this.mesh.skeleton.update();
    const l = this.lanternPos.clone(); const hm = _m.multiplyMatrices(an.bones[1].matrixWorld, this.mesh.skeleton.boneInverses[1]); l.applyMatrix4(hm); this.lantern.distance = this.seat ? 26 : 14; if (this.seat) l.set(0, 1.0, 1.7).applyMatrix4(this.root.matrixWorld); this.lantern.position.copy(l); this.lantern.intensity = (this.seat?.back ? 0 : 1) * (1.2 + G.uNight.value * (this.seat ? 24 : 9)) * (0.94 + 0.06 * Math.sin(this.idleT * 13) * Math.sin(this.idleT * 7.7));
    this.scarf.update(this.boneWorld('neck', _v), this.root, s, dt);
  }
  /** both hands on the ball, or still up after letting go */
  private dribble(dt: number) {
    const up = this.ball >= 0 ? this.ball : 1, w = this.ball >= 0 ? 1 : smooth(0, 0.2, this.throwing), y = 1.2 + 0.78 * up, z = 0.36 - 0.1 * up + (this.ball < 0 ? 0.22 : 0); this.throwing = this.ball >= 0 ? 0 : this.throwing - dt;
    this.pointArm('R', new THREE.Vector3(-0.115, y - 0.02, z - 0.02), w); this.pointArm('L', new THREE.Vector3(0.115, y - 0.02, z - 0.02), w * (this.ball >= 0 ? 1 : 0.6));
  }
  /** a wave, applause or a pointing arm over whatever the rest of the body does */
  private gesticulate(q: { k: number; t: number }, dt: number) {
    const T = (q.t += dt), len = SPAN[q.k], w = smooth(0, 0.28, T) * smooth(len, len - 0.35, T), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z); if (T > len) { this.gesture = null; return; }
    if (q.k === 0) { this.pointArm('R', V(-0.40 + 0.13 * Math.sin(T * 9.5), 1.93, 0.16), w); this.rotM('head', V(0, 0, 1), 0.07 * w); }
    else if (q.k === 1) { const d = 0.028 + 0.13 * Math.abs(Math.sin(T * 9)); this.pointArm('R', V(-d, 1.30, 0.36), w); this.pointArm('L', V(d, 1.27, 0.36), w); }
    else { this.pointArm('R', V(-0.16, 1.50, 1.2), w); this.rotM('spine.003', V(0, 1, 0), 0.12 * w); }
  }
  /** sit on the saddle, then let feet and hands find what they hold */
  private ride(q: NonNullable<Hero['seat']>, X: THREE.Vector3) {
    const an = this.an, B = this.body, bk = q.back ?? 0; B.scale.setScalar(1 - 0.13 * bk); if (bk > 0.02) this.mesh.geometry.setDrawRange(0, this.bare); const in0 = (v: THREE.Vector3) => v.clone().applyMatrix4(q.m); { const b = q.back ?? 0; const f = q.fwd ?? 0; this.rotM('spine.001', X, 0.10 - 0.32 * b + f); this.rotM('spine.002', X, 0.10 - 0.14 * b + f * 0.5); this.rotM('head', X, -0.14 + 0.42 * b - f * 1.2); } B.rotation.setFromRotationMatrix(q.m); B.position.set(0, 0, 0); B.updateMatrix(); this.root.updateMatrixWorld(true); const hip = new THREE.Vector3().setFromMatrixPosition(an.bones[1].matrixWorld); this.root.worldToLocal(hip); B.position.copy(in0(q.hip)).sub(hip); this.root.updateMatrixWorld(true);
    const local = (v: THREE.Vector3) => B.worldToLocal(this.root.localToWorld(in0(v))); (['L', 'R'] as const).forEach((n, i) => { const k = i ? -1 : 1; this.reach('thigh.' + n, 'shin.' + n, 'foot.' + n, local(q.feet[i]), new THREE.Vector3(k * 0.16, 0.35, 1), 1); if (q.back === undefined) this.flat('foot.' + n, X); this.reach('upper_arm.' + n, 'forearm.' + n, 'hand.' + n, local(q.hands[i]), new THREE.Vector3(k * 0.7, -0.8, -0.35), 1); });
  }
  /** keep the sole level whatever the shin does */
  private flat(n: string, X: THREE.Vector3) { const an = this.an, f = an.bones[an.idx[n]], t = f.children[0] as THREE.Bone; if (!t) return; f.updateWorldMatrix(true, true); const inv = new THREE.Matrix4().copy(this.body.matrixWorld).invert(); const a = new THREE.Vector3().setFromMatrixPosition(f.matrixWorld).applyMatrix4(inv), b = new THREE.Vector3().setFromMatrixPosition(t.matrixWorld).applyMatrix4(inv).sub(a); this.rotM(n, X, Math.atan2(b.y, b.z) + 0.42); }
  private pointArm(side: 'L' | 'R', tgt: THREE.Vector3, w: number) { this.reach('upper_arm.' + side, 'forearm.' + side, 'hand.' + side, tgt, new THREE.Vector3(side === 'L' ? 1 : -1, -0.6, -0.5), w); }
  private reach(n0: string, n1: string, n2: string, tgt: THREE.Vector3, pole: THREE.Vector3, w: number) {
    // two-bone IK in body space
    if (w < 0.01) return; this.body.updateWorldMatrix(true, false); const inv = _m.copy(this.body.matrixWorld).invert(); const an = this.an; const A = an.bones[an.idx[n0]], B = an.bones[an.idx[n1]], C = an.bones[an.idx[n2]]; A.updateWorldMatrix(true, true); const a = new THREE.Vector3().setFromMatrixPosition(A.matrixWorld).applyMatrix4(inv), b = new THREE.Vector3().setFromMatrixPosition(B.matrixWorld).applyMatrix4(inv), c = new THREE.Vector3().setFromMatrixPosition(C.matrixWorld).applyMatrix4(inv);
    const l1 = a.distanceTo(b), l2 = b.distanceTo(c); const t = tgt.clone().sub(a); const d = clamp(t.length(), 0.08, l1 + l2 - 0.012); t.normalize(); const side3 = pole.addScaledVector(t, -pole.dot(t)).normalize(); const ca = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1); const el = a.clone().addScaledVector(t, l1 * ca).addScaledVector(side3, l1 * Math.sqrt(1 - ca * ca)); const hd = a.clone().addScaledVector(t, d);
    const r1 = new THREE.Quaternion().setFromUnitVectors(b.clone().sub(a).normalize(), el.clone().sub(a).normalize()); const ax = new THREE.Vector3(r1.x, r1.y, r1.z); const an1 = 2 * Math.atan2(ax.length(), r1.w); if (ax.lengthSq() > 1e-9) this.rotM(n0, ax.normalize(), an1 * w); A.updateWorldMatrix(true, true); const b2 = new THREE.Vector3().setFromMatrixPosition(B.matrixWorld).applyMatrix4(inv), c2 = new THREE.Vector3().setFromMatrixPosition(C.matrixWorld).applyMatrix4(inv); const r2 = new THREE.Quaternion().setFromUnitVectors(c2.sub(b2).normalize(), hd.sub(b2).normalize()); const ax2 = new THREE.Vector3(r2.x, r2.y, r2.z); if (ax2.lengthSq() > 1e-9) this.rotM(n1, ax2.clone().normalize(), 2 * Math.atan2(ax2.length(), r2.w) * w);
  }
}

/** Verlet scarf with a glowing hem: reads the player's speed and the wind. */
const LD = new THREE.Vector3(), LC = new THREE.Vector3(), LY = new THREE.Vector3(0, 1, 0), L1 = new THREE.Vector3(1, 1, 1), LQ = new THREE.Quaternion(), LM = new THREE.Matrix4();
export class Scarf {
  /** how far out a backpack keeps the cloth */ back = 0;
  /** body and glowing end in another colour */
  dye(cloth: number[], tip: number[]) { const a = this.mesh.geometry.attributes.aCol as THREE.BufferAttribute, W = 5; for (let q = 0; q < a.count; q++) { const e = Math.floor(q / W) > this.n - 3 ? tip : cloth; a.setXYZ(q, e[0] / 255, e[1] / 255, e[2] / 255); } a.needsUpdate = true; }
  mesh: THREE.Mesh; private n = 15; private P: THREE.Vector3[] = []; private O: THREE.Vector3[] = []; private init = false; readonly L = 0.082; private pos: THREE.BufferAttribute; private nor: THREE.BufferAttribute;
  constructor() {
    const n = this.n, W = 4; const g = new THREE.BufferGeometry(); const v = n * (W + 1); this.pos = new THREE.BufferAttribute(new Float32Array(v * 3), 3); this.nor = new THREE.BufferAttribute(new Float32Array(v * 3), 3); const c = new Uint8Array(v * 4), m = new Uint8Array(v * 4), ix: number[] = []; for (let i = 0; i < n; i++) for (let k = 0; k <= W; k++) { const q = i * (W + 1) + k; const e = i > n - 3; c.set(e ? [255, 190, 90, 255] : [206, 84, 44, 255], q * 4); m.set([19, e ? 44 : i > n - 6 ? 3 : 0, 0, 0], q * 4); if (i < n - 1 && k < W) { const a = q, b = q + 1, d = q + W + 1; ix.push(a, d, b, b, d, d + 1); } }
    g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('aCol', new THREE.BufferAttribute(c, 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(m, 4)); g.setIndex(ix); const mt = veiled(organicMat('scarf', { light: 'reflectedLight.directDiffuse+=material.diffuseContribution*uSunCol*gSunVis*max(dot(-nW,uSunDir),0.)*.2;' })); mt.side = THREE.DoubleSide; (mt as any).depthMat.side = THREE.DoubleSide; this.mesh = new THREE.Mesh(g, mt); this.mesh.castShadow = true; (this.mesh as any).maxCascade = 1; this.mesh.frustumCulled = false; for (let i = 0; i < n; i++) { this.P.push(new THREE.Vector3()); this.O.push(new THREE.Vector3()); }
  }
  /** every second piece of the cloth: where it is, how it lies, half its length */
  links(f: (key: object, m: THREE.Matrix4, half: number) => void) {
    const P = this.P; for (let i = 0; i + 2 < P.length; i += 2) { const a = P[i], b = P[i + 2], d = LD.subVectors(b, a), l = d.length() || 1e-3; LQ.setFromUnitVectors(LY, d.divideScalar(l)); f(P[i], LM.compose(LC.addVectors(a, b).multiplyScalar(0.5), LQ, L1), l / 2 + 0.01); }
  }
  update(neck: THREE.Vector3, root: THREE.Object3D, s: HeroState, dt: number) {
    const fw = new THREE.Vector3(0, 0, 1).applyQuaternion(root.quaternion), rt = new THREE.Vector3(1, 0, 0).applyQuaternion(root.quaternion); const a = neck.clone().addScaledVector(fw, -0.105).addScaledVector(rt, 0.045); a.y += 0.02; const P = this.P, O = this.O, n = this.n; if (!this.init || P[0].distanceTo(a) > 3) { for (let i = 0; i < n; i++) { P[i].copy(a).addScaledVector(fw, -i * 0.03); P[i].y -= i * 0.07; O[i].copy(P[i]); } this.init = true; }
    const h = Math.min(dt, 1 / 30) / 2; const t = G.uTime.value; for (let k = 0; k < 2; k++) { for (let i = 1; i < n; i++) { const p = P[i], o = O[i]; const vx = (p.x - o.x) * 0.975, vy = (p.y - o.y) * 0.975, vz = (p.z - o.z) * 0.975; o.copy(p); const w = 1.6 + s.vel.length() * 0.55; const tn = Math.sin(t * 7 + i * 0.75) * w, tn2 = Math.sin(t * 5.3 + i * 0.6 + 2) * w; p.x += vx + (s.wind.x * 3.2 - s.vel.x * 0.9 + rt.x * tn) * h * h * 3; p.y += vy + (-7.5 + tn2 * 0.9 - s.vel.y * 0.35 * 2) * h * h * 2; p.z += vz + (s.wind.z * 3.2 - s.vel.z * 0.9 + rt.z * tn) * h * h * 3; } P[0].copy(a); O[0].copy(a);
      for (let it = 0; it < 6; it++) { for (let i = 1; i < n; i++) { const d = _v2.copy(P[i]).sub(P[i - 1]); const l = d.length() || 1e-3; const c = (l - this.L) / l; if (i === 1) P[i].addScaledVector(d, -c); else { P[i].addScaledVector(d, -c * 0.5); P[i - 1].addScaledVector(d, c * 0.5); } } for (let i = 1; i < n; i++) { const p = P[i]; const dx = p.x - neck.x, dz = p.z - neck.z; const back = dx * fw.x + dz * fw.z; const lim = Math.min(this.back * (p.y > neck.y - 0.62 ? 1 : 0.5), p.y > neck.y - 0.55 ? -0.17 : -0.12); if (back > lim && Math.abs(dx * rt.x + dz * rt.z) < 0.28 && p.y > neck.y - 1.35) { p.addScaledVector(fw, lim - back); } } } }
    const W = 4; const B = this.pos.array as Float32Array, N = this.nor.array as Float32Array; for (let i = 0; i < n; i++) { const d = _v.copy(P[Math.min(n - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(); const sd = _v2.copy(rt).addScaledVector(d, -rt.dot(d)).normalize(); const nn = new THREE.Vector3().crossVectors(d, sd).normalize(); const hw = lerp(0.045, 0.085, sat(i / 5)); for (let k = 0; k <= W; k++) { const q = (i * (W + 1) + k) * 3; const u = (k / W) * 2 - 1; const cv = Math.sin(u * 3 + i * 0.5 + t * 3) * 0.012; B[q] = P[i].x + sd.x * u * hw + nn.x * cv; B[q + 1] = P[i].y + sd.y * u * hw + nn.y * cv; B[q + 2] = P[i].z + sd.z * u * hw + nn.z * cv; N[q] = nn.x; N[q + 1] = nn.y; N[q + 2] = nn.z; } } this.pos.needsUpdate = true; this.nor.needsUpdate = true;
  }
}
void angDiff;
