import type { Game } from '../game/game';
import type { Due } from '../game/buses';
import { btn, el, Sheet } from './sheet';
import { tx } from './text';

const CSS = `.sh .bus{display:grid;grid-template-columns:54px 1fr auto;gap:10px;align-items:center;text-align:left;width:100%;padding:8px 10px;margin-bottom:6px;border-radius:10px;background:#ffffff0f;min-height:46px;box-sizing:border-box}#ui .sh button.bus:hover,#ui .sh button.bus:focus-visible{background:#ffffff22}.sh .bus b{padding:4px 0;border-radius:6px;text-align:center;color:#fff;font-size:15px}.sh .bus span{font-size:15px;line-height:1.25}.sh .bus i{font-style:normal;color:#ffd08a;font-variant-numeric:tabular-nums;font-size:14px;white-space:nowrap}.sh .cr{font-size:12.5px;color:#a9a294;margin-top:10px}`;
/** The board at a bus stop: the next buses of the real lines. Choosing one skips the wait. In the bus: the stops still to come. */
export class BusSheet extends Sheet {
  private rows: Due[] = []; private t = 0; private list = el('div');
  constructor(g: Game, private stop: number) { super(g, 'side', stop < 0 ? tx('Sıradaki duraklar', 'Coming stops') : g.traffic.buses.stops[stop].name); }
  open() {
    if (!document.getElementById('bus-css')) { const s = el('style'); s.id = 'bus-css'; s.textContent = CSS; document.head.append(s); } this.purse(); const R = this.g.trip.bus;
    this.body.append(el('p', '', this.stop < 0 ? tx('Bir durak seçersen yolu atlayıp orada inersin.', 'Choose a stop to skip the ride and get off there.') : tx('Bir otobüs seç, gelene kadar bekle. Ya da durakta kalıp gelenleri izle.', 'Choose a bus and wait for it, or stay at the stop and watch them come.')), this.list, el('p', 'cr', tx('Hatlar ve duraklar gerçek: © OpenStreetMap katkıcıları, ODbL. Sefer aralıkları oyuna göre.', 'Real lines and stops: © OpenStreetMap contributors, ODbL. The intervals are the game’s own.')));
    if (this.stop < 0) { const l = R.run!.line; for (const h of R.coming) { const b = btn('', () => { this.close(); void this.g.trip.on.skip?.(...R.at(h)); }, 'bus'), c = el('b', '', l.ref); c.style.background = l.col; b.append(c, el('span', '', h.name), el('i')); this.list.append(b); } } else this.fill();
  }
  private fill() { this.rows = this.g.traffic.buses.board(this.stop); this.list.replaceChildren(...this.rows.map((d) => { const b = btn('', () => { this.close(); this.g.trip.bus.wait(d); }, 'bus'), c = el('b', '', d.line.ref); c.style.background = d.line.col; b.append(c, el('span', '', d.line.to + (this.bay(d) ? ' · ' + tx('peron ', 'platform ') + this.bay(d) : '')), el('i', '', this.when(d.eta))); return b; })); if (!this.rows.length) this.list.append(el('p', '', tx('Bu duraktan kalkan otobüs yok, burası son durak.', 'No buses leave from here, this is a last stop.'))); }
  private bay(d: Due) { return this.g.traffic.buses.stops[d.line.halts[d.stop].id].bay; }
  private when(s: number) { return s < 25 ? tx('şimdi', 'now') : Math.max(1, Math.round(s / 60)) + tx(' dk', ' min'); }
  update(dt: number) { if (this.stop < 0 || (this.t += dt) < 5) return; this.t = 0; const f = document.activeElement; if (f && this.list.contains(f)) return; this.fill(); }
}
