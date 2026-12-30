import type { Game } from '../game/game';
import { touchMode } from '../core/touch-mode';
import { tx } from './text';

export const SHEET_CSS = `
#ui .sh{position:absolute;pointer-events:auto;background:linear-gradient(150deg,#121d24f8,#0d151bfc);border:1px solid #fff2;border-radius:16px;box-shadow:0 14px 50px #0007;display:flex;flex-direction:column;overflow:hidden;color:#f4efe4;touch-action:manipulation}
.sh[hidden]{display:none!important}
.sh.side{right:20px;top:20px;bottom:20px;width:min(390px,92vw)}
.sh.low{left:50%;transform:translateX(-50%);bottom:18px;width:min(900px,95vw);max-height:38vh}
#ui .sh.phone{right:max(28px,3vw);top:50%;transform:translateY(-50%);width:min(370px,94vw);height:min(720px,92vh);box-sizing:border-box;border-radius:38px;border:9px solid #1d2226;outline:1px solid #ffffff26;background:#10171d}
.sh>header{display:flex;align-items:center;gap:10px;padding:14px 16px 10px;font-size:15px}.sh>header b{font-size:18px;font-weight:600;flex:1}.sh>header i{font-style:normal;color:#ffd08a;font-weight:650;font-variant-numeric:tabular-nums}
#ui .sh .x{padding:6px 11px;margin:-4px -4px -4px 0;border-radius:8px;color:#e9dfc9;font-size:13.5px}#ui .sh .x:hover{background:#ffffff1c}
.sh nav{display:flex;gap:6px;flex-wrap:wrap;padding:0 14px 10px}#ui .sh nav button{padding:6px 12px;border-radius:99px;background:#ffffff12;font-size:13.5px}#ui .sh nav .on{background:#ffc46b;color:#14181d;font-weight:650}
.sh .bd{overflow:auto;padding:2px 14px 16px;scrollbar-width:thin;overscroll-behavior:contain;flex:1;min-height:0}.sh p{margin:4px 0 10px;font-size:14.5px;color:#ddd5c6}
.sh .ls{display:grid;grid-template-columns:repeat(auto-fill,minmax(158px,1fr));gap:8px}
#ui .sh .cd{display:flex;flex-direction:column;gap:3px;text-align:left;padding:9px 11px;border-radius:10px;background:#ffffff0f;border:1px solid transparent;min-height:48px}#ui .sh .cd:hover,#ui .sh .cd:focus-visible{background:#ffffff1f}#ui .sh .cd.on{border-color:#ffc46b;background:#ffc46b22}
.sh .cd b{font-weight:600;font-size:14.5px;line-height:1.25}.sh .cd small{color:#cfc7b8;font-size:13px}.sh .cd img,.sh .cd canvas{width:100%;height:104px;object-fit:cover;border-radius:7px;background:#dfd8cb}.sh .cd canvas{object-fit:contain}
.sh .ac{display:flex;gap:8px;flex-wrap:wrap;padding:10px 14px 14px;border-top:1px solid #ffffff18}.sh .ac:empty{display:none}
#ui .sh .bt{padding:10px 14px;border-radius:9px;background:#ffffff16;font-size:15px;min-height:42px}#ui .sh .bt:hover{background:#ffffff2a}#ui .sh .bt.go{background:#ffc46b;color:#14181d;font-weight:650}#ui .sh .bt.go:hover{background:#ffd493}#ui .sh .bt:disabled{opacity:.45;cursor:default}
.sh kbd{margin-right:5px;font-size:12px}
.sh .sw{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 12px}#ui .sh .sw button{width:36px;height:36px;border-radius:50%;border:2px solid #ffffff40;box-sizing:border-box}#ui .sh .sw .on{border-color:#ffc46b;box-shadow:0 0 0 2px #ffc46b}
.sh input,.sh textarea{pointer-events:auto;user-select:text;-webkit-user-select:text;box-sizing:border-box;width:100%;font:inherit;color:#fff;background:#ffffff12;border:1px solid #ffffff2b;border-radius:9px;padding:10px 12px}.sh textarea{min-height:190px;resize:none}.sh input:focus,.sh textarea:focus{outline:none;border-color:#ffc46b}
.sh .gg{display:grid;grid-template-columns:92px 1fr;gap:7px 12px;align-items:center;font-size:14px;margin:4px 0 12px}.sh .gg div{height:7px;border-radius:4px;background:#ffffff20;overflow:hidden}.sh .gg div i{display:block;height:100%;background:#ffc46b;border-radius:4px}
.sh .ap{display:grid;grid-template-columns:repeat(4,1fr);gap:16px 8px;padding:6px 2px 14px}#ui .sh .ap button{display:grid;justify-items:center;gap:6px;font-size:12.5px;padding:0;min-height:44px}.sh .ap span{width:58px;height:58px;border-radius:15px;display:grid;place-items:center}.sh .ap svg{width:30px;height:30px;fill:none;stroke:#fff;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
.sh .ck{font-size:46px;font-weight:300;text-align:center;letter-spacing:1px;margin:4px 0 0;font-variant-numeric:tabular-nums}.sh .dt{text-align:center;color:#cfc7b8;font-size:14px;margin:0 0 14px}
@media(max-height:500px){.sh.low{max-height:56vh}#ui .sh.phone{height:96vh;border-width:5px;border-radius:24px}.sh>header{padding:9px 12px 6px}.sh.side{top:8px;bottom:8px}}
@media(orientation:portrait) and (max-width:760px){.sh.side{top:auto;left:10px;right:10px;bottom:10px;width:auto;height:52vh}}
.touch #ui .sh.side{right:var(--right)}
`;
export const el = <K extends keyof HTMLElementTagNameMap>(t: K, c = '', s = '') => { const e = document.createElement(t); if (c) e.className = c; if (s) e.textContent = s; return e; };
export const btn = (s: string, go: () => void, c = 'bt') => { const b = el('button', c, s); b.type = 'button'; b.onclick = () => go(); return b; };
/** label with its key in front, without the key on a touch screen */
export const keyed = (k: string, s: string, go: () => void, c = 'bt') => { const b = btn(s, go, c); if (!touchMode) b.prepend(el('kbd', '', k)); return b; };
/** name, second line, picture */
export function card(b: string, s: string, go: () => void, on = false, pic?: HTMLElement) { const c = btn('', go, on ? 'cd on' : 'cd'); if (pic) c.append(pic); c.append(el('b', '', b), el('small', '', s)); return c; }

