import * as THREE from 'three';
import type {Game} from './game';
import type {Reply} from '../ui/conversation';
import {Shift,JOBS,RANK,STEPS_XP,rank,wage,type Bench,type JobId} from './orders';
import {Courier} from './courier';
import {STANDS,at} from '../world/stands';
import {FOLK} from './people';
import {stores} from './venues';
import {EASE} from './ease';
import {tx} from '../ui/text';

export interface JobTally {/** shifts finished */n:number;xp:number;/** best shift, euros */best:number}
export interface WorkSave {jobs:Partial<Record<JobId,JobTally>>;title:string}
export const jobName=(j:JobId)=>({
  barista:tx('Barista','Barista'),friet:tx('Frietkot ustası','Fries cook'),
  fiets:tx('Bisiklet tamircisi','Bike mechanic'),koerier:tx('Bisikletli kurye','Bike courier')
})[j];
export const titleText=(t:string)=>{const [j,l]=t.split(':');return JOBS.includes(j as JobId)&&+l>=1&&+l<=3?RANK()[+l]+' · '+jobName(j as JobId):'';};
const CAFE=4;
type Guest=ReturnType<Game['people']['guest']>;
interface Actor {q:Guest;p:THREE.Vector3;to:THREE.Vector3;h:number;face:number;gone:boolean;rest:string}
const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),UP=new THREE.Vector3(0,1,0),ONE=new THREE.Vector3(1,1,1);

