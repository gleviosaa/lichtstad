/** What the car radio plays: four stations, every note made here while you drive. No recordings, nothing to license. */
export const STATIONS: { name: string; mhz: string; kind: [string, string] }[] = [
  { name: 'Radio Philips', mhz: '91.8', kind: ['Gece cazı', 'Night jazz'] }, { name: 'Strijp-S FM', mhz: '96.4', kind: ['Elektronik', 'Electronic'] }, { name: 'Dommelgolf', mhz: '102.1', kind: ['Yavaş ritimler', 'Slow beats'] }, { name: 'Carillon', mhz: '106.7', kind: ['Çan kulesi ve yaylılar', 'Bell tower and strings'] },
];
const hz = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
type Shape = { type?: OscillatorType; a?: number; d: number; v: number; cut?: number; q?: number; sweep?: number; pan?: number; det?: number; hold?: number };
/** a tune that is the same every time for the same bar: chance with a memory */
const dice = (a: number, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

export class Radio {
  on = -1; private out: GainNode; private bus: GainNode; private lo: BiquadFilterNode; private hi: BiquadFilterNode; private noise: AudioBuffer; private next = 0; private step = 0; private echo: DelayNode;
  constructor(private c: BaseAudioContext, dest: AudioNode, noise: AudioBuffer) {
    this.noise = noise; this.bus = c.createGain(); this.lo = c.createBiquadFilter(); this.lo.type = 'lowpass'; this.lo.frequency.value = 7000; this.hi = c.createBiquadFilter(); this.hi.type = 'highpass'; this.hi.frequency.value = 70; this.out = c.createGain(); this.out.gain.value = 0; this.bus.connect(this.hi).connect(this.lo).connect(this.out).connect(dest);
    this.echo = c.createDelay(1); this.echo.delayTime.value = 0.32; const fb = c.createGain(); fb.gain.value = 0.34; const w = c.createGain(); w.gain.value = 0.3; this.echo.connect(fb).connect(this.echo); this.echo.connect(w).connect(this.bus);
  }
  tune(i: number) { this.on = i; this.next = 0; this.step = 0; const t = this.c.currentTime; if (i >= 0) this.hiss(t, 1900, 0.8, 0.05, 0.3, 'bandpass'); }
  /** v = loudness; inside the car the whole range is there, from outside mostly the bass comes through the doors */
  level(v: number, inside: boolean) { const t = this.c.currentTime; this.out.gain.setTargetAtTime(this.on < 0 ? 0 : v * [1, 0.85, 1.15, 1.9][this.on], t, 0.12); this.lo.frequency.setTargetAtTime(inside ? 9000 : 3200, t, 0.1); }
  /** writes the notes of the next moment */
  update(ahead = 0.3) { if (this.on < 0) return; const t = this.c.currentTime; if (this.next < t - 0.5) this.next = t + 0.12; while (this.next < t + ahead) { const L = [this.jazz, this.club, this.slow, this.tower][this.on].call(this, this.next, this.step++); this.next += L; } }

  private v(t: number, n: number, s: Shape, wet = 0) { const c = this.c, o = c.createOscillator(), g = c.createGain(), a = s.a ?? 0.005, e = t + a + (s.hold ?? 0); o.type = s.type ?? 'triangle'; o.frequency.value = hz(n); o.detune.value = s.det ?? 0; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(s.v, t + a); g.gain.setValueAtTime(s.v, e); g.gain.exponentialRampToValueAtTime(0.0001, e + s.d); const p = c.createStereoPanner(); p.pan.value = s.pan ?? 0; if (s.cut) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = s.q ?? 1; f.frequency.setValueAtTime(s.cut * (s.sweep ?? 1), t); f.frequency.exponentialRampToValueAtTime(s.cut, t + a + s.d * 0.6); o.connect(f).connect(g); } else o.connect(g); g.connect(p).connect(this.bus); if (wet) { const w = c.createGain(); w.gain.value = wet; p.connect(w).connect(this.echo); } o.start(t); o.stop(e + s.d + 0.03); }
  private hiss(t: number, f: number, q: number, v: number, d: number, type: BiquadFilterType = 'highpass') { const c = this.c, s = c.createBufferSource(); s.buffer = this.noise; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(b).connect(g).connect(this.bus); s.start(t, dice(t) * 2, d + 0.03); }
  private kick(t: number, v: number, f0 = 125, d = 0.24) { const c = this.c, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(43, t + 0.09); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(this.bus); o.start(t); o.stop(t + d + 0.02); }

  /** upright bass, brushes and a vibraphone over the changes of a slow swing, triplet by triplet */
  private jazz(t: number, i: number) {
    const L = 60 / 132 / 3, b3 = i % 3, beat = Math.floor(i / 3) % 4, bar = Math.floor(i / 12), CH = [[50, 65, 69, 72, 76], [43, 65, 71, 74, 76], [48, 64, 67, 71, 74], [45, 64, 67, 73, 77], [50, 65, 69, 72, 76], [43, 65, 71, 75, 80], [48, 64, 67, 71, 74], [48, 64, 67, 71, 74]][bar % 8], nx = [50, 43, 48, 45, 50, 43, 48, 48][(bar + 1) % 8];
    if (b3 === 0) { const w = beat === 0 ? CH[0] : beat === 3 ? nx + (dice(bar, 3) < 0.5 ? 1 : -1) : CH[0] + [0, 4, 7, 9][Math.floor(dice(bar, beat) * 4)] - (dice(bar, beat + 9) < 0.3 ? 12 : 0); this.v(t, w, { d: 0.42, v: 0.30, cut: 420, sweep: 2.4 }); this.v(t, w, { type: 'sine', d: 0.36, v: 0.16 }); }
    if (b3 === 0 || (b3 === 2 && beat % 2 === 1)) this.hiss(t, 6200, 0.6, b3 ? 0.03 : 0.045, b3 ? 0.06 : 0.16); if (b3 === 0 && beat % 2 === 1) this.hiss(t, 2400, 0.7, 0.05, 0.12, 'bandpass');
    if ((b3 === 0 && beat === 0) || (b3 === 2 && beat === 1 && dice(bar, 5) < 0.6)) for (const n of CH.slice(1)) this.v(t, n, { type: 'sine', d: 1.1, v: 0.036, pan: (n % 3) * 0.2 - 0.2 }, 0.2);
    const r = dice(i, 7); if (Math.floor(bar / 4) % 2 === 1 || bar % 4 === 3) if (r < (b3 === 1 ? 0.12 : 0.46)) { const S = [...CH.slice(1), CH[1] + 12, CH[2] + 12], n = S[Math.floor(dice(i, 2) * S.length)] + 12; this.v(t, n, { type: 'sine', d: 0.9, v: 0.085 }, 0.35); this.v(t, n + 24, { type: 'sine', d: 0.16, v: 0.018 }); } return L;
  }
  /** four to the floor, a rolling bass and an arpeggio that opens and closes */
  private club(t: number, i: number) {
    const L = 60 / 121 / 4, s = i % 16, bar = Math.floor(i / 16), sec = Math.floor(bar / 8) % 4, root = [45, 45, 41, 43][Math.floor(bar / 2) % 4], open = 0.5 + 0.5 * Math.sin((bar / 16) * 6.283 + s / 40);
    if (s % 4 === 0 && sec !== 2) this.kick(t, 0.5); if (s % 4 === 2) this.hiss(t, 7600, 0.7, 0.07, 0.07); if (sec > 0 && s % 2 === 1) this.hiss(t, 9200, 0.7, 0.022, 0.03); if (s % 8 === 4 && sec !== 0) { this.hiss(t, 1700, 0.8, 0.16, 0.13, 'bandpass'); this.hiss(t + 0.012, 1500, 0.8, 0.1, 0.16, 'bandpass'); }
    if (s % 4 !== 0) this.v(t, root - 12 + (s === 7 || s === 14 ? 12 : 0), { type: 'sawtooth', d: 0.12, v: 0.2, cut: 260 + 260 * open, q: 5, sweep: 2.6 }); if (sec !== 1) { const A = [0, 7, 12, 15, 19, 15, 12, 7], n = root + 12 + A[(i * (bar % 2 ? 3 : 1)) % 8]; this.v(t, n, { type: 'sawtooth', d: 0.15, v: 0.05, cut: 600 + 3200 * open, q: 4, sweep: 1.6, pan: s % 2 ? 0.35 : -0.35 }, 0.5); }
    if (s === 0) for (const k of [0, 3, 7, 10]) this.v(t, root + 24 + k, { type: 'sawtooth', a: 0.25, hold: L * 9, d: L * 6, v: 0.016, cut: 1100 + 900 * open, det: k * 2 - 9, pan: k / 8 - 0.6 }, 0.3); return L;
  }
  /** dusty drums, warm electric piano, a melody with plenty of room */
  private slow(t0: number, i: number) {
    const q = 60 / 78 / 4, s = i % 16, L = s % 2 === 0 ? q * 1.14 : q * 0.86, bar = Math.floor(i / 16), t = t0 + 0.006 * dice(i, 4), C = [[41, 56, 60, 63, 67], [46, 56, 62, 65, 69], [39, 55, 58, 62, 65], [44, 55, 60, 63, 67]][bar % 4];
    if (s === 0 || s === 7 || (s === 10 && bar % 2)) this.kick(t, 0.42, 96, 0.3); if (s === 4 || s === 12) { this.hiss(t, 1500, 0.6, 0.15, 0.17, 'bandpass'); this.v(t, 52, { d: 0.09, v: 0.08 }); } if (s % 2 === 0) this.hiss(t, 7000, 0.6, s % 4 ? 0.045 : 0.025, 0.05); if (dice(i, 8) < 0.2) this.hiss(t, 4200, 3, 0.012, 0.012, 'bandpass');
    if (s === 0 || s === 9) for (const n of C.slice(1)) { this.v(t + (n % 5) * 0.006, n, { type: 'sine', a: 0.012, d: 1.5, v: s ? 0.045 : 0.062, pan: (n % 4) * 0.15 - 0.2 }, 0.15); this.v(t, n + 12, { type: 'sine', d: 0.3, v: 0.012 }); } if (s === 0 || s === 6 || s === 10) this.v(t, C[0], { d: 0.5, v: 0.24, cut: 300, sweep: 1.8 });
    if (bar % 4 > 1 && s % 2 === 0 && dice(i, 3) < 0.42) this.v(t, [72, 75, 77, 79, 82, 84][Math.floor(dice(i, 6) * 6)] - 0, { type: 'triangle', a: 0.03, d: 0.7, v: 0.055, cut: 1500 }, 0.55); return L;
  }
  /** the tower plays a slow waltz, the strings answer */
  private tower(t: number, i: number) {
    const L = 60 / 92 / 2, s = i % 6, bar = Math.floor(i / 6), C = [[50, 57, 62, 66, 69], [55, 59, 62, 67, 71], [57, 61, 64, 69, 73], [50, 57, 62, 66, 69], [47, 59, 62, 66, 71], [52, 59, 64, 67, 71], [57, 61, 64, 67, 73], [50, 57, 62, 66, 69]][bar % 8]; const bell = (n: number, v: number) => { for (const [r, a, d] of [[-12, 0.4, 2.2], [0, 1, 1.8], [3.02, 0.4, 1.2], [7, 0.25, 0.9], [12, 0.5, 0.8], [19.4, 0.16, 0.4]]) this.v(t, n + r, { type: 'sine', d, v: v * a, pan: Math.sin(n) * 0.3 }, 0.25); };
    const M = [[78, 0, 76, 0, 74, 0], [71, 0, 0, 74, 76, 78], [76, 0, 73, 0, 69, 0], [74, 0, 0, 0, 0, 69], [74, 0, 78, 0, 81, 0], [79, 0, 78, 0, 76, 0], [73, 0, 76, 0, 79, 0], [78, 0, 74, 0, 0, 0]][bar % 8][s]; if (M && Math.floor(bar / 8) % 3 !== 2) bell(M + (Math.floor(bar / 16) % 2 ? 12 : 0), 0.085); if (s === 0) bell(C[0] + 12, 0.05); if (s === 2 || s === 4) for (const n of C.slice(2, 4)) this.v(t, n, { type: 'triangle', d: 0.22, v: 0.05, cut: 1400 });
    if (s === 0) for (const n of C.slice(1)) for (const k of [-6, 6]) this.v(t, n, { type: 'sawtooth', a: 0.5, hold: L * 3, d: L * 3.4, v: Math.floor(bar / 8) % 3 === 0 ? 0.008 : 0.016, cut: 1300, det: k, pan: k / 14 }, 0.1); return L;
  }
}
