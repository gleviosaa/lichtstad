import {tx} from '../ui/text';

export type Bench='barista'|'friet'|'fiets';
export type JobId=Bench|'koerier';
export const JOBS:JobId[]=['barista','friet','fiets','koerier'];

/**
 * One thing the player does by hand.
 * fill: rises by itself, stop it in the zone. swing: goes to and fro, stop it in the zone.
 * hold: rises while held, let go in the zone. pick: choose what was ordered.
 * keys: left and right in the order shown. turn: adjust to the middle, then confirm.
 */
export interface Step {
  kind:'fill'|'swing'|'hold'|'pick'|'keys'|'turn';
  title:string; act?:string;
  /** 0..1 */ zone?:[number,number];
  /** seconds from 0 to 1 */ time?:number;
  options?:string[]; answer?:number;
  /** length of a key sequence */ n?:number;
  look?:'fry'|'heat';
  read?:(v:number)=>string;
  /** seconds a calm player needs */ par:number;
}
export interface Order {name:string;level:number;steps:Step[];/** extra euros */ plus:number}
type R=()=>number;
const any=<T>(a:T[],r:R)=>a[Math.min(a.length-1,Math.floor(r()*a.length))];

function coffee(level:number,r:R):Order{
  const cups=[tx('Küçük fincan','Small cup'),tx('Geniş fincan','Wide cup'),tx('Uzun bardak','Tall glass')];
  // name, level, cup, grind, shot, milk (none, warm, hot)
  const menu:[string,number,number,number,number,number][]=[
    ['Espresso',1,0,.72,.42,0],['Cappuccino',1,1,.68,.46,.66],['Latte',1,2,.62,.5,.6],
    ['Cortado',2,0,.7,.46,.52],['Flat white',2,1,.74,.62,.56],['Ristretto',3,0,.84,.3,0],['Latte macchiato',3,2,.6,.55,.72]
  ];
  const m=any(menu.filter(a=>a[1]<=level),r),[name,lv,cup,grind,shot,milk]=m;
  const steps:Step[]=[
    {kind:'pick',title:name+tx(' hangi bardağa gider?',': which cup?'),options:cups,answer:cup,par:4},
    {kind:'hold',title:tx('Çekirdeği öğüt','Grind the beans'),act:tx('Basılı tut, çizgide bırak','Hold, let go in the band'),zone:[grind-.07,grind+.07],time:4.6,read:v=>Math.round(v*22)+' g',par:6},
    {kind:'turn',title:tx('Kahveyi düz bastır','Tamp the coffee level'),act:tx('Bastır','Tamp'),zone:[.44,.56],par:7},
    {kind:'fill',title:tx('Kahveyi demle','Pull the shot'),act:tx('Durdur','Stop'),zone:[shot-.06,shot+.06],time:9,read:v=>Math.round(v*60)+' ml',par:8}
  ];
  if(milk)steps.push({kind:'fill',title:tx('Sütü köpürt','Froth the milk'),act:tx('Çubuğu çek','Lift the wand'),zone:[milk-.05,milk+.05],time:8,look:'heat',read:v=>Math.round(5+v*90)+' °C',par:8},
    {kind:'swing',title:tx('Sütü ince ince dök','Pour the milk in a thin stream'),act:tx('Dök','Pour'),zone:[.42,.58],time:1.9,par:6});
  return {name,level:lv,steps,plus:lv-1};
}
function fries(level:number,r:R):Order{
  const sizes=[tx('Küçük','Small'),tx('Orta','Medium'),tx('Büyük','Large')];
  const sauces:[string,number][]=[[tx('Mayonez','Mayonnaise'),1],[tx('Ketçap','Ketchup'),1],[tx('Köri ketçap','Curry ketchup'),1],[tx('Fıstık sosu','Peanut sauce'),2],['Joppiesaus',2],['Speciaal',3],['Samurai',3]];
  const known=sauces.filter(a=>a[1]<=level),want=any(known,r),size=Math.min(2,Math.floor(r()*3));
  const others=known.filter(a=>a!==want).sort(()=>r()-.5).slice(0,3),shelf=[want,...others].sort(()=>r()-.5);
  const load=size*.05;
  return {name:sizes[size]+' · '+want[0],level:want[1],plus:want[1]-1,steps:[
    {kind:'pick',title:tx('Külahın boyunu seç','Choose the cone'),options:sizes,answer:size,par:4},
    {kind:'fill',title:tx('İlk kızartma, 150 °C: yumuşasın, renk almasın','First fry, 150 °C: soft, still pale'),act:tx('Sepeti kaldır','Lift the basket'),zone:[.42+load,.56+load],time:12,look:'fry',read:v=>Math.round(v*8)+tx(' dk',' min'),par:10},
    {kind:'keys',title:tx('Sepeti salla, dinlendir','Shake the basket and let them rest'),n:5+level,par:7},
    {kind:'fill',title:tx('İkinci kızartma, 180 °C: altın sarısı','Second fry, 180 °C: golden'),act:tx('Sepeti kaldır','Lift the basket'),zone:[.62,.74],time:8,look:'fry',read:v=>Math.round(v*240)+tx(' sn',' s'),par:9},
    {kind:'swing',title:tx('Tuzu eşit serp','Salt them evenly'),act:tx('Serp','Shake'),zone:[.41,.59],time:1.8,par:6},
    {kind:'pick',title:tx('Sosu ekle','Add the sauce'),options:shelf.map(a=>a[0]),answer:shelf.indexOf(want),par:4}
  ]};
}
function repair(level:number,r:R):Order{
  const leak=.2+r()*.6,mid=.3+r()*.4;
  const tyre:Step[]=[
    {kind:'swing',title:tx('Lastiği suda çevir, kabarcığı yakala','Turn the tube in water and catch the bubbles'),act:tx('Yamayı bas','Press the patch on'),zone:[leak-.07,leak+.07],time:2.3,par:9},
    {kind:'hold',title:tx('Lastiği şişir','Pump the tyre'),act:tx('Basılı tut, çizgide bırak','Hold, let go in the band'),zone:[.66,.8],time:6,read:v=>(v*5.5).toFixed(1)+' bar',par:8}
  ];
  const chain:Step={kind:'keys',title:tx('Zinciri dişlere sırayla oturt','Walk the chain onto the teeth'),n:7+level,par:9};
  const brake:Step={kind:'turn',title:tx('Fren pabuçlarını ortala','Centre the brake pads'),act:tx('Sık','Tighten'),zone:[mid-.045,mid+.045],par:8};
  const gears:Step={kind:'turn',title:tx('Vites telini ayarla','Tune the gear cable'),act:tx('Sık','Tighten'),zone:[1-mid-.035,1-mid+.035],par:8};
  const rim:Step={kind:'swing',title:tx('Yalpalayan jantı doğrult','True the wobbling rim'),act:tx('Teli ger','Tighten the spoke'),zone:[.45,.55],time:1.5,par:6};
  const list:Order[]=[
    {name:tx('Patlak lastik ve gevşek fren','Flat tyre and a loose brake'),level:1,plus:0,steps:[...tyre,brake]},
    {name:tx('Atmış zincir ve patlak lastik','Chain off and a flat tyre'),level:1,plus:0,steps:[chain,...tyre]},
    {name:tx('Atmış zincir ve gıcırdayan fren','Chain off and a squeaking brake'),level:1,plus:0,steps:[chain,brake,tyre[1]]},
    {name:tx('Vites atlıyor','The gears skip'),level:2,plus:1,steps:[chain,gears,brake]},
    {name:tx('Kaldırıma çarpmış teker','Wheel that met a kerb'),level:3,plus:2,steps:[rim,...tyre,brake]}
  ];
  const bell:Step={kind:'swing',title:tx('Tekeri çevir, zili dene','Spin the wheel and try the bell'),act:tx('Zili çal','Ring the bell'),zone:[.42,.58],time:1.7,par:6};
  const job=any(list.filter(a=>a.level<=level),r);
  const tools=[tx('Lastik levyesi','Tyre lever'),tx('Zincir aleti','Chain tool'),tx('Tel anahtarı','Spoke key')],first=job.steps[0];
  const tool:Step={kind:'pick',title:tx('İlk iş için hangi alet?','Which tool comes first?'),options:tools,answer:first===rim?2:first===chain?1:0,par:4};
  const oil:Step={kind:'fill',title:tx('Zinciri yağla, damlatma','Oil the chain without a drip'),act:tx('Yağdanlığı çek','Lift the oil can'),zone:[.6,.74],time:7.5,read:v=>Math.round(v*12)+tx(' damla',' drops'),par:7};
  return {...job,steps:[tool,...job.steps,oil,bell]};
}
export const order=(b:Bench,level:number,r:R=Math.random):Order=>b==='barista'?coffee(level,r):b==='friet'?fries(level,r):repair(level,r);

