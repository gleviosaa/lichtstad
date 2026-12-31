import { ENIGMAS, type Enigma } from '../game/enigma/list';
import { PuzzleProgress, type EnigmaSave } from '../game/enigma/progress';
import { L } from '../game/enigma/board';
import { mothName, portrait } from '../game/enigma/wings';
import { EnigmaSheet, ENIGMA_CSS } from '../ui/enigma-sheet';
import { el, btn, SHEET_CSS } from '../ui/sheet';
import { lang, LANGS, setLang, tx } from '../ui/text';
import { friends } from './room';
import { cityMap } from './map';
import { openReport, reporting, snapshot } from '../ui/report';
import './city.css';

const key = 'lichtstad.save.1';
type Save = { enigma?: EnigmaSave; wallet?: {cash:number; paid:Record<string,number>} };
function read(): Save {
  const value = JSON.parse(localStorage.getItem(key) || '{}');
  if (!value || Array.isArray(value) || typeof value !== 'object') throw Error('Invalid save');
  return value;
}
const ui = document.getElementById('ui')!;
document.getElementById('c')?.remove();
document.documentElement.lang = lang;
document.head.append(el('style','',SHEET_CSS + ENIGMA_CSS));
const shell=el('main','pocket'), warning=el('small','notice');
let save:Save={}, writable=true;
const warn=()=> {writable=false;warning.textContent=tx('İlerleme yalnızca bu sekmede saklanıyor.','Progress is only available in this tab.');};
try {save=read();} catch {warn();}
const wallet={balance:save.wallet?.cash ?? 0};
const progress=new PuzzleProgress(amount=>{wallet.balance+=amount;});
progress.load(save.enigma);
const host={mapMode:true,wallet,enigmas:progress};
const params=new URLSearchParams(location.search);
let chosen=ENIGMAS.find(e=>e.id===params.get('stop')) ??
  ENIGMAS.find(e=>progress.at[e.id]) ?? ENIGMAS.find(e=>e.id==='names')!;
const header=el('header'), brand=el('div'), score=el('strong'), tabs=el('nav'), content=el('div','content');
brand.append(el('small','','EINDHOVEN  /  NL'),el('h1','','Lichtstad'));
const settings=btn('•••',()=>show('options'),'more');
settings.setAttribute('aria-label',tx('Seçenekler','Options'));
header.append(brand,score,settings);
shell.append(header,warning,content,tabs);ui.append(shell);
const map=cityMap(progress, select);
const party=friends(()=>chosen,select);
const album=progress.album;
const summary=el('section','summary');
const pages={map:btn(tx('Harita','Map'),()=>show('map')),list:btn(tx('Bulmacalar','Puzzles'),()=>show('list')),
  moths:btn(tx('Kelebekler','Moths'),()=>show('moths')),friends:party.toggle};
