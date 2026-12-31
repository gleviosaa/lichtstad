import type { Game } from '../game/game';
import type { Puzzle } from '../game/kit';
import { EASE } from '../game/ease';
import { G } from '../render/globals';
import type { Cue, Music } from './music';
import { songOf, type SongId } from './songs';
import { clamp, sat } from './noise';

/** walking pieces for the time of day and the weather */
const WALKS = { day: ['stroll', 'canal'], dusk: ['evening', 'stroll', 'canal'], night: ['lamplight', 'evening', 'canal'], rain: ['drizzle', 'evening', 'lamplight'], inside: ['evening', 'canal'] } satisfies Record<string, SongId[]>;
/** puzzles you solve with your ears: the music keeps out of the way */
const EARS = new Set(['bells', 'radio', 'find']);

/** Decides what the music is about: which puzzle, race or walk, and how far along you are. */
export class Conductor {
  /** the puzzle being climbed; standing in the street beside one is not enough */ private on: Puzzle | null = null; private away = 0; private lit = 0; private rest = 2; private walk: SongId = 'lamplight'; private quiet = 0; private past = new Set<Puzzle>(); private last: Cue | null = null; private linger = 0;
  /** 0..1: falling fast */ fall = 0;
  constructor(private g: Game, private m: Music) {}
  /** the player has started on the course: off the ground on it, or a lamp of it was lit */
  private climb(p: Puzzle | null, dt: number) {
    const g = this.g, h = g.hpos, P = g.player;
    if (this.on?.done && !this.past.has(this.on)) { this.past.add(this.on); this.on = null; this.quiet = 7; this.linger = 0; this.m.stop(this.m.out.context.currentTime, true); return; }
    if (p && !p.done && p.kind !== 'race' && !p.free) { const n = p.lanterns.reduce((a, l) => a + (l.lit ? 1 : 0), 0), b = p.bounds, M = 14, within = !!p.room || (h.x > b.min.x + M && h.x < b.max.x - M && h.z > b.min.z + M && h.z < b.max.z - M), foot = !P.biking && !P.driving && !g.trip.riding; const up = !!p.room || !!P.mover || (P.grounded && h.y - g.hf.at(h.x, h.z) > 0.9);
      if (this.on !== p) { if (foot && within && (up || (this.lit >= 0 && n > this.lit && this.near === p))) { this.on = p; this.away = 0; } } else this.away = foot && within && (up || !P.grounded) ? 0 : this.away + dt; this.lit = n; this.near = p; } else { this.near = null; this.away += dt; }
    if (this.on && this.away > (p === this.on ? 14 : 4)) this.on = null;
  }
  /** the speakers of this course move to a beat of their own, slower when the climbing is set to be easier: the music takes it over */
  private beat(p: Puzzle): Partial<Cue> { return p.id === 'c-beat' ? { clock: this.g.ph.time / EASE.clock, pace: EASE.clock * (EASE.clock < 0.9 ? 2 : 1) } : {}; }
  private near: Puzzle | null = null;
  private ears(p: Puzzle | null) { return !!p && !p.done && EARS.has(p.id) && (!p.solved || p.id === 'find'); }

