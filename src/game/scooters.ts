import * as THREE from 'three';
import type { Game } from './game';
import { whole } from './bike';
import { openSpot, PLACES } from './places';
import { archMat } from '../world/geo';
import { byHand, tx } from '../ui/text';

interface Parked { x: number; y: number; z: number; yaw: number; tag: string; solid: boolean }
/** euros to unlock, and for every further stretch of so many seconds */
export const FARE = { start: 1, step: 1, every: 120 };
const SEE = 170, CAP = 80, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _y = new THREE.Vector3(0, 1, 0), _s = new THREE.Vector3(1, 1, 1);

/**
 * Shared electric scooters: a few stand near every landmark. Whoever rents one pays with the euros of the game,
 * rides it like a bicycle without pedals and leaves it wherever the ride ends.
 */
export class Scooters {
  list: Parked[] = []; riding: { t: number; paid: number } | null = null; private mesh: THREE.InstancedMesh | null = null; private at = new THREE.Vector2(1e9, 0); private dirty = true; private n = 0;
  constructor(private g: Game) {}
  private init() {
    const g = this.g; for (const [k, p] of PLACES.entries()) { const [sx, sz] = p.start ?? [p.x, p.z], a = k * 2.4, [x, z] = openSpot(g, sx + Math.cos(a) * 9, sz + Math.sin(a) * 9, 40); const yaw = Math.round((k * 1.3) / (Math.PI / 4)) * (Math.PI / 4); for (let i = 0; i < 3; i++) { const o = (i - 1) * 1.05, X = x + Math.cos(yaw) * o, Z = z - Math.sin(yaw) * o; if (g.hf.id(X, Z) === g.hf.id(x, z)) this.put(X, Z, yaw + (((i * 7 + k * 3) % 5) - 2) * 0.05); } }
    const m = (this.mesh = new THREE.InstancedMesh(whole('scooter'), archMat(), CAP)); m.count = 0; m.castShadow = m.receiveShadow = true; (m as any).maxCascade = 2; m.frustumCulled = false; m.name = 'scooters'; g.scene.add(m);
  }
  private put(x: number, z: number, yaw: number, y = this.g.hf.at(x, z)) { this.list.push({ x, y, z, yaw, tag: 'scooter' + this.n++, solid: false }); this.dirty = true; }
  /** the nearest one that is free */
  nearest() { let b: Parked | null = null, bd = 1e9; const h = this.g.hpos; for (const s of this.list) { const d = Math.hypot(s.x - h.x, s.z - h.z); if (d < bd) { bd = d; b = s; } } return b ? { x: b.x, z: b.z, d: bd } : null; }
  get line() { const r = this.riding; if (!r) return ''; const s = Math.floor(r.t); return `${tx('Scooter', 'Scooter')} · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} · €${r.paid}`; }
  prompt(): string | null {
    const g = this.g, P = g.player, h = g.hpos, E = () => g.input.enabled && g.input.hit('KeyE'); if (g.rooms.inside) return null;
    if (this.riding) { if (this.riding.t < 0.5 || P.speed() > 1.6) return null; if (E()) this.end(); return tx('Scooter’ı bırak', 'End the ride'); }
    if (P.biking || P.driving || !P.grounded || P.swim) return null; let b: Parked | null = null, bd = 1.35; for (const s of this.list) { const d = Math.hypot(s.x - h.x, s.z - h.z); if (d < bd && Math.abs(s.y - h.y) < 1.2) { bd = d; b = s; } } if (!b) return null;
    if (g.wallet.balance < FARE.start) return '!' + tx('Scooter kiralamak için €' + FARE.start + ' gerekli', 'Renting a scooter takes €' + FARE.start); if (E()) { this.rent(b); return null; }
    return tx(`Scooter kirala · €${FARE.start}, her 2 dakikada €${FARE.step}`, `Rent a scooter · €${FARE.start}, then €${FARE.step} every 2 minutes`);
  }
  private rent(s: Parked) {
    const g = this.g, P = g.player; if (!g.wallet.spend(FARE.start)) return; this.g.ph.dropStatic(s.tag); this.list.splice(this.list.indexOf(s), 1); this.dirty = true; const F = Math.sin(s.yaw), K = Math.cos(s.yaw), out = [1.3, 0].find((d) => !g.ph.overlaps(new THREE.Vector3(s.x + F * d, s.y + 0.4, s.z + K * d), 0.3, 1.2)) ?? 0; P.teleport(new THREE.Vector3(s.x + F * out, s.y + 0.02, s.z + K * out), s.yaw); P.grounded = true; g.rig.yaw = s.yaw + Math.PI;
    g.bike.use('scooter'); if (!P.mount(true)) { g.wallet.earn(FARE.start); this.put(s.x, s.z, s.yaw, s.y); return; } P.motor = true; this.riding = { t: 0, paid: FARE.start }; g.quest.on.toast?.(byHand(tx('Scooter senin. Durunca E ile bırakırsın.', 'The scooter is yours. Stop and press E to end the ride.'))); g.life.store();
  }
  /** the ride is over; the scooter stays here */
  end() {
    const r = this.riding, g = this.g, P = g.player; if (!r) return; this.riding = null; if (P.biking) P.mount(false); P.motor = false; const c = Math.cos(P.yaw), s = Math.sin(P.yaw); let k = 1; for (const q of [1, -1]) if (!g.ph.overlaps(new THREE.Vector3(P.pos.x + c * q * 0.62, P.pos.y + 0.4, P.pos.z - s * q * 0.62), 0.2, 1)) { k = q; break; }
    const x = P.pos.x + c * k * 0.62, z = P.pos.z - s * k * 0.62; if (!P.swim) this.put(x, z, P.yaw, g.hf.ground(x, z, P.pos.y + 0.8)); g.quest.on.toast?.(tx(`Yolculuk bitti · €${r.paid}`, `Ride finished · €${r.paid}`)); g.life.store();
  }
  private solid(s: Parked) { s.solid = true; const b = new THREE.BoxGeometry(0.34, 0.95, 1.7).translate(0, 0.475, -0.1).applyMatrix4(_m.makeRotationY(s.yaw).setPosition(s.x, s.y, s.z)); this.g.ph.addStatic(b, s.tag); }
  update(dt: number) {
    const g = this.g, h = g.hpos; if (!this.mesh) this.init(); const r = this.riding;
    if (r) { if (!g.player.biking) this.end(); else { r.t += dt; const due = FARE.start + FARE.step * Math.floor(r.t / FARE.every); if (due > r.paid) { if (g.wallet.spend(due - r.paid)) r.paid = due; else { g.quest.on.toast?.(tx('Cüzdanda para kalmadı, yolculuk bitti.', 'No money left, the ride is over.')); this.end(); } } } }
    if (!this.dirty && Math.hypot(h.x - this.at.x, h.z - this.at.y) < 20) return; this.dirty = false; this.at.set(h.x, h.z); const m = this.mesh!; let n = 0;
    for (const s of this.list) { const d = Math.hypot(s.x - h.x, s.z - h.z); if (d > SEE) { if (s.solid) { s.solid = false; g.ph.dropStatic(s.tag); } continue; } if (n >= CAP) break; s.y = Math.abs(g.hf.at(s.x, s.z) - s.y) < 0.6 ? g.hf.at(s.x, s.z) : s.y; if (!s.solid) this.solid(s); m.setMatrixAt(n++, _m.compose(new THREE.Vector3(s.x, s.y, s.z), _q.setFromAxisAngle(_y, s.yaw), _s)); }
    m.count = n; m.instanceMatrix.needsUpdate = true;
  }
}
