/** what goes over the wire; `t` says what it is */
export type Msg = { t: string } & Record<string, any>;
export type WireState = /** not connected */ 'off' | 'wait' | 'on' | /** it was there and is coming back */ 'lost';

const PATH = '/lichtstad-presence';

/**
 * One connection to a room. When it breaks the game goes on alone and the wire keeps trying, less and less often,
 * until somebody closes it. Nothing here waits: whatever cannot be sent is dropped.
 */
export class Wire {
  state: WireState = 'off';
  on: { msg?: (m: Msg) => void; state?: (s: WireState, /** why it will not come back */ why?: 'server' | 'name' | 'full' | 'bad') => void } = {};
  private ws: WebSocket | null = null;
  private key = '';
  private round = 0;
  private tries = 0;
  private timer = 0;

  /** `hello` makes the first message, each time the connection is made */
  open(hello: () => Record<string, unknown>) {
    this.close();
    this.set('wait');
    void this.connect(hello, this.round);
  }

  close() {
    this.round++;
    this.tries = 0;
    clearTimeout(this.timer);
    const ws = this.ws;
    this.ws = null;
    this.key = '';
    ws?.close();
    if (this.state !== 'off') this.set('off');
  }

  send(m: Msg) {
    const ws = this.ws;
    if (this.state !== 'on' || !ws || ws.readyState !== WebSocket.OPEN) return false;
    // a line that is stuck does not need every single step
    if (m.t === 'at' && ws.bufferedAmount > 4000) return false;
    ws.send(JSON.stringify(m));
    return true;
  }

  private set(s: WireState, why?: 'server' | 'name' | 'full' | 'bad') {
    this.state = s;
    this.on.state?.(s, why);
  }

  private async connect(hello: () => Record<string, unknown>, round: number) {
    try {
      const res = await fetch(PATH, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"hello":true}', signal: AbortSignal.timeout(6000) });
      if (round !== this.round) return;
      if (!res.ok || !res.headers.get('content-type')?.includes('application/json') || (await res.json()).rooms !== 2) throw Error('no rooms here');
      if (round !== this.round) return;
    } catch {
      return this.broke(hello, round);
    }
    const ws = new WebSocket(location.origin.replace(/^http/, 'ws') + PATH);
    this.ws = ws;
    ws.onopen = () => ws.send(JSON.stringify({ ...hello(), t: 'join', key: this.key }));
    ws.onclose = () => {
      if (this.ws !== ws || round !== this.round) return;
      this.ws = null;
      this.broke(hello, round);
    };
    ws.onmessage = (e) => {
      if (this.ws !== ws || round !== this.round) return;
      let m: Msg;
      try {
        m = JSON.parse(e.data);
      } catch {
        return;
      }
      if (m.t === 'ping') { if (ws.readyState === WebSocket.OPEN) ws.send('{"t":"pong"}'); return; }
      if (m.t === 'no') {
        // after a break the old place may still be held for a moment
        if (m.why === 'name' && this.tries) return;
        this.round++;
        this.ws = null;
        ws.close();
        this.set('off', m.why);
        return;
      }
      if (m.t === 'you') {
        this.key = m.key;
        this.tries = 0;
        this.set('on');
      }
      this.on.msg?.(m);
    };
  }

  private broke(hello: () => Record<string, unknown>, round: number) {
    if (round !== this.round) return;
    if (this.state === 'wait') {
      // never been in: this address has no rooms
      this.round++;
      this.set('off', 'server');
      return;
    }
    if (this.state !== 'lost') this.set('lost');
    this.tries++;
    this.timer = window.setTimeout(() => void this.connect(hello, round), Math.min(20000, 700 * 1.7 ** this.tries));
  }
}
