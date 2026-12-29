import * as THREE from 'three';
import { G, L_DETAIL } from '../render/globals';
import { GROUND_GLSL } from './ground';
import { makeMat } from '../render/material';
import { SHADOW_GLSL, CLOUDSH_GLSL, NOISE_GLSL } from '../render/glsl';
import { mulberry } from '../core/noise';
import type { Heightfield } from './heightfield';
import { GUST_GLSL, uCanopy, uGust, uSeason } from './trees';

/** GPU-driven instanced grass: a toroidal field of blades that follows the camera, reads the terrain and never touches the CPU. */
const VP = (F: number) => /* glsl */ `
attribute vec4 aR; attribute vec3 aB; uniform vec3 uFocus; uniform vec4 uHoleA[3]; uniform vec2 uHoleB[3]; bool inHole(vec2 p){ for(int i=0;i<3;i++){ vec2 d=p-uHoleA[i].xy; if(abs(dot(d,uHoleA[i].zw))<uHoleB[i].x+.1&&abs(-d.x*uHoleA[i].w+d.y*uHoleA[i].z)<uHoleB[i].y+.2) return true; } return false; } uniform vec3 uSunDir; uniform float uSeason; uniform sampler2D uCanopy; uniform highp sampler2DArray uTexA; uniform sampler2D uSpeck; varying vec3 vC; varying float vT,vSV,vK;
${NOISE_GLSL}${SHADOW_GLSL}${CLOUDSH_GLSL}${GROUND_GLSL}${GUST_GLSL}
const float F=${F.toFixed(1)};
/** the first two octaves of the noise that tints the ground: close enough to match it, half the work */
float fbmA(vec2 p){ return (.5*vn2(p)+.25*vn2(p*2.03+17.1)+.09375)/.9375; }
/** two independent smooth noises from one picture, 32 cells wide */
vec2 sn(vec2 p){ return textureLod(uSpeck,p/32.,0.).rg; }
/** out of the picture left or right (plants are cheap only when they are skipped early) */
bool aside(vec2 xz){ vec3 v=(viewMatrix*vec4(xz.x,uPlayer.y,xz.y,1.)).xyz; return abs(v.x)*projectionMatrix[0][0]>max(-v.z,0.)*1.04+2.2; }
/** class of the ground and the distance (m, up to .64) to the next kind of ground */
/** height of the drawn ground: its triangles are 2 m wide, so on a bank the smooth height map lies above or below them */
float meshH(vec2 xz){ vec2 g=xz*.5,i=floor(g),f=g-i; float a=groundH(i*2.),b=groundH((i+vec2(1.,0.))*2.),c=groundH((i+vec2(0.,1.))*2.),d=groundH((i+1.)*2.); if((int(i.x+i.y)&1)==1) return f.x+f.y<1.?a+f.x*(b-a)+f.y*(c-a):d+(1.-f.x)*(c-d)+(1.-f.y)*(b-d); return f.y>f.x?a+f.y*(c-a)+f.x*(d-c):a+f.x*(b-a)+f.y*(d-b); }
vec2 gEdge(vec2 xz){ int L=gLayer(xz); if(L<0) return vec2(0.); vec4 t=texelFetch(uGround,ivec3(ivec2(gCell(xz)),L),0); return vec2(floor(t.r*255.+.5),t.b*.6375); }
`;
const COMMON_V = (o: { w: number; far: number; near: number; lvl: number }) => /* glsl */ `
{ vec2 b=aR.xy*F; vec2 xz=b+floor((uFocus.xz-b)/F+.5)*F; float d=distance(xz,uFocus.xz); float cd=distance(xz,cameraPosition.xz);
  // plants stand in clumps with thin places between them, never in a grid
  { vec2 wq=xz*${['1.35', '.55', '.17'][o.lvl]}; xz+=(sn(wq)-.5)*${['.75', '1.7', '5.2'][o.lvl]}; }
  // most roots stand on paving, behind the camera or beyond the field: drop them before any noise is evaluated
  vec2 ge=gEdge(xz); int id=int(ge.x); vec3 fw=-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]); bool green=id==11||id==14||id==12||id==23||id==13||id==15||id==22||id==21; bool joint=${o.lvl === 0 ? '(id==2||id==5||id==7||id==1||id==20)&&aR.z<.05&&ge.y<.30' : 'false'};
  bool skip=inHole(xz)||d>F*.5||!(green||joint||id==9||id==8)||((id==9||id==8)&&aR.z>.12)||(cd>4.&&dot(vec3(xz.x,uPlayer.y,xz.y)-cameraPosition,fw)<-1.5)||(cd>5.&&aside(xz))||(id==12||id==23)&&aR.z>.5;
  vT=0.; vC=vec3(0.); vK=0.; if(skip){ transformed=vec3(xz.x,-900.,xz.y); objectNormal=vec3(0.,1.,0.); } else {
  float mac=fbmA(xz*.011), mes=fbmA(xz*.09+7.), pat=sn(xz*.37).x*.65+sn(xz*1.1+5.).y*.35; float bare=smoothstep(.66,.80,fbmA(xz*.05+31.)); float sh=texture(uCanopy,wUV(xz)).r; float k3=fract(aB.z*7.31+aR.w), kd=fract(aB.z*3.17+aR.z*5.3); // k3, kd: numbers of the single blade
  float dens=0.,H=.2,W=1.,wild=0.,head=0.; vec3 c0=vec3(.022,.038,.010),c1=mix(vec3(.082,.128,.030),vec3(.150,.160,.056),mac*.8+.3*aR.w*mes); float fl=0.; vec3 fc=vec3(.95,.93,.85); vec2 nb=sn(xz*.13+11.); float bl=smoothstep(.42,.72,nb.x);
  // the ground's own green here, so that blades and soil read as one lawn from any height
  vec3 gt=textureLod(uTexA,vec3(.5,.5,0.),10.).rgb; gt*=gt*mix(vec3(.80,.84,.70),vec3(1.12,1.,.78),mac)*(.74+.46*mes); if(id==14) gt*=mix(vec3(.95,1.05,.75),vec3(1.45,1.25,.80),mac);
  if(id==11){ // mown lawns, and rough grass where the mower comes twice a year
    wild=smoothstep(.50,.62,sn(xz*.017+5.).x); wild=max(wild,smoothstep(.16,.02,ge.y)*.30); dens=1.-.85*bare*(1.-wild); H=mix(.088,.30,wild); W=mix(${['1.55', '1.8', '1.'][o.lvl]},1.,wild); fl=step(1.-mix(.030,.016,wild)*bl,aR.w); fc=aR.z<.62?vec3(.92,.91,.84):vec3(.95,.76,.07); if(fl>.5) H=max(H,.10+.06*k3); head=step(.90,kd)*wild; c1=mix(c1,gt*1.24,mix(.85,.40,wild)); c0=mix(c0,gt*.74,1.-wild*.8); }
  else if(id==14){ wild=1.; dens=1.; H=.34+.42*mes; c1=mix(c1,vec3(.34,.29,.13),.30*mac); c1=mix(c1,gt*1.25,.40); fl=step(1.-.055*bl,aR.w); float q=fract(aR.z*7.7+floor(nb.y*3.)*.33); fc=q<.35?vec3(.92,.91,.84):q<.62?vec3(.95,.76,.07):q<.80?vec3(.72,.085,.06):vec3(.30,.20,.62); head=step(.80,kd); }
  else if(id==12||id==23){ dens=.42; H=.16; W=1.5; c0=vec3(.018,.032,.010); c1=vec3(.055,.085,.024); }
  else if(id==13){ dens=.42*smoothstep(.40,.62,pat); H=.40; W=1.7; wild=.6; c1=vec3(.070,.135,.035); } 
  else if(id==15){ // ripe grain, driven through every 21 m by the tractor
    float u=fract(xz.x/21.+.02*sn(xz*.02).x)*21.; float tr=min(abs(u-1.1),abs(u-2.9)); dens=.98*smoothstep(.16,.30,tr); H=.72+.16*mes; W=.9; wild=.5; c0=vec3(.075,.062,.022); c1=mix(vec3(.33,.27,.10),vec3(.24,.23,.07),mac); head=step(.35,kd); }
  else if(id==22){ dens=1.; H=1.30+.45*mes; W=2.1; c1=mix(vec3(.105,.165,.045),vec3(.27,.245,.11),aR.w*aR.w*aR.w); head=step(.78,kd); } else if(id==21){ dens=.9; H=.34; c1=vec3(.30,.10,.22); } else if(joint){ dens=.05*smoothstep(.30,.05,ge.y)*step(.5,mes)*1.; H=.045+.05*k3; W=1.5; } else { dens=.12*smoothstep(.45,.65,pat); H=.13; }
  float low=1.-smoothstep(.10,.30,H);
  // under crowns the grass is thin, long and dark
  c1*=1.-.34*sh; dens*=1.-.22*sh*step(.5,float(id==11||id==14)); 
  // spring is fresh, late summer dry on the open places, winter pale
  { float dry=smoothstep(.58,.80,mac+.25*mes-.35*sh)*(1.-step(12.5,float(id))*.4); float sp=saturate(1.-abs(uSeason-1.)),au=saturate(1.-abs(uSeason-3.)),wi=saturate(1.-uSeason); if(id!=15&&id!=22){ c1=mix(c1,vec3(.27,.225,.095),dry*.42*(1.-sp)); c1=mix(c1,c1*vec3(.85,1.12,.75),sp*.7); c1=mix(c1,vec3(.21,.18,.085),wi*.55+au*.22); fl*=1.-wi-au*.8; } }
  float mow=smoothstep(11.5,9.8,length(xz-vec2(3794.,-1286.))); H=mix(H,.07,mow); head*=1.-mow; fl*=1.-mow; /* kept short around the star stones */
  float gh=${o.lvl < 2 ? 'meshH' : 'groundH'}(xz); float c3=distance(vec3(xz.x,gh,xz.y),cameraPosition);
  float reach=mix(1.,${['1.', '1.-smoothstep(20.,38.,cd)', '0.'][o.lvl]},low); // a lawn further off is just the ground
  float fade=(1.-smoothstep(F*.38,F*.5,d))*smoothstep(${(o.near * 0.75).toFixed(1)},${o.near.toFixed(1)},c3+.001)*reach${o.lvl === 0 ? '*(1.-smoothstep(5.,10.,cameraPosition.y-gh))' : ''};  vec2 e=vec2(2.,0.); vec3 gn=normalize(vec3(groundH(xz-e.xy)-groundH(xz+e.xy),4.,groundH(xz-e.yx)-groundH(xz+e.yx)));
  float ok=step(aR.z,dens*fade*1.02)*step(.004,dens); head*=1.-fl; float hh=H*(id==22?.62+.38*k3:(.42+.50*aR.w+.55*k3)*(.62+.72*pat))*(1.+head*(id==22?.12:.40))*ok; float a=aR.w*39.+aB.z*6.2832; vec2 dir=vec2(cos(a),sin(a)); vec3 q=position; float y=position.y;
  // grass heads and flowers are wider at the top of a thin stalk
  float tip=max(head,fl); float stalk=mix(1.,.34+(fl>.5?2.6:1.5)*smoothstep(.72,.86,y)*(1.-smoothstep(.93,1.,y)*(fl>.5?.2:.8)),tip);
  q.x*=${o.w.toFixed(3)}*W*(.62+min(H,1.)*.75)*stalk*(1.+${(o.far / 60).toFixed(2)}*smoothstep(10.,${o.far.toFixed(1)},cd))*ok; float bend=(id==22?.05+.30*kd*kd:.14+.70*kd)*(1.-.55*tip)*y*y; q=vec3(dir.x*q.x-dir.y*bend*hh,y*hh*(1.-.22*bend),dir.y*q.x+dir.x*bend*hh); q.xz+=aB.xy*(.75+.5*min(H,1.))*ok;
  float gs=gust(xz)*(1.-.35*sh); float sway=(gs*gs*.55+gs*(.10+.13*sin(uGust.z*3.4+aR.w*20.+xz.x*.7+xz.y*.4)))*y*y*min(1.25,.35+H*2.2); q.xz+=windDir()*sway*hh*.85; q.y-=sway*sway*hh*.22;
  vec2 pd=xz-uPlayer.xz; float pl=length(pd); float push=smoothstep(.95,.15,pl)*smoothstep(1.6,.2,abs(gh-uPlayer.y))*y; q.xz+=normalize(pd+1e-4)*push*min(hh,.42); q.y*=1.-push*.55;
  // at the edge of the paving the outermost blades hang over
  transformed=vec3(xz.x,gh-.02,xz.y)+q; vT=y; objectNormal=normalize(gn+vec3(-dir.y,0.,dir.x)*.35); float df=smoothstep(6.,32.,c3); vK=ok>.5?.6+.4*df:0.; if(id==11||id==14){ c1=mix(c1,gt*1.34,df*.80); } c0=mix(c0,c1*.86,df*.9); vC=mix(c0,c1*(.86+.28*k3),mix(y*(.55+.45*pat)+.05,.55+.35*y,df*.7)); vC=mix(vC,vec3(.33,.28,.125),step(.93,fract(aR.w*3.3+k3))*.5*y);
  if(head>.5){ vec3 hc=id==22?vec3(.20,.135,.095):id==15?vec3(.44,.35,.13):mix(vec3(.30,.25,.13),vec3(.22,.16,.14),k3); vC=mix(vC,hc,smoothstep(.66,.80,y)); } vC=mix(vC,fc*(.75+.3*k3),fl*smoothstep(.70,.80,y));
} }`;
const VW = 'vSV=vK<.5?1.:uShadowOn>.5?sunShadow(vWPos+vec3(0.,.06,0.),vec3(0.,1.,0.))*cloudShadow(vWPos,uSunDir):1.;';
const FP = 'varying vec3 vC; varying float vT,vSV,vK;';
const SF = 'if(vK<.5) discard; diffuseColor.rgb=vC; gRough=.62; gSoak=1.; gAO=mix(mix(.28,.80,saturate(vK*2.5-1.5)),1.,vT); gSunVis=1.;';
const LIGHT = /* glsl */ `
 vec3 Vv=normalize(cameraPosition-vWPos); float back=pow(max(dot(-Vv,uSunDir),0.),3.); reflectedLight.directDiffuse*=mix(.35,1.,vT);
 reflectedLight.directDiffuse+=material.diffuseContribution*vec3(1.25,1.2,.6)*uSunCol*gSunVis*(back*.42+.05)*vT*(1.-uNight);
 // skylight goes through the blades and comes out greener; the waxy skin mirrors little of it in the shade of its neighbours
 reflectedLight.indirectDiffuse*=vec3(1.04,1.08,.80); reflectedLight.indirectSpecular*=mix(.15,.42,vT)*(1.-.6*uWet);`;
