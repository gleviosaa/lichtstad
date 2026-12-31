// All sound is synthesised in the browser: no samples, no downloads.
import type { Game } from '../game/game';
import { G } from '../render/globals';
import { touchMode } from './touch-mode';
import { ID } from '../world/heightfield';
import { clamp, sat, smooth } from './noise';
import { Voices, type Source } from './voices';
import { Radio, STATIONS } from './radio';

const PENTA = [0, 2, 4, 7, 9]; const hz = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
export class Sound {
  private c: AudioContext | null = null; private out!: GainNode; private fxBus!: GainNode; private rev!: ConvolverNode; private noise!: AudioBuffer; private brown!: AudioBuffer; vol = 0.7; music = 0.5; private mus!: GainNode;
  private L: Record<string, { g: GainNode; f: BiquadFilterNode }> = {}; private nextNote = 0; private bar = 0; private bird = 2; private tick = 0; private step = 0; private side = 1; private bell = 40; private under = 0; private voices: Voices | null = null; private duck!: GainNode; private busy = 0; private limit: Record<string, number> = {}; private fw = { x: 0, y: 0, z: -1 }; private dest: AudioNode | null = null; /** how closely buildings stand round the player */ private canyon = 0; private srcT = 0; private src: Source[] = [];
  constructor(private g: Game) { const go = () => this.start(); addEventListener('pointerdown', go, { once: true }); addEventListener('keydown', go, { once: true }); document.addEventListener('visibilitychange', () => { if (this.c) document.hidden ? this.c.suspend() : this.c.resume(); }); }
  private start() {
    if (this.c) return; const c = (this.c = new AudioContext()); const n = c.sampleRate * 3; this.noise = c.createBuffer(1, n, c.sampleRate); this.brown = c.createBuffer(1, n, c.sampleRate); const a = this.noise.getChannelData(0), b = this.brown.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { a[i] = Math.random() * 2 - 1; l = (l + 0.02 * a[i]) / 1.02; b[i] = l * 3.2; } for (let i = 0; i < 4000; i++) { const k = i / 4000; a[i] = a[i] * k + a[n - 4000 + i] * (1 - k); b[i] = b[i] * k + b[n - 4000 + i] * (1 - k); }
    const ir = c.createBuffer(2, c.sampleRate * (touchMode ? 1.3 : 2.6), c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2) * 0.5; }
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 5; lim.connect(c.destination); this.out = c.createGain(); this.out.gain.value = this.vol; this.out.connect(lim); this.fxBus = c.createGain(); this.fxBus.connect(this.out); this.duck = c.createGain(); this.duck.connect(this.out); this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.5; this.rev.connect(rg); rg.connect(this.out); this.mus = c.createGain(); this.mus.gain.value = this.music; this.mus.connect(this.out); this.mus.connect(this.rev);
    const loop = (k: string, buf: AudioBuffer, type: BiquadFilterType, f: number, q = 0.6) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(this.duck); s.start(0, Math.random() * 2); this.L[k] = { g, f: fl }; };
    loop('wind', this.noise, 'bandpass', 420, 0.5); loop('leaves', this.noise, 'highpass', 3600, 0.3); loop('city', this.brown, 'lowpass', 190); loop('water', this.noise, 'bandpass', 900, 0.8); loop('air', this.noise, 'bandpass', 700, 0.7); loop('tyre', this.noise, 'bandpass', 320, 0.9); loop('room', this.brown, 'lowpass', 320, 1.2); loop('crackle', this.noise, 'bandpass', 2300, 1.4); loop('road', this.brown, 'lowpass', 420, 0.7); loop('rail', this.brown, 'bandpass', 170, 0.8); loop('rain', this.noise, 'highpass', 1900, 0.4); loop('drum', this.brown, 'bandpass', 520, 0.6); loop('reeds', this.noise, 'bandpass', 5200, 0.7); this.voices = new Voices(c, this.noise, this.duck, this.rev, touchMode ? 5 : 10); for (const k of [0, 1]) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = 220; const g = c.createGain(); g.gain.value = 0; o.connect(g).connect(this.fxBus); o.start(); this.osc[k] = { o, g }; }
  }
  volume(v: number) { this.vol = v; if (this.c) this.out.gain.setTargetAtTime(v, this.c.currentTime, 0.05); }
  setMusic(v: number) { this.music = v; if (this.c) this.mus.gain.setTargetAtTime(v, this.c.currentTime, 0.1); }
  private env(g: GainNode, t: number, a: number, peak: number, d: number) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  private hiss(t: number, f: number, q: number, peak: number, d: number, type: BiquadFilterType = 'bandpass', a = 0.002, to = 0, wet = 0) { const c = this.c!; const s = c.createBufferSource(); s.buffer = this.noise; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); if (to) fl.frequency.exponentialRampToValueAtTime(to, t + a + d); fl.Q.value = q; const g = c.createGain(); this.env(g, t, a, peak, d); const echo = wet + this.under * 0.8 + this.canyon * 0.16; s.connect(fl).connect(g).connect(this.dest ?? this.fxBus); if (echo > 0.02) { const w = c.createGain(); w.gain.value = echo; g.connect(w).connect(this.rev); } s.start(t, Math.random() * 2, a + d + 0.05); }
  private tone(t: number, f: number, peak: number, d: number, o: { type?: OscillatorType; a?: number; to?: number; bus?: AudioNode; wet?: number; pan?: number } = {}) { const c = this.c!; const s = c.createOscillator(); s.type = o.type || 'sine'; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + (o.a || 0.004) + d); const g = c.createGain(); this.env(g, t, o.a || 0.004, peak, d); const p = c.createStereoPanner(); p.pan.value = o.pan || 0; s.connect(g).connect(p).connect(o.bus || this.dest || this.fxBus); if (o.wet) { const w = c.createGain(); w.gain.value = o.wet; p.connect(w).connect(this.rev); } s.start(t); s.stop(t + (o.a || 0.004) + d + 0.05); }
  /** struck glass and bronze: inharmonic partials with their own decay */
  private strike(t: number, f: number, peak: number, d: number, kind: 'glass' | 'bell', bus?: AudioNode, pan = 0) { const P = kind === 'bell' ? [[0.5, 0.5, 1.3], [1, 1, 1], [1.19, 0.55, 0.8], [1.5, 0.35, 0.6], [2, 0.6, 0.5], [2.74, 0.25, 0.3], [4.1, 0.14, 0.18]] : [[1, 1, 1], [2.01, 0.28, 0.5], [3.02, 0.10, 0.28], [5.4, 0.05, 0.1]]; for (const [r, a, l] of P) this.tone(t, f * r, peak * a, d * l, { bus, wet: 0.55, pan }); }
  // ---- events ------------------------------------------------------------
  private ok() { return this.c && this.c.state === 'running' ? this.c.currentTime + 0.005 : 0; }
  /** what the shoe meets: the ground map, or the stuff a climbing course is made of */
  tape(room:number,key:number) {
    const t=this.ok();if(!t)return;
    this.hiss(t,2200,.65,.038,.045);
    if(room===2){this.tone(t,152,.17,key?.44:.102,{type:'triangle',to:69});return;}
    if(room===4&&key===0){this.hiss(t,3400,1.3,.09,.38);return;}
    if(room===0&&key===2){this.tone(t,685,.06,.36,{to:1100,a:.054});return;}
    this.strike(t,[392,523.25,659.26][key],.075,.68,'glass');
  }
  foot(k = 1) {
    const t = this.ok(); if (!t) return; const P = this.g.player, hf = this.g.hf; const high = !!P.mover || P.pos.y - hf.at(P.pos.x, P.pos.z) > 0.8; const id = hf.id(P.pos.x, P.pos.z), pz = this.g.quest.active?.id ?? ''; const v = 0.10 * k * (0.85 + Math.random() * 0.3), j = 0.9 + Math.random() * 0.2, wet = this.under > 0.5 ? 0 : G.uWet.value;
    const kind = this.under > 0.5 ? (high ? 'metal' : 'stone') : high ? (/starry|mill|mirror|crane/.test(pz) ? (pz === 'h_crane' ? 'metal' : 'wood') : pz === 'church' ? 'stone' : 'metal') : id === ID.grass || id === ID.meadow || id === ID.forest || id === ID.shrub || id === ID.flower || id === ID.reed || id === ID.heath || id === ID.crop ? 'grass' : id === ID.gravel || id === ID.rail ? 'gravel' : id === ID.dirt || id === ID.sand ? 'soil' : id === ID.asphalt || id === ID.cycle ? 'asphalt' : 'stone';
    this.tone(t, (kind === 'wood' ? 128 : 92) * j, v * (kind === 'grass' ? 0.6 : 1.1), kind === 'wood' ? 0.11 : 0.07, { to: kind === 'wood' ? 74 : 48 });
    if (kind === 'metal') { this.hiss(t, 1500 * j, 1.8, v * 0.9, 0.05); for (const [f, a] of [[410, 0.25], [733, 0.12], [1190, 0.06]]) this.tone(t, f * j, v * a, 0.13, { type: 'triangle', wet: 0.2 }); }
    else if (kind === 'wood') { this.hiss(t, 780 * j, 1.6, v * 0.9, 0.06); this.tone(t + 0.012, 240 * j, v * 0.3, 0.06, { type: 'triangle' }); }
    else if (kind === 'grass') this.hiss(t, 2600 * j, 0.5, v * 0.7, 0.10, 'bandpass', 0.012);
    else if (kind === 'gravel') for (let i = 0; i < 5; i++) this.hiss(t + i * 0.016, 3200 * (0.8 + Math.random() * 0.5), 2, v * 0.6, 0.03);
    else if (kind === 'soil') { this.hiss(t, 900 * j, 0.7, v * 0.8, 0.09, 'lowpass', 0.008); this.hiss(t + 0.02, 2700 * j, 1.5, v * 0.25, 0.04); }
    else if (kind === 'asphalt') { this.hiss(t, 1300 * j, 0.8, v * 0.7, 0.05); this.hiss(t + 0.03, 3400 * j, 1.4, v * 0.18, 0.05); }
    else { this.hiss(t, 2100 * j, 1.2, v * 0.75, 0.045); this.hiss(t + 0.035, 1500 * j, 1.6, v * 0.25, 0.03); }
    if (wet > 0.15 && !high) this.hiss(t + 0.01, 1700 * j, 0.7, v * (0.5 + G.uPuddle.value) * wet, 0.13, 'bandpass', 0.01, 3600);
  }
  jump() { const t = this.ok(); if (t) { this.hiss(t, 500, 0.8, 0.09, 0.16, 'bandpass', 0.02, 1500); this.foot(1.2); } }
  land(v: number) { const t = this.ok(); if (!t || v < 2) return; const k = sat(v / 18); this.tone(t, 110, 0.16 + k * 0.4, 0.14 + k * 0.1, { to: 38 }); this.hiss(t, 900, 0.7, 0.08 + k * 0.22, 0.10, 'lowpass'); }
  private thump(k: number) { const t = this.ok(); if (t) this.tone(t, 120, 0.2 * k, 0.12, { to: 52 }); }
  private cloth() { const t = this.ok(); if (t) { this.hiss(t, 900, 0.6, 0.08, 0.16, 'bandpass', 0.03, 1900); this.hiss(t + 0.22, 1300, 0.7, 0.05, 0.12, 'bandpass', 0.03, 700); } }
  /** a thread of light that snaps tight and hums */
  /** a lamp caught by the rope: each one of a run rings a step higher */
  private lampCatch(n: number) { const t = this.ok(); if (!t) return; this.tone(t, 380, 0.05, 0.3, { type: 'triangle', to: 1100, a: 0.015, wet: 0.4 }); this.hiss(t, 1500, 1.4, 0.13, 0.32, 'bandpass', 0.02, 4200); const k = Math.min(n - 1, 14); this.strike(t + 0.03, hz(74 + PENTA[k % 5] + 12 * Math.floor(k / 5)), 0.075, 1.3, 'glass'); }
  private rope() { const t = this.ok(); if (!t) return; this.tone(t, 420, 0.07, 0.5, { type: 'triangle', to: 1260, a: 0.02, wet: 0.5 }); this.tone(t, 845, 0.03, 0.5, { to: 2530, a: 0.02, wet: 0.5 }); this.hiss(t, 1200, 1.5, 0.12, 0.45, 'bandpass', 0.03, 3800); this.strike(t + 0.42, 1568, 0.06, 0.9, 'glass'); }
  // ---- the car you drive: cylinders as two detuned saws and their sub, intake noise that opens with the throttle, a whine for electric ones, tyres that sing before they let go
  private eng: { a: OscillatorNode; b: OscillatorNode; s: OscillatorNode; f: BiquadFilterNode; g: GainNode; n: GainNode; nf: BiquadFilterNode; sk: GainNode; sf: BiquadFilterNode; hum: OscillatorNode; hg: GainNode; am: OscillatorNode; ag: GainNode; h: GainNode } | null = null;
  private engine() {
    const c = this.c!, D = this.g.drive, t = c.currentTime; const sc = !!this.g.scooters.riding; if (!this.eng) { if (!D.driving && !sc) return; const G1 = (v = 0) => { const g = c.createGain(); g.gain.value = v; return g; }, F = (ty: BiquadFilterType, f: number, q: number) => { const b = c.createBiquadFilter(); b.type = ty; b.frequency.value = f; b.Q.value = q; return b; }, O = (ty: OscillatorType) => { const o = c.createOscillator(); o.type = ty; o.start(); return o; }, N = () => { const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; s.start(); return s; };
      const g = G1(), f = F('lowpass', 400, 1.1), a = O('sawtooth'), b = O('sawtooth'), s = O('triangle'), gb = G1(0.6), gs = G1(1.1), am = O('sine'), ag = G1(0); b.detune.value = 11; const mix = G1(0.8); am.connect(ag).connect(mix.gain); a.connect(mix); b.connect(gb).connect(mix); s.connect(gs).connect(mix); mix.connect(f).connect(g).connect(this.duck); const n = G1(), nf = F('bandpass', 500, 0.7); N().connect(nf).connect(n).connect(this.duck); const sk = G1(), sf = F('bandpass', 1500, 5); N().connect(sf).connect(sk).connect(this.duck); const hum = O('sine'), hg = G1(); hum.connect(hg).connect(this.duck); const h = G1(); for (const q of [392, 494]) { const o = O('sawtooth'), k = G1(0.5), l = F('lowpass', 2600, 0.7); o.frequency.value = q; o.connect(l).connect(k).connect(h); } h.connect(this.duck); h.connect(this.rev); this.eng = { a, b, s, f, g, n, nf, sk, sf, hum, hg, am, ag, h };
    }
    const E = this.eng, S = (p: AudioParam, v: number, k = 0.05) => p.setTargetAtTime(v, t, k), on = D.driving ? 1 : 0, ev = !!D.car?.ev, van = !!D.car?.blank, v = Math.abs(D.v), inn = D.view === 2 ? 0.75 : 1; const hz0 = (van ? 21 : 27) + (van ? 78 : 118) * D.rpm; S(E.a.frequency, hz0 * 2, 0.03); S(E.b.frequency, hz0 * 2.01, 0.03); S(E.s.frequency, hz0, 0.03); S(E.am.frequency, hz0 / 2, 0.03); S(E.ag.gain, van ? 0.3 : 0.16); S(E.f.frequency, (170 + 900 * D.rpm * (0.35 + D.load)) * inn); S(E.g.gain, on * (ev ? 0 : (0.055 + 0.10 * D.load + 0.05 * D.rpm) * (van ? 1.2 : 1)));
    S(E.n.gain, on * (0.012 * D.load * (ev ? 0.4 : 1) + 0.075 * smooth(4, 45, v) * (1 + 0.8 * G.uWet.value))); S(E.nf.frequency, 320 + v * 26); S(E.sk.gain, on * 0.16 * smooth(0.25, 1, D.slip) * (G.uWet.value > 0.4 ? 0.35 : 1), 0.04); S(E.sf.frequency, 1150 + 500 * D.slip + 180 * Math.sin(t * 23)); const sv = sc ? this.g.player.speed() : 0; S(E.hum.frequency, sc ? 170 + sv * 46 : 130 + v * 34); S(E.hg.gain, sc ? 0.004 + 0.016 * smooth(0.3, 7, sv) : on * (ev ? 0.012 + 0.02 * D.load : 0));
  }
  // ---- the radio in the car
  private rad: Radio | null = null; /** -1: off */ station = 0;
  /** the next station, then silence, then the first again */
  nextStation() { this.station = this.station >= STATIONS.length - 1 ? -1 : this.station + 1; this.rad?.tune(this.station); return this.station; }
  /** music on foot: the phone, or the record player at home */ pocket = false;
  private radio() { const D = this.g.drive, on = D.driving || this.pocket; if (!this.rad) { if (!on) return; this.rad = new Radio(this.c!, this.out, this.noise); } const R = this.rad; if (on && R.on !== this.station) R.tune(this.station); if (!on && R.on >= 0) R.tune(-1); const talk = this.g.quest.focus || this.g.quest.talking ? 0.35 : 1; R.level(1.8 * this.music * talk, D.view === 2); R.update(); }
  private sir: { a: OscillatorNode; b: OscillatorNode; g: GainNode } | null = null;
  /** two notes, high and low, bent by the speed of whoever carries them */
  private siren() {
    const c = this.c!, S = this.g.police.siren, t = c.currentTime; if (!this.sir) { if (S.k < 0.01) return; const g = c.createGain(), f = c.createBiquadFilter(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 1900; const mk = (d: number) => { const o = c.createOscillator(); o.type = 'sawtooth'; o.detune.value = d; o.connect(f); o.start(); return o; }; this.sir = { a: mk(-5), b: mk(6), g }; f.connect(g); g.connect(this.out); }
    const hz = ((t / 0.62) % 1 < 0.5 ? 392 : 523) * S.f; this.sir.a.frequency.setTargetAtTime(hz, t, 0.012); this.sir.b.frequency.setTargetAtTime(hz * 1.002, t, 0.012); this.sir.g.gain.setTargetAtTime(this.g.rooms.inside ? 0 : 0.085 * S.k, t, 0.08);
  }
  private horn(b: boolean) { if (this.eng && this.c) this.eng.h.gain.setTargetAtTime(b ? 0.12 : 0, this.c.currentTime, 0.012); }
  private carDoor(open: boolean) { const t = this.ok(); if (!t) return; if (open) { this.tone(t, 900, 0.05, 0.03, { type: 'triangle', to: 500 }); this.hiss(t, 2600, 2, 0.12, 0.05); this.hiss(t + 0.06, 700, 1, 0.05, 0.25, 'bandpass', 0.05); } else { this.tone(t, 96, 0.42, 0.16, { to: 46 }); this.hiss(t, 620, 0.8, 0.26, 0.09, 'lowpass'); this.hiss(t + 0.02, 2900, 2.4, 0.08, 0.04); } }
  private crank() { const t = this.ok(); if (!t || this.g.drive.car?.ev) { if (t) [62, 69, 74].forEach((n, i) => this.strike(t + i * 0.09, hz(n), 0.05, 0.6, 'glass')); return; } for (let i = 0; i < 6; i++) this.hiss(t + i * 0.075, 420 + 60 * (i % 2), 2.2, 0.16, 0.055); this.tone(t, 74, 0.10, 0.45, { type: 'sawtooth', to: 110, a: 0.03 }); }
  private crash(k: number) { const t = this.ok(); if (!t) return; this.tone(t, 130, 0.25 + 0.5 * k, 0.12 + 0.16 * k, { to: 34 }); this.hiss(t, 850, 0.6, 0.18 + 0.6 * k, 0.10 + 0.2 * k, 'lowpass'); for (const [f, a] of [[640, 0.5], [1130, 0.35], [1910, 0.25], [2870, 0.15]]) this.tone(t + Math.random() * 0.02, f * (0.93 + Math.random() * 0.14), a * (0.03 + 0.12 * k), 0.1 + 0.25 * k, { type: 'triangle', wet: 0.3 }); if (k > 0.45) for (let i = 0; i < 12; i++) this.strike(t + 0.05 + Math.random() * 0.5, 2600 + Math.random() * 4200, 0.02 + 0.03 * k, 0.12, 'glass'); }
  /** a chain of stunts goes into the book, or is lost */
  bank(best: boolean, lost = false) { const t = this.ok(); if (!t) return; if (lost) { this.tone(t, 196, 0.06, 0.3, { type: 'triangle', a: 0.01, to: 110 }); return; } (best ? [67, 71, 74, 79] : [71, 74]).forEach((n, i) => this.strike(t + i * 0.07, hz(n), 0.06, 0.9, 'glass')); }
  whoosh() { const t = this.ok(); if (t) this.hiss(t, 260, 0.9, 0.22, 0.42, 'bandpass', 0.08, 1200); }
  splash() { const t = this.ok(); if (t) { this.hiss(t, 700, 0.5, 0.4, 0.7, 'bandpass', 0.01, 2600); this.tone(t, 140, 0.2, 0.25, { to: 50 }); } }
  lantern() { const t = this.ok(); if (!t) return; this.hiss(t, 1800, 0.7, 0.10, 0.5, 'bandpass', 0.05, 500); [62, 69, 74, 78, 81].forEach((n, i) => this.strike(t + 0.05 + i * 0.09, hz(n), 0.10, 1.7, 'glass', undefined, (i - 2) * 0.2)); }
  chest() { const t = this.ok(); if (!t) return; [50, 57, 62, 66, 69, 74, 78, 81, 86].forEach((n, i) => { this.strike(t + i * 0.13, hz(n), 0.13, 2.8, i % 3 === 0 ? 'bell' : 'glass', undefined, Math.sin(i) * 0.5); }); for (const n of [50, 57, 62, 66]) this.tone(t + 1.1, hz(n), 0.05, 3.4, { type: 'triangle', a: 0.6, wet: 0.5 }); }
  found() { const t = this.ok(); if (t) [57, 64, 69].forEach((n, i) => this.strike(t + i * 0.16, hz(n), 0.09, 2.2, 'glass')); }
  turn() { const t = this.ok(); if (t) { for (let i = 0; i < 4; i++) this.hiss(t + i * 0.045, 2300, 5, 0.06, 0.018); this.strike(t + 0.2, 1175, 0.05, 0.7, 'glass'); } }
  click() { const t = this.ok(); if (t) { this.tone(t, 1250, 0.05, 0.04, { to: 800 }); } }
  bikeBell() { const t = this.ok(); if (t) for (let i = 0; i < 9; i++) this.strike(t + i * 0.045, 2350 + (i % 2) * 60, 0.05 * (i < 7 ? 1 : 0.6), 0.55, 'glass'); }
  mount(on: boolean) { const t = this.ok(); if (t) { this.tone(t, on ? 520 : 380, 0.05, 0.08, { type: 'triangle' }); this.hiss(t, 2600, 3, 0.08, 0.05); this.hiss(t + 0.08, 1900, 3, 0.06, 0.05); } }
  private osc: { o: OscillatorNode; g: GainNode }[] = []; private crk = 0; private crkT = 0;
  /** a radio that hisses and pops, louder the closer you are */
  crackle(l: number) { this.crk = l; this.crkT = 0.3; }
  /** two tones that beat against each other until they agree; negative: silence */
  tuner(beat: number, v: number) { const c = this.c; if (!c || !this.osc.length) return; const t = c.currentTime, on = beat >= 0; this.osc.forEach((q, i) => { q.g.gain.setTargetAtTime(on ? 0.05 * v : 0, t, 0.06); if (on && i) q.o.frequency.setTargetAtTime(220 + beat * 1.4, t, 0.04); }); if (this.L.crackle && on) { this.crk = 0.10 + 0.5 * sat(beat / 12); this.crkT = 0.2; } }
  note(f: number, v = 0.1, d = 0.8) { const t = this.ok(); if (t) this.strike(t, f, v, d, 'glass'); }
  bellNote(f: number, v: number, far: boolean) { const t = this.ok(); if (t) this.strike(t, f, v, far ? 3.4 : 2.0, 'bell'); }
  /** the small sounds of a puzzle window */
  ping(w: string) {
    const t = this.ok(); if (!t) return;
    if (w === 'tick') this.tone(t, 900, 0.03, 0.04, { type: 'triangle', to: 620 }); else if (w === 'good') { this.strike(t, 660, 0.07, 0.5, 'glass'); this.strike(t + 0.09, 990, 0.07, 0.7, 'glass'); } else if (w === 'bad') this.tone(t, 170, 0.07, 0.16, { type: 'triangle', to: 110 });
    else if (w === 'slide') this.hiss(t, 2400, 0.7, 0.05, 0.4, 'bandpass', 0.04, 1200); else if (w.startsWith('di') || w.startsWith('da')) this.tone(t, 640, 0.07, (w.startsWith('di') ? 0.17 : 0.55) * (w.endsWith('2') ? 1.7 : 1), { a: 0.008 });
    else if (w === 'kick') this.tone(t, 150, 0.3, 0.2, { to: 48 }); else if (w === 'snare') { this.hiss(t, 1900, 0.7, 0.16, 0.12, 'highpass'); this.tone(t, 210, 0.08, 0.07, { type: 'triangle' }); } else if (w === 'hat') this.hiss(t, 8200, 0.8, 0.06, 0.04, 'highpass'); else if (w === 'bell') this.strike(t, 1046, 0.09, 0.6, 'glass');
  }
  /** short pieces of the sounds of a trade; called again and again while the work goes on, v = how far it is */
  craft(kind: 'fry' | 'steam' | 'drip' | 'grind' | 'pump', v: number) {
    const t = this.ok(); if (!t) return;
    if (kind === 'fry') { this.hiss(t, 3200 + v * 1800, 0.6, 0.035 + v * 0.03, 0.2, 'highpass'); for (let i = 0; i < 3; i++) this.tone(t + Math.random() * 0.16, 500 + Math.random() * 900, 0.018, 0.02, { to: 1500 }); }
    else if (kind === 'steam') { this.hiss(t, 2600 + v * 2600, 1.1, 0.05, 0.22, 'bandpass', 0.05); this.tone(t, 260 + v * 420, 0.012, 0.18, { type: 'triangle', a: 0.05 }); }
    else if (kind === 'drip') this.tone(t, 620 + v * 520 + Math.random() * 60, 0.03, 0.06, { to: 900 + v * 500 });
    else if (kind === 'grind') { this.hiss(t, 900, 1.4, 0.07, 0.17, 'bandpass', 0.02); this.tone(t, 96 + v * 14, 0.05, 0.17, { type: 'sawtooth', a: 0.02 }); }
    else this.hiss(t, 480 + v * 700, 1.2, 0.09, 0.14, 'bandpass', 0.05, 900 + v * 900);
  }
  thud() { const t = this.ok(); if (t) { this.tone(t, 150, 0.22, 0.22, { to: 60 }); this.hiss(t, 500, 0.8, 0.10, 0.10, 'lowpass'); } }
  pour() { const t = this.ok(); if (t) for (let i = 0; i < 16; i++) { this.tone(t + i * 0.045, 420 + i * 26 + Math.random() * 180, 0.045, 0.06, { to: 700 + i * 40 }); if (i % 4 === 0) this.hiss(t + i * 0.045, 1400, 0.7, 0.09, 0.2); } }
  blip(w: string) { const t = this.ok(); if (!t) return; if (w === 'dusk') this.tone(t, 98 + Math.random() * 26, 0.05, 0.16, { type: 'triangle', wet: 0.8 }); else this.tone(t, (w === 'nel' ? 270 : w === 'old' ? 190 : 230) + Math.random() * 60, 0.022, 0.05, { type: 'triangle' }); }
  door() { const t = this.ok(); if (!t) return; this.tone(t, 190, 0.05, 0.5, { type: 'sawtooth', a: 0.18, to: 120, wet: 0.5 }); this.hiss(t + 0.05, 900, 5, 0.05, 0.4, 'bandpass', 0.1, 420, 0.5); this.tone(t + 0.62, 90, 0.3, 0.3, { to: 44, wet: 0.6 }); this.hiss(t + 0.62, 420, 0.8, 0.18, 0.16, 'lowpass', 0.002, 0, 0.5); }
  /** a gust that hits you: e = how exposed the place is, 0..1 */
  gust(e = 1) { const t = this.ok(); if (!t) return; const v = 0.12 + 0.3 * e; this.hiss(t, 230, 0.6, v, 1.7, 'bandpass', 0.35, 640); this.hiss(t + 0.15, 900, 0.8, v * 0.35, 1.2, 'bandpass', 0.4, 1700); this.tone(t, 62, v * 0.5, 1.2, { a: 0.3, to: 44 }); }
  private lureT = 0;
  /** the sound that gives a hidden place away: k = how close (0..1), pan = where */
  lure(kind: string, k: number, pan: number) {
    const t = this.ok(); if (!t || t < this.lureT) return; const v = 0.02 + 0.13 * k, r = Math.random();
    if (kind === 'tick') { this.lureT = t + 0.5; const lo = Math.floor(t * 2) % 2; this.tone(t, lo ? 1450 : 1900, v * 0.8, 0.035, { type: 'triangle', pan, wet: 0.9 }); this.tone(t, lo ? 260 : 320, v * 0.7, 0.05, { pan, wet: 0.9 }); }
    else if (kind === 'drip') { this.lureT = t + 0.45 + r * 1.3; const f = 900 + r * 900; this.tone(t, f, v, 0.09, { to: f * 1.7, a: 0.008, pan, wet: 1.4 }); if (r > 0.62) [0, 0.35, 0.7, 1.4].forEach((d, i) => this.tone(t + 0.2 + d, hz([69, 72, 71, 64][i]), v * 0.35, 0.34, { a: 0.06, pan, wet: 1.2 })); }
    else if (kind === 'hum') { this.lureT = t + 0.42; for (const [f, a] of [[50, 1], [100, 0.9], [150, 0.35], [300, 0.12]]) this.tone(t, f, v * a * 1.3, 0.42, { a: 0.16, type: 'triangle', pan }); if (r > 0.7) this.strike(t + r * 0.2, 2300 + r * 900, v * 0.25, 0.3, 'glass', undefined, pan); }
    else if (kind === 'clank') { this.lureT = t + 0.9 + r * 1.8; for (const [f, a] of [[412, 1], [655, 0.7], [1040, 0.5], [1710, 0.3]]) this.tone(t, f * (0.97 + r * 0.05), v * a * 0.7, 0.7 / (f / 400), { pan, wet: 0.5 }); this.hiss(t, 1900, 2, v * 0.6, 0.05); }
    else if (kind === 'wind') { this.lureT = t + 0.7 + r * 0.6; const f = [196, 220, 262, 294][Math.floor(r * 4)]; this.tone(t, f, v * 0.6, 1.3, { a: 0.5, pan, wet: 0.9 }); this.tone(t, f * 2.01, v * 0.2, 1.0, { a: 0.5, pan, wet: 0.9 }); }
    else { this.lureT = t + 0.35 + r * 1.1; this.strike(t, hz([74, 77, 81, 86, 89][Math.floor(r * 5)]), v * 0.7, 1.7, 'glass', undefined, pan); }
  }
  /** a short sound somewhere in the city: animals, doors, thunder. Many callers, few voices */
  at(kind: string, x: number, y: number, z: number, k = 1) {
    const t0 = this.ok(); if (!t0) return; const c = this.c!, e = this.g.cam.position, d = Math.hypot(x - e.x, y - e.y, z - e.z); const far = kind === 'thunder' ? 9000 : kind === 'boom' || kind === 'rocket' ? 1600 : kind === 'trainhorn' ? 500 : kind === 'step' ? 12 : kind === 'crossing' ? 170 : 90; if (d > far) return; const gap: Record<string, number> = { step: 0.05, flap: 0.12, thunder: 1.5, bee: 0.4 }; if (t0 < (this.limit[kind] ?? 0) || (this.busy > t0 && kind !== 'thunder' && kind !== 'boom' && kind !== 'trainhorn')) return; this.limit[kind] = t0 + (gap[kind] ?? 0.25); this.busy = t0 + 0.02;
    const p = c.createPanner(); p.panningModel = 'equalpower'; p.refDistance = kind === 'thunder' ? 400 : kind === 'boom' ? 70 : kind === 'rocket' ? 25 : 4; p.rolloffFactor = kind === 'thunder' ? 0.6 : 1.1; p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 15000 * Math.exp(-d / 120) + 700; p.connect(f).connect(this.duck); this.dest = p; const t = t0 + (kind === 'thunder' || kind === 'boom' ? Math.min(9, d / 343) : 0), r = Math.random(), T = (a: number, f0: number, v: number, l: number, o: { type?: OscillatorType; a?: number; to?: number } = {}) => this.tone(t + a, f0, v * k, l, o), N = (a: number, f0: number, q: number, v: number, l: number, ty: BiquadFilterType = 'bandpass', at = 0.004, to = 0) => this.hiss(t + a, f0, q, v * k, l, ty, at, to);
    switch (kind) {
      case 'boom': T(0, 92 + r * 30, 0.5, 0.5, { to: 34 }); N(0, 420, 0.7, 0.42, 0.22, 'lowpass', 0.002); N(0.02, 1400, 0.6, 0.10, 0.5, 'bandpass', 0.01, 500); if (r > 0.6) for (let i = 0; i < 9; i++) N(0.5 + i * 0.06 + r * 0.05, 3800, 2, 0.05, 0.03); break;
      case 'rocket': N(0, 900, 2.5, 0.10, 1.1, 'bandpass', 0.05, 3200); break;
      case 'step': N(0, 1700 + r * 700, 1.2, 0.05, 0.045); T(0, 95, 0.05, 0.06, { to: 50 }); break;
      case 'ball': T(0, 165 + r * 20, 0.16 * k + 0.03, 0.09, { to: 88 }); N(0, 900 + 900 * k, 0.8, 0.10 * k + 0.02, 0.05); break;
      case 'can': for (const [f0, a] of [[2150, 1], [3420, 0.7], [5130, 0.4]]) T(r * 0.01, f0 * (0.95 + r * 0.1), 0.05 * k * a + 0.006, 0.05); N(0, 3800, 1.6, 0.10 * k + 0.02, 0.04); break;
      case 'cup': N(0, 1500 + r * 500, 1.1, 0.07 * k + 0.01, 0.045); break;
      case 'pigeon': for (const [a, f0, l] of [[0, 300, 0.22], [0.28, 340, 0.16], [0.5, 290, 0.42]]) T(a, f0 + r * 30, 0.10, l, { a: 0.05, to: f0 * 0.88 }); break;
      case 'flap': for (let i = 0; i < 9; i++) N(i * (0.055 + r * 0.02), 700 + 300 * (i % 2), 0.8, 0.16 * (1 - i / 11), 0.035, 'bandpass', 0.008); break;
      case 'duck': for (let i = 0; i < 3 + Math.floor(r * 4); i++) { T(i * 0.19, 420 - i * 14, 0.10 * (1 - i * 0.12), 0.10, { type: 'sawtooth', a: 0.012, to: 300 }); N(i * 0.19, 1250, 5, 0.07, 0.09, 'bandpass', 0.012); } break;
      case 'coot': T(0, 1150 + r * 150, 0.09, 0.05, { type: 'square', a: 0.006, to: 900 }); N(0, 2300, 6, 0.05, 0.05); break;
      case 'goose': for (const a of [0, 0.24]) { T(a, a ? 560 : 400, 0.13, 0.18, { type: 'sawtooth', a: 0.02, to: a ? 470 : 520 }); N(a, 1500, 4, 0.05, 0.15); } break;
      case 'gull': for (let i = 0; i < 3; i++) T(i * 0.3, 1250 + i * 60, 0.09, 0.2, { type: 'triangle', a: 0.03, to: 850 }); break;
      case 'crow': for (let i = 0; i < 2 + Math.floor(r * 2); i++) { T(i * 0.36, 620, 0.07, 0.2, { type: 'sawtooth', a: 0.02, to: 470 }); N(i * 0.36, 1450, 3, 0.14, 0.2, 'bandpass', 0.02); } break;
      case 'heron': T(0, 300, 0.14, 0.3, { type: 'sawtooth', a: 0.02, to: 210 }); N(0, 900, 2, 0.12, 0.28); break;
      case 'swift': T(0, 5200, 0.035, 0.5, { a: 0.1, to: 4300 }); N(0, 5600, 6, 0.05, 0.5, 'bandpass', 0.1, 4600); break;
      case 'songbird': { const f0 = 2500 + r * 2000; for (let i = 0; i < 3 + Math.floor(r * 5); i++) T(i * 0.11, f0 * (0.88 + ((i * 7) % 5) * 0.06), 0.045, 0.07, { a: 0.012, to: f0 * (0.8 + ((i * 3) % 4) * 0.12) }); break; }
      case 'frog': for (let i = 0; i < 7; i++) T(i * 0.06, 900 + r * 120, 0.05, 0.03, { type: 'square', a: 0.006 }); break;
      case 'owl': for (const [a, l] of [[0, 0.5], [0.95, 0.12], [1.15, 0.12], [1.35, 0.7]]) T(a, 385, 0.10, l, { a: 0.07, to: 360 }); break;
      case 'bee': T(0, 215 + r * 30, 0.03, 0.5, { type: 'sawtooth', a: 0.15, to: 195 }); break;
      case 'cat': T(0, 520, 0.09, 0.5, { type: 'triangle', a: 0.12, to: 380 }); T(0, 1040, 0.04, 0.45, { a: 0.12, to: 780 }); break;
      case 'dog': for (let i = 0; i < 2; i++) { T(i * 0.3, 430, 0.13, 0.11, { type: 'sawtooth', a: 0.008, to: 230 }); N(i * 0.3, 1100, 1.4, 0.14, 0.10); } break;
      case 'umbrella': N(0, 900, 0.8, 0.12, 0.22, 'bandpass', 0.05, 2200); T(0.24, 700, 0.04, 0.03); break;
      case 'doors': for (const [a, f0, l] of [[0, 784, 0.45], [0.26, 622, 0.7]]) { T(a, f0, 0.07, l, { a: 0.006 }); T(a, f0 * 2.01, 0.02, l * 0.5, { a: 0.004 }); } N(0.62, 2600, 0.8, 0.13, 0.55, 'bandpass', 0.02, 900); T(1.16, 105, 0.15, 0.14, { to: 60 }); N(1.16, 700, 0.9, 0.06, 0.07); break; // two notes, a sigh of air, the rubber lips
      case 'brake': T(0, 2350, 0.03, 0.6, { a: 0.2, to: 1900 }); N(0, 3000, 5, 0.03, 0.6, 'bandpass', 0.2); break;
      case 'stopbell': T(0, 1320, 0.09, 0.5, { a: 0.003 }); T(0, 2640, 0.03, 0.3, { a: 0.003 }); break;
      case 'checkin': T(0, 1760, 0.07, 0.09, { a: 0.004 }); break;
      case 'chime': T(0, 660, 0.06, 0.35, { a: 0.01 }); T(0.22, 880, 0.06, 0.5, { a: 0.01 }); break;
      case 'airbrake': N(0, 3800, 0.6, 0.16, 0.35, 'highpass', 0.01); break;
      case 'honk': { const f0 = 330 + r * 90, l = 0.34 + r * 0.5; for (const q of [f0, f0 * 1.26]) { T(0.12, q, 0.075, l, { type: 'sawtooth', a: 0.012 }); if (r > 0.55) T(0.24 + l, q, 0.075, 0.3, { type: 'sawtooth', a: 0.012 }); } break; }
      case 'trainhorn': for (const [a, q] of [[0, [370, 466]], [0.7, [311, 392]]] as const) for (const f0 of q) T(a, f0, 0.16, 0.6, { type: 'sawtooth', a: 0.04 }); break;
      case 'indicator': T(0, 1500, 0.015, 0.012); break;
      case 'crossing': for (const [m, v, l] of [[1, 0.10, 0.5], [2.41, 0.05, 0.26], [3.9, 0.03, 0.14], [5.6, 0.015, 0.07]]) T(0, 1120 * m, v, l, { a: 0.002 }); N(0, 4200, 1.5, 0.05, 0.015); break; // a hammer on a small steel bell
      case 'railclack': for (const a of [0, 0.09]) { T(a, 120, 0.16, 0.07, { to: 70 }); N(a, 1300, 1.5, 0.07, 0.04); } break;
      case 'gust': N(0, 260, 0.7, 0.34, 1.5, 'bandpass', 0.7, 720); break;
      case 'thunder': N(0, 3200, 0.4, 1.2, 0.25, 'lowpass', 0.005, 500); for (let i = 0; i < 5; i++) { N(0.12 + i * 0.42 + r * 0.3, 210 - i * 18, 0.6, 3.4 * (1 - i * 0.15), 1.6, 'lowpass', 0.12); T(0.12 + i * 0.42 + r * 0.3, 58 - i * 4, 0.5 * (1 - i * 0.16), 1.3, { type: 'triangle', a: 0.1, to: 34 }); } break;
    }
    this.dest = null;
  }
  honk(k: string) { const t = this.ok(); if (!t) return; if (k === 'bike') this.bikeBell(); else for (const f of [370, 466]) this.tone(t, f, 0.05, 0.28, { type: 'sawtooth', a: 0.02 }); }
  // ---- continuous layers -------------------------------------------------
  update(dt: number) {
    const c = this.c; if (!c || c.state !== 'running') return; const g = this.g, P = g.player, p = P.pos, t = c.currentTime; this.siren(); const set = (k: string, v: number, f?: number) => { const l = this.L[k]; l.g.gain.setTargetAtTime(v, t, 0.18); if (f) l.f.frequency.setTargetAtTime(f, t, 0.18); };
    const ground = g.hf.at(p.x, p.z), up = Math.max(0, p.y - ground), speed = P.vel.length(), night = G.uNight.value; this.under = p.y < ground - 1.6 ? Math.min(1, this.under + dt * 2) : Math.max(0, this.under - dt * 2); const open = 1 - this.under;
    let green = 0, wet = 0, road = 0; for (let i = 0; i < 12; i++) { const a = i * 0.524, r = i % 2 ? 9 : 24; const id = g.hf.id(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r); if (id === ID.grass || id === ID.forest || id === ID.shrub || id === ID.meadow) green++; else if (id === ID.water) wet++; else if (id === ID.asphalt || id === ID.klinker) road++; } green /= 12; wet /= 12; road /= 12;
    const W = G.uWind.value, rain = G.uRain.value * open; const gust = (0.6 + 0.4 * Math.sin(g.clock * 0.31) * Math.sin(g.clock * 0.13 + 1)) * clamp(0.55 + 0.45 * W.z, 0.5, 2.4);
    if ((this.srcT -= dt) < 0) { this.srcT = 0.09; this.canyon += ((() => { let b = 0; for (let i = 0; i < 10; i++) if (g.hf.id(p.x + Math.cos(i * 0.628) * 13, p.z + Math.sin(i * 0.628) * 13) === ID.building) b++; return b / 10; })() * open - this.canyon) * 0.25; this.src.length = 0; if (open > 0.5) { const T = g.traffic as any, F = g.people as any; if (T?.sources) this.src.push(...T.sources()); if (F?.sources) this.src.push(...F.sources()); const wy = g.hf.at(-226, 2062); this.src.push({ id: 'weir', kind: 'water', x: -226, y: wy, z: 2062, k: 1 }); } }
    { const f = g.cam.getWorldDirection(g.cam.position.clone()); this.fw = f; this.voices?.ears(g.cam.position, f); this.voices?.update(dt, this.src, g.cam.position, P.vel, open, G.uWet.value, (q) => { const o = g.cam.position.clone(), v = o.clone().set(q.x, q.y + 1, q.z).sub(o), l = v.length(); if (l < 4) return false; const h = g.ph.raycast(o, v.divideScalar(l), Math.min(l - 2, 60), { movers: false, terrain: false }); return !!h; }); }
    { const calm = g.quest.focus || g.quest.talking ? 0.4 : this.lureT > t - 1 ? 0.6 : 1; this.duck.gain.setTargetAtTime(calm, t, 0.35); }
    set('rain', 0.085 * rain * (0.5 + 0.5 * rain), 1500 + 1500 * rain); set('drum', 0.05 * rain * this.canyon, 420 + 240 * rain); { let reed = 0; for (let i = 0; i < 6; i++) if (g.hf.id(p.x + Math.cos(i * 1.05) * 7, p.z + Math.sin(i * 1.05) * 7) === ID.reed) reed++; set('reeds', 0.03 * (reed / 6) * gust * open); } set('wind', (0.018 + 0.055 * smooth(4, 60, up)) * gust * open, 300 + 420 * gust + 300 * smooth(10, 60, up)); set('leaves', 0.010 * green * gust * open); set('city', (0.05 + 0.12 * road) * (1 - night * 0.45) * open * (1 - 0.6 * smooth(20, 70, up))); set('water', 0.03 * wet * open); set('air', (P.gliding ? 0.10 : 0) + 0.10 * smooth(11, 30, speed), 420 + speed * 42); set('room', 0.16 * this.under);
    this.crkT -= dt; const cr = this.crkT > 0 ? this.crk : 0; set('crackle', cr * 0.15 * (0.6 + 0.4 * Math.sin(t * 13) * Math.sin(t * 5.1)), 1500 + 900 * Math.sin(t * 2.7)); if (cr > 0.05 && Math.random() < dt * 14 * cr) this.hiss(t, 3000 + Math.random() * 2500, 4, 0.16 * cr, 0.02); const nr = g.traffic?.near; if (nr) { set('road', 0.32 * nr.road * open, 300 + 260 * nr.road); set('rail', 0.5 * nr.rail * open); }
    this.engine(); this.radio(); set('tyre', P.biking && P.grounded ? 0.055 * smooth(0.5, 9, speed) : 0, 260 + speed * 34);
    if (P.biking && !P.motor) { this.tick -= speed * dt; if (this.tick < 0 && speed > 0.6) { this.tick = P.pedal > 0.5 ? 1.1 : 0.16; if (P.pedal <= 0.5) this.hiss(t, 4200, 6, 0.035, 0.012); else this.hiss(t, 1500, 5, 0.012, 0.02); } }
    // birds by day, crickets by night
    this.bird -= dt; if (this.bird < 0 && open > 0.9) { if (night < 0.4) { this.bird = 0.8 + Math.random() * (5.5 - 4 * green); const f0 = 2300 + Math.random() * 2200, n = 2 + Math.floor(Math.random() * 5), pan = Math.random() * 1.6 - 0.8, v = 0.010 + 0.016 * green; for (let i = 0; i < n; i++) this.tone(t + i * (0.09 + Math.random() * 0.05), f0 * (0.9 + Math.random() * 0.25), v, 0.07, { to: f0 * (0.8 + Math.random() * 0.6), a: 0.012, pan, wet: 0.4 }); } else { this.bird = 0.5 + Math.random() * 1.6; if (green > 0.15) for (let i = 0; i < 6; i++) this.tone(t + i * 0.055, 4300, 0.006 * green * 2, 0.03, { a: 0.008, pan: Math.sin(this.bird * 9) }); } }
    // the church strikes now and then; louder when you are near
    this.bell -= dt; if (this.bell < 0) { this.bell = 55 + Math.random() * 50; const d = Math.hypot(p.x - 497, p.z - 520); const v = 0.13 * Math.exp(-d / 420) * open; if (v > 0.004) for (let i = 0; i < 4; i++) this.strike(t + i * 1.7, 196, v, 4.5, 'bell', undefined, clamp((497 - p.x) / 400, -0.7, 0.7)); }
    if (!((g.drive.driving || this.pocket) && this.station >= 0)) this.score(t, !!g.quest.active, night);
  }
  /** slow generative score: soft pads, and glass notes that grow denser while a puzzle is near */
  private score(t: number, puzzle: boolean, night: number) {
    if (this.nextNote < t - 1) this.nextNote = t + 1.5; if (this.nextNote > t + 0.3) return; const at = this.nextNote, i = this.step++; const roots = [50, 45, 47, 43]; const eighth = puzzle ? 0.36 : 0.52; this.nextNote += eighth;
    if (i % 16 === 0) { this.bar++; const r = roots[this.bar % 4]; for (const n of [r, r + 7, r + 12, r + 16 - (r === 47 ? 1 : 0)]) { this.tone(at, hz(n), 0.024, eighth * 17, { type: 'triangle', a: eighth * 6, bus: this.mus, pan: (n % 3) * 0.3 - 0.3 }); this.tone(at, hz(n) * 1.003, 0.016, eighth * 17, { a: eighth * 6, bus: this.mus }); } }
    const k = Math.sin(i * 12.9898 + this.bar * 78.233) * 43758.5453, u = k - Math.floor(k); if (u < (puzzle ? 0.52 : 0.22)) { const o = Math.floor(u * 977) % 10; this.strike(at, hz(74 - (night > 0.5 ? 12 : 0) + PENTA[o % 5] + (o > 4 ? 12 : 0) - 12), 0.028 + 0.02 * (i % 4 === 0 ? 1 : 0), 1.9, 'glass', this.mus, Math.sin(i * 1.7) * 0.5); }
  }
  wire() { this.g.radar.on.flash = () => { const t = this.ok(); if (t) { this.hiss(t, 5200, 0.7, 0.22, 0.05, 'highpass'); this.tone(t, 2600, 0.05, 0.03, { to: 900 }); this.hiss(t + 0.09, 2400, 1.2, 0.08, 0.05); } }; this.g.lampRun.on.throw = (n) => this.lampCatch(n); const J = this.g.jobs; J.on.got = () => { const t = this.ok(); if (t) [74, 78, 81].forEach((n, i) => this.strike(t + i * 0.08, hz(n), 0.07, 1.1, 'glass')); }; J.on.ring = () => this.found(); this.g.drive.on = { ...this.g.drive.on, door: (o) => this.carDoor(o), crash: (k) => this.crash(k), horn: (b) => this.horn(b), start: () => this.crank() }; const P = this.g.player; P.on.jump = () => this.jump(); P.on.land = (v) => this.land(v); P.on.roll = () => this.whoosh(); P.on.glide = (b) => { if (b) this.whoosh(); }; P.on.splash = () => this.splash(); P.on.grab = () => this.foot(1.4); P.on.bike = (b) => this.mount(b); const M = P.moves; M.on = { hang: () => { this.foot(1.1); this.thump(0.5); }, pull: () => this.cloth(), wall: () => { this.foot(1.5); this.jump(); }, vault: () => this.cloth(), let: () => this.cloth(), rope: () => this.rope(), empty: () => this.click() }; this.g.hero.footCb = () => { if (P.grounded) this.foot(0.75 + 0.05 * P.speed()); }; void this.side; }
}
