import { touchMode, compact3D } from '../core/touch-mode';
import * as THREE from 'three';
import { makeMat } from '../render/material';
import { G } from '../render/globals';
import { T as TEX, TILE_M } from '../render/textures';
import { mulberry, rr, lerp } from '../core/noise';
import { rt } from '../render/fullscreen';

/**
 * Trees are grown, not drawn: trunk > leaders > limbs > branches > twigs, each a real tube, and every leaf is a
 * folded, curled little mesh on its own stalk. A tree keeps one list of leaves in random order: with distance the
 * tail of that list shrinks away while the rest grows, so there is no moment at which the detail visibly changes.
 */
export type Species = 'oak' | 'lime' | 'birch' | 'poplar' | 'willow' | 'pine' | 'bush';
export const NAMES: Species[] = ['oak', 'lime', 'birch', 'poplar', 'willow', 'pine', 'bush'];
type Shape = 'round' | 'column' | 'cone' | 'pollard' | 'low' | 'flat';
type RGB = [number, number, number];
/** outline of half a leaf: [position along the blade, half width], both as a fraction of its length */
interface LeafDef { L: number; o: [number, number][]; fold: number; curl: number; stalk: number; needle?: boolean }
export interface Spec {
  sp: Species; h: number; /** trunk radius */ r: number; clear: number; crown: RGB; bark: number; seed: number; col: RGB; fall: RGB; shape: Shape;
  limbs: number; subs: number; twigs: number; twigLen: number; leaves: number; /** twigs hang */ hang: number; /** leaves hang */ droop: number; up: number; leaf: LeafDef;
  /** share of the height where the trunk splits, and in how many */ fork?: number; forks?: number; /** crooked limbs */ gnarl?: number; /** uneven crown */ lobes?: number; /** gaps between clumps of leaves */ gap?: number; /** bare dead limbs */ dead?: number; /** roots above the ground */ roots?: number; bend?: number;
}
const LEAF: Record<Species, LeafDef> = {
  oak: { L: 0.135, o: [[0.06, 0.03], [0.17, 0.15], [0.25, 0.17], [0.33, 0.10], [0.44, 0.26], [0.53, 0.28], [0.61, 0.17], [0.72, 0.27], [0.80, 0.24], [0.87, 0.15], [0.95, 0.11]], fold: 0.20, curl: 0.24, stalk: 0.06 },
  lime: { L: 0.102, o: [[0.02, 0.18], [0.10, 0.40], [0.24, 0.48], [0.42, 0.45], [0.62, 0.31], [0.80, 0.14], [0.90, 0.05]], fold: 0.26, curl: 0.30, stalk: 0.42 },
  birch: { L: 0.082, o: [[0.05, 0.15], [0.17, 0.36], [0.32, 0.41], [0.52, 0.30], [0.72, 0.16], [0.88, 0.05]], fold: 0.18, curl: 0.22, stalk: 0.40 },
  poplar: { L: 0.100, o: [[0.02, 0.20], [0.12, 0.43], [0.26, 0.47], [0.46, 0.34], [0.68, 0.18], [0.86, 0.06]], fold: 0.14, curl: 0.14, stalk: 0.55 },
  willow: { L: 0.150, o: [[0.10, 0.045], [0.30, 0.080], [0.52, 0.085], [0.76, 0.052]], fold: 0.22, curl: 0.42, stalk: 0.06 },
  pine: { L: 0.150, o: [], fold: 0, curl: 0, stalk: 0, needle: true },
  bush: { L: 0.075, o: [[0.10, 0.12], [0.28, 0.29], [0.50, 0.31], [0.76, 0.20], [0.92, 0.08]], fold: 0.30, curl: 0.25, stalk: 0.10 },
};
export const BARK = { oak: 0, lime: 1, birch: 2, poplar: 3, willow: 4, pine: 5, bush: 6 };
const B: Record<Species, Spec> = {
  oak: { sp: 'oak', h: 13, r: 0.33, clear: 2.7, crown: [5.7, 5.1, 5.7], bark: 0, seed: 3, col: [0.058, 0.098, 0.022], fall: [0.20, 0.095, 0.022], shape: 'round', limbs: 24, subs: 11, twigs: 9, twigLen: 0.62, leaves: 44000, hang: 0.12, droop: 0.18, up: 0.5, leaf: LEAF.oak, fork: 0.50, forks: 3, gnarl: 0.19, lobes: 0.2, gap: 0.36, dead: 2, roots: 6 },
  lime: { sp: 'lime', h: 11, r: 0.2, clear: 2.7, crown: [3.4, 4.2, 3.4], bark: 1, seed: 5, col: [0.072, 0.122, 0.028], fall: [0.30, 0.215, 0.025], shape: 'round', limbs: 26, subs: 10, twigs: 8, twigLen: 0.50, leaves: 46000, hang: 0.35, droop: 0.62, up: 0.95, leaf: LEAF.lime, gnarl: 0.09, lobes: 0.12, gap: 0.28, roots: 4 },
  birch: { sp: 'birch', h: 12, r: 0.13, clear: 2.6, crown: [2.6, 4.7, 2.6], bark: 2, seed: 8, col: [0.098, 0.140, 0.034], fall: [0.36, 0.25, 0.03], shape: 'round', limbs: 24, subs: 8, twigs: 8, twigLen: 0.85, leaves: 34000, hang: 1.0, droop: 0.8, up: 1.1, leaf: LEAF.birch, gnarl: 0.09, lobes: 0.16, gap: 0.34, roots: 4 },
  poplar: { sp: 'poplar', h: 21, r: 0.3, clear: 2.2, crown: [2.2, 9.4, 2.2], bark: 3, seed: 11, col: [0.066, 0.110, 0.030], fall: [0.32, 0.23, 0.03], shape: 'column', limbs: 46, subs: 8, twigs: 7, twigLen: 0.55, leaves: 46000, hang: 0.0, droop: 0.5, up: 2.6, leaf: LEAF.poplar, gnarl: 0.08, lobes: 0.14, gap: 0.3, roots: 5 },
  willow: { sp: 'willow', h: 7.5, r: 0.42, clear: 2.3, crown: [3.5, 2.7, 3.5], bark: 4, seed: 14, col: [0.108, 0.140, 0.062], fall: [0.24, 0.20, 0.05], shape: 'pollard', limbs: 48, subs: 6, twigs: 6, twigLen: 0.85, leaves: 36000, hang: 0.9, droop: 0.5, up: 1.5, leaf: LEAF.willow, gnarl: 0.10, lobes: 0.14, gap: 0.2, roots: 5 },
  pine: { sp: 'pine', h: 17, r: 0.24, clear: 6.0, crown: [3.4, 5.6, 3.4], bark: 5, seed: 17, col: [0.036, 0.066, 0.028], fall: [0.036, 0.064, 0.027], shape: 'cone', limbs: 42, subs: 9, twigs: 7, twigLen: 0.42, leaves: 26000, hang: -0.35, droop: 0, up: 0.22, leaf: LEAF.pine, gnarl: 0.12, lobes: 0.2, gap: 0.34, dead: 5, roots: 4 },
  bush: { sp: 'bush', h: 1.7, r: 0.03, clear: 0.1, crown: [1.1, 0.85, 1.1], bark: 6, seed: 21, col: [0.046, 0.082, 0.022], fall: [0.14, 0.075, 0.025], shape: 'low', limbs: 20, subs: 7, twigs: 5, twigLen: 0.2, leaves: 9000, hang: 0.0, droop: 0.1, up: 1.2, leaf: LEAF.bush, gnarl: 0.13, lobes: 0.2, gap: 0.2 },
};
/** the plain species, as other files know them */
export const SPEC: Record<Species, Spec> = B;
/** every age and habit that is actually planted: young, grown, old, one-sided, forked */
export const VARS: Spec[] = [
  { ...B.oak, h: 7, r: 0.13, clear: 2.0, crown: [2.5, 2.7, 2.5], seed: 71, limbs: 17, subs: 8, twigs: 7, twigLen: 0.5, leaves: 15000, fork: 0, up: 0.8, dead: 0, roots: 0, lobes: 0.14 },
  { ...B.oak },
  { ...B.oak, h: 14, r: 0.36, crown: [6.0, 5.3, 5.2], seed: 29, clear: 3.1, fork: 0.42, forks: 2, lobes: 0.26, bend: 1.7 },
  { ...B.oak, h: 19, r: 0.58, crown: [8.2, 7.6, 8.4], seed: 90, clear: 3.6, fork: 0.36, forks: 4, limbs: 30, subs: 13, leaves: 66000, gnarl: 0.24, lobes: 0.26, dead: 4, roots: 8 },
  { ...B.lime, h: 6, r: 0.085, clear: 1.9, crown: [1.55, 2.15, 1.55], seed: 61, limbs: 17, subs: 7, twigs: 6, twigLen: 0.36, leaves: 15000, roots: 0 },
  { ...B.lime },
  { ...B.lime, h: 12, r: 0.23, crown: [3.9, 4.6, 3.6], seed: 37, fork: 0.40, forks: 2, lobes: 0.18, bend: 1.5 },
  { ...B.lime, h: 18, r: 0.42, clear: 3.6, crown: [5.4, 7.3, 5.4], seed: 15, fork: 0.46, forks: 3, limbs: 32, subs: 12, twigs: 9, leaves: 60000, lobes: 0.18, dead: 1, roots: 7 },
  { ...B.birch, h: 7.5, r: 0.06, clear: 1.7, crown: [1.4, 3.0, 1.4], seed: 83, limbs: 16, subs: 6, twigs: 6, twigLen: 0.55, leaves: 10000, roots: 0 },
  { ...B.birch },
  { ...B.birch, h: 16, r: 0.19, clear: 3.8, crown: [3.5, 6.1, 3.3], seed: 26, fork: 0.34, forks: 2, limbs: 28, leaves: 44000, bend: 1.6, dead: 2 },
  { ...B.poplar },
  { ...B.poplar, h: 20, r: 0.42, clear: 5.0, crown: [4.6, 7.4, 4.6], seed: 52, shape: 'round', limbs: 32, subs: 11, twigs: 8, up: 1.5, fork: 0.5, forks: 2, leaves: 56000, lobes: 0.2, dead: 3 },
  { ...B.willow },
  { ...B.willow, h: 12.5, r: 0.46, clear: 2.4, crown: [5.2, 5.0, 5.2], seed: 44, shape: 'round', limbs: 28, subs: 11, twigs: 9, twigLen: 1.0, fork: 0.24, forks: 3, up: 0.9, leaves: 52000, gnarl: 0.15, lobes: 0.2, gap: 0.3, dead: 1, hang: 1.25 },
  { ...B.pine, h: 7, r: 0.10, clear: 0.9, crown: [1.8, 3.1, 1.8], seed: 67, limbs: 34, subs: 7, twigs: 6, leaves: 15000, dead: 0, roots: 0, col: [0.040, 0.078, 0.038], lobes: 0.1, gap: 0.12 },
  { ...B.pine },
  { ...B.pine, h: 20, r: 0.33, clear: 10.0, crown: [4.4, 4.6, 4.0], seed: 31, shape: 'flat', limbs: 26, subs: 10, twigs: 8, up: 0.5, gnarl: 0.24, lobes: 0.3, gap: 0.42, leaves: 26000, dead: 7, bend: 2.2 },
  { ...B.bush },
  { ...B.bush, h: 2.3, crown: [1.15, 1.15, 1.25], seed: 77, lobes: 0.3, col: [0.062, 0.098, 0.028], leaves: 10000 },
];
/** how far each step of a tree reaches; the first one draws every leaf as its own instance */
export const REACH = [12, 21, 45, 97], FINE = 4.5, STEP = 2;
/** up to this distance (m) a tree shows every leaf */
const D0 = 5, FMIN = 0.05;
export const share = (d: number) => Math.min(1, Math.max(FMIN, D0 / Math.max(d, 0.01)));

