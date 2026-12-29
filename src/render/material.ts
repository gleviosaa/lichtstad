import * as THREE from 'three';
import { G, WORLD_GLSL } from './globals';
import { SHADOW_GLSL, CLOUDSH_GLSL, FOG_GLSL, NOISE_GLSL, RAIN_GLSL, WAVE_GLSL } from './glsl';
import { GLOW_GLSL } from './glows';
import { OVER_GLSL } from './overhead';
import { SPILL_GLSL } from './spill';
import { T, TILE_M } from './textures';

export interface MatHooks {
  name: string;
  params?: THREE.MeshPhysicalMaterialParameters;
  physical?: boolean;
  uniforms?: Record<string, { value: any }>;
  defines?: Record<string, any>;
  vertPars?: string;    // declarations
  vert?: string;        // may modify `transformed` and `objectNormal` (object space)
  vertWorld?: string;   // after vWPos is known
  fragPars?: string;
  surface?: string;     // sets diffuseColor, gRough, gMetal, gAO, gEmi
  normal?: string;      // modifies view-space `normal`
  coat?: string;        // clearcoat strength (physical materials), 0..1
  light?: string;       // extra lighting, may add to reflectedLight
  final?: string;       // before fog, may modify outgoingLight
  noFog?: boolean;
  dry?: boolean;        // rain leaves no trace on it
  puddle?: string;      // GLSL 0..1: hard level ground where water stands (materials that know `paved` need not say so)
  indoor?: boolean;     // can be seen inside closed rooms: lit by the room's lamps there
  /** where the sun shadow is looked up, if not on the surface itself */ sunAt?: string; noShadow?: boolean;
  depthFrag?: string;   // discard logic for the shadow pass
}

const dirLoop = /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow/;
const LFB = THREE.ShaderChunk.lights_fragment_begin.replace(
  'getDirectionalLightInfo( directionalLight, directLight );',
  `getDirectionalLightInfo( directionalLight, directLight );
   directLight.color *= gSunVis;`,
).replace('getPointLightInfo( pointLight, geometryPosition, directLight );', 'getPointLightInfo( pointLight, geometryPosition, directLight ); directLight.color *= bodyShade( vWPos, cameraPosition + ( vec4( pointLight.position, 0. ) * viewMatrix ).xyz );');
void dirLoop;

/** a material may name a shared uniform again (uRain, uWet ...): the second line is dropped, GLSL allows only one */
const once = (own: string, shared: string) => own.replace(/uniform\s+(?:highp |mediump |lowp )?\w+\s+(\w+)\s*;/g, (l, n) => (new RegExp(`uniform[^;]*\\b${n}\\b`).test(shared) ? '' : l));

