import { touchMode } from '../core/touch-mode';
import {Wire,type Msg} from '../core/wire';
import type {Hero,HeroState} from './hero';
import type {Game} from './game';
import {tx} from '../ui/text';
import {Share} from './share';
import {gesture} from './signs';
import {ANIMS,dyeScarf,Friend,LIGHTS,SCARFS,type Look,type Place,type Ride} from './friend';

import {Head} from './head';
import {looks,PLAIN,type Looks} from './looks';

const CSS='.friend{position:fixed;pointer-events:none;color:white;background:#101921da;border:1px solid #fff4;border-radius:20px;padding:4px 11px;font:600 14px system-ui;transform:translate(-50%,-100%);display:none;white-space:pre;text-align:center}.friend i{display:block;font-style:normal;font-weight:500;max-width:240px;white-space:pre-wrap;overflow-wrap:anywhere;color:#14181d;background:#fff4dc;border-radius:12px;padding:4px 10px;margin:-1px -7px 4px}.friend i:empty{display:none}.friend.talk{border-radius:16px}.room-badge{position:fixed;left:50%;top:10px;transform:translateX(-50%);pointer-events:none;z-index:4;font:600 13px system-ui;color:white;border-radius:20px;background:#13222dda;padding:6px 12px;display:none;max-width:92vw;box-sizing:border-box;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}';
const r3=(v:number)=>Math.round(v*1000)/1000;

