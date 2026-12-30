import type { Game } from './game';
import { EASE } from './ease';
import { PLACES } from './places';
import { STEPS } from './story';

type Pair = [string, string];
/** running totals, kept with the save */
export type Tally = Partial<Record<'walk' | 'ride' | 'drive' | 'glide' | 'far' | 'hang' | 'wall' | 'rope' | 'lamp' | 'clean' | 'hard' | 'cars' | 'wreck' | 'high' | 'storm' | 'late' | 'pass' | 'photo' | 'train' | 'bus' | 'cab' | 'all' | 'one' | 'bail' | 'poles' | 'smile' | 'slip' | 'board' | 'hoop' | 'hunt' | 'gifts' | 'midnight', number>>;
export interface Feat { id: string; group: 0 | 1 | 2 | 3; name: Pair; how: Pair; goal: number; /** km and so on, for the counter */ unit?: string; val: (g: Game, t: Tally) => number }
const bits = (n: number) => { let c = 0; for (; n; n &= n - 1) c++; return c; };
const done = (g: Game, f: (p: Game['quest']['list'][number]) => boolean) => g.quest.list.filter((p) => f(p) && p.done).length;
export const GROUPS: Pair[] = [['Hikâye', 'Story'], ['Keşif', 'Exploring'], ['Hareket', 'Movement'], ['Direksiyon', 'At the wheel']];
/** Things worth remembering. They unlock nothing in the story; enough of them earn the golden lantern. */
export const FEATS: Feat[] = [
  { id: 'spark', group: 0, name: ['İlk kıvılcım', 'First spark'], how: ['Üç filament bul', 'Find three filaments'], goal: 3, val: (g) => STEPS.filter((s, i) => i > 0 && g.story.flags.has('done:' + s.pz)).length },
  { id: 'bulb', group: 0, name: ['On iki filament', 'Twelve filaments'], how: ['Bütün filamentleri topla', 'Collect every filament'], goal: 12, val: (g) => STEPS.filter((s, i) => i > 0 && g.story.flags.has('done:' + s.pz)).length },
  { id: 'ends', group: 0, name: ['İki gece', 'Two nights'], how: ['İki sonu da gör', 'See both endings'], goal: 2, val: (_g, t) => (t.all ? 1 : 0) + (t.one ? 1 : 0) },
  { id: 'master', group: 0, name: ['Usta fenerci', 'Master lamplighter'], how: ['Beş usta parkurunu bitir', 'Finish the five master courses'], goal: 5, val: (g) => done(g, (p) => !!p.bonus) },
  { id: 'dark', group: 0, name: ['Karanlık oda', 'Darkroom'], how: ['Beş cam negatifi bul', 'Find the five glass plates'], goal: 5, val: (g) => done(g, (p) => !!p.hidden) },
  { id: 'places', group: 1, name: ['Hemşehri', 'Local'], how: ['Haritadaki bütün yerlere git', 'Visit every place on the map'], goal: PLACES.length, val: () => 0 },
  { id: 'ears', group: 1, name: ['Kulağı delik', 'Sharp ears'], how: ['Üç gizli girişi sesinden bul', 'Find three hidden entrances by their sound'], goal: 3, val: (g) => g.quest.secrets.filter((p) => p.done || g.quest.found.has(p.id)).length },
  { id: 'walk', group: 1, name: ['Sağlam tabanlar', 'Good soles'], how: ['Yaya olarak 10 km git', 'Cover 10 km on foot'], goal: 10, unit: 'km', val: (_g, t) => (t.walk ?? 0) / 1000 },
  { id: 'bike', group: 1, name: ['Fietser', 'Fietser'], how: ['Bisikletle 10 km git', 'Cycle 10 km'], goal: 10, unit: 'km', val: (_g, t) => (t.ride ?? 0) / 1000 },
  { id: 'high', group: 1, name: ['Şehrin çatısı', 'Roof of the city'], how: ['Yerden 60 metre yukarıda dur', 'Stand 60 metres above the ground'], goal: 60, unit: 'm', val: (_g, t) => t.high ?? 0 },
  { id: 'late', group: 1, name: ['Gece bekçisi', 'Night watch'], how: ['Gece 2 ile 4 arasında iki dakika dışarıda kal', 'Be outside for two minutes between 2 and 4 at night'], goal: 120, unit: 's', val: (_g, t) => t.late ?? 0 },
  { id: 'storm', group: 1, name: ['Fırtına yürüyüşü', 'Storm walker'], how: ['Fırtınada bir dakika yürü', 'Walk through a storm for a minute'], goal: 60, unit: 's', val: (_g, t) => t.storm ?? 0 },
  { id: 'photo', group: 1, name: ['Işık avcısı', 'Light hunter'], how: ['On fotoğraf çek (P)', 'Take ten photographs (P)'], goal: 10, val: (_g, t) => t.photo ?? 0 },
  { id: 'train', group: 1, name: ['Spoorzoeker', 'Spoorzoeker'], how: ['Trenle bir istasyondan ötekine git', 'Take the train from one station to the other'], goal: 1, val: (_g, t) => t.train ?? 0 },
  { id: 'gifts', group: 1, name: ['On iki kurdele', 'Twelve ribbons'], how: ['Yılbaşı meydanında saklı on iki hediyeyi bul', 'Find the twelve gifts hidden for New Year'], goal: 1, val: (_g, t) => t.gifts ?? 0 },
  { id: 'midnight', group: 1, name: ['Gelukkig nieuwjaar', 'Gelukkig nieuwjaar'], how: ['Markt’ta gece yarısına geri say', 'Count down to midnight on the Markt'], goal: 1, val: (_g, t) => t.midnight ?? 0 },
  { id: 'cab', group: 1, name: ['Buyurun, nereye?', 'Where to, please?'], how: ['Telefondan taksi çağır ve gideceğin yere kadar git', 'Call a taxi by phone and ride it to where you are going'], goal: 1, val: (_g, t) => t.cab ?? 0 },
  { id: 'bus', group: 1, name: ['Volgende halte', 'Volgende halte'], how: ['Şehir otobüsüyle beş kez durak değiştir', 'Ride a city bus to another stop five times'], goal: 5, val: (_g, t) => t.bus ?? 0 },
  { id: 'pass', group: 1, name: ['Mahalle maçı', 'Street football'], how: ['Top oynayan bir grupla on kez paslaş', 'Swap ten passes with people playing football'], goal: 10, val: (_g, t) => t.pass ?? 0 },
  { id: 'riddle', group: 1, name: ['Puzzelaar', 'Puzzelaar'], how: ['Sokaktaki bulmaca dolaplarından 10 tanesini çöz', 'Solve ten of the puzzle cabinets in the streets'], goal: 10, val: (g) => g.enigmas.done.size },
  { id: 'riddles', group: 1, name: ['Meesterpuzzelaar', 'Meesterpuzzelaar'], how: ['Bütün bulmaca dolaplarını çöz', 'Solve every puzzle cabinet'], goal: 32, val: (g) => g.enigmas.done.size },
  { id: 'tales', group: 1, name: ['Mededelingenbord', 'Mededelingenbord'], how: ['İlan panolarındaki sekiz notu tamamla', 'Finish the eight notes on the notice boards'], goal: 8, val: (g) => g.tales.done.size },
  { id: 'board', group: 1, name: ['Damkampioen', 'Damkampioen'], how: ['Üç kez satranç ya da dama kazan', 'Win three games of chess or draughts'], goal: 3, val: (_g, t) => t.board ?? 0 },
  { id: 'hoop', group: 1, name: ['Buzzer beater', 'Buzzer beater'], how: ['Bir dakikada basketten 20 sayı at', 'Score 20 at the basket in one minute'], goal: 20, val: (_g, t) => t.hoop ?? 0 },
  { id: 'hunt', group: 1, name: ['Lichtjesjacht', 'Lichtjesjacht'], how: ['Işık avında toplam 30 ışık bul', 'Find 30 lights in light hunts'], goal: 30, val: (_g, t) => t.hunt ?? 0 },
  { id: 'hang', group: 2, name: ['Parmak uçları', 'Fingertips'], how: ['25 kez kenara tutun', 'Catch an edge 25 times'], goal: 25, val: (_g, t) => t.hang ?? 0 },
  { id: 'wall', group: 2, name: ['Duvardan duvara', 'Wall to wall'], how: ['20 kez duvardan sıçra', 'Jump off a wall 20 times'], goal: 20, val: (_g, t) => t.wall ?? 0 },
  { id: 'rope', group: 2, name: ['Işığın ucunda', 'On a thread of light'], how: ['Işık ipiyle 10 düşüşten dön', 'Come back from 10 falls on the rope of light'], goal: 10, val: (_g, t) => t.rope ?? 0 },
  { id: 'lamps', group: 2, name: ['Lambadan lambaya', 'Lamp to lamp'], how: ['Yere değmeden 15 lamba geç', 'Pass 15 lamps without touching the ground'], goal: 15, val: (g) => g.lampRun.best },
  { id: 'glide', group: 2, name: ['Uzun süzülüş', 'Long glide'], how: ['Tek süzülüşte 120 metre git', 'Cover 120 metres in one glide'], goal: 120, unit: 'm', val: (_g, t) => t.far ?? 0 },
  { id: 'clean', group: 2, name: ['Tek nefeste', 'In one breath'], how: ['Bir tırmanışı baştan sona hiç düşmeden bitir', 'Finish a climb from the first lantern without a fall'], goal: 1, val: (_g, t) => t.clean ?? 0 },
  { id: 'hard', group: 2, name: ['Dar basamaklar', 'Narrow steps'], how: ['Üç tırmanışı Zor seviyede bitir', 'Finish three climbs on Hard'], goal: 3, val: (_g, t) => t.hard ?? 0 },
  { id: 'drive', group: 3, name: ['Şehir içi', 'City driver'], how: ['Arabayla 25 km git', 'Drive 25 km'], goal: 25, unit: 'km', val: (_g, t) => (t.drive ?? 0) / 1000 },
  { id: 'cars', group: 3, name: ['Anahtarlık', 'Bunch of keys'], how: ['Beş farklı model kullan', 'Drive five different models'], goal: 5, val: (_g, t) => bits(t.cars ?? 0) },
  { id: 'stunt', group: 3, name: ['Zincirleme', 'Chain reaction'], how: ['Tek zincirde 1000 puan yap', 'Score 1000 points in one chain'], goal: 1000, val: (g) => g.stunts.best },
  { id: 'post', group: 3, name: ['Kapıdan kapıya', 'Door to door'], how: ['Üç posta turu bitir', 'Finish three post rounds'], goal: 3, val: (g) => g.jobs.tally.post.n },
  { id: 'taxi', group: 3, name: ['Nereye?', 'Where to?'], how: ['Üç yolcu vardiyası bitir', 'Finish three passenger shifts'], goal: 3, val: (g) => g.jobs.tally.taxi.n },
  { id: 'bail', group: 3, name: ['Omuz üstü', 'Over the shoulder'], how: ['50 km/sa üstünde arabadan atla (E)', 'Jump out of a car at more than 50 km/h (E)'], goal: 1, val: (_g, t) => t.bail ?? 0 },
  { id: 'smile', group: 3, name: ['Gülümse', 'Smile, please'], how: ['Üç hız kamerasına yakalan', 'Get caught by three speed cameras'], goal: 3, val: (_g, t) => t.smile ?? 0 },
  { id: 'slip', group: 3, name: ['Toz oldu', 'Gone in the dust'], how: ['Peşindeki polisi atlat', 'Shake off a patrol car that is after you'], goal: 1, val: (_g, t) => t.slip ?? 0 },
  { id: 'poles', group: 3, name: ['Belediye arıyor', 'The council is calling'], how: ['On direk devir', 'Knock over ten poles'], goal: 10, val: (_g, t) => t.poles ?? 0 },
  { id: 'wreck', group: 3, name: ['Sigorta karşılamıyor', 'Not covered'], how: ['Bir arabayı hurdaya çevir', 'Wreck a car'], goal: 1, val: (_g, t) => t.wreck ?? 0 },
];
export const GOLD = 18;
export class Feats {
  tally: Tally = {}; /** those already announced */ got = new Set<string>(); /** a save from before there were any: take stock without a fuss */ quiet = false; seen = 0;
  on: { got?: (f: Feat, n: number) => void } = {};
  private px = 0; private pz = 0; private hung = false; private roped = false; private leaps = 0; private glideFrom: [number, number] | null = null; private wrecked: unknown = null; private t = 0; private run = { id: '', fresh: false, falls: 0, top: 0, done: false };
  constructor(private g: Game) {}
  add(k: keyof Tally, n = 1) { this.tally[k] = (this.tally[k] ?? 0) + n; }
  value(f: Feat) { return f.id === 'places' ? this.seen : f.val(this.g, this.tally); }
  update(dt: number) {
    const g = this.g, P = g.player, D = g.drive, M = P.moves, t = this.tally, x = P.driving ? D.pos.x : P.pos.x, z = P.driving ? D.pos.z : P.pos.z;
    const d = Math.hypot(x - this.px, z - this.pz); this.px = x; this.pz = z; if (d < 1 + dt * 60 && d > 0) { if (g.trip.riding) { /* somebody else drives */ } else if (P.driving) this.add('drive', d); else if (P.biking) this.add('ride', d); else if (P.grounded) this.add('walk', d); }
    const h = !!M.hang, r = !!M.rope; if (h && !this.hung) this.add('hang'); this.hung = h; if (M.leaps > this.leaps) this.add('wall', M.leaps - this.leaps); this.leaps = M.leaps; if (r && !this.roped) this.add('rope'); this.roped = r;
    if (P.gliding) { this.glideFrom ??= [x, z]; const l = Math.hypot(x - this.glideFrom[0], z - this.glideFrom[1]); if (l > (t.far ?? 0) && l < 2000) t.far = l; } else this.glideFrom = null;
    if (P.driving && D.rig) { t.cars = (t.cars ?? 0) | (1 << D.rig.kind); if (D.rig.hp < 0.22 && this.wrecked !== D.rig) { this.wrecked = D.rig; this.add('wreck'); } if (D.rig.hp > 0.9 && this.wrecked === D.rig) this.wrecked = null; }
    this.climb(); if ((this.t -= dt) > 0) return; this.t = 0.5; const out = !g.rooms.inside;
    if (out && P.grounded && !P.driving) { const y = P.pos.y - g.hf.at(x, z); if (y > (t.high ?? 0)) t.high = y; } const H = g.atmo.hours; if (out && H >= 2 && H < 4) this.add('late', 0.5); if (out && g.atmo.weather.kind === 'storm' && !P.driving && d > 0.005) this.add('storm', 0.5); if (g.story.ending) t[g.story.ending] = 1;
    for (const f of FEATS) if (!this.got.has(f.id) && this.value(f) >= f.goal) { this.got.add(f.id); if (!this.quiet) { this.on.got?.(f, this.got.size); break; } } this.quiet = false;
  }
  /** falls on the way up a course */
  private climb() {
    const g = this.g, P = g.player, q = g.quest.active, R = this.run; if (!q || q.free) { return; }
    if (R.id !== q.id) { R.id = q.id; R.falls = 0; R.done = q.done; R.fresh = !q.done && q.lanterns.every((l) => !l.lit); R.top = P.pos.y; }
    if (P.grounded || P.moves.busy) { if (R.top - P.pos.y > 3.2) R.falls++; R.top = P.pos.y; } else R.top = Math.max(R.top, P.pos.y);
    if (q.done && !R.done) { R.done = true; if (EASE.level === 'hard') this.add('hard'); if (R.fresh && !R.falls) this.add('clean'); }
  }
}
