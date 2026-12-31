// A game played from this computer sends its bug reports to the same place as the public one.
// LICHTSTAD_REPORTS names another server, for tests.
const SEND = '/lichtstad-report', MOST = 450_000;
export function passOn() {
  const to = (process.env.LICHTSTAD_REPORTS || 'https://lichtstad.gleviosaa.workers.dev') + SEND;
  return async (req, res, next) => {
    if (req.url !== SEND) return next();
    const end = (n) => { res.writeHead(n, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify({ ok: n === 200 })); };
    const host = req.headers.host, from = req.headers.origin;
    if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json')) return end(405);
    if (from && !['http://' + host, 'https://' + host].includes(from)) return end(403);
    try {
      const parts = []; let n = 0;
      for await (const c of req) { n += c.length; if (n > MOST) return end(413); parts.push(c); }
      end((await fetch(to, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: Buffer.concat(parts), signal: AbortSignal.timeout(20000) })).status);
    } catch { end(502); }
  };
}
