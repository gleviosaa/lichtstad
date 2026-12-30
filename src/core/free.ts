/** Gives the memory of a finished buffer back at once. Safari may keep hundreds of megabytes of dead buffers until its collector runs, and closes the page before that. */
export function free(v: ArrayBufferView | ArrayBufferLike | null | undefined) {
  const b = v && ('buffer' in v ? v.buffer : v);
  try { if (b instanceof ArrayBuffer && b.byteLength) (b as any).transfer?.(0); } catch { /* older browsers leave it to the collector */ }
}
