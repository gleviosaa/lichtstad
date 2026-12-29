import { statueAt } from '../world/statues';
import { P } from '../world/props';
import { ST } from '../world/field';
import { NX,HX,HZ,TILE } from '../render/globals';
import { tx } from '../ui/text';
import type { Game } from './game';
import type { Night } from './night';

const streetProps=new Set<number>([P.lamp,P.bench,P.picnic,P.bikes,P.art,P.box]);
type Spot={x:number;y:number;z:number;type:number};
export class StreetLife {
  private cache:Spot[]=[];
  private refresh=-1;
  private x=Infinity;
  private z=Infinity;
  constructor(private g:Game,private night:Night){}
  setTime!:(h:number)=>void;
  private scan(){
    const g=this.g,h=g.hpos;
    if(g.clock<this.refresh&&Math.hypot(h.x-this.x,h.z-this.z)<6)return;
    this.refresh=g.clock+.8;this.x=h.x;this.z=h.z;
    this.cache.length=0;
    for(const prop of g.city.props){
      if(!streetProps.has(prop.t))continue;
      for(let j=Math.floor((h.z+HZ-12)/TILE);j<=Math.floor((h.z+HZ+12)/TILE);j++)
        for(let i=Math.floor((h.x+HX-12)/TILE);i<=Math.floor((h.x+HX+12)/TILE);i++){
          const a=prop.f.tiles.get(j*NX+i);if(!a)continue;
          for(let o=0;o<a.length;o+=ST)if(Math.abs(a[o]-h.x)<12&&Math.abs(a[o+2]-h.z)<12)
            this.cache.push({x:a[o],y:a[o+1],z:a[o+2],type:prop.t});
        }
    }
  }
  prompt(){
    const g=this.g,n=this.night,p=g.hpos;
    if(g.rooms.busy||g.trip.riding||!g.player.grounded||g.player.swim||g.player.moves.hang)return null;
    this.scan();
    let near:Spot|undefined,dist=2.35;
    for(const v of this.cache){
      const d=Math.hypot(v.x-p.x,v.z-p.z);
      if(d<dist&&Math.abs(v.y-p.y)<1.55){near=v;dist=d;}
    }
    if(!near)return null;
    const {x,y,z,type}=near;
    const id=Math.round(x*2)+','+Math.round(z*2);
    const flag='repair:'+id,done=n.flags.has(flag);
    const bench=type===P.bench||type===P.picnic;
    const text=bench?tx('Dinlen','Take a break'):type===P.bikes?tx('Bisiklete bin','Take your bike'):
      type===P.art?tx('Heykeli incele','Study the sculpture'):done?tx('Bağlantıyı kontrol et','Check connection'):
      type===P.box?tx('Panoyu onar · €3','Service cabinet · €3'):tx('Lambayı onar · €3','Service streetlight · €3');
    if(!g.input.enabled||!g.input.hit('KeyE'))return text;
    g.player.yaw=Math.atan2(x-p.x,z-p.z);g.player.interactT=.48;
    if(bench){
      const rest=(h:number)=>{this.setTime(h);g.player.moves.refill();n.close();};
      n.talk(text,tx('Biraz soluklan. Ne zamana kadar bekleyeceksin?','Catch your breath. When would you like to set off?'),[
        [tx('Sabah','Morning')+' 08.00',()=>rest(8)],[tx('Akşam','Evening')+' 19.30',()=>rest(19.5)],
        [tx('Gece','Night')+' 23.00',()=>rest(23)],[tx('Kalk','Leave'),n.close]]);
    }else if(type===P.bikes)g.player.mount();
    else if(type===P.art){
      const key='art:'+id;
      if(!n.flags.has(key)){n.flags.add(key);g.story.on.change?.();g.snd?.found();}
      const count=[...n.flags].filter(f=>f.startsWith('art:')).length,who=statueAt(x,z);
      n.talk((who?who.name:tx('Açık hava koleksiyonu','Public art'))+'  ·  '+count,who?tx(who.tr,who.en):tx('Eserin konumu günlüğüne işlendi. Işığın gün içinde nasıl değiştiğine bak.','Added to your sculpture count. Watch how the shadows change with the time of day.'),[
        [tx('Akşam ışığında gör','View at dusk'),()=>{this.setTime(19);n.close();}],[tx('Devam et','Continue'),n.close]]);
    }else if(done)g.quest.on.toast?.(tx('Bağlantı sağlam.','Connection stable.'));
    else{
      const answer=Math.abs(Math.round(x*2)+Math.round(z*2))%3;
      const lines=[tx('Bakır','Copper'),tx('Gümüş','Silver'),tx('Altın','Gold')];
      const link=(i:number)=>{
        if(i!==answer){g.snd?.click();g.quest.on.toast?.(tx('Sinyal yok. Tekrar dene.','No signal. Try again.'));n.close();return;}
        if(!n.flags.has(flag)){n.flags.add(flag);g.story.on.change?.();}
        g.snd?.found();g.fx.burst(x,y+1.55,z,22,0xffbc53,2);g.fx.ring(x,y,z,1.3,0xffd691);
        n.close();g.quest.on.toast?.(tx('Hat onarıldı','Circuit restored')+'  ·  +€3  ·  €'+n.wardrobe.balance);
      };
      n.talk(text,tx('Sembolü eksik olan hattı seç. Bakır ●  Gümüş ▲  Altın ◆','Find the missing symbol. Copper ●   Silver ▲   Gold ◆')+'    /    '+['▲ ◆','● ◆','● ▲'][answer],lines.map((l,i)=>[l,()=>link(i)]));
    }
    return text;
  }
}
