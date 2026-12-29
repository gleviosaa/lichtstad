import * as THREE from 'three';
import { Geo, archMat } from '../world/geo';
import { G, L_TRANS } from '../render/globals';
import { T } from '../render/textures';
import { clamp, sat } from '../core/noise';
import { ID } from '../world/heightfield';
import { openSpot, PLACES } from './places';
import { K } from './fx';
import type { Game } from './game';
import { tx } from '../ui/text';

type Kind = 'ball' | 'can' | 'cup';
/** radius, bounce, rolling resistance on stone (m/s²), how far away it is still drawn, share of the kick */
const SPEC: Record<Kind, [number, number, number, number, number]> = { ball: [0.11, 0.62, 0.45, 95, 1.32], can: [0.033, 0.34, 0.9, 45, 1.15], cup: [0.04, 0.12, 1.9, 45, 0.9] };
export interface Thing { /** when you last kicked it, and from where */ mine: number; from?: THREE.Vector3 | null; /** gone as soon as nobody is near */ temp?: boolean; k: Kind; m: THREE.Mesh; p: THREE.Vector3; v: THREE.Vector3; w: THREE.Vector3; home: THREE.Vector3; r: number; awake: boolean; rest: number; hit: number }
const HARD = new Set<number>([ID.plaza, ID.tiles, ID.klinker, ID.concrete, ID.asphalt, ID.cycle, ID.cycletile, ID.parking, ID.none, ID.building]);
const SOFT = new Set<number>([ID.sand, ID.dirt, ID.heath]);
const UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0);

/** a leather football: twelve black pentagons and twenty white hexagons, seams pressed in */
function ballGeo(r: number) {
  const g = new Geo(), b = g.arch; const f = (1 + Math.sqrt(5)) / 2; const I: THREE.Vector3[] = []; for (const a of [-1, 1]) for (const c of [-f, f]) I.push(new THREE.Vector3(0, a, c), new THREE.Vector3(a, c, 0), new THREE.Vector3(c, 0, a)); const near = (i: number) => I.map((_, j) => j).filter((j) => j !== i && I[i].distanceTo(I[j]) < 2.1);
  const face = (vs: THREE.Vector3[], dark: boolean) => {
    const c = vs.reduce((a, v) => a.add(v), new THREE.Vector3()).multiplyScalar(1 / vs.length); const t = vs[0].clone().sub(c).normalize(), n = c.clone().normalize(), s = n.clone().cross(t); vs = [...vs].sort((A, B) => Math.atan2(A.clone().sub(c).dot(s), A.clone().sub(c).dot(t)) - Math.atan2(B.clone().sub(c).dot(s), B.clone().sub(c).dot(t))); const N = 5, col = dark ? 34 : 236;
    vs.forEach((A, i) => { const B = vs[(i + 1) % vs.length]; const id: number[][] = []; for (let u = 0; u <= N; u++) { id.push([]); for (let v = 0; v <= N - u; v++) { const e = 1 - (u + v) / N; const d = c.clone().multiplyScalar(e).addScaledVector(A, u / N).addScaledVector(B, v / N).normalize(); const k = sat(e * N); b.p.push(...d.clone().multiplyScalar(r * (0.972 + 0.028 * Math.sqrt(k))).toArray()); b.n.push(...d.toArray()); b.uv.push((d.x + d.y * 0.4) * r * 7, (d.z + d.y * 0.3) * r * 7); b.c.push(col, col, dark ? col : col - 6, Math.round(120 + 135 * k)); b.m.push(T.leather, 0, 0, 0); id[u].push(b.p.length / 3 - 1); } } for (let u = 0; u < N; u++) for (let v = 0; v < N - u; v++) { b.i.push(id[u][v], id[u + 1][v], id[u][v + 1]); if (v < N - u - 1) b.i.push(id[u + 1][v], id[u + 1][v + 1], id[u][v + 1]); } });
  };
  I.forEach((p, i) => face(near(i).map((j) => p.clone().lerp(I[j], 1 / 3)), true));
  for (let a = 0; a < 12; a++) for (const c of near(a)) if (c > a) for (const d of near(a)) if (d > c && near(c).includes(d)) { const q = [a, c, d]; face(q.flatMap((i) => q.filter((j) => j !== i).map((j) => I[i].clone().lerp(I[j], 1 / 3))), false); }
  return Geo.mk(b);
}
/** a drinks can or a paper cup lying on its side; the long axis is x */
function tinGeo(k: Kind, tint: number) {
  const g = new Geo(); g.solid = false; g.shadow = false; g.with(0, 0, 0, 0, () => { if (k === 'can') { g.use('metal', 0xd8dcde); g.lathe([[0, -0.056], [0.024, -0.057], [0.026, -0.054], [0.028, -0.057], [0.033, -0.050]], 20); g.use('plaster', tint); g.lathe([[0.033, -0.050], [0.033, 0.046]], 20); g.use('metal', 0xd8dcde); g.lathe([[0.033, 0.046], [0.027, 0.056], [0.025, 0.0575], [0.024, 0.053], [0, 0.053]], 20); g.strut([0, 0.0545, 0], [0.013, 0.0545, 0], 0.004, 6); } else { g.use('plaster', 0xf2efe6); g.lathe([[0, -0.048], [0.027, -0.048], [0.028, -0.052], [0.030, -0.045], [0.0385, 0.044]], 20); g.use('plaster', 0x4a3a30); g.lathe([[0.0385, 0.044], [0.0415, 0.045], [0.0415, 0.051], [0.034, 0.053], [0.033, 0.058], [0, 0.058]], 20); } }, 0, Math.PI / 2); return Geo.mk(g.arch);
}

