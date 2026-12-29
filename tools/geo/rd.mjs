// WGS84 <-> Dutch national grid (RD, EPSG:28992), Schreutelkamp & Strang van Hees polynomials (sub-metre)
const Kp=[[0,1,190094.945],[1,1,-11832.228],[2,1,-114.221],[0,3,-32.391],[1,0,-0.705],[3,1,-2.340],[1,3,-0.608],[0,2,-0.008],[2,3,0.148]];
const Lp=[[1,0,309056.544],[0,2,3638.893],[2,0,73.077],[1,2,-157.984],[3,0,59.788],[0,1,0.433],[2,2,-6.439],[1,1,-0.032],[0,4,0.092],[1,4,-0.054]];
export function toRD(lat,lon){const a=.36*(lat-52.15517440),b=.36*(lon-5.38720621);let x=155000,y=463000;for(const[p,q,k]of Kp)x+=k*a**p*b**q;for(const[p,q,k]of Lp)y+=k*a**p*b**q;return[x,y];}
// world: metres, x = east, z = south, true 1:1 scale. The tools work on a map that is symmetric about its own centre:
// MAP unset: the city (centre = world origin) · MAP=west: the 4 km strip with the airport · MAP=wide: both together, 12 km (roads only).
// SX is what has to be added to a world x to get the x on that map. merge.mjs puts city and strip together.
export const MAP=process.env.MAP||'city'; export const SX={city:0,west:6144,wide:2048}[MAP];
export const RD0=[161000-SX,383620]; export const HX={city:4096,west:2048,wide:6144}[MAP], HZ=3072; export const TILE=256;
export const toWorld=(rx,ry)=>[rx-RD0[0],RD0[1]-ry]; export const ll=(lat,lon)=>toWorld(...toRD(lat,lon));
export const BB=[RD0[0]-HX,RD0[1]-HZ,RD0[0]+HX,RD0[1]+HZ];
if(process.argv[1]?.endsWith('rd.mjs')){const P={plein18sept:[51.44160,5.47770],lichttoren:[51.44048,5.47452],witteDame:[51.43975,5.47474],blob:[51.44079,5.47598],church:[51.43686,5.47925],abbe:[51.43446,5.48183],station:[51.44302,5.48033],pins:[51.44528,5.48061],stadium:[51.44171,5.46739],klok:[51.44881,5.45783],evoluon:[51.44351,5.44686],hovenring:[51.43335,5.41925],genneper:[51.42307,5.47035],karpendonk:[51.45299,5.49837],vangogh:[51.45284,5.52765],collse:[51.44534,5.53802],stadswandel:[51.42632,5.48222],dejongh:[51.45754,5.44318],atlas:[51.4474,5.4865],regent:[51.43846,5.47431],vesteda:[51.43760,5.48241]};console.log('BB',BB);for(const k in P){const[w,z]=ll(...P[k]);console.log(k.padEnd(12),w.toFixed(0).padStart(6),z.toFixed(0).padStart(6),Math.abs(w)<HX-60&&Math.abs(z)<HZ-60?'':'OUT');}}
