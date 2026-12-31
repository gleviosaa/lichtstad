import * as THREE from 'three';
import type { Game } from '../game/game';
import type { Slot } from '../game/life';
import { SCARFS } from '../game/friend';
import { BUILDS } from '../game/hero';
import { CUTS, EYES, FACES, GEAR, HAIRS, OWN, TONES, type Looks } from '../game/looks';
import { GARMENTS } from '../game/outfit';
import { dress, SETS, worn } from '../game/sets';
import { clothes, COATS } from '../game/wardrobe';
import { btn, card, el, Sheet } from './sheet';
import { tx } from './text';

export const CHARACTER_CSS = `
.chp{position:absolute;inset:0;pointer-events:auto;background:linear-gradient(90deg,#0a0d1199 0,#0a0d1100 26%,#0a0d1100 48%,#0a0d11b0 100%);--w:min(460px,44vw);color:#f4efe4}
.chp .stage{position:absolute;left:0;top:0;bottom:0;right:calc(var(--w) + 20px);cursor:grab;touch-action:none}.chp .stage:active{cursor:grabbing}
.chp .hd{position:absolute;left:max(28px,3vw);top:max(22px,3vh);max-width:min(300px,30vw);pointer-events:none;text-shadow:0 2px 12px #000a}.chp .hd h2{margin:0;font-size:clamp(28px,3.4vw,46px);font-weight:500;line-height:1.05;color:#ffdca6}.chp .hd p{margin:8px 0 0;font-size:14.5px;line-height:1.45}
.chp .sp{position:absolute;left:0;right:calc(var(--w) + 20px);bottom:max(20px,3vh);display:flex;gap:8px;justify-content:center;pointer-events:none}#ui .chp .sp button{min-width:46px;min-height:44px;padding:8px 14px;border-radius:99px;background:#0e1115c4;border:1px solid #ffffff30;font-size:15px}#ui .chp .sp button:hover{border-color:#ffc46b}#ui .chp .sp .on{background:#ffc46b;color:#14181d;border-color:#ffc46b;font-weight:650}
#ui .chp .sh.side{width:var(--w)}#ui .chp h3{margin:14px 0 6px;font-size:14.5px;font-weight:600;color:#ffd08a}.chp h3:first-child{margin-top:2px}
.chp .fcs{display:grid;grid-template-columns:repeat(auto-fill,minmax(74px,1fr));gap:7px}#ui .chp .fcs button{padding:0;aspect-ratio:1;border-radius:10px;overflow:hidden;border:2px solid transparent;background:#1c2a33;font-size:12.5px;line-height:1.2}#ui .chp .fcs button:hover{border-color:#ffffff60}#ui .chp .fcs .on{border-color:#ffc46b;box-shadow:0 0 0 1px #ffc46b}.chp .fcs img{display:block;width:100%;height:100%;object-fit:cover}
.chp.near .hd p{opacity:0}.chp .hd p{transition:opacity .3s}.chp .sh .cd img{height:200px;object-fit:cover;object-position:50% 40%;background:#1c2a33;margin-bottom:3px}.chp .sw button[data-auto]{font-size:11px;padding:0;line-height:1}
@media(orientation:portrait) and (max-width:760px){.chp{background:linear-gradient(#0a0d1199 0,#0a0d1100 24%)}.chp .stage{right:0;bottom:54%}.chp .hd{left:16px;top:max(12px,env(safe-area-inset-top));max-width:44vw}.chp .hd h2{font-size:25px}.chp .hd p{display:none}.chp .sp{right:10px;left:auto;top:max(12px,env(safe-area-inset-top));bottom:auto;flex-direction:column}#ui .chp .sh.side{width:auto;right:0;left:0;bottom:0;height:54%;border-radius:16px 16px 0 0}.chp .sh>header{padding:10px 14px 6px}.chp .sh nav{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.chp .sh nav button{flex:none}.chp .sh .cd img{height:132px}.chp .sh .ls{grid-template-columns:repeat(auto-fill,minmax(104px,1fr))}.chp .sh .ac{padding:8px 14px max(10px,env(safe-area-inset-bottom))}}
@media(max-height:500px){.chp .hd p{display:none}.chp .sh .cd img{height:150px}.chp .sh .ac{padding:6px 12px 8px}#ui .chp .sh .ac .bt{min-height:38px;padding:7px 12px}}
`;
type Tab = 'set' | 'face' | 'hair' | 'body' | 'extra' | 'own';
type Piece = 'coat' | Slot;
const pic = (n: string, a = '') => { const i = el('img'); i.src = `${import.meta.env.BASE_URL}ui/look/${n}.webp`; i.alt = a; i.loading = 'lazy'; i.draggable = false; return i; };
const css = (c: number) => '#' + c.toString(16).padStart(6, '0');

