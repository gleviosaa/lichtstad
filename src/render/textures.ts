import * as THREE from 'three';
import { G } from './globals';
import { blit, fsMat, rt } from './fullscreen';

// Every surface in the game is authored here as a tileable GPU-baked PBR layer (albedo+height, normal+roughness+AO).
export const T = {
  grass: 0, dirt: 1, klinker: 2, asphalt: 3, slabs: 4, rock: 5, gravel: 6, forest: 7, brick: 8, concrete: 9, plaster: 10,
  pantile: 11, zinc: 12, metal: 13, wood: 14, ashlar: 15, bark: 16, moss: 17, hedge: 18, leather: 19, brass: 20, slate: 21,
} as const;
export type TexName = keyof typeof T;
/** metres covered by one repeat */
export const TILE_M = [3, 3, 1.6, 3, 2.4, 7, 2, 3, 1.28, 4, 3, 1.5, 2.4, 2, 2, 3, 1.2, 3, 1.1, 0.35, 1, 1.6];
export const LAYERS = TILE_M.length;

const LIB = /* glsl */ `
uniform int uL; uniform int uOut; uniform float uSize;
vec2 wrp(vec2 p,vec2 m){return mod(p,m);}
float H1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 H2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p,vec2 m){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(H1(wrp(i,m)),H1(wrp(i+vec2(1,0),m)),f.x),mix(H1(wrp(i+vec2(0,1),m)),H1(wrp(i+vec2(1,1),m)),f.x),f.y);}
float gn(vec2 p,vec2 m){vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.); float r[4];
  for(int k=0;k<4;k++){vec2 c=vec2(float(k&1),float(k>>1)); float a=H1(wrp(i+c,m))*6.2831853; r[k]=dot(vec2(cos(a),sin(a)),f-c);}
  return mix(mix(r[0],r[1],u.x),mix(r[2],r[3],u.x),u.y)*.7+.5;}
float fb(vec2 uv,float per,int oct){float s=0.,a=.5,n=0.;for(int i=0;i<oct;i++){s+=a*gn(uv*per+float(i)*7.3*0.,vec2(per));n+=a;a*=.5;per*=2.;}return s/n;}
float rdg(vec2 uv,float per,int oct){float s=0.,a=.5,n=0.;for(int i=0;i<oct;i++){float v=1.-abs(gn(uv*per,vec2(per))*2.-1.);s+=a*v*v;n+=a;a*=.5;per*=2.;}return s/n;}
// F1, F2, cell id
vec4 vor(vec2 uv,vec2 m){vec2 p=uv*m,i=floor(p),f=fract(p);float a=9.,b=9.;vec2 id=vec2(0.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 c=wrp(i+g,m);vec2 r=g+.12+.76*H2(c)-f;float d=dot(r,r);if(d<a){b=a;a=d;id=c;}else if(d<b)b=d;}
  return vec4(sqrt(a),sqrt(b),id);}
float sb(float a,float b,float x){return smoothstep(a,b,x);}
struct S{vec3 a;float h;float r;float ao;};
float box(vec2 f,vec2 sz,float bev){vec2 d=min(f,sz-f);return sb(0.,bev,min(d.x,d.y));}
S bricks(vec2 uv,vec2 n,vec2 cell,float mortar,int bond){
  // uv 0..1, n = bricks per tile, cell = metres of one brick
  vec2 p=uv*n; float row=floor(p.y); float off=bond==0?.5*mod(row,2.):.25*mod(row,2.)+.5*step(1.5,mod(row,4.)); p.x+=off;
  vec2 id=wrp(vec2(floor(p.x),row),n); vec2 f=fract(p)*cell;
  float wob=(fb(uv,24.,3)-.5)*.004; float b=box(f+wob,cell,.0); vec2 d=min(f,cell-f)+wob; float e=min(d.x,d.y);
  float m=sb(mortar*.35,mortar*.75,e); float r=H1(id+3.); float r2=H1(id+17.);
  S s; s.h=m*(.72+.22*r)+.12*fb(uv,40.,4)*m+.10*fb(uv,60.,2)*(1.-m); s.a=vec3(r,r2,m); s.r=.86; s.ao=mix(.55,1.,sb(0.,mortar*1.6,e)); return s; }
S layer(vec2 uv){
  S s; s.a=vec3(.5);s.h=.5;s.r=.9;s.ao=1.;
  if(uL==0){ // grass
    float c=fb(uv,5.,5), cl=fb(uv,18.,4); float bl=0.; for(int i=0;i<3;i++){float a=float(i)*1.05+.3; float k=float(i); vec2 q=vec2(uv.x*(i==1?1.:1.)+uv.y*(k-1.),uv.y); bl=max(bl,vn(vec2(q.x*300.,q.y*64.),vec2(300.,64.)));}
    s.h=.5*cl+.5*bl; s.a=mix(vec3(.052,.090,.021),vec3(.128,.180,.044),bl*.5+cl*.5); s.a=mix(s.a,vec3(.185,.175,.070),sb(.55,.8,c)*.5); s.a*=.76+.38*bl; s.r=.92; s.ao=.66+.34*bl;
  } else if(uL==1){ // dirt
    float c=fb(uv,4.,6); vec4 v=vor(uv,vec2(34.)); float st=sb(.42,.2,v.x)*step(.62,H1(v.zw)); s.h=c*.7+st*.35+.12*fb(uv,60.,3); s.a=mix(vec3(.105,.070,.042),vec3(.225,.165,.105),c*1.1-.1); s.a=mix(s.a,vec3(.26,.24,.21)*(.6+.6*H1(v.zw+5.)),st*.8); s.r=.95-.1*st; s.ao=.7+.3*s.h;
  } else if(uL==2){ // klinkers in herringbone, the paving of every Dutch street
    vec2 g=uv*16.; vec2 i=floor(g),f=fract(g); float k=mod(i.x-i.y,4.); vec2 q; vec2 id; // 2x1 bricks
    if(k<.5){q=f;id=i;} else if(k<1.5){q=f+vec2(1.,0.);id=i-vec2(1.,0.);} else if(k<2.5){q=f.yx+vec2(1.,0.);id=i-vec2(0.,1.)+.37;} else {q=f.yx;id=i+.37;}
    id=wrp(id,vec2(16.)); vec2 d=min(q,vec2(2.,1.)-q); float wob=(fb(uv,20.,3)-.5)*.10; float e=min(d.x,d.y)+wob; float m=sb(.03,.11,e); float r=H1(id*1.7+2.),r2=H1(id+31.);
    float n=fb(uv,64.,4); s.h=m*(.74+.12*r)+n*.07*m; vec3 base=mix(vec3(.200,.098,.068),vec3(.245,.130,.092),r); base=mix(base,vec3(.155,.100,.088),step(.75,r2)*.6); base=mix(base,vec3(.27,.165,.12),step(.9,r)*.5);
    s.a=base*(.86+.28*n); s.a=mix(vec3(.082,.068,.056)*(.7+.6*n),s.a,m); float moss=sb(.52,.75,fb(uv,6.,4))*(1.-m); s.a=mix(s.a,vec3(.055,.085,.022),moss*.8); s.r=mix(.95,.70+.2*n,m); s.ao=mix(.5,1.,sb(.0,.22,e));
  } else if(uL==3){ // asphalt
    vec4 v=vor(uv,vec2(250.)); vec4 v2=vor(uv,vec2(140.)); float ag=1.-v.x; float n=fb(uv,5.,5); float cr=sb(.035,.0,abs(gn(uv*5.+fb(uv,12.,3)*.6*0.+0.,vec2(5.))-.5))*sb(.66,.78,fb(uv,3.,3));
    s.h=.5+.10*ag+.05*sb(.5,.2,v2.x)+.05*n-cr*.16; float g=H1(v.zw); s.a=vec3(.088,.088,.089)*(.70+.6*n)+vec3(.085)*step(.78,g)*sb(.5,.2,v.x)*.9+vec3(.05)*step(.8,H1(v2.zw))*sb(.4,.2,v2.x)-vec3(.035)*step(g,.16)*sb(.5,.2,v.x); s.a*=1.-cr*.45; s.r=.82+.12*n; s.ao=.8+.2*ag-cr*.3;
  } else if(uL==4){ // hardstone plaza slabs
    vec2 n=vec2(4.,8.); vec2 p=uv*n; float row=floor(p.y); p.x+=.5*mod(row,2.); vec2 id=wrp(vec2(floor(p.x),row),n); vec2 f=fract(p)*vec2(.6,.3); vec2 d=min(f,vec2(.6,.3)-f); float e=min(d.x,d.y); float m=sb(.0015,.006,e);
    float r=H1(id+7.); float n1=fb(uv,14.,5),sp=vn(uv*380.,vec2(380.)); s.h=m*(.8+.12*r)+n1*.06; vec3 b=mix(vec3(.268,.262,.252),vec3(.318,.310,.297),r); b=mix(b,vec3(.215,.222,.230),step(.86,H1(id+41.))*.5); s.a=b*(.75+.35*n1)*(.88+.24*sp); s.a=mix(vec3(.07,.066,.058),s.a,m); s.a*=mix(1.,.72,sb(.55,.75,fb(uv,3.,5))); s.r=mix(.95,.50+.26*n1,m); s.ao=mix(.6,1.,sb(0.,.02,e));
  } else if(uL==5){ // rock
    vec2 w=vec2(fb(uv,4.,4),fb(uv+.37,4.,4))-.5; vec2 q=uv+w*.10; float a=rdg(q,3.,6); vec4 v=vor(q+w*.05,vec2(5.,7.)); float crack=sb(.0,.10,v.y-v.x); float strata=fb(vec2(q.x*1.,q.y*1.)+vec2(0.,0.),3.,3); float st=.5+.5*sin((uv.y*12.+strata*2.)*6.2831853);
    s.h=.42*a+.30*H1(v.zw)*crack+.18*crack+.12*st+.12*fb(uv,40.,4); float n=fb(uv,7.,5); s.a=mix(vec3(.150,.138,.122),vec3(.340,.318,.285),s.h*.9); s.a=mix(s.a,vec3(.245,.185,.120),sb(.5,.75,n)*.55); s.a*=.7+.5*fb(uv,30.,4); float li=sb(.60,.72,fb(uv,16.,4)); s.a=mix(s.a,vec3(.36,.37,.29),li*.45); s.r=.88; s.ao=.45+.55*sb(.15,.6,s.h);
  } else if(uL==6){ // gravel
    vec4 v=vor(uv,vec2(22.)); vec4 v2=vor(uv+.013,vec2(46.)); float a=sb(.62,.05,v.x),b=sb(.6,.05,v2.x)*.55; float t=step(b,a*step(.35,H1(v.zw))); float r=mix(H1(v2.zw),H1(v.zw),t); s.h=max(a*step(.35,H1(v.zw)),b); s.a=mix(vec3(.24,.205,.160),vec3(.43,.395,.340),r)*(.5+.6*s.h); s.r=.85; s.ao=.4+.6*s.h;
  } else if(uL==7){ // forest floor
    float c=fb(uv,5.,5); float h=0.; vec3 a=mix(vec3(.060,.044,.026),vec3(.115,.082,.048),c);
    for(int k=0;k<4;k++){float fk=float(k); vec2 m=vec2(15.+fk*4.); vec2 p=uv*m; vec2 i=floor(p); vec2 id=wrp(i,m)+fk*19.; vec2 r=H2(id); vec2 q=fract(p)-.5-(r-.5)*.35; float an=r.x*6.283; q=mat2(cos(an),-sin(an),sin(an),cos(an))*q; float l=length(vec2(q.x*2.6,q.y*1.25+q.x*q.x*1.2)); float lf=sb(.47,.40,l); if(lf>.0){ vec3 lc=mix(vec3(.24,.115,.035),vec3(.32,.20,.07),r.y); lc=mix(lc,vec3(.13,.075,.04),step(.6,H1(id+3.))); lc*=.75+.4*sb(.0,.03,abs(q.x)); a=mix(a,lc,lf); h=mix(h,.3+.16*fk+q.y*.4,lf);} }
    s.h=h+c*.25; s.a=mix(a,vec3(.055,.085,.022),sb(.56,.70,fb(uv,8.,4))*.75); s.r=.93; s.ao=.55+.45*sb(.0,.6,s.h);
  } else if(uL==8){ // Eindhoven brick
    s=bricks(uv,vec2(6.,20.),vec2(.2133,.064),.011,0); float r=s.a.x,r2=s.a.y,m=s.a.z; float n=fb(uv,30.,4); vec3 b=mix(vec3(.60,.58,.56),vec3(1.,1.,1.),r); b=mix(b,vec3(.55,.50,.52),step(.86,r2)*.7); b*=.78+.42*n; s.a=mix(vec3(.78,.76,.72)*(.7+.4*n),b,m); s.a.r=m; s.a=mix(vec3(.80,.77,.72)*(.62+.5*n),b,m); s.r=mix(.95,.82,m);
  } else if(uL==9){ // board formed concrete
    float bd=floor(uv.y*16.); float l=fract(uv.y*16.); float n=fb(uv,3.,6); float gr=fb(vec2(uv.x,uv.y*1.),8.,3)*.5+.5*vn(vec2(uv.x*14.,uv.y*190.),vec2(14.,190.)); float seam=sb(.0,.05,min(l,1.-l)); vec2 th=abs(fract(uv*vec2(4.,4.))-.5); float hole=sb(.018,.024,length(th)); float pan=sb(.0,.004,min(abs(fract(uv.x*2.)-.5),abs(fract(uv.y*2.)-.5)));
    vec4 v=vor(uv,vec2(40.)); float pit=sb(.10,.16,v.x+step(.25,H1(v.zw))); s.h=(.6+.08*H1(vec2(bd,1.))+.10*gr)*mix(.86,1.,seam)*mix(.4,1.,hole)*mix(.7,1.,pan)*mix(.75,1.,pit); float dr=fb(vec2(uv.x,uv.y),6.,4); float streak=vn(vec2(uv.x*46.,uv.y*2.),vec2(46.,2.)); s.a=vec3(.78,.765,.735)*(.70+.45*n)*(.92+.12*gr)*mix(.75,1.,seam)*mix(.5,1.,hole); s.a*=1.-.22*sb(.55,.9,streak)*dr*1.4; s.r=.86-.1*n; s.ao=mix(.7,1.,seam*hole*pan);
  } else if(uL==10){ // plaster / painted
    float n=fb(uv,4.,6),f=fb(uv,90.,3); s.h=.5+.18*f+.15*n; float crk=sb(.012,.0,abs(fb(uv+.21,6.,5)-.5))*sb(.55,.65,n); s.h-=crk*.2; s.a=vec3(.92,.91,.89)*(.80+.28*n)*(.95+.08*f)*(1.-crk*.35); s.r=.86; s.ao=1.-crk*.3;
  } else if(uL==11){ // Dutch pantiles
    vec2 n=vec2(6.,5.); vec2 p=uv*n; vec2 id=wrp(floor(p),n); vec2 f=fract(p); float r=H1(id+2.); float w=sin((f.x)*6.2831853); float prof=.5+.5*w; prof=mix(prof,sb(.0,.2,f.x)*sb(1.,.85,f.x),.25); float ov=f.y; s.h=prof*.62+(1.-ov)*.30+r*.05; float e=sb(.0,.07,f.y); s.h*=mix(.62,1.,e); float nn=fb(uv,20.,5); s.a=mix(vec3(.78,.70,.64),vec3(1.,.98,.95),r)*(.62+.6*nn); s.a*=mix(.45,1.,e); s.a=mix(s.a,vec3(.42,.46,.34),sb(.56,.72,fb(uv,7.,5))*.6); s.r=.80; s.ao=.5+.5*prof*e+.1;
  } else if(uL==12){ // standing seam zinc
    float x=fract(uv.x*4.); float seam=sb(.045,.02,min(x,1.-x)); float n=fb(uv,5.,5); float y=sb(.0,.006,abs(fract(uv.y*1.)-.5)); s.h=.4+.6*seam+.03*n+.02*y; s.a=vec3(.80,.83,.86)*(.72+.42*n)*(1.-.15*sb(.5,.8,vn(vec2(uv.x*50.,uv.y*3.),vec2(50.,3.)))); s.r=.42+.25*n; s.ao=1.-.35*sb(.10,.04,min(x,1.-x))*(1.-seam);
  } else if(uL==13){ // riveted metal plate
    vec2 n=vec2(2.); vec2 f=fract(uv*n); vec2 d=min(f,1.-f); float e=min(d.x,d.y); float pn=sb(.004,.014,e); vec2 rv=abs(fract(uv*n*8.)-.5); float edge=step(e,.0625+.04)*step(.02,e); float riv=sb(.20,.10,length(fract(uv*n*8.)-.5))*step(e,.12); float br=vn(vec2(uv.x*6.,uv.y*420.),vec2(6.,420.)); float g=fb(uv,6.,5); s.h=.5*pn+.30*riv+.03*br+.05*g; float ru=sb(.52,.70,fb(uv,9.,5)+(1.-pn)*.12); s.a=mix(vec3(.82,.83,.85)*(.75+.3*br*.5+.3*g*.6),vec3(.42,.25,.16)*(.6+.7*fb(uv,40.,3)),ru*.55); s.r=mix(.34+.18*br+.15*g,.85,ru*.7); s.ao=mix(.6,1.,pn); 
  } else if(uL==14){ // planks
    float k=floor(uv.y*10.); float f=fract(uv.y*10.); float off=H1(vec2(k,3.)); float gr=vn(vec2((uv.x+off)*8.,uv.y*260.+fb(uv,6.,3)*0.),vec2(8.,260.)); float wv=fb(vec2(uv.x,uv.y),10.,4); float ring=.5+.5*sin((uv.y*10.*6.+wv*7.+off*20.)*6.2831853*.5); float seam=sb(.0,.07,min(f,1.-f)); float ex=fract(uv.x+off); float js=sb(.0,.004,min(ex,1.-ex)); s.h=(.55+.2*gr+.12*ring+.1*H1(vec2(k,8.)))*seam*js; s.a=mix(vec3(.62,.55,.46),vec3(1.,.94,.84),gr*.5+ring*.3)*(.72+.35*H1(vec2(k,5.)))*(.8+.3*wv); s.a*=mix(.3,1.,seam*js); s.r=.78+.12*gr; s.ao=mix(.4,1.,sb(.0,.14,min(f,1.-f)));
  } else if(uL==15){ // ashlar
    vec2 n=vec2(3.,6.); vec2 p=uv*n; float row=floor(p.y); p.x+=.5*mod(row,2.); vec2 id=wrp(vec2(floor(p.x),row),n); vec2 f=fract(p)*vec2(1.,.5); vec2 d=min(f,vec2(1.,.5)-f)+(fb(uv,16.,4)-.5)*.02; float e=min(d.x,d.y); float m=sb(.006,.034,e); float r=H1(id+11.); float c=fb(uv,22.,5); float n1=fb(uv,4.,5); vec4 v=vor(uv,vec2(60.)); float pit=sb(.08,.18,v.x+step(.18,H1(v.zw))); s.h=m*(.75+.12*r)*mix(.86,1.,pit)+.14*c; s.a=mix(vec3(.72,.67,.58),vec3(.98,.93,.84),r)*(.66+.5*c)*(.8+.3*n1); s.a=mix(vec3(.50,.46,.40),s.a,m); s.a*=mix(1.,.55,sb(.54,.78,fb(uv,5.,6))); s.r=.88; s.ao=mix(.5,1.,sb(.0,.05,e))*mix(.8,1.,pit);
  } else if(uL==16){ // bark
    vec2 q=vec2(uv.x,uv.y)+vec2((fb(uv,5.,4)-.5)*.09,0.); float a=0.; for(int k=0;k<3;k++){vec2 m=vec2(9.*pow(2.,float(k)),2.*pow(2.,float(k))); float v=1.-abs(gn(q*m,m)*2.-1.); a+=v*v*pow(.5,float(k)+1.);} s.h=a+.1*fb(uv,50.,3); s.a=mix(vec3(.105,.090,.074),vec3(.400,.355,.300),sb(.12,.85,a)); s.a=mix(s.a,vec3(.10,.13,.05),sb(.55,.7,fb(uv,5.,4))*.55); s.r=.95; s.ao=.35+.65*sb(.1,.7,a);
  } else if(uL==17){ // ancient mossy masonry
    vec4 v=vor(uv+(fb(uv,5.,3)-.5)*.05,vec2(6.,9.)); float m=sb(.03,.17,v.y-v.x); float r=H1(v.zw); float c=fb(uv,18.,5); s.h=m*(.6+.25*r)+.22*c; s.a=mix(vec3(.200,.192,.178),vec3(.360,.345,.315),r)*(.55+.75*c); float ms=sb(.42,.66,fb(uv,5.,5)+(1.-m)*.18); s.a=mix(s.a*mix(.4,1.,m),vec3(.062,.100,.022)*(.6+.9*fb(uv,60.,3)),ms*.85); s.h+=ms*.10; s.r=.92; s.ao=mix(.45,1.,m);
  } else if(uL==18){ // clipped hedge: dense small leaves over a dark interior
    float h=0.; vec3 a=vec3(.012,.020,.006)*(.6+.8*fb(uv,12.,3)); float ao=.25;
    for(int k=0;k<5;k++){ float fk=float(k); vec2 m=vec2(30.+fk*6.); vec2 p=uv*m+fk*.37*0.; vec2 i=floor(p); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c=i+vec2(x,y); vec2 id=wrp(c,m)+fk*23.; vec2 r=H2(id); vec2 q=p-c-.5-(r-.5)*.8; float an=H1(id+7.)*6.283; q=mat2(cos(an),-sin(an),sin(an),cos(an))*q; float l=length(vec2(q.x*2.1+q.y*q.y*.6,q.y*1.15)); float lf=sb(.46,.40,l); if(lf>0.){ float hh=.25+.15*fk+.10*(1.-l*2.); vec3 lc=mix(vec3(.040,.085,.016),vec3(.105,.170,.040),r.x*.7+fk*.07); lc=mix(lc,vec3(.16,.18,.05),step(.93,r.y)); lc*=.72+.42*sb(.0,.05,abs(q.x))-.25*l; if(hh>h){ a=mix(a,lc*(.45+.14*fk),lf); h=mix(h,hh,lf); ao=mix(ao,.35+.16*fk,lf);} } } }
    s.h=h; s.a=mix(a,vec3(dot(a,vec3(.33))),.12)*.92; s.r=.66; s.ao=min(1.,ao);
  } else if(uL==19){ // leather and canvas
    vec4 v=vor(uv,vec2(38.)); float g=sb(.0,.22,v.y-v.x); vec2 w=uv*64.; float we=.5+.25*sin(w.x*6.2831853)*sin(w.y*6.2831853); float n=fb(uv,6.,5); s.h=.5*g+.3*n+.15*we; s.a=vec3(1.)*(.74+.18*g+.25*n); s.r=.72+.15*n; s.ao=.8+.2*g;
  } else if(uL==20){ // worn brass
    float n=fb(uv,5.,6); float sc=0.; for(int k=0;k<3;k++){float fk=float(k);sc=max(sc,sb(.985,1.,vn(vec2(uv.x*(3.+fk),uv.y*300.+uv.x*30.*fk*0.),vec2(3.+fk,300.))));} s.h=.5+.05*n-.06*sc; float pat=sb(.5,.75,fb(uv,8.,5)); s.a=mix(vec3(1.),vec3(.42,.52,.44),pat*.45)*(.8+.3*n); s.r=.24+.25*n+.3*pat; s.ao=1.;
  } else { // slate
    vec2 n=vec2(8.,8.); vec2 p=uv*n; float row=floor(p.y); p.x+=.5*mod(row,2.); vec2 id=wrp(vec2(floor(p.x),row),n); vec2 f=fract(p); float r=H1(id+4.); float e=min(min(f.x,1.-f.x)*.8,f.y); float m=sb(.0,.05,e); s.h=(1.-f.y)*.5+.2*r+.2*m+.1*fb(uv,30.,4); s.a=mix(vec3(.55,.58,.64),vec3(.95,.97,1.),r)*(.6+.6*fb(uv,14.,5))*mix(.4,1.,m); s.r=.55+.25*fb(uv,20.,3); s.ao=mix(.5,1.,m);
  }
  return s; }
`;
const STR = [1.2, 1.5, 1.6, 0.6, 0.9, 5.0, 1.8, 1.6, 0.9, 0.8, 0.35, 2.6, 0.9, 0.7, 0.9, 1.3, 2.2, 2.2, 3.2, 0.5, 0.12, 1.2];

