import type { Game } from '../game/game';
import { ENIGMAS } from '../game/enigma/list';
import { mothName, portrait } from '../game/enigma/wings';
import { el, card, btn } from './sheet';
import { tx } from './text';

export function mothAlbum(g:Game, body:HTMLElement, close:()=>void){
  const E=g.enigmas, A=E.album;
  A.refresh();
  const pin=(i:number)=>{
    const c=E.where(ENIGMAS[i]);
    if(c){g.route.pin={...E.door(c),label:'☾ '+E.place(c.e)};close();}
  };
  const daily=el('div','ls');
  daily.style.gridTemplateColumns='1fr';
  body.append(el('b','',tx('☾ Bu gece Eindhoven','☾ Tonight in Eindhoven')),
    el('p','',tx('Her gün üç parkurun fenerleri yeniden söner. Birini seç, fenerleri yakıp sandığa kadar tırman. Gündüz de oynanır.','Every day the lamps of three courses go dark again. Pick one, light them and climb to the chest. Play any time of day.')),daily);
  A.slots.forEach((i,n)=>{
    const e=ENIGMAS[i],c=E.where(e),m=A.completed(e.id),started=E.at['c-'+e.id];
    const distance=c?' · '+Math.round(Math.hypot(c.x-g.hpos.x,c.z-g.hpos.z))+' m':'';
    const b=card((m?'✓ ':'')+E.place(e)+distance,'★'.repeat(n+1)+' · '+mothName(i)+(started?tx(' · Devam',' · Resume'):''),()=>pin(i));
    b.classList.add('moonStop');daily.append(b);
  });
  body.append(el('p','',tx('Bir parkur başka bir gece yeniden geldiğinde bitir, kelebeğinin kanatlarına birer altın benek eklenir. En fazla üç.','When a course comes round again on another night, finish it to add a gold spot to each wing. Up to three per moth.')));
  const tabs=el('div','forms'),grid=el('div','specimens');
  body.append(tabs,el('p','',tx('Bir parkur bitir, bir kelebek bul. Sana eşlik etmesi için seç, bırakmak için tekrar dokun.','Each street course hides a moth. Tap a collected moth to bring it along. Tap again to let it rest.')),grid);
  function show(moon:boolean){
    tabs.replaceChildren(btn(tx('Şehir','City')+' '+E.done.size+'/'+ENIGMAS.length,()=>show(false),moon?'bt':'bt go'),
      btn(tx('☾ Ay','☾ Moon')+' '+A.moon.size+'/'+ENIGMAS.length,()=>show(true),moon?'bt go':'bt'));
    grid.replaceChildren();
    const collected=moon?A.moon:E.done;
    const order=ENIGMAS.map((e,i)=>({e,i})).sort((a,b)=>Number(collected.has(b.e.id))-Number(collected.has(a.e.id)));
    order.forEach(({e,i},position)=>{
      const key=(moon?'moon:':'')+e.id,selected=A.companion===key,owned=collected.has(e.id);
      const count=A.stamps[e.id]?.count??1;
      const pic=portrait(i,moon,count);
      if(!owned)pic.className='unknown';
      const active=!moon||E.special(e);
      const label=owned?mothName(i)+(moon?' · '+count:''):E.place(e);
      const sub=owned?(selected?tx('✓ Yanında','✓ Following'):E.place(e)):active?tx('Yol tarifi →','Get directions →'):tx('Başka bir gece','Another night');
      const b=card(label,sub,()=>{
        if(!owned){pin(i);return;}
        E.follow(selected?'':key);
        show(moon);(grid.children[position] as HTMLButtonElement).focus({preventScroll:true});
      },selected,pic);
      b.disabled=!owned&&!active;
      if(owned)b.setAttribute('aria-pressed',String(selected));
      grid.append(b);
    });
  }
  show(A.companion.startsWith('moon:'));
}
