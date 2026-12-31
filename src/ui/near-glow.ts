import type { Game } from '../game/game';
import type { Puzzle } from '../game/kit';
import { el } from './sheet';
import { tx } from './text';

const corner = (at: string) => `radial-gradient(ellipse 46vmax 38vmax at ${at},rgba(74,156,255,.8),rgba(58,130,255,.3) 42%,rgba(58,130,255,0) 72%)`;
export const GLOW_CSS = `
.ng{position:absolute;inset:0;pointer-events:none;opacity:0;background:${['0 0', '100% 0', '0 100%', '100% 100%'].map(corner).join(',')}}
`;
const FAR = 75, STILL = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The corners of the picture turn blue near a large puzzle or a hidden place that still waits, and more so with every step towards it. */
export class NearGlow {
  el = el('div', 'ng'); private wait = 0; private want = 0; private k = 0; private shown = ''; private told = new Set<string>();
  constructor(private g: Game, private say: (s: string) => void) {}
  /** how close, 0..1 */
  private close(p: Puzzle) {
    const h = this.g.hpos; let d: number;
    if (p.hidden) {
      if (this.g.quest.found.has(p.id)) return 0;
      const door = p.doors.find((o) => !o.inside);
      d = p.lure ? p.lure.p.distanceTo(h) : door ? door.p.distanceTo(h) : p.bounds.distanceToPoint(h);
    } else if (p.bonus || p.stars >= 4) d = p.bounds.distanceToPoint(h);
    else return 0;
    return Math.max(0, 1 - d / FAR);
  }
  /** `free`: the player walks about and nothing else asks for attention */
  update(dt: number, free: boolean) {
    const g = this.g;
    if ((this.wait -= dt) < 0) {
      this.wait = 0.25; this.want = 0;
      if (free && (!g.quest.active || g.quest.active.done) && !g.rooms.inside && !g.trip.riding && g.police.state !== 'chase') {
        let best: Puzzle | null = null;
        for (const p of g.quest.list) { if (p.done || p.gone) continue; const q = this.close(p); if (q > this.want) { this.want = q; best = p; } }
        if (best && this.want > 0.12 && !this.told.has(best.id)) { this.told.add(best.id); this.say(best.hidden ? tx('Yakında gizli bir yer var. Mavi ışık arttıkça yaklaşıyorsun.', 'A secret place is close. The stronger the blue glow, the nearer you are.') : tx('Yakında büyük bir bulmaca var. Mavi ışık arttıkça yaklaşıyorsun.', 'A large puzzle is close. The stronger the blue glow, the nearer you are.')); }
      }
    }
    this.k += (this.want - this.k) * Math.min(1, dt * 2.5);
    const o = this.k < 0.01 ? '0' : ((0.25 + 0.6 * this.k) * Math.min(1, this.k * 8) * (STILL ? 1 : 0.86 + 0.14 * Math.sin(g.clock * 2.4))).toFixed(2);
    if (o !== this.shown) this.el.style.opacity = this.shown = o;
  }
}
