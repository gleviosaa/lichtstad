import * as THREE from 'three';
import { touchMode } from '../core/touch-mode';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Geo } from '../world/geo';
import { T } from '../render/textures';
import { ITEMS, itemGeo, type ItemId } from '../game/items';

const METAL = new Set<number>([T.metal, T.zinc, T.brass]); const ROUGH: Record<number, number> = { [T.brass]: 0.24, [T.zinc]: 0.3, [T.metal]: 0.34, [T.wood]: 0.52, [T.leather]: 0.68, [T.plaster]: 0.3 };
type Raw = { p: ArrayLike<number>; n: ArrayLike<number>; c: ArrayLike<number>; m: ArrayLike<number>; i: ArrayLike<number> };
/** An item as it looks in the hand: metal that mirrors the room, glazed porcelain, thin glass, and parts that glow. */
const raw = (b: Geo['arch']): Raw => ({ p: b.p.view, n: b.n.view, c: b.c.view, m: b.m.view, i: b.i.view });
function model(id: ItemId) {
  const g = new Geo(); itemGeo(id, g); const grp = new THREE.Group();
  const part = (A: Raw, pick: (t: number) => boolean, mat: THREE.Material, glow: boolean) => {
    const at = new Map<number, number>(), P: number[] = [], N: number[] = [], C: number[] = [], I: number[] = []; const n = A.p.length / 3, cs = A.c.length / n, ms = A.m.length / n;
    for (let t = 0; t < A.i.length; t += 3) { if (!pick(A.i[t])) continue; for (let k = 0; k < 3; k++) { const v = A.i[t + k]; let q = at.get(v); if (q === undefined) { q = P.length / 3; at.set(v, q); P.push(A.p[v * 3], A.p[v * 3 + 1], A.p[v * 3 + 2]); N.push(A.n[v * 3], A.n[v * 3 + 1], A.n[v * 3 + 2]); const e = glow ? 1 + Math.min(2.4, A.m[v * ms + 1] * 0.35) : 1; for (let j = 0; j < 3; j++) C.push(Math.pow(A.c[v * cs + j] / 255, 2) * e); } I.push(q); } }
    if (!I.length) return; const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); b.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); b.setIndex(I); grp.add(new THREE.Mesh(b, mat));
  };
  const A = raw(g.arch), ms = A.p.length ? A.m.length / (A.p.length / 3) : 4, lay = (v: number) => A.m[v * ms], emi = (v: number) => A.m[v * ms + 1]; const layers = new Set<number>(); for (let v = 0; v < A.p.length / 3; v++) if (emi(v) < 0.3) layers.add(lay(v));
  for (const l of layers) part(A, (v) => emi(v) < 0.3 && lay(v) === l, new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: METAL.has(l) ? 1 : 0, roughness: ROUGH[l] ?? 0.6, clearcoat: l === T.plaster || l === T.wood ? 0.5 : 0, clearcoatRoughness: 0.18, side: THREE.DoubleSide }), false);
  part(A, (v) => emi(v) >= 0.3, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), true);
  if (g.glass.i.length) part(raw(g.glass), () => true, new THREE.MeshPhysicalMaterial({ color: id === 'starstone' || id === 'comet' ? 0x4cc4f0 : 0xeaf6f8, flatShading: id === 'starstone' || id === 'comet', metalness: 0, roughness: 0.03, transparent: true, opacity: id === 'starstone' || id === 'comet' ? 0.34 : 0.2, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 2.2, specularIntensity: 1 }), false);
  const box = new THREE.Box3().setFromObject(grp), c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2 || 0.4; for (const o of grp.children) o.position.sub(c); const turn = new THREE.Group(); turn.add(grp); turn.scale.setScalar(0.5 / r); return turn;
}
class Studio {
  r: THREE.WebGLRenderer; s = new THREE.Scene(); c = new THREE.PerspectiveCamera(24, 1, 0.1, 10); private env: THREE.WebGLRenderTarget;
  constructor(canvas: HTMLCanvasElement | undefined, px: number) {
    this.r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: !canvas }); this.r.setSize(px, px, false); this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.05; const pm = new THREE.PMREMGenerator(this.r), room = new RoomEnvironment(); this.env = pm.fromScene(room, 0.03); room.dispose(); pm.dispose(); this.s.environment = this.env.texture; this.s.environmentIntensity = 0.75;
    const k = new THREE.DirectionalLight(0xffe2b8, 2.6), b = new THREE.DirectionalLight(0x8fbcff, 1.9); k.position.set(1.4, 2.2, 2); b.position.set(-2, 0.8, -1.6); this.s.add(k, b); this.c.position.set(0, 0.42, 2.62); this.c.lookAt(0, 0, 0);
  }
  end() { this.env.dispose(); this.r.dispose(); this.r.forceContextLoss(); }
}
const drop = (o: THREE.Object3D) => o.traverse((m) => { const q = m as THREE.Mesh; if (q.isMesh) { q.geometry.dispose(); (q.material as THREE.Material).dispose(); } });
let pics: Record<string, string> | null = null;
/** Draws every item once into a small picture for the bag. A phone loads pictures made with tools/bake-icons.mjs:
 *  a second WebGL context beside the city, just when loading ends, was part of what made Safari give up. */
