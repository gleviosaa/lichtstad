import * as THREE from 'three';
import type { Game } from '../game/game';
import { QUALITY } from '../render/quality';
import { settingsPanel, type Control, type Group } from './settings';
import { lang, placeText, tx } from './text';
import { PLACES } from '../game/places';
import { gallery } from './gallery';
import { LOOK, SAVE } from '../render/trace';

export const PHOTO_CSS = `
.ph{position:absolute;inset:0;pointer-events:none}.ph.off{display:none}.ph .pn{position:absolute;right:18px;top:18px;width:372px;max-height:calc(100% - 36px);overflow:auto;box-sizing:border-box;padding:16px 20px 18px;border-radius:12px;background:rgba(14,17,21,.80);pointer-events:auto}.ph .sx{display:block}.ph .sx .ln{grid-template-columns:104px minmax(110px,1fr) 52px}.ph .sx .ln.w{grid-template-columns:104px minmax(0,1fr)}.ph .hd{display:flex;gap:10px;margin:0 0 12px}.ph .fr{position:absolute;outline:200vmax solid rgba(8,10,12,.72);box-sizing:border-box}.ph .fr.g{background:linear-gradient(#fff5,#fff5) 33.33% 0/1px 100% no-repeat,linear-gradient(#fff5,#fff5) 66.66% 0/1px 100% no-repeat,linear-gradient(#fff5,#fff5) 0 33.33%/100% 1px no-repeat,linear-gradient(#fff5,#fff5) 0 66.66%/100% 1px no-repeat}.ph .hp{position:absolute;left:20px;bottom:18px;font-size:14px;color:#f4efe4;text-shadow:0 1px 3px #000}.ph .fl{position:absolute;inset:0;background:#fff;opacity:0;transition:opacity .45s}.ph .ok{position:absolute;left:50%;bottom:58px;transform:translateX(-50%);padding:9px 20px;border-radius:99px;background:rgba(14,17,21,.82);font-weight:600;opacity:0;transition:opacity .3s}
@media(max-width:760px){.ph .pn{width:auto;left:12px;right:12px;top:auto;bottom:12px;max-height:44%}.ph .hp{display:none}}
`;
const FORMATS: Record<string, number> = { full: 0, wide: 2.39, square: 1, tall: 0.8, phone: 9 / 16 };
/** saves the picture; inside a claude.ai artifact a plain download link is blocked, so the page asks the host */
async function keep(a: HTMLAnchorElement, blob: Blob): Promise<boolean> {
  const c = (window as any).claude; if (!c?.use) { a.click(); return true; }
  const d = await Promise.race([c.use('downloads'), new Promise((r) => setTimeout(() => r(null), 4000))]); if (!d) return false;
  try { await d.save({ filename: a.download, data: blob }); return true; } catch { return false; }
}
/** Everything stands still and the camera comes loose. What the panel changes lasts until the player goes back to the game. */
export class Photo {
  on = false; private el = document.createElement('div'); private pos = new THREE.Vector3(); private yaw = 0; private pitch = 0; private fov = 50; private vel = new THREE.Vector3(); private s = { roll: 0, blur: 0, dist: 5, rays: false, auto: true, ev: 0, sat: 1, hero: true, grid: true, format: 'full', bloom: 1 }; private hours = 12; private kept: { hours: number; fov: number; k: number; d: number } | null = null; private busy = false; private n = 1; private vis: [THREE.Object3D, boolean][] = [];
  constructor(private g: Game, host: HTMLElement, private done: () => void) { this.el.className = 'ph off'; host.append(this.el); }
  open() {
    const g = this.g, e = new THREE.Euler().setFromQuaternion(g.cam.quaternion, 'YXZ'); this.on = true; g.still = true; this.pos.copy(g.cam.position); this.yaw = e.y; this.pitch = e.x; this.fov = g.cam.fov; this.hours = g.atmo.hours; this.kept = { hours: g.atmo.hours, fov: g.cam.fov, k: g.rig.focus.k, d: g.rig.focus.d }; this.vel.set(0, 0, 0); this.s = { ...this.s, roll: 0, blur: 0, rays: false, dist: this.pos.distanceTo(g.hpos), auto: true, ev: 0, sat: 1, hero: true, bloom: QUALITY.bloom };
    this.vis = [g.hero.root, g.hero.scarf.mesh, g.bike.group].map((o) => [o, o.visible]); this.build(); this.el.classList.remove('off'); g.input.unlock(); g.input.enabled = true;
  }
  close() {
    if (this.busy || !this.kept) return; const g = this.g, k = this.kept; this.on = false; this.rays(false); g.still = false; this.kept = null; this.el.classList.add('off'); this.hero(true); g.cam.fov = k.fov; g.cam.up.set(0, 1, 0); g.cam.updateProjectionMatrix(); g.rig.focus.k = k.k; g.rig.focus.d = k.d; g.pipe.lens = false; g.pipe.configure(QUALITY); g.pipe.grade.value.y = 1; this.time(k.hours); g.rig.snap(); this.done();
  }
  private hero(v: boolean) { for (const [o, was] of this.vis) o.visible = v && was; this.g.pipe.shadows.force = 4; }
  private time(h: number) { this.g.atmo.hours = ((h % 24) + 24) % 24; this.g.atmo.invalidate(); this.g.pipe.shadows.force = 4; }
  private build() {
    const P = this, s = this.s as any, inn = this.g.rooms.inside; const pct = (v: number) => Math.round(v * 100) + '%', clock = (v: number) => `${String(Math.floor(v)).padStart(2, '0')}:${String(Math.floor((v % 1) * 60)).padStart(2, '0')}`;
    const set = (k: string, v: any) => { if (k === 'fov') P.fov = v; else if (k === 'hours') { P.hours = v; P.time(v); } else { s[k] = v; if (k === 'hero') P.hero(v); if (k === 'rays') P.rays(v); if (k === 'auto') P.build(); if (k === 'format' || k === 'grid') P.frame(); } };
    const far: Control = { key: 'dist', label: ['Odak mesafesi', 'Focus distance'], kind: 'range', min: 0.5, max: 40, step: 0.1, show: (v) => v.toFixed(1) + ' m' }, hour: Control = { key: 'hours', label: ['Saat', 'Time of day'], kind: 'range', min: 0, max: 23.75, step: 0.25, show: clock };
    const gr: Group = { title: ['Fotoğraf', 'Photo'], get: (k) => (k === 'fov' ? P.fov : k === 'hours' ? P.hours : s[k]), set, list: [
      { key: 'fov', label: ['Yakınlık', 'Zoom'], kind: 'range', min: 10, max: 95, step: 1, show: (v) => Math.round(12 / Math.tan((v * Math.PI) / 360)) + ' mm' }, { key: 'roll', label: ['Eğim', 'Tilt'], kind: 'range', min: -45, max: 45, step: 1, show: (v) => v + '°' },
      { key: 'blur', label: ['Arka plan bulanıklığı', 'Background blur'], kind: 'range', min: 0, max: 1.6, step: 0.05, show: (v) => pct(v / 1.6) }, { key: 'auto', label: ['Ortaya odakla', 'Focus on the middle'], kind: 'switch' }, ...(s.auto ? [] : [far]), ...(P.canTrace ? [{ key: 'rays', label: ['Işın izleme (yavaş)', 'Ray traced light (slow)'], kind: 'switch' } as Control] : []),
      { key: 'ev', label: ['Pozlama', 'Exposure'], kind: 'range', min: -2, max: 2, step: 0.1, show: (v) => (v > 0 ? '+' : '') + v.toFixed(1) }, { key: 'sat', label: ['Renk', 'Colour'], kind: 'range', min: 0, max: 1.8, step: 0.05, show: pct }, { key: 'bloom', label: ['Parıltı', 'Glow'], kind: 'range', min: 0, max: 3, step: 0.1, show: pct }, ...(inn ? [] : [hour]),
      { key: 'format', label: ['Kadraj', 'Frame'], kind: 'choice', options: [{ value: 'full', label: ['Tam', 'Full'] }, { value: 'wide', label: ['Sinema', 'Cinema'] }, { value: 'square', label: ['Kare', 'Square'] }, { value: 'tall', label: ['Dik', 'Portrait'] }, { value: 'phone', label: ['Telefon', 'Phone'] }] }, { key: 'hero', label: ['Fenerci', 'Lamplighter'], kind: 'switch' }, { key: 'grid', label: ['Izgara', 'Grid'], kind: 'switch' } ] };
    const pn = document.createElement('div'), hd = document.createElement('div'), b = document.createElement('button'), q = document.createElement('button'); pn.className = 'pn'; hd.className = 'hd'; b.className = 'big'; b.textContent = tx('Çek', 'Take picture'); b.onclick = () => this.take(); q.className = 'sec'; q.textContent = tx('Oyuna dön', 'Back to the game'); q.onclick = () => this.close(); hd.append(b, q); pn.append(hd, settingsPanel([gr]));
    const fr = document.createElement('div'); fr.className = 'fr'; const hp = document.createElement('div'); hp.className = 'hp'; hp.innerHTML = tx('Bakmak için sürükle · <b>W A S D</b> uç · <b>E</b>/<b>Q</b> yukarı, aşağı · <b>Shift</b> hızlı · tekerlek yakınlaştırır · <b>Space</b> çek · <b>P</b> oyuna dön', 'Drag to look · <b>W A S D</b> fly · <b>E</b>/<b>Q</b> up, down · <b>Shift</b> faster · wheel zooms · <b>Space</b> takes the picture · <b>P</b> back to the game'); const fl = document.createElement('div'); fl.className = 'fl'; const ok = document.createElement('div'); ok.className = 'ok'; ok.setAttribute('role', 'status'); const top = this.el.querySelector('.pn')?.scrollTop ?? 0; this.el.replaceChildren(fr, hp, ok, pn, fl); pn.scrollTop = top; this.frame();
  }
  /** a computer, out of doors, with the finer effects switched on */
  private get canTrace() { return !this.g.rooms.inside && this.g.pipe.taa && QUALITY.fx > 1 && !matchMedia('(pointer: coarse)').matches; }
  /** light worked out with rays; it gathers for as long as the camera stands still */
  private rays(v: boolean) { const g = this.g, T = g.pipe.tracer; if (v) { if (!T.start(g)) this.s.rays = false; } else if (T.on) T.stop(g); this.tell(); }
  private tell() { const o = this.el.querySelector('.ok') as HTMLElement | null, T = this.g.pipe.tracer; if (!o || this.busy) return; const p = T.on ? Math.min(100, Math.round((T.n / LOOK) * 100)) : 100; if (T.on && p < 100) { o.textContent = tx(`Işınlar toplanıyor: %${p}. Kamera kıpırdarsa baştan başlar.`, `Gathering rays: ${p}%. Starts again when the camera moves.`); o.style.opacity = '1'; this.told = true; } else if (this.told) { this.told = false; o.style.opacity = '0'; } }
  private told = false; private stopTake = false;
  /** the part of the window that ends up in the picture */
  private crop() { const W = innerWidth, H = innerHeight, a = FORMATS[this.s.format] || W / H; const w = Math.min(W, H * a), h = w / a; return { x: (W - w) / 2, y: (H - h) / 2, w, h }; }
  frame() { const f = this.el.querySelector('.fr') as HTMLElement | null; if (!f) return; const c = this.crop(); f.style.cssText = `left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px`; f.classList.toggle('g', this.s.grid); }
  key(c: string) { if (this.busy && (c === 'Escape' || c === 'KeyP')) { this.stopTake = true; return; } if (c === 'KeyP' || c === 'Escape') this.close(); else if (c === 'Space' || c === 'Enter') this.take(); }
  update(dt: number) {
    const g = this.g, inp = g.input, s = this.s, cam = g.cam; const k = this.fov / 55; const l = inp.look(dt); if (!this.busy) { this.yaw -= l.x * k; this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch + -l.y * k)); if (inp.wheel) { this.fov = Math.max(10, Math.min(95, this.fov * (1 + inp.wheel * 0.06))); const i = this.el.querySelector('input'); if (i) { i.value = String(this.fov); i.dispatchEvent(new Event('input')); } }
      const a = inp.axis(), up = (inp.down('KeyE') ? 1 : 0) - (inp.down('KeyQ') ? 1 : 0), sp = (inp.sprint() ? 14 : 3.6) * Math.max(0.35, k); const f = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ')), r = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); const want = f.multiplyScalar(a.y).addScaledVector(r, a.x); want.y += up; want.multiplyScalar(sp); this.vel.lerp(want, 1 - Math.exp(-dt * 8)); this.move(this.vel.clone().multiplyScalar(dt)); }
    cam.position.copy(this.pos); cam.rotation.set(this.pitch, this.yaw, (-s.roll * Math.PI) / 180, 'YXZ'); if (cam.fov !== this.fov) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
    if (s.auto && s.blur > 0) { const d = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion); let D = g.ph.raycast(this.pos, d, 120)?.dist ?? 120; /* the player is no wall, but often the subject */ if (s.hero) { const h = g.hpos.clone().sub(this.pos); h.y += 1; const t = h.dot(d); if (t > 0.3 && t < D && h.addScaledVector(d, -t).length() < 0.9) D = t; } for (const w of [...g.people.walk, ...g.people.npc]) { const x = w.x - this.pos.x, y = w.y + 1.2 - this.pos.y, z = w.z - this.pos.z, t = x * d.x + y * d.y + z * d.z; if (t > 0.3 && t < D && Math.hypot(x - d.x * t, z - d.z * t) < 0.4 && Math.abs(y - d.y * t) < 0.9) D = t; } s.dist += (D - s.dist) * (1 - Math.exp(-dt * 7)); }
    if (g.pipe.tracer.on) { g.pipe.tracer.follow(g); this.tell(); } g.rig.focus.k = s.blur; g.rig.focus.d = Math.max(0.3, s.dist); g.pipe.lens = true; const G = g.pipe.grade.value; G.x = Math.pow(2, QUALITY.exposure + s.ev); G.y = s.sat; G.z = s.bloom;
  }
  /** through no wall, not below the ground, and not further than a stone's throw from the player */
  private move(v: THREE.Vector3) {
    const g = this.g, L = v.length(); if (L > 1e-5) { const h = g.ph.raycast(this.pos, v.clone().divideScalar(L), L + 0.25); if (h) { const n = v.clone().divideScalar(L); v.copy(n).multiplyScalar(Math.max(0, h.dist - 0.25)); this.vel.multiplyScalar(0.3); } this.pos.add(v); }
    const o = this.pos.clone().sub(g.hpos), R = g.rooms.inside ? 14 : 90, d = o.length(); if (d > R) this.pos.copy(g.hpos).addScaledVector(o, R / d); if (!g.rooms.inside) { const y = g.hf.at(this.pos.x, this.pos.z); if (g.hpos.y > y - 3) this.pos.y = Math.max(this.pos.y, y + 0.22); }
  }
  /** what the album writes under a picture */
  private where() { const g = this.g, c = g.rooms.cur; if (c) return placeText(c.place); const n = PLACES.slice().sort((a, b) => Math.hypot(a.x - g.hpos.x, a.z - g.hpos.z) - Math.hypot(b.x - g.hpos.x, b.z - g.hpos.z))[0]; return n && Math.hypot(n.x - g.hpos.x, n.z - g.hpos.z) < 260 ? n.name : 'Eindhoven'; }
  /** the same view once more, larger, gathered over many frames, then cut to the chosen frame */
  async take() {
    if (this.busy || !this.on) return; this.busy = true; const g = this.g, el = g.r.domElement; const say = (t: string) => { const o = this.el.querySelector('.ok') as HTMLElement; if (o) { o.textContent = t; o.style.opacity = t ? '1' : '0'; } }; g.snd?.click(); say(tx('Banyo ediliyor', 'Developing')); await new Promise((r) => setTimeout(r, 60)); const was = { scale: g.pipe.scale, manual: g.manual };
    try {
      g.manual = true; const T = g.pipe.tracer, N = T.on ? SAVE : 40, k = Math.min(3, (T.on ? 2560 : 3840) / Math.max(innerWidth, innerHeight * 1.2)); this.stopTake = false; g.pipe.scale = 1; g.resize(k); for (let i = 0; i < N; i++) { g.frame(0.016); if (T.on) { say(tx(`Işınlar toplanıyor: %${Math.round((i / N) * 100)} · Esc vazgeçer`, `Gathering rays: ${Math.round((i / N) * 100)}% · Esc cancels`)); g.pipe.wait(); await new Promise((r) => setTimeout(r, 0)); if (this.stopTake) throw 'stop'; } else if (i % 5 === 4) await new Promise((r) => setTimeout(r, 0)); }
      g.frame(0.016); const c = this.crop(), q = el.width / innerWidth, cv = document.createElement('canvas'); cv.width = Math.round(c.w * q); cv.height = Math.round(c.h * q); cv.getContext('2d')!.drawImage(el, c.x * q, c.y * q, c.w * q, c.h * q, 0, 0, cv.width, cv.height); const blob = await new Promise<Blob | null>((r) => cv.toBlob(r, 'image/png')); if (!blob) throw new Error('no picture'); this.last = { w: cv.width, h: cv.height, size: blob.size }; g.feats.add('photo'); void gallery.add(cv, this.where()); const tale = g.tales.photo(); g.days.photo();
      const a = document.createElement('a'), d = new Date(), z = (v: number) => String(v).padStart(2, '0'); a.href = URL.createObjectURL(blob); a.download = `lichtstad-${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}-${this.n++}.png`; const kept = this.save ? await keep(a, blob) : true; setTimeout(() => URL.revokeObjectURL(a.href), 20000); g.snd?.found(); const f = this.el.querySelector('.fl') as HTMLElement; f.style.transition = 'none'; f.style.opacity = '.85'; void f.offsetWidth; f.style.transition = ''; f.style.opacity = '0'; if (tale) say(tale); else if (kept) say(tx(`Kaydedildi: ${cv.width} × ${cv.height}, İndirilenler klasöründe`, `Saved: ${cv.width} × ${cv.height}, in your Downloads folder`)); else say(tx('Bu sayfada resim kaydedilemiyor', 'Pictures cannot be saved on this page'));
    } catch (e) { if (e === 'stop') say(tx('Vazgeçildi', 'Cancelled')); else { console.warn('photo', e); say(tx('Fotoğraf kaydedilemedi', 'The picture could not be saved')); } }
    g.pipe.scale = was.scale; g.resize(); g.manual = was.manual; if (!was.manual) g.again(); this.busy = false; setTimeout(() => say(''), 3200);
  }
  /** what the last picture was like; false in tests keeps files out of the Downloads folder */ last: { w: number; h: number; size: number } | null = null; save = true;
}
