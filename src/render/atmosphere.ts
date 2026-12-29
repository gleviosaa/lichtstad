import * as THREE from 'three';
import { G } from './globals';
import { blit, fsMat, rt } from './fullscreen';
import { NOISE_GLSL, SKY_UV, CLOUDSH_GLSL } from './glsl';
import { lerp, smooth } from '../core/noise';
import { Weather } from '../world/weather';

/** Physically based single scattering sky with a multi-scatter approximation, cached in a small LUT. */
const SCATTER = /* glsl */ `
const float Rg=6360e3,Ra=6420e3; const vec3 bR=vec3(5.8e-6,13.5e-6,33.1e-6); const float bM=7.0e-6; const vec3 bO=vec3(.65e-6,1.881e-6,.085e-6);
float isect(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,D=b*b-c;return D<0.?-1.:-b+sqrt(D);}
vec3 dens(float h){return vec3(exp(-h/8000.),exp(-h/1200.),max(0.,1.-abs(h-25e3)/15e3));}
vec3 ext(vec3 od){return exp(-(bR*od.x+bM*1.11*od.y+bO*od.z));}
vec3 lightOD(vec3 p,vec3 l){float t=isect(p,l,Ra)/8.;vec3 s=vec3(0.);for(int i=0;i<8;i++){vec3 q=p+l*t*(float(i)+.5);s+=dens(max(length(q)-Rg,0.))*t;}return s;}
vec3 sky(vec3 d,vec3 l,float E,float mie){
  vec3 o=vec3(0.,Rg+200.,0.); float t=isect(o,d,Ra); float g=dot(o,d); float D=g*g-dot(o,o)+Rg*Rg; if(D>0.&&g<0.) t=min(t,-g-sqrt(D));
  const int N=28; float mu=dot(d,l); float pR=.0596831*(1.+mu*mu); float gg=.78; float pM=.1193662*((1.-gg*gg)*(1.+mu*mu))/((2.+gg*gg)*pow(1.+gg*gg-2.*gg*mu,1.5));
  vec3 od=vec3(0.),S=vec3(0.); float prev=0.;
  for(int i=0;i<N;i++){ float x=(float(i)+1.)/float(N); float tt=t*x*x; float dt=tt-prev; vec3 p=o+d*(prev+dt*.5); prev=tt;
    float h=max(length(p)-Rg,0.); vec3 de=dens(h)*vec3(1.,mie,1.); vec3 dd=de*dt; vec3 T=ext(od+dd*.5); od+=dd;
    float b=dot(p,l),c=dot(p,p)-Rg*Rg; float sh=(b*b-c>0.&&b<0.)?0.:1.;
    vec3 Tl=ext(lightOD(p,l)*vec3(1.,mie,1.))*sh;
    vec3 ms=pow(Tl,vec3(.55))*smoothstep(-.18,.12,l.y)*.80;                    // energy bounced around by the rest of the sky
    S+=T*(dd.x*bR*(Tl*pR+ms*.0796)+dd.y*bM*(Tl*pM+ms*.0796)); }
  return S*E;
}`;

const lutFrag = `${SCATTER}
uniform vec3 uSun,uMoon; uniform float uE,uMie; uniform vec4 uGrey;
void main(){ float a=(vUv.x-.5)*6.2831853; float v=vUv.y*2.-1.; float y=sign(v)*v*v; float r=sqrt(max(0.,1.-y*y)); vec3 d=vec3(cos(a)*r,y,sin(a)*r);
  vec3 c=sky(vec3(d.x,max(d.y,-.02),d.z),uSun,uE,uMie);
  float n=1.-smoothstep(-.16,.02,uSun.y);
  vec3 night=mix(vec3(.030,.042,.075),vec3(.010,.019,.050),pow(clamp(d.y,0.,1.),.45))*.55; night+=vec3(.05,.065,.10)*.30*pow(max(dot(d,uMoon),0.),6.);
  night+=vec3(.10,.055,.02)*.35*exp(-max(d.y,0.)*7.);                        // glow of the city itself
  c+=night*n;
  c=mix(c,uGrey.rgb*(1.+1.4*max(d.y,0.))*.62,uGrey.a);                         // a closed grey sky is brightest overhead
  if(d.y<0.) c*=mix(1.,.35,smoothstep(0.,.35,-d.y));
  o=vec4(max(c,0.),1.); }`;

