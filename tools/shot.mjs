// Headless visual harness: node tools/shot.mjs out.png "<js run in page>" [w h] [frames]
import puppeteer from 'puppeteer-core';
const [, , out, js = '', W = '1280', H = '720', F = '20', port = process.env.PORT || '5199'] = process.argv;
// at most two browsers draw at the same time, whoever starts them
import fsS from 'fs'; import osS from 'os'; import pathS from 'path'; const DIR = pathS.join(osS.tmpdir(), 'lichtstad-gl'); fsS.mkdirSync(DIR, { recursive: true }); let slot = '';
import { execFileSync as exS } from 'child_process'; const roomy = () => { try { return +(/percentage: (\d+)/.exec(exS('memory_pressure', { encoding: 'utf8' }))?.[1] ?? 99) > 34; } catch { return true; } }; // a second browser only while there is memory for it
const alive = (f) => { try { process.kill(+fsS.readFileSync(f, 'utf8'), 0); return true; } catch { return false; } };
const TKT = pathS.join(DIR, 'wait' + process.pid); fsS.writeFileSync(TKT, String(process.pid)); const born = Date.now(); const first = () => { let k = 0; for (const f of fsS.readdirSync(DIR)) if (f.startsWith('wait') && f !== 'wait' + process.pid) { const q = pathS.join(DIR, f); if (!alive(q)) { try { fsS.unlinkSync(q); } catch {} continue; } try { if (fsS.statSync(q).mtimeMs < born) k++; } catch {} } return k < 2; };
for (let n = 0; !slot && n < 7200; n++) { if (!first()) { await new Promise((r) => setTimeout(r, 400)); continue; } for (let i = 0; i < 2 && !slot; i++) { if (i && !roomy()) continue; const f = pathS.join(DIR, 'slot' + i); try { fsS.writeFileSync(f, String(process.pid), { flag: 'wx' }); slot = f; } catch { if (!alive(f)) try { fsS.unlinkSync(f); } catch {} } } if (!slot) await new Promise((r) => setTimeout(r, 250)); }
if (!slot) { console.log('no free slot, try again later'); process.exit(3); } // never draw without one
try { fsS.unlinkSync(TKT); } catch {}
try { osS.setPriority(0, 12); } catch {} // the browser inherits this: whatever the person at this computer does goes first
process.on('exit', () => { try { if (slot) fsS.unlinkSync(slot); } catch {} try { fsS.unlinkSync(TKT); } catch {} });
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', `--window-size=${W},${H}`, '--autoplay-policy=no-user-gesture-required'], defaultViewport: { width: +W, height: +H, deviceScaleFactor: 1 }, protocolTimeout: 90000 });
const p = await b.newPage(); let errs = 0;
p.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || m.type() === 'warn') { if (errs++ < 14) console.log(`[${m.type()}]`, t.slice(0, 1800)); } else if (/^\[/.test(t)) console.log(t); });
let dead = false; p.on('pageerror', (e) => { dead = true; console.log('[pageerror]', String(e.stack || e).slice(0, 1200)); });
await p.goto(`http://localhost:${port}/?headless=1`, { waitUntil: 'domcontentloaded' });
try { const t0 = Date.now(); while (!(await p.evaluate('!!(window.game && window.game.ready)'))) { if (dead || Date.now() - t0 > 40000) throw 0; await new Promise((r) => setTimeout(r, 150)); } } catch (e) { console.log('NOT READY'); await p.screenshot({ path: out }); await b.close(); process.exit(1); }
const shots = js.split('@@'); let i = 0;
for (const s of shots) {
  const r = await p.evaluate(async (s, F) => { const g = window.game; g.manual = true; await new Promise((r) => setTimeout(r, 60)); const v = await (new Function('g', 'THREE', `return (async()=>{${s}})()`))(g, window.THREE); for (let i = 0; i < F; i++) { g.frame(1 / 60); if (i % 5 === 4) await new Promise((r) => requestAnimationFrame(r)); } return v; }, s, +F).catch((e) => 'EVAL ERR ' + e.message);
  if (r !== undefined) console.log('=>', typeof r === 'string' ? r : JSON.stringify(r));
  const f = shots.length > 1 ? out.replace('.png', `-${i++}.png`) : out;
  const data = await p.evaluate(() => { const g = window.game; g.frame(1 / 60); return g.canvas.toDataURL('image/png'); });
  if (process.env.UI) await p.screenshot({ path: f }); else { const fs = await import('fs'); fs.writeFileSync(f, Buffer.from(data.split(',')[1], 'base64')); }
}
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 2500))]); b.process()?.kill('SIGKILL'); process.exit(0);
