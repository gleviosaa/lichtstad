import { Collection, type CollectionSave } from './collection';
import { ENIGMAS, type Enigma } from './list';

export interface EnigmaSave extends CollectionSave { done: string[]; /** street courses that were climbed to the chest */ climbed?: string[]; /** puzzles that were left half finished */ at: Record<string, object> }

/** Shared rewards and checkpoints, independent of the city renderer. */
export class PuzzleProgress {
  album = new Collection();
  done = new Set<string>();
  at: Record<string, object> = {};
  climbed = new Set<string>();
  constructor(private earn: (amount: number) => void) {}
  protected changed() {}
  special(e:Enigma){return this.album.slots.includes(ENIGMAS.indexOf(e));}
  follow(key:string){this.album.companion=key;this.on.store?.();}
  moon(e:Enigma,day:number){
    const first=this.album.record(e.id,day);
    this.changed();this.on.store?.();return first;
  }
  on: { open?: (e: Enigma) => void; store?: () => void } = {};

  load(s?: Partial<EnigmaSave>) { this.done = new Set((Array.isArray(s?.done) ? s!.done : []).filter((id) => ENIGMAS.some((e) => e.id === id))); this.climbed = new Set((Array.isArray(s?.climbed) ? s!.climbed : []).filter((id) => ENIGMAS.some((e) => e.id === id))); this.at = s?.at && typeof s.at === 'object' ? { ...s.at } : {}; this.album.load(s,this.done); this.changed(); }
  save(): EnigmaSave { return { done: [...this.done], climbed: [...this.climbed], at: this.at, ...this.album.save() }; }
  pay(e: Enigma) { return 5 + e.stars * 5; }
  /** a street course climbed to its chest; true the first time */
  climb(e: Enigma, stars: number) { delete this.at['c-' + e.id]; const first = !this.climbed.has(e.id); if (first) { this.climbed.add(e.id); this.done.add(e.id); if (!this.album.companion) this.album.companion = e.id; this.earn(5 + stars * 5); } this.changed(); this.on.store?.(); return first; }
  /** solved for the first time: true */
  finish(e: Enigma) { delete this.at[e.id]; if (this.done.has(e.id)) { this.on.store?.(); return false; } this.done.add(e.id); if(this.done.size===1&&!this.album.companion)this.album.companion=e.id; this.earn(this.pay(e)); this.changed(); this.on.store?.(); return true; }
}
