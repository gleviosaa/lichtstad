import { touchMode } from '../core/touch-mode';
import * as THREE from 'three';
import { EX, G, HX, HZ, L_SHADOW, WX, WZ } from '../render/globals';
import { GROUND_GLSL } from './ground';
import { makeMat } from '../render/material';
import { T, TILE_M } from '../render/textures';
import { Heightfield } from './heightfield';

const GRID = 32, S0 = 64, LEVELS = 5, K = 2.8, MAX = 900;
const u = (id: keyof typeof T) => (1 / TILE_M[T[id]]).toFixed(5);

const FRAG = /* glsl */ `
uniform vec4 uSoles[2];
uniform vec4 uStrides[6];
uniform sampler2D uAerial,uHeightMap; uniform vec4 uHoleA[3]; uniform vec2 uHoleB[3]; bool inHole(vec2 p){ for(int i=0;i<3;i++){ vec2 d=p-uHoleA[i].xy; if(abs(dot(d,uHoleA[i].zw))<uHoleB[i].x&&abs(-d.x*uHoleA[i].w+d.y*uHoleA[i].z)<uHoleB[i].y) return true; } return false; }
float groundH(vec2 xz){return textureLod(uHeightMap,hUV(xz),0.).r;}
${GROUND_GLSL}
vec2 gX,gY; vec3 tN; vec3 mA; float mH,mR,mO; vec2 mN;
// one surface class -> tileable PBR layer, laid in the direction of the street
void gmat(int id,float ang,vec2 xz,float mac,float mes){
  int L=${T.grass}; vec2 k=vec2(${u('grass')}); vec3 ti=vec3(1.); float nk=1.; 
  // the Markt is laid in red brick, with dashed rows of grey tiles
  if(id==6&&xz.x>318.&&xz.x<394.&&xz.y>212.&&xz.y<328.)id=24;
  if(id==24){ L=${T.klinker}; k=vec2(${u('klinker')}); ti=vec3(.74,.62,.60)*(.88+.24*mac); }
  else if(id==1){ L=${T.asphalt}; k=vec2(${u('asphalt')}); ti=vec3(1.,.985,.96)*(.84+.34*mac)*(.90+.20*step(.62,vn2(xz*.05+40.))); }
  else if(id==2){ L=${T.klinker}; k=vec2(${u('klinker')}); ti=mix(vec3(.96,.86,.80),vec3(.72,.76,.80),step(.55,vn2(floor(xz/90.)*3.7)))*(.8+.4*mac); }
  else if(id==3){ L=${T.asphalt}; k=vec2(${u('asphalt')}); ti=vec3(1.72,.70,.57)*(.84+.32*mac); }
  else if(id==4){ L=${T.slabs}; k=vec2(${u('slabs')}*2.,${u('slabs')}*1.); ti=vec3(.78,.37,.29); }
  else if(id==5){ L=${T.slabs}; k=vec2(${u('slabs')}*2.,${u('slabs')}*1.); ti=vec3(.80,.79,.77)*(.80+.40*mac); nk=1.1; }
  else if(id==6){ L=${T.slabs}; k=vec2(${u('slabs')}); ti=vec3(.58,.585,.61)*(.86+.3*mac); }
  else if(id==7){ L=${T.klinker}; k=vec2(${u('klinker')}); ti=vec3(.60,.70,.78)*(.85+.3*mac); }
  else if(id==8){ L=${T.gravel}; k=vec2(${u('gravel')}); ti=vec3(1.05,.95,.80); }
  else if(id==9){ L=${T.dirt}; k=vec2(${u('dirt')}); }
  else if(id==10){ L=${T.gravel}; k=vec2(${u('gravel')}*.8); ti=vec3(.62,.52,.44); nk=1.3; }
  else if(id==12||id==23){ L=${T.forest}; k=vec2(${u('forest')}*2.1); ti=vec3(.75,.85,.6); }
  else if(id==13){ L=${T.forest}; k=vec2(${u('forest')}*2.1); ti=vec3(1.)*(.75+.5*mes); }
  else if(id==14){ ti=mix(vec3(.95,1.05,.75),vec3(1.45,1.25,.80),mac); }
  else if(id==15){ L=${T.dirt}; k=vec2(${u('dirt')}); ti=vec3(.9,.85,.8)*.87; }
  else if(id==17){ L=${T.dirt}; k=vec2(${u('dirt')}); ti=vec3(1.75,1.92,2.15)*(.78+.42*mes)*(.92+.16*smoothstep(.35,.7,vn2(vec2(dot(xz,vec2(.86,.5))*.09,dot(xz,vec2(-.5,.86))*1.6)))); nk=.35; }
  else if(id==18){ L=${T.dirt}; k=vec2(${u('dirt')}); ti=vec3(.55,.55,.45); }
  else if(id==20||id==19){ L=${T.slabs}; k=vec2(${u('slabs')}); ti=vec3(.74,.73,.70)*(.82+.34*mac); }
  else if(id==21){ ti=vec3(1.5,.75,1.1); } else if(id==22){ L=${T.dirt}; k=vec2(${u('dirt')}); ti=vec3(.6,.62,.45); }
  float c=cos(ang),s=sin(ang); vec2 al0=vec2(c*xz.x+s*xz.y,-s*xz.x+c*xz.y); vec2 q=al0*k; vec2 dx=vec2(c*gX.x+s*gX.y,-s*gX.x+c*gX.y)*k,dy=vec2(c*gY.x+s*gY.y,-s*gY.x+c*gY.y)*k;
  vec4 a=textureGrad(uTexA,vec3(q,float(L)),dx,dy),b=textureGrad(uTexB,vec3(q,float(L)),dx,dy); a.rgb*=a.rgb; if(id==17){ vec3 m=textureLod(uTexA,vec3(q,float(L)),9.).rgb; a.rgb=mix(m*m,a.rgb,.3); }
  if(L==${T.grass}){ vec4 a2=textureGrad(uTexA,vec3(xz.yx*.071+.3,float(L)),gX.yx*.071,gY.yx*.071); a.rgb=mix(a.rgb,a2.rgb*a2.rgb,.45); a.rgb*=mix(vec3(.80,.84,.70),vec3(1.12,1.0,.78),mac)*(.74+.46*mes); float bare=smoothstep(.68,.84,fbm2(xz*.05+31.))*(id==11?.5:.2); a.rgb=mix(a.rgb,vec3(.13,.095,.06)*(.7+.6*mes),bare); b.b=.93; }
  if(id==5||id==6){ vec2 pp=q*vec2(4.,8.); float rw=floor(pp.y); pp.x+=.5*mod(rw,2.); vec2 rr=h22(floor(pp)+.5); float lf=1.-smoothstep(.10,.35,max(length(gX),length(gY))); float g=id==6?mix(.70,1.28,rr.x)*(rr.y>.90?1.45:1.)*(rr.y<.10?.62:1.):mix(.88,1.12,rr.x)*(rr.y>.95?.72:1.); ti*=mix(1.,g,lf); }
  if(id==24){ float fpx=max(length(gX),length(gY)); vec2 m1=vec2(fract(al0.x/1.35)-.5,fract(al0.y/9.45+.3)-.5)*vec2(1.35,9.45),m2=vec2(fract(al0.x/10.8+.2)-.5,fract(al0.y/1.35)-.5)*vec2(10.8,1.35); float d=max(min(.31-abs(m1.x),.21-abs(m1.y)),min(.21-abs(m2.x),.31-abs(m2.y))); float t=smoothstep(-fpx,fpx,d); a.rgb=mix(a.rgb,vec3(.20,.205,.205)/max(ti,.1)*(.8+.4*mes),t); b.xy=mix(b.xy,vec2(.5),t*.8); }
  if(id==1||id==3){ float fpx=max(length(gX),length(gY)); vec3 rep=vec3(1.); float gl=0.;
    if(id==1){ vec2 cs=vec2(23.,5.2); vec2 pc=floor(al0/cs); vec2 r1=h22(pc+3.7); vec2 pq=al0-(pc+.5)*cs; vec2 ph=vec2(1.2+r1.x*7.5,.45+r1.y*1.3); vec2 po=(h22(pc+9.1)-.5)*(cs-2.*ph-.4)*.9; vec2 pe=ph-abs(pq-po); float pd=min(pe.x,pe.y); float has=step(h12(pc+1.3),.34); float ins=smoothstep(-fpx,fpx,pd)*has; rep*=mix(1.,mix(.62,1.22,step(.55,r1.x)),ins); gl=has*smoothstep(.030+fpx,.012,abs(pd))*step(-.05,pd);
      float sm=abs(fract(al0.y/3.4+.21)-.5)*3.4; rep*=1.-.32*smoothstep(.022+fpx,.004,sm)*(.4+.6*vn2(vec2(al0.x*.4,3.)))*min(1.,.03/max(fpx,.001)+.15); float jx=abs(fract(al0.x/61.+.37)-.5)*61.; rep*=1.-.38*smoothstep(.030+fpx,.006,jx);
      float cj=floor(al0.y/6.8),cx=floor(al0.x/21.); vec2 ch=h22(vec2(cx,cj)+.4); float cu=fract(al0.x/21.); float ck=abs(al0.y-(cj+.25+.5*ch.x)*6.8-(vn2(vec2(al0.x*.55,cj*7.))-.5)*1.5-(vn2(vec2(al0.x*3.1,cj*3.))-.5)*.22); gl=max(gl,step(ch.y,.30)*smoothstep(.024+fpx,.010,ck)*smoothstep(.0,.05,cu)*smoothstep(1.,.95,cu)*min(1.,.03/max(fpx,.001))*.85); float tr=exp(-pow((abs(fract(al0.y/3.4+.71)-.5)*3.4-.80)/.30,2.)); rep*=1.-.13*tr*(.5+.5*mac); b.b=mix(b.b,b.b*.86,tr); float oil=smoothstep(.80,.93,vn2(al0*vec2(.35,1.1)+7.)); rep*=1.-.20*oil; }
    else { float jx=abs(fract(al0.x/47.+.11)-.5)*47.; rep*=1.-.40*smoothstep(.028+fpx,.006,jx); vec2 pc=floor(al0/vec2(31.,60.)); float hs=step(h12(pc+5.),.4); vec2 pq=vec2((fract(al0.x/31.)-.5)*31.,0.); rep*=mix(vec3(1.),vec3(.86,1.02,1.05),hs*smoothstep(-fpx,fpx,2.6-abs(pq.x))); float fd=vn2(xz*.13+11.); rep*=mix(vec3(1.06,.98,.96),vec3(.86,1.0,1.03),fd); }
    ti*=rep; a.rgb=mix(a.rgb,vec3(.022,.021,.021),gl*.85); b.b=mix(b.b,.42,gl); }
  if(id==2||id==7){ float fpx=max(length(gX),length(gY)); float rut=smoothstep(.55,.85,vn2(vec2(al0.x*.05,al0.y*.32)+3.)); ti*=1.-.16*rut; vec2 pc=floor(al0/vec2(17.,3.1)); vec2 r1=h22(pc+2.2); vec2 pq=al0-(pc+.5)*vec2(17.,3.1); float ins=step(h12(pc+8.),.22)*smoothstep(-fpx,fpx,min(1.+r1.x*4.-abs(pq.x),.5+r1.y*.8-abs(pq.y))); ti*=mix(vec3(1.),mix(vec3(1.16,1.05,.98),vec3(.78,.84,.92),step(.5,r1.y)),ins); }
  mA=a.rgb*ti; mH=a.a; mR=b.b; mO=b.a; vec2 n=(b.rg*2.-1.)*nk; mN=vec2(c*n.x-s*n.y,s*n.x+c*n.y);
}
// ironwork and repairs that sit in the surface: colour, height, roughness and a tilt
void iron(vec2 q,float r,float w,inout vec3 A,inout float R,inout vec2 N,inout float O){ // round cover, r = radius
  float d=length(q); if(d>r+.09) return; float col=smoothstep(r+.055+w,r+.055-w,d)*smoothstep(r-w,r+w,d); float disc=smoothstep(r+w,r-w,d); vec2 g=abs(fract(q*13.)-.5); float st=smoothstep(.10,.30,min(g.x,g.y))*smoothstep(r*.80,r*.74,d); float rim=smoothstep(.012+w,.0,abs(d-r))+smoothstep(.010+w,.0,abs(d-r*.86))*.6; float hole=smoothstep(.022+w,.012,length(vec2(abs(q.x)-r*.62,q.y)));
  float k=smoothstep(.06,.012,w); A=mix(A,vec3(.20,.195,.185),col*.8); A=mix(A,mix(vec3(.075,.070,.066),vec3(.125,.115,.105),st*k+.5*(1.-k))*(1.-.65*clamp(rim+hole,0.,1.)),disc); R=mix(R,.52,disc); N=mix(N,(st-.5)*normalize(q+1e-4)*.25*k,disc); O*=1.-.4*clamp(rim,0.,1.)*disc; }
void gully(vec2 q,float w,inout vec3 A,inout float R,inout float O){ // street drain, q.x along the kerb
  vec2 h=vec2(.23,.15); vec2 e=h-abs(q); float d=min(e.x,e.y); float in1=smoothstep(-w,w,d); if(in1<=0.) return; float fr=smoothstep(.028+w,.028-w,d); float bar=smoothstep(.22,.30,abs(fract(q.x*15.)-.5)); bar=mix(bar,.45,smoothstep(.01,.03,w)); vec3 c=mix(vec3(.085,.078,.072),mix(vec3(.004),vec3(.095,.088,.08),bar),1.-fr); A=mix(A,c,in1); R=mix(R,.55,in1); O=mix(O,mix(.35,1.,max(bar,fr)),in1); }
// signed distance to the border of one class, positive inside it
float sdfAt(vec2 xz,int lay,int is){ vec2 p=gCell(xz)-.5; ivec2 c=ivec2(floor(p)); vec2 f=p-vec2(c); vec4 v; for(int q=0;q<4;q++){ vec4 g=texelFetch(uGround,ivec3(clamp(c+ivec2(q&1,q>>1),0,GROUND_LAST),lay),0); v[q]=(int(g.r*255.+.5)==is?1.:-1.)*g.b*.6375; } return mix(mix(v.x,v.y,f.x),mix(v.z,v.w,f.x),f.y); }
bool hard(int i){ return i>=1&&i<=4||i==7; } bool side(int i){ return i==5||i==6||i==11||i==12||i==16||i==20||i==13||i==23; }
`;
const SURF = /* glsl */ `
vec2 xz=vWPos.xz;
#ifndef FAR
 if(inHole(xz)) discard;
#endif
 gX=wDx().xz; gY=wDy().xz; float camD=distance(cameraPosition,vWPos); float mac=fbm2(xz*.011), mes=fbm2(xz*.09+7.); float fp=max(length(gX),length(gY));
#ifdef FAR
 tN=vec3(0.,1.,0.); int lay=-1;
#else
 vec2 e=vec2(2.,0.); 
#ifdef LID
 tN=vec3(0.,1.,0.);
#else
 tN=normalize(vec3(groundH(xz-e.xy)-groundH(xz+e.xy),4.,groundH(xz-e.yx)-groundH(xz+e.yx)));
#endif
 int lay=gLayer(xz);
#endif
vec3 ae=texture(uAerial,wUV(xz)).rgb; ae=ae*ae*vec3(.40,.41,.36); float far=lay<0?1.:smoothstep(280.,520.,camD); vec3 cA=ae; float cR=.9,cO=1.; vec2 cN=vec2(0.); vec2 faceN=vec2(0.); float paved=0.; int gK=-1;
if(far<.995){
  // every cell knows its material and the exact distance to the surveyed border, so edges stay ruler-straight
  vec2 p=gCell(xz)-.5; ivec2 c=ivec2(floor(p)); vec2 f=p-vec2(c); ivec4 K; vec4 Dd,An4,Mk,Bw=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y);
  for(int q=0;q<4;q++){ vec4 g=texelFetch(uGround,ivec3(clamp(c+ivec2(q&1,q>>1),0,GROUND_LAST),lay),0); K[q]=int(g.r*255.+.5); An4[q]=g.g; Dd[q]=g.b*.6375; Mk[q]=g.a; }
  int ia=K.x; float fa=-9.,aa=0.; int ib=-1; float fb=-9.,ab=0.; for(int q=0;q<4;q++){ int id=K[q]; if(id==ia&&fa>-8.||id==ib) continue; float s=0.; for(int m=0;m<4;m++) s+=Bw[m]*(K[m]==id?Dd[m]:-Dd[m]); if(s>fa){ ib=ia; fb=fa; ab=aa; ia=id; fa=s; aa=An4[q]; } else if(s>fb){ ib=id; fb=s; ab=An4[q]; } }
  if(fb<-8.) ib=-1;
  if(ib<0&&camD<70.&&(side(ia)||hard(ia))){ // the border is close but outside these four cells: look across it, or stones and faces end where the raster does
    float dn=dot(Bw,Dd); if(dn<.5){ vec2 gn=vec2((Dd.y-Dd.x)*(1.-f.y)+(Dd.w-Dd.z)*f.y,(Dd.z-Dd.x)*(1.-f.x)+(Dd.w-Dd.y)*f.x); float ln=length(gn); if(ln>.05){ vec4 g=texelFetch(uGround,ivec3(clamp(ivec2(p+.5-gn/ln*(dn+.17)*GROUND_DENSITY),0,GROUND_LAST),lay),0); int j=int(g.r*255.+.5); if(j!=ia&&(side(ia)?hard(j):side(j))){ ib=j; ab=g.g; fa=dn; fb=-dn; } } } }
  ivec2 I=ivec2(ia,ib); float ed=ib<0?1.:max(fa-fb,0.)*.5; float face=0.,fh=0.,kh=0.,low=0.; vec2 gd=vec2(0.),kt=vec2(0.); bool kerb=ib>=0&&((hard(I.x)&&side(I.y))||(side(I.x)&&hard(I.y)));
  if(kerb){ // signed distance to the border, positive on the pavement, and its slope inside this cell
    int is=side(ia)?ia:ib,ih=side(ia)?ib:ia; vec4 ev; for(int m=0;m<4;m++) ev[m]=((K[m]==is?Dd[m]:-Dd[m])-(K[m]==ih?Dd[m]:-Dd[m]))*.5; gd=4.*vec2((ev.y-ev.x)*(1.-f.y)+(ev.w-ev.z)*f.y,(ev.z-ev.x)*(1.-f.x)+(ev.w-ev.y)*f.x); float gl=length(gd); gd=gl>.2?gd/gl:vec2(0.); float d0=dot(Bw,ev); low=dot(Bw,Mk); { float ta=gl>.2?floor(atan(gd.x,-gd.y)*5.0929582+.5)*.19634954:-9.; kt=ta<-8.?vec2(0.):vec2(cos(ta),sin(ta)); }
    kh=(is==11||is==12||is==13||is==16||is==23?.07:ih==3||ih==4?.05:.115)*smoothstep(.22,.34,vn2(xz*.085+17.))*(1.-.86*smoothstep(.1,.9,low)); vec3 vd=vWPos-cameraPosition; vec2 sh=-vd.xz*(kh/max(abs(vd.y),.05)); float sl=length(sh); sh*=min(1.,.42/max(sl,1e-4)); float d1=d0; if(camD<55.){ d1=sdfAt(xz+sh,lay,is); d1=mix(d0,d1,smoothstep(55.,35.,camD)); }
    float ds=d1>0.?d1:(d0>0.?d0:d0); if(d1<=0.&&d0>0.){ face=1.; fh=d0/max(d0-d1,1e-3); } bool top=d1>0.; int nx=top||face>.5?is:ih; if(nx!=ia){ ib=ia; float t=aa; aa=ab; ab=t; ia=nx; } I=ivec2(ia,ib); ed=face>.5?0.:abs(top?d1:d0); }
  bool soft=(I.x>=11&&I.x<=15||I.x>=21)&&(I.y>=11&&I.y<=15||I.y>=21); bool verge=(I.x>=8&&I.x<=15||I.x>=21)!=(I.y>=8&&I.y<=15||I.y>=21); float wd=max(soft?.30:verge?.05:.006,fp*.75);
  gmat(I.x,aa*3.14159265,xz,mac,mes); vec3 A=mA; float H=mH,R=mR,O=mO; vec2 N2=mN; paved=I.x<=7?1.:0.; gK=I.x;
  if(I.y>=0&&ed<wd){ gmat(I.y,ab*3.14159265,xz,mac,mes); float t=.5+.5*clamp((ed+(H-mH)*(soft?.25:verge?.045:.0))/wd,-1.,1.); A=mix(mA,A,t); R=mix(mR,R,t); O=mix(mO,O,t); N2=mix(mN,N2,t); }
  // kerb stones, gutters, and the paint the orthophoto saw
  float ax=aa*3.14159265; vec2 al=vec2(cos(ax),sin(ax)); float lp=max(fp*.7,.0025);
  if(I.x>=1&&I.x<=7&&I.x!=3&&fp<.09){ // access covers in streets and squares
    vec2 mc=floor(xz/19.); vec2 mr=h22(mc+.7); vec2 mq=xz-(mc+.15+.7*mr)*19.; if(ed>.42&&h12(mc+4.)<.55&&dot(mq,mq)<.25) iron(mq,I.x==5?.20:.315,lp,A,R,N2,O); }
  if(kerb){ float d0=(side(I.x)?1.:-1.)*ed; float aw=max(fp*.7,.003); float kb=smoothstep(-aw,aw,d0)*smoothstep(.13+aw,.13-aw,d0); float gu=smoothstep(-.22,-.02,d0)*step(d0,0.)*(1.-face); float sa=dot(xz,dot(kt,kt)>.1?kt:al); float jn=smoothstep(.006+aw,.0,abs(d0))+smoothstep(.005+aw,.0,abs(d0-.13)); jn+=smoothstep(.006+aw,.0,abs(fract(sa)-.5)); vec3 kc=vec3(.215,.210,.198)*(.72+.5*mes)*(.9+.2*vn2(xz*60.))*(.90+.2*h11(floor(sa+.5))); float lj=.55*min(jn,1.)*smoothstep(.05,.01,fp);
    A=mix(A,kc*(1.-lj)*(1.+.22*smoothstep(.03,.0,d0)*step(0.,d0)),kb); N2*=1.-kb; N2+=vec2(-gd.x,gd.y)*.55*smoothstep(.028,.0,d0)*kb*step(0.,d0)*step(.03,kh); O*=mix(1.,.50,gu*smoothstep(.2,.02,fp)*smoothstep(.0,.08,kh)); A*=1.-.30*gu; R=mix(R,.82,kb); float leafy=smoothstep(.50,.72,vn2(xz*2.3+5.))*gu; A=mix(A,vec3(.060,.045,.028),leafy*.45);
    if(face>.5){ A=kc*(.62+.38*fh)*(1.-lj*step(abs(fract(sa)-.5),.012+aw)); A=mix(A,A*vec3(.55,.52,.47),smoothstep(.45,.0,fh)); O=mix(.45,.95,fh); R=.85; N2=vec2(0.); }
    else if(d0<-.03&&fp<.06){ float gc=floor(sa/17.); float gq=sa-(gc+.5)*17.-(h11(gc*1.7+floor(ax*9.))-.5)*9.; if(abs(gq)<.4&&h11(gc+.3)<.8) gully(vec2(gq,d0+.19),lp,A,R,O); } }
  far=max(far,0.); vec3 alow=textureLod(uAerial,wUV(xz),3.).rgb; alow*=alow; if(I.x>=11&&I.x<=16) A*=mix(vec3(1.),clamp(alow/vec3(.105,.125,.075),.55,1.7),.45);
  cA=mix(A,ae,far); cR=mix(R,.9,far); cO=mix(O,1.,far); cN=N2*(1.-far)*mix(1.,.35,smoothstep(20.,140.,camD)); faceN=face>.5?-gd*(1.-far):vec2(0.); paved*=1.-far;
}
#ifndef FAR
{ // nothing in this country is steeper than a dyke: what is, was a wall before the survey grid smeared it. Poured concrete in panels, stained from above, green at the foot.
  vec3 fN=normalize(cross(wDx(),wDy())); fN*=sign(fN.y+1e-5); float st=smoothstep(.80,.74,fN.y)*(1.-smoothstep(260.,420.,camD)); if(st>.01){ float wu=abs(fN.x)>abs(fN.z)?xz.y:xz.x,wv=vWPos.y; float aw=max(fp*.7,.004); vec2 pn=vec2(floor(wu/3.2),floor(wv/1.25)); float sm=vn2(vec2(wu,wv)*1.7)*.5+vn2(vec2(wu,wv)*7.)*.3+vn2(vec2(wu,wv)*33.)*.2; vec3 wc=vec3(.262,.255,.238)*(.80+.40*sm)*(.93+.14*h12(pn+3.)); float run=vn2(vec2(wu*2.6,wv*.16)); wc*=1.-.42*smoothstep(.50,.86,run); wc=mix(wc,vec3(.060,.075,.040),.38*smoothstep(.45,.80,vn2(vec2(wu*.7,wv*.9)+9.))*smoothstep(.55,.2,run)); float jn=max(smoothstep(.010+aw,.0,abs(fract(wu/3.2)-.5)*3.2),.55*smoothstep(.007+aw,.0,abs(fract(wv/1.25)-.5)*1.25))*smoothstep(.12,.03,fp); wc*=1.-.55*jn;
    cA=mix(cA,wc,st); cR=mix(cR,.88,st); cO=mix(cO,.92,st); paved*=1.-st; cN*=1.-st; if(st>.5) faceN=normalize(fN.xz+1e-4); } }
#endif
#ifndef FAR
// Separate neighbourhood-scale patina, repair patches and small-scale chips.
// All samples use world coordinates so neighbouring streamed tiles agree.
if(paved>.06&&camD<88.){
  float age=smoothstep(.22,.74,vn2(xz*.017+9.3)*.65+vn2(xz*.087-12.)*.35);
  float mask=paved*(1.-smoothstep(44.,88.,camD));
  float stain=vn2(xz*.78+3.1)*.52+vn2(xz*2.7)*.32+vn2(xz*8.3)*.16;
  float grime=smoothstep(.42,.79,stain)*(.14+.55*age);
  vec2 section=floor(xz/vec2(2.4,1.8));
  float repair=step(.89,h12(section+4.4))*smoothstep(.2,.6,age);
  float veins=abs(vn2(xz*1.65+stain*.32)-.5);
  float crack=(1.-smoothstep(.002,.012+min(.035,fp*.55),veins))*smoothstep(.47,.75,stain)*age*(1.-smoothstep(.01,.048,fp));
  float pits=smoothstep(.77,.94,vn2(xz*55.))*(1.-smoothstep(.006,.026,fp));
  float moss=smoothstep(.62,.81,stain)*smoothstep(.33,.86,age);
  cA*=mix(vec3(1.),mix(vec3(1.),vec3(.59,.53,.42),grime)*mix(vec3(1.),vec3(.78,.89,.53),moss),mask);
  cA*=1.-mask*(.46*crack+.32*pits+.12*repair+.08*age);
  cR=mix(cR,.96,mask*clamp(grime+.52*pits+.48*crack,0.,1.));
  cO*=1.-mask*(.39*crack+.14*grime);
  cN+=mask*(.024+.065*age)*(1.-smoothstep(.006,.045,fp))*(h22(floor(xz*67.))-.5);
}
// Things that have been laid in, spilt or trodden onto the street. Each belongs to a cell of the world, so it lies in the same place for everyone; crossings and
// painted signs are drawn on top of it.
if(paved>.5&&camD<60.&&uFx>.5){
  float kf=smoothstep(60.,38.,camD);
  if(gK==7||gK==2){ // oil under parked cars; in the rain it shines and shows a little colour
    vec2 cs=gK==7?vec2(2.7,3.1):vec2(9.,7.),mc=floor(xz/cs),mr=h22(mc+13.); if(h12(mc*3.1+2.)<(gK==7?.34:.16)){ vec2 o=xz-(mc+.25+.5*mr)*cs; float r=length(o*vec2(1.,.8+.5*mr.x))/(.16+.30*mr.y*mr.y)+(vn2(xz*11.)-.5)*.55+(vn2(xz*37.)-.5)*.2; float m=smoothstep(1.,.45,r)*kf; cA*=1.-.62*m; cR=mix(cR,.40,m*.7); float film=smoothstep(.35,.9,uWet)*smoothstep(1.35,.9,r)*smoothstep(.35,.8,r)*kf; cA+=(.5+.5*cos(6.28*(r*1.6+vec3(0.,.33,.67))))*film*.022; } }
  if((gK==5||gK==6)&&camD<16.){ // trodden chewing gum, most of it where many people walk
    vec2 mc=floor(xz/.36),mr=h22(mc+3.); float crowd=smoothstep(.45,.75,vn2(xz*.045+4.)); if(h12(mc+61.)<.03+.15*crowd){ vec2 o=xz-(mc+.15+.7*mr)*.36; float rr=.010+.014*mr.x,r=length(o*vec2(1.,.8+.4*mr.y))/rr+(vn2(xz*90.)-.5)*.3; float m=smoothstep(1.+fp/rr,.75,r)*smoothstep(16.,9.,camD); cA=mix(cA,mr.y<.55?vec3(.035,.034,.032):vec3(.30,.29,.27),m*.75); cR=mix(cR,.62,m); cN+=o/rr*m*.10; } }
}
if(camD<22.){
  for(int j=0;j<2;j++){
    vec4 shoe=uSoles[j];vec2 offset=xz-shoe.xy;
    float si=sin(shoe.z),co=cos(shoe.z);
    vec2 foot=vec2(dot(offset,vec2(co,-si)),dot(offset,vec2(si,co)))/vec2(.123,.207);
    float contact=(.58*exp(-1.6*dot(foot,foot))+.22*exp(-.26*dot(foot,foot)))*shoe.w;
    cA*=1.-contact;cO*=1.-contact*.65;
  }
  if(paved>.01&&uPuddle>.025){
    float crest=0.;
    for(int j=0;j<6;j++){
      vec4 f=uStrides[j];float age=uTime-f.z;
      if(age>=0.&&age<1.32){
        vec2 delta=xz-f.xy;float rad=length(delta);
        float edge=rad-(.07+.78*age-.19*age*age)*f.w;
        float fall=(1.-smoothstep(.02,.15,abs(edge)))*(1.-smoothstep(.05,1.32,age))*f.w;
        crest+=cos(edge*67.)*fall;
      }
    }
    if(abs(crest)>.001){
      float wetMark=puddleAt(xz,uPuddle)*paved;
      cA*=1.+wetMark*crest*.59;
      cA+=vec3(.082,.106,.13)*wetMark*max(0.,crest);
    }
  }
}
#endif
if(paved>.3) fineLayer(xz,gX,gY,0,camD,13.,.85*paved,cA,cN,cR);
diffuseColor.rgb=cA; gRough=cR; gAO=cO; gMetal=0.; gSoak=1.-paved;
#ifndef FAR
{ // the Van Gogh cycle path in Nuenen: phosphorescent stones that swirl like his sky
  vec2 vg=xz-vec2(3762.,-1251.); float w=smoothstep(170.,120.,length(vg)); if(w>.01){ int id=gId(xz); if(id==3||id==4||id==5||id==20||id==1){ vec2 q=xz*7.; vec2 c=floor(q); vec2 r=h22(c); float d=length(fract(q)-.2-.6*r); float sw=.5+.5*sin(length(xz-floor(xz/7.)*7.-3.5)*4.2-uTime*.5+r.x*1.2); float st=smoothstep(.30,.12,d)*step(.42,r.y); vec3 gc=mix(vec3(.05,.95,.75),vec3(.35,.55,1.),sw); diffuseColor.rgb=mix(diffuseColor.rgb,gc*.45,st*w*.7); gEmi+=gc*st*w*(.04+uNight*(.35+1.6*sw*sw)); } } }
#endif
`;
const NORM = /* glsl */ `
if(dot(faceN,faceN)>.01) normal=toView(normalize(vec3(faceN.x,.25,faceN.y))); else { vec3 tx=normalize(vec3(tN.y,-tN.x,0.)); vec3 tz=cross(tx,tN); vec3 q=normalize(tx*cN.x-tz*cN.y+tN*sqrt(max(.2,1.-dot(cN,cN)))); normal=toView(q); }
`;
const VERT_PARS = /* glsl */ `uniform vec4 uLodCam; attribute float skirt;`;
const VERT = /* glsl */ `
{ float S=instanceMatrix[0][0]; vec2 o0=vec2(instanceMatrix[3][0],instanceMatrix[3][2]); vec2 w0=o0+position.xz*S; float dist=length(vec3(w0-uLodCam.xz,uLodCam.w)); float R=S*${K.toFixed(2)};
  float m=smoothstep(.68,.98,dist/R); vec2 g=position.xz*${GRID.toFixed(1)}; vec2 fr=fract(g*.5)*2.; vec2 p=(g-fr*m)/${GRID.toFixed(1)}; transformed.xz=p; vec2 wq=o0+p*S; float cel=step(178.,wq.x)*step(wq.x,295.)*step(26.,wq.y)*step(wq.y,62.); /* no curtain hanging into the cycle park */ transformed.y=groundH(wq)-skirt*mix(S*.05+.1,.12,cel); objectNormal=vec3(0.,1.,0.); }
`;

