import { touchMode } from './core/touch-mode';

const url = new URL(location.href);
const mode = url.searchParams.get('mode');
const appleTouch = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const pocket = mode === 'map' || (appleTouch && mode !== '3d');
const fallback = new URL(url);
fallback.searchParams.set('mode', 'map');

// The map must work even when iOS terminates the entire WebGL process. Keep the
// renderer, terrain, traffic and asset loaders out of this entry point.
async function launch() {
  if (pocket) {
    await import('./pocket/city');
    return;
  }
  // An automatic browser reload during the 3D boot should recover to the map.
  if (touchMode || appleTouch) history.replaceState(null, '', fallback);
  const { started } = await import('./full-game');
  await started;
  if (touchMode || appleTouch) history.replaceState(null, '', url);
}
launch().catch(error => {
  console.error(error);
  const link = document.createElement('a');
  link.href = fallback.href;
  link.textContent = pocket ? 'Reload puzzle map' : 'Open the puzzle map';
  link.style.cssText = 'position:fixed;inset:0;display:grid;place-items:center;z-index:2147483647;color:#ffd18b;background:#10181f;font:20px system-ui';
  document.body.append(link);
});
