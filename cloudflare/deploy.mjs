// Direct Workers API deployment for an existing Cloudflare account on the free tier.
// Only the game build, the Worker and its shared room protocol leave this checkout.
import { readFileSync } from 'node:fs';
import { assets, upload } from './assets.mjs';

const account=process.env.CLOUDFLARE_ACCOUNT_ID,token=process.env.CLOUDFLARE_API_TOKEN;
if(!/^[a-f0-9]{32}$/.test(account)||!token)throw Error('Missing CLOUDFLARE_ACCOUNT_ID or CLOUDFLARE_API_TOKEN');
const base='https://api.cloudflare.com/client/v4/accounts/'+account+'/workers';
const worker='/scripts/lichtstad';
async function request(path,method='GET',body){
  const headers={Authorization:'Bearer '+token};
  if(body&&!(body instanceof FormData)){
    headers['Content-Type']='application/json';
    body=JSON.stringify(body);
  }
  const resp=await fetch(base+path,{method,headers,body,redirect:'error'});
  const data=await resp.json();
  if(!resp.ok||!data.success)throw Error(path+' '+resp.status+' '+data.errors?.map(e=>e.message).join(', '));
  return data.result;
}
const current=(await request('/scripts')).find(w=>w.id==='lichtstad');
if(current&&current.migration_tag!=='v1')throw Error('Review the existing Worker before changing its Durable Object migration.');
const {manifest,files}=assets();
const session=await request(worker+'/assets-upload-session','POST',{manifest});
const jwt=await upload(account,session,files,n=>console.log('Uploaded',n,'files'));
const metadata=JSON.parse(readFileSync(new URL('./metadata.json',import.meta.url)));
if(current)delete metadata.migrations;
metadata.assets={jwt};
const form=new FormData();
form.append('metadata',new Blob([JSON.stringify(metadata)],{type:'application/json'}));
for(const file of [metadata.main_module,'tools/room-hub.mjs']){
  const code=readFileSync(new URL('../'+file,import.meta.url));
  form.append(file,new Blob([code],{type:'application/javascript+module'}),file);
}
const result=await request(worker,'PUT',form);
await request(worker+'/subdomain','POST',{enabled:true,previews_enabled:false});
console.log('Deployed lichtstad',result.id);
