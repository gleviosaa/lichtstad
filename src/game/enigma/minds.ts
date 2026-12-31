import { Board, box, disc, fade, Grid, ground, halo, H, inBox, knob, L, mix, path, rng, say, seg, TAU, W, type C2, type Say } from './board';
import { pick, tx } from '../../ui/text';
type P2 = [number, number];

// ---------------------------------------------------------------- a lamp that spells
export const CODE: Record<string, string> = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..' }, WORD = 'DOMMEL';
export class Morse extends Board<{ w: string; bad: number }> {
  private t = -1; private slow = false; private was = false; constructor() { super({ w: '', bad: 0 }); this.busy = true; } get won() { return this.s.w === WORD; }
  /** moments at which the lamp goes on, and for how long */ private seq = (() => { const o: [number, number][] = []; let t = 0; for (const l of WORD) { for (const q of CODE[l]) { const d = q === '.' ? 1 : 3; o.push([t, d]); t += d + 1; } t += 3; } return { o, end: t + 5 }; })();
  private key0(i: number): P2 { return [70 + (i % 9) * 107.5, 470 + Math.floor(i / 9) * 52]; } stops(): P2[] { return [...Object.keys(CODE).map((_, i) => this.key0(i)), this.key0(26), [130, 60], [330, 60]]; }
  step(dt: number) { const u = this.slow ? 0.34 : 0.2; this.t += dt / u; if (this.t > this.seq.end) this.t = 0; const on = this.lit; if (on && !this.was) this.ping = (this.seq.o.find(([a, d]) => this.t >= a && this.t < a + d)?.[1] === 3 ? 'dah' : 'dit') + (this.slow ? '2' : ''); this.was = on; }
  private get lit() { return this.seq.o.some(([a, d]) => this.t >= a && this.t < a + d); }
  private type(l: string) { if (this.won) return; this.mark(); this.s.w += l; this.ping = 'tick'; if (this.s.w.length === WORD.length && !this.won) { this.s.w = ''; this.s.bad++; this.ping = 'bad'; } }
  down(x: number, y: number) { const i = Array.from({ length: 27 }, (_, k) => k).find((k) => inBox(x, y, ...this.key0(k), 100, 48)); if (i === 26) { this.mark(); this.s.w = this.s.w.slice(0, -1); } else if (i !== undefined) this.type(Object.keys(CODE)[i]); else if (inBox(x, y, 130, 60, 180, 56)) this.t = -2; else if (inBox(x, y, 330, 60, 180, 56)) this.slow = !this.slow; }
  key(k: string) { const m = /^Key([A-Z])$/.exec(k); if (m) this.type(m[1]); else if (k === 'Backspace') this.s.w = this.s.w.slice(0, -1); else return false; return true; }
  note() { return this.s.bad ? tx('Bu kelime değil. Kısa ve uzun ışıklara yeniden bak.', 'That is not the word. Watch the short and long flashes again.') : tx('Altı harf. Harfler arasında lamba biraz daha uzun susar.', 'Six letters. Between letters the lamp stays dark a little longer.'); }
  draw(c: C2) {
    ground(c, 'night'); const on = this.lit; box(c, 60, 130, 330, 290, 26, '#6b4527', '#3a2413', 6); box(c, 90, 160, 270, 170, 14, '#e2d2a8'); for (let i = 0; i < 9; i++) seg(c, 110 + i * 28, 300, 110 + i * 28, 316, 2, '#4a3418'); say(c, 'PCJJ  30,2 m', 225, 285, 19, '#4a3418'); if (on) halo(c, 225, 222, 230, '#ff9c3f', 1); disc(c, 225, 222, 38, on ? '#fff0c4' : '#4a3a2a', '#8c6a2f', 6); disc(c, 130, 375, 22, '#2a1a0e', '#c9a35c', 4); disc(c, 320, 375, 22, '#2a1a0e', '#c9a35c', 4);
    knob(c, tx('Baştan', 'Again'), 130, 60, 180, 52); knob(c, this.slow ? tx('Yavaş', 'Slow') : tx('Hızlı', 'Fast'), 330, 60, 180, 52, this.slow); for (let i = 0; i < 6; i++) { box(c, 470 + i * 84, 34, 72, 76, 8, '#efe4cb'); if (this.s.w[i]) say(c, this.s.w[i], 506 + i * 84, 74, 44, '#2b2417', 'center', 700); }
    Object.entries(CODE).forEach(([l, m], i) => { const x = 440 + (i % 4) * 138, y = 148 + Math.floor(i / 4) * 43; say(c, l, x, y, 25, '#ffd46b', 'center', 700); let X = x + 26; for (const q of m) { box(c, X, y - 4, q === '.' ? 8 : 22, 8, 4, '#f4efe4'); X += (q === '.' ? 8 : 22) + 6; } }); [...Object.keys(CODE), '⌫'].forEach((l, i) => knob(c, l, ...this.key0(i), 98, 45));
  }
}

