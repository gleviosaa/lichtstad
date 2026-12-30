import type { Game } from '../game/game';
import type { Enigma } from '../game/enigma/list';
import { H, L, W, type Board } from '../game/enigma/board';
import { ENIGMAS } from '../game/enigma/list';
import { btn, el, keyed, Sheet } from './sheet';
import { touchMode } from '../core/touch-mode';
import { tx } from './text';

export const ENIGMA_CSS = `
#ui .sh.desk{left:50%;top:50%;transform:translate(-50%,-50%);width:min(1040px,97vw,calc((100vh - 268px)*1.613 + 30px));max-height:98vh}
.sh.desk .bd{overflow:visible;padding:0 14px 6px}.sh.desk .tl{font-size:14.5px;margin:0 0 4px;color:#cfc7b8}.sh.desk .hw{margin:0 0 9px;color:#f4efe4}
.sh.desk .cv{position:relative;border-radius:12px;overflow:hidden;line-height:0}.sh.desk canvas{width:100%;aspect-ratio:1000/620;touch-action:none;cursor:pointer;display:block}
.sh.desk .nt{min-height:22px;margin:7px 2px 0;font-size:14.5px;color:#ffd08a;font-variant-numeric:tabular-nums}
.sh.desk .ac{padding:6px 14px 12px;border:0}
.sh.desk .fin{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:8px;line-height:1.35;background:#0a1016c9;text-align:center;animation:fin .5s}.sh.desk .fin b{font-size:30px;font-weight:600}.sh.desk .fin span{font-size:17px;color:#ffd08a}@keyframes fin{from{opacity:0}}
@media(max-height:520px){#ui .sh.desk{width:97vw;height:97vh;max-height:none}.sh.desk>header{padding:6px 12px 2px}.sh.desk>header b{font-size:16px}.sh.desk .bd{display:grid;grid-template-columns:auto minmax(150px,1fr);grid-template-rows:auto auto auto 1fr;gap:0 12px;overflow:hidden;padding:0 12px 4px}.sh.desk .cv{grid-column:1;grid-row:1/5;height:calc(97vh - 92px);aspect-ratio:1000/620;max-width:66vw}.sh.desk .cv canvas{height:100%;width:100%}.sh.desk .tl,.sh.desk .hw,.sh.desk .nt{grid-column:2;font-size:13px;line-height:1.32;margin-top:0}.sh.desk .ac{padding:2px 12px 6px}#ui .sh.desk .bt{padding:5px 12px;min-height:36px;font-size:14px}}
`;
/** The window in which a puzzle from a cabinet is played: mouse, finger or keyboard. */
export class EnigmaSheet extends Sheet {
  private b: Board; private cv = el('canvas'); private c: CanvasRenderingContext2D; private nt = el('p', 'nt'); private hw = el('p', 'hw'); private box = el('div', 'cv'); private t = 0; private dirty = true; private at: [number, number] = [W / 2, H / 2]; private byKey = false; private hold = false; private over = -1; private last = ''; private undoB!: HTMLButtonElement;
  constructor(g: Game, private e: Enigma) {
    super(g, 'desk', L(e.name)); this.b = e.make(); this.c = this.cv.getContext('2d')!;
    const s = g.enigmas.at[e.id]; if (s) try { this.b.s = { ...this.b.s, ...JSON.parse(JSON.stringify(s)) }; if (this.b.won) this.b.reset(); } catch { this.b.reset(); }
  }
  open() {
    const g = this.g, e = this.e; this.purse(); this.title(L(e.name) + ' · ' + e.place); this.cv.setAttribute('role', 'img'); this.cv.setAttribute('aria-label', L(e.how)); this.nt.setAttribute('aria-live', 'polite'); this.hw.textContent = L(e.how); this.box.append(this.cv); this.body.append(el('p', 'tl', L(e.tale)), this.hw, this.box, this.nt);
    this.undoB = keyed('Z', tx('Geri al', 'Undo'), () => { this.b.undo(); this.dirty = true; }); this.foot.append(this.undoB, btn(tx('Baştan başla', 'Start again'), () => { this.b.reset(); this.dirty = true; }), btn(tx('İpucu', 'Hint'), () => { this.hw.textContent = L(e.tip); })); this.tabs([], '', () => {});
    const at = (v: PointerEvent): [number, number] => { const r = this.cv.getBoundingClientRect(); return [((v.clientX - r.left) / r.width) * W, ((v.clientY - r.top) / r.height) * H]; };
    this.cv.onpointerdown = (v) => { if (this.over >= 0) return; v.preventDefault(); this.byKey = false; this.cv.setPointerCapture(v.pointerId); this.hold = v.button !== 2; this.at = at(v); this.b.down(...this.at, v.button === 2); this.dirty = true; };
    this.cv.onpointermove = (v) => { if (this.over >= 0) return; this.at = at(v); this.b.move(...this.at, this.hold); if (this.hold) this.dirty = true; };
    this.cv.onpointerup = this.cv.onpointercancel = (v) => { if (this.over >= 0) return; this.at = at(v); if (this.hold) this.b.up(...this.at); this.hold = false; this.dirty = true; };
    this.cv.oncontextmenu = (v) => v.preventDefault(); void g;
  }
  /** what was done so far waits in the cabinet */
  shut() { const E = this.g.enigmas; if (this.over < 0 && this.b.canUndo) { E.at[this.e.id] = this.b.s; E.on.store?.(); } }
  key(v: KeyboardEvent) {
    if (this.over >= 0) { if (v.code === 'Enter' || v.code === 'Space') { v.preventDefault(); this.close(); } return; }
    if (v.target instanceof HTMLButtonElement && (v.code === 'Enter' || v.code === 'Space')) return; if (v.code === 'Tab') return;
    if (this.b.key(v.code)) { v.preventDefault(); this.dirty = true; return; } if (v.code === 'KeyZ' || v.code === 'Backspace') { this.b.undo(); this.dirty = true; return; }
    const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[v.code];
    if (d) { v.preventDefault(); this.byKey = true; this.hop(...d); this.b.move(...this.at, this.hold); this.dirty = true; }
    else if (v.code === 'Space' || v.code === 'Enter') { v.preventDefault(); this.byKey = true; if (v.repeat) return; if (this.hold) { this.hold = false; this.b.up(...this.at); } else { this.hold = true; this.b.down(...this.at); if (v.code === 'Enter') { this.hold = false; this.b.up(...this.at); } } this.dirty = true; }
  }
  /** the pointer goes to the next thing in that direction */
  private hop(x: number, y: number) { let b: [number, number] | null = null, bd = 1e9; for (const s of this.b.stops()) { const dx = s[0] - this.at[0], dy = s[1] - this.at[1], f = dx * x + dy * y, q = Math.abs(dx * y) + Math.abs(dy * x); if (f < 6) continue; const d = f + q * 2.4; if (d < bd) { bd = d; b = s; } } if (b) this.at = [b[0], b[1]]; else if (this.hold) this.at = [Math.min(W, Math.max(0, this.at[0] + x * 60)), Math.min(H, Math.max(0, this.at[1] + y * 60))]; }
  update(dt: number) {
    const b = this.b; this.t += dt; if (this.over < 0) b.step(Math.min(dt, 0.1)); for (const p of b.pings.splice(0)) this.g.snd?.ping(p); const r = this.cv.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1), w = Math.max(1, Math.round(r.width * k)); if (this.cv.width !== w) { this.cv.width = w; this.cv.height = Math.round((w * H) / W); this.dirty = true; }
    // things that flicker need no more than thirty pictures a second
    if (this.dirty || b.busy || (this.over < 0 && this.t - this.drawn > 0.034 && b.draw.length > 1)) { this.drawn = this.t; this.dirty = false; const c = this.c, s = this.cv.width / W; c.setTransform(s, 0, 0, s, 0, 0); b.draw(c, this.t); if (this.byKey) { c.beginPath(); c.arc(...this.at, 24, 0, 7); c.lineWidth = 7; c.strokeStyle = '#0b1218'; c.stroke(); c.lineWidth = 3.5; c.strokeStyle = this.hold ? '#ffd46b' : '#fff'; c.stroke(); } }
    const n = b.note() || (touchMode ? '' : tx('Fare ya da ok tuşları, boşluk ve Enter', 'Mouse, or arrow keys with space and Enter')); if (n !== this.last) this.nt.textContent = this.last = n; this.undoB.disabled = !b.canUndo || this.over >= 0;
    if (this.over < 0 && b.won) { this.over = 0; this.win(); }
  }
  private drawn = 0;
  private win() {
    const E = this.g.enigmas, first = E.finish(this.e); this.g.snd?.found(); this.dirty = true; this.purse(); const f = el('div', 'fin'); f.append(el('b', '', tx('Çözüldü', 'Solved')), el('span', '', first ? tx(`${this.e.by} teşekkür ediyor · €${E.pay(this.e)}`, `${this.e.by} says thank you · €${E.pay(this.e)}`) : tx('Bunu daha önce de çözmüştün.', 'You had solved this one before.')), el('span', '', tx(`Dolaplar: ${E.done.size} / ${ENIGMAS.length}`, `Cabinets: ${E.done.size} / ${ENIGMAS.length}`)));
    const go = btn(tx('Şehre dön', 'Back to the city'), () => this.close(), 'bt go'); f.append(go); setTimeout(() => { this.box.append(f); go.focus({ preventScroll: true }); }, 700); this.foot.replaceChildren();
  }
}
