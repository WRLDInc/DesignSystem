/**
 * wrld.design/tinder/api: the vote store behind the design swipe deck.
 *
 * A separate Worker on purpose. wrld.design itself is an assets-only Worker
 * with no script (see the root wrangler.jsonc), and it stays that way: this
 * Worker is attached by a ROUTE on wrld.design/tinder/api/*, and Cloudflare
 * runs a matching route before the Custom Domain Worker on the same hostname.
 * Every other path on wrld.design is still served straight from assets.
 *
 * Three groups of paths:
 *
 *   /deck /library /taste   public reads. Nothing in them names a person.
 *   /my/...                 one signed-in person: who am I, my deck, my yeses,
 *                           my votes. Behind the Cloudflare Access application
 *                           for voting.
 *   /admin/...              changing the deck itself. Behind a second Access
 *                           application with a shorter list of people.
 *
 * Cloudflare Access does the signing in, before a request reaches this code,
 * and adds a signed token saying who it let through. This Worker never takes
 * anyone's word for who they are: on /my and /admin it checks that token's
 * signature, issuer, audience and expiry itself, and the voter is the email
 * address inside it. Without ACCESS_TEAM_DOMAIN and the audience tag set,
 * those paths refuse every request.
 *
 * Plain JavaScript, no dependencies, one D1 database (binding: DB).
 */

const BASE = '/tinder/api';
const REASONS = ['layout', 'motion', 'color', 'type', 'texture', 'density'];
const MAX_BODY = 256 * 1024;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });

const fail = (status, error, detail) => json(detail ? { error, detail } : { error }, status);

const cleanText = (value, max) => String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

const httpsUrl = (value, max = 600) => {
  const text = String(value ?? '').trim();
  if (!text || text.length > max) return null;
  try {
    const url = new URL(text);
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
};

const slug = (value) =>
  String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 48)
    .replace(/^-+|-+$/g, '');

const parseList = (text) => {
  try {
    const value = JSON.parse(text || '[]');
    return Array.isArray(value) ? value.filter((v) => typeof v === 'string') : [];
  } catch {
    return [];
  }
};

