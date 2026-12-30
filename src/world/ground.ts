import { touchMode } from '../core/touch-mode';
import * as THREE from 'three';
import { G, HX, HZ, NX, NZ, TILE, tileName } from '../render/globals';
import type { Loader } from './loader';

const S = touchMode ? 512 : 1024, R = touchMode ? 1 : 2;
const L = (2 * R + 1) ** 2 + 2; // Two spare layers when crossing a tile boundary.
/** Surface classes + paving direction around the camera, at 50 cm on mobile and 25 cm elsewhere, in one texture array */
export class Ground {
  tex: THREE.DataArrayTexture; ix: THREE.DataTexture; private slot = new Array<number>(L).fill(-1); private at = new Map<number, number>(); private loading = new Set<number>(); private cx = 1e9; private cz = 1e9;
  constructor(private ld: Loader) {
    this.tex = new THREE.DataArrayTexture(new Uint8Array(S * S * 4 * L), S, S, L); this.tex.format = THREE.RGBAFormat; this.tex.type = THREE.UnsignedByteType; this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter; this.tex.generateMipmaps = false; this.tex.needsUpdate = true;
    this.ix = new THREE.DataTexture(new Uint8Array(NX * NZ), NX, NZ, THREE.RedFormat, THREE.UnsignedByteType); this.ix.minFilter = this.ix.magFilter = THREE.NearestFilter; this.ix.needsUpdate = true; G.uGround.value = this.tex; G.uGroundIx.value = this.ix;
  }
  private d(k: number, x: number, z: number) { return Math.max(Math.abs((k % NX) - x), Math.abs(Math.floor(k / NX) - z)); }
  update(px: number, pz: number) {
    const x = (px + HX) / TILE - 0.5, z = (pz + HZ) / TILE - 0.5; this.cx = x; this.cz = z; const i0 = Math.round(x), j0 = Math.round(z);
    for (let j = j0 - R; j <= j0 + R; j++) for (let i = i0 - R; i <= i0 + R; i++) { if (i < 0 || j < 0 || i >= NX || j >= NZ) continue; const k = j * NX + i; if (this.at.has(k) || this.loading.has(k)) continue; this.loading.add(k); this.ld.run({ k: 'ground', half: S === 512, url: `world/g/${tileName(k)}.bin`, i, j }, () => this.d(k, this.cx, this.cz) * 0.5).then((r) => this.put(k, r.o), (e) => { console.warn(e); }).finally(() => this.loading.delete(k)); }
  }
  private put(k: number, data: Uint8Array) {
    // Use the same integer centre as update(). Exactly on a street boundary,
    // a fractional distance can tie an incoming layer with a stale one.
    const x = Math.round(this.cx), z = Math.round(this.cz);
    if (this.d(k, x, z) > R) return;
    let s = this.slot.indexOf(-1);
    if (s < 0) {
      s = this.slot.findIndex(q => this.d(q, x, z) > R);
      if (s < 0) return;
      const old = this.slot[s];
      this.at.delete(old);
      this.ix.image.data![old] = 0;
    }
    this.slot[s] = k; this.at.set(k, s); (this.tex.image.data as Uint8Array).set(data, s * S * S * 4); this.tex.addLayerUpdate(s); this.tex.needsUpdate = true; this.ix.image.data![k] = s + 1; this.ix.needsUpdate = true;
  }
  get ready() { return this.loading.size === 0 && this.at.size > 0; }
}
/** shared by the terrain and the grass so blades only grow where the ground says so */
export const GROUND_GLSL = /* glsl */ `
const int GROUND_LAST = ${S - 1};
const float GROUND_DENSITY = ${S / TILE}.;
uniform highp sampler2DArray uGround; uniform sampler2D uGroundIx;
int gLayer(vec2 xz){ ivec2 t=ivec2(floor((xz+vec2(${HX}.,${HZ}.))/${TILE}.)); if(t.x<0||t.y<0||t.x>=${NX}||t.y>=${NZ}) return -1; return int(texelFetch(uGroundIx,t,0).r*255.+.5)-1; }
vec2 gCell(vec2 xz){ return fract((xz+vec2(${HX}.,${HZ}.))/${TILE}.)*${S}.; }
int gId(vec2 xz){ int L=gLayer(xz); if(L<0) return 0; return int(texelFetch(uGround,ivec3(ivec2(gCell(xz)),L),0).r*255.+.5); }
`;
