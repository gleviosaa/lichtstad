// Bug reports from players. Anybody can send one, only the holder of the key can read or judge them.
// Everything lives in one KV namespace:
//   r:<id>   the report as JSON     s:<id>   its picture     n:<day>   how many came in that day
//   admin    SHA-256 of the key that opens the review page (only the hash is kept)
// What a player writes is never trusted: it is stored as text, shown as text, and decides nothing.
import { PAGE } from './reports-page.mjs';

export const SEND = '/lichtstad-report', REVIEW = '/reports';
const BODY = 450_000, SHOT = 320_000, TEXT = 2000, INFO = 6000, A_DAY = 200, KEEP = 180 * 86400;
const STATES = ['new', 'fix', 'no', 'done'];
const reply = (status, data = {}) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');

/** the body as JSON, never more than `most` bytes of it; null when it is too long, no JSON or no object */
async function read(request, most) {
  if (!request.body || Number(request.headers.get('Content-Length')) > most) return null;
  const parts = []; let n = 0;
  for await (const c of request.body) { n += c.byteLength; if (n > most) return null; parts.push(c); }
  try { const o = JSON.parse(await new Blob(parts).text()); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch { return null; }
}
/** a JPEG in base64, or nothing */
function picture(s) {
  if (typeof s !== 'string' || !s || s.length > SHOT * 1.4) return null;
  try { const b = Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff && b.length <= SHOT ? b : null; } catch { return null; }
}

async function send(request, env) {
  const ip = request.headers.get('CF-Connecting-IP') ?? '';
  if (env.REPORT_LIMIT && !(await env.REPORT_LIMIT.limit({ key: ip })).success) return reply(429);
  const o = await read(request, BODY), text = typeof o?.text === 'string' ? o.text.trim().slice(0, TEXT) : '';
  if (text.length < 3) return reply(400);
  // a flood stops here, so that the game's daily allowance of writes is never used up
  const now = Date.now(), day = 'n:' + new Date(now).toISOString().slice(0, 10), n = Number(await env.REPORTS.get(day)) || 0;
  if (n >= A_DAY) return reply(429);
  let info = {}; if (o.info && typeof o.info === 'object' && JSON.stringify(o.info).length <= INFO) info = o.info;
  // newest first in a list that is sorted by name
  const id = String(9e12 - now) + '-' + crypto.randomUUID().slice(0, 8), shot = picture(o.shot), old = { expirationTtl: KEEP };
  if (shot) await env.REPORTS.put('s:' + id, shot, old);
  await env.REPORTS.put('r:' + id, JSON.stringify({ id, at: now, text, info, shot: !!shot, state: 'new', note: '' }), old);
  try { await env.REPORTS.put(day, String(n + 1), { expirationTtl: 3 * 86400 }); } catch { /* two in the same second */ }
  return reply(200, { ok: true });
}

async function allowed(request, env) {
  const key = request.headers.get('Authorization')?.match(/^Bearer ([\w-]{20,100})$/)?.[1], want = await env.REPORTS.get('admin');
  return !!key && !!want && (await sha(key)) === want;
}
const ID = /^\d{13}-[0-9a-f]{8}$/;

async function review(request, env, url) {
  const path = url.pathname.slice(REVIEW.length);
  if (request.method === 'GET' && (path === '' || path === '/')) {
    const nonce = crypto.randomUUID();
    return new Response(PAGE.replaceAll('%NONCE%', nonce), { headers: {
      'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; img-src blob:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` } });
  }
  if (!(await allowed(request, env))) return reply(401);
  if (request.method === 'GET' && path === '/list') {
    const { keys, list_complete, cursor } = await env.REPORTS.list({ prefix: 'r:', limit: 100, cursor: url.searchParams.get('after') || undefined });
    const all = await Promise.all(keys.map((k) => env.REPORTS.get(k.name, 'json')));
    return reply(200, { list: all.filter(Boolean), after: list_complete ? null : cursor });
  }
  if (request.method === 'GET' && path.startsWith('/shot/')) {
    const id = path.slice(6), b = ID.test(id) ? await env.REPORTS.get('s:' + id, 'arrayBuffer') : null;
    return b ? new Response(b, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' } }) : reply(404);
  }
  if (request.method === 'POST' && path === '/mark') {
    const o = await read(request, 5000); if (!o || !ID.test(o.id) || !STATES.includes(o.state)) return reply(400);
    const r = await env.REPORTS.get('r:' + o.id, 'json'); if (!r) return reply(404);
    r.state = o.state; r.note = String(o.note ?? '').slice(0, 1000); r.judged = Date.now();
    await env.REPORTS.put('r:' + o.id, JSON.stringify(r), { expirationTtl: KEEP });
    return reply(200, r);
  }
  return reply(404);
}

/** answers what belongs to reports, or gives null */
export async function reports(request, env) {
  const url = new URL(request.url), mine = url.pathname === REVIEW || url.pathname.startsWith(REVIEW + '/');
  if (url.pathname !== SEND && !mine) return null;
  if (!env.REPORTS) return reply(503);
  const origin = request.headers.get('Origin'); if (origin && origin !== url.origin) return reply(403);
  if (mine) return review(request, env, url);
  if (request.method !== 'POST' || !request.headers.get('Content-Type')?.startsWith('application/json')) return reply(405);
  return send(request, env);
}
