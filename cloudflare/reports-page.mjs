// The page on which the owner reads bug reports and says which ones to fix. The key comes after the # of the link:
// that part never reaches a server or a log. Whatever a player wrote is put on the page with textContent only.
export const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lichtstad reports</title>
<style nonce="%NONCE%">
*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;background:#10181f;color:#f4efe4;font:16px/1.45 system-ui,sans-serif}
main{max-width:860px;margin:auto;padding:22px 16px 60px}h1{font:500 30px/1.1 Georgia,serif;color:#ffdca6;margin:0 0 14px}
nav{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px}button{font:inherit;color:inherit;border:0;border-radius:10px;background:#ffffff16;padding:10px 15px;min-height:44px;cursor:pointer}button:hover{background:#ffffff28}
button:focus-visible,textarea:focus-visible,a:focus-visible{outline:2px solid #ffc46b;outline-offset:2px}nav button{border-radius:99px;padding:8px 15px}nav .on,.go{background:#ffc46b;color:#14181d;font-weight:650}.go:hover{background:#ffd493}
article{background:#1a252e;border-radius:14px;padding:16px;margin:0 0 14px}article p{margin:0 0 10px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:17px}
small{color:#c5cbd0;font-size:13.5px}.pic{display:block;width:100%;padding:0;background:#0b1015;overflow:hidden;margin:10px 0;min-height:60px}.pic img{display:block;width:100%;max-height:52vh;object-fit:contain}.pic.big img{max-height:none}
textarea{width:100%;font:inherit;color:#fff;background:#ffffff10;border:1px solid #ffffff30;border-radius:10px;padding:9px 11px;min-height:46px;resize:vertical}
.row{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}details{margin:8px 0;color:#c5cbd0;font-size:13.5px}summary{cursor:pointer;padding:6px 0}pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:0;font-size:12.5px}
.tip{background:#ffc46b1f;border:1px solid #ffc46b66;border-radius:12px;padding:12px 14px;margin:0 0 14px}#say{min-height:1.4em;color:#ffd08a}
</style></head><body><main><h1>Lichtstad</h1><div id="say" role="status"></div><nav id="tabs"></nav><p class="tip" id="tip" hidden></p><section id="list"></section><button id="more" hidden></button></main>
<script nonce="%NONCE%">
const tr=navigator.language.startsWith('tr'),T=(a,b)=>tr?a:b,$=id=>document.getElementById(id);document.documentElement.lang=tr?'tr':'en';
const TABS=[['new',T('Yeni','New')],['fix',T('Düzeltilecek','To fix')],['done',T('Düzeltildi','Fixed')],['no',T('Düzeltilmeyecek','Not fixing')]];
let key=location.hash.slice(1),tab='new',all=[],after=null;
try{if(key)localStorage.setItem('lichtstad.review',key);else key=localStorage.getItem('lichtstad.review')||'';}catch{}
const say=s=>{$('say').textContent=s;};
const el=(t,c,s)=>{const e=document.createElement(t);if(c)e.className=c;if(s)e.textContent=s;return e;};
const btn=(s,go,c)=>{const b=el('button',c,s);b.type='button';b.onclick=go;return b;};
async function api(path,body){const r=await fetch('/reports'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+key,...(body?{'Content-Type':'application/json'}:{})},body:body&&JSON.stringify(body)});if(!r.ok)throw r.status;return r;}
const why=e=>e===401?T('Bu sayfa özel bağlantıyla açılır. Projedeki bağlantıyı kullan.','This page opens with its private link. Use the link from the project.'):T('Olmadı. Bağlantını kontrol edip yeniden dene.','That did not work. Check your connection and try again.');
const eye=new IntersectionObserver(L=>{for(const o of L)if(o.isIntersecting){eye.unobserve(o.target);api('/shot/'+o.target.dataset.id).then(r=>r.blob()).then(b=>{const i=el('img');i.alt=T('Oyuncunun ekranı','The player\\u2019s screen');i.src=URL.createObjectURL(b);o.target.append(i);}).catch(()=>o.target.append(el('small','',T('Resim yüklenemedi','The picture did not load'))));}},{rootMargin:'300px'});
function card(r){
  const a=el('article'),d=new Date(r.at),i=r.info||{};a.append(el('p','',r.text));
  a.append(el('small','',[d.toLocaleString(tr?'tr-TR':'en-GB',{dateStyle:'medium',timeStyle:'short'}),i.place,i.device].filter(x=>typeof x==='string').join(' \\u00b7 ')));
  if(r.shot){const p=btn('',()=>p.classList.toggle('big'),'pic');p.dataset.id=r.id;p.setAttribute('aria-label',T('Resmi büyüt veya küçült','Enlarge or shrink the picture'));a.append(p);eye.observe(p);}
  const more=el('details');more.append(el('summary','',T('Teknik bilgiler','Technical details')),el('pre','',Object.entries(i).map(([k,v])=>k+': '+(typeof v==='object'?JSON.stringify(v):v)).join('\\n')));a.append(more);
  const note=el('textarea');note.rows=1;note.maxLength=1000;note.value=r.note||'';note.placeholder=T('Claude için not (isteğe bağlı)','Note for Claude (optional)');note.setAttribute('aria-label',note.placeholder);a.append(note);
  const row=el('div','row'),to=(state,s,c)=>row.append(btn(s,async()=>{const B=[...row.children];B.forEach(b=>b.disabled=true);try{Object.assign(r,await(await api('/mark',{id:r.id,state,note:note.value})).json());say('');draw();}catch(e){say(why(e));B.forEach(b=>b.disabled=false);}},c));
  if(r.state!=='fix')to('fix',T('Evet, düzelt','Yes, fix it'),'go');else{to('fix',T('Notu kaydet','Save note'));to('done',T('Düzeltildi','Mark as fixed'));}
  if(r.state!=='no')to('no',T('Hayır','No'));if(r.state!=='new')to('new',T('Yenilere geri al','Back to new'));
  a.append(row);return a;}
function draw(){
  $('tabs').replaceChildren(...TABS.map(([id,s])=>{const b=btn(s+' '+all.filter(r=>r.state===id).length+(after?'+':''),()=>{tab=id;draw();},id===tab?'on':'');b.setAttribute('aria-pressed',String(id===tab));return b;}));
  const L=all.filter(r=>r.state===tab);$('list').replaceChildren(...(L.length?L.map(card):[el('p','',T('Burada rapor yok.','No reports here.'))]));
  $('tip').hidden=tab!=='fix'||!L.length;$('tip').textContent=T('Hazır olduğunda projede Claude\\u2019a \\u201cOnayladığım hata raporlarını düzelt\\u201d yaz.','When you are ready, write \\u201cFix the bug reports I approved\\u201d to Claude in the project.');$('more').hidden=!after;}
async function load(){say(T('Yükleniyor','Loading'));try{const o=await(await api('/list'+(after?'?after='+encodeURIComponent(after):''))).json();all.push(...o.list);after=o.after;say('');draw();}catch(e){say(why(e));}}
$('more').textContent=T('Daha eski raporlar','Older reports');$('more').onclick=load;load();
</script></body></html>`;
