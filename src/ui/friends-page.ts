import type { Game } from '../game/game';
import { touchMode } from '../core/touch-mode';
import { btn, el, Sheet } from './sheet';
import { tx } from './text';

export const FRIENDS_CSS = `
.frp{position:absolute;inset:0;overflow:auto;pointer-events:auto;color:#f4efe4;background:linear-gradient(90deg,#0a0d11ee 0,#0a0d11cc 55%,#0a0d1188 100%)}
.frp .in2{box-sizing:border-box;min-height:100%;max-width:1120px;margin:auto;padding:max(28px,5vh) max(20px,4vw);display:grid;grid-template-columns:minmax(0,1fr) minmax(0,440px);gap:28px 52px;align-content:center;align-items:center}
.frp *{box-sizing:border-box}.frp .in2>*{min-width:0}.frp .eb{font-size:12.5px;letter-spacing:.16em;color:#ffd08a;text-transform:uppercase}.frp h2{margin:6px 0 10px;font-size:clamp(34px,5vw,60px);font-weight:500;line-height:1.02;color:#ffdca6}.frp .ld{margin:0 0 18px;font-size:17px;line-height:1.5;max-width:32em}
.frp ol{list-style:none;margin:0;padding:0;display:grid;gap:12px;max-width:32em}.frp li{display:grid;grid-template-columns:34px 1fr;gap:12px;align-items:start;font-size:15px;line-height:1.45;color:#ddd5c6}.frp li>i{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;border:1.5px solid #ffc46b;color:#ffd08a;font-style:normal;font-weight:650}.frp li b{display:block;color:#f4efe4;font-weight:600}
#ui .frp .sh.desk{position:relative;inset:auto;left:auto;right:auto;top:auto;bottom:auto;transform:none;margin:0;width:100%;max-width:none;max-height:none}#ui .frp .sh .bt{width:100%}.frp label{display:block;margin:0 0 6px;font-size:14px;font-weight:600;color:#ffd08a}.frp .sh .bd{overflow:visible;padding:4px 18px 18px}.frp .sh .ac .bt{flex:1}
.frp .or{display:flex;align-items:center;gap:12px;margin:16px 0;color:#cfc7b8;font-size:13.5px}.frp .or:before,.frp .or:after{content:"";flex:1;height:1px;background:#ffffff26}.frp form{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px}.frp input{width:100%;min-width:0}#ui .frp .sh form .bt{width:auto}.frp .er{color:#ffb09a;margin:10px 0 0;font-weight:600}.frp .tp{margin:6px 0 16px;font-size:13.5px;color:#cfc7b8}
.frp .cde{text-align:center;padding:14px;border:1px dashed #ffc46b88;border-radius:12px;margin-bottom:10px;background:#ffc46b12}.frp .cde small{display:block;font-size:13px;color:#cfc7b8}.frp .cde b{font:650 clamp(22px,3vw,30px) ui-monospace,Menlo,monospace;color:#ffdca6;user-select:text;-webkit-user-select:text;overflow-wrap:anywhere}
.frp .tw{display:grid;grid-template-columns:1fr 1fr;gap:8px}.frp .who{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:6px 0 4px}.frp .who span{padding:9px 6px;border-radius:9px;background:#ffffff12;text-align:center;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.frp .who .me{border:1px solid #ffc46b}.frp .who .no{background:none;border:1px dashed #ffffff30;color:#a9a295}.frp h3{margin:16px 0 6px;font-size:14px;color:#ffd08a;font-weight:600}
@media(max-width:820px){.frp .in2{grid-template-columns:minmax(0,1fr);align-content:start;gap:20px;padding:max(18px,env(safe-area-inset-top)) 16px max(24px,env(safe-area-inset-bottom))}.frp .ld{font-size:15.5px;margin-bottom:12px}.frp .sh{order:-1}.frp .top{order:-2}.frp h2{margin:4px 0 8px}}
#ui .frc{display:grid;grid-template-columns:46px 1fr auto;gap:14px;align-items:center;text-align:left;width:100%;max-width:640px;box-sizing:border-box;padding:13px 16px;border-radius:12px;background:#1a2934e0;border:1px solid #ffcf8866}#ui .frc:hover{border-color:#ffc46b;background:#22343fe8}.frc svg{width:26px;height:26px;padding:10px;border-radius:50%;background:#ffc46b;fill:none;stroke:#14181d;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}.frc b{display:block;font-size:17.5px;font-weight:650;color:#fff2d6}.frc small{display:block;font-size:14px;line-height:1.4;color:#ddd5c6}.frc em{font-style:normal;color:#ffd08a;font-size:22px}
`;
const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8.5" cy="8" r="3.2"/><path d="M2.5 19c0-3.500 2.600-5.500 6-5.500s6 2 6 5.500"/><circle cx="16.500" cy="9" r="2.600"/><path d="M16.500 13.500c2.900 0 5 1.700 5 4.500"/></svg>';
/** the code in an invitation link that has not been used yet */
export const invited = () => { const c = (new URLSearchParams(location.search).get('room') ?? '').toLowerCase(); return /^[a-z0-9-]{4,32}$/.test(c) ? c : ''; };

