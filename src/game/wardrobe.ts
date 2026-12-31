import {tx} from '../ui/text';
import type {Game} from './game';
import type {Night} from './night';

export const clothes=()=>[
  {name:tx('Fenerci','Lamplighter'),price:0,shop:-1},
  {name:tx('Dommel · Petrol yeşili trençkot','Dommel · Teal trench'),price:8,shop:1},
  {name:tx('Yağmur · Sarı reflektörlü mont','Rain · Yellow reflective shell'),price:14,shop:1},
  {name:tx('Strijp · Bordo ekose','Strijp · Oxblood check'),price:18,shop:0},
  {name:tx('Lichttoren · Gece mavisi ve altın','Lichttoren · Midnight and gold'),price:28,shop:0},
  {name:tx('Kempen · Kapitone kısa mont','Kempen · Short quilted jacket'),price:24,shop:1},
  {name:tx('Stratum · Kot ceket','Stratum · Denim jacket'),price:20,shop:1},
  {name:tx('Vestdijk · Deve tüyü palto','Vestdijk · Camel overcoat'),price:34,shop:0},
  {name:tx('Zeytin yeşili kısa ceket','Olive short jacket'),price:0,shop:-1},
  {name:tx('Balıksırtı gri palto','Grey herringbone overcoat'),price:0,shop:-1}
];

/** the colour of each coat on a chip */
export const COATS=[0x2f4a55,0x15514a,0xe0a516,0x6b1f2c,0x1b2850,0x1e1f22,0x34557d,0xb28a55,0x575c3d,0x77777a];

export class Wardrobe {
  constructor(private g:Game,private night:Night){}
  get flags(){return this.night.flags;}
  owned(i:number){return clothes()[i]?.price===0||this.flags.has('owned:'+i);}
  get wearing(){return this.flags.has('wear:none')&&this.g.life.wear.top?-1:Math.max(0,clothes().findIndex((_,i)=>this.owned(i)&&this.flags.has('wear:'+i)));}
  get balance(){return this.g.wallet.balance;}
  restore(){this.g.hero.coat.value=this.wearing;}
  label(){return tx('Gardırop','Wardrobe')+'   ·   €'+this.balance;}
  /** the window that shows the clothes; set by the interface */
  on:{open?:(shop:number)=>void}={};
  open(shop=-1){this.night.close();this.restore();this.g.rig.view=null;this.on.open?.(shop);}
  /** put on a coat, or none (-1) */
  wear(i:number){
    clothes().forEach((_,j)=>this.flags.delete('wear:'+j));this.flags.delete('wear:none');
    this.flags.add(i<0?'wear:none':'wear:'+i);this.restore();this.g.story.on.change?.();
  }
  buy(i:number){
    if(!this.owned(i)){if(this.balance<clothes()[i].price)return false;this.flags.add('owned:'+i);void this.balance;}
    this.wear(i);return true;
  }
}