export const SKY_COMMON = /* glsl */ `
uniform sampler2D uSkyLUT; uniform vec3 uSunDir,uMoonDir,uSunDisc; uniform float uTime,uNight,uStarry,uClouds2D;
${NOISE_GLSL}${SKY_UV}${CLOUDSH_GLSL}
vec3 stars(vec3 d){
  if(d.y<-.02||uNight<.01) return vec3(0.);
  float ca=cos(uTime*.0015),sa=sin(uTime*.0015); d.xz=mat2(ca,-sa,sa,ca)*d.xz;
  vec3 c=vec3(0.);
  for(int k=0;k<2;k++){ float S=k==0?120.:260.; vec3 p=d*S; vec3 i=floor(p); vec3 r=h33(i+float(k)*31.); vec3 q=fract(p)-.5-(r-.5)*.6; float m=r.x*r.y;
    float s=smoothstep(k==0?.16:.22,0.,length(q))*step(.80,r.z)*(.25+3.*m*m); s*=.75+.25*sin(uTime*(2.+5.*r.x)+r.y*40.);
    c+=s*mix(vec3(1.,.78,.55),vec3(.65,.8,1.),r.y)*(k==0?1.:.35); }
  float band=exp(-pow(dot(d,normalize(vec3(.45,.35,-.82)))*3.2,2.)); float mw=fbm3(d*6.)*fbm3(d*13.+3.);
  c+=band*mw*vec3(.30,.33,.48)*.55;
  return c*uNight;
}
// Van Gogh lived just outside Eindhoven. Near his path the night sky remembers.
vec3 starry(vec3 d){
  if(uStarry<.01||d.y<.02) return vec3(0.);
  vec2 p=d.xz/(d.y+.55)*3.; vec3 c=vec3(0.); vec2 q=p; float acc=0.;
  for(int i=0;i<6;i++){ float fi=float(i); vec2 o2=vec2(cos(fi*2.4+.7),sin(fi*2.4+.7))*(.55+.28*fi); vec2 v=q-o2; float r=length(v); float a=1.9*exp(-r*2.4); float s=sin(a),co=cos(a); q=o2+mat2(co,-s,s,co)*v;
    float ring=.5+.5*sin(r*24.-uTime*1.1); c+=vec3(1.,.82,.32)*(exp(-r*9.)*2.4+ring*ring*exp(-r*3.6)*.55); acc+=exp(-r*3.); }
  float st=vn2(vec2(q.x*2.2+q.y*.6,q.y*15.+uTime*.12)); float st2=vn2(vec2(q.x*3.,q.y*28.-uTime*.08)); vec3 blue=mix(vec3(.02,.06,.22),vec3(.20,.42,.75),st*st2*1.7);
  return (blue*.8+c*.55)*uStarry*smoothstep(.02,.25,d.y);
}
vec3 skyColor(vec3 d,float disc){
  vec3 c=textureLod(uSkyLUT,skyUV(d.y<.03?normalize(vec3(d.x,mix(.032,max(d.y,.0)*.8+.02,smoothstep(.0,.03,d.y)),d.z)):d),0.).rgb;
  float up=smoothstep(-.005,.01,d.y);
  float open=(1.-uCloudB.x)*(1.-uCloudB.x); c+=(stars(d)*(1.-uStarry*.8)+starry(d)*uNight)*up*open;
  float m=dot(d,uMoonDir); float md=smoothstep(.99992,.99995,m); vec3 mp=normalize(d-uMoonDir*m+1e-5); float cr=.75+.25*vn3(d*220.);
  c+=vec3(.9,.93,1.)*(md*2.6*cr+pow(max(m,0.),2600.)*.10)*uNight*disc*up*open; 
  float s=dot(d,uSunDir); c+=uSunDisc*(smoothstep(.99996,.99998,s)*420.+pow(max(s,0.),3000.)*3.)*disc*up*open;
  if(uCloudB.w>.01&&d.y>.015){ vec2 p=d.xz/(d.y+.10)*1.15-uCloudOff*.00006; p=mat2(.78,-.62,.62,.78)*p; float w0=fbm2(p*.9+4.); float ci=fbm2(p*vec2(1.1,4.6)+vec2(w0*2.6,w0*1.2)); ci=smoothstep(.46,.92,ci*.75+w0*.35)*uCloudB.w*smoothstep(.02,.22,d.y); vec3 zl=textureLod(uSkyLUT,skyUV(vec3(.1,.95,.1)),0.).rgb; c=mix(c,uSunDisc*(.075+.10*pow(max(s,0.),6.))*(1.-uNight)+zl*.9+vec3(.012)*uNight,ci*.62); }
  if(uClouds2D>.5&&d.y>.02){ float t=(uCloud.x+120.)/d.y; vec2 xz=d.xz*t; float cv=cloudCover(xz); float cv2=cloudCover(xz+uSunDir.xz*190.);
    vec3 amb=textureLod(uSkyLUT,skyUV(vec3(0.,.9,.1)),0.).rgb; vec3 lit=uSunDisc*(.16+.22*pow(max(s,0.),4.))*exp(-cv2*1.6)+amb*.9; c=mix(c,lit*(1.-.45*uCloudB.y),cv*.9*(1.-uCloudB.x)*exp(-t*.00006)*smoothstep(.02,.12,d.y)); c*=1.-.35*uCloudB.x*(1.-cloudCover(xz*.5+900.)); }
  return c;
}`;