/** The room with friends: who is in it, and what they get to know about the player. Without a room nothing here runs. */
export class Friends {
  /** others in the room, by id */ peers=new Map<string,Friend>();
  /** the player's own id in the room */ me='';
  /** names of those the player does not want to hear from, while the game is open */ readonly muted=new Set<string>();
  on:{say?:(f:Friend,s:string)=>void;/** something about the room, for the chat */info?:(s:string)=>void}={};
  private hat=false;/** why the last room did not work */ problem='';/** the player's nickname */ name='';/** face and body, see looks.ts */ looks:Looks={...PLAIN};private head:Head|null=null;private room='';private wire=new Wire();/** buses and trains with friends in them */ readonly share:Share;private shared=false;private next=0;private last='';private sent=0;private dressed='';
  private status=document.createElement('small');private scarfIndex=0;private errorUntil=0;private badge=document.createElement('span');
  constructor(private g:Game){this.share=new Share(g);
    const css=document.createElement('style');css.textContent=CSS;document.head.append(css);
    this.badge.className='room-badge';document.body.append(this.badge);
    try{const a=JSON.parse(localStorage.getItem('lichtstad.look')||'null');if(a){this.name=typeof a.name==='string'?a.name:'';this.looks=looks(a);}}catch{}
    this.dress();
    addEventListener('pagehide',()=>this.leave());
    this.wire.on={msg:m=>this.hear(m),state:(s,why)=>{
      if(s==='lost'){this.clear();this.status.textContent=tx('Bağlantı koptu, oyun tek başına sürüyor. Tekrar deneniyor…','Connection lost, playing on alone. Trying again…');}
      else if(s==='off'&&why)this.fail(why==='name'?tx('Bu takma ad kullanımda','Name taken'):why==='full'?tx('Oda dolu','Room full'):why==='server'?tx('Ortak sunucuya bağlanılamadı','Room server unavailable'):tx('Oda bu bilgileri kabul etmedi','The room did not accept this'));
    }};
    this.status.textContent=tx('Tek oyuncu','Solo');
  }
  get online(){return this.wire.state==='on';}
  /** which scarf: SCARFS */ get shawl(){return this.scarfIndex;}
  get code(){return this.room;}
  get list(){return [...this.peers.values()];}
  send(m:Msg){return this.wire.send(m);}
  say(s:string){return this.send({t:'say',s:s.slice(0,160)});}
  quiet(f:Friend){return this.muted.has(f.name.toLowerCase());}
  mute(f:Friend,on:boolean){const n=f.name.toLowerCase();if(on)this.muted.add(n);else this.muted.delete(n);if(on)f.say('');}
  /** a hat needs hair under it instead of the hood */
  hatted(on:boolean){this.hat=on;this.dress();}
  private dress(){
    const h=this.g.hero;if(!h.mesh)return;h.shape(this.looks.build,this.looks.tall);
    void (this.head??=new Head(h,this.g.heads())).wear(this.looks,this.hat).catch(()=>{});
  }
  /** another face or body; resolves when it can be seen */
  change(l:Partial<Looks>){this.looks=looks({...this.looks,...l});this.dress();}
  /** nickname, face and body stay in this browser */
  keep(){try{localStorage.setItem('lichtstad.look',JSON.stringify({name:this.name,...this.looks}));}catch{}}
  private mine():Look{const g=this.g;return{...this.looks,coat:g.night.wardrobe.wearing,scarf:this.scarfIndex,wear:g.outfit.ids,title:g.work.title??''};}
  /** the room the player is in; a home belongs to somebody */
  get inside(){const r=this.g.rooms.cur?.id??'';return r.startsWith('home-')?r+'@'+(this.g.homes.visit?.of??this.me):r;}
  /** the car somebody drives */
  rigOf(id:string){return id===this.me?this.g.drive.rig??this.g.trip.cab.car:this.peers.get(id)?.car?.rig??null;}
  private place():Place{
    const g=this.g,P=g.player,p=g.hpos,D=g.drive;let v:Ride|null=null;
    if(D.in&&D.rig){
      const R=D.rig,o=R.root.position,q=R.root.quaternion,l=Math.min(2,R.head)+(R.braking?LIGHTS.brake:0)+(R.reversing?LIGHTS.reverse:0)+(R.blink<0?LIGHTS.left:R.blink>0?LIGHTS.right:0);
      v={k:'car',c:R.kind,t:R.car.tint,r:r3(R.car.rnd%1),q:[o.x,o.y,o.z,q.x,q.y,q.z,q.w].map(r3),s:r3(D.steer),v:r3(D.driving?D.v:0),l};
    }else if(g.trip.cab.car){
      const R=g.trip.cab.car,o=R.root.position,q=R.root.quaternion,l=Math.min(2,R.head)+(R.braking?LIGHTS.brake:0)+(R.blink<0?LIGHTS.left:R.blink>0?LIGHTS.right:0);
      v={k:'car',c:R.kind,t:R.car.tint,r:r3(R.car.rnd%1),q:[o.x,o.y,o.z,q.x,q.y,q.z,q.w].map(r3),s:r3(g.trip.cab.steer),v:r3(g.trip.cab.speed),l,b:3};
    }else if(g.trip.lift.who)v={k:'lift',o:g.trip.lift.who.id,s:g.trip.lift.n};
    else if(g.trip.riding)v=this.share.mine();
    else if(P.biking)v={k:'bike',s:g.bike.style.id,c:g.bike.paint};
    else if(g.sit.on)v={k:'sit',h:r3(g.sit.height)};
    return{p:[p.x,p.y,p.z,P.yaw%(2*Math.PI),Math.min(90,P.speed())].map(r3),a:g.signs.dancing?ANIMS.indexOf('dance'):Math.max(0,ANIMS.indexOf(P.anim)),i:this.inside,v};
  }
  private join(code:string){
    this.room=code;this.last=this.dressed='';this.status.textContent=tx('Bağlanıyor…','Connecting…');
    this.wire.open(()=>({room:this.room,name:this.name,look:this.mine(),...this.place()}));
  }
  private clear(){this.peers.forEach(f=>f.remove());this.peers.clear();}
  leave(){this.wire.close();this.room='';this.me='';this.clear();this.status.textContent=tx('Tek oyuncu','Solo');}
  private fail(s:string){
    this.leave();this.problem=s;this.errorUntil=performance.now()+15000;
    this.status.textContent=s+(touchMode?tx(' · Menü → Arkadaşlarla oyna',' · Menu → Play with friends'):tx(' · Esc → Arkadaşlarla oyna',' · Esc → Play with friends'));
  }
  private hear(m:Msg){
    const f=typeof m.id==='string'?this.peers.get(m.id):undefined;
    if(m.t==='you'){this.me=m.id;this.last=this.dressed='';this.clear();for(const c of m.others)this.peers.set(c.id,new Friend(this.g,c));this.roster();this.g.hunt.clear();if(m.hunt)this.g.hunt.start(m.hunt.seed,m.hunt.left/1000,m.hunt.got);}
    else if(m.t==='in'){this.peers.get(m.p.id)?.remove();this.peers.set(m.p.id,new Friend(this.g,m.p));this.roster();this.on.info?.(tx(`${m.p.name} odaya girdi`,`${m.p.name} came in`));}
    else if(m.t==='out'){if(f){f.remove();this.peers.delete(f.id);this.roster();this.on.info?.(tx(`${f.name} odadan çıktı`,`${f.name} left`));}}
    else if(m.t==='at')for(const [id,at] of m.l)this.peers.get(id)?.move(at);
    else if(m.t==='look')f?.dress(m.look);
    else if(m.t==='say'){if(f&&!this.quiet(f)){f.say(String(m.s));this.on.say?.(f,String(m.s));}}
    else if(m.t==='sign'){if(f&&!this.quiet(f))gesture(f.hero,m.e);}
    else if(m.t==='to'){if(f&&m.m)this.g.company.hear(f,m.m);}
    else if(m.t==='hunt'){
      if(m.end)this.g.hunt.end(m.won);
      else{this.g.hunt.start(m.seed,m.left/1000,m.got);this.on.info?.(m.by===this.me?tx('Işık avı başlıyor','The light hunt begins'):tx(`${this.peers.get(m.by)?.name??'…'} bir ışık avı başlattı · 18 Septemberplein`,`${this.peers.get(m.by)?.name??'…'} has started a light hunt · 18 Septemberplein`));}
    }
    else if(m.t==='found')this.g.hunt.found(m.i,m.id);
    else if(m.t==='shot'){if(f&&!this.quiet(f))this.g.hoops.hear(f,m.n);}
    else if(m.t==='slow')this.on.info?.(tx('Biraz yavaş: bu mesaj gönderilmedi.','Slow down a little: this message was not sent.'));
  }
  private roster(){this.status.textContent=this.room+'  ·  '+[this.name,...this.list.map(p=>p.name)].join(' + ');}
  /** tells the room where the player is, about fifteen times a second and only when something changed */
  private report(){
    const t=performance.now();if(!this.online||t<this.next)return;this.next=t+66;
    const at=this.place(),s=JSON.stringify(at);
    if(s!==this.last||t-this.sent>3000){if(this.send({t:'at',...at,n:Math.round(t)})){this.last=s;this.sent=t;}}
    const l=JSON.stringify(this.mine());if(l!==this.dressed&&this.send({t:'look',look:this.mine()}))this.dressed=l;
  }
  /** before the traffic moves */
  step(dt:number){for(const f of this.peers.values())f.step(dt);if(this.peers.size||this.shared){this.shared=this.peers.size>0;this.share.step();}}
  update(s:HeroState){
    const on=(this.room||performance.now()<this.errorUntil)&&this.g.input.enabled?'block':'none';if(this.badge.style.display!==on)this.badge.style.display=on;
    if(this.badge.textContent!==this.status.textContent)this.badge.textContent=this.status.textContent;
    this.head?.update(s.dt);if(!this.room)return;
    this.report();
    for(const f of this.peers.values())f.update(s,!this.g.fly);
  }
  /** goes to a room; says what is wrong when it can not */
  enter(name:string,code:string):string{
    const nick=name.trim(),c=code.trim().toLowerCase();
    if(!nick)return tx('Önce takma adını yaz.','Type your nickname first.');
    if(!/^([\p{L}\p{N}_ -]){1,20}$/u.test(nick))return tx('Takma adda yalnızca harf, rakam, boşluk, - ve _ olabilir.','A nickname can have letters, digits, spaces, - and _ only.');
    if(!/^[a-z0-9-]{4,32}$/.test(c))return tx('Oda kodu en az 4 harf ya da rakam olmalı.','A room code has at least 4 letters or digits.');
    this.errorUntil=0;this.problem='';
    if(this.online&&c===this.room&&nick===this.name)return '';
    this.leave();this.name=nick;this.keep();this.join(c);return '';
  }
  /** off, on its way, or in the room */ get state(){return this.wire.state;}
  /** one line about the room */ get line(){return this.status.textContent??'';}
  /** another scarf, remembered */
  shawl_(i:number){try{localStorage.setItem('lichtstad.scarf',String(i));}catch{}this.scarf(this.g.hero,i);}
  scarf(h:Hero,i:number){if(h===this.g.hero&&i>=0&&i<SCARFS.length)this.scarfIndex=i;dyeScarf(h,i);}
}
