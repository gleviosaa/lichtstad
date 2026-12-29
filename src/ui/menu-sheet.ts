import type { Game } from '../game/game';
import { card, el, Sheet } from './sheet';
import { lang, tx } from './text';
import { MENU } from '../game/cafe';

/** The card on the café table. */
export class MenuSheet extends Sheet {
  constructor(g: Game) { super(g, 'side', tx('Menü', 'Menu')); }
  open() {
    this.purse(); const i = lang === 'tr' ? 0 : 1, ls = el('div', 'ls'); ls.style.gridTemplateColumns = '1fr'; this.body.append(el('p', '', tx('Seç, garson masana getirsin. Keyfini çıkarınca hâline iyi gelir.', 'Pick something and it is brought to your table. Enjoying it does you good.')), ls);
    for (const o of MENU) { const c = card(o.n[i] + ' · €' + o.price, o.d[i], () => { if (this.g.cafe.take(o)) this.close(); }); c.disabled = o.price > this.g.wallet.balance; if (c.disabled) c.style.opacity = '.5'; ls.append(c); }
  }
}
