// Measures what an iPhone would count against the game: the page's memory with its graphics, in Safari's own engine, while it travels and walks.
// iOS closes a page near 2,000 MB. Chrome and the simulator do not show the graphics part. Mac with Xcode only.
//   npm run build, serve dist, then: node tools/phone/memory.mjs "http://localhost:5290/?touch=1" [stops]      fails above LIMIT (1600) MB
import { spawn, execFileSync } from 'child_process'; import fs from 'fs'; import os from 'os'; import path from 'path'; import readline from 'readline';
const here = path.dirname(new URL(import.meta.url).pathname), src = path.join(here, 'host.swift'), bin = path.join(os.tmpdir(), 'lichtstad-phone-host');
if (!fs.existsSync(bin) || fs.statSync(bin).mtimeMs < fs.statSync(src).mtimeMs) execFileSync('swiftc', ['-O', src, '-o', bin], { stdio: 'inherit' });
const url = process.argv[2] || 'http://localhost:5290/?touch=1', stops = +(process.argv[3] || 12), limit = +(process.env.LIMIT || 1600);
const p = spawn(bin, [url, 428, 746]), q = [], S = { mb: 0, max: 0, gone: false, log: [] }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
readline.createInterface({ input: p.stdout }).on('line', (l) => { let o; try { o = JSON.parse(l); } catch { return; } if ('mb' in o) { Object.assign(S, o); S.log.push(o.mb); } else if (o.gone) S.gone = true; else q.shift()?.(o); });
const js = (s) => new Promise((r) => { q.push((o) => r(o.error ? 'ERR ' + o.error : o.value)); p.stdin.write(s.replace(/\n/g, ' ') + '\n'); });
const end = (why) => { p.kill('SIGKILL'); console.log(why || `ok: highest ${S.max} MB`); process.exit(why ? 1 : 0); };
let up = false; for (let i = 0; i < 180 && !up; i++) { await wait(500); up = (await js('return !!(window.game&&game.ready&&window.ui&&ui.tale)')) === true; } if (!up) end('the game did not start');
console.log('ready', S.mb, 'highest', S.max); await js("document.querySelector('button.big').click();return 1"); await wait(9000); console.log('play', S.mb, 'highest', S.max);
await js("window.K=(c,d)=>dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code:c,key:c,bubbles:true}));window.SP=[...Object.values(game.lm).map(l=>['lm-'+l.name,l.x,l.y+2,l.z]),...game.quest.list.map(z=>[z.id,z.start.x,z.start.y+.5,z.start.z])];return 1");
for (let i = 0; i < stops && !S.gone; i++) {
  S.log.length = 0; const n = await js(`const q=SP[${i * 5}%SP.length];ui.busy=false;const V=game.hpos.clone().set(q[1],q[2],q[3]);await ui.go(V,0,q[0]);K('KeyW',1);return q[0]`);
  await wait(11000); await js("K('KeyW',0);return 1"); console.log(String(i + 1).padStart(2), String(n).padEnd(24), Math.min(...S.log), 'to', Math.max(...S.log), 'MB');
}
end(S.gone ? 'Safari closed the page' : S.max > limit ? `highest ${S.max} MB, more than ${limit}` : '');
