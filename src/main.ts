import { touchMode } from './core/touch-mode';
import { bootBegin, bootDone, bootForget, lastCrash } from './core/boot-log';

const url = new URL(location.href);
// Honour explicit map requests and existing map invitations. The normal site
// and the previous iPhone test link now enter the same game as desktop.
const map = url.searchParams.get('mode') === 'map' && url.searchParams.get('v') !== '35310c8';
const retry = new URL(url);
retry.searchParams.set('mode','3d');
retry.searchParams.set('lite','1');

/** Two starts in a row were cut off: ask before trying a third time, and say where it stopped. */
async function ask() {
  const { en, tx } = await import('./ui/text');
  const box = document.createElement('div');
  box.id = 'boot-stopped';
  box.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#10181f;color:#f4efe4;display:grid;place-content:center;gap:16px;padding:28px;font:17px/1.45 system-ui;text-align:center';
  const line = (text: string, css = '') => { const p = document.createElement('p'); p.textContent = text; p.style.cssText = 'margin:0;max-width:34ch;' + css; box.append(p); };
  line(tx('3D şehir bu telefonda iki kez yarıda kaldı.', 'The 3D city stopped twice on this phone.'), 'font-size:21px');
  line(tx('Bulmaca haritasını hemen oynayabilir ya da 3D şehri yeniden deneyebilirsin. Kayıtların ortak.', 'You can play the puzzle map right away, or try the 3D city again. Your progress is shared.'));
  const button = (text: string, main: boolean, go: () => void) => { const b = document.createElement('button'); b.textContent = text; b.style.cssText = `padding:15px 20px;border-radius:12px;border:1px solid #ffc46b;font:inherit;background:${main ? '#ffc46b' : 'transparent'};color:${main ? '#15151a' : '#ffc46b'}`; b.onclick = go; box.append(b); };
  button(tx('Bulmaca haritasını aç', 'Open the puzzle map'), true, () => { bootForget(); const to = new URL(url); to.searchParams.set('mode','map'); to.searchParams.delete('lite'); location.replace(to.href); });
  button(tx('3D şehri yeniden dene', 'Try the 3D city again'), false, () => { bootForget(); location.replace(retry.href); });
  line(tx('Durduğu yer: ', 'Stopped at: ') + en(lastCrash!.step), 'font-size:13px;color:#a9b2b8');
  document.body.append(box);
}

async function launch() {
  if (map) {
    await import('./pocket/city');
    return;
  }
  if (touchMode) {
    if (lastCrash && lastCrash.fails >= 2) { await ask(); return; }
    // An interrupted WebKit boot retries the 3D city with a smaller render budget.
    if (lastCrash && url.searchParams.get('lite') !== '1') { location.replace(retry.href); return; }
    bootBegin(url.searchParams.get('lite') === '1');
    history.replaceState(null, '', retry);
  }
  const { started } = await import('./full-game');
  await started;
  if (touchMode) { history.replaceState(null, '', url); bootDone(); }
}
launch().catch(error => {
  console.error(error);
  const link = document.createElement('a');
  link.href = retry.href;
  link.textContent = (localStorage.getItem('lichtstad.lang') || navigator.language).startsWith('nl') ? '3D-stad opnieuw laden' : 'Reload the 3D city';
  link.style.cssText = 'position:fixed;inset:0;display:grid;place-items:center;z-index:2147483647;color:#ffd18b;background:#10181f;font:20px system-ui';
  document.body.append(link);
});