// ------------------------------------------------------------------ shared state
/** 0 winter, 1 spring, 2 summer, 3 autumn, and anything between; the game plays in summer */
export const uSeason = { value: 2 };
/** how much crown hangs over each spot of the city (red), 4 m per texel */
export const uCanopy: { value: THREE.Texture | null } = { value: null };
/** 1 = full detail; smaller brings the simpler trees closer */
export const uDetail = { value: 1 };
/** how far the gusts have travelled (x, z in metres) and a clock that runs faster when it blows harder */
export const uGust = { value: new THREE.Vector4() };
let lastT = -1;
export function blow() { const t = G.uTime.value; if (lastT < 0 || t < lastT || t - lastT > 0.5) lastT = t; const dt = t - lastT; lastT = t; const w = G.uWind.value, l = Math.hypot(w.x, w.y) || 1, v = (3.5 + 5 * w.z) * dt; const g = uGust.value; g.x = (g.x + (w.x / l) * v) % 100000; g.y = (g.y + (w.y / l) * v) % 100000; g.z += dt * (0.7 + 0.45 * Math.min(2.5, w.z)); }

/** Gusts are patches that travel over the land with the wind: grass, shrubs and crowns all bow to the same one. */
export const GUST_GLSL = /* glsl */ `
uniform vec4 uGust;
float wh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float wn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y);}
float gust(vec2 p){ vec2 q=p-uGust.xy; float g=wn(q*.021)*.62+wn(q*.063+9.)*.38; return uWind.z*(.30+1.15*smoothstep(.30,.80,g)); }
vec2 windDir(){ return normalize(uWind.xy+vec2(1e-4,0.)); }
`;
/** bend of the whole tree plus the swing of the limb this vertex belongs to, in world metres */
const SWAY = /* glsl */ `
vec3 treeSway(vec3 p,float hs,float ph,float fx,vec2 o,float g){
  vec2 w=windDir(); float h=max(p.y,0.)*hs; float a=dot(o,vec2(.37,.61)); float t=uGust.z;
  float lean=h*h*.00085*g*(.72+.40*sin(t*1.25+a)+.14*sin(t*2.9+a*1.7));
  float l=fx*g; vec2 s=w*(lean+l*(.16+.14*sin(t*2.0+ph*6.2832+a)))+vec2(-w.y,w.x)*(l*.10*sin(t*1.55+ph*11.+a)+h*h*.00022*g*sin(t*.9+a*2.));
  return vec3(s.x,-lean*.10*fx+l*.13*sin(t*2.35+ph*17.),s.y); }
`;
const TOLOCAL = `vec3 toLocal(mat4 m,vec3 v){ return vec3(dot(m[0].xyz,v)/dot(m[0].xyz,m[0].xyz),dot(m[1].xyz,v)/dot(m[1].xyz,m[1].xyz),dot(m[2].xyz,v)/dot(m[2].xyz,m[2].xyz)); }`;
const FRAME = `
#ifdef USE_INSTANCING
 mat4 IM=instanceMatrix;
#else
 mat4 IM=modelMatrix;
#endif
`;

// ------------------------------------------------------------------ leaf shading
/** Shading shared by every leafy thing: glossy top side, pale underside, veins, sunlight glowing through the blade. */
export const LEAF_SURFACE = /* glsl */ `
      vec3 ic=vec3(1.);
      #if defined(USE_COLOR)||defined(USE_COLOR_ALPHA)
       ic=vColor.rgb;
      #endif
      #ifdef LEAF_TINT
       ic=uTint;
      #endif
      vec3 base=vC.rgb*vC.rgb*ic; float av=abs(vL.y-.5)*2.; float fz=fwidth(vL.x)*9.; float fd=1.-smoothstep(.35,1.6,fz);
      float mid=smoothstep(.10,.0,av); float sv=smoothstep(.80,1.,.5+.5*cos((vL.x*1.05-av*.32)*52.))*(1.-mid);
      base*=mix(.82,1.20,vL.z); base=mix(base,base*vec3(1.55,1.45,1.35)+.006,max(mid*.75,sv*.30)*fd); base*=1.-.10*fd*smoothstep(.6,1.,av); base*=mix(1.,.82+.36*vn2(vL.xy*vec2(9.,7.)+vL.z*40.),fd);
      base=mix(base,base*vec3(1.75,1.35,.65),smoothstep(.965,1.,vL.z)*.55); base=mix(base,vec3(.16,.10,.045),fd*smoothstep(.93,.90,vL.z)*smoothstep(.87,.90,vL.z)*smoothstep(.62,.95,vL.x)*.8);
      gFront=gl_FrontFacing?1.:0.; base=mix(base*vec3(1.22,1.20,1.42),base,gFront); diffuseColor.rgb=base; gRough=mix(.74,.44,gFront); gAO=mix(.20,1.,vL.w);`;
export const LEAF_LIGHT = /* glsl */ `
      vec3 fN=normalize(cross(wDx(),wDy())); float thr=max(-dot(fN,uSunDir),0.); vec3 Vv=normalize(cameraPosition-vWPos); float fw=pow(max(dot(-Vv,uSunDir),0.),4.); float day=1.-uNight;
      vec3 glow=material.diffuseContribution*vec3(1.75,1.62,.40);
      reflectedLight.directDiffuse+=glow*uSunCol*gSunVis*(thr*.40+fw*.30)*day*mix(.35,1.,vL.w); reflectedLight.directDiffuse*=mix(.55,1.,vL.w);
      reflectedLight.directDiffuse+=glow*uSunCol*gCloud*(.028+.05*fw)*day*vL.w*(.45+.55*saturate(uSunDir.y*2.)); // light that has already passed a leaf or two
      reflectedLight.directSpecular*=.55*gFront*vL.w; reflectedLight.indirectSpecular*=.35+.35*gFront;`;