party.toggle.onclick=()=>show('friends');
tabs.append(...Object.values(pages));
type Page = keyof typeof pages | 'options';
let page:Page='map', desk:EnigmaSheet<typeof host>|undefined;
function refresh() {
  score.textContent=progress.done.size+' / '+ENIGMAS.length+'   ·   €'+wallet.balance;
}
progress.on.store=()=>{
  refresh();
  if(!writable)return;
  try {
    const latest=read();
    latest.enigma=progress.save();
    latest.wallet={cash:wallet.balance,paid:latest.wallet?.paid||{}};
    localStorage.setItem(key,JSON.stringify(latest));
  } catch {warn();}
};
function select(e:Enigma) {
  chosen=e;
  party.move();
  show('map');
}
function play(e:Enigma,moon=false) {
  if(desk)return;
  chosen=e;party.move();
  const sheet=desk=new EnigmaSheet(host,e);
  shell.inert=true;
  const overlay=el('div','veil');
  ui.append(overlay,sheet.root);
  let frame=0,last=performance.now();
  function draw(t:number){
    sheet.update(Math.min(.1,(t-last)/1000));last=t;
    if(desk===sheet)frame=requestAnimationFrame(draw);
  }
  sheet.close=()=>{
    cancelAnimationFrame(frame);sheet.shut();
    sheet.root.querySelectorAll('canvas').forEach(c => { c.width = c.height = 0; });
    sheet.root.remove();overlay.remove();
    desk=undefined;shell.inert=false;show('map');
  };
  sheet.open(moon);frame=requestAnimationFrame(draw);
}
addEventListener('keydown',e=>{if(reporting())return;if(e.key==='Escape')desk?.leave();else desk?.key(e);});
function stopCard(e:Enigma) {
  const i=ENIGMAS.indexOf(e);
  const step=(delta:number)=>select(ENIGMAS[(i+delta+ENIGMAS.length)%ENIGMAS.length]);
  const row=el('div','stop'),title=el('div');
  title.append(el('small','',String(i+1).padStart(2,'0')+'   /   '+e.place),el('h2','',L(e.name)));
  const prev=btn('‹',()=>step(-1)), next=btn('›',()=>step(1));
  prev.setAttribute('aria-label',tx('Önceki','Previous'));next.setAttribute('aria-label',tx('Sonraki','Next'));
  row.append(prev,title,next);
  const solved=progress.done.has(e.id),started=!!progress.at[e.id];
  const actions=el('div','actions');
  actions.append(btn(started?tx('Devam et','Resume'):solved?tx('Tekrar oyna','Play again'):tx('Oyna','Play puzzle'),()=>play(e),'gold'));
  if(progress.special(e))actions.append(btn('☾ '+tx('Gece uçuşu','Night flight'),()=>play(e,true),'moon'));
  summary.replaceChildren(row,el('p','',L(e.tale)),actions);
}
function list() {
  const box=el('section','scroll');
  box.append(el('h2','',tx('Şehirdeki bulmacalar','City puzzles')));
  const add=(e:Enigma,night=false)=>{
    const b=btn('',()=>play(e,night),'place');
    const complete=night?album.completed(e.id):progress.done.has(e.id);
    const i=ENIGMAS.indexOf(e);
    const desc=el('div');
    desc.append(el('b','',night?mothName(i):L(e.name)),el('small','',e.place));
    b.append(el('span','',complete?'✓':night?'☾':String(i+1)),desc,el('small','',night?'›':'★'.repeat(e.stars)));
    box.append(b);
  };
  box.append(el('h3','',tx('Bu gecenin uçuşları','Tonight’s flights')));
  for(const i of album.slots)add(ENIGMAS[i],true);
  box.append(el('h3','',tx('Tüm duraklar','All stops')));
  for(const e of ENIGMAS)add(e);
  return box;
}
function moths() {
  const box=el('section','scroll'),grid=el('div','grid');
  box.append(el('h2','',tx('Kelebekler','Moths')+' · '+(progress.done.size+album.moon.size)+' / '+ENIGMAS.length*2),
    el('p','',tx('Her bulmaca bir kelebek kazandırır. Üç gece uçuşu her gece değişir.',
    'Each puzzle reveals a moth. Three night flights change at midnight. Tap a moth to visit its stop.')),grid);
  for (const moon of [false,true]) ENIGMAS.forEach((e,i)=>{
    const owned=(moon?album.moon:progress.done).has(e.id);
    const b=btn('',()=>moon?play(e,true):select(e),'specimen');
    const pic=portrait(i,moon,album.stamps[e.id]?.count||1);
    if(!owned)pic.style.opacity='.22';
    b.disabled=moon&&!progress.special(e);
    b.append(pic,el('b','',(moon?'☾ ':'')+(owned?mothName(i):e.place)));
    grid.append(b);
  });
  return box;
}
function options(){
  const box=el('section','scroll');
  const full=new URL(location.href);full.searchParams.set('mode','3d');
  box.append(el('h2','',tx('Oyun seçenekleri','Game options')),
    el('p','',tx('Haritada tüm bulmacaları oynayabilirsin. 3B şehir daha çok bellek kullanır ve bazı telefonlarda kapanabilir.',
    'The map includes every cabinet puzzle. The full 3D city uses more memory and may close on some phones.')),
    btn(tx('3B şehri dene','Try the 3D city'),()=>location.assign(full.href)),
    ...LANGS.filter(([l])=>l!==lang).map(([l,name])=>btn(name,()=>{setLang(l);location.reload();})),
    btn(tx('Hata bildir','Report a bug'),()=>{show('map');openReport(snapshot(null),{place:'puzzle map',puzzle:chosen.id},()=>{});}),
    el('p','','© OpenStreetMap contributors · ODbL · Gemeente Eindhoven · PDOK'));
  return box;
}
function show(next:Page){
  page=next;album.refresh();refresh();
  for(const [id,b] of Object.entries(pages))b.setAttribute('aria-pressed',String(id===page));
  // Release the album's drawing buffers immediately on WebKit.
  content.querySelectorAll<HTMLCanvasElement>('.specimen canvas').forEach(canvas => {
    canvas.width = canvas.height = 0;
  });
  content.replaceChildren();content.scrollTop=0;
  if(page==='map'){stopCard(chosen);content.append(map.root,summary);map.focus(chosen);}
  if(page==='list')content.append(list());
  if(page==='moths')content.append(moths());
  if(page==='friends'){party.toggle.textContent=party.label;content.append(party.panel);}
  if(page==='options')content.append(options());
}
show(params.has('room')?'friends':'map');
setInterval(()=>{if(!desk&&album.refresh()&&page!=='friends')show(page);},15000);
