import * as THREE from 'three';
import { G, L_SHADOW } from './globals';
import { blit, fsMat, rt } from './fullscreen';
import type { Shadows } from './shadows';

/**
 * What stands above every spot around the player, seen from straight up: 512 m in steps of one metre.
 * From it follow, for every surface: how much sky it sees and from which side (narrow streets are darker than squares),
 * how much sunlit ground lies in front of it (light bounced back up), and whether rain can reach it (roofs, bridges, shelters).
 */
export const OV_SIZE = 512, OV_EXT = 512;
export class Overhead {
  private cam = new THREE.OrthographicCamera(-OV_EXT / 2, OV_EXT / 2, OV_EXT / 2, -OV_EXT / 2, 0, 400); private depth: THREE.WebGLRenderTarget; private out: THREE.WebGLRenderTarget; private tmp: THREE.WebGLRenderTarget; private m1; private m2; private age = 1e9; private at = new THREE.Vector2(1e9, 1e9); private sun = new THREE.Vector3(); private fallback = new THREE.MeshDepthMaterial();
  on = true; force = 0;
  constructor(private r: THREE.WebGLRenderer) {
    this.depth = new THREE.WebGLRenderTarget(OV_SIZE, OV_SIZE, { format: THREE.RedFormat, type: THREE.UnsignedByteType, generateMipmaps: false }); const d = new THREE.DepthTexture(OV_SIZE, OV_SIZE, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; this.depth.depthTexture = d;
    this.tmp = rt(OV_SIZE * 2, OV_SIZE); this.out = rt(OV_SIZE * 2, OV_SIZE); G.uOverTex.value = this.out.texture; this.cam.layers.set(L_SHADOW);
    // left half: sky seen (0..1), direction it comes from (x, z), mean height of what surrounds the spot. right half: sunlit ground, cover, height of the topmost surface, height of the ground under cover
    this.m1 = fsMat(/* glsl */ `uniform sampler2D uD; uniform vec2 uY; uniform vec3 uSun; const float N=${OV_SIZE}.;
      float H(vec2 q){ return uY.x-texture(uD,clamp(q,.001,.999)).r*uY.y; } float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      void main(){ bool R=vUv.x>.5; vec2 uv=vec2(fract(vUv.x*2.),vUv.y); float y0=H(uv); float px=${(OV_EXT / OV_SIZE).toFixed(3)}; float j=h12(floor(uv*N));
        if(!R){ float vis=0.,hs=0.,hw=0.; vec2 b=vec2(0.); for(int i=0;i<12;i++){ float a=(float(i)+j)*.5235988; vec2 d=vec2(cos(a),sin(a)); float t=0.,m=y0; for(int k=1;k<=11;k++){ float s=1.2*pow(1.44,float(k)); float h=H(uv+vec2(d.x,-d.y)*s/${OV_EXT}.); t=max(t,(h-y0-1.)/s); if(k<7){ hs+=max(h-y0,0.); hw+=1.; } } float v=1./(1.+t*t); vis+=v; b+=d*v; } o=vec4(vis/12.,b/12.,hs/hw*2.2); }
        else { vec2 sd=normalize(uSun.xz+1e-5); float tn=uSun.y/max(length(uSun.xz),1e-3); float lit=1.; for(int k=1;k<=22;k++){ float s=(float(k)+j)*(1.2+float(k)*.22); float h=H(uv+vec2(sd.x,-sd.y)*s/${OV_EXT}.); lit*=1.-smoothstep(-.4,.4,h-(y0+.5+tn*s)); } float lo=y0; for(int i=0;i<8;i++){ float a=float(i)*.7853982; for(int k=1;k<=4;k++) lo=min(lo,H(uv+vec2(cos(a),sin(a))*float(k*k)*1.1/${OV_EXT}.)); } o=vec4(lit*step(y0-lo,2.8),smoothstep(1.8,3.2,y0-lo),y0,lo); } }`, { uD: { value: d }, uY: { value: new THREE.Vector2() }, uSun: { value: this.sun } });
    // sunlit ground is gathered over a wide area (light reaches a wall from the whole street), the rest only loses its noise
    this.m2 = fsMat(/* glsl */ `uniform sampler2D uT; void main(){ bool R=vUv.x>.5; vec2 e=vec2(.5/${OV_SIZE}.,1./${OV_SIZE}.); vec2 lo=vec2(R?.5:0.,0.)+e,hi=vec2(R?1.:.5,1.)-e; vec4 c=texture(uT,vUv); if(!R){ vec4 s=vec4(0.); float w=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ float k=(x==0?2.:1.)*(y==0?2.:1.); s+=texture(uT,clamp(vUv+vec2(x,y)*e*1.5,lo,hi))*k; w+=k; } o=s/w; } else { float s=c.r,cv=c.g,w=1.,w2=1.; for(int i=1;i<40;i++){ float f=float(i); float a=f*2.3999632,r=sqrt(f/40.); vec4 q=texture(uT,clamp(vUv+vec2(cos(a),sin(a))*r*e*13.,lo,hi)); float k=1.-r*.75; s+=q.r*k; w+=k; if(r<.45){ cv+=q.g; w2+=1.; } } o=vec4(s/w,cv/w2,c.b,c.a); } }`, { uT: { value: null } });
  }
  /** redrawn when the player has walked on, the sun has moved, or new houses have streamed in; otherwise it costs nothing */
  update(scene: THREE.Scene, view: THREE.Vector3, sun: THREE.Vector3, casters: Shadows['casters'], dt: number) {
    if (!this.on) { G.uOver.value.w = 0; return; } this.age += dt; const far = Math.hypot(view.x - this.at.x, view.z - this.at.y);
    if (!(this.force > 0 || far > 40 || (this.age > 4 && (far > 6 || this.age > 14)) || sun.distanceToSquared(this.sun) > 0.002)) return; if (this.force > 0) this.force--;
    this.age = 0; const x = Math.round(view.x / 8) * 8, z = Math.round(view.z / 8) * 8; this.at.set(view.x, view.z); this.sun.copy(sun); const R = this.r, c = this.cam, top = Math.max(view.y + 60, 150);
    c.position.set(x, top, z); c.up.set(0, 0, -1); c.lookAt(x, 0, z); c.updateMatrixWorld(true); this.m1.uniforms.uY.value.set(top, 400);
    const sw: [THREE.Mesh, THREE.Material, boolean][] = []; for (const m of casters) { if (!m.visible) continue; const mc = (m as any).maxCascade; sw.push([m, m.material as THREE.Material, m.visible]); m.material = (m as any).customShadow || (m.material as any).depthMat || this.fallback; if (mc !== undefined && mc < 3) m.visible = false; }
    const bg = scene.background, env = scene.environment; scene.background = null; scene.environment = null; const ac = R.autoClear; R.autoClear = false; R.setRenderTarget(this.depth); R.clear(true, true, false); R.render(scene, c); R.autoClear = ac; scene.background = bg; scene.environment = env; for (const [m, mat, v] of sw) { m.material = mat; m.visible = v; }
    blit(R, this.m1, this.tmp); this.m2.uniforms.uT.value = this.tmp.texture; blit(R, this.m2, this.out); R.setRenderTarget(null); G.uOver.value.set(x, z, 1 / OV_EXT, 1);
  }
}
/** `overhead(p)`: xy = position in the map or outside 0..1; the helpers fade to "open sky" at its rim */
export const OVER_GLSL = /* glsl */ `
uniform sampler2D uOverTex; uniform vec4 uOver;
vec2 ovUV(vec2 xz){ vec2 d=(xz-uOver.xy)*uOver.z; return vec2(d.x+.5,.5-d.y); }
float ovIn(vec2 q){ vec2 a=abs(q-.5)*2.; return smoothstep(1.,.86,max(a.x,a.y))*uOver.w; }
vec4 ovA(vec2 q){ return textureLod(uOverTex,vec2(clamp(q.x,.001,.999)*.5,q.y),0.); }
vec4 ovB(vec2 q){ return textureLod(uOverTex,vec2(.5+clamp(q.x,.001,.999)*.5,q.y),0.); }
/** x sky seen by a surface at wp facing n, y sunlit ground before it, z 1 = roofed over */
vec3 skySeen(vec3 wp,vec3 n){ vec2 q=ovUV(wp.xz+n.xz*1.9); float k=ovIn(q); if(k<=0.) return vec3(1.,.8,0.); vec4 a=ovA(q),b=ovB(q);
  float cov=smoothstep(1.2,2.4,b.z-wp.y)*b.y; float side=length(n.xz); float vis=clamp(a.x+1.57*dot(a.yz,n.xz)*step(.2,side),0.,1.); float up=max(wp.y-b.z,0.); vis=mix(vis,1.,smoothstep(0.,1.,up/max(a.w,3.))*.92);
  float under=.10+.55*(1.-b.y)+.10*side; vis=mix(vis,under,cov); float lit=b.x*exp(-max(wp.y-b.w,0.)*.055); return mix(vec3(1.,.8,0.),vec3(vis,lit,cov),k); }
`;
