import StreamWorker from './stream.worker?worker';
/** small worker pool with priorities; jobs are plain messages */
export class Loader {
  private free: Worker[] = []; private q: { m: any; pr: () => number; ok: (r: any) => void; no: (e: any) => void; tr: Transferable[] }[] = []; private live = new Map<number, { ok: any; no: any; w: Worker }>(); private id = 0; base = import.meta.env.BASE_URL === './' ? new URL('./', location.href).href : new URL(import.meta.env.BASE_URL, location.href).href;
  constructor(n = Math.max(2, Math.min(5, (navigator.hardwareConcurrency || 4) - 3))) { for (let i = 0; i < n; i++) { const w = new StreamWorker(); w.onmessage = (e: MessageEvent) => { const { id, r, err } = e.data; const l = this.live.get(id)!; this.live.delete(id); this.free.push(w); err ? l.no(new Error(err)) : l.ok(r); this.pump(); }; this.free.push(w); } }
  /** ends the workers and everything they still hold */ close() { for (const w of this.free) w.terminate(); this.free.length = 0; }
  get pending() { return this.q.length + this.live.size; }
  run<R = any>(m: any, pr: number | (() => number) = 0, tr: Transferable[] = []) { if (m.url) m.url = this.base + m.url; return new Promise<R>((ok, no) => { this.q.push({ m, pr: typeof pr === 'number' ? () => pr : pr, ok, no, tr }); this.pump(); }); }
  private pump() { while (this.free.length && this.q.length) { let b = 0, bp = Infinity; for (let i = 0; i < this.q.length; i++) { const p = this.q[i].pr(); if (p < bp) { bp = p; b = i; } } const j = this.q.splice(b, 1)[0]; const w = this.free.pop()!; const id = ++this.id; j.m.id = id; this.live.set(id, { ok: j.ok, no: j.no, w }); w.postMessage(j.m, j.tr); } }
}
