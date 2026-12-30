import { ENIGMAS, type Enigma } from '../game/enigma/list';
import type { PuzzleProgress } from '../game/enigma/progress';
import { btn, el } from '../ui/sheet';
import { tx } from '../ui/text';

// Draw only the visible viewport. Never allocate a world-sized canvas on iOS.
export function cityMap(progress: PuzzleProgress, choose: (e: Enigma) => void) {
  const root = el('div','atlas'), canvas = el('canvas');
  const ctx = canvas.getContext('2d', {alpha:false})!;
  const img = new Image();
  let selected: Enigma, x = 0, z = 0, k = .54;
  const zoom = (factor: number) => { k = Math.min(1.7, Math.max(.0625, k*factor)); draw(); };
  const zooms = el('div','zooms');
  zooms.append(btn('+',()=>zoom(1.55)),btn('−',()=>zoom(1/1.55)),btn('◎',()=>focus(selected)));
  for (const [i,b] of Array.from(zooms.children).entries())
    b.setAttribute('aria-label',[tx('Yakınlaş','Zoom in'), tx('Uzaklaş','Zoom out'),tx('Ortala','Recenter')][i]);
  root.append(canvas, zooms, el('small','credit','© OpenStreetMap contributors · ODbL'));
  function draw() {
    const w=canvas.clientWidth,h=canvas.clientHeight, d=Math.min(devicePixelRatio,2);
    if (!w || !h) return;
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
      canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
    }
    ctx.setTransform(d,0,0,d,0,0);
    const X=(q:number)=>w/2+(q-x)*k, Y=(q:number)=>h/2+(q-z)*k;
    ctx.fillStyle='#132533';ctx.fillRect(0,0,w,h);
    if (img.naturalWidth) {
      ctx.globalAlpha=.72;ctx.drawImage(img,X(-8192),Y(-3072),12288*k,6144*k);ctx.globalAlpha=1;
    }
    const ordered=ENIGMAS.filter(e=>e!==selected);
    if(selected)ordered.push(selected);
    for(const e of ordered){
      const u=X(e.x),v=Y(e.z),active=e===selected;
      if(u< -24||u>w+24||v< -24||v>h+24)continue;
      const moon=progress.special(e)&&!progress.album.completed(e.id),done=progress.done.has(e.id);
      ctx.beginPath();ctx.arc(u,v,active?19:13,0,Math.PI*2);
      ctx.fillStyle=active?'#ffcd79':moon?'#dbc6ff':done?'#a1ebce':'#142534';
      ctx.fill();ctx.strokeStyle=active?'#fff5cd':'#ffce87';ctx.lineWidth=active?3:1.6;ctx.stroke();
      ctx.fillStyle=active||done||moon?'#11202b':'#ffe3ae';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font=moon?'bold 18px serif':'bold 13px system-ui';
      ctx.fillText(moon?'☾':done?'✓':String(ENIGMAS.indexOf(e)+1),u,v);
    }
  }
  function focus(e:Enigma){selected=e;x=e.x;z=e.z;draw();}
  let down: {id:number; u:number;v:number; x:number; z:number}|undefined;
  canvas.onpointerdown = e => {
    if(down)return;
    canvas.setPointerCapture(e.pointerId);
    down={id:e.pointerId,u:e.clientX,v:e.clientY,x,z};
  };
  canvas.onpointermove = e => {
    if(down?.id!==e.pointerId)return;
    x=Math.max(-8192,Math.min(4096,down.x-(e.clientX-down.u)/k));
    z=Math.max(-3072,Math.min(3072,down.z-(e.clientY-down.v)/k));draw();
  };
  canvas.onpointercancel=()=>{down=undefined;};
  canvas.onpointerup = e => {
    if(down?.id!==e.pointerId)return;
    const tap=Math.hypot(e.clientX-down.u,e.clientY-down.v)<9;down=undefined;
    if(!tap)return;
    const r=canvas.getBoundingClientRect();
    const dist=(q:Enigma)=>Math.hypot((q.x-x)*k+r.width/2+r.left-e.clientX,(q.z-z)*k+r.height/2+r.top-e.clientY);
    const nearest=ENIGMAS.reduce((a,b)=>dist(a)<dist(b)?a:b);
    if(dist(nearest)<26)choose(nearest);
  };
  img.onload=draw;img.src=import.meta.env.BASE_URL+'world/map-mobile.jpg';
  new ResizeObserver(draw).observe(root);
  return {root,focus,draw};
}
