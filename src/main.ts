import { Game } from './game/game';
import { UI } from './ui/ui';
import { touchMode } from './core/touch-mode';
import { mobilePreset } from './render/quality';
if (touchMode) {
  mobilePreset();
  document.documentElement.classList.add('touch');
}
const canvas = document.getElementById('c') as HTMLCanvasElement;
canvas.addEventListener('webglcontextlost', () => {
  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#11151a;color:#fff;display:grid;place-content:center;gap:20px;text-align:center;padding:24px;font:18px system-ui;pointer-events:auto';
  panel.textContent = 'Lichtstad lost its graphics connection.';
  const retry = document.createElement('button');
  retry.textContent = 'Reload game';
  retry.style.cssText = 'padding:14px;background:#ffe4a3;color:#15151a;border-radius:12px;font:inherit;pointer-events:auto';
  retry.onclick = () => location.reload();
  panel.append(retry);
  document.body.append(panel);
}, { once: true });
const g = new Game(canvas);
(window as any).game = g;
const ui = g.params.has('headless') ? null : new UI(g); (window as any).ui = ui; g.ui = ui;
g.start((p, s) => ui?.progress(p, s)).then(() => ui?.ready()).catch((e) => { console.error(e); const d = document.createElement('pre'); d.style.cssText = 'position:fixed;inset:20px;color:#fbb;white-space:pre-wrap;font:14px monospace;z-index:99'; d.textContent = 'Lichtstad could not start.\n\n' + (e?.stack || e); document.body.append(d); });