export function bakeTextures(r: THREE.WebGLRenderer, size = 1024) {
  const mk = () => {
    const t = new THREE.WebGLArrayRenderTarget(size, size, LAYERS, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, depthBuffer: false });
    t.texture.wrapS = t.texture.wrapT = THREE.RepeatWrapping; t.texture.minFilter = THREE.LinearMipmapLinearFilter; t.texture.magFilter = THREE.LinearFilter;
    t.texture.generateMipmaps = true; t.texture.anisotropy = 8; t.texture.colorSpace = THREE.NoColorSpace; return t;
  };
  const A = mk(), B = mk();
  const mat = fsMat(`${LIB}
    uniform float uStr;
    void main(){ S s=layer(vUv);
      if(uOut==0){ o=vec4(sqrt(clamp(s.a,0.,1.)),clamp(s.h,0.,1.)); }
      else { float e=1.5/uSize; float hx=layer(vUv+vec2(e,0.)).h-layer(vUv-vec2(e,0.)).h, hy=layer(vUv+vec2(0.,e)).h-layer(vUv-vec2(0.,e)).h;
        vec3 n=normalize(vec3(-hx,-hy,2.*e*22./uStr)); o=vec4(n.xy*.5+.5,clamp(s.r,0.,1.),clamp(s.ao,0.,1.)); } }`,
    { uL: { value: 0 }, uOut: { value: 0 }, uSize: { value: size }, uStr: { value: 1 } });
  return {
    A, B, steps: LAYERS,
    step(i: number) {
      mat.uniforms.uL.value = i; mat.uniforms.uStr.value = STR[i];
      mat.uniforms.uOut.value = 0; blit(r, mat, A as any, i);
      mat.uniforms.uOut.value = 1; blit(r, mat, B as any, i);
    },
    finish() { r.setRenderTarget(null); G.uTexA.value = A.texture; G.uTexB.value = B.texture; },
  };
}

