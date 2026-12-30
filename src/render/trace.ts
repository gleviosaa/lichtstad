import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BVHShaderGLSL, FloatVertexAttributeTexture, MeshBVH, MeshBVHUniformStruct, SAH } from 'three-mesh-bvh';
import type { Game } from '../game/game';
import { fsMat } from './fullscreen';
import { CLOUDSH_GLSL, FOG_GLSL, NOISE_GLSL } from './glsl';
import { G, WORLD_GLSL } from './globals';
import { WALL_GLSL } from '../world/facade';

/** metres around the camera whose houses and cars the rays can meet */
const REACH = 110;
/** pictures gathered into one while the player looks, and for a photo that is saved */
export const LOOK = 240, SAVE = 64;

const RAYS = /* glsl */ `${BVHShaderGLSL.common_functions}${BVHShaderGLSL.bvh_struct_definitions}${BVHShaderGLSL.bvh_ray_functions}
      uniform BVH bvh; uniform sampler2D uCol4; uniform float uDay;
      // the cars of the rays are simpler than the cars on the screen: a ray that starts on one must not meet it again (skip = metres in which cars are ignored)
      bool first(vec3 p,vec3 d,float skip,out vec3 n,out float t,out vec4 c){ float gone=0.; for(int i=0;i<4;i++){ uvec4 f; vec3 b; float s; if(!bvhIntersectFirstHit(bvh,p+d*gone,d,f,n,b,s,t)) return false; c=texelFetch1D(uCol4,f.x); t+=gone; if(c.a<.5||c.a>1.5||t>skip) return true; gone=t+.04; } return false; }
      float sees(vec3 p,vec3 d){ vec3 n; vec4 c; float t; return uDay>.5&&first(p,d,1e5,n,t,c)?0.:1.; }
`;

/**
 * Photo mode only: rays through the houses, fences and cars nearby, worked out in an ordinary shader (no ray tracing hardware
 * is used or needed). For every point on the screen one ray goes to the sun, one in a random direction and one along the
 * reflection; the world stands still, so the average over many pictures turns into soft shadows, light thrown back by walls
 * and pavement, and reflections of what is not on the screen. Trees, people and small things keep their mapped shadows.
 */
export class Tracer {
  /** on while the player asked for it */ on = false;
  /** pictures gathered since the camera last moved */ n = 0;
  /** triangles in the scene of the rays, and how long it took to build */ tris = 0; ms = 0;
  mat: THREE.ShaderMaterial | null = null;
  private bvh = new MeshBVHUniformStruct(); private col = new FloatVertexAttributeTexture(); private geo: THREE.BufferGeometry | null = null;
  private hidden: [any, number | undefined][] = []; private last = new THREE.Matrix4(); private lastLight = new THREE.Vector4(); private at = new THREE.Vector3();

  /** the haze of the pipeline, with houses between it and the sun */ air: THREE.ShaderMaterial | null = null;
  constructor(private uniforms: Record<string, any>, private haze: THREE.ShaderMaterial) {}

