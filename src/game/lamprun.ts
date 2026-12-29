import * as THREE from 'three';
import type { Game } from './game';
import { K } from './fx';
import { L_TRANS } from '../render/globals';
import { clamp, damp } from '../core/noise';

const C = 32, FAR = 38, NEAR = 5;
/**
 * The rope of light reaches any street lamp of the city: it hauls you to the lamp and throws you on, towards the next one.
 * Away from the climbing courses only, so no puzzle can be skipped with it.
 */
export class LampRun {
  /** lamps ever, in this session */ total = 0; /** lamps in one go */ n = 0; best = 0; /** metres of this run */ dist = 0; target: { p: THREE.Vector3; i: number } | null = null; on: { throw?: (n: number) => void; end?: (n: number, m: number, best: boolean) => void } = {};
  private cell = new Map<number, number[]>(); private P!: Float32Array; private t = 0; private last = -1; private lastT = 0; private mark: THREE.Mesh; private k = 0; private rest = 0; private from = new THREE.Vector3(); private flash = 0; private at = new THREE.Vector3();
  constructor(private g: Game) {
    this.P = (g.lampMap.glow.geometry.attributes.aP as THREE.InstancedBufferAttribute).array as Float32Array; for (let i = 0; i < this.P.length / 4; i++) { const q = this.key(this.P[i * 4], this.P[i * 4 + 2]); const a = this.cell.get(q); if (a) a.push(i); else this.cell.set(q, [i]); }
    g.player.lamp = () => this.throw(); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { k: { value: 0 }, u: { value: 0 } }, vertexShader: 'uniform float k; varying vec2 q; void main(){ q=position.xy; vec4 c=viewMatrix*vec4(modelMatrix[3].xyz,1.); float s=-c.z*.030*(1.55-.55*k); gl_Position=projectionMatrix*(c+vec4(position.xy*s,0.,0.)); }', fragmentShader: 'uniform float k,u; varying vec2 q; void main(){ float r=length(q),a=atan(q.y,q.x),w=fwidth(r)*1.2; float ring=smoothstep(.10+w,.10,abs(r-.80)); ring*=smoothstep(-.25,.05,sin(a*4.+u*1.4)); float dot=smoothstep(.17+w,.17,r); float d=smoothstep(.17+w,.17,abs(r-.80))*.45*smoothstep(-.35,.05,sin(a*4.+u*1.4)); float al=max(ring,dot)*k; vec3 c=vec3(1.,.74,.36)*3.2; gl_FragColor=vec4(c*al,max(al,d*k)); }' });
    this.mark = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); this.mark.frustumCulled = false; this.mark.layers.set(L_TRANS); this.mark.renderOrder = 30; this.mark.visible = false; g.scene.add(this.mark);
  }
  private key(x: number, z: number) { return Math.floor(x / C) * 4096 + Math.floor(z / C); }
  private get free() { const g = this.g, P = g.player; return !g.rooms.inside && !P.biking && !P.driving && !P.swim && !P.climb && !P.frozen && !P.moves.course && !P.moves.hang && !P.moves.rope && !g.quest.talking && !g.quest.focus; }
  /** the lamp you look at: in front, in reach, nothing in between */
  pick(): { p: THREE.Vector3; i: number } | null {
    if (!this.free) return null; const g = this.g, o = g.player.pos.clone(); o.y += 1.3; const f = new THREE.Vector3(); g.cam.getWorldDirection(f); const cand: [number, number][] = []; const a = Math.floor(o.x / C), b = Math.floor(o.z / C), P = this.P, d = new THREE.Vector3(), fh = Math.hypot(f.x, f.z) || 1;
    for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) for (const i of this.cell.get((a + u) * 4096 + b + v) ?? []) { if (i === this.last && this.t - this.lastT < 2.5) continue; d.set(P[i * 4] - o.x, P[i * 4 + 1] - o.y, P[i * 4 + 2] - o.z); const L = d.length(), h = Math.hypot(d.x, d.z); if (L > FAR || h < NEAR || d.y < -5) continue; const c = (d.x * f.x + d.z * f.z) / (h * fh); if (c < 0.8) continue; cand.push([(1 - c) * 60 + Math.abs(L - 22) * 0.35 + Math.max(0, -d.y) * 0.8, i]); }
    cand.sort((x, y) => x[0] - y[0]); for (const [, i] of cand.slice(0, 4)) { const p = new THREE.Vector3(P[i * 4], P[i * 4 + 1], P[i * 4 + 2]); d.copy(p).sub(o); const L = d.length(); d.divideScalar(L); if (!g.ph.raycast(o, d, L - 1.2, { movers: false })) return { p, i }; } return null;
  }
  /** true: the rope was thrown at a lamp */
  throw() {
    if (!this.free || this.g.player.moves.zip) return false; const T = this.pick(); if (!T) return false; const M = this.g.player.moves, P = this.g.player; if (!this.n) { this.dist = 0; this.from.copy(P.pos); } else { this.dist += Math.hypot(P.pos.x - this.from.x, P.pos.z - this.from.z); this.from.copy(P.pos); }
    const dx = T.p.x - P.pos.x, dz = T.p.z - P.pos.z, L = Math.hypot(dx, dz) || 1; /* past the post on the side you come from, never through it */ M.fling(new THREE.Vector3(T.p.x + (dz / L) * 0.75, T.p.y - 0.9, T.p.z - (dx / L) * 0.75), T.p); this.last = T.i; this.lastT = this.t; this.n++; this.total++; this.rest = 0; this.flash = 1; this.on.throw?.(this.n); const g = this.g; g.fx.burst(T.p.x, T.p.y - 0.1, T.p.z, 14, 0xffc070, 3.2); return true;
  }
  private stop() { const P = this.g.player; if (!this.n) return; const n = this.n, m = Math.round(this.dist + Math.hypot(P.pos.x - this.from.x, P.pos.z - this.from.z)); this.n = 0; if (n >= 3) { const b = n > this.best; if (b) this.best = n; this.on.end?.(n, m, b); } }
  update(dt: number) {
    this.t += dt; const P = this.g.player, M = P.moves; if ((this.k -= dt) < 0) { this.k = 0.09; const show = !P.grounded || P.speed() > 7.4 || this.n > 0; this.target = show && !M.zip ? this.pick() : null; }
    if (P.grounded || P.swim || P.driving || P.biking) { this.rest += dt; if (this.rest > 0.45) this.stop(); } else this.rest = 0;
    const u = (this.mark.material as THREE.ShaderMaterial).uniforms, T = this.target; u.u.value = this.t; if (T) { if (!this.mark.position.equals(T.p)) { this.mark.position.copy(T.p); u.k.value = 0; } this.mark.updateMatrixWorld(); } u.k.value = damp(u.k.value, T ? 1 : 0, 12, dt); this.mark.visible = u.k.value > 0.02;
    if (this.flash > 0 && this.last >= 0) { this.flash -= dt * 1.4; const i = this.last * 4; this.g.fx.glows.set('lamprun', this.at.set(this.P[i], this.P[i + 1], this.P[i + 2]), 0xffc070, 5 * clamp(this.flash, 0, 1), 13); if (this.flash <= 0) this.g.fx.glows.off('lamprun'); if (Math.random() < 0.5) this.g.fx.add({ x: this.P[i], y: this.P[i + 1] - 0.1, z: this.P[i + 2], vy: -0.6, life: 0.7, s0: 0.05, s1: 0.01, col: 0xffc070, i: 6, kind: K.glow, grav: 3 }); }
  }
}
