import { touchMode } from '../core/touch-mode';
import * as T from 'three';
import {clothes} from './wardrobe';
import {Hero,type HeroState} from './hero';
import type {Game} from './game';
import {tx} from '../ui/text';
import {titleText} from './work';

type Look={name:string;hair:number;dye:number;eyes:number};
type Peer=Look&{title?:string;id:string;x:number;y:number;z:number;yaw:number;speed:number;coat:number;scarf:number;inside:string};
const hairColors=[0x291e1a,0x854031,0xc69b53,0x16141c,0xaaa79d],eyeColors=[0x744323,0x328c70,0x488bca,0x6a6279,0xc18933];
const url='/lichtstad-presence';
const defaults:Look={name:'',hair:0,dye:0,eyes:0};
const headwear=new WeakMap<Hero,T.Group>();
function style(hero:Hero,p:Look){
  const old=headwear.get(hero);
  if(old){old.removeFromParent();old.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();o.material.dispose();}});}
  const group=new T.Group();headwear.set(hero,group);
  const sk=hero.mesh.skeleton,i=sk.bones.findIndex(b=>b.name==='head');
  if(i<0)return;
  sk.bones[i].add(group);group.applyMatrix4(sk.boneInverses[i]);
  hero.unhood.value=p.hair?1:0;
  const ball=(x:number,y:number,z:number,w:number,h:number,d:number,color:number)=>{
    const m=new T.Mesh(new T.SphereGeometry(1,12,9),new T.MeshStandardMaterial({color,roughness:.65,emissive:color,emissiveIntensity:.13}));
    m.scale.set(w,h,d);m.position.set(x,y,z);group.add(m);return m;
  };
  if(p.hair){
    const c=hairColors[p.dye];
    ball(0,1.763,-.006,.096,.073,.109,c);ball(0,1.709,-.043,.093,.10,.079,c);
    for(let j=0;j<20;j++){
      const a=j*2*Math.PI/20,s=Math.sin(a),z=Math.cos(a);
      const h=z>.65?.024:p.hair===1?.047:p.hair===2?.067:.138;
      ball(.079*s,1.78-h*.59,.086*z,.026,h,.027,c).rotation.z=.22*s;
    }
    if(p.hair===2)for(let j=0;j<22;j++)ball(.086*Math.cos(j*2.4),1.782+.027*Math.sin(j*1.6),.084*Math.sin(j*2.4),.039,.042,.04,c);
    if(p.hair===3)ball(0,1.756,-.135,.069,.076,.073,c);
  }
  for(const s of [-1,1]){
    ball(s*.036,1.71,.12,.021,.017,.005,0xf4ead8);
    ball(s*.036,1.71,.125,.012,.013,.004,eyeColors[p.eyes]);
    ball(s*.036,1.71,.129,.006,.007,.002,0x171727);
    ball(s*.036+.003,1.715,.131,.0025,.0025,.001,0xffffff);
  }
}

class Friend {
  hero=new Hero();label=document.createElement('span');ready=false;key='';goal=new T.Vector3();
  constructor(private g:Game,public p:Peer){
    this.label.style.cssText='position:fixed;pointer-events:none;color:white;background:#101921da;border:1px solid #fff4;border-radius:20px;padding:4px 11px;font:600 14px system-ui;transform:translate(-50%,-100%);z-index:3;display:none;white-space:pre;text-align:center';
    document.body.append(this.label);
    this.hero.root.position.set(p.x,p.y,p.z);
    this.hero.load(import.meta.env.BASE_URL).then(()=>{if(!this.label.isConnected)return;this.ready=true;g.scene.add(this.hero.root,this.hero.scarf.mesh);this.apply(this.p);}).catch(()=>this.remove());
  }
  apply(p:Peer){
    this.p=p;this.goal.set(p.x,p.y,p.z);{const t=typeof p.title==='string'?titleText(p.title):'',s=p.name+(t?'\n'+t:'');if(this.label.textContent!==s)this.label.textContent=s;}
    if(!this.ready)return;
    const k=[p.hair,p.dye,p.eyes,p.scarf].join();
    if(k!==this.key){style(this.hero,p);this.g.friends.scarf(this.hero,p.scarf);this.key=k;}
    this.hero.coat.value=p.coat;
  }
  update(s:HeroState,visible:boolean){
    if(!this.ready)return;
    const h=this.hero,p=this.p,g=this.g;
    const on=visible&&p.inside===(g.rooms.cur?.id??'')&&g.hpos.distanceTo(this.goal)<180;
    h.root.visible=h.scarf.mesh.visible=on;this.label.style.display='none';if(!on)return;
    const a=1-Math.exp(-s.dt*13),pos=h.root.position;
    pos.lerp(this.goal,pos.distanceTo(this.goal)>9?1:a);
    h.root.rotation.y+=a*Math.atan2(Math.sin(p.yaw-h.root.rotation.y),Math.cos(p.yaw-h.root.rotation.y));
    h.update({...s,anim:'ground',vy:0,grounded:true,yawRate:0,speed:p.speed,slope:0,bank:0,pitch:0,aim:null,hand:undefined,vault:-1});
    const v=pos.clone();v.y+=2.13;v.project(g.cam);
    if(v.z<1&&v.z>0&&Math.abs(v.x)<1&&Math.abs(v.y)<1){
      this.label.style.display='block';this.label.style.left=(v.x+1)*50+'%';this.label.style.top=(1-v.y)*50+'%';
    }
  }
  remove(){this.label.remove();this.hero.root.removeFromParent();this.hero.scarf?.mesh.removeFromParent();}
}