// ---------------------------------------------------------------- four front doors
export const FOLK = { who: [['Jansen'], ['Smits'], ['De Wit'], ['Vos']], job: [['camcı', 'glassblower'], ['bekçi', 'watchman'], ['paketçi', 'packer'], ['çizimci', 'draughtsman']], pet: [['güvercin', 'pigeons'], ['kanarya', 'canary'], ['keçi', 'goat'], ['köpek', 'dog']] };
type V3 = number[][];
/** rows who/job/pet by house: which one lives there */ export const CLUES: [Say, (v: V3) => boolean][] = [
  [['Camcının evi Smits’in evinin hemen solunda.', 'The glassblower lives directly left of Smits.'], (v) => v[1].indexOf(0) + 1 === v[0].indexOf(1)],
  [['Keçi en sağdaki bahçede.', 'The goat is in the garden on the far right.'], (v) => v[2][3] === 2],
  [['Bekçi, güvercin besleyenin yanında oturur.', 'The watchman lives next to whoever keeps pigeons.'], (v) => Math.abs(v[1].indexOf(1) - v[2].indexOf(0)) === 1],
  [['Vos köpekten korkar ve köpekle komşu değildir.', 'Vos is afraid of the dog and does not live next to it.'], (v) => Math.abs(v[0].indexOf(3) - v[2].indexOf(3)) > 1],
  [['De Wit fabrikada kutu paketler.', 'De Wit packs boxes in the factory.'], (v) => v[0].indexOf(2) === v[1].indexOf(2)],
  [['Bekçiyi her sabah kendi kanaryası uyandırır.', 'The watchman is woken by the canary at home.'], (v) => v[1].indexOf(1) === v[2].indexOf(1)],
  [['Jansen’in evinde bir kanarya öter.', 'A canary sings in the Jansen house.'], (v) => v[0].indexOf(0) === v[2].indexOf(1)],
];
export class Village extends Board<{ v: V3; }> {
  constructor() { super({ v: [[-1, -1, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1]] }); }
  get won() { return this.s.v.every((r) => new Set(r).size === 4 && !r.includes(-1)) && CLUES.every(([, f]) => f(this.s.v)); }
  private xy(r: number, h: number): P2 { return [120 + h * 146, 356 + r * 68]; } stops(): P2[] { return [0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((h) => this.xy(r, h))); }
  down(x: number, y: number, right = false) { for (let r = 0; r < 3; r++) for (let h = 0; h < 4; h++) if (inBox(x, y, ...this.xy(r, h), 140, 62)) { this.mark(); this.s.v[r][h] = ((this.s.v[r][h] + 1 + (right ? 4 : 1)) % 5) - 1; this.ping = 'tick'; } }
  draw(c: C2) {
    ground(c, 'paper'); const D = ['#2c7a46', '#2f5d8a', '#b5332a', '#c98a2b'], N = [FOLK.who, FOLK.job, FOLK.pet]; for (let h = 0; h < 4; h++) { const x = 52 + h * 146; c.beginPath(); c.moveTo(x - 6, 150); c.lineTo(x + 68, 74); c.lineTo(x + 142, 150); c.fillStyle = '#7d3a28'; c.fill(); box(c, x + 98, 74, 18, 44, 0, '#7d3a28'); box(c, x, 150, 136, 156, 0, '#a5553c'); for (let k = 0; k < 9; k++) seg(c, x, 164 + k * 17, x + 136, 164 + k * 17, 1, '#0002'); box(c, x + 16, 216, 42, 90, 2, D[h]); box(c, x + 74, 214, 48, 50, 2, '#ffe2a0', '#fff', 5); seg(c, x + 98, 214, x + 98, 264, 4, '#fff'); box(c, x + 48, 106, 40, 32, 2, '#ffe2a0', '#fff', 4); }
    for (let r = 0; r < 3; r++) for (let h = 0; h < 4; h++) { const [x, y] = this.xy(r, h), v = this.s.v[r][h], dup = v >= 0 && this.s.v[r].filter((q) => q === v).length > 1; box(c, x - 69, y - 30, 138, 60, 8, v < 0 ? '#fffaf0' : dup ? '#f3b7ab' : '#ffe8b8', '#b09f78'); const n = v < 0 ? [tx('kim?', 'who?'), tx('işi?', 'job?'), tx('hayvanı?', 'pet?')][r] : N[r][v].length > 1 ? pick(N[r][v] as [string, string]) : N[r][v][0]; say(c, n, x, y + 1, 21, v < 0 ? '#b09f78' : '#33291a'); }
    let y = 50; for (const [s, f] of CLUES) { const w = L(s).split(' '), full = this.s.v.every((r) => !r.includes(-1)), ok = full && f(this.s.v); let l = ''; c.font = '600 19px "Instrument Sans", system-ui, sans-serif'; disc(c, 642, y, 5, full ? (ok ? '#2c7a46' : '#c22d20') : '#8d7f63'); for (const q of w) { if (c.measureText(l + q).width > 300) { say(c, l, 660, y, 19, '#33291a', 'left'); y += 26; l = ''; } l += q + ' '; } say(c, l, 660, y, 19, '#33291a', 'left'); y += 36; }
  }
}

