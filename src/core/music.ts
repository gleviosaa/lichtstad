import { SONGS, type Song, type SongId, type Voice } from './songs';

/** what the music should be about right now, see `conductor.ts` */
export interface Cue { song: SongId; /** the same place always gets the same key, pace and voices */ seed: string; /** 0 only a hint .. 1 everything plays */ heat: number; /** the last lamp burns, the chest waits */ finale: boolean; /** loudness 0..1 */ level: number; /** the clock the platforms follow, where the music must keep time with them */ clock?: number; /** and how fast that is, 1 = as written */ pace?: number }
const hz = (n: number) => 440 * Math.pow(2, (n - 69) / 12), at = (s: string, i: number) => { const c = s[i % s.length]; return c === '.' || c === '-' ? -1 : parseInt(c, 36); };
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 13; return (Math.imul(h, 0x5bd1e995) >>> 0) / 4294967296; };
interface Tone { type: OscillatorType; /** a second oscillator: this many times the pitch, this loud, detuned */ two?: [number, number, number]; a: number; d: number; v: number; cut?: number; /** where the filter starts, as a share of `cut` */ sweep?: number; q?: number; wet: number }
const TONES: Record<Voice, Tone> = {
  pluck: { type: 'sawtooth', a: 0.003, d: 0.2, v: 0.10, cut: 900, sweep: 4, q: 3, wet: 0.25 }, mallet: { type: 'sine', two: [4, 0.22, 0], a: 0.002, d: 0.42, v: 0.15, wet: 0.35 }, glass: { type: 'sine', two: [3.01, 0.1, 0], a: 0.003, d: 1.1, v: 0.10, wet: 0.7 },
  brass: { type: 'sawtooth', two: [1, 0.8, 9], a: 0.035, d: 0.3, v: 0.105, cut: 2300, sweep: 0.35, q: 1, wet: 0.35 }, strings: { type: 'sawtooth', two: [1, 0.9, -11], a: 0.02, d: 0.2, v: 0.075, cut: 2100, sweep: 1.3, q: 0.7, wet: 0.35 }, square: { type: 'square', two: [1, 0.6, 8], a: 0.006, d: 0.24, v: 0.06, cut: 2600, sweep: 1.6, q: 1, wet: 0.4 },
  reed: { type: 'triangle', two: [2, 0.25, 4], a: 0.025, d: 0.3, v: 0.16, cut: 2600, sweep: 0.7, q: 0.7, wet: 0.45 }, keys: { type: 'sine', two: [2, 0.3, 3], a: 0.006, d: 0.7, v: 0.13, wet: 0.35 }, bell: { type: 'sine', two: [2.76, 0.4, 0], a: 0.002, d: 1.5, v: 0.10, wet: 0.6 },
  round: { type: 'triangle', two: [1, 0.5, 0], a: 0.006, d: 0.3, v: 0.30, cut: 520, sweep: 2.2, q: 0.8, wet: 0 }, growl: { type: 'sawtooth', two: [0.5, 0.5, 0], a: 0.004, d: 0.17, v: 0.21, cut: 340, sweep: 3.4, q: 3.5, wet: 0 }, pizz: { type: 'triangle', two: [2, 0.35, 0], a: 0.002, d: 0.17, v: 0.17, cut: 1700, sweep: 1.8, q: 0.8, wet: 0.3 },
};
/** how warm it must be before a part joins in */
const JOIN = { bass: 0.22, hat: 0.3, kick: 0.36, snare: 0.44, lead: 0.5, high: 0.78 };

