import * as THREE from 'three';
import { G, L_LATE, L_NOREFLECT, WORLD_GLSL } from '../render/globals';
import { CLOUDSH_GLSL, NOISE_GLSL, SKY_UV, WAVE_GLSL } from '../render/glsl';
import { OVER_GLSL } from '../render/overhead';
import { SOFT_PARS } from '../game/fx';
import { QUALITY } from '../render/quality';
import type { Game } from '../game/game';

export type Kind = 'clear' | 'fair' | 'overcast' | 'drizzle' | 'rain' | 'storm' | 'fog';
export const KINDS: Kind[] = ['clear', 'fair', 'overcast', 'drizzle', 'rain', 'storm', 'fog'];
export const KIND_NAMES: Record<Kind, [string, string]> = { clear: ['Açık', 'Clear'], fair: ['Parçalı bulutlu', 'Fair'], overcast: ['Kapalı', 'Overcast'], drizzle: ['Çiseleme', 'Drizzle'], rain: ['Yağmur', 'Rain'], storm: ['Fırtına', 'Storm'], fog: ['Sis', 'Fog'] };
/** what one kind of weather is made of */
interface Mix { /** heaps of cloud */ cover: number; /** closed grey layer */ blanket: number; dark: number; cirrus: number; rain: number; /** thickness of the air */ haze: number; fog: number; wind: number; storm: number }
const mk = (cover: number, blanket: number, dark: number, cirrus: number, rain: number, haze: number, fog: number, wind: number, storm = 0): Mix => ({ cover, blanket, dark, cirrus, rain, haze, fog, wind, storm });
const SPEC: Record<Kind, Mix> = {
  clear: mk(0.10, 0, 0, 0.45, 0, 0.0, 0, 0.55), fair: mk(0.46, 0, 0.05, 0.35, 0, 0.12, 0, 0.9), overcast: mk(0.72, 0.86, 0.25, 0, 0, 0.55, 0, 1.0),
  drizzle: mk(0.75, 0.95, 0.35, 0, 0.16, 1.3, 0.05, 0.8), rain: mk(0.8, 0.98, 0.55, 0, 0.55, 1.6, 0.03, 1.5), storm: mk(0.85, 0.97, 0.9, 0, 1, 2.0, 0.02, 2.5, 1), fog: mk(0.45, 0.78, 0, 0, 0, 1.6, 1, 0.18),
};
/** what tends to follow what, on the North Sea side of Europe */
const NEXT: Record<Kind, [Kind, number][]> = {
  clear: [['fair', 6], ['clear', 1], ['fog', 1]], fair: [['overcast', 4], ['clear', 3], ['drizzle', 1], ['fair', 1]], overcast: [['drizzle', 3], ['rain', 3], ['fair', 4]], drizzle: [['overcast', 3], ['rain', 3], ['fair', 1]],
  rain: [['overcast', 3], ['fair', 3], ['storm', 1.2], ['drizzle', 2]], storm: [['rain', 3], ['fair', 1]], fog: [['fair', 2], ['overcast', 2], ['clear', 2]],
};
/** puzzles that need stars or a still mirror: the sky opens while they are played */
const NEED_SKY: Record<string, Kind> = { stars: 'clear', starry: 'clear', mirror: 'fair' };
const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * One state drives clouds, sun, air, wind, rain, wet streets and puddles. A spell lasts four to nine minutes and melts into the next.
 * `set(kind)` picks the weather, `auto` lets it follow its own course again (always the same course for the same seed).
 */
