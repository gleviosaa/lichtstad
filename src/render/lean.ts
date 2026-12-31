import * as THREE from 'three';
import { touchMode } from '../core/touch-mode';
import { free } from '../core/free';
import { canPark, known, take } from './park';

// A phone stops a page that holds the whole city twice. Once the graphics card has a
// building, puzzle or railway, the copy in main memory serves nobody: collision has its own.
const seen = new WeakSet<THREE.BufferGeometry>();
function drop(this: { array: unknown }) { this.array = null; }
function dropNow(this: { array: any }) { const a = this.array; this.array = null; free(a); }

/** Lets a finished geometry give up its arrays as soon as they are uploaded. Never use it for shapes that are read, cloned or changed later. */
export function leanGeometry(g: THREE.BufferGeometry, /** nobody else reads its arrays */ own = false) {
  if (!touchMode || seen.has(g)) return false;
  seen.add(g);
  if (!g.boundingSphere) g.computeBoundingSphere();
  if (!g.boundingBox) g.computeBoundingBox();
  const all = [...Object.values(g.attributes), ...(g.index ? [g.index] : [])];
  for (const a of all) {
    const b = (a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute ? (a as THREE.InterleavedBufferAttribute).data : (a as THREE.BufferAttribute);
    if (b.usage === THREE.StaticDrawUsage) b.onUpload((own ? dropNow : drop) as any);
  }
  return true;
}

let bench: { scene: THREE.Scene; cam: THREE.Camera; mat: THREE.Material; rt: THREE.WebGLRenderTarget } | null = null;
/** Uploads everything below `root` that was built with Geo right away, so a loading phone never holds more than one building twice. */
export function lean(r: THREE.WebGLRenderer, root: THREE.Object3D) {
  if (!touchMode) return;
  bench ??= { scene: new THREE.Scene(), cam: new THREE.Camera(), mat: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }), rt: new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }) };
  const { scene } = bench;
  root.traverse((o) => {
    const m = o as THREE.Mesh, g = m.geometry;
    if (!m.isMesh || (m as THREE.SkinnedMesh).isSkinnedMesh /* its bounds are measured from the vertices */ || (m as THREE.InstancedMesh).isInstancedMesh || !g?.attributes.aMat || (canPark && known(m)) || !leanGeometry(g, true)) return;
    const still = [...Object.values(g.attributes), ...(g.index ? [g.index] : [])].every((a: any) => (a.data ?? a).usage === THREE.StaticDrawUsage); if (canPark && still && !take(m)) return;
    const q = new THREE.Mesh(g, bench!.mat); q.frustumCulled = false; scene.add(q);
  });
  if (scene.children.length) flush(r);
}
/** straight to the graphics card */
export const send = (r: THREE.WebGLRenderer) => (g: THREE.BufferGeometry) => { const q = new THREE.Mesh(g, bench!.mat); q.frustumCulled = false; bench!.scene.add(q); flush(r); };
function flush(r: THREE.WebGLRenderer) {
  const { scene, cam, rt } = bench!;
  const was = r.getRenderTarget();
  r.setRenderTarget(rt); r.render(scene, cam); r.setRenderTarget(was);
  scene.clear();
}

/** A picture that is drawn once and never changes: after its upload the canvas or the pixels in main memory are let go. */
export function leanTexture<T extends THREE.Texture>(t: T): T {
  if (!touchMode) return t;
  t.onUpdate = () => {
    t.onUpdate = null;
    const im = t.image as any;
    if (im instanceof HTMLCanvasElement) im.width = im.height = 0;
    else if (im?.data) { free(im.data); im.data = null; }
  };
  return t;
}
