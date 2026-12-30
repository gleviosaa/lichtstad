import { touchMode } from '../core/touch-mode';
import type { Game } from './game';
import { QUALITY } from '../render/quality';

/** What each step gives up, cheapest losses first. `res` picture size, `sharp` most pixels per point of the finished picture, `leaf` tree detail distance, `grass` blades, `mir` mirror every n-th frame, `sh` far shadow interval, `fx` steps off the finer effects.
 *  The picture size goes last and never far: half the pixels save only about a tenth of a frame here, and a soft picture is the loss everybody sees. Fewer, larger leaves are the next most visible one. */
const STEPS = [
  { res: 1, sharp: 1.7, leaf: 1, grass: 1, mir: 1, sh: 1, fx: 0 },
  { res: 1, sharp: 1.7, leaf: 0.88, grass: 0.85, mir: 2, sh: 1, fx: 0 },
  { res: 1, sharp: 1.7, leaf: 0.76, grass: 0.7, mir: 3, sh: 2, fx: 1 },
  { res: 0.95, sharp: 1.7, leaf: 0.66, grass: 0.55, mir: 3, sh: 3, fx: 2 },
  { res: 0.88, sharp: 1.5, leaf: 0.58, grass: 0.45, mir: 4, sh: 3, fx: 3 },
  { res: 0.76, sharp: 1.4, leaf: 0.5, grass: 0.35, mir: 4, sh: 4, fx: 3 },
];

/** Keeps the game fluid: watches the time between frames and steps the picture down or up. */
export class Tuner {
  on = true; step = 0; ms = 16; private slow = 0; private good = 0; private wait = 10; private rest = 4; 
  constructor(private g: Game) {}
  /** the quality the player picked is the ceiling */
  ceiling(res: number, grass: number) { QUALITY.scale = res; QUALITY.grass = grass; this.apply(); }
  apply() {
    const s = STEPS[this.step], g = this.g; g.forest.detail(QUALITY.trees * s.leaf); g.grass.quality = QUALITY.grass * s.grass; g.pipe.rear.every = QUALITY.reflections < 2 || s.mir > 2 ? 0 : QUALITY.reflections > 2 && s.mir < 2 ? 2 : 3; g.pipe.water.every = Math.max(s.mir, [4, 2, 2, 1][QUALITY.reflections]); g.pipe.shadows.lazy = Math.max(s.sh, QUALITY.shadows < 1 ? 2 : 1); g.pipe.fxDrop = s.fx;
    const k = QUALITY.scale * s.res; g.pipe.configure(QUALITY); g.pipe.game = g; if (g.pipe.scale !== k || g.pipe.sharp !== s.sharp || !g.pipe.w) { g.pipe.scale = k; g.pipe.sharp = s.sharp; g.resize(); }
  }
  set(step: number) { this.step = Math.max(0, Math.min(STEPS.length - 1, step)); this.slow = this.good = 0; this.rest = 1.2; this.apply(); }
  /** dt: seconds since the last frame. Pauses, menus and loading are not judged. */
  tick(dt: number, judge: boolean) {
    if (!this.g.pipe.game) this.apply(); if (!this.on) return; if (!judge || dt > 0.4) { this.rest = 1.5; return; } if ((this.rest -= dt) > 0) return; this.ms += (dt * 1000 - this.ms) * 0.06;
    // Deliberate frame pacing on phones is not a GPU stall.
    const ms = touchMode && QUALITY.fps === 30 ? this.ms * .54 : this.ms;
    if (ms > 21.5) { this.good = 0; this.slow += dt; const hurry = ms > 40 ? 0.7 : 1.6; if (this.slow > hurry && this.step < STEPS.length - 1) { if (this.up) this.wait = Math.min(240, this.wait * 2); this.up = false; this.set(this.step + (ms > 45 ? 2 : 1)); } }
    else { this.slow = Math.max(0, this.slow - dt * 2); if (ms < 18 && this.step > 0) { this.good += dt; if (this.good > this.wait) { this.up = true; this.set(this.step - 1); } } else this.good = 0; if (this.up && this.good > 6) this.up = false; }
  }
  private up = false;
}
