import type { Game } from '../game/game';
import { touchMode } from '../core/touch-mode';
import { SIGN } from '../game/signs';
import { btn, el } from './sheet';
import { tx } from './text';

export const TALK_CSS = `
.tk{position:absolute;left:20px;bottom:calc(var(--keys,28px) + 84px);width:min(400px,46vw);display:flex;flex-direction:column;gap:4px;pointer-events:none;font-size:15px;line-height:1.35}
.tk.off,.tk form.off,.tk .qk.off{display:none}
.tk .ln{align-self:flex-start;max-width:100%;box-sizing:border-box;padding:4px 11px;border-radius:9px;background:rgba(14,17,21,.74);overflow-wrap:anywhere;transition:opacity .5s}.tk .ln b{color:#ffd08a;font-weight:600;margin-right:7px}.tk .ln.me b{color:#a9d6ff}.tk .ln.old{opacity:0}.tk.open .ln{opacity:1}
.tk .ln.info{color:#e3d9c6;font-style:italic}
.tk form{pointer-events:auto;display:flex;gap:6px;margin-top:3px}.tk input{flex:1;min-width:0;box-sizing:border-box;font:inherit;font-size:16px;color:#fff;background:rgba(14,17,21,.9);border:1px solid #ffc46b;border-radius:9px;padding:9px 12px;user-select:text;-webkit-user-select:text}.tk input:focus{outline:none;box-shadow:0 0 0 2px #ffc46b55}
#ui .tk .go{background:#ffc46b;color:#14181d;font-weight:650;border-radius:9px;padding:0 15px;min-height:42px}
.tk .qk{pointer-events:auto;display:flex;flex-wrap:wrap;gap:5px}#ui .tk .qk button{padding:5px 11px;border-radius:99px;background:rgba(14,17,21,.84);border:1px solid #ffffff30;font-size:13.5px}#ui .tk .qk button:hover,#ui .tk .qk .on{border-color:#ffc46b;color:#ffd08a}
#ui .tk .qk .pin::before{content:'';display:inline-block;width:9px;height:9px;margin-right:7px;border-radius:50%;border:1.5px solid #ffc46b;box-sizing:border-box}#ui .tk .qk .pin.kept::before{background:#ffc46b}
.tk small{color:#cfc7b8;font-size:12.5px;text-shadow:0 1px 3px #000}
.sw8{position:absolute;left:50%;top:50%;width:300px;height:300px;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(circle,#0e1115d8 0 27%,#0e1115a6 28% 100%);pointer-events:auto;touch-action:manipulation}.sw8.off{display:none}
#ui .sw8 button{position:absolute;width:92px;height:76px;margin:-38px 0 0 -46px;display:grid;justify-items:center;align-content:center;gap:4px;border-radius:14px;font-size:14px;color:#f4efe4}#ui .sw8 button.on,#ui .sw8 button:hover{background:#ffc46b;color:#14181d}
.sw8 svg{width:30px;height:30px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}.sw8 p{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);margin:0;width:78px;text-align:center;font-size:12.5px;line-height:1.3;color:#cfc7b8}
.t1 .tk{font-size:18px}.t2 .tk{font-size:20px}
@media(max-width:760px){.tk{width:74vw}}
.touch #ui .tk{left:var(--left);bottom:auto;top:186px;width:min(340px,56vw);font-size:14px}@media(max-height:480px){.touch #ui .tk:not(.open) .ln:nth-last-child(n+3){display:none}}.touch #ui .tk.open{z-index:5;top:64px;width:min(460px,70vw)}.touch #ui .tk .qk button{min-height:38px}
.iv{position:absolute;left:50%;top:64px;transform:translateX(-50%);display:flex;gap:8px;align-items:center;padding:8px 8px 8px 16px;border-radius:11px;background:rgba(14,17,21,.88);border:1px solid #ffc46b88;font-size:15.5px;max-width:min(560px,92vw);box-sizing:border-box;pointer-events:auto}.iv.off{display:none}
#ui .iv button{padding:8px 12px;border-radius:8px;white-space:nowrap;color:#ffd08a;border:1px solid #ffffff26}#ui .iv .yes{background:#ffc46b;color:#14181d;font-weight:650}.iv kbd{margin-right:6px}.touch .iv kbd{display:none}.touch #ui .iv{top:52px}
`;
const ICONS: [number, string][] = [
  [SIGN.greet, '<path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V11V4.5a1.5 1.5 0 0 1 3 0V11V6a1.5 1.5 0 0 1 3 0v8.5c0 4-2.4 6.5-6 6.5-3 0-4.6-1.6-6-4.5L3.4 13a1.6 1.6 0 0 1 2.7-1.6L8 14"/><path d="M19.5 3.5l1.5-1M20.5 7h1.8"/>'],
  [SIGN.clap, '<path d="M9.5 20.5c-2.5 0-4.5-1.7-4.5-4.5V9.500a1.300 1.300 0 0 1 2.600 0L8 13l-.4-7.200a1.300 1.300 0 0 1 2.600 0L11 12M14.500 20.500c2.500 0 4.500-1.700 4.500-4.500V9.500a1.300 1.300 0 0 0-2.600 0L16 13l.4-7.200a1.300 1.300 0 0 0-2.600 0L13 12M9.500 20.500L12 18l2.500 2.500M12 2.500V1M7.500 3l-.8-1.200M16.500 3l.8-1.200"/>'],
  [SIGN.dance, '<circle cx="13" cy="4" r="2"/><path d="M12.500 7.500L10 13l3.500 3-1 5.500M10 13l-3 7M12.500 7.500L17 10l3-3M12.500 7.500L7.500 9.500 5 7"/>'],
  [SIGN.sit, '<circle cx="10" cy="4.500" r="2"/><path d="M10 8v6.500h6l1.500 5.500M10 10.500l5 1M6.500 9v9.500h8"/>'],
  [SIGN.point, '<path d="M3 13.500h3l2.500-4L10 8.500V11h9.500a1.400 1.400 0 0 1 0 2.800H13.500M13.500 13.800a1.300 1.300 0 0 1 0 2.600h-.6a1.200 1.200 0 0 1 0 2.400H8.500L6 17.500H3"/>'],
];
const NAMES = (): Record<number, string> => ({ 0: tx('Selam ver', 'Wave'), 1: tx('Alkışla', 'Clap'), 2: tx('Dans et', 'Dance'), 3: tx('Otur', 'Sit'), 4: tx('İşaret et', 'Point') });
const QUICK = () => [tx('Merhaba!', 'Hello!'), tx('Buraya gel', 'Come here'), tx('Beni bekle', 'Wait for me'), tx('Arabaya bin', 'Get in the car'), tx('Harika!', 'Great!'), tx('Hoşça kal', 'Bye')];
const KEEP = 11;
/** the lines of the room stay on the screen */
export const CHAT = { keep: false };