/** what lies on the ground: fallen leaves by season and by the crowns above, twigs and small stones */
const LITTER = (F: number) => /* glsl */ `
{ vec2 b=aR.xy*F; vec2 xz=b+floor((uFocus.xz-b)/F+.5)*F; { vec2 wq=xz*.8; xz+=(sn(wq)-.5)*1.3; } float cd=distance(xz,cameraPosition.xz); vec2 ge=gEdge(xz); int id=int(ge.x);
  float sh=texture(uCanopy,wUV(xz)).r; float au=saturate(1.-abs(uSeason-3.))+.6*saturate(1.-uSeason); float dens=sh*(.045+.9*au); bool gr=id==11||id==14||id==12||id==23; if(id==13) dens=max(dens,.35)+.45; else if(id==12||id==23) dens+=.16; else if(gr) dens*=.6; else if(id==18||id==19||id==0) dens=0.; else dens*=.45+2.2*smoothstep(.45,.02,ge.y); if(inHole(xz)) dens=0.; // the wind sweeps them against the kerbs
  dens*=smoothstep(.30,.70,sn(xz*.9+3.).x*.7+sn(xz*.21).y*.5); bool skip=aR.z>dens||cd>F*.5||(cd>5.&&aside(xz))||(cd>4.&&dot(vec3(xz.x,uPlayer.y,xz.y)-cameraPosition,-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]))<-1.);
  vT=1.; vK=1.; vSV=1.; vC=vec3(0.); if(skip){ transformed=vec3(xz.x,-900.,xz.y); objectNormal=vec3(0.,1.,0.); vK=0.; } else {
  float s=(.030+.055*aR.w)*smoothstep(F*.5,F*.36,cd); float k=fract(aR.w*17.3+aR.z*5.1); vec3 p=position; float tw=step(.90,k)*step(.05,sh+float(id==13)); // one in ten is a twig
  p=mix(vec3(p.x*.62,p.y*(.35+1.3*aR.w),p.z),vec3(p.x*.045,abs(p.x)*.03+.02,p.z*2.6),tw)*s; float a=aR.w*77.; float ca=cos(a),sa=sin(a); vec3 q=vec3(ca*p.x-sa*p.z,p.y,sa*p.x+ca*p.z); float tl=(fract(k*9.1)-.5)*.7*(1.-tw); q.y+=abs(tl)*s*.5+q.x*tl; 
  float up=gr?.035:id==13?.02:.004; vec2 e=vec2(2.,0.); vec3 gn=normalize(vec3(groundH(xz-e.xy)-groundH(xz+e.xy),4.,groundH(xz-e.yx)-groundH(xz+e.yx))); transformed=vec3(xz.x,meshH(xz)+up,xz.y)+q; transformed.y-=dot(gn.xz,q.xz)/gn.y; objectNormal=normalize(gn+vec3(tl,0.,.2*tl));
  vC=k<.35?vec3(.150,.082,.030):k<.60?vec3(.215,.135,.040):k<.78?vec3(.095,.060,.032):vec3(.17,.17,.045); vC=mix(vC,mix(vec3(.38,.23,.03),vec3(.33,.11,.025),k),au*step(.4,fract(k*5.7))*.7); vC*=.7+.6*fract(k*31.); vC=mix(vC,vec3(.075,.058,.042),tw); } }`;

