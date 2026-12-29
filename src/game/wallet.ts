import type {Game} from './game';
import {clothes} from './wardrobe';

export interface WalletSave {cash:number;paid:Record<string,number>}
/** In-game euros for every kind of permanent progress. */
const RATE:Record<string,number>={round:12,tape:8,delivered:12,repair:3,animal:2,done:5};

/**
 * The one purse of the game. Rewards that belong to permanent progress are paid by
 * comparing how much of it there is with how much was paid before. Loading a save,
 * replaying a talk or opening a save from before the purse existed can therefore
 * never pay for the same thing twice.
 */
export class Wallet {
  cash=0;
  private paid:Record<string,number>={};
  private ready=false;
  constructor(private g:Game){}
  private counts(){
    const T=this.g.jobs.tally,n:Record<string,number>={round:T.post.n+T.taxi.n,clothes:0};
    for(const f of this.g.story.flags){const k=f.slice(0,f.indexOf(':'));if(k in RATE)n[k]=(n[k]??0)+1;}
    clothes().forEach((a,i)=>{if(this.g.story.flags.has('owned:'+i))n.clothes+=a.price;});
    return n;
  }
  /** call once the story and the side jobs have been read from the save */
  load(s?:Partial<WalletSave>){
    const old=s&&Number.isFinite(s.cash)&&s.paid&&typeof s.paid==='object'?s:null;
    this.cash=old?Math.max(0,Math.round(old.cash!)):0;
    this.paid=old?{...old.paid}:{};
    this.ready=true;this.settle();
  }
  save():WalletSave|undefined{if(!this.ready)return undefined;this.settle();return {cash:this.cash,paid:{...this.paid}};}
  settle(){
    if(!this.ready)return;
    const n=this.counts();
    for(const k in n){
      const d=n[k]-(Number.isFinite(this.paid[k])?this.paid[k]:0);
      if(d<=0)continue;
      this.cash+=k==='clothes'?-d:d*RATE[k];this.paid[k]=n[k];
    }
    if(this.cash<0)this.cash=0;
  }
  get balance(){this.settle();return this.cash;}
  /** wages: paid the moment a customer is served, and saved with it */
  earn(n:number){this.settle();this.cash+=Math.max(0,Math.round(n));}
  /** false when there is not enough; then nothing happens */
  spend(n:number){this.settle();n=Math.max(0,Math.round(n));if(this.cash<n)return false;this.cash-=n;return true;}
}