const LEAF_NORMAL = 'normal=normalize(vNormal); { vec3 fn=normalize(cross(dFdx(-vViewPosition),dFdy(-vViewPosition))); if(dot(fn,vNormal)<0.) fn=-fn; normal=normalize(mix(normal,fn,mix(.72,.34,smoothstep(3.,26.,length(vViewPosition))))); }';
const noColor = (m: any) => { const o = m.onBeforeCompile; m.onBeforeCompile = (s: any, r: any) => { o(s, r); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', ''); }; return m; };

/** fragment: open up what stands between the camera and the player */
const LENS = `{ /* twigs in front of the lens go with their leaves */ vec3 wc=vWPos-cameraPosition,sg=uPlayer+vec3(0.,1.1,0.)-cameraPosition; float L2=dot(sg,sg); if(L2<220.&&dot(wc,wc)<240.){ float t=clamp(dot(wc,sg)/max(L2,.01),0.,1.); float rd=mix(1.25,.62,min(1.,t*1.4))*(1.-smoothstep(.80,.97,t)); if(length(wc-sg*t)<rd*(.72+.28*fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584)))))) discard; } }`;
/** average colour of each bark, for the far trees whose wood is drawn without a texture */
const BARK_AVG = 'const vec3 BKC[7]=vec3[7](vec3(.105,.080,.058),vec3(.100,.082,.066),vec3(.44,.42,.38),vec3(.115,.100,.080),vec3(.098,.080,.060),vec3(.150,.082,.045),vec3(.080,.062,.046));';
const LEAFV = (one: boolean, far: number) => /* glsl */ `
 ${FRAME}
 ${one ? 'vec3 lp=iP.xyz; float rank=iP.w; float rnd=iN.w*.5+.5; vec3 lx=normalize(iD.xyz),lz=normalize(iN.xyz),ly=cross(lz,lx); float ls=(iD.w*.5+.5)*uLen; vec3 lo=(lx*position.x+ly*position.y+lz*position.z)*ls; vec2 pf=iW; float ao=iO.w; float wd=0.; vec2 luv=aU; vec3 on=iO.xyz;'
    : 'vec3 lp=aP.xyz*32.; float rank=aP.w; float rnd=abs(aO.w); vec3 lo=aO.xyz*2.; vec2 pf=aL.zw; float ao=aN.w; float wd=aO.w<-.5?1.:0.; vec2 luv=aL.xy; vec3 on=aN.xyz;'}
 vec3 io=IM[3].xyz; float hs=length(IM[1].xyz); float cd=length((io-uCam)*vec3(1.,.8,1.))*uKd/uDetail; float F=${D0.toFixed(1)}/max(cd,.1); F=clamp(F,${FMIN.toFixed(3)},FM); float vis=min(1.,F*.905); float gk=(1.-smoothstep(F*.85,F,rank))/sqrt(vis);
 { float fall=fract(rnd*7.77); gk*=smoothstep(0.,.07,uLeaf*1.07-fall); }
 { /* nothing hangs in front of the lens: leaves beside the line from the camera to the player fold away */ vec3 wc=(IM*vec4(lp,1.)).xyz-uCam,sg=uPlayer+vec3(0.,1.1,0.)-uCam; float L2=dot(sg,sg); if(L2<220.&&dot(wc,wc)<240.){ float t=clamp(dot(wc,sg)/max(L2,.01),0.,1.); float rd=mix(1.25,.62,min(1.,t*1.4))*(1.-smoothstep(.80,.97,t)); float q=smoothstep(rd*.62,rd,length(wc-sg*t)+.001); gk*=rd<.02?1.:q; } }
 ${far ? `gk*=1.-smoothstep(${(far * 0.95).toFixed(1)},${(far * 0.995).toFixed(1)},cd*uDetail);` : ''} if(wd>.5) gk=1.;
 vec3 lpT=lp${one ? '+uOff' : ''}; vec2 to=io.xz${one ? '-uOff.xz' : ''}; float gs=gust(to+lpT.xz*hs*.6); vec3 sw=treeSway(lpT,hs,pf.x,pf.y,to,gs);
 { float ph=rnd*43.; float fl=length(lo)*gs; vec3 fv=vec3(sin(uGust.z*6.1+ph),sin(uGust.z*7.7+ph*1.7),cos(uGust.z*5.3+ph*2.3)); lo+=fv*fl*${one ? '.16*position.x' : '.09'}; }
 transformed=lp+lo*gk+toLocal(IM,sw); objectNormal=normalize(on+1e-4); vL=vec4(luv,rnd,ao); vC=vec3(sqrt(.92+.26*fract(rnd*5.3)),1.,sqrt(1.12-.30*fract(rnd*5.3))); vWd=wd;`;
const LPARS = `uniform vec3 uCam; uniform float uLeaf; uniform float uDetail; uniform float uKd; varying vec4 vL; varying vec3 vC; varying float vWd; ${GUST_GLSL} ${SWAY} ${TOLOCAL}`;
/** bushes hand over sooner than trees */
export const KBUSH = 0.72;
const leafU = () => ({ uGust, uDetail, uKd: { value: 1 } });
/** one tree (or a piece of one), one instance per leaf */
export function nearLeafMat() {
  const uTint = { value: new THREE.Color(1, 1, 1) }, uLen = { value: 1 }, uOff = { value: new THREE.Vector3() }, uKd = { value: 1 };
  const m = noColor(makeMat({ name: 'leaf-one', defines: { LEAF_TINT: 1 }, params: { side: THREE.DoubleSide }, uniforms: { ...leafU(), uKd, uTint, uLen, uOff }, vertPars: `#define FM 1.18\nattribute vec2 aU; attribute vec4 iP; attribute vec4 iD; attribute vec4 iN; attribute vec4 iO; attribute vec2 iW; uniform float uLen; uniform vec3 uOff; ${LPARS}`, vert: LEAFV(true, 0), fragPars: 'varying vec4 vL; varying vec3 vC; float gFront; uniform vec3 uTint;', surface: LEAF_SURFACE, normal: LEAF_NORMAL, light: LEAF_LIGHT }));
  return Object.assign(m, { uTint, uLen, uOff, uKd }) as THREE.Material & { uTint: { value: THREE.Color }; uLen: { value: number }; uOff: { value: THREE.Vector3 }; uKd: { value: number } };
}
const far1: Record<string, any> = {};
export interface CrownOpt { /** distance scale */ kd?: number; /** most leaves the mesh holds */ fm?: number; /** colour of the blossoms among the leaves */ flower?: [number, number, number]; /** the leaves are gone at this distance */ far?: number }
/** whole crowns, one instance per plant; past the first step their wood is part of the same mesh */
export function crownMat(name: string, o: CrownOpt = {}) {
  if (far1[name]) return far1[name]; const fl = o.flower;
  return (far1[name] = noColor(makeMat({ name: 'leaf-' + name, params: { side: THREE.DoubleSide }, uniforms: { ...leafU(), uKd: { value: o.kd ?? 1 } }, vertPars: `#define FM ${(o.fm ? o.fm * 1.18 : 1.18).toFixed(3)}\nattribute vec4 aP; attribute vec4 aO; attribute vec4 aN; attribute vec4 aL; ${LPARS}`, vert: LEAFV(false, o.far ?? 0) + (fl ? ` if(wd<.5&&rnd>.80&&ao>.5){ float w=fract(rnd*37.); vC=sqrt(vec3(${fl.map((v) => v.toFixed(3)).join(',')})*(.7+.5*w)+vec3(0.,.30,.18)*w*w); vWd=-1.; transformed+=lo*.35*gk; }` : ''),
    fragPars: `varying vec4 vL; varying vec3 vC; varying float vWd; float gFront; ${BARK_AVG}`, surface: `if(vWd>.5){ ${LENS} int bi=int(vL.x*255.+.5); float sn=vn2(vec2((vWPos.x+vWPos.z)*9.,vWPos.y*1.3)); diffuseColor.rgb=BKC[bi]*(.72+.56*sn); if(bi==2) diffuseColor.rgb*=mix(1.,.25,smoothstep(.66,.80,vn2(vec2((vWPos.x+vWPos.z)*3.,vWPos.y*7.)))); if(bi==5) diffuseColor.rgb*=mix(vec3(.62,.80,1.05),vec3(1.25,1.,.85),smoothstep(2.,8.,vWPos.y-vGround)); gRough=.92; gAO=mix(.3,1.,vL.w); gFront=0.; } else { ${LEAF_SURFACE} ${fl ? 'if(vWd<-.5) diffuseColor.rgb=vC*vC*(.75+.5*vL.x);' : ''} }`,
    normal: `if(vWd<.5){ ${LEAF_NORMAL} }`, light: `if(vWd<.5){ ${LEAF_LIGHT} }` })));
}

// ------------------------------------------------------------------ wood
/** bark per species: colour, relief, lichen and moss on the weather side; bends with the same wind as the leaves */
let _wood: any;
export function woodMat() {
  return (_wood ??= noColor(makeMat({ name: 'tree-wood', uniforms: { uGust }, vertPars: `attribute vec2 aUv; attribute vec4 aB; varying vec2 vU; varying vec3 vB; varying float vH; ${GUST_GLSL} ${SWAY} ${TOLOCAL}`, vert: `${FRAME} vec3 io=IM[3].xyz; float hs=length(IM[1].xyz); float gs=gust(io.xz+position.xz*hs*.6); transformed+=toLocal(IM,treeSway(position,hs,aB.z,aB.w,io.xz,gs)); vU=aUv; vB=vec3(aB.x*255.,aB.y,aB.w); vH=position.y*hs;`,
    fragPars: 'varying vec2 vU; varying vec3 vB; varying float vH; vec3 bN; vec2 bUv; float bH;',
    surface: /* glsl */ `
      if(vB.y<.88) ${LENS}
      int bi=int(vB.x+.5); float cd=distance(cameraPosition,vWPos); bool br=bi==2; vec2 k=bi==0?vec2(2.4,1.5):bi==1?vec2(3.1,1.7):bi==3?vec2(2.3,1.3):bi==4?vec2(1.9,1.2):bi==5?vec2(1.7,1.8):vec2(3.,3.); bUv=vU*k/${TILE_M[TEX.bark].toFixed(2)};
      vec2 u2=bUv*vec2(2.27,2.9)+vec2(.37,.11); vec4 a=mix(texture(uTexA,vec3(bUv,${TEX.bark}.)),texture(uTexA,vec3(u2,${TEX.bark}.)),.52),b=mix(texture(uTexB,vec3(bUv,${TEX.bark}.)),texture(uTexB,vec3(u2,${TEX.bark}.)),.55); vec3 al=a.rgb*a.rgb; al*=1.35; float lum=dot(al,vec3(.35,.45,.2)); vec3 c; float n1=fbm2(vU*vec2(1.3,.6)+vB.x*7.),n2=vn2(vU*vec2(7.,3.)); bN=vec3((b.rg*2.-1.),1.);
      al*=mix(.72,1.1,smoothstep(.05,.4,lum)); lum=dot(al,vec3(.35,.45,.2)); if(bi==0) c=mix(al,vec3(lum),.35)*vec3(.37,.315,.255); else if(bi==1) c=mix(al,vec3(lum),.55)*vec3(.40,.35,.30); else if(bi==3) c=mix(al,vec3(lum),.7)*vec3(.46,.43,.35); else if(bi==4) c=mix(al,vec3(lum),.45)*vec3(.36,.32,.25); else if(bi==5){ float up=smoothstep(1.5,8.,vH+n1*3.); c=mix(mix(al,vec3(lum),.4)*vec3(.40,.33,.28),(.35+lum*1.1)*vec3(.34,.150,.066),up); bN.xy*=1.-.35*up; } else if(bi==6) c=mix(al,vec3(lum),.4)*vec3(.34,.28,.22);
      else { float base=smoothstep(2.4,.2,vH+n1*1.6); float len=smoothstep(.60,.70,vn2(vec2(vU.x*4.5,vU.y*26.)))*smoothstep(.42,.60,vn2(vU*vec2(2.2,3.1)+3.)); float scar=smoothstep(.70,.78,vn2(vU*vec2(2.4,1.5)+11.)); c=mix(vec3(.60,.575,.53)*(.80+.30*n1),vec3(.52,.42,.33),smoothstep(.55,.8,n2)*.25); c=mix(c,vec3(.045,.040,.036),max(len*.85,scar*.9)); c=mix(c,mix(al,vec3(lum),.5)*vec3(.36,.34,.31),base); bN.xy*=mix(.18,1.,max(base,scar)); }
      gRough=mix(b.b,.95,.4); gAO=b.a*vB.y;
      // lichen as grey-green spots, moss creeping up from the roots and on top of the limbs
      vec3 wn=normalize(vWNrm); float li=smoothstep(.60,.72,vn2(vU*vec2(8.,6.)+20.))*smoothstep(.40,.62,vn2(vU*1.7+4.))*(br?.2:.75); c=mix(c,vec3(.150,.165,.120),li*(1.-smoothstep(14.,40.,cd)));
      float ms=smoothstep(.45,.80,fbm2(vU*vec2(3.,2.)+31.)+.55*exp(-max(vH,0.)*1.1)+.35*max(wn.y,0.)+.22*max(-wn.z,0.)-.34)*(bi==5?.45:1.)*(br?.55:1.); c=mix(c,vec3(.050,.076,.020)*(.7+.7*n2),ms*.85); gRough=mix(gRough,1.,ms);
      c*=1.-.45*smoothstep(.35,.0,vH)*(.6+.4*n1); float wt=uWet*(.55+.45*n1); c*=1.-.38*wt; gRough=mix(gRough,.5,wt*.6); diffuseColor.rgb=c;`,
    normal: 'bN.xy*=2.1*(1.-.6*smoothstep(25.,60.,length(vViewPosition))); normal=perturbN(normal,normalize(bN),bUv);' })));
}

// ------------------------------------------------------------------ growing
type V = [number, number, number];
const add = (a: V, b: V, s = 1): V => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], nrm = (a: V): V => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const h3 = (x: number, y: number, z: number) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const vn = (x: number, y: number, z: number) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w); const l = (a: number, b: number, t: number) => a + (b - a) * t; return l(l(l(h3(i, j, k), h3(i + 1, j, k), u), l(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v), l(l(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), l(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w); };
/** o: 0 trunk, 1 limb or leader, 2 branch, 3 twig, 4 root */
export interface Tube { p: V[]; r0: number; r1: number; o: number; ph: number; f0: number; f1: number }
/** per leaf: place 3, direction 3, face 3, outward 3, size, random, shade, limb phase, give */
export const LS = 17;
export interface Grown { T: Tube[]; L: Float32Array; n: number; S: Spec }
export function grow(S: Spec): Grown {
  const r = mulberry(S.seed), T: Tube[] = []; const L = new Float32Array(Math.ceil(S.leaves * 1.35) * LS); let nl = 0; const H = S.h, cy = H - S.crown[1], base = Math.max(S.clear, H - 2 * S.crown[1]); const ja = r() * 6.28, gn = S.gnarl ?? 0.1, lb = S.lobes ?? 0.12;
  const env = (y: number, a: number) => { const lob = 1 + lb * (0.9 * Math.sin(a * 2 + ja * 3 + y * 0.35) * 0.6 + 0.8 * Math.sin(a * 3 + ja + y * (7 / H)) + 0.55 * Math.sin(a * 5 - ja * 2 + y * (13 / H))); const t = (y - base) / (H - base); if (t < 0 || t > 1) return 0;
    if (S.shape === 'cone') return S.crown[0] * lob * Math.pow(Math.sin(Math.PI * Math.min(1, 0.14 + t * 0.86)), 0.62) * (1 - 0.35 * t); if (S.shape === 'flat') return S.crown[0] * lob * Math.pow(Math.sin(Math.PI * Math.min(1, 0.05 + t * 0.80)), 0.8) * (0.55 + 0.45 * t);
    if (S.shape === 'column') return S.crown[0] * lob * Math.pow(Math.sin(Math.PI * Math.pow(0.05 + t * 0.95, 0.72)), 0.7); const u = (y - cy) / S.crown[1]; return (S.crown[0] + (S.crown[2] - S.crown[0]) * Math.sin(a) ** 2) * lob * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.3)), 1 / 2.3); };
  const reach = (p: V, d: V, mx: number) => { let s = 0; while (s < mx) { s += 0.12; const x = p[0] + d[0] * s, y = p[1] + d[1] * s, z = p[2] + d[2] * s; if (y < base * 0.8 || Math.hypot(x, z) > env(y, Math.atan2(z, x))) break; } return s; };
  const wig = [rr(r, -0.3, 0.3), rr(r, -0.3, 0.3), r() * 6], bd = S.bend ?? 1; const topT = S.fork ? S.fork : S.shape === 'pollard' ? S.clear / H : S.shape === 'round' ? 0.90 : 0.985; const stem = (t: number): V => [wig[0] * bd * Math.sin(t * 3.1 + wig[2]) * t * (H / 12), t * H, wig[1] * bd * Math.sin(t * 2.6 + wig[2] * 2) * t * (H / 12)];
  const curve = (p: V, d: V, len: number, n: number, k: number, w: number): V[] => { const o: V[] = [p]; let q = p, e = d; for (let i = 0; i < n; i++) { e = nrm([e[0] + rr(r, -w, w), e[1] + k / n + rr(r, -w, w), e[2] + rr(r, -w, w)]); q = add(q, e, len / n); o.push(q); } return o; };
  const at = (P: V[], t: number): [V, V] => { const f = Math.min(t, 0.9999) * (P.length - 1), i = Math.floor(f), a = P[i], b = P[i + 1]; const d: V = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; return [add(a, d, f - i), nrm(d)]; };
  if (S.shape !== 'low') T.push({ p: Array.from({ length: 13 }, (_, i) => stem((i / 12) * topT)), r0: S.r, r1: S.shape === 'pollard' ? S.r * 1.12 : S.fork ? S.r * 0.62 : S.r * 0.09, o: 0, ph: 0, f0: 0, f1: 0 });
  // leaders of a forked trunk
  const lead: { P: V[]; a: number; r: number }[] = []; if (S.fork) { const n = S.forks ?? 2, p0 = stem(topT); for (let i = 0; i < n; i++) { const a = ja + (i * 6.283) / n + rr(r, -0.35, 0.35), sl = rr(r, 0.30, 0.62); const d = nrm([Math.cos(a) * sl, 1, Math.sin(a) * sl]); const len = Math.max(1, reach(p0, d, H) * rr(r, 0.86, 1)); const P = curve(p0, d, len, 9, 0.35, gn * 0.55); const lr = S.r * 0.62 * Math.sqrt(1.12 / n) * rr(r, 0.86, 1.12); lead.push({ P, a, r: lr }); T.push({ p: P, r0: lr, r1: lr * 0.10, o: 1, ph: 0, f0: 0, f1: 0.06 }); } }
  const nT = S.limbs * S.subs * (S.twigs + 1); const per = S.leaves / nT, gap = S.gap ?? 0.2, gf = 1.7 / Math.max(0.5, S.twigLen + S.crown[0] * 0.16); const ndl = !!S.leaf.needle; const cx2 = S.crown[0], cy2 = S.crown[1];
  const leafOn = (P: V[], n: number, from: number, ph: number, f0: number, f1: number) => {
    const roll = r() * 0.8 - 0.4, cR = Math.cos(roll), sR = Math.sin(roll);
    for (let i = 0; i <= n && (nl + 1) * LS < L.length; i++) {
      const t = lerp(from, 1, S.sp === 'oak' ? Math.pow(i / Math.max(1, n), 0.62) : i / Math.max(1, n)); const f = Math.min(t, 0.9999) * (P.length - 1), q = Math.floor(f), A = P[q], B = P[q + 1], u = f - q; let dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2]; const x = A[0] + dx * u, y = A[1] + dy * u, z = A[2] + dz * u; let l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
      let ox = x / cx2, oy = ((y - cy) / cy2) * 0.9 + 0.25, oz = z / cx2; l = Math.hypot(ox, oy, oz) || 1; ox /= l; oy /= l; oz /= l;
      let ux = ox * 0.45 + r() * 0.44 - 0.22, uy = 1, uz = oz * 0.45 + r() * 0.44 - 0.22; let sx = dy * uz - dz * uy, sy = dz * ux - dx * uz, sz = dx * uy - dy * ux; l = Math.hypot(sx, sy, sz) || 1; sx /= l; sy /= l; sz /= l; ux = sy * dz - sz * dy; uy = sz * dx - sx * dz; uz = sx * dy - sy * dx; { const a = sx * cR + ux * sR, b = sy * cR + uy * sR, c = sz * cR + uz * sR; sx = a; sy = b; sz = c; }
      const k = i === n ? 0 : i & 1 ? 0.85 : -0.85; let lx, ly, lz; if (ndl) { lx = dx + r() - 0.5; ly = dy + 0.35 + r() * 0.8 - 0.4; lz = dz + r() - 0.5; } else { lx = dx * 0.62 + sx * k + r() * 0.7 - 0.35; ly = dy * 0.62 + sy * k + r() * 0.5 - 0.32 - 0.16 - S.droop * (0.45 + 0.9 * r()); lz = dz * 0.62 + sz * k + r() * 0.7 - 0.35; } l = Math.hypot(lx, ly, lz) || 1; lx /= l; ly /= l; lz /= l;
      const tw = r() * 1.3 - 0.65; let nx = ux + sx * tw + ox * S.droop * 0.7, ny = uy + sy * tw, nz = uz + sz * tw + oz * S.droop * 0.7; l = nx * lx + ny * ly + nz * lz; nx -= lx * l; ny -= ly * l; nz -= lz * l; l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const ty = Math.min(1, Math.max(0, (y - base) / (H - base))), e = env(Math.min(H - 0.02, Math.max(base + 0.02, y)), Math.atan2(z, x)); const de = Math.min(1.15, Math.hypot(x, z) / Math.max(0.4, e)); const ao = Math.min(1, Math.pow(Math.min(1, Math.max(de, Math.pow(ty, 1.6))), 1.8) * (0.5 + 0.5 * ty) + 0.06);
      const a = nl++ * LS; L[a] = x; L[a + 1] = y; L[a + 2] = z; L[a + 3] = lx; L[a + 4] = ly; L[a + 5] = lz; L[a + 6] = nx; L[a + 7] = ny; L[a + 8] = nz; ox += nx * 0.55; oy += ny * 0.55; oz += nz * 0.55; l = Math.hypot(ox, oy, oz) || 1; L[a + 9] = ox / l; L[a + 10] = oy / l; L[a + 11] = oz / l; L[a + 12] = 0.66 + 0.56 * r(); L[a + 13] = r(); L[a + 14] = ao; L[a + 15] = ph; L[a + 16] = f0 + (f1 - f0) * t;
    }
  };
  const U0: V = [0, 1, 0], soft = Math.min(1, H / 9), dead = S.dead ?? 0;
  for (let i = 0; i < S.limbs + dead; i++) {
    const bare = i >= S.limbs, u = bare ? r() * 0.35 : (i + rr(r, 0.2, 0.8)) / S.limbs; let a = i * 2.39996 + rr(r, -0.35, 0.35); let p0: V, e: number;
    if (S.shape === 'low') { p0 = [Math.cos(a) * 0.12 * r(), -0.03, Math.sin(a) * 0.12 * r()]; e = rr(r, 0.55, 2.6); } else if (S.shape === 'pollard') { p0 = add(stem(topT), [Math.cos(a) * S.r * 0.9, rr(r, -0.12, 0.3), Math.sin(a) * S.r * 0.9]); e = rr(r, 0.25, 2.2); }
    else if (lead.length && u > 0.30) { const q = lead[i % lead.length], t = lerp(0.10, 0.97, (u - 0.30) / 0.70); p0 = at(q.P, t)[0]; a = Math.atan2(p0[2], p0[0]) + rr(r, -1.25, 1.25) * lerp(1.1, 1.9, t); e = S.up * lerp(0.5, 2.2, u) * rr(r, 0.7, 1.3); }
    else { const w = S.shape === 'cone' ? Math.round(u * 9) / 9 : lead.length ? u / 0.30 : u; const lo = bare ? base * 0.72 : base; p0 = stem(lerp(lo / H, topT * 0.97, Math.pow(w, S.shape === 'round' && !lead.length ? 1.15 : 1))); e = S.up * (S.shape === 'round' ? lerp(0.35, 2.0, u) : S.shape === 'cone' ? lerp(0.2, 2.2, u) : S.shape === 'flat' ? lerp(0.3, 1.6, u) : 1) * rr(r, 0.8, 1.2); }
    const d: V = nrm([Math.cos(a), e, Math.sin(a)]); let len = reach(p0, d, H) * rr(r, 0.80, 1.03); if (bare) len = Math.min(len, rr(r, 0.5, 1.7)) * soft; len = Math.max(S.shape === 'low' ? 0.5 : bare ? 0.3 : 0.7, len); const hangL = S.shape === 'pollard' ? -0.9 : S.shape === 'cone' ? 0.35 : S.shape === 'flat' ? 0.5 : S.shape === 'column' ? 0.5 : S.sp === 'lime' ? lerp(-0.55, 0.15, u) : lerp(0.35, 0.1, u);
    const P = curve(p0, d, len, 7, hangL, gn); const lr = Math.min(S.r * 0.5, 0.0125 * Math.pow(len, 1.12) + 0.008) * (S.shape === 'low' ? 0.7 : 1); const ph = r(), give = Math.min(0.42, 0.05 * len + 0.03); T.push({ p: P, r0: lr, r1: lr * (bare ? 0.45 : 0.18), o: 1, ph, f0: 0, f1: give });
    const nS = bare ? 2 : S.subs;
    for (let j = 0; j < nS; j++) {
      const t = lerp(S.shape === 'low' || S.shape === 'pollard' ? 0.3 : 0.22, 1, (j + 0.6) / nS); const [q, dl] = at(P, t), last = j === nS - 1 && !bare; const sd = nrm(cross(dl, U0)), upv = nrm(cross(sd, dl)); const ro = (j & 1 ? 1 : -1) * rr(r, 0.65, 1.0), ro2 = rr(r, -0.75, 0.85); const sdv: V = last ? dl : nrm([dl[0] * 0.75 + sd[0] * ro + upv[0] * ro2, dl[1] * 0.75 + sd[1] * ro + upv[1] * ro2, dl[2] * 0.75 + sd[2] * ro + upv[2] * ro2]);
      const mx = len * lerp(0.52, 0.26, t) + S.twigLen * 0.6; const sl = bare ? rr(r, 0.15, 0.5) : Math.max(S.twigLen * 0.7, Math.min(mx, reach(q, sdv, mx) + 0.12)) * rr(r, 0.8, 1.1); const sp = curve(q, sdv, sl, 4, S.hang > 0.6 ? -0.55 : 0.18, gn * 0.9 + 0.03); const sr = Math.max(0.006, lr * lerp(0.55, 0.24, t)) * (S.shape === 'low' ? 0.8 : 1); const f0 = give * t, f1 = Math.min(0.75, f0 + 0.10 + 0.10 * sl); T.push({ p: sp, r0: sr, r1: Math.max(0.003, sr * 0.28), o: 2, ph, f0, f1 }); if (bare) continue;
      // clumps: where the noise is thin the branch carries few twigs, elsewhere it is packed
      const m = sp[2], dn = vn(m[0] * gf + S.seed, m[1] * gf, m[2] * gf + 7); const full = Math.max(0.12, Math.min(1.5, 0.55 + (dn - gap) * 2.6)); const nk = Math.max(1, Math.round(S.twigs * Math.min(1, 0.35 + full * 0.65)));
      for (let k = 0; k < nk; k++) { const tt = lerp(0.24, 1, (k + 0.5) / nk); const [g, dg] = at(sp, tt); const s2 = nrm(cross(dg, U0)), u2 = nrm(cross(s2, dg)); const m1 = (k & 1 ? 1 : -1) * rr(r, 0.6, 1.05), m2 = rr(r, -0.8, 0.9); const td = nrm([dg[0] * 0.7 + s2[0] * m1 + u2[0] * m2, dg[1] * 0.7 + s2[1] * m1 + u2[1] * m2 - S.hang * 0.5, dg[2] * 0.7 + s2[2] * m1 + u2[2] * m2]); const tl = S.twigLen * rr(r, 0.6, 1.25); const tp = curve(g, td, tl, 3, (S.hang > 0 ? -1 : 1) * Math.abs(S.hang) * 1.5, 0.12); const g0 = f0 + (f1 - f0) * tt, g1 = Math.min(1, g0 + 0.16 + 0.12 * tl); T.push({ p: tp, r0: Math.max(0.0035, sr * 0.35), r1: 0.0016, o: 3, ph, f0: g0, f1: g1 }); const c = per * full * 1.25; leafOn(tp, Math.max(1, Math.floor(c) - 1 + (r() < c % 1 ? 1 : 0)), 0.10, ph, g0, g1); }
      leafOn(sp, Math.max(1, Math.round(per * full) - 1), 0.4, ph, f0, f1);
    }
  }
  // roots that show before they dive into the soil
  for (let i = 0; i < (S.roots ?? 0); i++) { const a = ja + (i * 6.283) / S.roots! + rr(r, -0.4, 0.4), ln = S.r * rr(r, 1.0, 1.9) + 0.12; const P: V[] = []; let b = a; for (let k = 0; k <= 6; k++) { const t = k / 6; b += rr(r, -0.2, 0.2); const q = S.r * 0.85 + ln * t; P.push([Math.cos(b) * q, S.r * 0.16 * (1 - t) ** 2 - 0.02 - 0.30 * t * t + 0.02 * Math.sin(k * 2.1 + i), Math.sin(b) * q]); } T.push({ p: P, r0: S.r * rr(r, 0.13, 0.22), r1: 0.012, o: 4, ph: 0, f0: 0, f1: 0 }); }
  // random order: every shorter list is an even sample of the whole crown
  const tmp = new Float32Array(LS); for (let i = nl - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); tmp.set(L.subarray(i * LS, i * LS + LS)); L.copyWithin(i * LS, j * LS, j * LS + LS); L.set(tmp, j * LS); }
  return { T, L: L.subarray(0, nl * LS), n: nl, S };
}

