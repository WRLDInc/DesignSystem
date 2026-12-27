#!/usr/bin/env node
/**
 * Local preview of the swipe deck: serves ./dist and answers /tinder/api/*
 * with the Worker's own fetch handler over a local D1 (Miniflare). Nothing
 * here touches Cloudflare.
 *
 * Run: npm run build && npm run tinder:dev      then open http://localhost:4749/tinder/
 *
 * On wrld.design, Cloudflare Access sits in front of /tinder/api/my and
 * /tinder/api/admin. This script stands in for it, so the same Worker code runs
 * unchanged: it redirects a request with no session to a sign-in page of its
 * own, where any email address is accepted, and after that adds a token signed
 * with a key made at start-up. The Worker checks that token exactly as it
 * checks a real one. The key, the sign-in page and the cookie exist only in
 * this process.
 */
import { createServer } from 'node:http';
import { generateKeyPairSync, createSign, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getPlatformProxy } from 'wrangler';
import worker from '../src/index.js';

const HERE = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = resolve(HERE, '..', '..', 'dist');
const PORT = Number(process.env.PORT || 4749);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };

const statements = (file) =>
  readFileSync(join(HERE, file), 'utf8').split('\n').filter((l) => !l.trim().startsWith('--')).join('\n').split(/;\s*\n/).map((s) => s.trim()).filter(Boolean);

// ---- the stand-in for Cloudflare Access ------------------------------------
const TEAM = `http://127.0.0.1:${PORT}/_access`;
const AUD = { my: 'local-voting-audience', admin: 'local-admin-audience' };
const COOKIE = 'local_access_email';
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const KID = randomUUID();
const JWKS = JSON.stringify({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: KID, alg: 'RS256', use: 'sig' }] });
const b64 = (value) => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url');
function token(email, audience) {
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64({ alg: 'RS256', kid: KID, typ: 'JWT' })}.${b64({ iss: TEAM, aud: [audience], email, sub: email, iat: now, nbf: now, exp: now + 3600, type: 'app' })}`;
  return `${body}.${createSign('RSA-SHA256').update(body).sign(privateKey).toString('base64url')}`;
}
const cookieOf = (req) => {
  const found = (req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).find(([name]) => name === COOKIE);
  const email = found ? decodeURIComponent(found.slice(1).join('=')) : '';
  return /^[^\s@]+@[^\s@]+$/.test(email) ? email.toLowerCase() : '';
};
// Only ever send people back to a path on this server.
const safePath = (value) => (typeof value === 'string' && /^\/(?!\/)/.test(value) ? value : '/tinder/');
const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const proxy = await getPlatformProxy({ configPath: join(HERE, 'wrangler.jsonc'), persist: false });
const env = { DB: proxy.env.DB, ACCESS_TEAM_DOMAIN: TEAM, ACCESS_AUD: AUD.my, ACCESS_ADMIN_AUD: AUD.admin };
await env.DB.batch(statements('schema.sql').map((s) => env.DB.prepare(s)));
const seed = statements('seed.sql');
for (let i = 0; i < seed.length; i += 50) await env.DB.batch(seed.slice(i, i + 50).map((s) => env.DB.prepare(s)));

// One request. Anything it throws is answered below, so a bad request cannot leave the browser waiting.
async function handle(req, res) {
  // Built on the host the browser used (localhost or 127.0.0.1), so the Worker's same-origin check sees what the browser sees.
  const url = new URL(req.url, `http://${/^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.host || '') ? req.headers.host : `localhost:${PORT}`}`);

  if (url.pathname === '/_access/cdn-cgi/access/certs') {
    res.writeHead(200, { 'content-type': 'application/json' }).end(JWKS);
    return;
  }
  if (url.pathname === '/_access/login') {
    const to = safePath(url.searchParams.get('to'));
    const email = (url.searchParams.get('email') || '').trim();
    if (/^[^\s@]+@[^\s@]+$/.test(email)) {
      res.writeHead(302, { location: to, 'set-cookie': `${COOKIE}=${encodeURIComponent(email)}; Path=/; HttpOnly; SameSite=Lax` }).end();
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Local sign-in</title>
<body style="font:16px/1.5 system-ui;max-width:26rem;margin:4rem auto;padding:0 1rem">
<h1 style="font-size:1.25rem">Local sign-in</h1>
<p>This stands in for the WRLD sign-in page that Cloudflare Access shows on wrld.design. Any email address works here.</p>
<form method="get" action="/_access/login"><input type="hidden" name="to" value="${escapeHtml(to)}">
<label>Email <input name="email" type="email" required autofocus style="font:inherit;padding:.5rem;width:100%;box-sizing:border-box"></label>
<p><button style="font:inherit;padding:.5rem 1rem">Sign in</button></p></form>`);
    return;
  }
  if (url.pathname === '/cdn-cgi/access/logout') {
    res.writeHead(302, { location: '/tinder/', 'set-cookie': `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0` }).end();
    return;
  }

  if (url.pathname.startsWith('/tinder/api')) {
    const headers = Object.fromEntries(Object.entries(req.headers).filter(([, v]) => typeof v === 'string'));
    delete headers['cf-access-jwt-assertion'];   // only Access may set it; here, only the lines below
    const guarded = /^\/tinder\/api\/(my|admin)(\/|$)/.exec(url.pathname);
    if (guarded) {
      const email = cookieOf(req);
      if (!email) {
        res.writeHead(302, { location: `/_access/login?to=${encodeURIComponent(url.pathname + url.search)}` }).end();
        return;
      }
      headers['cf-access-jwt-assertion'] = token(email, AUD[guarded[1]]);
    }
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const out = await worker.fetch(
      new Request(url, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks), redirect: 'manual' }),
      env
    );
    res.writeHead(out.status, Object.fromEntries(out.headers));
    res.end(Buffer.from(await out.arrayBuffer()));
    return;
  }

  let path;
  try { path = decodeURIComponent(url.pathname); } catch { res.writeHead(400).end('bad path'); return; }
  let file = normalize(join(DIST, path));
  // Inside dist/ only. A bare prefix test would also let through a sibling folder such as dist-old/.
  if (file !== DIST && !file.startsWith(DIST + sep)) { res.writeHead(403).end(); return; }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file) && existsSync(file + '.html')) file += '.html';
  if (!existsSync(file)) { res.writeHead(404).end('not found'); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
}

createServer((req, res) => {
  handle(req, res).catch((error) => {
    console.error(error);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  });
}).listen(PORT, '127.0.0.1', () => console.log(`swipe deck: http://localhost:${PORT}/tinder/  (local sign-in stands in for Cloudflare Access: any email address works)`));

const stop = async () => { await proxy.dispose(); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
