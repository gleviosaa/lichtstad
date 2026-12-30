import { touchMode } from '../core/touch-mode';
import { free } from '../core/free';
import { leanTexture } from '../render/lean';
import * as THREE from 'three';
import { makeMat } from '../render/material';
import { labels } from './shopfronts';
import { displays } from './display';
import { OPEN_GLSL } from '../render/spill';
import { T, TILE_M } from '../render/textures';
import { G, NX, NZ } from '../render/globals';
import real from './real.json';

const f3 = (v: number) => { const t = String(+v.toFixed(3)); return /[.e]/.test(t) ? t : t + '.'; }, v4 = (a: number[]) => `vec4(${a.map(f3).join()})`, list = (n: string, f: (r: (typeof real.rows)[number]) => number[]) => `const vec4 ${n}[${real.rows.length}]=vec4[${real.rows.length}](${real.rows.map((r) => v4(f(r))).join()});`;
/** Style 15: facades taken from photographs of the real building, one row each (see tools/geo/real.py). The red byte of a wall says which row its foot has, `nx` which row follows above height `z`. */
const REAL_WALL = list('RT', (r) => [...r.t, T[r.L as keyof typeof T]]), REAL_GRID = list('RG', (r) => r.g) + list('RW', (r) => r.w) + list('RF', (r) => [...r.fc, r.of]) + list('RX', (r) => [...r.x, r.a]);
const REAL_ZONE = list('RZ', (r) => [r.z || 999, r.nx, r.m, 0]);

const tl = (n: keyof typeof T) => (1 / TILE_M[T[n]]).toFixed(5);
/** Which wall a building gets, from its construction era and three random bytes it shares with its terrace. */
/** paint and material of a wall from its style and the three numbers of its building; the rays of photo mode read it too */
export const WALL_GLSL = /* glsl */ `
${REAL_WALL}
void wallMat(int st,vec3 c,out int L,out vec3 t){
  if(st==15){ vec4 r=RT[clamp(int(c.r*255.+.5),0,${real.rows.length - 1})]; L=int(r.a+.5); t=r.rgb; return; }
  const vec3 B[12]=vec3[12](vec3(.285,.128,.082),vec3(.345,.168,.102),vec3(.225,.102,.070),vec3(.380,.205,.125),vec3(.185,.088,.066),vec3(.320,.182,.122),vec3(.470,.350,.225),vec3(.420,.290,.185),vec3(.520,.425,.300),vec3(.225,.148,.110),vec3(.150,.106,.086),vec3(.300,.228,.175));
  L=${T.brick}; int i=int(c.x*5.99); if(st==2) i=int(c.x*7.99); else if(st==3) i=3+int(c.x*8.99); else if(st==4) i=int(c.x*11.99); else if(st==5) i=c.x<.5?9+int(c.x*5.99):int(c.x*7.99); t=B[clamp(i,0,11)]*(.88+.30*c.z);
  if(st==0&&c.y>.70){ L=${T.plaster}; t=mix(vec3(.72,.68,.58),vec3(.80,.80,.78),c.z); } else if(st==1&&c.y>.93){ L=${T.plaster}; t=vec3(.76,.74,.68); }
  else if(st==3&&c.y>.86){ L=${T.concrete}; t=vec3(.62,.60,.55); } else if(st==4&&c.y>.84){ L=${T.plaster}; t=mix(vec3(.75,.72,.62),vec3(.78,.79,.80),c.z); }
  else if(st==5){ if(c.y>.80){ L=${T.plaster}; t=vec3(.76,.76,.75); } else if(c.y>.70){ L=${T.zinc}; t=vec3(.16,.17,.18); } }
  else if(st==6){ if(c.y<.48){ L=${T.zinc}; t=mix(vec3(.42,.44,.46),vec3(.60,.61,.60),c.z); if(c.x>.72) t=vec3(.10,.13,.17); } else if(c.y>.80){ L=${T.concrete}; t=vec3(.60,.59,.56); } }
  else if(st==7){ L=c.y<.5?${T.concrete}:(c.y<.8?${T.plaster}:${T.brick}); if(L!=${T.brick}) t=mix(vec3(.50,.49,.46),vec3(.70,.70,.68),c.z); if(c.z>.997&&c.y>.6) t=vec3(.92,.92,.90); /* the white factories: Witte Dame, Lichttoren */ }
  else if(st==9){ L=${T.slate}; t=vec3(1.); }
  else if(st==10){ L=${T.zinc}; t=c.x<.33?vec3(.62,.65,.67):(c.x<.66?vec3(.50,.52,.53):vec3(.115,.12,.125)); }
  else if(st==11){ L=${T.concrete}; t=vec3(.80,.78,.73); }
  else if(st==12){ L=${T.brick}; t=vec3(.345,.150,.095)*(.92+.2*c.z); }
  else if(st==13){ L=${T.plaster}; t=vec3(.335,.345,.335); }
  else if(st==14){ L=${T.plaster}; t=c.z<.7?vec3(.80,.79,.75):vec3(.26,.29,.31); }
  else if(st==8){ if(c.y<.38){ L=${T.wood}; t=mix(vec3(.10,.085,.07),vec3(.32,.23,.15),c.z); } else if(c.y>.88){ L=${T.concrete}; t=vec3(.55); } }
}
`;
const WALL = /* glsl */ `
float gCur;
// evening light behind window c (bay, storey) of house sd. Two bays share a household: somebody is home or not, rooms differ, some draw the curtains, some watch television. Offices keep zones on, stairwells burn from top to bottom.
vec3 winLight(vec2 c,float sd,bool office,float floors){
  gCur=0.; if(office){ float z=h13(vec3(floor((c.x+floor(sd*7.))/5.),c.y,sd)),a=h12(c+sd*3.1); float on=z<.30?step(.14,a):step(.94,a); return mix(vec3(.78,.90,1.),vec3(1.,.86,.66),step(.62,h12(vec2(sd*5.3,z))))*on*(.50+.9*z+.25*a); }
  if(floors>3.5&&mod(c.x+floor(sd*5.),9.)==4.) return vec3(1.,.93,.76)*.50;
  vec2 f=vec2(floor((c.x+floor(sd*3.))*.5),c.y); float hh=h12(f*1.31+sd*1.7); vec3 q=h33(vec3(c*1.7,sd+2.)); if(hh>.58) return q.x>.94?vec3(1.,.58,.25)*.14:vec3(0.); if(q.x<.22) return vec3(0.);
  if(q.x>.93) return vec3(.30,.47,1.)*(.24+.09*sin(uTime*2.3+q.y*40.)+.07*sin(uTime*7.1+q.z*30.));
  float tp=fract(hh*17.3+q.z*.45); vec3 w=tp<.34?vec3(1.,.50,.19):tp<.72?vec3(1.,.66,.35):tp<.92?vec3(1.,.82,.58):vec3(.90,.95,1.); gCur=step(.70,q.z); return w*(.15+1.05*q.y*q.y); }
vec3 farLight(vec2 c,float sd,bool office,float floors){ vec3 l=winLight(c,sd,office,floors); return l*mix(vec3(1.),mix(vec3(.50,.36,.24),vec3(.42,.20,.14),step(.5,h12(c+sd))),gCur); }
${WALL_GLSL}float lk(int L){ return L==${T.slate}?.5:L==${T.brick}?${tl('brick')}:(L==${T.concrete}?${tl('concrete')}:(L==${T.plaster}?${tl('plaster')}:(L==${T.wood}?${tl('wood')}:(L==${T.zinc}?${tl('zinc')}:.4)))); }
`;
// An R8 glyph atlas keeps 1,200+ individual businesses in the existing building draw call.
// The first ten cells are reserved for address digits. The rest are indexed by streamed geometry.
const half=touchMode?.5:1,columns=13,cellW=312,cellH=40,rows=Math.ceil((labels.length+10)/columns);
let _s: THREE.Texture | null = null;
export function signs() {
  if (_s) return _s;
  const c=document.createElement('canvas'); c.width=columns*cellW*half;c.height=rows*cellH*half;
  const x=c.getContext('2d')!;x.scale(half,half);x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';
  const fonts=['700 31px Helvetica Neue, Arial','bold 31px Georgia','500 32px Futura, Arial','italic bold 30px Georgia','600 30px Gill Sans, Arial'];
  [...'0123456789',...labels].forEach((name,i)=>{
    const brand=['C&A','HEMA','De Bijenkorf','Primark','Albert Heijn'].includes(name);
    x.font=i<10?'700 34px Arial':brand?fonts[0]:fonts[i%fonts.length];
    const title=name==='De Bijenkorf'?'de Bijenkorf':name==='Primark'?'P R I M A R K':name;
    x.fillText(title,(i%columns+.5)*cellW,(Math.floor(i/columns)+.5)*cellH+1,cellW-22);
  });
  const a=x.getImageData(0,0,c.width,c.height).data,mask=new Uint8Array(a.length/4);
  for(let i=0;i<mask.length;i++)mask[i]=a[4*i+3];
  free(a);
  const t=leanTexture(new THREE.DataTexture(mask,c.width,c.height,THREE.RedFormat)); t.anisotropy=4;
  t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.needsUpdate=true;
  return _s=t;
}
const NEAR = /* glsl */ `
varying vec2 vUV; flat varying vec4 vI; flat varying vec4 vC; flat varying vec2 vS; vec3 tsN; vec2 tuv; float gRf; uniform sampler2D uSigns; uniform sampler2D uShow;
${WALL}
${REAL_GRID}${REAL_ZONE}
${OPEN_GLSL}
float bx(vec2 p,vec2 h,float w){ vec2 q=clamp((h-abs(p))/w+.5,0.,1.); return q.x*q.y; }
float ln(float d,float h,float w){ return clamp((h-abs(d))/w+.5,0.,1.); }
// cell i of the sign sheet; q -0.5..0.5 inside the cell, y up
float glyph(float i,vec2 q,vec2 gx,vec2 gy){
  if(max(abs(q.x),abs(q.y))>.49)return 0.;
  vec2 sz=vec2(${columns}.,${rows}.);
  vec2 tc=vec2(mod(i,sz.x),floor(i/sz.x))+.5+vec2(q.x,-q.y);
  return textureGrad(uSigns,tc/sz,gx/sz,gy/sz).r;
}
// picture of a shop at metres m (from the left, up from the floor); o = corner of the picture on the sheet, cs = its size
/** somebody standing indoors, q in metres from the feet: head, shoulders, coat, legs */
vec4 folk(vec2 q,float s,float w){ float H=1.62+.18*h11(s); q.y/=H/1.72; if(abs(q.x)>.45||q.y>1.85||q.y<0.) return vec4(0.); float hd=length((q-vec2(.015,1.60))*vec2(1.25,1.))-.115; float wd=mix(.20,.165,smoothstep(.95,1.12,q.y))+.045*smoothstep(1.18,1.36,q.y)-.17*smoothstep(1.36,1.50,q.y); float bd=max(abs(q.x)-wd,max(q.y-1.52,.80-q.y)); float lg=max(abs(abs(q.x)-.085)-.075+.02*(.8-q.y),q.y-.84); float m=1.-smoothstep(-w,w,min(hd,min(bd,lg))); vec3 c=h33(vec3(floor(s*13.),3.,7.)); vec3 co=mix(vec3(.07,.09,.13),c*c*.6+.03,step(.45,c.x)); vec3 col=q.y>1.45?mix(vec3(.45,.29,.20)*(.5+.7*c.y),vec3(.06,.04,.03),smoothstep(1.60,1.66,q.y+abs(q.x)*.4)):q.y>.84?co*(1.-.3*smoothstep(.05,.2,abs(q.x))):vec3(.05,.055,.075); return vec4(col,m); }
vec4 showPic(vec2 o,vec2 cs,vec2 m,vec2 gx,vec2 gy,float k){ if(m.y<.004||m.y>2.39) return vec4(0.); vec2 a=vec2(fract(m.x/6.4)*.996+.002,1.-m.y/2.4),s=cs/vec2(6.4,2.4)*k,t=o+a*cs; return textureGrad(uShow,vec2(t.x,1.-t.y),gx*s,gy*s); }
float digit(float d,vec2 q,vec2 gx,vec2 gy){ vec2 k=vec2(.1,1.);return glyph(d,q*k,gx*k,gy*k); }

`;
// panes mirror the sky and the houses across the street
const REFL = /* glsl */ `
if(gGlass>.01){ vec3 rv=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix); vec3 env=getIBLRadiance(geometryViewDir,geometryNormal,.05);
  float az=atan(rv.z,rv.x)*9.+dot(vWPos.xz,vec2(.11,.07)); float cell=floor(az),hh=h11(cell*1.31+3.); float top=(.10+.34*hh)*(1.-smoothstep(3.,26.,vWPos.y-vGround)*.75); float blk=smoothstep(.012,-.012,rv.y-top)*step(-.02,rv.y);
  vec2 wq=abs(fract(vec2(az*3.,rv.y*26.))-.5); float win=smoothstep(.30,.24,wq.x)*smoothstep(.34,.28,wq.y); vec3 bc=mix(vec3(.20,.10,.07),vec3(.42,.39,.34),step(.6,h11(cell+9.))); vec3 opp=mix(bc,bc*.25+vec3(.02),win)*(uSunCol*.055+vec3(.05)*(1.-uNight*.95))+smoothstep(.36,.10,wq.x)*smoothstep(.40,.12,wq.y)*step(.76,h12(vec2(floor(az*3.),floor(rv.y*26.))))*mix(vec3(1.,.55,.25),vec3(1.,.80,.58),h11(floor(az*3.)*1.7))*uNight*uPower*(.03+.13*h11(floor(az*3.)+floor(rv.y*26.)*7.)); // other people's windows, dim and soft in the pane
  vec3 street=vec3(.105,.100,.098)*(uSunCol*.060+vec3(.05)*(1.-uNight*.95))+lampLight(vWPos,vec3(0.,1.,0.))*.10; float gnd=smoothstep(.01,-.03,rv.y); vec3 refl=mix(mix(env,opp,blk),street*(.8+.4*step(.5,fract(az*.31))),gnd);
  reflectedLight.indirectSpecular+=refl*gGlass*gRf; }`;
