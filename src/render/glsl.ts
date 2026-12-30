import { touchMode, compact3D } from '../core/touch-mode';
// Shared GLSL. Everything that needs to agree between materials, sky, clouds and post lives here.
export const NOISE_GLSL = /* glsl */ `
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}
float vn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm2(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn2(p);p=p*2.03+17.1;a*=.5;}return s/.9375;}
float fbm3(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn3(p);p=p*2.03+17.1;a*=.5;}return s/.9375;}
`;

export const SKY_UV = /* glsl */ `
vec2 skyUV(vec3 d){ return vec2(atan(d.z,d.x)*.15915494+.5, .5+.5*sign(d.y)*sqrt(abs(d.y))); }
`;

// Cascaded shadow lookup: 4 cascades packed in a 2x2 atlas, sampled with a 9-tap tent on hardware PCF.
// The sampler and the shadow renderer must agree on the last populated tile.
export const SHADOW_CASCADES = compact3D ? 1 : touchMode ? 2 : 4;
export const SHADOW_GLSL = /* glsl */ `
uniform highp sampler2DShadow uShadowMap;
uniform mat4 uShadowMat[4];
uniform vec4 uShadowTexel;
uniform float uShadowOn,uFrame,uShQ; uniform vec2 uShadowTile;
float shTap(vec2 uv,float z){return texture(uShadowMap,vec3(uv,z));}
float shTent(vec3 c,float tx){
  // optimised 5x5 tent (Castano, "The Witness")
  float sz=1./tx; vec2 uv=c.xy*sz; vec2 b=floor(uv+.5); vec2 st=uv+.5-b; b=(b-.5)*tx;
  vec3 uw=vec3(4.-3.*st.x,7.,1.+3.*st.x); vec3 u3=vec3((3.-2.*st.x)/uw.x-2.,(3.+st.x)/uw.y,st.x/uw.z+2.)*tx;
  vec3 vw=vec3(4.-3.*st.y,7.,1.+3.*st.y); vec3 v3=vec3((3.-2.*st.y)/vw.x-2.,(3.+st.y)/vw.y,st.y/vw.z+2.)*tx;
  float s=0.;
  s+=uw.x*vw.x*shTap(b+vec2(u3.x,v3.x),c.z); s+=uw.y*vw.x*shTap(b+vec2(u3.y,v3.x),c.z); s+=uw.z*vw.x*shTap(b+vec2(u3.z,v3.x),c.z);
  s+=uw.x*vw.y*shTap(b+vec2(u3.x,v3.y),c.z); s+=uw.y*vw.y*shTap(b+vec2(u3.y,v3.y),c.z); s+=uw.z*vw.y*shTap(b+vec2(u3.z,v3.y),c.z);
  s+=uw.x*vw.z*shTap(b+vec2(u3.x,v3.z),c.z); s+=uw.y*vw.z*shTap(b+vec2(u3.y,v3.z),c.z); s+=uw.z*vw.z*shTap(b+vec2(u3.z,v3.z),c.z);
  return s/144.;
}
#ifdef gl_FragDepthEXT
float shNoise(){ return fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*mod(uFrame,64.),vec2(.06711056,.00583715)))); }
#define SH_TA (uFrame>.5)
#else
float shNoise(){ return .5; }
#define SH_TA false
#endif
// The sun is half a degree wide: edges are crisp where the caster touches the ground and soften with its distance.
float shSoft(vec3 c,int i,float tx,vec2 lo,vec2 hi){
  float len=600.+2.6*(i==0?13.:i==1?46.:i==2?165.:640.); float a=shNoise()*6.2831853; vec2 e=vec2(cos(a),sin(a)); float m=.5/(tx*uShadowTile.x);   // one metre in atlas space
  float d=0.; d+=.6*(1.-shTap(clamp(c.xy+e*.004*m,lo,hi),c.z-.45/len)); d+=2.2*(1.-shTap(clamp(c.xy-e.yx*vec2(1.,-1.)*.014*m,lo,hi),c.z-2.2/len)); d+=6.*(1.-shTap(clamp(c.xy-e*.045*m,lo,hi),c.z-7./len)); d+=16.*(1.-shTap(clamp(c.xy+e.yx*vec2(1.,-1.)*.12*m,lo,hi),c.z-20./len));
  float r=max((.10+d)*.0078,tx*1.1)*m; float s=0.; const int N=9; for(int k=0;k<N;k++){ float f=(float(k)+.5)/float(N); float b=a+float(k)*2.3999632; s+=shTap(clamp(c.xy+vec2(cos(b),sin(b))*sqrt(f)*r,lo,hi),c.z); } return s/float(N); }
float sunShadow(vec3 wp,vec3 n){
  if(uShadowOn<.5) return 1.; bool ta=SH_TA; float nz=ta?shNoise():.5;
  for(int i=0;i<${SHADOW_CASCADES};i++){
    float off=uShadowTexel[i];
    vec3 p=(uShadowMat[i]*vec4(wp+n*off*1.6,1.)).xyz;      // tile-local 0..1
    vec3 q=abs(p-.5)*2.; float m=max(q.x,q.y); float f=smoothstep(.84,.985,m);
    if(m<.985&&p.z<1.){
      if(ta&&i<${SHADOW_CASCADES-1}&&nz<f) continue;                          // cascades melt into each other over a few frames
      vec2 t=vec2(float(i&1),float(i>>1)); vec3 c=vec3((p.xy+t)*.5,p.z); vec2 lo=t*.5+uShadowAtlasTexel,hi=t*.5+.5-uShadowAtlasTexel;
      float s=i==3?shTap(c.xy,c.z):(ta&&uShQ>1.5&&i<=int(uShQ)-1)?shSoft(c,i,off,lo,hi):(uShQ<.5&&i>0)?shTap(c.xy,c.z):shTent(c,uShadowAtlasTexel);
      if(i==${SHADOW_CASCADES-1}) return mix(s,1.,f);
      if(!ta&&f>0.){ vec3 p2=(uShadowMat[i+1]*vec4(wp+n*uShadowTexel[i+1]*1.6,1.)).xyz; vec2 t2=vec2(float((i+1)&1),float((i+1)>>1)); s=mix(s,shTap((p2.xy+t2)*.5,p2.z),f); }
      return s;
    }
  }
  return 1.;
}
`.replace(/uShadowAtlasTexel/g, '(uShadowTile.y)');