// ------------------------------------------------------------------ leaf meshes
interface LM { P: number[]; U: number[]; I: number[]; nv: number }
/** tier 0 full outline with stalk, 1 fewer stations, 2 six-sided, 3 folded diamond; all cover the same area */
function leafMesh(D: LeafDef, tier: number): LM {
  const P: number[] = [], U: number[] = [], I: number[] = []; const v = (x: number, y: number, z: number, u: number, w: number) => { P.push(x, y, z); U.push(u, w); return P.length / 3 - 1; };
  if (D.needle) { const n = [11, 7, 5, 3][tier], w = [0.012, 0.020, 0.030, 0.062][tier]; for (let i = 0; i < n; i++) { const a = i * 2.39996, sp = 0.28 + 0.36 * (((i * 7) % 5) / 5); const dx = Math.cos(a) * sp, dy = Math.sin(a) * sp, px = -Math.sin(a) * w, py = Math.cos(a) * w; const b = v(0, -px, -py, 0.1, 0.5); v(0, px, py, 0.1, 0.5); v(1.05 - sp * 0.35, dx * 0.95, dy * 0.95, 1, 0.5); I.push(b, b + 1, b + 2); } return { P, U, I, nv: P.length / 3 }; }
  const O = D.o; let area = 0; { let pu = 0, pw = 0; for (const [u, w] of [...O, [1, 0]] as [number, number][]) { area += (u - pu) * (w + pw); pu = u; pw = w; } } const curl = (u: number) => -D.curl * u * u * 0.55; const top = O.reduce((a, b) => (b[1] > a[1] ? b : a));
  const o: [number, number][] = tier === 0 ? O : tier === 1 ? (O.length > 6 ? [O[0], O[2], O[3], O[5], O[6], O[8], O[10] ?? O[O.length - 1]].filter(Boolean) as [number, number][] : O.filter((_, i) => i !== 0 && i !== O.length - 1)) : tier === 2 ? [[0.30, 0], [0.70, 0]] : [[top[0], area]];
  if (tier === 2) { const w = area / 1.4; o[0] = [0.22, w * (top[0] < 0.4 ? 1.12 : 0.88)]; o[1] = [0.64, w * (top[0] < 0.4 ? 0.88 : 1.12)]; }
  if (tier === 0 && D.stalk > 0.02) { const b = v(-D.stalk, -0.012, 0, 0, 0.5); v(-D.stalk, 0.012, 0, 0, 0.5); v(0.02, 0.010, 0.004, 0, 0.5); v(0.02, -0.010, 0.004, 0, 0.5); I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const s0 = v(0, 0, 0, 0, 0.5); let p = -1; o.forEach(([u, w], i) => { const c = curl(u), z = w * D.fold; if (tier === 3) { const a = v(u, w, c + z, u, 0), b = v(1, 0, curl(1), 1, 0.5), d = v(u, -w, c + z, u, 1); I.push(s0, b, a, s0, d, b); p = -2; return; } const e = tier < 2 ? w * 0.10 : 0; const a = v(u + e, w, c + z, u, 0); v(u, 0, c, u, 0.5); v(u + e, -w, c + z, u, 1); if (i === 0) I.push(s0, a + 1, a, s0, a + 2, a + 1); else I.push(p, p + 1, a, p + 1, a + 1, a, p + 1, p + 2, a + 1, p + 2, a + 2, a + 1); p = a; });
  if (p >= 0) { const e = v(1, 0, curl(1), 1, 0.5); I.push(p, p + 1, e, p + 1, p + 2, e); } return { P, U, I, nv: P.length / 3 };
}
const drop = (a: THREE.BufferAttribute) => { a.onUpload(function (this: any) { this.array = null; }); return a; };
const q16 = (v: number) => Math.max(-32767, Math.min(32767, Math.round(v * 32767))), q8 = (v: number) => Math.max(-127, Math.min(127, Math.round(v * 127)));
/** one instance per leaf, for the trees around the player; `pick` takes a part of the crown, `o` moves its origin */
export function leafCloud(t: Grown, tier: number[], pick?: Uint32Array, o: V = [0, 0, 0]): THREE.InstancedBufferGeometry[] {
  const n = pick ? pick.length : t.n, L = t.L; const P = new Float32Array(n * 4), D = new Int8Array(n * 4), N = new Int8Array(n * 4), O = new Int8Array(n * 4), W = new Uint8Array(n * 4); const bs = new THREE.Box3(), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { const a = (pick ? pick[i] : i) * LS, k = i * 4; P[k] = L[a] - o[0]; P[k + 1] = L[a + 1] - o[1]; P[k + 2] = L[a + 2] - o[2]; P[k + 3] = i / n; for (let q = 0; q < 3; q++) { D[k + q] = q8(L[a + 3 + q]); N[k + q] = q8(L[a + 6 + q]); O[k + q] = q8(L[a + 9 + q]); } D[k + 3] = q8((L[a + 12] / 1.25) * 2 - 1); N[k + 3] = q8(L[a + 13] * 2 - 1); O[k + 3] = q8(L[a + 14]); W[k] = L[a + 15] * 255; W[k + 1] = L[a + 16] * 255; bs.expandByPoint(v.set(P[k], P[k + 1], P[k + 2])); }
  const iP = new THREE.InstancedBufferAttribute(P, 4), iD = new THREE.InstancedBufferAttribute(D, 4, true), iN = new THREE.InstancedBufferAttribute(N, 4, true), iO = new THREE.InstancedBufferAttribute(O, 4, true), wb = new THREE.InstancedInterleavedBuffer(W, 4), iW = new THREE.InterleavedBufferAttribute(wb, 2, 0, true); const sph = bs.getBoundingSphere(new THREE.Sphere()); sph.radius += 0.5;
  return tier.map((q) => { const m = leafMesh(t.S.leaf, q); const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(m.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m.P.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(m.U, 2)); g.setAttribute('iP', iP); g.setAttribute('iD', iD); g.setAttribute('iN', iN); g.setAttribute('iO', iO); g.setAttribute('iW', iW); g.setIndex(m.I); g.instanceCount = n; g.boundingSphere = sph; g.userData.n = n; return g; });
}
export const cloudLen = (S: Spec) => S.leaf.L * 1.25;
/** leaves (and optionally simple wood) of a whole crown baked in one mesh; returns the index where the leaves start */
export function crownGeo(t: Grown, tier: number, frac: number, wood: number): THREE.BufferGeometry {
  const S = t.S, n = Math.floor(t.n * frac), m = leafMesh(S.leaf, tier), nv = m.nv, ni = m.I.length; const W = wood ? woodRaw(t, wood) : null; const wv = W ? W.pos.length / 3 : 0, wi = W ? W.idx.length : 0; const NV = wv + n * nv;
  const P = new Int16Array(NV * 4), O = new Int16Array(NV * 4), N = new Int8Array(NV * 4), A = new Uint8Array(NV * 4), I = new Uint32Array(wi + n * ni); const L = t.L, sz = S.leaf.L;
  if (W) { for (let i = 0; i < wv; i++) { const k = i * 4; P[k] = q16(W.pos[i * 3] / 32); P[k + 1] = q16(W.pos[i * 3 + 1] / 32); P[k + 2] = q16(W.pos[i * 3 + 2] / 32); O[k + 3] = -32767; N[k] = W.nor[i * 4]; N[k + 1] = W.nor[i * 4 + 1]; N[k + 2] = W.nor[i * 4 + 2]; N[k + 3] = W.b[i * 4 + 1] >> 1; A[k] = W.b[i * 4]; A[k + 2] = W.b[i * 4 + 2]; A[k + 3] = W.b[i * 4 + 3]; } I.set(W.idx); }
  for (let i = 0; i < n; i++) {
    const a = i * LS, dx = L[a + 3], dy = L[a + 4], dz = L[a + 5], nx = L[a + 6], ny = L[a + 7], nz = L[a + 8], yx = ny * dz - nz * dy, yy = nz * dx - nx * dz, yz = nx * dy - ny * dx, s = (sz * L[a + 12]) / 2; const px = q16(L[a] / 32), py = q16(L[a + 1] / 32), pz = q16(L[a + 2] / 32), rk = q16(i / t.n), rn = Math.max(1, q16(L[a + 13])), n0 = q8(L[a + 9]), n1 = q8(L[a + 10]), n2 = q8(L[a + 11]), n3 = q8(L[a + 14]), ph = L[a + 15] * 255, fx = L[a + 16] * 255, b = wv + i * nv;
    for (let k = 0; k < nv; k++) { const x = m.P[k * 3] * s, y = m.P[k * 3 + 1] * s, z = m.P[k * 3 + 2] * s, q = (b + k) * 4; P[q] = px; P[q + 1] = py; P[q + 2] = pz; P[q + 3] = rk; O[q] = q16(dx * x + yx * y + nx * z); O[q + 1] = q16(dy * x + yy * y + ny * z); O[q + 2] = q16(dz * x + yz * y + nz * z); O[q + 3] = rn; N[q] = n0; N[q + 1] = n1; N[q + 2] = n2; N[q + 3] = n3; A[q] = m.U[k * 2] * 255; A[q + 1] = m.U[k * 2 + 1] * 255; A[q + 2] = ph; A[q + 3] = fx; }
    for (let k = 0, e = wi + i * ni; k < ni; k++) I[e + k] = m.I[k] + b;
  }
  const g = new THREE.BufferGeometry(); const aP = drop(new THREE.BufferAttribute(P, 4, true)), aN = drop(new THREE.BufferAttribute(N, 4, true)); g.setAttribute('position', aP); g.setAttribute('normal', aN); g.setAttribute('aP', aP); g.setAttribute('aN', aN); g.setAttribute('aO', drop(new THREE.BufferAttribute(O, 4, true))); g.setAttribute('aL', drop(new THREE.BufferAttribute(A, 4, true))); g.setIndex(new THREE.BufferAttribute(I, 1)); g.userData = { wi, ni, n: t.n, thin: W ? W.thin : 0 }; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, S.h * 0.5, 0), S.h); return g;
}
/** the same mesh with a shorter list of leaves, for the next distance step */
export function shorter(g: THREE.BufferGeometry, frac: number) { const u = g.userData, o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); o.userData = u; o.boundingSphere = g.boundingSphere; const s = u.thin; o.setDrawRange(s, u.wi - s + Math.floor(u.n * frac) * u.ni); return o; }