// ---------------------------------------------------------------- who tells the truth
export const TALES: { q: Say; n: string[]; s: Say[]; a: number }[] = [
  { q: ['Feneri biri aldı. Yalnız BİR kişi doğru söylüyor. Feneri kim aldı?', 'One of them took the lantern. Only ONE person tells the truth. Who took it?'], n: ['Anna', 'Bram', 'Cees', 'Daan'], s: [['Bram aldı.', 'It was Bram.'], ['Daan aldı.', 'It was Daan.'], ['Ben almadım.', 'It was not me.'], ['Bram yalan söylüyor.', 'Bram is lying.']], a: 2 },
  { q: ['Çan sustu. Yalnız BİR kişi yalan söylüyor. Çanı kim susturdu?', 'Somebody silenced the bell. Only ONE person is lying. Who did it?'], n: ['Els', 'Fons', 'Guus', 'Hanna'], s: [['Ya Fons ya Guus.', 'It was Fons or Guus.'], ['Ne ben ne Guus.', 'Neither me nor Guus.'], ['Hanna yapmadı.', 'Hanna did not do it.'], ['Ya Guus ya ben.', 'It was Guus or me.']], a: 2 },
  { q: ['Kimi hep doğru, kimi hep yalan söyler. Doğru söyleyen kim?', 'Some always tell the truth, some always lie. Who tells the truth?'], n: ['Piet', 'Riet', 'Sjaan'], s: [['Üçümüz de yalancıyız.', 'All three of us are liars.'], ['İçimizde tam bir kişi doğru söyler.', 'Exactly one of us tells the truth.'], ['…', '…']], a: 1 },
];
export class Liars extends Board<{ r: number; bad: number }> {
  constructor() { super({ r: 0, bad: 0 }); } get won() { return this.s.r >= TALES.length; } private x(i: number) { const n = TALES[Math.min(2, this.s.r)].n.length; return 500 + (i - (n - 1) / 2) * 236; } stops(): P2[] { return TALES[Math.min(2, this.s.r)].n.map((_, i): P2 => [this.x(i), 420]); }
  down(x: number, y: number) { if (this.won || y < 120) return; const T = TALES[this.s.r], i = T.n.findIndex((_, k) => Math.abs(this.x(k) - x) < 110); if (i < 0) return; if (i === T.a) { this.s.r++; this.ping = 'good'; } else { this.s.r = 0; this.s.bad++; this.ping = 'bad'; } }
  note() { return this.s.bad && !this.s.r ? tx('Yanlış kişi. Söylentiler baştan başladı.', 'The wrong person. The talk starts all over.') : tx(`Olay ${Math.min(3, this.s.r + 1)} / 3`, `Case ${Math.min(3, this.s.r + 1)} / 3`); }
  draw(c: C2) {
    c.fillStyle = fade(c, 0, 0, 0, H, '#3a2030', '#160c16'); c.fillRect(0, 0, W, H); for (let i = 0; i < 6; i++) halo(c, 90 + i * 165, 130, 110, i % 2 ? '#ff7ab0' : '#ffb347', 0.35); box(c, 0, 500, W, 120, 0, '#4a2d18'); if (this.won) return; const T = TALES[this.s.r], COL = ['#c7543c', '#3f7fa8', '#5c8f55', '#a9833a'], q = L(T.q), m = q.indexOf('. ') + 1; say(c, q.slice(0, m || undefined), 500, 40, 25); const rest = m ? q.slice(m + 1) : ''; say(c, rest, 500, 78, 25, '#ffd46b');
    T.n.forEach((n, i) => { const x = this.x(i), w = L(T.s[i]).split(' '); box(c, x - 108, 130, 216, 130, 18, '#f4efe4'); c.beginPath(); c.moveTo(x - 14, 258); c.lineTo(x + 14, 258); c.lineTo(x, 284); c.fillStyle = '#f4efe4'; c.fill(); const ls: string[] = ['']; for (const v of w) { if ((ls[ls.length - 1] + v).length > 17) ls.push(''); ls[ls.length - 1] += v + ' '; } ls.forEach((l, k) => say(c, l.trim(), x, 195 + (k - (ls.length - 1) / 2) * 28, 22, '#2b2417')); disc(c, x, 356, 44, ['#ecc39c', '#c98f64', '#f0cfae', '#9a6a48'][i]); c.beginPath(); c.arc(x, 348, 46, Math.PI, 0); c.fillStyle = ['#5a3218', '#1c1614', '#d9ab4a', '#7a7a7a'][i]; c.fill(); disc(c, x - 15, 358, 4, '#22180f'); disc(c, x + 15, 358, 4, '#22180f'); c.beginPath(); c.arc(x, 370, 12, 0.2, Math.PI - 0.2); c.lineWidth = 3; c.strokeStyle = '#22180f'; c.stroke(); box(c, x - 62, 404, 124, 110, 30, COL[i]); knob(c, n, x, 556, 170, 56); });
  }
}

