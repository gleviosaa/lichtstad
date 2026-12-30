// Rooms for a small group of friends. No accounts, nothing is written down, and everything a page sends is checked here before anybody else gets it.
//
// A page first posts {"hello":true} to /lichtstad-presence. That tells it that this server has rooms, and lets the
// connection that follows through whatever stands in front of this handler (see tools/online-playtest.mjs).
// From then on everything goes over one WebSocket at the same address. `t` says what a message is.
import { randomUUID } from 'node:crypto';
import { accept, refuse } from './socket.mjs';

const PATH = '/lichtstad-presence';
const SEATS = 6, PLAYERS = 180;
/** the largest message: the furniture of a home. All others have to stay below LINE */
const MOST = 9000, LINE = 1600;
const NAME = /^([\p{L}\p{N}_ -]){1,20}$/u, ROOM = /^[a-z0-9-]{4,32}$/, WORD = /^[a-z0-9.-]{0,24}$/;
const TITLE = /^((barista|friet|fiets|koerier):[1-3])?$/;
const HOMES = ['strijp', 'bergen', 'licht'], GAMES = ['chess', 'dam'];

const num = (v, m) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= m;
const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const word = (v, r = WORD) => typeof v === 'string' && r.test(v);
const list = (v, n) => Array.isArray(v) && v.length === n;

/** what somebody looks like */
function look(m) {
  if (!int(m.hair, 0, 3) || !int(m.dye, 0, 4) || !int(m.eyes, 0, 4) || !int(m.coat, -1, 20) || !int(m.scarf, 0, 2)) return null;
  if (!list(m.wear, 5) || !m.wear.every((q) => word(q)) || !word(m.title, TITLE)) return null;
  const { hair, dye, eyes, coat, scarf, wear, title } = m;
  return { hair, dye, eyes, coat, scarf, wear, title };
}

/** where somebody is and what they do: p = x y z, direction, speed; a = movement; i = the room they are in; v = what they ride */
function place(m) {
  if (!list(m.p, 5) || !m.p.every((v) => num(v, 10000)) || !int(m.a, 0, 20) || typeof m.i !== 'string' || !/^[\w@.:-]{0,80}$/.test(m.i)) return null;
  const v = m.v;
  let ride = null;
  if (v !== null) {
    if (!v || typeof v !== 'object') return null;
    if (v.k === 'car') {
      if (!int(v.c, 0, 60) || !int(v.t, 0, 0xffffff) || !num(v.r, 1) || !list(v.q, 7) || !v.q.every((q) => num(q, 10000)) || !num(v.s, 1) || !num(v.v, 90) || !int(v.l, 0, 63) || (v.b !== undefined && !int(v.b, 1, 3))) return null;
      ride = { k: 'car', c: v.c, t: v.t, r: v.r, q: v.q, s: v.s, v: v.v, l: v.l };
      if (v.b) ride.b = v.b;
    } else if (v.k === 'bike') {
      if (!word(v.s) || !int(v.c, 0, 0xffffff)) return null;
      ride = { k: 'bike', s: v.s, c: v.c };
    } else if (v.k === 'lift') {
      if (!word(v.o, /^[\w-]{1,40}$/) || !int(v.s, 1, 3)) return null;
      ride = { k: 'lift', o: v.o, s: v.s };
    } else if (v.k === 'sit') {
      if (!num(v.h, 1.5)) return null;
      ride = { k: 'sit', h: v.h };
    } else if (v.k === 'bus') {
      if (!int(v.u, 1, 2e9) || !int(v.l, 0, 500) || !int(v.m, 0, 1) || !num(v.s, 60000) || !num(v.v, 40) || !num(v.d, 1) || !int(v.x, 0, 300) || !int(v.b, 0, 1)) return null;
      ride = { k: 'bus', u: v.u, l: v.l, m: v.m, s: v.s, v: v.v, d: v.d, x: v.x, b: v.b };
    } else if (v.k === 'rail') {
      if (!int(v.u, 1, 2e9) || !Array.isArray(v.w) || !v.w.length || v.w.length > 260 || !v.w.every((q) => int(q, -1e6, 1e6) && q) || !Array.isArray(v.m) || !v.m.length || v.m.length > 6 || !v.m.every((q) => int(q, 0, 3)) || !num(v.r, 1) || !num(v.s, 60000) || !num(v.v, 60) || !num(v.d, 1) || !int(v.q, -1, 1) || !int(v.f, 0, 2) || !int(v.x, 0, 20) || !int(v.c, 0, 5)) return null;
      ride = { k: 'rail', u: v.u, w: v.w, m: v.m, r: v.r, s: v.s, v: v.v, d: v.d, q: v.q, f: v.f, x: v.x, c: v.c };
    } else return null;
  }
  return { p: m.p, a: m.a, i: m.i, v: ride };
}