const VPARS = /* glsl */ `
varying vec3 vWPos; varying vec3 vWNrm; varying float vGround;
uniform float uTime; uniform vec4 uWind; uniform sampler2D uHeightMap; uniform vec3 uPlayer;
${WORLD_GLSL}
float groundH(vec2 xz){return textureLod(uHeightMap,hUV(xz),0.).r;}
`;
const FPARS = /* glsl */ `
varying vec3 vWPos; varying vec3 vWNrm; varying float vGround;
uniform float uTime; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uLampI; uniform float uPower; uniform float uNight; uniform sampler2D uLampMap; uniform vec3 uPlayer; uniform float uWet; uniform float uGlow;
uniform highp sampler2DArray uTexA; uniform highp sampler2DArray uTexB;
${NOISE_GLSL}
${SHADOW_GLSL}
${CLOUDSH_GLSL}
${FOG_GLSL}
${WORLD_GLSL}
${OVER_GLSL}
${RAIN_GLSL}
${WAVE_GLSL}
${GLOW_GLSL}
${SPILL_GLSL}
uniform float uFx; uniform float uPuddle,uRain,uFlash; float gWave=1.,gMirror=0.,gGlz=0.,gSoak=0.; /* gGlz: panes and lacquer, for what the screen can show in them */ /* gSoak: turf and soil drink the rain instead of shining */
float gRough,gMetal,gAO,gSunVis,gSelf,gGlass,gCloud; vec3 gEmi,gSky;
// world position derivatives that stay precise far from the origin
vec3 wDx(){return (vec4(dFdx(-vViewPosition),0.)*viewMatrix).xyz;} vec3 wDy(){return (vec4(dFdy(-vViewPosition),0.)*viewMatrix).xyz;}
vec3 toView(vec3 n){return normalize((viewMatrix*vec4(n,0.)).xyz);}
// tangent-space normal applied with a derivative frame: no tangent attributes needed anywhere
vec3 perturbN(vec3 N,vec3 mapN,vec2 uv){
  vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(uv),s1=dFdy(uv);
  vec3 q1p=cross(q1,N),q0p=cross(N,q0); vec3 T=q1p*s0.x+q0p*s1.x,B=q1p*s0.y+q0p*s1.y;
  float det=max(dot(T,T),dot(B,B)); float sc=det==0.?0.:inversesqrt(det);
  return normalize(T*(mapN.x*sc)+B*(mapN.y*sc)+N*mapN.z);
}
// A second, much finer layer for whatever is close: pores and grit (0), grain (1), brushed and scratched metal (2). m: metres on the surface, mx, my its derivatives.
// Grit is laid at an odd angle to the first layer, so the two never repeat together. far: metres at which it has gone.
void fineLayer(vec2 m,vec2 mx,vec2 my,int kind,float cd,float far,float amt,inout vec3 alb,inout vec2 n,inout float r){
  if(uFx<.5||cd>far) return; float k=smoothstep(far,far*.35,cd)*amt; float sc=kind==1?${(2.9 / TILE_M[T.wood]).toFixed(3)}:kind==2?${(1.7 / TILE_M[T.leather]).toFixed(3)}:${(4.3 / TILE_M[T.dirt]).toFixed(3)}; mat2 R=kind==0?mat2(.921,.390,-.390,.921):mat2(1.); float L=kind==1?${T.wood}.:kind==2?${T.leather}.:${T.dirt}.;
  vec3 q=vec3(R*m*sc,L); vec2 dx=R*mx*sc,dy=R*my*sc; vec4 b=textureGrad(uTexB,q,dx,dy); float h=textureGrad(uTexA,q,dx,dy).a; vec2 g=b.rg*2.-1.;
  n+=(kind==0?transpose(R)*g:g)*k*(kind==0?.42:kind==1?.30:.10); alb*=1.+(h-.5)*k*(kind==0?.55:kind==1?.30:.12); r=clamp(r-(h-.5)*k*.22,.05,1.); }
vec3 bumpN(vec3 N,float h,float k){ vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition); vec3 r1=cross(sy,N),r2=cross(N,sx);
  float d=dot(sx,r1); vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2)*k; return normalize(abs(d)*N-g); }
vec3 lampLight(vec3 wp,vec3 nW){
  vec4 l=texture(uLampMap,wUV(wp.xz));
  // the map is wide and soft: a steeper curve gives back pools of light with dark between them, and the warmth of the lamps
  float h=max(wp.y-vGround,0.); return l.rgb*l.rgb*l.rgb*2.3*uLampI*gWave*exp(-h*h*.024)*(.62+.38*nW.y)+spillAt(wp,h,nW.y)*(uNight*uPower);
}
// lit windows, signs and lamps follow the story's wave of light without their shaders knowing it
#define uPower (uPower*gWave)
`;

