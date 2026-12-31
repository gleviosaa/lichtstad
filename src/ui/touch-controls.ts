import type { Game } from '../game/game';
import { lang, tx } from './text';
import './touch-controls.css';

const icons = {
  menu:'M4 6h16M4 12h16M4 18h16',
  map:'M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15M15 6v15',
  book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  more:'M5 12h.2M12 12h.2M19 12h.2',
  jump:'M12 20V4m-7 7 7-7 7 7',
  use:'M4 9V5h4m8 0h4v4m0 6v4h-4m-8 0H4v-4m5-3 2 2 5-5',
  close:'M6 6l12 12M6 18 18 6',
  skip:'M5 5l11 7-11 7zM20 5v14',
  brake:'M8 6v12M16 6v12',
  flag:'M6 21V4h12l-3 4.500 3 4.500H6',
};

// Hold actions use the same down/up events as the keyboard, including UI shortcuts.
function key(code:string,down:boolean) {
  window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true}));
}
function tap(code:string) { key(code,true); key(code,false); }

export class TouchControls {
  private root=document.createElement('div');
  private active=new Map<number,()=>void>();
  private state='';
  private looking=false;
  private moving=false;
  constructor(private g:Game){
    this.root.id='touch-controls';
    document.body.append(this.root);
    const canvas=g.canvas;
    canvas.addEventListener('pointerdown',e=>{
      if(this.looking||!this.root.classList.contains('playing')||!g.input.enabled)return;
      this.looking=true;
      let x=e.clientX,y=e.clientY;
      this.track(canvas,e,p=>{
        g.input.mx+=(p.clientX-x)*2.8;
        g.input.my+=(p.clientY-y)*2.8;
        x=p.clientX;y=p.clientY;
      },()=>{this.looking=false;});
    });
    const cancel=()=>{ for(const end of [...this.active.values()])end(); };
    addEventListener('blur',cancel);
    addEventListener('resize',cancel);
    document.addEventListener('visibilitychange',cancel);
    this.root.oncontextmenu=e=>e.preventDefault();
  }
  private track(el:HTMLElement,e:PointerEvent,move:(p:PointerEvent)=>void,release:()=>void){
    e.preventDefault();
    const id=e.pointerId;
    el.setPointerCapture(id);
    const listener=(p:PointerEvent)=>{if(p.pointerId===id)move(p);};
    const end=(p?:PointerEvent)=>{
      if(p&&p.pointerId!==id)return;
      this.active.delete(id);
      el.removeEventListener('pointermove',listener);
      for(const type of ['pointerup','pointercancel','lostpointercapture'])el.removeEventListener(type,end);
      release();
    };
    this.active.set(id,end);
    el.addEventListener('pointermove',listener);
    for(const type of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(type,end);
  }
  private group(cls:string){
    const el=document.createElement('div');el.className=cls;this.root.append(el);return el;
  }
  private button(parent:HTMLElement,label:string,code:string,icon?:keyof typeof icons,hold=false){
    const el=document.createElement('button');
    el.setAttribute('aria-label',label);
    if(icon)el.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[icon]+'"/></svg>';
    if(!icon||(parent.className!=='touch-bar'&&icon!=='flag'))el.append(label);
    if(hold){
      el.onpointerdown=e=>{
        if(el.classList.contains('held'))return;
        this.track(el,e,()=>{},()=>{key(code,false);el.classList.remove('held');});
        el.classList.add('held');key(code,true);
      };
      el.onclick=e=>{if(!e.detail)tap(code);};
    }else el.onclick=()=>tap(code);
    parent.append(el);return el;
  }
  private joystick(){
    const el=this.group('touch-stick'),knob=document.createElement('span');
    el.setAttribute('aria-label',tx('Hareket','Move'));el.append(knob);
    el.onpointerdown=e=>{
      if(this.moving)return;
      const r=el.getBoundingClientRect(),stick=this.g.input.stick;
      this.moving=true;
      const move=(p:PointerEvent)=>{
        const x=p.clientX-r.left-r.width/2,y=p.clientY-r.top-r.height/2;
        const len=Math.hypot(x,y),range=r.width*.38,m=Math.min(1,len/range);
        const scale=Math.max(0,(m-.12)/.88)/Math.max(len,1);
        stick.x=x*scale;stick.y=-y*scale;stick.run=m>.91;
        el.classList.toggle('run',stick.run);
        knob.style.transform='translate('+stick.x*range+'px,'+(-stick.y*range)+'px)';
      };
      this.track(el,e,move,()=>{
        stick.x=stick.y=0;stick.run=this.moving=false;
        knob.style.transform='';el.classList.remove('run');
      });
      move(e);
    };
  }
  update(mode:string,busy:boolean){
    const g=this.g,car=g.drive.in,ride=g.trip.riding,cycle=g.player.biking;
    const state=[mode,busy,car,ride,cycle,g.friends.online,g.trip.skips,lang,!!g.quest.focus?.keys?.includes('KeyR'),g.work.run.active].join();
    if(state===this.state)return;
    this.state=state;
    for(const end of [...this.active.values()])end();
    this.root.replaceChildren();
    this.root.classList.toggle('playing',mode==='play'&&!busy);
    if(busy)return;
    const close=tx('Kapat','Close');
    if(mode==='map'||mode==='focus'||mode==='photo'){
      const bar=this.group('touch-exit');
      if(mode==='focus'&&g.quest.focus?.keys?.includes('KeyR'))this.button(bar,tx('Sıfırla','Reset'),'KeyR');
      this.button(bar,tx('Hata bildir','Report a bug'),'KeyK','flag');
      this.button(bar,close,'Escape','close');
      return;
    }
    if(mode==='scene'){this.button(this.group('touch-exit'),tx('Geç','Skip'),'Enter','skip');return;}
    if(mode!=='play')return;
    const bar=this.group('touch-bar');
    this.button(bar,tx('Menü','Menu'),'Escape','menu');
    this.button(bar,tx('Harita','Map'),'KeyM','map');
    this.button(bar,tx('Günlük','Journal'),'KeyJ','book');
    const more=this.button(bar,tx('Diğer','More'),'','more');
    const tray=this.group('touch-tray');
    tray.hidden=true;
    more.setAttribute('aria-expanded','false');
    more.onclick=()=>{tray.hidden=!tray.hidden;more.setAttribute('aria-expanded',String(!tray.hidden));};
    tray.onclick=()=>{tray.hidden=true;more.setAttribute('aria-expanded','false');};
    this.button(tray,tx('Meydana git','Meet at square'),'Digit1');
    this.button(tray,tx('Yerler','Landmarks'),'KeyL');
    this.button(tray,tx('İşler','Jobs'),'KeyI');
    if(g.work.run.active)this.button(tray,tx('Turu bırak','Leave round'),'KeyX');
    this.button(tray,car?tx('Radyo','Radio'):tx('Son fener','Last lantern'),'KeyR');
    this.button(tray,tx('Telefon','Phone'),'KeyO');
    if(!car&&!ride)this.button(tray,tx('Hareketler','Gestures'),'KeyV');
    if(g.friends.online&&!g.trip.skips)this.button(tray,tx('Mesaj yaz','Chat'),'Enter');
    this.button(tray,tx('Fotoğraf','Photo'),'KeyP');
    this.button(tray,tx('Hata bildir','Report a bug'),'KeyK');
    this.button(tray,tx('Göstergeler','HUD'),'KeyH');
    if(car)this.button(tray,tx('İş','Job'),'KeyX');
    if(!g.friends.online||g.trip.skips)this.button(tray,tx('Geç','Skip'),'Enter');
    if(!ride)this.joystick();
    const actions=this.group('touch-actions');
    this.button(actions,car||ride?tx('Kamera','View'):tx('Yuvarlan','Roll'),'KeyC',undefined,true);
    if(!ride)this.button(actions,car?tx('Korna','Horn'):cycle?tx('Zil','Bell'):tx('İp','Rope'),'Key'+(car||cycle?'F':'Q'),undefined,true);
    if(!ride||g.trip.skips)this.button(actions,ride?tx('Geç','Skip'):car?tx('Fren','Brake'):tx('Zıpla','Jump'),ride?'Enter':'Space',ride?'skip':car?'brake':'jump',!ride);
    if(!ride&&!car)this.button(actions,cycle?tx('İn','Dismount'):tx('Bisiklet','Bike'),'KeyB');
    this.button(actions,car||ride?tx('İn','Exit'):tx('Kullan','Use'),'KeyE','use').className='primary';
    if(car||ride)actions.classList.add('vehicle');
    this.button(this.group('touch-next'),tx('İleri','Next'),'Enter','skip');
  }
}