/** Everything one says to others: the wheel of gestures on V, and the chat of the room on Enter. Text is only ever set as text. */
export class Talk {
  root = el('div', 'tk off'); /** what a friend asks */ card = el('div', 'iv off'); private asked: unknown = null; wheel = el('div', 'sw8 off');
  private lines = el('div'); private form = el('form', 'off'); private input = el('input'); private quick = el('div', 'qk off'); private note = el('small');
  private list: { e: HTMLElement; t: number }[] = []; private pick = -1; private at = -1; private mx = 0; private my = 0; private held = 0; private told = false; private saw = '';

  constructor(private g: Game, private o: { toast: (s: string) => void; ding: () => void; keep: (on: boolean) => void }) {
    this.lines.style.cssText = 'display:flex;flex-direction:column;gap:4px';
    this.input.maxLength = 160;
    this.input.autocomplete = 'off';
    this.input.enterKeyHint = 'send';
    this.form.append(this.input);
    if (touchMode) { const b = btn(tx('Gönder', 'Send'), () => this.submit(), 'go'); this.form.append(b); }
    this.form.onsubmit = (e) => { e.preventDefault(); this.submit(); };
    this.input.onkeydown = (e) => {
      if (e.code === 'Escape') { e.preventDefault(); this.shut(); }
      else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') { e.preventDefault(); this.browse(e.code === 'ArrowUp' ? -1 : 1); }
      e.stopPropagation();
    };
    this.input.onblur = () => { if (!touchMode) this.shut(); };
    this.root.append(this.lines, this.quick, this.form, this.note);
    g.friends.on.say = (f, s) => { this.add(f.name, s); this.o.ding(); };
    g.friends.on.info = (s) => this.info(s);
  }
  get typing() { return this.root.classList.contains('open'); }
  get picking() { return !this.wheel.classList.contains('off'); }

