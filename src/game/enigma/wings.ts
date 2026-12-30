import { disc, fade, halo, seg, type C2 } from './board';
import { tx } from '../../ui/text';

// Each motif belongs to one cabinet. The colour and the wing outline are independent.
const names = [
  'Buslight|Otobüs Işığı','Copper Coil|Bakır Bobin','White Lady|Beyaz Leydi','Typesetter|Dizgici',
  'Regent|Naip','Ringwalker|Halka Gezgini','Frostwing|Buz Kanat','Stowaway|Kaçak Yolcu',
  'Velvet Mole|Kadife Köstebek','Tilemaker|Çinici','Night Porter|Gece Bekçisi','Water Lily|Nilüfer',
  'Switchback|Makasçı','Marble Eye|Bilye Göz','Silicon Sail|Silisyum Yelken','Matchstick|Kibrit',
  'Double Shade|Çifte Gölge','Brass Tooth|Pirinç Diş','Market Gold|Pazar Altını','Footlight|Sahne Işığı',
  'Dommel Lantern|Dommel Feneri','Microstar|Mikro Yıldız','Silk Weaver|İpek Dokumacı','Chalk Blue|Tebeşir Mavisi',
  'Shortwave|Kısa Dalga','Postmark|Posta Damgası','Whisper|Fısıltı','Chestnut Knight|Kestane Atı',
  'Orbit|Yörünge','Bass Drum|Bas Davul','Knotwing|Düğüm Kanat','Afterimage|İz Görüntü'
];
export function mothName(i:number){
  const [en,tr]=names[i].split('|');return tx(tr,en);
}
const palettes=[
  ['#ee663b','#ffdd8a'],['#279ba5','#affecc'],['#9360dc','#ffcced'],['#3369c1','#84efff'],
  ['#d34379','#ffcca0'],['#488755','#dafa92'],['#bd7728','#fff3a7'],['#417798','#e0eaff']
];
export function paintMoth(c:C2,i:number,moon:boolean,x:number,y:number,width:number,fold=1,rank=1){
  const [base,light]=palettes[i%8], ink='#13182c', edge=moon?'#b8ffff':light;
  const kind=i>>3;
  c.save();c.translate(x,y);c.scale(width/200,width/200);
  if(moon)halo(c,0,0,103,'#82edff',.52);
  for(const sign of [-1,1]){
    c.save();c.scale(sign*fold,1);
    const wing=(back:boolean)=>{
      c.beginPath();c.moveTo(0,8);
      if(back){
        c.bezierCurveTo(53,-15,91,36,37+kind*6,42+kind*7);
        c.quadraticCurveTo(20,54,0,8);
      }else{
        c.bezierCurveTo(16,-26,64,-68,96-kind*5,-52+kind*4);
        c.quadraticCurveTo(92,23,52,22);c.quadraticCurveTo(37,18,0,8);
      }
      c.closePath();
      c.fillStyle=fade(c,4,0,88,back?40:-42,ink,base,moon?'#82fff3':light);
      c.fill();c.strokeStyle=edge;c.lineWidth=2;c.stroke();
    };
    wing(true);
    for(let n=0;n<=kind;n++)disc(c,25+n*7,24+n*6,4,edge);
    wing(false);
    if(moon){
      for(let j=0;j<Math.min(3,rank);j++){
        const x=65-j*10,y=-28+j*10;
        disc(c,x,y,6,ink);
        disc(c,x,y,4,'#ffde81');
      }
    }
    for(let n=0;n<4;n++)seg(c,5,4,36+n*11,-26+n*11,1.8,'#1b163955');
    c.beginPath();c.moveTo(37,-34);c.quadraticCurveTo(30,2,63,18);
    c.strokeStyle=edge;c.lineWidth=3+kind;c.stroke();
    disc(c,61,-18,12+kind,ink,edge,2);disc(c,61,-18,7,moon?'#fff':light);
    if(kind%2)disc(c,61,-18,4,ink);
    for(let n=0;n<3;n++)disc(c,21+n*6,-7+n*6,2.4,edge);
    c.restore();
    c.beginPath();c.moveTo(0,-11);c.quadraticCurveTo(3*sign,-35,19*sign,-40);c.lineWidth=2;c.strokeStyle=edge;c.stroke();
    disc(c,19*sign,-40,2.6,edge);
  }
  c.fillStyle=ink;c.beginPath();c.ellipse(0,8,7,28,0,0,Math.PI*2);c.fill();
  disc(c,0,-13,7,edge);
  for(let n=0;n<4;n++)seg(c,-4,n*7,4,n*7,3,edge);
  c.restore();
}
export function portrait(index:number,moon:boolean,rank=1){
  const canvas=document.createElement('canvas');canvas.width=240;canvas.height=156;
  canvas.setAttribute('aria-hidden','true');
  paintMoth(canvas.getContext('2d')!,index,moon,120,76,210,1,rank);return canvas;
}
