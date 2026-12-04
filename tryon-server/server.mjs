// Serves the app and the AI try-on endpoint.
//
// The browser cannot hold the try-on provider's API key, so it sends the person photo
// and the product photo URL here, and this server calls the provider.
//
// Run:   TRYON_PROVIDER=fashn FASHN_API_KEY=... node tryon-server/server.mjs
// Test:  TRYON_PROVIDER=mock node tryon-server/server.mjs      (no key, returns the photo unchanged)
//
// Privacy: photos pass through memory only. Nothing is written to disk or logged.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { providers } from './providers.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = +(process.env.PORT || 8787);
const providerName = process.env.TRYON_PROVIDER || (process.env.FASHN_API_KEY ? 'fashn' : '');
const provider = providers[providerName] || null;
const MAX_BODY = 8 * 1024 * 1024, PER_HOUR = +(process.env.TRYON_PER_HOUR || 30);

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const PUBLIC = /^\/(index\.html|[\w-]+\.(js|css)|data\/[\w.-]+\.(js|json)|docs\/[\w.-]+\.(png|jpg))$/;

const jobs = new Map();   // our job id -> { run, created }   (kept 15 minutes)
const hits = new Map();   // ip -> timestamps of started try-ons
setInterval(() => { const old = Date.now() - 15 * 60e3; for (const [k, j] of jobs) if (j.created < old) jobs.delete(k); }, 60e3).unref();

const send = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); };
function readJson(req) {
  return new Promise((ok, fail) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > MAX_BODY) { fail(Object.assign(new Error('The photo is too large.'), { code: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { ok(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { fail(Object.assign(new Error('Bad request.'), { code: 400 })); } });
    req.on('error', fail);
  });
}
function allowed(ip) {
  const now = Date.now(), list = (hits.get(ip) || []).filter((t) => t > now - 3600e3);
  if (list.length >= PER_HOUR) return false;
  list.push(now); hits.set(ip, list);
  return true;
}

const CATEGORIES = new Set(['tops', 'bottoms', 'one-pieces']);
const isPhoto = (s) => typeof s === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s);
const isHttps = (s) => { try { return new URL(s).protocol === 'https:'; } catch { return false; } };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname === '/api/tryon/config') return send(res, 200, { enabled: !!provider, provider: provider ? provider.label : null, test: providerName === 'mock' });

    if (url.pathname === '/api/tryon' && req.method === 'POST') {
      if (!provider) return send(res, 503, { error: 'AI try-on is not set up on this server.' });
      if (!allowed(req.socket.remoteAddress)) return send(res, 429, { error: 'Too many try-ons this hour. Please try again later.' });
      const b = await readJson(req);
      // The garment is a product photo URL from the catalogue, or (when chaining pieces) not needed.
      if (!isPhoto(b.person) && !isHttps(b.person)) return send(res, 400, { error: 'Missing or invalid person photo.' });
      if (!isHttps(b.garment) && !(providerName === 'mock' && typeof b.garment === 'string')) return send(res, 400, { error: 'This product has no photo that can be used.' });
      if (!CATEGORIES.has(b.category)) return send(res, 400, { error: 'This kind of item cannot be tried on yet.' });
      const run = await provider.start({ person: b.person, garment: b.garment, category: b.category });
      const id = crypto.randomUUID();
      jobs.set(id, { run, created: Date.now() });
      return send(res, 202, { id });
    }

    const m = url.pathname.match(/^\/api\/tryon\/([0-9a-f-]{36})$/);
    if (m && req.method === 'GET') {
      const job = jobs.get(m[1]);
      if (!job) return send(res, 404, { error: 'This try-on has expired. Please start it again.' });
      const st = await provider.status(job.run);   // { status: 'working' | 'done' | 'failed', image?, error? }
      if (st.status !== 'working') jobs.delete(m[1]);
      return send(res, 200, st);
    }

    // Static app files.
    const p = url.pathname === '/' ? '/index.html' : url.pathname;
    if (req.method === 'GET' && PUBLIC.test(p)) {
      const file = path.join(root, p);
      if (fs.existsSync(file)) { res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }); return fs.createReadStream(file).pipe(res); }
    }
    send(res, 404, { error: 'Not found.' });
  } catch (e) {
    console.error('try-on error:', e.code || '', e.message); // message only: never the photos
    send(res, e.code >= 400 && e.code < 500 ? e.code : 502, { error: e.public || (e.code === 413 || e.code === 400 ? e.message : 'The try-on service had a problem. Please try again.') });
  }
});
server.listen(PORT, () => console.log(`Dress Up Studio on http://localhost:${PORT}  (AI try-on: ${provider ? provider.label : 'off, set TRYON_PROVIDER'})`));