export class Atmosphere {
  lut = rt(256, 192, { wrapS: THREE.RepeatWrapping });
  lutMat = fsMat(lutFrag, { uSun: { value: new THREE.Vector3() }, uMoon: { value: new THREE.Vector3() }, uE: { value: 20 }, uMie: { value: 1.6 }, uGrey: { value: new THREE.Vector4() } });
  sun = new THREE.Vector3(); moon = new THREE.Vector3(); lightDir = new THREE.Vector3();
  light = new THREE.DirectionalLight(0xffffff, 1);
  dome: THREE.Mesh; domeU: any;
  private pmrem: THREE.PMREMGenerator; private envScene = new THREE.Scene(); private envRT: THREE.WebGLRenderTarget | null = null;
  private last = new THREE.Vector3(9, 9, 9); private lastEnv = new THREE.Vector3(9, 9, 9); private envAge = 0; private groundMat: THREE.ShaderMaterial;
  hours = 16.6; dayFactor = 1; exposureBias = 1;
  moonDir = { value: this.moon }; weather: Weather; /** sunlight above the clouds */ raw = new THREE.Color(); private grey = new THREE.Vector4(); private envGrey = -1;

  constructor(private r: THREE.WebGLRenderer, private scene: THREE.Scene) {
    this.pmrem = new THREE.PMREMGenerator(r);
    G.uSkyLUT.value = this.lut.texture;
    this.lut.texture.wrapS = THREE.RepeatWrapping;
    this.domeU = {
      uSkyLUT: G.uSkyLUT, uSunDir: { value: this.sun }, uMoonDir: this.moonDir, uSunDisc: G.uSunCol, uTime: G.uTime, uNight: G.uNight, uStarry: { value: 0 }, uClouds2D: { value: 0 },
      uWeather: G.uWeather, uCloud: G.uCloud, uCloudB: G.uCloudB, uCloudOff: G.uCloudOff,
    };
    const sm = (ground: boolean) => new THREE.ShaderMaterial({
      uniforms: this.domeU, side: THREE.BackSide, depthWrite: false, depthTest: !ground, toneMapped: false,
      vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; gl_Position.z*=.999999; }',
      fragmentShader: `precision highp float; varying vec3 vD; ${SKY_COMMON}
        void main(){ vec3 d=normalize(vD); vec3 c=skyColor(d,${ground ? '0.' : '1.'});
        ${ground ? 'vec3 g=(textureLod(uSkyLUT,skyUV(vec3(0.,.8,.6)),0.).rgb*1.1+uSunDisc*max(uSunDir.y,0.)*.10)*vec3(.17,.17,.12)+vec3(.010,.008,.005)*uNight; c=mix(g,c,smoothstep(-.06,.03,d.y));' : ''}
        gl_FragColor=vec4(min(c,vec3(400.)),1.); }`,
    });
    this.dome = new THREE.Mesh(new THREE.IcosahedronGeometry(100, 3), sm(false));
    this.dome.frustumCulled = false; this.dome.renderOrder = 1000; this.dome.name = 'sky';
    this.groundMat = sm(true);
    const e = new THREE.Mesh(new THREE.IcosahedronGeometry(10, 3), this.groundMat); e.frustumCulled = false; this.envScene.add(e);
    this.weather = new Weather(scene); this.light.layers.enableAll(); scene.add(this.light); scene.add(this.light.target); scene.add(this.dome);
  }
  /** Transmittance to space along `d`, same optics as the shader. */
  private transmit(y: number): THREE.Color {
    const Rg = 6360e3, Ra = 6420e3; const bR = [5.8e-6, 13.5e-6, 33.1e-6], bO = [0.65e-6, 1.881e-6, 0.085e-6], bM = 7e-6 * 1.11 * 1.6;
    const oy = Rg + 200, x = Math.sqrt(Math.max(0, 1 - y * y)); const b = oy * y, D = b * b - (oy * oy - Ra * Ra); const t = -b + Math.sqrt(D); const n = 24; let r = 0, m = 0, oz = 0;
    for (let i = 0; i < n; i++) { const s = (t * (i + 0.5)) / n; const h = Math.max(0, Math.hypot(x * s, oy + y * s) - Rg); r += Math.exp(-h / 8000); m += Math.exp(-h / 1200); oz += Math.max(0, 1 - Math.abs(h - 25e3) / 15e3); }
    const dt = t / n; const f = (i: number) => Math.exp(-(bR[i] * r + bM * m + bO[i] * oz) * dt);
    return new THREE.Color(f(0), f(1), f(2));
  }
  /** how many of the city's lamps burn: grows with every filament */ power = 1;
  update(dt: number, camPos: THREE.Vector3) {
    const a = ((this.hours - 6) / 24) * Math.PI * 2;       // 6h sunrise in the east
    this.sun.set(Math.cos(a) * 0.86, Math.sin(a) * 0.84 + 0.02, Math.sin(a) * 0.42 + Math.cos(a) * 0.18).normalize();
    const mA = a + Math.PI * 0.92; this.moon.set(Math.cos(mA) * 0.8, Math.abs(Math.sin(mA)) * 0.62 + 0.26, -0.55).normalize();
    const e = this.sun.y; const night = 1 - smooth(-0.13, 0.06, e);
    G.uNight.value = night; this.dayFactor = smooth(-0.05, 0.25, e); this.scene.environmentIntensity = 1.3 + 1.0 * night * (0.35 + 0.65 * Math.min(1, this.power)); /* a city's sky is never black */
    const T = this.transmit(Math.max(e, -0.02)); const sunFade = smooth(-0.035, 0.03, e);
    const sunCol = T.multiplyScalar(19 * sunFade); this.raw.copy(sunCol);
    G.uSunCol.value.copy(sunCol);
    const moonFade = smooth(-0.06, -0.16, e) ;
    if (sunFade > 0) { this.lightDir.copy(this.sun); this.lightDir.y = Math.max(this.lightDir.y, 0.045); this.lightDir.normalize(); this.light.color.copy(sunCol); }
    else { this.lightDir.copy(this.moon); this.light.color.setRGB(0.22, 0.27, 0.36).multiplyScalar(moonFade * 0.42); }
    this.light.intensity = 1;
    G.uSunDir.value.copy(this.lightDir);
    this.light.position.copy(camPos).addScaledVector(this.lightDir, 100); this.light.target.position.copy(camPos);
    G.uLampI.value = smooth(0.14, -0.04, e) * this.power; G.uPower.value = Math.min(1, this.power);
    const dawn = Math.exp(-Math.pow((e - 0.1) / 0.16, 2));
    G.uFog.value.set(lerp(0.00017, 0.0024, dawn * 0.7) + night * 0.0006, 0.020, 2, lerp(0.000045, 0.00020, dawn));
    this.weather.update(dt, this.hours, camPos, night); const w = this.weather.now, day = Math.max(0, e) * 19 * 0.30 / Math.PI * sunFade + 0.10 * this.dayFactor, dk = 1 - 0.62 * w.dark * w.blanket; const gy = this.grey;
    // what comes through a closed layer: a third of the sunlight, without its colour; at night the glow of the city from below
    { const l = (T.r * 0.25 + T.g * 0.6 + T.b * 0.15) * 0.054 + 0.053, n = 0.0135 * night * (0.45 + 0.55 * Math.min(1, this.power)); gy.set(l * 0.97 * day * dk + n * 1.14, l * day * dk + n, l * 1.05 * day * dk + n * 0.95, w.blanket); } if (day < 0.001) gy.x = Math.max(gy.x, 0.004); const L = this.lutMat.uniforms; const gc = L.uGrey.value as THREE.Vector4; const moved = Math.abs(gc.w - gy.w) + Math.abs(gc.y - gy.y) / Math.max(gy.y, 0.01) * gy.w;
    L.uSun.value.copy(this.sun); L.uMoon.value.copy(this.moon);
    if (this.last.distanceToSquared(this.sun) > 1e-7 || moved > 0.004) { gc.copy(gy); blit(this.r, this.lutMat, this.lut); this.last.copy(this.sun); }
    this.envAge += dt; const sig = w.blanket * 2 + w.cover + w.dark * w.blanket + w.cirrus * 0.5;
    if ((this.lastEnv.distanceTo(this.sun) > 0.012 || Math.abs(sig - this.envGrey) > 0.05) && (this.envAge > 1.5 || Math.abs(sig - this.envGrey) > 0.3 /* weather set at once */ || !this.envRT || this.lastEnv.distanceTo(this.sun) > 0.08)) { this.envGrey = sig; this.bakeEnv(); }
  }
  bakeEnv() {
    this.envAge = 0; this.lastEnv.copy(this.sun);
    const old = this.envRT; const c = this.domeU.uClouds2D.value; this.domeU.uClouds2D.value = 1;
    this.envRT = this.pmrem.fromScene(this.envScene, 0, 0.1, 100);
    this.domeU.uClouds2D.value = c;
    this.scene.environment = this.envRT.texture; old?.dispose();
  }
  invalidate() { this.last.set(9, 9, 9); this.lastEnv.set(9, 9, 9); }
}
