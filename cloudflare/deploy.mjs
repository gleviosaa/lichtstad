// Direct Workers API deployment for an existing Cloudflare account on the free tier.
// Only the game build, the Worker and its shared room protocol leave this checkout.
import { readFileSync } from 'node:fs';
import { assets, upload } from './assets.mjs';

const token=process.env.CLOUDFLARE_API_TOKEN;
if(!token)throw Error('Missing CLOUDFLARE_API_TOKEN');
// Workers Builds brings its own token. When it does not name the account, a token for one account settles it.
async function onlyAccount(){
  const r=await fetch('https://api.cloudflare.com/client/v4/accounts?per_page=2',{headers:{Authorization:'Bearer '+token},redirect:'error'});
  const list=(await r.json()).result??[];
  if(list.length!==1)throw Error('Set CLOUDFLARE_ACCOUNT_ID');
  return list[0].id;
}
const account=process.env.CLOUDFLARE_ACCOUNT_ID||await onlyAccount();
if(!/^[a-f0-9]{32}$/.test(account))throw Error('Unexpected CLOUDFLARE_ACCOUNT_ID');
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
for(const file of [metadata.main_module,'cloudflare/reports.mjs','cloudflare/reports-page.mjs','tools/room-hub.mjs']){
  const code=readFileSync(new URL('../'+file,import.meta.url));
  form.append(file,new Blob([code],{type:'application/javascript+module'}),file);
}
const result=await request(worker,'PUT',form);
await request(worker+'/subdomain','POST',{enabled:true,previews_enabled:false});
console.log('Deployed lichtstad',result.id);