/** Plays the scores of `songs.ts` note by note. Nothing is recorded and nothing is downloaded; only the next third of a second exists. */
export class Music {
  readonly out: GainNode; private send: GainNode; private wet: GainNode; private filter: BiquadFilterNode; private bus: GainNode | null = null; private padBus!: GainNode;
  private id: SongId | null = null; private seed = ''; private S!: Song; private next = 0; private step = 0; private bar = 0; private heat = 0; private up = false; private finale = false; private shift = 0; private pace = 1; private voice: Voice = 'reed'; private turn = 0; private until = Infinity; private seen = 0; private cue: Cue | null = null; private want = 0;
  constructor(private c: BaseAudioContext, dest: AudioNode, room: AudioNode, private noise: AudioBuffer, /** a phone gets fewer oscillators and no echo of the drums */ private lite = false) {
    this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(dest); this.filter = c.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 18000; this.filter.Q.value = 0.5; this.filter.connect(this.out);
    this.send = c.createGain(); this.wet = c.createGain(); this.wet.gain.value = 0; this.send.connect(this.wet); this.wet.connect(room);
  }
  /** a challenge is being scored, not a walk */ get hot() { return !!this.id && !this.S.city && this.heat >= JOIN.kick; }
  /** the chord that sounds now, from middle D up: other sounds can agree with it */
  chord(count: number) { const o: number[] = []; for (let i = 0; i < count; i++) o.push(this.note([0, 2, 4][i % 3] + 7 * Math.floor(i / 3)) + 12); while (o.length && o[0] < 62) for (let i = 0; i < o.length; i++) o[i] += 12; return o; }
  /** the scale step `k` above the root of this bar's chord */
  private note(k: number, bar = this.bar) { const S = this.S, d = S.prog[bar % S.prog.length], i = d + k, n = ((i % 7) + 7) % 7; return S.root + this.shift + (this.finale ? 2 : 0) + S.scale[n] + (S.harm && d === 4 && n === 6 ? 1 : 0) + 12 * Math.floor(i / 7); }

  /** cut: the chest springs open, the music stops with it */
  stop(t: number, cut = false) { const b = this.bus; if (b) { b.gain.cancelScheduledValues(t); b.gain.setTargetAtTime(0, t, cut ? 0.06 : 0.4); setTimeout(() => b.disconnect(), 5000); } this.bus = null; this.id = null; this.heat = 0; this.finale = false; }
  private begin(q: Cue, t: number) {
    this.stop(t); const c = this.c, S: Song = SONGS[q.song], r = hash(q.seed); this.bus = c.createGain(); this.bus.connect(this.filter); this.padBus = c.createGain(); this.padBus.connect(this.bus); this.id = q.song; this.seed = q.seed; this.S = S; this.step = 0; this.bar = 0; this.next = t + 0.12; this.heat = q.heat; this.want = q.heat;
    const own = !S.city && q.clock === undefined; this.shift = own ? Math.floor(r * 6) - 3 : 0; this.pace = own ? 0.97 + 0.07 * hash(q.seed + 'p') : q.pace ?? 1; this.voice = S.top[Math.floor(hash(q.seed + 'v') * S.top.length)]; this.turn = own ? Math.floor(hash(q.seed + 't') * 2) : 0; this.until = S.city ? 32 : Infinity; if (q.clock !== undefined) { const L = this.length * S.n; this.bar = Math.ceil((q.clock + 0.12) / L); this.next = t + this.bar * L - q.clock; }
  }
  private get length() { return 60 / this.S.bpm / 4 / this.pace; }
  /** a walking piece has come to its end */ get ended() { return !!this.S && this.bar >= this.until; }
  /** t: now, on the clock of the sound; v: the slider in the settings; fall: 0..1, the world rushes past and the music goes dull */
  update(t: number, q: Cue | null, v: number, fall = 0) {
    if (t > this.seen) { this.seen = t + 0.05; const l = q ? q.level * v : 0; this.out.gain.setTargetAtTime(l, t, 0.15); this.wet.gain.setTargetAtTime(l * 0.55, t, 0.15); this.filter.frequency.setTargetAtTime(18000 * Math.pow(0.035, fall), t, 0.08); }
    this.cue = q; if (!q) { if (this.id) this.stop(t); return; }
    if (q.song !== this.id || q.seed !== this.seed) this.begin(q, t); this.want = q.heat; if (this.next < t - 0.4) this.next = t + 0.1;
    while (this.next < t + 0.3 && !this.ended) { if (q.clock !== undefined && this.step === 0) { this.pace = q.pace ?? 1; this.follow(t, q.clock); } const L = this.length, off = this.S.swing && this.step % 4 === 2 ? this.S.swing * L * 2 : 0; this.play(this.next + off, this.step, L); this.next += L; if (++this.step >= this.S.n) { this.step = 0; this.bar++; } }
  }
  /** the game's clock can fall behind the sound's; each bar makes up for it */
  private follow(t: number, clock: number) { const L = this.length * this.S.n, e = clock + this.next - t, d = e - Math.round(e / L) * L; this.next -= Math.abs(d) > 0.25 ? d : Math.max(-0.06, Math.min(0.06, d)); if (this.next < t) this.next += L; }