/** Things that answer when you touch them: footballs and litter you can kick, wet and sandy footprints, spray from puddles. Nothing here ever stops the player. */
export class Touch {
  group = new THREE.Group(); private things: Thing[] = []; private soak = 0; private prints: THREE.InstancedMesh; private info: THREE.InstancedBufferAttribute; private at = 0; private side = 1; private wrapped: unknown = null; private spray = 0; private drip = 0; private ready = false;
  private q = new THREE.Quaternion(); private a = new THREE.Vector3(); private b = new THREE.Vector3(); private m4 = new THREE.Matrix4();
  constructor(private g: Game) {
    const N = 72, geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); this.info = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); this.info.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iI', this.info);
    const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uTime: G.uTime }, vertexShader: 'in vec3 iI; out vec2 u; flat out vec3 k; void main(){ u=position.xz; k=iI; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: `precision highp float; in vec2 u; flat in vec3 k; layout(location=0) out vec4 o; uniform float uTime; float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
      void main(){ float t=(uTime-k.x)/k.y; if(t<0.||t>1.) discard; vec2 p=u; float ball=length((p-vec2(.04,-.42))/vec2(.86,.56)),heel=length((p-vec2(-.04,.62))/vec2(.62,.36)); float arch=length((p-vec2(.1,.12))/vec2(.46,.5)); float d=min(min(ball,heel),arch); float a=smoothstep(1.,.86,d); float n=h(floor(p*vec2(16.,40.))); a*=.72+.28*n; a*=.75+.25*smoothstep(-.2,.2,sin(p.y*46.)); a*=k.z*(1.-t)*(1.-t*.3); if(a<.004) discard; o=vec4(0.,0.,0.,a); }` });
    this.prints = new THREE.InstancedMesh(geo, mat, N); this.prints.frustumCulled = false; this.prints.layers.set(L_TRANS); this.prints.renderOrder = -5; for (let i = 0; i < N; i++) { this.info.setXYZ(i, -1e6, 1, 0); this.prints.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); } this.group.add(this.prints); this.group.name = 'touch';
  }
  /** once the ground is known: footballs where people play, litter where people wait */
  private place() {
    const g = this.g; this.ready = true; const at = (id: string) => PLACES.find((p) => p.id === id); const geo: Record<string, THREE.BufferGeometry> = { ball: ballGeo(SPEC.ball[0]), can0: tinGeo('can', 0xb3261e), can1: tinGeo('can', 0x1f6b3a), cup: tinGeo('cup', 0) };
    const put = (k: Kind, id: string, dx: number, dz: number, v = '') => { const p = at(id); if (!p) return; const [x, z] = openSpot(g, p.x + dx, p.z + dz, 40); const r = SPEC[k][0]; const m = new THREE.Mesh(geo[k + v], archMat()); m.castShadow = true; (m as any).maxCascade = 0; const h = new THREE.Vector3(x, g.hf.at(x, z) + r, z); m.position.copy(h); m.quaternion.setFromAxisAngle(UP, x * 1.7 + z); m.visible = false; this.group.add(m); g.pipe.shadows.add(m); this.things.push({ k, m, p: h.clone(), v: new THREE.Vector3(), w: new THREE.Vector3(), home: h, r, awake: false, rest: 0, hit: 0, mine: -99 }); };
    put('ball', 'plein', 16, 12); put('ball', 'tue', -14, 20); put('ball', 'mirror', 12, -14); put('ball', 'stadion', 40, 46); put('ball', 'evoluon', 34, 40); put('can', 'plein', -9, 18, '0'); put('can', 'station', 12, 16, '1'); put('can', 'klok', 14, 16, '0'); put('cup', 'plein', 22, -6); put('cup', 'station', -10, 18); put('cup', 'dame', 10, 14); put('cup', 'church', 14, 16);
  }
  /** one more football */
  ball(x: number, z: number): Thing { if (!this.ready) this.place(); const g = this.g, r = SPEC.ball[0], src = this.things.find((t) => t.k === 'ball')!, m = new THREE.Mesh(src.m.geometry, archMat()); m.castShadow = true; (m as any).maxCascade = 0; const h = new THREE.Vector3(x, g.hf.at(x, z) + r, z); m.position.copy(h); this.group.add(m); g.pipe.shadows.add(m); const t: Thing = { k: 'ball', m, p: h.clone(), v: new THREE.Vector3(), w: new THREE.Vector3(), home: h, r, awake: false, rest: 0, hit: 0, mine: -99 }; this.things.push(t); return t; }
  /** put it down; `keep`: it only rolls along at somebody's feet */
  lay(t: Thing, x: number, z: number, keep = false) { const y = this.g.hf.at(x, z) + t.r; if (keep) { const dx = x - t.p.x, dz = z - t.p.z, k = 0.25; t.p.set(t.p.x + dx * k, Math.max(y, t.p.y + (y - t.p.y) * 0.3), t.p.z + dz * k); if (Math.hypot(dx, dz) > 0.02) t.m.rotateOnWorldAxis(this.a.set(dz, 0, -dx).normalize(), (Math.hypot(dx, dz) * k) / t.r); } else t.p.set(x, y, z); t.v.set(0, 0, 0); t.awake = false; t.m.position.copy(t.p); }
  strike(t: Thing, x: number, y: number, z: number) { t.v.set(x, y, z); t.awake = true; t.rest = 0; t.hit = 0.16; }
  /** the ball at your feet, if you could take a shot */
  private foot0: Thing | null = null; get shot() { const g = this.g, P = g.player, h = g.hpos; this.foot0 = null; if (P.biking || P.driving || !P.grounded || g.rooms.inside) return null; for (const t of this.things) if (t.k === 'ball' && Math.abs(t.p.y - h.y) < 0.8 && Math.hypot(t.p.x - h.x, t.p.z - h.z) < 1.35) this.foot0 = t; return this.foot0 ? tx('Şut çek', 'Shoot') : null; }
  shoot() { const t = this.foot0, g = this.g; if (!t) return; const d = g.cam.getWorldDirection(this.a), l = Math.hypot(d.x, d.z) || 1, sp = g.player.speed(), v = 11 + sp * 0.75; this.strike(t, (d.x / l) * v, 3.2 + clamp(d.y + 0.25, 0, 0.6) * 9, (d.z / l) * v); t.mine = g.clock; t.from = t.p.clone(); g.player.yaw = Math.atan2(d.x, d.z); g.snd?.at('ball', t.p.x, t.p.y, t.p.z, 1); }
  private stamp(k: number, life: number) {
    const P = this.g.player, h = this.g.hpos, s = (this.side = -this.side), i = this.at; this.at = (i + 1) % this.info.count; const n = this.g.hf.normal(h.x, h.z), r = 0.11 * s; const x = h.x + Math.cos(P.yaw) * r + Math.sin(P.yaw) * 0.1, z = h.z - Math.sin(P.yaw) * r + Math.cos(P.yaw) * 0.1; const y = this.g.hf.at(x, z); if (Math.abs(y - h.y) > 0.25) return;
    this.q.setFromUnitVectors(UP, n).multiply(new THREE.Quaternion().setFromAxisAngle(UP, P.yaw + Math.PI + s * 0.12)); this.m4.compose(this.a.set(x, y + 0.022, z), this.q, this.b.set(0.056 * s, 1, 0.15)); this.prints.setMatrixAt(i, this.m4); this.prints.instanceMatrix.needsUpdate = true; this.info.setXYZ(i, G.uTime.value, life, k); this.info.needsUpdate = true;
  }
  private nextRipple=0;
  private foot(side:number) {
    const g = this.g, P = g.player, h = g.hpos; if (g.rooms.inside || !P.grounded || P.biking) return; const y = g.hf.at(h.x, h.z); if (P.mover || h.y - y > 0.3) return; const id = g.hf.id(h.x, h.z), sp = P.speed(), rain = G.uWet.value;
    if (this.soak > 0.03 && HARD.has(id) && rain < 0.5) this.stamp(0.66 * sat(this.soak * 1.6), 16 + 10 * this.soak); else if (SOFT.has(id)) this.stamp(0.42, 70);
    if (rain>.08&&HARD.has(id)&&!P.driving){
      const x=h.x+Math.cos(P.yaw)*side*.118+Math.sin(P.yaw)*.16;
      const z=h.z-Math.sin(P.yaw)*side*.118+Math.cos(P.yaw)*.16;
      this.stamp(.46,5.5);
      if(G.uPuddle.value>.025){
        G.uStrides.value[this.nextRipple++%6].set(x,z,G.uTime.value,Math.min(1,.48+sp*.085));
        this.splash(x,g.hf.at(x,z),z,4+Math.round(sp*1.6),.54+sp*.196,P.vel.x*.09,P.vel.z*.09);
      }
    }
    if ((id === ID.forest || id === ID.shrub) && sp > 2.5) for (let i = 0; i < 2; i++) g.fx.add({ x: h.x + (Math.random() - 0.5) * 0.4, y: y + 0.06, z: h.z + (Math.random() - 0.5) * 0.4, vx: P.vel.x * 0.25 + (Math.random() - 0.5), vy: 0.7 + Math.random() * 0.7, vz: P.vel.z * 0.25 + (Math.random() - 0.5), life: 1.3, s0: 0.035, s1: 0.03, col: Math.random() < 0.5 ? 0x7a5a2c : 0x8d7a3a, i: 0.8, kind: K.leaf, grav: 2.2, drag: 2.4 });
  }
  /** a few drops thrown up from a wet surface */
  private splash(x: number, y: number, z: number, n: number, v: number, dx = 0, dz = 0) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283; this.g.fx.add({ x: x + Math.cos(a) * 0.07, y: y + 0.03, z: z + Math.sin(a) * 0.07, vx: Math.cos(a) * v * 0.6 + dx, vy: v * (0.6 + Math.random() * 0.7), vz: Math.sin(a) * v * 0.6 + dz, life: 0.32 + Math.random() * 0.2, s0: 0.011, s1: 0.006, col: 0xaebfd0, i: 0.55 * (1 - G.uNight.value * 0.8), kind: K.streak, grav: 9.8, drag: 0.3 }); } }
  update(dt: number) {
    const g = this.g, P = g.player, h = g.hpos; if (!this.ready) { if (!g.quest?.list.length) return; this.place(); } this.group.visible = !g.rooms.inside; if (g.rooms.inside) return;
    if (g.hero.footCb !== this.wrapped) { const old = g.hero.footCb; this.wrapped = g.hero.footCb = (...a: unknown[]) => { (old as ((...a: unknown[]) => void) | undefined)?.(...a); this.foot(Number(a[0])||1); }; }
    const wy = g.hf.water(h.x, h.z), inWater = P.swim || (P.grounded && wy > h.y + 0.06 && !P.mover); this.soak = inWater ? 1 : Math.max(0, this.soak - dt / 15);
    if (this.soak > 0.25 && !inWater && (this.drip += dt * 9 * this.soak) > 1) { this.drip = 0; g.fx.add({ x: h.x + (Math.random() - 0.5) * 0.4, y: h.y + 0.5 + Math.random() * 0.5, z: h.z + (Math.random() - 0.5) * 0.3, vy: -0.4, life: 0.36, s0: 0.010, s1: 0.008, col: 0xaebfd0, i: 0.5 * (1 - G.uNight.value * 0.8), kind: K.streak, grav: 9.8 }); }
    if (P.biking && P.grounded && G.uWet.value > 0.35 && G.uPuddle.value > 0.15) { const sp = P.speed(); if (sp > 3 && HARD.has(g.hf.id(h.x, h.z)) && (this.spray += dt * sp * 3.2) > 1) { const n = Math.floor(this.spray); this.spray -= n; const s = Math.sin(P.yaw), c = Math.cos(P.yaw); this.splash(h.x - s * 0.62, h.y + 0.05, h.z - c * 0.62, Math.min(4, n), 0.5 + sp * 0.12, -s * sp * 0.22 + P.vel.x * 0.35, -c * sp * 0.22 + P.vel.z * 0.35); } }
    if (this.things.some((t) => t.temp)) this.things = this.things.filter((t) => { if (!t.temp || t.p.distanceTo(g.cam.position) < 90) return true; this.group.remove(t.m); g.pipe.shadows.remove(t.m); return false; });
    for (const t of this.things) { const d = t.p.distanceTo(g.cam.position); t.m.visible = d < SPEC[t.k][3]; if (d > 130) { if (t.p.distanceToSquared(t.home) > 1 && t.home.distanceTo(g.cam.position) > 110) { t.p.copy(t.home); t.v.set(0, 0, 0); t.awake = false; t.m.position.copy(t.p); } continue; } if (d < 40 && !g.fly) this.kick(t, h, P); if (t.awake) { const n = Math.min(3, Math.ceil(dt * 90)); for (let i = 0; i < n; i++) this.move(t, dt / n); t.m.position.copy(t.p); t.hit = Math.max(0, t.hit - dt); } }
  }
  private kick(t: Thing, h: THREE.Vector3, P: Game['player']) {
    const reach = (P.biking ? 0.34 : 0.27) + t.r; let dx = t.p.x - h.x, dz = t.p.z - h.z; if (P.biking) { const s = Math.sin(P.yaw), c = Math.cos(P.yaw), along = clamp(dx * s + dz * c, -0.9, 0.95); dx -= s * along; dz -= c * along; } const d = Math.hypot(dx, dz); if (d > reach || t.p.y < h.y - 0.15 || t.p.y > h.y + (P.biking ? 0.8 : 1.5)) return;
    const sp = Math.hypot(P.vel.x, P.vel.z), nx = d > 0.01 ? dx / d : Math.sin(P.yaw), nz = d > 0.01 ? dz / d : Math.cos(P.yaw); t.p.x += nx * (reach - d); t.p.z += nz * (reach - d); const into = P.vel.x * nx + P.vel.z * nz - (t.v.x * nx + t.v.z * nz); if (into < 0.15) return; const k = SPEC[t.k][4];
    const run = sat((sp - 3) / 5); t.v.x = P.vel.x * k * 0.75 + nx * into * k * 0.55; t.v.z = P.vel.z * k * 0.75 + nz * into * k * 0.55; t.v.y = Math.max(t.v.y, sp * (t.k === 'ball' ? 0.1 + 0.34 * run : 0.22)); t.awake = true; t.rest = 0; t.mine = this.g.clock; t.from = t.p.clone(); if (t.k !== 'ball') t.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(sp * 6); if (t.hit <= 0) { t.hit = 0.16; this.g.snd?.at(t.k, t.p.x, t.p.y, t.p.z, clamp(into / 7, 0.12, 1)); }
  }
  private move(t: Thing, dt: number) {
    const g = this.g, [r, bounce, roll] = SPEC[t.k], v = t.v, p = t.p; v.y -= 9.81 * dt; const air = t.k === 'ball' ? 0.02 : 0.06; const sp0 = v.length(); v.multiplyScalar(Math.max(0, 1 - air * sp0 * dt)); const wy = g.hf.water(p.x, p.z), dip = wy - (p.y - r);
    if (dip > 0 && dip < 3) { const k = sat(dip / (2 * r)); v.y += (t.k === 'ball' ? 26 : 13) * k * dt; v.multiplyScalar(Math.exp(-2.4 * k * dt)); v.x += G.uWind.value.x * 0.05 * dt; v.z += G.uWind.value.z * 0.05 * dt; }
    let step = v.length() * dt; if (step > 1e-5) { const dir = this.a.copy(v).normalize(); const o = p.clone(); const hit = g.ph.raycast(o, dir, step + r); if (hit && hit.dist < step + r) { const n = hit.normal, vn = v.dot(n); step = Math.max(0, hit.dist - r); p.addScaledVector(dir, step); if (vn < 0) { v.addScaledVector(n, -vn * (1 + (vn < -0.7 ? bounce : 0))); v.addScaledVector(this.b.copy(v).addScaledVector(n, -v.dot(n)), -0.12); if (vn < -0.9 && t.hit <= 0) { t.hit = 0.1; g.snd?.at(t.k, p.x, p.y, p.z, clamp(-vn / 7, 0.08, 1)); } } } else p.addScaledVector(dir, step); }
    const o = this.b.copy(p); o.y += 0.3; const fl = g.ph.raycast(o, DOWN, 0.3 + r + 0.015); let on = false; if (fl) { const y = o.y - fl.dist + r; if (p.y <= y + 0.012) { on = true; p.y = Math.max(p.y, y); if (v.y < 0) v.y = v.y < -0.7 ? -v.y * bounce : 0; const n = fl.normal; v.x += n.x * 7 * dt; v.z += n.z * 7 * dt; const id = g.hf.id(p.x, p.z), soft = !HARD.has(id); const s = Math.hypot(v.x, v.z), f = roll * (soft ? 3.6 : 1) * dt; if (s > 0) { const q = Math.max(0, s - f) / s; v.x *= q; v.z *= q; } } }
    const s = Math.hypot(v.x, v.z); if (on || t.k === 'ball') { if (s > 0.01) { this.q.setFromAxisAngle(this.a.set(v.z / s, 0, -v.x / s), (s / r) * dt * (on ? 1 : 0.6)); t.m.quaternion.premultiply(this.q); } if (on && t.k !== 'ball') { const x = this.a.set(1, 0, 0).applyQuaternion(t.m.quaternion); const flat = this.b.set(x.x, 0, x.z); if (s > 0.2) { const l = new THREE.Vector3(v.z / s, 0, -v.x / s); if (l.dot(flat) < 0) l.negate(); flat.lerp(l, sat(dt * 5)); } if (flat.lengthSq() > 1e-4) { this.q.setFromUnitVectors(x, flat.normalize()); const id = new THREE.Quaternion().slerp(this.q, sat(dt * 14)); t.m.quaternion.premultiply(id); } } } else { const w = t.w.length(); if (w > 0.1) { this.q.setFromAxisAngle(this.a.copy(t.w).multiplyScalar(1 / w), w * dt); t.m.quaternion.premultiply(this.q); } } t.m.quaternion.normalize();
    t.rest = on && s < 0.06 && Math.abs(v.y) < 0.2 ? t.rest + dt : 0; if (t.rest > 0.5) { t.awake = false; v.set(0, 0, 0); } if (p.y < -60) { p.copy(t.home); v.set(0, 0, 0); t.awake = false; }
  }
}
