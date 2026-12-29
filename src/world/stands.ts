import * as THREE from 'three';
import {Geo,archMat} from './geo';
import {bikeGeo,type LampMap} from './props';
import {Faces,printMat,CELL} from './prints';
import {lettering} from './landmarks';
import type {Heightfield} from './heightfield';
import type {Physics} from '../game/physics';

/** Workplaces on 18 Septemberplein. Imagined, but built from what stands on any Dutch market square. */
export const STANDS={
  board:{x:296.2,z:22.6,yaw:.95},
  friet:{x:283.2,z:27.4,yaw:Math.PI/2},
  fiets:{x:284.4,z:46.4,yaw:Math.PI},
  koerier:{x:299.4,z:47.6,yaw:Math.PI}
};
export type Stand=keyof typeof STANDS;
/** a point given in the frame of a stand: x to its right, z out of its front */
export function at(s:Stand,x:number,z:number){
  const q=STANDS[s],a=Math.cos(q.yaw),b=Math.sin(q.yaw);
  return {x:q.x+x*a+z*b,z:q.z-x*b+z*a};
}
/** passers-by walk round these */
export const keepClear=()=>(Object.keys(STANDS) as Stand[]).map(k=>({...at(k,0,k==='board'?.6:1.1),r:k==='friet'?3.4:2.6}));
const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
const GREEN=0x1f4a3a,CREAM=0xefe6d2,STEEL=0xb9bfc1,DARK=0x2b2f31;

function board(g:Geo,f:Faces){
  g.use('wood',0x7a573a);
  for(const s of [-1,1]){g.box(s*1.12,0,0,.11,2.42,.11,{bevel:.012});g.box(s*1.12,0,0,.2,.1,.36,{bevel:.012});}
  g.box(0,.82,0,2.14,1.34,.06);
  g.use('wood',0x5d412b);g.box(0,2.16,0,2.3,.09,.13);g.box(0,.76,0,2.3,.08,.13);
  g.solid=false;
  // cork, a small pitched roof and a shelf for leaflets
  g.use('plaster',0xb08a5c);g.box(0,.86,.034,2.08,1.26,.012);
  g.use('metal',GREEN);
  for(const s of [-1,1])g.with(0,2.47,s*.15,0,()=>g.box(0,0,0,2.6,.026,.38),s*.46);
  g.use('metal',STEEL);
  const paper=(x:number,y:number,w:number,h:number,cell:number,tilt:number,two=false)=>{
    const c=Math.cos(tilt),s=Math.sin(tilt),p=(u:number,v:number):[number,number,number]=>[x+u*c-v*s,y+u*s+v*c,.047];
    f.quad(p(-w/2,-h/2),p(w/2,-h/2),p(w/2,h/2),p(-w/2,h/2),cell,{h:two?2:1,gloss:.6});
    g.with(x-Math.sin(tilt)*h*.46,y+h*.46,.05,0,()=>g.sphere(0,0,0,.011,6));
  };
  paper(-.78,1.5,.42,.84,CELL.poster+3,.02,true);
  paper(-.28,1.56,.4,.8,CELL.poster+2,-.03,true);
  paper(.74,1.5,.4,.8,CELL.poster+4,.025,true);
  // handwritten job cards
  const card=(x:number,y:number,c:number,r:number)=>g.with(x,y,.044,0,()=>{
    g.use('plaster',c);g.box(0,0,0,.27,.2,.004);
    g.use('plaster',0x39424a);for(let i=0;i<4;i++)g.box(-.02+(i&1)*.012,.035+i*.036,.003,.19-(i%3)*.03,.007,.002);
    g.use('metal',0xc0392b);g.sphere(0,.185,.006,.011,6);
  },0,r);
  card(.2,1.72,0xf6efd9,.04);card(.2,1.44,0xf3d98a,-.05);card(.22,1.17,0xd6e7ee,.03);card(-.12,.92,0xf6efd9,-.03);card(.62,.9,0xf0c8b4,.05);
  g.solid=true;
}

