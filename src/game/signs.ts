import type { Game } from './game';
import type { Hero, HeroState } from './hero';

/** gestures; the number goes over the wire */
export const SIGN = { greet: 0, clap: 1, dance: 2, sit: 3, point: 4 } as const;
/** seconds; dancing and sitting go on until the player does something else */
export const SPAN: Record<number, number> = { 0: 2.6, 1: 3.2, 4: 2.8 };

/** What the player says with hands and feet. Walking on ends it. */
export class Signs {
  /** -1: nothing */ now = -1; private t = 0;
  constructor(private g: Game) {}
  get can() { const P = this.g.player; return P.grounded && !P.biking && !P.driving && !P.swim && !P.climb && !P.frozen && !this.g.rooms.busy && !this.g.drive.in; }
  get dancing() { return this.now === SIGN.dance; }

  make(k: number) {
    const g = this.g, P = g.player;
    if (!this.can || (g.sit.on && (k === SIGN.dance || k === SIGN.sit))) return false;
    if (k === SIGN.sit) { g.sit.down(P.pos.clone(), P.yaw, 0.06); this.stop(); return true; }
    this.now = k;
    this.t = 0;
    g.hero.gesture = SPAN[k] ? { k, t: 0 } : null;
    if (SPAN[k]) g.friends.send({ t: 'sign', e: k });
    if (k === SIGN.greet) this.answered();
    return true;
  }
  /** somebody close by looks up when you wave */
  private answered() {
    const g = this.g, w = g.rooms.inside || g.story.queue.length ? null : g.people.nearest(5);
    if (w && w.mode !== 'npc') w.data.talk = 2.4;
  }
  stop() {
    if (this.now < 0) return;
    this.now = -1;
    this.g.hero.gesture = null;
  }
  /** before the body is posed */
  update(dt: number, s: HeroState) {
    if (this.now < 0) return;
    const g = this.g, a = g.input.axis();
    this.t += dt;
    if (!this.can || Math.hypot(a.x, a.y) > 0.2 || (this.t > 0.2 && g.input.hit('Space', 'KeyC')) || this.t > (SPAN[this.now] ?? 1e9)) { this.stop(); return; }
    if (this.dancing) { s.anim = 'dance'; g.life.joy = Math.min(1, g.life.joy + dt / 90); }
  }
}

/** a gesture somebody else made */
export function gesture(h: Hero, k: number) { h.gesture = SPAN[k] ? { k, t: 0 } : null; }
