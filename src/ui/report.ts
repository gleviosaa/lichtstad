import { touchMode } from '../core/touch-mode';
import { lang, tx } from './text';
import { btn, el } from './sheet';

// "Report a bug": a small picture of what is on the screen, a message, and some facts that help to find the fault.
// The picture is made once, only when asked for, and at a size a phone can spare (a second canvas of about 2 MB).

const PATH = '/lichtstad-report', LONG = touchMode ? 960 : 1280, MOST = 230_000;
declare const __BUILD__: string;

/** the last things that went wrong in this page */
const faults: string[] = [];
const fault = (s: unknown) => { faults.push(String(s).slice(0, 300)); if (faults.length > 5) faults.shift(); };
addEventListener('error', (e) => { if (e.message) fault(`${e.message} @${(e.filename || '').split('/').pop()}:${e.lineno}:${e.colno}`); });
addEventListener('unhandledrejection', (e) => fault((e.reason as Error)?.stack || e.reason));

const blobOf = (c: HTMLCanvasElement, q: number) => new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', q));
async function small(c: HTMLCanvasElement) { let b: Blob | null = null; for (const q of [0.8, 0.6, 0.4]) { b = await blobOf(c, q); if (b && b.size <= MOST) return b; } return b && b.size <= MOST * 1.3 ? b : null; }

