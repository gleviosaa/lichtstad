import * as THREE from 'three';
import { touchMode } from '../core/touch-mode';
import { loadBin } from '../core/bin';
import { makeMat } from '../render/material';
import { veiled } from './hero';
import { FP, LIGHT, NOISE2, NORM, SURF } from './life-folk';
import type { Hero } from './hero';
import { CUTS, EYES, FACES, GEAR, HAIRS, TONES, type Looks } from './looks';

/**
 * A real head on the lamplighter's shoulders: faces and hair of the townspeople, cut loose by tools/build-heads.py. Any hair goes on any
 * face, because both files say how far the skull reaches in every direction. Only the chosen face and hair are in memory.
 */
const DIR = 'models/heads/', NA = 48, NE = 25, MID = [0, 1.735, 0.012];
type Bin = Awaited<ReturnType<typeof loadBin>>;
/** the last few files, for whoever tries on one after the other */
const files = new Map<string, Promise<Bin>>();
function file(name: string) {
  const old = files.get(name), p = old ?? loadBin(import.meta.env.BASE_URL + DIR + name + '.bin');
  files.delete(name); files.set(name, p);
  if (!old) p.catch(() => files.delete(name));
  while (files.size > (touchMode ? 4 : 12)) files.delete(files.keys().next().value!);
  return p;
}
const shared = new Map<string, { n: number; t: Promise<THREE.Texture> }>();
/** a picture that everybody with the same face uses; give it back with `letGo` */
function borrow(name: string, colour: boolean) {
  let s = shared.get(name);
  if (!s) {
    s = { n: 0, t: new THREE.TextureLoader().loadAsync(import.meta.env.BASE_URL + DIR + name + '.webp').then((t) => { t.flipY = false; t.anisotropy = 8; t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace; return t; }) };
    shared.set(name, s);
    s.t.catch(() => shared.delete(name));
  }
  s.n++;
  return s.t;
}
function letGo(name: string) { const s = shared.get(name); if (s && --s.n <= 0) { shared.delete(name); void s.t.then((t) => t.dispose(), () => {}); } }