export class Terrain {
  /** the same ground on a surface of its own: streets over tunnels */
  lid!: THREE.Material;
  mesh: THREE.InstancedMesh; shadow: THREE.InstancedMesh; far: THREE.Mesh; group = new THREE.Group();
  private lod = { value: new THREE.Vector4() };
  private m = new THREE.Matrix4(); private fr = new THREE.Frustum(); private pm = new THREE.Matrix4(); private box = new THREE.Box3();
  private minmax: Float32Array[] = [];
  constructor(private hf: Heightfield) {
    const g = new THREE.BufferGeometry(); const pos: number[] = [], sk: number[] = [], ix: number[] = []; const W = GRID + 1;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { pos.push(i / GRID, 0, j / GRID); sk.push(0); }
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) { const a = j * W + i; if ((i + j) & 1) ix.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); else ix.push(a, a + W, a + W + 1, a, a + W + 1, a + 1); }
    const edge = (f: (k: number) => [number, number], flip: boolean) => { const s = pos.length / 3; for (let k = 0; k < W; k++) { const [i, j] = f(k); pos.push(i / GRID, 0, j / GRID); sk.push(1); } for (let k = 0; k < GRID; k++) { const [i, j] = f(k), [i2, j2] = f(k + 1); const a = j * W + i, b = j2 * W + i2, c = s + k, d = s + k + 1; flip ? ix.push(a, b, c, b, d, c) : ix.push(a, c, b, b, c, d); } };
    edge((k) => [k, 0], true); edge((k) => [k, GRID], false); edge((k) => [0, k], false); edge((k) => [GRID, k], true);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('skirt', new THREE.Float32BufferAttribute(sk, 1)); g.setIndex(ix);
    const uniforms = { uLodCam: this.lod, uHoleA: G.uHoleA, uHoleB: G.uHoleB };
    const mat = makeMat({ name: 'terrain', uniforms, vertPars: VERT_PARS, vert: VERT, fragPars: FRAG, surface: SURF, normal: NORM, depthPars: 'uniform vec4 uHoleA[3]; uniform vec2 uHoleB[3]; bool inHole(vec2 p){ for(int i=0;i<3;i++){ vec2 d=p-uHoleA[i].xy; if(abs(dot(d,uHoleA[i].zw))<uHoleB[i].x&&abs(-d.x*uHoleA[i].w+d.y*uHoleA[i].z)<uHoleB[i].y) return true; } return false; }', depthFrag: 'if(inHole(vWPos.xz)) discard;' });
    this.mesh = new THREE.InstancedMesh(g, mat, MAX); this.mesh.frustumCulled = false; this.mesh.name = 'terrain';
    this.shadow = new THREE.InstancedMesh(g, mat, MAX); this.shadow.frustumCulled = false; this.shadow.castShadow = true; this.shadow.layers.set(L_SHADOW); (this.shadow as any).customShadow = (mat as any).depthMat;
    // flat Brabant beyond the edge of the map
    const fp: number[] = [], fi: number[] = []; const R = [0, 40, 160, 500, 1300, 3000, 6500]; const M = 128; const Q2 = M * 4; const ed = (k: number, r: number): [number, number] => { const s = Math.floor(k / M) % 4, t = ((k % M) / M) * 2 - 1, m = (EX - HX) / 2, X = WX / 2 - 2 + r, Z = HZ - 2 + r; return s === 0 ? [m + t * X, -Z] : s === 1 ? [m + X, t * Z] : s === 2 ? [m - t * X, Z] : [m - X, -t * Z]; };
    R.forEach((r) => { for (let k = 0; k <= Q2; k++) { const [x, z] = ed(k % Q2, r); const cx = Math.max(-HX + 4, Math.min(EX - 4, x)), cz = Math.max(-HZ + 4, Math.min(HZ - 4, z)); const h0 = hf.at(cx, cz); fp.push(x, r === 0 ? h0 - 0.3 : h0 * Math.exp(-r / 700) + 1.5 * (1 - Math.exp(-r / 700)), z); } });
    for (let ri = 0; ri < R.length - 1; ri++) for (let k = 0; k < Q2; k++) { const a = ri * (Q2 + 1) + k, b = a + 1, c = a + Q2 + 1, d = c + 1; fi.push(a, b, c, b, d, c); }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fg.setAttribute('normal', new THREE.Float32BufferAttribute(fp.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); fg.setIndex(fi);
    this.far = new THREE.Mesh(fg, makeMat({ name: 'terrain-far', uniforms, defines: { FAR: 1 }, params: { side: THREE.DoubleSide }, fragPars: FRAG, surface: SURF, normal: NORM })); this.far.frustumCulled = false;
    this.lid = makeMat({ name: 'terrain-lid', uniforms, defines: { LID: 1 }, params: { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }, fragPars: FRAG, surface: SURF, normal: NORM });
    this.group.add(this.mesh, this.shadow, this.far); this.bounds();
  }
  private bounds() { for (let l = 0; l < LEVELS; l++) { const s = S0 << l, n = WX / s, q2 = WZ / s; const a = new Float32Array(n * q2 * 2); for (let j = 0; j < q2; j++) for (let i = 0; i < n; i++) { let lo = 1e9, hi = -1e9; if (l === 0) { for (let v = 0; v <= 64; v += 8) for (let u2 = 0; u2 <= 64; u2 += 8) { const h = this.hf.floor(i * s - HX + u2, j * s - HZ + v); lo = Math.min(lo, h); hi = Math.max(hi, h); } } else { const p = this.minmax[l - 1], m = n * 2; for (const [q, w] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const k = ((j * 2 + w) * m + i * 2 + q) * 2; lo = Math.min(lo, p[k]); hi = Math.max(hi, p[k + 1]); } } a[(j * n + i) * 2] = lo; a[(j * n + i) * 2 + 1] = hi; } this.minmax[l] = a; } }
  update(cam: THREE.PerspectiveCamera) {
    const p = cam.position; const dy = Math.max(0, p.y - Math.max(this.hf.at(p.x, p.z), 0) - 12); this.lod.value.set(p.x, p.y, p.z, dy);
    this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.pm); let n = 0, ns = 0;
    const visit = (l: number, i: number, j: number) => {
      const s = S0 << l, x = i * s - HX, z = j * s - HZ; const dx = Math.max(x - p.x, 0, p.x - x - s), dz = Math.max(z - p.z, 0, p.z - z - s); const d = Math.hypot(dx, dz, dy);
      if (l > 0 && d < (s / 2) * K) { for (let q = 0; q < 4; q++) visit(l - 1, i * 2 + (q & 1), j * 2 + (q >> 1)); return; }
      const mm = this.minmax[l], w = WX / s, k = (j * w + i) * 2; this.m.makeScale(s, 1, s).setPosition(x, 0, z); if (ns < MAX && d < (touchMode ? 160 : 1200)) this.shadow.setMatrixAt(ns++, this.m);
      this.box.min.set(x, mm[k] - 4, z); this.box.max.set(x + s, mm[k + 1] + 1, z + s); if (n < MAX && this.fr.intersectsBox(this.box)) this.mesh.setMatrixAt(n++, this.m);
    };
    const top = LEVELS - 1, c = WX / (S0 << top), c2 = WZ / (S0 << top); for (let j = 0; j < c2; j++) for (let i = 0; i < c; i++) visit(top, i, j);
    this.mesh.count = n; this.shadow.count = ns; this.mesh.instanceMatrix.needsUpdate = true; this.shadow.instanceMatrix.needsUpdate = true;
  }
}
void G;
