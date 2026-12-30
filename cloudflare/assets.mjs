import {createHash} from 'node:crypto';
import {readdirSync,readFileSync} from 'node:fs';
import {extname,join,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as wait} from 'node:timers/promises';

const root=fileURLToPath(new URL('../dist/',import.meta.url));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css',
  '.json':'application/json','.bin':'application/octet-stream','.webp':'image/webp','.jpg':'image/jpeg'};
export function assets(){
  const manifest={},files=new Map();
  function visit(dir){
    for(const entry of readdirSync(dir,{withFileTypes:true})){
      if(entry.name.startsWith('.'))continue;
      const path=join(dir,entry.name);
      if(entry.isDirectory()){visit(path);continue;}
      const type=types[extname(path)];
      if(!entry.isFile()||!type)throw Error('Unexpected game asset '+path);
      const bytes=readFileSync(path);
      if(bytes.length>25*1024*1024)throw Error('Asset too large '+path);
      const hash=createHash('sha256').update(type).update(bytes).digest('hex').slice(0,32);
      files.set(hash,{path,type});
      manifest['/'+relative(root,path).replaceAll('\\','/')]={hash,size:bytes.length};
    }
  }
  visit(root);
  if(!manifest['/index.html']||!manifest['/world/height.bin'])throw Error('Missing build or world');
  if(Object.keys(manifest).length>20000)throw Error('Too many files for Workers Free');
  return {manifest,files};
}

export async function upload(account,{jwt,buckets},files,progress=()=>{}){
  if(!buckets.length)return jwt;
  const queue=buckets.slice();
  let complete;
  async function send(){
    while(queue.length){
      const bucket=queue.shift(),body=new FormData();
      for(const hash of bucket){
        const {path,type}=files.get(hash);
        body.append(hash,new Blob([readFileSync(path).toString('base64')],{type}),hash);
      }
      for(let attempt=0;;attempt++){
        try{
          const r=await fetch('https://api.cloudflare.com/client/v4/accounts/'+account+'/workers/assets/upload?base64=true',{
            method:'POST',headers:{Authorization:'Bearer '+jwt},body,redirect:'error',signal:AbortSignal.timeout(240000)
          });
          if(!r.ok){
            const err=await r.json().catch(()=>({}));
            throw Error('Asset upload HTTP '+r.status+' '+(err.errors?.[0]?.message??'').slice(0,200));
          }
          const data=await r.json();
          if(!data.success)throw Error('Unexpected asset response');
          if(data.result?.jwt)complete=data.result.jwt;
          progress(bucket.length);
          break;
        }catch(e){
          if(attempt>=3||/HTTP 40[013]/.test(e.message))throw e;
          await wait(2000*2**attempt);
        }
      }
    }
  }
  await Promise.all([send(),send()]);
  if(!complete)throw Error('No completion received');
  return complete;
}
