import * as THREE from 'three';
import type { Game } from './game';
import type { Walker } from './people';
import type { Animal } from '../world/wildlife';
import { Hunt } from './hunt';
import { Halos } from './fx';
import { plant, Stands, type Spot } from './enigma/world';
import { archMat, Geo } from '../world/geo';
import { ID } from '../world/heightfield';
import { CAT } from '../world/landmarks';
import { EVO_MAST } from '../world/evoluon';
import { bays } from '../world/busstation';
import { G } from '../render/globals';
import { FOOT } from '../world/roads';
import { clamp, damp } from '../core/noise';
import { touchMode } from '../core/touch-mode';
import { tx } from '../ui/text';

type Pair = [string, string];
export type TaleId = 'cat' | 'shadow' | 'cards' | 'tail' | 'count' | 'pies' | 'paces' | 'bottle';
export interface Tale { id: TaleId; name: Pair; by: string; place: string; x: number; z: number; pay: number; /** what the note says */ note: Pair; /** how it is done */ how: Pair; end: Pair }
export interface TaleSave { done: string[]; /** postcards already taken */ cards?: number[] }

/** Eight notes on eight boards. No two of them are played the same way: listen, wait for the sun, frame a picture, follow, count, balance, pace out, race a river. */
export const TALES: Tale[] = [
  { id: 'cat', name: ['Lodewijk kayıp', 'Lodewijk is missing'], by: 'Truus', place: 'Kleine Berg', x: 200, z: 486, pay: 30,
    note: ['KAYIP: Lodewijk. Turuncu, kibirli, sesi kendinden büyük. Dün gece havai fişek sesinden kaçtı. Uzağa gitmez ama kimseye de görünmez.', 'MISSING: Lodewijk. Orange, conceited, a voice bigger than himself. A bang scared him off last night. He never goes far, and he never lets anyone see him.'],
    how: ['Miyavlamasını dinle ve bul. Birkaç adım kala dur ve kıpırdama, o sana gelir. Sonra onu bu panoya getir. Depar atarsan küser.', 'Listen for his meow and find him. Stop a few steps away and keep still: he comes to you. Then lead him back to this board. Sprint, and he sulks.'],
    end: ['Lodewijk evde. Truus’a göre bütün geceyi seni aramakla geçirmiş.', 'Lodewijk is home. According to Truus he spent the whole night looking for you.'] },
  { id: 'shadow', name: ['Saat ikinin gölgesi', 'The shadow at two'], by: 'Hendrik', place: 'Evoluon', x: -1764, z: -150, pay: 30,
    note: ['Babam 1966’da burada çalıştı. Vasiyetinde tek satır var: “Teneke kutu, saat ikide kulenin gölgesinin bittiği yerde.” Dizlerim artık kazmaya izin vermiyor.', 'My father worked here in 1966. His will has one line: “The tin is where the shadow of the tower ends at two o’clock.” My knees no longer let me dig.'],
    how: ['Çanlı direğin gölgesini izle. Saat 14:00’te gölgenin ucunda dur ve kaz. Saati beklemeden [ ve ] tuşlarıyla ya da Menü › Dünya’dan ayarlayabilirsin.', 'Follow the shadow of the mast with the bells. At 14:00, stand at its very tip and dig. You can set the hour with [ and ] or in Menu › World instead of waiting.'],
    end: ['Kutuda bir uçan daire çizimi ve bir not vardı: “Hendrik, güneşe bakmayı öğrenmişsin.”', 'In the tin: a drawing of a flying saucer and a note. “Hendrik, so you learned to look at the sun.”'] },
  { id: 'cards', name: ['Üç kartpostal', 'Three postcards'], by: 'Yasmin', place: '18 Septemberplein', x: 232, z: 72, pay: 35,
    note: ['Kartpostalcıyım ve bileğimi kırdım. Üç kart eksik. Fotoğrafçı aranıyor, gözü olan yeter, makine sende.', 'I make postcards and I have broken my wrist. Three cards are missing. Photographer wanted: bring an eye, you have the camera.'],
    how: ['Fotoğraf makinesiyle (P) üç kare çek: Blob ile Lichttoren aynı karede, Flying Pins gece ışığında yakından, Catharina Kilisesi güneş alçaktayken.', 'Take three pictures with the camera (P): the Blob and the Lichttoren in one frame, the Flying Pins up close at night, and the Catharina church while the sun is low.'],
    end: ['Kartlar basıldı. Arkalarında küçük harflerle “foto: de lantaarnopsteker” yazıyor.', 'The cards are printed. On the back, in small type: “photo: de lantaarnopsteker”.'] },
  { id: 'tail', name: ['Bavullu adam', 'The man with somewhere to be'], by: 'Wijkagent Saar', place: 'Catharinaplein', x: 446, z: 440, pay: 35,
    note: ['Bir bey her akşam aynı saatte buradan geçiyor, sürekli arkasına bakıyor. Suç değil. Ama merak da suç değil.', 'A gentleman passes here every evening and keeps looking over his shoulder. That is no crime. Neither is being curious.'],
    how: ['Bavullu adamı fark ettirmeden sonuna kadar izle. Yavaşlarsa birazdan arkasına bakar: bir şeyin arkasına geç ya da uzakta kıpırdamadan dur.', 'Follow the man with the suitcase to the end without being noticed. When he slows down he is about to look round: get behind something, or stand still at a distance.'],
    end: ['Emekli fenerci, sökülen köprü lambasının yerine her akşam kendi fenerini asıyormuş. Saar raporuna “şüpheli ışık” yazdı.', 'A retired lamplighter. Every evening he hangs his own lantern where the old one was taken away. Saar’s report reads: “suspicious light”.'] },
  { id: 'count', name: ['Mila’nın ödevi', 'Mila’s homework'], by: 'Mila, 9', place: 'Fellenoord', x: 420, z: -262, pay: 25,
    note: ['Öğretmenim “şehrini say” dedi. Saydım ama kardeşim defterimi yedi. Gerçekten yedi. Yarın teslim.', 'My teacher said: “count your city”. I did, and then my little brother ate my notebook. He really did. It is due tomorrow.'],
    how: ['Dört soru var. Gidip gözünle say, sonra bu panoya dönüp cevapları yaz.', 'There are four questions. Go and count with your own eyes, then come back to this board and write the answers.'],
    end: ['Mila on üzerinden on aldı. Öğretmen altına yazmış: “Kardeşin iyi mi?”', 'Mila got a ten out of ten. Underneath, the teacher wrote: “Is your brother all right?”'] },
  { id: 'pies', name: ['Altı vlaai, bir kafa', 'Six vlaaien, one head'], by: 'Bakker Joost', place: 'Smalle Haven', x: 540, z: 505, pay: 35,
    note: ['Van Abbe’de altmışıncı yaş günü var, kuryem hasta, bisiklet sepeti kırık. Fenercilerin dengesi iyidir derler.', 'There is a sixtieth birthday by the Van Abbe, my courier is ill and the bicycle basket broke. They say lamplighters have good balance.'],
    how: ['Altı kutuyu başının üstünde Van Abbe’ye taşı. Ani dönme, fren ve zıplama kuleyi sallar. En az üçü sağlam varmalı.', 'Carry six boxes on your head to the Van Abbe. Sharp turns, hard stops and jumps make the tower sway. At least three have to arrive.'],
    end: ['Doğum günü kurtuldu. Joost sana iş teklif etti, kafana ise ayrı bir sözleşme.', 'The birthday is saved. Joost offers you a job, and your head a separate contract.'] },
  { id: 'paces', name: ['Dedenin adımları', 'Grandfather’s paces'], by: 'Femke', place: 'Stadswandelpark', x: 640, z: 1610, pay: 30,
    note: ['Dedem bir gözlük kutusu gömmüş ve yolunu bir peçeteye yazmış. Yön duygusu iyiydi, el yazısı değil.', 'My grandfather buried a spectacle case and wrote the way on a napkin. His sense of direction was good. His handwriting was not.'],
    how: ['Panodan başla. Haritanın N harfi kuzeyi gösterir. Adım sayacı her durduğunda sıfırlanır. Son noktada kaz.', 'Start at this board. The N on the small map is north. The pace counter starts again whenever you stop. Dig at the last spot.'],
    end: ['Kutuda gözlük yoktu, iki kişilik bir vals bileti vardı. Femke büyükannesini aradı.', 'No spectacles in the case, but a ticket for two to a waltz evening. Femke called her grandmother.'] },
  { id: 'bottle', name: ['Dommel’den mektup', 'A letter from the Dommel'], by: 'Onbekend', place: 'Van Abbe, Dommel', x: 668, z: 738, pay: 30,
    note: ['Her gün buradan bir şişe geçiyor. İçinde kâğıt var. Ben yüzemem, sen?', 'Every day a bottle floats past here. There is paper in it. I cannot swim. Can you?'],
    how: ['Şişe akıntıyla kuzeye gider ve yüzerek yetişemezsin. Kıyıdan koşup önüne geç, sonra suda ya da köprüde bekleyip yakala.', 'The bottle drifts north and is faster than you can swim. Run ahead along the bank, then wait for it in the water or under a bridge and catch it.'],
    end: ['Kâğıtta tek cümle: “Bunu bulduysan şehir hâlâ akıyor demektir.” Arkasında 1974 yazıyor.', 'One sentence on the paper: “If you found this, the city is still flowing.” On the back: 1974.'] }
];
export const QUESTIONS: { q: Pair; a: () => number }[] = [
  { q: ['Flying Pins’te kaç sarı lobut var?', 'How many yellow pins are there at the Flying Pins?'], a: () => 10 },
  { q: ['18 Septemberplein’de kaç beyaz kabuk var?', 'How many white shells stand on 18 Septemberplein?'], a: () => 2 },
  { q: ['Neckerspoel’de kaç harfli peron var?', 'How many platforms with a letter does Neckerspoel have?'], a: () => bays.length },
  { q: ['İstasyon meydanı ile Markt’ta toplam kaç bronz adam var?', 'How many bronze men are there on the station square and the Markt together?'], a: () => 3 }
];

