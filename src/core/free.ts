import { touchMode } from './touch-mode';

/** Gives the memory of a finished buffer back at once. Safari may keep hundreds of megabytes of dead buffers until its collector runs, and closes the page before that. */
export function free(v: ArrayBufferView | ArrayBufferLike | null | undefined) {
  const b = v && ('buffer' in v ? v.buffer : v);
  try { if (b instanceof ArrayBuffer && b.byteLength) (b as any).transfer?.(0); } catch { /* older browsers leave it to the collector */ }
}

const webkit = touchMode && typeof navigator !== 'undefined' && /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Android/.test(navigator.userAgent);
let swept = 0;
/** Safari decides when to collect by how much was asked for since the last time, and with a city in memory it waits for hundreds of megabytes.
 *  Asking for empty buffers that are given back untouched costs no memory and under a millisecond, but it counts: the collector then runs beside the game. */
export function sweep(/** at most this often, s */ every = 0) {
  if (!webkit) return; const t = performance.now(); if (t - swept < every * 1000) return; swept = t;
  try { for (let i = 0; i < 12; i++) free(new ArrayBuffer(16 << 20)); } catch { /* no room for it: the collector is running anyway */ }
}