/** how far a skull reaches in the direction of a point */
function reach(S: number[], x: number, y: number, z: number) {
  const a = ((Math.atan2(x, z) / (2 * Math.PI) + 1) % 1) * NA, e = (Math.atan2(y, Math.hypot(x, z)) / Math.PI + 0.5) * (NE - 1);
  const i = Math.min(NE - 2, Math.floor(e)), j = Math.floor(a) % NA, u = a - Math.floor(a), v = e - i, k = (j + 1) % NA;
  return (S[i * NA + j] * (1 - u) + S[i * NA + k] * u) * (1 - v) + (S[(i + 1) * NA + j] * (1 - u) + S[(i + 1) * NA + k] * u) * v;
}
function shape(b: Bin, first: number, count: number, to?: number[]) {
  const A = b.arrays as any, g = new THREE.BufferGeometry(), box = b.meta.box as number[];
  let pos = A.position as Uint16Array;
  if (to) {
    const from = b.meta.skull as number[]; pos = pos.slice();
    for (let i = 0; i < pos.length; i += 4) {
      const p = [0, 1, 2].map((k) => (pos[i + k] / 65535) * box[3] + box[k] - MID[k]), r = Math.hypot(p[0], p[1], p[2]);
      if (r < 1e-4) continue;
      // hair that hangs below the jaw follows the neck, not the skull
      const low = Math.max(0, Math.min(1, (p[1] + 0.16) / 0.1)), f = 1 + ((reach(to, p[0], p[1], p[2]) - reach(from, p[0], p[1], p[2])) * low) / r;
      for (let k = 0; k < 3; k++) pos[i + k] = Math.max(0, Math.min(65535, Math.round(((p[k] * f + MID[k] - box[k]) / box[3]) * 65535)));
    }
  }
  const P = new THREE.InterleavedBuffer(pos, 4), N = new THREE.InterleavedBuffer(A.normal, 4);
  g.setAttribute('position', new THREE.InterleavedBufferAttribute(P, 3, 0, true)); g.setAttribute('aAo', new THREE.InterleavedBufferAttribute(P, 1, 3, true));
  g.setAttribute('normal', new THREE.InterleavedBufferAttribute(N, 3, 0, true)); g.setAttribute('aPv', new THREE.InterleavedBufferAttribute(N, 1, 3, false));
  g.setAttribute('aUv', new THREE.BufferAttribute(A.uv, 2, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(A.aSi, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(A.aSw, 4, true));
  g.setAttribute('aM1', new THREE.BufferAttribute(A.m1, 4, true)); g.setAttribute('aM2', new THREE.BufferAttribute(A.m2, 4, true));
  g.setIndex(new THREE.BufferAttribute((A.index as Uint16Array).slice(first, first + count), 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.7, 0), 1);
  return g;
}

const VP = /* glsl */ `attribute vec2 aUv; attribute float aAo,aPv; attribute vec4 aM1,aM2; uniform vec4 uBox,uLk; uniform vec3 uHair; uniform float uWear;
  varying vec2 vU; varying vec4 vRest; varying vec3 vRN,vTan; flat varying vec4 vP; flat varying vec3 vCol; flat varying vec4 vLk; flat varying float vFl;`;
/** uWear: 1 glasses, 2 hood, 4 hat, 8 mask */
const VERT = /* glsl */ `int pv=int(aPv+.5),pt=pv&31,wr=int(uWear+.5); vec3 p=position*uBox.w+uBox.xyz; vec3 tn=vec3(0.,1.,0.);
  vP=vec4(float(pt),float((pv>>5)&7),.37,0.); vU=aUv; vRN=normal; vLk=uLk; vFl=16384.; vRest=vec4(p,pt==0?mix(aAo,1.,.75*smoothstep(1.655,1.7,p.y)):aAo); bool hairy=pt==3||pt==10; if(hairy) tn=aM1.xyz; vCol=hairy?uHair:vec3(.05);
  if(pt==0||pt==15) p+=.03*aM1.xyz*uLk.w; if((pv&512)!=0&&hairy&&(wr&4)!=0) p+=aM2.xyz*.06;
  if((pt==7&&(wr&1)==0)||(hairy&&(wr&2)!=0)) p=vec3(0.,-40.,0.); transformed=p;`;

/** the cloth of heads has been prepared for drawing */
let prepared: Promise<unknown> | null = null;
function headMat(u: Record<string, { value: any }>) {
  const m = veiled(makeMat({ name: 'head', indoor: true, params: { side: THREE.DoubleSide }, uniforms: u, vertPars: VP, vert: VERT, vertWorld: 'vTan=(modelMatrix*vec4(mat3(getBoneMatrix(skinIndex.x))*tn,0.)).xyz;',
    fragPars: 'uniform float uHeadY,uWear; uniform vec3 uTone;' + NOISE2 + FP, surface: SURF + 'if(pt==0){ diffuseColor.rgb=min(diffuseColor.rgb*uTone,vec3(.9)); if(int(uWear+.5)>7&&vRest.y<1.660-.25*abs(vRest.x)) discard; }', normal: NORM, light: LIGHT,
    depthPars: 'uniform sampler2D uStr; varying vec2 vU; flat varying vec4 vP;', depthFrag: 'if(vP.x>2.5&&vP.x<3.5){ if(texture2D(uStr,vU).a<.4) discard; } if(vP.x>14.5&&vP.x<15.5) discard;' }));
  m.alphaToCoverage = true;
  return m;
}
const col = (h: number) => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b); };

export class Head {
  private uni = { uMap: { value: null as THREE.Texture | null }, uNm: { value: null as THREE.Texture | null }, uStr: { value: null as THREE.Texture | null }, uBox: { value: new THREE.Vector4() }, uLk: { value: new THREE.Vector4() }, uHair: { value: new THREE.Vector3() }, uWear: { value: 0 }, uTone: { value: new THREE.Vector3(1, 1, 1) }, uIris: { value: new THREE.Vector3() }, uFab: { value: new THREE.Vector3() }, uArm: { value: new THREE.Vector3(9, 9, 0.068) }, uEyeL: { value: new THREE.Vector4() }, uEyeR: { value: new THREE.Vector4() }, uCrotch: { value: 0 }, uHeadY: { value: 1.52 } };
  private mat: THREE.Material | null = null; private face: THREE.SkinnedMesh | null = null; private hair: THREE.SkinnedMesh | null = null; private bones: THREE.Skeleton | null = null;
  private has = { face: '', hair: '' }; private turn = 0; private blink = 2; private meta: any = null; private gone = false;
  constructor(private hero: Hero, private o: { /** the picture all hair is cut from */ strands: () => THREE.Texture | null; /** gets something new ready to be drawn */ warm: (m: THREE.Object3D) => Promise<unknown>; /** coarser, for others on a phone */ light?: boolean; /** its shadow */ cast: (m: THREE.Object3D, on: boolean) => void }) {}

