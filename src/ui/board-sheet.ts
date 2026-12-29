import type { Game } from '../game/game';
import type { GameId } from '../game/company';
import { LEVELS, type Level } from '../game/match';
import { card, el, Sheet } from './sheet';
import { lang, tx } from './text';

/** At a game table: which game, and against whom. */
export class BoardSheet extends Sheet {
  private x: GameId = 'chess';
  constructor(g: Game) { super(g, 'side', tx('Oyun masası', 'Game table')); if (g.tables.match) this.x = g.tables.match.id; }
  open() { this.draw(); }
  private draw() {
    const g = this.g, T = g.tables, i = lang === 'tr' ? 0 : 1, ls = () => { const l = el('div', 'ls'); l.style.gridTemplateColumns = '1fr'; return l; }, a = ls(), b = ls();
    this.purse();
    this.body.replaceChildren();
    this.tabs([['chess', tx('Satranç', 'Chess')], ['dam', tx('Dama', 'Draughts')]], this.x, (x) => { this.x = x as GameId; this.draw(); });
    LEVELS.forEach((l, k) => a.append(card(l.n, l.what[i], () => { this.close(); T.local(this.x, k as Level); })));
    this.body.append(el('p', '', this.x === 'chess' ? tx('Bilinen kurallarla. Bir taşa, sonra gideceği kareye bas.', 'The usual rules. Pick a piece, then the square it goes to.') : tx('Hollanda usulü: 10 × 10 tahta. Taş almak zorunlu, en çok taş alan yol önce gelir, dama olan taş uzağa gider.', 'The Dutch way: a board of 10 × 10. Taking is compulsory, the way that takes most goes first, and a king flies.')), el('p', '', tx('Mahalleden biriyle', 'Somebody from the neighbourhood')), a);
    const F = g.friends.list.filter((f) => !g.rooms.inside || f.at.i === g.friends.inside);
    for (const f of F) b.append(card(f.name, tx('Çağır: kabul edince karşına oturur', 'Ask them: they sit down across from you'), () => { this.close(); g.company.invite(f, 'game', this.x); }));
    this.body.append(el('p', '', tx('Arkadaşlarla', 'Friends')), F.length ? b : el('p', '', g.friends.online ? tx('Şu an çağırabileceğin kimse yok.', 'Nobody to ask right now.') : tx('Bir arkadaş odasına girersen onlarla da oynarsın.', 'Enter a room with friends to play with them.')));
  }
}