function friet(g:Geo){
  // steel wagon with timber skirting, open to the front; the cook stands inside
  g.use('metal',DARK);g.box(0,0,0,3.6,.14,2.3);
  g.use('zinc',0x9aa1a3);g.box(0,.14,-.05,3.44,.03,2.1);
  const slats=(x:number,z:number,w:number,yaw:number)=>g.with(x,.14,z,yaw,()=>{
    g.use('wood',GREEN);g.box(0,0,0,w,.92,.07);
    g.solid=false;for(let i=0;i<w/.12-1;i++){g.use('wood',i%2?0x1c4435:0x235442);g.box(-w/2+.07+i*.12,.03,.04,.108,.86,.016);}
    g.use('metal',CREAM);g.box(0,.42,.055,w,.045,.01);g.solid=true;
  });
  slats(0,1.08,3.6,0);slats(-1.77,0,2.16,-Math.PI/2);slats(1.77,0,2.16,Math.PI/2);
  g.use('plaster',CREAM);g.box(0,.14,-1.11,3.6,2.36,.07);
  for(const s of [-1,1]){
    g.use('metal',GREEN);g.box(s*1.75,1.06,1.06,.09,1.44,.09);g.box(s*1.75,1.06,-1.06,.09,1.44,.09);
    g.use('plaster',CREAM);g.box(s*1.77,1.06,-.55,.05,1.44,1.0);
  }
  g.use('metal',GREEN);g.box(0,2.5,0,3.78,.1,2.5,{bevel:.03});g.use('zinc',0x8d9496);g.box(0,2.6,0,3.6,.05,2.3);
  // counter with a rounded steel edge
  g.use('zinc',0xc9ced0);g.box(0,1.06,1.12,3.5,.05,.62,{bevel:.014});
  g.solid=false;
  // striped awning
  for(let i=0;i<18;i++){
    g.use('leather',i%2?CREAM:0xa8322a);const x=-1.8+(i+.5)*.2;
    g.with(x,2.42,1.62,0,()=>g.box(0,-.012,0,.2,.018,.92),.36);
    g.box(x,2.12,2.045,.2,.14,.012);
  }
  g.use('metal',STEEL);for(const s of [-1,1])g.strut(V(s*1.72,1.95,1.1),V(s*1.72,2.2,2.02),.012,8);
  // back wall: tiles, shelf, menu
  g.use('plaster',0xf4f3ec);for(let i=0;i<17;i++)for(let j=0;j<5;j++)g.box(-1.62+i*.2025,1.12+j*.105,-1.066,.195,.098,.008);
  g.use('wood',0x8d6a45);g.box(0,1.72,-.98,3.2,.03,.2);
  g.use('plaster',0x1f2326);g.box(-.72,1.82,-1.05,1.5,.58,.03);g.box(.86,1.82,-1.05,1.3,.58,.03);
  g.use('plaster',0xf3ecd6,.35);
  for(let c=0;c<2;c++)for(let i=0;i<5;i++){const w=.36+((i*7+c*3)%5)*.05;g.box((c?.42:-1.34)+w/2,2.27-i*.095,-1.03,w,.024,.004);g.box(c?1.38:-.13,2.27-i*.095,-1.03,.11,.024,.004);}
  const cone=(x:number,y:number,z:number,n:number)=>{for(let i=0;i<n;i++){g.use('plaster',i%2?0xe8dcc0:0xf5efdf);g.cyl(x,y+i*.028,z,.028,.062,.15,12);}};
  cone(-1.3,1.75,-.97,8);cone(-1.12,1.75,-.97,6);cone(-.94,1.75,-.97,9);
  // fryer: two basins of hot fat, baskets on the edge
  g.use('metal',0xc3c8ca);g.box(-.75,.17,-.72,1.5,.86,.62,{bevel:.012});
  g.box(-.75,1.03,-1.0,1.5,.2,.06);
  for(const s of [-1,1]){
    const x=-.75+s*.36;
    g.use('metal',0x5b6163);g.box(x,1.031,-.7,.6,.004,.42);
    g.use('plaster',0xb9801f,.16);g.box(x,1.036,-.7,.54,.004,.36);
    g.use('metal',0x8a9193);
    for(let i=0;i<7;i++){g.strut(V(x-.2+i*.066,1.045,-.84),V(x-.2+i*.066,1.13,-.86),.003,4);g.strut(V(x-.2+i*.066,1.045,-.56),V(x-.2+i*.066,1.13,-.54),.003,4);}
    g.strut(V(x-.21,1.13,-.86),V(x+.21,1.13,-.86),.006,6);g.strut(V(x-.21,1.13,-.54),V(x+.21,1.13,-.54),.006,6);
    g.strut(V(x,1.13,-.54),V(x,1.21,-.3),.009,6);
    g.use('plaster',0xe9b84c);for(let i=0;i<26;i++){const a=i*2.4,r=.02+.15*Math.sqrt(i/26);g.with(x+Math.cos(a)*r*1.15,1.05+(i%4)*.012,-.7+Math.sin(a)*r*.8,a,()=>g.box(0,0,0,.085,.012,.012),.2*Math.sin(i));}
    g.use('metal',0x1d2022);g.sphere(x-.12,.86,-.4,.028,10);g.sphere(x+.12,.86,-.4,.028,10);
    g.use('plaster',s>0?0xff8a3a:0x6ad08a,3);g.box(x,.85,-.405,.03,.016,.008);
  }
  // salting tray under a warm lamp, fries piled in it
  g.use('metal',0xc3c8ca);g.box(.78,.17,-.74,1.3,.86,.58,{bevel:.012});g.use('metal',0xaeb4b6);g.box(.78,1.03,-.74,1.1,.05,.46);
  g.use('plaster',0xe9b347);for(let i=0;i<90;i++){const a=i*2.399,r=.02+.4*Math.sqrt(i/90);g.with(.78+Math.cos(a)*r*1.1,1.085+(1-r/.44)*.11+(i%3)*.008,-.74+Math.sin(a)*r*.45,a*1.7,()=>g.box(0,0,0,.095,.012,.012),.25*Math.sin(i*1.3));}
  g.use('metal',DARK);g.strut(V(.78,2.5,-.74),V(.78,1.86,-.74),.008,6);g.use('metal',0xa8322a);g.cyl(.78,1.72,-.74,.14,.04,.15,18);g.use('plaster',0xffd9a0,4);g.cyl(.78,1.718,-.74,.11,.11,.008,16);
  // sauces, napkins and a jar of forks on the counter
  [0xf6e7b4,0xb3261e,0xd98a2b,0x7a4a22,0xe5c64a].forEach((c,i)=>{const x=.72+i*.13;g.use('plaster',c);g.cyl(x,1.11,1.02,.04,.04,.19,14);g.cyl(x,1.3,1.02,.034,.008,.075,12);});
  g.use('metal',STEEL);g.box(-1.35,1.11,1.05,.17,.13,.13,{bevel:.01});g.use('plaster',0xfdfcf6);g.box(-1.35,1.24,1.05,.13,.02,.09);
  g.use('wood',0xc79a63);g.cyl(-1.05,1.11,1.05,.05,.055,.12,14);for(let i=0;i<8;i++)g.strut(V(-1.05,1.2,1.05),V(-1.05+.04*Math.sin(i*.8),1.33,1.05+.04*Math.cos(i*.8)),.004,4);
  // a cone of fries on a wire stand
  g.use('metal',STEEL);g.tube(Array.from({length:17},(_,i)=>V(.3+.07*Math.cos(i*Math.PI/8),1.24,1.08+.07*Math.sin(i*Math.PI/8))),.004,5,{closed:true});g.strut(V(.37,1.11,1.08),V(.37,1.24,1.08),.004,5);g.strut(V(.23,1.11,1.08),V(.23,1.24,1.08),.004,5);
  g.use('plaster',0xf5efdf);g.cyl(.3,1.13,1.08,.012,.078,.17,16);
  g.use('plaster',0xebb94e);for(let i=0;i<22;i++){const a=i*2.4,r=.058*Math.sqrt(i/22);g.strut(V(.3+Math.cos(a)*r*.7,1.27,1.08+Math.sin(a)*r*.7),V(.3+Math.cos(a)*r*1.5,1.36+(i%4)*.012,1.08+Math.sin(a)*r*1.5),.0065,4);}
  // a line of light under the roof
  g.use('plaster',0xffe6bb,3.2);g.box(0,2.47,1.0,3.3,.018,.03);
  // price board on the pavement
  g.solid=true;g.with(2.35,0,1.5,-.25,()=>{
    for(const s of [-1,1])g.with(0,0,s*.17,0,()=>{g.use('wood',0x6b4a30);g.box(0,0,0,.62,1.05,.035);g.solid=false;g.use('plaster',0x23282a);g.box(0,.1,s*.02,.52,.86,.008);g.use('plaster',0xf3ecd6);for(let i=0;i<5;i++)g.box(-.03*(i%2),.24+i*.14,s*.026,.36-(i%3)*.05,.03,.003);g.solid=true;},-s*.155);
  });
}