// Drifting cloud shadows: a cheap 2D projection of the volumetric layer's weather map.
export const CLOUDSH_GLSL = /* glsl */ `
uniform sampler2D uWeather; uniform vec4 uCloud,uCloudB; uniform vec2 uCloudOff;
float cloudCover(vec2 xz){ vec4 w=texture(uWeather,(xz+uCloudOff)/21000.); return max(smoothstep(1.-uCloud.z-.02,1.-uCloud.z+.26,w.r),uCloudB.x*(.93+.07*w.g)); }
float cloudShadow(vec3 wp,vec3 sd){ if(wp.y>uCloud.x) return 1.; vec2 q=wp.xz+sd.xz/max(sd.y,.12)*(uCloud.x+160.-wp.y); return 1.-uCloudB.z*cloudCover(q)*smoothstep(.0,.12,sd.y+uCloudB.x*.2); }
`;

/** lamps that come back outward from a point (story): 1 = burns */
export const WAVE_GLSL = `uniform vec4 uWave; float waveK(vec2 xz){ return mix(uWave.w,1.,1.-smoothstep(uWave.z-25.,uWave.z,distance(xz,uWave.xy))); }`;

/** rings of raindrops as a slope; amt = share of the cells that are hit. And where the water stands after rain. */
export const RAIN_GLSL = /* glsl */ `
vec2 rainRings(vec2 p,float t,float amt){ vec2 g=vec2(0.); for(int k=0;k<3;k++){ vec2 q=p*(k==0?1.9:k==1?2.9:4.3)+float(k)*17.3; vec2 c=floor(q); float s=h12(c+float(k)*7.); float ph=t*(1.1+.6*s)+s*17.; float n=floor(ph),f=ph-n; if(h12(c+n*1.3+9.)>amt) continue; vec2 d=fract(q)-(h22(c+n*3.7)*.5+.25); float r=length(d),x=(r-f*.40)*30.; g+=d/max(r,.02)*exp(-x*x*.4)*(1.-f)*(1.-f)*smoothstep(.5,.3,r)*sin(x*1.6+.6); } return g; }
float puddleAt(vec2 xz,float amt){ float n=fbm2(xz*.23+3.)*.72+vn2(xz*.061+7.)*.28; return smoothstep(.84-.27*amt,.90-.27*amt,n)*step(.004,amt); }
`;

export const FOG_GLSL = /* glsl */ `
uniform sampler2D uSkyLUT; uniform vec4 uFog; uniform vec3 uFogTint;
${SKY_UV}
float fogAmount(vec3 ro,vec3 dir,float d){
  float b=uFog.y, k=dir.y*b;
  float h=exp(-b*max(ro.y-uFog.z,-20.));
  float I=abs(k)>1e-5?(1.-exp(-clamp(d*k,-30.,30.)))/k:d;
  return uFog.x*h*I+d*uFog.w;
}
vec3 skyInscatter(vec3 dir){ vec3 q=normalize(vec3(dir.x,max(dir.y,.015)*.8+.02,dir.z)); return textureLod(uSkyLUT,skyUV(q),0.).rgb; }
vec3 applyAtmos(vec3 col,vec3 wp,vec3 ro){
  vec3 v=wp-ro; float d=length(v); vec3 dir=v/max(d,1e-4);
  float T=exp(-fogAmount(ro,dir,d)*mix(.58,1.,smoothstep(45.,410.,d)));
  return col*T+skyInscatter(dir)*uFogTint*(1.-T);
}
`;
