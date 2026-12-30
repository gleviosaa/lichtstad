import { dayNumber, flightSlots } from './flight';
import { ENIGMAS } from './list';

export interface CollectionSave {
  moon?:string[];
  stamps?:Record<string,{day:number;count:number}>;
  companion?:string;
  routes?:Record<string,{day:number;path:number[]}>;
}
export class Collection {
  moon=new Set<string>();
  companion='';
  stamps:NonNullable<CollectionSave['stamps']>={};
  completed(id:string){return this.stamps[id]?.day===this.day;}
  record(id:string,day:number){
    const first=!this.moon.has(id),last=this.stamps[id];
    if(!last||last.day<day){
      this.stamps[id]={day,count:(last?.count??(first?0:1))+1};
    }
    if(this.routes[id]?.day===day)delete this.routes[id];
    this.moon.add(id);
    if(first&&!this.companion)this.companion='moon:'+id;
    return first;
  }
  routes:NonNullable<CollectionSave['routes']>={};
  private day=dayNumber();
  slots=flightSlots(this.day,ENIGMAS.length);
  refresh(day=dayNumber()){
    if(this.day===day)return false;
    this.day=day;this.slots=flightSlots(day,ENIGMAS.length);
    this.routes={};return true;
  }
  load(s:CollectionSave|undefined,done:Set<string>){
    this.refresh();
    this.moon=new Set(ENIGMAS.filter(e=>Array.isArray(s?.moon)&&s.moon.includes(e.id)).map(e=>e.id));
    this.routes={};
    this.stamps={};
    for(const id of this.moon){
      const stamp=s?.stamps?.[id];
      if(stamp&&Number.isInteger(stamp.day)&&Number.isSafeInteger(stamp.count)&&stamp.count>0)
        this.stamps[id]={day:stamp.day,count:stamp.count};
    }
    for(const slot of this.slots){
      const id=ENIGMAS[slot].id,r=s?.routes?.[id];
      if(r?.day===this.day&&Array.isArray(r.path))this.routes[id]={day:this.day,path:r.path.slice(0,20)};
    }
    const key=s?.companion??'';
    const allowed=typeof key==='string'&&(key.startsWith('moon:')?this.moon.has(key.slice(5)):done.has(key));
    this.companion=allowed?key:'';
  }
  save():CollectionSave{return {moon:[...this.moon],stamps:{...this.stamps},companion:this.companion,routes:{...this.routes}};}
}
