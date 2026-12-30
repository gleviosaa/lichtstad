import { Board, Grid, ARROWS, mix, rng, disc, fade, halo, say, seg, type C2 } from './board';
import { tx } from '../../ui/text';
import { paintMoth } from './wings';

/** Local calendar days, including 23 and 25 hour days. */
export function dayNumber(d = new Date()) {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}
// A permutation of 32 addresses. Every cabinet appears within eleven days.
export function flightSlots(day: number, count: number) {
  return [0,1,2].map(i => ((day*3+i)*13 % count+count)%count);
}
const grid = new Grid(5,4,137);
const neighbors = grid.stops.map((_,i)=>grid.near(i));
type Layout = { cells: number[]; gates: number[] };
function available(l: Layout, path: number[], cell: number) {
  if (!l.cells.includes(cell) || path.includes(cell) || !neighbors[path.at(-1)!].includes(cell)) return false;
  const gate = l.gates.indexOf(cell);
  if (gate < 0) return true;
  return l.gates.find(n=>!path.includes(n))===cell && (gate!==l.gates.length-1 || path.length===l.cells.length-1);
}

/** Count completions up to a limit. Hints work from the actual route on the board. */
export function routes(l: Layout, start = [l.gates[0]], limit = 2) {
  const found: number[][] = [], p=start.slice();
  function walk(){
    if(p.length===l.cells.length){found.push(p.slice());return;}
    for(const n of neighbors[p.at(-1)!]){
      if(!available(l,p,n))continue;
      p.push(n);walk();p.pop();
      if(found.length>=limit)return;
    }
  }
  walk();return found;
}

function layout(seed:number, level:number):Layout{
  const random=rng(seed), size=[13,16,19][level];
  // Carve a walk first. Retain boards with choices and exactly one complete flight.
  for(let trial=0;trial<1800;trial++){
    const cells=[Math.floor(random()*20)];
    while(cells.length<size){
      const next=mix(random,neighbors[cells.at(-1)!]).find(i=>!cells.includes(i));
      if(next===undefined)break;
      cells.push(next);
    }
    if(cells.length!==size)continue;
    const offset=()=>Math.floor(random()*3)-1;
    const gates=[cells[0],cells[Math.floor(size*.33)+offset()],cells[Math.floor(size*.66)+offset()],cells.at(-1)!];
    const l={cells,gates};
    if(cells.filter((_,i)=>neighbors[cells[i]].some(n=>n!==cells[i+1]&&available(l,cells.slice(0,i+1),n))).length<level+1)continue;
    if(routes(l).length===1)return l;
  }
  // Add numbered waypoints to a winding path until it has only one solution.
  const cells=[0,1,2,3,4,9,8,7,6,5,10,11,12,13,14,19,18,17,16,15].slice(0,size);
  const gates=[cells[0],cells[5],cells[10],cells.at(-1)!];
  const l={cells,gates};
  for(const n of cells){
    if(routes(l).length===1)break;
    if(!gates.includes(n))gates.push(n);
    gates.sort((a,b)=>cells.indexOf(a)-cells.indexOf(b));
  }
  return l;
}

