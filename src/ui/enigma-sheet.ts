import type { PuzzleProgress } from '../game/enigma/progress';
import type { Enigma } from '../game/enigma/list';
import { H, L, W, type Board } from '../game/enigma/board';
import { ENIGMAS } from '../game/enigma/list';
import { btn, el, keyed, Sheet } from './sheet';
import { touchMode } from '../core/touch-mode';
import { dayNumber, Flight } from '../game/enigma/flight';
import { mothName, portrait } from '../game/enigma/wings';
import { tx } from './text';

export const ENIGMA_CSS = `
@media(max-width:440px){#ui .sh.phone{right:3vw}#ui .sh.phone nav button{padding:7px 8px;font-size:13px}}
.sh .specimens{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
.sh .specimens canvas{width:100%;max-width:138px;align-self:center}
.sh .specimens canvas.unknown{filter:brightness(.2) saturate(.35)}
.sh .specimens b{overflow-wrap:anywhere}
.sh .forms{display:flex;gap:6px;margin:16px 0 8px}
#ui .sh .forms .bt{flex:1;padding:8px 4px;font-size:14px}
#ui .sh .cd.moonStop{background:linear-gradient(112deg,#413455,#21364a);border-left:3px solid #d6adff}
#ui .sh .moonStop small{color:#ffdc9c}
#ui .sh.desk{left:50%;top:50%;transform:translate(-50%,-50%);width:min(1040px,97vw,calc((100vh - 310px)*1.613 + 30px));max-height:98vh}
.sh.desk .bd{overflow:visible;padding:0 14px 6px}.sh.desk .tl{font-size:14.5px;margin:0 0 4px;color:#cfc7b8}.sh.desk .hw{margin:0 0 9px;color:#f4efe4}
.sh.desk .cv{position:relative;border-radius:12px;overflow:hidden;line-height:0}.sh.desk canvas{width:100%;aspect-ratio:1000/620;touch-action:none;cursor:pointer;display:block}
.sh.desk .nt{min-height:22px;margin:7px 2px 0;font-size:14.5px;color:#ffd08a;font-variant-numeric:tabular-nums}
.sh.desk .ac{padding:6px 14px 12px;border:0}
.sh.desk .fin{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:8px;line-height:1.35;background:#0a1016c9;text-align:center;animation:fin .5s}.sh.desk .fin b{font-size:30px;font-weight:600}.sh.desk .fin span{font-size:17px;color:#ffd08a}@keyframes fin{from{opacity:0}}
@media(max-height:520px){#ui .sh.desk{width:97vw;height:97vh;max-height:none}.sh.desk>header{padding:6px 12px 2px}.sh.desk>header b{font-size:16px}.sh.desk .bd{display:grid;grid-template-columns:auto minmax(150px,1fr);grid-template-rows:auto auto auto 1fr;gap:0 12px;overflow:hidden;padding:0 12px 4px}.sh.desk .cv{grid-column:1;grid-row:1/5;height:calc(97vh - 92px);aspect-ratio:1000/620;max-width:66vw}.sh.desk .cv canvas{height:100%;width:100%}.sh.desk .tl,.sh.desk .hw,.sh.desk .nt{grid-column:2;font-size:13px;line-height:1.32;margin-top:0}.sh.desk .ac{padding:2px 12px 6px}#ui .sh.desk .bt{padding:5px 12px;min-height:36px;font-size:14px}}
#ui .sh.desk .fin canvas{width:clamp(52px,18%,152px);height:auto;aspect-ratio:auto;cursor:default}
.sh.desk .fin{line-height:1.15;gap:5px}
.sh.desk .fin b{font-size:clamp(17px,3vw,26px)}
.sh.desk .fin span{font-size:clamp(12px,2vw,16px)}
#ui .sh.desk nav{padding-bottom:4px}
@media(max-height:520px){.sh.desk:has(nav:not([hidden])) .cv{height:calc(97vh - 134px)}.sh.desk .bd{overflow:auto}.sh.desk .tl{display:none}}
@media(max-width:600px) and (min-height:521px){#ui .sh.desk{width:97vw}.sh.desk .bd{overflow:auto}#ui .sh.desk .bt{padding:7px 10px;font-size:14px}.sh.desk .tl,.sh.desk .hw,.sh.desk .nt{font-size:13px}}
`;
/** The window in which a puzzle from a cabinet is played: mouse, finger or keyboard. */
interface PuzzleHost {
  wallet: { balance: number };
  enigmas: PuzzleProgress;
  snd?: { ping(key: string): void; found(): void };
  mapMode?: boolean;
}
export class EnigmaSheet<T extends PuzzleHost> extends Sheet<T> {
  private b: Board; private cv = el('canvas'); private c: CanvasRenderingContext2D; private nt = el('p', 'nt'); private hw = el('p', 'hw'); private box = el('div', 'cv'); private t = 0; private dirty = true; private at: [number, number] = [W / 2, H / 2]; private byKey = false; private hold = false; private over = -1; private last = ''; private undoB!: HTMLButtonElement;
  private day=dayNumber();
  private pointer:number|null=null;
  private timer?:number;
  private savePage=()=>this.saveProgress();
  constructor(g:T,private e:Enigma){
    super(g,'desk',L(e.name));
    this.c=this.cv.getContext('2d')!;
    this.b=e.make();
  }
  private setup(moon:boolean){
    const e=this.e,E=this.g.enigmas,i=ENIGMAS.indexOf(e);
    this.day=dayNumber(); E.album.refresh(this.day);
    const slot=E.album.slots.indexOf(i);
    moon=moon&&slot>=0;
    this.over=-1;this.dirty=true;this.hold=this.byKey=false;this.pointer=null;
    this.at=[W/2,H/2];this.nt.textContent=this.last='';
    this.purse();this.title(L(e.name)+' · '+e.place);
    let how=L(e.how),tale=L(e.tale);
    if(moon){
      const f=new Flight(this.day,i,slot);
      this.b=f;
      const path=E.album.routes[e.id]?.path;
      if(path)f.resume(path);
      const n=f.layout.gates.length;
      tale=tx('Gece kelebeğini şehrin ışıklarıyla eve götür.','Guide a moth home through the lights of Eindhoven.');
      how=tx(`1’den başla. Her lambayı bir kez yak, numaraları sırayla geç. ${n}’de bitir.`,`Start at 1. Light every lamp once, passing the numbers in order. Finish at ${n}.`);
    }else{
      const s=E.at[e.id];
      if(s)try{this.b.s={...this.b.s,...structuredClone(s)};}catch{this.b.reset();}
    }
    this.tabs(slot<0?[]:[['base',tx('Dolap','Cabinet')],['moon','☾ '+tx('Gece uçuşu','Night flight')+(E.album.completed(e.id)?' ✓':'')]],moon?'moon':'base',id=>{
      if((id==='moon')===moon)return;
      this.saveProgress();window.clearTimeout(this.timer);
      this.b=e.make();this.setup(id==='moon');
    });
    this.cv.setAttribute('role','img');this.cv.setAttribute('aria-label',how);this.nt.setAttribute('aria-live','polite');
    this.hw.textContent=how;this.box.replaceChildren(this.cv);
    this.body.replaceChildren(el('p','tl',tale),this.hw,this.box,this.nt);
    this.undoB=keyed('Z',tx('Geri al','Undo'),()=>{this.b.undo();this.dirty=true;});
    const hint=btn(tx('İpucu','Hint'),()=>{
      if(this.b instanceof Flight){this.b.hint();this.dirty=true;return;}
      const show=this.hw.textContent===how;
      this.hw.textContent=show?L(e.tip):how;
      hint.textContent=show?tx('Kurallar','Rules'):tx('İpucu','Hint');
    });
    this.foot.replaceChildren(this.undoB,btn(tx('Baştan','Reset'),()=>{this.b.reset();this.dirty=true;}),hint);
  }
  open(night?: boolean){
    const E=this.g.enigmas;
    E.album.refresh();
    this.setup(night ?? (E.done.has(this.e.id)&&!E.album.completed(this.e.id)));
    window.addEventListener('pagehide',this.savePage);
    const at = (v: PointerEvent): [number, number] => { const r = this.cv.getBoundingClientRect(); return [((v.clientX - r.left) / r.width) * W, ((v.clientY - r.top) / r.height) * H]; };
    this.cv.onpointerdown = (v) => { if (this.over >= 0 || this.pointer!==null) return; this.pointer=v.pointerId; v.preventDefault(); this.byKey = false; this.cv.setPointerCapture(v.pointerId); this.hold = v.button !== 2; this.at = at(v); this.b.down(...this.at, v.button === 2); this.dirty = true; };
    this.cv.onpointermove = (v) => { if (this.over >= 0 || (this.pointer!==null && v.pointerId!==this.pointer)) return; this.at = at(v); this.b.move(...this.at, this.hold); if (this.hold) this.dirty = true; };
    this.cv.onpointerup = this.cv.onpointercancel = (v) => { if (v.pointerId!==this.pointer) return; this.pointer=null; this.at = at(v); if (this.over < 0 && this.hold && v.type==='pointerup') this.b.up(...this.at); this.hold = false; this.dirty = true; };
    this.cv.oncontextmenu = (v) => v.preventDefault();
  }
  /** what was done so far waits in the cabinet */
  private saveProgress(){
    if(this.over>=0)return;
    if(this.b.won){this.over=0;this.win();return;}
    const E=this.g.enigmas,id=this.e.id;
    if(this.b instanceof Flight){
      if(this.day!==dayNumber())return;
      if(this.b.changed)E.album.routes[id]={day:this.day,path:this.b.s.path.slice()};
      else delete E.album.routes[id];
    }else if(this.b.changed)E.at[id]=structuredClone(this.b.s);
    else delete E.at[id];
    E.on.store?.();
  }
  shut(){
    window.removeEventListener('pagehide',this.savePage);
    this.saveProgress();window.clearTimeout(this.timer);
  }
  key(v: KeyboardEvent) {
    if (this.over >= 0 && v.target instanceof HTMLButtonElement) return;
    if (this.over >= 0) { if (v.code === 'Enter' || v.code === 'Space') { v.preventDefault(); this.close(); } return; }
    if (v.target instanceof HTMLButtonElement && (v.code === 'Enter' || v.code === 'Space')) return; if (v.code === 'Tab') return;
    if (this.b.key(v.code)) { v.preventDefault(); this.dirty = true; return; } if (v.code === 'KeyZ' || v.code === 'Backspace') { v.preventDefault(); this.b.undo(); this.dirty = true; return; }
    const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[v.code];
    if (d) { v.preventDefault(); this.byKey = true; this.hop(...d); this.b.move(...this.at, this.hold); this.dirty = true; }
    else if (v.code === 'Space' || v.code === 'Enter') { v.preventDefault(); this.byKey = true; if (v.repeat) return; if (this.hold) { this.hold = false; this.b.up(...this.at); } else { this.hold = true; this.b.down(...this.at); if (v.code === 'Enter') { this.hold = false; this.b.up(...this.at); } } this.dirty = true; }
  }
  /** the pointer goes to the next thing in that direction */
  private hop(x: number, y: number) { let b: [number, number] | null = null, bd = 1e9; for (const s of this.b.stops()) { const dx = s[0] - this.at[0], dy = s[1] - this.at[1], f = dx * x + dy * y, q = Math.abs(dx * y) + Math.abs(dy * x); if (f < 6) continue; const d = f + q * 2.4; if (d < bd) { bd = d; b = s; } } if (b) this.at = [b[0], b[1]]; else if (this.hold) this.at = [Math.min(W, Math.max(0, this.at[0] + x * 60)), Math.min(H, Math.max(0, this.at[1] + y * 60))]; }
  update(dt: number) {
    const b = this.b; if(b.busy)this.dirty=true; this.t += dt; if (this.over < 0) b.step(Math.min(dt, 0.1)); for (const p of b.pings.splice(0)) this.g.snd?.ping(p); const r = this.cv.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1), w = Math.max(1, Math.round(r.width * k)); if (this.cv.width !== w) { this.cv.width = w; this.cv.height = Math.round((w * H) / W); this.dirty = true; }
    // things that flicker need no more than thirty pictures a second
    if (this.dirty || b.busy || (this.over < 0 && this.t - this.drawn > 0.034 && b.draw.length > 1)) { this.drawn = this.t; this.dirty = false; const c = this.c, s = this.cv.width / W; c.setTransform(s, 0, 0, s, 0, 0); b.draw(c, this.t); if (this.byKey) { c.beginPath(); c.arc(...this.at, 24, 0, 7); c.lineWidth = 7; c.strokeStyle = '#0b1218'; c.stroke(); c.lineWidth = 3.5; c.strokeStyle = this.hold ? '#ffd46b' : '#fff'; c.stroke(); } }
    const n = this.over>=0 ? this.last : b.note() || (touchMode ? '' : tx('Fare ya da ok tuşları, boşluk ve Enter', 'Mouse, or arrow keys with space and Enter')); if (n !== this.last) this.nt.textContent = this.last = n; this.undoB.disabled = !b.canUndo || this.over >= 0;
    if (this.over < 0 && b.won) { this.over = 0; this.win(); }
  }
  private drawn = 0;
  private win() {
    const E=this.g.enigmas,e=this.e,i=ENIGMAS.indexOf(e),moon=this.b instanceof Flight;
    const first=moon?E.moon(e,this.day):E.finish(e);
    this.g.snd?.found();this.purse();
    const f=el('div','fin'),title=(moon?'☾ ':'')+mothName(i);
    const count=moon?E.album.stamps[e.id].count:0;
    const reward=moon?' · '+'✦'.repeat(Math.min(3,count)):first?' · €'+E.pay(e):'';
    this.nt.textContent=this.last=moon?tx(`Bu kelebekle uçuş sayısı · ${count}`,`Flights with this moth · ${count}`):tx(`Dolaplar · ${E.done.size} / ${ENIGMAS.length}`,`Cabinets · ${E.done.size} / ${ENIGMAS.length}`);
    f.append(portrait(i,moon,count),el('b','',title+reward),
      el('span','',first&&this.g.mapMode?tx('Koleksiyona eklendi','Added to Moths'):first?tx('Koleksiyona eklendi · Telefon › Bulmacalar › Kelebekler','Collected · Phone › Puzzles › Moths'):tx('Çözüldü','Solved')));
    const go=btn(tx('Şehre dön','Back to the city'),()=>this.close(),'bt go');
    f.append(go);
    this.timer=window.setTimeout(()=>{this.box.append(f);go.focus({preventScroll:true});},450);
    this.foot.replaceChildren();
  }
}