  // ---- chat
  /** true when Enter belongs to the chat */
  open() {
    if (!this.g.friends.online) {
      if (this.told) return false;
      this.told = true;
      this.o.toast(tx('Sohbet için arkadaşlarınla bir odaya gir: Menü, Karakter ve arkadaşlar', 'To chat, enter a room with friends: Menu, Character & friends'));
      return true;
    }
    this.close();
    const g = this.g;
    g.input.keys.clear();
    g.input.stick.x = g.input.stick.y = 0;
    this.root.classList.add('open');
    this.form.classList.remove('off');
    this.quick.classList.remove('off');
    this.at = -1;
    this.input.value = '';
    this.input.placeholder = tx('Odaya yaz', 'Say something to the room');
    this.input.setAttribute('aria-label', this.input.placeholder);
    this.quick.replaceChildren(...QUICK().map((s) => { const b = btn(s, () => { this.send(s); this.shut(); }, ''); b.onpointerdown = (e) => e.preventDefault(); return b; }), this.pin());
    this.note.textContent = touchMode ? '' : tx('↑ ↓ hazır mesaj · Enter gönder · Esc vazgeç', '↑ ↓ quick message · Enter to send · Esc to cancel');
    setTimeout(() => this.input.focus({ preventScroll: true }), 0);
    return true;
  }
  /** the same switch as in the settings, where one is chatting */
  private pin() {
    const b = btn('', () => { this.o.keep(!CHAT.keep); name(); }, 'pin'), name = () => { b.textContent = tx('Mesajlar ekranda kalsın', 'Keep messages on screen'); b.classList.toggle('kept', CHAT.keep); b.setAttribute('aria-pressed', String(CHAT.keep)); };
    b.onpointerdown = (e) => e.preventDefault(); name(); return b;
  }
  shut() {
    if (!this.typing) return;
    this.root.classList.remove('open');
    this.form.classList.add('off');
    this.quick.classList.add('off');
    this.note.textContent = '';
    this.input.blur();
  }
  private browse(d: number) {
    const Q = QUICK();
    this.at = this.at < 0 ? (d > 0 ? 0 : Q.length - 1) : (this.at + d + Q.length) % Q.length;
    this.input.value = Q[this.at];
    [...this.quick.children].forEach((b, i) => { if (i < Q.length) b.classList.toggle('on', i === this.at); });
  }
  private submit() { this.send(this.input.value); this.shut(); }
  private send(s: string) {
    const q = s.trim();
    if (q && this.g.friends.say(q)) this.add(this.g.friends.name, q, true);
  }
  private add(name: string, s: string, mine = false) {
    const e = el('div', mine ? 'ln me' : 'ln');
    e.append(el('b', '', name), document.createTextNode(s));
    this.put(e);
  }
  info(s: string) { this.put(el('div', 'ln info', s)); }
  private put(e: HTMLElement) {
    this.list.push({ e, t: this.g.clock });
    this.lines.append(e);
    while (this.list.length > (touchMode ? 4 : 7)) this.list.shift()!.e.remove();
  }

