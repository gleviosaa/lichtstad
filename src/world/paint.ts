import * as THREE from 'three';
import { HX, HZ, NX, NZ, TILE, G } from '../render/globals';
import { makeMat } from '../render/material';
import { lidAt } from './lids';

/**
 * Two crossing nodes a metre apart (one of the road, one of the cycle path) each brought their own stripes, slightly turned and shifted.
 * Of two sets that lie over each other the larger one stays. Returns the numbers of the marks to leave out.
 */
export function doubles(dv: DataView, ix: Uint32Array) {
  const N = ix[NX * NZ], X = new Float32Array(N), Z = new Float32Array(N), A = new Float32Array(N), L = new Float32Array(N), B = new Float32Array(N), set = new Int32Array(N).fill(-1); const size: number[] = [], cell = new Map<number, number[]>(), out = new Set<number>();
  for (let k = 0; k < NX * NZ; k++) for (let i = ix[k]; i < ix[k + 1]; i++) { const o = i * 10; if (dv.getUint8(o + 9) || dv.getUint8(o + 8) < 17) continue; /* lane lines stay */ X[i] = (k % NX) * TILE - HX + dv.getUint16(o, true) / 250; Z[i] = Math.floor(k / NX) * TILE - HZ + dv.getUint16(o + 2, true) / 250; A[i] = (dv.getUint16(o + 4, true) / 65535) * Math.PI * 2; L[i] = dv.getUint16(o + 6, true) / 100; B[i] = dv.getUint8(o + 8) / 100; const q = Math.floor((X[i] + HX) / 5) * 4096 + Math.floor((Z[i] + HZ) / 5); (cell.get(q) ?? cell.set(q, []).get(q)!).push(i); }
  const near = (i: number, f: (j: number) => void) => { const a = Math.floor((X[i] + HX) / 5), b = Math.floor((Z[i] + HZ) / 5); for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const j of cell.get((a + u) * 4096 + b + v) ?? []) if (j !== i) f(j); };
  const turn = (i: number, j: number) => { const d = Math.abs(A[i] - A[j]) % Math.PI; return Math.min(d, Math.PI - d); };
  for (let i = 0; i < N; i++) { if (!L[i] || set[i] >= 0) continue; const g = size.length, st = [i]; set[i] = g; let n = 0; while (st.length) { const k = st.pop()!; n++; near(k, (j) => { if (set[j] >= 0 || L[j] !== L[k] || B[j] !== B[k] || turn(k, j) > 0.012) return; const c = Math.cos(A[k]), s = Math.sin(A[k]), dx = X[j] - X[k], dz = Z[j] - Z[k], u = Math.abs(dx * c + dz * s), v = Math.abs(dz * c - dx * s); if ((u < 0.05 && v > 0.9 && v < 1.1) || (v < 0.05 && u > L[k] * 0.98 && u < 4.2)) { set[j] = g; st.push(j); } }); } size.push(n); }
  for (let i = 0; i < N; i++) if (L[i]) near(i, (j) => { if (set[i] === set[j] || turn(i, j) > 0.5) return; const c = Math.cos(A[j]), s = Math.sin(A[j]), dx = X[i] - X[j], dz = Z[i] - Z[j]; const bars = L[i] === 4 && L[j] === 4 && B[i] === 0.5 && B[j] === 0.5; if (Math.abs(dx * c + dz * s) > (L[i] + L[j]) / 2 - 0.08 || Math.abs(dz * c - dx * s) > (bars ? 0.8 : (B[i] + B[j]) / 2)) return; const a = size[set[i]], b = size[set[j]]; if (a < b || (a === b && set[i] > set[j])) out.add(i); });
  return out;
}
/** Road paint as real quads that hug the surveyed terrain: crisp from any distance, worn by tyres up close. */
export class Paint {
  group = new THREE.Group(); private ix: Uint32Array; private dv: DataView; private live = new Map<number, THREE.Mesh>(); private mat: THREE.Material; private skip: Set<number>;
  constructor(b: Uint8Array) {
    this.ix = new Uint32Array(b.slice(0, (NX * NZ + 1) * 4).buffer); this.dv = new DataView(b.buffer, b.byteOffset + (NX * NZ + 1) * 4); this.skip = doubles(this.dv, this.ix);
    this.mat = makeMat({ name: 'paint', uniforms: { uHoleA: G.uHoleA }, params: { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, transparent: false }, vertPars: 'attribute vec4 aP; attribute float aK; varying vec4 vP; flat varying float vKd;', vert: 'vP=aP; vKd=aK; transformed.y=(position.y>50.?position.y-100.:groundH(position.xz))+.012+.0011*distance(cameraPosition.xz,position.xz); objectNormal=vec3(0.,1.,0.);', fragPars: /* glsl */ `varying vec4 vP; flat varying float vKd;
        float tri(vec2 p,vec2 a,vec2 b,vec2 c){ vec2 e0=b-a,e1=c-b,e2=a-c; float s=sign(e0.x*e2.y-e0.y*e2.x); vec3 d=vec3((p.x-a.x)*e0.y-(p.y-a.y)*e0.x,(p.x-b.x)*e1.y-(p.y-b.y)*e1.x,(p.x-c.x)*e2.y-(p.y-c.y)*e2.x)*s/vec3(length(e0),length(e1),length(e2)); return min(d.x,min(d.y,d.z)); }
        float bar(vec2 p,vec2 a,vec2 b,float w){ vec2 d=b-a; float l=length(d); d/=l; vec2 q=p-a; float u=dot(q,d),v=abs(dot(q,vec2(-d.y,d.x))); return min(min(u,l-u),w-v); }
        // painted arrows, 4 m long, seen from above: u along travel, v to the right
        float arrow(vec2 p,float k){ float s=(k==3.||k==5.)?-1.:1.; bool side=k>2.5; bool ahead=k<2.5||k>4.5; float d=-1.; float st=side&&!ahead?-.0:0.; if(ahead){ d=max(d,bar(p,vec2(-1.95,st),vec2(1.0,st),.075)); d=max(d,tri(p,vec2(.85,-.24),vec2(.85,.24),vec2(1.95,0.))); } else d=max(d,bar(p,vec2(-1.95,0.),vec2(.35,0.),.075)); if(side){ d=max(d,bar(p,vec2(.0,0.),vec2(.42,s*.26),.09)); d=max(d,tri(p,vec2(.12,s*.22),vec2(.78,s*.22),vec2(.50,s*.54))); } return d; }`,
      surface: /* glsl */ `float cd=distance(cameraPosition,vWPos); float fw=max(length(dFdx(vWPos.xz)),length(dFdy(vWPos.xz))); vec2 e=min(vP.xy,vP.zw-vP.xy); vec2 pc=vP.xy-vP.zw*.5; float sd=min(e.x,e.y); if(vKd>1.5&&vKd<6.5) sd=arrow(pc,vKd); else if(vKd>6.5) sd=min(e.x,e.y); else if(vKd>.5) sd=tri(pc,vec2(-vP.z*.5,-vP.w*.5),vec2(-vP.z*.5,vP.w*.5),vec2(vP.z*.5,0.)); float n=vn2(vWPos.xz*23.)*.55+vn2(vWPos.xz*71.)*.45; float ed=sd-.010*n; if(ed<0.) discard; float lf=smoothstep(.09,.01,fw); float wear=vn2(vWPos.xz*.7)*.6+vn2(vWPos.xz*3.1)*.4; if(n<mix(.0,.30,smoothstep(.40,.85,wear))*lf) discard;
        diffuseColor.rgb=(vKd>6.5?vec3(.62,.40,.035):vec3(.60,.595,.57))*(.80+.26*wear)*mix(1.,.86+.24*n,lf); gRough=.62; gAO=1.;` });
  }
  private build(k: number) {
    const a = this.ix[k], n = this.ix[k + 1] - a; const pos: number[] = [], pr: number[] = [], kk: number[] = [], id: number[] = []; const x0 = (k % NX) * TILE - HX, z0 = Math.floor(k / NX) * TILE - HZ;
    for (let i = 0; i < n; i++) { if (this.skip.has(a + i)) continue; const o = (a + i) * 10; const x = x0 + this.dv.getUint16(o, true) / 250, z = z0 + this.dv.getUint16(o + 2, true) / 250, t = (this.dv.getUint16(o + 4, true) / 65535) * Math.PI * 2, l = this.dv.getUint16(o + 6, true) / 100, w = this.dv.getUint8(o + 8) / 100, kd = this.dv.getUint8(o + 9); const c = Math.cos(t), s = Math.sin(t); const m = Math.max(1, Math.ceil(l / 2)); const b = pos.length / 3;
      for (let j = 0; j <= m; j++) for (const v of [-0.5, 0.5]) { const u = (j / m - 0.5) * l; const px = x + c * u - s * v * w, pz = z + s * u + c * v * w, y = lidAt(px, pz); pos.push(px, y === y ? y + 100 : 0, pz); /* on a street over a tunnel */ pr.push((j / m) * l, (v + 0.5) * w, l, w); kk.push(kd); } for (let j = 0; j < m; j++) { const q = b + j * 2; id.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(pr, 4)); g.setAttribute('aK', new THREE.Float32BufferAttribute(kk, 1)); g.setIndex(id); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x0 + TILE / 2, 5, z0 + TILE / 2), TILE * 0.75); const m = new THREE.Mesh(g, this.mat); m.name = 'paint'; return m;
  }
  update(p: THREE.Vector3) {
    const R = 2, cx = Math.floor((p.x + HX) / TILE), cz = Math.floor((p.z + HZ) / TILE); let made = 0;
    for (const [k, m] of this.live) if (Math.abs((k % NX) - cx) > R + 1 || Math.abs(Math.floor(k / NX) - cz) > R + 1) { this.group.remove(m); m.geometry.dispose(); this.live.delete(k); }
    for (let r = 0; r <= R; r++) for (let j = cz - r; j <= cz + r; j++) for (let i = cx - r; i <= cx + r; i++) { if (i < 0 || j < 0 || i >= NX || j >= NZ) continue; const k = j * NX + i; if (this.live.has(k)) continue; if (made++ > 1) return; const m = this.build(k); this.group.add(m); this.live.set(k, m); }
  }
}
