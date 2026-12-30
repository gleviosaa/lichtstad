import { touchMode } from './core/touch-mode';

const url = new URL(location.href);
// Honour explicit map requests and existing map invitations. The normal site
// and the previous iPhone test link now enter the same game as desktop.
const map = url.searchParams.get('mode') === 'map' && url.searchParams.get('v') !== '35310c8';
const retry = new URL(url);
retry.searchParams.set('mode','3d');
retry.searchParams.set('lite','1');

async function launch() {
  if (map) {
    await import('./pocket/city');
    return;
  }
  // An interrupted WebKit boot retries the 3D city with a smaller render budget.
  if (touchMode) history.replaceState(null, '', retry);
  const { started } = await import('./full-game');
  await started;
  if (touchMode) history.replaceState(null, '', url);
}
launch().catch(error => {
  console.error(error);
  const link = document.createElement('a');
  link.href = retry.href;
  link.textContent = 'Reload the 3D city';
  link.style.cssText = 'position:fixed;inset:0;display:grid;place-items:center;z-index:2147483647;color:#ffd18b;background:#10181f;font:20px system-ui';
  document.body.append(link);
});
