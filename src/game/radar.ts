import * as THREE from 'three';
import type { Game } from './game';
import type { Post } from './poles';
import { G } from '../render/globals';
import { Geo, archMat } from '../world/geo';
import { ID } from '../world/heightfield';
import { CAR } from '../world/roads';
import { sat } from '../core/noise';
import { tx } from '../ui/text';

interface Site { x: number; y: number; z: number; /** direction of the road */ dx: number; dz: number; px: number; pz: number; half: number; limit: number; was: number; off: number }
const OK = new Set<number>([ID.grass, ID.tiles, ID.plaza, ID.concrete, ID.gravel, ID.meadow, ID.shrub, ID.cycletile]);
/** Speed cameras on the main roads: pass one too fast and it takes a picture of the car from behind, number plate and all. */
export class Radar {
  sites: Site[] = []; group = new THREE.Group(); shots = 0; best = 0; private t = 0; private due: { s: Site; k: number; v: number; at: number } | null = null; private card: HTMLElement | null = null; private white: HTMLElement | null = null; private cardT = 0; on: { flash?: () => void } = {};
  constructor(private g: Game) {}
  build() {
    const g = this.g, hf = g.hf; const cand = g.traffic.roads.E.filter((e) => e.k === CAR && !e.br && e.sp > 13 && e.sp < 23 && e.L > 55 && e.wid > 5).sort((a, b) => ((a.i * 7919) % 10007) - ((b.i * 7919) % 10007));
    for (const e of cand) {
      if (this.sites.length >= 46) break; if (this.sites.some((s) => Math.hypot(s.x - e.mx, s.z - e.mz) < 430)) continue; const h = e.D.length >> 1; if (h < 1) continue; const x0 = e.P[h * 2 - 2], z0 = e.P[h * 2 - 1], x1 = e.P[h * 2], z1 = e.P[h * 2 + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 4) continue; const dx = (x1 - x0) / L, dz = (z1 - z0) / L, px = (x0 + x1) / 2, pz = (z0 + z1) / 2;
      /* on the right of the road, clear of the kerb, the cycle path and the walls */ for (let o = e.wid / 2 + 0.9; o < e.wid / 2 + 4.5; o += 0.4) { const x = px - dz * o, z = pz + dx * o; let ok = true; for (const [a, b] of [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]]) if (!OK.has(hf.id(x + a, z + b))) ok = false; if (!ok || Math.abs(hf.at(x, z) - hf.at(px, pz)) > 0.8) continue; this.sites.push({ x, y: hf.at(x, z), z, dx, dz, px, pz, half: e.wid / 2, limit: Math.round(e.sp * 3.6), was: 0, off: 0 }); break; }
    }
    const q = new Geo(); q.use('concrete', 0x9a9a94); q.cyl(0, -0.3, 0, 0.34, 0.34, 0.36, 20); q.use('metal', 0x3a3f43); q.lathe([[0.24, 0.06], [0.24, 2.05], [0.225, 2.09], [0.225, 2.12]], 28); q.use('metal', 0x0b0d10); q.lathe([[0.228, 2.12], [0.228, 2.52]], 28); q.use('metal', 0x3a3f43); q.lathe([[0.24, 2.52], [0.24, 2.58]], 28); q.use('metal', 0x0b0d10); q.lathe([[0.228, 2.58], [0.228, 2.94]], 28); q.use('metal', 0x3a3f43); q.lathe([[0.24, 2.94], [0.24, 3.0], [0.2, 3.05], [0.0005, 3.06]], 28);
    const geo = Geo.mk((q as any).arch), im = new THREE.InstancedMesh(geo, archMat(), this.sites.length), m = new THREE.Matrix4(); this.sites.forEach((s, i) => { m.makeRotationY(Math.atan2(s.dx, s.dz)).setPosition(s.x, s.y, s.z); im.setMatrixAt(i, m); }); im.castShadow = true; im.frustumCulled = false; im.name = 'speed-cameras'; this.group.add(im); g.scene.add(this.group);
  }
  fill(x: number, z: number, r: number, out: Post[]) { for (const s of this.sites) if (Math.abs(s.x - x) < r && Math.abs(s.z - z) < r) out.push({ x: s.x, y: s.y, z: s.z, r: 0.25, h: 3 }); }
  update(dt: number) {
    const g = this.g, D = g.drive; this.t += dt; if (this.cardT > 0 && (this.cardT -= dt) <= 0) this.card?.classList.add('off'); if (this.due) { const q = this.due; if (!D.driving) this.due = null; else if ((D.pos.x - q.s.px) * q.s.dx * q.k + (D.pos.z - q.s.pz) * q.s.dz * q.k > 11 || this.t > q.at + 2) { this.due = null; this.shoot(q.s, q.k, q.v); } }
    if (!D.driving) return; const v = Math.hypot(D.vx, D.vz); for (const s of this.sites) { const x = D.pos.x - s.px, z = D.pos.z - s.pz; if (x * x + z * z > 900) { s.was = 0; continue; } const a = x * s.dx + z * s.dz, l = Math.abs(-x * s.dz + z * s.dx), sg = a < 0 ? -1 : 1; if (s.was && sg !== s.was && l < s.half + 1.5 && this.t > s.off) { const c = v > 0.1 ? (D.vx * s.dx + D.vz * s.dz) / v : 0; if (Math.abs(c) > 0.7 && v * 3.6 >= s.limit + 4) { s.off = this.t + 12; this.due = { s, k: Math.sign(c), v: v * 3.6, at: this.t }; } } s.was = sg; }
  }
  private at = false;
  /** the flash, and one extra picture from the camera's own eye, copied before the next frame is drawn */
  private shoot(s: Site, k: number, v: number) { this.shots++; this.best = Math.max(this.best, v); this.g.feats.add('smile'); this.g.police.offence(); this.on.flash?.(); this.at = true; this.job = { s, k, v }; }
  private job: { s: Site; k: number; v: number } | null = null;
  /** called right before the ordinary picture */
  snap() {
    const q = this.job; if (!q || !this.at) return; this.job = null; this.at = false; const g = this.g, c = g.cam, p = c.position.clone(), r = c.quaternion.clone(), fov = c.fov, D = g.drive, fl = G.uFlash.value; const cv = document.createElement('canvas'); cv.width = 480; cv.height = 300;
    try {
      c.position.set(q.s.x, q.s.y + 2.7, q.s.z); c.lookAt(D.pos.x + q.s.dx * q.k * 0.8, D.pos.y + 0.75, D.pos.z + q.s.dz * q.k * 0.8); const d = c.position.distanceTo(D.pos); c.fov = THREE.MathUtils.radToDeg(2 * Math.atan(2.4 / Math.max(6, d))); c.updateProjectionMatrix(); c.updateMatrixWorld(true); G.uCam.value.copy(c.position); g.pipe.cut(); const hero = g.hero.root.visible; g.pipe.focus.k = 0; G.uFlash.value = 0.75 * G.uNight.value; g.pipe.render(1e-4);
      const el = g.r.domElement, h = el.height, w = Math.min(el.width, h * 1.6), x = cv.getContext('2d')!; x.filter = `grayscale(1) contrast(1.18) brightness(${(1.05 + 0.9 * G.uNight.value).toFixed(2)})`; x.drawImage(el, (el.width - w) / 2, 0, w, h, 0, 26, 480, 274); x.filter = 'none'; const gr = x.createRadialGradient(240, 170, 60, 240, 170, 300); gr.addColorStop(0, 'rgba(255,255,255,.10)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,.45)'); x.fillStyle = gr; x.fillRect(0, 26, 480, 274);
      const z2 = (n: number) => String(Math.floor(n)).padStart(2, '0'), t = new Date(), H = g.atmo.hours; x.fillStyle = '#0c0e10'; x.fillRect(0, 0, 480, 26); x.fillStyle = '#e9ece8'; x.font = '600 14px ui-monospace,Menlo,monospace'; x.textBaseline = 'middle'; x.fillText(`${z2(t.getDate())}-${z2(t.getMonth() + 1)}-${t.getFullYear()} ${z2(H)}:${z2((H % 1) * 60)}`, 10, 14); x.textAlign = 'right'; x.fillText(`${Math.round(q.v)} km/h  [${q.s.limit}]`, 470, 14); void hero;
      this.show(cv, q.v, q.s.limit);
    } catch (e) { console.warn('radar', e); }
    c.position.copy(p); c.quaternion.copy(r); c.fov = fov; c.updateProjectionMatrix(); c.updateMatrixWorld(true); G.uCam.value.copy(p); G.uFlash.value = fl; g.pipe.cut();
  }
  private show(cv: HTMLCanvasElement, v: number, limit: number) {
    const ui = this.g.ui as any, root: HTMLElement | undefined = ui?.root; if (!root) return; if (!this.card) { this.card = document.createElement('div'); this.card.style.cssText = 'position:absolute;left:20px;top:128px;width:300px;padding:8px 8px 10px;background:#f1eee6;color:#1b1f23;border-radius:3px;box-shadow:0 12px 34px rgba(0,0,0,.45);transform:rotate(-1.6deg);transition:opacity .5s,transform .5s;pointer-events:none'; this.white = document.createElement('div'); this.white.style.cssText = 'position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none'; (ui.hud ?? root).append(this.card); root.append(this.white); }
    cv.style.cssText = 'display:block;width:100%'; const cap = document.createElement('div'); cap.style.cssText = 'margin:8px 4px 0;font-size:14px;line-height:1.35'; const over = v - limit; cap.textContent = over > 45 ? tx('Net çıkmamışsın. Bu iyi bir şey değil.', 'You came out blurred. That is not a compliment.') : this.shots > 1 ? tx(`Bu ${this.shots}. portren. Belediye albüm açtı.`, `Portrait number ${this.shots}. The council has started an album.`) : tx('Gülümse! Belediyeden bir portre.', 'Smile! A portrait from the council.'); this.card.replaceChildren(cv, cap); this.card.classList.remove('off'); this.cardT = 6.5;
    const w = this.white!; w.style.transition = 'none'; w.style.opacity = String(0.55 + 0.3 * sat(G.uNight.value)); void w.offsetWidth; w.style.transition = 'opacity .55s ease-out'; w.style.opacity = '0';
  }
}
