import { Game } from './game/game';
import { UI } from './ui/ui';
import { touchMode } from './core/touch-mode';
import { QUALITY, usePreset } from './render/quality';
if (touchMode) {
  usePreset('low');
  Object.assign(QUALITY, {fps: 30, dof: false, film: false});
  document.documentElement.classList.add('touch');
}
const g = new Game(document.getElementById('c') as HTMLCanvasElement);
(window as any).game = g;
const ui = g.params.has('headless') ? null : new UI(g); (window as any).ui = ui; g.ui = ui;
g.start((p, s) => ui?.progress(p, s)).then(() => ui?.ready()).catch((e) => { console.error(e); const d = document.createElement('pre'); d.style.cssText = 'position:fixed;inset:20px;color:#fbb;white-space:pre-wrap;font:14px monospace;z-index:99'; d.textContent = 'Lichtstad could not start.\n\n' + (e?.stack || e); document.body.append(d); });
