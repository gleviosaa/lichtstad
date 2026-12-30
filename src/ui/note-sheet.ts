import type { Game } from '../game/game';
import { QUESTIONS, type Tale } from '../game/tales';
import { byHand, tx } from './text';
import { btn, el, Sheet } from './sheet';

export const NOTE_CSS = `
.sh .nt0{background:linear-gradient(175deg,#f5ecd6,#e9dcbd);color:#2c2417;border-radius:4px;padding:18px 18px 14px;margin:4px 2px 14px;box-shadow:0 5px 16px #0007;transform:rotate(-.6deg)}.sh .nt0 p{color:inherit;font-size:16.5px;line-height:1.45;margin:0 0 8px}.sh .nt0 i{display:block;text-align:right;font-style:italic;font-size:15px}
.sh .cq{display:flex;align-items:center;gap:8px;margin:0 0 10px;font-size:14.5px}.sh .cq span{flex:1}.sh .cq b{min-width:26px;text-align:center;font-size:18px;font-variant-numeric:tabular-nums}#ui .sh .cq button{width:44px;height:44px;border-radius:9px;background:#ffffff16;font-size:20px;padding:0}
`;
const kept = QUESTIONS.map(() => 0);
/** A note from a board: read it, take it on, hand it in. */
export class NoteSheet extends Sheet {
  private msg = '';
  constructor(g: Game, private t: Tale) { super(g, 'side', tx(...t.name)); }
  open() { this.purse(); this.draw(); }
  private draw() {
    const T = this.g.tales, t = this.t, on = T.on === t, p = el('div', 'nt0'); p.append(el('p', '', tx(...t.note)), el('i', '', '— ' + t.by)); this.body.replaceChildren(p, el('p', '', byHand(tx(...t.how))));
    if (T.done.has(t.id)) this.body.append(el('p', '', '✓ ' + tx(...t.end))); else this.body.append(el('p', '', tx('Karşılığı: ', 'Reward: ') + '€' + t.pay));
    if (on && t.id === 'count') QUESTIONS.forEach((q, i) => { const r = el('div', 'cq'), n = el('b', '', String(kept[i])), set = (d: number) => { kept[i] = Math.max(0, Math.min(40, kept[i] + d)); n.textContent = String(kept[i]); }, a = btn('−', () => set(-1)), b = btn('+', () => set(1)); a.setAttribute('aria-label', tx('Azalt', 'Fewer')); b.setAttribute('aria-label', tx('Artır', 'More')); r.append(el('span', '', tx(...q.q)), a, n, b); this.body.append(r); });
    if (this.msg) this.body.append(el('p', '', this.msg)); this.foot.replaceChildren();
    if (on && t.id === 'count') this.foot.append(btn(tx('Cevapları ver', 'Hand in'), () => { const n = QUESTIONS.filter((q, i) => q.a() === kept[i]).length; if (n === QUESTIONS.length) { this.close(); T.finish(); } else { this.msg = tx(`${n} / 4 doğru. Hangileri olduğunu Mila da bilmiyor.`, `${n} of 4 are right. Mila does not know which ones either.`); this.draw(); } }, 'bt go'));
    this.foot.append(on ? btn(tx('Vazgeç', 'Give it up'), () => { T.stop(); this.close(); }) : btn(T.done.has(t.id) ? tx('Yeniden yap', 'Do it again') : tx('Üstlen', 'Take it on'), () => { this.close(); T.start(t); }, 'bt go'));
    if (!this.foot.contains(document.activeElement)) (this.foot.firstChild as HTMLElement).focus();
  }
}
