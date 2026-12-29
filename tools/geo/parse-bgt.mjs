// BGT (Dutch 1:500 base map) GML -> compact line-delimited JSON, current objects only
import fs from 'fs'; import { spawn } from 'child_process'; import { toWorld } from './rd.mjs';
const dir=decodeURIComponent(new URL('../../.cache/geo/bgt/',import.meta.url).pathname); const zip=dir+'extract2.zip'; const type=process.argv[2];
const p=spawn('unzip',['-p',zip,`bgt_${type}.gml`]); p.stdout.setEncoding('utf8'); const out=fs.createWriteStream(dir+type+'.ndjson'); let buf='',n=0,skip=0; const stat={};
const tag=(s,t)=>{const a=s.indexOf(':'+t+'>');if(a<0)return'';const b=s.indexOf('<',a);return s.slice(a+t.length+2,b);};
const nums=(t)=>{const a=t.trim().split(/\s+/),o=[];for(let i=0;i+1<a.length;i+=2){const[x,z]=toWorld(+a[i],+a[i+1]);o.push(Math.round(x*1000)/1000,Math.round(z*1000)/1000);}return o;};
// arcs come as three points: start, middle, end
const arc=(q)=>{const o=[];for(let i=0;i+5<q.length;i+=4){const[ax,ay,bx,by,cx,cy]=q.slice(i,i+6);const d=2*(ax*(by-cy)+bx*(cy-ay)+cx*(ay-by));if(Math.abs(d)<1e-6){o.push(ax,ay,bx,by,cx,cy);continue;}const a2=ax*ax+ay*ay,b2=bx*bx+by*by,c2=cx*cx+cy*cy;const ux=(a2*(by-cy)+b2*(cy-ay)+c2*(ay-by))/d,uy=(a2*(cx-bx)+b2*(ax-cx)+c2*(bx-ax))/d,r=Math.hypot(ax-ux,ay-uy);let s=Math.atan2(ay-uy,ax-ux),m=Math.atan2(by-uy,bx-ux),e=Math.atan2(cy-uy,cx-ux);const T=Math.PI*2;const ccw=((m-s+T*2)%T)<((e-s+T*2)%T);let w=((e-s+T*2)%T);if(!ccw)w-=T;const k=Math.max(2,Math.ceil(Math.abs(w)/.25));for(let j=0;j<=k;j++)o.push(ux+Math.cos(s+w*j/k)*r,uy+Math.sin(s+w*j/k)*r);}return o;};
const curve=(s)=>{const o=[];const re=/<gml:(posList|pos)[^>]*>([^<]*)</g;let m;while((m=re.exec(s))){const pre=s.slice(Math.max(0,m.index-160),m.index);const q=nums(m[2]);o.push(...(/<gml:Arc(String)?\b[^>]*>\s*$/.test(pre)?arc(q):q));}return o;};
function feat(s){ if(s.includes(':eindRegistratie>')){skip++;return;} const st=tag(s,'bgt-status'); if(st&&st!=='bestaand'){skip++;return;}
  const f=tag(s,'bgt-functie')||tag(s,'function')||tag(s,'bgt-type')||tag(s,'class'), v=tag(s,'bgt-fysiekVoorkomen'), pv=tag(s,'plus-fysiekVoorkomen')||tag(s,'plus-functie')||tag(s,'plus-type'), lvl=+tag(s,'relatieveHoogteligging')||0; const g=[];
  const re=/<gml:(exterior|interior)>([\s\S]*?)<\/gml:\1>/g; let m,has=false; let poly=null; while((m=re.exec(s))){has=true;const r=curve(m[2]);if(r.length<6)continue;if(m[1]==='exterior'){poly=[r];g.push(poly);}else poly?.push(r);} let k='P'; if(!has){const c=curve(s);if(!c.length)return;k=c.length===2?'p':'L';g.push([c]);}
  n++; const key=[f,v,pv].join('|'); stat[key]=(stat[key]||0)+1; out.write(JSON.stringify([f,v,pv,lvl,k,g,tag(s,'opTalud')==='true'?1:0])+'\n'); }
for await(const c of p.stdout){buf+=c;let i;while((i=buf.indexOf('</gml:featureMember>'))>=0){feat(buf.slice(0,i));buf=buf.slice(i+20);}}
out.end(); console.log(type,n,'current,',skip,'archived skipped'); for(const[k,c]of Object.entries(stat).sort((a,b)=>b[1]-a[1]).slice(0,26))console.log('  ',c,k);
