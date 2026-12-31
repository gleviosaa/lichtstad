import StreamWorker from './stream.worker?worker';
import { touchMode } from '../core/touch-mode';
/** small worker pool with priorities; jobs are plain messages */
export class Loader {
  private free: Worker[] = []; private q: { m: any; pr: () => number; ok: (r: any) => void; no: (e: any) => void; tr: Transferable[] }[] = []; private live = new Map<number, { ok: any; no: any; w: Worker }>(); private id = 0; base = import.meta.env.BASE_URL === './' ? new URL('./', location.href).href : new URL(import.meta.env.BASE_URL, location.href).href;
  /** A worker keeps what it has unpacked until its own collector runs, and an idle one never runs it: 120 MB on a phone. There it is replaced after so many jobs, and let go when it has nothing to do. */
  private jobs = new Map<Worker, number>(); private rest = 0; private ended = false;
  constructor(private n = Math.max(2, Math.min(5, (navigator.hardwareConcurrency || 4) - 3))) { while (this.free.length < n) this.free.push(this.hire()); }
  private hire() {
    const w = new StreamWorker(); this.jobs.set(w, 0);
    w.onmessage = (e: MessageEvent) => {
      const { id, r, err } = e.data; const l = this.live.get(id)!; this.live.delete(id); const n = this.jobs.get(w)! + 1; this.jobs.set(w, n);
      if (touchMode && n >= 24) this.fire(w); else this.free.push(w); err ? l.no(new Error(err)) : l.ok(r); this.pump();
      if (touchMode) { clearTimeout(this.rest); if (!this.pending) this.rest = window.setTimeout(() => { if (!this.pending) for (const q of this.free.splice(0)) this.fire(q); }, 1500); }
    };
    return w;
  }
  private fire(w: Worker) { this.jobs.delete(w); w.terminate(); }
  /** ends the workers and everything they still hold */ close() { this.ended = true; clearTimeout(this.rest); for (const w of this.free.splice(0)) this.fire(w); }
  get pending() { return this.q.length + this.live.size; }
  run<R = any>(m: any, pr: number | (() => number) = 0, tr: Transferable[] = []) { if (m.url) m.url = this.base + m.url; return new Promise<R>((ok, no) => { this.q.push({ m, pr: typeof pr === 'number' ? () => pr : pr, ok, no, tr }); this.pump(); }); }
  private pump() { while (!this.ended && this.q.length && !this.free.length && this.jobs.size < this.n) this.free.push(this.hire()); while (this.free.length && this.q.length) { let b = 0, bp = Infinity; for (let i = 0; i < this.q.length; i++) { const p = this.q[i].pr(); if (p < bp) { bp = p; b = i; } } const j = this.q.splice(b, 1)[0]; const w = this.free.pop()!; const id = ++this.id; j.m.id = id; this.live.set(id, { ok: j.ok, no: j.no, w }); w.postMessage(j.m, j.tr); } }
}