// ------------------------------------------------------------------ wood meshes
interface Raw { pos: number[]; nor: number[]; uv: number[]; b: number[]; idx: number[]; thin: number }
/** relief of each bark in metres for a trunk of 33 cm */
const RELIEF = [0.020, 0.009, 0.007, 0.014, 0.026, 0.016, 0];
function woodRaw(t: Grown, lod: number): Raw {
  const S = t.S, R: Raw = { pos: [], nor: [], uv: [], b: [], idx: [], thin: 0 }; const seg = [[0, 9, 5, 3, 7], [10, 6, 3, 0, 4], [7, 4, 0, 0, 0]][lod]; const late: number[] = [];
  const tube = (P: V[], rad: (q: number) => number, n: number, o: Tube, ao: number, out: number[], relief: ((a: number, y: number, r: number) => number) | null) => {
    const base = R.pos.length / 3, m = P.length; let up: V = [0, 1, 0], len = 0; const ring: V[] = [];
    for (let i = 0; i < m; i++) { const p = P[i], A = P[Math.max(0, i - 1)], C = P[Math.min(m - 1, i + 1)]; const d = nrm([C[0] - A[0], C[1] - A[1], C[2] - A[2]]); if (Math.abs(d[0] * up[0] + d[1] * up[1] + d[2] * up[2]) > 0.95) up = [1, 0, 0]; const s = nrm(cross(up, d)), u = cross(d, s); up = u; if (i) len += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1], p[2] - P[i - 1][2]); const q = i / (m - 1), r0 = rad(q);
      for (let k = 0; k <= n; k++) { const a = ((k % n) / n) * 6.28318, c = Math.cos(a), e = Math.sin(a), nx = s[0] * c + u[0] * e, ny = s[1] * c + u[1] * e, nz = s[2] * c + u[2] * e; const rr2 = relief ? relief(Math.atan2(nz, nx), p[1], r0) : r0; const v: V = [p[0] + nx * rr2, p[1] + ny * rr2, p[2] + nz * rr2]; R.pos.push(v[0], v[1], v[2]); if (relief) ring.push(v); R.nor.push(q8(nx), q8(ny), q8(nz), 0); R.uv.push((k / n) * 6.28318 * S.r * 0.7, len); R.b.push(S.bark, ao, o.ph * 255, (o.f0 + (o.f1 - o.f0) * q) * 255); } }
    const w = n + 1; if (relief) for (let i = 0; i < m; i++) for (let k = 0; k <= n; k++) { const k0 = k % n, A = ring[i * w + ((k0 + 1) % n)], C = ring[i * w + ((k0 + n - 1) % n)], D = ring[Math.min(m - 1, i + 1) * w + k0], E = ring[Math.max(0, i - 1) * w + k0]; const x = nrm(cross([A[0] - C[0], A[1] - C[1], A[2] - C[2]], [D[0] - E[0], D[1] - E[1], D[2] - E[2]])); const g = base + i * w + k; const sgn = x[0] * R.nor[g * 4] + x[1] * R.nor[g * 4 + 1] + x[2] * R.nor[g * 4 + 2] < 0 ? -1 : 1; R.nor[g * 4] = q8(x[0] * sgn); R.nor[g * 4 + 1] = q8(x[1] * sgn); R.nor[g * 4 + 2] = q8(x[2] * sgn); }
    for (let i = 0; i < m - 1; i++) for (let k = 0; k < n; k++) { const a = base + i * w + k, b = a + 1, c = a + w, d = c + 1; out.push(a, b, c, b, d, c); }
  };
  const amp = RELIEF[S.bark] * Math.pow(S.r / 0.33, 0.6), nr = Math.max(3, S.roots || 3), sd = S.seed;
  /** flare and buttresses at the foot, ridges of bark above */
  const shape = (a: number, y: number, r0: number) => { const fl = Math.exp((-Math.max(0, y) / (S.r * 2.6 + 0.05)) * 2), bt = Math.pow(0.5 + 0.5 * Math.cos(a * nr + sd + 1.1 * Math.sin(a * 2 + sd)), 1.6); let r1 = r0 * (1 + fl * (0.18 + 0.62 * bt)) * (1 + 0.035 * Math.sin(a * 3 + y * 1.3 + sd) + 0.02 * Math.sin(a * 5 - y * 2.1)); if (!lod && amp) { const c = Math.cos(a) * S.r, s = Math.sin(a) * S.r; const f = S.bark === 5 ? 9 : S.bark === 2 ? 16 : 26 - 10 * Math.min(1, S.r), fy = S.bark === 5 ? 5 : S.bark === 2 ? 3 : 2.6; const w = vn(c * 6 + sd, y * 1.7, s * 6) * 0.10; const e = Math.abs(vn((c + w) * f, y * fy + sd, (s + w) * f) * 2 - 1); const k = S.bark === 2 ? Math.max(0, 1 - y / 2) : 1; r1 += amp * k * (Math.min(1, e * 2.2) - 0.65); } return r1; };
  for (const q of t.T) {
    if (q.o === 0) { const L0 = q.p[q.p.length - 1][1], n = lod === 0 ? Math.min(96, Math.max(24, Math.round((S.r * 6.28) / 0.028))) : seg[0]; const P: V[] = []; const ys: number[] = []; if (lod === 0) { for (let y = -0.4; y < Math.min(L0, 4.2); y += y < 1 ? 0.07 : 0.11) ys.push(y); for (let i = 1, y0 = Math.min(L0, 4.2), c = Math.max(1, Math.ceil((L0 - 4.2) / 0.45)); i <= c && L0 > 4.2; i++) ys.push(lerp(y0, L0, i / c)); if (L0 <= 4.2) ys.push(L0); } else { ys.push(-0.4, 0, 0.12, 0.35, 0.8); const c = lod === 1 ? 9 : 6; for (let i = 1; i <= c; i++) ys.push(lerp(0.8, L0, i / c)); }
      const on = (y: number): V => { if (y <= 0) return [q.p[0][0], y, q.p[0][2]]; const f = Math.min(0.9999, y / L0) * (q.p.length - 1), i = Math.floor(f), a = q.p[i], b = q.p[i + 1]; return [a[0] + (b[0] - a[0]) * (f - i), y, a[2] + (b[2] - a[2]) * (f - i)]; }; for (const y of ys) P.push(on(y)); const ra = (i: number) => { const y = ys[Math.round(i * (ys.length - 1))]; return q.r1 + (q.r0 - q.r1) * Math.pow(1 - Math.min(1, Math.max(0, y / L0)), 0.85); }; tube(P, ra, n, q, 235, R.idx, shape); continue; }
    const s = seg[q.o]; if (!s || (lod === 1 && q.o === 2 && q.r0 < 0.008)) continue; const pts = lod && q.o < 4 ? q.p.filter((_, i) => i % 2 === 0 || i === q.p.length - 1) : q.p; const big = q.o === 1; tube(pts, (z) => (q.r1 + (q.r0 - q.r1) * Math.pow(1 - z, 0.85)) * (big ? 1 + 0.45 * Math.exp(-z * 14) : 1), big && q.r0 > 0.1 && !lod ? 12 : s, q, big ? 200 : q.o === 4 ? 210 : 165, big || q.o === 4 ? R.idx : late, null);
  }
  if (S.shape === 'pollard') { const p = t.T[0].p[t.T[0].p.length - 1], n = lod ? 8 : 20, m = lod ? 5 : 12, b0 = R.pos.length / 3; for (let i = 0; i <= m; i++) for (let k = 0; k <= n; k++) { const a = ((k % n) / n) * 6.28318, e = -Math.PI / 2 + (i / m) * Math.PI, x = Math.cos(e) * Math.cos(a), y = Math.sin(e), z = Math.cos(e) * Math.sin(a); const g = S.r * (1.25 + 0.5 * vn(x * 2.6 + 5, y * 2.6, z * 2.6)); R.pos.push(p[0] + x * g, p[1] + y * g * 0.8, p[2] + z * g); R.nor.push(q8(x), q8(y), q8(z), 0); R.uv.push(a * S.r, y * 0.6); R.b.push(S.bark, 190, 0, 0); } for (let i = 0; i < m; i++) for (let k = 0; k < n; k++) { const a = b0 + i * (n + 1) + k, c = a + n + 1; R.idx.push(a, c, a + 1, a + 1, c, c + 1); } }
  R.thin = late.length; R.idx = late.concat(R.idx); return R;
}
export function woodGeo(t: Grown, lod: number) {
  const R = woodRaw(t, lod), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(R.pos, 3)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(R.nor), 4), 3, 0, true)); g.setAttribute('aUv', new THREE.Float32BufferAttribute(R.uv, 2)); g.setAttribute('aB', new THREE.BufferAttribute(new Uint8Array(R.b), 4, true)); g.setIndex(R.idx); g.computeBoundingSphere(); return g;
}

