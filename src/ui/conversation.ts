import { touchMode } from '../core/touch-mode';
import {tx} from './text';
export type Reply=[string,()=>void];
export type Talk=(who:string,line:string,replies:Reply[])=>void;
export class Conversation {
  private panel=document.createElement('section');
  private choices:Reply[]=[];
  constructor(root:HTMLElement,private close:()=>void){
    const css=document.createElement('style');css.textContent=`
#ui .conversation{pointer-events:auto;background:linear-gradient(125deg,#101d24f7,#0d151bfa);box-shadow:0 12px 50px #0006;z-index:60;position:absolute;bottom:4%;left:50%;transform:translateX(-50%);width:min(710px,92vw);box-sizing:border-box;max-height:85vh;overflow:auto;border:1px solid #fff3;border-radius:16px;padding:20px 24px;color:#faf3e6}
#ui .conversation header{font-size:13px;font-weight:650;letter-spacing:1px;color:#ffd69c}
#ui .conversation p{font:clamp(17px,2.1vw,22px)/1.36 Georgia,serif;margin:10px 0 16px}
#ui .conversation button{padding:10px 14px;font-size:14px;line-height:1.3;background:#ffffff10;border-radius:9px;margin:3px 6px 2px 0;text-align:left}
#ui .conversation button:hover,#ui .conversation button:focus-visible{background:#ffcf88;color:#15232c}
#ui .conversation .dismiss{float:right;background:none;font-size:12px;margin:0;padding:0 0 3px;color:#e9dfc9}
`;document.head.append(css);this.panel.className='conversation';this.panel.hidden=true;
    this.panel.setAttribute('role','dialog');this.panel.setAttribute('aria-live','polite');root.append(this.panel);
  }
  show:Talk=(who,line,choices)=>{
    const panel=this.panel;panel.replaceChildren();panel.hidden=false;this.choices=choices;
    panel.setAttribute('aria-label',who);
    const add=(tag:string,s:string)=>{const a=document.createElement(tag);a.textContent=s;panel.append(a);return a;};
    const leave=add('button',touchMode?tx('Ayrıl','Leave'):tx('Esc  ·  Ayrıl','Esc  ·  Leave'));leave.className='dismiss';leave.onclick=()=>this.dismiss();
    add('header',who);add('p',line);
    choices.forEach(([label,run],i)=>{add('button',touchMode?label:(i+1)+'   '+label).onclick=run;});
  };
  dismiss(){this.choices=[];this.panel.hidden=true;this.close();}
  key(e:KeyboardEvent){
    if(e.repeat)return;
    if(e.code==='Escape')this.dismiss();
    else if(/^Digit[1-9]$/.test(e.code))this.choices[Number(e.code[5])-1]?.[1]();
  }
}