/** 0..1 for a needle that stopped at v */
export function aim(v:number,[lo,hi]:[number,number],room=1){
  const half=(hi-lo)/2*room,d=Math.abs(v-(lo+hi)/2);
  return d<=half?1-.12*d/half:Math.max(0,.75*(1-(d-half)/.2));
}

/** the three trades grades; index 0 is unused */
export const RANK=()=>['',tx('Çırak','Apprentice'),tx('Kalfa','Journeyman'),tx('Usta','Master')];
export const STEPS_XP=[0,0,15,45];
export const rank=(xp:number)=>xp>=STEPS_XP[3]?3:xp>=STEPS_XP[2]?2:1;
const MULT=[0,1,1.15,1.3];
/** q: 0..1 for the work, plus: what the order is worth on top */
export const wage=(q:number,plus:number,level:number)=>Math.max(1,Math.round((1.2+2.5*q+.6*plus)*MULT[level]));
export const stars=(q:number)=>q>=.84?3:q>=.6?2:q>=.3?1:0;

/** What happens at the workbench. No screen and no 3D in here, so it can be tested on its own. */
export class Shift {
  k=-1;i=0;v=0;t=0;mark=0;miss=0;keys:number[]=[];at=0;holding=false;
  phase:'order'|'do'|'show'|'served'|'end'='order';
  now!:Order;pay:number[]=[];stars:number[]=[];marks:number[]=[];
  readonly N=3;
  private dir=1;private vel=0;private push=0;private wait=0;private age=0;
  on:{mark?:(m:number)=>void;wrong?:()=>void;served?:(pay:number,stars:number)=>void;end?:()=>void;next?:()=>void}={};
  /** room: width of the good zone. pace: speed of everything that moves by itself */
  constructor(readonly bench:Bench,readonly level:number,private room=1,private pace=1,private r:R=Math.random){this.next();}
  get step(){return this.now.steps[this.i];}
  get zone():[number,number]{const [a,b]=this.step.zone!,m=(a+b)/2,h=(b-a)/2*this.room;return [Math.max(0,m-h),Math.min(1,m+h)];}
  /** where the needle is drawn: an adjusting hand is never quite still */
  get needle(){return this.step.kind==='turn'?Math.max(0,Math.min(1,this.v+.035*Math.sin(this.age*2.6))):this.v;}
  private next(){
    this.k++;
    if(this.k>=this.N){this.phase='end';this.on.end?.();return;}
    const last=this.now?.name;
    for(let n=0;n<6;n++){this.now=order(this.bench,this.level,this.r);if(this.now.name!==last)break;}
    this.phase='order';this.marks=[];this.t=0;this.i=0;this.on.next?.();
  }
  private open(){
    const s=this.step;this.phase='do';this.v=this.vel=this.push=this.miss=this.at=this.age=0;this.dir=1;this.holding=false;this.wait=0;
    if(s.kind==='turn')this.v=this.r()<.5?.08:.92;
    if(s.kind==='keys')this.keys=Array.from({length:s.n!},()=>this.r()<.5?-1:1);
  }
  start(){if(this.phase==='order')this.open();}
  private score(m:number){
    this.mark=Math.max(0,Math.min(1,m));this.marks.push(this.mark);this.phase='show';this.wait=.75;this.holding=false;this.on.mark?.(this.mark);
  }
  press(){
    if(this.phase==='order'){this.start();return;}
    if(this.phase!=='do')return;
    const s=this.step;
    if(s.kind==='hold'){this.holding=true;return;}
    // an accidental second press right after the step appears is not an answer
    if(s.kind==='fill'||s.kind==='swing'||s.kind==='turn'){if(this.age>.35)this.score(aim(this.needle,s.zone!,this.room));}
  }
  release(){if(this.phase==='do'&&this.step.kind==='hold'&&this.holding){this.holding=false;if(this.v>.03)this.score(aim(this.v,this.step.zone!,this.room));}}
  choose(i:number){
    if(this.phase!=='do'||this.step.kind!=='pick'||i<0||i>=this.step.options!.length)return;
    if(i===this.step.answer)this.score(1-.4*this.miss);else{this.miss++;this.on.wrong?.();}
  }
  /** left and right: a key of a sequence, or the direction of an adjustment (0 lets go) */
  side(d:number,down=true){
    if(this.phase!=='do')return;
    if(this.step.kind==='turn'){this.push=down?d:0;return;}
    if(this.step.kind!=='keys'||!down)return;
    if(this.keys[this.at]===d){if(++this.at>=this.keys.length)this.score(1-.2*this.miss);else this.on.next?.();}
    else{this.miss++;this.on.wrong?.();}
  }
  update(dt:number){
    if(this.phase==='show'||this.phase==='served'){
      if((this.wait-=dt)>0)return;
      if(this.phase==='served'){this.next();return;}
      if(++this.i<this.now.steps.length){this.open();return;}
      this.i--;this.serve();return;
    }
    if(this.phase!=='do')return;
    this.t+=dt;this.age+=dt;
    const s=this.step,dv=dt*this.pace/(s.time??1);
    if(s.kind==='fill'||s.kind==='hold'&&this.holding){this.v+=dv;if(this.v>=1){this.v=1;this.score(0);}}
    else if(s.kind==='swing'){this.v+=dv*this.dir;if(this.v>1){this.v=2-this.v;this.dir=-1;}if(this.v<0){this.v=-this.v;this.dir=1;}}
    else if(s.kind==='turn'){this.vel+=(this.push*1.5-this.vel*3.2)*dt;this.v=Math.max(0,Math.min(1,this.v+this.vel*dt));}
  }
  /** care counts for more than speed */
  get quality(){
    const care=this.marks.reduce((a,b)=>a+b,0)/Math.max(1,this.marks.length),par=this.now.steps.reduce((a,s)=>a+s.par,0)*Math.max(1,1/this.pace);
    return .72*care+.28*Math.max(0,Math.min(1,1-(this.t/par-1)/1.5));
  }
  private serve(){
    const q=this.quality,p=wage(q,this.now.plus,this.level),s=stars(q);
    this.pay.push(p);this.stars.push(s);this.phase='served';this.wait=2.4;this.on.served?.(p,s);
  }
}