/** The page where the player decides who the lamplighter is. What you see is the walker in the game; every choice is worn at once. */
export class CharacterPage extends Sheet {
  page = el('div', 'chp'); private tab: Tab = 'set'; private piece: Piece = 'coat'; private stage = el('div', 'stage'); private zoom = el('div', 'sp');
  private near = false; private byHand = false; private k = 0; private yaw0: number; private spin = 0; private to = 0; private dir = 0; private room = 4; private was; private fly0: boolean; private fresh = true;
  constructor(g: Game) {
    super(g, 'side', tx('Görünüm', 'Appearance')); this.yaw0 = g.player.yaw; this.fly0 = g.fly;
    this.was = { looks: { ...g.friends.looks }, wear: { ...g.life.wear }, coat: g.night.wardrobe.wearing, scarf: localStorage.getItem('lichtstad.scarf') };
    const hd = el('div', 'hd'); hd.append(el('h2', 'serif', tx('Karakterin', 'Your character')), el('p', '', tx('Tek başına oynarken de arkadaşlarınla oynarken de böyle görünürsün. Seçtiklerin hemen üzerinde.', 'This is you when you play alone and when you play with friends. Every choice is worn straight away.')));
    this.page.append(this.stage, hd, this.zoom, this.root);
    let x = 0, id = -1; const S = this.stage;
    S.onpointerdown = (e) => { id = e.pointerId; x = e.clientX; S.setPointerCapture(id); }; S.onpointermove = (e) => { if (e.pointerId !== id) return; this.to += (e.clientX - x) * 0.011; this.spin = this.to; x = e.clientX; }; S.onpointerup = S.onpointercancel = () => { id = -1; };
    S.onwheel = (e) => { e.preventDefault(); this.look(e.deltaY < 0); };
  }
  open() { this.stand(); const g = this.g; g.studio = g.fly = true; g.rig.view = null; this.update(0); g.rig.jumped = true; this.draw(); }
  /** the lens stands where there is most room, on the sunny side if there is a choice */
  private stand() {
    const g = this.g, o = g.hpos.clone(); o.y += 1.2; let best = -1;
    for (let i = 0; i < 16; i++) { const a = this.yaw0 + (i * Math.PI) / 8, d = Math.min(6, g.ph.raycast(o, new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), 6)?.dist ?? 6), s = d - i * 0.001; if (s > best + 0.2) { best = s; this.dir = a; this.room = d; } }
  }
  private look(near: boolean, byHand = true) { this.near = near; this.page.classList.toggle('near', near); if (byHand) this.byHand = true; this.buttons(); }
  private buttons() {
    const B = (s: string, l: string, go: () => void, on = false) => { const b = btn(s, go, on ? 'on' : ''); b.setAttribute('aria-label', l); return b; };
    this.zoom.replaceChildren(B('⟲', tx('Sola dön', 'Turn left'), () => (this.to -= 0.8)), B(tx('Yüz', 'Face'), tx('Yüze yaklaş', 'Close-up of the face'), () => this.look(true), this.near), B(tx('Boy', 'Full'), tx('Tamamını göster', 'Show the whole body'), () => this.look(false), !this.near), B('⟳', tx('Sağa dön', 'Turn right'), () => (this.to += 0.8)));
  }
  key(e: KeyboardEvent) { if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.to -= 0.35; else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.to += 0.35; }
  update(dt: number) {
    const g = this.g, c = g.cam, W = innerWidth, H = innerHeight, r = this.stage.getBoundingClientRect(), b = this.zoom.getBoundingClientRect(), tall = r.width >= W - 2 && H > W;
    this.k += ((this.near ? 1 : 0) - this.k) * (dt ? 1 - Math.exp(-7 * dt) : 1); this.spin += (this.to - this.spin) * (1 - Math.exp(-9 * dt)); g.player.yaw = this.dir + 0.3 + this.spin;
    // the free part of the picture, and how much of the world has to fit in it
    const bottom = tall ? r.bottom : Math.min(r.bottom, b.top || r.bottom), top = r.top + H * 0.03, k = this.k * this.k * (3 - 2 * this.k), t = g.hero.tall, head = g.hero.boneWorld('head', _h).y - g.hpos.y + 0.09;
    const size = THREE.MathUtils.lerp(2.12 * t, 0.52, k), mid = THREE.MathUtils.lerp(0.98 * t, head, k), full = Math.max((size * H) / Math.max(80, bottom - top), ((size * 0.62) * H) / Math.max(80, r.width));
    const d = Math.min(Math.max(0.9, this.room - 0.35), full / (2 * Math.tan((14 * Math.PI) / 180))), nx = ((r.left + r.right) / W - 1) * (W / H) * full * 0.5, ny = (1 - (top + bottom) / H) * full * 0.5;
    const s = Math.sin(this.dir), z = Math.cos(this.dir), hx = (_h.x - g.hpos.x) * k, hz = (_h.z - g.hpos.z) * k, y = g.hpos.y + mid - ny; _p.set(g.hpos.x + hx - z * nx, y, g.hpos.z + hz + s * nx);
    c.position.set(_p.x + s * d, y + 0.02 * d, _p.z + z * d); c.lookAt(_p); c.fov = (2 * Math.atan(full / 2 / d) * 180) / Math.PI; c.updateProjectionMatrix(); g.rig.focus.k = 0;
    // a little light on the face; the lantern has nothing else to do for now
    const L = g.hero.lantern; L.position.set(g.hpos.x + s * 1.7 + z * 0.9, g.hpos.y + 2.1, g.hpos.z + z * 1.7 - s * 0.9); L.intensity *= 0.55; L.intensity += 1.2;
  }
  private set(l: Partial<Looks>) { this.g.friends.change(l); this.draw(); }
  private pieces() { const g = this.g, W = g.night.wardrobe; return { coat: W.wearing, wear: g.life.wear }; }
  private draw() {
    const g = this.g, F = g.friends, L = F.looks, B = this.body, y = this.fresh ? 0 : B.scrollTop, G = L.gear; this.fresh = false; B.replaceChildren(); this.buttons();
    this.tabs([['set', tx('Kıyafet', 'Outfits')], ['face', tx('Yüz', 'Face')], ['hair', tx('Saç', 'Hair')], ['body', tx('Vücut', 'Body')], ['extra', tx('Aksesuar', 'Extras')], ['own', tx('Dolabım', 'My clothes')]], this.tab, (t) => { this.tab = t as Tab; this.fresh = true; if (!this.byHand || t !== 'extra') this.look(t === 'face' || t === 'hair', false); this.byHand = false; this.draw(); });
    this.root.querySelector('nav .on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const say = (s: string) => B.append(el('p', '', s)), head = (s: string) => B.append(el('h3', '', s)), press = (b: HTMLElement, on: boolean) => { b.setAttribute('aria-pressed', String(on)); if (on) b.classList.add('on'); return b; };
    const swatches = (list: { n: [string, string]; c?: number }[], on: number, go: (i: number) => void) => { const s = el('div', 'sw'); list.forEach((q, i) => { const b = btn(q.c === undefined ? tx('Oto', 'Auto') : '', () => go(i), ''); if (q.c === undefined) b.dataset.auto = ''; else b.style.background = css(q.c); b.title = tx(...q.n); b.setAttribute('aria-label', tx(...q.n)); s.append(press(b, on === i)); }); B.append(s); };
    const grid = (items: [HTMLElement | string, string, boolean, () => void][]) => { const s = el('div', 'fcs'); for (const [p, n, on, go] of items) { const b = btn(typeof p === 'string' ? p : '', go, ''); if (typeof p !== 'string') b.append(p); b.setAttribute('aria-label', n); s.append(press(b, on)); } B.append(s); };
    const ls = el('div', 'ls');
    if (this.tab === 'set') {
      say(tx('Hepsi baştan senin. Parçaları tek tek değiştirmek için Dolabım’a geç.', 'All of these are yours from the start. Go to My clothes to change single pieces.'));
      for (const s of SETS) { const on = worn(g, s); ls.append(press(card(tx(...s.n), tx(...s.d), () => { dress(g, s); this.draw(); }, on, pic('set-' + s.id)), on)); } B.append(ls);
    } else if (this.tab === 'face') {
      const bare = !(G & GEAR.mask) || !(G & GEAR.goggles);
      if (!bare) say(tx('Yüzün şu an maske ve gözlüğün altında. Bir yüz seçince ikisi de çıkar.', 'Your face is behind the mask and goggles now. Picking a face takes them off.'));
      grid(FACES.map((f, i) => [pic('face-' + f), tx(`Yüz ${i + 1}`, `Face ${i + 1}`), bare && L.face === i, () => { const own = OWN[L.face], mine = L.cut === own[0] && L.dye === own[1]; this.set({ face: i, gear: G & ~(GEAR.mask | GEAR.goggles | GEAR.hood), ...(mine ? { cut: OWN[i][0], dye: OWN[i][1] } : {}) }); }]));
      head(tx('Ten rengi', 'Skin')); swatches(TONES, L.tone, (i) => this.set({ tone: i })); head(tx('Göz rengi', 'Eyes')); swatches(EYES, L.eyes, (i) => this.set({ eyes: i }));
    } else if (this.tab === 'hair') {
      const under = !!(G & GEAR.hood) && !g.life.wear.hat; if (under) say(tx('Saçın şu an kapüşonun altında. Bir saç seçince kapüşon iner.', 'Your hair is under the hood now. Picking a hairstyle takes it down.'));
      grid(CUTS.map((c, i) => [c ? pic('hair-' + c) : tx('Saçsız', 'None'), c ? tx(`Saç ${i}`, `Hair ${i}`) : tx('Saçsız', 'No hair'), !under && L.cut === i, () => this.set({ cut: i, gear: G & ~GEAR.hood })])); head(tx('Saç rengi', 'Hair colour')); swatches(HAIRS, L.dye, (i) => this.set({ dye: i }));
    } else if (this.tab === 'body') {
      head(tx('Vücut tipi', 'Body type')); BUILDS.forEach((b, i) => ls.append(press(card(tx(...b.n), tx(...b.d), () => this.set({ build: i }), L.build === i), L.build === i))); B.append(ls);
      head(tx('Boy', 'Height')); const t = el('div', 'ls'); [tx('Kısa', 'Short'), tx('Orta', 'Average'), tx('Uzun', 'Tall')].forEach((n, i) => t.append(press(card(n, ['1,71 m', '1,80 m', '1,89 m'][i], () => this.set({ tall: i }), L.tall === i), L.tall === i))); B.append(t);
    } else if (this.tab === 'extra') {
      const T = (bit: number, n: string, d: string, off = 0, then?: () => void) => { const on = !!(G & bit) && !(bit === GEAR.hood && g.life.wear.hat); ls.append(press(card(n, d, () => { if (!on) then?.(); this.set({ gear: on ? G & ~bit : (G | bit) & ~off }); }, on), on)); };
      T(GEAR.hood, tx('Kapüşon', 'Hood'), tx('Saçı örter, şapkayı çıkarır', 'Covers the hair, takes the hat off'), 0, () => { delete g.life.wear.hat; });
      T(GEAR.mask, tx('Maske', 'Mask'), tx('Ağzı ve burnu örter', 'Covers mouth and nose')); T(GEAR.goggles, tx('Pirinç gözlük', 'Brass goggles'), tx('Fenercinin kendi gözlüğü', 'The lamplighter’s own'), GEAR.glasses); T(GEAR.glasses, tx('Numaralı gözlük', 'Spectacles'), tx('İnce siyah çerçeve', 'Thin black frame'), GEAR.goggles); T(GEAR.cape, tx('Deri pelerin', 'Leather cape'), tx('Omuzluk, kayış ve keseler', 'Shoulder cape, strap and pouches')); B.append(ls);
      head(tx('Atkı', 'Scarf')); swatches(SCARFS, F.shawl, (i) => { F.shawl_(i); this.draw(); });
    } else {
      const P = this.pieces(), wear = P.wear, N: [Piece, string][] = [['coat', tx('Mont', 'Coat')], ['top', tx('Üst', 'Top')], ['bottom', tx('Alt', 'Trousers')], ['shoes', tx('Ayakkabı', 'Shoes')], ['hat', tx('Şapka', 'Hat')], ['bag', tx('Çanta', 'Bag')]];
      say(tx('Sende olan parçalar. Yenilerini HEMA ve De Bijenkorf satıyor.', 'The pieces you own. HEMA and De Bijenkorf sell more.')); const s = el('div', 'sg2'); s.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px'; for (const [id, n] of N) { const b = btn(n, () => { this.piece = id; this.draw(); }, 'bt' + (this.piece === id ? ' go' : '')); b.style.cssText = 'padding:6px 11px;min-height:36px;font-size:13.5px'; b.setAttribute('aria-pressed', String(this.piece === id)); s.append(b); } B.append(s);
      const add = (n: string, on: boolean, c: number | null, go: () => void) => { const i = el('i'); i.style.cssText = `display:block;height:26px;border-radius:7px;margin-bottom:4px;${c === null ? 'border:1px dashed #ffffff55;box-sizing:border-box' : 'background:' + css(c)}`; ls.append(press(card(n, '', () => { go(); this.draw(); }, on, i), on)); }, W = g.night.wardrobe;
      if (this.piece === 'coat') { if (wear.top) add(tx('Montsuz', 'No coat'), P.coat < 0, null, () => W.wear(-1)); clothes().forEach((q, i) => { if (W.owned(i)) add(q.name, P.coat === i, COATS[i], () => W.wear(i)); }); }
      else { const p = this.piece; add(p === 'hat' ? tx('Şapkasız', 'No hat') : p === 'bag' ? tx('Uyku tulumu ve fener direği', 'Bedroll and lamp pole') : tx('Fenercinin kendisi', 'The lamplighter’s own'), !wear[p], null, () => { delete wear[p]; if (p === 'top' && P.coat < 0) W.wear(0); }); for (const q of GARMENTS) if (q.slot === p && g.life.owned.has(q.id)) add(tx(...q.n), wear[p] === q.id, q.c, () => { wear[p] = q.id; if (p === 'top' && P.coat >= 0 && P.coat < 5) W.wear(-1); }); }
      B.append(ls);
    }
    B.scrollTop = y; this.foot.replaceChildren(btn(tx('Rastgele', 'Random'), () => this.random()), btn(tx('Geri al', 'Undo all'), () => this.undo()), btn(tx('Tamam', 'Done'), () => this.leave(), 'bt go'));
  }
  private random() {
    const r = (n: number) => Math.floor(Math.random() * n), i = r(FACES.length), s = SETS[r(SETS.length)]; dress(this.g, s);
    this.set({ face: i, cut: Math.random() < 0.6 ? OWN[i][0] : r(CUTS.length), dye: Math.random() < 0.6 ? OWN[i][1] : r(HAIRS.length), eyes: 0, tone: 0, build: r(BUILDS.length), tall: r(3), gear: (s.cape ? GEAR.cape : 0) | (Math.random() < 0.2 ? GEAR.glasses : 0) });
  }
  private undo() {
    const g = this.g, w = this.was; g.life.wear = { ...w.wear }; g.night.wardrobe.wear(w.coat); if (w.scarf === null) { localStorage.removeItem('lichtstad.scarf'); g.friends.scarf(g.hero, 0); } else g.friends.shawl_(Number(w.scarf)); this.set(w.looks);
  }
  shut() { const g = this.g; g.friends.keep(); g.life.store(); g.player.yaw = this.yaw0; g.studio = false; g.fly = this.fly0; g.rig.jumped = true; this.page.remove(); }
}
const _h = new THREE.Vector3(), _p = new THREE.Vector3();
