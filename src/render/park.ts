import * as THREE from 'three';
import { free } from '../core/free';

// The whole city's furniture on the graphics card is more than a phone allows one page. Buildings, rooms and puzzles
// therefore lie packed in main memory and are unpacked when the camera comes near; far away they leave the card again.
type Store = { array: any };
interface Part { b: Store; type: any; at: number; bytes: number }
interface Item { g: THREE.BufferGeometry; stub: THREE.BufferGeometry; meshes: THREE.Mesh[]; parts: Part[]; pack: Uint8Array | null; live: boolean; busy: boolean; /** somebody outside also draws it */ fixed: boolean; d: number }

const items: Item[] = [], of = new WeakMap<THREE.BufferGeometry, Item>(), ball = new THREE.Sphere();
export const canPark = typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';
/** while the game loads nothing is near yet */ let open = false; let wait: Promise<unknown> = Promise.resolve(); let going = 0; let leaving: THREE.BufferGeometry | null = null;

/** straight through the stream, piece by piece: a Blob or a Response would keep copies of its own until the collector runs */
async function squeeze(b: Uint8Array, s: CompressionStream | DecompressionStream, size = 0) {
  const w = s.writable.getWriter(), r = s.readable.getReader(), all: Uint8Array[] = []; let out = size ? new Uint8Array(size) : null, n = 0;
  const sent = (async () => { for (let i = 0; i < b.length; i += 262144) await w.write(b.subarray(i, i + 262144) as any); await w.close(); })();
  for (;;) { const { done, value } = await r.read(); if (done) break; if (out) { out.set(value, n); n += value.length; free(value); } else { all.push(value); n += value.length; } }
  await sent; if (!out) { out = new Uint8Array(n); let k = 0; for (const c of all) { out.set(c, k); k += c.length; } for (const c of all) free(c); } return out;
}
const stores = (g: THREE.BufferGeometry) => [...new Set([...Object.values(g.attributes), ...(g.index ? [g.index] : [])].map((a: any) => (a.isInterleavedBufferAttribute ? a.data : a) as Store))];
const none = new THREE.BufferAttribute(new Float32Array(9), 3);

/** Takes a finished geometry in. Returns true when it has to go to the graphics card now. */
export function take(m: THREE.Mesh): boolean {
  const g = m.geometry, stub = new THREE.BufferGeometry(); stub.setAttribute('position', none); stub.boundingSphere = g.boundingSphere; stub.boundingBox = g.boundingBox;
  const parts: Part[] = []; let n = 0; for (const b of stores(g)) { parts.push({ b, type: b.array.constructor, at: n, bytes: b.array.byteLength }); n += b.array.byteLength; }
  const raw = new Uint8Array(n); for (const p of parts) raw.set(new Uint8Array(p.b.array.buffer, p.b.array.byteOffset, p.bytes), p.at);
  const it: Item = { g, stub, meshes: [m], parts, pack: null, live: open, busy: false, fixed: false, d: 0 }; items.push(it); of.set(g, it);
  const gone = () => { if (leaving === g) return; const i = items.indexOf(it); if (i >= 0) items.splice(i, 1); it.pack = null; it.fixed = true; }; g.addEventListener('dispose', gone); stub.addEventListener('dispose', gone); // a street course that is taken down
  wait = wait.then(async () => { if (!items.includes(it)) return; it.pack = await squeeze(raw, new CompressionStream('deflate')); free(raw); });
  if (!open) { for (const p of parts) { const a = p.b.array; p.b.array = null; free(a); } m.geometry = stub; }
  return open;
}
export const known = (m: THREE.Mesh) => { const it = of.get(m.geometry); if (!it) return false; if (!it.meshes.includes(m)) { it.meshes.push(m); if (!it.live) m.geometry = it.stub; } return true; };
/** the packing of everything taken so far is done */
export const packed = () => wait;

const reach = (r: number) => Math.min(900, Math.max(150, r * 9));
function measure(eye: THREE.Vector3) {
  for (const it of items) { it.d = 1e9; for (const m of it.meshes) { ball.copy(it.stub.boundingSphere!).applyMatrix4(m.matrixWorld); it.d = Math.min(it.d, ball.distanceToPoint(eye) / reach(ball.radius)); } }
}
type Send = (g: THREE.BufferGeometry) => void;
async function unpack(it: Item, send: Send) {
  it.busy = true; going++;
  try {
    const raw = await squeeze(it.pack!, new DecompressionStream('deflate'), it.parts.reduce((k, p) => k + p.bytes, 0));
    if (!it.pack) return;
    for (const p of it.parts) p.b.array = new p.type(raw.buffer.slice(p.at, p.at + p.bytes)); free(raw);
    send(it.g); it.live = true; for (const m of it.meshes) if (m.geometry === it.stub) m.geometry = it.g;
  } finally { it.busy = false; going--; }
}
/** called now and then with the camera's place */
export function park(eye: THREE.Vector3, send: Send) {
  if (!open || !items.length) return; measure(eye);
  for (const it of items) if (it.live && !it.fixed && !it.busy && it.pack && it.d > 1.25) { it.live = false; for (const m of it.meshes) if (m.geometry === it.g) m.geometry = it.stub; leaving = it.g; it.g.dispose(); leaving = null; }
  const want = items.filter((it) => !it.live && !it.busy && it.pack && (it.d < 1 || it.fixed)).sort((a, b) => a.d - b.d); for (const it of want) { if (going > 3) break; void unpack(it, send); }
}
/** everything close to a place is on the card */
export async function unpackNear(eye: THREE.Vector3, send: Send, max = 6000) {
  if (!canPark) return; open = true; await wait; const end = performance.now() + max;
  for (;;) { park(eye, send); if (!going && !items.some((it) => !it.live && (it.d < 1 || it.fixed))) return; if (performance.now() > end) return; await new Promise((r) => setTimeout(r, 4)); }
}
/** finds objects that borrow a shape taken in from another one */
export function borrowed(scene: THREE.Object3D) { scene.traverse((o) => { const m = o as THREE.Mesh, it = m.isMesh && of.get(m.geometry); if (!it) return; if ((m as any).isInstancedMesh || (m as any).isSkinnedMesh) it.fixed = true; else known(m); }); }
export const parkStats = () => ({ items: items.length, live: items.filter((i) => i.live).length, packMB: items.reduce((n, i) => n + (i.pack?.byteLength || 0), 0) / 1048576, rawMB: items.reduce((n, i) => n + i.parts.reduce((k, p) => k + p.bytes, 0), 0) / 1048576, liveMB: items.reduce((n, i) => n + (i.live ? i.parts.reduce((k, p) => k + p.bytes, 0) : 0), 0) / 1048576 });
if (typeof window !== 'undefined') (window as any).parkStats = parkStats;