/** One window over the game that takes the pointer and the keys while it is open. */
export abstract class Sheet<T extends {wallet: {balance: number}} = Game> {
  root = el('section', 'sh'); body = el('div', 'bd'); foot = el('div', 'ac'); private money = el('i'); private nav = el('nav'); private name = el('b');
  /** set by whoever shows it */ close: () => void = () => {};
  constructor(protected g: T, kind: 'side' | 'low' | 'phone' | 'desk', title: string) {
    this.root.classList.add(kind); this.root.setAttribute('role', 'dialog'); this.root.setAttribute('aria-label', title); this.name.textContent = title;
    const h = el('header'); h.append(this.name, this.money, btn(touchMode ? tx('Kapat', 'Close') : tx('Esc  Kapat', 'Esc  Close'), () => this.leave(), 'x')); this.root.append(h, this.nav, this.body, this.foot);
  }
  title(s: string) { this.name.textContent = s; this.root.setAttribute('aria-label', s); }
  tabs(list: [string, string][], on: string, pick: (id: string) => void) { this.nav.replaceChildren(...list.map(([id, s]) => { const b = btn(s, () => pick(id), id === on ? 'on' : ''); b.setAttribute('aria-pressed', String(id === on)); return b; })); this.nav.hidden = !list.length; }
  purse() { this.money.textContent = '€' + this.g.wallet.balance; }
  /** shown for the first time */ abstract open(): void;
  /** Escape or the close button */ leave() { this.close(); }
  /** put away; undo whatever the window changed */ shut() {}
  key(_e: KeyboardEvent) {}
  update(_dt: number) {}
}
