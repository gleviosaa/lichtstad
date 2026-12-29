import {tx} from '../ui/text';
import type {Game} from './game';
import type {Night} from './night';
import type {Reply} from '../ui/conversation';

export const clothes=()=>[
  {name:tx('Fenerci','Lamplighter'),price:0,shop:-1},
  {name:tx('Dommel · Petrol yeşili trençkot','Dommel · Teal trench'),price:8,shop:1},
  {name:tx('Yağmur · Sarı reflektörlü mont','Rain · Yellow reflective shell'),price:14,shop:1},
  {name:tx('Strijp · Bordo ekose','Strijp · Oxblood check'),price:18,shop:0},
  {name:tx('Lichttoren · Gece mavisi ve altın','Lichttoren · Midnight and gold'),price:28,shop:0}
];

export class Wardrobe {
  constructor(private g:Game,private night:Night){}
  get flags(){return this.night.flags;}
  owned(i:number){return i===0||this.flags.has('owned:'+i);}
  get wearing(){return Math.max(0,clothes().findIndex((_,i)=>this.owned(i)&&this.flags.has('wear:'+i)));}
  get balance(){
    // Derive earnings from permanent progress. Loading a save or replaying a
    // conversation cannot pay out a second time.
    const jobs=this.g.jobs.tally;
    let n=12*(jobs.post.n+jobs.taxi.n);
    for(const f of this.flags){
      if(f.startsWith('tape:'))n+=8;
      if(f.startsWith('delivered:'))n+=12;
      if(f.startsWith('repair:'))n+=3;
      if(f.startsWith('animal:'))n+=2;
      if(f.startsWith('done:'))n+=5;
    }
    clothes().forEach((a,i)=>{if(this.owned(i))n-=a.price;});
    return n;
  }
  restore(){this.g.hero.coat.value=this.wearing;}
  label(){return tx('Gardırop','Wardrobe')+'   ·   €'+this.balance;}
  open(shop=-1){
    const n=this.night;
    this.restore();this.g.rig.view=null;
    const list:Reply[]=[];
    clothes().forEach((a,i)=>{
      if(shop===-1&&!this.owned(i)||shop!==-1&&a.shop!==shop&&i!==0)return;
      const price=this.owned(i)?(this.wearing===i?'✓ ':''):'€'+a.price+'  ';
      list.push([price+a.name,()=>this.fit(i,shop)]);
    });
    list.push([tx('Kapat','Close'),n.close]);
    n.talk(this.label(),shop===-1?
      tx('Kıyafetlerini burada değiştir. HEMA ve De Bijenkorf’ta yenilerini dene. Kaset başına €8, teslimat başına €12 kazan.','Change outfits here. Try new ones at HEMA and De Bijenkorf. Earn €8 per recording and €12 per delivery.'):
      tx('Ücretsiz dene. Yalnızca satın alırsan ödeme yaparsın.','Try on any coat. Only buying it spends your in-game euros.'),list);
  }
  private fit(i:number,shop:number){
    const n=this.night,a=clothes()[i],owned=this.owned(i),enough=this.balance>=a.price;
    this.g.hero.coat.value=i;
    const options:Reply[]=[];
    if(owned||enough)options.push([owned?tx('Giy','Wear'):tx('Satın al ve giy','Buy and wear')+' · €'+a.price,()=>{
      if(!this.owned(i)&&this.balance<a.price)return;
      this.flags.add('owned:'+i);
      clothes().forEach((_,j)=>this.flags.delete('wear:'+j));this.flags.add('wear:'+i);
      this.g.story.on.change?.();this.g.snd?.found();n.close();
    }]);
    options.push([tx('Geri','Back'),()=>this.open(shop)]);
    n.talk(this.label(),a.name+(!owned&&!enough?'  ·  '+tx('Eksik tutar','Still needed')+' €'+(a.price-this.balance):''),options);
  }
}