// ------------------------------------------------------------------ the whole set
export const VIEWS = 4, ATL = { c: 10, r: 8, s: touchMode ? 128 : 256 };
export interface Kind { S: Spec; sp: number; R: number; bush: boolean; near: THREE.InstancedBufferGeometry[]; wood: THREE.BufferGeometry[]; crown: THREE.BufferGeometry[] }
export interface TreeSet { kinds: Kind[]; atlas: THREE.Texture; atlasN: THREE.Texture; names: Species[] }
export function buildTrees(r: THREE.WebGLRenderer): TreeSet {
  const W = ATL.c * ATL.s, HH = ATL.r * ATL.s; const mk = () => rt(W, HH, { type: THREE.UnsignedByteType, depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); const at = mk(), an = mk(); at.texture.anisotropy = 4; const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -60, 60), sc = new THREE.Scene(), mode = { value: 0 }, fr = 0.22;
  // every kind is painted from four sides; leaves are stored without colour, so the season can still change them
  const flat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { m: mode, F: { value: fr } }, vertexShader: `attribute vec4 aP; attribute vec4 aO; attribute vec4 aN; attribute vec4 aL; uniform float F; varying vec3 n; varying vec3 c; varying float a; ${BARK_AVG} void main(){ float wd=aO.w<-.5?1.:0.; float rn=abs(aO.w); float k=wd>.5?1.:(aP.w<F?1./sqrt(F):0.); n=normalize(normalMatrix*aN.xyz); c=wd>.5?BKC[int(aL.x*255.+.5)]:vec3(1.)*mix(.82,1.20,rn)*.5; a=wd>.5?0.:max(aN.w,.08); gl_Position=projectionMatrix*modelViewMatrix*vec4(aP.xyz*32.+aO.xyz*2.*k,1.); }`, fragmentShader: 'uniform float m; varying vec3 n; varying vec3 c; varying float a; void main(){ gl_FragColor=m<.5?vec4(sqrt(c),1.):vec4(normalize(n)*.5+.5,a); }' });
  r.setRenderTarget(at); r.setClearColor(0x000000, 0); r.clear(); r.setRenderTarget(an); r.setClearColor(0x8080ff, 0.7); r.clear(); const ac = r.autoClear; r.autoClear = false;
  // Keep the species, measured heights and crown shapes. Group distant leaves
  // into larger clusters before generating vertices, including atlas geometry.
  const kinds = VARS.map((source, i): Kind => {
    const fraction = compact3D ? 0.075 : 0.14;
    const S: Spec = !touchMode ? source : {
      ...source,
      leaves: Math.ceil(source.leaves * fraction),
      leaf: { ...source.leaf, L: source.leaf.L / Math.sqrt(fraction) },
      limbs: Math.max(4, Math.round(source.limbs * .76)),
      subs: Math.max(2, Math.round(source.subs * .56)),
      twigs: Math.max(1, Math.round(source.twigs * .48))
    };
    const t = grow(S), bush = S.sp === 'bush'; const f1 = share(REACH[0] - 2.5), f2 = share(REACH[1] - 2.5), f3 = share(REACH[2] - 2.5); const c1 = crownGeo(t, touchMode ? 3 : 2, f1, 0), c2 = crownGeo(t, 3, f2, 1), c3 = shorter(c2, f3); const R = Math.max(S.crown[0] * 1.28, S.h * 0.52);
    const m = new THREE.Mesh(c2, flat); m.frustumCulled = false; sc.add(m); cam.left = -R; cam.right = R; cam.bottom = 0; cam.top = R * 2; cam.updateProjectionMatrix();
    for (let v = 0; v < VIEWS; v++) { const c = i * VIEWS + v, x = (c % ATL.c) * ATL.s, y = Math.floor(c / ATL.c) * ATL.s; m.rotation.y = -(v * Math.PI) / VIEWS; m.updateMatrixWorld(); for (const [q, tg] of [[0, at], [1, an]] as [number, THREE.WebGLRenderTarget][]) { mode.value = q; tg.viewport.set(x + 2, y + 2, ATL.s - 4, ATL.s - 4); tg.scissor.set(x, y, ATL.s, ATL.s); tg.scissorTest = true; r.setRenderTarget(tg); r.render(sc, cam); tg.scissorTest = false; } }
    sc.remove(m);
    const trunk = woodGeo(t, 1);
    return { S, sp: NAMES.indexOf(S.sp), R, bush, near: leafCloud(t, [0, 1]), wood: [touchMode ? trunk : woodGeo(t, 0), trunk], crown: [c1, c2, c3] };
  });
  r.autoClear = ac; r.setRenderTarget(null); r.setClearColor(0, 1); for (const t of [at, an]) t.viewport.set(0, 0, W, HH); return { kinds, atlas: at.texture, atlasN: an.texture, names: NAMES };
}