export class Friends {
  private hat=false;
  /** a hat needs hair under it instead of the hood */
  hatted(on:boolean){this.hat=on;this.dress();}
  private dress(){style(this.g.hero,{...this.look,hair:this.look.hair||(this.hat?1:0)});}
  private look={...defaults};private room='';private token='';private next=0;private busy=false;
  private peers=new Map<string,Friend>();private status=document.createElement('small');
  private revision=0;private scarfIndex=0;private errorUntil=0;
  private badge=document.createElement('span');
  constructor(private g:Game){
    this.badge.style.cssText='position:fixed;left:50%;top:10px;transform:translateX(-50%);pointer-events:none;z-index:4;font:600 13px system-ui;color:white;border-radius:20px;background:#13222dda;padding:6px 12px;display:none';
    this.badge.className='room-badge';document.body.append(this.badge);
    try{const a=JSON.parse(localStorage.getItem('lichtstad.look')||'null');if(a){this.look=a;this.dress();}}catch{}
    addEventListener('pagehide',()=>this.leave());
  }
  private leave(){
    const token=this.token;
    if(token)void fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,leave:true}),keepalive:true}).catch(()=>{});
    this.badge.style.display="none";this.revision++;this.token=this.room='';this.peers.forEach(f=>f.remove());this.peers.clear();
  }
  private async sync(){
    if(!this.room||this.busy)return;
    const g=this.g,rev=this.revision;this.busy=true;
    try{
      const p=g.hpos;
      const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(4500),body:JSON.stringify({...this.look,token:this.token,room:this.room,x:p.x,y:p.y,z:p.z,yaw:g.player.yaw,speed:g.player.speed(),coat:Math.max(0,g.night.wardrobe.wearing)%5,scarf:this.scarfIndex,inside:g.rooms.cur?.id??'',title:g.work.title})});
      if(rev!==this.revision)return;
      if(!res.ok||!res.headers.get('content-type')?.includes('application/json')){
        this.status.textContent=res.status===409?tx('Bu takma ad kullanımda','Name taken'):res.status===429?tx('Oda dolu','Room full'):tx('Ortak sunucuya bağlanılamadı','Room server unavailable');
        this.leave();
        this.errorUntil=performance.now()+15000;
        this.status.textContent+=touchMode?tx(' · Menü → Karakter ve arkadaşlar',' · Menu → Character & friends'):tx(' · Esc → Karakter ve arkadaşlar',' · Esc → Character & friends');
        return;
      }
      const {token,others}=await res.json() as {token:string;others:Peer[]};
      if(rev!==this.revision)return;
      this.token=token;
      for(const [id,f] of this.peers)if(!others.some(o=>o.id===id)){f.remove();this.peers.delete(id);}
      for(const other of others){if(!this.peers.has(other.id))this.peers.set(other.id,new Friend(g,other));this.peers.get(other.id)!.apply(other);}
      this.status.textContent=this.room+'  ·  '+[this.look.name,...others.map(p=>p.name)].join(' + ');
    }catch{if(rev!==this.revision)return;this.status.textContent=tx('Sunucuya tekrar bağlanılıyor…','Reconnecting…');this.next=performance.now()+2200;}
    finally{this.busy=false;}
  }
  update(s:HeroState){
    this.badge.style.display=(this.room||performance.now()<this.errorUntil)&&this.g.input.enabled?'block':'none';
    if(this.badge.textContent!==this.status.textContent)this.badge.textContent=this.status.textContent;
    if(!this.room)return;
    if(performance.now()>this.next&&!this.busy){this.next=performance.now()+115;void this.sync();}
    for(const f of this.peers.values())f.update(s,this.g.input.enabled&&!this.g.fly);
  }
  panel(start?:()=>void){
    const box=document.createElement('details');box.style.cssText='width:100%;pointer-events:auto;color:#fbeacb';
    const title=document.createElement('summary');title.textContent=tx('Karakter ve arkadaşlar','Character & friends');box.append(title);
    const form=document.createElement('div');form.className='row';box.append(form);
    const field=(label:string,value:string)=>{
      const el=document.createElement('input');el.value=value;el.placeholder=label;el.setAttribute('aria-label',label);
      el.style.cssText='background:#253442;color:white;border:1px solid #fff4;border-radius:9px;padding:11px;width:144px;user-select:text';
      form.append(el);return el;
    };
    const name=field(tx('Takma ad','Nickname'),this.look.name),room=field(tx('Oda kodu','Room code'),this.room);
    name.maxLength=20;room.maxLength=32;
    const pick=(label:string,values:string[],v:number)=>{
      const l=document.createElement('label'),el=document.createElement('select');l.textContent=label+' ';
      values.forEach((s,i)=>el.add(new Option(s,String(i))));
      el.value=String(v);el.style.cssText='padding:8px;color:white;background:#293946;border-radius:8px';l.append(el);form.append(l);return el;
    };
    const hair=pick(tx('Saç','Hair'),tx('Kapüşon,Kısa,Kıvırcık,Topuz','Hood,Short,Curls,Bun').split(','),this.look.hair);
    const dye=pick(tx('Renk','Colour'),tx('Kahve,Bakır,Sarı,Siyah,Gümüş','Brown,Copper,Blond,Black,Silver').split(','),this.look.dye);
    const eyes=pick(tx('Göz','Eyes'),tx('Kahve,Yeşil,Mavi,Gri,Bal','Brown,Green,Blue,Grey,Hazel').split(','),this.look.eyes);
    const scarf=pick(tx('Atkı','Scarf'),tx('Kehribar,Buz,Kiremit','Amber,Ice,Rust').split(','),Number(localStorage.getItem('lichtstad.scarf')||0));
    const owned=clothes().map((a,i)=>({...a,i})).filter(a=>this.g.night.wardrobe.owned(a.i));
    const coat=pick(tx('Mont','Coat'),owned.map(a=>a.name),Math.max(0,owned.findIndex(a=>a.i===this.g.night.wardrobe.wearing)));
    const action=(s:string,run:()=>void)=>{const b=document.createElement('button');b.className='sec';b.textContent=s;b.onclick=run;form.append(b);};
    action(tx('Kaydet ve oyna','Save and play'),()=>{
      const code=room.value.trim().toLowerCase(),nick=name.value.trim();
      if(code&&(!/^[a-z0-9-]{4,32}$/.test(code)||!/^([\p{L}\p{N}_ -]){1,20}$/u.test(nick))){this.status.textContent=tx('Takma ad ve en az 4 harf/rakamdan oluşan oda kodu gir.','Enter a nickname and a room code of 4–32 letters or digits.');return;}
      const n=this.g.night;
      if(owned[+coat.value]){
        clothes().forEach((_,i)=>n.flags.delete('wear:'+i));n.flags.delete('wear:none');
        n.flags.add('wear:'+owned[+coat.value].i);n.wardrobe.restore();this.g.story.on.change?.();
      }
      // Reuse a live session on edits so a delayed leave cannot race a rejoin.
      this.errorUntil=0;
      if(!code)this.leave();
      else this.revision++;
      this.look={name:nick,hair:+hair.value,dye:+dye.value,eyes:+eyes.value};
      localStorage.setItem('lichtstad.look',JSON.stringify(this.look));this.dress();
      localStorage.setItem('lichtstad.scarf',scarf.value);this.scarf(this.g.hero,+scarf.value);
      this.room=code;this.next=0;
      this.status.textContent=code?tx('Bağlanıyor…','Connecting…'):tx('Tek oyuncu','Solo');
      start?.();
    });
    action(tx('Odadan ayrıl','Leave room'),()=>{this.leave();this.errorUntil=0;room.value='';this.status.textContent=tx('Tek oyuncu','Solo');});
    this.status.style.cssText='display:block;margin:10px 0;color:#ffdc94';
    const tip=document.createElement('p');tip.textContent=touchMode?tx('Aynı sunucu ve oda kodunu, farklı takma adları kullanın. … → Meydana git ile buluşun. Tek başına oynamak için odayı boş bırak.', 'Use different nicknames and the same room code on this server. Tap … and choose Meet at square. Leave the room blank to play solo.'):tx('Aynı sunucu ve oda kodunu, farklı takma adları kullanın. 1 ile 18 Septemberplein’de buluşun. Tek başına oynamak için odayı boş bırak.','Use different nicknames and the same server and room code. Press 1 to meet at 18 Septemberplein. Leave the room blank for solo play.');
    box.append(tip,this.status);return box;
  }
  scarf(h:Hero,i:number){
    const d=[[[206,84,44],[255,190,90]],[[68,146,193],[199,241,255]],[[145,38,32],[245,148,74]]][i];
    if(d){if(h===this.g.hero)this.scarfIndex=i;h.scarf.dye(d[0],d[1]);}
  }
}
