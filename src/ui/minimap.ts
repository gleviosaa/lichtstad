import { touchMode } from '../core/touch-mode';
import { tint } from './directory';
import { stores,type Venue } from '../game/venues';
import type { Game } from '../game/game';
import { ID } from '../world/heightfield';
import { HX, HZ, WX, WZ } from '../render/globals';
import { PLACES, type Place } from '../game/places';
import { ICON } from './icons';

const hex = (h: number): [number, number, number] => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const PAL: Record<number, [number, number, number]> = { 0: hex(0x3a4038), [ID.asphalt]: hex(0x767d86), [ID.klinker]: hex(0x8b8278), [ID.cycle]: hex(0xa65442), [ID.cycletile]: hex(0xa65442), [ID.tiles]: hex(0x99958b), [ID.plaza]: hex(0xa39d92), [ID.parking]: hex(0x6b7079), [ID.gravel]: hex(0x8c8468), [ID.dirt]: hex(0x7f7155), [ID.rail]: hex(0x574f4c), [ID.grass]: hex(0x587d4e), [ID.shrub]: hex(0x446a42), [ID.forest]: hex(0x3a5c3b), [ID.meadow]: hex(0x6c8a52), [ID.crop]: hex(0x8d8a52), [ID.yard]: hex(0x5d6f52), [ID.sand]: hex(0xa8976c), [ID.water]: hex(0x3f7ea6), [ID.building]: hex(0xe3d5b8), [ID.concrete]: hex(0x8d8b85), [ID.heath]: hex(0x8a5c74), [ID.reed]: hex(0x7f8a4f), [ID.flower]: hex(0x7a7a4a) };
const paths = new Map<string, Path2D>(); const path = (n: string) => paths.get(n) || (paths.set(n, new Path2D(ICON[n])), paths.get(n)!);
/** round badge with the silhouette of a landmark */
export function badge(c: CanvasRenderingContext2D, x: number, y: number, r: number, p: Place, state: 'new' | 'seen' | 'done', a = 1) {
  c.save(); c.globalAlpha = a; c.translate(x, y); c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = state === 'done' ? '#ffc46b' : '#14181d'; c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = r * 0.5; c.fill(); c.shadowBlur = 0; c.lineWidth = Math.max(1.2, r * 0.13); c.strokeStyle = state === 'new' ? '#e9e4d8' : '#ffc46b'; c.stroke(); const s = (r * 1.24) / 24; c.scale(s, s); c.translate(-12, -12); c.fillStyle = state === 'done' ? '#14181d' : state === 'new' ? '#f4efe4' : '#ffd08a'; c.fill(path(p.icon), 'evenodd'); c.restore();
}
export function arrow(c: CanvasRenderingContext2D, x: number, y: number, r: number, yaw: number) { c.save(); c.translate(x, y); c.rotate(-yaw); c.beginPath(); c.moveTo(0, -r); c.lineTo(r * 0.72, r * 0.8); c.lineTo(0, r * 0.38); c.lineTo(-r * 0.72, r * 0.8); c.closePath(); c.fillStyle = '#fff'; c.strokeStyle = '#14181d'; c.lineWidth = r * 0.26; c.lineJoin = 'round'; c.stroke(); c.fill(); c.restore(); }