function repair(g:Geo){
  // workbench with a pegboard and a small roof
  g.use('wood',0xa87c4f);g.box(0,.86,-.95,2.7,.07,.68,{bevel:.012});
  g.use('metal',DARK);for(const x of [-1.25,0,1.25])for(const z of [-1.22,-.68])g.box(x,0,z,.06,.86,.06);
  g.use('wood',0x8d6641);g.box(0,.2,-.95,2.5,.03,.6);
  g.use('metal',0x33506b);for(const s of [-1,1])g.box(s*1.36,0,-1.3,.08,2.5,.08);
  g.use('plaster',0xb9935f);g.box(0,.98,-1.29,2.64,1.14,.035);
  g.use('metal',0x33506b);g.with(0,2.42,-.8,0,()=>g.box(0,0,0,3.05,.05,1.6),.1);
  g.solid=false;
  for(let i=0;i<20;i++){g.use('metal',0x2c475f);g.with(0,2.45,-.8,0,()=>g.box(-1.48+i*.156,.022,0,.03,.018,1.6),.1);}
  // tools hang in order of size
  for(let i=0;i<8;i++){const x=-1.18+i*.13,h=.17+i*.022;g.use('metal',STEEL);g.box(x,1.86-h,-1.262,.022,h,.008);g.with(x,1.86,-1.258,0,()=>g.cyl(0,0,0,.026,.026,.009,12),Math.PI/2);g.with(x,1.86-h,-1.258,0,()=>g.cyl(0,0,0,.02,.02,.009,12),Math.PI/2);}
  [0xb3261e,0xe0a92a,0x2f6f9f,0xb3261e].forEach((c,i)=>{const x=.02+i*.11;g.use('plaster',c);g.cyl(x,1.72,-1.25,.017,.014,.12,10);g.use('metal',STEEL);g.cyl(x,1.52,-1.25,.005,.005,.2,6);});
  const wheel=(x:number,y:number,z:number,r:number)=>{const c=Array.from({length:33},(_,i)=>V(x+Math.cos(i*Math.PI/16)*r,y+Math.sin(i*Math.PI/16)*r,z));g.use('leather',0x17181a);g.tube(c,.021,8,{closed:true});g.use('metal',STEEL);g.tube(c.map(p=>V(x+(p.x-x)*.92,y+(p.y-y)*.92,z)),.009,6,{closed:true});for(let i=0;i<20;i++){const a=i*Math.PI/10;g.strut(V(x,y,z),V(x+Math.cos(a)*r*.92,y+Math.sin(a)*r*.92,z),.0016,3);}g.with(x,y,z-.03,0,()=>g.cyl(0,0,0,.02,.02,.06,10),Math.PI/2);};
  wheel(.86,1.6,-1.2,.33);
  g.use('leather',0x1b1c1e);for(let i=0;i<3;i++)g.tube(Array.from({length:25},(_,k)=>V(-.62+i*.05+Math.cos(k*Math.PI/12)*.11,1.34+Math.sin(k*Math.PI/12)*.17,-1.24+i*.02)),.014,7,{closed:true});
  // red tool chest, oil, vice, a tub of water for finding leaks
  g.use('metal',0xa8261f);g.box(-.8,.93,-1.0,.62,.3,.34,{bevel:.012});g.use('metal',STEEL);for(let i=0;i<3;i++)g.box(-.8,.98+i*.085,-.826,.3,.014,.014);
  g.use('metal',0x4a5559);g.box(1.05,.93,-.72,.14,.13,.2,{bevel:.01});g.strut(V(1.05,1.0,-.62),V(1.05,1.0,-.46),.012,8);g.strut(V(.97,1.0,-.47),V(1.13,1.0,-.47),.007,6);
  g.use('plaster',0xe0a92a);g.cyl(.55,.93,-.95,.038,.038,.14,12);g.use('metal',STEEL);g.cyl(.55,1.07,-.95,.03,.004,.12,10);
  g.use('plaster',0x2f6f9f);g.cyl(-.05,.93,-.86,.17,.22,.15,22,{cap:false});g.cyl(-.05,.93,-.86,.165,.165,.006,20);g.use('plaster',0x7fb0bd);g.cyl(-.05,1.05,-.86,.2,.2,.004,22);
  g.solid=true;
  // stand that holds the customer's bike
  g.use('metal',0x33506b);g.cyl(0,0,.55,.3,.27,.03,24);g.cyl(0,.03,.55,.026,.026,1.12,12);g.solid=false;g.strut(V(0,1.12,.55),V(.0,1.12,.86),.02,8);g.use('metal',DARK);g.box(0,1.08,.87,.05,.09,.07);
  g.solid=true;
  // pump
  g.use('metal',0x2c2f31);g.cyl(1.55,0,.1,.03,.03,.62,12);g.solid=false;g.box(1.55,0,.1,.26,.02,.1);g.strut(V(1.4,.72,.1),V(1.7,.72,.1),.013,8);g.strut(V(1.55,.62,.1),V(1.55,.72,.1),.007,6);g.solid=true;
}

