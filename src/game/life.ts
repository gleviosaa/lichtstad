import type { Game } from './game';
import { pieceOf } from './furniture';
import { STARTERS } from './outfit';

export type HomeId = 'strijp' | 'bergen' | 'licht';
/** one thing in a home: a piece of furniture, `item:<id>` for a find, `photo:<id>` for a picture; in the room's own frame */
export interface Placed { p: string; x: number; y: number; z: number; r: number }
export interface OwnCar { kind: number; tint: number; plate: string; /** where it was left */ at?: [number, number, number, number] }
export interface LifeSave {
  homes?: Partial<Record<HomeId, Placed[]>>; boxes?: string[]; cars?: OwnCar[]; bikes?: string[]; bike?: { style: string; paint: number };
  wear?: Partial<Record<Slot, string>>; owned?: string[]; needs?: { food: number; rest: number; joy: number; off?: boolean }; notes?: string[];
}
export type Slot = 'top' | 'bottom' | 'shoes' | 'hat' | 'bag';
const num = (v: unknown, d: number, lo = -1e6, hi = 1e6) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v as number)) : d);

/** Everything the player owns or feels outside of the story: homes, boxes, vehicles, clothes, condition, notes. */
export class Life {
  homes: Partial<Record<HomeId, Placed[]>> = {}; boxes: string[] = []; cars: OwnCar[] = []; bikes: string[] = ['oma']; bike = { style: 'oma', paint: 0x16181a };
  wear: Partial<Record<Slot, string>> = {}; owned = new Set<string>(STARTERS); notes: string[] = [];
  /** 0..1; they only ever help */ food = 0.55; rest = 0.6; joy = 0.5; off = false;
  on: { store?: () => void } = {};
  constructor(private g: Game) {}
  load(s?: LifeSave) {
    const list = (v: unknown): any[] => (Array.isArray(v) ? v : []);
    this.homes = {}; for (const id of ['strijp', 'bergen', 'licht'] as const) { const a = s?.homes?.[id]; if (Array.isArray(a)) this.homes[id] = a.filter((q) => typeof q?.p === 'string' && (/^(item|photo):/.test(q.p) || pieceOf(q.p))).slice(0, 90).map((q) => ({ p: q.p, x: num(q.x, 0, -9, 9), y: num(q.y, 0, 0, 4), z: num(q.z, 0, -9, 9), r: num(q.r, 0) })); }
    this.boxes = list(s?.boxes).filter((b) => pieceOf(b)).slice(0, 200);
    this.cars = list(s?.cars).filter((c) => Number.isInteger(c?.kind) && c.kind >= 0 && c.kind < 13 && c.kind !== 7 && c.kind !== 8).slice(0, 6).map((c) => ({ kind: c.kind, tint: num(c.tint, 0x8f9396, 0, 0xffffff), plate: String(c.plate ?? '').slice(0, 9), at: Array.isArray(c.at) && c.at.length === 4 && c.at.every(Number.isFinite) ? c.at : undefined }));
    this.bikes = [...new Set(['oma', ...list(s?.bikes).filter((b) => typeof b === 'string')])]; if (s?.bike && this.bikes.includes(s.bike.style)) this.bike = { style: s.bike.style, paint: num(s.bike.paint, 0x16181a, 0, 0xffffff) };
    this.owned = new Set([...STARTERS, ...list(s?.owned).filter((b) => typeof b === 'string')]); this.wear = {}; for (const k of ['top', 'bottom', 'shoes', 'hat', 'bag'] as const) { const w = s?.wear?.[k]; if (typeof w === 'string' && this.owned.has(w)) this.wear[k] = w; }
    this.food = num(s?.needs?.food, 0.55, 0, 1); this.rest = num(s?.needs?.rest, 0.6, 0, 1); this.joy = num(s?.needs?.joy, 0.5, 0, 1); this.off = !!s?.needs?.off;
    this.notes = list(s?.notes).filter((n) => typeof n === 'string').slice(0, 60).map((n) => n.slice(0, 1200));
  }
  save(): LifeSave {
    return { homes: this.homes, boxes: this.boxes, cars: this.cars, bikes: this.bikes, bike: this.bike, wear: this.wear, owned: [...this.owned], needs: { food: this.food, rest: this.rest, joy: this.joy, off: this.off || undefined }, notes: this.notes };
  }
  store() { this.on.store?.(); }
  has(id: HomeId) { return !!this.homes[id]; }
  // ---- condition: a good meal, a rest or a pleasant hour helps for a while; an empty gauge takes nothing away
  feed(food: number, rest = 0, joy = 0) { const c = (v: number) => Math.min(1, Math.max(0, v)); this.food = c(this.food + food); this.rest = c(this.rest + rest); this.joy = c(this.joy + joy); this.store(); }
  /** how much a full gauge gives, 0..1; from the middle upwards */
  private boon(v: number) { return this.off ? 0 : Math.max(0, Math.min(1, (v - 0.5) / 0.35)); }
  /** faster sprint, never on a course: those are timed and measured for everybody alike */
  get pace() { return this.g.player.moves.course ? 1 : 1 + 0.12 * this.boon(this.rest); }
  /** the glider stays up longer */ get air() { return this.g.player.moves.course ? 1 : 1 + 0.35 * this.boon(this.food); }
  /** friendlier service, a little more pay */ get tip() { return 1 + 0.1 * this.boon(this.joy); }
  update(dt: number) {
    this.g.player.paceK = this.pace; this.g.player.airK = this.air; if (this.off || this.g.still) return; const v = Math.hypot(this.g.player.vel.x, this.g.player.vel.z), work = v > 7 && !this.g.player.driving ? 1.6 : 1;
    this.food = Math.max(0, this.food - (dt / 2400) * work); this.rest = Math.max(0, this.rest - (dt / 2700) * work); this.joy = Math.max(0, this.joy - dt / 3000);
  }
}