/** Everything that lies over the game (buttons, windows, texts) as one picture. The page is copied at once, before anything can change. */
function overlay(W: number, H: number, k: number): string {
  const root = document.createElement('div');
  root.setAttribute('style', `position:relative;width:${W}px;height:${H}px;overflow:hidden`);
  const shown = (e: Element) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && r.right > 0 && r.bottom > 0 && r.left < W && r.top < H && !e.closest('.off') && (e as any).checkVisibility?.({ checkVisibilityCSS: true }) !== false; };
  for (const top of document.body.children) {
    if (!(top instanceof HTMLElement) || top.id === 'c' || /* shows the room code */ top.className === 'room-badge' || /^(SCRIPT|STYLE|DIALOG)$/.test(top.tagName) || !shown(top)) continue;
    const copy = top.cloneNode(true) as HTMLElement, a = [top, ...top.querySelectorAll('*')], b = [copy, ...copy.querySelectorAll('*')];
    a.forEach((e, i) => {
      const c = b[i] as HTMLElement;
      if (e instanceof HTMLCanvasElement || e instanceof HTMLImageElement) {
        const im = document.createElement('img'), st = getComputedStyle(e); im.className = e.className; im.setAttribute('style', `${e.getAttribute('style') || ''};width:${st.width};height:${st.height}`);
        if (shown(e)) { const r = e.getBoundingClientRect(), t = document.createElement('canvas'); t.width = Math.max(1, Math.round(r.width * k)); t.height = Math.max(1, Math.round(r.height * k)); try { t.getContext('2d')!.drawImage(e, 0, 0, t.width, t.height); im.src = /* the city map fills the screen and would be a megabyte */ r.width * r.height > W * H * 0.3 ? t.toDataURL('image/jpeg', 0.8) : t.toDataURL(); } catch { /* not ready, or not ours to read */ } t.width = t.height = 0; }
        if (c === copy) return; c.replaceWith(im);
      } else if (e.scrollTop) for (const q of c.children) (q as HTMLElement).style.translate = `0 ${-e.scrollTop}px`;
    });
    root.append(copy);
  }
  let css = ''; for (const s of document.styleSheets) try { for (const r of s.cssRules) css += r.cssText + '\n'; } catch { /* a sheet of somebody else */ }
  const st = document.createElement('style'); st.textContent = css + '*{animation:none!important;transition:none!important;scrollbar-width:none!important}'; root.prepend(st);
  const html = document.createElement('div'); html.className = document.documentElement.className; html.setAttribute('style', 'margin:0'); html.append(root);
  // characters XML does not allow would spoil the whole picture
  const xml = new XMLSerializer().serializeToString(html).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '');
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject x="0" y="0" width="${W}" height="${H}">${xml}</foreignObject></svg>`);
}

/** Call it in the same task that drew the frame: a WebGL canvas is empty afterwards. */
export function snapshot(world: HTMLCanvasElement | null): Promise<Blob | null> {
  const W = innerWidth, H = innerHeight, k = Math.min(1, LONG / Math.max(W, H)), c = document.createElement('canvas'); let ui = '';
  c.width = Math.round(W * k); c.height = Math.round(H * k);
  const x = c.getContext('2d'); if (!x) return Promise.resolve(null);
  x.fillStyle = '#10181f'; x.fillRect(0, 0, c.width, c.height);
  try { if (world) x.drawImage(world, 0, 0, c.width, c.height); } catch (e) { fault(e); }
  try { ui = overlay(W, H, k); } catch (e) { fault(e); }
  return (async () => {
    let plain: Blob | null = null;
    try {
      plain = await small(c); if (!ui) return plain;
      const im = new Image(); im.src = ui;
      const ok = await Promise.race([im.decode().then(() => true, () => false), new Promise<boolean>((r) => setTimeout(() => r(false), 4000))]);
      if (!ok) return plain;
      x.drawImage(im, 0, 0, c.width, c.height); return (await small(c)) ?? plain;
    } catch { return plain; /* a browser that does not let the page read the texts back: the city alone */ } finally { c.width = c.height = 0; }
  })();
}

const CSS = `
.rp{box-sizing:border-box;width:min(560px,calc(100vw - 20px));max-height:calc(100dvh - 20px);overflow:auto;overscroll-behavior:contain;border:1px solid #fff3;border-radius:16px;padding:18px;background:#121d24;color:#f4efe4;font:16px/1.45 system-ui,sans-serif;-webkit-user-select:text;user-select:text;touch-action:manipulation}
.rp::backdrop{background:#0009}.rp h2{margin:0 0 10px;font-size:20px;font-weight:650}.rp p{margin:8px 0;color:#d9d3c6;font-size:14.5px}
.rp img{display:block;width:100%;max-height:30dvh;object-fit:contain;background:#0a1015;border-radius:9px}
.rp textarea{box-sizing:border-box;width:100%;min-height:84px;resize:vertical;margin-top:10px;padding:10px 12px;font:inherit;color:#fff;background:#ffffff14;border:1px solid #ffffff40;border-radius:10px}
.rp :focus-visible{outline:2px solid #ffc46b;outline-offset:2px}.rp label{display:flex;align-items:center;gap:9px;min-height:44px;cursor:pointer}.rp input{width:20px;height:20px;accent-color:#ffc46b}
.rp .r{display:flex;gap:8px;justify-content:flex-end;margin-top:6px}.rp button{font:inherit;color:inherit;border:0;border-radius:10px;background:#ffffff1a;padding:10px 18px;min-height:44px;cursor:pointer}.rp .go{background:#ffc46b;color:#14181d;font-weight:650}.rp button:disabled{opacity:.5;cursor:default}
@media(max-height:480px){.rp{padding:12px}.rp h2{font-size:17px;margin-bottom:6px}.rp img{max-height:26dvh}.rp textarea{min-height:58px}}
`;
let styled = false, open = false;
export const reporting = () => open;

const base64 = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = no; r.readAsDataURL(b); });
/** the address without what is nobody's business, such as a room code */
const flags = () => [...new URLSearchParams(location.search)].filter(([k]) => ['lite', 'mode', 'touch', 'v'].includes(k)).map((p) => p.join('=')).join('&');

/** Shows the window. `shot` may still be on its way; `done` is called once it is gone. */
export function openReport(shot: Promise<Blob | null> | null, facts: Record<string, unknown>, done: () => void) {
  if (open) return; open = true;
  if (!styled) { styled = true; document.head.append(el('style', '', CSS)); }
  const info = { ...facts, device: touchMode ? 'phone or tablet' : 'computer', browser: navigator.userAgent.slice(0, 260), window: `${innerWidth}×${innerHeight} @${devicePixelRatio}`, lang, flags: flags(), build: __BUILD__, errors: faults.slice() };
  const box = el('dialog', 'rp'), form = el('div'), text = el('textarea'), say = el('p'), pic = el('img'), keep = el('label'), tick = el('input'), row = el('div', 'r'); let blob: Blob | null = null, url = '', busy = false;
  box.setAttribute('aria-label', tx('Hata bildir', 'Report a bug')); say.setAttribute('role', 'status');
  pic.alt = tx('Şu anki ekranın', 'Your screen right now'); pic.hidden = true;
  text.maxLength = 2000; text.placeholder = tx('Ne oldu? Ne olmasını bekliyordun?', 'What happened? What did you expect?'); text.setAttribute('aria-label', text.placeholder);
  tick.type = 'checkbox'; tick.checked = true; tick.onchange = () => { pic.style.opacity = tick.checked ? '' : '.25'; }; keep.append(tick, tx('Ekran görüntüsünü de gönder', 'Send the picture of my screen too')); keep.hidden = true;
  const close = () => { if (busy || !open) return; open = false; if (url) URL.revokeObjectURL(url); box.close(); box.remove(); done(); };
  const send = async () => {
    const t = text.value.trim(); if (t.length < 3) { say.textContent = tx('Önce ne olduğunu kısaca yaz.', 'Write a few words about what happened first.'); text.focus(); return; }
    busy = go.disabled = no.disabled = true; say.textContent = tx('Gönderiliyor', 'Sending');
    try {
      const r = await fetch(PATH, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: t, info, shot: blob && tick.checked ? await base64(blob) : '' }), signal: AbortSignal.timeout(30000) });
      if (r.status === 429) throw 'many'; if (!r.ok || !(await r.json()).ok) throw r.status;
      busy = false; form.replaceChildren(el('h2', '', tx('Teşekkürler!', 'Thank you!')), el('p', '', tx('Raporun bize ulaştı.', 'Your report has reached us.'))); const b = btn(tx('Oyuna dön', 'Back to the game'), close, 'go'), q = el('div', 'r'); q.append(b); form.append(q); b.focus();
    } catch (e) { busy = go.disabled = no.disabled = false; say.textContent = e === 'many' ? tx('Şu an çok fazla rapor geldi. Bir dakika sonra yeniden dene.', 'Too many reports right now. Try again in a minute.') : tx('Gönderilemedi. Bağlantını kontrol edip yeniden dene, yazdığın duruyor.', 'It could not be sent. Check your connection and try again, your text is still here.'); }
  };
  const go = btn(tx('Gönder', 'Send'), () => void send(), 'go'), no = btn(tx('Vazgeç', 'Cancel'), close, '');
  row.append(no, go); form.append(el('h2', '', tx('Hata bildir', 'Report a bug')), pic, keep, text, say, row); box.append(form); box.tabIndex = -1;
  // the game listens on the window: nothing typed here may reach it
  for (const n of ['keydown', 'keyup', 'keypress', 'wheel'] as const) box.addEventListener(n, (e) => e.stopPropagation());
  box.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  document.body.append(box); box.showModal(); if (!touchMode) text.focus(); else box.focus();
  void shot?.then((b) => { if (!b || !open) return; blob = b; pic.src = url = URL.createObjectURL(b); pic.hidden = keep.hidden = false; });
}