function courier(g:Geo){
  // parcel shelves under a small roof
  g.use('metal',0x3a4145);for(const x of [-.95,.95])for(const z of [-.28,.28])g.box(x,0,z,.05,2.1,.05);
  for(let i=0;i<4;i++){g.use('wood',0x9b7750);g.box(0,.16+i*.5,0,1.94,.035,.6);}
  g.use('metal',0xd2691e);g.box(0,2.1,0,2.14,.06,.78,{bevel:.015});g.box(0,1.98,.36,2.06,.13,.03);
  g.solid=false;
  const cs=[0xb48a5a,0xc79f6c,0xa77f52,0xbf9660];let n=0;
  for(let i=0;i<3;i++){let x=-.86;while(x<.7){const w=.2+((n*37)%5)*.05,h=.15+((n*23)%4)*.055,d=.3+((n*13)%3)*.07;
    g.use('leather',cs[n%4]);g.with(x+w/2,.196+i*.5,.02,((n%3)-1)*.05,()=>{g.box(0,0,0,w,h,d,{bevel:.006});g.use('plaster',0xd9c7a0);g.box(0,h,0,.045,.002,d);g.box(0,0,d/2+.001,.045,h,.002);g.use('plaster',0xf6f4ec);g.box(w*.2,h*.45,d/2+.002,.08,.055,.002);});x+=w+.05;n++;}}
  g.solid=true;
  // sack barrow with two boxes
  g.with(1.55,0,.1,-.4,()=>{g.use('metal',0x33506b);g.box(0,.03,.12,.42,.02,.28);for(const s of [-1,1]){g.strut(V(s*.17,.05,-.02),V(s*.17,1.12,-.24),.015,8);g.with(s*.24,.12,-.06,0,()=>g.cyl(0,-.025,0,.11,.11,.05,18),0,Math.PI/2);}g.strut(V(-.17,1.12,-.24),V(.17,1.12,-.24),.015,8);g.use('leather',0xb48a5a);g.box(0,.05,.13,.4,.32,.3,{bevel:.006});g.use('leather',0xc79f6c);g.box(.02,.37,.12,.32,.22,.26,{bevel:.006});});
}

