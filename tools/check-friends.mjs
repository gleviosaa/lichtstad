// Talks to the room server the way pages do, and the way they should not. `node tools/check-friends.mjs [http://localhost:5273]`
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';

if (!globalThis.WebSocket) {
  // Node 20 still keeps its own client behind a flag
  const again = spawnSync(process.execPath, ['--experimental-websocket', '--no-warnings', ...process.argv.slice(1)], { stdio: 'inherit' });
  process.exit(again.status ?? 1);
}
const base = process.argv[2] || 'http://localhost:5273', url = base + '/lichtstad-presence';
const room = 'test-' + Date.now();
const look = { face: 3, cut: 8, dye: 2, eyes: 1, tone: 4, build: 3, tall: 2, gear: 8, coat: 2, scarf: 2, wear: ['top-cable', '', '', 'hat-cap', ''], title: '' };
const at = { p: [309, 1, 28, 1, 2], a: 0, i: '', v: null };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const post = (body, headers = {}) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body });

class Page {
  got = []; closed = false;
  static async open() {
    const p = new Page();
    p.ws = new WebSocket(url.replace('http', 'ws'));
    p.ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.t === 'ping') { p.send({ t:'pong' }); return; }
      p.got.push(m);
    };
    p.ws.onclose = () => (p.closed = true);
    await new Promise((ok, no) => { p.ws.onopen = ok; p.ws.onerror = () => no(Error('no connection')); });
    p.ws.onerror = null;
    return p;
  }
  static async join(name, more = {}) { const p = await Page.open(); p.send({ t: 'join', room, name, look, ...at, ...more }); const m = await p.next((q) => q.t === 'you' || q.t === 'no'); p.id = m.id; p.key = m.key; p.first = m; return p; }
  send(m) { this.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); }
  async next(f, ms = 2500) { for (const end = Date.now() + ms; Date.now() < end; await wait(10)) { const i = this.got.findIndex(f); if (i >= 0) return this.got.splice(i, 1)[0]; } throw Error('nothing came: ' + f); }
  async silent(f, ms = 350) { await wait(ms); assert.equal(this.got.find(f), undefined); }
  close() { this.ws.close(); }
}

// the front door
assert.equal((await fetch(url)).status, 405);
assert.equal((await post('{"hello":true}', { Origin: 'http://example.com' })).status, 403);
assert.equal((await post('x'.repeat(300))).status, 413);
assert.equal((await post('{}')).status, 400);
assert.equal((await (await post('{"hello":true}')).json()).rooms, 2);

// two friends see each other, in the clothes they wear
const a = await Page.join('Ece');
assert.deepEqual(a.first.others, []);
const b = await Page.join('Ada');
assert.equal(b.first.others[0].name, 'Ece');
assert.equal(b.first.others[0].key, undefined);
assert.equal(b.first.others[0].look.wear[0], 'top-cable');
assert.equal(b.first.others[0].look.face, 3);
assert.equal(b.first.others[0].look.build, 3);
assert.equal((await a.next((m) => m.t === 'in')).p.name, 'Ada');
a.send({ t: 'at', ...at, p: [291, 1, 28, 1, 2] });
assert.equal((await b.next((m) => m.t === 'at')).l[0][1].p[0], 291);
// the sender's own clock goes along, so that friends move evenly on an uneven line; a wrong one does not
a.send({ t: 'at', ...at, n: 123456 }); assert.equal((await b.next((m) => m.t === 'at')).l[0][1].n, 123456);
a.send({ t: 'at', ...at, n: 'soon' }); await b.silent((m) => m.t === 'at' && m.l[0][1].n !== undefined);
const car = { k: 'car', c: 3, t: 0xb3342a, r: 0.31, q: [1, 2, 3, 0, 0, 0, 1], s: 0.2, v: 12, l: 1 };
a.send({ t: 'at', ...at, v: { ...car, extra: 'x' } });
assert.deepEqual((await b.next((m) => m.t === 'at')).l[0][1].v, car);
b.send({ t: 'at', ...at, v: { k: 'lift', o: a.id, s: 1 } });
assert.equal((await a.next((m) => m.t === 'at')).l[0][1].v.o, a.id);
// in a bus and in a train
const bus = { k: 'bus', u: 77, l: 3, m: 1, s: 812.4, v: 9.1, d: 0, x: 4, b: 0 }, rail = { k: 'rail', u: 78, w: [12, -13], m: [2, 3, 2], r: 0.4, s: 640.2, v: 0, d: 1, q: -1, f: 1, x: 2, c: 1 };
for (const v of [bus, rail]) { a.send({ t: 'at', ...at, v }); assert.deepEqual((await b.next((m) => m.t === 'at')).l[0][1].v, v); }
for (const v of [{ ...bus, l: 1.5 }, { ...rail, w: [0] }, { ...rail, m: [9] }]) a.send({ t: 'at', ...at, v });
await b.silent((m) => m.t === 'at');
a.send({ t: 'look', look: { ...look, coat: 7, title: 'barista:2' } });
assert.equal((await b.next((m) => m.t === 'look')).look.title, 'barista:2');
// a page from before the character page
a.send({ t: 'look', look: { hair: 2, dye: 1, eyes: 0, coat: 0, scarf: 1, wear: ['', '', '', '', ''], title: '' } });
assert.equal((await b.next((m) => m.t === 'look')).look.hair, 2);

