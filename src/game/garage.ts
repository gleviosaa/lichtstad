import * as THREE from 'three';
import type { Game } from './game';
import type { OwnCar } from './life';
import type { NearCar } from '../world/rig';
import { CARS, COUPE, LIMO, LUX, OLD, ownPlate } from '../world/cars';
import { CAR } from '../world/roads';
import { ID } from '../world/heightfield';
import { tx } from '../ui/text';

export interface Model { kind: number; n: [string, string]; d: [string, string]; price: number }
/** what the dealer in the phone sells; every body also drives around in the streets */
export const MODELS: Model[] = [
  { kind: OLD, n: ['Eski hatchback', 'Old hatchback'], d: ['Çok kilometre yapmış, hâlâ sağlam', 'Many kilometres, still sound'], price: 95 },
  { kind: 3, n: ['Mini şehir arabası', 'City runabout'], d: ['Her park yerine sığar', 'Fits any parking space'], price: 130 },
  { kind: 0, n: ['Hatchback', 'Hatchback'], d: ['Hollanda sokaklarının klasiği', 'A classic of Dutch streets'], price: 170 },
  { kind: 6, n: ['Elektrikli küçük araba', 'Small electric car'], d: ['Sessiz ve çevik', 'Quiet and nimble'], price: 210 },
  { kind: 1, n: ['Station wagon', 'Estate'], d: ['Uzun, rahat, bol bagajlı', 'Long, calm, room for everything'], price: 220 },
  { kind: 2, n: ['SUV', 'SUV'], d: ['Yüksek oturuş', 'A high seat'], price: 260 },
  { kind: 5, n: ['Elektrikli sedan', 'Electric saloon'], d: ['Hızlı kalkış', 'Quick off the line'], price: 310 },
  { kind: LIMO, n: ['Lüks sedan', 'Luxury saloon'], d: ['Deri koltuk, krom ızgara', 'Leather seats, a chrome grille'], price: 480 },
  { kind: LUX, n: ['Lüks SUV', 'Luxury SUV'], d: ['Beş metrelik konfor', 'Five metres of comfort'], price: 520 },
  { kind: COUPE, n: ['Spor coupé', 'Sports coupé'], d: ['En hızlısı, iki kapılı', 'The fastest, with two doors'], price: 560 },
];
export const PAINTS = [0x15171a, 0x8f9396, 0xe4e4e1, 0x3b3f43, 0x1a2740, 0x225593, 0x527c94, 0x1b5045, 0x801927, 0xbc3025, 0xb69b77, 0x8a5a24];
export const MAX_CARS = 6, REPAINT = 15, REPLATE = 10;
export const modelOf = (kind: number) => MODELS.find((m) => m.kind === kind)!;
/** letters, digits and dashes, eight at most, as on a real plate */
export const plateText = (s: string) => s.toUpperCase().replace(/[^A-Z0-9-]/g, '').replace(/^-+|-+$/g, '').replace(/-{2,}/g, '-').slice(0, 8);
const anyPlate = () => { const L = 'BDFGHJKLNPRSTVXZ', l = () => L[Math.floor(Math.random() * 16)], d = () => Math.floor(Math.random() * 10); return `${l()}-${d()}${d()}${d()}-${l()}${l()}`; };

