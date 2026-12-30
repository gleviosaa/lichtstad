// Rooms for a small group of friends. No accounts, nothing is written down, and everything a page sends is checked here before anybody else gets it.
//
// A page first posts {"hello":true} to /lichtstad-presence. That tells it that this server has rooms, and lets the
// connection that follows through whatever stands in front of this handler (see tools/online-playtest.mjs).
// From then on everything goes over one WebSocket at the same address. `t` says what a message is.
import { randomUUID } from 'node:crypto';
import { accept, refuse } from './socket.mjs';

import { roomHub, PATH, MOST } from './room-hub.mjs';

export function rooms(){
  const hosts=new Set(),servers=new WeakSet();
  const {talk,full}=roomHub(randomUUID);
  const upgrade = (req, socket, head) => {
    if (req.url !== PATH) return;
    const host = req.headers.host, from = req.headers.origin;
    // only for a page from this very address, at a name that already came through the front door
    if (!hosts.has(host) || (from && !['http://' + host, 'https://' + host].includes(from))) return refuse(socket, 403);
    if (full()) return refuse(socket, 503);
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
