// Download a snapshot once. The browser never queries Overpass or sends player coordinates.
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { HX,HZ,TILE,ll } from './rd.mjs';
const query='[out:json][timeout:90][bbox:51.398,5.397,51.487,5.55];(nwr["shop"]["name"];nwr["amenity"~"^(restaurant|fast_food|cafe|pub|bar|ice_cream|food_court|cinema|theatre|arts_centre|library|pharmacy|bank|marketplace|fuel|music_venue|post_office|university|community_centre)$"]["name"];nwr["tourism"~"^(museum|attraction|hotel|hostel|gallery|zoo|theme_park)$"]["name"];nwr["leisure"~"^(park|sports_centre|fitness_centre|stadium|swimming_pool|nature_reserve|bowling_alley)$"]["name"];);out center; ';
const file=process.argv[2]||'.cache/venues.json';
if (!fs.existsSync(file)) {
  fs.mkdirSync('.cache',{recursive:true});
  execFileSync('curl',['-fSsG','https://overpass-api.de/api/interpreter','-H','User-Agent: Lichtstad/1.0 (github.com/gleviosaa/lichtstad)','--data-urlencode','data='+query,'-o',file]);
}
const data=JSON.parse(fs.readFileSync(file));
if(data.remark || data.elements.length<1000) throw Error(data.remark||'Incomplete snapshot');
const round=v=>Math.round(v*10)/10;
const venues=[];
for (const e of data.elements) {
  const {lat,lon}=e.center||e, [x,z]=ll(lat,lon), t=e.tags;
  const type=t.shop||t.amenity||t.tourism||t.leisure;
  if (Math.abs(x)>HX-2 || Math.abs(z)>HZ-2 || !type || /^(vacant|closed|no|disused|empty|abandoned|construction|proposed)$/.test(type) || t.access==='private'|| t.disused==='yes'||!t.name?.trim()) continue;
  const street=t['addr:street']||'', address=street?[street,t['addr:housenumber']].filter(Boolean).join(' '):'';
  const name=t.name.trim().replace(/\s+/g,' ');
  const cat=/^(restaurant|fast_food|cafe|pub|bar|ice_cream|food_court|bakery|coffee|pastry|confectionery)$/.test(type)?'eat':
    /^(cinema|theatre|arts_centre|library|music_venue|museum|gallery|attraction|university|zoo|theme_park)$/.test(type)?'arts':
    t.leisure?'green':t.shop?'shops':'other';
  const id=e.type[0]+e.id;
  const p={id,name,type,cat,address,x:round(x),z:round(z)};
  const existing=venues.find(q=>q.name.toLowerCase()===name.toLowerCase() && Math.hypot(q.x-x,q.z-z)<(address && q.address===address?50:20) && (!address||!q.address||q.address===address));
  if(existing){if(!existing.address)existing.address=address;continue}
  venues.push(p);
  p.sign=(!t.level||t.level.split(';').includes('0')) && !t.indoor && !['green','other'].includes(cat) && !['university','attraction','zoo','theme_park','mall','kiosk'].includes(type);
}
const cells=new Map(),cell=(x,z)=>Math.floor(x/32)+Math.floor(z/32)*1024;
for(const p of venues) if(p.sign) {
  for(const dx of [-32,0,32]) for(const dz of [-32,0,32]){
    const k=cell(p.x+dx,p.z+dz); if(!cells.has(k))cells.set(k,[]);cells.get(k).push(p);
  }
}
const options=[];
const ground=gunzipSync(fs.readFileSync('public/world/ids.bin'));
function material(x,z){
  return ground[Math.floor(x+HX)+Math.floor(z+HZ)*2*HX] || 0;
}
// Project OSM points to street-facing 3DBAG wall polygons, in the same local metres as the renderer.
for(const filename of fs.readdirSync('public/world/b').sort()){
  if(!filename.endsWith('.bin'))continue;
  const tile=filename.split('.')[0],[i,j]=tile.split('_').map(Number),tx=(i+.5)*TILE-HX,tz=(j+.5)*TILE-HZ;
  if(!venues.some(p=>p.sign&&Math.abs(tx-p.x)<230&&Math.abs(tz-p.z)<230))continue;
  const b=gunzipSync(fs.readFileSync('public/world/b/'+filename)),n=b.readUInt32LE(0);
  const pos=new Int16Array(b.buffer,b.byteOffset+8,n*4),a=b.subarray(8+n*8);
  const U=k=>a.readUInt16LE(k*16+4)*.01,V=k=>a.readUInt16LE(k*16+6)*.01-3;
  for(let k=0;k<n;){
    const start=k, offset=k*16,kind=pos[k*4+3],fl=a[offset+15],st=kind>>8;
    k++;
    if((kind&255)!==0||(fl&11)!==1||st===8||st>11)continue;
    const W=a.readUInt16LE(offset+8)*.01,H=a.readUInt16LE(offset+10)*.01;
    let lo=start,hi=start,low=V(start);
    while(k<n && pos[k*4+3]===kind && a.readUInt32LE(k*16)===a.readUInt32LE(offset)&&a.readUInt32LE(k*16+8)===a.readUInt32LE(offset+8)&&a[k*16+15]===fl){
      if(U(k)<U(lo))lo=k;if(U(k)>U(hi))hi=k;low=Math.min(low,V(k));k++;
    }
    const width=U(hi)-U(lo);
    if(width<2.8||H<2.75||low>.65)continue;
    const ux=(pos[hi*4]-pos[lo*4])*.01/width,uz=(pos[hi*4+2]-pos[lo*4+2])*.01/width;
    const ox=pos[lo*4]*.01+tx,oz=pos[lo*4+2]*.01+tz;
    if(Math.abs(Math.hypot(ux,uz)-1)>.01)continue;
    const fh=([3.45,2.95,2.85,2.75,2.85,3.05,4.6,3.35,0,4.4,3.6,2.62])[st];
    const h=st===10?3.6:H/Math.max(1,Math.min(Math.floor(H/2.63),Math.floor(H/fh+.35)));
    if(h<2.58)continue;
    const near=new Set();
    for(let d=0;d<=width+12;d+=12)for(const p of cells.get(cell(ox+ux*d,oz+uz*d))||[])near.add(p);
    if(process.env.DEBUG && ox>165&&ox<400&&oz>-35&&oz<86)console.log(tile,start,st,fl,[ox,oz,ox+ux*width,oz+uz*width,h].map(round));
    for(const p of near){
      const u=(p.x-ox)*ux+(p.z-oz)*uz,depth=(p.x-ox)*uz-(p.z-oz)*ux;
      if(u<-.7||u>width+.7||depth< -1.6||depth> (st===9?25:14))continue;
      if(st===9 && !/bijenkorf/i.test(p.name))continue;
      const mid=Math.min(width-1.42,Math.max(1.42,u)),x=ox+ux*mid,z=oz+uz*mid;
      // Look for a pavement on the public side, with a continuous building behind it.
      if(depth>2.5 && [1,2,3].some(t=>[1,2,3,4,5,6,18].includes(material(x+uz*depth*t/4,z-ux*depth*t/4))))continue;
      const out=[1.6,2.5,3.5,4.5,5.5].find(d=>[2,5,6,8,20].includes(material(x-uz*d,z+ux*d)));
      if(!out)continue;
      const score=Math.abs(depth)+Math.abs(u-mid)*1.3+(fl&16?0:1.9)+out*.25;
      options.push({p,tile,start,end:k,score,h,x:x-uz*out,z:z+ux*out,mid:mid+U(lo),a:U(lo),b:U(hi)});
    }
  }
}
const tiles={},assigned=new Set(),used=new Map(),names=[];
for(const o of options.sort((a,b)=>a.score-b.score)){
  const {p,tile,start,end,h,mid,a,b}=o,key=tile+':'+start;
  if(assigned.has(p))continue;
  const others=used.get(key)||[];
  const half=Math.min(5.2,mid-a-.1,b-mid-.1,...others.map(([u,r])=>Math.abs(mid-u)-r-.18));
  if(half<1.28)continue;
  others.push([mid,half]);used.set(key,others);
  let idx=names.indexOf(p.name);if(idx<0)idx=names.push(p.name)-1;
  (tiles[tile]??=[]).push([start,end,round(mid),round(half),round(h),idx,p.type]);
  assigned.add(p);p.door=[round(o.x),round(o.z)];
}
for(const p of venues){
  delete p.sign;
  if (p.door || p.cat==='green' && [5,8,11,14].includes(material(p.x,p.z))) continue;
  // Centres of malls, stations and other large buildings are often behind solid walls.
  search:for(let r=0;r<=85;r+=1.5)for(let k=0;k<32;k++){
    const a=k*Math.PI/16,x=round(p.x+r*Math.cos(a)),z=round(p.z+r*Math.sin(a));
    if([5,6,8,20].includes(material(x,z))){p.approach=[x,z];break search;}
  }
}
console.log(data.osm3s.timestamp_osm_base,venues.length,'places',assigned.size,'signs',names.length,'unique');
if(process.env.DEBUG)for(const p of venues)if(p.x>170&&p.x<410&&p.z>-30&&p.z<90)console.log(p.name,p.x,p.z,p.door);
if(names.length>2048)throw Error('Extend the sign atlas before importing');
fs.writeFileSync('src/world/venues.json',JSON.stringify({asOf:data.osm3s.timestamp_osm_base,venues,names,tiles})+'\n');
