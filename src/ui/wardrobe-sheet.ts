import * as THREE from 'three';
import type { Game } from '../game/game';
import { btn, card, el, Sheet } from './sheet';
import { lang, tx } from './text';
import { clothes } from '../game/wardrobe';
import { GARMENTS, garment } from '../game/outfit';
import type { Slot } from '../game/life';

type Tab = 'coat' | Slot;
const COATS = [0x2f4a55, 0x15514a, 0xe0a516, 0x6b1f2c, 0x1b2850, 0x1e1f22, 0x34557d, 0xb28a55];
/** Try anything on in front of the lens; only what is bought stays on. At home it holds what you own. */
export class WardrobeSheet extends Sheet {
  private tab: Tab = 'coat'; private coat: number; private wear: Partial<Record<Slot, string>>; private msg = ''; private yaw0: number;
  constructor(g: Game, private shop: number) { super(g, 'side', shop < 0 ? tx('Gardırop', 'Wardrobe') : tx('Kıyafetler', 'Clothes')); this.coat = g.night.wardrobe.wearing; this.wear = { ...g.life.wear }; this.yaw0 = g.player.yaw; }
  open() { this.stand(); this.draw(); }
  /** turn towards the side with the most room, and look back from there */
  private stand() {
    const g = this.g, o = g.hpos.clone(); o.y += 1.15; let best = this.yaw0, far = 0; for (let i = 0; i < 16; i++) { const a = this.yaw0 + PI + (i * PI) / 8, h = g.ph.raycast(o, new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), 3.2), d = Math.min(3.2, h?.dist ?? 3.2); if (d > far + 0.15) { far = d; best = a; } }
    const d = Math.max(1.1, far - 0.3), f = new THREE.Vector3(Math.sin(best), 0, Math.cos(best)), r = new THREE.Vector3(-f.z, 0, f.x), tall = innerHeight > innerWidth, s = tall ? 0 : d * 0.2; g.player.yaw = best;
    const p = g.hpos.clone(); g.rig.view = { cam: p.clone().addScaledVector(f, d).addScaledVector(r, -s * 0.2).setY(p.y + 1.25), look: p.clone().addScaledVector(r, -s).setY(p.y + (tall ? 0.6 : 0.98)), fov: Math.min(72, 2 * Math.atan(1.08 / d) * 57.3), wide: true, me: true };
  }
  private turn(k: number) { this.g.player.yaw += k * 0.7; }
  key(e: KeyboardEvent) { if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.turn(-1); else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.turn(1); }
  private show() { this.g.outfit.trial = this.wear; this.g.hero.coat.value = this.coat < 0 && !this.wear.top ? 0 : this.coat; }
  /** what is tried on but not owned yet */
  private bill() { const W = this.g.night.wardrobe, L = this.g.life, a: { n: string; p: number }[] = []; if (this.coat > 0 && !W.owned(this.coat)) a.push({ n: clothes()[this.coat].name, p: clothes()[this.coat].price }); for (const id of Object.values(this.wear)) { const q = garment(id); if (q && !L.owned.has(q.id)) a.push({ n: q.n[lang === 'tr' ? 0 : 1], p: q.price }); } return { list: a, sum: a.reduce((s, q) => s + q.p, 0) }; }
  private draw() {
    this.purse(); this.show(); const y = this.body.scrollTop, W = this.g.night.wardrobe, L = this.g.life, home = this.shop < 0; this.body.replaceChildren();
    const T: [Tab, string][] = [['coat', tx('Mont', 'Coat')], ['top', tx('Üst', 'Top')], ['bottom', tx('Alt', 'Trousers')], ['shoes', tx('Ayakkabı', 'Shoes')], ['hat', tx('Şapka', 'Hat')], ['bag', tx('Çanta', 'Bag')]]; this.tabs(T, this.tab, (t) => { this.tab = t as Tab; this.msg = ''; this.body.scrollTop = 0; this.draw(); });
    this.body.append(el('p', '', this.msg || (home ? tx('Sahip olduğun kıyafetler. Yenilerini HEMA ve De Bijenkorf’ta dene.', 'The clothes you own. Try new ones at HEMA and De Bijenkorf.') : tx('Hepsini ücretsiz dene. Yalnızca satın aldıkların üzerinde kalır.', 'Try on anything for free. Only what you buy stays on.'))));
    const ls = el('div', 'ls'), add = (n: string, d: string, on: boolean, c: number | null, go: () => void) => { const i = el('i'); i.style.cssText = `display:block;height:26px;border-radius:7px;margin-bottom:4px;${c === null ? 'border:1px dashed #ffffff55;box-sizing:border-box' : `background:#${c.toString(16).padStart(6, '0')}`}`; const b = card(n, d, () => { go(); this.msg = ''; this.draw(); }, on, i); b.setAttribute('aria-pressed', String(on)); ls.append(b); };
    const tag = (own: boolean, p: number) => (own ? tx('Senin', 'Yours') : '€' + p);
    if (this.tab === 'coat') { add(tx('Montsuz', 'No coat'), this.wear.top ? tx('Üstündeki görünsün', 'Show what is underneath') : tx('Önce bir üst seç', 'Pick a top first'), this.coat < 0, null, () => { if (this.wear.top) this.coat = -1; }); clothes().forEach((q, i) => { if (W.owned(i) || (!home && q.shop === this.shop)) add(q.name, tag(W.owned(i), q.price), this.coat === i, COATS[i], () => (this.coat = i)); }); }
    else { const s = this.tab; add(s === 'hat' ? tx('Kapüşon', 'The hood') : s === 'bag' ? tx('Uyku tulumu ve fener direği', 'Bedroll and lamp pole') : tx('Fenercinin kendisi', 'The lamplighter’s own'), tx('Senin', 'Yours'), !this.wear[s], null, () => { delete this.wear[s]; if (s === 'top' && this.coat < 0) this.coat = 0; }); for (const q of GARMENTS) if (q.slot === s && (L.owned.has(q.id) || (!home && q.shop === this.shop))) add(q.n[lang === 'tr' ? 0 : 1], tag(L.owned.has(q.id), q.price), this.wear[s] === q.id, q.c, () => { this.wear[s] = q.id; if (s === 'top' && this.coat >= 0 && this.coat < 5) this.coat = -1; }); }
    this.body.append(ls); this.body.scrollTop = y; const B = this.bill(), go = btn(B.sum ? tx('Satın al ve giy', 'Buy and wear') + ' · €' + B.sum : tx('Giy', 'Wear'), () => this.take(), 'bt go'); go.disabled = B.sum > this.g.wallet.balance; const l = btn('⟲', () => this.turn(-1)), r = btn('⟳', () => this.turn(1)); l.setAttribute('aria-label', tx('Sola dön', 'Turn left')); r.setAttribute('aria-label', tx('Sağa dön', 'Turn right')); this.foot.replaceChildren(l, r, go);
    if (go.disabled) this.foot.append(el('p', '', tx('Eksik tutar', 'Still needed') + ' €' + (B.sum - this.g.wallet.balance)));
  }
  private take() {
    const g = this.g, L = g.life, W = g.night.wardrobe, B = this.bill(); if (B.sum > g.wallet.balance) return; for (const id of Object.values(this.wear)) { const q = garment(id); if (q && !L.owned.has(q.id) && g.wallet.spend(q.price)) L.owned.add(q.id); }
    L.wear = { ...this.wear }; if (this.coat < 0) W.wear(-1); else W.buy(this.coat); if (B.sum) L.feed(0, 0, 0.12); L.store(); g.snd?.found(); this.close();
  }
  shut() { const g = this.g; g.outfit.trial = null; g.night.wardrobe.restore(); g.player.yaw = this.yaw0; }
}
const PI = Math.PI;
