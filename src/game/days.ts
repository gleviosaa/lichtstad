import type { Game } from './game';
import { PLACES } from './places';
import { byId, destination, venues } from './venues';
import { tx } from '../ui/text';

export interface DaySave { /** local date the goals belong to */ day: string; /** shifts finished before today */ shifts: number; /** what to photograph, a place of the map */ shot: string; /** where to go, a place of the map or a venue */ go: string; /** goals reached today */ got: string[]; /** days with all three, ever */ full: number; /** goals reached, ever */ all: number }
export type Aim = 'shift' | 'photo' | 'visit';
const AIMS: Aim[] = ['shift', 'photo', 'visit'], PAY = 10, BONUS = 15;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
/** places that people go to see or to sit down in */
const OUT = venues.filter((v) => v.name && /cafe|restaurant|museum|gallery|theatre|cinema|library|books|bakery|arts|marketplace|park/i.test(v.type + ' ' + v.cat));

/** Three small things to do every day. Nothing runs out, and a day without them costs nothing: there is no streak, only a count that grows. */
export class Days {
  s: DaySave = { day: '', shifts: 0, shot: '', go: '', got: [], full: 0, all: 0 }; private t = 0; private ready = false;
  on: { store: () => void; /** places of the map that the player has seen */ seen: () => string[]; won: (a: Aim, pay: number, all: boolean) => void } = { store: () => {}, seen: () => [], won: () => {} };
  constructor(private g: Game) {}
  private get shifts() { return this.g.work.shifts + this.g.jobs.tally.post.n + this.g.jobs.tally.taxi.n; }
  load(s?: Partial<DaySave>) {
    const n = (v: unknown) => (Number.isFinite(v) ? Math.max(0, Math.round(v as number)) : 0); if (s && typeof s.day === 'string' && typeof s.shot === 'string' && typeof s.go === 'string' && Array.isArray(s.got)) this.s = { day: s.day, shifts: n(s.shifts), shot: s.shot, go: s.go, got: s.got.filter((a) => AIMS.includes(a as Aim)), full: n(s.full), all: n(s.all) };
    this.ready = true; this.turn();
  }
  save() { return this.ready ? { ...this.s, got: [...this.s.got] } : undefined; }
  /** a new day brings new goals */
  private turn() {
    const d = today(); if (this.s.day === d && this.spot('photo') && this.spot('visit')) return; const h = hash(d), seen = this.on.seen(), fresh = PLACES.filter((p) => !seen.includes(p.id));
    const same = this.s.day === d; this.s = { ...this.s, day: d, shifts: same ? this.s.shifts : this.shifts, got: same ? this.s.got : [], shot: PLACES[h % PLACES.length].id, go: fresh.length ? fresh[(h >>> 7) % fresh.length].id : OUT[(h >>> 7) % OUT.length].id }; this.on.store();
  }
  has(a: Aim) { return this.s.got.includes(a); }
  get left() { return AIMS.length - this.s.got.length; }
  /** where a goal is */
  spot(a: Aim): { x: number; z: number; r: number; name: string } | null {
    if (a === 'shift') return null; const id = a === 'photo' ? this.s.shot : this.s.go, p = PLACES.find((q) => q.id === id); if (p) return { x: p.x, z: p.z, r: p.r, name: p.name };
    const v = byId.get(id); if (!v) return null; const d = destination(v); return { x: d.x, z: d.z, r: 14, name: v.name };
  }
  list() {
    return AIMS.map((a) => { const s = this.spot(a); return { a, done: this.has(a), pay: PAY, text: a === 'shift' ? tx('Bir vardiya ya da tur bitir', 'Finish a shift or a round') : a === 'photo' ? tx(`Fotoğrafını çek: ${s!.name}`, `Take a photo of ${s!.name}`) : tx(`Yeni bir yere git: ${s!.name}`, `Go somewhere new: ${s!.name}`), how: a === 'shift' ? tx('Dükkânlardan biri, posta ya da yolcu', 'One of the shops, parcels or passengers') : a === 'photo' ? tx('Yakınında kamerayı aç ve onu kadraja al', 'Open the camera nearby and get it in the frame') : tx('Oraya varman yeter', 'Getting there is enough') }; });
  }
  /** the way there */
  guide(a: Aim) { const s = this.spot(a); if (s) this.g.route.pin = { x: s.x, z: s.z, label: s.name }; }
  private win(a: Aim) {
    if (this.has(a)) return; this.s.got.push(a); this.s.all++; const all = !this.left; if (all) this.s.full++; const pay = PAY + (all ? BONUS : 0); this.g.wallet.earn(pay); this.on.store(); this.on.won(a, pay, all);
  }
  /** a picture has just been taken: is today's subject on it */
  photo() {
    const s = this.spot('photo'), C = this.g.cam; if (!s || this.has('photo') || this.g.rooms.inside) return; const dx = s.x - C.position.x, dz = s.z - C.position.z, d = Math.hypot(dx, dz), e = C.matrixWorld.elements, f = Math.hypot(e[8], e[10]) || 1; if (d < s.r + 170 && (d < 12 || (-dx * e[8] - dz * e[10]) / (d * f) > 0.72)) this.win('photo');
  }
  update(dt: number) {
    if (!this.ready || (this.t -= dt) > 0) return; this.t = 1; this.turn(); const g = this.g; if (!this.has('shift') && this.shifts > this.s.shifts) this.win('shift');
    const s = this.spot('visit'); if (s && !this.has('visit') && !g.rooms.busy && !g.fly && Math.hypot(s.x - g.hpos.x, s.z - g.hpos.z) < s.r) this.win('visit');
  }
}
