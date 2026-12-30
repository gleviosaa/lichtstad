// A phone that runs out of memory closes the page without a word. This keeps a short note of how far
// loading came, so the next start knows that the last one died, and where.
const KEY = 'lichtstad.boot';
export interface BootNote { /** starts in a row that never ended well */ fails: number; /** the step it was in */ step: string; lite: boolean; at: number }

const read = (): BootNote | null => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
const write = (n: BootNote | null) => { try { if (n) localStorage.setItem(KEY, JSON.stringify(n)); else localStorage.removeItem(KEY); } catch { /* private window */ } };

/** what the last start left behind, if it was cut off */
export const lastCrash = (() => { const n = read(); return n && n.step && Date.now() - n.at < 864e5 ? n : null; })();

let now: BootNote | null = null;
export function bootBegin(lite: boolean) {
  now = { fails: (lastCrash?.fails ?? 0) + 1, step: 'start', lite, at: Date.now() };
  write(now);
  // leaving or hiding the page is no crash
  const rest = () => { if (now) write(document.visibilityState === 'hidden' ? null : now); };
  document.addEventListener('visibilitychange', rest);
  addEventListener('pagehide', () => { now = null; write(null); });
}
export function bootStep(step: string) { if (now && now.step !== step) { now.step = step; now.at = Date.now(); write(now); } }
/** the city runs: after half a minute without trouble the note goes */
export function bootDone() { bootStep('playing'); setTimeout(() => { now = null; write(null); }, 30000); }
export const bootForget = () => { now = null; write(null); };
