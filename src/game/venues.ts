import data from '../world/venues.json';
export type Venue = typeof data.venues[number];
export const venues: Venue[] = data.venues;
export const destination = (v:Venue) => {
  const [x,z]=v.door ?? v.approach ?? [v.x,v.z];
  return {x,z,venue:v.id};
};
export const distance = (v:Venue,p:{x:number;z:number})=>Math.hypot(v.x-p.x,v.z-p.z);
export const byId = new Map(venues.map(v=>[v.id,v]));
export const stores = ['n1886063306','n5827867061','n2765447117','n2749436856','n12408207505','n5229483504'].map(id=>byId.get(id)!);
export const fold = (s:string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/ı/g,'i').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const index = new Map(venues.map(v=>[v,fold([v.name,v.address,v.type].join(' '))]));
export function search(q:string,cat:string,p:{x:number;z:number}) {
  const terms=fold(q).split(' ');
  return (cat==='story'?stores:venues).filter(v=>(!cat||cat==='story'||cat===v.cat)&&terms.every(t=>index.get(v)!.includes(t)))
    .sort((a,b)=>cat==='story'?0:distance(a,p)-distance(b,p));
}
