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
    w.localStorage.setItem('lichtstad.scarf','1');w.game.friends.scarf(w.game.hero,1);
    w.ui.together();
    const type=(label,value)=>{const f=doc.querySelector('.frp input[aria-label="'+label+'"]');f.value=value;f.dispatchEvent(new w.Event('input'));};
    type('Nickname',name);type('Room code',room);
    doc.querySelector('.frp form button').click();
    await until(()=>w.game.friends.online,'room '+name);
    doc.querySelector('.frp .bt.go').click();
    await until(()=>['play','scene'].includes(w.ui.mode)&&!w.ui.busy,'start '+name);
    if(w.ui.mode==='scene'){key(w,'Enter');key(w,'Enter','keyup');}
    await until(()=>w.ui.mode==='play'&&w.game.friends.online,'join '+name);
    log(name+' joined');
  };
  try{
    localStorage.setItem('lichtstad.lang','en');
    const [a,b]=await Promise.all([1,2].map(async i=>{
      const frame=document.createElement('iframe');
      frame.src=i===1?'/?touch=0':'/?touch=1';
      if(i===2)frame.style.cssText='width:844px;height:390px';
      document.body.append(frame);
      const w=frame.contentWindow;
      await new Promise(resolve=>frame.onload=resolve);
      w.addEventListener('error',e=>errors.push(e.message));
      await until(()=>w.ui?.mode==='title','load game '+i,90000);
      return w;
    }));
    await Promise.all([join(a,'Test Ada'),join(b,'Test Bas')]);
    const sees=(w,name)=>{
      const f=peer(w);
      return f?.ready&&f.hero.root.visible&&f.hero.root.parent===w.game.scene&&f.name===name&&f.look.scarf===1&&w.game.friends.badge.textContent.includes(name);
    };
    await until(()=>sees(a,'Test Bas')&&sees(b,'Test Ada'),'avatars and scarves');
    log('Both avatars, scarves and room rosters loaded.');
    const pos=b.game.hpos.clone();
    const doc=b.document;
    const touch=label=>doc.querySelector('#touch-controls button[aria-label="'+label+'"]');
    const stick=doc.querySelector('.touch-stick'),canvas=b.game.canvas;
    // Untrusted test events cannot establish native pointer capture.
    const pointer=(el,type,id,x,y)=>{
      const r=el.getBoundingClientRect();
      el.setPointerCapture=()=>{};
      el.dispatchEvent(new b.PointerEvent(type,{bubbles:true,cancelable:true,pointerType:'touch',
        pointerId:id,clientX:r.left+r.width/2+x,clientY:r.top+r.height/2+y}));
    };
    const yaw=b.game.rig.yaw;
    pointer(stick,'pointerdown',1,0,-42);
    pointer(canvas,'pointerdown',2,0,0);
    pointer(canvas,'pointermove',2,80,0);
    pointer(canvas,'pointerup',2,80,0);
    try{
      await until(()=>Math.abs(b.game.rig.yaw-yaw)>.05&&b.game.hpos.distanceTo(pos)>1&&peer(a)?.hero.root.position.distanceTo(pos)>1,'stick and camera',18000);
    }finally{pointer(stick,'pointercancel',1,0,0);}
    if(b.game.input.stick.y!==0||b.game.input.stick.run)throw Error('Stuck movement');
    log('Touch movement reached desktop while turning the camera.');
    pointer(touch('Jump'),'pointerdown',3,0,0);
    await until(()=>!b.game.player.grounded,'jump',6000);
    pointer(touch('Jump'),'pointerup',3,0,0);
    await until(()=>b.game.player.grounded,'landing',6000);
    touch('Map').click();
    await until(()=>b.ui.mode==='map'&&touch('Close'),'map');
    const map=doc.querySelector('.wm'),zoom=b.ui.map.k;
    pointer(map,'pointerdown',4,0,0);
    pointer(map,'pointerdown',5,50,0);
    pointer(map,'pointermove',5,110,0);
    pointer(map,'pointerup',5,110,0);
    pointer(map,'pointerup',4,0,0);
    if(b.ui.map.k<=zoom)throw Error('Pinch failed');
    touch('Close').click();
    await until(()=>touch('Journal'),'close map');
    touch('Journal').click();
    await until(()=>b.ui.mode==='menu','journal');
    key(b,'Escape');key(b,'Escape','keyup');
    await until(()=>touch('Menu'),'resume');
    log('Jump, landing, map pinch and journal passed.');
    b.frameElement.style.cssText='width:390px;height:844px';
    await until(()=>b.innerWidth===390,'portrait');
    for(const el of doc.querySelectorAll('#touch-controls button,.touch-stick')){
      const r=el.getBoundingClientRect();
      if(r.width&&(r.left<0||r.right>b.innerWidth||r.bottom>b.innerHeight))throw Error('Controls outside portrait');
    }
    log('Portrait controls fit after rotation.');
    touch('Menu').click();
    await until(()=>b.ui.mode==='menu','pause');
    b.document.querySelector('.frc').click();
    await until(()=>b.document.querySelector('.frp .ac button'),'multiplayer page');
    b.document.querySelector('.frp .ac button').click();
    await until(()=>!peer(a),'leave',7000);
    if(errors.length)throw Error(errors.join('\n'));
    log('PASS: leaving removed the avatar.');
  }catch(e){log('FAIL: '+e.message);console.error(e);}
}
await preview({
  preview:{host:'localhost',port:5274,strictPort:true},build:{outDir:process.env.OUT||'dist'},
  plugins:[{name:'multiplayer-test',configurePreviewServer(s){
    s.middlewares.use('/test',(_,res)=>{
      res.setHeader('Content-Type','text/html; charset=utf-8');
      res.end('<!doctype html><title>Lichtstad multiplayer test</title><style>body{background:#121922;color:white}iframe{width:48%;height:62vh;border:0}</style><pre>Loading two games…\n</pre><script>('+test+')()</script>');
    });
  }}]
});
console.log('Open http://localhost:5274/test');