/** lamps of a closed room: GGX + Lambert per lamp, cube shadow for the first */
const INDOOR = /* glsl */ `
uniform float uIn; uniform int uInN; uniform vec4 uInP[14]; uniform vec3 uInC[14]; uniform vec3 uInA; uniform highp samplerCube uInCube; uniform vec4 uInK;
float inShadow(vec3 wp,vec3 n){ vec3 v=wp+n*.045-uInP[0].xyz; float d=length(v); vec3 a=normalize(abs(v.y)<.9*d?cross(v,vec3(0.,1.,0.)):cross(v,vec3(1.,0.,0.))),b=normalize(cross(v,a)); float s=0.; float ph=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); float w=.006*d+.012;
  for(int i=0;i<9;i++){ float r=sqrt((float(i)+.5)/9.)*w,q=float(i)*2.39996+ph; float z=texture(uInCube,v+a*cos(q)*r+b*sin(q)*r).r*uInK.x; s+=smoothstep(.0,.05+.004*d,z+.05+.012*d-d); } return s/9.; }
void roomLight(vec3 wp,vec3 n,vec3 ng,vec3 v,vec3 dif,vec3 f0,float rough,float ao,inout vec3 oD,inout vec3 oS){
  float a2=max(rough*rough,.006); a2*=a2; float nv=max(dot(n,v),.03);
  for(int i=0;i<uInN;i++){ vec3 l=uInP[i].xyz-wp; float r=uInP[i].w,d2=dot(l,l); if(d2>r*r) continue; float d=sqrt(d2); l/=d; float nl=dot(n,l); if(nl<=0.) continue; float w=1.-d2*d2/(r*r*r*r); w=w*w/(d2+.12); if(i==0&&uInK.y>.5) w*=inShadow(wp,ng); if(w<1e-5) continue;
    vec3 c=uInC[i]*w*nl; vec3 h=normalize(l+v); float nh=max(dot(n,h),0.),q=nh*nh*(a2-1.)+1.; float D=a2/(3.1416*q*q),k=sqrt(a2)*.5; float V=.25/((nl*(1.-k)+k)*(nv*(1.-k)+k)); vec3 F=f0+(1.-f0)*pow(1.-max(dot(h,v),0.),5.); oD+=c*dif*.3183*mix(1.,ao,.6); oS+=c*F*min(D*V,30.)*ao; } }
`;
/**
 * Rain on every surface: porous things turn dark, everything turns smooth, level hard ground collects water.
 * Roofs, bridges and shelters keep dry what lies beneath them; walls get less than the ground.
 */