const V = () => new THREE.Vector3(), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), UP = V().set(0, 1, 0);
const WALKS = new Set<number>([ID.plaza, ID.tiles, ID.klinker, ID.concrete, ID.gravel, ID.dirt]);
const metres = (d: number) => (d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(1) + ' km');

/** cheapest way over the ground on a one-metre grid; `cost` below 0 means closed */
export function trail(ax: number, az: number, bx: number, bz: number, cost: (x: number, z: number) => number, pad = 60): [number, number][] {
  const x0 = Math.floor(Math.min(ax, bx) - pad), z0 = Math.floor(Math.min(az, bz) - pad), W = Math.ceil(Math.abs(ax - bx) + pad * 2), H = Math.ceil(Math.abs(az - bz) + pad * 2), N = W * H, D = new Float32Array(N).fill(1e9), F = new Int32Array(N).fill(-1), C = new Float32Array(N).fill(NaN);
  const c = (i: number) => (Number.isNaN(C[i]) ? (C[i] = cost(x0 + (i % W), z0 + Math.floor(i / W))) : C[i]), at = (x: number, z: number) => (Math.round(z) - z0) * W + Math.round(x) - x0, s = at(ax, az), t = at(bx, bz), Q: number[][] = [[s]]; D[s] = 0;
  // buckets by whole metres: costs are at least 1
  for (let k = 0; k < Q.length; k++) for (const i of Q[k] ?? []) {
    if (D[i] < k - 1e-3 || i === t) continue; const x = i % W, z = Math.floor(i / W);
    for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { if (x + u < 0 || z + v < 0 || x + u >= W || z + v >= H) continue; const j = (z + v) * W + x + u, q = c(j); if (q < 0) continue; const d = D[i] + q * (u && v ? 1.414 : 1); if (d < D[j] - 1e-3) { D[j] = d; F[j] = i; (Q[Math.floor(d)] ??= []).push(j); } }
  }
  if (F[t] < 0) return []; const o: [number, number][] = []; for (let i = t; i >= 0; i = F[i]) o.push([x0 + (i % W), z0 + Math.floor(i / W)]); o.reverse();
  // a person does not walk in steps of 45 degrees
  for (let r = 0; r < 5; r++) for (let i = 1; i < o.length - 1; i++) { const x = (o[i - 1][0] + o[i][0] * 2 + o[i + 1][0]) / 4, z = (o[i - 1][1] + o[i][1] * 2 + o[i + 1][1]) / 4; if (cost(Math.round(x), Math.round(z)) >= 0) o[i] = [x, z]; }
  return o;
}