/** Work done by hand: where it is, who waits there, what it pays and how good you have become at it. */
export class Work {
  tally:Record<JobId,JobTally>=Object.fromEntries(JOBS.map(j=>[j,{n:0,xp:0,best:0}])) as Record<JobId,JobTally>;
  /** earned title shown under the name, for example barista:2 */ title='';
  shift:Shift|null=null;job:Bench='barista';/** grade reached during this shift */ up=0;
  readonly run:Courier;
  /** the player's place before the shift; a save made meanwhile uses it */ home:THREE.Vector3|null=null;
  private back=0;private actors:Actor[]=[];
  on:{open?:()=>void;close?:()=>void;store?:()=>void;mark?:(m:number)=>void;map?:()=>void}={};
  constructor(private g:Game){
    this.run=new Courier(g);
    this.run.on.pay=(n,s)=>{
      this.reward('koerier',n,s);g.snd?.found();
      if(this.run.k<2)g.quest.on.toast?.(tx('Teslim edildi','Delivered')+'  ·  '+'★'.repeat(s)+'  ·  +€'+n);
    };
    this.run.on.end=(why,done)=>{
      const R=this.run,sum=R.pay.reduce((a,b)=>a+b,0);
      if(done)this.finished('koerier',sum);
      this.on.store?.();
      if(!done){g.quest.on.toast?.(why+(sum?'  ·  €'+sum:''));return;}
      g.night.talk(jobName('koerier')+'   ·   '+this.grade('koerier'),
        tx('Üç paket de sahibinde.','All three parcels delivered.')+'  '+R.stars.map(s=>'★'.repeat(s)+'☆'.repeat(3-s)).join('   ')+'   +€'+sum+(this.up?'   '+tx('Yeni seviye: ','New grade: ')+RANK()[this.up]:''),
        [[tx('Tekrar çalış','Work again'),()=>{g.night.close();this.ride();}],[tx('Bitir','Finish'),g.night.close]]);
      this.up=0;
    };
  }
  load(s?:Partial<WorkSave>){
    const num=(v:unknown)=>Number.isFinite(v)?Math.max(0,Math.floor(v as number)):0;
    for(const j of JOBS){const a=s?.jobs?.[j];this.tally[j]={n:num(a?.n),xp:num(a?.xp),best:num(a?.best)};}
    this.title=typeof s?.title==='string'&&this.titles().includes(s.title)?s.title:'';
  }
  save():WorkSave{return {jobs:this.tally,title:this.title};}
  level(j:JobId){return rank(this.tally[j].xp);}
  grade(j:JobId){return RANK()[this.level(j)];}
  /** shifts of every job together */
  get shifts(){return JOBS.reduce((a,j)=>a+this.tally[j].n,0);}
  titles(){return JOBS.flatMap(j=>this.tally[j].xp?Array.from({length:this.level(j)},(_,i)=>j+':'+(i+1)):[]);}
  progress(j:JobId){const l=this.level(j),x=this.tally[j].xp;return l===3?RANK()[3]:x+' / '+STEPS_XP[l+1]+' ★';}
  /** what an average to a very good shift brings */
  pays(j:JobId){const l=this.level(j);return '€'+3*wage(.62,0,l)+'–'+3*wage(1,l-1,l);}
  /** where to stand; the café is reached through its front door */
  spot(j:JobId|'board'){
    if(j==='barista'){const [x,z]=stores[CAFE].door!;return {x,z};}
    return at(j,0,j==='friet'?2.1:j==='fiets'?1.95:1.2);
  }
  guide(j:JobId|'board'){
    const p=this.spot(j);this.g.route.pin={...p,label:j==='board'?tx('İş panosu','Job board'):jobName(j)+(j==='barista'?' · '+stores[CAFE].name:'')};
    this.g.route.update(9,null);
  }
  get line(){return this.run.line;}
  /** nothing new may start while something else wants the player */
  private get free(){const g=this.g;return !g.story.queue.length&&!g.quest.talking&&!g.quest.focus&&g.police.state==='off'&&!g.jobs.kind&&!this.run.active;}
  prompt():string|null{
    const g=this.g,p=g.hpos,cur=g.rooms.cur;
    if(!this.free)return null;
    if(cur){
      if(cur!==g.rooms.shops[CAFE])return null;
      const w=cur.w(-2.1,0,-1.12);
      if(Math.hypot(p.x-w.x,p.z-w.z)>1.02)return null;
      if(this.press())this.begin('barista');
      return tx('Tezgâha geç · Barista','Work the counter · Barista');
    }
    for(const j of ['board','friet','fiets','koerier'] as const){
      const s=this.spot(j);
      if(Math.hypot(p.x-s.x,p.z-s.z)>(j==='board'?1.7:1.5)||Math.abs(p.y-g.hf.at(s.x,s.z))>1.5)continue;
      if(this.press()){
        g.player.yaw=STANDS[j].yaw+Math.PI;
        if(j==='board')this.board();else if(j==='koerier')this.ride();else this.begin(j);
      }
      return j==='board'?tx('İş panosuna bak','Read the job board'):j==='koerier'?tx('Paketleri al · ','Take the parcels · ')+jobName(j):tx('Vardiyaya başla · ','Start a shift · ')+jobName(j);
    }
    return null;
  }
  private press(){const g=this.g;return g.input.enabled&&g.input.hit('KeyE');}
  board(){
    const g=this.g,n=g.night;
    const list:Reply[]=JOBS.map(j=>[jobName(j)+'  ·  '+this.grade(j)+'  ·  '+this.pays(j)+'  ·  '+this.progress(j),()=>this.card(j)]);
    if(this.titles().length)list.push([tx('Unvanını seç','Choose your title')+(this.title?'  ·  '+titleText(this.title):''),()=>this.choose()]);
    list.push([tx('Haritada göster','Show on the map'),()=>{n.close();this.on.map?.();}],[tx('Kapat','Close'),n.close]);
    n.talk(tx('İş panosu','Job board')+'   ·   €'+g.wallet.balance,tx('Üç müşterilik vardiyalar. Özenli ve hızlı çalışan daha çok kazanır, istediğin an bırakabilirsin.','Shifts of three customers. Careful, quick work pays more, and you can leave whenever you like.'),list);
  }
  private card(j:JobId){
    const n=this.g.night,s=this.spot(j),d=Math.round(Math.hypot(s.x-this.g.hpos.x,s.z-this.g.hpos.z));
    const what={
      barista:tx('Bardağı seç, çekirdeği öğüt, kahveyi demle, sütü tam vaktinde köpürt.','Pick the cup, grind, pull the shot and froth the milk at the right moment.'),
      friet:tx('Patatesi iki kez kızart, tuzla, istenen boyda ve istenen sosla ver.','Fry twice, salt, and serve the size and sauce they asked for.'),
      fiets:tx('Lastiği yamala, zinciri tak, freni ayarla.','Patch the tyre, fit the chain and set the brake.'),
      koerier:tx('Üç paketi bisikletle, sarsmadan ve zamanında adresine götür.','Bring three parcels to their doors by bike, on time and without a knock.')
    }[j];
    const best=this.tally[j].best?'   '+tx('En iyi vardiyan','Best shift')+' €'+this.tally[j].best+'.':'';
    n.talk(jobName(j)+'   ·   '+this.grade(j)+'   ·   '+this.pays(j),what+best,[
      [tx('Yolu göster','Show the way')+' · '+d+' m',()=>{this.guide(j);n.close();}],[tx('Geri','Back'),()=>this.board()]]);
  }
  choose(){
    const n=this.g.night,set=(t:string)=>()=>{this.title=t;this.on.store?.();this.g.snd?.click();n.close();};
    // the highest grade of every job; nine keys are enough for that
    const list:Reply[]=JOBS.filter(j=>this.tally[j].xp).map(j=>{const t=j+':'+this.level(j);return [(this.title===t?'✓ ':'')+titleText(t),set(t)] as Reply;});
    list.push([(this.title?'':'✓ ')+tx('Unvan gösterme','No title'),set('')],[tx('Kapat','Close'),n.close]);
    n.talk(tx('Unvan','Title'),tx('Seçtiğin unvan adının altında görünür.','Your title is shown under your name.'),list);
  }
  ride(){
    if(!this.run.start(this.level('koerier')))this.g.quest.on.toast?.(tx('Yakında teslimat adresi yok.','There is no address near here.'));
    else this.g.quest.on.toast?.(this.run.leg!.v.name+'  ·  '+tx('Sarsma, zamanında götür','Steady and on time'));
  }
  // ---- at a workbench
  private place(j:Bench){
    const g=this.g;
    if(j==='barista'){
      const r=g.rooms.shops[CAFE],w=(x:number,y:number,z:number)=>r.w(x,y,z);
      return {hero:w(-1.36,.02,-2.86),yaw:0,cam:w(.5,1.95,1.0),look:w(-1.45,.85,-2.35),fov:52,
        queue:[w(-1.95,0,-.98),w(-.75,0,1.9),w(-1.0,0,3.0)],away:w(.5,0,4.4),face:Math.PI};
    }
    const s=STANDS[j],y=g.hf.at(s.x,s.z),w=(x:number,h:number,z:number)=>{const p=at(j,x,z);return new THREE.Vector3(p.x,y+h,p.z);};
    if(j==='friet')return {hero:w(-.25,.2,.2),yaw:s.yaw,cam:w(1.5,1.95,4.1),look:w(-.45,1.0,.2),fov:47,
      queue:[w(-.9,0,1.95),w(-1.75,0,2.75),w(-2.7,0,3.1)],away:w(-5,0,6),face:s.yaw+Math.PI};
    return {hero:w(.42,.03,.12),yaw:s.yaw,cam:w(-1.9,1.9,4.1),look:w(.35,.55,.4),fov:47,
      queue:[w(1.75,0,1.75),w(2.7,0,2.5),w(3.4,0,3.4)],away:w(6,0,5),face:s.yaw+Math.PI};
  }
  begin(j:Bench){
    const g=this.g;
    if(!this.shift){this.home=g.player.pos.clone();this.back=g.player.yaw;}
    this.clear();this.job=j;this.up=0;
    const p=this.place(j),room={easy:1.5,normal:1.18,hard:1}[EASE.level],pace={easy:.72,normal:.88,hard:1}[EASE.level];
    const S=this.shift=new Shift(j,this.level(j),room,pace);
    if(g.player.biking)g.player.mount(false);
    g.player.teleport(p.hero,p.yaw);g.player.grounded=true;g.rig.view={cam:p.cam,look:p.look,fov:p.fov};
    const who=[...FOLK].filter(f=>f!=='nel').sort(()=>Math.random()-.5).slice(0,3);
    who.forEach((id,i)=>{const q=g.people.guest(id,'idle'),a=p.queue[i];this.actors.push({q,p:a.clone(),to:a.clone(),h:p.face,face:p.face,gone:false,rest:i?'idle2':'idle'});});
    S.on.wrong=()=>{g.snd?.turn();};
    S.on.next=()=>{g.snd?.click();if(S.phase==='order'&&S.k>0)this.advance(p.queue);};
    S.on.mark=m=>{g.player.interactT=.5;if(m>.8)g.snd?.note(660,.09,.7);else if(m>.4)g.snd?.note(440,.07,.5);else g.snd?.thud();this.on.mark?.(m);};
    S.on.served=(n,s)=>{
      this.reward(j,n,s);g.snd?.bank(s===3);
      const a=this.actors.find(b=>!b.gone);if(a){a.rest=s>1?'laugh':'talk';}
      this.on.store?.();
    };
    S.on.end=()=>{this.advance(p.queue);this.finished(j,S.pay.reduce((a,b)=>a+b,0));g.snd?.found();this.on.store?.();};
    this.on.open?.();
  }
  /** the customer who has been served walks off and the others move up */
  private advance(queue:THREE.Vector3[]){
    const a=this.actors.find(b=>!b.gone);if(a){a.gone=true;a.to.copy(this.place(this.job).away);}
    this.actors.filter(b=>!b.gone).forEach((b,i)=>{b.to.copy(queue[i]);if(!i)b.rest='idle';});
  }
  private reward(j:JobId,pay:number,s:number){
    const old=this.level(j);this.g.wallet.earn(pay*this.g.life.tip);this.tally[j].xp+=s;
    const now=this.level(j);if(now>old)this.up=now;
    if(this.title.startsWith(j+':')&&now>old)this.title=j+':'+now;
  }
  private finished(j:JobId,sum:number){const t=this.tally[j];t.n++;t.best=Math.max(t.best,sum);}
  again(){this.begin(this.job);}
  /** at any moment; what has been earned stays */
  leave(){
    if(!this.shift)return;
    const g=this.g;this.shift=null;this.clear();g.rig.view=null;
    if(this.home)g.player.teleport(this.home,this.back);
    this.home=null;this.on.close?.();this.on.store?.();
  }
  private clear(){const G=this.g.people.guests;for(const a of this.actors){const i=G.indexOf(a.q);if(i>=0)G.splice(i,1);}this.actors=[];}
  private hum=0;
  update(dt:number){
    this.run.update(dt);
    const S=this.shift;if(!S)return;
    S.update(dt);
    // the body stands still while the hands work; the player's own step is on hold meanwhile
    const P=this.g.player;P.interactT=Math.max(0,P.interactT-dt);P.anim=P.interactT>0||S.holding?'interact':'ground';
    if((this.hum-=dt)<0&&S.phase==='do'){
      const s=S.step;this.hum=.16;
      if(s.look==='fry')this.g.snd?.craft('fry',S.v);else if(s.look==='heat')this.g.snd?.craft('steam',S.v);
      else if(s.kind==='fill')this.g.snd?.craft('drip',S.v);
      else if(s.kind==='hold'&&S.holding)this.g.snd?.craft(this.job==='fiets'?'pump':'grind',S.v);
    }
    for(const a of this.actors){
      const dx=a.to.x-a.p.x,dz=a.to.z-a.p.z,d=Math.hypot(dx,dz),go=d>.06;
      if(go){const m=Math.min(d,1.25*dt);a.p.x+=dx/d*m;a.p.z+=dz/d*m;}
      const want=go?Math.atan2(dx,dz):a.face,turn=Math.atan2(Math.sin(want-a.h),Math.cos(want-a.h));
      a.h+=turn*(1-Math.exp(-dt*8));a.q.clip=go?'walk':a.rest;a.q.on=!(a.gone&&d<.1);
      a.q.m.copy(M.compose(a.p,Q.setFromAxisAngle(UP,a.h),ONE));
    }
  }
}