/** the way in, on the title screen and in the menu: says what it is for before anybody opens it */
export function friendsCard(g: Game, go: () => void) {
  const F = g.friends, b = btn('', go, 'frc'), s = el('span'), on = !!F.code; b.innerHTML = ICON;
  s.append(el('b', '', tx('Arkadaşlarla oyna', 'Play with friends')), el('small', '', on ? F.line : invited() ? tx(`Bir odaya davet edildin: ${invited()}. Katılmak için dokun.`, `You are invited to a room: ${invited()}. Tap to join.`) : tx('Çok oyunculu, en çok 6 kişi. Bir oda kur, kodu gönder, aynı şehirde birlikte gez.', 'Multiplayer, up to 6 people. Make a room, send the code and roam the same city together.')));
  b.append(s, el('em', '', '›')); return b;
}

export interface FriendsActions { /** starts or goes on with the game */ play(): void; /** to the square where everybody meets */ meet?: () => void; character(): void }
/** The multiplayer page: make a room or join one, invite others, see who is there. */
export class FriendsPage extends Sheet {
  page = el('div', 'frp'); private seen = ''; private err = ''; private nick: string; private code: string; private note = '';
  constructor(g: Game, private act: FriendsActions) {
    super(g, 'desk', ''); this.root.setAttribute('aria-label', tx('Arkadaşlarla oyna', 'Play with friends')); this.nick = g.friends.name; this.code = invited();
    const box = el('div', 'in2'), left = el('div', 'top'), ol = el('ol');
    left.append(el('div', 'eb', tx('Çok oyunculu', 'Multiplayer')), el('h2', 'serif', tx('Arkadaşlarla oyna', 'Play with friends')), el('p', 'ld', tx('Herkes kendi telefonunda ya da bilgisayarında oynar, aynı Eindhoven’da birbirini görür. En çok altı kişi, hesap gerekmez.', 'Everybody plays on their own phone or computer and you see each other in the same Eindhoven. Six people at most, no account needed.')));
    const steps: [string, string][] = [[tx('Bir oda kur', 'Make a room'), tx('Takma adını yaz ve Oda kur’a dokun. Oyun sana bir kod verir.', 'Type your nickname and choose Make a room. The game gives you a code.')], [tx('Arkadaşlarını çağır', 'Invite your friends'), tx('Davet bağlantısını ya da kodu gönder. Kodu yazan odana girer.', 'Send the invitation link or the code. Whoever types the code comes in.')], [tx('Birlikte gez', 'Roam together'), tx('18 Septemberplein’de buluş, sohbet et, yarış, bulmaca çöz, birbirinin arabasına bin.', 'Meet on 18 Septemberplein, chat, race, solve puzzles and ride in each other’s cars.')]];
    steps.forEach(([a, b], i) => { const li = el('li'), d = el('div'); d.append(el('b', '', a), document.createTextNode(b)); li.append(el('i', '', String(i + 1)), d); ol.append(li); });
    if (matchMedia('(max-width:820px)').matches) { box.append(left, this.root, ol); } else { left.append(ol); box.append(left, this.root); }
    this.page.append(box);
  }
  open() { this.draw(); }
  private state() { const F = this.g.friends; return [F.state, F.code, F.line, F.problem, F.list.map((f) => f.name).join('|')].join('\n'); }
  update() { if (this.state() !== this.seen) this.draw(); }
  private enter(code: string) { this.err = this.g.friends.enter(this.nick, code); this.draw(); }
  private draw() {
    const F = this.g.friends, B = this.body, A = this.foot; this.seen = this.state(); B.replaceChildren(); A.replaceChildren();
    const look = () => btn(tx('Karakterin', 'Your character'), () => this.act.character());
    if (!F.code) {
      this.title(tx('Odaya gir', 'Enter a room'));
      const l = el('label', '', tx('Takma adın', 'Your nickname')), n = el('input'), c = el('input'); l.htmlFor = n.id = 'fr-name'; n.maxLength = 20; n.value = this.nick; n.autocomplete = 'off'; n.placeholder = tx('Arkadaşların bunu görecek', 'This is what your friends will see'); n.setAttribute('aria-label', tx('Takma ad', 'Nickname')); n.oninput = () => (this.nick = n.value);
      const lc = el('label', '', this.code && this.code === invited() ? tx('Davet edildiğin oda', 'The room you are invited to') : tx('Oda kodu', 'Room code')); lc.htmlFor = c.id = 'fr-code'; c.maxLength = 32; c.value = this.code; c.autocomplete = 'off'; c.autocapitalize = 'none'; c.spellcheck = false; c.placeholder = 'lamp-7kq2mx'; c.setAttribute('aria-label', tx('Oda kodu', 'Room code')); c.oninput = () => (this.code = c.value);
      const form = el('form'), inv = !!invited(), join = el('button', inv ? 'bt go' : 'bt', tx('Odaya katıl', 'Join room')); join.type = 'submit'; form.append(c, join); form.onsubmit = (e) => { e.preventDefault(); this.enter(this.code); };
      const make = btn(tx('Oda kur', 'Make a room'), () => { const a = crypto.getRandomValues(new Uint8Array(6)); this.enter('lamp-' + [...a].map((v) => 'abcdefghjkmnpqrstuvwxyz23456789'[v % 31]).join('')); }, inv ? 'bt' : 'bt go'), or = el('div', 'or', inv ? tx('ya da kendi odanı kur', 'or make your own room') : tx('ya da arkadaşının odasına katıl', 'or join your friend’s room'));
      const bad = this.err || F.problem, er = el('p', 'er', bad); er.setAttribute('role', 'alert'); const top = [l, n]; if (bad) top.push(er as never); B.append(...top, el('p', 'tp', tx('Odadaki herkesin adı farklı olmalı.', 'Everybody in a room needs a different name.')));
      if (inv) B.append(lc, form, or, make); else B.append(make, or, lc, form); A.append(look(), btn(tx('Tek başıma oyna', 'Play alone'), () => this.act.play()));
      return;
    }
    this.title(F.online ? tx('Odan hazır', 'Your room is ready') : tx('Bağlanıyor', 'Connecting'));
    const box = el('div', 'cde'); box.append(el('small', '', tx('Oda kodu', 'Room code')), el('b', '', F.code)); B.append(box); if (!F.online) B.append(el('p', '', F.line));
    const link = location.origin + location.pathname + '?room=' + F.code, tw = el('div', 'tw'), copy = async (s: string, ok: string) => { try { await navigator.clipboard.writeText(s); this.note = ok; } catch { this.note = s; } this.draw(); };
    tw.append(btn(touchMode && !!navigator.share ? tx('Davet gönder', 'Send invitation') : tx('Davet bağlantısını kopyala', 'Copy invitation link'), () => { if (touchMode && navigator.share) void navigator.share({ title: 'Lichtstad', url: link }).catch(() => {}); else void copy(link, tx('Bağlantı kopyalandı. Arkadaşına yapıştır.', 'Link copied. Paste it to your friend.')); }), btn(tx('Kodu kopyala', 'Copy code'), () => void copy(F.code, tx('Kod kopyalandı.', 'Code copied.')))); B.append(tw);
    if (this.note) { const p = el('p', 'tp', this.note); p.style.userSelect = 'text'; p.style.overflowWrap = 'anywhere'; p.setAttribute('role', 'status'); B.append(p); }
    B.append(el('h3', '', tx('Odadakiler', 'In the room') + ` · ${F.list.length + 1} / 6`)); const who = el('div', 'who'); who.append(el('span', 'me', F.name + tx(' (sen)', ' (you)'))); for (const f of F.list) who.append(el('span', '', f.name)); for (let i = F.list.length + 1; i < 6; i++) who.append(el('span', 'no', tx('boş', 'free'))); B.append(who);
    if (this.act.meet) B.append(btn(tx('18 Septemberplein’de buluş', 'Meet on 18 Septemberplein'), this.act.meet));
    A.append(btn(tx('Odadan ayrıl', 'Leave room'), () => { this.note = this.err = this.code = ''; F.leave(); this.draw(); }), look(), btn(tx('Oyuna gir', 'Enter the game'), () => this.act.play(), 'bt go'));
  }
  shut() { this.g.friends.name = this.g.friends.code ? this.g.friends.name : this.nick.trim(); this.g.friends.keep(); this.page.remove(); }
}