  // ---- the wheel
  toggle() {
    if (this.picking) { this.close(); return; }
    if (!this.g.signs.can) return;
    const N = NAMES();
    this.pick = -1;
    this.mx = this.my = this.held = 0;
    this.wheel.replaceChildren(el('p', '', touchMode ? tx('Bir hareket seç', 'Pick a gesture') : tx('Fareyle ya da 1–5', 'Mouse or 1–5')), ...ICONS.map(([k, svg], i) => {
      const b = btn('', () => this.choose(i), ''), a = -Math.PI / 2 + (i * 2 * Math.PI) / ICONS.length;
      b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${svg}</svg>`;
      b.append(el('span', '', N[k]));
      b.style.left = 150 + Math.cos(a) * 102 + 'px';
      b.style.top = 150 + Math.sin(a) * 102 + 'px';
      return b;
    }));
    this.wheel.classList.remove('off');
  }
  close() { this.wheel.classList.add('off'); }
  private choose(i: number) { this.close(); this.g.signs.make(ICONS[i][0]); }
  /** keys that belong to the wheel while it is open */
  key(c: string) {
    if (!this.picking) return false;
    const i = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].indexOf(c);
    if (i >= 0) { this.choose(i); return true; }
    if (c === 'KeyV' || c === 'Escape') { this.close(); return true; }
    return false;
  }

  // ---- invitations
  /** Y and Backspace answer while a friend waits */
  reply(c: string) {
    if (this.card.classList.contains('off') || (c !== 'KeyY' && c !== 'Backspace')) return false;
    this.g.company.answer(c === 'KeyY');
    return true;
  }
  private invitation(play: boolean) {
    const C = this.g.company, a = C.ask, show = play && !!a && !C.quiet;
    this.card.classList.toggle('off', !show);
    if (!show || a === this.asked) return;
    this.asked = a;
    this.o.ding();
    const what = a!.w === 'home' ? tx(`${a!.f.name} seni evine çağırıyor`, `${a!.f.name} invites you home`) : a!.x === 'chess' ? tx(`${a!.f.name} seninle satranç oynamak istiyor`, `${a!.f.name} wants to play chess`) : tx(`${a!.f.name} seninle dama oynamak istiyor`, `${a!.f.name} wants to play draughts`);
    const key = (k: string, s: string, f: () => void, cls: string) => { const b = btn('', f, cls); b.append(el('kbd', '', k), document.createTextNode(s)); return b; };
    this.card.replaceChildren(el('span', '', what), key('Y', tx('Kabul et', 'Accept'), () => C.answer(true), 'yes'), key('⌫', tx('Şimdi değil', 'Not now'), () => C.answer(false), ''));
  }

  /** `play`: nothing lies over the game */
  update(dt: number, play: boolean) {
    const g = this.g, show = play && (this.list.length > 0 || this.typing);
    this.invitation(play);
    this.root.classList.toggle('off', !show);
    if (!play) { this.close(); this.shut(); }
    for (const l of this.list) l.e.classList.toggle('old', !CHAT.keep && g.clock - l.t > KEEP);
    if (this.saw !== g.friends.code) { this.saw = g.friends.code; this.list.forEach((l) => l.e.remove()); this.list = []; }
    if (this.typing && !g.friends.online) this.shut();
    if (!this.picking) return;
    if (!g.signs.can) { this.close(); return; }
    // the mouse points at a gesture instead of turning the view
    const I = g.input;
    this.held += dt;
    this.mx += I.mx; this.my += I.my;
    I.mx = I.my = 0;
    const l = Math.hypot(this.mx, this.my), M = 90;
    if (l > M) { this.mx *= M / l; this.my *= M / l; }
    const was = this.pick;
    if (l > 34 && I.locked) this.pick = (Math.round(((Math.atan2(this.my, this.mx) + Math.PI / 2) / (2 * Math.PI)) * ICONS.length) + ICONS.length) % ICONS.length;
    if (this.pick !== was) [...this.wheel.querySelectorAll('button')].forEach((b, i) => b.classList.toggle('on', i === this.pick));
    if (this.pick >= 0 && (I.hit('Mouse0') || (this.held > 0.25 && !I.keys.has('KeyV')))) this.choose(this.pick);
  }
}
