import { clamp, sat, smooth } from './noise';
import { touchMode } from './touch-mode';

/** something that makes a sound for as long as it is near: cars, buses, trains, bicycles, water, people talking */
export interface Source { id: number | string; kind: 'car' | 'ev' | 'van' | 'bus' | 'train' | 'bike' | 'water' | 'talk' | 'cafe' | 'vent' | 'signal'; x: number; y: number; z: number; vx?: number; vz?: number; /** 0..1: engine load, flow, how lively */ k?: number }
type V = { x: number; y: number; z: number };
interface Voice { id: number | string | null; kind: string; pan: PannerNode; occ: BiquadFilterNode; gain: GainNode; nf: BiquadFilterNode; ng: GainNode; o1: OscillatorNode; o2: OscillatorNode; og: GainNode; of: BiquadFilterNode; ns: AudioBufferSourceNode; hold: number; blk: number; ot: number }
/** loudness, reach (m), engine note (Hz), tyre/noise colour (Hz), share of tone */
const K: Record<Source['kind'], [number, number, number, number, number]> = { car: [0.5, 70, 58, 620, 0.4], ev: [0.34, 55, 240, 760, 0.12], van: [0.6, 75, 46, 520, 0.5], bus: [0.8, 95, 36, 420, 0.6], train: [1.1, 210, 70, 380, 0.25], bike: [0.10, 14, 0, 2600, 0], water: [0.42, 45, 0, 950, 0], talk: [0.10, 16, 165, 700, 0.25], cafe: [0.20, 30, 150, 900, 0.2], vent: [0.16, 22, 98, 340, 0.4], signal: [0.09, 24, 0, 0, 0] };

