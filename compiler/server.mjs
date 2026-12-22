// Server kompilasi Rangkai: POST /compile {board, source} → {ok, format, data(base64), hash} | {ok:false, errors}.
// Tanpa dependensi; dijalankan di Hugging Face Spaces (Docker, port 7860).
import { createHash } from 'node:crypto';
import { createServer as createHttpServer } from 'node:http';
import { pathToFileURL } from 'node:url';

export const MAX_BODY_BYTES = 80 * 1024;
const CACHE_SIZE = 200;
const WINDOW_MS = 60_000;

function send(res, status, body, extra = {}) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', ...extra });
  res.end(JSON.stringify(body));
}

function clientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  return (typeof fwd === 'string' && fwd.split(',')[0].trim()) || req.socket.remoteAddress || 'unknown';
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    // Sisa body tetap dibaca (tanpa disimpan) agar balasan 413 sampai ke klien.
    req.on('data', (c) => {
      size += c.length;
      if (size <= MAX_BODY_BYTES) chunks.push(c);
    });
    req.on('end', () =>
      size > MAX_BODY_BYTES ? reject(Object.assign(new Error('too large'), { status: 413 })) : resolve(Buffer.concat(chunks).toString('utf8')),
    );
    req.on('error', reject);
  });
}

/**
 * @param {{compile:(board:string, source:string)=>Promise<any>, ratePerMinute?:number, allowOrigin?:string, now?:()=>number}} opts
 * @returns {import('node:http').Server & { rateLimitedIps: () => number }}
 */
export function createServer({ compile, ratePerMinute = 10, allowOrigin = '*', now: clock = Date.now }) {
  const cache = new Map();
  const hits = new Map();
  const cors = {
    'access-control-allow-origin': allowOrigin,
    'access-control-allow-methods': 'POST, GET, OPTIONS',
    'access-control-allow-headers': 'content-type',
    'cross-origin-resource-policy': 'cross-origin',
  };

  let lastSweep = clock();
  /** Buang IP yang tidak punya kompilasi di jendela terakhir, paling sering sekali per jendela. */
  const sweep = (now) => {
    if (now - lastSweep < WINDOW_MS) return;
    lastSweep = now;
    for (const [ip, times] of hits) if (times.every((t) => now - t >= WINDOW_MS)) hits.delete(ip);
  };

  const limited = (ip) => {
    const now = clock();
    sweep(now);
    const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
    if (recent.length >= ratePerMinute) {
      hits.set(ip, recent);
      return true;
    }
    hits.set(ip, [...recent, now]);
    return false;
  };

  const server = createHttpServer(async (req, res) => {
    try {
      if (req.method === 'OPTIONS') return send(res, 204, {}, cors);
      if (req.method === 'GET' && req.url === '/health') return send(res, 200, { ok: true }, cors);
      if (req.method !== 'POST' || req.url !== '/compile') return send(res, 404, { ok: false, errors: [{ line: 0, message: 'Tidak ditemukan.', hint: '' }] }, cors);

      let parsed;
      try {
        parsed = JSON.parse(await readBody(req));
      } catch (e) {
        if (e.status === 413) return send(res, 413, { ok: false, errors: [{ line: 0, message: 'Kode terlalu panjang.', hint: '' }] }, cors);
        return send(res, 400, { ok: false, errors: [{ line: 0, message: 'Permintaan tidak valid.', hint: '' }] }, cors);
      }
      const { board, source } = parsed ?? {};
      if (typeof board !== 'string' || typeof source !== 'string') {
        return send(res, 400, { ok: false, errors: [{ line: 0, message: 'board dan source wajib berupa teks.', hint: '' }] }, cors);
      }

      const key = `${board}\u0000${source}`;
      let result = cache.get(key);
      if (!result) {
        if (limited(clientIp(req))) {
          return send(res, 429, { ok: false, errors: [{ line: 0, message: 'Terlalu banyak kompilasi. Tunggu sebentar lalu coba lagi.', hint: '' }] }, { ...cors, 'retry-after': '60' });
        }
        const r = await compile(board, source);
        result = r.ok ? { ok: true, format: r.format, data: Buffer.from(r.data).toString('base64'), hash: r.hash ?? createHash('sha256').update(key).digest('hex') } : r;
        cache.set(key, result);
        if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value);
      }
      return send(res, result.ok ? 200 : 400, result, cors);
    } catch {
      return send(res, 500, { ok: false, errors: [{ line: 0, message: 'Server kompilasi mengalami kesalahan.', hint: '' }] }, cors);
    }
  });
  return Object.assign(server, { rateLimitedIps: () => hits.size });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { compile } = await import('./compile.mjs');
  const port = Number(process.env.PORT ?? 7860);
  createServer({ compile, allowOrigin: process.env.ALLOW_ORIGIN ?? '*' }).listen(port, '0.0.0.0', () => {
    process.stdout.write(`Rangkai compiler mendengarkan di :${port}\n`);
  });
}