function wetCode(h: MatHooks) {
  if (h.dry) return ''; const own = /\bpaved\b/.test((h.fragPars || '') + (h.surface || '')); const pud = h.puddle ?? (own ? 'paved' : '0.');
  return `if(uWet>.004${h.indoor ? '&&uIn<.5' : ''}){ float up=saturate(nG.y); float w=uWet*(1.-smoothstep(.05,.6,gSky.z))*mix(.42,1.,up); float por=saturate((gRough-.22)*1.7)*(1.-gMetal); vec3 wc=diffuseColor.rgb; diffuseColor.rgb=mix(wc,wc*mix(vec3(1.),wc,.35)*.62,w*por);
        roughnessFactor=mix(roughnessFactor,clamp(roughnessFactor*.42,.14,.5),w*(.35+.65*up)*(1.-.9*gSoak)); float pd=w*smoothstep(.985,.9985,nG.y)*(${pud}); if(pd>.01){ float far=smoothstep(60.,220.,length(vViewPosition)); float p=mix(puddleAt(vWPos.xz,uPuddle),uPuddle*.35,far)*pd; vec3 fl=nG; if(uRain>.01) { vec2 rg=rainRings(vWPos.xz,uTime,uRain*.9)*(1.-smoothstep(14.,34.,length(vViewPosition))); fl=normalize(nG+vec3(-rg.x,0.,-rg.y)*.30); }
        normal=normalize(mix(normal,toView(fl),clamp(p*1.1,0.,.985))); normal=normalize(mix(normal,toView(nG),w*.45)); roughnessFactor=mix(roughnessFactor,.035,p); diffuseColor.rgb*=1.-.45*p; gAO=mix(gAO,1.,p); gMirror=max(gMirror,saturate(max(p,w*.52*(${pud})))); } nW=inverseTransformDirection(normal,viewMatrix); }`;
}
export function hookShader(shader: any, h: MatHooks, isDepth = false) {
  Object.assign(shader.uniforms, G, h.uniforms || {});
  if (h.surface) h.surface = h.surface.replace('*uWet*paved', '*0.*paved').replace('float damp=paved*uWet;', 'float damp=0.;'); // the ground's own puddles from before the weather
  let v: string = shader.vertexShader, f: string = shader.fragmentShader;
  v = v.replace('void main() {', `${VPARS}\n${h.vertPars || ''}\nvoid main() {`);
  if (!isDepth) {
    // position first: some displacement code also rewrites the normal
    v = v.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n#include <begin_vertex>\n${h.vert || ''}`)
      .replace('\t#include <begin_vertex>\n\t#include <morphtarget_vertex>', '\t#include <morphtarget_vertex>');
  } else {
    v = v.replace('#include <begin_vertex>', `vec3 objectNormal=normal;\n#include <begin_vertex>\n${h.vert || ''}`);
  }
  const world = `
    vec4 wP=vec4(transformed,1.);
    #ifdef USE_INSTANCING
      wP=instanceMatrix*wP;
    #endif
    wP=modelMatrix*wP; vWPos=wP.xyz; vGround=0.;`;
  v = v.replace('#include <project_vertex>', `#include <project_vertex>\n${world}\n${isDepth ? '' : `vGround=groundH(vWPos.xz); vWNrm=inverseTransformDirectionG(transformedNormal);`}\n${h.vertWorld || ''}`);
  if (!isDepth) v = v.replace('void main() {', `vec3 inverseTransformDirectionG(vec3 d){return normalize((vec4(d,0.)*viewMatrix).xyz);}\nvoid main() {`);
  shader.vertexShader = v;

  if (isDepth) {
    f = f.replace('void main() {', `varying vec3 vWPos; varying vec3 vWNrm; varying float vGround; uniform float uTime;\n${NOISE_GLSL}\n${h.fragPars && h.depthFrag ? '' : ''}${h.depthFrag ? extractPars(h) : ''}\nvoid main() {`);
    f = f.replace('#include <map_fragment>', `#include <map_fragment>\n${h.depthFrag || ''}`);
    shader.fragmentShader = f;
    return;
  }
  f = f.replace('void main() {', `${FPARS}\n${h.indoor ? INDOOR : ''}\n${once(h.fragPars || '', FPARS + (h.indoor ? INDOOR : ''))}\nvoid main() {\n gRough=roughness; gMetal=metalness; gAO=1.; gEmi=vec3(0.); gSunVis=1.; gSelf=1.; gGlass=0.; gCloud=1.; gSky=vec3(1.,.8,0.); gWave=waveK(vWPos.xz);`);
  f = f.replace('#include <color_fragment>', `#include <color_fragment>\n${h.surface || ''}`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gRough,.04,1.);')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gMetal;')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${h.normal || ''}\nvec3 nW=inverseTransformDirection(normal,viewMatrix);
      vec3 nG=normalize(vWNrm)*(dot(vWNrm,nW)<0.?-1.:1.); gCloud=cloudShadow(vWPos,uSunDir); gSky=skySeen(vWPos,nG);
      ${h.noShadow ? 'gSunVis=gCloud;' : `gSunVis=sunShadow(${h.sunAt || 'vWPos'},nG)*gCloud*gSelf;`}
      ${h.indoor ? 'if(uIn>.5) gSunVis=0.;' : ''}
      ${wetCode(h)}`)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gEmi;')
    .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${h.coat ? `material.clearcoat*=saturate(${h.coat});` : ''}`)
    .replace('#include <lights_fragment_begin>', LFB)
    .replace('#include <aomap_fragment>', `
      { float aoS=saturate(pow(saturate(dot(geometryNormal,geometryViewDir))+gAO,exp2(-16.*material.roughness-1.))-1.+gAO);
        // the share of sky that houses and roofs leave free; what they hide sends back a little warm light of its own
        vec3 skyT=${h.indoor ? 'uIn>.5?vec3(1.):' : ''}gSky.x*mix(vec3(1.10,1.,.87),vec3(1.,1.,.985),uCloudB.x)+(1.-gSky.x)*mix(vec3(.24,.215,.19),vec3(.222,.216,.208),uCloudB.x); reflectedLight.indirectDiffuse*=gAO*skyT; reflectedLight.indirectSpecular*=aoS*mix(.42,1.,gSky.x);
        ${h.indoor ? 'if(uIn>.5){ reflectedLight.indirectDiffuse=uInA*gAO*(.75+.25*nW.y)*material.diffuseContribution; reflectedLight.indirectSpecular=uInA*.35*aoS*material.specularColorBlended; vec3 oD=vec3(0.),oS=vec3(0.); roomLight(vWPos,nW,normalize(vWNrm)*(dot(vWNrm,nW)<0.?-1.:1.),normalize(cameraPosition-vWPos),material.diffuseContribution,material.specularColorBlended,material.roughness,gAO,oD,oS); reflectedLight.directDiffuse+=oD; reflectedLight.directSpecular+=oS; } else {' : ''}
        // sunlight thrown back by the ground in front of this spot, and the street lamps from their baked map
        vec3 bounce=uSunCol*max(uSunDir.y,0.)*gSky.y*gCloud*vec3(.080,.073,.061)*saturate(.52-.5*nW.y);
        reflectedLight.indirectDiffuse+=(lampLight(vWPos,nW)+bounce+uFlash*vec3(.75,.88,1.15)*gSky.x*(.6+.4*nW.y))*gAO*material.diffuseContribution;
        if(uGlowN>.5) glowLight(vWPos,nW,normalize(cameraPosition-vWPos),material.diffuseContribution,material.specularColorBlended,material.roughness,reflectedLight.directDiffuse,reflectedLight.directSpecular);
        ${h.indoor ? '}' : ''}
        reflectedLight.directDiffuse*=1.-gGlass; reflectedLight.indirectDiffuse*=1.-gGlass;
        ${h.light || ''} gGlz=max(gGlz,max(gGlass,${h.coat ? `(${h.coat})*.55` : '0.'})); }`)
    .replace('#include <opaque_fragment>', `${h.final || ''}\n#include <opaque_fragment>
      #ifdef OPAQUE
        // alpha tells the later passes how much of this light came from everywhere (and may be darkened by corners) and how much straight from the sun
        { vec3 lw=vec3(.2126,.7152,.0722); float dI=dot(reflectedLight.indirectDiffuse+reflectedLight.indirectSpecular,lw),dD=dot(reflectedLight.directDiffuse+reflectedLight.directSpecular+totalEmissiveRadiance,lw); gl_FragColor.a=clamp(dI/max(dI+dD,1e-5),0.,1.)*.98+(gGlz>.04&&gMirror<.03&&uFx>1.5&&distance(vWPos,cameraPosition)<70.?32.+floor(saturate(gGlz)*31.):floor(saturate(gMirror)*31.)); }
      #endif`)
    .replace('#include <fog_fragment>', h.noFog ? '' : h.indoor ? 'if(uIn>.5){ float fd=1.-exp(-distance(vWPos,cameraPosition)*uInK.z); gl_FragColor.rgb=mix(gl_FragColor.rgb,uInA*.55,fd); } else gl_FragColor.rgb=applyAtmos(gl_FragColor.rgb,vWPos,cameraPosition);' : 'gl_FragColor.rgb=applyAtmos(gl_FragColor.rgb,vWPos,cameraPosition);');
  // One pixel that is no number (a drop of rain seen edge-on, a zero-length direction) would grow into a black block in the blurring passes. The bits
  // are looked at directly: the graphics driver is free to optimise isnan() away.
  f = f.replace('#include <dithering_fragment>', `#include <dithering_fragment>\n{ uvec4 nb=floatBitsToUint(gl_FragColor)&0x7f800000u; if(any(equal(nb,uvec4(0x7f800000u)))){ uvec3 db=floatBitsToUint(diffuseColor.rgb)&0x7f800000u; gl_FragColor=vec4(any(equal(db,uvec3(0x7f800000u)))?vec3(.05):diffuseColor.rgb*.3,min(opacity,.5)); } gl_FragColor.rgb=min(gl_FragColor.rgb,vec3(900.)); }`);
  shader.fragmentShader = f;
}
const extractPars = (h: MatHooks) => (h as any).depthPars || '';

const CHUNK_HAS_ITD = /inverseTransformDirection/.test(THREE.ShaderChunk.common);

export function makeMat(h: MatHooks & { depthPars?: string }) {
  const M = h.physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const m = new M(h.params || {}) as THREE.MeshPhysicalMaterial;
  m.name = h.name;
  if (h.defines) m.defines = { ...(m.defines || {}), ...h.defines };
  m.onBeforeCompile = (s: any) => {
    hookShader(s, h);
    if (!CHUNK_HAS_ITD) s.fragmentShader = s.fragmentShader.replace('vec3 toView(', 'vec3 inverseTransformDirection(in vec3 dir,in mat4 matrix){return normalize((vec4(dir,0.)*matrix).xyz);}\nvec3 toView(');
  };
  m.customProgramCacheKey = () => h.name;
  const d = new THREE.MeshDepthMaterial({ side: h.params?.side ?? THREE.FrontSide });
  d.name = h.name + '-depth';
  d.onBeforeCompile = (s: any) => hookShader(s, h, true);
  d.customProgramCacheKey = () => h.name + '-depth';
  (m as any).depthMat = d;
  return m;
}

