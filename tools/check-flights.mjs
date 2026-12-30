import { createServer } from 'vite';
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.navigator ??= { language: 'en' }; globalThis.document ??= { documentElement: {} }; globalThis.location ??= { search: '' }; globalThis.matchMedia ??= () => ({ matches: false }); globalThis.window ??= globalThis;
const srv = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const F = await srv.ssrLoadModule('/src/game/enigma/fields.ts'), M = await srv.ssrLoadModule('/src/game/enigma/machines.ts'), D = await srv.ssrLoadModule('/src/game/enigma/minds.ts');
import assert from 'node:assert/strict';
try {
  const {Flight, routes, flightSlots, dayNumber}=await srv.ssrLoadModule('/src/game/enigma/flight.ts');
  const {ENIGMAS}=await srv.ssrLoadModule('/src/game/enigma/list.ts');
  const {Collection}=await srv.ssrLoadModule('/src/game/enigma/collection.ts');
  const {Grid}=await srv.ssrLoadModule('/src/game/enigma/board.ts');
  const grid=new Grid(5,4,137), today=dayNumber(),days=366;
  const seen=[new Set(),new Set(),new Set()];
  let rewinds=0;
  for(let day=today;day<today+days;day++){
    const slots=flightSlots(day,ENIGMAS.length);
    assert.equal(new Set(slots).size,3);
    assert.equal(new Set(Array.from({length:11},(_,n)=>flightSlots(day+n,ENIGMAS.length)).flat()).size,ENIGMAS.length);
    for(const [level,index] of slots.entries()){
      const b=new Flight(day,index,level);
      const solutions=routes(b.layout);
      assert.equal(solutions.length,1);
      const [path]=solutions;
      seen[level].add(path.join(','));
      const tap=i=>b.down(grid.x(i),grid.y(i));
      b.hint();assert.equal(b.hintCell,path[1]);
      tap(path[1]);b.undo();assert(!b.changed);
      b.resume([path[0],99]);assert(!b.changed);
      b.resume(path.slice(0,3));assert.deepEqual(b.s.path,path.slice(0,3));
      b.reset();assert(!b.changed);
      for(const [k,i] of path.entries()){
        if(!k)continue;
        if(!b.layout.gates.includes(i)){
          for(const j of grid.near(path[k-1])){
            if(i===j||b.s.path.includes(j))continue;
            tap(j);
            if(b.s.path.length===k)continue;
            b.hint();assert.equal(b.hintCell,path[k-1]);tap(b.hintCell);rewinds++;break;
          }
        }
        if(k%2)tap(i);
        else b.key(({1:'ArrowRight','-1':'ArrowLeft',5:'ArrowDown','-5':'ArrowUp'})[i-path[k-1]]);
        assert.equal(b.s.path.length,k+1);
      }
      assert(b.won);
    }
  }
  console.log(days*3,'unique-solution flights passed.',rewinds,'dead-end hints. Different boards per level',seen.map(s=>s.size));
  const A=new Collection(), id=ENIGMAS[A.slots[0]].id;
  A.load(undefined,new Set([id]));assert.equal(A.moon.size,0);
  A.moon.add(id);A.companion='moon:'+id;A.routes[id]={day:today,path:[1,2]};
  const B=new Collection();B.load(JSON.parse(JSON.stringify(A.save())),new Set());
  assert.deepEqual(A.save(),B.save());
  B.refresh(today+1);assert(!B.routes[id]&&B.moon.has(id)&&B.companion===A.companion);
  const C=new Collection();
  assert(C.record(id,today));assert(!C.record(id,today));assert.equal(C.stamps[id].count,1);
  assert(C.completed(id));C.refresh(today+11);assert(!C.completed(id));
  C.record(id,today+11);assert.equal(C.stamps[id].count,2);
  assert(!C.record(id,today));assert.equal(C.stamps[id].count,2);
  const m=new F.Moles();
  m.down(...m.stops()[0]);m.up();assert.equal(m.s.hit,1);m.undo();assert(!m.changed);
  m.down(...m.stops().at(-1));m.down(...m.stops()[0]);m.up();assert.equal(m.s.hit,0);assert.deepEqual(m.s.f,[0]);
  const beat=new D.Beat();beat.down(250,540);beat.step(.05);assert(beat.busy);
  beat.reset();beat.step(.1);assert(!beat.busy&&!beat.pings.length);
  console.log('Collection save, midnight rollover, mole undo, keyboard flag and rhythm reset passed.');
} finally { await srv.close(); }
