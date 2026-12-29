// A small WebSocket server (RFC 6455): text messages only, no extensions, strict about everything a page sends.
import { createHash } from 'node:crypto';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

/** Answers the upgrade request. Returns null, and closes the connection, when the request is not a proper one. */
export function accept(req, socket, max) {
  const key = req.headers['sec-websocket-key'];
  if (req.method !== 'GET' || req.headers.upgrade?.toLowerCase() !== 'websocket' || req.headers['sec-websocket-version'] !== '13' || !/^[A-Za-z0-9+/]{22}==$/.test(key ?? '')) {
    refuse(socket, 400);
    return null;
  }
  const answer = createHash('sha1').update(key + GUID).digest('base64');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${answer}\r\n\r\n`);
  return new Connection(socket, max);
}

export function refuse(socket, code) {
  socket.on('error', () => {});
  socket.end(`HTTP/1.1 ${code} Refused\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
}

class Connection {
  onText = () => {};
  onClose = () => {};
  /** last sign of life */
  seen = Date.now();
  open = true;
  #buffer = Buffer.alloc(0);
  #parts = [];
  #size = 0;

  constructor(socket, max) {
    this.socket = socket;
    this.max = max;
    socket.setTimeout(0);
    socket.setNoDelay(true);
    socket.on('data', (data) => this.#read(data));
    socket.on('error', () => this.#gone());
    socket.on('close', () => this.#gone());
    socket.on('end', () => this.close(1000));
  }

  send(text) {
    // somebody who does not keep up is dropped instead of filling the memory
    if (!this.open) return;
    if (this.socket.writableLength > 262144) return this.close(1008);
    this.#frame(1, Buffer.from(text));
  }

  ping() {
    if (this.open) this.#frame(9, Buffer.alloc(0));
  }

  close(code) {
    if (!this.open) return;
    const reason = Buffer.alloc(2);
    reason.writeUInt16BE(code);
    this.#frame(8, reason);
    this.socket.end();
    this.#gone();
    setTimeout(() => this.socket.destroy(), 1000).unref();
  }

  #gone() {
    if (!this.open) return;
    this.open = false;
    this.onClose();
  }

  #frame(op, data) {
    const n = data.length;
    const head = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : null;
    if (!head) return this.close(1009);
    this.socket.write(Buffer.concat([head, data]));
  }

  #read(data) {
    if (!this.open) return;
    this.seen = Date.now();
    this.#buffer = this.#buffer.length ? Buffer.concat([this.#buffer, data]) : data;
    while (this.open && this.#buffer.length >= 2) {
      const b = this.#buffer;
      const fin = b[0] & 0x80, op = b[0] & 15;
      let n = b[1] & 127, at = 2;
      // reserved bits, unmasked data and 64-bit lengths never come from a well-behaved page
      if (b[0] & 0x70 || !(b[1] & 0x80) || n === 127) return this.close(1002);
      if (n === 126) {
        if (b.length < 4) return;
        n = b.readUInt16BE(2);
        at = 4;
      }
      if (op >= 8 && (!fin || n > 125)) return this.close(1002);
      if (n + this.#size > this.max) return this.close(1009);
      if (b.length < at + 4 + n) return;
      const mask = b.subarray(at, at + 4), body = Buffer.from(b.subarray(at + 4, at + 4 + n));
      for (let i = 0; i < n; i++) body[i] ^= mask[i & 3];
      this.#buffer = b.subarray(at + 4 + n);
      this.#take(op, !!fin, body);
    }
  }

  #take(op, fin, body) {
    if (op === 8) return this.close(1000);
    if (op === 9) return this.#frame(10, body);
    if (op === 10) return;
    if (op === 1 ? this.#parts.length : op !== 0 || !this.#parts.length) return this.close(op === 2 ? 1003 : 1002);
    this.#parts.push(body);
    this.#size += body.length;
    if (this.#parts.length > 16) return this.close(1009);
    if (!fin) return;
    const all = Buffer.concat(this.#parts);
    this.#parts = [];
    this.#size = 0;
    let text;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(all);
    } catch {
      return this.close(1007);
    }
    this.onText(text);
  }
}
