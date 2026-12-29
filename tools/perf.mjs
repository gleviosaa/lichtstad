// Measures real frame times: node tools/perf.mjs [presets] [places] [seconds] [w h]
// e.g. node tools/perf.mjs low,high plein,klok 6 1600 900
// Run it with nothing else drawing. It refuses to share the graphics chip with the other test tools.
import puppeteer from 'puppeteer-core'; import fs from 'fs'; import os from 'os'; import path from 'path';
const [, , presets = 'low,medium,high,ultra', places = 'plein', secs = '6', W = '1600', H = '900'] = process.argv; const port = process.env.PORT || '5199';
const DIR = path.join(os.tmpdir(), 'lichtstad-gl'); fs.mkdirSync(DIR, { recursive: true }); const mine = []; const alive = (f) => { try { process.kill(+fs.readFileSync(f, 'utf8'), 0); return true; } catch { return false; } };
for (let n = 0; mine.length < 2 && n < 7200; n++) { for (const i of [0, 1]) { const f = path.join(DIR, 'slot' + i); if (mine.includes(f)) continue; try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); mine.push(f); } catch { if (!alive(f)) try { fs.unlinkSync(f); } catch {} } } if (mine.length < 2) await new Promise((r) => setTimeout(r, 250)); }
if (mine.length < 2) { console.log('no free slot, try again later'); process.exit(3); }
process.on('exit', () => mine.forEach((f) => { try { fs.unlinkSync(f); } catch {} }));
const free = process.env.UNCAPPED ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : [];
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--enable-precise-memory-info', `--window-size=${W},${H}`, ...free], defaultViewport: { width: +W, height: +H, deviceScaleFactor: 1 }, protocolTimeout: 120000 });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 300)));
await p.goto(`http://localhost:${port}/?headless=1`, { waitUntil: 'domcontentloaded' }); const t0 = Date.now(); while (!(await p.evaluate('!!(window.game && window.game.ready)'))) { if (Date.now() - t0 > 60000) { console.log('NOT READY'); await b.close(); process.exit(1); } await new Promise((r) => setTimeout(r, 200)); }
console.log(`load ${((Date.now() - t0) / 1000).toFixed(1)} s, load average ${os.loadavg()[0].toFixed(1)}, ${W}x${H}`);
for (const place of places.split(',')) for (const preset of presets.split(',')) {
  const r = await p.evaluate(async (place, preset, secs) => {
    const g = window.game; const Q = await import('/src/render/quality.ts').catch(() => null); const m = await import('/src/game/places.ts').catch(() => null); if (!Q || !m) return { err: 'needs the dev server' };
    Q.usePreset(preset); Q.set('dynamic', false); Q.apply(g); g.fly = false; g.manual = true; const q = m.startOf(g, m.PLACES.find((o) => o.id === place)); g.player.teleport(q.pos.clone(), q.yaw + Math.PI); g.rig.yaw = q.yaw; g.rig.pitch = q.pitch || 0.15; g.rig.snap(); await g.settle(q.pos, 9000); for (let i = 0; i < 20; i++) { g.frame(1 / 60); await new Promise((r) => requestAnimationFrame(r)); }
    const d = [], c = []; let last = 0; const gl = g.r.getContext(); const end = performance.now() + secs * 1000; await new Promise((done) => { const f = (t) => { if (last) d.push(t - last); last = t; const a = performance.now(); g.rig.yaw += 0.006; g.frame(Math.min(0.05, (d[d.length - 1] || 16) / 1000)); gl.flush(); c.push(performance.now() - a); if (a < end) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); });
    const s = [...d].sort((a, b) => a - b), at = (k) => +s[Math.min(s.length - 1, Math.floor(s.length * k))].toFixed(1); const avg = d.reduce((a, b) => a + b, 0) / d.length; const I = g.r.info; return { fps: +(1000 / avg).toFixed(1), ms: +avg.toFixed(1), p50: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1), cpu: +(c.reduce((a, b) => a + b, 0) / c.length).toFixed(1), heapMB: Math.round((performance.memory?.usedJSHeapSize || 0) / 1e6), geometries: I.memory.geometries, textures: I.memory.textures, calls: I.render.calls, tris: I.render.triangles };
  }, place, preset, +secs).catch((e) => ({ err: String(e.message).slice(0, 300) }));
  console.log(place.padEnd(9), preset.padEnd(7), JSON.stringify(r));
}
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 2500))]); b.process()?.kill('SIGKILL'); process.exit(0);
