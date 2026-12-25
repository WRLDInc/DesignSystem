#!/usr/bin/env node
/**
 * Local preview of the swipe deck: serves ./dist and answers /tinder/api/*
 * with the Worker's own fetch handler over a local D1 (Miniflare). Nothing
 * here touches Cloudflare.
 *
 * Run: npm run build && npm run tinder:dev      then open http://localhost:4749/tinder/
 * The local passcode is the TINDER_PASSCODE environment variable, or "local-dev".
 */
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getPlatformProxy } from 'wrangler';
import worker from '../src/index.js';

const HERE = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = resolve(HERE, '..', '..', 'dist');
const PORT = Number(process.env.PORT || 4749);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };

const statements = (file) =>
  readFileSync(join(HERE, file), 'utf8').split('\n').filter((l) => !l.trim().startsWith('--')).join('\n').split(/;\s*\n/).map((s) => s.trim()).filter(Boolean);

const proxy = await getPlatformProxy({ configPath: join(HERE, 'wrangler.jsonc'), persist: false });
const env = { DB: proxy.env.DB, TINDER_PASSCODE: process.env.TINDER_PASSCODE || 'local-dev' };
await env.DB.batch(statements('schema.sql').map((s) => env.DB.prepare(s)));
const seed = statements('seed.sql');
for (let i = 0; i < seed.length; i += 50) await env.DB.batch(seed.slice(i, i + 50).map((s) => env.DB.prepare(s)));

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (url.pathname.startsWith('/tinder/api')) {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
    const out = await worker.fetch(
      new Request(url, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks) }),
      env
    );
    res.writeHead(out.status, Object.fromEntries(out.headers));
    res.end(Buffer.from(await out.arrayBuffer()));
    return;
  }
  let file = normalize(join(DIST, decodeURIComponent(url.pathname)));
  if (!file.startsWith(DIST)) { res.writeHead(403).end(); return; }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file) && existsSync(file + '.html')) file += '.html';
  if (!existsSync(file)) { res.writeHead(404).end('not found'); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
}).listen(PORT, '127.0.0.1', () => console.log(`swipe deck: http://localhost:${PORT}/tinder/  (local passcode: ${env.TINDER_PASSCODE === 'local-dev' ? 'local-dev' : 'from TINDER_PASSCODE'})`));
