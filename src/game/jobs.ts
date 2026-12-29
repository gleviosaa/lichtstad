import * as THREE from 'three';
import type { Game } from './game';
import { PARCEL } from '../world/cars';
import { CAR } from '../world/roads';
import { K } from './fx';
import { EASE } from './ease';
import { L_TRANS } from '../render/globals';
import { damp } from '../core/noise';
import { FOLK } from './people';
import { tx } from '../ui/text';

export type Job = 'post' | 'taxi';
export interface Tally { /** finished rounds */ n: number; /** best score */ best: number }
type Pair = [string, string];
/** what passengers tell on the way; all of it is true of the real city */
const TALES: Pair[] = [
  ['Lichtstad derler buraya: önce kibrit yapılırdı, sonra ampul.', 'They call it the City of Light: first it made matches, then light bulbs.'],
  ['Philips 1891’de Emmasingel’de küçük bir fabrikada başladı.', 'Philips started in 1891, in a small factory on the Emmasingel.'],
  ['Evoluon 1966’da Philips’in şehre armağanıydı.', 'The Evoluon was a present from Philips to the city, in 1966.'],
  ['Strijp-S’e eskiden “yasak şehir” denirdi. Yalnızca Philips çalışanları girebilirdi.', 'Strijp-S used to be called the forbidden city. Only Philips people could get in.'],
  ['PSV, Philips işçilerinin spor kulübü olarak 1913’te kuruldu.', 'PSV began in 1913 as the sports club of the Philips workers.'],
  ['Van Gogh, Patates Yiyenler’i Nuenen’de yaptı. 1885’te.', 'Van Gogh painted The Potato Eaters in Nuenen. In 1885.'],
  ['Hovenring’i yetmiş metrelik tek bir direk taşıyor.', 'One single mast, seventy metres high, holds up the Hovenring.'],
  ['Her kasım GLOW başlar, bütün şehir ışıkla dolar.', 'Every November GLOW begins, and the whole city fills with light.'],
  ['De Witte Dame’de radyo lambası yapılırdı. Şimdi içinde kütüphane var.', 'They made radio valves in the Witte Dame. Now it holds the library.'],
  ['Bowling pinlerini Claes Oldenburg ile Coosje van Bruggen yaptı.', 'The bowling pins are by Claes Oldenburg and Coosje van Bruggen.'],
  ['Dommel şehrin tam ortasından akar. Yazın kanoyla geçilir.', 'The Dommel runs right through the city. In summer you can canoe it.'],
];
const OUCH: Pair[] = [['Yavaş! Daha varmadan öleceğiz.', 'Easy! I would like to get there alive.'], ['Hop hop hop!', 'Ho ho ho!'], ['Benim annem daha iyi sürer.', 'My mother drives better than this.']];
const THANKS: Pair[] = [['Teşekkürler, kolay gelsin!', 'Thanks, have a good one!'], ['Tam zamanında. Üstü kalsın.', 'Right on time. Keep the change.'], ['Burada ineyim, sağ olun.', 'This is me. Thank you.']];

