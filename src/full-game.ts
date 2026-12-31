import { Game } from './game/game';
import { UI } from './ui/ui';
import { en } from './ui/text';
import { touchMode } from './core/touch-mode';
import { bootStep } from './core/boot-log';
import { mobilePreset } from './render/quality';
if (touchMode) {
  mobilePreset();
  document.documentElement.classList.add('touch');
}
const canvas = document.getElementById('c') as HTMLCanvasElement;
canvas.addEventListener('webglcontextlost', () => {
  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#11151a;color:#fff;display:grid;place-content:center;gap:20px;text-align:center;padding:24px;font:18px system-ui;pointer-events:auto';
  panel.textContent = en('Lichtstad lost its graphics connection.');
  const retry = document.createElement('button');
  retry.textContent = en('Reload game');
  retry.style.cssText = 'padding:14px;background:#ffe4a3;color:#15151a;border-radius:12px;font:inherit;pointer-events:auto';
  retry.onclick = () => {
    const next = new URL(location.href);
    next.searchParams.set('lite','1');
    next.searchParams.set('mode','3d');
    location.replace(next.href);
  };
  panel.append(retry);
  document.body.append(panel);
}, { once: true });
const g = new Game(canvas);
(window as any).game = g;
const ui = g.params.has('headless') ? null : new UI(g); (window as any).ui = ui; g.ui = ui;
export const started = g.start((p, s) => { bootStep(s); ui?.progress(p, s); }).then(() => ui?.ready());