/** the flag of a destination of your own */
export function flag(c: CanvasRenderingContext2D, x: number, y: number) { c.save(); c.translate(x, y); c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = '#14181d'; c.fillStyle = '#ff7a4a'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -20); c.lineTo(14, -15); c.lineTo(1.5, -10); c.lineTo(1.5, 0); c.closePath(); c.stroke(); c.fill(); c.restore(); }
/** from the city to the paper */ type At = (x: number, z: number) => [number, number];
/** the last lights of a hunt */
function lights(c: CanvasRenderingContext2D, g: Game, at: At) { for (const p of g.hunt.hints) { c.beginPath(); c.arc(...at(p.x, p.z), 4, 0, 7); c.fillStyle = '#ffd46b'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = '#14181d'; c.stroke(); } }
/** street courses that still wait: a small piece of a jigsaw */
function cabinets(c: CanvasRenderingContext2D, g: Game, at: At, r: number, all: boolean) { for (const q of g.enigmas.list) { const on = g.enigmas.climbed.has(q.e.id), moon=g.enigmas.special(q.e)&&!g.enigmas.album.completed(q.e.id); if (on && !all&&!moon) continue; const [x, y] = at(q.x, q.z); c.beginPath(); c.roundRect(x - r, y - r, r * 2, r * 2, r * 0.3); c.moveTo(x + r * 0.45, y - r); c.arc(x, y - r, r * 0.45, 0, Math.PI, true); if(moon){c.lineWidth=5;c.strokeStyle='#e7e0ff';c.stroke();} c.fillStyle = moon?'#bd8aff':on ? '#4d6a66' : '#5fd0c0'; c.fill(); c.lineWidth = 1.4; c.strokeStyle = '#14181d'; c.stroke(); }  for (const q of g.tales.list) { const on = g.tales.done.has(q.t.id); if (on && !all) continue; const [x, y] = at(q.x, q.z); c.beginPath(); c.rect(x - r * 0.85, y - r * 1.05, r * 1.7, r * 2.1); c.fillStyle = on ? '#7a7058' : '#f3e2b4'; c.fill(); c.lineWidth = 1.4; c.strokeStyle = '#14181d'; c.stroke(); c.beginPath(); for (const k of [-0.4, 0.1, 0.6]) { c.moveTo(x - r * 0.45, y + r * k); c.lineTo(x + r * 0.45, y + r * k); } c.lineWidth = 1; c.stroke(); }  const f = g.season.on; if (f) { const [x, y] = at(f.x, f.z), q = r * 1.5; c.beginPath(); for (const [w, a, b] of [[0.55, -1, -0.35], [0.8, -0.5, 0.2], [1, 0, 0.8]]) { c.moveTo(x, y + a * q); c.lineTo(x + w * q * 0.8, y + b * q); c.lineTo(x - w * q * 0.8, y + b * q); c.closePath(); } c.lineWidth = 2.4; c.strokeStyle = '#14181d'; c.stroke(); c.fillStyle = '#3f9a5c'; c.fill(); c.beginPath(); c.arc(x, y - q, r * 0.36, 0, 7); c.fillStyle = '#ffd36a'; c.fill(); } }
/** where the friends are: a dot with their first letter */
const HUES = ['#7fd0ff', '#ffb0d9', '#b9f08a', '#ffd46b', '#d3b2ff'];
function mates(c: CanvasRenderingContext2D, g: Game, at: At, r: number, rim?: number) {
  g.friends.list.forEach((f, i) => {
    let [x, y] = at(f.at.p[0], f.at.p[2]);
    if (rim) { const m = at(g.hpos.x, g.hpos.z)[0], l = Math.hypot(x - m, y - m); if (l > rim) { x = m + ((x - m) * rim) / l; y = m + ((y - m) * rim) / l; } }
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = HUES[i % HUES.length]; c.fill(); c.lineWidth = 2; c.strokeStyle = '#14181d'; c.stroke();
    c.font = `700 ${Math.round(r * 1.35)}px ui-sans-serif, system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#14181d'; c.fillText([...f.name][0]?.toLocaleUpperCase() ?? '', x, y + 0.5);
    if (!rim) { c.font = '600 13px ui-sans-serif, system-ui'; c.lineWidth = 4; c.strokeStyle = 'rgba(12,15,19,.9)'; c.lineJoin = 'round'; c.strokeText(f.name, x, y - r - 9); c.fillStyle = HUES[i % HUES.length]; c.fillText(f.name, x, y - r - 9); }
  });
}
/** Minimap drawn from the surveyed 1 m ground map, with every landmark on it. It turns with the view: what lies ahead is at the top. */
export class Minimap {
  el = document.createElement('canvas'); private c = this.el.getContext('2d')!; private src = document.createElement('canvas'); private sx = 1e9; private sz = 1e9; zoom = 1; readonly Z = [1.1, 0.62, 0.34]; readonly S = 232; private W = 0; private hover: Place | null = null; onPick: (p: Place) => void = () => {}; private hits: { p: Place; x: number; y: number; r: number }[] = [];
  constructor(private g: Game, private state: (p: Place) => 'new' | 'seen' | 'done') { const d = Math.min(2, devicePixelRatio || 1); this.el.width = this.el.height = this.S * d; this.el.style.width = this.el.style.height = this.S + 'px'; this.el.addEventListener('click', (e) => { const h = this.at(e); if (h) this.onPick(h); }); this.el.addEventListener('mousemove', (e) => { this.hover = this.at(e); this.el.style.cursor = this.hover ? 'pointer' : 'default'; }); this.el.addEventListener('mouseleave', () => (this.hover = null)); }
  private at(e: MouseEvent) { const b = this.el.getBoundingClientRect(); const x = (e.clientX - b.left)*this.S/b.width, y = (e.clientY - b.top)*this.S/b.height; return this.hits.find((h) => Math.hypot(h.x - x, h.y - y) < h.r + 3)?.p || null; }
  private bake(x: number, z: number, W: number) {
    this.sx = x; this.sz = z; this.W = W; const s = this.src; s.width = s.height = W; const c = s.getContext('2d')!; const im = c.createImageData(W, W), d = im.data; const x0 = x - W / 2, z0 = z - W / 2, hf = this.g.hf;
    for (let j = 0, k = 0; j < W; j++) for (let i = 0; i < W; i++, k += 4) { const id = hf.id(x0 + i, z0 + j); let [r, q, b] = PAL[id] || PAL[0]; if (id === ID.building) { const n = hf.id(x0 + i - 1, z0 + j) !== id || hf.id(x0 + i, z0 + j - 1) !== id, m = hf.id(x0 + i + 1, z0 + j) !== id || hf.id(x0 + i, z0 + j + 1) !== id; const f = m ? 0.5 : n ? 1.12 : 1; r *= f; q *= f; b *= f; } else if (hf.id(x0 + i - 2, z0 + j - 2) === ID.building) { r *= 0.7; q *= 0.7; b *= 0.72; } d[k] = r; d[k + 1] = q; d[k + 2] = b; d[k + 3] = 255; } c.putImageData(im, 0, 0);
  }
  private turned = 0; /** the view has turned since the last drawing */ get stale() { const a = this.g.rig.yaw - this.turned; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 0.006; }
  draw() {
    const g = this.g, P = g.hpos, S = this.S, k = this.Z[this.zoom], c = this.c, d = this.el.width / S; const need = Math.ceil(S / k) + 200; if (Math.hypot(P.x - this.sx, P.z - this.sz) > 80 || this.W < need || this.W > need * 1.6) this.bake(Math.round(P.x), Math.round(P.z), need);
    const yaw = (this.turned = g.rig.yaw), cs = Math.cos(yaw), sn = Math.sin(yaw), H = S / 2, at: At = (x, z) => { const u = (x - P.x) * k, v = (z - P.z) * k; return [H + u * cs - v * sn, H + u * sn + v * cs]; };
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, S, S); const R = S / 2 - 7; c.save(); c.beginPath(); c.arc(S / 2, S / 2, R, 0, 7); c.clip(); c.fillStyle = '#2a3130'; c.fillRect(0, 0, S, S); c.save(); c.translate(H, H); c.rotate(yaw); c.translate(-H, -H); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(this.src, S / 2 + (this.sx - this.W / 2 - P.x) * k, S / 2 + (this.sz - this.W / 2 - P.z) * k, this.W * k, this.W * k);
    g.route.draw(c, (x) => S / 2 + (x - P.x) * k, (z) => S / 2 + (z - P.z) * k, 4.5); c.restore(); if (g.route.pin) flag(c, ...at(g.route.pin.x, g.route.pin.z));
    const q = g.quest.active; if (q) for (const l of q.lanterns) { const [x, y] = at(l.p.x, l.p.z); c.beginPath(); c.arc(x, y, 3.4, 0, 7); c.fillStyle = l.lit ? '#ffc46b' : '#14181d'; c.strokeStyle = '#ffc46b'; c.lineWidth = 1.4; c.fill(); c.stroke(); }
    if (g.police.state === 'chase') { let [x, y] = at(g.police.pos.x, g.police.pos.z); x -= H; y -= H; const l = Math.hypot(x, y), m = S / 2 - 16; if (l > m) { x *= m / l; y *= m / l; } const u = (g.clock * 2.6) % 1 < 0.5; c.beginPath(); c.arc(S / 2 + x, S / 2 + y, 6, 0, 7); c.fillStyle = u ? '#3a6bff' : '#ff4a3d'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke(); }
    c.save(); c.translate(H, H); const gr = c.createRadialGradient(0, 0, 4, 0, 0, 62); gr.addColorStop(0, 'rgba(255,255,255,.42)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 62, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); c.closePath(); c.fill(); c.restore(); c.restore();
    c.beginPath(); c.arc(S / 2, S / 2, R + 1, 0, 7); c.lineWidth = 3; c.strokeStyle = 'rgba(16,19,23,.9)'; c.stroke(); c.beginPath(); c.arc(S / 2, S / 2, R + 3, 0, 7); c.lineWidth = 1.2; c.strokeStyle = 'rgba(255,196,107,.75)'; c.stroke();
    // landmarks: in place when in range, otherwise on the rim in their real direction
    this.hits = []; const list = PLACES.map((p) => ({ p, dx: p.x - P.x, dz: p.z - P.z, D: Math.hypot(p.x - P.x, p.z - P.z) })).sort((a, b) => b.D - a.D); const rim = list.filter((l) => l.D * k > R - 12); const far = new Set(rim.slice(0, Math.max(0, rim.length - 7)).map((l) => l.p));
    const used: number[] = []; for (const l of [...list].reverse()) { const out = l.D * k > R - 12; if (!out || far.has(l.p)) continue; const a = Math.atan2(l.dz, l.dx); if (used.some((u) => Math.abs(Math.atan2(Math.sin(u - a), Math.cos(u - a))) < 0.17)) { far.add(l.p); continue; } used.push(a); }
    for (const l of list) { if (far.has(l.p)) continue; const out = l.D * k > R - 12; const f = out ? (R - 1) / l.D : k; const x = H + (l.dx * cs - l.dz * sn) * f, y = H + (l.dx * sn + l.dz * cs) * f; const r = out ? 8 : 12; badge(c, x, y, r, l.p, this.state(l.p), out ? 0.92 : 1); this.hits.push({ p: l.p, x, y, r }); }
    { c.save(); c.beginPath(); c.arc(S / 2, S / 2, R, 0, 7); c.clip(); cabinets(c, g, at, 4.5, false); c.restore(); }
    lights(c, g, at);
    mates(c, g, at, 7.5, R - 4);
    arrow(c, H, H, 8.5, g.player.yaw + Math.PI - yaw); c.font = '600 11px ui-sans-serif, system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffc46b'; c.strokeStyle = '#101317'; c.lineWidth = 3; { const x = H + sn * (H - 17), y = H - cs * (H - 17); c.strokeText('N', x, y); c.fillText('N', x, y); }
    const h = this.hover; if (h) { const D = Math.hypot(h.x - P.x, h.z - P.z); const s = `${h.name}  ${D < 1000 ? Math.round(D) + ' m' : (D / 1000).toFixed(1) + ' km'}`; c.font = '600 12px ui-sans-serif, system-ui'; const w = c.measureText(s).width + 18; c.fillStyle = 'rgba(14,17,21,.92)'; c.beginPath(); c.roundRect(S / 2 - w / 2, S - 48, w, 24, 6); c.fill(); c.fillStyle = '#f4efe4'; c.fillText(s, S / 2, S - 35.5); }
  }
}
/** Full-screen map of the whole 8 x 6 km world. */
export class WorldMap {
  selection?:Venue;filtered:Venue[]=stores;choose?:(v:Venue)=>void;onFlag?:()=>void;
  /** workplaces, drawn while the jobs are listed */ spots:{id:string;x:number;z:number;name:string}[]=[];spot='';chooseSpot?:(id:string)=>void;
  private points:{x:number;z:number;v:Venue}[]=[];
  centerOn(v:Venue){
    this.selection=v;this.k=Math.min(3,Math.max(1.42,this.k));
    this.x=v.x-Math.min(185,innerWidth*.22)/this.k;this.z=v.z;this.draw();
  }
  private job(e:MouseEvent){
    const {w,h}=this.scr();
    return this.spots.map(s=>({s,d:Math.hypot(w/2+(s.x-this.x)*this.k-e.clientX,h/2+(s.z-this.z)*this.k-e.clientY)})).filter(a=>a.d<16).sort((a,b)=>a.d-b.d)[0]?.s;
  }
  focusOn(x:number,z:number,k=3){this.k=Math.max(k,this.k);this.x=x-Math.min(185,innerWidth*.22)/this.k;this.z=z;this.draw();}
  /** set while somebody picks a point: where the taxi should go */ aim:((x:number,z:number,p:Place|null,name?:string)=>void)|null=null;
  private poi(e:MouseEvent){
    return this.points.find(p=>(p.x-e.clientX)**2+(p.z-e.clientY)**2<145)?.v;
  }
  el = document.createElement('canvas'); private c = this.el.getContext('2d')!; private img = new Image(); open = false; private x = 0; private z = 0; private k = 0.25; private drag: { x: number; y: number; m: number } | null = null; private hover: Place | null = null; onPick: (p: Place) => void = () => {};
  constructor(private g: Game, base: string, private state: (p: Place) => 'new' | 'seen' | 'done') {
    this.img.src = base + (touchMode ? 'world/map-mobile.jpg' : 'world/map.jpg'); this.el.className = 'wm'; const pick = (e: MouseEvent) => { const r = this.scr(); return PLACES.map((p) => ({ p, d: Math.hypot(r.w / 2 + (p.x - this.x) * this.k - e.clientX, r.h / 2 + (p.z - this.z) * this.k - e.clientY) })).filter((q) => q.d < 24).sort((a, b) => a.d - b.d)[0]?.p || null; };
    this.el.addEventListener('contextmenu', (e) => { e.preventDefault(); const r = this.scr(), x = (e.clientX - r.w / 2) / this.k + this.x, z = (e.clientY - r.h / 2) / this.k + this.z, R = this.g.route, q = R.pin; R.pin = q && Math.hypot(q.x - x, q.z - z) * this.k < 26 ? null : { x, z }; this.selection=undefined;this.onFlag?.();R.update(9, null); this.draw(); });
    // Track positions in CSS pixels. Pinch around the fingers, not the map centre.
    const pointers=new Map<number,PointerEvent>();
    let moved=false;
    const span=()=>{
      const [a,b]=[...pointers.values()];
      return {x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,
        d:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))};
    };
    this.el.style.touchAction='none';
    this.el.onpointerdown=e=>{
      if(e.button!==0||pointers.size>=2)return;
      this.el.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId,e);moved=pointers.size>1;
      this.drag={x:e.clientX,y:e.clientY,m:0};
    };
    this.el.onpointermove=e=>{
      if(!this.open)return;
      const prev=pointers.get(e.pointerId);
      if(prev&&this.drag){
        if(pointers.size===2){
          const a=span(),r=this.scr();
          pointers.set(e.pointerId,e);
          const b=span(),k=Math.max(.08,Math.min(3,this.k*b.d/a.d));
          this.x+=(a.x-r.w/2)/this.k-(b.x-r.w/2)/k;
          this.z+=(a.y-r.h/2)/this.k-(b.y-r.h/2)/k;
          this.k=k;
        }else{
          const dx=e.clientX-prev.clientX,dy=e.clientY-prev.clientY;
          this.drag.m+=Math.hypot(dx,dy);
          moved ||= this.drag.m>=7;
          this.x-=dx/this.k;this.z-=dy/this.k;
          pointers.set(e.pointerId,e);
        }
      }
      this.hover=pick(e);
      this.el.style.cursor=this.hover||this.job(e)||this.poi(e)?'pointer':this.drag?'grabbing':'grab';
      this.draw();
    };
    this.el.onpointerup=this.el.onpointercancel=this.el.onlostpointercapture=e=>{
      if(!pointers.delete(e.pointerId)||pointers.size)return;
      this.drag=null;
      if(e.type!=='pointerup'||!this.open||moved)return;
      if(this.aim){const r=this.scr(),q=pick(e),v=q?null:this.poi(e);const x=q?.x??v?.x??(e.clientX-r.w/2)/this.k+this.x,z=q?.z??v?.z??(e.clientY-r.h/2)/this.k+this.z;this.aim(x,z,q,v?.name);return;}
      const s=this.job(e);
      if(s){this.chooseSpot?.(s.id);return;}
      const v=this.poi(e);
      if(v){this.choose?.(v);return;}
      const p=pick(e);if(p)this.onPick(p);
    };
    addEventListener('resize',()=>{if(this.open)this.draw();});
    this.el.addEventListener('wheel', (e) => { e.preventDefault(); const r = this.scr(); const f = Math.exp(-e.deltaY * 0.0016), k2 = Math.max(0.12, Math.min(3, this.k * f)); const mx = (e.clientX - r.w / 2) / this.k + this.x, mz = (e.clientY - r.h / 2) / this.k + this.z; this.k = k2; this.x = mx - (e.clientX - r.w / 2) / k2; this.z = mz - (e.clientY - r.h / 2) / k2; this.draw(); }, { passive: false });
  }
  private scr() { return { w: innerWidth, h: innerHeight }; }
  show() { this.open = true; this.x = this.g.hpos.x; this.z = this.g.hpos.z; this.k = Math.max(innerWidth / 8192, innerHeight / 6144) * 1.5; this.x *= 0.6; this.z *= 0.6; if (this.img.naturalWidth) this.draw(); else this.img.onload = () => this.draw(); }
  draw() {
    const { w, h } = this.scr(), d = Math.min(2, devicePixelRatio || 1); if (this.el.width !== w * d || this.el.height !== h * d) { this.el.width = w * d; this.el.height = h * d; } const c = this.c, k = this.k; c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = '#11151a'; c.fillRect(0, 0, w, h); const X = (x: number) => w / 2 + (x - this.x) * k, Y = (z: number) => h / 2 + (z - this.z) * k; c.imageSmoothingQuality = 'high'; if (this.img.naturalWidth) { c.filter = 'brightness(1.35) saturate(1.05)'; c.drawImage(this.img, X(-HX), Y(-HZ), WX * k, WZ * k); c.filter = 'none'; }
    this.g.route.draw(c, X, Y, 4.5); if (this.g.route.pin) flag(c, X(this.g.route.pin.x), Y(this.g.route.pin.z));
    cabinets(c, this.g, (x, z) => [X(x), Y(z)], 5.5, true); c.textAlign = 'center'; c.textBaseline = 'middle'; const boxes: [number, number, number, number][] = []; for (const p of PLACES) badge(c, X(p.x), Y(p.z), p === this.hover ? 19 : 15, p, this.state(p)); for (const p of [...PLACES].sort((a, b) => (b === this.hover ? 1 : 0) - (a === this.hover ? 1 : 0))) { const x = X(p.x); c.font = `600 ${p === this.hover ? 15 : 13}px ui-sans-serif, system-ui`; const tw = c.measureText(p.name).width; for (const s of [1, -1]) { const y = Y(p.z) + 28 * s; const b: [number, number, number, number] = [x - tw / 2 - 4, y - 9, x + tw / 2 + 4, y + 9]; if (p !== this.hover && boxes.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) continue; boxes.push(b); c.lineWidth = 4; c.strokeStyle = 'rgba(12,15,19,.9)'; c.lineJoin = 'round'; c.strokeText(p.name, x, y); c.fillStyle = p === this.hover ? '#ffd08a' : '#f6f1e6'; c.fillText(p.name, x, y); break; } }
    this.points=[];
    const sel=this.selection;
    const candidates=sel?[sel,...this.filtered]:this.filtered;
    const occupied=PLACES.map(p=>[X(p.x),Y(p.z)]);
    for(const v of candidates){
      const x=X(v.x),z=Y(v.z),act=v===sel, story=stores.indexOf(v);
      if(x<0||x>w||z<0||z>h||(!act && k<.6 && story<0))continue;
      if(!act && occupied.some(([a,b])=>(x-a)**2+(z-b)**2<625))continue;
      if(act && this.points.length)continue;
      occupied.push([x,z]);this.points.push({x,z,v});
      c.fillStyle='#13202a';c.beginPath();c.arc(x,z,act?13:story>=0?10:5,0,Math.PI*2);c.fill();
      c.strokeStyle=tint(v);c.lineWidth=act?3:2;c.stroke();
      c.textBaseline='middle';c.textAlign='center';c.fillStyle=tint(v);c.font='700 11px system-ui';
      if(story>=0)c.fillText(String(story+1),x,z);else if(act)c.fillText('•',x,z);
      if(act||k>1.3){
        c.font=act?'700 15px system-ui':'600 12px system-ui';
        const r=c.measureText(v.name).width*.5+4;
        const b:[number,number,number,number]=[x-r,z-34,x+r,z-13];
        if(!act && boxes.some(q=>b[0]<q[2]&&b[2]>q[0]&&b[1]<q[3]&&b[3]>q[1]))continue;
        boxes.push(b);c.strokeStyle='#10171c';c.lineWidth=4;c.strokeText(v.name,x,z-24);c.fillText(v.name,x,z-24);
      }
    }
    const taken:number[][]=[],dots=this.spots.map(s=>({id:s.id,box:[X(s.x)-9,Y(s.z)-9,X(s.x)+9,Y(s.z)+9]}));
    for(const s of [...this.spots].sort((a,b)=>+(b.id===this.spot)-+(a.id===this.spot))){
      const x=X(s.x),z=Y(s.z),act=s.id===this.spot;
      c.fillStyle=act?'#ffcf88':'#13202a';c.beginPath();c.arc(x,z,act?11:8,0,7);c.fill();c.strokeStyle='#ffcf88';c.lineWidth=2.5;c.stroke();
      c.font=act?'700 15px system-ui':'600 13px system-ui';c.textAlign='left';c.textBaseline='middle';
      // the stands on the square are close together: the name goes to the first side that is still free
      const w=c.measureText(s.name).width,box=(a:number,b:number)=>[a-3,b-9,a+w+3,b+9],hit=(p:number[],q:number[])=>p[0]<q[2]&&q[0]<p[2]&&p[1]<q[3]&&q[1]<p[3];
      const spot=[[x+16,z],[x-16-w,z],[x-w/2,z-20],[x-w/2,z+20]].find(([a,b])=>![...taken,...dots.filter(d=>d.id!==s.id).map(d=>d.box)].some(t=>hit(t,box(a,b))));
      if(!spot)continue;
      taken.push(box(spot[0],spot[1]));c.strokeStyle='#10171c';c.lineWidth=4;c.strokeText(s.name,spot[0],spot[1]);c.fillStyle='#ffe3b8';c.fillText(s.name,spot[0],spot[1]);
    }
    const P = this.g.hpos; const on: At = (x, z) => [X(x), Y(z)]; lights(c, this.g, on); mates(c, this.g, on, 9); arrow(c, X(P.x), Y(P.z), 13, this.g.player.yaw + Math.PI); const m = [50, 100, 200, 500, 1000, 2000].find((q) => q * k > 90) || 2000; c.strokeStyle = '#f4efe4'; c.lineWidth = 2; c.beginPath(); c.moveTo(w - 40 - m * k, h - 40); c.lineTo(w - 40, h - 40); c.stroke(); c.fillStyle = '#f4efe4'; c.font = '600 12px ui-sans-serif, system-ui'; c.textAlign = 'right'; c.fillText(m < 1000 ? m + ' m' : m / 1000 + ' km', w - 40, h - 54);
  }
}
