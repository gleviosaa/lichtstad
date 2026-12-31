import { Wire } from '../core/wire';
import { ENIGMAS, type Enigma } from '../game/enigma/list';
import { btn, el } from '../ui/sheet';
import { tx } from '../ui/text';
import { PLAIN } from '../game/looks';

type Peer = { id: string; name: string; at: { p: number[] } };
const look = { ...PLAIN, coat: 2, scarf: 2, wear: ['', '', '', '', ''], title: '' };
const at = (e: Enigma) => ({ p: [e.x, 1, e.z, 0, 0], a: 0, i: '', v: null });

export function friends(current: () => Enigma, visit: (e: Enigma) => void) {
  const panel = el('div', 'room'), wire = new Wire(), peers = new Map<string, Peer>();
  const status = el('p'), roster = el('div'), messages = el('div', 'messages');
  const label = tx('Arkadaşlar', 'Friends');
  const toggle = btn(label, () => {}, 'tab');
  const form = el('form'), name = el('input'), code = el('input'), chat = el('form'), line = el('input');
  name.placeholder = tx('Adın', 'Your name'); name.maxLength = 20;
  code.placeholder = tx('Oda kodu', 'Room code'); code.maxLength = 32;
  code.value = new URLSearchParams(location.search).get('room') || '';
  line.placeholder = tx('Mesaj', 'Message'); line.maxLength = 160;
  for (const field of [name, code, line]) {
    field.required = true;
    field.setAttribute('aria-label', field.placeholder);
    field.autocomplete = 'off';
  }
  const join = el('button', 'gold', tx('Katıl', 'Join room'));
  const leave = btn(tx('Çık', 'Leave room'), () => wire.close());
  const invite = btn(tx('Bağlantıyı kopyala', 'Copy invite'), async () => {
    const url = new URL(location.href);
    url.search = new URLSearchParams({ mode: 'map', room: code.value, stop: current().id }).toString();
    try { await navigator.clipboard.writeText(url.href); invite.textContent = tx('Kopyalandı','Copied'); }
    catch { prompt(tx('Davet bağlantısı','Invite link'), url.href); }
  });
  form.append(name, code, join, btn(tx('Kod oluştur','Generate code'), () => {
    code.value = 'lamp-' + crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
  }));
  chat.append(line, el('button', 'gold', tx('Gönder', 'Send')));
  panel.append(el('p','',tx('Aynı kodla en fazla 6 kişi katılabilir. Bir arkadaşının adına dokunarak yanına git.',
    'Use the same code for up to six players. Tap a friend to visit their nearest puzzle.')), form, status, invite, leave, roster, messages, chat);
  function message(who: string, s: string) {
    messages.append(el('p','',who + ' · ' + s));
    if (messages.childElementCount > 40) messages.firstChild.remove();
    messages.scrollTop = messages.scrollHeight;
    if (!panel.isConnected) toggle.textContent = label + ' •';
  }
  function showRoster() {
    roster.replaceChildren();
    for (const peer of peers.values()) {
      const [x,,z] = peer.at.p;
      const d = (e: Enigma) => Math.hypot(e.x - x, e.z - z);
      const nearest = ENIGMAS.reduce((a,b) => d(a) < d(b) ? a : b);
      roster.append(btn(peer.name + ' · ' + nearest.place, () => visit(nearest)));
    }
  }
  function display(reason?: string) {
    const online = wire.state === 'on';
    form.hidden = wire.state !== 'off';
    chat.hidden = invite.hidden = messages.hidden = !online;
    leave.hidden = !form.hidden;
    if (!online) { peers.clear(); showRoster(); }
    status.textContent = online ? code.value + ' · ' + name.value :
      reason === 'name' ? tx('Ad kullanımda','Name taken') : reason === 'full' ? tx('Oda dolu','Room full') :
      reason ? tx('Bağlanılamadı','Could not join') : !form.hidden ? '' : tx('Bağlanıyor…','Connecting…');
  }
  wire.on = {
    state: (_, why) => display(why),
    msg(m) {
      if (m.t === 'you') for (const p of m.others) peers.set(p.id, p);
      else if (m.t === 'in') peers.set(m.p.id, m.p);
      else if (m.t === 'out') peers.delete(m.id);
      else if (m.t === 'at') {
        for (const [id, pos] of m.l) { const p = peers.get(id); if (p) p.at = pos; }
      } else if (m.t === 'say') message(peers.get(m.id)?.name || '•', m.s);
      else return;
      showRoster();
    }
  };
  form.onsubmit = ev => {
    ev.preventDefault(); code.value = code.value.trim().toLowerCase(); name.value = name.value.trim();
    if (!/^[a-z0-9-]{4,32}$/.test(code.value) || !/^[\p{L}\p{N}_ -]{1,20}$/u.test(name.value)) {
      status.textContent = tx('Adını ve 4–32 harfli veya rakamlı bir kod gir.', 'Enter a name and a code of 4–32 letters or digits.'); return;
    }
    messages.replaceChildren(); invite.textContent = tx('Bağlantıyı kopyala','Copy invite');
    wire.open(() => ({ name: name.value, room: code.value, look, ...at(current()) }));
  };
  chat.onsubmit = ev => {
    ev.preventDefault();
    const s = line.value.trim();
    if (s && wire.send({ t: 'say', s })) { message(name.value, s); line.value = ''; }
  };
  addEventListener('pagehide', () => wire.close());
  display();
  return { panel, toggle, label, move: () => wire.send({t: 'at', ...at(current())}) };
}