const SURF = /* glsl */ `
int kind=int(vI.x+.5), st=int(vI.y+.5); int fl=int(vC.a*255.+.5); vec3 N0=normalize(vWNrm); float cd=distance(cameraPosition,vWPos); float n1=fbm2(vec2(vWPos.x+vWPos.z,vWPos.y*.35)*.35); tsN=vec3(0.,0.,1.); tuv=vUV; gMetal=0.; gRf=.13;
if(kind==1||kind==2){ // roofs: real colour from the aerial photo, real tiles from the material library
  bool fr=(fl&4)!=0; int L=kind==1?${T.pantile}:${T.gravel}; vec3 rc=vC.rgb*vC.rgb*.80; float lum=dot(rc,vec3(.3,.6,.1)); rc=mix(vec3(lum)*vec3(1.05,1.,.94),rc,kind==1?.95:.35); if(kind==1){ rc=mix(rc,vec3(lum)*vec3(1.12,.98,.88),.35*step(rc.r,rc.g)); } if(kind==1&&vI.y>5.5){ L=${T.zinc}; }
  tuv=vUV*(kind==1?(L==${T.zinc}?${tl('zinc')}:.62):${tl('gravel')}); vec4 a=texture(uTexA,vec3(tuv,float(L))),b=texture(uTexB,vec3(tuv,float(L))); vec3 mean=textureLod(uTexA,vec3(.5,.5,float(L)),10.).rgb; float d=dot(a.rgb*a.rgb,vec3(.33))/max(dot(mean*mean,vec3(.33)),.02);
  diffuseColor.rgb=max(rc,vec3(.018))*mix(d,1.,smoothstep(60.,300.,cd)*.6)*(.82+.36*n1); tsN.xy=(b.rg*2.-1.)*mix(kind==1?1.:.5,.25,smoothstep(30.,160.,cd)); gRough=kind==1?min(b.b,.78):.93; gAO=mix(b.a,1.,.3); if(L==${T.zinc}) gMetal=.4; float w=max(fwidth(vUV.x),fwidth(vUV.y));
  if(kind==1&&L==${T.pantile}){ vec2 tc=floor(vUV*vec2(3.72,3.1)); float th=h12(tc+vI.z*91.); diffuseColor.rgb*=1.+(th-.5)*.42*smoothstep(.30,.06,w); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.35,1.05,.82),step(.965,th)*smoothstep(.2,.05,w)); // odd replaced tiles
    float rg=ln(vUV.y-vS.y+.09,.11,w)*step(3.,vS.x); diffuseColor.rgb*=1.-.30*rg; gAO*=1.-.35*ln(vUV.y-vS.y+.24,.035,w); }
  if(kind==2){ float sm=1.-bx(fract(vec2(vUV.x,vUV.y)/vec2(1.05,9.))-.5,vec2(.49,.4985),w/1.05); diffuseColor.rgb*=1.-.16*sm*smoothstep(.25,.05,w); float pd=smoothstep(.56,.72,fbm2(vWPos.xz*.16)); diffuseColor.rgb*=1.-.18*pd; gRough=mix(gRough,.55,pd*.4); }
  float moss=smoothstep(.55,.78,fbm2(vWPos.xz*.55+vWPos.y*.6))*(N0.z<.1?1.:.45); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.085,.040),moss*.38*(kind==1?1.:.6));
  if(kind==1&&(fl&64)!=0){ // solar panels on roofs that face the sun
    vec2 ps=vec2(1.02,1.68); vec2 nP=floor((vec2(min(vS.x,11.5),vS.y)-vec2(1.4,1.3))/ps); nP=min(nP,vec2(5.,2.)); vec2 o0=(vec2(min(vS.x,11.5),vS.y)-nP*ps)*.5; vec2 q=(vUV-o0)/ps; if(nP.x>0.&&nP.y>0.&&q.x>0.&&q.y>0.&&q.x<nP.x&&q.y<nP.y){ vec2 f=(fract(q)-.5)*ps; float fr2=1.-bx(f,ps*.5-.022,w); vec2 g=abs(fract(fract(q)*vec2(6.,10.))-.5); float gl=max(ln(g.x-.5,.03,w*6.),ln(g.y-.5,.02,w*6.))*smoothstep(.05,.01,w); diffuseColor.rgb=mix(mix(vec3(.006,.010,.028),vec3(.12),gl*.4),vec3(.20,.21,.22),fr2); gRough=mix(.12,.4,fr2); tsN=vec3(0.,0.,1.); gAO=1.; } }
} else if(kind==4){ vec4 a=texture(uTexA,vec3(vUV*.33,float(${T.plaster}))); diffuseColor.rgb=vC.rgb*vC.rgb*a.rgb*a.rgb; gRough=.62; float str=vn2(vec2((vWPos.x-vWPos.z)*3.1,vWPos.y*.18)); diffuseColor.rgb*=1.-.28*smoothstep(.45,.95,str); diffuseColor.rgb*=N0.y>.5?.82:1.; gAO=N0.y<-.5?.6:1.; }
else if(kind==6){ float w=fwidth(vUV.y)+1e-4; float s=fract(vUV.y*11.); float lv=bx(vUV-vS*.5,vS*.5-.09,w)*step(abs(N0.y),.5)*smoothstep(.06,.02,w); diffuseColor.rgb=vC.rgb*vC.rgb*(.80+.3*n1); diffuseColor.rgb*=mix(1.,.25+.9*s,lv); tsN.y=lv*(s-.5)*.7; gRough=.45; gMetal=.35; }
else if(kind==7){ float w=max(fwidth(vUV.x),fwidth(vUV.y))+1e-4; if(st==0){ vec2 q=vec2(vUV.x/1.72,vUV.y/1.08); vec2 f=(fract(q)-.5)*vec2(1.72,1.08); float fr2=1.-bx(f,vec2(.838,.52),w); vec2 g=abs(fract(fract(q)*vec2(10.,6.))-.5); float gl=max(ln(g.x-.5,.02,w*6.),ln(g.y-.5,.03,w*6.))*smoothstep(.05,.01,w); diffuseColor.rgb=mix(mix(vec3(.006,.010,.028),vec3(.12),gl*.4),vec3(.30,.31,.33),fr2*smoothstep(.6,.1,w)); gRough=mix(.12,.4,fr2); }
  else if(st==1){ float gl=bx(vUV-vS*.5,vS*.5-.07,w); diffuseColor.rgb=mix(vC.rgb*vC.rgb,vec3(.012,.014,.016),gl); gRough=mix(.5,.05,gl); gGlass=gl; gEmi=vec3(1.,.68,.36)*gl*step(.7,h11(vI.z*127.+floor(vWPos.x*.5)))*uNight*uPower*.8; }
  else { float br=ln(vUV.x,.03,w)+ln(vUV.x-vS.x,.03,w)+ln(vUV.x-vS.x*.5,.02,w); diffuseColor.rgb=mix(vec3(.115,.150,.150),vec3(.40),clamp(br,0.,1.)); gRough=.08; gGlass=.55*(1.-clamp(br,0.,1.)); gRf=.20; } }
else if(kind==10){
  vec2 q=vUV/vS;
  float printSeed=floor(vI.z*127.+.5);
  vec3 c=vec3(.026,.036,.048);
  if(st==2){
    float bulb=1.-smoothstep(.19,.28,length(vec2(fract(vUV.x*5.)-.5,(q.y-.5)*.51)));
    c=mix(c,vec3(1.,.72,.3),bulb);
    gEmi=c*bulb*(.82+2.*uNight);
  }else{
    // Original abstract city posters, printed onto recessed backlit panels.
    vec3 paper=mix(vec3(.87,.285,.081),vec3(.042,.463,.59),h11(printSeed));
    c=mix(paper,vec3(.012,.026,.067),q.y);
    vec2 sun=(q-vec2(.29+.39*h11(printSeed+3.),.63))*vec2(.53,1.);
    c=mix(c,vec3(.99,.78,.43),1.-smoothstep(.114,.119,length(sun)));
    float tower=floor(q.x*13.);
    float height=.22+.27*h11(tower+printSeed);
    if(q.y<height){
      c=vec3(.013,.023,.042);
      c+=vec3(.97,.41,.13)*step(.64,h12(floor(q*vec2(39.,63.))))*
         step(.44,fract(q.x*39.))*step(.47,fract(q.y*63.));
    }
    if(q.y<.19)c=paper*.15;
    if(q.y<.13&&q.y>.06)c+=vec3(.82,.76,.62)*step(.16,fract(q.y*65.))*step(abs(q.x-.5),.31+.1*h11(floor(q.y*65.)));
    gEmi=c*(.48+.85*uNight);
  }
  diffuseColor.rgb=c;gRough=.25;gGlass=.14;gRf=.07;
}
else if(kind==9){
  vec3 enamel=vC.rgb*vC.rgb;
  vec2 m=vUV-vS*.5;
  float aa=max(fwidth(vUV.x),fwidth(vUV.y))+.0001;
  float id=128.*float(st)+floor(vI.z*127.+.5)+10.;
  float th=min(vS.y*.96,(vS.x-.08)/8.);
  vec2 scale=vec2(.125,1.)/max(.02,th);
  float letters=glyph(id,m*scale,dFdx(m)*scale,dFdy(m)*scale);
  float rim=1.-bx(m,vS*.5-.023,aa);
  float pale=step(.44,dot(enamel,vec3(.21,.72,.07)));
  vec3 ink=mix(vec3(.98,.94,.83),vec3(.012,.017,.021),pale);
  diffuseColor.rgb=mix(enamel*(.9+n1*.18),ink,letters)*(1.-.6*rim);
  gRough=.34; gMetal=.13; gAO=.93;
  gEmi=(ink*letters*(1.-pale)+enamel*.14)*(.65+uNight*1.55)*(.28+.72*uPower);
}
else if(kind==8){ float w=fwidth(vUV.x)+1e-4; float sd=mod(floor(vI.z*127.+.5),3.); float sp=sd<1.?0.:smoothstep(-w*4.,w*4.,abs(fract(vUV.x/.36)-.5)-.25); vec3 c=vC.rgb*vC.rgb; diffuseColor.rgb=mix(c,vec3(.62,.60,.54),sp)*(.85+.25*n1); gRough=.95; if(N0.y<-.3){ diffuseColor.rgb*=.8; gEmi=diffuseColor.rgb*uSunCol*.045; } }
else {
  int L; vec3 tint; vec3 cIn=vC.rgb; int rr=0; float vz=0.,zt=999.; if(st==15){ rr=int(vC.r*255.+.5); for(int k=0;k<3;k++){ if(vUV.y<RZ[rr].x) break; vz=RZ[rr].x; rr=int(RZ[rr].y+.5); } zt=RZ[rr].x; cIn.r=float(rr)/255.; } wallMat(st,cIn,L,tint); float u=vUV.x,v=vUV.y,W=vS.x,H=vS.y,seed=floor(vI.z*127.+.5); vec2 px=dFdx(vUV),py=dFdy(vUV); float w=max(length(vec2(px.x,py.x)),length(vec2(px.y,py.y)))*.9+1e-4; vec3 rn=vC.rgb; bool conc=L==${T.concrete};
  // ---- the window grid (detail.ts places real geometry on the same grid)
  float fh=2.85,bay=3.,ww=1.7,wh=1.45,sill=.85,fr=.065,rec=.11,tr=.0; float mu=1.; vec3 fc=vec3(.80,.79,.74); float lint=0.; bool shop=(fl&16)!=0,front=(fl&1)!=0;
  if(st==0){ fh=3.45;bay=1.95;ww=1.05;wh=1.95;sill=.72;mu=1.;tr=.66;rec=.15;lint=.22;fc=rn.z>.75?vec3(.035,.09,.06):vec3(.80,.79,.74); }
  else if(st==1){ fh=2.95;bay=2.65;ww=1.75;wh=1.45;sill=.85;mu=2.;tr=.70;rec=.10;lint=.21; }
  else if(st==2){ fh=2.85;bay=3.1;ww=2.2;wh=1.5;sill=.8;mu=1.;rec=.09;lint=.21; }
  else if(st==3){ fh=2.75;bay=3.0;ww=2.35;wh=1.4;sill=.82;mu=1.;tr=.74;rec=.10;fc=rn.z>.5?vec3(.78,.77,.73):vec3(.17,.10,.055); }
  else if(st==4){ fh=2.85;bay=2.7;ww=1.5;wh=1.5;sill=.8;mu=1.;rec=.12;lint=.21;fc=rn.x>.5?vec3(.78):vec3(.20,.24,.27); }
  else if(st==5){ fh=3.05;bay=2.35;ww=1.2;wh=2.25;sill=.28;mu=0.;rec=.20;fc=vec3(.045,.048,.052); }
  else if(st==6){ fh=4.6;bay=5.2;ww=4.4;wh=1.2;sill=2.5;mu=3.;rec=.10;fc=vec3(.10,.11,.12); }
  else if(st==7){ fh=3.35;bay=rn.x<.5?1.8:3.6;ww=bay-.42;wh=2.15;sill=.62;mu=rn.x<.5?0.:1.;rec=.24;fc=vec3(.07,.075,.08); }
  else if(st==9){ fh=4.4;bay=5.2;ww=4.7;wh=3.;sill=.3;mu=2.;rec=.25;fc=vec3(.05,.055,.05); }
  else if(st==10){ fh=3.6;bay=rn.x<.33?1.45:(rn.x<.66?1.2:2.4);ww=bay-.07;wh=2.86;sill=.12;mu=0.;rec=.05;fc=rn.x<.66?vec3(.40,.42,.43):vec3(.03,.032,.034); }
  else if(st==11){ fh=2.62;bay=2.18;ww=bay-.30;wh=2.28;sill=.17;mu=1.;rec=.30;fc=vec3(.10,.105,.11); }
  else if(st==12){ fh=5.2;bay=5.6;ww=.95;wh=1.55;sill=2.55;mu=1.;tr=.6;rec=.24;lint=.24;fc=vec3(.62,.60,.54); }
  else if(st==13){ fh=99.;bay=6.5;ww=.13;wh=max(.4,H-3.4);sill=1.7;mu=0.;rec=.20;fc=vec3(.04); }
  else if(st==14){ fh=9.;bay=1.0;wh=H-.26;sill=.13;mu=0.;rec=.05;fr=.05; }
  bool off=st==10||st==7||st==6||st==9; int rm=0; vec4 rx=vec4(0.); if(st==15){ vec4 a=RG[rr],b=RW[rr],c=RF[rr]; fh=a.x;bay=a.y;ww=a.z;wh=a.w;sill=b.x;mu=b.y;rec=b.z;tr=b.w;fc=c.rgb;off=c.a>.5;rm=int(RZ[rr].z+.5);rx=RX[rr];lint=0.; if(vz>0.){ shop=false;front=false; } }
  if(st<10) ww*=.92+.16*rn.y; float nf=max(1.,floor(H/fh+.35)); if(H<2.1||st==8) nf=0.; if(shop&&nf>0.)nf=min(nf,max(1.,floor(H/2.63))); if(st==14) nf=1.; float fH=nf>0.?H/nf:3.; float nb=max(1.,floor(W/bay+.25)); if(W>3.6&&W<6.6&&nb<2.) nb=2.; if(W<1.5&&st<14) nf=0.; float bw=W/max(nb,1.); if(st==10){ nf=60.; fH=3.6; } ww=st==10?bw-.07:(st==11?bw-.30:(st==14?bw-.045:min(ww,bw-.36))); if(st==6&&!front&&rn.z<.6) nf=0.; if((fl&2)!=0) nf=0.;
  if(st==15&&nf>0.){ float Hz=min(H,zt)-vz; nf=Hz<1.6||fh>50.?0.:max(1.,floor(Hz/fh+.35)); fH=nf>0.?Hz/nf:3.; ww=RG[rr].z>0.?min(RG[rr].z,bw-.10):bw+RG[rr].z; if(W<1.5) ww=max(bw+.1,.4); wh=wh>0.?min(wh,fH-sill-.1):fH+wh; }
  if(kind!=0) nf=0.;
  float cj=floor((v-vz)/fH),ci=clamp(floor(u/bw),0.,nb-1.); vec2 q=vec2(u-(ci+.5)*bw,v-vz-cj*fH); float rs=h12(vec2(ci+seed*3.1,cj*7.3+seed)); bool on=nf>0.&&cj>=0.&&cj<nf&&v>vz&&(rm!=4||h12(vec2(ci*1.7+seed,cj*3.1))<rx.a)&&(st!=9||cj<.5&&front)&&st!=13&&(st!=12||mod(ci,2.)<.5||cj>.5); if(st==12&&nb<4.) on=false; float door=0.; vec3 dc=vec3(0.); float atc=0.; bool balc=false;
  if(nf>0.&&st!=14&&v>H&&(fl&4)!=0&&W>5.){ q=vec2(u-W*.5,v-H); on=q.y<2.4; ww=min(ww,1.0); wh=1.05; sill=.55; ci=0.; cj=nf; atc=1.; } // attic window in the gable
  else if(on&&cj>.5&&(fl&32)!=0&&(nb<5.5||mod(ci,2.)<.5)){ balc=true; sill=.03; wh=min(2.28,fH-.32); mu=1.; tr=0.; lint=0.; ww=max(ww,min(1.7,bw-.36)); }
  if(on&&cj<.5&&front&&atc<.5&&st!=14){ float per=W<7.5?nb:(st<=3?3.:4.); float di=mod(seed,2.)<.5?0.:per-1.; if(shop){ ww=bw-.22;wh=fH-1.05;sill=.30;mu=bw>3.?1.:0.;tr=.82;fc=rn.y<.5?vec3(.035):vec3(.06,.05,.04);rec=.28; if(mod(ci,3.)==1.){ sill=.02; wh=fH-.77; } }
    else if((st<7||st==12&&ci==floor(nb*.5))&&(st==12||mod(ci,per)==di)&&nb>1.){ door=1.; ww=1.02; wh=min(2.62,fH-.18); sill=.05; rec=.20; mu=0.; float k=h11(seed*1.7+ci); dc=k<.22?vec3(.018,.070,.040):(k<.42?vec3(.02,.045,.13):(k<.58?vec3(.20,.028,.024):(k<.75?vec3(.58,.56,.50):(k<.88?vec3(.03):vec3(.30,.18,.08))))); } }
  vec2 hs=vec2(ww,wh)*.5; vec2 p=q-vec2(0.,sill+hs.y);
  // ---- wall material; courses stand upright over openings and under the eaves
  float s2=on&&door<.5&&lint>0.?bx(p-vec2(0.,hs.y+lint*.5),vec2(hs.x+(st==0?.10:.0),lint*.5),w):0.; float sol=0.; if(L==${T.brick}){ if(st==1||st==2||st==4) sol=step(.5,s2); if(st<=1&&nf>0.&&atc<.5&&v<H) sol=max(sol,step(abs(v-H+.36),.107)); if(st==1) sol=max(sol,step(abs(v-.53),.107)); if(st==12) sol=step(.5,s2); }
  float sc=conc?.23:L==${T.wood}?.72:lk(L),T2=float(conc?${T.plaster}:L); vec2 wu=vec2(u,v); if(sol>.5){ wu=wu.yx; px=px.yx; py=py.yx; } vec3 tc=vec3(wu*sc,T2); vec4 a=textureGrad(uTexA,tc,px*sc,py*sc),b=textureGrad(uTexB,tc,px*sc,py*sc); tuv=vec2(u,v)*sc; vec3 base=a.rgb*a.rgb*tint; vec2 nn=b.rg*2.-1.; if(sol>.5) nn=nn.yx; tsN.xy=nn*mix(1.,.4,smoothstep(30.,140.,cd)); gRough=b.b; gAO=b.a; if(L==${T.zinc}) gMetal=.35; if(L==${T.wood}){ tsN.xy*=.35; gAO=mix(gAO,1.,.35); }
  if(L==${T.brick}){ vec2 bc=wu/vec2(.21333,.064); bc.y=floor(bc.y); bc.x=floor(bc.x+.5*mod(bc.y,2.)); float bh=h12(bc+seed); float bk=smoothstep(.055,.014,w); float isB=smoothstep(.25,.6,a.a); base*=mix(vec3(1.),mix(vec3(.80,.79,.80),vec3(1.20,1.19,1.16),bh)*(bh>.93?vec3(.60,.60,.70):vec3(1.)),bk*isB); base*=.90+.22*vn2(vec2(u*.55+seed,v*1.9)); }
  if(conc){ // cast and precast concrete: fine sand, small voids, true joints; no planks
    float nr=smoothstep(.02,.004,w); base*=.80*(1.+(vn2(vec2(u,v)*85.)-.5)*.20*nr); vec2 vc=vec2(u,v)*9.; float vo=h12(floor(vc)+seed); vec2 vq=fract(vc)-.5-(vec2(h12(floor(vc)+7.),h12(floor(vc)+3.))-.5)*.6; float pit=step(.80,vo)*smoothstep(.09*vo,.05*vo,length(vq))*nr; base*=1.-.45*pit; gAO*=1.-.4*pit; tsN.xy*=.22; gAO=mix(gAO,1.,.6); gRough=.86;
    vec2 pn=(st==7||st==11||st==3||st==15)&&nf>0.?vec2(bw,fH):vec2(3.6,2.4); vec2 pj=vec2(u,v)/pn+(st==7&&nf>0.?vec2(0.,0.):vec2(.0)); vec2 pc=floor(pj+(st==11?vec2(.5):vec2(0.))); vec2 je=abs(fract(pj+.5)-.5)*pn; float jl=max(ln(je.x,.007,w),ln(je.y,.007,w))*min(1.,.03/w+.25); base*=(.93+.14*h12(pc+seed*1.3)); base*=1.-.55*jl; gAO*=1.-.4*jl; }
  if(uFx>.5&&cd<17.&&st!=9&&st!=10&&st!=14){ vec2 gx=dFdx(vUV),gy=dFdy(vUV); fineLayer(vUV,gx,gy,L==${T.wood}?1:L==${T.zinc}?2:0,cd,17.,L==${T.plaster}?.6:1.,base,tsN.xy,gRough); }
  if(uFx>.5&&cd<80.&&nf<.5&&!shop&&W>3.6&&H>2.3&&v<2.5&&(st<8||(st==8&&!front))){ float gs=h12(vec2(seed*1.7+floor(W*3.),7.)); if(gs<.22){ float x0=.2+(W-3.5)*fract(gs*41.),lx=u-x0; if(lx>0.&&lx<3.2){ float k=floor(gs*18.18); vec4 g4=showPic(vec2(floor(k*.5)*.5,.9),vec2(.5,.1),vec2(lx+mod(k,2.)*3.2,v),px,py,1.); float worn=.80-.35*vn2(vec2(u,v)*6.); base=base*(1.-g4.a*worn)+g4.rgb*worn*.62; gRough=mix(gRough,.62,g4.a*worn); } } }
  if(uFx>.5&&cd<90.&&(L==${T.brick}||L==${T.plaster}||conc)){ // what years do to one house and not to the next: salt that blooms out of the brick, green on the side the sun never reaches, soot under ledges, a patch laid later
    float yr=h11(seed*.713+float(st)*3.1),kf=smoothstep(90.,45.,cd); vec2 wq=vec2(u+seed*7.,v); float a1=vn2(wq*vec2(.42,.55)),a2=vn2(wq*vec2(2.1,2.9)+5.),bl=a1*.62+a2*.38; float low=smoothstep(2.6,.2,v);
    if(L==${T.brick}){ float salt=smoothstep(.60,.80,bl+low*.10)*(.25+.75*yr)*step(.35,yr); base=mix(base,base*.62+vec3(.115,.112,.104),salt*.34*kf); float pa=step(.86,h12(floor(vec2(u/1.9+seed,v/1.1))))*step(.55,yr)*smoothstep(.0,.05,.42-max(abs(fract(u/1.9+seed)-.5),abs(fract(v/1.1)-.5))); base=mix(base,base*vec3(1.16,1.02,.90)+.010,pa*.55*kf); }
    float north=smoothstep(.1,.85,-N0.z); float alg=smoothstep(.50,.78,bl+low*.22)*north*(.35+.65*yr); base=mix(base,vec3(dot(base,vec3(.33)))*vec3(.72,.88,.48),alg*.55*kf); gRough=mix(gRough,.95,alg*.5);
    base*=1.-.17*kf*yr*smoothstep(.45,.75,vn2(wq*vec2(.9,.35)+17.)); }
  float str=vn2(vec2((vWPos.x-vWPos.z)*2.7,vWPos.y*.16)); base*=(.84+.30*n1)*(1.-.16*smoothstep(.55,.95,str)); float hg=max(v,0.); base*=1.-.30*smoothstep(1.0,.0,hg+n1*.9-.3); base=mix(base,vec3(.070,.082,.040),smoothstep(.55,.0,hg+n1*.7-.2)*(N0.z<.1?.34:.12)); { float tp=nf>0.&&st!=10&&st!=14?smoothstep(1.3,.0,H-v)*step(v,H):0.; base*=1.-tp*(conc||L==${T.plaster}?.30:.14)*smoothstep(.35,.85,vn2(vec2(u*5.5,v*.22))); }
  if(st>=3&&st<=7&&W>16.&&v<H){ float eu=abs(u-(floor(u/12.)*12.+6.)); float ej=ln(eu,.009,w)*min(1.,.03/w+.2); base*=1.-.7*ej; }
  if(kind==0){
    vec3 U=vec3(N0.z,0.,-N0.x); vec3 V=normalize(vWPos-cameraPosition); vec3 d=vec3(dot(V,U),V.y,max(-dot(V,N0),.06));
    float cov=on&&ww>.3?bx(p,hs,w):0.; float fade=smoothstep(.35,1.1,w/min(bw,fH)*2.2);
    // trims on the wall plane: lintels, sills, floor bands, plinth, downpipes
    if(on&&door<.5&&!balc&&st!=14){ float s1=bx(p+vec2(0.,hs.y+.033),vec2(hs.x+.05,.033),w); vec3 sc1=st==11||st==15?base*.8:st==12?vec3(.42,.39,.34):st>=5?vec3(.10):(st==1||st==2?vec3(.12,.10,.09):vec3(.46,.44,.40)); base=mix(base,sc1,s1); tsN.xy*=1.-s1; gAO=mix(gAO,1.,s1); gAO*=1.-.35*ln(p.y+hs.y+.10,.035,w)*step(abs(p.x),hs.x+.05); if(s2>0.&&st==0){ base=mix(base,vec3(.50,.47,.41)*(.85+.25*n1),s2*.9); tsN.xy*=1.-s2*.8; gAO=mix(gAO,1.,s2*.8); } else base*=1.-.10*s2; }
    if(on&&st!=10&&st!=14&&door<.5&&!balc){ float bl=-(p.y+hs.y+.07); if(bl>0.){ float ed=exp(-pow((abs(p.x)-hs.x+.01)/.055,2.)); float sk=smoothstep(.30,.80,vn2(vec2(u*11.+seed,v*.4)))*smoothstep(hs.x+.10,hs.x-.02,abs(p.x)); base*=1.-min(.55,(ed*.8+sk*.45))*exp(-bl*1.9)*(conc||L==${T.plaster}?.62:.34); } }
    if((st==3&&rn.z>.45||st==7&&!conc)&&nf>1.){ float bd=ln(abs(v-round(v/fH)*fH),.13,w)*step(.5,v/fH); base=mix(base,vec3(.46,.45,.42)*(.8+.3*n1),bd*.9); tsN.xy*=1.-bd; gAO=mix(gAO,1.,bd); } if(st==3&&on&&rn.y<.42&&door<.5&&cj>=0.&&!balc){ float pn=bx(p+vec2(0.,hs.y+sill*.5),vec2(hs.x,sill*.5-.08),w); vec3 pc=rn.x<.3?vec3(.10,.15,.21):(rn.x<.55?vec3(.50,.48,.43):(rn.x<.8?vec3(.12,.18,.13):vec3(.24,.10,.06))); base=mix(base,pc*(.86+.2*n1),pn); tsN.xy*=1.-pn; gAO=mix(gAO,1.,pn); gRough=mix(gRough,.55,pn); }
    if(st<=3&&v<.42){ float pl=smoothstep(.42+w,.42-w,v); base=mix(base,vec3(.17,.155,.145)*(.7+.5*n1),pl*.75); }
    if(L==${T.brick}&&st>=1&&v<1.){ vec2 wq=vec2((fract(u/.96)-.5)*.96,v-.62); base*=1.-.8*bx(wq,vec2(.006,.03),w)*smoothstep(.02,.006,w); } // open joints that let the cavity breathe
    if(front&&st<=4&&W>4.&&v<H-.12&&w>.05){ float dp=ln(u-.16,.042,w); base=mix(base,vec3(.30,.31,.32),dp); }
    // Dark metal shop lintel and a warm pool of downlight below each projecting fascia.
    if(shop&&cj<.5&&on){
      float top=fH-v;
      float band=1.-smoothstep(.68-w,.68+w,top);
      base=mix(base,vec3(.034,.039,.043)*(.82+.34*n1),band);
      gRough=mix(gRough,.38,band);tsN.xy*=1.-band;
      gAO*=1.-.48*exp(-abs(top-.68)*13.);
      gEmi+=vec3(.88,.68,.39)*exp(-abs(top-.63)*26.)*uNight*uPower;
    }
    if(st==9&&(cj>.5||!front)){ // Gio Ponti: vertical ribs of glazed tiles, pointed slits scattered like a score
      vec2 tl=vec2(.155,.31); float cx2=floor(u/tl.x); vec2 tq=vec2(fract(u/tl.x),fract(v/tl.y+.5*mod(cx2,2.))); vec2 td=vec2(cx2,floor(v/tl.y+.5*mod(cx2,2.))); float tn=h12(td+seed); float jt=1.-bx((tq-.5)*tl,tl*.5-.006,w); jt*=1.-smoothstep(.02,.06,w); vec3 gc=mix(vec3(.030,.105,.070),vec3(.066,.155,.110),tn)*(.80+.38*vn2(vec2(u*.35,v*.22))); base=mix(gc,vec3(.05,.06,.05),jt*.75); base=mix(base,vec3(.042,.128,.084)*(.85+.3*vn2(vec2(u*.2,v*.12))),smoothstep(.022,.07,w)); float rb=(tq.x-.5)*2.; tsN=normalize(vec3(rb*.42*smoothstep(.045,.010,w)+(tn-.5)*.05,(h12(td+3.)-.5)*.05,1.)); gRough=.16+.25*jt; gAO=1.-.4*jt; gMetal=0.;
      // straight slits side by side in groups, a hexagon or a flat panel here and there, pale seams from roof to street
      vec2 g=vec2(4.6,3.5); vec2 gi=floor(vec2(u,v)/g); float r1=h12(gi*1.7+seed),r2=h12(gi*3.3+9.),r3=h12(gi*5.1+4.); vec2 gp=vec2(u,v)-(gi+vec2(.5,.52+.10*(r3-.5)))*g; float gn=floor(1.+r2*4.99),gk=clamp(floor(gp.x/.62+gn*.5),0.,gn-1.)-(gn-1.)*.5; float sx=gp.x-gk*.62,up=step(.5,gi.y);
      float s1=step(r1,.70)*up,inS=s1*ln(sx,.12,w)*ln(gp.y,1.15,w),fr3=s1*ln(sx,.17,w)*ln(gp.y,1.21,w)-inS; vec2 hq=abs(gp-vec2((r2-.5)*1.6,0.)); float hx=step(.70,r1)*step(r1,.84)*up*(1.-smoothstep(-w,w,max(hq.x*.866+hq.y*.5,hq.y)-.56)); float pn=step(.84,r1)*up*ln(gp.x,.85,w)*ln(gp.y+.5,.30,w); float sm=ln(mod(u,9.2)-4.6,.10,w);
      vec3 pale=vec3(.47,.50,.47); base=mix(base,pale,clamp(fr3+hx+pn+sm,0.,1.)); base=mix(base,vec3(.25,.29,.28),inS); float fl=clamp(inS+fr3+hx+pn+sm,0.,1.); gRough=mix(gRough,.30,fl); tsN=mix(tsN,vec3(0.,0.,1.),fl); gAO=mix(gAO,1.,fl); gEmi+=vec3(1.,.72,.38)*inS*uNight*uPower*(.5+.9*r2); }
    if(rm==6){ float rb=fract(u/.30)-.5; base*=.72+.5*smoothstep(.5,.0,abs(rb))*smoothstep(.12,.03,w)+.25*smoothstep(.03,.12,w); tsN.x+=rb*.5*smoothstep(.06,.02,w); }
    if(st==10&&nf>0.){ float cp=ln(v-cj*fH-3.24*fH/3.6,.32,w); vec3 pc=rn.x<.33?vec3(.10,.125,.14):(rn.x<.66?mix(vec3(.13,.24,.26),mix(vec3(.38,.34,.11),vec3(.30,.12,.08),step(.8,rs)),step(.62,rs)):vec3(.03,.034,.038)); base=mix(base,pc,cp*.94); gRough=mix(gRough,.16,cp); tsN.xy*=1.-cp; gAO=mix(gAO,1.,cp); gMetal*=1.-cp; }
    if(st==11&&nf>0.){ float fr3=max(ln(q.x-bw*.5,.15,w),max(ln(q.x+bw*.5,.15,w),max(ln(q.y,.16,w),ln(q.y-fH,.16,w)))); base*=mix(.86,1.04,fr3); }
    if(st==12){ float bd=max(ln(v-H+.62,.09,w),ln(v-1.05,.07,w)); base=mix(base,vec3(.50,.46,.40)*(.85+.3*n1),bd); tsN.xy*=1.-bd*.8; }
    if(st==13){ vec2 pq=vec2(u,v)/.72,pc=floor(pq); float jt=1.-bx((fract(pq)-.5)*.72,vec2(.356),w); jt*=min(1.,.02/w+.1); float tn=h12(pc+floor(seed)); base*=mix(1.,mix(.70,1.34,tn*tn*.5+tn*.5),1.-smoothstep(.4,1.6,w))*(1.-.5*jt); base*=mix(vec3(1.),vec3(1.05,1.,.90),step(.72,tn)); gRough=mix(.55,.78,tn); if(H>6.&&W>5.){ float sn=max(1.,floor(W/6.5)),sw=W/sn,si=floor(u/sw); float sl=ln(u-(si+.3+.4*h11(si*2.3+seed))*sw,.06,w)*step(1.6,v)*step(v,H-1.5)*step(h11(si*5.1+seed),.75); base=mix(base,vec3(.03,.033,.036),sl); gAO*=1.-.5*sl; } } // square plates of slate, no two alike
    if(on&&uFx>.5&&cd<70.&&door<.5&&st<8){ // rain runs off the ends of a sill and leaves its track down the wall
      float below=-hs.y-p.y; if(below>.03&&below<1.5){ float e=abs(abs(p.x)-hs.x-.02)+(vn2(vec2(v*3.,seed+ci))-.5)*.05; float run=smoothstep(.07,.01,e)*.9+smoothstep(.55,.9,vn2(vec2(u*9.+seed,v*.5)))*.35*step(abs(p.x),hs.x); base*=1.-.38*run*exp(-below*1.7)*(.35+.65*h11(seed*1.3+ci))*smoothstep(70.,40.,cd); } }
    if(on&&door>.5&&w<.03){ vec2 dl=p-vec2(hs.x+.27,.22); // house number and the lamp beside the door
      float no=1.+mod(seed*7.+ci*2.,97.); float pl=bx(dl,vec2(.085,.065),w); base=mix(base,mix(vec3(.025,.05,.14),vec3(.70),step(.5,h11(seed+2.))),pl); vec2 k=vec2(1./.075,1./.10); vec3 ink=h11(seed+2.)<.5?vec3(.8):vec3(.02); float dg=no>9.5?max(digit(floor(no/10.),(dl+vec2(.031,0.))*k,px*k,py*k),digit(mod(no,10.),(dl-vec2(.031,0.))*k,px*k,py*k)):digit(no,dl*k,px*k,py*k); base=mix(base,ink,dg*pl); tsN.xy*=1.-pl; gAO=mix(gAO,1.,pl); vec2 lm=p-vec2(hs.x+.27,.62); float lb=smoothstep(.075+w,.075-w,length(lm*vec2(1.,.8))); base=mix(base,vec3(.55,.55,.52),lb); float lo=step(h11(seed*3.3+ci),.72)*uNight*uPower; gEmi+=vec3(1.,.72,.42)*lo*(lb*3.2+base*exp(-length(lm)*2.6)*1.6); }
    vec3 col=base; float glass=0.; vec3 emi=vec3(0.);
    if(cov>0.&&fade<.995){
      vec2 p2=p+d.xy/d.z*rec; vec2 ov=abs(p2)-hs; vec3 S=uSunDir; vec3 l=vec3(dot(S,U),S.y,dot(S,N0)); vec2 ps=clamp(p2,-hs,hs)+(l.z>.02?l.xy/l.z*rec:vec2(9.)); float self=bx(ps,hs,.03+w); vec3 inn; float g2=0.; bool shp=shop&&cj<.5;
      if(max(ov.x,ov.y)>0.){ inn=ov.y>ov.x?(p2.y<0.?vec3(.42,.40,.36):base*.45):base*.62; }
      else { vec2 e=hs-abs(p2); float fm=1.-bx(p2,hs-fr,w); float pw=ww/(mu+1.); float xm=(p2.x+hs.x)/pw; if(mu>.5) fm=max(fm,ln((fract(xm+.5)-.5)*pw,fr*.45,w)*step(.5,xm)*step(xm,mu+.5)); if(tr>.0) fm=max(fm,ln(p2.y-hs.y*(2.*tr-1.),fr*.45,w)); if(balc) fm=max(fm,ln(p2.y+hs.y-.12,.12,w)*step(xm,1.)); float pid=floor(xm)+(tr>0.&&p2.y>hs.y*(2.*tr-1.)?7.:0.);
        // the casement sits in a rebate: a fine dark line and a lit edge
        float rb2=1.-bx(p2,hs-fr*.62,w); float rl=(1.-bx(p2,hs-fr*.55,w))-(1.-bx(p2,hs-fr*.42,w)); vec3 fcc=fc*(.90+.14*n1);
        if(door>.5){ float top=step(2.08,p2.y+hs.y); vec2 dq=vec2(p2.x,p2.y+hs.y-1.02); float pan=bx(dq,vec2(.445,1.0),w); float dk=h11(seed+9.+ci); float gl=max(top,dk>.35?bx(dq-vec2(0.,.52),dk>.7?vec2(.27,.32):vec2(.10,.36),w):0.); float line=ln(p2.y+hs.y-2.08,.04,w); vec3 dcol=dc; vec2 pq=vec2(abs(dq.x)-.205,dq.y+.52); float pe=dk>.35?bx(pq,vec2(.15,.36),w)-bx(pq,vec2(.13,.34),w):ln(fract(dq.x*7.)-.5,.03,w*7.); dcol*=1.-.45*clamp(pe,0.,1.); float hl=bx(dq-vec2(0.,-.02),vec2(.13,.028),w); // letter plate, handle, lock, kick plate
          inn=mix(fcc,dcol,pan*(1.-top)); inn=mix(inn,vec3(.42,.41,.38),hl*(1.-.6*ln(dq.y+.02,.008,w))); inn=mix(inn,vec3(.55,.53,.48),max(bx(dq-vec2(.365,-.02),vec2(.012,.085),w),bx(dq-vec2(.335,.02),vec2(.045,.010),w))); inn=mix(inn,vec3(.40),step(dq.y,-.90)*pan*.8); g2=gl*(1.-line)*(1.-fm*top)*(1.-hl); gRough=mix(gRough,.38,cov); }
        else { inn=fcc; inn*=1.-.45*clamp(rl,0.,1.); g2=1.-fm; }
        gRough=mix(gRough,.45,cov*(1.-g2));
        if(g2>0.){ // interior mapping: a furnished room behind every window
          float rw=shp?bw*3.:bw; vec3 R=vec3(rw,fH,shp?6.:4.6); float rx=shp?mod(u,rw):q.x+bw*.5; vec3 pr=vec3(rx+d.x/d.z*rec,q.y+d.y/d.z*rec,0.); vec3 t3=(mix(vec3(0.),R,step(0.,d))-pr)/(d+vec3(1e-5)); t3.z=R.z/d.z; float t=min(min(t3.x,t3.y),t3.z); vec3 h=pr+d*t; float s3=h12(vec2(ci*1.7+seed*5.1,cj+3.)); vec3 wl=mix(vec3(.72,.69,.63),mix(vec3(.45,.54,.55),vec3(.62,.44,.35),step(.6,s3)),step(.45,s3)); if(shp) wl=vec3(.74,.72,.68); vec3 rcq=wl;
          float dl=(1.-uNight)*.9; float fur=0.;
          if(t==t3.y) rcq=d.y<0.?(shp?vec3(.36,.34,.31)*(1.-.25*step(.46,max(abs(fract(h.x*1.6)-.5),abs(fract(h.z*1.6)-.5)))):vec3(.30,.20,.125)*(.86+.28*h12(vec2(floor(h.x*7.),floor(h.z*.8+h11(floor(h.x*7.))*3.))))):vec3(.78); if(t==t3.z&&!shp){ vec2 pc=vec2(abs(h.x-R.x*(.3+.4*rs)),abs(h.y-1.7)); float lay=h12(vec2(ci*2.3+seed,cj*5.+7.)); if(uFx>.5&&cd<46.&&!off){ vec2 b=vec2(h.x-R.x*.5,h.y); vec3 lq=h33(vec3(ci,cj*3.,seed+2.));
              if(lay<.26){ vec2 q3=vec2(b.x+(lq.x-.5)*.8,b.y); if(abs(q3.x)<.85&&q3.y<2.1){ float sh=fract(q3.y/.36),bk=floor(q3.x/.055); rcq=vec3(.23,.15,.09); if(sh>.10&&sh<.62+.3*h12(vec2(bk,floor(q3.y/.36)))&&abs(q3.x)<.80&&h12(vec2(floor(q3.x/.4),floor(q3.y/.36)+seed))>.18) rcq=mix(vec3(.45,.40,.33),h33(vec3(bk,floor(q3.y/.36),3.))*.55+.04,.7); } }
              else if(lay<.50){ if(b.y<.90) rcq=mix(vec3(.62,.60,.56),vec3(.17,.25,.27),step(.55,lq.y))*(1.-.6*ln(fract(b.x/.6)*.6-.3,.006,w*2.)); else if(b.y<.95) rcq=vec3(.16,.13,.11); else if(b.y>1.5&&b.y<2.15&&b.x*(lq.x-.5)<.45) rcq=mix(vec3(.62,.60,.56),vec3(.17,.25,.27),step(.55,lq.y))*(1.-.6*ln(fract(b.x/.6)*.6-.3,.006,w*2.)); else if(b.y<1.5) rcq=vec3(.66,.66,.62)*(1.-.15*step(.46,max(abs(fract(b.x*8.)-.5),abs(fract(b.y*8.)-.5)))); }
              else if(lay<.80){ vec3 so=mix(vec3(.20,.22,.24),mix(vec3(.36,.28,.20),vec3(.17,.27,.24),step(.6,lq.z)),step(.4,lq.z)); if(abs(b.x)<1.05&&b.y<.86&&b.y>.10){ rcq=so*(b.y<.44?1.12:.86)*(1.-.35*ln(abs(b.x)-.02,.008,w*2.)); if(abs(b.x)>.88&&b.y<.62) rcq=so*1.2; if(max(abs(b.x-.52),abs(b.y-.60))<.17) rcq=mix(vec3(.55,.36,.12),vec3(.50,.47,.40),lq.y); } }
              else if(b.y<.78&&abs(b.x)<.75&&(b.y>.71||abs(abs(b.x)-.66)<.035)) rcq=vec3(.30,.19,.10); }
            else lay=1.; if(!(lay>=.26&&lay<.50)&&(lay>=.26||pc.x>1.2)&&max(pc.x*.8,pc.y)<.42) rcq=mix(vec3(.10),h33(vec3(ci,cj,seed))*.7,step(max(pc.x*.8,pc.y),.37)); if(lay>=1.&&h.y<.85&&abs(h.x-R.x*.5)<1.1) rcq=mix(vec3(.10,.10,.12),vec3(.40,.30,.22),rs); }
          float lf=h.z; vec3 spot=vec3(0.);
          if(shp){ // three drawn depths: back wall, furniture, goods by the pane
            float us=floor(ci/3.); int ty=int(vI.w+.5); float fy=float(ty); float sd2=h12(vec2(seed+us*3.7,5.)); float mir=sd2<.5?-1.:1.; vec2 dz=d.xy/d.z; float kz=1./max(d.z*cd,.5);
            const vec3 SW[12]=vec3[12](vec3(.66,.61,.54),vec3(.30,.20,.13),vec3(.80,.74,.62),vec3(.16,.18,.20),vec3(.32,.38,.31),vec3(.76,.76,.73),vec3(.15,.20,.18),vec3(.78,.76,.71),vec3(.70,.66,.59),vec3(.40,.39,.36),vec3(.74,.71,.65),vec3(.68,.64,.58)); if(t==t3.x||t==t3.z) rcq=SW[ty]*(t==t3.x?.85:1.);
            if(t==t3.y&&d.y<0.){ vec3 plank=vec3(.33,.22,.14)*(.82+.32*h12(vec2(floor(h.x*7.),floor(h.z*.8+h11(floor(h.x*7.))*3.)))); vec2 tl=abs(fract(h.xz*1.7)-.5); vec3 tile=vec3(.44,.42,.39)*(1.-.35*step(.485,max(tl.x,tl.y))); rcq=(ty==0||ty==1||ty==6||ty==8||ty==11)?plank:tile; }
            if(t==t3.y&&d.y>0.){ rcq=vec3(.72); vec2 cs=fract(h.xz/vec2(1.3,1.5))-.5; spot=vec3(1.,.90,.74)*smoothstep(.10,.05,length(cs*vec2(1.3,1.5)))*3.; }
            if(t==t3.z){ vec4 c4=showPic(vec2(mod(fy,4.)*.25,(15.+floor(fy/4.))/20.),vec2(.25,1./20.),vec2(h.x*mir+sd2*9.,h.y),px,py,1.+R.z*kz); rcq=mix(rcq,c4.rgb,c4.a); }
            float zm=2.5; vec2 pm=pr.xy+dz*zm; if(h.z>zm&&pm.x>.1&&pm.x<R.x-.1){ vec4 c4=showPic(vec2(mod(fy,4.)*.25,(12.+floor(fy/4.))/20.),vec2(.25,1./20.),vec2(pm.x*mir+sd2*5.+1.,pm.y),px,py,1.+zm*kz); rcq=rcq*(1.-c4.a)+c4.rgb; lf=mix(lf,zm,c4.a); fur=c4.a*.7; spot*=1.-c4.a; }
            float who=h12(vec2(seed*1.9+us,31.)),zp=1.75; if(who<.42*shopOpen(ty,seed)*step(.5,uFx)){ vec2 pp=pr.xy+dz*zp; float sw=.12*sin(uTime*.23+who*70.)+.02*sin(uTime*1.1+who*9.); vec4 m4=folk(pp-vec2(R.x*(.2+1.4*who)+sw,0.),who*71.,w*2.); if(h.z>zp){ rcq=mix(rcq,m4.rgb,m4.a); lf=mix(lf,zp,m4.a); fur=max(fur,m4.a*.7); spot*=1.-m4.a; } }
            float zf=ty==5?.05:.55; vec2 pf=pr.xy+dz*zf; if(h.z>zf&&abs(pf.x-1.5*bw)>.5*bw&&pf.x>.05&&pf.x<R.x-.05){ vec4 c4=showPic(vec2(mod(fy,2.)*.5,floor(fy*.5)/10.),vec2(.5,1./10.),vec2(pf.x*mir+sd2*3.,pf.y),px,py,1.+zf*kz);
            if(ty==0){float variant=h12(vec2(seed,floor(ci)));c4.rgb=mix(c4.rgb,c4.bgr,.68*variant);c4.rgb*=mix(vec3(.83,.91,1.),vec3(1.,.9,.83),sd2);}
            rcq=rcq*(1.-c4.a)+c4.rgb; lf=mix(lf,.4,c4.a); fur=max(fur,c4.a); spot*=1.-c4.a; } }
          vec2 fl=vec2(floor((ci+floor(seed*3.))*.5),cj); vec3 hk=h33(vec3(fl*3.7+1.3,seed+W)); bool home=!shp&&door<.5&&!off; float lamp=0.,lglow=0.,tvs=0.; // two bays belong to one flat
          if(home&&uNight>.02){ vec2 dz=d.xy/d.z; if(hk.x<.36){ float zl=1.7; vec2 q2=pr.xy+dz*zl-vec2(R.x*.5,R.y-.78); if(h.z>zl){ float sy=q2.y/.13; lamp=bx(q2,vec2(.20-.07*sy,.13),w*1.3); rcq=mix(rcq,vec3(.05),ln(q2.x,.006,w)*step(.13,q2.y)*(1.-lamp)); } lglow=exp(-dot(h-vec3(R.x*.5,R.y-.8,zl),h-vec3(R.x*.5,R.y-.8,zl))*.50); }
            else if(hk.x<.74){ float zl=2.6,lx=R.x*(fract(hk.x*37.)<.5?.22:.78); vec2 q2=pr.xy+dz*zl-vec2(lx,1.55); if(h.z>zl){ lamp=bx(q2,vec2(.21-.35*q2.y,.14),w*1.3); rcq=mix(rcq,vec3(.10,.09,.08),max(ln(q2.x,.014,w)*step(-1.5,q2.y)*step(q2.y,-.14),bx(q2+vec2(0.,1.52),vec2(.14,.025),w))); } vec3 dq=h-vec3(lx,1.6,zl); lglow=exp(-dot(dq,dq)*.75)*1.5; } }
          if(home&&uFx>.5&&cd<60.){ float wq=h12(vec2(ci*7.+floor(uTime/47.+hk.z*9.),cj*3.+seed)); if(wq<.13&&uNight>.3){ float zp=1.4+wq*9.; vec2 pp=pr.xy+d.xy/d.z*zp; vec4 m4=folk(pp-vec2(R.x*(.25+3.8*wq)+.16*sin(uTime*.31+wq*90.),0.),wq*311.,w*2.); if(h.z>zp){ rcq=mix(rcq,m4.rgb,m4.a); lf=mix(lf,zp,m4.a); lamp*=1.-m4.a; } } }
          if(home){ // half of the homes keep the sill empty, some have one big plant, some a few pots, few have a row; net curtain below
            vec2 sp=p2+d.xy/d.z*.13; float cx2=floor((sp.x+hs.x)/.31); vec3 g3=h33(vec3(cx2,ci+cj*17.,seed)); float pk=fract(hk.y*7.31); vec2 sq=vec2(fract((sp.x+hs.x)/.31)*.31-.155,sp.y+hs.y-(balc?-9.:.05)); float has=hk.y<.52?0.:step(g3.x,hk.y<.70?.16:hk.y<.90?.34:.72); float pot=bx(sq-vec2(0.,.06),vec2(.052+.02*sq.y,.06),w); float an=atan(sq.x,sq.y-.12); float rr=length(vec2(sq.x*1.15,sq.y-.13)); float lfb=.07+(hk.y<.70?.30:.18)*g3.y+.05*sin(an*9.+g3.z*30.); float leaf=smoothstep(lfb+w,lfb-w,rr)*step(.09,sq.y); vec3 pcq=mix(vec3(.60,.57,.52),vec3(.32,.14,.08),step(.5,g3.z)); if(has>.5){ rcq=mix(rcq,mix(vec3(.05,.11,.03),vec3(.11,.17,.05),vn2(sq*60.))*mix(vec3(.6,.75,.8),vec3(1.35,1.05,.7),pk),leaf); rcq=mix(rcq,pcq,pot); fur=max(leaf,pot); } }
          if(!shp) lf=mix(lf,.2,fur); float pane=shp?shopPane(int(vI.w+.5),seed):1.; float ao=smoothstep(0.,.8,min(min(h.x,R.x-h.x),min(h.y,R.y-h.y)))*.5+.5; ao=mix(ao,1.,fur); float fall=1./(1.+lf*lf*.10); float lon=smoothstep(0.,.3,uNight)*(shp?(.3+.7*uPower)*pane*mix(mix(1.,smoothstep(3.4,.4,lf),.75),1.,smoothstep(.7,1.,pane)):uPower); vec3 lc=shp?mix(vec3(1.,.70,.42),vec3(1.,.90,.76),h12(vec2(seed,floor(ci/3.)+7.))):winLight(vec2(ci,cj),seed,off,nf); if(shp) gCur=0.; vec3 lw=lc*lon*(shp?2.1:hk.x<.74&&home?1.25:2.3); if(home){ float ll=max(max(lc.r,lc.g),lc.b); bool tv=lc.b>lc.r*1.4; if(tv){ lamp=0.; lw=lc*lon*(.7+2.6*exp(-dot(h-vec3(R.x*.5,1.,R.z),h-vec3(R.x*.5,1.,R.z))*.45)); if(t==t3.z) tvs=bx(vec2(h.x-R.x*.5,h.y-1.08),vec2(.56,.32),w*1.5)*lon; } else lw+=lc*lon*lglow*3.2; lamp*=step(.02,ll); } vec3 lit=rcq*ao*(lw+(shp?vec3(1.,.93,.84)*(.84+.86*fall)*(.48+.52*uPower)*(1.-lon):vec3(0.))+uSunCol*(.030+.030*fur)*fall+vec3(.085,.100,.120)*fall*dl)+spot*mix(.35,1.,lon)*uPower*mix(1.,pane*pane,uNight); if(home){ vec3 lh=lc/max(max(lc.r,lc.g),max(lc.b,.02)); lit=mix(lit,lh*(.10+(1.6+1.6*lc.r)*lon),lamp); lit=mix(lit,mix(vec3(.25,.42,.95),vec3(.85,.9,1.),vn2(vec2(h.x*3.+floor(uTime*.7)*5.,h.y*4.)))*(.8+1.1*lc.b*3.),tvs); }
          float cw=.24+.16*s3+.05*sin(pr.y*.8+rs*6.); float cs=(p2.x*(fract(hk.z*13.)<.5?-1.:1.)/hs.x+1.)*.5; float cur=shp||door>.5?0.:max(hk.z<.30?0.:hk.z<.52?smoothstep(.0,.03,cw-(hs.x-abs(p2.x))):hk.z<.72?smoothstep(.0,.02,.26+.22*s3-cs):hk.z<.86?smoothstep(.0,.03,hs.x*(.42+.20*s3)-(hs.x-abs(p2.x))):0.,gCur*lon); float fold=.62+.38*sin(p2.x*58.+3.*vn2(vec2(p2.x*4.,rs*9.))); float ck=fract(hk.z*29.7+.11); vec3 cc=ck<.34?vec3(.66,.62,.56):ck<.50?vec3(.42,.42,.43):ck<.62?vec3(.20,.27,.36):ck<.74?vec3(.50,.36,.22):ck<.84?vec3(.22,.30,.22):ck<.93?vec3(.46,.20,.14):vec3(.62,.50,.24); lit=mix(lit,cc*fold*(lc*lon*.6+uSunCol*.040+vec3(.07)*dl),cur);
          float bl=shp||door>.5?0.:step(.80,rs)*step(hs.y*(1.-1.5*s3),p2.y); lit=mix(lit,vec3(.62)*(.86+.14*step(.5,fract(p2.y*22.)))*(uSunCol*.040+lc*lon*.45+.06*dl),bl); float net=shp||door>.5||balc?0.:step(rs,.30)*step(p2.y,hs.y*(-.1+.5*s3)); lit=mix(lit,vec3(.70,.70,.67)*(.80+.2*sin(p2.x*95.))*(uSunCol*.036+lc*lon*.55+.07*dl),net*.62);
          float fz=pow(1.-clamp(d.z,0.,1.),4.); emi=lit*(1.-fz)*.86*g2; inn=mix(inn,vec3(.02),g2); tsN=mix(tsN,normalize(vec3((vec2(h12(vec2(pid+ci*3.1,cj*1.7+seed)),h12(vec2(ci+pid*5.,cj*2.3+seed)))-.5)*.030+vec2(p2.x/pw,p2.y/hs.y)*.008,1.)),g2); }
      }
      col=mix(col,inn,cov); tsN=mix(tsN,vec3(0.,0.,1.),cov*(1.-g2)); gAO=mix(gAO,max(ov.x,ov.y)>0.?.55:.95-.35*clamp(1.-min(hs.x-abs(p2.x),hs.y-p2.y)/.10,0.,1.),cov); glass=g2*cov; if(rm==2){ float ta=rx.a*glass; col=mix(col,rx.rgb*(.82+.36*rs),ta); glass*=1.-.5*rx.a; emi*=1.-rx.a*.8; } gRough=mix(gRough,.035+.03*rs,glass); gAO=mix(gAO,1.,glass); gMetal*=1.-cov; gSelf=mix(1.,mix(.0,1.,self),cov); gEmi=mix(gEmi,emi,cov);
    }
    if(nf>0.&&fade>0.){ float cf=ww*wh/(bw*fH); vec3 av=mix(base,rm==2?mix(vec3(.075,.090,.105),rx.rgb,rx.a):vec3(.075,.090,.105),cf*(rm==2?.95:.80)); if(rm==4) av=mix(base,av,rx.a); col=mix(col,av,fade); gEmi=mix(gEmi,farLight(vec2(ci,cj),seed,off,nf)*smoothstep(0.,.3,uNight)*uPower*cf*1.05,fade*(on?1.:0.)); glass*=1.-fade*(st==10?.25:1.); if(st==10){ col=mix(col,vec3(.030,.038,.045)+base*.10,fade*.6); gRough=mix(gRough,.10,fade); } else gRough=mix(gRough,.7,fade); gSelf=mix(gSelf,1.,fade); gAO=mix(gAO,.95,fade); tsN=mix(tsN,vec3(0.,0.,1.),fade); }
    if(st==8&&front&&W>2.1&&W<7.&&H>1.9){ float n2=max(1.,floor(W/2.9)); float gw=W/n2; vec2 g=vec2(u-(floor(u/gw)+.5)*gw,v-1.06); vec2 gh=vec2(min(gw*.5-.16,1.35),1.04); float gd=bx(g,gh,w); float gq=h11(seed*1.9+2.3); vec3 gc=h11(seed)<.5?vec3(.62,.61,.57):gq<.30?vec3(.030,.080,.045):gq<.58?vec3(.070,.075,.080):gq<.76?vec3(.040,.065,.125):gq<.90?vec3(.190,.105,.050):vec3(.200,.032,.028); float sl=abs(fract(v*2.1)-.5); float rb=1.-.5*ln(sl-.5,.02,w*2.1); col=mix(col,gc*rb*(.85+.2*n1),gd); col=mix(col,vec3(.05),bx(g-vec2(0.,-.18),vec2(.055,.014),w)); tsN=mix(tsN,vec3(0.,0.,1.),gd); gAO=mix(gAO,1.,gd); gRough=mix(gRough,.5,gd); gAO*=1.-.5*(bx(g,gh+.04,w)-gd); }
    base=col; gGlass=glass;
  }
  diffuseColor.rgb=base;
}`;
let _n: any, _f: any, _d: any;
export const facadeDepth = () => (_d ??= new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }));
export function facadeMat() {
  return (_n ??= makeMat({ name: 'facade', params: { side: THREE.FrontSide }, uniforms: { uSigns: { value: signs() }, uShow: { value: displays() } }, light: REFL, vertPars: 'attribute float aK; attribute float aSeed; attribute vec4 aW; attribute vec4 aC; varying vec2 vUV; flat varying vec4 vI; flat varying vec4 vC; flat varying vec2 vS;', vert: 'int kk=int(floor(aK+.5)); vI=vec4(float(kk&255),float((kk>>8)&15),aSeed,float((kk>>12)&15)); vC=aC; vUV=vec2(aW.x*.01,aW.y*.01-3.); vS=aW.zw*.01;', fragPars: NEAR, surface: SURF, normal: 'normal=perturbN(normal,tsN,tuv);' }));
}
/** kilometre sheets of extruded footprints; vertices of tiles that are loaded in detail fold away */
export function farMat() {
  return (_f ??= makeMat({ name: 'far-city', noShadow: true, uniforms: { uTileOn: G.uTileOn }, vertPars: 'attribute float aT; attribute float aS; attribute vec4 aC; uniform sampler2D uTileOn; flat varying vec4 vC; flat varying float vS;', vert: `int ti=int(aT+.5); if(texelFetch(uTileOn,ivec2(ti%${NX},ti/${NX}),0).r>.5) transformed=vec3(0.,-9999.,0.); vC=aC; vS=aS;`, fragPars: `flat varying vec4 vC; flat varying float vS; ${WALL}${REAL_GRID}${REAL_ZONE}`,
    surface: /* glsl */ `int s=int(vS+.5); int st=s&15,k=s>>4; if(k==1){ diffuseColor.rgb=max(vC.rgb*vC.rgb*.80,vec3(.018)); gRough=.9; } else { int L; vec3 t; wallMat(st,vC.rgb,L,t); float m=L==${T.brick}?.72:.70; vec3 N0=normalize(vWNrm); float u=dot(vWPos,vec3(N0.z,0.,-N0.x)),v=vWPos.y-vGround; float w=max(fwidth(u),fwidth(v)); if(st==15){ int rr=int(vC.r*255.+.5); for(int k=0;k<3;k++){ if(v<RZ[rr].x) break; rr=int(RZ[rr].y+.5); } wallMat(15,vec3(float(rr)/255.),L,t); m=.8; vec4 g=RG[rr]; float vv=v,fw=g.z>0.?g.z:g.y+g.z,fhh=g.w>0.?g.w:g.x+g.w; int rm=int(RZ[rr].z+.5); vec2 cc=floor(vec2(u/g.y,vv/g.x)),qq=vec2(u,vv)-(cc+.5)*g.xy.yx; float cv=g.x>50.?0.:clamp((fw*.5-abs(qq.x))/w+.5,0.,1.)*clamp((fhh*.5-abs(qq.y))/w+.5,0.,1.); cv=mix(cv,g.x>50.?0.:fw*fhh/(g.x*g.y),smoothstep(1.2,3.5,w)); if(rm==4) cv*=RX[rr].a; diffuseColor.rgb=mix(t*m,rm==2?mix(vec3(.05,.06,.07),RX[rr].rgb,RX[rr].a):vec3(.05,.06,.07),cv*.88); gRough=.7; gEmi=farLight(cc,floor(vC.a*127.+.5),RF[rr].a>.5,1.)*cv*1.5*smoothstep(0.,.3,uNight)*uPower; } else { vec2 c=vec2(floor(u/2.9),floor(v/2.95)); vec2 q=vec2(u,v)-(c+vec2(.5,.52))*vec2(2.9,2.95); float cov=st==8||st==6||st>=12?0.:(st==10?.95:1.)*clamp((.85-abs(q.x))/w+.5,0.,1.)*clamp((.75-abs(q.y))/w+.5,0.,1.); cov=mix(cov,st==8||st==6||st>=12?0.:(st==10?.75:.29),smoothstep(1.2,3.5,w)); diffuseColor.rgb=mix(t*m,vec3(.05,.06,.07),cov*.85); gRough=.75; float sd=floor(vC.a*127.+.5); bool of=st==10||st==7||st==6||st==9; vec3 wl=farLight(c,sd,of,1.); wl=mix(wl,farLight(floor(c/3.),sd,of,1.)*.55+vec3(.10,.062,.034),smoothstep(1.5,5.,w)); gEmi=wl*cov*1.5*smoothstep(0.,.3,uNight)*uPower; } }` }));
}