export class Weather {
  kind: Kind = 'fair'; auto = true; /** the present state, between two kinds most of the time */ now: Mix = { ...SPEC.fair };
  wet = 0; puddle = 0; /** -1 frozen .. 1 summer heat; only how fast streets dry */ warm = 0.4; game: Game | null = null; /** seconds until the weather changes */ left = 420; strikeAt = 0;
  private rnd: () => number; private t = 0; private hour = -1; private off = new THREE.Vector2(); private dir = 0.64; private flash = 0; private flick = 0; private rain: Rain; private bolt: Bolt; /** where the last lightning struck */ at = new THREE.Vector3();
  constructor(private scene: THREE.Scene, seed = 40571) { let a = seed; this.rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; this.rain = new Rain(); this.bolt = new Bolt(); this.scene.add(this.rain.group, this.bolt.mesh); }
  /** `now`: without transition (menu, tests, a cut) */
  set(kind: Kind, now = false) { this.kind = kind; this.auto = false; this.left = 1e9; if (now) { Object.assign(this.now, SPEC[kind]); const r = this.now.rain; this.wet = r > 0 ? Math.min(1, 0.55 + r) : this.wet * (kind === 'clear' || kind === 'fair' ? 0 : 1); this.puddle = r > 0 ? Math.min(1, 0.25 + r * 0.8) : kind === 'clear' || kind === 'fair' ? 0 : this.puddle; } }
  resume() { this.auto = true; this.left = 40 + this.rnd() * 60; }
  private turn(hours: number) { const L = NEXT[this.kind].map(([k, w]) => [k, k === 'fog' ? (hours > 3 && hours < 9.5 ? w * 3 : 0) : k === 'storm' ? (hours > 13 && hours < 23 ? w * 1.5 : w * 0.4) : w] as [Kind, number]); let s = 0; for (const q of L) s += q[1]; let r = this.rnd() * s; for (const [k, w] of L) if ((r -= w) <= 0) { this.kind = k; break; } this.left = (this.kind === 'storm' ? 150 : this.kind === 'rain' ? 200 : 260) + this.rnd() * 260; if (this.kind === 'fog' && (hours > 10 || hours < 3)) this.kind = 'overcast'; }
  /** the state moves on by dt seconds */
  private step(dt: number, hours: number) {
    if (this.auto && (this.left -= dt) < 0) this.turn(hours); const q = this.game?.quest?.active?.id, T = SPEC[(q && this.auto && NEED_SKY[q]) || this.kind], N = this.now as any;
    for (const k in T) { const slow = k === 'rain' ? 9 : k === 'blanket' || k === 'fog' ? 26 : 20; N[k] += ((T as any)[k] - N[k]) * (1 - Math.exp(-dt / slow)); if (Math.abs((T as any)[k] - N[k]) < 1e-3) N[k] = (T as any)[k]; }
    const n = this.now; if (n.blanket < 0.55) N.rain = Math.min(n.rain, 0.02); const sun = (1 - n.blanket) * sm(0.02, 0.4, G.uSunDir.value.y) * (1 - G.uNight.value);
    this.wet = Math.max(0, Math.min(1, this.wet + dt * (n.rain > 0.02 ? (0.02 + n.rain * 0.09) : -(0.0022 + 0.006 * sun + 0.0012 * n.wind) * (0.7 + 0.5 * this.warm)))); this.puddle = Math.max(0, Math.min(1, this.puddle + dt * (n.rain > 0.1 ? n.rain * 0.016 : -(0.0012 + 0.0022 * sun))));
  }
  update(dt: number, hours: number, cam: THREE.Vector3, night: number) {
    // waiting for another hour lets the weather go on as well: an hour counts for forty seconds
    if (this.hour >= 0) { const d = ((hours - this.hour + 36) % 24) - 12; if (d > 0.02) for (let s = d * 40; s > 0; s -= 2) this.step(Math.min(2, s), hours); } this.hour = hours; this.step(dt, hours); this.t += dt; const n = this.now, t = this.t;
    // wind: slow swells, gusts that come and go, a direction that wanders
    this.dir += dt * 0.004 * Math.sin(t * 0.021); const swell = 0.5 + 0.5 * Math.sin(t * 0.13 + Math.sin(t * 0.047) * 2.4), gust = Math.pow(Math.max(0, Math.sin(t * 0.31 + 2.1 * Math.sin(t * 0.083)) * Math.sin(t * 0.77 + 1.3)), 2); const W = n.wind * (0.72 + 0.38 * swell) + gust * (0.25 + n.wind * 0.45); G.uWind.value.set(Math.cos(this.dir), Math.sin(this.dir), W, gust);
    this.off.x += Math.cos(this.dir) * dt * (2.2 + 2.6 * n.wind); this.off.y += Math.sin(this.dir) * dt * (2.2 + 2.6 * n.wind); G.uCloudOff.value.copy(this.off).multiplyScalar(-1);
    G.uRain.value = n.rain; G.uWet.value = Math.max(this.wet, night * 0.10 + n.fog * 0.3); G.uPuddle.value = this.puddle;
    const rainy = sm(0, 0.3, n.rain); G.uCloud.value.set(780 - 260 * n.blanket, 1750 - 250 * n.blanket + 500 * n.storm, n.cover, 1); G.uCloudB.value.set(n.blanket, n.dark, Math.max(0.80 + 0.18 * sm(0.2, 0.9, n.blanket), 0.99 * n.fog), n.cirrus);
    G.uFog.value.x = G.uFog.value.x * (1 + n.fog * 11) + n.haze * 0.0006 + n.fog * 0.004; G.uFog.value.y = 0.020 + 0.028 * n.fog; G.uFog.value.w += n.haze * 0.00016 + rainy * 0.00012 + n.fog * 0.0042;
    // drifting banks (drawn with the lamps' light in the air, pipeline.ts): in fog everywhere, on calm mornings as a low layer over water and meadows. The even fog gives way by as much.
    { const M = G.uMist.value, on = G.uFx.value > 0.5 ? 1 : 0, dawn = sm(3.6, 5.4, hours) * sm(9.6, 7.4, hours) + 0.2 * sm(20.5, 23, hours); M.x = on * n.fog * 0.030; M.y = on * dawn * (1 - Math.min(1, n.wind * 0.55)) * (1 - rainy) * (0.040 + 0.03 * n.fog); const d = dt * (0.5 + 1.3 * n.wind); M.z = (M.z + Math.cos(this.dir) * d) % 1e4; M.w = (M.w + Math.sin(this.dir) * d) % 1e4; if (on) { G.uFog.value.x *= 1 - 0.45 * n.fog; G.uFog.value.w *= 1 - 0.45 * n.fog; } }
    this.storm(dt, cam); const inside = G.uIn.value > 0.5; this.rain.update(n.rain, !inside, night, cam, dt);
  }
  /** lightning: two or three flickers, a branching bolt in or below the cloud, thunder through the game's sound */
  private storm(dt: number, cam: THREE.Vector3) {
    this.flick -= dt; if (this.now.storm > 0.5 && G.uIn.value < 0.5 && (this.strikeAt -= dt) < 0) { this.strikeAt = 7 + this.rnd() * 22; const a = this.rnd() * 6.283, d = 500 + this.rnd() * 3200; this.at.set(cam.x + Math.cos(a) * d, 0, cam.z + Math.sin(a) * d); this.strike(this.at, Math.min(1, 900 / d + 0.25)); }
    const f = this.flash > 0 ? this.flash * (0.25 + 0.75 * Math.pow(Math.abs(Math.sin(this.flash * 21)), 2)) : 0; this.flash = Math.max(0, this.flash - dt * 2.1); G.uFlash.value = f * 5.5 * this.power; this.bolt.show(f, G.uCloud.value.x);
  }
  private power = 0;
  strike(p: THREE.Vector3, k = 1) { this.flash = 1; this.power = k; this.bolt.make(p, G.uCloud.value.x + 120, this.rnd); (this.game?.snd as any)?.at?.('thunder', p.x, 300, p.z, k); }
  /** for tests: let `s` seconds pass at once */ skip(s: number) { for (; s > 0; s--) this.step(1, this.hour < 0 ? 12 : this.hour); }
}

