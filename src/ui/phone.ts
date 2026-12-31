import { mothAlbum } from './moth-album';
import * as THREE from 'three';
import type { Game } from '../game/game';
import { btn, card, el, Sheet } from './sheet';
import { byHand, lang, pick, tx } from './text';
import { gallery } from './gallery';
import { KIND_NAMES } from '../world/weather';
import { STATIONS } from '../core/radio';
import { PLACES, type Place } from '../game/places';
import { HOMES } from '../game/homes';
import { STYLES, styleOf, type StyleId } from '../game/bike';
import { FARE } from '../game/scooters';
import { homeName } from '../game/company';
import type { Friend } from '../game/friend';
import { MAX_CARS, modelOf, MODELS, PAINTS, plateText, REPAINT, REPLATE } from '../game/garage';

/** what the phone hands over to the rest of the interface */
export interface Actions { map(): void; jobs(): void; taxi(p: Place): void; home(id: string): void; /** choose where the taxi goes on the map */ aim(): void; camera(): void; settings(): void; /** nickname and room code */ room(): void; /** the character page */ character(): void }
type App = 'home' | 'taxi' | 'cars' | 'album' | 'music' | 'notes' | 'friends' | 'games' | 'puzzles' | 'today';
const ICON: Record<string, [string, string]> = {
  games: ['#8a5a3c', '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M3.500 9.200h17M3.500 14.800h17M9.200 3.500v17M14.800 3.500v17"/><circle cx="6.400" cy="17.600" r="1"/><circle cx="17.600" cy="6.400" r="1"/>'],
  today: ['#b5562f', '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.500 9.500h17M8 3v4M16 3v4M8 15l2.600 2.600L16.500 12"/>'],
  puzzles: ['#2f7f78', '<path d="M4 9h4a2.200 2.200 0 1 1 4 0h4v4a2.200 2.200 0 1 1 0 4v4H4z"/>'],
  character: ['#6b4a86', '<circle cx="12" cy="7" r="3.6"/><path d="M5 20.500c0-4.600 2.800-7.500 7-7.500s7 2.900 7 7.500zM9.500 13.500l2.500 3 2.500-3"/>'],
  friends: ['#4a6fa5', '<circle cx="8.5" cy="8" r="3.2"/><path d="M2.5 19c0-3.500 2.600-5.500 6-5.500s6 2 6 5.500"/><circle cx="16.500" cy="9" r="2.600"/><path d="M16.500 13.500c2.900 0 5 1.700 5 4.500"/>'],
  map: ['#3d7a5c', '<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>'],
  jobs: ['#8a5a2b', '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M9 8V5h6v3M3 13h18"/>'],
  taxi: ['#b58a1c', '<path d="M4 16v-4l2-5h12l2 5v4zM3 12h18"/><circle cx="7.5" cy="16.5" r="1.8"/><circle cx="16.5" cy="16.5" r="1.8"/><path d="M10 7V4h4v3"/>'],
  cars: ['#2c5f8a', '<circle cx="6" cy="16" r="3.4"/><circle cx="18" cy="16" r="3.4"/><path d="M6 16l4-8h5l3 8M10 8l3 8H6M14 5h2l1 3"/>'],
  camera: ['#4a4f55', '<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.6"/>'],
  album: ['#7a3f63', '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 17l5-6 4 4 3-3 6 6"/><circle cx="16.5" cy="8.5" r="1.4"/>'],
  music: ['#9a3b2f', '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.6"/><circle cx="16.5" cy="16" r="2.6"/>'],
  notes: ['#8d7a2c', '<path d="M6 3h9l4 4v14H6zM9 10h7M9 14h7M9 18h4"/>'],
  settings: ['#555c63', '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>'],
};
const L = (n: [string, string]) => pick(n);
const base = import.meta.env.BASE_URL, hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
const pic = (n: string) => { const i = el('img'); i.src = `${base}ui/ride/${n}.webp`; i.alt = ''; i.loading = 'lazy'; return i; };

