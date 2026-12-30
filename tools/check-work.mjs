// Wallet and shifts without a browser: old saves move over once, nothing is paid twice, every order can be done.
// node tools/check-work.mjs
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
globalThis.localStorage={getItem:()=>'en',setItem(){}};
globalThis.navigator??={language:'en'};globalThis.document??={};globalThis.location??={search:'',href:'http://localhost/'};globalThis.matchMedia??=()=>({matches:false});
const dir=mkdtempSync(join(tmpdir(),'work-')),outfile=join(dir,'m.mjs');
await build({stdin:{contents:`export {Wallet} from './src/game/wallet';export * from './src/game/orders';`,resolveDir:process.cwd(),loader:'ts'},bundle:true,format:'esm',platform:'browser',outfile,logLevel:'error',define:{'import.meta.env.BASE_URL':'"/"'},loader:{'.json':'json'}});
const M=await import(pathToFileURL(outfile).href);rmSync(dir,{recursive:true});

const world=flags=>({night:{flags:new Set(flags)},story:{flags:new Set(flags)},jobs:{tally:{post:{n:0},taxi:{n:0}}},quest:{list:[]}});
{
  const g=world(['tape:0','tape:1','delivered:0','repair:x','animal:cat']),a=new M.Wallet(g);
  assert.equal(a.save()?.cash??0,0,'nothing is written before the save has been read');
  a.load(undefined);const first=a.balance;assert.ok(first>0,'an old save keeps what it had earned');
  a.earn(9);const s=JSON.parse(JSON.stringify(a.save()));
  const b=new M.Wallet(g);b.load(s);assert.equal(b.balance,first+9,'the same rewards are not paid again');
  g.night.flags.add('tape:2');g.story.flags.add('tape:2');b.settle();const more=b.balance;assert.ok(more>first+9,'a new reward is paid');
  b.settle();b.settle();assert.equal(b.balance,more,'and only once');
  const c=new M.Wallet(g);c.load(JSON.parse(JSON.stringify(b.save())));assert.equal(c.balance,more);
}
/** plays a whole shift; aim 1 hits the middle, aim 0 is careless */
function play(bench,level,aim,seed){
  let r=seed;const rnd=()=>(r=(r*16807)%2147483647)/2147483647,S=new M.Shift(bench,level,1,1,rnd);let t=0;
  for(;S.phase!=='end';t+=1/60){
    assert.ok(t<600,`${bench} level ${level} never ends (${S.phase}, ${S.step.kind})`);
    if(S.phase==='order')S.press();
    else if(S.phase==='do'){
      const s=S.step,[a,b]=s.zone?S.zone:[0,0],m=aim?(a+b)/2:Math.min(.99,b+.15);
      if(s.kind==='pick'){if(!aim)S.choose((s.answer+1)%s.options.length);S.choose(s.answer);}
      else if(s.kind==='keys')S.side(aim?S.keys[S.at]:-S.keys[S.at]),!aim&&S.side(S.keys[S.at]);
      else if(s.kind==='fill'){if(S.needle>=m)S.press();}
      else if(s.kind==='swing'){if(Math.abs(S.needle-m)<.04)S.press();}
      else if(s.kind==='hold'){if(!S.holding)S.press();else if(S.needle>=m)S.release();}
      else if(Math.abs(S.needle-m)<.03)S.press();else S.side(S.needle<m?1:-1);
    }
    S.update(1/60);
  }
  return {pay:S.pay.reduce((a,b)=>a+b,0),n:S.pay.length,t,stars:S.stars.reduce((a,b)=>a+b,0)};
}
for(const bench of ['barista','friet','fiets'])for(const level of [1,2,3]){
  const good=[],bad=[];
  for(let i=1;i<=8;i++){good.push(play(bench,level,1,i*7919));bad.push(play(bench,level,0,i*7919));}
  const avg=(a,k)=>Math.round(a.reduce((s,x)=>s+x[k],0)/a.length*10)/10;
  assert.ok(good.every(a=>a.n===3)&&bad.every(a=>a.n===3));
  assert.ok(avg(good,'pay')>avg(bad,'pay'),'care pays');
  console.log(`${bench} ${level}: €${avg(good,'pay')} in ${avg(good,'t')} s (${avg(good,'stars')} stars), careless €${avg(bad,'pay')}`);
}
assert.deepEqual([0,14,15,44,45].map(M.rank),[1,1,2,2,3]);
console.log('wallet and shifts: all checks passed');