/** Weather map (2D coverage) and tiling 3D Perlin-Worley noise for the volumetric clouds. */
export function bakeCloudNoise(r: THREE.WebGLRenderer) {
  const N = /* glsl */ `
  vec3 H3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
  float wor(vec3 p,float m){vec3 i=floor(p*m),f=fract(p*m);float d=1.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 g=vec3(x,y,z);vec3 q=g+H3(mod(i+g,m))-f;d=min(d,dot(q,q));}return 1.-sqrt(d);}
  float gr(vec3 i,vec3 f,vec3 c,float m){vec3 h=H3(mod(i+c,m))*2.-1.;return dot(normalize(h+1e-3),f-c);}
  float per(vec3 p,float m){vec3 i=floor(p*m),f=fract(p*m),u=f*f*f*(f*(f*6.-15.)+10.);
    return mix(mix(mix(gr(i,f,vec3(0,0,0),m),gr(i,f,vec3(1,0,0),m),u.x),mix(gr(i,f,vec3(0,1,0),m),gr(i,f,vec3(1,1,0),m),u.x),u.y),mix(mix(gr(i,f,vec3(0,0,1),m),gr(i,f,vec3(1,0,1),m),u.x),mix(gr(i,f,vec3(0,1,1),m),gr(i,f,vec3(1,1,1),m),u.x),u.y),u.z);}
  float pf(vec3 p,float m){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*per(p,m);a*=.5;m*=2.;}return s*.9+.5;}
  float remap(float v,float a,float b,float c,float d){return c+(v-a)/(b-a)*(d-c);}`;
  const S = 96;
  const t3 = new THREE.WebGL3DRenderTarget(S, S, S, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, depthBuffer: false });
  t3.texture.wrapS = t3.texture.wrapT = t3.texture.wrapR = THREE.RepeatWrapping; t3.texture.minFilter = THREE.LinearFilter; t3.texture.magFilter = THREE.LinearFilter; t3.texture.generateMipmaps = false;
  const m = fsMat(`${N} uniform float uZ; void main(){ vec3 p=vec3(vUv,uZ); float pn=pf(p,4.); float w1=wor(p,4.)*.625+wor(p,8.)*.25+wor(p,16.)*.125; float w2=wor(p,8.)*.625+wor(p,16.)*.25+wor(p,32.)*.125; float w3=wor(p,16.)*.625+wor(p,32.)*.25+wor(p,48.)*.125;
    o=vec4(clamp(remap(pn,1.-w1,1.,0.,1.)*1.05+.0,0.,1.),w1,w2,w3); }`, { uZ: { value: 0 } });
  for (let i = 0; i < S; i++) { m.uniforms.uZ.value = (i + 0.5) / S; blit(r, m, t3 as any, i); }
  G.uNoise3.value = t3.texture;
  // where clouds are: red is spread evenly over 0..1, so "coverage .4" really covers four tenths of the sky
  const W = 512, w = rt(W, W, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const wm = fsMat(`${N} void main(){ vec3 p=vec3(vUv,.37); float a=pf(p,3.); float b=wor(p,5.)*.7+wor(p,11.)*.3; float c=pf(p+.3,6.); float d=wor(p+.17,14.); o=vec4(a*.62+b*.40+d*.10+(c-.5)*.16,c,d,1.); }`, {});
  blit(r, wm, w); const px = new Float32Array(W * W * 4); r.readRenderTargetPixels(w, 0, 0, W, W, px); const ix = new Uint32Array(W * W); for (let i = 0; i < ix.length; i++) ix[i] = i; ix.sort((p, q) => px[p * 4] - px[q * 4]); const o8 = new Uint8Array(W * W * 4); for (let i = 0; i < ix.length; i++) { const k = ix[i] * 4; o8[k] = (i / ix.length) * 255; o8[k + 1] = Math.max(0, Math.min(1, px[k + 1])) * 255; o8[k + 2] = Math.max(0, Math.min(1, px[k + 2])) * 255; o8[k + 3] = 255; }
  const wt = new THREE.DataTexture(o8, W, W, THREE.RGBAFormat, THREE.UnsignedByteType); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.minFilter = wt.magFilter = THREE.LinearFilter; wt.needsUpdate = true; G.uWeather.value = wt; w.dispose();
  r.setRenderTarget(null);
}