// everything that is not as it should be stays at the server
for (const m of [{ t: 'at', ...at, p: ['oops', 1, 2, 3, 4] }, { t: 'at', ...at, i: '<b>' }, { t: 'at', ...at, v: { ...car, c: 1e9 } }, { t: 'look', look: { ...look, scarf: 99 } }, { t: 'look', look: { ...look, face: 'joris' } }, { t: 'look', look: { ...look, gear: -1 } }, { t: 'look', look: { ...look, title: '<b>king' } }, { t: 'look', look: { ...look, wear: ['<img>', '', '', '', ''] } }, { t: 'say', s: 'x'.repeat(161) }, { t: 'say', s: 5 }, { t: 'to', id: b.id, m: { k: 'move', n: 0, s: [1, 400], p: 0 } }, { t: 'nonsense' }, '{', '[]'.repeat(900)]) a.send(m);
await b.silent(() => true);

// chat, gestures, mail between two players
a.send({ t: 'say', s: '  <b>hoi</b>\n\u202eiedereen ' });
assert.equal((await b.next((m) => m.t === 'say')).s, '<b>hoi</b>  iedereen');
for (let i = 0; i < 9; i++) a.send({ t: 'say', s: 'spam ' + i });
await a.next((m) => m.t === 'slow');
await wait(200);
assert.ok(b.got.filter((m) => m.t === 'say').length <= 6);
a.send({ t: 'sign', e: 2 });
assert.equal((await b.next((m) => m.t === 'sign')).e, 2);
a.send({ t: 'to', id: b.id, m: { k: 'ask', w: 'game', x: 'chess' } });
assert.deepEqual((await b.next((m) => m.t === 'to')).m, { k: 'ask', w: 'game', x: 'chess' });
a.send({ t: 'to', id: b.id, m: { k: 'home', x: 'strijp', l: Array.from({ length: 120 }, () => ['armchair', 1.234, 0, -2.345, 1.571]) } });
assert.equal((await b.next((m) => m.t === 'to')).m.l.length, 120);

// a hunt: the first one there gets the light
a.send({ t: 'hunt', go: true });
const seed = (await b.next((m) => m.t === 'hunt')).seed;
assert.equal((await a.next((m) => m.t === 'hunt')).seed, seed);
b.send({ t: 'hunt', i: 4 });
await a.silent((m) => m.t === 'found');

// The hosted Worker sends application heartbeats. Keep two players idle long
// enough to cross the timeout before checking that they can still talk.
if (process.env.LICHTSTAD_CHECK_IDLE === '1') {
  await wait(14000);
  assert(!a.closed && !b.closed);
  a.send({t:'say',s:'Still here'});
  await b.next(m=>m.t==='say' && m.s==='Still here');
  console.log('Both players stayed connected while idle.');
}

// the same name, a full room, another room
assert.equal((await Page.join('ece')).first.why, 'name');
assert.equal((await Page.join('Eve', { room: 'x' })).first.why, 'bad');
const more = [];
for (let i = 0; i < 4; i++) more.push(await Page.join('Guest' + i));
assert.equal(more[3].first.others.length, 5);
assert.equal(more[3].first.hunt.seed, seed);
assert.equal((await Page.join('Overflow')).first.why, 'full');
const c = await Page.join('Ece', { room: room + 'b' });
assert.equal(c.first.others.length, 0);

// a lost connection: back at the same place with the key, and nobody else can take it
const back = await Page.join('Ece', { key: a.key });
assert.equal(back.id, a.id);
await b.next((m) => m.t === 'out');
assert.equal((await b.next((m) => m.t === 'in' && m.p.name === 'Ece')).p.id, a.id);
assert.equal((await Page.join('Ece', { key: 'x'.repeat(36) })).first.why, 'name');

// whoever keeps sending rubbish, or far too much, is put out
const rude = more[0];
for (let i = 0; i < 200; i++) rude.send('rubbish');
for (let i = 0; i < 40 && !rude.closed; i++) await wait(50);
assert.ok(rude.closed);
assert.equal((await b.next((m) => m.t === 'out' && m.id === rude.id)).id, rude.id);
const big = more[1];
big.send('x'.repeat(12000));
for (let i = 0; i < 40 && !big.closed; i++) await wait(50);
assert.ok(big.closed);

for (const p of [back, b, c, more[2], more[3]]) p.close();
await wait(200);
const last = await Page.join('Ece');
assert.equal(last.first.others.length, 0);
last.close();
console.log('Rooms passed: six players, separate rooms, names, clothes, cars, chat and its limits, invitations, moves, hunt, checks on every message, coming back and leaving.');