/** The cars the player owns: bought, painted, called and left somewhere through the phone. */
export class Garage {
  constructor(private g: Game) {}
  get cars() { return this.g.life.cars; }
  /** the game has started: cars stand where they were left */
  restore() {
    const T = this.g.traffic; T.onOwn = (i, at) => { const c = this.cars[i]; if (!c) return; c.at = at ?? undefined; this.g.life.store(); };
    for (let i = 0; i < MAX_CARS; i++) T.unpark(i); this.cars.forEach((c, i) => { ownPlate(i, c.plate); if (c.at) T.park(this.near(c, i, c.at)); });
  }
  private near(c: OwnCar, i: number, at: [number, number, number, number]): NearCar { return this.g.traffic.ownInfo(i, c.kind, c.tint, at[0], at[1], at[2], at[3]); }
  /** 0 in the garage, 1 out in the street, 2 the player sits in it */
  state(i: number): 0 | 1 | 2 { const r = this.g.drive.rig; if (r && r.car.own === i) return 2; return this.cars[i]?.at ? 1 : 0; }
  far(i: number) { const a = this.cars[i]?.at; return a ? Math.hypot(a[0] - this.g.hpos.x, a[2] - this.g.hpos.z) : 0; }
  buy(kind: number, tint: number) { const m = modelOf(kind); if (this.cars.length >= MAX_CARS || !this.g.wallet.spend(m.price)) return -1; const c: OwnCar = { kind, tint, plate: anyPlate() }; this.cars.push(c); ownPlate(this.cars.length - 1, c.plate); this.g.life.feed(0, 0, 0.3); return this.cars.length - 1; }
  resale(i: number) { return Math.round(modelOf(this.cars[i].kind).price * 0.6); }
  sell(i: number) { if (this.g.drive.rig?.car.own !== undefined) return 0; const n = this.resale(i); for (let k = 0; k < MAX_CARS; k++) this.g.traffic.unpark(k); this.cars.splice(i, 1); this.g.wallet.earn(n); this.restore(); this.g.life.store(); return n; }
  paint(i: number, tint: number) { const c = this.cars[i]; if (c.tint === tint || this.state(i) === 2 || !this.g.wallet.spend(REPAINT)) return false; c.tint = tint; this.again(i); return true; }
  plate(i: number, s: string) { const c = this.cars[i], p = plateText(s); if (p.length < 2 || p === c.plate || !this.g.wallet.spend(REPLATE)) return false; c.plate = p; ownPlate(i, p); this.g.life.store(); return true; }
  private again(i: number) { const c = this.cars[i]; if (c.at) { const at = c.at; this.g.traffic.unpark(i); this.g.traffic.park(this.near(c, i, at)); } this.g.life.store(); }
  /** a driver from the garage brings it to the nearest parking place, or the kerb; how far away it stands, or -1 when there is no road around */
  call(i: number) {
    const c = this.cars[i]; if (!c || this.state(i) === 2) return -1; const b = this.g.traffic.bay(CARS[c.kind].L, 9), at: OwnCar['at'] | null = b ? [b.x, b.y, b.z, b.yaw] : this.kerb(CARS[c.kind].L, CARS[c.kind].W); if (!at) return -1;
    this.g.traffic.unpark(i); c.at = at; this.g.traffic.park(this.near(c, i, at)); this.guide(i); this.g.life.store(); return Math.round(this.far(i));
  }
  guide(i: number) { const c = this.cars[i]; if (!c?.at) return; const n = modelOf(c.kind).n; this.g.route.pin = { x: c.at[0], z: c.at[2], label: tx(n[0], n[1]) }; }
  /** a free stretch along the right-hand edge of a street nearby */
  private kerb(L: number, W: number): [number, number, number, number] | null {
    const g = this.g, P = g.hpos, R = g.traffic.roads; const E = R.near(P.x, P.z, 330, (e) => e.k === CAR && !e.br && e.sp < 16 && e.L > 24); let best: [number, number, number, number] | null = null, bd = 1e9;
    for (const e of E) for (let s = 11; s < e.L - 11; s += 4) {
      let k = 0; while (k < e.D.length - 2 && e.D[k + 1] < s) k++; const u = (s - e.D[k]) / Math.max(1e-6, e.D[k + 1] - e.D[k]), x0 = e.P[k * 2], z0 = e.P[k * 2 + 1], dx = e.P[k * 2 + 2] - x0, dz = e.P[k * 2 + 3] - z0, l = Math.hypot(dx, dz) || 1, tx0 = dx / l, tz = dz / l; const off = Math.max(1.3, e.wid / 2 - W / 2 - 0.25);
      for (const side of e.uni ? [1] : [1, -1]) { // right of the way it points
        const x = x0 + dx * u - tz * off * side, z = z0 + dz * u + tx0 * off * side, d = Math.hypot(x - P.x, z - P.z); if (d > bd || d < 6) continue; const y = g.hf.at(x, z), yaw = Math.atan2(tx0 * side, tz * side); if (!this.free(x, y, z, yaw, L, W)) continue; bd = d; best = [x, y, z, yaw];
      }
    }
    return best;
  }
  private free(x: number, y: number, z: number, yaw: number, L: number, W: number) {
    const g = this.g, sx = Math.sin(yaw), cz = Math.cos(yaw); for (const k of [-1, 0, 1]) { const px = x + sx * k * (L / 2 - W / 2 + 0.2), pz = z + cz * k * (L / 2 - W / 2 + 0.2), id = g.hf.id(px, pz); if (id === ID.building || id === ID.water || Math.abs(g.hf.at(px, pz) - y) > 0.5) return false; if (g.ph.overlaps(new THREE.Vector3(px, g.hf.at(px, pz) + 0.35, pz), W / 2 + 0.1, 1.2)) return false; if (g.traffic.find(px, pz, W / 2 + 0.6)) return false; }
    return true;
  }
}
