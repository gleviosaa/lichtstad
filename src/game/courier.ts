import * as THREE from 'three';
import type {Game} from './game';
import {destination,distance,venues,type Venue} from './venues';
import {wage,stars} from './orders';
import {EASE} from './ease';
import {tx} from '../ui/text';

interface Leg {v:Venue;x:number;z:number;len:number;limit:number}
const REACH:[number,number][]=[[0,0],[190,420],[280,560],[360,720]];

/** Three parcels by bicycle to real addresses. In time is good, in time and in one piece is better. */
export class Courier {
  legs:Leg[]=[];k=0;t=0;care=1;pay:number[]=[];stars:number[]=[];level=1;
  private old:Game['route']['pin']=null;private at=new THREE.Vector3();private v=0;private hurt=0;private out=0;
  on:{pay?:(n:number,s:number)=>void;end?:(why:string,done:boolean)=>void}={};
  private heard=false;
  constructor(private g:Game){}
  /** a hard landing is felt by the parcel too; whoever listened before still does */
  private listen(){
    if(this.heard)return;this.heard=true;
    const P=this.g.player,land=P.on.land;
    P.on.land=(f:number)=>{land?.(f);if(this.active&&f>5.2)this.bump(Math.min(.35,(f-4)*.05));};
  }
  get active(){return this.k<this.legs.length;}
  get leg():Leg|undefined{return this.legs[this.k];}
  get line(){
    const a=this.leg;if(!a)return '';
    const s=Math.round(a.limit-this.t),late=s<0;
    return `${this.k+1} / ${this.legs.length}   ${late?tx('geç kaldın','late'):Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}   ${tx('Paket','Parcel')} %${Math.round(this.care*100)}`;
  }
  /** three different doors one after another, each a fair ride from the last */
  private plan(){
    const g=this.g,[lo,hi]=REACH[this.level],out:Leg[]=[];let p={x:g.hpos.x,z:g.hpos.z};
    for(let k=0;k<3;k++){
      const pool=venues.filter(v=>{const d=distance(v,p);return v.door&&d>lo*.75&&d<hi&&!out.some(o=>Math.hypot(o.x-v.door![0],o.z-v.door![1])<90);});
      let got:Leg|undefined;
      for(let n=0;n<14&&pool.length&&!got;n++){
        const v=pool.splice(Math.floor(Math.random()*pool.length),1)[0],d=destination(v),L=g.route.find(p.x,p.z,d.x,d.z,'bike');
        let len=0;for(let i=2;i<L.length;i+=2)len+=Math.hypot(L[i]-L[i-2],L[i+1]-L[i-1]);
        if(len<lo||len>hi*1.35||g.route.gap>28)continue;
        const slow={easy:1.5,normal:1.2,hard:1}[EASE.level];
        got={v,x:d.x,z:d.z,len,limit:Math.round((16+len/5.4)*slow/5)*5};
      }
      if(!got)return [];
      out.push(got);p=got;
    }
    return out;
  }
  start(level:number){
    this.level=level;const L=this.plan();if(!L.length)return false;
    this.listen();const g=this.g;this.old=g.route.pin&&!g.route.pin.job?g.route.pin:null;
    this.legs=L;this.k=0;this.pay=[];this.stars=[];this.next();
    g.scooters.end();if(!g.player.biking&&!g.rooms.inside)g.ride();
    return true;
  }
  private next(){
    this.t=0;this.care=1;this.out=0;this.hurt=1;this.at.copy(this.g.player.pos);
    const a=this.leg!;this.g.route.pin={x:a.x,z:a.z,label:a.v.name,job:true};this.g.route.update(9,null);
  }
  private bump(n:number){
    if(this.hurt>0||n<.02)return;this.hurt=.7;
    this.care=Math.max(0,this.care-n*(this.level===3?1.4:1));this.g.snd?.thud();
  }
  stop(why:string){
    if(!this.active)return;
    const done=false;this.legs=[];this.k=0;this.g.route.pin=this.old;this.g.route.update(9,null);this.on.end?.(why,done);
  }
  update(dt:number){
    const a=this.leg;if(!a)return;
    const g=this.g,P=g.player;
    if(g.drive.in||g.trip.riding){this.stop(tx('Paketler bisikletle gider. Tur bitti.','Parcels travel by bike. The round is over.'));return;}
    if(P.frozen||!g.input.enabled||g.rooms.busy){this.at.copy(P.pos);this.v=0;return;}
    const jump=this.at.distanceTo(P.pos);this.at.copy(P.pos);
    if(jump>22&&!g.rooms.inside){this.stop(tx('Yoldan ayrıldın. Paketler depoya döndü.','You left the road. The parcels went back.'));return;}
    this.t+=dt;this.hurt-=dt;
    const v=Math.hypot(P.vel.x,P.vel.z);
    // running into something takes the speed away within a single frame
    if(P.biking&&this.v-v>2.6)this.bump(.05+(this.v-v)*.03);
    this.v=v;
    if(this.t>a.limit*4+60){this.stop(tx('Alıcı beklemekten vazgeçti.','The customer gave up waiting.'));return;}
    const R=g.route;if(!R.pin?.job)R.pin={x:a.x,z:a.z,label:a.v.name,job:true};
    if(!g.rooms.inside&&Math.hypot(P.pos.x-a.x,P.pos.z-a.z)<4.5&&v<4.2&&P.grounded&&Math.abs(P.pos.y-g.hf.at(a.x,a.z))<3)this.drop(a);
  }
  private drop(a:Leg){
    const time=Math.max(0,Math.min(1,1-(this.t/a.limit-1)/.6)),q=.58*this.care+.42*time;
    const n=wage(q,this.level-1,this.level),s=stars(q);
    this.pay.push(n);this.stars.push(s);this.g.player.interactT=.6;this.on.pay?.(n,s);
    this.k++;
    if(this.active){this.next();return;}
    this.legs=[];this.k=0;this.g.route.pin=this.old;this.g.route.update(9,null);this.on.end?.('',true);
  }
}