/** A small pool of sounding things in space. Direction and distance come from the panner, Doppler from the relative speed, walls between ear and source take the treble away. */
export class Voices {
  private pool: Voice[] = []; private ray = 0;
  constructor(private c: AudioContext, noise: AudioBuffer, out: AudioNode, private rev: AudioNode, n = 10) {
    for (let i = 0; i < n; i++) { const pan = c.createPanner(); pan.panningModel = i < 5 && !touchMode ? 'HRTF' : 'equalpower'; pan.distanceModel = 'inverse'; pan.refDistance = 4; pan.rolloffFactor = 1.25; const occ = c.createBiquadFilter(); occ.type = 'lowpass'; occ.frequency.value = 18000; const gain = c.createGain(); gain.gain.value = 0; const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.Q.value = 0.55; const ng = c.createGain(); const ns = c.createBufferSource(); ns.buffer = noise; ns.loop = true; ns.start(0, Math.random() * 2); const o1 = c.createOscillator(), o2 = c.createOscillator(); o1.type = 'sawtooth'; o2.type = 'triangle'; const of = c.createBiquadFilter(); of.type = 'lowpass'; of.frequency.value = 380; const og = c.createGain(); o1.start(); o2.start(); ns.connect(nf).connect(ng).connect(gain); o1.connect(of); o2.connect(of); of.connect(og).connect(gain); gain.connect(occ).connect(pan).connect(out); const w = c.createGain(); w.gain.value = 0.10; pan.connect(w).connect(rev); this.pool.push({ id: null, kind: '', pan, occ, gain, nf, ng, o1, o2, og, of, ns, hold: 0, blk: 0, ot: Math.random() }); }
  }
  /** where the ears are */
  ears(p: V, f: V) { const L = this.c.listener, t = this.c.currentTime; if (L.positionX) { L.positionX.setTargetAtTime(p.x, t, 0.03); L.positionY.setTargetAtTime(p.y, t, 0.03); L.positionZ.setTargetAtTime(p.z, t, 0.03); L.forwardX.setTargetAtTime(f.x, t, 0.03); L.forwardY.setTargetAtTime(f.y, t, 0.03); L.forwardZ.setTargetAtTime(f.z, t, 0.03); } else { (L as any).setPosition(p.x, p.y, p.z); (L as any).setOrientation(f.x, f.y, f.z, 0, 1, 0); } }
  update(dt: number, list: Source[], ear: V, vel: V, open: number, wet: number, blocked: (s: Source) => boolean) {
    const t = this.c.currentTime; const L = list.map((s) => { const d = Math.hypot(s.x - ear.x, s.y - ear.y, s.z - ear.z), k = K[s.kind]; return { s, d, k, l: d > k[1] ? 0 : (k[0] / Math.max(4, d)) * (1 - smooth(k[1] * 0.6, k[1], d)) }; }).filter((q) => q.l > 0).sort((a, b) => b.l - a.l).slice(0, this.pool.length);
    const free = new Set(this.pool); const todo: typeof L = []; for (const q of L) { const v = this.pool.find((w) => w.id === q.s.id && free.has(w)); if (v) { free.delete(v); this.drive(v, q.s, q.d, q.k, dt, t, ear, vel, open, wet, blocked); } else todo.push(q); }
    for (const v of free) { v.hold -= dt; v.gain.gain.setTargetAtTime(0, t, 0.12); if (v.hold <= 0) { const q = todo.shift(); v.id = null; if (q) { v.id = q.s.id; v.kind = q.s.kind; v.hold = 0.5; const [, , f, n, sh] = q.k; v.nf.frequency.setValueAtTime(n || 500, t); v.og.gain.setValueAtTime(sh, t); v.ng.gain.setValueAtTime(1 - sh, t); v.o1.frequency.setValueAtTime(f || 40, t); v.o2.frequency.setValueAtTime((f || 40) * 2.01, t); v.pan.positionX.setValueAtTime(q.s.x, t); v.pan.positionY.setValueAtTime(q.s.y, t); v.pan.positionZ.setValueAtTime(q.s.z, t); } } }
    this.ray++;
  }
  private drive(v: Voice, s: Source, d: number, k: (typeof K)['car'], dt: number, t: number, ear: V, vel: V, open: number, wet: number, blocked: (s: Source) => boolean) {
    v.hold = 0.5; const spd = Math.hypot(s.vx || 0, s.vz || 0), load = s.k ?? 0.5; const dx = (s.x - ear.x) / (d || 1), dz = (s.z - ear.z) / (d || 1); const app = -((s.vx || 0) - vel.x) * dx - ((s.vz || 0) - vel.z) * dz; const dop = clamp(343 / (343 - clamp(app, -60, 60)), 0.8, 1.25);
    v.pan.positionX.setTargetAtTime(s.x, t, 0.04); v.pan.positionY.setTargetAtTime(s.y, t, 0.04); v.pan.positionZ.setTargetAtTime(s.z, t, 0.04); const [loud, reach, f, n, sh] = k; const edge = 1 - smooth(reach * 0.6, reach, d);
    if (((this.ray + this.pool.indexOf(v) * 3) & 15) === 0) v.blk = blocked(s) ? 1 : 0; v.occ.frequency.setTargetAtTime(v.blk ? 640 : 17000 * Math.exp(-d / 160) + 900, t, 0.18); let g = loud, rev = 1, noise = 1 - sh;
    switch (s.kind) {
      case 'car': case 'van': case 'bus': rev = 0.75 + spd * 0.055 + load * 0.5 - Math.floor(spd / 5.5) * 0.22; g *= 0.22 + 0.3 * load + 0.55 * sat(spd / 14); noise = (0.12 + sat(spd / 13)) * (1 + wet * 1.3); break;
      case 'ev': rev = 0.6 + spd * 0.11; g *= 0.06 + sat(spd / 12); noise = sat(spd / 9) * (1 + wet * 1.3); break;
      case 'train': rev = 0.8 + spd * 0.03; g *= 0.16 + sat(spd / 20); noise = 0.25 + sat(spd / 16); break;
      case 'bike': g *= sat(spd / 5); noise = 0.4 + 0.6 * Math.abs(Math.sin(t * (4 + spd * 4))); break;
      case 'talk': case 'cafe': rev = 1 + 0.18 * Math.sin(t * 2.7 + v.ot * 40) + 0.1 * Math.sin(t * 7.1 + v.ot * 9); g *= (0.35 + 0.65 * load) * (0.45 + 0.55 * Math.max(0, Math.sin(t * 5.3 + v.ot * 17) * Math.sin(t * 1.3 + v.ot * 5) + 0.3)); break;
      case 'water': g *= 0.3 + 0.7 * load; break;
    }
    v.gain.gain.setTargetAtTime(g * edge * open * (s.kind === 'talk' || s.kind === 'cafe' || s.kind === 'bike' ? 1.6 : s.kind === 'water' || s.kind === 'ev' ? 1.1 : 0.5), t, 0.07); v.og.gain.setTargetAtTime(sh * (s.kind === 'car' ? 1.2 : 1), t, 0.1); v.ng.gain.setTargetAtTime(noise, t, 0.1); if (f) { v.o1.frequency.setTargetAtTime(f * rev * dop, t, 0.06); v.o2.frequency.setTargetAtTime(f * rev * dop * 2.01, t, 0.06); } if (n) v.nf.frequency.setTargetAtTime(n * dop * (1 + wet * 0.7) * (0.8 + spd * 0.03), t, 0.1); v.ns.playbackRate.setTargetAtTime(dop, t, 0.08); void dt; void this.rev;
  }
}
