import type {Game} from '../game/game';
import {jobName} from '../game/work';
import {RANK} from '../game/orders';
import {touchMode} from '../core/touch-mode';
import {tx} from './text';

export const WORK_CSS=`
#ui .wk{position:absolute;left:50%;bottom:4%;transform:translateX(-50%);width:min(640px,94vw);box-sizing:border-box;padding:16px 20px 18px;border-radius:14px;background:rgba(14,20,25,.95);border:1px solid #fff2;pointer-events:auto;touch-action:manipulation}
.wk[hidden]{display:none!important}
.wk header{display:flex;align-items:baseline;gap:14px;font-size:14px;color:#ddd3c0}.wk header b{color:#ffd08a;font-weight:650}.wk header span:nth-child(2){flex:1}
#ui .wk .lv{padding:6px 10px;margin:-6px -8px -6px 0;color:#e9dfc9;border-radius:7px}
.wk h3{margin:9px 0 2px;font-size:25px;font-weight:500;line-height:1.2}.wk p{margin:0;font-size:16px;min-height:1.45em;color:#efe7d8}
.wk .ps{display:flex;gap:5px;margin:12px 0}.wk .ps i{flex:1;height:5px;border-radius:3px;background:#ffffff24}.wk .ps .a{background:#fff3d9}.wk .ps .m3{background:#8fd694}.wk .ps .m2{background:#ffc46b}.wk .ps .m1{background:#e2775c}
.wk .tr{position:relative;height:38px;border-radius:8px;background:#ffffff1c;margin:6px 0 4px;overflow:hidden}
.wk .tr.fry{background:linear-gradient(90deg,#f3e7bd,#f0cf74 45%,#dba03a 68%,#8a4a1c 86%,#2b1810)}.wk .tr.heat{background:linear-gradient(90deg,#4d86a8,#8cb5b0 40%,#e6c37a 62%,#d9673f 84%,#a32b20)}
.wk .zn{position:absolute;top:0;bottom:0;background:#8fd69466;border:solid #dcffd9;border-width:0 3px;box-sizing:border-box}.wk .fry .zn,.wk .heat .zn{background:none;border-color:#10181d;box-shadow:0 0 0 2px #fff inset}
.wk .nd{position:absolute;top:0;bottom:0;left:0;width:5px;margin-left:-2.5px;border-radius:3px;background:#fff;box-shadow:0 0 0 2px #10181d;will-change:left}
.wk .rd{font-size:14px;font-variant-numeric:tabular-nums;min-height:1.4em;color:#e6dccb}
.wk .ac{display:flex;gap:9px;flex-wrap:wrap;margin-top:8px}
#ui .wk .ac button{flex:1 1 0;min-width:88px;min-height:50px;padding:8px 14px;border-radius:9px;background:#ffffff14;font-size:16px;touch-action:none;-webkit-touch-callout:none}
#ui .wk .ac button:hover{background:#ffffff26}#ui .wk .ac .go{background:#ffc46b;color:#14181d;font-weight:650;flex-grow:2}#ui .wk .ac .go:hover{background:#ffd493}#ui .wk .ac button:active{transform:translateY(1px)}
.wk .ks{display:flex;gap:7px;flex-wrap:wrap;margin:8px 0 4px;min-height:38px}.wk .ks i{width:38px;height:38px;border-radius:8px;display:grid;place-items:center;font:600 20px system-ui;background:#ffffff18}.wk .ks .ok{background:#8fd694;color:#10231a}.wk .ks .at{background:#fff3d9;color:#14181d}
.wk .st{font-size:28px;color:#ffc46b;letter-spacing:3px;line-height:1.2}
.wl{position:absolute;right:264px;top:26px;padding:6px 14px;border-radius:99px;background:rgba(14,17,21,.72);font-size:16px;font-weight:650;color:#ffe0ad;font-variant-numeric:tabular-nums;white-space:nowrap;transition:opacity .3s}.wl.up{background:#ffc46b;color:#14181d}
.hud.in .wl{right:20px}
@media(max-width:760px){.wl{right:188px}}
@media(max-height:500px){#ui .wk{padding:9px 14px 10px;bottom:6px}.wk h3{font-size:19px;margin:3px 0 0}.wk p{font-size:14px}.wk .ps{margin:6px 0}.wk .tr{height:28px}#ui .wk .ac button{min-height:44px;font-size:14px}.wk .ks,.wk .ks i{min-height:30px;height:30px}}
.touch #ui .wk{bottom:var(--base)}.touch #ui .wl{right:var(--right);top:calc(var(--top) + 110px);font-size:14px;padding:4px 11px}.touch #ui .wl{pointer-events:none}
@media(orientation:portrait){.touch #ui .job{top:calc(var(--top) + 152px);max-width:calc(100vw - 24px);box-sizing:border-box}}
`;
const el=<K extends keyof HTMLElementTagNameMap>(t:K,c='',s='')=>{const e=document.createElement(t);if(c)e.className=c;if(s)e.textContent=s;return e;};
const starText=(n:number)=>'★'.repeat(n)+'☆'.repeat(3-n);