/** most blades per root a kind of ground can carry (see `dens` in the shader); 0: nothing grows there */
const MOST = new Float32Array(32); { const M: Record<number, number> = { 11: 1, 14: 1, 12: 0.5, 23: 0.5, 13: 0.42, 15: 1, 22: 1, 21: 0.9, 8: 0.12, 9: 0.12 }; for (const k in M) MOST[+k] = M[k]; }
const JOINT = new Set([1, 2, 5, 7, 20]);
interface Cell { m: THREE.Mesh; /** the random numbers of its roots, smallest first */ z: Float32Array }
interface Field { F: number; K: number; near: number; joint: boolean; litter: boolean; wob: number; cells: Cell[]; seen: Map<number, { d: number; y0: number; y1: number }> }
export class Grass {
  group = new THREE.Group(); private fields: Field[] = []; private focus = { value: new THREE.Vector3() }; quality = 1; /** roots sent in the last frame */ count = 0; private fr = new THREE.Frustum(); private pv = new THREE.Matrix4(); private bx = new THREE.Box3();
  constructor(private hf: Heightfield) {
    const uni = { uHoleA: G.uHoleA, uHoleB: G.uHoleB, uFocus: this.focus, uGust, uSeason, uCanopy, uSpeck: { value: speck() } };
    /** The field is cut into K x K cells. Only cells with something green, in the picture and in reach are drawn; inside a cell the roots are sorted by the number that decides who grows, so a thin cell sends only its first few. */
    const field = (name: string, n: number, F: number, K: number, segs: number, o: any, tuft: number, spread: number) => {
      const b = o.litter ? leaf() : blade(segs, tuft, spread); const r = mulberry(n + F), s = Math.ceil(Math.sqrt(n)); const bins: number[][] = Array.from({ length: K * K }, () => []); for (let i = 0; i < n; i++) { const x = ((i % s) + r()) / s, y = (Math.floor(i / s) + r()) / s; bins[Math.min(K - 1, Math.floor(y * K)) * K + Math.min(K - 1, Math.floor(x * K))].push(x, y, r(), r()); }
      const a = new Float32Array(n * 4), buf = new THREE.InstancedInterleavedBuffer(a, 4); const mat = makeMat({ name, params: { side: THREE.DoubleSide }, uniforms: uni, noShadow: true, vertPars: VP(F), vert: o.litter ? LITTER(F) : COMMON_V(o), vertWorld: VW, fragPars: FP, surface: SF, normal: 'normal=normalize(vNormal); gSunVis=vSV;', light: LIGHT });
      const f: Field = { F, K, near: o.near ?? 0, joint: o.lvl === 0, litter: !!o.litter, wob: o.litter ? 0.7 : [0.4, 0.9, 2.7][o.lvl], cells: [], seen: new Map() }; let at = 0;
      for (const q of bins) { const m = q.length / 4, ix = [...Array(m).keys()].sort((u, v) => q[u * 4 + 2] - q[v * 4 + 2]), z = new Float32Array(m); const g = new THREE.InstancedBufferGeometry(); g.setIndex(b.index); for (const k in b.attributes) g.setAttribute(k, b.attributes[k]); g.setAttribute('aR', new THREE.InterleavedBufferAttribute(buf, 4, at * 4)); ix.forEach((u, i) => { a.set(q.slice(u * 4, u * 4 + 4), (at + i) * 4); z[i] = q[u * 4 + 2]; }); at += m; g.instanceCount = m; const w = new THREE.Mesh(g, mat); w.frustumCulled = false; w.matrixAutoUpdate = false; w.visible = false; w.layers.set(L_DETAIL); w.name = name; this.group.add(w); f.cells.push({ m: w, z }); }
      this.fields.push(f);
    };
    field('grass0', 42000, 18, 6, 2, { w: 0.0058, far: 9, near: 0, lvl: 0 }, 8, 0.085); field('grass1', 60000, 76, 10, 2, { w: 0.0125, far: 38, near: 5.5, lvl: 1 }, 5, 0.26); field('grass2', 46000, 240, 12, 1, { w: 0.05, far: 120, near: 28, lvl: 2 }, 4, 0.85); field('litter', 15000, 44, 6, 1, { litter: true }, 1, 0);
  }
  /** what can grow on a piece of the city, and how high it lies; looked up once */
  private look(f: Field, u: number, v: number) {
    const k = (u + 8192) * 16384 + v + 8192; let c = f.seen.get(k); if (c) return c; const w = f.F / f.K, x0 = u * w - f.wob, z0 = v * w - f.wob, L = w + 2 * f.wob, n = Math.max(3, Math.ceil(L)), hf = this.hf; let d = 0, y0 = 1e9, y1 = -1e9, joint = false;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const id = hf.id(x0 + (L * i) / n, z0 + (L * j) / n); if (f.litter ? id !== 18 && id !== 19 && id !== 0 : false) d = 1; else d = Math.max(d, MOST[id] ?? 0); if (f.joint && JOINT.has(id)) joint = true; }
    if (joint && d < 0.06) d = 0.06; for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) { const h = hf.at(x0 + (L * i) / 4, z0 + (L * j) / 4); y0 = Math.min(y0, h); y1 = Math.max(y1, h); } c = { d, y0: y0 - 0.6, y1: y1 + 2.4 }; if (f.seen.size > 6000) f.seen.clear(); f.seen.set(k, c); return c;
  }
  update(cam: THREE.PerspectiveCamera) {
    const t = this.focus.value, d3 = new THREE.Vector3(); cam.getWorldDirection(d3); d3.y = 0; d3.normalize(); const above = cam.position.y - this.hf.at(cam.position.x, cam.position.z); t.copy(cam.position).addScaledVector(d3, 6); cam.updateMatrixWorld(); this.fr.setFromProjectionMatrix(this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); this.count = 0; const C = cam.position;
    this.fields.forEach((f, i) => {
      const on = above < [30, 60, 130, 14][i], w = f.F / f.K, R = f.F / 2; for (let j = 0; j < f.K; j++) for (let e = 0; e < f.K; e++) {
        const c = f.cells[j * f.K + e]; c.m.visible = false; if (!on) continue; let most = 0; /* the field repeats every F metres round the viewer; a cell on the seam lies on both sides */
        const mx = (t.x - (e + 0.5) * w) / f.F + 0.5, mz = (t.z - (j + 0.5) * w) / f.F + 0.5, X = Math.floor(mx), Z = Math.floor(mz), s = 0.51 / f.K; const xs = [X], zs = [Z]; if (mx - X < s) xs.push(X - 1); else if (mx - X > 1 - s) xs.push(X + 1); if (mz - Z < s) zs.push(Z - 1); else if (mz - Z > 1 - s) zs.push(Z + 1);
        for (const p of xs) for (const q of zs) { const x0 = (p * f.K + e) * w - f.wob, z0 = (q * f.K + j) * w - f.wob, L = w + 2 * f.wob; const nx = Math.max(x0 - t.x, 0, t.x - x0 - L), nz = Math.max(z0 - t.z, 0, t.z - z0 - L), dn = Math.hypot(nx, nz); if (dn > R) continue; if (f.near > 8) { const ax = Math.max(Math.abs(x0 - C.x), Math.abs(x0 + L - C.x)), az = Math.max(Math.abs(z0 - C.z), Math.abs(z0 + L - C.z)); if (Math.hypot(ax, az, above + 3) < f.near * 0.75) continue; }
          const g = this.look(f, p * f.K + e, q * f.K + j); if (!g.d) continue; this.bx.min.set(x0, g.y0, z0); this.bx.max.set(x0 + L, g.y1, z0 + L); if (!this.fr.intersectsBox(this.bx)) continue; let k = 1; if (!f.litter) { const o = Math.min(1, Math.max(0, (dn - f.F * 0.38) / (f.F * 0.12))); k = 1 - o * o * (3 - 2 * o); } most = Math.max(most, g.d * k * 1.03); }
        if (most <= 0) continue; const lim = Math.min(most, f.litter ? 1 : this.quality), z = c.z; let a = 0, b = z.length; while (a < b) { const m = (a + b) >> 1; if (z[m] <= lim) a = m + 1; else b = m; } if (f.litter) a = Math.floor(a * this.quality); if (!a) continue; (c.m.geometry as THREE.InstancedBufferGeometry).instanceCount = a; c.m.visible = true; this.count += a;
      }
    });
  }
}
/** smooth noise with the same spread as vn2, tiling after 32 cells, two channels */
function speck() { const N = 32, K = 8, S = N * K, r = mulberry(29), a = new Float32Array(N * N * 2).map(() => r()), d = new Uint8Array(S * S * 2); const g = (i: number, j: number, c: number) => a[((j % N) * N + (i % N)) * 2 + c]; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = Math.floor(x / K), j = Math.floor(y / K); let u = x / K - i, v = y / K - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); for (let c = 0; c < 2; c++) d[(y * S + x) * 2 + c] = 255 * ((g(i, j, c) * (1 - u) + g(i + 1, j, c) * u) * (1 - v) + (g(i, j + 1, c) * (1 - u) + g(i + 1, j + 1, c) * u) * v); } const t = new THREE.DataTexture(d, S, S, THREE.RGFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
/** a fallen leaf: folded along its rib, tips curled up */
function leaf() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.10, -1, 0.62, 0.22, -0.1, 0, 0, 0, -0.62, 0.22, -0.1, 0, 0.26, 1], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(new Array(15).fill(0), 3)); g.setIndex([0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 3, 4]); return g; }
/** a tuft: several narrow blades that share one instance; aB = root offset and a number of its own per blade */
function blade(seg: number, tuft: number, spread: number) {
  const g = new THREE.BufferGeometry(); const p: number[] = [], ix: number[] = [], b: number[] = []; const r = mulberry(97 + seg);
  for (let t2 = 0; t2 < tuft; t2++) { const o = p.length / 3, a = r() * 6.2832, d = Math.sqrt(r()) * spread * (tuft > 1 ? 1 : 0), k = r(), ox = Math.cos(a) * d, oz = Math.sin(a) * d;
    for (let i = 0; i < seg; i++) { const t = i / seg; const w = (1 - t * t) * (0.75 + 0.25 * Math.sin(t * 3)); p.push(-w, t, 0, w, t, 0); b.push(ox, oz, k, ox, oz, k); } p.push(0, 1, 0); b.push(ox, oz, k);
    for (let i = 0; i < seg - 1; i++) { const q = o + i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } const l = o + (seg - 1) * 2; ix.push(l, l + 1, l + 2); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(b, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); g.setIndex(ix); return g;
}
void G;
