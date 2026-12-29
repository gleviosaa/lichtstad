import * as THREE from 'three';
import { HX, HZ, NX, NZ, TILE } from '../render/globals';
import { T, TILE_M } from '../render/textures';
import { makeMat } from '../render/material';
import { GROUND_GLSL } from './ground';

const R = 62, CAP = 400;
/** Where a tree stands in paving: a cast-iron grate on squares and pavements, an edged bed of soil in streets. */
export class TreePits {
  mesh: THREE.InstancedMesh; private a: THREE.InstancedBufferAttribute;
  /** per map tile: x, z, trunk radius, kind (0 grate, 1 soil) */
  constructor(private tiles: number[][]) {
    const P: number[] = [], N: number[] = [], E: number[] = [], I: number[] = []; const n = 6; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { P.push((i / n) * 2 - 1, 0, (j / n) * 2 - 1); N.push(0, 1, 0); E.push(0); } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
    // the edging: four bars with a top, an inner and an outer face
    for (let s = 0; s < 4; s++) { const c = [1, 0, -1, 0][s], q = [0, 1, 0, -1][s]; const put = (u: number, v: number, y: number, nx: number, ny: number) => { const x = v, z = u; P.push(x * c - z * q, y, x * q + z * c); N.push(nx * c, ny, nx * q); E.push(1); return P.length / 3 - 1; }; for (const [v0, y0, v1, y1, nx, ny] of [[0.94, 0, 0.94, 1, -1, 0], [0.94, 1, 1.0, 1, 0, 1], [1.0, 1, 1.0, 0, 1, 0]]) for (let i = 0; i < 4; i++) { const w0 = -1 + i / 2, w1 = w0 + 0.5; const a = put(w0, v0, y0, nx, ny), b = put(w1, v0, y0, nx, ny), d = put(w0, v1, y1, nx, ny), e = put(w1, v1, y1, nx, ny); I.push(a, b, d, b, e, d); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 1)); g.setIndex(I); this.a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); this.a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', this.a);
    const mat = makeMat({ name: 'tree-pit', noShadow: false, params: { side: THREE.DoubleSide }, vertPars: 'attribute float aE; attribute vec4 aP; varying vec3 vP; varying float vE; varying float vK; ' + GROUND_GLSL, vert: `{ int gl=gLayer(aP.xy); float an=gl<0?0.:texelFetch(uGround,ivec3(ivec2(gCell(aP.xy)),gl),0).g*3.14159265; mat2 rot=mat2(cos(an),sin(an),-sin(an),cos(an)); float hs=max(.72,aP.z*2.9+.25); vec2 c=aP.xy+rot*position.xz*hs; float d=distance(aP.xy,cameraPosition.xz); hs*=1.-smoothstep(${R - 8}.,${R - 1}.,d); c=aP.xy+rot*position.xz*hs; float gy=groundH(c)*.5+groundH(aP.xy)*.5; float hg=aP.w<.5?.014:.055; transformed=vec3(c.x,max(gy,groundH(c))+(aE>.5?mix(-.05,hg,position.y):.012+(aP.w<.5?0.:.012*(1.-max(abs(position.x),abs(position.z))))),c.y); vP=vec3(position.xz*hs,aP.z); vE=aE; vK=aP.w+fract(aP.x*7.3)*.5; objectNormal=normal; objectNormal.xz=rot*normal.xz; }`,
      fragPars: 'varying vec3 vP; varying float vE; varying float vK; vec2 pN;', surface: /* glsl */ `
        vec2 p=vP.xy; float r=length(p),k=step(1.,vK),rn=fract(vK)*2.; pN=vec2(0.); vec2 su=vWPos.xz/${TILE_M[T.dirt].toFixed(1)}; vec4 a=texture(uTexA,vec3(su,${T.dirt}.)); vec3 soil=a.rgb*a.rgb*.75*(.7+.6*vn2(vWPos.xz*3.)); float gr=smoothstep(.50,.72,fbm2(vWPos.xz*4.+rn*9.)); soil=mix(soil,vec3(.045,.082,.020)*(.7+.6*vn2(vWPos.xz*60.)),gr*k*.9); { vec2 q=vWPos.xz*13.; vec2 i=floor(q); float l=h12(i); vec2 o=fract(q)-.5-(h22(i)-.5)*.4; float an=l*37.; o=mat2(cos(an),-sin(an),sin(an),cos(an))*o; float lf=step(length(o*vec2(1.,2.1)),.28)*step(.72,l); soil=mix(soil,mix(vec3(.20,.10,.035),vec3(.24,.17,.05),h12(i+3.)),lf*.9); } soil*=mix(.55,1.,smoothstep(vP.z,vP.z+.30,r));
        gRough=.95; gMetal=0.; vec3 c=soil; if(k<.5){ float hole=vP.z*1.55+.07; float an=atan(p.y,p.x); float ring=fract((r-hole)/.155); float bar=smoothstep(.18,.24,ring)*smoothstep(1.,.94,ring); float nb=floor(r*52.+6.); float sl=abs(fract(an*nb/6.28318)-.5); float slot=bar*smoothstep(.17,.13,sl)*step(hole+.02,r); float edge=max(abs(p.x),abs(p.y)); float sq=1.; slot*=step(r,.97*max(.72,vP.z*2.9+.25)); float w=fwidth(an*nb/6.28318); slot=mix(slot,.42*bar,smoothstep(.25,.7,w)); float iron=step(hole,r); vec3 fe=mix(vec3(.050,.048,.046),vec3(.105,.062,.038),smoothstep(.45,.8,fbm2(vWPos.xz*7.))*.7)*(.8+.4*vn2(vWPos.xz*90.)); c=mix(soil,mix(fe,soil*.16,slot),iron); gRough=mix(.95,mix(.52,1.,slot),iron); gMetal=iron*(1.-slot)*.55; gAO=mix(1.,.5,slot*iron); }
        if(vE>.5){ vec3 st=k<.5?vec3(.060,.057,.054):vec3(.30,.29,.27)*(.75+.4*fbm2(vWPos.xz*5.+vWPos.y*9.)); c=st; gRough=.8; gMetal=k<.5?.4:0.; } c*=1.-.35*uWet; gRough=mix(gRough,.35,uWet*.5); diffuseColor.rgb=c;` } as any);
    this.mesh = new THREE.InstancedMesh(g, mat, CAP); const id = new THREE.Matrix4(); for (let i = 0; i < CAP; i++) this.mesh.setMatrixAt(i, id); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.name = 'tree-pits';
  }
  update(P: THREE.Vector3) {
    let n = 0; const A = this.a.array as Float32Array; for (let j = Math.max(0, Math.floor((P.z - R + HZ) / TILE)); j <= Math.min(NZ - 1, Math.floor((P.z + R + HZ) / TILE)); j++) for (let i = Math.max(0, Math.floor((P.x - R + HX) / TILE)); i <= Math.min(NX - 1, Math.floor((P.x + R + HX) / TILE)); i++) { const t = this.tiles[j * NX + i]; for (let o = 0; o < t.length && n < CAP; o += 4) { if (Math.hypot(t[o] - P.x, t[o + 1] - P.z) > R) continue; A.set(t.slice(o, o + 4), n++ * 4); } }
    this.mesh.count = n; this.mesh.visible = n > 0; this.a.needsUpdate = true;
  }
}
