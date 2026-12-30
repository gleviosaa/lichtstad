import type {Game} from '../game/game';
import {clothes} from '../game/wardrobe';
import {JOBS,STEPS_XP} from '../game/orders';
import {jobName} from '../game/work';
import {destination,stores} from '../game/venues';
import {touchMode} from '../core/touch-mode';
import {tx} from './text';

export interface NextSave {/** no suggestions at all */off?:boolean;/** closed one by one */skip?:string[];walked?:boolean}
interface Tip {id:string;text:string;go?:()=>void}
export const NEXT_CSS=`
.nx{position:absolute;left:20px;bottom:calc(var(--keys,28px) + 28px);max-width:min(430px,calc(50vw - 150px));display:flex;align-items:center;gap:4px;padding:5px 5px 5px 14px;border-radius:9px;background:rgba(14,17,21,.74);font-size:14.5px;line-height:1.3;transition:opacity .3s}
.nx span{padding:4px 6px 4px 0}#ui .nx button{padding:6px 8px;border-radius:6px;white-space:nowrap;color:#ffd08a}#ui .nx button:hover{background:#ffffff1f}.nx kbd{margin-right:5px;font-size:12px}
.hud.imm .nx{opacity:0}.hud.imm.peek .nx:not(.off){opacity:1}
.t1 .nx{font-size:17px}.t2 .nx{font-size:19px}
@media(max-width:760px){.nx{max-width:70vw}}
#ui:has(.sw8:not(.off)) .nx{opacity:0!important;pointer-events:none}
.touch #ui .nx{left:var(--left);bottom:auto;max-width:min(330px,62vw);font-size:13px;padding:2px 2px 2px 10px}.touch #ui .nx button{min-height:44px;min-width:40px}
@media(max-height:500px){.touch #ui .nx{max-width:290px}}
`;
/** One line that says what could come next. It asks for nothing and can be closed. */
export class NextCard {
  root=document.createElement('div');private text=document.createElement('span');private way=document.createElement('button');private shut=document.createElement('button');
  private t=0;private tip:Tip|null=null;private far=0;private last={x:NaN,z:NaN};
  constructor(private g:Game,private save:NextSave,private store:()=>void,private goal:()=>HTMLElement|null){
    this.root.className='nx off';this.root.append(this.text,this.way,this.shut);
    this.way.onclick=()=>this.show();this.shut.onclick=()=>this.dismiss();
  }
  get off(){return !!this.save.off;}
  toggle(){this.save.off=!this.save.off;if(!this.save.off)this.save.skip=[];this.store();}
  private find():Tip|null{
    const g=this.g,W=g.work,w=g.night.wardrobe,F=g.story.flags,skip=this.save.skip??[];
    const list:(Tip|false)[]=[
      !this.save.walked&&!F.has('hello')&&{id:'walk',text:touchMode?tx('Sol çubukla yürü, ekranı kaydırarak etrafa bak','Walk with the left stick, swipe to look around'):tx('W A S D ile yürü, fareyle etrafa bak','Walk with W A S D, look around with the mouse')},
      !F.has('hello')&&{id:'talk',text:touchMode?tx('Nel’in yanına git ve Kullan’a dokun','Go up to Nel and tap Use'):tx('Nel’in yanına git ve E ile konuş','Go up to Nel and press E to talk'),go:()=>{const n=g.people.npc[0];if(n)g.route.pin={x:n.x,z:n.z,label:'Nel'};}},
      !W.shifts&&{id:'job',text:tx('İlk vardiyanı yap, kendi paranı kazan','Work your first shift and earn some money'),go:()=>W.guide('friet')},
      !clothes().some((_,i)=>i>0&&w.owned(i))&&this.coat(),
      this.other(),this.rise()
    ];
    return list.find((a):a is Tip=>!!a&&!skip.includes(a.id))||null;
  }
  private coat():Tip{
    const a=clothes()[1],gap=a.price-this.g.wallet.balance,go=()=>{this.g.route.pin=destination(stores[a.shop]);};
    return gap>0?{id:'coat',text:tx(`İlk ceketin için €${gap} daha kazan`,`Earn €${gap} more for your first coat`),go:()=>this.g.work.guide('board')}:{id:'coat',text:tx('Paran yetiyor: HEMA’dan ilk ceketini al','You can afford it: buy your first coat at HEMA'),go};
  }
  private other():Tip|false{
    const W=this.g.work,j=JOBS.find(a=>!W.tally[a].n);
    return JOBS.filter(a=>W.tally[a].n).length<2&&!!j&&{id:'other',text:tx('Başka bir işi dene: ','Try another job: ')+jobName(j),go:()=>W.guide(j)};
  }
  private rise():Tip|false{
    const W=this.g.work,j=[...JOBS].sort((a,b)=>W.tally[b].xp-W.tally[a].xp)[0];
    return W.level(j)===1&&{id:'rise',text:tx(`Kalfa ol: ${jobName(j)}, ${W.tally[j].xp} / ${STEPS_XP[2]} ★`,`Become a journeyman: ${jobName(j)}, ${W.tally[j].xp} / ${STEPS_XP[2]} ★`),go:()=>W.guide(j)};
  }
  show(){if(!this.visible||!this.tip?.go)return;this.tip.go();this.g.route.update(9,null);this.g.snd?.click();}
  dismiss(){if(!this.visible||!this.tip)return;(this.save.skip??=[]).push(this.tip.id);this.t=0;this.root.classList.add('off');this.store();this.g.snd?.click();}
  get visible(){return !this.root.classList.contains('off');}
  /** never during a riddle, a talk, a chase, a job or a ride */
  private get quiet(){
    const g=this.g,q=g.quest;
    // the search for the radio is played in the bicycle park below: up on the square nobody is searching yet
    const a=q.active,riddle=!!a&&!a.done&&!(a.kind==='find'&&g.hpos.y-a.start.y>2.5);
    return this.off||riddle||q.talking||!!q.focus||!!g.story.queue.length||g.police.state!=='off'||!!g.jobs.kind||g.work.run.active||g.drive.in||g.trip.riding||g.rooms.inside||g.rooms.busy||g.lampRun.n>0||g.player.gliding||g.night.active||!!g.tales.on||g.season.counting||!!g.route.pin;
  }
  update(dt:number,busy:boolean){
    const g=this.g,p=g.hpos;
    if(!this.save.walked){const d=Math.hypot(p.x-this.last.x,p.z-this.last.z);if(d<3)this.far+=d;this.last={x:p.x,z:p.z};if(this.far>18){this.save.walked=true;this.store();}}
    if((this.t-=dt)>0)return;this.t=.25;
    const a=busy||this.quiet?null:this.find();this.root.classList.toggle('off',!a);
    if(!a)return;
    this.tip=a;if(this.text.textContent!==a.text)this.text.textContent=a.text;
    const y=tx('Göster','Show'),x=tx('Kapat','Close');
    if(this.way.dataset.s!==y){this.way.dataset.s=y;this.way.innerHTML=touchMode?y:'<kbd>Y</kbd>'+y;this.shut.innerHTML=touchMode?'✕':'<kbd>⌫</kbd>'+x;this.shut.setAttribute('aria-label',x);}
    this.way.style.display=a.go?'':'none';
    if(touchMode){const o=this.goal(),h=o&&!o.classList.contains('off')?o.offsetTop+o.offsetHeight+8:64;this.root.style.top=h+'px';}
  }
}
