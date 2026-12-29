import * as THREE from 'three';
import { G, L_MAIN, L_MIRROR, L_TRANS, WORLD_GLSL, YB } from '../render/globals';
import { blit, fsMat, rt } from '../render/fullscreen';
import { CLOUDSH_GLSL, FOG_GLSL, NOISE_GLSL, RAIN_GLSL, SHADOW_GLSL, WAVE_GLSL } from '../render/glsl';
import { OVER_GLSL } from '../render/overhead';
import { GLOW_GLSL } from '../render/glows';
import type { Heightfield } from './heightfield';

/** 3007 surveyed ponds, streams and canals. The planar mirror follows whichever body is most prominent on screen; the rest reflect the sky dome. */
export class Water {
  mesh: THREE.Mesh; mat: THREE.ShaderMaterial; mirror: THREE.WebGLRenderTarget; cam = new THREE.PerspectiveCamera(); private normals: THREE.WebGLRenderTarget;
  private cells: { b: THREE.Box3; y: number; n: number }[] = []; plane = { value: 0 }; on = { value: 0 }; private fr = new THREE.Frustum(); private pm = new THREE.Matrix4(); scale = 0.5; ripples = Array.from({ length: 24 }, () => new THREE.Vector4(0, 0, -100, 0)); private rip = 0;
  constructor(r: THREE.WebGLRenderer, private hf: Heightfield, data: Uint8Array) {
    this.normals = rt(512, 512, { type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.normals.texture.wrapS = this.normals.texture.wrapT = THREE.RepeatWrapping; this.normals.texture.anisotropy = 8;
    blit(r, fsMat(`${NOISE_GLSL} void main(){ vec2 g=vec2(0.); float h=0.; for(int i=0;i<40;i++){ float f=float(i); vec2 r=h22(vec2(f,3.)); float k=1.+floor(pow(f/40.,1.6)*22.); float a=r.x*6.2831853; vec2 d=floor(vec2(cos(a),sin(a))*k+.5); float amp=.9/(length(d)+1.2); float ph=dot(d,vUv)*6.2831853+r.y*6.28; float s=sin(ph); float e=exp(s-1.); h+=amp*e; g+=amp*e*cos(ph)*d; } o=vec4(g*.05,h*.1,1.); }`, {}), this.normals); r.setRenderTarget(null);
    this.mirror = rt(16, 16, { depthBuffer: true });
    const [nv, ni] = new Uint32Array(data.buffer, 0, 2); const pos = new Float32Array(data.buffer.slice(8, 8 + nv * 12)); for (let i = 1; i < pos.length; i += 3) pos[i] -= YB; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(data.buffer.slice(8 + nv * 12, 8 + nv * 12 + ni * 4)), 1));
    for (const c of hf.cells) this.cells.push({ y: c.y, n: c.n, b: new THREE.Box3(new THREE.Vector3(c.x - 16, c.y - 0.1, c.z - 16), new THREE.Vector3(c.x + 16, c.y + 0.1, c.z + 16)) });
    this.mat = new THREE.ShaderMaterial({
      name: 'water', toneMapped: false, transparent: true, depthWrite: true, side: THREE.DoubleSide,
      uniforms: { ...G, uN: { value: this.normals.texture }, uMirror: { value: this.mirror.texture }, uMirrorM: { value: new THREE.Matrix4() }, uScene: { value: null }, uDepth: { value: null }, uRes: { value: new THREE.Vector2() }, uNF: { value: new THREE.Vector2() }, uRip: { value: this.ripples }, uPlane: this.plane, uMirOn: this.on, uLightCol: { value: new THREE.Color() }, uAmbient: { value: new THREE.Color() } } as any,
      vertexShader: 'varying vec3 vW; varying vec4 vM; uniform mat4 uMirrorM; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vM=uMirrorM*w; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */ `
      precision highp sampler2DShadow; varying vec3 vW; varying vec4 vM; uniform vec3 uPlayer; uniform sampler2D uN,uMirror,uScene,uDepth,uHeightMap,uLampMap; uniform vec2 uRes,uNF; uniform float uTime,uNight,uLampI,uRain,uFlash; uniform vec3 uSunDir,uSunCol,uLightCol,uAmbient; uniform vec4 uRip[24],uWind; uniform float uPlane,uMirOn; uniform mat4 projectionMatrix;
      #ifndef saturate
      #define saturate(a) clamp(a,0.,1.)
      #endif
      ${WORLD_GLSL}${NOISE_GLSL}${SHADOW_GLSL}${CLOUDSH_GLSL}${FOG_GLSL}${RAIN_GLSL}${WAVE_GLSL}${OVER_GLSL}${GLOW_GLSL}
      float lin(float d){ return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }
      // the same patch of waves never lies beside itself: every spot blends two differently shifted copies
      vec3 wv(vec2 p,vec2 dx,vec2 dy){ float k=vn2(p*.37)*8.; float i=floor(k),f=fract(k); vec2 a=sin(vec2(3.,7.)*i)*1.7,b=sin(vec2(3.,7.)*(i+1.))*1.7; return mix(textureGrad(uN,p+a,dx,dy).xyz,textureGrad(uN,p+b,dx,dy).xyz,smoothstep(.25,.75,f)); }
      vec2 lay(vec2 p,mat2 R,float s,vec2 dr,vec2 dx,vec2 dy){ vec3 q=wv(R*(p-dr)*s,R*dx*s,R*dy*s); return transpose(R)*q.xy; }
      void main(){ vec3 V=cameraPosition-vW; float dist=length(V); V/=dist; float gh=texture(uHeightMap,hUV(vW.xz)).r; float dep=max(vW.y-gh,0.);
        vec2 p=vW.xz,dx=dFdx(p),dy=dFdy(p); float t=uTime; vec2 wd=uWind.xy; mat2 R=mat2(wd.x,-wd.y,wd.y,wd.x); // x runs with the wind
        vec4 ov=ovA(ovUV(p)); float open=mix(1.,ov.x,ovIn(ovUV(p))); float fetch=smoothstep(.0,.9,dep)*mix(.35,1.,smoothstep(.35,.9,open)); float W=clamp(uWind.z,0.,3.); float paw=fbm2(p*.021-wd*t*.10*W); float gust=smoothstep(.42,.70,paw); // darker patches where the wind touches the water
        float A=(.10+.46*W)*mix(.55,1.25,gust)*mix(.4,1.,fetch); mat2 R2=mat2(.86,.51,-.51,.86)*R,R3=mat2(.64,-.77,.77,.64)*R;
        vec2 g=lay(p,R,.047,wd*t*.62,dx,dy)*1.15*smoothstep(.6,2.4,W)+lay(p,R2,.113,wd*t*.36,dx,dy)*.80+lay(p,R3,.290,wd*t*.24,dx,dy)*.50+lay(p,R,.83,wd*t*.16+vec2(.02*t),dx,dy)*.26*smoothstep(40.,8.,dist); g*=A;
        float fpx=max(length(dx),length(dy)); float lost=A*A*.020*smoothstep(.1,3.,fpx)+uRain*.004;                       // waves too small to see still blur the mirror
        for(int i=0;i<24;i++){ float age=t-uRip[i].z; if(age<0.||age>3.6) continue; vec2 q=p-uRip[i].xy; float r=length(q); if(r>5.5) continue; float x=r-age*1.35; g+=q/max(r,.05)*sin(x*(9.-age))*exp(-x*x*(6.-age))*exp(-age*1.3)*uRip[i].w; }
        if(uRain>.01){ g+=rainRings(p,t,uRain*.95)*.55*(1.-smoothstep(14.,38.,dist)); g+=(vec2(vn2(p*9.+t*7.),vn2(p*9.+31.-t*7.))-.5)*.10*uRain*(1.-smoothstep(30.,90.,dist)); }
        vec3 N=normalize(vec3(-g.x,1.,-g.y)); vec3 Ng=normalize(mix(N,vec3(0.,1.,0.),.40)); float under=V.y<0.?-1.:1.; N*=under; Ng*=under;
        vec2 suvS=gl_FragCoord.xy/uRes; float z0=lin(gl_FragCoord.z); vec2 off=N.xz*vec2(1.,-1.)*.16*min(1.,dep*.7)/(1.+z0*.06); vec2 ru=clamp(suvS+off,.001,.999); float zd=lin(texture(uDepth,ru).r); if(zd<z0-.05){ ru=suvS; zd=lin(texture(uDepth,ru).r);} float path=max(zd-z0,0.)*dist/z0; path=min(path,60.);
        // Brabant water: tea-coloured in the streams, greener where it stands and is deep
        float kind=smoothstep(.35,.65,fbm2(p*.0021+5.)); vec3 absb=mix(vec3(.75,1.05,2.0),vec3(1.25,.72,1.05),kind)*mix(1.25,.85,smoothstep(.5,3.,dep)); vec3 bed=texture(uScene,ru).rgb; float sh=sunShadow(vW,vec3(0.,1.,0.))*cloudShadow(vW,uSunDir);
        float caus=texture(uN,(vW.xz-V.xz*path*.6)*.35+t*.03).z; bed*=1.+max(caus-.32,0.)*2.2*exp(-path*.7)*sh*(1.-uNight);
        vec3 zen=textureLod(uSkyLUT,skyUV(vec3(.1,.94,.1)),0.).rgb+uFlash*vec3(.4,.5,.6); vec3 scat=mix(vec3(.034,.027,.012),vec3(.017,.032,.021),kind)*(uLightCol*max(uSunDir.y,.05)*(.30+.70*sh)*.8+zen*2.2*open); vec3 T=exp(-absb*path); vec3 refr=bed*T+scat*(1.-T);
        vec4 l=texture(uLampMap,wUV(vW.xz)); refr+=scat*0.+vec3(.03,.035,.02)*l.rgb*l.rgb*l.rgb*uLampI*waveK(p)*2.*(1.-T);
        // mirror: the planar picture where this body owns it, else what the screen itself shows, else the sky
        vec3 rd=reflect(-V,normalize(mix(N,vec3(0.,under,0.),.35))); rd.y=max(abs(rd.y),.012); vec3 skyr=skyInscatter(normalize(vec3(rd.x,rd.y+sqrt(lost)*.35,rd.z))); float own=smoothstep(.55,.2,abs(vW.y-uPlane))*step(.5,uMirOn); vec3 refl=skyr*(.62+.38*smoothstep(.05,.5,rd.y));
        if(own>.01){ vec2 sl=Ng.xz*vec2(.55,.9)*(.10+.12*smoothstep(0.,30.,dist)); float bl=clamp(sqrt(lost)*.9+length(g)*.02,0.,.07); vec3 m=vec3(0.); float ft=exp(-(uFog.x+uFog.w)*(dist+25.)*1.5); ft*=ft; ft*=ft; float lim=max(dot(skyr,vec3(.2126,.7152,.0722)),.01)*(1.6+mix(1.2,400.,smoothstep(.0,.25,uNight))*ft*ft); /* fog veils a mirrored lamp as it does the lamp itself; by day a glint in a far window stays a glint */ float n0=fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*mod(uFrame,32.),vec2(.06711056,.00583715)))); for(int i=0;i<4;i++){ float f=(float(i)+n0)/4.-.5; vec3 mq=texture(uMirror,clamp(vM.xy/vM.w+sl+vec2(0.,f*2.*bl),.002,.998)).rgb; m+=mq*min(1.,lim/max(max(mq.r,max(mq.g,mq.b)),1e-4)); } refl=mix(refl,m*.25,own); }
        if(own<.99&&under>0.){ vec3 P=(viewMatrix*vec4(vW,1.)).xyz,rv=mat3(viewMatrix)*rd; float st=.12+.03*z0,tt=st,pt=0.; float n1=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); for(int i=0;i<22;i++){ vec3 q=P+rv*(tt-st*.5*n1); if(q.z>-.2) break; vec4 k=projectionMatrix*vec4(q,1.); vec2 uv=k.xy/k.w*.5+.5; if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.) break; float gap=-q.z-lin(texture(uDepth,uv).r); if(gap>0.&&gap<.4+tt*.3){ vec2 e=smoothstep(vec2(0.),vec2(.08),uv)*smoothstep(vec2(1.),vec2(.92),uv); refl=mix(refl,min(texture(uScene,uv).rgb,vec3(30.)),e.x*e.y*(1.-own)); break; } pt=tt; st*=1.25; tt+=st; } }
        float nv=max(dot(N,V),.02); float F=.02+.98*pow(1.-nv,5.)/(1.+14.*sqrt(lost)); if(under<0.) F=.06;
        vec3 H=normalize(V+uSunDir); float nh=max(dot(N,H),0.); float a=.0022+lost*1.6; float D=a/(3.14159*pow(nh*nh*(a-1.)+1.,2.)); float nl=max(dot(N,uSunDir),0.); vec3 spec=uLightCol*min(D*.25,70.)*(.02+.98*pow(1.-max(dot(H,V),0.),5.))*nl*sh;
        vec3 gD=vec3(0.),gS=vec3(0.); if(uGlowN>.5) glowLight(vW,N,V,vec3(.03,.035,.025),vec3(.02),.12,gD,gS); spec+=gS; refr+=gD*(1.-T);
        vec3 col=mix(refr,refl,F)+spec;
        // where little waves run ashore: a thin broken line that breathes, more of it in wind
        float bre=.05*sin(t*.9+vn2(p*.5)*9.)*min(W,1.5); float sl2=dep+.12*(vn2(p*2.6+t*.25)-.5)+bre; float fo=smoothstep(.16,.02,sl2)*smoothstep(.0,.03,dep)*smoothstep(.50,.78,vn2(p*8.+g*4.+t*.15)*.6+vn2(p*21.-t*.3)*.45)*smoothstep(.5,1.8,W)*fetch*2.; col=mix(col,(uLightCol*max(uSunDir.y,.1)*sh*.26+zen)*.6,clamp(fo,0.,1.)*.6);
        float edge=smoothstep(0.,.05,path); vec3 dry=texture(uScene,suvS).rgb; col=mix(dry*.72,col,edge);
        gl_FragColor=vec4(applyAtmos(col,vW,cameraPosition),1.); }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.layers.set(L_TRANS); this.mesh.renderOrder = -10; this.mesh.frustumCulled = false; this.mesh.name = 'water';
  }
  private pw = new THREE.Vector3(1e9, 0, 0);
  /** whoever wades or swims leaves rings; faster means more and higher */
  wake(p: THREE.Vector3, id: { x: number; z: number }) { const d = Math.hypot(p.x - id.x, p.z - id.z); if (d < 0.42) return; id.x = p.x; id.z = p.z; if (d < 4) this.ripple(p.x, p.z, 0.30); }
  update(p: THREE.Vector3) { const y = this.hf.water(p.x, p.z); if (p.y < y - 0.02 && this.hf.at(p.x, p.z) < y - 0.02 && p.y > y - 2.2) this.wake(p, this.pw as any); }
  ripple(x: number, z: number, amp = 0.25) { this.ripples[this.rip++ % 24].set(x, z, G.uTime.value, amp); }
  resize(w: number, h: number) { this.mirror.setSize(Math.floor(w * this.scale), Math.floor(h * this.scale)); }
  /** picks the mirror plane; false when no water is on screen */
  /** houses between the eye and the water: no mirror pass needed */
  private hidden(P: THREE.Vector3, c: { b: THREE.Box3; y: number }) { const x = (c.b.min.x + c.b.max.x) / 2, z = (c.b.min.z + c.b.max.z) / 2, d = Math.hypot(x - P.x, z - P.z); if (d < 40) return false; const n = Math.ceil(d / 5); for (let i = 2; i < n - 2; i++) { const t = i / n; if (P.y + (c.y - P.y) * t < c.y + 6 && this.hf.id(P.x + (x - P.x) * t, P.z + (z - P.z) * t) === 19) return true; } return false; }
  private pick(cam: THREE.PerspectiveCamera) { this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.pm); let best = 0; const P = cam.position; const w = new Map<number, number>(); for (const c of this.cells) { const d = c.b.distanceToPoint(P); if (d > 420 || c.y > P.y - 0.1 || !this.fr.intersectsBox(c.b) || this.hidden(P, c)) continue; const k = Math.round(c.y * 5); const s = (w.get(k) || 0) + (c.n * (P.y - c.y + 1)) / Math.pow(d + 12, 2.2) * (Math.abs(c.y - this.plane.value) < 0.15 ? 1.4 : 1); w.set(k, s); if (s > best) { best = s; this.next = c.y; } } this.score = best; return best > this.least; }
  private next = 0; private turn = 0; /** mirror pass every n-th frame, and the smallest share of the picture that earns one */ every = 1; least = 0.0015; score = 0;
  render(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, before: () => void, after: () => void) {
    if (!this.pick(cam)) { this.on.value = 0; return false; } if (this.on.value && this.turn++ % this.every && Math.abs(this.next - this.plane.value) < 0.01) return true; this.on.value = 1; this.plane.value = this.next; const Y = this.next;
    const v = this.cam; const P = cam.position, d = new THREE.Vector3(); cam.getWorldDirection(d); v.fov = cam.fov; v.aspect = cam.aspect; v.near = cam.near; v.far = 1800;
    v.position.set(P.x, 2 * Y - P.y, P.z); const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); v.up.set(-up.x, up.y, -up.z).multiplyScalar(1); v.up.set(up.x, -up.y, up.z).negate(); v.lookAt(P.x + d.x, 2 * Y - (P.y + d.y), P.z + d.z);
    v.updateProjectionMatrix(); v.updateMatrixWorld(true); v.matrixWorldInverse.copy(v.matrixWorld).invert();
    const m = this.mat.uniforms.uMirrorM.value as THREE.Matrix4; m.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    // oblique near plane so nothing below the surface leaks into the reflection
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.03 - Y).applyMatrix4(v.matrixWorldInverse); const c = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const e = v.projectionMatrix.elements;
    const q = new THREE.Vector4((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c.multiplyScalar(2 / c.dot(q)); e[2] = c.x; e[6] = c.y; e[10] = c.z + 1; e[14] = c.w; v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
    v.layers.set(L_MAIN); v.layers.enable(L_MIRROR); before(); r.setRenderTarget(this.mirror); r.clear(); r.render(scene, v); after(); r.setRenderTarget(null); return true;
  }
}
