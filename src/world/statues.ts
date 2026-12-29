import * as THREE from 'three';
import type { Physics } from '../game/physics';
import type { Heightfield } from './heightfield';
import { makeMat } from '../render/material';
import { Geo } from './geo';
import { lettering } from './landmarks';

/** The three bronze men of the centre, each where the survey has a work of art: Anton Philips with his back to the station (Oswald Wenckebach, 1950),
 * Jan van Hooff (Auke Hettema, 1992) and Frits Philips (Kees Verkade) on the Markt. The figures come from tools/build-statues.mjs. */
export interface Statue { id: 'anton' | 'hooff' | 'frits'; x: number; z: number; yaw: number; /** height of the plinth */ up: number; name: string; tr: string; en: string }
export const STATUES: Statue[] = [
  { id: 'anton', x: 455, z: -23, yaw: 0.10, up: 1.72, name: 'Anton Philips', tr: 'Şehrin lambacısı, sırtı istasyona dönük. Oswald Wenckebach’ın bronzu, 1950.', en: 'The man of the lamps, his back to the station. Bronze by Oswald Wenckebach, 1950.' },
  { id: 'hooff', x: 354, z: 241, yaw: -1.45, up: 1.36, name: 'Jan van Hooff', tr: 'Eindhovenli yurtsever ve general, kılıcı belinde. Auke Hettema’nın bronzu, 1992.', en: 'Patriot and general from Eindhoven, sabre at his side. Bronze by Auke Hettema, 1992.' },
  { id: 'frits', x: 336, z: 241, yaw: 0.8, up: 1.0, name: 'Frits Philips', tr: 'Şehrin “Meneer Frits”i, uzun paltosuyla. Kees Verkade’nin bronzu.', en: 'The city’s “Meneer Frits” in his long coat. Bronze by Kees Verkade.' },
];
export const statueAt = (x: number, z: number) => STATUES.find((s) => Math.abs(s.x - x) < 1.6 && Math.abs(s.z - z) < 1.6);

const bronze = () => makeMat({ name: 'bronze', vertPars: 'attribute float aAo; varying float vAo; varying vec3 vL;', vert: 'vAo=aAo; vL=(modelMatrix*vec4(position,0.)).xyz;',
  fragPars: 'varying float vAo; varying vec3 vL; float gH;',
  surface: /* glsl */ `float ao=clamp(vAo*1.1,0.,1.); float n1=fbm3(vL*5.), n2=fbm3(vL*vec3(38.,30.,38.)); float px=length(fwidth(vL)); float near=1.-smoothstep(.004,.016,px);
    float up=saturate(vWNrm.y*.6+.4); float run=fbm3(vec3(vL.x*17.,vL.y*1.3,vL.z*17.)); float pat=smoothstep(.52,.78,run*.55+n1*.45+(1.-ao)*.16)*(.35+.65*up);
    vec3 dark=vec3(.050,.041,.035), warm=vec3(.118,.088,.066), pale=vec3(.115,.135,.118); diffuseColor.rgb=mix(dark,warm,smoothstep(.25,.95,ao)*(.45+.4*n1)); diffuseColor.rgb=mix(diffuseColor.rgb,pale,pat*.55); diffuseColor.rgb*=.86+.28*n2;
    gMetal=.82*(1.-pat*.55); gRough=.40+.16*n2*near+.26*pat+.10*(1.-near); gAO=.25+.75*ao; gH=(n2*.0040+fbm3(vL*95.)*.0011)*near;`,
  normal: /* glsl */ `{ vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition), a=cross(py,normal), b=cross(normal,px); float d=dot(px,a); normal=normalize(abs(d)*normal-sign(d)*(dFdx(gH)*a+dFdy(gH)*b)); }` });

