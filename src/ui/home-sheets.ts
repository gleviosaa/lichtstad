import * as THREE from 'three';
import type { Game } from '../game/game';
import { PIECES, pieceOf } from '../game/furniture';
import type { Placed } from '../game/life';
import { gallery } from './gallery';
import { Sheet, btn, card, el, keyed } from './sheet';
import { lang, tx } from './text';

const L = (n: [string, string]) => n[lang === 'tr' ? 0 : 1];
type Tab = 'here' | 'boxes' | 'finds' | 'photos';

/** Arranging a home: the room from above, and what can be put into it. */
export class ArrangeSheet extends Sheet {
  private tab: Tab = 'boxes'; private corner = 0; private i = -1; /** last place where the piece fitted */ private good: Placed | null = null; private isNew = false; private drag = false; private off = new THREE.Vector2(); private ray = new THREE.Raycaster(); private ac = new AbortController();
  constructor(g: Game) { super(g, 'low', tx('Evi düzenle', 'Arrange the home')); }
  private get H() { return this.g.homes; } private get h() { return this.H.cur!; } private get L() { return this.g.life.homes[this.h.def.id]!; }
  open() {
    this.corner = this.h.def.id === 'bergen' ? 0 : 1; this.tab = this.g.life.boxes.length ? 'boxes' : 'here'; this.view(); this.draw(); const c = this.g.canvas, o = { signal: this.ac.signal };
    c.addEventListener('pointerdown', (e) => { if (!this.aim(e)) return; const j = this.hit(); if (j >= 0) { if (j !== this.i) { if (!this.settle()) return; this.pick(j); } const p = this.point(); this.drag = true; c.setPointerCapture(e.pointerId); if (p) { const q = this.L[this.i]; this.off.set(q.x - p.x, q.z - p.z); } } else if (this.i >= 0) { const p = this.point(); if (p) { this.off.set(0, 0); this.drag = true; c.setPointerCapture(e.pointerId); this.to(p); } } }, o);
    c.addEventListener('pointermove', (e) => { if (!this.drag || this.i < 0 || !this.aim(e)) return; const p = this.point(); if (p) this.to(p); }, o); for (const t of ['pointerup', 'pointercancel']) c.addEventListener(t, () => { this.drag = false; }, o);
    c.addEventListener('wheel', (e) => { e.preventDefault(); if (this.i >= 0) this.turn(e.deltaY > 0 ? 1 : -1); }, { ...o, passive: false });
  }
  shut() { this.settle(true); this.ac.abort(); this.H.mark = null; this.H.refresh(this.h); this.g.life.store(); const P = this.g.player, d = this.h.def; if (this.g.ph.overlaps(P.pos.clone().add(new THREE.Vector3(0, 0.35, 0)), 0.3, 1.4)) P.teleport(this.h.k.w(d.ex, 0.05, d.D - 1.0), Math.PI); }
  private view() { const h = this.h, d = h.def, sx = this.corner % 2 ? -1 : 1, sz = this.corner < 2 ? 1 : -1; this.g.rig.view = { cam: h.k.w(sx * (d.W - 0.25), d.H - 0.22, sz * (d.D - 0.25)), look: h.k.w(-sx * d.W * 0.12, -1.5, -sz * d.D * 0.05), fov: innerWidth < innerHeight ? 88 : 78, wide: true }; }
  private aim(e: { clientX: number; clientY: number }) { this.ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), this.g.cam); this.ray.layers.enableAll(); return true; }
  private hit() { for (const r of this.ray.intersectObjects(this.h.hold.children, true)) { let o: THREE.Object3D | null = r.object; while (o && o.userData.i === undefined) o = o.parent; if (o) return o.userData.i as number; } return -1; }
  /** where the pointer meets the floor, a table height, or a wall */
  private point() {
    const m = new THREE.Matrix4().copy(this.h.hold.matrixWorld).invert(), o = this.ray.ray.origin.clone().applyMatrix4(m), d = this.ray.ray.direction.clone().transformDirection(m), D = this.h.def, q = this.L[this.i], s = this.H.shape(q.p);
    if (s.spot === 'wall') { let t = 1e9; for (const [a, b] of [[(D.W - o.x) / d.x, 0], [(-D.W - o.x) / d.x, 0], [(D.D - o.z) / d.z, 0], [(-D.D - o.z) / d.z, 0]]) if (a > b + 0.02 && a < t) t = a; const p = o.addScaledVector(d, t); if (p.y > 0.4 && p.y < D.H) q.y = Math.round(p.y * 20) / 20; return p; }
    if (d.y > -0.02) return null; return o.addScaledVector(d, (Math.max(0, q.y) - o.y) / d.y);
  }
  private to(p: THREE.Vector3) { this.H.move(this.h, this.i, p.x + (this.H.shape(this.L[this.i].p).spot === 'wall' ? 0 : this.off.x), p.z + (this.H.shape(this.L[this.i].p).spot === 'wall' ? 0 : this.off.y)); this.test(); }
  private test() { const ok = this.H.fits(this.h, this.i, this.L), was = this.H.mark?.ok; this.H.mark = { i: this.i, ok }; if (ok) { this.good = { ...this.L[this.i] }; this.isNew = false; } if (ok !== was) this.buttons(); }
  private pick(i: number) { this.i = i; this.good = null; this.isNew = false; if (i < 0) this.H.mark = null; else this.test(); this.draw(); }
  /** lets go of the piece; one that does not fit goes back to where it did, or into its box */
  private settle(quiet = false) {
    if (this.i < 0) return true; const q = this.L[this.i]; if (q && !this.H.fits(this.h, this.i, this.L)) { if (this.good && !this.isNew) { this.H.move(this.h, this.i, this.good.x, this.good.z, this.good.r); q.y = this.good.y; } else { const p = this.H.take(this.h, this.i); if (p) this.H.pack(p.p); } if (!quiet) this.g.quest.on.toast?.(tx('Orası dolu, eşya eski yerine döndü.', 'That spot is taken; the piece went back.')); }
    this.i = -1; this.H.mark = null; this.g.life.store(); return true;
  }
  private turn(k: number) { if (this.i < 0) return; const q = this.L[this.i]; if (this.H.shape(q.p).spot === 'wall') return; this.H.move(this.h, this.i, q.x, q.z, Math.round(q.r / (Math.PI / 12) + k) * (Math.PI / 12)); this.test(); }
  private place(p: string) { this.settle(true); if (pieceOf(p)) this.g.life.boxes.splice(this.g.life.boxes.indexOf(p), 1); const i = this.H.add(this.h, p); if (i < 0) return; this.i = i; this.good = null; this.isNew = true; this.test(); this.g.snd?.click(); this.draw(); }
  private away() { if (this.i < 0) return; const p = this.H.take(this.h, this.i); if (p) this.H.pack(p.p); this.i = -1; this.H.mark = null; this.draw(); }
  private sell() { if (this.i < 0) return; const p = this.H.take(this.h, this.i); if (p) this.sold(p.p); this.i = -1; this.H.mark = null; this.draw(); }
  private sold(p: string) { const n = this.H.resale(p); this.g.wallet.earn(n); this.g.snd?.click(); this.g.quest.on.toast?.(this.H.label(p) + ' · +€' + n); this.g.life.store(); }
  private buttons() {
    if (this.i >= 0) { const q = this.L[this.i], n = this.H.resale(q.p), wall = this.H.shape(q.p).spot === 'wall'; const done = keyed('↵', tx('Yerleştir', 'Place it'), () => { this.settle(); this.draw(); }, 'bt go'); done.disabled = !this.H.mark?.ok; this.foot.replaceChildren(done, ...(wall ? [] : [keyed('Q', tx('Sola döndür', 'Turn left'), () => this.turn(-1)), keyed('R', tx('Sağa döndür', 'Turn right'), () => this.turn(1))]), keyed('X', tx('Kaldır', 'Put away'), () => this.away()), ...(n ? [btn(tx('Geri sat', 'Sell back') + ' · €' + n, () => this.sell())] : []), keyed('C', tx('Bakış', 'View'), () => this.spin())); const s = el('small', '', this.H.label(q.p) + (this.H.mark?.ok ? '' : ' · ' + tx('buraya sığmıyor', 'does not fit here'))); s.style.cssText = 'align-self:center;color:' + (this.H.mark?.ok ? '#cfc7b8' : '#ff9c84'); this.foot.append(s); }
    else { const s = el('small', '', tx('Bir eşyaya tıkla ve sürükle.', 'Click a piece and drag it.')); s.style.cssText = 'align-self:center;color:#cfc7b8'; this.foot.replaceChildren(keyed('C', tx('Başka köşeden bak', 'View from another corner'), () => this.spin()), s); }
  }
  private spin() { this.corner = (this.corner + 1) % 4; this.view(); }
  private draw() {
    this.purse(); const T = this.H.treasures(), B = this.g.life.boxes, n = new Map<string, number>(); for (const b of B) n.set(b, (n.get(b) ?? 0) + 1);
    const fi = T.filter((t) => t.startsWith('item:')), ph = T.filter((t) => t.startsWith('photo:')); this.tabs([['boxes', tx('Koliler', 'Boxes') + ' ' + B.length], ['here', tx('Evdekiler', 'In the home') + ' ' + this.L.length], ['finds', tx('Buluntular', 'Finds') + ' ' + fi.length], ['photos', tx('Fotoğraflar', 'Photos') + ' ' + ph.length]], this.tab, (t) => { this.tab = t as Tab; this.draw(); });
    const ls = el('div', 'ls'); let none = '';
    if (this.tab === 'boxes') { for (const [p, k] of n) ls.append(card(this.H.label(p) + (k > 1 ? ' × ' + k : ''), tx('Kolide · Yerleştir', 'Boxed · Place it'), () => this.place(p))); none = tx('Koli yok. Stadhuisplein yakınındaki mobilya dükkânından eşya alabilirsin.', 'No boxes. The furniture shop near Stadhuisplein sells more.'); }
    else if (this.tab === 'here') this.L.forEach((q, i) => ls.append(card(this.H.label(q.p), this.H.resale(q.p) ? tx('Geri satış', 'Sells for') + ' €' + this.H.resale(q.p) : tx('Sergileniyor', 'On display'), () => { this.settle(true); this.pick(i); }, i === this.i)));
    else if (this.tab === 'finds') { for (const p of fi) ls.append(card(this.H.label(p), tx('Masaya ya da yere koy', 'Put on a table or the floor'), () => this.place(p))); none = tx('Şehirde bulduğun eşyalar burada görünür ve evde sergilenebilir.', 'Things you find in the city appear here and can be shown at home.'); }
    else { for (const p of ph) { const im = el('img'); im.src = gallery.url(p.slice(6)); im.alt = ''; ls.append(card(gallery.list.find((s) => s.id === p.slice(6))?.place || tx('Fotoğraf', 'Photo'), tx('Duvara as', 'Hang on a wall'), () => this.place(p), false, im)); } none = tx('Fotoğraf modunda (P) çektiklerin burada görünür ve duvara asılabilir.', 'Pictures from photo mode (P) appear here and can hang on a wall.'); }
    this.body.replaceChildren(ls.children.length ? ls : el('p', '', none)); this.buttons();
  }
  key(e: KeyboardEvent) { if (e.code === 'KeyC') this.spin(); else if (e.code === 'KeyQ') this.turn(-1); else if (e.code === 'KeyR' || e.code === 'KeyE') this.turn(1); else if (e.code === 'KeyX' || e.code === 'Delete' || e.code === 'Backspace') this.away(); else if (e.code === 'Enter' && this.i >= 0) { e.preventDefault(); this.settle(); this.draw(); } }
}