/** The lamplighter's phone, key O: one place for everything that already has a screen of its own, and for vehicles, pictures, music and notes. */
export class Phone extends Sheet {
  private app: App = 'home'; private tab = 'mine'; private car = -1; private who = ''; private shot = ''; private note = -1; private tick = 0; private msg = '';
  constructor(g: Game, private act: Actions, app: App = 'home') { super(g, 'phone', tx('Telefon', 'Phone')); this.app = app; }
  open() { this.draw(); }
  private go(a: App) { this.app = a; this.car = this.note = -1; this.shot = this.who = ''; this.msg = ''; this.tab = 'mine'; this.draw(); }
  private back() { this.msg = ''; if (this.app === 'cars' && this.car >= 0) this.car = -1; else if (this.shot) this.shot = ''; else if (this.who) this.who = ''; else if (this.note >= 0) this.note = -1; else { this.go('home'); return; } this.draw(); }
  leave() { if (this.app === 'home') this.close(); else this.back(); }
  key(e: KeyboardEvent) { if (e.code === 'KeyO') this.close(); else if (e.code === 'Backspace') this.leave(); }
  private out(f: () => void) { this.close(); f(); }
  private say(s: string) { this.msg = s; this.draw(); }
  private top() { return this.msg ? [el('p', '', this.msg)] : []; }
  private draw() {
    this.purse(); const y = this.body.scrollTop; this.body.replaceChildren(); this.tabs([], '', () => {}); this.foot.replaceChildren(...(this.app === 'home' ? [] : [btn(tx('‹ Geri', '‹ Back'), () => this.back())]));
    this.title({ home: tx('Telefon', 'Phone'), taxi: tx('Taksi', 'Taxi'), cars: tx('Araçlarım', 'My vehicles'), album: tx('Galeri', 'Gallery'), music: tx('Müzik', 'Music'), games: tx('Oyunlar', 'Games'), puzzles: tx('Bulmacalar', 'Puzzles'), today: tx('Bugün', 'Today'), notes: tx('Notlar', 'Notes'), friends: tx('Arkadaşlar', 'Friends') }[this.app]);
    ({ home: () => this.home(), taxi: () => this.taxi(), cars: () => this.cars(), album: () => this.album(), music: () => this.music(), notes: () => this.notes(), friends: () => this.friends(), games: () => this.games(), puzzles: () => this.puzzles(), today: () => this.today() })[this.app](); this.body.scrollTop = y;
  }
  // ---- first screen
  private clock() { const h = this.g.atmo.hours; return `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`; }
  private home() {
    const T = this.g.life, ap = el('div', 'ap'), A = (id: string, n: string, f: () => void) => { const b = btn('', f, ''), s = el('span'); s.style.background = ICON[id][0]; s.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[id][1]}</svg>`; b.append(s, el('em', '', n)); (b.lastChild as HTMLElement).style.fontStyle = 'normal'; ap.append(b); };
    A('today', tx('Bugün', 'Today') + (this.g.days.left ? ` ${3 - this.g.days.left}/3` : ' ✓'), () => this.go('today')); A('map', tx('Harita', 'Map'), () => this.out(this.act.map)); A('jobs', tx('İşler', 'Jobs'), () => this.out(this.act.jobs)); A('taxi', tx('Taksi', 'Taxi'), () => this.go('taxi')); A('cars', tx('Araçlarım', 'Vehicles'), () => this.go('cars'));
    A('camera', tx('Kamera', 'Camera'), () => this.out(this.act.camera)); A('album', tx('Galeri', 'Gallery'), () => this.go('album')); A('music', tx('Müzik', 'Music'), () => this.go('music')); A('notes', tx('Notlar', 'Notes'), () => this.go('notes')); A('character', tx('Karakterim', 'Character'), () => this.out(this.act.character)); A('friends', tx('Arkadaşlar', 'Friends'), () => this.go('friends')); A('games', tx('Oyunlar', 'Games'), () => this.go('games')); A('puzzles', tx('Bulmacalar', 'Puzzles'), () => this.go('puzzles')); A('settings', tx('Ayarlar', 'Settings'), () => this.out(this.act.settings));
    this.body.append(el('div', 'ck', this.clock()), el('div', 'dt', L(KIND_NAMES[this.g.atmo.weather.kind]) + ' · Eindhoven'), ap);
    if (!T.off) { const gg = el('div', 'gg'); for (const [n, v, d] of [[tx('Tokluk', 'Food'), T.food, tx('süzülürken daha uzun havada kalırsın', 'you glide for longer')], [tx('Enerji', 'Energy'), T.rest, tx('daha hızlı koşarsın', 'you run faster')], [tx('Keyif', 'Mood'), T.joy, tx('biraz daha çok bahşiş', 'slightly better tips')]] as const) { const b = el('div'), i = el('i'); i.style.width = Math.round(v * 100) + '%'; b.append(i); b.title = d; b.setAttribute('role', 'meter'); b.setAttribute('aria-valuenow', String(Math.round(v * 100))); b.setAttribute('aria-label', n); gg.append(el('span', '', n), b); } this.body.append(gg, el('p', '', this.boon())); }
  }
  private boon() { const T = this.g.life, a = [T.food > 0.5 ? tx('toksun: daha uzun süzülürsün', 'well fed: longer glides') : '', T.rest > 0.5 ? tx('dinçsin: daha hızlı koşarsın', 'rested: faster sprint') : '', T.joy > 0.5 ? tx('keyfin yerinde: biraz daha çok kazanırsın', 'in good spirits: slightly better pay') : ''].filter(Boolean); return a.length ? a.map((s) => s[0].toLocaleUpperCase(lang) + s.slice(1) + '.').join(' ') : tx('Bir kahve, biraz uyku ya da güzel bir saat sana iyi gelir. Göstergeler boşken hiçbir şey kaybetmezsin.', 'A coffee, some sleep or a pleasant hour would do you good. Empty gauges cost you nothing.'); }
  // ---- friends
  private far(f: Friend) {
    const C = this.g.company, d = Math.hypot(f.at.p[0] - this.g.hpos.x, f.at.p[2] - this.g.hpos.z), m = d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(1) + ' km';
    const at = f.at.i.startsWith('home-') ? tx('bir evde', 'in a home') : f.at.i === 'bus' ? tx('otobüste ya da trende', 'on a bus or train') : f.driving?.b ? tx('takside', 'in a taxi') : f.driving ? tx('araba kullanıyor', 'driving') : f.at.v?.k === 'lift' ? tx('arabada', 'in a car') : f.at.v?.k === 'bike' ? tx('bisiklette', 'cycling') : f.at.i && C.reach(f) !== 'way' ? tx('bir dükkânda', 'in a shop') : f.at.i ? tx('yer altında', 'below ground') : '';
    return m + (at ? ' · ' + at : '') + (this.g.friends.quiet(f) ? tx(' · susturuldu', ' · muted') : '');
  }
  private friends() {
    const F = this.g.friends, C = this.g.company, f = F.peers.get(this.who);
    if (this.who && !f) this.who = '';
    if (!F.online) { this.body.append(el('p', '', tx('Bir odada değilsin. Arkadaşlarınla aynı oda kodunu ve farklı takma adları yazınca birbirinizi şehirde görürsünüz. En çok altı kişi.', 'You are not in a room. Type the same room code and different nicknames and you will see each other in the city. Six people at most.')), btn(tx('Odaya gir', 'Enter a room'), () => this.out(this.act.room), 'bt go')); return; }
    if (!f) {
      const ls = el('div', 'ls');
      for (const p of F.list) ls.append(card(p.name, this.far(p), () => { this.who = p.id; this.draw(); }));
      this.body.append(el('p', '', tx('Oda: ', 'Room: ') + F.code), F.list.length ? ls : el('p', '', tx('Burada henüz kimse yok. Oda kodunu arkadaşlarına söyle.', 'Nobody else is here yet. Tell your friends the room code.')));
      return;
    }
    const ls = el('div', 'ls'), r = C.reach(f), g = this.g, A = (n: string, d: string, run: () => void, no = false) => { const c = card(n, d, run); if (no) { c.disabled = true; c.style.opacity = '.55'; } ls.append(c); };
    this.title(f.name);
    this.body.append(...this.top(), el('p', '', this.far(f)), ls);
    A(tx('Yanına git', 'Go to them'), r === 'home' ? tx('Evlerine davet edilmen gerekir', 'They have to invite you in') : r === 'way' ? tx('Şu an oraya gidilemiyor', 'Out of reach right now') : tx('Hemen yanında ol', 'Be right beside them'), () => this.out(() => { if (!C.goTo(f)) g.quest.on.toast?.(tx('Yanında duracak yer yok. Yolu haritada.', 'No place to stand beside them. The way is on the map.')); }), r !== 'here' || !!g.trip.lift.who);
    A(tx('Yolu göster', 'Show the way'), tx('Rota onu izler', 'The route follows them'), () => this.out(() => C.show(f)));
    const h = g.homes.cur, own = !!h && g.homes.owns(h) && !g.homes.guest(h);
    A(tx('Eve çağır', 'Invite home'), own ? homeName(h!.def.id) : tx('Önce kendi evine gir', 'Go into your own home first'), () => this.out(() => C.invite(f, 'home', h!.def.id)), !own);
    A(F.quiet(f) ? tx('Sesini aç', 'Unmute') : tx('Sustur', 'Mute'), F.quiet(f) ? tx('Mesajlarını yeniden gör', 'See their messages again') : tx('Mesajları ve davetleri görünmez', 'Their messages and invitations stay hidden'), () => { F.mute(f, !F.quiet(f)); this.draw(); });
  }
  // ---- games
  private games() {
    const g = this.g, ls = el('div', 'ls'), H = g.hunt, t = g.tables.nearest(), h = g.hoops.nearest(), to = (x: number, z: number) => { const d = Math.hypot(x - g.hpos.x, z - g.hpos.z); return d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(1) + ' km'; };
    const go = (p: THREE.Vector3, yaw: number, n: string) => this.out(() => g.company.on.go?.(p, yaw, n));
    this.body.append(el('p', '', tx('Tek başına, mahalleden biriyle ya da odandaki arkadaşlarınla.', 'On your own, with somebody from the neighbourhood or with the friends in your room.')), ls);
    ls.append(card(tx('Işık avı', 'Light hunt'), H.on ? H.line || tx('Şu an sürüyor · 18 Septemberplein', 'Going on now · 18 Septemberplein') : tx('18 Septemberplein çevresinde 20 ışık, 5 dakika', '20 lights round 18 Septemberplein, 5 minutes'), () => this.out(() => { const [x, z] = H.door, far = Math.hypot(x - g.hpos.x, z - g.hpos.z) > 60 || g.rooms.inside; if (far) g.company.on.go?.(new THREE.Vector3(x, g.hf.at(x, z) + 0.1, z), 0.5, '18 Septemberplein'); H.begin(); })));
    if (t) ls.append(card(tx('Satranç ve dama', 'Chess and draughts'), tx('En yakın masa ', 'Nearest table ') + to(t.x, t.z) + tx(' uzakta', ' away'), () => { const s = g.tables.approach(t); go(s, t.yaw, tx('Oyun masası', 'Game table')); }));
    if (h) ls.append(card(tx('Basket', 'Basketball'), tx('En yakın pota ', 'Nearest hoop ') + to(h.x, h.z) + tx(' uzakta', ' away'), () => go(g.hoops.line(h), h.yaw, tx('Pota', 'Basketball hoop'))));
  }
  // ---- puzzles
  private puzzles() {
    const g = this.g, E = g.enigmas, h = g.hpos, main = g.quest.list.filter((p) => !p.hidden && !p.city), T: [string, string][] = [['mine', tx('Bekleyenler', 'Waiting')], ['shop', tx('Çözülenler', 'Solved')], ['wings',tx('Kelebekler','Moths')],['note', tx('Panolar', 'Boards')]]; if (!['shop', 'note','wings'].includes(this.tab)) this.tab = 'mine'; this.tabs(T, this.tab, (t) => { this.tab = t; this.body.scrollTop = 0; this.draw(); });
    const ls = el('div', 'ls'), away = (c: { x: number; z: number }) => { const d = Math.hypot(c.x - h.x, c.z - h.z); return d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(1) + ' km'; }; ls.style.gridTemplateColumns = '1fr';
    if(this.tab==='wings')return mothAlbum(g,this.body,()=>this.close());
    if (this.tab === 'note') { const T2 = g.tales; this.body.append(el('p', '', tx(`Yan görevler: ${T2.done.size} / ${T2.list.length}. Sokaktaki panodan notu oku ve üstlen.`, `Side quests: ${T2.done.size} / ${T2.list.length}. Read the note on the board in the street and take it on.`)), ls); if (T2.on) { const t = T2.on; ls.append(card('→ ' + L(t.name), L(t.how), () => {}, true), btn(tx('Bırak', 'Give it up'), () => { T2.stop(); this.draw(); })); } for (const s of [...T2.list].sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))) if (s.t !== T2.on) ls.append(card((T2.done.has(s.t.id) ? '✓ ' : '') + L(s.t.name), `${s.t.place} · ${away(s)}${T2.done.has(s.t.id) ? '' : ' · €' + s.t.pay}`, () => { g.route.pin = { x: s.x, z: s.z, label: L(s.t.name) }; this.close(); })); return; }
    this.body.append(btn(tx('☾ Üç gece uçuşu · Kelebekler →','☾ Three night flights · Moths →'),()=>{this.tab='wings';this.body.scrollTop=0;this.draw();}));
    this.body.append(el('p', '', tx(`Sokak parkurları: ${E.climbed.size} / ${E.list.length} · Büyük bulmacalar: ${main.filter((p) => p.done).length} / ${main.length}`, `Street courses: ${E.climbed.size} / ${E.list.length} · Large puzzles: ${main.filter((p) => p.done).length} / ${main.length}`)), ls);
    const far = (c: { x: number; z: number }) => Math.hypot(c.x - h.x, c.z - h.z), all = E.list.filter((c) => E.climbed.has(c.e.id) === (this.tab === 'shop')).sort((a, b) => far(a) - far(b));
    for (const c of all) { const d = far(c); ls.append(card((E.special(c.e)?"☾ ":"")+L(c.c.name), `${E.place(c.e)} · ${d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(1) + ' km'} · ${'★'.repeat(c.c.stars)}${E.at['c-' + c.e.id] ? tx(' · yarım kaldı', ' · half finished') : ''}`, () => { g.route.pin = { ...E.door(c), label: L(c.c.name) }; this.close(); })); }
    if (!all.length) ls.append(el('p', '', this.tab === 'shop' ? tx('Henüz biten yok. İlk feneri yak, sandığa kadar tırman.', 'None finished yet. Light the first lamp and climb to the chest.') : tx('Hepsini çözdün.', 'You have solved them all.')));
  }
  // ---- goals of the day
  private today() {
    const D = this.g.days, ls = el('div', 'ls'); ls.style.gridTemplateColumns = '1fr';
    for (const q of D.list()) { const far = D.spot(q.a); const b = card((q.done ? '✓ ' : '') + q.text, q.done ? tx('Tamam', 'Done') : `${q.how} · €${q.pay}`, () => { if (q.done) return; if (far) { D.guide(q.a); this.close(); } else this.out(this.act.jobs); }); if (q.done) b.style.opacity = '.6'; ls.append(b); }
    this.body.append(ls, el('p', '', (D.left ? tx('Üçünü de bitirirsen €15 daha var. ', 'Finish all three for another €15. ') : tx('Yarın üç yeni hedef gelir. ', 'Three new goals come tomorrow. ')) + tx('Atladığın gün sana bir şey kaybettirmez.', 'A day you skip costs you nothing.')), el('p', '', tx(`Şimdiye kadar ${D.s.all} hedef, ${D.s.full} tam gün.`, `So far ${D.s.all} goals and ${D.s.full} full days.`)));
  }
  // ---- taxi
  private taxi() {
    const C = this.g.trip.cab, F = (q: { x: number; z: number }) => ` · €${C.fare(q)}`, ls = el('div', 'ls');
    this.body.append(el('p', '', C.active ? C.line : tx('Taksi bulunduğun sokağa gelir, arka koltuğa oturursun. Yolu istediğin an atlayabilirsin.', 'The taxi drives to your street and you sit in the back. You can skip the ride at any time.')));
    if (C.active) ls.append(card(tx('Taksiyi iptal et', 'Cancel the taxi'), C.goal?.name ?? '', () => { C.cancel(); this.draw(); }));
    ls.append(card(tx('Haritadan seç', 'Choose on the map'), tx('Şehirde istediğin nokta', 'Any point in the city'), () => this.out(this.act.aim)));
    for (const h of HOMES) if (this.g.life.homes[h.id]) ls.append(card(L(h.n), tx('Evin', 'Your home') + F(h), () => this.out(() => this.act.home(h.id)))); for (const p of PLACES) ls.append(card(p.name, pick([p.tr, p.en]) + F(p), () => this.out(() => this.act.taxi(p)))); this.body.append(ls);
  }
  // ---- vehicles
  private cars() {
    const T: [string, string][] = [['mine', tx('Arabalar', 'Cars')], ['shop', tx('Araba al', 'Buy a car')], ['bike', tx('Bisiklet', 'Bicycles')], ['scoot', 'Scooter']]; if (this.car < 0) this.tabs(T, this.tab, (t) => { this.tab = t; this.msg = ''; this.body.scrollTop = 0; this.draw(); });
    this.body.append(...this.top()); const G = this.g.garage, W = this.g.wallet; if (this.car >= 0) { this.one(this.car); return; } const ls = el('div', 'ls');
    if (this.tab === 'mine') { G.cars.forEach((c, i) => ls.append(card(L(modelOf(c.kind).n) + ' · ' + c.plate, this.where(i), () => { this.car = i; this.draw(); }, false, pic('car' + c.kind)))); this.body.append(G.cars.length ? ls : el('p', '', tx('Henüz araban yok. “Araba al” sekmesinden seçebilirsin. Sokaktaki arabaları ödünç almak ücretsiz.', 'No car yet. Pick one under “Buy a car”. Borrowing cars in the street stays free.'))); }
    else if (this.tab === 'shop') { const full = G.cars.length >= MAX_CARS; if (full) this.body.append(el('p', '', tx('Garajın dolu. Yeni araba için birini sat.', 'Your garage is full. Sell one to make room.'))); for (const m of MODELS) { const c = card(L(m.n) + ' · €' + m.price, L(m.d), () => this.buy(m.kind), false, pic('car' + m.kind)); c.disabled = full || W.balance < m.price; if (c.disabled) c.style.opacity = '.55'; ls.append(c); } this.body.append(ls); }
    else if (this.tab === 'bike') { const B = this.g.life; for (const s of STYLES) { if (s.motor) continue; const own = B.bikes.includes(s.id), on = B.bike.style === s.id, c = card(L(s.n) + (own ? '' : ' · €' + s.price), on ? tx('Şimdi bununla geziyorsun', 'The one you ride now') : L(s.d), () => this.bike(s.id), on, pic('bike-' + s.id)); if (!own && W.balance < s.price) { c.disabled = true; c.style.opacity = '.55'; } ls.append(c); } this.body.append(ls, el('p', '', tx('Boya ücretsiz:', 'Paint is free:')), this.swatch(B.bike.paint, [0x16181a, 0xb3342a, 0x2f5a4c, 0x4a5a66, 0x225593, 0xd9d6cc, 0xd98a2b, 0x7a3f63], (c) => { B.bike.paint = c; this.ride(); B.store(); this.draw(); })); }
    else { const S = this.g.scooters, n = S.nearest(); this.body.append(pic('scooter'), el('p', '', byHand(tx(`Yer imlerinin yakınında kiralık elektrikli scooterlar durur. Yanına gidip E ile bin: €${FARE.start}, sonra her 2 dakikada €${FARE.step}. Durunca E ile bırakırsın, istediğin yerde kalabilir.`, `Electric scooters for rent stand near the landmarks. Walk up and press E: €${FARE.start}, then €${FARE.step} every 2 minutes. Stop and press E to end the ride, anywhere you like.`)))); (this.body.querySelector('img') as HTMLElement).style.cssText = 'width:100%;border-radius:10px;margin-bottom:8px'; if (S.riding) this.body.append(el('p', '', S.line)); else if (n) this.body.append(btn(tx('En yakın scooter', 'Nearest scooter') + ' · ' + Math.round(n.d) + ' m', () => { this.g.route.pin = { x: n.x, z: n.z, label: 'Scooter' }; this.close(); }, 'bt go')); }
  }
  private where(i: number) { const s = this.g.garage.state(i); return s === 2 ? tx('İçindesin', 'You are in it') : s ? Math.round(this.g.garage.far(i)) + ' m ' + tx('uzakta', 'away') : tx('Garajda', 'In the garage'); }
  private buy(kind: number) { const G = this.g.garage, i = G.buy(kind, PAINTS[(kind * 5 + 1) % PAINTS.length]); if (i < 0) return; this.g.snd?.found(); this.car = i; this.msg = tx('Araba senin. Rengini ve plakasını seç, sonra çağır.', 'The car is yours. Pick a colour and a plate, then call it.'); this.body.scrollTop = 0; this.draw(); }
  private one(i: number) {
    const G = this.g.garage, c = G.cars[i], m = modelOf(c.kind), s = G.state(i), W = this.g.wallet, go = btn(tx('Yanıma çağır', 'Call it here'), () => { const d = G.call(i); if (d < 0) this.say(tx('Yakında araba duracak bir sokak yok.', 'There is no street nearby where a car can stop.')); else { this.close(); this.g.quest.on.toast?.(tx(`Araban ${d} m ötede bekliyor.`, `Your car is waiting ${d} m away.`)); } }, 'bt go'); go.disabled = s === 2 || !!this.g.rooms.inside;
    const see = btn(tx('Yolu göster', 'Show the way'), () => { G.guide(i); this.close(); }); see.disabled = s !== 1; const im = pic('car' + c.kind); im.style.cssText = 'width:100%;border-radius:10px'; const row = el('div'); row.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px'; row.append(go, see);
    const inp = el('input'); inp.value = c.plate; inp.maxLength = 8; inp.setAttribute('aria-label', tx('Plaka', 'Plate')); inp.style.cssText = 'background:#e8b01e;color:#141414;font:700 26px "Arial Narrow",Arial;text-align:center;letter-spacing:2px'; inp.oninput = () => (inp.value = inp.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''));
    const pl = btn(tx('Plakayı bas', 'Print the plate') + ' · €' + REPLATE, () => { const ok = G.plate(i, plateText(inp.value)); this.say(ok ? tx('Yeni plaka takıldı.', 'The new plate is on.') : tx('En az iki harf ya da rakam yaz ve bakiyeni kontrol et.', 'Type at least two letters or digits and check your balance.')); }); pl.style.margin = '8px 0 14px';
    const sell = btn(tx('Sat', 'Sell') + ' · €' + G.resale(i), () => { if (sell.dataset.sure) { const n = G.sell(i); if (n) { this.car = -1; this.say(tx(`Araba satıldı · €${n}`, `Car sold · €${n}`)); } else this.say(tx('Önce arabandan in.', 'Get out of your car first.')); } else { sell.dataset.sure = '1'; sell.textContent = tx('Emin misin?', 'Are you sure?') + ' €' + G.resale(i); } });
    this.body.append(im, el('p', '', L(m.n) + ' · ' + this.where(i)), row, el('p', '', tx('Renk', 'Colour') + ' · €' + REPAINT + (s === 2 ? tx(' · önce in', ' · get out first') : '')), this.swatch(c.tint, PAINTS, (t) => { if (G.paint(i, t)) this.say(tx('Boya kurudu bile.', 'The paint is dry already.')); else if (t !== c.tint) this.say(W.balance < REPAINT ? tx('Boya için yeterli para yok.', 'Not enough money for paint.') : tx('Önce arabandan in.', 'Get out of your car first.')); }), el('p', '', tx('Plaka', 'Plate')), inp, pl, sell);
  }
  private swatch(on: number, list: number[], f: (c: number) => void) { const w = el('div', 'sw'); for (const c of list) { const b = btn('', () => f(c), c === on ? 'on' : ''); b.style.background = hex(c); b.setAttribute('aria-label', hex(c)); b.setAttribute('aria-pressed', String(c === on)); w.append(b); } return w; }
  private bike(id: StyleId) { const B = this.g.life; if (!B.bikes.includes(id)) { if (!this.g.wallet.spend(styleOf(id).price)) return; B.bikes.push(id); B.feed(0, 0, 0.15); this.g.snd?.found(); } B.bike = { style: id, paint: styleOf(id).paint }; this.ride(); B.store(); this.draw(); }
  private ride() { const g = this.g, B = g.life.bike; if (g.player.biking && !g.scooters.riding) { g.bike.use(B.style, B.paint); g.player.rideK = g.bike.style.k; } }
  // ---- pictures
  private album() {
    const s = gallery.list.find((q) => q.id === this.shot); if (s) { const im = el('img'); im.src = gallery.url(s.id); im.alt = s.place; im.style.cssText = 'width:100%;border-radius:10px'; const d = btn(tx('Sil', 'Delete'), () => { if (d.dataset.sure) { gallery.remove(s.id); this.shot = ''; this.draw(); } else { d.dataset.sure = '1'; d.textContent = tx('Kalıcı olarak silinsin mi?', 'Delete for good?'); } }); this.body.append(im, el('p', '', (s.place || tx('Fotoğraf', 'Photo')) + ' · ' + new Date(s.t).toLocaleDateString(lang)), d); return; }
    if (!gallery.list.length) { this.body.append(el('p', '', tx('Henüz fotoğraf yok. Kamera ile çektiklerin burada durur ve evinde duvara asılabilir.', 'No pictures yet. What you take with the camera is kept here and can hang on a wall at home.')), btn(tx('Kamerayı aç', 'Open the camera'), () => this.out(this.act.camera), 'bt go')); return; }
    const ls = el('div', 'ls'); for (const q of gallery.list) { const im = el('img'); im.src = gallery.url(q.id); im.alt = ''; im.loading = 'lazy'; ls.append(card(q.place || tx('Fotoğraf', 'Photo'), new Date(q.t).toLocaleDateString(lang), () => { this.shot = q.id; this.draw(); }, false, im)); } this.body.append(ls);
  }
  // ---- music
  private music() {
    const S = this.g.snd; if (!S) return; const play = S.pocket ? S.station : -1, ls = el('div', 'ls'); ls.style.gridTemplateColumns = '1fr'; STATIONS.forEach((q, i) => ls.append(card(q.name + ' ' + q.mhz, L(q.kind), () => { S.pocket = !(S.pocket && S.station === i); S.station = i; if (S.pocket) this.g.life.feed(0, 0, 0.03); this.draw(); }, i === play)));
    this.body.append(ls, el('p', '', play < 0 ? tx('Bir istasyon seç, yürürken de çalsın.', 'Pick a station and it plays while you walk.') : tx('Çalıyor. Durdurmak için aynı istasyona bas.', 'Playing. Press the same station to stop.')));
  }
  // ---- notes
  private notes() {
    const N = this.g.life.notes; if (this.note >= 0) { const i = this.note, a = el('textarea'); a.value = N[i] ?? ''; a.maxLength = 1200; a.setAttribute('aria-label', tx('Not', 'Note')); a.oninput = () => { N[i] = a.value; }; a.onblur = () => this.g.life.store(); this.body.append(a); this.foot.append(btn(tx('Notu sil', 'Delete note'), () => { N.splice(i, 1); this.note = -1; this.g.life.store(); this.draw(); })); setTimeout(() => a.focus(), 30); return; }
    for (let i = N.length - 1; i >= 0; i--) if (!N[i].trim()) N.splice(i, 1); const ls = el('div', 'ls'); ls.style.gridTemplateColumns = '1fr'; N.forEach((s, i) => ls.append(card(s.split('\n')[0].slice(0, 40), s.split('\n').slice(1).join(' ').slice(0, 60), () => { this.note = i; this.draw(); }))); this.body.append(N.length ? ls : el('p', '', tx('Notların yalnızca bu cihazdaki kaydında durur.', 'Notes stay in your save on this device.'))); const b = btn(tx('Yeni not', 'New note'), () => { N.push(''); this.note = N.length - 1; this.draw(); }, 'bt go'); b.disabled = N.length >= 60; this.foot.append(b);
  }
  shut() { const N = this.g.life.notes; for (let i = N.length - 1; i >= 0; i--) if (!N[i].trim()) N.splice(i, 1); this.g.life.store(); }
  update(dt: number) { this.tick += dt; if (this.tick < 1) return; this.tick = 0; if (this.app === 'friends' && !this.body.matches(':hover')) this.draw(); const c = this.body.querySelector('.ck'); if (c) c.textContent = this.clock(); }
}
