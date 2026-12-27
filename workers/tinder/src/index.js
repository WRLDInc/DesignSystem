/**
 * wrld.design/tinder/api: the vote store behind the design swipe deck.
 *
 * A separate Worker on purpose. wrld.design itself is an assets-only Worker
 * with no script (see the root wrangler.jsonc), and it stays that way: this
 * Worker is attached by a ROUTE on wrld.design/tinder/api/*, and Cloudflare
 * runs a matching route before the Custom Domain Worker on the same hostname.
 * Every other path on wrld.design is still served straight from assets.
 *
 * Reads are public. Anything that writes needs the shared passcode, sent in
 * the x-tinder-passcode header and compared against the TINDER_PASSCODE
 * secret. With no secret set, every write is refused.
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

/** A voter is a self-chosen label, not an identity: lower case, short, letters and digits in any script. */
export const cleanVoter = (value) =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N} _-]/gu, '')
    .replace(/\s+/g, ' ')
    .slice(0, 32)
    .trim();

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

/** Compare two strings without leaking where they differ: hash both, then XOR every byte. */
async function sameSecret(given, expected) {
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(given)),
    crypto.subtle.digest('SHA-256', enc.encode(expected)),
  ]);
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

/** Returns null when the request may write, or the response that refuses it. */
async function refuseWrite(request, env) {
  if (env.WRITES) {
    const key = request.headers.get('cf-connecting-ip') || 'unknown';
    const { success } = await env.WRITES.limit({ key });
    if (!success) return fail(429, 'slow_down', 'Too many requests. Try again in a minute.');
  }
  const expected = typeof env.TINDER_PASSCODE === 'string' ? env.TINDER_PASSCODE : '';
  if (!expected) return fail(503, 'voting_off', 'Voting is not set up yet.');
  const given = request.headers.get('x-tinder-passcode') || '';
  if (!given || !(await sameSecret(given, expected))) return fail(401, 'bad_passcode', 'That passcode is not right.');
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
// GET /deck: cards this voter has not judged yet, in random order.
//
// With ?seed=<1..1000002> the order is a fixed shuffle for that seed instead,
// and ?offset= pages through it. That is how the look-only view reaches every
// card exactly once: with nothing saved, a random draw would keep repeating.
// ---------------------------------------------------------------------------
const SHUFFLE_PRIME = 1000003;
const intParam = (url, name, min, max, fallback) =>
  Math.min(Math.max(parseInt(url.searchParams.get(name) || '', 10) || fallback, min), max);

async function deck(url, env) {
  const voter = cleanVoter(url.searchParams.get('voter'));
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
// POST /session: lets the page confirm a passcode before the first swipe.
// ---------------------------------------------------------------------------
async function session(request, env) {
  const refused = await refuseWrite(request, env);
  return refused || json({ ok: true });
}

// ---------------------------------------------------------------------------
// POST /votes: one yes or no. Voting again on the same card replaces it.
// DELETE /votes: undo.
// ---------------------------------------------------------------------------
async function vote(request, env) {
  const refused = await refuseWrite(request, env);
  if (refused) return refused;
  const { body, error } = await readBody(request);
  if (error) return error;

  const voter = cleanVoter(body.voter);
  const cardId = cleanText(body.card_id, 200);
  if (!voter) return fail(400, 'voter_needed', 'Say who is swiping first.');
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
// GET /library: everything with at least one yes, most agreed-on first.
// ?voter= narrows the list to cards that voter said yes to. The tallies and
// the order still count everyone's votes. Paged: ?limit= (60 by default, 120
// at most) and ?offset=; "more" says whether another page exists.
// ---------------------------------------------------------------------------
async function library(url, env) {
  const category = slug(url.searchParams.get('category'));
  const voter = cleanVoter(url.searchParams.get('voter'));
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
// POST /cards: how the deck grows. Up to 200 cards a call; a card whose id
// already exists is updated, so a rerun of the same import is safe.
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
async function addCards(request, env) {
  const refused = await refuseWrite(request, env);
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
      if (path === '/session' && method === 'POST') return await session(request, env);
      if (path === '/votes' && (method === 'POST' || method === 'DELETE')) return await vote(request, env);
      if (path === '/cards' && method === 'POST') return await addCards(request, env);
      if (['/deck', '/library', '/taste', '/session', '/votes', '/cards'].includes(path)) return fail(405, 'wrong_method');
      return fail(404, 'not_found');
    } catch (err) {
      console.error('tinder api error', path, err && err.stack ? err.stack : err);
      return fail(500, 'server_error');
    }
  },
};
