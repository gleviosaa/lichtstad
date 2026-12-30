import {StreetLife} from './street-life';
import {Wardrobe} from './wardrobe';
import {errands} from './errands';
import type { Game } from './game';
import { byHand, tx } from '../ui/text';
import type { Reply, Talk } from '../ui/conversation';
import type { Walker } from './people';
import { destination,stores } from './venues';
import { tapes,shift } from './tapes';
import { shopRoom } from './shop-rooms';

export class Night {
  talk!:Talk;
  readonly wardrobe:Wardrobe;
  readonly street:StreetLife;
  close!:()=>void;
  private visitor?:Walker;
  private staff:Walker[]=[];
  constructor(private g:Game){
    this.wardrobe=new Wardrobe(g,this);this.street=new StreetLife(g,this);
    stores.forEach((v,i)=>{
      const room=shopRoom(g,i);
      this.staff.push(g.people.clerk(room.w(.04,0,-2.93),i+1));
    });
  }
  get flags(){return this.g.story.flags;}
  private mark(key:string){this.flags.add(key);this.g.story.on.change?.();}
  get current(){return this.g.rooms.cur?this.g.rooms.shops.indexOf(this.g.rooms.cur):-1;}
  get next(){return stores.find(s=>!this.flags.has('tape:'+s.id));}
  get count(){return stores.filter(s=>this.flags.has('tape:'+s.id)).length;}
  get ending(){return this.flags.has('air')?'air':this.flags.has('library')?'library':'';}
  release(){this.g.rig.view=null;this.wardrobe.restore();if(this.visitor)this.visitor.data.talk=1.5; this.visitor=undefined;}
  inside(dt:number){
    const w=this.staff[this.current];if(w)this.g.people.serve(w,dt);
  }
  get hint(){
    const i=this.current,v=stores[i];if(!v)return '';
    if(this.flags.has('tape:'+v.id))return !this.next&&!this.ending?tx('Kayıt cihazında kararını ver','Choose an ending at the tape deck'):byHand(tx('Kapıdan çık veya M ile haritaya bak','Leave by the double doors or open M'));
    return this.flags.has('heard:'+v.id)?tx('Sağdaki kayıt cihazını incele','Inspect the tape deck on the right'):tx('Tezgahtaki görevliyle konuş','Talk to the person behind the counter');
  }
  prompt(){
    const g=this.g,p=g.hpos,i=this.current,v=stores[i];
    if(!v){
      if(g.rooms.inside||!this.active)return null;
      const i=this.activeIndex,a=errands()[i],collected=this.flags.has('picked:'+i),goal=collected?a.to:a.from;
      const d=destination(goal);
      if(Math.hypot(p.x-d.x,p.z-d.z)>4||Math.abs(p.y-g.hf.at(d.x,d.z))>3)return null;
      if(g.input.enabled&&g.input.hit('KeyE')){
        if(collected){
          this.flags.delete('errand:'+i);this.mark('delivered:'+i);
          if(g.route.pin?.venue===a.to.id)g.route.pin=null;
          g.snd?.found();this.talk(a.title+'   ·   +€12',a.end,[this.back()]);
        }else{
          this.mark('picked:'+i);this.guide(i);
          this.talk(a.title,a.drop+' · '+a.to.name,[this.back()]);
        }
      }
      return collected?a.drop:a.pickup;
    }
    const [x,z]=v.door!,dx=p.x-x,dz=p.z-z;
    const desk=Math.hypot(dx-.04,dz+2.55),reel=Math.hypot(dx-2.84,dz-.78);
    const press=g.input.enabled&&g.input.hit('KeyE');
    if(reel<2.1){
      if(press){
        const room=g.rooms.cur!;
        g.rig.view={cam:room.w(2.26,1.91,2.77),look:room.w(2.84,1.12,.92),fov:48};
        g.player.yaw=Math.atan2(2.84-dx,.78-dz);
        if(this.flags.has('tape:'+v.id))this.listen(i);
        else if(this.flags.has('heard:'+v.id))this.deck(i);
        else this.talk(v.name,tx('Kayıt cihazının anahtarı tezgahta.','The deck is locked. Ask for the key at the counter.'),[this.back()]);
      }
      return tx('Kayıt cihazını kullan','Use tape deck');
    }
    if(desk<2.96){
      if(press){
        g.player.yaw=Math.atan2(.04-dx,-2.93-dz);
        const room=g.rooms.cur!;
        const visit=()=>{g.rig.view={cam:room.w(-.76,1.72,-1.34),look:room.w(.04,1.29,-2.93),fov:48};this.witness(i);};
        if(i<2)this.talk(v.name+'   ·   €'+this.wardrobe.balance,tx('Sana nasıl yardımcı olabilirim?','What can I help you with?'),[
          [shift()+' · '+tapes()[i].name,visit],[tx('Kıyafetleri dene','Try on coats'),()=>this.wardrobe.open(i)],this.back()
        ]);else visit();
      }
      return tx('Konuş · ','Talk · ')+tapes()[i].name+(i<2?tx(' / Alışveriş',' / Shop'):'');
    }
    return null;
  }
  private back():Reply{return [tx('Devam et','Continue'),this.close];}
  private route(i:number):Reply{
    const v=stores[i];return [tx('Yol tarifi · ','Directions · ')+v.name,()=>{
      this.g.route.pin=destination(v);this.g.route.update(9,null);this.close();
    }];
  }
  private witness(i:number){
    const v=stores[i],a=tapes()[i],done=this.flags.has('tape:'+v.id);
    if(done){this.listen(i);return;}
    const ask=()=>{this.mark('heard:'+v.id);this.talk(a.name,a.clue+' '+tx('Anahtar sende.','Take the key.'),[this.back()]);};
    this.talk(a.name+'   /   '+v.name,a.greeting,[[a.ask,ask],[tx('Bunları kim kaydetti?','Who made these recordings?'),()=>{
      this.talk(a.name,tx('Bir baba ve kızı geceleri birbirine mesaj bırakıyordu. Işıklar söndüğünde son bant altı parçaya ayrıldı.','A father and daughter used to leave each other messages between shifts. The night the light went out, someone cut their last tape into six pieces.'),[[a.ask,ask],this.back()]);
    }],this.back()]);
  }
  private deck(i:number,n=0,miss=false){
    const a=tapes()[i];
    const keys:Reply[]=a.keys.map((key,j)=>[key,()=>{
      this.g.snd?.tape(i,j);
      if(j!==a.order[n])return this.deck(i,0,true);
      if(n+1<a.order.length)return this.deck(i,n+1);
      this.mark('tape:'+stores[i].id);this.g.snd?.found();this.listen(i,true);
    }]);
    this.talk(shift()+'   /   '+a.time+'   •   '+a.order.map((_,j)=>j<n?'●':'○').join(' '),
      (miss?tx('Parazit. Baştan deneyelim. ','Static. Try again from the start. '):'')+a.task+
      (n?'   '+a.order.slice(0,n).map(j=>a.keys[j]).join(' → '):''),[...keys,[tx('İpucunu hatırla','Recall clue'),()=>this.talk(a.name,a.clue,[[tx('Dene','Try it'),()=>this.deck(i,n)]])]]);
  }
  private listen(i:number,fresh=false){
    const a=tapes()[i],options:Reply[]=[];
    if(this.next)options.push(this.route(stores.indexOf(this.next)));
    else if(!this.ending)options.push([tx('Parçaları birleştir','Join the six recordings'),()=>this.final()]);
    else options.push([tx('Sonsöz','Epilogue'),()=>this.epilogue()]);
    options.push([tx('Kayıt defteri','Tape archive'),()=>this.archive()],this.back());
    this.talk(shift()+'   /   '+a.time+'   •   '+this.count+' / 6'+(fresh?'   ·   +€8':''),a.fragment,options);
  }
  archive(){
    const list=tapes().map((a,i)=>({...a,i})).filter(a=>this.flags.has('tape:'+stores[a.i].id)).sort((a,b)=>(parseFloat(a.time)+4)%24-(parseFloat(b.time)+4)%24);
    const options:Reply[]=list.map(a=>[a.time+'  '+a.name,()=>{this.g.snd?.tape(a.i,a.order[0]);this.listen(a.i);}]);
    if(!this.next&&!this.ending)options.push([tx('Parçaları birleştir','Join the six recordings'),()=>this.final()]);
    this.talk(shift()+'   /   '+this.count+' / 6',tx('O geceyi baştan dinle.','Piece together the night, from closing time to dawn.'),[...options,this.back()]);
  }
  private final(){
    this.talk('Sanne',tx('Babam kaseti benim için kesmiş. Sonunda benim sesim var. Onu saklayalım. Diğer altı sesi şehirle nasıl paylaşalım?','Dad cut the tape for me. There’s a seventh voice at the end. Mine. Let’s keep that between us. How shall we share the other six?'),[
      [tx('Gün doğumunda yayınla','Broadcast at sunrise'),()=>{this.mark('air');this.epilogue();}],
      [tx('Ödünç verilecek bir arşiv kur','Start a lending archive'),()=>{this.mark('library');this.epilogue();}]
    ]);
  }
  private epilogue(){
    this.g.snd?.found();
    this.talk(shift()+'   /   '+tx('Sonsöz','Epilogue'),this.ending==='air'?
      tx('Sabah altıda şehir iki kez kısa, bir kez uzun vurdu. Kwame o gün fazladan yaptığı ekmeği ilk kez sattı.','At six, the city knocked twice short and once long. For the first time, Kwame sold the extra loaf. Ask a passer-by what they heard.'):
      tx('Mei ilk kaseti ödünç verdi. Ertesi gün iki kaset geri geldi. Şimdi yoldan geçenlere hangi sesi eklediklerini sorabilirsin.','Mei lent out one tape. The next morning two came back. Ask passers-by which sound they added.'),[this.back()]);
  }
  get activeIndex(){for(let i=0;i<3;i++)if(this.flags.has('errand:'+i))return i;return -1;}
  get active(){return this.activeIndex>=0;}
  guide(i:number){
    const a=errands()[i];this.g.route.pin=destination(this.flags.has('picked:'+i)?a.to:a.from);this.g.route.update(9,null);
  }
  offer(i:number){
    const a=errands()[i],picked=this.flags.has('picked:'+i);
    if(this.flags.has('delivered:'+i)){this.talk(a.title,a.end,[this.back()]);return;}
    this.talk(a.title,(picked?a.drop:a.start)+'   '+a.from.name+' → '+a.to.name,[
      [this.activeIndex===i?tx('Yolu göster','Show route'):tx('Görevi kabul et','Take the errand'),()=>{
        if(this.active)this.flags.delete('errand:'+this.activeIndex);
        this.mark('errand:'+i);this.guide(i);this.close();
      }],this.back()
    ]);
  }
  animal(){
    const g=this.g,p=g.hpos;
    if(g.rooms.inside||!p||g.rooms.busy||g.trip.riding)return null;
    const dog=g.people.walk.find(w=>w.role==='dog'&&w.data.dog&&Math.abs(w.y-p.y)<1.5&&Math.hypot(w.data.dog.x-p.x,w.data.dog.z-p.z)<1.95);
    const a=dog?undefined:g.wildlife.nearby();
    if(!a&&!dog)return null;
    const kind=a?.kind??'dog',cat=kind==='cat',name=species(kind);
    if(g.input.enabled&&g.input.hit('KeyE')){
      const target=a??dog!.data.dog;
      g.player.yaw=Math.atan2(target.x-p.x,target.z-p.z);g.player.interactT=.85;
      if(dog){dog.data.talk=4;dog.data.dog.b=0;}
      a?.respond();
      const fresh=!this.flags.has('animal:'+kind);
      if(fresh){this.mark('animal:'+kind);g.snd?.found();}
      const n=this.observations.length;
      const reaction=cat?tx('Elini koklamak için yaklaşıyor.','The cat leans in to sniff your hand.'):dog?tx('Köpek seni selamlıyor.','The dog barks a greeting.'):tx('Sesine döndü.','It turns towards your call.');
      g.quest.on.toast?.(name+' · '+reaction+'  '+(fresh?'J  +1  ·  '+n+'  ·  +€2':''));
      if(n>=5&&!this.flags.has('watcher')){this.mark('watcher');g.snd?.bank(true);}
    }
    return cat?tx('Elini uzat · Kedi','Offer your hand · Cat'):dog?tx('Köpeği selamla','Greet dog'):tx('Seslen · ','Call softly · ')+name;
  }
  get observations(){return [...this.flags].filter(f=>f.startsWith('animal:')).map(f=>species(f.slice(7)));}
  meet(w:Walker){
    this.visitor=w; w.data.talk=3600;
    const i=(w.type+Math.floor(w.rnd*6))%6;
    const voice=tx('Eindhoven sakini','Eindhoven resident');
    const memories=[
      tx('İstasyon saatinin altında buluşurduk. İlk trenin sesini hâlâ tanırım.','We used to meet under the station clock. I still know the first train by its brakes.'),
      tx('Yağmurdan sonra bisiklet zilleri değişik çalıyor.','Bike bells sound different after the rain. There’s a little wobble in the note.'),
      tx('Fırıncı dükkânını açmadan önce bir şarkı mırıldanır.','The baker hums the same three bars every morning before he opens up.'),
      tx('Kitapçıda annemin bir sayfayı çevirişini duyar gibi oldum.','Someone turned a page in the bookshop just the way my mother used to.'),
      tx('Bir fincanın tabağa değmesi, benim için sabah demek.','For me morning starts with the sound of a cup touching its saucer.'),
      tx('Dedemin radyosu ısınırken önce hafifçe uğuldardı.','Grandad’s radio always hummed for a minute while the valves warmed up.')
    ];
    const next=this.next??stores[i],j=stores.indexOf(next);
    const options:Reply[]=[[this.ending==='library'?tx('Hangi sesi ekledin?','What did you add?'):tx('Ne duydun?','What did you hear?'),()=>this.talk(voice,memories[i],[this.route(i),this.back()])]];
    if(this.next)options.push([tx('Gece vardiyasını sor','Ask about the night shift'),()=>this.talk(voice,tapes()[j].name+' · '+next.name+'. '+tx('İçeri girip tezgaha git.','Go inside and ask at the counter.'),[this.route(j),this.back()])]);
    const jobs=errands();const task=this.active?this.activeIndex:[i%3,(i+1)%3,(i+2)%3].find(j=>!this.flags.has('delivered:'+j));
    if(task!==undefined)options.push([tx('Yardım et · ','Help out · ')+jobs[task].title,()=>this.offer(task)]);
    if(this.count)options.push([tx('Kayıt defteri','Tape archive'),()=>this.archive()]);
    options.push(this.back());
    this.talk(voice,this.ending==='air'?tx('Sabah altıda herkes radyoyu açmış.','Every radio in the street was on at six this morning.'):this.ending==='library'?tx('Yeni bir kayıt bıraktım.','I just left a recording at the archive.'):tx('O geceyi sen de hatırlıyor musun? Işıklar gitti ama radyolar çalmaya devam etti.','Do you remember that night? All the lights went out and the radios kept playing.'),options);
  }
}
function species(k:string){
  const names:Record<string,[string,string]>={cat:['Kedi','Cat'],rabbit:['Tavşan','Rabbit'],dog:['Köpek','Dog'],drake:['Erkek yeşilbaş','Mallard drake'],hen:['Dişi yeşilbaş','Mallard hen'],pigeon:['Güvercin','Pigeon'],tit:['Baştankara','Tit'],black:['Karatavuk','Blackbird'],crow:['Karga','Crow'],goose:['Kaz','Goose'],gull:['Martı','Gull'],heron:['Balıkçıl','Heron'],coot:['Sakarmeke','Coot'],swan:['Kuğu','Swan'],sparrow:['Serçe','Sparrow']};
  return names[k]?tx(...names[k]):k;
}