export function itemIcons(): Record<string, string> {
  if (pics) return pics; pics = {};
  if (touchMode) { for (const id of Object.keys(ITEMS)) pics[id] = import.meta.env.BASE_URL + 'items/' + id + '.webp'; return pics; }
  let st: Studio; try { st = new Studio(undefined, 160); } catch { return pics; }
  for (const id of Object.keys(ITEMS) as ItemId[]) { const m = model(id); m.rotation.y = 0.45; st.s.add(m); st.r.render(st.s, st.c); pics[id] = st.r.domElement.toDataURL('image/png'); st.s.remove(m); drop(m); } st.end(); return pics;
}
/** One item, large, to turn round with the mouse or the arrow keys. */
export class Inspect {
  el = document.createElement('canvas'); private st: Studio; private m: THREE.Group; private raf = 0; private vx = 0.35; private vy = 0; private held = false; private last = 0;
  constructor(id: ItemId) {
    this.el.className = 'insp'; this.el.tabIndex = 0; this.st = new Studio(this.el, 640); this.m = model(id); this.m.rotation.set(0, 0.45, 0); this.st.s.add(this.m);
    this.el.onpointerdown = (e) => { this.held = true; this.el.setPointerCapture(e.pointerId); }; this.el.onpointerup = () => (this.held = false); this.el.onpointermove = (e) => { if (!this.held) return; this.vx = e.movementX * 0.55; this.vy = e.movementY * 0.4; this.m.rotation.y += e.movementX * 0.009; this.m.rotation.x = Math.max(-1.2, Math.min(1.2, this.m.rotation.x + e.movementY * 0.007)); };
    this.el.onkeydown = (e) => { const d = { ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[e.code]; if (d) { this.vx = d[0]; this.vy = d[1]; e.preventDefault(); e.stopPropagation(); } }; this.raf = requestAnimationFrame(this.tick);
  }
  private tick = (t: number) => { this.raf = requestAnimationFrame(this.tick); if (!this.el.isConnected && this.last) { this.end(); return; } const dt = Math.min(0.05, (t - this.last) / 1000 || 0.016); this.last = t; if (!this.held) { this.m.rotation.y += this.vx * dt; this.m.rotation.x = Math.max(-1.2, Math.min(1.2, this.m.rotation.x + this.vy * dt)); const k = Math.exp(-dt * 2.2); this.vx = 0.35 + (this.vx - 0.35) * k; this.vy *= k; } this.st.r.render(this.st.s, this.st.c); };
  /** the same thing again after something about it changed, seen from the same side */
  redo(id: ItemId) { const r = this.m.rotation.clone(); this.st.s.remove(this.m); drop(this.m); this.m = model(id); this.m.rotation.copy(r); this.st.s.add(this.m); }
  end() { cancelAnimationFrame(this.raf); drop(this.m); this.st.end(); }
}