// ---------------------------------------------------------------- the horse on the paving stones
export const HOLES = [10, 19]; const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
export class Horse extends Board<{ p: number[] }> {
  g = new Grid(6, 5, 114, 158, 25); constructor() { super({ p: [] }); } get won() { return this.s.p.length === 30 - HOLES.length; } stops() { return this.g.stops; }
  to(i: number) { return KN.map(([a, b]) => [(i % 6) + a, Math.floor(i / 6) + b]).filter(([x, y]) => x >= 0 && y >= 0 && x < 6 && y < 5).map(([x, y]) => y * 6 + x).filter((j) => !HOLES.includes(j) && !this.s.p.includes(j)); }
  down(x: number, y: number) { const i = this.g.at(x, y), p = this.s.p; if (i < 0 || HOLES.includes(i)) return; if (p.length && !this.to(p[p.length - 1]).includes(i)) { const k = p.indexOf(i); if (k >= 0) { this.mark(); this.s.p = p.slice(0, k + 1); this.ping = 'tick'; } else this.ping = 'bad'; return; } this.mark(); p.push(i); this.ping = 'tick'; }
  note() { const p = this.s.p; return p.length && !this.won && !this.to(p[p.length - 1]).length ? tx(`${p.length} / 28 · at sıkıştı. Bir taşa dokunup oraya geri dön`, `${p.length} / 28 · the horse is stuck. Touch a stone to go back to it`) : tx(`${p.length} / 28 taş${p.length ? '' : ' · istediğin taştan başla'}`, `${p.length} / 28 stones${p.length ? '' : ' · start on any stone'}`); }
  draw(c: C2) {
    ground(c, 'slate'); const g = this.g, p = this.s.p, t = p.length ? this.to(p[p.length - 1]) : []; for (let i = 0; i < 30; i++) { const x = g.x(i), y = g.y(i), k = p.indexOf(i); if (HOLES.includes(i)) { disc(c, x, y, 50, '#2b343b', '#8b979e', 5); disc(c, x, y, 34, '#17405c'); disc(c, x, y, 14, '#8fc7e6'); continue; } box(c, x - 54, y - 54, 108, 108, 5, k >= 0 ? '#8a5f34' : (i + Math.floor(i / 6)) % 2 ? '#8b8f8d' : '#a5a8a3', t.includes(i) ? '#ffc46b' : '#0003', t.includes(i) ? 5 : 2); if (k >= 0) say(c, String(k + 1), x + 36, y - 38, 19, '#f7e9c5'); }
    path(c, p.map((i): P2 => [g.x(i), g.y(i)]), 5, '#ffd46b77'); if (p.length) { const i = p[p.length - 1], x = g.x(i), y = g.y(i); c.beginPath(); ([[-26, 42], [-18, 8], [-34, -4], [-30, -20], [-6, -34], [-2, -46], [8, -36], [26, -14], [28, 14], [24, 42]] as P2[]).forEach(([a, b], n) => (n ? c.lineTo(x + a, y + b) : c.moveTo(x + a, y + b))); c.closePath(); c.fillStyle = '#1d1511'; c.fill(); c.strokeStyle = '#f7e9c5'; c.lineWidth = 3; c.stroke(); disc(c, x - 8, y - 17, 4, '#f7e9c5'); }
  }
}