/** one group: everything is one mesh for the shapes, one for print and one per sign */
export function stands(hf:Heightfield,ph:Physics,lm:LampMap){
  const group=new THREE.Group(),f=new Faces(),col=new THREE.Color();
  const build:Record<Stand,(g:Geo)=>void>={board:g=>board(g,f),friet,fiets:repair,koerier:courier};
  const M=new THREE.Matrix4();
  for(const k of Object.keys(STANDS) as Stand[]){
    const s=STANDS[k],y=hf.at(s.x,s.z);M.makeRotationY(s.yaw).setPosition(s.x,y,s.z);
    const g=new Geo();g.sleek=true;build[k](g);
    const o=g.build();o.name='stand-'+k;o.applyMatrix4(M);group.add(o);
    const c=g.colliderGeometry();c.applyMatrix4(M);ph.addStatic(c,'stand-'+k);
    if(k==='board'){const m=new THREE.Mesh(f.geo(),printMat());m.applyMatrix4(M);group.add(m);}
    if(k==='friet'){
      const sign=lettering('VERSE FRIET',2.1,.26,'#a8322a','#fbf3df',.9);sign.position.set(0,2.77,1.05);
      const h=new THREE.Group();h.add(sign);h.applyMatrix4(M);group.add(h);
      const p=at('friet',0,1.9);lm.add(p.x,p.z,6,.5,col.set(0xffd09a));
    }
    if(k==='fiets'){
      const b=new THREE.Mesh(bikeGeo(0x7a1f22),archMat());b.castShadow=true;b.position.set(0,.36,1.0);b.rotation.y=Math.PI/2;
      const h=new THREE.Group();h.add(b);const sign=lettering('FIETSENMAKER',1.9,.2,'#22394d','#f6efdc',.5);sign.position.set(0,2.22,.0);h.add(sign);h.applyMatrix4(M);group.add(h);
      lm.add(s.x,s.z,5,.32,col.set(0xffdcae));
    }
    if(k==='koerier'){const sign=lettering('KOERIER',1.1,.115,'#d2691e','#fff6e4',.5);sign.position.set(0,2.045,.38);const h=new THREE.Group();h.add(sign);h.applyMatrix4(M);group.add(h);}
  }
  group.updateMatrixWorld(true);group.traverse(o=>{o.matrixAutoUpdate=false;});
  return group;
}