/** a line of chat: one line of plain text, no control characters or marks that turn the writing round */
function line(s) {
  if (typeof s !== 'string' || s.length > 160) return null;
  const q = s.replace(/[\p{Cc}\p{Zl}\p{Zp}\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/gu, ' ').trim();
  return q || null;
}

/** what one player says to one other player */
function note(m) {
  if (!m || typeof m !== 'object') return null;
  if (m.k === 'ask' || m.k === 'yes' || m.k === 'no') return ['home', 'game'].includes(m.w) && (m.w === 'home' ? HOMES.includes(m.x) : GAMES.includes(m.x)) ? { k: m.k, w: m.w, x: m.x } : null;
  if (m.k === 'home') {
    const one = (q) => list(q, 5) && word(q[0], /^(item:)?[a-z0-9-]{1,24}$/) && q.slice(1).every((v) => num(v, 100));
    return HOMES.includes(m.x) && Array.isArray(m.l) && m.l.length <= 160 && m.l.every(one) ? { k: 'home', x: m.x, l: m.l } : null;
  }
  // a move: the squares it goes over, and the piece a pawn turns into
  if (m.k === 'move') return int(m.n, 0, 2000) && Array.isArray(m.s) && m.s.length >= 2 && m.s.length <= 24 && m.s.every((v) => int(v, 0, 99)) && int(m.p, 0, 6) ? { k: 'move', n: m.n, s: m.s, p: m.p } : null;
  if (m.k === 'quit') return { k: 'quit' };
  return null;
}

/** so much at once, and then so much every second */
class Allowance {
  constructor(most, rate) { this.most = this.left = most; this.rate = rate; this.at = Date.now(); }
  take(n = 1) {
    const now = Date.now();
    this.left = Math.min(this.most, this.left + ((now - this.at) / 1000) * this.rate);
    this.at = now;
    if (this.left < n) return false;
    this.left -= n;
    return true;
  }
}

/** Twenty lights, five minutes. The server only keeps who was first; where the lights hang follows from the seed. */
const HUNT = { lights: 20, time: 300, wait: 6 };

export function rooms() {
  const all = new Map(), hosts = new Set(), servers = new WeakSet(), hunts = new Map();
  let clock = null;
  const mates = (me) => [...all.values()].filter((p) => p.room === me.room && p !== me);
  const tell = (p, m) => p.line.send(JSON.stringify(m));
  const card = (p) => ({ id: p.id, name: p.name, look: p.look, at: p.at });

  const over = (room) => {
    const h = hunts.get(room);
    if (!h) return;
    hunts.delete(room);
    for (const p of all.values()) if (p.room === room) tell(p, { t: 'hunt', end: true, won: [...h.score].map(([id, n]) => [id, n]) });
  };
  const beat = () => {
    const now = Date.now();
    // the places that changed since the last beat, in one message for each room
    const news = new Map();
    for (const p of all.values()) {
      if (now - p.line.seen > 12000) { p.line.close(1001); continue; }
      if (now - p.pinged > 4000) { p.pinged = now; p.line.ping(); }
      if (p.fresh) { p.fresh = false; (news.get(p.room) ?? news.set(p.room, []).get(p.room)).push(p); }
    }
    for (const [room, moved] of news) for (const p of all.values()) {
      if (p.room !== room) continue;
      const l = moved.filter((q) => q !== p).map((q) => [q.id, q.at]);
      if (l.length) tell(p, { t: 'at', l });
    }
    for (const [room, h] of hunts) if (now > h.until) over(room);
    if (!all.size) { clearInterval(clock); clock = null; hunts.clear(); }
  };

  const leave = (me) => {
    if (!all.delete(me.id)) return;
    for (const p of mates(me)) tell(p, { t: 'out', id: me.id });
    if (![...all.values()].some((p) => p.room === me.room)) hunts.delete(me.room);
  };

  const talk = (con) => {
    let me = null;
    const every = new Allowance(60, 40), words = new Allowance(5, 0.6), signs = new Allowance(5, 1), notes = new Allowance(12, 3);
    let bad = 0;
    // whoever connects has a few seconds to say who they are
    const late = setTimeout(() => { if (!me) con.close(1008); }, 6000);
    late.unref();
    const wrong = () => { if (++bad > 20) con.close(1008); };
    con.onClose = () => { clearTimeout(late); if (me) leave(me); };
    con.onText = (text) => {
      if (!every.take()) return wrong();
      let m;
      try { m = JSON.parse(text); } catch { return wrong(); }
      if (!m || typeof m !== 'object' || (text.length > LINE && !(m.t === 'to' && m.m?.k === 'home'))) return wrong();
      if (!me) {
        const l = m.look && typeof m.look === 'object' ? look(m.look) : null, a = place(m);
        const no = (why) => { con.send(JSON.stringify({ t: 'no', why })); con.close(1000); };
        if (m.t !== 'join' || !word(m.room, ROOM) || !word(m.name, NAME) || !m.name.trim() || !l || !a) return no('bad');
        const name = m.name.trim(), there = [...all.values()].filter((p) => p.room === m.room);
        // the same page coming back after its connection broke takes its old place
        const old = there.find((p) => p.key === m.key && word(m.key, /^[\w-]{36}$/));
        if (there.some((p) => p !== old && p.name.toLowerCase() === name.toLowerCase())) return no('name');
        if (there.length - (old ? 1 : 0) >= SEATS || all.size >= PLAYERS) return no('full');
        if (old) { leave(old); old.line.close(1000); }
        me = { id: old?.id ?? randomUUID(), key: old?.key ?? randomUUID(), room: m.room, name, look: l, at: a, line: con, fresh: false, pinged: Date.now() };
        all.set(me.id, me);
        clock ??= setInterval(beat, 66);
        const h = hunts.get(me.room);
        tell(me, { t: 'you', id: me.id, key: me.key, others: mates(me).map(card), hunt: h ? { seed: h.seed, left: h.until - Date.now(), got: [...h.got] } : null });
        for (const p of mates(me)) tell(p, { t: 'in', p: card(me) });
        return;
      }
      if (m.t === 'at') {
        const a = place(m);
        if (!a) return wrong();
        me.at = a;
        me.fresh = true;
      } else if (m.t === 'look') {
        const l = m.look && typeof m.look === 'object' ? look(m.look) : null;
        if (!l) return wrong();
        me.look = l;
        for (const p of mates(me)) tell(p, { t: 'look', id: me.id, look: l });
      } else if (m.t === 'say') {
        const s = line(m.s);
        if (!s) return wrong();
        if (!words.take()) return tell(me, { t: 'slow' });
        for (const p of mates(me)) tell(p, { t: 'say', id: me.id, s });
      } else if (m.t === 'sign') {
        if (!int(m.e, -1, 9)) return wrong();
        if (m.e >= 0 && !signs.take()) return;
        for (const p of mates(me)) tell(p, { t: 'sign', id: me.id, e: m.e });
      } else if (m.t === 'to') {
        const n = note(m.m), p = typeof m.id === 'string' ? all.get(m.id) : null;
        if (!n) return wrong();
        if (!p || p.room !== me.room || !notes.take()) return;
        tell(p, { t: 'to', id: me.id, m: n });
      } else if (m.t === 'hunt') {
        const h = hunts.get(me.room);
        if (m.go === true) {
          if (h || !notes.take(4)) return;
          const seed = Math.floor(Math.random() * 1e9), left = (HUNT.time + HUNT.wait) * 1000;
          hunts.set(me.room, { seed, until: Date.now() + left, got: new Map(), score: new Map() });
          for (const p of [me, ...mates(me)]) tell(p, { t: 'hunt', seed, left, got: [], by: me.id });
        } else if (int(m.i, 0, HUNT.lights - 1) && h && !h.got.has(m.i) && h.until - Date.now() < HUNT.time * 1000) {
          h.got.set(m.i, me.id);
          h.score.set(me.id, (h.score.get(me.id) ?? 0) + 1);
          for (const p of [me, ...mates(me)]) tell(p, { t: 'found', i: m.i, id: me.id });
          if (h.got.size === HUNT.lights) over(me.room);
        }
      } else if (m.t === 'shot') {
        // a round of basketball shots that is over
        if (!int(m.n, 0, 99) || !notes.take()) return;
        for (const p of mates(me)) tell(p, { t: 'shot', id: me.id, n: m.n });
      } else wrong();
    };
  };

  const upgrade = (req, socket, head) => {
    if (req.url !== PATH) return;
    const host = req.headers.host, from = req.headers.origin;
    // only for a page from this very address, at a name that already came through the front door
    if (!hosts.has(host) || (from && !['http://' + host, 'https://' + host].includes(from))) return refuse(socket, 403);
    if (all.size >= PLAYERS + 20) return refuse(socket, 503);
    const con = accept(req, socket, MOST);
    if (!con) return;
    talk(con);
    if (head.length) socket.unshift(head);
  };

  return async (req, res, next) => {
    if (req.url !== PATH) return next();
    const send = (n, o) => { res.writeHead(n, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
    if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json')) return send(405, {});
    const host = req.headers.host;
    if (req.headers.origin && !['http://' + host, 'https://' + host].includes(req.headers.origin)) return send(403, {});
    try {
      let body = '';
      for await (const part of req) { body += part; if (body.length > 200) return send(413, {}); }
      if (JSON.parse(body).hello !== true) return send(400, {});
      const server = req.socket.server;
      if (server && !servers.has(server)) { servers.add(server); server.on('upgrade', upgrade); }
      if (hosts.size < 40) hosts.add(host);
      send(200, { rooms: 2 });
    } catch { send(400, {}); }
  };
}