/** The workbench on screen: what was ordered, the step at hand and the hands to do it with. */
export class WorkPanel {
  root=el('section','wk');private key='';private needle?:HTMLElement;private read?:HTMLElement;private pips:HTMLElement[]=[];
  private word='';
  constructor(private g:Game,host:HTMLElement){
    this.root.hidden=true;this.root.setAttribute('role','dialog');host.append(this.root);
    this.root.addEventListener('contextmenu',e=>e.preventDefault());
    addEventListener('keyup',e=>this.up(e));addEventListener('blur',()=>{const S=this.g.work?.shift;S?.release();S?.side(0,false);});
    g.work.on.mark=m=>{this.word=m>.88?tx('Tam kıvamında','Just right'):m>.62?tx('Güzel','Good'):m>.3?tx('İdare eder','It will do'):tx('Kaçtı','Missed it');};
  }
  open(){this.key='';this.root.hidden=false;}
  close(){this.root.hidden=true;this.root.replaceChildren();}
  private kb(k:string,s:string){return touchMode?s:k+'\t'+s;}
  /** pointer and keyboard do the same; a held button must also let go outside of itself */
  private button(text:string,down:()=>void,up?:()=>void,go=false){
    const b=el('button',go?'go':''),[k,s]=text.split('\t');if(s)b.append(el('kbd','',k),s);else b.textContent=text;
    if(up){
      b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);down();};
      b.onpointerup=b.onpointercancel=()=>up();
    }else b.onclick=down;
    return b;
  }
  private draw(){
    const W=this.g.work,S=W.shift!,R=this.root,s=S.step;
    R.replaceChildren();this.needle=this.read=undefined;this.pips=[];R.setAttribute('aria-label',jobName(W.job));
    const head=el('header'),earned=S.pay.reduce((a,b)=>a+b,0);
    const leave=el('button','lv',touchMode?tx('Bırak','Leave'):tx('Esc  Bırak','Esc  Leave'));leave.onclick=()=>W.leave();
    head.append(el('b','',jobName(W.job)),el('span','',W.grade(W.job)+(S.phase==='end'?'':'  ·  '+tx('Müşteri','Customer')+' '+(S.k+1)+'/'+S.N)),el('b','','€'+earned),leave);
    R.append(head);
    const row=el('div','ac');
    if(S.phase==='end'){
      const best=W.tally[W.job].best;
      R.append(el('h3','serif',tx('Vardiya bitti','Shift finished')+'  ·  +€'+earned),el('div','st',S.stars.map(starText).join('  ')));
      R.append(el('p','',(W.up?tx('Yeni seviye: ','New grade: ')+RANK()[W.up]+'. '+(W.up===2?tx('Yeni siparişler ve daha yüksek ücret açıldı.','New orders and better pay are open.'):tx('En zor siparişler artık sana geliyor.','The hardest orders now come to you.')):RANK()[W.level(W.job)]+'  ·  '+W.progress(W.job))+'   ·   '+tx('En iyi vardiyan','Best shift')+' €'+best));
      row.append(this.button(this.kb('1',tx('Tekrar çalış','Work again')),()=>W.again(),undefined,true),this.button(this.kb('2',tx('Bitir','Finish')),()=>W.leave()));
      R.append(row);return;
    }
    R.append(el('h3','serif',S.now.name));
    const ps=el('div','ps');S.now.steps.forEach((_,i)=>{const m=S.marks[i],p=el('i',m===undefined?(i===S.i&&S.phase==='do'?'a':''):m>.8?'m3':m>.45?'m2':'m1');ps.append(p);this.pips.push(p);});
    if(S.phase==='order'){
      R.append(el('p','',this.say()),ps);row.append(this.button(this.kb(tx('Boşluk','Space'),tx('Başla','Start')),()=>S.start(),undefined,true));R.append(row);return;
    }
    if(S.phase==='served'){
      const n=S.stars.length-1;R.append(el('div','st',starText(S.stars[n])),el('p','',[tx('Hmm. Yine de teşekkürler.','Hmm. Thanks anyway.'),tx('Olur, teşekkürler.','That will do, thanks.'),tx('Güzel olmuş, eline sağlık.','Nice work, thank you.'),tx('Kusursuz! Üstü kalsın.','Perfect! Keep the change.')][S.stars[n]]+'   +€'+S.pay[n]));return;
    }
    const said=el('p','',S.phase==='show'?this.word:s.title);if(S.phase==='show')said.setAttribute('aria-live','polite');R.append(ps,said);
    if(s.kind==='pick')s.options!.forEach((o,i)=>row.append(this.button(this.kb(String(i+1),o),()=>S.choose(i))));
    else if(s.kind==='keys'){
      const k=el('div','ks');S.keys.forEach((d,i)=>k.append(el('i',i<S.at?'ok':i===S.at?'at':'',d<0?'←':'→')));R.append(k);
      row.append(this.button(this.kb('A','←'),()=>S.side(-1)),this.button(this.kb('D','→'),()=>S.side(1)));
    }else{
      const t=el('div','tr'+(s.look?' '+s.look:'')),z=el('div','zn'),[a,b]=S.zone;z.style.left=a*100+'%';z.style.width=(b-a)*100+'%';
      this.needle=el('div','nd');t.append(z,this.needle);R.append(t);if(s.read){this.read=el('div','rd');R.append(this.read);}
      if(s.kind==='turn')row.append(this.button(this.kb('A','◀'),()=>S.side(-1),()=>S.side(0,false)));
      row.append(s.kind==='hold'?this.button(this.kb(tx('Boşluk','Space'),s.act!),()=>S.press(),()=>S.release(),true):this.button(this.kb(tx('Boşluk','Space'),s.act!),()=>S.press(),undefined,true));
      if(s.kind==='turn')row.append(this.button(this.kb('D','▶'),()=>S.side(1),()=>S.side(0,false)));
    }
    R.append(row);
  }
  private say(){
    const S=this.g.work.shift!,j=this.g.work.job,k=S.k%3;
    if(j==='fiets')return [tx('Trenim yirmi dakika sonra. Yetişir mi?','My train leaves in twenty minutes. Can you make it?'),tx('Dün geceden beri böyle.','It has been like this since last night.'),tx('Çocuğu okuldan almam lazım.','I have to fetch my child from school.')][k];
    if(j==='friet')return [tx('Çıtır olsun lütfen.','Crispy, please.'),tx('Uzun yoldan geldik, çok açız.','We came a long way and we are starving.'),tx('Burada yiyeceğim.','I will eat it right here.')][k];
    return [tx('Günaydın, bir tane alabilir miyim?','Morning, may I have one?'),tx('Acelem yok, güzel olsun.','No rush, make it a good one.'),tx('Aynısından bir arkadaşım övdü.','A friend told me yours is the best.')][k];
  }
  update(){
    const S=this.g.work.shift;if(!S||this.root.hidden)return;
    const key=[S.phase,S.k,S.i,S.at,S.miss,S.pay.length].join();
    if(key!==this.key){this.key=key;this.draw();}
    if(this.needle){this.needle.style.left=S.needle*100+'%';if(this.read){const r=S.step.read!(S.v);if(this.read.textContent!==r)this.read.textContent=r;}}
  }
  down(e:KeyboardEvent){
    const W=this.g.work,S=W.shift;if(!S)return;const c=e.code;
    if(c==='Escape'){W.leave();return;}
    // a button reached with Tab keeps its own Enter and Space
    if((c==='Enter'||c==='Space')&&document.activeElement instanceof HTMLButtonElement&&document.activeElement.classList.contains('lv'))return;
    if(/^(Space|Enter|Arrow)/.test(c))e.preventDefault();
    if(e.repeat)return;
    if(S.phase==='end'){if(c==='Digit1')W.again();else if(c==='Digit2'||c==='KeyE')W.leave();return;}
    if(c==='Space'||c==='Enter'||c==='KeyE')S.press();
    else if(c==='KeyA'||c==='ArrowLeft')S.side(-1);
    else if(c==='KeyD'||c==='ArrowRight')S.side(1);
    else if(/^Digit[1-9]$/.test(c))S.choose(Number(c[5])-1);
  }
  private up(e:KeyboardEvent){
    const S=this.g.work?.shift;if(!S)return;const c=e.code;
    if(c==='Space'||c==='Enter'||c==='KeyE'){e.preventDefault();S.release();}
    else if(/^(KeyA|KeyD|ArrowLeft|ArrowRight)$/.test(c)&&S.phase==='do'&&S.step.kind==='turn')S.side(0,false);
  }
}