const NS = 20000, NP = 2600;
/** falling drops as streaks lit by sky, lamps and lightning, and the small crowns where they land. Nothing falls where a roof, bridge or shelter is overhead. */
class Rain {
  group = new THREE.Group(); private s: THREE.Mesh; private d: THREE.Mesh; private u = { uAmt: { value: 0 }, uVel: { value: new THREE.Vector3() }, uMove: { value: new THREE.Vector3() }, uPos: { value: new THREE.Vector3() } }; private last = new THREE.Vector3(); private shift = new THREE.Vector3();
  constructor() {
    const U = { ...G, ...this.u } as any; const head = `precision highp float; uniform sampler2D uSkyLUT,uLampMap,uHeightMap; uniform float uTime,uLampI,uNight,uAmt,uFlash; uniform vec3 uVel,uMove,uPos,uSunCol,uSunDir; ${WORLD_GLSL}${NOISE_GLSL}${SKY_UV}${OVER_GLSL}${CLOUDSH_GLSL}${WAVE_GLSL} uniform vec4 uGlowP[4]; uniform vec3 uGlowC[4]; uniform float uGlowN;
      vec3 light(vec3 p,float g){ vec3 sk=textureLod(uSkyLUT,skyUV(normalize(vec3(p.x-cameraPosition.x,.5*length(p.xz-cameraPosition.xz)+.1,p.z-cameraPosition.z))),0.).rgb; vec4 l=texture(uLampMap,wUV(p.xz)); float h=max(p.y-g,0.); vec3 c=sk*mix(.95,.40,uNight)+l.rgb*l.rgb*l.rgb*uLampI*waveK(p.xz)*2.0*exp(-h*h*.045)+uFlash*vec3(.6,.75,1.); for(int i=0;i<4;i++){ if(float(i)>=uGlowN) break; vec3 d=uGlowP[i].xyz-p; float r=length(d)/max(uGlowP[i].w,.1); c+=uGlowC[i]*max(1.-r*r,0.)/(1.+dot(d,d))*.30; } return c; }`;
    const quads = (n: number) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const r = new Float32Array(n * 4); let a = 77; for (let i = 0; i < r.length; i++) { a = (a * 16807) % 2147483647; r[i] = a / 2147483647; } g.setAttribute('aR', new THREE.InstancedBufferAttribute(r, 4)); g.instanceCount = 0; return g; };
    const mat = (v: string, f: string, vp: string) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: U, vertexShader: head + `in vec4 aR; out vec2 u; out vec4 c; ${vp} ${v}`, fragmentShader: `precision highp float; precision highp sampler2D; in vec2 u; in vec4 c; layout(location=0) out vec4 o; ${SOFT_PARS} ${f}` });
    const sm = mat(`void main(){ u=position.xy; bool nearL=aR.w<.55; vec3 B=nearL?vec3(9.,7.,9.):vec3(30.,15.,30.); float sp=.8+.4*fract(aR.w*7.3); vec3 v=uVel*vec3(1.,sp,1.); vec3 p=mod(aR.xyz*2.*B+uPos*vec3(1.)*0.+vec3(uMove.x,uMove.y*sp,uMove.z)-cameraPosition,2.*B)-B+cameraPosition;
        vec2 q=ovUV(p.xz); float top=ovIn(q)>.5?ovB(q).z:-1e3; float g=texture(uHeightMap,hUV(p.xz)).r; float d=distance(p,cameraPosition); float hide=step(max(top,g)-.05,p.y)*smoothstep(1.2,3.6,d)*(1.-smoothstep(.75,1.,max(abs(p.x-cameraPosition.x)/B.x,abs(p.z-cameraPosition.z)/B.z)));
        vec3 dn=normalize(v); float len=length(v)*(.0075+.0050*aR.y); vec3 sd=normalize(cross(dn,cameraPosition-p)); float px=d*2./(projectionMatrix[1][1]*uResV.y); float w0=.0005+.0005*aR.x, w=max(w0,px*.52); vec3 w3=p+dn*u.y*len+sd*u.x*w; float a=hide*(nearL?.42:.34)*min(1.,w0/w*1.5+.10); c=vec4(light(p,g),a); gl_Position=hide<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(w3,1.); }`,
      `void main(){ float a=(1.-u.x*u.x)*smoothstep(1.,.2,abs(u.y))*c.a*step(.0005,soft(.05)); if(a<.004) discard; o=vec4(c.rgb*a,a*.45); }`, 'uniform vec2 uResV;');
    const dm = mat(`out float k; void main(){ u=position.xy; float T=.20+.10*aR.w; float ph=uTime/T+aR.z*31.; float n=floor(ph); k=ph-n; vec2 r=h22(vec2(aR.x*911.+n*.37,aR.y*733.+n*1.7)); float R=aR.w<.6?8.:22.; vec2 xz=mod(r*2.*R-cameraPosition.xz,2.*R)-R+cameraPosition.xz; float g=texture(uHeightMap,hUV(xz)).r; vec2 q=ovUV(xz); vec4 b=ovB(q); float y=ovIn(q)>.5&&b.z>g+.6?b.z:g; vec3 p=vec3(xz.x,y,xz.y); float d=distance(p,cameraPosition); float s=(.020+.030*r.x)*(.4+.9*k); float show=step(r.y,.35+.65*uAmt)*(1.-smoothstep(R*.7,R,d))*(b.z>g+.6&&b.z<g+3.2?0.:1.);
        vec3 rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]); vec3 w3=p+rt*u.x*s*1.25+vec3(0.,(u.y*.5+.5)*s*1.3+.004,0.); c=vec4(light(p,g),show*(1.-k)*.34); gl_Position=show<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(w3,1.); }`,
      `in float k; void main(){ vec2 q=vec2(u.x,u.y*.5+.5); float h=4.*k*(1.-k); float a=exp(-q.x*q.x*(9.-5.*k))*exp(-q.y*(7.-4.*h))*smoothstep(0.,.12,q.y)*.9; for(int i=0;i<3;i++){ float f=float(i)-1.; vec2 e=(q-vec2(f*(.30+.45*k),(1.-f*f*.4)*h*.7+.05))*vec2(1.,.8); a+=exp(-dot(e,e)*55.)*.45; } a*=smoothstep(1.,.7,abs(u.x))*smoothstep(1.,.8,q.y)*c.a*step(.0005,soft(.03)); if(a<.004) discard; o=vec4(c.rgb*a,a*.4); }`, '');
    this.s = new THREE.Mesh(quads(NS), sm); this.d = new THREE.Mesh(quads(NP), dm); for (const m of [this.s, this.d]) { m.frustumCulled = false; m.layers.set(L_LATE); m.renderOrder = 30; this.group.add(m); } void L_NOREFLECT;
  }
  update(amt: number, on: boolean, _night: number, cam: THREE.Vector3, dt: number) {
    const k = amt < 0.015 || !on ? 0 : QUALITY.weather; this.group.visible = k > 0; const W = G.uWind.value; const fall = 3.4 + 5.6 * Math.min(1, amt * 1.6), v = this.u.uVel.value.set(W.x * W.z * 2.1, -fall, W.y * W.z * 2.1); this.shift.addScaledVector(v, dt); this.u.uMove.value.copy(this.shift); this.last.copy(cam); if (!k) return;
    this.u.uAmt.value = amt; (this.s.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.floor(NS * k * Math.min(1, 0.18 + amt * 0.95)); (this.d.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.floor(NP * k * Math.min(1, 0.1 + amt));
  }
}

/** a lightning channel: crossed ribbons from the cloud to the ground with a few branches */
class Bolt {
  mesh: THREE.Mesh; private k = { value: 0 };
  constructor() { this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: this.k, uDepthTex: G.uDepthTex, uResV: G.uResV, uNFv: G.uNFv } as any, vertexShader: 'in float aS,aB; out float s; out float b; void main(){ s=aS; b=aB; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: `precision highp float; precision highp sampler2D; in float s; in float b; layout(location=0) out vec4 o; uniform float uK; ${SOFT_PARS} void main(){ float a=exp(-s*s*26.)*1.6+exp(-abs(s)*4.)*.10*(1.-abs(s)); a*=b*uK*step(.0005,soft(4.)); o=vec4(vec3(.75,.85,1.25)*a*26.,0.); }` })); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.layers.set(L_LATE); }
  make(p: THREE.Vector3, top: number, R: () => number) {
    const P: number[] = [], S: number[] = [], B: number[] = [], I: number[] = []; const run = (a: THREE.Vector3, to: THREE.Vector3, w: number, b: number, lv: number) => { const n = lv ? 9 : 26; let q = a.clone(); for (let i = 1; i <= n; i++) { const e = a.clone().lerp(to, i / n); const j = (a.distanceTo(to) / n) * 0.75; if (i < n) e.add(new THREE.Vector3((R() - 0.5) * j, (R() - 0.5) * j * 0.4, (R() - 0.5) * j)); for (const s of [new THREE.Vector3(w, 0, 0), new THREE.Vector3(0, 0, w)]) { const o = P.length / 3; for (const [v, k] of [[q, -1], [q, 1], [e, 1], [e, -1]] as const) { P.push(v.x + s.x * k, v.y, v.z + s.z * k); S.push(k); B.push(b * (1 - (lv ? (i / n) * 0.8 : 0))); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); } if (!lv && i > 5 && i < 20 && R() < 0.34) { const f = e.clone().add(new THREE.Vector3((R() - 0.5) * 420, -90 - R() * 200, (R() - 0.5) * 420)); run(e.clone(), f, w * 0.6, b * 0.45, 1); } q = e; } };
    run(new THREE.Vector3(p.x + (R() - 0.5) * 300, top, p.z + (R() - 0.5) * 300), new THREE.Vector3(p.x, 0, p.z), 9, 1, 0); const g = this.mesh.geometry; g.dispose(); const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); h.setAttribute('aS', new THREE.Float32BufferAttribute(S, 1)); h.setAttribute('aB', new THREE.Float32BufferAttribute(B, 1)); h.setIndex(I); this.mesh.geometry = h;
  }
  show(k: number, _y: number) { this.k.value = k; this.mesh.visible = k > 0.02; }
}
