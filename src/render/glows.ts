import * as THREE from 'three';
import { G } from './globals';

/** light of the movable lamps on any surface (diffuse and glossy), without shadows */
export const GLOW_GLSL = /* glsl */ `
uniform vec4 uGlowP[4]; uniform vec3 uGlowC[4]; uniform float uGlowN;
/* the hero stands in the way of a light on the other side of the body */
float bodyShade(vec3 wp,vec3 lp){ vec3 b=wp-uPlayer; float q=dot(b.xz,b.xz); if(q>.42||b.y<.12||b.y>2.2) return 1.; vec2 L=lp.xz-uPlayer.xz; float s=dot(b.xz,L)/max(sqrt(q)*length(L),1e-3); return mix(.08,.62,smoothstep(-.15,.75,s)); }
void glowLight(vec3 wp,vec3 n,vec3 v,vec3 dif,vec3 f0,float rough,inout vec3 oD,inout vec3 oS){ float a2=max(rough*rough,.012); a2*=a2; float nv=max(dot(n,v),.03);
  for(int i=0;i<4;i++){ if(float(i)>=uGlowN) break; vec3 l=uGlowP[i].xyz-wp; float r=uGlowP[i].w,d2=dot(l,l); if(d2>r*r) continue; float d=sqrt(d2); l/=max(d,1e-3); float nl=dot(n,l); float w=1.-d2*d2/(r*r*r*r); w=w*w/(d2+.35); w*=bodyShade(wp,uGlowP[i].xyz); vec3 c=uGlowC[i]*w; oD+=c*dif*saturate((nl+.18)/1.18)*.3183; if(nl<=0.) continue;
    vec3 h=normalize(l+v); float nh=max(dot(n,h),0.),q=nh*nh*(a2-1.)+1.; float D=a2/(3.1416*q*q),k=sqrt(a2)*.5; float V=.25/((nl*(1.-k)+k)*(nv*(1.-k)+k)); vec3 F=f0+(1.-f0)*pow(1.-max(dot(h,v),0.),5.); oS+=c*nl*F*min(D*V,24.); } }
`;
interface Glow { p: THREE.Vector3; c: THREE.Vector3; r: number; k: number; to: number }
const C = new THREE.Color();
/** Small movable lights outdoors: the player's lantern, an opened chest, a filament. The four nearest to the camera burn. */
export class Glows {
  private all = new Map<string, Glow>();
  /** strength about 1 = a hand lantern, 4 = a bright lamp; range in metres. Lights fade in and out by themselves. */
  set(id: string, p: THREE.Vector3, color: number, strength = 1, range = 9) { let q = this.all.get(id); if (!q) this.all.set(id, (q = { p: new THREE.Vector3(), c: new THREE.Vector3(), r: range, k: 0, to: 1 })); C.set(color); q.p.copy(p); q.c.set(C.r, C.g, C.b).multiplyScalar(strength * 3); q.r = range; q.to = 1; }
  off(id: string) { const q = this.all.get(id); if (q) q.to = 0; }
  update(dt: number, cam: THREE.Vector3) {
    const a: [number, Glow][] = []; for (const [id, q] of this.all) { q.k += (q.to - q.k) * (1 - Math.exp(-dt * 6)); if (q.to === 0 && q.k < 0.01) { this.all.delete(id); continue; } const d = q.p.distanceTo(cam); if (d < 90 + q.r) a.push([d - q.r, q]); }
    a.sort((x, y) => x[0] - y[0]); const n = Math.min(4, a.length); G.uGlowN.value = n; for (let i = 0; i < n; i++) { const q = a[i][1]; G.uGlowP.value[i].set(q.p.x, q.p.y, q.p.z, q.r); G.uGlowC.value[i].copy(q.c).multiplyScalar(q.k); }
  }
}
