import * as THREE from 'three';
import { G } from './globals';
import { rt } from './fullscreen';

/** numbers per shop front: x0, z0, x1, z1, normal x, normal z, sign r, g, b, kind of shop, seed, height of the sign */
export const SPILL_N = 12;
const EXT = 256, SIZE = 512, MAX = 640;

/**
 * How brightly a shop front burns at this hour, 0..1. The panes, the light on the pavement and the people inside all ask this one function.
 * Kinds are those of `display` in shopfronts.ts: 6 is food and drink, 5 services, 8 hairdresser, 9 cycles, 10 snack bar.
 */
export const OPEN_GLSL = /* glsl */ `
uniform float uHour;
float shopOpen(int ty,float sd){
  float r=fract(sd*.6180340+float(ty)*.37); float a=ty==2?6.5:ty==6||ty==10?9.+2.*r:8.6+r, b=ty==6||ty==10?23.2+2.6*r:ty==5?17.8+r:ty==1?20.4:ty==8?18.3+.8*r:19.6+1.7*r;
  float h=uHour<4.?uHour+24.:uHour; return smoothstep(a-.12,a+.05,h)*(1.-smoothstep(b-.05,b+.12,h)); }
/* closed: most leave the window lit and the shop itself dark, some switch everything off */
float shopPane(int ty,float sd){ float r=fract(sd*.3819660+.13); return mix(ty==6||ty==10?.10:r<.22?.12:.62,1.,shopOpen(ty,sd)); }
`;
/** light that falls out of shop windows, baked from above around the player */
export const SPILL_GLSL = /* glsl */ `
uniform sampler2D uSpillTex; uniform vec4 uSpill;
vec3 spillAt(vec3 wp,float h,float up){ if(uSpill.w<.5) return vec3(0.); vec2 q=(wp.xz-uSpill.xy)*uSpill.z; vec2 a=abs(q)*2.; float e=max(a.x,a.y); if(e>1.) return vec3(0.); return texture(uSpillTex,q+.5).rgb*(smoothstep(1.,.85,e)*exp(-h*h*.075)*(.34+.66*max(up,0.))); }
`;

/** One small picture of the ground around the player with the glow of every shop front in it. Redrawn only when something about it has changed. */
export class Spill {
  private tiles = new Map<number, Float32Array>(); private rt = rt(SIZE, SIZE); private at = new THREE.Vector2(1e9, 1e9); private hour = -9; private dirty = true;
  private a = new Float32Array(MAX * 4); private b = new Float32Array(MAX * 4); private c = new Float32Array(MAX * 4); private geo = new THREE.InstancedBufferGeometry(); private scene = new THREE.Scene(); private cam = new THREE.Camera(); private box = { value: new THREE.Vector3() };
  constructor(private r: THREE.WebGLRenderer) {
    const g = this.geo; g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [n, a] of [['iA', this.a], ['iB', this.b], ['iC', this.c]] as const) g.setAttribute(n, new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uBox: this.box, uHour: G.uHour },
      // iA start and end of the front, iB its normal, the kind of shop, its seed, iC the colour of the sign and its height
      vertexShader: 'in vec4 iA,iB,iC; uniform vec3 uBox; out vec2 q; flat out float W; flat out vec4 k; flat out vec2 t; void main(){ vec2 d=iA.zw-iA.xy; W=length(d); d/=max(W,.01); q=vec2(mix(-7.,W+7.,position.x),mix(-.35,13.,position.y)); vec2 w=iA.xy+d*q.x+iB.xy*q.y; k=iC; t=iB.zw; gl_Position=vec4((w-uBox.xy)*uBox.z*2.,0.,1.); }',
      fragmentShader: `precision highp float; in vec2 q; flat in float W; flat in vec4 k; flat in vec2 t; layout(location=0) out vec4 o; ${OPEN_GLSL}
        // light of an upright glowing strip between x0 and x1, h0 and h1 on the ground in front of it
        float strip(float e,float h0,float h1){ float s=.5*(q.x/sqrt(q.x*q.x+e*e+.2)+(W-q.x)/sqrt((W-q.x)*(W-q.x)+e*e+.2)); return max(s,0.)*.5*(e/sqrt(e*e+h0*h0)-e/sqrt(e*e+h1*h1)); }
        void main(){ float e=max(q.y,0.)+.10; int ty=int(t.x+.5); float p=shopPane(ty,t.y); vec3 warm=mix(vec3(1.,.70,.42),vec3(1.,.88,.72),fract(t.y*.7548777)); float in1=smoothstep(-.35,.15,q.y),far=smoothstep(13.,7.,q.y); // the wall itself stands behind the light
          o=vec4((warm*p*strip(e,.25,2.5)*3.2+(k.rgb*k.rgb*.8+warm*.10)*strip(e,max(k.w-.68,2.),k.w)*3.6)*in1*far,1.); }` });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; this.scene.add(mesh); G.uSpillTex.value = this.rt.texture;
  }
  set(k: number, a: Float32Array | null) { if (a?.length) this.tiles.set(k, a); else if (!this.tiles.delete(k)) return; this.dirty = true; }
  update(p: THREE.Vector3, hour: number) {
    G.uHour.value = hour; if (G.uFx.value < 1 || G.uNight.value < 0.02) { G.uSpill.value.w = 0; return; }
    if (!this.dirty && G.uSpill.value.w > 0.5 && Math.hypot(p.x - this.at.x, p.z - this.at.y) < 24 && Math.abs(hour - this.hour) < 0.04) return;
    this.dirty = false; this.hour = hour; this.at.set(p.x, p.z); const px = EXT / SIZE, x = Math.round(p.x / px) * px, z = Math.round(p.z / px) * px, R = EXT / 2 + 14; let n = 0; const had = new Set<string>(); // one that stands on the edge of two tiles counts once
    for (const t of this.tiles.values()) for (let i = 0; i < t.length && n < MAX; i += SPILL_N) { if (Math.min(Math.abs(t[i] - x), Math.abs(t[i + 2] - x)) > R || Math.min(Math.abs(t[i + 1] - z), Math.abs(t[i + 3] - z)) > R) continue; const id = `${Math.round(t[i])},${Math.round(t[i + 1])},${Math.round(t[i + 2])},${Math.round(t[i + 3])}`; if (had.has(id)) continue; had.add(id); this.a.set(t.subarray(i, i + 4), n * 4); this.b.set([t[i + 4], t[i + 5], t[i + 9], t[i + 10]], n * 4); this.c.set([t[i + 6], t[i + 7], t[i + 8], t[i + 11]], n * 4); n++; }
    for (const q of ['iA', 'iB', 'iC']) this.geo.attributes[q].needsUpdate = true; this.geo.instanceCount = n; this.box.value.set(x, z, 1 / EXT);
    const r = this.r, ac = r.autoClear, c = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(); r.setClearColor(0, 0); r.autoClear = false; r.setRenderTarget(this.rt); r.clear(true, false, false); if (n) r.render(this.scene, this.cam); r.autoClear = ac; r.setClearColor(c, al); r.setRenderTarget(null); G.uSpill.value.set(x, z, 1 / EXT, 1);
  }
  get count() { return this.geo.instanceCount; }
}
