// Makes public/items/*.webp, the pictures of the bag that phones load instead of drawing them.
// Run it after changing src/game/items.ts, with a build being served: node tools/bake-icons.mjs http://localhost:5290
import { mkdirSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
try {
  const p = await b.newPage(); await p.goto(process.argv[2] || 'http://localhost:5290', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction('window.ui && window.ui.tale', { timeout: 100000 });
  const pics = await p.evaluate(async () => { const o = {}; for (const [k, u] of Object.entries(window.ui.tale.pics)) { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = 160; c.getContext('2d').drawImage(i, 0, 0); o[k] = c.toDataURL('image/webp', 0.9); } return o; });
  mkdirSync('public/items', { recursive: true });
  for (const [k, u] of Object.entries(pics)) writeFileSync(`public/items/${k}.webp`, Buffer.from(u.split(',')[1], 'base64'));
  console.log(Object.keys(pics).length, 'pictures');
} finally { b.process()?.kill('SIGKILL'); }
process.exit(0);