/** what goes on while one of the notes is being followed */
interface Run { update(dt: number): void; line: string; prompt?(): string | null; stop?(): void; photo?(): string }

/** a wooden board with a little roof, papers and drawing pins */
function board(g: Geo) {
  g.solid = false; g.use('wood', 0x5b4632); for (const s of [-1, 1]) g.box(s * 0.62, 0, 0, 0.09, 1.95, 0.09, { bevel: 0.01 }); g.box(0, 0.86, 0, 1.18, 0.9, 0.035); g.use('wood', 0x453525); for (const y of [0.82, 1.74]) g.box(0, y, 0, 1.24, 0.06, 0.07, { bevel: 0.006 });
  for (const s of [-1, 1]) g.with(0, 1.99, s * 0.13, 0, () => g.box(0, -0.0125, 0, 1.55, 0.025, 0.32, { bevel: 0.005 }), s * 0.5);
  const P: [number, number, number, number, number, number][] = [[-0.36, 1.2, 0.3, 0.42, 0.05, 0xf1ead8], [0.02, 1.26, 0.26, 0.34, -0.07, 0xf0d98a], [0.36, 1.18, 0.3, 0.4, 0.03, 0xe9e4da], [-0.02, 0.92, 0.3, 0.24, 0.04, 0xcfe0dc], [0.37, 0.91, 0.22, 0.2, -0.08, 0xe6b9a4], [-0.38, 0.92, 0.2, 0.2, -0.05, 0xf4efe2]];
  for (const [x, y, w, h, r, c] of P) g.with(x, y + h / 2, 0.021, 0, () => { g.use('plaster', c); g.box(0, -h / 2, 0, w, h, 0.003); g.use('plaster', 0x6a6358); for (let k = 0; k < Math.floor(h / 0.06) - 1; k++) g.box(-w * 0.06 * (k % 3), h / 2 - 0.09 - k * 0.055, 0.002, w * (0.74 - 0.12 * (k % 3)), 0.009, 0.002); g.use('metal', 0xb3392e); g.sphere(0, h / 2 - 0.02, 0.005, 0.011, 8); }, 0, r);
}

export class Tales {
  list: (Spot & { t: Tale })[] = []; done = new Set<string>(); cards = new Set<number>(); on: Tale | null = null; run: Run | null = null; private stands: Stands | null = null; private late: string[] = [];
  ev: { open?: (t: Tale) => void; store?: () => void; won?: (t: Tale) => void } = {};
  constructor(readonly g: Game) {}
  load(s?: Partial<TaleSave>) { this.done = new Set((Array.isArray(s?.done) ? s!.done : []).filter((id) => TALES.some((t) => t.id === id))); this.cards = new Set((Array.isArray(s?.cards) ? s!.cards : []).filter((k) => k >= 0 && k < 3)); }
  save(): TaleSave { return { done: [...this.done], cards: [...this.cards] }; }
  say(a: string, b: string) { this.late.push(tx(a, b)); }
  start(t: Tale) { this.stop(); this.on = t; const s = this.list.find((q) => q.t === t)!; this.run = MAKE[t.id](this, s); if (!this.run) { this.on = null; this.say('Şu an olmuyor, birazdan yine dene.', 'Not possible right now, try again in a moment.'); } }
  /** the way shown on the map belongs to the note and goes with it */
  lead(x: number, z: number, label: string) { this.pin = this.g.route.pin = { x, z, label }; } private pin: Game['route']['pin'] = null;
  stop() { this.run?.stop?.(); this.run = null; this.on = null; if (this.pin && this.g.route.pin === this.pin) this.g.route.pin = null; this.pin = null; }
  finish() { const t = this.on; if (!t) return; const first = !this.done.has(t.id); this.done.add(t.id); if (t.id === 'cards') this.cards.clear(); this.stop(); if (first) this.g.wallet.earn(t.pay); this.g.snd?.found(); this.ev.won?.(t); this.ev.store?.(); }
  fail(a: string, b: string) { this.stop(); this.say(a, b); this.g.snd?.thud(); }
  /** a picture was taken; what the photographer hears about it */
  photo() { return this.on?.id === 'cards' ? this.run?.photo?.() ?? '' : ''; }
  get line() { const r = this.run; return r && !this.g.rooms.inside ? r.line : ''; }
  approach(s: Spot) { return V().set(s.x + Math.sin(s.yaw) * 1.4, s.y + 0.08, s.z + Math.cos(s.yaw) * 1.4); }
  prompt(): string | null {
    const g = this.g, P = g.player, h = g.hpos; if (g.rooms.inside) return null; const can = !P.biking && !P.driving && P.grounded && !g.scooters.riding; if (can) for (const s of this.list) if (Math.hypot(s.x - h.x, s.z - h.z) < 1.8 && Math.abs(s.y - h.y) < 1.3) { if (g.input.enabled && g.input.hit('KeyE')) { this.ev.open?.(s.t); return null; } return (this.done.has(s.t.id) ? '✓ ' : '') + tx('Pano · ', 'Notice board · ') + tx(...s.t.name); }
    return this.run?.prompt?.() ?? null;
  }
  update(dt: number) {
    const g = this.g; if (!this.stands) { for (const t of TALES) this.list.push({ t, ...plant(g, t.x, t.z) }); this.stands = new Stands(g, this.list, board, [1.35, 2, 0.12], 'board'); }
    this.stands.update(!g.rooms.inside); if (this.late.length && g.input.enabled && !g.still) g.quest.on.toast?.(this.late.shift()!); if (this.run && g.input.enabled && !g.rooms.inside && !g.rooms.busy) this.run.update(dt);
  }
}