  private play(t: number, i: number, L: number) {
    const S = this.S, n = S.n, city = !!S.city, q = this.cue!;
    if (i === 0) { const last = q.finale && !this.finale, rise = this.want > this.heat + 0.06 || last; this.heat = this.want; if (last) this.finale = true; if (!q.finale) this.finale = false; if (rise && !city && this.heat >= JOIN.kick) { this.hiss(t, 5200, 0.4, 0.13, 1.5, 'highpass'); this.kick(t, 0.45); } }
    if (i === n / 2) { this.up = this.want > this.heat + 0.06 && this.want >= JOIN.kick || (q.finale && !this.finale); if (this.up && !city) this.riser(t, L * n / 2); }
    // eight bars make a phrase; every fourth phrase breathes out before it goes on
    const h = this.heat, b = this.bar, part = Math.floor(b / 8), calm = !city && !this.finale && h < 0.92 && part % 4 === 3 && b % 8 < 4, on = (k: keyof typeof JOIN) => h >= JOIN[k], fill = !city && (this.up || (b % 8 === 7 && on('snare'))) && i >= n * 0.75, soft = city && (b < 4 || b >= this.until - 4);
    if (i === 0) this.pad(t, L * n);
    { const p = S.arp[b % S.arp.length], k = at(p, i); if (k >= 0) this.v(t, this.note(k) + (S.root < 50 ? 12 : 0), S.mid, (0.5 + 0.35 * h) * (i % 4 === 0 ? 1 : 0.78), 0, i % 2 ? 0.35 : -0.35); if (on('high') && !city && !calm && k >= 0 && i % 4 === 0) this.v(t, this.note(k) + 24, 'glass', 0.35, 0, 0.5); }
    if ((on('bass') || city) && !(calm && i % 8) && !soft) { const k = at(S.bass, i); if (k >= 0) this.v(t, this.low(k), S.low, i % 4 === 0 ? 1 : 0.8, S.bass[i + 1] === '-' ? L * 1.5 : 0); }
    if (!soft) { const p = (s: string) => (s[i] === 'x' ? 1 : s[i] === 'o' ? 0.42 : 0);
      if ((on('kick') || city) && !calm && !fill) { const k = p(S.kick); if (k) this.kick(t, (city ? 0.3 : 0.34 + 0.1 * h) * k); }
      if ((on('snare') || city) && !calm) { const k = fill ? (n * 0.25 > 2 ? 0.45 + 0.55 * ((i - n * 0.75) / (n * 0.25)) : 1) : p(S.snare); if (k) this.stroke(t, k * (city ? 0.45 : 1), fill && i % 2 === 1); }
      if (on('hat') || city) { const k = p(S.hat); if (k) this.hat(t, k * (city ? 0.5 : calm ? 0.5 : 1), !city && i % 8 === 6 && on('high')); } if (on('high') && !city && !calm && i % 2 === 1 && !this.lite) this.hiss(t, 9500, 0.8, 0.02, 0.03, 'highpass'); }
    if ((on('lead') || city) && !calm && !soft && (city ? b % 16 < 12 : (b + this.turn * 8) % 32 < 24 || this.finale)) this.lead(t, i, L);
  }
  private low(k: number) { let n = this.note(k) - 12; while (n > 47) n -= 12; while (n < 31) n += 12; return n; }
  private lead(t: number, i: number, L: number) { const S = this.S, b = this.bar % 8, s = S.lead[b], k = at(s, i); if (k < 0) return; let l = 1; while (i + l < S.n && s[i + l] === '-') l++; const n = this.note(k) + (S.root < 48 ? 24 : 12), up = Math.floor(this.bar / 8) % 2 === 1 && this.heat >= JOIN.high && !S.city; this.v(t, n, this.voice, S.city ? 0.75 : 1, L * (l - 0.7), 0.1, true); if (up || this.finale) this.v(t, n + 12, this.voice, 0.42, L * (l - 0.7), -0.25, true); }
  private pad(t: number, len: number) { const S = this.S; for (const k of this.lite ? [0, 4, 9] : [0, 2, 4, 9]) { let n = this.note(k); while (n > 72) n -= 12; for (const e of this.lite ? [0] : [-7, 7]) { const o = this.c.createOscillator(), g = this.c.createGain(), f = this.c.createBiquadFilter(), v = (this.lite ? 0.045 : 0.026) * S.pad * (S.city ? 1.25 : 1); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = e; f.type = 'lowpass'; f.frequency.value = 650 + 1500 * this.heat; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + len * 0.22); g.gain.setValueAtTime(v, t + len * 0.85); g.gain.linearRampToValueAtTime(0.0001, t + len * 1.12); o.connect(f).connect(g).connect(this.padBus); o.start(t); o.stop(t + len * 1.15); } } }

  private v(t: number, n: number, kind: Voice, k: number, hold = 0, pan = 0, sing = false) {
    const c = this.c, T = TONES[kind], g = c.createGain(), e = t + T.a + hold, end = e + T.d + 0.03; const v = T.v * k * (1.5 + 0.7 * this.heat); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + T.a); if (hold) g.gain.linearRampToValueAtTime(v * 0.7, e); g.gain.exponentialRampToValueAtTime(0.0001, e + T.d);
    let to: AudioNode = g; if (T.cut) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = T.q ?? 1; const u = T.cut * (0.75 + 0.6 * this.heat); f.frequency.setValueAtTime(Math.min(16000, u * (T.sweep ?? 1)), t); f.frequency.exponentialRampToValueAtTime(u, t + T.a + (T.sweep! < 1 ? 0.06 : T.d * 0.7)); f.connect(g); to = f; }
    const osc = (m: number, a: number, det: number) => { const o = c.createOscillator(); o.type = T.type; o.frequency.value = hz(n) * m; o.detune.value = det; if (a === 1) o.connect(to); else { const q = c.createGain(); q.gain.value = a; o.connect(q).connect(to); } if (sing && hold > 0.35) { const w = c.createOscillator(), d = c.createGain(); w.frequency.value = 5.4; d.gain.setValueAtTime(0, t + 0.2); d.gain.linearRampToValueAtTime(9, t + 0.5); w.connect(d).connect(o.detune); w.start(t); w.stop(end); } o.start(t); o.stop(end); }; osc(1, 1, 0); if (T.two && !(this.lite && T.two[1] < 0.3)) osc(...T.two);
    const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(this.bus!); if (T.wet) { const w = c.createGain(); w.gain.value = T.wet; p.connect(w).connect(this.send); }
  }
  private hiss(t: number, f: number, q: number, v: number, d: number, type: BiquadFilterType = 'bandpass') { const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(b).connect(g).connect(this.bus!); s.start(t, Math.random() * 2, d + 0.03); }
  private kick(t: number, v: number) { const c = this.c, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.09); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26); o.connect(g).connect(this.bus!); o.start(t); o.stop(t + 0.28); if (v > 0.3) this.hiss(t, 3000, 0.7, v * 0.12, 0.015); /* the chords make way for the drum */ const p = this.padBus.gain; p.setValueAtTime(1 - v * 0.9, t); p.linearRampToValueAtTime(1, t + 0.22); }
  private stroke(t: number, k: number, light: boolean) { const s = this.S.stroke ?? 'snare'; if (light) k *= 0.6; if (s === 'wood') { const c = this.c; for (const [f, v] of [[1180, 0.12], [780, 0.10]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.setValueAtTime(v * k, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); o.connect(g).connect(this.bus!); o.start(t); o.stop(t + 0.06); } this.hiss(t, 2400, 1.2, 0.1 * k, 0.04); } else if (s === 'brush') this.hiss(t, 3400, 0.5, 0.13 * k, 0.13); else if (s === 'clap') { for (const d of [0, 0.011, 0.023]) this.hiss(t + d, 1600, 0.9, 0.2 * k, d > 0.02 ? 0.15 : 0.02); } else { this.hiss(t, 2100, 0.5, 0.26 * k, 0.13); const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(240, t); o.frequency.exponentialRampToValueAtTime(165, t + 0.06); g.gain.setValueAtTime(0.2 * k, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1); o.connect(g).connect(this.bus!); o.start(t); o.stop(t + 0.12); } }
  private hat(t: number, k: number, open: boolean) { if (this.S.stroke === 'wood') this.hiss(t, 5200, 3, 0.10 * k, 0.025); else this.hiss(t, 7800, 0.7, 0.065 * k, open ? 0.2 : 0.04, 'highpass'); }
  private riser(t: number, d: number) { const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; b.type = 'bandpass'; b.Q.value = 1.4; b.frequency.setValueAtTime(500, t); b.frequency.exponentialRampToValueAtTime(6500, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + d); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.03); s.connect(b).connect(g).connect(this.bus!); s.start(t); s.stop(t + d + 0.05); }
}