// ---------------------------------------------------------------- a picture that turned
export const TURNS: [number, number][] = [[4, 1], [0, 3], [8, 1], [2, 3], [5, 1], [6, 1], [1, 3]];
const spin4 = (v: number[], k: number, n: number) => { const a = Math.floor(k / 3) * 4 + (k % 3); for (let i = 0; i < n; i++) { const t = v[a]; v[a] = v[a + 4]; v[a + 4] = v[a + 5]; v[a + 5] = v[a + 1]; v[a + 1] = t; } return v; };
export class Quad extends Board<{ v: number[]; n: number }> {
  private z = 142; private ox = 216; private oy = 26; constructor() { super({ v: TURNS.reduce((v, [k, n]) => spin4(v, k, n), Array.from({ length: 16 }, (_, i) => i)), n: 0 }); } get won() { return this.s.v.every((v, i) => v === i); }
  hub(k: number): P2 { return [this.ox + ((k % 3) + 1) * this.z, this.oy + (Math.floor(k / 3) + 1) * this.z]; } stops() { return Array.from({ length: 9 }, (_, k) => this.hub(k)); }
  down(x: number, y: number, right = false) { for (let k = 0; k < 9; k++) if (Math.hypot(this.hub(k)[0] - x, this.hub(k)[1] - y) < 62) { this.mark(); spin4(this.s.v, k, right ? 3 : 1); this.s.n++; this.ping = 'tick'; return; } }
  note() { return tx(`${this.s.n} çevirme · ${this.s.v.filter((v, i) => v === i).length} / 16 yerinde`, `${this.s.n} turns · ${this.s.v.filter((v, i) => v === i).length} / 16 in place`); }
  private pic(c: C2) { const z = this.z * 4; c.fillStyle = fade(c, 0, 0, 0, z, '#16295c', '#e08a4f', '#2a2436'); c.fillRect(0, 0, z, z); const r = rng(6); for (let i = 0; i < 40; i++) disc(c, r() * z, r() * z * 0.42, 1 + r() * 2.4, '#fff'); disc(c, z * 0.8, z * 0.17, 34, '#ffe9ad'); disc(c, z * 0.8 + 14, z * 0.17 - 8, 30, '#1d2f60'); c.fillStyle = '#1a1c26'; c.fillRect(0, z * 0.78, z, z); c.beginPath(); c.ellipse(z / 2, z * 0.58, z * 0.42, z * 0.12, 0, 0, TAU); c.fillStyle = fade(c, 0, z * 0.46, 0, z * 0.7, '#e7ebee', '#6b757c'); c.fill(); c.beginPath(); c.ellipse(z / 2, z * 0.6, z * 0.42, z * 0.05, 0, 0, TAU); c.fillStyle = '#ffd684'; c.fill(); for (let i = 0; i < 12; i++) { const a = (i / 11 - 0.5) * z * 0.56; seg(c, z / 2 + a, z * 0.68, z / 2 + a * 0.62, z * 0.8, 6, '#aeb8bd'); } path(c, [[z * 0.1, z * 0.78], [z * 0.1, z * 0.5]], 8, '#0f1119'); for (let i = 0; i < 5; i++) seg(c, z * 0.1, z * (0.5 + i * 0.05), z * (0.03 + 0.005 * i), z * (0.45 + i * 0.05), 4, '#0f1119'); for (let i = 0; i < 9; i++) seg(c, i * 70, z * 0.88, i * 70 + 36, z * 0.88, 4, '#ffd68455'); say(c, 'EVOLUON 1966', z / 2, z * 0.94, 34, '#ffd684', 'center', 700); }
  draw(c: C2) { ground(c, 'wood'); const z = this.z; box(c, this.ox - 16, this.oy - 16, z * 4 + 32, z * 4 + 32, 8, '#d9ab4a', '#6f4c17', 4); this.s.v.forEach((v, i) => { const x = this.ox + (i % 4) * z, y = this.oy + Math.floor(i / 4) * z; c.save(); c.beginPath(); c.rect(x + 1, y + 1, z - 2, z - 2); c.clip(); c.translate(x - (v % 4) * z, y - Math.floor(v / 4) * z); this.pic(c); c.restore(); }); if (!this.won) for (let k = 0; k < 9; k++) { const [x, y] = this.hub(k); disc(c, x, y, 26, '#f4efe4', '#6f4c17', 4); say(c, '↺', x, y + 1, 30, '#4a2f05', 'center', 700); } }
}