/** plinths stand from the start; the figures arrive when somebody comes near for the first time */
export class Statues {
  group = new THREE.Group(); private men: { x: number; z: number; near: THREE.Mesh; far: THREE.Mesh }[] = []; private asked = false; private y: number[] = [];
  constructor(hf: Heightfield, ph: Physics) {
    this.group.name = 'statues';
    for (const s of STATUES) {
      const y = hf.at(s.x, s.z), g = new Geo(), m = new THREE.Matrix4().makeRotationY(s.yaw).setPosition(s.x, y, s.z), H = s.up; g.sleek = true; let text: THREE.Mesh | null = null; this.y.push(y);
      if (s.id === 'anton') { g.use('plaster', 0x625f5a); g.box(0, -0.3, 0, 1.9, 0.42, 1.8, { bevel: 0.03 }); g.box(0, 0.12, 0, 1.62, H - 0.24, 1.5, { bevel: 0.035 }); g.solid = false; g.use('metal', 0x4a3c31); g.box(0, H - 0.12, 0, 1.36, 0.12, 1.1, { bevel: 0.015 }); text = lettering('EINDHOVEN AAN DR. A.F. PHILIPS', 1.36, 0.10, null, '#3d3a35', 0); text.position.set(0, H - 0.42, 0.757); }
      else if (s.id === 'hooff') { g.use('plaster', 0x6c6c6b); g.box(0, -0.3, 0, 2.0, H + 0.22, 1.7, { bevel: 0.05 }); g.solid = false; g.box(0, H - 0.08, 0, 1.36, 0.08, 1.12, { bevel: 0.015 }); text = lettering('JAN VAN HOOFF', 1.2, 0.13, null, '#2f2e2c', 0); text.position.set(0, H - 0.36, 0.857); }
      else { g.use('plaster', 0x2b2f33); g.box(0, -0.3, 0, 3.3, H + 0.3, 1.5, { bevel: 0.02 }); text = lettering('FRITS PHILIPS', 1.2, 0.13, null, '#c9cbcc', 0); text.position.set(0, H - 0.3, 0.757); }
      const o = g.build(); o.add(text); o.position.set(s.x, y, s.z); o.rotation.y = s.yaw; o.updateMatrixWorld(true); this.group.add(o); const c = g.colliderGeometry(); c.applyMatrix4(m); ph.addStatic(c, 'lm-' + s.id);
      const b = new THREE.CylinderGeometry(0.42, 0.42, 2.9, 8).translate(0, H + 1.45, 0); b.applyMatrix4(m); ph.addStatic(b, 'lm-man-' + s.id);
    }
  }
  private async load() {
    const r = await fetch(import.meta.env.BASE_URL + 'world/statues.bin'); if (!r.ok) throw new Error('statues ' + r.status); const b = await new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(b).getUint32(0, true), M = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = 4 + n, mat = bronze();
    STATUES.forEach((s, k) => {
      const q = M[s.id], p = new THREE.BufferAttribute(new Uint16Array(b, o + q.p, q.n * 3), 3, true), w = new THREE.InterleavedBuffer(new Int8Array(b, o + q.o, q.n * 4), 4);
      const [near, far] = q.i.map(([at, len]: [number, number], l: number) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', p); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(w, 3, 0, true)); g.setAttribute('aAo', new THREE.InterleavedBufferAttribute(w, 1, 3, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, o + at, len), 1)); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = (mat as any).depthMat; (m as any).maxCascade = l ? 2 : 1; m.scale.setScalar(q.s); m.position.set(q.lo[0], q.lo[1], q.lo[2]); m.visible = false; return m; });
      const h = new THREE.Group(); h.position.set(s.x, this.y[k] + s.up, s.z); h.rotation.y = s.yaw; h.add(near, far); h.updateMatrixWorld(true); this.group.add(h); this.men.push({ x: s.x, z: s.z, near, far });
    });
  }
  update(p: THREE.Vector3) {
    if (!this.asked && STATUES.some((s) => Math.hypot(p.x - s.x, p.z - s.z) < 420)) { this.asked = true; this.load().catch((e) => console.warn('statues', e)); }
    for (const m of this.men) { const d = Math.hypot(p.x - m.x, p.z - m.z); m.near.visible = d < 24; m.far.visible = d >= 24 && d < 420; }
  }
}
