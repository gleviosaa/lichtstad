// Decodes city tiles off the main thread: gunzip, de-interleave, build collision trees, extrude fences, hedges, rails.
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { buildLines } from './lines';
import { addDetail } from './detail';
import { repairEdges } from './edges';
import { free } from '../core/free';
/** the claude.ai artifact build ships 2×2 tiles per file, because an upload takes few files; a pack is [u32 header length][json name -> [offset, length]][gzip members] */
const PACKED = !!import.meta.env.VITE_PACKS, packs = new Map<string, Promise<{ ix: Record<string, [number, number]>; b: ArrayBuffer; o: number }>>();
const grab = async (url: string) => { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); return r; };
const member = async (base: string, d: string, i: number, j: number) => {
  const url = `${base}world/p/${d === 'f' ? 'far' : `${i >> 1}_${j >> 1}`}.bin`; let p = packs.get(url);
  if (!p) { p = grab(url).then((r) => r.arrayBuffer()).then((b) => { const n = new DataView(b).getUint32(0, true); return { ix: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), b, o: 4 + n }; }); p.catch(() => packs.delete(url)); }
  packs.delete(url); packs.set(url, p); if (packs.size > 6) packs.delete(packs.keys().next().value!);
  const q = await p, e = q.ix[`${d}/${i}_${j}`]; if (!e) throw new Error(`${url} has no ${d}/${i}_${j}`); return new Response(new Uint8Array(q.b, q.o + e[0], e[1]));
};
const gun = async (url: string, bytes?: number) => { const m = PACKED && /^(.*)world\/([bfgo])\/(-?\d+)_(\d+)\.bin$/.exec(url); const r = m ? await member(m[1], m[2], +m[3], +m[4]) : await grab(url);
  const stream = r.body!.pipeThrough(new DecompressionStream('gzip'));
  if (!bytes) return new Uint8Array(await new Response(stream).arrayBuffer());
  // Avoid a second full-size copy of the largest city grids during decompression.
  const reader = stream.getReader(), data = new Uint8Array(bytes);
  let offset = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    data.set(value, offset);
    offset += value.byteLength;
  }
  if (offset !== bytes) throw new Error('Incomplete grid: ' + url);
  return data;
};
const bvh = (pos: Float32Array, idx: Uint32Array) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); const b = new MeshBVH(g, { maxLeafSize: 8 } as any); const s: any = MeshBVH.serialize(b, { cloneBuffers: false }); return { roots: s.roots, index: s.index as Uint32Array, pos }; };
const J: Record<string, (m: any) => Promise<[any, Transferable[]]>> = {
  async raw(m) { const b = await gun(m.url, m.bytes); return [{ b }, [b.buffer as ArrayBuffer]]; },
  /** byte planes of delta coded int16 -> int16 grid */
  async grid(m) { const b = await gun(m.url, m.bytes); const n = b.length / 2, W = m.w; const o = new Int16Array(n); for (let i = 0; i < n; i++) o[i] = b[i] | (b[n + i] << 8); free(b); if (m.delta) for (let k = 0; k < n; k++) { const i = k % W; if (i) o[k] += o[k - 1]; else if (k) o[k] += o[k - W]; } return [{ o }, [o.buffer]]; },
  async ground(m) { const b = await gun(m.url); const n = b.length / 4, o = new Uint8Array(b.length); for (let i = 0; i < n; i++) { o[i * 4] = b[i]; o[i * 4 + 1] = b[n + i]; o[i * 4 + 2] = b[n * 2 + i]; o[i * 4 + 3] = b[n * 3 + i]; } if (m.i !== undefined) repairEdges(o, m.i, m.j);
    if (m.half) {
      // Select a whole sample. Interpolating the class byte would invent new surfaces.
      const src = new Uint32Array(o.buffer), half = new Uint8Array(512 * 512 * 4);
      const dst = new Uint32Array(half.buffer);
      for (let z = 0; z < 512; z++) for (let x = 0; x < 512; x++)
        dst[z * 512 + x] = src[(2 * z + 1) * 1024 + 2 * x + 1];
      return [{ o: half }, [half.buffer]];
    }
    return [{ o }, [o.buffer]];
  },
  async bld(m) {
    const b = await gun(m.url); const h = new Uint32Array(b.buffer, 0, 2), n = h[0], ni = h[1]; let o = 8; const S = m.far ? 8 : 16; const pos = new Int16Array(b.buffer.slice(o, o + n * 8)); o += n * 8; const A = b.subarray(o, o + n * S); o += n * S; const idx = new Uint32Array(b.buffer.slice(o, o + ni * 4)); const nrm = new Int8Array(n * 4), col = new Uint8Array(n * 4); const uv = m.far ? null : new Uint16Array(n * 4); const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < n; i++) { const k = i * S; nrm[i * 4] = A[k]; nrm[i * 4 + 1] = A[k + 1]; nrm[i * 4 + 2] = A[k + 2]; if (uv) { nrm[i * 4 + 3] = A[k + 3] >> 1; for (let q = 0; q < 4; q++) uv[i * 4 + q] = A[k + 4 + q * 2] | (A[k + 5 + q * 2] << 8); for (let q = 0; q < 4; q++) col[i * 4 + q] = A[k + 12 + q]; } else for (let q = 0; q < 4; q++) col[i * 4 + q] = q === 3 ? A[k + 7] : A[k + 4 + q]; for (let q = 0; q < 3; q++) { const v = pos[i * 4 + q]; if (v < lo[q]) lo[q] = v; if (v > hi[q]) hi[q] = v; } }
    const sty = m.far ? new Uint8Array(n) : null; if (sty) for (let i = 0; i < n; i++) sty[i] = A[i * 8 + 3]; const more = uv && m.detail !== false ? addDetail({ n, pos, nrm, col, uv, idx }, m.x, m.z, m.mobile) : null; if (more) for (let q = 0; q < 3; q++) { lo[q] -= 200; hi[q] += 200; } const out: any = { n, pos, nrm, col, uv, idx, sty, lo, hi, ni, ...(more ?? {}) }; const tr: Transferable[] = [out.pos.buffer, out.nrm.buffer, out.col.buffer, out.idx.buffer]; if (more) tr.push(more.uv.buffer); else if (uv) tr.push(uv.buffer); if (sty) tr.push(sty.buffer); return [out, tr];
  },
  async col(m) { const pos = m.pos as Int16Array, n = pos.length / 4; const p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = pos[i * 4] * 0.01 + m.x; p[i * 3 + 1] = pos[i * 4 + 1] * 0.01 + m.y; p[i * 3 + 2] = pos[i * 4 + 2] * 0.01 + m.z; } const r = bvh(p, m.idx); return [r, [r.pos.buffer, r.index.buffer, ...r.roots]]; },
  async obj(m) { const b = await gun(m.url); const r = buildLines(b, m); let c: any = null; if (r.colI.length) c = bvh(r.colP, r.colI); r.col = c; const he: any = r.hedI.length ? bvh(r.hedP, r.hedI) : null; r.hed = he; const tr: Transferable[] = []; for (const g of [r.arch, r.deck]) if (g) for (const k in g) if ((g as any)[k]?.buffer) tr.push((g as any)[k].buffer); tr.push(r.inst.buffer); for (const q of [c, he]) if (q) tr.push(q.pos.buffer, q.index.buffer, ...q.roots); delete r.colP; delete r.colI; delete r.hedP; delete r.hedI; return [r, tr]; },
};
self.onmessage = async (e) => { const m = e.data; try { const [r, t] = await J[m.k](m); (self as any).postMessage({ id: m.id, r }, [...new Set(t)]); } catch (x: any) { (self as any).postMessage({ id: m.id, err: String(x?.stack || x) }); } };