// ---------------------------------------------------------------- the beat that got lost
export const BEAT = [[0, 3, 6, 8, 11], [4, 12, 15], [0, 2, 4, 6, 8, 10, 12, 14], [7, 10, 14]], KIT = ['kick', 'snare', 'hat', 'bell'];
export class Beat extends Board<{ v: number[]; n: number; ok: number }> {
  private t = 0; private at = -1; private play: 0 | 1 | 2 = 0; private won0 = false; private loops = 0; constructor() { super({ v: Array(64).fill(0), n: 0, ok: -1 }); } get won() { return this.won0; } fresh() {
    this.won0=this.busy=false;this.play=0;this.t=this.loops=0;this.at=-1;this.pings=[];
  }
  private want(r: number, i: number) { return +BEAT[r].includes(i); } private xy(r: number, i: number): P2 { return [172 + i * 50.5, 150 + r * 88]; }
  stops(): P2[] { return [...this.s.v.map((_, i) => this.xy(i >> 4, i & 15)), [250, 540], [500, 540], [760, 540]]; }
  down(x: number, y: number) { if (y > 500) { const b = [250, 500, 760].findIndex((q) => Math.abs(q - x) < 118); if (b < 0) return; if (b === 2) { this.s.n++; this.s.ok = KIT.filter((_, r) => Array.from({ length: 16 }, (_, i) => i).every((i) => this.s.v[r * 16 + i] === this.want(r, i))).length; if (this.s.ok === 4) this.won0 = true; else this.ping = 'bad'; this.play = 0; this.busy = false; return; } const m = (b + 1) as 1 | 2; this.play = this.play === m ? 0 : m; this.busy = this.play > 0; this.t = 0; this.at = -1; this.loops = 0; return; } const r = Math.round((y - 150) / 88), i = Math.round((x - 172) / 50.5); if (r < 0 || r > 3 || Math.abs(y - 150 - r * 88) > 40) return; if (i < 0) { this.ping = KIT[r]; return; } if (i > 15) return; this.mark(); this.s.v[r * 16 + i] ^= 1; this.s.ok = -1; if (this.s.v[r * 16 + i]) this.ping = KIT[r]; }
  step(dt: number) { if (!this.play) return; this.t += dt * 7.4; const i = Math.floor(this.t); if (i === this.at) return; this.at = i; if (i >= 16) { this.t = 0; this.at = -1; if (++this.loops > 7) { this.play = 0; this.busy = false; } return; } KIT.forEach((k, r) => { if (this.play === 1 ? this.want(r, i) : this.s.v[r * 16 + i]) this.ping = k; }); }
  note() { return this.s.ok >= 0 ? tx(`${this.s.ok} / 4 çalgı doğru`, `${this.s.ok} / 4 instruments right`) : tx('Solda bir çalgıya dokunursan yalnız onun sesini duyarsın.', 'Touch an instrument on the left to hear it alone.'); }
  draw(c: C2) {
    c.fillStyle = fade(c, 0, 0, W, H, '#1a0f2a', '#0c1424'); c.fillRect(0, 0, W, H); say(c, 'EFFENAAR', 500, 52, 40, '#ff7ab0', 'center', 700); const N = [tx('davul', 'kick'), tx('trampet', 'snare'), tx('zil', 'hi-hat'), tx('çan', 'bell')], K = ['#ff6b5e', '#ffc24a', '#5ec8ff', '#c98bff']; KIT.forEach((_, r) => { knob(c, N[r], 76, 150 + r * 88, 126, 60); if(this.s.ok>=0){
        const errors=this.s.v.slice(16*r,16*r+16).filter((v,i)=>v!==this.want(r,i)).length;
        say(c,errors?String(errors)+' ×':'✓',76,190+r*88,19,errors?'#ffc38a':'#85ffc4');
      }
      for (let i = 0; i < 16; i++) { const [x, y] = this.xy(r, i), on = this.s.v[r * 16 + i], now = this.play && i === Math.floor(this.t); box(c, x - 21, y - 32, 42, 64, 8, on ? K[r] : i % 4 ? '#ffffff14' : '#ffffff26', now ? '#fff' : null, 3); if (now && (this.play===1?this.want(r,i):on)) { halo(c,x,y,70,K[r]); say(c,'●',x,y,30,'#fff'); } } });
    if (this.play === 1) for (let r = 0; r < 4; r++) if (this.want(r, Math.floor(this.t))) halo(c, 76, 150 + r * 88, 90, K[r], 0.5); knob(c, this.play === 1 ? tx('Dur', 'Stop') : tx('Kaydı dinle', 'Hear the tape'), 250, 540, 236, 62, this.play === 1); knob(c, this.play === 2 ? tx('Dur', 'Stop') : tx('Benimkini çal', 'Play mine'), 500, 540, 236, 62, this.play === 2); knob(c, tx('Sahneye çık', 'Go on stage'), 760, 540, 236, 62, true);
  }
}

