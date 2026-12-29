import * as THREE from 'three';
const TY: any = { Float32Array, Int8Array, Uint8Array, Uint32Array, Int16Array, Uint16Array };
export async function loadBin(url: string) {
  const r = await fetch(url); if (!r.ok) throw new Error(`Missing asset ${url} (${r.status})`); const b = await r.arrayBuffer(); const n = new DataView(b).getUint32(0, true); const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); const base = 4 + n; const arrays: Record<string, any> = {};
  for (const a of meta.attrs) { const T = TY[a.type]; arrays[a.name] = Object.assign(new T(b, base + a.off, a.len), { itemSize: a.size, norm: a.norm }); } return { meta, arrays };
}
export function toGeometry(arrays: Record<string, any>) { const g = new THREE.BufferGeometry(); for (const k in arrays) { const a = arrays[k]; if (k === 'index') g.setIndex(new THREE.BufferAttribute(a, 1)); else g.setAttribute(k, new THREE.BufferAttribute(a, a.itemSize, !!a.norm)); } return g; }