  /** the wanted look; the old one stays until the new one can be drawn. False when something newer was asked for. */
  async wear(l: Looks, hat: boolean): Promise<boolean> {
    const my = ++this.turn, h = this.hero, on = (b: number) => (l.gear & b) !== 0, hood = on(GEAR.hood) && !hat, all = hood && on(GEAR.mask) && on(GEAR.goggles);
    const face = all ? '' : FACES[l.face] ?? FACES[0], hair = all || hood ? '' : CUTS[l.cut] ?? '';
    const new_ = { face: face !== this.has.face, hair: (hair && hair + '>' + face) !== this.has.hair };
    if (face && (new_.face || new_.hair)) {
      const [fb, hb] = await Promise.all([file(face), hair ? file(hair + '-hair') : null]);
      if (my !== this.turn || this.gone) return false;
      const made: THREE.SkinnedMesh[] = [], mk = (g: THREE.BufferGeometry) => { const m = new THREE.SkinnedMesh(g, this.mat!); m.name = 'head'; m.frustumCulled = false; m.castShadow = true; (m as any).maxCascade = 1; m.bind(this.skeleton(), new THREE.Matrix4()); made.push(m); return m; };
      const maps = new_.face ? await Promise.all([borrow(face, true), borrow(face + '_n', false)]).catch((e) => { letGo(face); letGo(face + '_n'); throw e; }) : null;
      if (my !== this.turn || this.gone) { if (maps) { letGo(face); letGo(face + '_n'); } return false; }
      this.uni.uStr.value = this.o.strands(); if (maps && !this.mat) { [this.uni.uMap.value, this.uni.uNm.value] = maps; this.uni.uBox.value.fromArray(fb.meta.box); } this.mat ??= headMat(this.uni);
      const G = fb.meta.groups as number[], lod = this.o.light ? 1 : 0, nf = new_.face ? mk(shape(fb, lod ? G[0] + G[1] : 0, lod ? G[2] + G[3] : G[0] + G[1])) : null;
      const HG = hb?.meta.groups as number[], nh = hb ? mk(shape(hb, lod ? HG[0] : 0, HG[lod], fb.meta.skull)) : null;
      if (!prepared) { const all = new THREE.Group(); all.add(...made); this.o.cast(all, true); prepared = this.o.warm(all).then(() => this.o.cast(all, false)); } await prepared;
      if (my !== this.turn || this.gone) { if (maps) { letGo(face); letGo(face + '_n'); } for (const m of made) m.geometry.dispose(); return false; }
      if (nf) { this.off('face'); this.face = nf; this.has.face = face; this.meta = fb.meta; this.uni.uBox.value.fromArray(fb.meta.box); [this.uni.uMap.value, this.uni.uNm.value] = maps!; }
      this.off('hair'); this.hair = nh; this.has.hair = hair && hair + '>' + face;
      for (const m of made) { h.body.add(m); this.o.cast(m, true); }
    } else if (!face) { this.off('hair'); this.off('face'); }
    else if (new_.hair) this.off('hair');
    const u = this.uni, tone = TONES[l.tone];
    u.uHair.value.copy(col(HAIRS[l.dye]?.c ?? HAIRS[0].c));
    if (this.meta) {
      const s = this.meta.skin as number[], t = tone?.c !== undefined ? col(tone.c) : null;
      u.uTone.value.set(...(t ? [t.x / s[0], t.y / s[1], t.z / s[2]] : [1, 1, 1]) as [number, number, number]);
      u.uIris.value.copy(col(EYES[l.eyes]?.c ?? parseInt(String(this.meta.eye).slice(1), 16)));
    }
    u.uWear.value = (on(GEAR.glasses) && !on(GEAR.goggles) ? 1 : 0) + (hood ? 2 : 0) + (hat ? 4 : 0) + (on(GEAR.mask) ? 8 : 0);
    h.unhood.value = hood ? 0 : 1;
    h.without.value.set(all ? 0 : 1, on(GEAR.mask) ? 0 : 1, on(GEAR.goggles) ? 0 : 1, on(GEAR.cape) ? 0 : 1);
    return true;
  }
  /** three bones of the walker carry the head */
  private skeleton() {
    if (this.bones) return this.bones;
    const sk = this.hero.mesh.skeleton, i = ['head', 'neck', 'spine.003'].map((n) => sk.bones.findIndex((b) => b.name === n));
    return (this.bones = new THREE.Skeleton(i.map((k) => sk.bones[k]), i.map((k) => sk.boneInverses[k])));
  }
  private off(k: 'face' | 'hair') {
    const m = this[k]; if (k === 'face' && this.has.face) { letGo(this.has.face); letGo(this.has.face + '_n'); this.meta = null; } this.has[k] = ''; this[k] = null;
    if (!m) return; this.o.cast(m, false); m.removeFromParent(); m.geometry.dispose();
  }
  /** eyes that close now and then */
  update(dt: number) { if (!this.face) return; this.uni.uStr.value ??= this.o.strands(); this.blink -= dt; if (this.blink < -0.16) this.blink = 1.8 + Math.random() * 4; this.uni.uLk.value.w = this.blink < 0 ? Math.sin((-this.blink / 0.16) * Math.PI) : 0; }
  show(on: boolean) { if (this.face) this.face.visible = on; if (this.hair) this.hair.visible = on; }
  dispose() { this.gone = true; this.off('hair'); this.off('face'); this.bones?.dispose(); this.mat?.dispose(); }
}