  private challenge(): Cue | null {
    const g = this.g, p = g.quest.active, C = (song: SongId, seed: string, heat: number, o: Partial<Cue> = {}): Cue => ({ song, seed, heat: clamp(heat, 0, 1), finale: false, level: 1, ...o });
    if (g.police.state === 'chase') return C('pursuit', 'police', 1 - 0.45 * sat((g.police.gap - 25) / 90));
    const k = this.on; if (k) { const all = k.lanterns.length || 1, n = k.lanterns.filter((l) => l.lit).length, tall = k.chest.p.y - k.start.y, rise = tall > 2 ? sat((g.hpos.y - k.start.y) / tall) : n / all, last = k.solved && n === all; return C(songOf(k.id), k.id, last ? 1 : 0.5 + 0.34 * (n / all) + 0.14 * rise, { finale: last, ...this.beat(k) }); }
    if (p && !p.done && p.kind === 'race') { const left = p.meter?.() ?? 0; if (left > 0 || p.solved) return C('sprint', p.id, p.solved ? 0.6 : 0.65 + 0.35 * (1 - left)); if (g.player.biking) return C('sprint', p.id, 0.25, { level: 0.7 }); }
    if (g.work?.run.active) { const r = g.work.run; return C('sprint', 'koerier', 0.55 + 0.45 * sat(r.t / (r.leg?.limit || 60))); } if (g.work?.shift) return C('folk', 'shift', 0.55, { level: 0.75 }); if (g.hoops.on) return C('sprint', 'hoops', 0.6 + 0.4 * sat((25 - g.hoops.left) / 20));
    const T = g.tales.on?.id; if (T === 'tail') return C('under', 'tail', 0.55); if (T === 'pies') return C('folk', 'pies', 0.6); if (g.jobs.kind === 'post' && g.drive.in) return C('sprint', 'post', 0.55, { level: 0.85 }); if (g.tables.match) return C('riddle', 'table', 0.32, { level: 0.6 });
    if (!p || p.done || g.player.biking || g.player.driving || g.trip.riding) return null;
    if (p.free) { const h = g.hpos, by = !!g.quest.focus || h.distanceTo(p.start) < 10 || h.distanceTo(p.chest.p) < 10; if (this.ears(p)) return null; return C('riddle', p.id, p.solved && by ? 0.82 : g.quest.focus ? 0.42 : by ? 0.34 : 0.12, { level: by ? 0.9 : 0.7 }); }
    return C(songOf(p.id), p.id, 0.15, { level: 0.8, ...this.beat(p) });
  }
  /** what to play now; null: nothing */
  cue(dt: number): Cue | null {
    const g = this.g, v = g.player.vel.y; this.fall += ((v < -11 && !g.player.gliding && !g.player.grounded ? sat((-v - 11) / 8) : 0) - this.fall) * Math.min(1, dt * 9);
    this.climb(g.quest.active, dt); if (g.season.counting) return (this.last = null); const hush = this.ears(g.quest.active) ? (g.quest.focus ? 0 : 0.5) : g.quest.talking ? 0.45 : 1; this.quiet -= dt;
    let q = this.challenge(); if (q) { this.last = q; this.linger = q.heat > 0.2 ? 3 : 0; } else if (this.last && (this.linger -= dt) > 0) q = { ...this.last, heat: 0.2, finale: false, level: 0.7 };
    if (q) { this.rest = 6; this.playing = false; return this.quiet > 0 && q.heat < 0.4 ? null : { ...q, level: q.level * hush }; } this.last = null; if (this.quiet > 0) return null;
    // a walk: one piece, a while of only the city, another piece
    const inn = g.rooms.inside, night = G.uNight.value, pool: SongId[] = inn ? WALKS.inside : G.uRain.value > 0.25 ? WALKS.rain : night > 0.6 ? WALKS.night : night > 0.12 ? WALKS.dusk : WALKS.day;
    if (this.rest > 0) { if ((this.rest -= dt) > 0) return this.playing && this.rest > this.gap ? this.city(inn, hush) : null; const o = pool.filter((s) => s !== this.walk); this.walk = o[Math.floor(Math.random() * o.length)]; this.playing = false; }
    else if (this.playing && this.m.ended) { this.gap = 12 + Math.random() * 12; this.rest = this.gap + 4; return this.city(inn, hush); }
    this.playing = true; return this.city(inn, hush);
  }
  private playing = false; private gap = 0;
  private city(inn: boolean, hush: number): Cue { return { song: this.walk, seed: 'city', heat: 0.35 + 0.15 * sat(this.g.player.vel.length() / 12), finale: false, level: 0.85 * hush * (inn ? 0.6 : 1) }; }
}
