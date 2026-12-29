import { V as kLocal } from './kit';
import { room,shell } from './secrets/common';
import type { Game } from './game';
import { stores } from './venues';
import { tx } from '../ui/text';

const schemes=[
  [0x19302f,0xb99453,0x443832],[0xbb282c,0xf2eee6,0xcfa579],
  [0x8e482c,0xf2cc85,0x74492f],[0x2d393f,0x98bdb2,0x684532],
  [0x48746c,0xe1b396,0xb68967],[0x184968,0x72d9f9,0x3f454a]
];
const inks=[0x944437,0x405e60,0xe7be8b,0x273953,0xd18d56,0xe4dcbd,0x597c69,0x513447,0xc46b5d];

// Imagined rooms underneath the street. Only the entrances use geographic data.
export function shopRoom(game:Game,i:number) {
  const v=stores[i], [x,z]=v.door!, [paint,accent,wood]=schemes[i];
  const k=room(game,{id:'shop-'+v.id,title:v.name,place:v.name,hint:'',stars:0,x,z,depth:145,
    amb:[.31,.29,.26],exposure:[.25,2,.165],haze:.002});
  const g=k.g,f=k.fix;
  shell(g,-4.8,4.8,0,4.15,-5,5,{wall:['plaster',0xe8e0d1],floor:['wood',wood],ceil:['plaster',0xf3ebdf]});
  const box=(c:number,x:number,y:number,z:number,w:number,h:number,d:number,b=0,e=0)=>{
    f.use('plaster',c,e);f.box(x,y,z,w,h,d,b?{bevel:b}:undefined);
  };
  const pot=(x:number,y:number,z:number,r:number)=>{
    f.use('plaster',0xbb714d); f.cyl(x,y,z,r*.72,r,r*1.6,14);
    f.use('wood',0x30291b);f.cyl(x,y+r*1.6,z,r*.94,r*.94,.01);
    for(let n=0;n<11;n++){
      const a=n*2.4,h=r*(1.55+n%4*.53),d=r*(.48+n%3*.42);
      f.use('plaster',[0x315e37,0x688948,0x486b36][n%3]);
      f.tube([[x,y+r*1.56,z],[x+d*.4*Math.sin(a),y+1.6*r+h*.85,z+d*.4*Math.cos(a)],[x+d*Math.sin(a),y+1.6*r+h,z+d*Math.cos(a)]].map(([a,b,c])=>kLocal(a,b,c)),.09*r,5);
      f.sphere(x+d*Math.sin(a),y+1.6*r+h,z+d*Math.cos(a),r*.45,7,{squash:1.55});
    }
  };
  const cup=(x:number,y:number,z:number,c:number)=>{
    f.use('plaster',c); f.cyl(x,y,z,.057,.078,.14,14);f.cyl(x,y,z,.107,.116,.016,16);
    f.tube([kLocal(x+.06,y+.04,z),kLocal(x+.11,y+.05,z),kLocal(x+.11,y+.11,z),kLocal(x+.07,y+.12,z)],.011,6);
    f.use('plaster',0x492813);f.cyl(x,y+.137,z,.068,.068,.004,14);
  };
  // Ribbed sales desk, lightbox and brass pendant fittings.
  g.use('wood',wood);g.box(-.65,0,-1.95,4.3,.99,.83,{bevel:.025});
  for(let n=0;n<49;n++)box(paint,-2.72+n*.086,.05,-1.515,.064,.89,.06);
  box(0xf0debb,-.65,.96,-1.95,4.47,.085,.99,.022);
  box(accent,-.65,.915,-1.47,4.27,.022,.03,0,.7);
  box(paint,0,0,-4.935,9.58,4.1,.12);
  for(let n=-4;n<=4;n++)box(accent,n,.2,-4.856,.015,3.8,.02);
  for(const a of [-2,0,2]) {
    f.use('metal',0x403833);f.cyl(a,3,-1.75,.012,.012,1.15,8);
    f.use('metal',accent);f.cyl(a,2.77,-1.75,.265,.06,.24,24);
    f.use('plaster',0xffe6bc,4);f.sphere(a,2.765,-1.75,.15,16,{squash:.68});
    k.lamp(a,2.55,-1.75,0xffddb0,6,2.6);
  }
  k.lamp(.45,3.48,1,0xffedcd,9,4.6,{key:true});
  // Each room has a distinct range of goods and a different shop fitting.
  function stock(n:number,y:number){
    const c=inks[n%inks.length];
    if(i===3){
      for(let j=0;j<20;j++){
        const h=.23+((n+j*3)%7)*.023;
        box(inks[(n+j*7)%9],-1.09+j*.114,y,0,.107,h,.23);
        box(0xf6d8a4,-1.09+j*.114,y+h-.066,.118,.077,.018,.012);
      }
    } else for(let j=0;j<5;j++){
      const x=(j-2)*.455,a=inks[(n+j)%9];
      if(i===2){
        f.use('wood',0x9b622f);f.box(x,y,0,.435,.047,.39);
        for(let l=-1;l<=1;l++) {
          f.use('plaster',l===0?0xc47738:0xd59956);f.sphere(x+l*.126,y+.103,0,.09,9,{squash:.83});
          f.use('plaster',0xffda94);f.sphere(x+l*.126,y+.16,.012,.054,8,{squash:.41});
        }
      } else if(i===4){
        if(j===0||j===4) pot(x,y,0,.067);
        else {f.use('plaster',a); f.cyl(x,y,0,.078,.073,.255,12);f.cyl(x,y+.255,0,.05,.05,.09,12);
          f.use('plaster',0xffe9cb); f.cyl(x,y+.07,0,.08,.08,.111,12);}
      } else if(i===5) {
        box(0x282731,x,y,0,.34,.1,.25,.012);
        f.use('metal',0xd09d5d);f.cyl(x,y+.1,0,.052,.044,.08,12);
        f.use('plaster',j%2?0xffbe66:0xb1ddff,1.45);f.sphere(x,y+.233,0,.092,12,{squash:1.23});
      } else if(i===1 && n%2) cup(x,y,0,j%2?paint:0xe9e9df);
      else {
        const h=(j+n)%3*.055+.17;
        box(a,x,y,0,.368,h,.325,.009); box(c,x,y+h,0,.38,.034,.34,.007);
        box(accent,x,y,.164,.035,h+.03,.008);box(accent,x,y+h+.034,0,.035,.01,.34);
      }
    }
  }
  for(const s of [-1,1]){
    for(let r=0;r<(i===3?3:2);r++) {
      const z=-3.3+r*2.75;
      g.use('wood',wood);g.box(s*4.53,0,z,.54,.52,2.53);
      f.with(s*4.48,0,z,-s*Math.PI/2,()=>{
        for(const a of [-1.23,1.23])box(wood,a,0,0,.067,2.96,.5);
        for(let n=0;n<=4;n++) {
          const y=.53+n*.594;
          box(wood,0,y,0,2.53,.061,.49);
          if(n<4)stock(n+r*5+(s>0?13:0),y+.061);
          if(n>0)box(0xffdfae,0,y-.018,.219,2.39,.018,.025,0,1.6);
        }
      });
      k.lamp(s*3.58,1.9,z,0xffeacf,3.9,1.65);
    }
    pot(3.55*s,0,3.88,.34);
    // Promotional prints in slim frames on the rear wall.
    box(0x1b2020,s*2.36,1.1,-4.79,1.8,2.22,.08);
    box(0xf6e7c9,s*2.36,1.17,-4.74,1.66,2.08,.04);
    for(let n=0;n<9;n++)box(inks[(n+i)%9],s*2.36+(n-4)*.156,1.47,-4.71,.14,.4+Math.sin(n*.39+i*.8+s)*.39+n*.095,.03);
    k.lamp(s*2.3,3.25,-4,0xffddaa,3,2);
  }
  if(i===4||i===2) {
    for(const z of [.35,2.7]){
      g.use('wood',wood);g.cyl(-2.6,.74,z,.58,.58,.071,24);g.cyl(-2.6,0,z,.145,.08,.74);
      for(const a of [-1,1]){g.cyl(-2.6+a*.89,0,z,.13,.11,.44);g.use('plaster',paint);g.cyl(-2.6+a*.89,.44,z,.28,.28,.088);}
      cup(-2.29,.818,z,0xefefe5);pot(-2.72,.818,z,.08);
    }
    box(0x42494c,-2.19,1.05,-1.99,.78,.54,.49,.045);
    for(const a of [-2.41,-2.15])cup(a,1.59,-1.99,0xf8eee0);
    if(i===4){
      // the espresso machine is worked from behind: steel shell, two groups, steam wand, gauges, and a grinder beside it
      f.sleek=true;
      f.use('metal',0xc9cdce);f.box(-2.19,1.56,-1.99,.8,.03,.51,{bevel:.01});f.box(-2.19,1.05,-1.99,.8,.05,.52,{bevel:.012});
      for(const s of [-1,1])f.box(-2.19+s*.394,1.1,-1.99,.014,.46,.46,{bevel:.005});
      f.use('metal',accent);f.box(-2.19,1.3,-1.738,.62,.035,.012);f.box(-2.19,1.2,-1.738,.62,.012,.012);
      f.use('metal',0xd3d6d7);f.strut([-2.55,1.62,-2.2],[-1.83,1.62,-2.2],.007,6);f.strut([-2.55,1.62,-1.78],[-1.83,1.62,-1.78],.007,6);
      for(const s of [-1,1]){
        f.use('metal',0xb9bfc1);f.cyl(-2.19+s*.17,1.33,-2.3,.045,.05,.09,16);
        f.use('wood',0x2a1c14);f.strut([-2.19+s*.17,1.34,-2.34],[-2.19+s*.17,1.32,-2.52],.014,8);
        f.use('plaster',0xf4f1e6);f.with(-1.784,1.42,-1.99+s*.1,0,()=>f.cyl(0,0,0,.034,.034,.012,18),0,-Math.PI/2);
        f.use('plaster',0xc0392b);f.with(-1.77,1.42,-1.99+s*.1,0,()=>f.box(0,0,0,.002,.026,.004),s*.6);
      }
      f.use('metal',0xd3d6d7);f.tube([kLocal(-1.8,1.5,-2.2),kLocal(-1.72,1.47,-2.24),kLocal(-1.71,1.3,-2.27),kLocal(-1.7,1.13,-2.3)],.008,7);
      f.use('metal',0x2b2f31);f.box(-1.55,1.05,-2.02,.17,.3,.22,{bevel:.018});f.use('metal',accent);f.box(-1.55,1.16,-1.905,.1,.03,.008);
      f.use('plaster',0x3a2417);f.cyl(-1.55,1.37,-2.02,.08,.045,.09,18);f.use('metal',0x9fb0b3);f.cyl(-1.55,1.46,-2.02,.092,.082,.1,18);f.use('metal',0x2b2f31);f.cyl(-1.55,1.56,-2.02,.094,.094,.018,18);
      f.use('metal',0xc9cdce);f.cyl(-1.33,1.05,-1.9,.05,.043,.13,16);
      f.sleek=false;
    }
  } else {
    g.use('wood',wood);g.box(-2.56,0,1.2,1.19,.764,2.4,{bevel:.03});
    f.with(-2.56,.764,1.2,Math.PI/2,()=>stock(3,0));
    pot(-2.35,1.05,-1.95,.137);
  }
  box(0x32383b,.96,1.05,-1.96,.45,.32,.13,.024);box(0x8de4cb,.96,1.11,-1.891,.37,.22,.012,0,.5);
  // A reel-to-reel deck with pilot light sits to the right of the entrance.
  g.use('wood',wood);g.box(2.84,0,.78,1.64,.95,.93,{bevel:.04});
  box(accent,2.84,.93,.78,1.71,.064,1,.025);
  box(0x282524,2.84,1,.73,1.16,.83,.4,.037);
  box(0xbfb8a7,2.84,1.045,.93,1.09,.73,.02);
  for(const a of [-.26,.26])f.with(2.84+a,1.522,.96,0,()=>{
    for(const [z,r,c] of [[0,.22,0x151b1e],[.037,.182,0x545554],[.061,.066,0xdad7ca]]){
      f.use('metal',c); f.with(0,0,z,0,()=>f.cyl(0,0,0,r,r,.038,28),Math.PI/2); // reels face into the aisle
    }
    for(let j=0;j<3;j++){f.use('metal',0x161b1f);f.sphere(.112*Math.sin(2.094*j),.112*Math.cos(2.094*j),.068,.039,9);}
  });
  for(let j=0;j<7;j++)box(j===6?0xff9c28:0x363531,2.46+j*.124,1.12,.97,.081,.078,.048,0,j===6?4:0);
  k.lamp(2.84,1.86,1.365,0xffbb60,2.85,2.1);
  // Bright frosted double doors and green lintel.
  for(const s of [-1,1]){
    box(0x292c2e,s*.54,0,4.92,1.08,2.68,.125);
    box(0x95b5bd,s*.54,.19,4.84,.946,2.35,.04,0,.68);
    box(0xb6aea7,s*.18,.95,4.72,.048,.59,.22);
  }
  box(0x53db97,0,2.74,4.85,.68,.18,.12,0,1);
  k.lamp(0,2.3,4,0xd5edff,6,3);
  k.passage({x,z,y:game.hf.at(x,z),yaw:Math.atan2(x-v.x,z-v.z)},
    {x:0,y:0,z:4.65,yaw:Math.PI},()=>tx('Gir · ','Enter · ')+v.name,()=>tx('Sokağa dön','Back to the street'),2.8);
  k.doors[0].to.z-=1.1;k.doors[1].r=1.65;
  k.finish(game.scene,game.lampMap,game.quest.outdoors);
  // Puzzle bounds include a broad preloading margin. Shop detection needs exact extents.
  k.room!.box.set(k.w(-5,-2,-5.1),k.w(5,5,5.1));
  game.rooms.doors.push(...k.doors);game.rooms.shops.push(k);
  return k;
}