/** The catalogue of the furniture shop; the camera walks to the piece that is being looked at. */
export class CatalogueSheet extends Sheet {
  private at: string;
  constructor(g: Game, id?: string) { super(g, 'side', tx('Mobilya kataloğu', 'Furniture catalogue')); this.at = id ?? PIECES[0].id; }
  open() { this.draw(); this.look(); }
  private look() { const v = this.g.homes.viewOf(this.at); if (v) this.g.rig.view = v; }
  private draw() {
    this.purse(); const y = this.body.scrollTop, ls = el('div', 'ls'), n = (id: string) => this.g.life.boxes.filter((b) => b === id).length; for (const p of PIECES) ls.append(card(L(p.n), '€' + p.price + (n(p.id) ? ' · ' + n(p.id) + tx(' kolide', ' boxed') : ''), () => { this.at = p.id; this.draw(); this.look(); }, p.id === this.at));
    this.body.replaceChildren(ls); this.body.scrollTop = y; const p = pieceOf(this.at)!, short = p.price - this.g.wallet.balance, b = keyed('↵', short > 0 ? tx('Eksik', 'Short of') + ' €' + short : tx('Satın al', 'Buy') + ' · €' + p.price, () => this.buy(), 'bt go'); b.disabled = short > 0; const s = el('small', '', tx('Koliyle evine gelir. ', 'Delivered to your home in a box. ') + Math.round(p.w * 100) + ' × ' + Math.round(p.d * 100) + ' cm'); s.style.color = '#cfc7b8'; this.foot.replaceChildren(b, s);
  }
  private buy() { const p = pieceOf(this.at)!; if (!this.g.wallet.spend(p.price)) return; this.g.life.boxes.push(p.id); this.g.life.store(); this.g.snd?.found(); this.g.quest.on.toast?.(L(p.n) + tx(' eve gönderildi.', ' is on its way to your home.')); this.draw(); }
  key(e: KeyboardEvent) { if (e.code === 'Enter') { e.preventDefault(); if (!(document.activeElement instanceof HTMLButtonElement)) this.buy(); return; } const d = e.code === 'ArrowDown' || e.code === 'KeyS' ? 1 : e.code === 'ArrowUp' || e.code === 'KeyW' ? -1 : 0; if (d) { const i = PIECES.findIndex((p) => p.id === this.at); this.at = PIECES[(i + d + PIECES.length) % PIECES.length].id; this.draw(); this.look(); this.body.querySelector('.on')?.scrollIntoView({ block: 'nearest' }); } }
}
