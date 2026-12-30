import { kindName } from './kinds';
import {touchMode} from '../core/touch-mode';
import type { Game } from '../game/game';
import { stores,search,distance,destination,byId,type Venue } from '../game/venues';
import { byHand, tx } from './text';
import type { WorldMap } from './minimap';
import { JOBS,type JobId } from '../game/orders';
import { jobName } from '../game/work';

const css=`
#ui .directory{position:absolute;left:20px;top:76px;width:min(330px,calc(100vw - 40px));max-height:calc(100% - 102px);display:flex;flex-direction:column;pointer-events:auto;background:rgba(15,22,27,.966);border:1px solid #fff2;border-radius:17px;box-shadow:0 12px 40px #0005;overflow:hidden;font-size:14px}
#ui .directory header{padding:16px 16px 12px;display:flex;align-items:center;justify-content:space-between;font-size:11px;letter-spacing:1.9px;color:#ffcf88;font-weight:700}
#ui .directory input{box-sizing:border-box;width:calc(100% - 28px);margin:0 14px;padding:12px 13px;border-radius:9px;color:white;background:#ffffff0d;font:inherit;outline:none;border:1px solid #ffffff25;user-select:text}
#ui .directory input:focus{border-color:#ffca76}
#ui .directory nav{display:flex;gap:6px;flex-wrap:wrap;padding:12px 14px;border-bottom:1px solid #fff2}
#ui .directory nav button,#ui .directory footer button{font-size:12px;padding:6px 9px;border-radius:16px;background:#ffffff10}
#ui .directory button.chosen,#ui .directory button.primary{color:#151c21;background:#ffcf88;font-weight:650}
#ui .directory section{overflow:auto;scrollbar-width:thin;overscroll-behavior:contain}
#ui .directory section button{display:flex;width:100%;text-align:left;align-items:center;gap:11px;border-bottom:1px solid #ffffff12;padding:11px 15px}
#ui .directory section button:hover,#ui .directory section button.selected{background:#ffffff12}
#ui .directory b{font-weight:550;display:block;font-size:14px;overflow-wrap:anywhere}
#ui .directory small{display:block;color:#b8c2c7;font-size:12px;margin-top:3px}
#ui .directory i{width:26px;height:26px;border-radius:8px;display:grid;place-items:center;flex-shrink:0;font:600 13px system-ui}
#ui .directory em{margin-left:auto;color:#e3ddcf;font:12px system-ui;white-space:nowrap}
#ui .directory footer{border-top:1px solid #fff2;padding:12px 14px;flex:none}
#ui .directory footer button{margin:9px 5px 0 0;padding:8px 13px}
#ui .directory aside{font-size:11px;color:#a6b0b0;padding:9px 15px}
#ui .directory .compact{padding:0 16px 10px;color:#e8ddcb;font-size:13px}
#ui .directory.minimal{width:202px}
#ui .directory.minimal>:not(header){display:none}
@media(max-height:560px){#ui .directory{top:12px;max-height:calc(100% - 24px)}.directory aside,.directory .compact{display:none}}
`;
const make=<K extends keyof HTMLElementTagNameMap>(tag:K,text='')=>{const e=document.createElement(tag);e.textContent=text;return e};
const btn=(text:string,go:()=>void)=>{const b=make('button',text);b.onclick=go;return b};
export const tint=(v:Venue)=>stores.includes(v)?'#ffcd78':v.cat==='eat'?'#ff9b82':v.cat==='arts'?'#d1acff':v.cat==='green'?'#79d7a2':'#80cadd';
const meters=(n:number)=>n<1000?Math.round(n)+' m':(n/1000).toFixed(1)+' km';
export class Directory{
  root=make('div'); private input=make('input');private nav=make('nav');private list=make('section');private detail=make('footer');
  private filter='story';private selected?:Venue;private count=16;private job:JobId|'board'='board';
  constructor(private g:Game,private map:WorldMap,private close:()=>void,private travel:(v:Venue)=>void){
    const style=make('style',css);document.head.append(style);
    this.root.className='directory';
    const header=make('header','EINDHOVEN');const toggle=btn('−',()=>{toggle.textContent=this.root.classList.toggle('minimal')?'+':'−'});toggle.setAttribute('aria-label',tx('Listeyi aç veya kapat','Toggle directory'));header.append(toggle);
    this.input.type='search';this.input.autocomplete='off';
    this.input.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){this.input.blur();this.close()}if(e.key==='Enter')this.list.querySelector('button')?.click()});
    this.input.oninput=()=>{this.filter='';this.count=16;this.refresh()};
    this.root.addEventListener('wheel',e=>e.stopPropagation());
    this.root.append(header,this.input,this.nav,this.list,this.detail,make('aside','© OpenStreetMap contributors · ODbL · 29.12.2026'));
    this.map.choose=v=>this.select(v);
    this.map.chooseSpot=id=>{this.job=id as JobId;this.refresh();};
    this.map.onFlag=()=>{this.selected=undefined;this.footer()};
  }
  show(filter?:string){
    if(filter){this.filter=filter;this.input.value='';this.root.classList.remove('minimal');}
    this.input.placeholder=tx('Mekân veya sokak ara','Find a place or street');
    this.input.setAttribute('aria-label',this.input.placeholder);
    this.selected=byId.get(this.g.route.pin?.venue??'');
    this.map.selection=this.selected;
    if(filter==='work')this.selected=this.map.selection=undefined;
    this.refresh();
    if(this.selected)this.map.centerOn(this.selected);
    else if(filter==='work'){const p=this.g.work.spot('board');this.map.focusOn(p.x,p.z);}
  }
  private select(v:Venue){
    this.selected=v;this.root.classList.remove('minimal');this.map.centerOn(v);
    for(const b of this.list.querySelectorAll('button'))b.classList.toggle('selected',b.dataset.id===v.id);
    this.footer();
  }
  private refresh(){
    this.nav.replaceChildren();
    for(const [key,name] of [['work',tx('İşler','Jobs')],['story',tx('Gece vardiyası','Night shift')],['',tx('Tümü','All')],['eat',tx('Yeme içme','Food')],['shops',tx('Dükkânlar','Shops')],['arts',tx('Kültür','Culture')],['green',tx('Park ve spor','Outdoors')]]){
      const b=btn(name,()=>{this.input.value='';this.filter=key;this.count=16;if(key==='work')this.selected=this.map.selection=undefined;this.refresh()});
      b.classList.toggle('chosen',key===this.filter);this.nav.append(b);
    }
    this.map.spots=[];
    if(this.filter==='work'){this.work();return;}
    const items=search(this.input.value,this.filter,this.g.hpos);
    const old=this.list.scrollTop;this.list.replaceChildren();
    if(this.filter==='story'){
      const d=make('p',byHand(tx('Altı dükkân, altı tanık. Kayıp yayını bul. İçeri girmek için kapıda E’ye bas.','Six shops, six witnesses. Piece together the lost broadcast. Press E at a shop entrance.')));d.className='compact';this.list.append(d);
    }
    if(!items.length)this.list.append(make('aside',tx('Sonuç bulunamadı','No places found')));
    for(const v of items.slice(0,this.count)){
      const b=btn('',()=>this.select(v)); b.dataset.id=v.id;
      const i=stores.indexOf(v),done=this.g.story.flags.has('tape:'+v.id);
      const symbol=make('i',i>=0?done?'✓':'0'+(i+1):v.name.charAt(0).toUpperCase());symbol.style.color=tint(v);symbol.style.background=tint(v)+'20';
      const text=make('div');text.append(make('b',v.name),make('small',v.address||kindName(v.type)));
      b.append(symbol,text,make('em',meters(distance(v,this.g.hpos))));b.classList.toggle('selected',this.selected===v);this.list.append(b);
    }
    if(items.length>this.count)this.list.append(btn(tx('Daha fazla','Show more')+' · '+items.length,()=>{this.count+=20;this.refresh()}));
    this.list.scrollTop=this.count>16?old:0;this.footer();
    this.map.filtered=this.filter==='story'?stores:items;this.map.draw();
  }
  /** the four trades, what they pay and how far you have come */
  private work(){
    const W=this.g.work;this.list.replaceChildren();
    const p=make('p',touchMode?tx('Üç müşterilik vardiyalar. İş yerinde Kullan’a dokun.','Shifts of three customers. Tap Use at the workplace.'):tx('Üç müşterilik vardiyalar. İş yerinde E’ye bas.','Shifts of three customers. Press E at the workplace.'));p.className='compact';this.list.append(p);
    for(const id of ['board',...JOBS] as const){
      const s=W.spot(id),name=id==='board'?tx('İş panosu','Job board'):jobName(id);
      this.map.spots.push({id,x:s.x,z:s.z,name});
      const b=btn('',()=>{this.job=id;this.map.focusOn(s.x,s.z);this.refresh();}),i=make('i',id==='board'?'≡':String(W.level(id)));i.style.color='#ffcf88';i.style.background='#ffcf8820';
      const text=make('div');text.append(make('b',name),make('small',id==='board'?tx('Bütün işler, unvanın','All jobs, your title'):W.grade(id)+' · '+W.progress(id)+' · '+W.pays(id)));
      b.append(i,text,make('em',meters(Math.hypot(s.x-this.g.hpos.x,s.z-this.g.hpos.z))));b.classList.toggle('selected',this.job===id);this.list.append(b);
    }
    this.map.spot=this.job;this.map.filtered=[];this.footer();this.map.draw();
  }
  private footer(){
    this.detail.replaceChildren();
    if(this.filter==='work'&&!this.g.work.run.active&&!this.g.route.job){
      const go=btn(tx('Yolu göster','Show the way'),()=>{this.g.work.guide(this.job);this.close();});go.className='primary';this.detail.append(go);
    }const v=this.selected;
    if(v){
      this.detail.append(make('b',v.name),make('small',v.address||kindName(v.type)));
      const route=btn(tx('Yol tarifi','Route'),()=>{this.g.route.pin=destination(v);this.g.route.update(9,null);this.close()});route.className='primary';
      if(!this.g.route.job&&!this.g.work.run.active)this.detail.append(route);
      if(!this.g.drive.in&&!this.g.trip.riding&&(!this.g.rooms.inside||this.g.night.current>=0))this.detail.append(btn(tx('Yakına git','Travel nearby'),()=>this.travel(v)));
    }
    if(this.g.route.pin&&!this.g.route.pin.job)this.detail.append(btn(tx('Rotayı sil','Clear route'),()=>{this.g.route.pin=null;this.g.route.update(9,null);this.map.draw();this.footer()}));
    this.detail.hidden=!this.detail.childElementCount;
  }
}
