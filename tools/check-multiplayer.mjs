// Run after npm run build. Open the printed test page in a WebGL2 browser.
// Two game frames on a dedicated test origin keep normal game saves untouched.
import {preview} from 'vite';
async function test(){
  const output=document.querySelector('pre');
  const log=line=>output.textContent+=line+'\n';
  const room='check-'+Date.now();
  const errors=[];
  async function until(fn,description,timeout=45000){
    const end=performance.now()+timeout;
    while(!fn()){
      if(errors.length)throw Error(errors.join('\n'));
      if(performance.now()>end)throw Error('Timed out: '+description);
      await new Promise(resolve=>setTimeout(resolve,100));
    }
  }
  const key=(w,code,type='keydown')=>w.dispatchEvent(new w.KeyboardEvent(type,{code,bubbles:true}));
  const peer=w=>[...w.game.friends.peers.values()][0];
  const join=async(w,name)=>{
    const doc=w.document;
    const field=doc.querySelector('input[aria-label="Nickname"]');
    const box=field.closest('details');
    box.open=true;
    field.value=name;
    box.querySelector('input[aria-label="Room code"]').value=room;
    box.querySelectorAll('select')[3].value='1';
    box.querySelector('button').click();
    await until(()=>['play','scene'].includes(w.ui.mode)&&!w.ui.busy,'start '+name);
    if(w.ui.mode==='scene'){key(w,'Enter');key(w,'Enter','keyup');}
    await until(()=>w.ui.mode==='play'&&w.game.friends.token,'join '+name);
    log(name+' joined');
  };
  try{
    localStorage.setItem('lichtstad.lang','en');
    const [a,b]=await Promise.all([1,2].map(async i=>{
      const frame=document.createElement('iframe');
      frame.src='/';
      document.body.append(frame);
      const w=frame.contentWindow;
      await new Promise(resolve=>frame.onload=resolve);
      w.addEventListener('error',e=>errors.push(e.message));
      await until(()=>w.document.querySelector('input[aria-label="Nickname"]'),'load game '+i,90000);
      return w;
    }));
    await Promise.all([join(a,'Test Ada'),join(b,'Test Bas')]);
    const sees=(w,name)=>{
      const f=peer(w);
      return f?.ready&&f.hero.root.visible&&f.hero.root.parent===w.game.scene&&f.p.name===name&&f.p.scarf===1&&w.game.friends.badge.textContent.includes(name);
    };
    await until(()=>sees(a,'Test Bas')&&sees(b,'Test Ada'),'avatars and scarves');
    log('Both avatars, scarves and room rosters loaded.');
    const pos=b.game.hpos.clone();
    key(b,'KeyW');
    try{
      await until(()=>b.game.hpos.distanceTo(pos)>1&&peer(a)?.hero.root.position.distanceTo(pos)>1,'movement',15000);
    }finally{key(b,'KeyW','keyup');}
    log('Walking reached the other player.');
    key(b,'Escape');key(b,'Escape','keyup');
    await until(()=>b.ui.mode==='menu','pause');
    const panel=b.document.querySelector('input[aria-label="Nickname"]').closest('details');
    panel.open=true;
    panel.querySelectorAll('button')[1].click();
    await until(()=>!peer(a),'leave',7000);
    if(errors.length)throw Error(errors.join('\n'));
    log('PASS: leaving removed the avatar.');
  }catch(e){log('FAIL: '+e.message);console.error(e);}
}
await preview({
  preview:{host:'localhost',port:5274,strictPort:true},
  plugins:[{name:'multiplayer-test',configurePreviewServer(s){
    s.middlewares.use('/test',(_,res)=>{
      res.setHeader('Content-Type','text/html; charset=utf-8');
      res.end('<!doctype html><title>Lichtstad multiplayer test</title><style>body{background:#121922;color:white}iframe{width:48%;height:62vh;border:0}</style><pre>Loading two games…\n</pre><script>('+test+')()</script>');
    });
  }}]
});
console.log('Open http://localhost:5274/test');