/** Work for anyone with a car: the post round in the parcel van, passengers in every other one. X starts and stops it. */
export class Jobs {
  kind: Job | null = null; /** one line for the screen */ line = ''; tally: Record<Job, Tally> = { post: { n: 0, best: 0 }, taxi: { n: 0, best: 0 } };
  on: { say?: (s: Pair) => void; end?: (k: Job, a: string, b: string, best: boolean) => void; got?: () => void; ring?: () => void; store?: () => void } = {};
  private stage: 'go' | 'board' | 'ride' | 'alight' | 'drop' = 'go'; private goal = new THREE.Vector3(); private side = new THREE.Vector3(); private k = 0; private left = 0; private leg = 0; private ok = 0; private care = 1; private sum = 0; private t = 0; private out = 0; private tale = 0; private ouch = 0; private told = Math.floor(Math.random() * TALES.length); private guest: ReturnType<Game['people']['guest']> | null = null; private gone: { q: ReturnType<Game['people']['guest']>; p: THREE.Vector3; h: number; t: number }[] = []; private ringT = 0; private fly: { a: THREE.Vector3; b: THREE.Vector3; t: number } | null = null; private beam: THREE.Mesh; private bk = 0; private been: THREE.Vector3[] = [];
  readonly N = { post: 5, taxi: 3 };
  constructor(private g: Game) {
    const bg = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true).translate(0, 0.5, 0); this.beam = new THREE.Mesh(bg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 u; varying float f; void main(){ u=uv; vec4 p=modelViewMatrix*vec4(position,1.); vec3 n=normalize(normalMatrix*normal); f=abs(dot(n,normalize(-p.xyz))); gl_Position=projectionMatrix*p; }', fragmentShader: 'varying vec2 u; varying float f; uniform float k; void main(){ float a=(pow(1.-u.y,2.2)*.55+smoothstep(.06,.0,u.y)*.8)*(.35+.65*f)*k; gl_FragColor=vec4(vec3(1.,.66,.28)*a,0.); }' })); this.beam.layers.set(L_TRANS); this.beam.frustumCulled = false; this.beam.visible = false; this.beam.scale.set(3.2, 9, 3.2); g.scene.add(this.beam);
  }
  /** what X does now */
  get offer(): Pair | null { const D = this.g.drive; if (!D.driving) return null; return this.kind ? ['İşi bırak', 'Stop the job'] : D.rig!.car.kind === PARCEL ? ['Paket dağıt', 'Deliver parcels'] : ['Yolcu al', 'Pick up passengers']; }
  toggle() { if (this.kind) { this.end(); return; } const D = this.g.drive; if (!D.driving) return; this.kind = D.rig!.car.kind === PARCEL ? 'post' : 'taxi'; this.k = 0; this.ok = 0; this.care = 1; this.sum = 0; this.t = 0; this.out = 0; this.been = []; if (!this.next()) { this.kind = null; this.on.say?.(['Yakında adres yok.', 'There is no address near here.']); return; } this.on.ring?.(); }
  /** a stop beside a quiet street, a fair distance away, that can really be reached */
  private spot(lo: number, hi: number) {
    const g = this.g, P = g.drive.pos, E = g.traffic.roads.near(P.x, P.z, hi, (e) => e.k === CAR && !e.br && e.L > 34 && e.sp < 15 && e.wid > 2.6).filter((e) => Math.hypot(e.mx - P.x, e.mz - P.z) > lo && !this.been.some((q) => Math.hypot(q.x - e.mx, q.z - e.mz) < 160)); for (let i = 0; i < 24 && E.length; i++) {
      const e = E.splice(Math.floor(Math.random() * E.length), 1)[0], k = Math.max(1, e.D.findIndex((d) => d >= e.L / 2)), x0 = e.P[k * 2 - 2], z0 = e.P[k * 2 - 1], dx = e.P[k * 2] - x0, dz = e.P[k * 2 + 1] - z0, l = Math.hypot(dx, dz) || 1, x = x0 + dx / 2, z = z0 + dz / 2; const L = g.route.find(P.x, P.z, x, z, 'car'); if (L.length < 6 || g.route.gap > 12) continue; let len = 0; for (let j = 2; j < L.length; j += 2) len += Math.hypot(L[j] - L[j - 2], L[j + 1] - L[j - 1]); if (len > hi * 2.4) continue;
      for (const s of [1, -1]) { const n = new THREE.Vector3((-dz / l) * s, 0, (dx / l) * s), w = e.wid / 2 + 1.5, p = new THREE.Vector3(x + n.x * w, 0, z + n.z * w); p.y = g.hf.ground(p.x, p.z, 99); if (Math.abs(p.y - g.hf.ground(x, z, 99)) > 0.5 || g.hf.water(p.x, p.z) > p.y) continue; return { p: new THREE.Vector3(x, g.hf.ground(x, z, 99), z), n, side: p, len }; } } return null;
  }
  private next() { const s = this.spot(this.kind === 'post' ? 240 : this.stage === 'ride' ? 480 : 160, this.kind === 'post' ? 620 : this.stage === 'ride' ? 1050 : 420); if (!s) return false; this.goal.copy(s.p); this.side.copy(s.side); this.been.push(s.p.clone()); this.leg = s.len; this.left = (s.len / (EASE.level === 'easy' ? 6.8 : EASE.level === 'normal' ? 8.4 : 10.4) + 14); this.g.route.job = { x: s.p.x, z: s.p.z }; if (this.kind === 'taxi' && this.stage !== 'ride') { const id = FOLK[1 + Math.floor(Math.random() * (FOLK.length - 1))]; this.guest = this.g.people.guest(id, 'wave', 'tourist'); this.stand(this.guest, this.side, Math.atan2(s.p.x - s.side.x, s.p.z - s.side.z)); this.care = 1; } return true; }
  private stand(q: { m: THREE.Matrix4 }, p: THREE.Vector3, h: number) { q.m.makeRotationY(h).setPosition(p); }
  /** the car hit something */
  bump(k: number) { if (!this.kind) return; this.care = Math.max(0, this.care - 0.06 - k * 0.22); if (this.stage === 'ride' && this.ouch <= 0) { this.ouch = 5; this.on.say?.(OUCH[Math.floor(Math.random() * OUCH.length)]); } }
  end(done = false) {
    const k = this.kind; if (!k) return; const T = this.tally[k]; if (this.guest) { this.drop(this.guest); this.guest = null; } this.kind = null; this.stage = 'go'; this.g.route.job = null; this.line = ''; if (!done && !this.k) return; const score = k === 'post' ? Math.round((this.ok * 100 + this.k * 40) * (0.5 + 0.5 * this.care)) : Math.round(this.sum * 100) / 100, best = score > T.best; if (done) T.n++; if (best) T.best = score; this.on.store?.();
    if (k === 'post') this.on.end?.(k, tx(`${this.k} paket · ${this.ok} tanesi zamanında`, `${this.k} parcels · ${this.ok} on time`), tx(`${score} puan${best ? ' · en iyisi' : ` · en iyi ${T.best}`}`, `${score} points${best ? ' · your best' : ` · best ${T.best}`}`), best); else this.on.end?.(k, `€ ${score.toFixed(2)}`, tx(`${this.k} yolcu${best ? ' · en iyisi' : ''}`, `${this.k} ${this.k === 1 ? 'passenger' : 'passengers'}${best ? ' · your best' : ''}`), best);
  }
  /** a passenger walks away from the car and round the corner */
  private drop(q: NonNullable<Jobs['guest']>) { const g = this.g, D = g.drive, p = new THREE.Vector3(), r = D.rig; if (this.stage === 'ride' || this.stage === 'alight') { const s = Math.sin(D.yaw), c = Math.cos(D.yaw), w = (r?.car.W ?? 1.8) / 2 + 0.55; p.set(D.pos.x - c * w - s * 0.7, 0, D.pos.z + s * w - c * 0.7); } else p.setFromMatrixPosition(q.m); p.y = g.hf.ground(p.x, p.z, 99); q.clip = 'walk'; const a = Math.atan2(this.side.x - this.goal.x, this.side.z - this.goal.z); this.gone.push({ q, p, h: a, t: 0 }); }
  private walk(dt: number) { for (let i = this.gone.length - 1; i >= 0; i--) { const w = this.gone[i]; w.t += dt; const out = w.t < 1.7 ? w.h : w.h + Math.PI / 2; const f = new THREE.Vector3(Math.sin(out), 0, Math.cos(out)), o = w.p.clone(); o.y += 1; if (this.g.ph.raycast(o, f, 0.7, { terrain: false })) w.h += Math.PI / 2; else w.p.addScaledVector(f, 1.35 * dt); w.p.y = this.g.hf.ground(w.p.x, w.p.z, 99); this.stand(w.q, w.p, out); if (w.t > 26 || w.p.distanceTo(this.g.cam.position) > 90) { const G = this.g.people.guests, j = G.indexOf(w.q); if (j >= 0) G.splice(j, 1); this.gone.splice(i, 1); } } }
  private seat(q: { m: THREE.Matrix4 }) { const r = this.g.drive.rig; if (!r) return; r.root.updateMatrixWorld(true); q.m.copy(r.body.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(-r.seat.x, r.seat.y - 0.60, r.seat.z - 0.80)); }
  private throwBox() {
    const g = this.g, D = g.drive;
    const o = this.goal.clone(); o.y += 1.1; let hit: THREE.Vector3 | null = null, bd = 26; for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, d = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), h = g.ph.raycast(o, d, bd, { terrain: false, movers: false }); if (h && Math.abs(h.normal.y) < 0.2 && h.dist > 3) { bd = h.dist; hit = h.point.clone().addScaledVector(h.normal, 0.25); } } const b = hit ?? this.side.clone(); b.y = g.hf.ground(b.x, b.z, 99) + 0.15; const a = D.pos.clone(); a.y += 1.6; this.fly = { a, b, t: 0 };
  }
  update(dt: number) {
    this.walk(dt); const g = this.g, D = g.drive, B = (this.beam.material as THREE.ShaderMaterial).uniforms.k;
    if (this.fly) { const f = this.fly; f.t += dt / 0.95; const u = Math.min(1, f.t), p = f.a.clone().lerp(f.b, u); p.y += Math.sin(u * Math.PI) * 2.2; for (let i = 0; i < 2; i++) g.fx.add({ x: p.x, y: p.y, z: p.z, life: 0.5, s0: 0.22, s1: 0.03, col: 0xffc070, i: 3, kind: K.glow }); if (f.t >= 1) { g.fx.burst(f.b.x, f.b.y + 0.2, f.b.z, 18, 0xffc070, 2.6); g.fx.ring(f.b.x, f.b.y, f.b.z, 1.6, 0xffc070); this.fly = null; this.on.got?.(); } }
    const near = this.kind && (this.stage === 'go' || this.stage === 'ride'); this.bk = damp(this.bk, near ? 1 : 0, 4, dt); this.beam.visible = this.bk > 0.02; B.value = this.bk * 0.55; if (near) { this.beam.position.copy(this.goal); this.beam.updateMatrixWorld(); } if (!this.kind) return;
    this.t += dt; this.ouch -= dt; const q = this.guest; if (!D.in) { this.out += dt; if (this.out > (this.kind === 'taxi' ? 4 : 40)) this.end(); return; } this.out = 0; this.left -= dt; const d = Math.hypot(D.pos.x - this.goal.x, D.pos.z - this.goal.z), still = Math.abs(D.v) < 1.1; if ((this.ringT -= dt) < 0 && near) { this.ringT = 1.4; if (d < 160) g.fx.ring(this.goal.x, this.goal.y + 0.05, this.goal.z, 3.4, 0xffb050, 1.3, 1.2); }
    if (D.slip > 0.45 && this.stage === 'ride') this.care = Math.max(0, this.care - dt * 0.05);
    if (this.kind === 'post') { if (d < 9 && still && !this.fly) { this.k++; const good = this.left > 0; if (good) this.ok++; this.throwBox(); if (this.k >= this.N.post) { this.end(true); return; } if (!this.next()) { this.end(true); return; } } }
    else if (q) {
      if (this.stage === 'go') { const a = new THREE.Vector3().setFromMatrixPosition(q.m); this.stand(q, a, Math.atan2(D.pos.x - a.x, D.pos.z - a.z)); if (d < 9 && still) { this.stage = 'board'; this.tale = 0; q.clip = 'walk'; } }
      else if (this.stage === 'board') { this.tale += dt; const s = Math.sin(D.yaw), c = Math.cos(D.yaw), w = D.rig!.car.W / 2 + 0.35, a = new THREE.Vector3().setFromMatrixPosition(q.m), b = new THREE.Vector3(D.pos.x - c * w - s * 0.6, 0, D.pos.z + s * w - c * 0.6), v = b.clone().sub(a).setY(0), l = v.length(); if (!still) { q.clip = 'idle'; if (d > 14) { this.stage = 'go'; q.clip = 'wave'; } } else { q.clip = 'walk'; if (l > 0.25 && this.tale < 9) { a.addScaledVector(v.divideScalar(l), Math.min(l, 1.9 * dt)); a.y = g.hf.ground(a.x, a.z, 99); this.stand(q, a, Math.atan2(v.x, v.z)); } else { this.stage = 'ride'; q.clip = 'sit'; D.on.door?.(false); if (!this.next()) { this.end(true); return; } this.tale = 4; this.on.say?.(['Merhaba! Gideceğim yeri haritana işaretledim.', 'Hello! I have marked the place on your map.']); } } }
      else if (this.stage === 'ride') { this.seat(q); if ((this.tale -= dt) < 0 && this.ouch <= 0) { this.tale = 15; this.told = (this.told + 1) % TALES.length; this.on.say?.(TALES[this.told]); } if (d < 9 && still) { const good = this.left > 0, fare = (3.6 + this.leg * 0.0024) * (0.55 + 0.45 * this.care) + (good ? 2.5 * this.care : 0); this.sum += fare; this.k++; if (good) this.ok++; this.on.say?.(this.care < 0.6 ? ['Bir daha bisikletle gelirim.', 'Next time I will take my bicycle.'] : THANKS[Math.floor(Math.random() * THANKS.length)]); this.drop(q); this.guest = null; this.stage = 'go'; D.on.door?.(false); this.on.got?.(); if (this.k >= this.N.taxi || !this.next()) { this.end(true); return; } } }
    }
    const T = Math.max(0, Math.ceil(this.left)), clock = this.left > 0 ? `${Math.floor(T / 60)}:${String(T % 60).padStart(2, '0')}` : tx('gecikti', 'late'); this.line = this.kind === 'post' ? `${tx('Paket', 'Parcel')} ${this.k + 1} / ${this.N.post}  ·  ${clock}  ·  ${tx('sağlam', 'intact')} ${Math.round(this.care * 100)}%` : this.stage === 'ride' ? `${tx('Yolcu', 'Passenger')} ${this.k + 1} / ${this.N.taxi}  ·  ${clock}  ·  ${tx('rahatlık', 'comfort')} ${Math.round(this.care * 100)}%` : `${tx('Yolcu bekliyor', 'Passenger waiting')}  ·  € ${this.sum.toFixed(2)}`;
  }
}
