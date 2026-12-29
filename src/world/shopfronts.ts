// Vertex ranges refer to the unchanged public/world/b tiles. See tools/geo/venues.mjs.
import data from './venues.json';
export const labels = data.names;
export type Front = [start:number,end:number,center:number,halfWidth:number,height:number,label:number,type:string];
export const fronts = data.tiles as unknown as Record<string, Front[]>;
const palette=[0x243b38,0x263346,0x732f31,0xcabda3,0x2d2927,0x273b4e,0x5a402f,0xebe6d9];
const colors:Record<string,number>={'Pathé Eindhoven':0xffc129,'Vue':0x161b23,'Van Piere':0x223946,'Museumshop Philips Museum':0x164477,'Philips Museum':0x164477,'The Happiness Café':0x315e50,'HEMA':0xcd2328,'C&A':0x18283a,'De Bijenkorf':0x1d201f,'Albert Heijn':0x1183b7,'Primark':0x173842,"McDonald's":0x1a3b31,'Etos':0x164759,'Rituals':0x211e1a,'Bakkertje Bol':0x4c3022};
export function identity(label:number,type:string) {
  const name=labels[label];
  let hash=0; for(const c of name)hash=(Math.imul(hash,31)+c.charCodeAt(0))>>>0;
  const color=colors[name]??palette[hash%palette.length];
  const theatre=/^(cinema|theatre|arts_centre|museum|gallery)$/.test(type);
  const display=theatre||/bank|post_office|pharmacy|clinic|dentist|doctor|hotel|travel_agency|estate_agent|insurance|optician|laundry|dry_cleaning/.test(type)?5:
    /hairdresser|beauty|massage|tattoo/.test(type)?8:/bicycle|car_repair/.test(type)?9:/fast_food|food_court|seafood/.test(type)?10:/furniture|interior|bed$|kitchen|houseware|^art$|craft|second_hand/.test(type)?11:
    /clothes|shoes|fashion|department_store|tailor|sports/.test(type)?0:
    /books|stationery|library|newsagent/.test(type)?1:/bakery|pastry|confectionery/.test(type)?2:
    /electronics|mobile_phone|computer|camera/.test(type)?3:/florist|garden_centre|greengrocer/.test(type)?4:
    /restaurant|pub|bar|cafe|ice_cream/.test(type)?6:7;
  return {rgb:[color>>16,(color>>8)&255,color&255],display,hash,theatre};
}