// ---------------------------------------------------------------- a knot of lights
export const KNOT: P2[] = [[180, 110], [420, 80], [680, 90], [860, 170], [280, 260], [540, 220], [760, 300], [160, 420], [400, 420], [620, 400], [840, 480], [300, 550], [560, 550]], TIES: [number, number][] = [[0, 1], [1, 2], [2, 3], [0, 4], [1, 4], [1, 5], [2, 5], [4, 5], [5, 6], [3, 6], [2, 6], [4, 7], [0, 7], [4, 8], [5, 8], [5, 9], [6, 9], [8, 9], [6, 10], [3, 10], [9, 10], [7, 8], [7, 11], [8, 11], [11, 12], [8, 12], [9, 12], [10, 12]];
export class Knot extends Board<{ p: P2[] }> {
  private held = -1; constructor() { const o = mix(rng(3), KNOT.map((_, i) => i)); super({ p: KNOT.map((_, i) => { const a = (o.indexOf(i) / KNOT.length) * TAU; return [500 + Math.cos(a) * 400, 310 + Math.sin(a) * 250]; }) }); }
  private cross() { const s = new Set<number>(), p = this.s.p, d = (a: P2, b: P2, q: P2) => (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]); TIES.forEach(([a, b], i) => TIES.forEach(([u, v], j) => { if (j <= i || a === u || a === v || b === u || b === v) return; if (d(p[a], p[b], p[u]) * d(p[a], p[b], p[v]) < 0 && d(p[u], p[v], p[a]) * d(p[u], p[v], p[b]) < 0) { s.add(i); s.add(j); } })); return s; }
  get won() { return this.held < 0 && !this.cross().size; } stops() { return [...this.s.p, ...new Grid(9, 5, 104).stops]; }
  down(x: number, y: number) { let d = 50; this.s.p.forEach(([a, b], i) => { const q = Math.hypot(a - x, b - y); if (q < d) { d = q; this.held = i; } }); if (this.held >= 0) this.mark(); } move(x: number, y: number) { if (this.held >= 0) this.s.p[this.held] = [Math.min(970, Math.max(30, x)), Math.min(590, Math.max(30, y))]; } up() { if (this.held >= 0) this.ping = 'tick'; this.held = -1; } fresh() { this.held = -1; }
  note() { const n = this.cross().size; return tx(`${n} kablo hâlâ dolaşık`, `${n} wires still tangled`); }
  draw(c: C2, t: number) { ground(c, 'night'); const x = this.cross(), p = this.s.p, K = ['#ffc24a', '#ff6b5e', '#5ec8ff', '#7ee08a', '#ff9ad1']; TIES.forEach(([a, b], i) => seg(c, ...p[a], ...p[b], 5, x.has(i) ? '#6b3a3a' : '#4f8f5f')); p.forEach(([a, b], i) => { const k = K[i % 5], ok = !TIES.some((e, j) => x.has(j) && e.includes(i)); if (ok) halo(c, a, b, 74, k, 0.7 + Math.sin(t * 3 + i) * 0.2); box(c, a - 9, b - 30, 18, 14, 3, '#39424a'); disc(c, a, b, 20, ok ? k : '#56606a', i === this.held ? '#fff' : '#0007', 4); }); }
}