const place = (m: THREE.Object3D, x: number, y: number, z: number, h = 0) => { m.position.set(x, y, z); m.rotation.set(0, h, 0); };
const thing = (g: Game, build: (b: Geo) => void) => { const b = new Geo(); b.solid = false; b.sleek = true; build(b); const m = new THREE.Mesh(Geo.mk(b.arch), archMat()); m.castShadow = m.receiveShadow = true; g.scene.add(m); return m; };
const use = (g: Game) => g.input.enabled && g.input.hit('KeyE');
const afoot = (g: Game) => !g.player.biking && !g.player.driving && !g.scooters.riding && !g.trip.riding;

const MAKE: Record<TaleId, (T: Tales, s: Spot) => Run | null> = {
  /** heard before he is seen; then he follows where you walked */
  cat(T, s) {
    const g = T.g, W = g.wildlife, all = Hunt.places(g.hf, s.x, s.z, Math.floor(Math.random() * 1e9)).filter(([x, z]) => Math.hypot(x - s.x, z - s.z) > 55 && Math.hypot(x - s.x, z - s.z) < 130); if (!all.length) return null;
    let k = 0, say = 1, mode: 'hide' | 'follow' | 'run' = 'hide', still = 0; const A: Animal = W.adopt('cat', all[0][0], all[0][1], [1.5, 0.9, 0.5]), crumbs: THREE.Vector3[] = [];
    const go = (x: number, z: number, v: number, dt: number) => { const dx = x - A.x, dz = z - A.z, d = Math.hypot(dx, dz); if (d < 0.05) return true; const a = Math.atan2(dx, dz); A.yaw += wrap(a - A.yaw) * Math.min(1, dt * 8); const q = Math.min(d, v * dt); A.x += (dx / d) * q; A.z += (dz / d) * q; A.v = v; return d < 0.35; };
    return {
      line: '', stop: () => W.release(A),
      update(dt) {
        const h = g.hpos, d = Math.hypot(A.x - h.x, A.z - h.z), sp = Math.hypot(g.player.vel.x, g.player.vel.z); A.v = 0;
        if (mode === 'run') { const p = all[k]; if (go(p[0], p[1], 6.5, dt)) mode = 'hide'; }
        else if (mode === 'hide') {
          if ((d < 3.4 && sp > 1.5) || (d < 9 && !afoot(g))) { k = (k + 1) % all.length; mode = 'run'; crumbs.length = 0; T.say('Ürktü! Bir dahaki sefere birkaç adım kala dur.', 'You scared him! Next time stop a few steps away.'); g.snd?.at('cat', A.x, A.y, A.z, 1.4); }
          else if (d < 9 && sp < 0.3 && Math.abs(A.y - h.y) < 2) { still += dt; if (still > 1.2 && d > 1.1) go(h.x, h.z, 1.3, dt); if (d <= 1.2) { still = 0; mode = 'follow'; crumbs.length = 0; g.snd?.at('cat', A.x, A.y, A.z, 1); T.say('Elini kokladı. Şimdi panoya yürü, peşinden gelir.', 'He sniffed your hand. Walk to the board and he will follow.'); T.lead(s.x, s.z, 'Lodewijk'); } } else still = 0;
        } else {
          const l = crumbs[crumbs.length - 1]; if (!l || l.distanceTo(h) > 0.8) crumbs.push(h.clone());
          if (d < 12 && sp > 7.6) { still += dt; if (still > 0.7) { still = 0; mode = 'hide'; all[k] = [A.x, A.z]; T.say('Depar atınca küstü ve oturdu. Yanına dön.', 'He sulks and sits down when you sprint. Go back to him.'); } } else still = 0;
          if (d > 1.6) { while (crumbs.length > 1 && Math.hypot(crumbs[0].x - A.x, crumbs[0].z - A.z) < 0.5) crumbs.shift(); if (crumbs[0]) go(crumbs[0].x, crumbs[0].z, clamp(d * 1.5, 1, 7.4), dt); }
          if (d > 45) { mode = 'hide'; all[k] = [A.x, A.z]; T.say('Onu geride bıraktın. Bekliyor.', 'You left him behind. He is waiting.'); }
          if (Math.hypot(A.x - s.x, A.z - s.z) < 3.4) { T.finish(); return; }
        }
        if ((say -= dt) < 0 && mode !== 'run') { say = mode === 'follow' ? 7 : 2.6 + Math.random() * 1.6; g.snd?.at('cat', A.x, A.y + 0.3, A.z, 1.6); }
        this.line = mode === 'follow' ? tx(`Lodewijk peşinde · pano ${metres(Math.hypot(s.x - h.x, s.z - h.z))}`, `Lodewijk is following · board ${metres(Math.hypot(s.x - h.x, s.z - h.z))}`) : d < 9 ? tx('Çok yakında. Dur ve bekle', 'Very close. Stop and wait') : tx('Miyavlamayı dinle', 'Listen for the meow');
      }
    };
  },
  /** the tip of a shadow is a place only at one moment */
  shadow(T) {
    const g = T.g, top = g.hf.at(EVO_MAST.x, EVO_MAST.z + 3) + 67.5, ends = { x: 0, z: 0 }; let wrong = 0;
    const tip = () => { const d = G.uSunDir.value, k = (top - g.hf.at(EVO_MAST.x, EVO_MAST.z)) / Math.max(0.08, d.y); ends.x = EVO_MAST.x - d.x * k; ends.z = EVO_MAST.z - d.z * k; return ends; };
    return {
      line: '',
      update(dt) { wrong -= dt; const h = g.atmo.hours, m = Math.floor((h % 1) * 60); this.line = tx('Saat 14:00’te gölgenin ucu', 'The tip of the shadow at 14:00') + ` · ${tx('şimdi', 'now')} ${String(Math.floor(h)).padStart(2, '0')}:${String(m).padStart(2, '0')}`; },
      prompt() {
        const H = g.hpos, t = tip(), d = Math.hypot(H.x - t.x, H.z - t.z), h = g.atmo.hours; if (!afoot(g) || !g.player.grounded || Math.hypot(H.x - EVO_MAST.x, H.z - EVO_MAST.z) > 150 || Math.hypot(H.x - EVO_MAST.x, H.z - EVO_MAST.z) < 12 || h < 6 || h > 20 || wrong > 0) return null;
        if (use(g)) { g.player.interactT = 0.9; if (Math.abs(h - 14) < 0.4 && d < 4.5) T.finish(); else { wrong = 1.6; if (Math.abs(h - 14) >= 0.4) T.say('Saat iki değil. Gölge şimdi başka yeri gösteriyor.', 'It is not two o’clock. The shadow points somewhere else now.'); else T.say(`Yalnız toprak. Gölgenin ucu ${d < 12 ? 'çok yakın' : 'başka yerde'}.`, `Only soil. The tip of the shadow is ${d < 12 ? 'very near' : 'somewhere else'}.`); } return null; }
        return tx('Burayı kaz', 'Dig here');
      }
    };
  },
  /** three frames, judged by what is in them */
  cards(T) {
    const g = T.g, p = V(), f = V(), names: Pair[] = [['Blob ve Lichttoren', 'Blob and Lichttoren'], ['Flying Pins, gece', 'Flying Pins at night'], ['Kilise, alçak güneş', 'Church, low sun']];
    const sees = (x: number, y: number, z: number, lo: number, hi: number, room: number) => { p.set(x, g.hf.at(x, z) + y, z); const c = g.cam, d = c.position.distanceTo(p); if (d < lo || d > hi) return false; f.copy(p).sub(c.position).normalize(); const hit = g.ph.raycast(c.position, f, d); if (hit && hit.dist < d - room) return false; p.project(c); return p.z < 1 && Math.abs(p.x) < 0.92 && Math.abs(p.y) < 0.92; };
    return {
      line: '', update() { this.line = tx('Kartpostallar', 'Postcards') + ` ${T.cards.size} / 3 · ` + names.filter((_, i) => !T.cards.has(i)).map((n) => tx(...n)).join(' · '); },
      photo() {
        const h = g.atmo.hours, low = G.uSunDir.value.y < 0.36 && G.uNight.value < 0.55, got = [sees(173, 12, 95, 20, 260, 45) && sees(117, 34, 110, 30, 330, 45), (h > 21 || h < 5.5) && sees(494, 3, -405, 6, 45, 14), low && sees(CAT.x + 8, 38, CAT.z, 25, 300, 40)];
        const k = got.findIndex((v, i) => v && !T.cards.has(i)); if (k < 0) return tx('Kartpostal olmadı: kadraja ya da saate bak', 'Not a postcard yet: check the frame or the hour');
        T.cards.add(k); T.ev.store?.(); if (T.cards.size === 3) { setTimeout(() => T.finish(), 50); return tx('Üçüncü kartpostal tamam', 'That is the third postcard'); } return tx('Kartpostal oldu: ', 'A postcard: ') + tx(...names[k]);
      }
    };
  },
  /** stay far enough, and be a passer-by when he turns */
  tail(T, s) {
    const g = T.g, hf = g.hf, a = plant(g, s.x + 14, s.z + 10), b = plant(g, 560, 720), wall = (x: number, z: number) => [[2, 0], [-2, 0], [0, 2], [0, -2]].some(([u, v]) => hf.id(x + u, z + v) === ID.building);
    // he keeps to the footpaths of the map: they go round walls and benches
    const known = new Set<string>(); for (const e of g.traffic.roads.near((a.x + b.x) / 2, (a.z + b.z) / 2, 320, (q) => q.k === FOOT)) for (let k = 1; k < e.D.length; k++) { const n = Math.ceil(e.D[k] - e.D[k - 1]) || 1; for (let j = 0; j <= n; j++) { const x = Math.round(e.P[k * 2 - 2] + ((e.P[k * 2] - e.P[k * 2 - 2]) * j) / n), z = Math.round(e.P[k * 2 - 1] + ((e.P[k * 2 + 1] - e.P[k * 2 - 1]) * j) / n); for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) known.add(x + u + ',' + (z + v)); } }
    const L = trail(a.x, a.z, b.x, b.z, (x, z) => { const i = hf.id(x, z); if (i === ID.building || i === ID.water || i === ID.rail || hf.water(x, z) > hf.at(x, z) || Math.abs(hf.at(x + 1, z) - hf.at(x, z)) > 0.6 || Math.abs(hf.at(x, z + 1) - hf.at(x, z)) > 0.6) return -1; if (known.has(x + ',' + z)) return 1; return 3 + (WALKS.has(i) ? 1 : i === ID.asphalt || i === ID.cycle ? 4 : i === ID.cycletile ? 2 : 3) + (wall(x, z) ? 2 : 0); }); if (L.length < 80) return null;
    const w: Walker = g.people.recruit('elder', L[0][0], L[0][1], 0), eye = V(), to = V(); let i = 1, next = 11, act: 'go' | 'slow' | 'look' = 'go', t = 0, sus = 0, lost = 0, here = 0; w.pace = 1.4; w.data.hold = 'trolley'; let ring = 0;
    w.data.play = (q: Walker, dt: number) => {
      const D = q.data; q.y = damp(q.y, hf.at(q.x, q.z), 14, dt); if (i >= L.length || act !== 'go' || !g.input.enabled) { q.v = damp(q.v, 0, 7, dt); const back = act === 'look' && i > 1 ? Math.atan2(L[i - 2][0] - q.x, L[i - 2][1] - q.z) : q.h; q.h += clamp(wrap(back - q.h), -5 * dt, 5 * dt); D.sp = 0; g.people.act(q, 'idle', 0.25); return; }
      while (i < L.length - 1 && Math.hypot(L[i][0] - q.x, L[i][1] - q.z) < 1.2) i++; const dx = L[i][0] - q.x, dz = L[i][1] - q.z, d = Math.hypot(dx, dz); if (d < 0.6 && i === L.length - 1) { i++; return; } let h = Math.atan2(dx, dz);
      for (const o of [0, 0.5, -0.5, 1, -1]) { const u = q.x + Math.sin(h + o) * 0.9, v = q.z + Math.cos(h + o) * 0.9; if (g.people.free(u, v, 0.3) && hf.id(u, v) !== ID.building) { h += o; break; } }
      q.h += clamp(wrap(h - q.h), -4 * dt, 4 * dt); q.v = damp(q.v, 1.8, 4, dt); q.x += Math.sin(q.h) * q.v * dt; q.z += Math.cos(q.h) * q.v * dt; D.sp = q.v; D.talk = 0; g.people.act(q, 'walk', 0.22);
    };
    return {
      line: '', stop() { delete w.data.play; w.mode = 'idle'; w.data.home = w.h; w.data.stay = 4; },
      update(dt) {
        const h = g.hpos, d = Math.hypot(w.x - h.x, w.z - h.z), sp = Math.hypot(g.player.vel.x, g.player.vel.z); if (!g.people.walk.includes(w)) return T.fail('Onu kaybettin. Yarın yine geçer.', 'You lost him. He passes again tomorrow.');
        if (ring < 6) { const o = Math.floor(ring); ring += dt * 0.7; if (Math.floor(ring) !== o) g.fx.ring(w.x, w.y, w.z, 1.6, 0xffc46b); }
        t += dt; if (act === 'go' && t > next) { act = 'slow'; t = 0; } else if (act === 'slow' && t > 1.1) { act = 'look'; t = 0; } else if (act === 'look' && t > 2.8) { act = 'go'; t = 0; next = 9 + Math.random() * 8; }
        let seen = false; if (act === 'look' && t > 0.45 && d < 38) { const a = wrap(Math.atan2(h.x - w.x, h.z - w.z) - w.h); if (Math.abs(a) < 1.1) { eye.set(w.x, w.y + 1.6, w.z); to.set(h.x, h.y + 1.2, h.z).sub(eye); const D = to.length(), hit = g.ph.raycast(eye.addScaledVector(to.normalize(), 0.5), to, D - 1); seen = !hit && (sp > 0.5 || d < 10 || !afoot(g)); } }
        sus = clamp(sus + (seen ? 0.55 : d < 4.5 ? 0.4 : -0.03) * dt, 0, 1); lost = d > 75 ? lost + dt : 0; if (sus >= 1) return T.fail('Seni fark etti ve bir taksiye bindi. Panodan yeniden deneyebilirsin.', 'He noticed you and took a taxi. You can try again from the board.'); if (lost > 10) return T.fail('Gözden kaybettin. Panodan yeniden deneyebilirsin.', 'You lost sight of him. You can try again from the board.');
        if (i >= L.length) { here += dt; if (d < 30 && here > 2) { g.fx.ring(w.x, w.y, w.z, 2.4, 0xffc46b); g.fx.burst(w.x, w.y + 1.3, w.z, 24, 0xffc46b, 1.6); T.finish(); return; } }
        this.line = (act === 'slow' ? tx('Yavaşladı, saklan', 'He slows down, hide') : act === 'look' ? tx('Arkasına bakıyor', 'He is looking round') : tx('Peşinde kal', 'Stay behind him')) + ` · ${Math.round(d)} m · ${tx('şüphe', 'suspicion')} ${Math.round(sus * 100)}%`;
      }
    };
  },
  count: () => ({ update() {}, get line() { return tx('Mila’nın dört sorusu: say, sonra panoya yaz', 'Mila’s four questions: count, then write them on the board'); } }),
  /** a tower of boxes that remembers every sudden move */
  pies(T) {
    const g = T.g, N = 6, aim = plant(g, 585, 850), b = new Geo(); b.solid = false; b.sleek = true; b.use('plaster', 0xf2ece0); b.box(0, 0, 0, 0.36, 0.1, 0.36, { bevel: 0.008 }); b.use('plaster', 0xc04a34); b.box(0, 0.004, 0, 0.364, 0.092, 0.05); b.box(0, 0.004, 0, 0.05, 0.092, 0.364); b.box(0, 0.1, 0, 0.05, 0.004, 0.362);
    const M = new THREE.InstancedMesh(Geo.mk(b.arch), archMat(), N), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), ONE = V().set(1, 1, 1), p = V(), crown = V(); M.castShadow = true; M.frustumCulled = false; g.scene.add(M);
    const fall: { p: THREE.Vector3; v: THREE.Vector3; r: number }[] = []; let left = N, sx = 0, sz = 0, vx = 0, vz = 0, px = 0, pz = 0, safe = 1, vy = 0; T.lead(aim.x, aim.z, 'Van Abbe');
    return {
      line: '', stop() { M.removeFromParent(); M.dispose(); },
      update(dt) {
        dt = Math.min(dt, 0.04); const P = g.player, h = g.hpos; if (!afoot(g)) return T.fail('Kule tekerlek üstünde durmaz. Joost yenilerini hazırlıyor.', 'A tower does not stand on wheels. Joost is making new ones.');
        const ax = clamp((P.vel.x - px) / dt, -30, 30), az = clamp((P.vel.z - pz) / dt, -30, 30); px = P.vel.x; pz = P.vel.z; const pace = Math.hypot(px, pz), wob = Math.max(0, pace - 7) * 2.6 * Math.sin(g.clock * 6.3);
        vx += (-ax * 0.115 - sx * 16 - vx * 1.5 + wob * 0.35) * dt; vz += (-az * 0.115 - sz * 16 - vz * 1.5 + wob * 0.25) * dt; sx += vx * dt; sz += vz * dt; safe -= dt; const s = Math.hypot(sx, sz), hit = P.grounded && vy < -4.2; vy = P.vel.y;
        if ((s > 0.2 || hit) && safe < 0 && left) { left--; safe = 1.1; const T0 = V().set(h.x + sx * 0.5, h.y + 1.85 + left * 0.1, h.z + sz * 0.5); fall.push({ p: T0, v: V().set(vx * 1.4 + px * 0.5, 0.8, vz * 1.4 + pz * 0.5), r: 0 }); sx *= 0.4; sz *= 0.4; vx *= 0.3; vz *= 0.3; g.snd?.thud(); }
        g.hero.boneWorld('head', crown).addScaledVector(P.vel, dt); crown.y += 0.235; for (let k = 0; k < left; k++) { const u = (k + 1) / N; p.set(crown.x + sx * u * u * 1.5, crown.y + k * 0.102, crown.z + sz * u * u * 1.5); q.setFromEuler(e.set(sz * u * 1.4, P.yaw, -sx * u * 1.4)); M.setMatrixAt(k, m.compose(p, q, ONE)); }
        let n = left; for (const f of fall) { const y = g.hf.at(f.p.x, f.p.z) + 0.02; if (f.p.y > y) { f.v.y -= 9.8 * dt; f.p.addScaledVector(f.v, dt); f.r += dt * 5; if (f.p.y < y) f.p.y = y; } M.setMatrixAt(n++, m.compose(f.p, q.setFromEuler(e.set(f.p.y > y ? f.r : Math.PI, f.r, 0)), ONE)); } M.count = n; M.instanceMatrix.needsUpdate = true;
        if (left < 3) return T.fail('Üçten az kaldı. Joost iç çekti ve fırını yeniden yaktı.', 'Fewer than three left. Joost sighed and lit the oven again.'); const d = Math.hypot(aim.x - h.x, aim.z - h.z); if (d < 5) { T.finish(); return; }
        this.line = `${tx('Kutu', 'Boxes')} ${left} / ${N} · ${tx('denge', 'balance')} ${Math.round(100 * clamp(1 - s / 0.2, 0, 1))}% · Van Abbe ${metres(d)}`;
      }
    };
  },
  /** north, east, and a counter for your steps */
  paces(T, s) {
    const g = T.g, hf = g.hf, ok = (x: number, z: number) => { const i = hf.id(x, z); return i !== ID.building && i !== ID.water && hf.water(x, z) < hf.at(x, z) && Math.abs(hf.at(x + 1, z) - hf.at(x, z)) < 0.5; }, dirs: [number, number, Pair][] = [[0, -1, ['kuzey', 'north']], [1, 0, ['doğu', 'east']], [0, 1, ['güney', 'south']], [-1, 0, ['batı', 'west']]];
    let legs: [number, number][] = [], X = 0, Z = 0; for (let k = 0; k < 900 && !legs.length; k++) { let x = s.x, z = s.z, o = -9, good = true; const L: [number, number][] = []; for (let j = 0; j < 4 && good; j++) { let a = Math.floor(Math.random() * 4); if (o >= 0) a = (o + (Math.random() < 0.5 ? 1 : 3)) % 4; o = a; const n = 14 + Math.floor(Math.random() * 28); for (let q = 1; q <= n; q++) { x += dirs[a][0]; z += dirs[a][1]; if (!ok(x, z)) good = false; } L.push([a, n]); } const i = hf.id(x, z); if (good && (i === ID.grass || i === ID.forest || i === ID.meadow) && Math.hypot(x - s.x, z - s.z) > 30) { legs = L; X = x; Z = z; } } if (!legs.length) return null;
    const text = legs.map(([a, n]) => `${n} ${tx(...dirs[a][2])}`).join(', '), from = V().copy(g.hpos); let rest = 0, wrong = 0;
    return {
      line: '', update(dt) { wrong -= dt; const h = g.hpos, sp = Math.hypot(g.player.vel.x, g.player.vel.z); rest = sp < 0.3 ? rest + dt : 0; const n = Math.round(Math.hypot(h.x - from.x, h.z - from.z)); if (rest > 1.2) from.copy(h); this.line = `${tx('Peçete', 'Napkin')}: ${text} · ${tx('adım', 'paces')} ${n}`; },
      prompt() {
        const h = g.hpos, d = Math.hypot(h.x - X, h.z - Z); if (!afoot(g) || !g.player.grounded || wrong > 0 || Math.hypot(h.x - s.x, h.z - s.z) > 170 || Math.hypot(h.x - s.x, h.z - s.z) < 4 || Math.hypot(g.player.vel.x, g.player.vel.z) > 1) return null;
        if (use(g)) { g.player.interactT = 0.9; if (d < 4) T.finish(); else { wrong = 1.6; T.say(d < 12 ? 'Toprak gevşek. Birkaç adım uzağındasın.' : d < 30 ? 'Yalnız kök. Yakın ama burası değil.' : 'Burada hiç kazılmamış. Panodan yeniden say.', d < 12 ? 'The soil is loose. You are a few paces off.' : d < 30 ? 'Only roots. Close, but not here.' : 'Nobody ever dug here. Count again from the board.'); } return null; }
        return tx('Burayı kaz', 'Dig here');
      }
    };
  },
  /** it is faster than you in the water, slower than you on the bank */
  bottle(T) {
    const g = T.g, hf = g.hf, wet = (x: number, z: number) => hf.water(x, z) > hf.at(x, z) + 0.2, room = (x: number, z: number) => { let n = 0; for (let k = 0; k < 8; k++) for (const r of [2, 4]) if (wet(x + Math.cos(k * 0.785) * r, z + Math.sin(k * 0.785) * r)) n++; return n; };
    const L = trail(700, 700, 895, 320, (x, z) => (wet(x, z) ? 1 + (16 - room(x, z)) * 0.4 : -1), 90); if (L.length < 60) return null;
    const M = thing(g, (b) => { b.use('metal', 0x2f6b4a); b.lathe([[0.001, 0], [0.075, 0.005], [0.08, 0.05], [0.08, 0.26], [0.032, 0.36], [0.032, 0.46], [0.04, 0.47], [0.04, 0.5], [0.001, 0.5]], 20); b.use('wood', 0xc79a63); b.cyl(0, 0.49, 0, 0.03, 0.034, 0.07, 12); b.use('plaster', 0xf3ead2); b.box(0, 0.1, 0.078, 0.09, 0.14, 0.01); }), halo = new Halos(1); halo.add(0, 0, 0, 0.7, 0xffe0a0, 0.5); g.scene.add(halo.mesh); M.scale.setScalar(1.25);
    let k = 0, u = 0; const x = () => L[k][0] + (L[k + 1][0] - L[k][0]) * u, z = () => L[k][1] + (L[k + 1][1] - L[k][1]) * u;
    return {
      line: '', stop() { M.removeFromParent(); M.geometry.dispose(); halo.mesh.removeFromParent(); },
      update(dt) {
        u += (3.9 * dt) / Math.max(0.2, Math.hypot(L[k + 1][0] - L[k][0], L[k + 1][1] - L[k][1])); while (u >= 1) { u--; if (++k >= L.length - 1) return T.fail('Şişe kanala doğru gitti. Yarın bir tane daha gelir.', 'The bottle is off towards the canal. Another one comes tomorrow.'); }
        const X = x(), Z = z(), y = hf.water(X, Z) + 0.02 * Math.sin(g.clock * 2.1), h = g.hpos; place(M, X, y - 0.02, Z, g.clock * 0.4); M.rotation.z = 1.05 + 0.12 * Math.sin(g.clock * 1.7); halo.mesh.position.set(X, y + 0.2, Z); const d = Math.hypot(h.x - X, h.z - Z);
        this.line = tx('Şişe', 'The bottle') + ` · ${Math.round(d)} m · ${tx('kalan yol', 'river left')} ${Math.round(((L.length - k) / L.length) * 100)}%`;
        if (d < 1.5 && Math.abs(h.y - y) < 2.2) T.finish();
      },
      prompt() { const h = g.hpos, d = Math.hypot(h.x - x(), h.z - z()); if (d > 3.4 || Math.abs(h.y - hf.water(x(), z())) > 3.2) return null; if (use(g)) { T.finish(); return null; } return tx('Şişeyi yakala', 'Catch the bottle'); }
    };
  }
};