export class Flight extends Board<{path:number[]}> {
  readonly layout:Layout;
  private hintCell=-1;
  private message='';
  constructor(day:number, readonly index:number, level:number){
    const l=layout(day*101+index*17+level,level);
    super({path:[l.gates[0]]});this.layout=l;
  }
  get won(){return this.s.path.length===this.layout.cells.length && this.s.path.at(-1)===this.layout.gates.at(-1);}
  fresh(){this.hintCell=-1;this.message='';}
  stops(){return grid.stops.filter((_,i)=>this.layout.cells.includes(i));}
  resume(path:number[]){
    if(path[0]!==this.layout.gates[0])return;
    for(const i of path.slice(1)){
      if(!available(this.layout,this.s.path,i)){this.reset();return;}
      this.mark();this.s.path.push(i);
    }
    if(this.won)this.reset();
  }
  hint(){
    const p=this.s.path, way=routes(this.layout,p,1)[0];
    if(way){
      this.hintCell=way[p.length]??-1;
      this.message=tx('Halkalı lambayı dene.','Try the lamp with the ring.');
    }else{
      const answer=routes(this.layout,undefined,1)[0];
      this.hintCell=p[p.findIndex((v,i)=>answer[i]!==v)-1];
      this.message=tx('Yol kapalı. Halkalı lambaya dokunup geri dön.','Dead end. Tap the ringed lamp to rewind.');
    }
  }
  private go(i:number,drag=false){
    const p=this.s.path;
    if(i===p.at(-1)||!this.layout.cells.includes(i))return;
    if(p.includes(i)){
      if(drag && p.at(-2)!==i)return;
      this.mark();p.splice(p.indexOf(i)+1);this.fresh();this.ping='tick';return;
    }
    if(!available(this.layout,p,i)){
      if(!drag)this.message=tx('Yan yana ilerle. Numaraları sırayla, sonuncuyu en son yak.', 'Move one lamp sideways or vertically. Visit numbers in order and finish on the last one.');
      return;
    }
    this.mark();p.push(i);this.fresh();this.ping=this.layout.gates.includes(i)?'good':'tick';
    if(!this.won&&!neighbors[i].some(n=>available(this.layout,p,n)))this.message=tx('Çıkmaz. Önceki bir lambaya dokun.','No way out. Tap a lit lamp to rewind.');
  }
  down(x:number,y:number){this.go(grid.at(x,y));}
  move(x:number,y:number,held:boolean){
    if(!held)return;
    const i=grid.at(x,y);
    if(i>=0&&Math.hypot(x-grid.x(i),y-grid.y(i))<60)this.go(i,true);
  }
  key(code:string){
    const d=ARROWS[code];if(!d)return false;
    const i=this.s.path.at(-1)!;
    this.go(grid.at(grid.x(i)+grid.size*d[0],grid.y(i)+grid.size*d[1]),true);return true;
  }
  note(){
    const p=this.s.path,l=this.layout;
    return this.message||tx(`${p.length} / ${l.cells.length} lamba · Yanmış bir lambaya dokunarak geri dön.`,`${p.length} / ${l.cells.length} lamps · Tap any lit lamp to rewind.`);
  }
  draw(c:C2,t:number){
    const {cells,gates}=this.layout,p=this.s.path;
    c.fillStyle=fade(c,0,0,0,620,'#0c112b','#1d3950','#0b202e');c.fillRect(0,0,1000,620);
    const r=rng(85);
    for(let i=0;i<100;i++)disc(c,r()*1000,r()*560,r()*2,'#b7eeff70');
    for(let x=0;x<1000;x+=36){
      const h=12+Math.floor(r()*75);
      c.fillStyle='#061425';c.fillRect(x,620-h,35,h);
      for(let y=630-h;y<620;y+=14)if(r()>.55){c.fillStyle='#ffcb7366';c.fillRect(x+8,y,6,7);}
    }
    const edge=(a:number,b:number,w:number,color:string)=>seg(c,grid.x(a),grid.y(a),grid.x(b),grid.y(b),w,color);
    for(const i of cells)for(const j of neighbors[i])if(j>i&&cells.includes(j))edge(i,j,5,'#486579');
    p.slice(1).forEach((i,k)=>edge(p[k],i,10,'#ffc877'));
    for(const i of cells){
      const x=grid.x(i),y=grid.y(i),on=p.includes(i),n=gates.indexOf(i);
      if(on)halo(c,x,y,73,'#ffb74c',.48);
      if(this.hintCell===i)disc(c,x,y,49+3*Math.sin(t*5),null,'#86fff0',6);
      disc(c,x,y,n<0?21:34,on?'#ffcf80':'#112538',n<0?'#99bad0':'#fff0c8',4);
      if(n>=0)say(c,String(n+1),x,y,36,on?'#40292b':'#ffe6ad');
      else disc(c,x,y,6,on?'#fff5cf':'#92b9d1');
    }
    const end=p.at(-1)!;
    paintMoth(c,this.index,true,grid.x(end),grid.y(end)-41,78,0.82+.17*Math.sin(6*t));
  }
}