/** First 10 hex characters of a SHA-256: enough to tell one design's link from another's in a generated id. */
async function shortHash(text) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return [...bytes.slice(0, 5)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ---------------------------------------------------------------------------
// Who is asking: the Cloudflare Access token.
//
// Access puts a signed JWT in the Cf-Access-Jwt-Assertion header of every
// request it lets through. It is checked here against the team's published
// keys, so a request that reached this Worker some other way (a path Access
// does not cover, a mistake in its setup) is still refused.
// ---------------------------------------------------------------------------
const fromBase64Url = (text) => {
  const b64 = String(text).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
};
const jsonPart = (text) => JSON.parse(new TextDecoder().decode(fromBase64Url(text)));

// The team's signing keys, kept between requests. They are fetched again once an hour, and at most once a
// minute when a token names a key that is not here (Access rotates keys; a made-up key id must not cost a fetch each time).
const KEYS_FOR = 60 * 60 * 1000;
const KEYS_RETRY = 60 * 1000;
let keyring = { team: '', at: 0, keys: new Map() };

async function signingKey(team, kid) {
  const now = Date.now();
  const age = now - keyring.at;
  if (keyring.team !== team || age > KEYS_FOR || (!keyring.keys.has(kid) && age > KEYS_RETRY)) {
    const keys = new Map();
    try {
      const res = await fetch(`${team}/cdn-cgi/access/certs`);
      const body = res.ok ? await res.json() : {};
      for (const jwk of Array.isArray(body.keys) ? body.keys : []) {
        if (!jwk || jwk.kty !== 'RSA' || typeof jwk.kid !== 'string') continue;
        try {
          keys.set(jwk.kid, await crypto.subtle.importKey('jwk', { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']));
        } catch {
          // A key that cannot be read is left out; tokens signed with it are refused.
        }
      }
    } catch {
      // The keys could not be fetched. Keep what is here if it is for this team, so a blip does not sign everyone out.
    }
    if (keys.size || keyring.team !== team) keyring = { team, at: now, keys };
    else keyring.at = now - KEYS_FOR + KEYS_RETRY;   // try again in a minute
  }
  return keyring.keys.get(kid) || null;
}

const SKEW = 60;   // seconds of clock difference allowed

/**
 * Returns { who } for a request Access let through for the application with this audience tag,
 * or { refused } with the response to send. who is the signed-in email address, lower case.
 * A service token has no email; it is only accepted where allowService is set, as "service:<its name>".
 */
async function signedIn(request, env, audience, { allowService = false } = {}) {
  const team = typeof env.ACCESS_TEAM_DOMAIN === 'string' ? env.ACCESS_TEAM_DOMAIN.trim().replace(/\/+$/, '') : '';
  const aud = typeof audience === 'string' ? audience.trim() : '';
  if (!team || !aud) return { refused: fail(503, 'voting_off', 'Sign-in is not set up yet.') };
  const refused = { refused: fail(401, 'sign_in', 'Sign in to keep going.') };

  const token = request.headers.get('cf-access-jwt-assertion') || '';
  const parts = token.split('.');
  if (parts.length !== 3) return refused;
  let header, claims, signature;
  try {
    header = jsonPart(parts[0]);
    claims = jsonPart(parts[1]);
    signature = fromBase64Url(parts[2]);
  } catch {
    return refused;
  }
  if (!header || header.alg !== 'RS256' || typeof header.kid !== 'string' || !claims || typeof claims !== 'object') return refused;
  const key = await signingKey(team, header.kid);
  if (!key) return refused;
  const good = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, signature, new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  if (!good) return refused;

  const now = Math.floor(Date.now() / 1000);
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (claims.iss !== team || !audiences.includes(aud)) return refused;
  if (typeof claims.exp !== 'number' || claims.exp < now - SKEW) return refused;
  if (typeof claims.nbf === 'number' && claims.nbf > now + SKEW) return refused;

  const email = typeof claims.email === 'string' ? claims.email.trim().toLowerCase().slice(0, 254) : '';
  if (email && /^[^\s@]+@[^\s@]+$/.test(email)) return { who: email };
  const service = typeof claims.common_name === 'string' ? cleanText(claims.common_name, 120) : '';
  if (allowService && service) return { who: `service:${service}` };
  return { refused: fail(403, 'no_identity', 'That sign-in carries no email address.') };
}

/**
 * For a request that changes something. Returns null when it may go ahead, or the response that refuses it.
 * A browser sends Origin on these; one from another site is refused, whatever cookie came with it.
 */
async function refuseWrite(request, env, who) {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return fail(403, 'cross_site');
  if (env.WRITES) {
    const { success } = await env.WRITES.limit({ key: who });
    if (!success) return fail(429, 'slow_down', 'Too many requests. Try again in a minute.');
  }
  return null;
}

async function readBody(request) {
  const type = request.headers.get('content-type') || '';
  if (!type.toLowerCase().startsWith('application/json')) return { error: fail(415, 'json_only') };
  // Refuse on the declared size first, so an oversized body is never read.
  if (Number(request.headers.get('content-length') || 0) > MAX_BODY) return { error: fail(413, 'too_large') };
  const reader = request.body?.getReader();
  const decoder = new TextDecoder();
  const parts = [];
  let bytes = 0;
  if (reader) {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BODY) {
        reader.cancel().catch(() => {});
        return { error: fail(413, 'too_large') };
      }
      parts.push(decoder.decode(value, { stream: true }));
    }
  }
  parts.push(decoder.decode());
  const text = parts.join('');
  try {
    const body = JSON.parse(text);
    if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: fail(400, 'bad_json') };
    return { body };
  } catch {
    return { error: fail(400, 'bad_json') };
  }
}

const cardOut = (row) => ({
  id: row.id,
  source: row.source,
  name: row.name,
  author: row.author,
  url: row.url,
  preview: row.preview,
  category: row.category,
  tags: parseList(row.tags),
  likes: row.likes || '',
});

// ---------------------------------------------------------------------------
// GET /deck: every active card, for looking through. Public.
// GET /my/deck: the cards the signed-in person has not judged yet.
//
// The order is random. With ?seed=<1..1000002> it is a fixed shuffle for that
// seed instead, and ?offset= pages through it. That is how the look-only view
// reaches every card exactly once: with nothing saved, a random draw would
// keep repeating.
// ---------------------------------------------------------------------------
const SHUFFLE_PRIME = 1000003;
const intParam = (url, name, min, max, fallback) =>
  Math.min(Math.max(parseInt(url.searchParams.get(name) || '', 10) || fallback, min), max);

async function deck(url, env, voter = '') {
  const category = slug(url.searchParams.get('category'));
  const limit = intParam(url, 'limit', 1, 60, 24);
  const seed = intParam(url, 'seed', 0, SHUFFLE_PRIME - 1, 0);
  const offset = seed ? intParam(url, 'offset', 0, 1000000, 0) : 0;
  // rowid times a seed, modulo a prime larger than any deck, puts the rows in a different fixed order per seed.
  const order = seed ? `((c.rowid * ?4) % ${SHUFFLE_PRIME}), c.id` : '(?4 * 0), RANDOM()';
  const where = `c.active = 1 AND (?2 = '' OR c.category = ?2)
    AND NOT EXISTS (SELECT 1 FROM votes v WHERE v.card_id = c.id AND v.voter = ?1)`;
  const [cards, remaining, total, categories] = await env.DB.batch([
    env.DB.prepare(`SELECT c.* FROM cards c WHERE ${where} ORDER BY ${order} LIMIT ?3 OFFSET ?5`).bind(voter, category, limit, seed, offset),
    env.DB.prepare(`SELECT COUNT(*) AS n FROM cards c WHERE ${where}`).bind(voter, category),
    env.DB.prepare(`SELECT COUNT(*) AS n FROM cards c WHERE c.active = 1 AND (?1 = '' OR c.category = ?1)`).bind(category),
    env.DB.prepare(`SELECT category, COUNT(*) AS n FROM cards WHERE active = 1 GROUP BY category ORDER BY category`),
  ]);
  return json({
    cards: cards.results.map(cardOut),
    remaining: remaining.results[0].n,
    total: total.results[0].n,
    categories: categories.results,
    reasons: REASONS,
  });
}

// ---------------------------------------------------------------------------
// GET /my: who Access says is signed in. The page asks this on load.
// GET /my/login: the address the "Sign in to vote" button opens. Access shows
// its sign-in page first; whoever gets this far is signed in, so send them back
// to the deck.
// ---------------------------------------------------------------------------
const me = (who) => json({ email: who });
const backToDeck = () => new Response(null, { status: 302, headers: { location: '/tinder/', 'cache-control': 'no-store' } });

// ---------------------------------------------------------------------------
// POST /my/votes: one yes or no from the signed-in person. Voting again on the
// same card replaces it.
// DELETE /my/votes: undo.
// ---------------------------------------------------------------------------
async function vote(request, env, voter) {
  const refused = await refuseWrite(request, env, voter);
  if (refused) return refused;
  const { body, error } = await readBody(request);
  if (error) return error;

  const cardId = cleanText(body.card_id, 200);
  if (!cardId) return fail(400, 'card_needed');

  if (request.method === 'DELETE') {
    const gone = await env.DB.prepare('DELETE FROM votes WHERE card_id = ?1 AND voter = ?2').bind(cardId, voter).run();
    return json({ ok: true, removed: gone.meta.changes });
  }

  if (body.vote !== 'yes' && body.vote !== 'no') return fail(400, 'vote_needed', 'vote must be "yes" or "no".');
  const reasons = Array.isArray(body.reasons) ? [...new Set(body.reasons.filter((r) => REASONS.includes(r)))] : [];
  const card = await env.DB.prepare('SELECT id FROM cards WHERE id = ?1 AND active = 1').bind(cardId).first();
  if (!card) return fail(404, 'no_such_card');

  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO votes (card_id, voter, vote, reasons, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?5)
     ON CONFLICT (card_id, voter) DO UPDATE SET vote = excluded.vote, reasons = excluded.reasons, updated_at = excluded.updated_at`
  )
    .bind(cardId, voter, body.vote === 'yes' ? 1 : -1, JSON.stringify(reasons), now)
    .run();
  return json({ ok: true, card_id: cardId, vote: body.vote, reasons });
}

// ---------------------------------------------------------------------------
// GET /library: everything with at least one yes, most agreed-on first. Public.
// GET /my/library: only the cards the signed-in person said yes to. The
// tallies and the order still count everyone's votes.
// Paged: ?limit= (60 by default, 120 at most) and ?offset=; "more" says whether
// another page exists.
// ---------------------------------------------------------------------------
async function library(url, env, voter = '') {
  const category = slug(url.searchParams.get('category'));
  const limit = intParam(url, 'limit', 1, 120, 60);
  const offset = intParam(url, 'offset', 0, 1000000, 0);
  // One row more than asked for tells us whether another page exists.
  const rows = await env.DB.prepare(
    `SELECT c.*, SUM(CASE WHEN v.vote = 1 THEN 1 ELSE 0 END) AS yes,
            SUM(CASE WHEN v.vote = -1 THEN 1 ELSE 0 END) AS no, MAX(v.updated_at) AS last_vote
       FROM cards c JOIN votes v ON v.card_id = c.id
      WHERE c.active = 1 AND (?1 = '' OR c.category = ?1)
        AND (?2 = '' OR EXISTS (SELECT 1 FROM votes m WHERE m.card_id = c.id AND m.voter = ?2 AND m.vote = 1))
      GROUP BY c.id HAVING yes > 0
      ORDER BY yes DESC, no ASC, last_vote DESC, c.id LIMIT ?3 OFFSET ?4`
  )
    .bind(category, voter, limit + 1, offset)
    .all();
  return json({
    cards: rows.results.slice(0, limit).map((row) => ({ ...cardOut(row), yes: row.yes, no: row.no, last_vote: row.last_vote })),
    more: rows.results.length > limit,
  });
}

// ---------------------------------------------------------------------------
// GET /taste: what the votes add up to. This is the part meant to be read by
// people and by agents: yes-rates by category and tag, the reasons given, and
// the plain lists of what the votes lean toward and away from.
// ---------------------------------------------------------------------------
const rate = (yes, no) => (yes + no ? Math.round((yes / (yes + no)) * 100) / 100 : null);

export function summarize(rows, reasonRows) {
  const byCategory = new Map();
  const byTag = new Map();
  const bump = (map, key, yes, no) => {
    const item = map.get(key) || { yes: 0, no: 0 };
    item.yes += yes;
    item.no += no;
    map.set(key, item);
  };
  for (const row of rows) {
    bump(byCategory, row.category, row.yes, row.no);
    for (const tag of parseList(row.tags)) if (tag !== row.category) bump(byTag, tag, row.yes, row.no);
  }
  const list = (map, name) =>
    [...map.entries()]
      .map(([key, v]) => ({ [name]: key, yes: v.yes, no: v.no, votes: v.yes + v.no, yes_rate: rate(v.yes, v.no) }))
      .sort((a, b) => b.votes - a.votes || a[name].localeCompare(b[name]));

  const reasons = Object.fromEntries(REASONS.map((r) => [r, { yes: 0, no: 0 }]));
  for (const row of reasonRows) {
    for (const reason of parseList(row.reasons)) {
      if (reasons[reason]) reasons[reason][row.vote === 1 ? 'yes' : 'no'] += 1;
    }
  }

  const categories = list(byCategory, 'category');
  const tags = list(byTag, 'tag');
  // A lean needs enough votes to mean something: five or more on that category or tag.
  // The thresholds use the exact share, not the rounded yes_rate: 11 of 17 is under 65%.
  const enough = (item) => item.votes >= 5;
  const share = (item) => item.yes / item.votes;
  const name = (item) => item.category || item.tag;
  return {
    categories,
    tags,
    reasons,
    leans_toward: [...categories, ...tags].filter((i) => enough(i) && share(i) >= 0.65).map(name),
    leans_away: [...categories, ...tags].filter((i) => enough(i) && share(i) <= 0.3).map(name),
  };
}

async function taste(env) {
  const [totals, rows, reasonRows, top] = await env.DB.batch([
    env.DB.prepare(
      `SELECT (SELECT COUNT(*) FROM cards WHERE active = 1) AS cards, (SELECT COUNT(*) FROM votes) AS votes,
              (SELECT COUNT(DISTINCT voter) FROM votes) AS voters, (SELECT MAX(updated_at) FROM votes) AS last_vote`
    ),
    env.DB.prepare(
      `SELECT c.category, c.tags, SUM(CASE WHEN v.vote = 1 THEN 1 ELSE 0 END) AS yes,
              SUM(CASE WHEN v.vote = -1 THEN 1 ELSE 0 END) AS no
         FROM cards c JOIN votes v ON v.card_id = c.id GROUP BY c.id`
    ),
    env.DB.prepare(`SELECT vote, reasons FROM votes WHERE reasons <> '[]'`),
    env.DB.prepare(
      `SELECT c.*, SUM(CASE WHEN v.vote = 1 THEN 1 ELSE 0 END) AS yes, SUM(CASE WHEN v.vote = -1 THEN 1 ELSE 0 END) AS no
         FROM cards c JOIN votes v ON v.card_id = c.id WHERE c.active = 1
        GROUP BY c.id HAVING yes > 0 ORDER BY yes DESC, no ASC LIMIT 12`
    ),
  ]);
  return json({
    generated_at: new Date().toISOString(),
    totals: totals.results[0],
    ...summarize(rows.results, reasonRows.results),
    top: top.results.map((row) => ({ ...cardOut(row), yes: row.yes, no: row.no })),
  });
}

// ---------------------------------------------------------------------------
// POST /admin/cards: how the deck grows. Up to 200 cards a call; a card whose
// id already exists is updated, so a rerun of the same import is safe.
//
// The link is what makes a design itself, and the database enforces it: url
// is unique. A card whose link the deck already holds updates that card and
// keeps its id, whatever id, name or author came with the import, so its votes
// stay with it. That holds for two imports racing each other too, because the
// match is made by the insert itself and not by a lookup before it.
//
// Only a link the deck has never seen gets a new row. Its id is the one sent,
// or else source, author and name plus a short hash of the link, so two
// designs never share a generated id (names in other scripts, or long names
// with the same beginning, would otherwise collide).
//
// An id sent with a new link may already belong to another design. That card
// keeps its link and its votes: the import of the new one is skipped and
// reported, never written over the old one.
// ---------------------------------------------------------------------------
async function addCards(request, env, who) {
  const refused = await refuseWrite(request, env, who);
  if (refused) return refused;
  const { body, error } = await readBody(request);
  if (error) return error;
  if (!Array.isArray(body.cards) || !body.cards.length) return fail(400, 'cards_needed');
  if (body.cards.length > 200) return fail(400, 'too_many', 'Send 200 cards or fewer at a time.');

  const now = new Date().toISOString();
  const statements = [];
  const indexes = [];   // statements[i] is the card at body.cards[indexes[i]]
  const skipped = [];
  for (const [index, raw] of body.cards.entries()) {
    const name = cleanText(raw?.name, 120);
    const url = httpsUrl(raw?.url);
    const preview = httpsUrl(raw?.preview);
    const category = slug(raw?.category);
    if (!name || !url || !preview || !category) {
      skipped.push({ index, reason: 'needs name, https url, https preview and category' });
      continue;
    }
    const source = cleanText(raw.source, 40) || 'manual';
    const author = cleanText(raw.author, 80);
    const id =
      cleanText(raw.id, 200) ||
      `${slug(source) || 'manual'}:${slug(author) || 'unknown'}/${[slug(name), await shortHash(url)].filter(Boolean).join('-')}`;
    const tags = [...new Set([category, ...(Array.isArray(raw.tags) ? raw.tags.map(slug).filter(Boolean) : [])])].slice(0, 12);
    statements.push(
      env.DB.prepare(
        `INSERT INTO cards (id, source, name, author, url, preview, category, tags, likes, active, added_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 1, ?10)
         ON CONFLICT (url) DO UPDATE SET source = excluded.source, name = excluded.name, author = excluded.author,
           preview = excluded.preview, category = excluded.category, tags = excluded.tags,
           likes = excluded.likes, active = 1
         ON CONFLICT (id) DO UPDATE SET source = excluded.source, name = excluded.name, author = excluded.author,
           preview = excluded.preview, category = excluded.category, tags = excluded.tags,
           likes = excluded.likes, active = 1
           WHERE cards.url = excluded.url`
      ).bind(id, source, name, author, url, preview, category, JSON.stringify(tags), cleanText(raw.likes, 12), now)
    );
    indexes.push(index);
  }
  let saved = 0;
  if (statements.length) {
    const results = await env.DB.batch(statements);
    results.forEach((result, i) => {
      // No row written: the id belongs to a card with another link.
      if (result?.meta?.changes === 0) skipped.push({ index: indexes[i], reason: 'that id belongs to another design' });
      else saved += 1;
    });
  }
  skipped.sort((a, b) => a.index - b.index);
  return json({ ok: true, saved, skipped });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith(BASE + '/') && url.pathname !== BASE) return fail(404, 'not_found');
    const path = url.pathname.slice(BASE.length).replace(/\/+$/, '') || '/';
    const method = request.method;
    try {
      if (path === '/deck' && method === 'GET') return await deck(url, env);
      if (path === '/library' && method === 'GET') return await library(url, env);
      if (path === '/taste' && method === 'GET') return await taste(env);

      if (path === '/my' || path.startsWith('/my/')) {
        const { who, refused } = await signedIn(request, env, env.ACCESS_AUD);
        if (refused) return refused;
        if (path === '/my' && method === 'GET') return me(who);
        if (path === '/my/login' && method === 'GET') return backToDeck();
        if (path === '/my/deck' && method === 'GET') return await deck(url, env, who);
        if (path === '/my/library' && method === 'GET') return await library(url, env, who);
        if (path === '/my/votes' && (method === 'POST' || method === 'DELETE')) return await vote(request, env, who);
        if (['/my', '/my/login', '/my/deck', '/my/library', '/my/votes'].includes(path)) return fail(405, 'wrong_method');
        return fail(404, 'not_found');
      }

      if (path.startsWith('/admin/')) {
        const { who, refused } = await signedIn(request, env, env.ACCESS_ADMIN_AUD, { allowService: true });
        if (refused) return refused;
        if (path === '/admin/cards' && method === 'POST') return await addCards(request, env, who);
        if (path === '/admin/cards') return fail(405, 'wrong_method');
        return fail(404, 'not_found');
      }

      if (['/deck', '/library', '/taste'].includes(path)) return fail(405, 'wrong_method');
      return fail(404, 'not_found');
    } catch (err) {
      console.error('tinder api error', path, err && err.stack ? err.stack : err);
      return fail(500, 'server_error');
    }
  },
};
