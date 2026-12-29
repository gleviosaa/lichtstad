import * as THREE from 'three';
import { G } from './globals';
import { blit, fsMat, rt } from './fullscreen';
import { CLOUDSH_GLSL, SKY_UV } from './glsl';

/** Ray-marched cumulus deck with temporal reprojection. You can walk, glide and fly straight through it. */
export class Clouds {
  cur!: THREE.WebGLRenderTarget; hist!: THREE.WebGLRenderTarget; tmp!: THREE.WebGLRenderTarget; mat: THREE.ShaderMaterial; res: THREE.ShaderMaterial; private prev = new THREE.Matrix4(); private first = 3; scale = 0.5; steps = 44; frame = 0;
  constructor() {
    const { uFlash: _f, ...GG } = G; void _f; const u = { ...GG, uDepth: { value: null }, uInv: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uNF: { value: new THREE.Vector2() }, uFrame: { value: 0 }, uLight: { value: new THREE.Color() }, uSteps: { value: 44 }, uFlash: { value: new THREE.Vector4(0, 0, 0, 0) }, uLit: G.uFlash } as any;
    this.mat = fsMat(/* glsl */ `
      uniform sampler2D uDepth,uSkyLUT; uniform sampler3D uNoise3; uniform mat4 uInv; uniform vec3 uCam,uSunDir,uLight; uniform vec2 uNF; uniform float uFrame,uTime,uNight,uSteps,uLit; uniform vec4 uFog; uniform vec4 uFlash;
      ${CLOUDSH_GLSL}${SKY_UV}
      float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      // heaps with flat bases and bulging tops, melting into a closed layer when the weather asks for it
      vec2 cover(vec2 xz,out vec4 w){ w=texture(uWeather,(xz+uCloudOff)/21000.); float heap=smoothstep(1.-uCloud.z-.02,1.-uCloud.z+.30,w.r); return vec2(heap,max(heap,uCloudB.x*(.80+.20*w.g))); }
      float dens(vec3 p,int hi){ float h=(p.y-uCloud.x)/(uCloud.y-uCloud.x); if(h<0.||h>1.) return 0.; vec4 w; vec2 cv=cover(p.xz,w); if(cv.y<.01) return 0.; float heap=cv.x,cov=cv.y,bl=uCloudB.x;
        float top=mix(.20+.80*heap*(.55+.45*w.b),.45+.4*w.g,bl); float prof=smoothstep(0.,mix(.035,.14,max(bl,w.g*.4)),h)*smoothstep(top,top*.25,h); vec3 q=(p+vec3(uCloudOff.x,uTime*1.4,uCloudOff.y))/4300.; q.xz+=h*vec2(.05,.03); vec4 n=texture(uNoise3,q); float wf=n.g*.6+n.b*.27+n.a*.13; float base=clamp((n.r-(1.-wf)*.50)/(1.-(1.-wf)*.50),0.,1.)*1.25; base=mix(base,.55+.45*base,bl); float c2=cov*mix(1.,.80,h); float th=mix(.60,-.04,c2); float d=clamp((base*prof-th)/(.42-th*.2),0.,1.)*smoothstep(0.,.22,cov);
        if(hi>0&&d>0.){ vec4 e=texture(uNoise3,q*6.3+.17+uTime*.0012); float er=smoothstep(.22,.86,e.g*.50+e.b*.32+e.a*.18); er=mix(er*.6,1.-er,clamp(h*7.,0.,1.)); float k=1.-uCloudB.x*.6; d=clamp((d-er*1.05*(1.-d*.72)*k)/(1.-er*.55*k),0.,1.);
          if(hi>1&&d>0.&&d<.7){ vec4 f=texture(uNoise3,q*21.+.41-uTime*.003); d=clamp(d-smoothstep(.2,.85,1.-(f.g*.6+f.b*.4))*.50*(1.-d)*k,0.,1.); } d=mix(d,sqrt(d),.6*k); } return d*uCloud.w; }
      float hg(float m,float g){float k=1.+g*g-2.*g*m;return .0795775*(1.-g*g)/(k*sqrt(k));}
      void main(){ float zd=texture(uDepth,vUv).r; vec4 c=uInv*vec4(vUv*2.-1.,1.,1.); vec3 dir=normalize(c.xyz/c.w-uCam); vec4 c2=uInv*vec4(vUv*2.-1.,zd*2.-1.,1.); float tMax=zd>=.99999?22000.:length(c2.xyz/c2.w-uCam);
        float t0=(uCloud.x-uCam.y)/dir.y,t1=(uCloud.y-uCam.y)/dir.y; if(t0>t1){float s=t0;t0=t1;t1=s;} bool inside=uCam.y>uCloud.x&&uCam.y<uCloud.y; if(abs(dir.y)<1e-4){t0=inside?0.:1e9;t1=inside?1e9:-1.;} t0=max(t0,0.); t1=min(min(t1,tMax),inside?5200.:t0+mix(7500.,4500.,uCloudB.x)); 
        o=vec4(0.,0.,0.,1.); if(t1<=t0||t0>16000.) return;
        float jit=fract(ign(gl_FragCoord.xy)+uFrame*.61803399); float mu=dot(dir,uSunDir); float ph=mix(hg(mu,.55),hg(mu,-.18),.42)+hg(mu,.88)*.10;
        vec3 ambT=textureLod(uSkyLUT,skyUV(vec3(.05,.95,.05)),0.).rgb, ambH=textureLod(uSkyLUT,skyUV(normalize(vec3(dir.x,.12,dir.z))),0.).rgb;
        // wide strides through clear air, short ones inside a cloud: that is where the shape is made
        vec3 S=vec3(0.); float T=1.,zAcc=0.,wAcc=0.; float fine0=44./uSteps; float t=t0+jit*(34.+t0*.011)*fine0; vec4 wm; float NM=uSteps*1.9;
        for(float i=0.;i<NM;i++){ if(t>=t1) break; float fine=(34.+t*.011)*fine0*(inside?.8:1.); vec3 p=uCam+dir*t; if(cover(p.xz,wm).y<.01){ t+=max(fine,150.); continue; }
          float d=dens(p,t<5200.?2:1); float dt=min(fine,t1-t); t+=d>.002?dt:fine*1.7; if(d<=.002) continue;
            float od=0.; float ls=22.; vec3 q=p; for(int j=0;j<5;j++){ q+=uSunDir*ls; od+=dens(q,j<2?1:0)*ls; ls*=1.8; }
            float sig=.024; float h=clamp((p.y-uCloud.x)/(uCloud.y-uCloud.x),0.,1.); float beer=max(exp(-od*sig),exp(-od*sig*.20)*.30); float pw=1.-exp(-d*14.); vec3 lit=uLight*(beer*mix(1.,pw,.65)*ph*8.4+exp(-od*sig*.06)*.030)*(1.-.75*uCloudB.x)*(1.-.55*uNight);
            // the base sees the ground, the top the open sky: grey below, bright above
            vec3 amb=mix(ambH*(.34+.40*uNight),ambT*1.05,smoothstep(0.,.55,h))*mix((.46+.80*h)*(1.-.30*d),1.05+.35*h-.5*d,uCloudB.x)*(1.-.35*uCloudB.y*(1.-uCloudB.x))*(1.-.22*uNight*(1.-uCloudB.x)); amb+=vec3(.030,.021,.013)*uNight*(1.-h)*(1.-uCloudB.x)+uLit*vec3(.8,.9,1.2)*exp(-dot(p.xz-uFlash.xz,p.xz-uFlash.xz)*2.5e-7)*3.; vec3 f=uFlash.xyz-p; amb+=vec3(1.,.42,.10)*uFlash.w*exp(-dot(f,f)*.00025);
            float s=d*mix(.085,.03,uCloudB.x); float tr=exp(-s*dt); vec3 e=(lit+amb)*(1.-tr); S+=T*e; zAcc+=t*T*(1.-tr); wAcc+=T*(1.-tr); T*=tr; if(T<.012) {T=0.;break;} }
        if(wAcc>0.){ float z=zAcc/wAcc; float f=exp(-z*(uFog.w*.55)-max(z-2500.,0.)*.00012); vec3 hz=textureLod(uSkyLUT,skyUV(normalize(vec3(dir.x,max(dir.y,.01),dir.z))),0.).rgb; S=S*f+hz*(1.-T)*(1.-f); }
        o=vec4(S,T); }`, u);
    this.res = fsMat(/* glsl */ `uniform sampler2D uCur,uHist,uDepth; uniform mat4 uInv,uPrev; uniform vec3 uCam; uniform float uBlend; uniform vec2 uPx; uniform vec4 uCloud;
      void main(){ vec4 c=texture(uCur,vUv); vec4 mn=c,mx=c,av=vec4(0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec4 s=texture(uCur,vUv+vec2(x,y)*uPx); mn=min(mn,s); mx=max(mx,s); av+=s; } av/=9.;
        vec4 q=uInv*vec4(vUv*2.-1.,1.,1.); vec3 d=normalize(q.xyz/q.w-uCam); float t=abs(d.y)>1e-3?((uCloud.x+uCloud.y)*.5-uCam.y)/d.y:3000.; if(t<0.) t=900.; t=min(t,6000.); vec4 pp=uPrev*vec4(uCam+d*t,1.); vec2 pu=pp.xy/pp.w*.5+.5; float ok=step(0.,pu.x)*step(pu.x,1.)*step(0.,pu.y)*step(pu.y,1.)*step(0.,pp.w);
        vec4 h=texture(uHist,pu); vec4 e=(mx-mn)*.35+.01; h=clamp(h,mn-e,mx+e); o=mix(mix(c,av,.12),h,uBlend*ok); }`, { uCur: { value: null }, uHist: { value: null }, uDepth: { value: null }, uInv: u.uInv, uPrev: { value: new THREE.Matrix4() }, uCam: u.uCam, uBlend: { value: 0.9 }, uPx: { value: new THREE.Vector2() }, uCloud: G.uCloud });
  }
  resize(w: number, h: number) { const a = Math.floor(w * this.scale), b = Math.floor(h * this.scale); [this.cur, this.hist, this.tmp].forEach((x) => x?.dispose()); this.cur = rt(a, b); this.hist = rt(a, b); this.tmp = rt(a, b); this.first = 3; this.res.uniforms.uPx.value.set(1 / a, 1 / b); }
  render(r: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera, depth: THREE.Texture, light: THREE.Color) {
    const u = this.mat.uniforms; const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); u.uInv.value.copy(vp).invert(); u.uCam.value.copy(cam.position); u.uDepth.value = depth; u.uFrame.value = this.frame++ % 64; u.uLight.value.copy(light); u.uSteps.value = this.steps;
    blit(r, this.mat, this.cur); const q = this.res.uniforms; q.uCur.value = this.cur.texture; q.uHist.value = this.hist.texture; q.uPrev.value.copy(this.prev); q.uBlend.value = this.first > 0 ? 0 : 0.88; if (this.first > 0) this.first--; blit(r, this.res, this.tmp); const t = this.hist; this.hist = this.tmp; this.tmp = t; this.prev.copy(vp); return this.hist.texture;
  }
}