  start(g: Game) {
    const t0 = performance.now(); this.stop(g); this.day = this.sunny(g); const parts: THREE.BufferGeometry[] = [], c = g.cam.position; this.at.copy(c);
    const near = (b: THREE.Box3) => Math.hypot(Math.max(b.min.x - c.x, 0, c.x - b.max.x), Math.max(b.min.z - c.z, 0, c.z - b.max.z)) < REACH;
    const meshes = new Map<string, any>(); for (const [k, m] of g.city.solids()) meshes.set(k, m);
    for (const ch of g.ph.chunks) {
      const tag = ch.tag ?? ''; if (!/^[bod]-?\d/.test(tag) || !near(ch.box)) continue;
      const src = ch.bvh.geometry, p = src.attributes.position as THREE.BufferAttribute, n = p.count, col = new Float32Array(n * 4), from = meshes.get(tag)?.geometry.attributes.aC, code = meshes.get(tag)?.geometry.attributes.aK, match = from?.array && from.count >= n;
      for (let i = 0; i < n; i++) { const r = match ? from.getX(i) : 0.42, v = match ? from.getY(i) : 0.40, b = match ? from.getZ(i) : 0.37; const s = match ? Math.round(code.getX(i)) & 0xffff : 1; /* a wall: its three numbers, and 2 + its style; an awning: its colour; roofs and the rest: tile and concrete */ if ((s & 255) === 0) col.set([r, v, b, 2 + ((s >> 8) & 15)], i * 4); else if ((s & 255) === 8) col.set([r * r, v * v, b * b, 0], i * 4); else col.set([0.17, 0.145, 0.13, tag[0] === 'b' ? 0 : 1], i * 4); }
      const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.array as Float32Array), 3)); o.setAttribute('color', new THREE.BufferAttribute(col, 4)); o.setIndex(new THREE.BufferAttribute(new Uint32Array(src.index!.array), 1)); parts.push(o);
      // what the rays know must not throw a mapped shadow as well
      const m = meshes.get(tag); if (m && this.day) { this.hidden.push([m, m.maxCascade]); m.maxCascade = -1; }
    }
    const M = new THREE.Matrix4(), C = new THREE.Color();
    for (const [im, geo] of g.traffic.solids()) for (let i = 0; i < im.count; i++) {
      im.getMatrixAt(i, M); if (Math.hypot(M.elements[12] - c.x, M.elements[14] - c.z) > REACH) continue; im.getColorAt(i, C);
      const p = (geo.attributes.position as THREE.BufferAttribute).clone().applyMatrix4(M), col = new Float32Array(p.count * 4); for (let k = 0; k < p.count; k++) col.set([C.r * C.r, C.g * C.g, C.b * C.b, 1], k * 4);
      const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p.array), 3)); o.setAttribute('color', new THREE.BufferAttribute(col, 4)); o.setIndex(geo.index ? new THREE.BufferAttribute(new Uint32Array(geo.index.array), 1) : new THREE.BufferAttribute(Uint32Array.from({ length: p.count }, (_, k) => k), 1)); parts.push(o);
    }
    if (!parts.length) return false;
    this.geo = mergeGeometries(parts); const b = new MeshBVH(this.geo, { strategy: SAH, maxLeafSize: 4 } as any); this.bvh.updateFrom(b); this.col.updateFrom(this.geo.attributes.color as THREE.BufferAttribute); this.tris = this.geo.index!.count / 3;
    this.mat ??= this.build(); this.air ??= this.fog(); for (const m of [this.mat, this.air]) { m.uniforms.bvh.value = this.bvh; m.uniforms.uCol4.value = this.col; } this.mat.uniforms.uDay.value = this.air.uniforms.uDay.value = this.day ? 1 : 0; this.on = true; this.n = 0; g.pipe.shadows.force = 8; this.ms = performance.now() - t0; return true;
  }
  stop(g: Game) { this.on = false; for (const [m, v] of this.hidden) m.maxCascade = v; this.hidden.length = 0; this.geo?.dispose(); this.geo = null; this.n = 0; g.pipe.shadows.force = 8; }
  /** a new view or a new hour starts from nothing; true while there is something left to gather */
  next(cam: THREE.PerspectiveCamera, vp: THREE.Matrix4, sun: THREE.Vector3, max: number) {
    let d = 0; for (let i = 0; i < 16; i++) d = Math.max(d, Math.abs(vp.elements[i] - this.last.elements[i]) / (1 + Math.abs(vp.elements[i]))); d = Math.max(d, Math.abs(sun.x - this.lastLight.x), Math.abs(sun.y - this.lastLight.y), Math.abs(sun.z - this.lastLight.z)); void cam;
    if (d > 1e-6) { this.n = 0; this.last.copy(vp); this.lastLight.set(sun.x, sun.y, sun.z, 0); } if (this.n < max) this.n++; return this.n < max;
  }
  /** photo mode calls this every frame: another set of houses once the camera has flown off, and no sun rays at dusk or night */
  follow(g: Game) { if (this.on && (Math.hypot(g.cam.position.x - this.at.x, g.cam.position.z - this.at.z) > 45 || this.day !== this.sunny(g))) this.start(g); }
  private day = true; private sunny(g: Game) { const l = g.atmo.light; return (l.color.g * l.intensity > 0.35) && g.atmo.sun.y > 0.16; /* a sun near the horizon keeps the mapped shadows: its light and the sky's are too alike to be told apart afterwards */ }

  private fog() {
    const m = this.haze.clone(); m.uniforms = { ...this.haze.uniforms, bvh: { value: this.bvh }, uCol4: { value: this.col }, uDay: { value: 1 } };
    m.fragmentShader = m.fragmentShader.replace('precision highp sampler2DShadow;', `precision highp sampler2DShadow; precision highp isampler2D; precision highp usampler2D;${RAYS}`).replace('ph*tap(p)', 'ph*tap(p)*sees(p,uSunDir)'); return m;
  }
  private build() {
    return fsMat(/* glsl */ `precision highp isampler2D; precision highp usampler2D; precision highp sampler2DShadow;
      ${RAYS}
      uniform sampler2D uCol,uDepth,uAO,uHeightMap,uAerial,uLampMap; uniform vec2 uPx; uniform mat4 uInvP,uP,uV; uniform vec3 uCam,uSunCol,uSunDir; uniform float uFrame,uSeed,uOnly,uNight,uLampI; uniform vec2 uNF;
      ${WORLD_GLSL}${NOISE_GLSL}${CLOUDSH_GLSL}${FOG_GLSL}
      float lin(float d){ return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }
      vec3 posAt(vec2 uv){ vec4 q=uInvP*vec4(uv*2.-1.,texture(uDepth,uv).r*2.-1.,1.); return q.xyz/q.w; }
      ${WALL_GLSL}
      uint rs; float rnd(){ rs=rs*747796405u+2891336453u; uint w=((rs>>((rs>>28u)+4u))^rs)*277803737u; w=(w>>22u)^w; return float(w)*2.3283064e-10; }
      vec3 around(vec3 n){ float a=6.2831853*rnd(),z=rnd()*2.-1.,r=sqrt(max(1.-z*z,0.)); return normalize(n+vec3(r*cos(a),r*sin(a),z)*.999); }
      bool meet(vec3 p,vec3 d,float skip,out vec3 n,out float t,out vec4 c){ bool h=first(p,d,skip,n,t,c); if(h){ if(c.a>1.5){ int L; vec3 w; wallMat(int(c.a-1.5),c.rgb,L,w); c=vec4(mix(w*.8,vec3(.09),.25),0.); } if(dot(n,d)>0.) n=-n; } else { t=1e6; n=-d; c=vec4(0.); }
        if(d.y<-.002){ float gy=texture(uHeightMap,hUV(p.xz)).r,tg=(gy-p.y)/d.y; if(tg>0.&&tg<t){ vec2 q=p.xz+d.xz*tg; gy=texture(uHeightMap,hUV(q)).r; tg=(gy-p.y)/d.y; if(tg>0.&&tg<t&&tg<400.){ t=tg; n=vec3(0.,1.,0.); vec3 a=texture(uAerial,wUV(p.xz+d.xz*tg)).rgb; c=vec4(a*a*.55,0.); h=true; } } }
        return h; }
      vec3 lamps(vec3 p,vec3 n){ vec4 l=texture(uLampMap,wUV(p.xz)); float h=p.y-texture(uHeightMap,hUV(p.xz)).r; return l.rgb*l.rgb*l.rgb*uLampI*exp(-pow(max(h-2.,0.)*.24,2.))*(.35+.65*max(n.y,.35)); }
      // the colour of a point a ray has met: from the screen when it is there, otherwise plain colour in sun, sky and lamplight
      vec3 seen(vec3 p,vec3 d){ vec3 n; float t; vec4 c; if(!meet(p,d,3.,n,t,c)) return skyInscatter(d); vec3 q=p+d*t; vec4 e=uP*(uV*vec4(q,1.)); if(e.w>.1){ vec2 u=e.xy/e.w*.5+.5; if(u.x>.01&&u.y>.01&&u.x<.99&&u.y<.99&&abs(lin(texture(uDepth,u).r)-e.w)<.05+.012*e.w) return min(texture(uCol,u).rgb,vec3(12.)); }
        vec3 L=uSunCol*max(dot(n,uSunDir),0.); if(L.g>.001) L*=sees(q+n*.02,uSunDir); L+=skyInscatter(normalize(n+vec3(0.,.6,0.)))*(.55+.25*n.y); L+=lamps(q,n); vec3 r=c.rgb*L; if(c.a>.5) r+=skyInscatter(reflect(d,n))*.07; return r*exp(-t*uFog.x*.7); }
      void main(){ vec4 c4=texture(uCol,vUv); float d=texture(uDepth,vUv).r; gl_FragDepth=d; vec3 c=c4.rgb; if(d>.99999){ o=vec4(c,1.); return; }
        rs=uint(gl_FragCoord.x)*1973u+uint(gl_FragCoord.y)*9277u+uint(uSeed)*26699u; rnd(); rnd();
        vec3 P=posAt(vUv),l=posAt(vUv-vec2(uPx.x,0.)),r=posAt(vUv+vec2(uPx.x,0.)),b=posAt(vUv-vec2(0.,uPx.y)),t=posAt(vUv+vec2(0.,uPx.y)); vec3 dx=abs(r.z-P.z)<abs(P.z-l.z)?r-P:P-l,dy=abs(t.z-P.z)<abs(P.z-b.z)?t-P:P-b; mat3 iv=transpose(mat3(uV)); vec3 N=normalize(iv*cross(dx,dy)),W=uCam+iv*P,V=normalize(W-uCam); float z=-P.z;
        float code=floor(c4.a+.004),mir=code>31.5?0.:code/31.; float ind=clamp(fract(c4.a)/.98,0.,1.); 
        // the share of sky light is one number; sunlight is yellower and skylight bluer than the two together
        vec3 sky=skyInscatter(normalize(N+vec3(0.,.7,0.)))+uSunCol*.02+vec3(.002); const vec3 LU=vec3(.2126,.7152,.0722); vec3 sunC=(uSunCol+1e-4)/dot(uSunCol+1e-4,LU); bool plain=ind<.004||uDay<.5; /* no word about its light: people far away, signs */ vec3 sk=ind*mix(sunC,sky/dot(sky,LU),mix(.5,1.,smoothstep(.12,.42,uSunDir.y))),su=(1.-ind)*sunC; vec3 amb=c*sk/max(sk+su,vec3(1e-5)),dir=c-amb; if(uDay<.5) { amb=c*ind; dir=c-amb; } float ao=texture(uAO,vUv).a,far=smoothstep(70.,100.,z); vec3 S=W+N*(.012+z*.0012);
        // a window lies on a wall the rays know, a car does not: the lit room behind glass takes no part in sun and shade
        bool pane=false; if(code>31.5){ vec3 n; vec4 k; float th; pane=first(W+N*.25,-N,0.,n,th,k)&&th<.6&&k.a>1.5; }
        float vis=1.; if(uOnly!=1.&&!pane&&!plain&&ind<.97&&z<100.){ float a=6.2831853*rnd(),q=.0062*sqrt(rnd()); vec3 u=normalize(cross(uSunDir,vec3(.3,.1,.9))),w=cross(uSunDir,u); vis=sees(S,normalize(uSunDir+(u*cos(a)+w*sin(a))*q)); }
        vec3 bounce=vec3(0.); float open=1.; if(uOnly!=1.&&!pane&&z<100.){ vec3 h=around(N),n; float th; vec4 hc; bool m=meet(S,h,1e5,n,th,hc); if(m&&th<60.){ open=smoothstep(12.,60.,th); vec3 q=S+h*th; vec4 e=uP*(uV*vec4(q,1.)); vec2 u=e.xy/e.w*.5+.5; vec3 L; if(e.w>.1&&u.x>.01&&u.y>.01&&u.x<.99&&u.y<.99&&abs(lin(texture(uDepth,u).r)-e.w)<.05+.012*e.w) L=min(texture(uCol,u).rgb,vec3(8.)); else { L=uSunCol*max(dot(n,uSunDir),0.); if(L.g>.001) L*=sees(q+n*.02,uSunDir); L=hc.rgb*(L+skyInscatter(normalize(n+vec3(0.,.6,0.)))*(.55+.25*n.y)+lamps(q,n)); } bounce=L; } }
        // light that comes straight from the sky is already in the picture; where the ray met a wall, that wall's light takes its place
        // the sky light in the picture is scaled by what the ray saw against the sky it hid: no guess about paint is needed
        vec3 near=dir*vis+amb*(code>31.5?vec3(ao):ao*(.52+.62*mix(clamp(bounce/sky,0.,uDay>.5?3.:1.3),vec3(1.),open))); if(uOnly>1.5){ o=vec4(uOnly>2.5?bounce:vec3(open),1.); return; } c=mix(near,dir+amb*ao,far);
        if(code>31.5&&dot(N,V)<-.02&&z<100.){ float nv=max(-dot(N,V),0.),F=(.045+.955*pow(1.-nv,5.))*((code-32.)/31.)*1.35; if(F>.01) c=mix(c,min(seen(S,reflect(V,N)),vec3(20.)),clamp(F,0.,.9)*(1.-far)); }
        else if(mir>.03&&z<100.){ float ro=.10*(1.-smoothstep(.45,.9,mir)); vec3 R=reflect(V,normalize(vec3((rnd()-.5)*ro,1.,(rnd()-.5)*ro))); R.y=abs(R.y)+.004; float nv=max(-V.y,.02),F=(.025+.975*pow(1.-nv,5.))*mix(.55,1.,smoothstep(.4,.9,mir)); c=mix(c*(1.-F*mir),c*(1.-F*mir)+min(seen(S,normalize(R)),vec3(20.))*F*min(mir*1.25,1.),1.-far); }
        o=vec4(min(max(c,0.),vec3(500.)),1.); }`,
      { ...G, ...this.uniforms, bvh: { value: this.bvh }, uCol4: { value: this.col }, uSeed: { value: 0 }, uOnly: { value: 0 }, uDay: { value: 1 } }, { params: { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth } });
  }
}