// ---------------------------------------------------------------- two photographs of one evening
export const ODD: [number, number][] = [[78, 120], [232, 206], [330, 95], [398, 330], [150, 420], [286, 452], [430, 200]];
export class Photos extends Board<{ f: number[]; bad: number }> {
  constructor() { super({ f: [], bad: 0 }); } get won() { return this.s.f.length === ODD.length; } stops(): P2[] { return new Grid(10, 6, 96).stops; }
  down(x: number, y: number) { const X = x < 500 ? x - 14 : x - 510, Y = y - 40, i = ODD.findIndex(([a, b], k) => Math.hypot(a - X, b - Y) < 42 && !this.s.f.includes(k)); if (i >= 0) { this.s.f.push(i); this.ping = 'good'; } else if (!ODD.some(([a, b]) => Math.hypot(a - X, b - Y) < 42)) { this.s.bad++; this.ping = 'bad'; } }
  note() { return tx(`${this.s.f.length} / ${ODD.length} fark`, `${this.s.f.length} / ${ODD.length} differences`); }
  private pic(c: C2, b: boolean) {
    const w = 476, h = 540; c.fillStyle = fade(c, 0, 0, 0, h, '#101c42', '#4a3a6a', '#c9774e', '#20222e'); c.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 50; i++) disc(c, r() * w, r() * 170, 0.8 + r() * 1.3, '#ffffffcc'); if (!b) { seg(c, 60, 112, 78, 120, 2, '#fff'); seg(c, 78, 120, 98, 110, 2, '#fff'); [[60, 112], [78, 120], [98, 110]].forEach(([x, y]) => disc(c, x, y, 3.4, '#fff')); }
    // church, towers, the light tower
    const win = (x: number, y: number, n: number, m: number, dx: number, dy: number, s: number, seed: number, off = -1) => { const q = rng(seed); for (let k = 0; k < n * m; k++) { const on = q() > 0.45; c.fillStyle = (k === off ? !on : on) ? '#ffd684' : '#2b2f42'; c.fillRect(x + (k % n) * dx, y + Math.floor(k / n) * dy, s, s * 1.3); } }; c.fillStyle = '#191d2b';
    c.fillRect(20, 190, 34, 160); c.beginPath(); c.moveTo(18, 190); c.lineTo(37, 128); c.lineTo(56, 190); c.fill(); c.fillRect(74, 190, 34, 160); c.beginPath(); c.moveTo(72, 190); c.lineTo(91, 128); c.lineTo(110, 190); c.fill(); c.fillRect(20, 236, 100, 120); disc(c, 64, 256, 13, '#ffb86b');
    c.fillStyle = '#232a3e'; c.fillRect(140, 170, 66, 190); win(148, 182, 4, 9, 15, 19, 8, 11); c.fillStyle = '#2c3550'; c.fillRect(212, 130, 54, 230); win(219, 142, 3, 11, 16, 19, 9, 12, -1); c.fillStyle = b ? '#2b2f42' : '#8fe0ff'; c.fillRect(219, 194, 41, 24); c.fillStyle = '#1d2334'; c.fillRect(290, 118, 80, 242); win(299, 132, 5, 12, 14, 18, 8, 13); path(c, [[330, 118], [330, b ? 100 : 72]], 4, '#d8dee1'); disc(c, 330, b ? 98 : 70, 5, '#ff5a4a');
    c.fillStyle = '#252c40'; c.fillRect(390, 160, 76, 200); win(398, 172, 4, 9, 17, 20, 9, 14); if (b) { c.fillStyle = '#ff9ad1'; c.fillRect(414, 188, 32, 26); } else { c.fillStyle = '#ffd684'; c.fillRect(414, 188, 32, 26); }
    c.fillStyle = '#3a3f4b'; c.fillRect(0, 352, w, 60); c.fillStyle = '#2a2e38'; c.fillRect(0, 392, w, 148); for (let i = 0; i < 6; i++) seg(c, i * 90 + 10, 494, i * 90 + 52, 494, 4, '#f4efe455'); for (const x of [40, 210, 398]) { seg(c, x, 396, x, 300, 5, '#0f1218'); if (x === 398) { if (b) { disc(c, x, 330, 11, '#59616b'); seg(c, x, 330, x, 296, 5, '#0f1218'); } else { halo(c, x, 330, 60, '#ffcf80'); disc(c, x, 330, 11, '#ffe9ad'); } } else { halo(c, x, 296, 70, '#ffcf80'); disc(c, x, 296, 9, '#ffe9ad'); } }
    // the bus, a cyclist, a cat
    box(c, 90, 396, 126, 50, 8, '#d8433b'); for (let i = 0; i < 5; i++) box(c, 98 + i * 23, 402, 18, 18, 2, '#ffe2a0'); say(c, b ? '402' : '401', 150, 433, 16, '#fff'); disc(c, 114, 446, 10, '#0c0e12', '#8b979e', 3); disc(c, 192, 446, 10, '#0c0e12', '#8b979e', 3);
    const X = 286, Y = 462; disc(c, X - 18, Y, 13, null, '#e8edf0', 2.5); disc(c, X + 18, Y, 13, null, '#e8edf0', 2.5); path(c, [[X - 18, Y], [X - 4, Y - 18], [X + 14, Y - 18], [X + 18, Y]], 3, '#e8edf0'); path(c, [[X - 6, Y - 22], [X + 2, Y - 42], [X + 14, Y - 26]], 7, b ? '#57a65b' : '#e2574c'); disc(c, X + 3, Y - 50, 7, '#ecc39c'); box(c, 360, 470, 60, 6, 2, '#6b4a2c'); box(c, 366, 476, 5, 16, 0, '#6b4a2c'); box(c, 408, 476, 5, 16, 0, '#6b4a2c'); c.beginPath(); c.ellipse(388, 462, 12, 8, 0, 0, TAU); c.fillStyle = '#0c0e12'; c.fill(); disc(c, 399, 453, 6, '#0c0e12');
  }
  draw(c: C2) { ground(c, 'wood'); for (const b of [false, true]) { const X = b ? 510 : 14; box(c, X - 6, 34, 488, 552, 4, '#f7f2e6'); c.save(); c.translate(X, 40); c.beginPath(); c.rect(0, 0, 476, 540); c.clip(); this.pic(c, b); this.s.f.forEach((i) => disc(c, ...ODD[i], 32, null, '#ffd46b', 5)); c.restore(); } }
}
