import * as THREE from 'three';
import { loadBin } from '../core/bin';
import { makeMat } from '../render/material';

const CAP = 12;
/** Dogs on a lead: one sculpted body, four legs that swing from hip and knee in the vertex shader, three coats. */
export class Dogs {
  group = new THREE.Group(); private im!: THREE.InstancedMesh; private a!: THREE.InstancedBufferAttribute; private n = 0; ready = false;
  async load(url: string) {
    const b = await loadBin(url), raw = (k: string) => (b.arrays[k] as any).array ?? b.arrays[k]; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(raw('position'), 3)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(raw('normal'), 4), 3, 0, true)); g.setAttribute('aP', new THREE.BufferAttribute(raw('aP'), 4)); g.setIndex(new THREE.BufferAttribute(raw('index'), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); this.a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); this.a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aGo', this.a);
    const mat = makeMat({ name: 'dog', vertPars: `attribute vec4 aP,aGo; varying vec3 vRest; flat varying vec2 vK;
      void bend(inout vec3 p,inout vec3 n,vec2 c,float a){ float s=sin(a),k=cos(a); vec2 q=p.yz-c; p.yz=c+vec2(q.x*k+q.y*s,-q.x*s+q.y*k); n.yz=vec2(n.y*k+n.z*s,-n.y*s+n.z*k); }`,
      vert: /* glsl */ `{ vRest=position; vK=vec2(aP.y,aGo.w); int b=int(aP.x+.5); float ph=aGo.x*6.2832, am=aGo.y; vec3 p=position,n=normal;
        if(b>=1&&b<=4){ bool fr=b<3; float f=ph+(b==1?0.:b==2?3.1416:b==3?4.2:1.06); vec2 hip=fr?vec2(.43,.18):vec2(.45,-.25), kn=fr?vec2(.285,.150):vec2(.150,-.335); float wt=1.-smoothstep(hip.x-.14,hip.x+.02,p.y); float k=max(0.,sin(f+1.1)); float wk=1.-smoothstep(kn.x-.02,kn.x+.03,p.y); bend(p,n,kn,(fr?-1.05:-.75)*k*am*wk*(fr?1.:-1.)*-1.); bend(p,n,hip,-sin(f)*.42*am*wt); p.y+=.012*am*k; }
        else { float hd=smoothstep(.24,.36,p.z); if(b==0){ bend(p,n,vec2(.56,.24),aGo.z*hd); p.y+=.010*am*sin(ph*2.); if(aP.y<.5){ float ear=smoothstep(.055,.085,abs(p.x))*hd; p.x+=sign(p.x)*ear*.010*sin(ph*2.+1.)*am; } } else if(b==6){ float t=(-p.z-.34)/.27; bend(p,n,vec2(.53,-.345),.75*smoothstep(0.,.4,t)); p.x+=sin(uTime*(9.+aGo.w))*.075*t*t; } }
        transformed=p; objectNormal=normalize(n); }`,
      fragPars: 'varying vec3 vRest; flat varying vec2 vK;',
      surface: /* glsl */ `int m=int(vK.x+.5), ct=int(mod(vK.y,3.)); vec3 r=vRest; if(m==0){ vec3 q=vec3(r.x*160.,r.y*150.,r.z*34.); float s=vn3(q)*.6+vn3(q*2.3)*.4, big=fbm3(r*5.+vK.y*7.); vec3 c; float belly=smoothstep(.42,.36,r.y)*step(r.z,.3);
          if(ct==0){ c=mix(vec3(.42,.24,.095),vec3(.62,.43,.22),smoothstep(.35,.7,big)); c=mix(c,vec3(.72,.58,.38),max(belly*.7,smoothstep(.44,.40,r.y)*.35)); } else if(ct==1){ c=vec3(.016,.014,.013); float w=smoothstep(.05,.02,abs(r.x))*smoothstep(.22,.27,r.z)*smoothstep(.58,.50,r.y); c=mix(c,vec3(.55,.52,.47),w+smoothstep(.075,.045,r.y)*.8); } else { c=mix(vec3(.62,.58,.51),vec3(.17,.075,.030),smoothstep(.47,.53,big+(r.z>.33?.12*smoothstep(.02,.05,abs(r.x)):0.))); }
          diffuseColor.rgb=c*(.62+.62*s); gRough=.82; gAO=.72+.28*smoothstep(.25,.5,r.y)*s+.1; } else if(m==1){ diffuseColor.rgb=vec3(.012); gRough=.30; } else if(m==2){ diffuseColor.rgb=vec3(.020,.010,.005); gRough=.06; } else { diffuseColor.rgb=vec3(.32,.05,.035); gRough=.6; }`,
      normal: 'if(vK.x<.5){ float px=length(fwidth(vRest)); normal=bumpN(normal,vn3(vec3(vRest.x*210.,vRest.y*200.,vRest.z*46.))*.0022*(1.-smoothstep(.002,.008,px)),1.); }', light: 'if(vK.x<.5){ float f=pow(1.-saturate(dot(nW,normalize(cameraPosition-vWPos))),3.); reflectedLight.directDiffuse+=material.diffuseContribution*uSunCol*gSunVis*f*.35; reflectedLight.indirectDiffuse*=1.+f*.5; }' } as any);
    this.im = new THREE.InstancedMesh(g, mat, CAP); this.im.frustumCulled = false; this.im.castShadow = true; (this.im as any).maxCascade = 1; this.im.count = 0; this.im.visible = false; this.im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(this.im); this.ready = true;
  }
  /** phase of the gait 0..1, how much the legs swing, head up or down, which coat */
  put(m: THREE.Matrix4, phase: number, amp: number, head: number, coat: number) { if (!this.ready || this.n >= CAP) return; this.im.setMatrixAt(this.n, m); this.a.setXYZW(this.n, phase, amp, head, coat); this.n++; }
  end() { if (!this.ready) return; this.im.count = this.n; this.im.visible = this.n > 0; if (this.n) { this.im.instanceMatrix.needsUpdate = true; this.a.needsUpdate = true; } this.n = 0; }
}
