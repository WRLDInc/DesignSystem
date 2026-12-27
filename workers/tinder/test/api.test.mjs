/**
 * Runs the Worker's fetch handler against a real local D1 (Miniflare, in
 * memory), so the SQL is exercised and nothing is mocked.
 *
 * Run: npm run tinder:test
 */
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { getPlatformProxy } from 'wrangler';
import worker, { cleanVoter, summarize } from '../src/index.js';

const HERE = join(dirname(fileURLToPath(import.meta.url)), '..');
const PASS = 'test-only-passcode';
let proxy;
let env;

const statements = (file) =>
  readFileSync(join(HERE, file), 'utf8')
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n')
    .split(/;\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean);

const call = (method, path, { body, pass, headers } = {}) =>
  worker.fetch(
    new Request(`https://wrld.design/tinder/api${path}`, {
      method,
      headers: {
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...(pass ? { 'x-tinder-passcode': pass } : {}),
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    }),
    env
  );
const read = async (res) => ({ status: res.status, data: await res.json() });

before(async () => {
  proxy = await getPlatformProxy({ configPath: join(HERE, 'wrangler.jsonc'), persist: false });
  // The rate limiter is left out here: it is per Cloudflare location and has its own tests upstream.
  env = { DB: proxy.env.DB, TINDER_PASSCODE: PASS };
  await env.DB.batch(statements('schema.sql').map((s) => env.DB.prepare(s)));
  const seed = statements('seed.sql');
  for (let i = 0; i < seed.length; i += 50) await env.DB.batch(seed.slice(i, i + 50).map((s) => env.DB.prepare(s)));
});
after(async () => {
  await proxy?.dispose();
});

test('the seed loads and the deck serves unjudged cards', async () => {
  const { status, data } = await read(await call('GET', '/deck?voter=ridge&limit=10'));
  assert.equal(status, 200);
  assert.equal(data.cards.length, 10);
  assert.ok(data.total >= 240, `expected the full seed, got ${data.total}`);
  assert.equal(data.remaining, data.total);
  const card = data.cards[0];
  assert.match(card.url, /^https:\/\/21st\.dev\/@/);
  assert.match(card.preview, /^https:\/\/cdn\.21st\.dev\//);
  assert.equal(card.tags[0], card.category);
  assert.ok(data.categories.some((c) => c.category === 'hero'));
});

test('a category filter only returns that category', async () => {
  const { data } = await read(await call('GET', '/deck?voter=ridge&category=shader&limit=60'));
  assert.ok(data.cards.length > 0);
  assert.ok(data.cards.every((c) => c.category === 'shader'));
});

test('writes are refused without the passcode, and with the wrong one', async () => {
  const body = { card_id: '21st:shadcnspace/hero-01', voter: 'ridge', vote: 'yes' };
  assert.equal((await call('POST', '/votes', { body })).status, 401);
  assert.equal((await call('POST', '/votes', { body, pass: 'nope' })).status, 401);
  assert.equal((await call('POST', '/cards', { body: { cards: [] }, pass: 'nope' })).status, 401);
  assert.equal((await call('POST', '/session', { pass: PASS })).status, 200);
});

test('with no secret configured every write is refused', async () => {
  const res = await worker.fetch(
    new Request('https://wrld.design/tinder/api/session', { method: 'POST', headers: { 'x-tinder-passcode': '' } }),
    { DB: env.DB }
  );
  assert.equal(res.status, 503);
});

test('a vote is stored, leaves the deck, can be changed and can be undone', async () => {
  const id = '21st:shadcnspace/hero-01';
  const yes = await read(await call('POST', '/votes', { pass: PASS, body: { card_id: id, voter: ' Ridge ', vote: 'yes', reasons: ['layout', 'bogus', 'layout'] } }));
  assert.equal(yes.status, 200);
  assert.deepEqual(yes.data.reasons, ['layout']);

  const deck = await read(await call('GET', '/deck?voter=ridge&limit=60&category=hero'));
  assert.ok(!deck.data.cards.some((c) => c.id === id), 'a judged card must not come back');
  assert.equal(deck.data.remaining, deck.data.total - 1);

  // Another voter still sees it.
  const other = await read(await call('GET', '/deck?voter=curtis&limit=60&category=hero'));
  assert.ok(other.data.cards.some((c) => c.id === id));

  const lib = await read(await call('GET', '/library'));
  assert.equal(lib.data.cards.find((c) => c.id === id).yes, 1);

  await call('POST', '/votes', { pass: PASS, body: { card_id: id, voter: 'ridge', vote: 'no' } });
  const lib2 = await read(await call('GET', '/library'));
  assert.ok(!lib2.data.cards.some((c) => c.id === id), 'changing to no takes it out of the library');

  const undo = await read(await call('DELETE', '/votes', { pass: PASS, body: { card_id: id, voter: 'ridge' } }));
  assert.equal(undo.data.removed, 1);
  const back = await read(await call('GET', '/deck?voter=ridge&limit=60&category=hero'));
  assert.equal(back.data.remaining, back.data.total);
});

test('a seed gives a fixed shuffle that pages through every card exactly once', async () => {
  const total = (await read(await call('GET', '/deck?limit=1'))).data.total;
  const walk = async (seed) => {
    const ids = [];
    for (let offset = 0; offset < total + 60; offset += 60) {
      const page = await read(await call('GET', `/deck?limit=60&seed=${seed}&offset=${offset}`));
      ids.push(...page.data.cards.map((c) => c.id));
      if (!page.data.cards.length) break;
    }
    return ids;
  };
  const a = await walk(7919);
  assert.equal(a.length, total, 'every card is reached');
  assert.equal(new Set(a).size, total, 'no card is repeated');
  assert.deepEqual(await walk(7919), a, 'the same seed gives the same order');
  assert.notDeepEqual(await walk(104729), a, 'another seed gives another order');
});

test('"only my yeses" narrows the library but still counts everyone', async () => {
  const [mine, shared] = ['21st:shadcnspace/hero-01', (await read(await call('GET', '/deck?category=pricing-section&limit=1'))).data.cards[0].id];
  const vote = (card_id, voter, v) => call('POST', '/votes', { pass: PASS, body: { card_id, voter, vote: v } });
  await vote(shared, 'ridge', 'yes');
  await vote(shared, 'curtis', 'no');
  await vote(mine, 'curtis', 'yes');

  const ridge = await read(await call('GET', '/library?voter=ridge'));
  assert.deepEqual(ridge.data.cards.map((c) => c.id), [shared], 'only cards ridge said yes to');
  assert.deepEqual([ridge.data.cards[0].yes, ridge.data.cards[0].no], [1, 1], 'tallies include the other voter');
  // Paged: one card a page, with "more" until the last one.
  const p1 = await read(await call('GET', '/library?limit=1'));
  const p2 = await read(await call('GET', '/library?limit=1&offset=1'));
  assert.deepEqual([p1.data.cards.length, p1.data.more, p2.data.cards.length, p2.data.more], [1, true, 1, false]);
  assert.notEqual(p1.data.cards[0].id, p2.data.cards[0].id);
  const curtis = await read(await call('GET', '/library?voter=curtis'));
  assert.deepEqual(curtis.data.cards.map((c) => c.id), [mine], "a card curtis said no to is not one of curtis's yeses");

  for (const [id, voter] of [[shared, 'ridge'], [shared, 'curtis'], [mine, 'curtis']]) {
    await call('DELETE', '/votes', { pass: PASS, body: { card_id: id, voter } });
  }
});

test('bad votes are rejected with a clear status', async () => {
  const post = (body) => call('POST', '/votes', { pass: PASS, body });
  assert.equal((await post({ card_id: 'x', voter: 'ridge', vote: 'maybe' })).status, 400);
  assert.equal((await post({ card_id: 'x', voter: '', vote: 'yes' })).status, 400);
  const blank = await read(await post({ card_id: '21st:shadcnspace/hero-01', voter: '! !', vote: 'yes' }));
  assert.equal(blank.status, 400);
  assert.equal(blank.data.error, 'voter_needed');
  assert.equal((await post({ card_id: 'no-such-card', voter: 'ridge', vote: 'yes' })).status, 404);
  const notJson = await worker.fetch(
    new Request('https://wrld.design/tinder/api/votes', { method: 'POST', headers: { 'x-tinder-passcode': PASS, 'content-type': 'text/plain' }, body: 'hi' }),
    env
  );
  assert.equal(notJson.status, 415);
  assert.equal((await call('GET', '/votes')).status, 405);
  assert.equal((await call('GET', '/nope')).status, 404);
});

test('JSON body limit counts streamed bytes and stops oversized imports', async () => {
  const max = 256 * 1024;
  const encoder = new TextEncoder();
  const request = (body, headers = {}) => worker.fetch(
    new Request('https://wrld.design/tinder/api/cards', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-tinder-passcode': PASS, ...headers },
      body,
      duplex: 'half',
    }),
    env
  );
  const data = '{"cards":[{}]}';
  const atLimit = data + ' '.repeat(max - data.length);
  assert.equal((await request(atLimit)).status, 200, 'a body at the byte limit is accepted');
  assert.equal((await request(atLimit + ' ')).status, 413, 'one byte above the limit is rejected');

  const unicode = JSON.stringify({ cards: [{}], padding: '李'.repeat(90000) });
  assert.ok(unicode.length < max && encoder.encode(unicode).length > max);
  assert.equal((await request(unicode)).status, 413, 'UTF-8 bytes, not UTF-16 units, determine the limit');
  assert.equal((await request('{}', { 'content-length': String(max + 1) })).status, 413);

  let cancelled = false;
  let chunks = 0;
  const oversized = new ReadableStream({
    pull(controller) {
      chunks++;
      controller.enqueue(new Uint8Array(chunks <= 2 ? max / 2 : 1));
    },
    cancel() { cancelled = true; },
  }, { highWaterMark: 0 });
  const response = await read(await request(oversized, { 'content-length': '1' }));
  assert.equal(response.status, 413);
  assert.equal(response.data.error, 'too_large');
  assert.equal(chunks, 3, 'the reader stops immediately after crossing the limit');
  assert.equal(cancelled, true);

  const card = { name: '你好', url: 'https://example.com/split', preview: 'https://example.com/split.png', category: 'hero' };
  const encoded = encoder.encode(JSON.stringify({ cards: [card] }));
  const split = encoded.indexOf(encoder.encode('你')[0]) + 1;
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(encoded.slice(0, split));
      controller.enqueue(encoded.slice(split));
      controller.close();
    },
  });
  assert.equal((await request(stream)).status, 200);
  assert.equal((await env.DB.prepare('SELECT name FROM cards WHERE url = ?1').bind(card.url).first()).name, card.name);
  await env.DB.prepare('DELETE FROM cards WHERE url = ?1').bind(card.url).run();
  assert.equal((await request('')).status, 400, 'empty JSON still fails validation');
  assert.equal((await request('[]')).status, 400, 'JSON arrays are still rejected');
});

test('the taste summary adds votes up by category, tag and reason', async () => {
  const deck = await read(await call('GET', '/deck?voter=tester&category=shader&limit=60'));
  const cards = deck.data.cards;
  assert.ok(cards.length >= 6);
  for (const [i, c] of cards.slice(0, 6).entries()) {
    await call('POST', '/votes', { pass: PASS, body: { card_id: c.id, voter: 'tester', vote: i < 5 ? 'yes' : 'no', reasons: i < 5 ? ['motion'] : ['density'] } });
  }
  const { status, data } = await read(await call('GET', '/taste'));
  assert.equal(status, 200);
  const shader = data.categories.find((c) => c.category === 'shader');
  assert.deepEqual([shader.yes, shader.no, shader.votes], [5, 1, 6]);
  assert.equal(shader.yes_rate, 0.83);
  assert.ok(data.leans_toward.includes('shader'));
  assert.deepEqual(data.reasons.motion, { yes: 5, no: 0 });
  assert.deepEqual(data.reasons.density, { yes: 0, no: 1 });
  assert.equal(data.totals.votes, 6);
  assert.equal(data.totals.voters, 1);
  assert.equal(data.top.length, 5);
});

test('new cards can be added, validated and re-imported safely', async () => {
  const good = { source: 'manual', name: 'Quiet pricing table', author: 'wrld', url: 'https://example.com/a', preview: 'https://example.com/a.png', category: 'Pricing Section', tags: ['Minimal', 'minimal'] };
  const bad = { name: 'No link', preview: 'http://insecure.example/x.png', url: 'javascript:alert(1)', category: 'hero' };
  const first = await read(await call('POST', '/cards', { pass: PASS, body: { cards: [good, bad] } }));
  assert.equal(first.data.saved, 1);
  assert.equal(first.data.skipped.length, 1);
  const again = await read(await call('POST', '/cards', { pass: PASS, body: { cards: [good] } }));
  assert.equal(again.data.saved, 1);
  const row = await env.DB.prepare("SELECT COUNT(*) AS n, MAX(id) AS id, MAX(tags) AS tags, MAX(category) AS category FROM cards WHERE url = 'https://example.com/a'").first();
  assert.equal(row.n, 1, 'the same link imported twice is one card');
  assert.match(row.id, /^manual:wrld\/quiet-pricing-table-[0-9a-f]{10}$/);
  assert.equal(row.category, 'pricing-section');
  assert.deepEqual(JSON.parse(row.tags), ['pricing-section', 'minimal']);

  // The link is the identity: a re-import with a new name or author updates the same card and keeps its votes.
  await call('POST', '/votes', { pass: PASS, body: { card_id: row.id, voter: 'ridge', vote: 'yes' } });
  await call('POST', '/cards', { pass: PASS, body: { cards: [{ ...good, name: 'Quieter pricing table', author: 'someone-else' }, { ...good, name: 'Sent twice in one call' }] } });
  const renamed = await env.DB.prepare("SELECT id, name FROM cards WHERE url = 'https://example.com/a'").all();
  assert.equal(renamed.results.length, 1, 'still one card for that link');
  assert.equal(renamed.results[0].id, row.id, 'under the id it already had');
  const kept1 = await env.DB.prepare('SELECT COUNT(*) AS n FROM votes WHERE card_id = ?1').bind(row.id).first();
  assert.equal(kept1.n, 1, 'and its vote is still there');
  // A seeded card re-imported without its seed id is matched by its link, not duplicated.
  const seeded = await env.DB.prepare("SELECT id, url, preview, category FROM cards WHERE source = '21st.dev' LIMIT 1").first();
  const before = (await env.DB.prepare('SELECT COUNT(*) AS n FROM cards').first()).n;
  await call('POST', '/cards', { pass: PASS, body: { cards: [{ name: 'Renamed upstream', url: seeded.url, preview: seeded.preview, category: seeded.category, source: '21st.dev' }] } });
  assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM cards').first()).n, before);
  assert.equal((await env.DB.prepare('SELECT name FROM cards WHERE id = ?1').bind(seeded.id).first()).name, 'Renamed upstream');
  await call('DELETE', '/votes', { pass: PASS, body: { card_id: row.id, voter: 'ridge' } });

  // Two imports of the same new link at the same moment, under different names and ids, still make one card.
  const racer = (name, id) => call('POST', '/cards', { pass: PASS, body: { cards: [{ ...good, id, name, url: 'https://example.com/race' }] } });
  const both = await Promise.all([racer('Racer one'), racer('Racer two', 'manual:explicit-id'), racer('Racer three')]);
  assert.deepEqual(both.map((r) => r.status), [200, 200, 200]);
  assert.equal((await env.DB.prepare("SELECT COUNT(*) AS n FROM cards WHERE url = 'https://example.com/race'").first()).n, 1);
  await env.DB.prepare("DELETE FROM cards WHERE url = 'https://example.com/race'").run();

  // Names that reduce to the same slug (other scripts, or a long shared beginning) must stay separate cards.
  const long = 'A very long component name that keeps going well past the slug limit';
  const twins = [
    { name: '你好', url: 'https://example.com/hello' },
    { name: '再见', url: 'https://example.com/bye' },
    { name: long + ' one', url: 'https://example.com/long-1' },
    { name: long + ' two', url: 'https://example.com/long-2' },
  ].map((c) => ({ ...c, source: 'manual', author: 'wrld', preview: 'https://example.com/p.png', category: 'hero' }));
  const saved = await read(await call('POST', '/cards', { pass: PASS, body: { cards: twins } }));
  assert.equal(saved.data.saved, 4);
  const kept = await env.DB.prepare("SELECT id, name FROM cards WHERE url LIKE 'https://example.com/%' AND url <> 'https://example.com/a' ORDER BY url").all();
  assert.equal(kept.results.length, 4, 'four links, four cards');
  assert.equal(new Set(kept.results.map((r) => r.id)).size, 4);
  assert.deepEqual(kept.results.map((r) => r.name).sort(), twins.map((c) => c.name).sort(), 'no card took over another');
});

test('voter labels are normalized and summarize() ignores thin evidence', () => {
  assert.equal(cleanVoter('  Curtis   C. <b> '), 'curtis c b');
  assert.equal(cleanVoter(null), '');
  assert.equal(cleanVoter('  José 李 '), 'josé 李', 'names in any script are kept');
  assert.equal(cleanVoter('...'), '', 'punctuation alone is not a name');
  assert.equal(cleanVoter('! !'), '', 'removing punctuation must not leave a space-only name');
  assert.equal(cleanVoter('! José 李 !'), 'josé 李', 'trim spaces exposed by removing punctuation');
  const s = summarize([{ category: 'hero', tags: '["hero","glass"]', yes: 2, no: 0 }], []);
  assert.deepEqual(s.leans_toward, [], 'two votes is not a lean');
  assert.equal(s.tags[0].tag, 'glass');
  // Leans use the exact share: 11 of 17 rounds to 0.65 but is under 65%, 7 of 23 rounds to 0.30 but is over 30%.
  const edge = summarize([
    { category: 'hero', tags: '["hero"]', yes: 11, no: 6 },
    { category: 'form', tags: '["form"]', yes: 7, no: 16 },
    { category: 'cta', tags: '["cta"]', yes: 13, no: 7 },
    { category: 'text', tags: '["text"]', yes: 3, no: 7 },
  ], []);
  assert.deepEqual(edge.leans_toward, ['cta']);
  assert.deepEqual(edge.leans_away, ['text']);
});

test('the page and API use the same voter normalization', () => {
  const page = readFileSync(join(HERE, '../../deploy/tinder/page.js'), 'utf8');
  const start = page.indexOf('  var NOT_NAME;');
  const end = page.indexOf('  var newSeed', start);
  assert.ok(start >= 0 && end > start, 'the page normalization is present');
  const normalize = runInNewContext(page.slice(start, end) + '\ncleanVoter;');
  for (const value of ['', '...', '! !', ' !   ! ', '  Curtis   C. <b> ', '  José 李 ', '! José 李 !', '_-', 'a'.repeat(31) + ' b']) {
    assert.equal(normalize(value), cleanVoter(value), `client and API agree for ${JSON.stringify(value)}`);
  }
  assert.equal(normalize('! !'), '', 'unlock must reject a punctuation-only name');
});

test('Library and Taste wait for pending votes and undos', async () => {
  const page = readFileSync(join(HERE, '../../deploy/tinder/page.js'), 'utf8');
  const section = (start, end) => {
    const from = page.indexOf(start);
    const to = page.indexOf(end, from);
    assert.ok(from >= 0 && to > from);
    return page.slice(from, to);
  };
  const element = () => ({
    textContent: '', hidden: false, disabled: false, checked: false, value: '',
    children: [], appendChild(child) { this.children.push(child); },
  });
  const nodes = Object.fromEntries(['[data-library]', '[data-lib-status]', '[data-lib-more]', '[data-lib-mine]',
    '[data-lib-category]', '[data-taste]', '[data-taste-status]'].map((selector) => [selector, element()]));
  let saved = 0;
  const calls = [];
  const context = runInNewContext([
    section('  var chains = Object.create(null);', '  // Send the top card'),
    section('  var LIBRARY_PAGE =', "  $('[data-lib-category]').addEventListener"),
    section('  function panel(title, wide)', '  // ---- start'),
    '({ write, loadLibrary, loadTaste })',
  ].join('\n'), {
    $: (selector) => nodes[selector],
    state: { voter: 'ridge' },
    cleanVoter: (value) => value,
    httpsOnly: (value) => value,
    shot: () => element(),
    el: () => element(),
    REASON_LABELS: {},
    api: (path) => {
      calls.push(path);
      if (path.startsWith('/library')) return Promise.resolve({ cards: saved ? [{ url: 'https://example.com/', name: 'Design', yes: 1, no: 0, category: 'hero' }] : [], more: false });
      return Promise.resolve({ totals: { votes: saved, voters: saved, cards: 1 }, leans_toward: [], leans_away: [], categories: [], tags: [], reasons: {} });
    },
  });

  for (const [action, result] of [['vote', 1], ['undo', 0]]) {
    let finish;
    const pending = new Promise((resolve) => { finish = resolve; });
    const write = context.write('card', () => pending.then(() => { saved = result; }));
    context.loadLibrary(false);
    context.loadTaste();
    await new Promise(setImmediate);
    assert.equal(calls.length, 0, `${action}: neither view reads before the write settles`);
    finish();
    await write;
    await new Promise(setImmediate);
    assert.equal(calls.length, 2, `${action}: both views read after the write`);
    assert.equal(nodes['[data-lib-status]'].textContent === '', !!result);
    assert.equal(nodes['[data-taste-status]'].textContent === '', !!result);
    calls.length = 0;
  }

  let reject;
  const pending = new Promise((resolve, fail) => { reject = fail; });
  const failed = context.write('card', () => pending).catch(() => {});
  context.loadLibrary(false);
  nodes['[data-lib-category]'].value = 'hero';
  context.loadLibrary(false);
  context.loadTaste();
  reject(new Error('write failed'));
  await failed;
  await new Promise(setImmediate);
  assert.equal(calls.length, 2, 'a failed write does not block the latest view requests');
  assert.match(calls[0], /category=hero/, 'an obsolete filter request is discarded');
});

test('opening unlock controls returns to the Swipe view', () => {
  const page = readFileSync(join(HERE, '../../deploy/tinder/page.js'), 'utf8');
  const start = page.indexOf('  function showUnlock(message)');
  const end = page.indexOf('  function showDeck()', start);
  assert.ok(start >= 0 && end > start);
  const shown = [];
  const input = { value: 'Ridge' };
  const context = {
    show: (view) => shown.push(view),
    deckParts: [], deckEl: { classList: { add() {} } },
    lookRow: {}, unlockForm: {}, whoBtn: {}, unlockError: {},
    state: { voter: 'Ridge' }, $: () => input,
  };
  runInNewContext(page.slice(start, end) + "\nshowUnlock('');", context);
  assert.deepEqual(shown, ['swipe']);
  assert.equal(context.unlockForm.hidden, false);
});

test('deck tracking accepts IDs that are object prototype names', async () => {
  const page = readFileSync(join(HERE, '../../deploy/tinder/page.js'), 'utf8');
  const extract = (start, end) => page.slice(page.indexOf(start), page.indexOf(end, page.indexOf(start)));
  const ids = ['constructor', '__proto__', 'toString'];
  const cards = ids.map((id) => ({ id, url: 'https://example.com/' + id }));
  const state = { gen: 0, queue: [], seen: Object.create(null), latest: Object.create(null), reasonList: ['layout'], ready: true };
  const context = runInNewContext([
    extract('  function refill(', "  $('[data-category]').addEventListener"),
    extract('  var chains = Object.create(null);', '  // Send the top card'),
    '({ refill, resetDeck, write })',
  ].join('\n'), {
    state,
    locked: false, encodeURIComponent,
    waitForWrites: undefined,
    api: () => Promise.resolve({ cards, total: 3, remaining: 3 }),
    httpsOnly: (url) => url, setStatus() {}, render() {}, clearReasons() {}, newSeed: () => 1,
  });
  context.refill();
  await new Promise(setImmediate);
  assert.deepEqual(Array.from(state.queue, (card) => card.id), ids);
  // The next reset must keep the same safe ID tracking.
  context.resetDeck();
  await new Promise(setImmediate);
  assert.deepEqual(Array.from(state.queue, (card) => card.id), ids);
  let release;
  const order = [];
  const first = context.write('__proto__', () => new Promise((resolve) => { release = () => { order.push(1); resolve(); }; }));
  const second = context.write('__proto__', () => { order.push(2); });
  await new Promise(setImmediate);
  assert.deepEqual(order, []);
  release();
  await Promise.all([first, second]);
  assert.deepEqual(order, [1, 2]);
});

test('keyboard shortcuts do not activate from controls or repeat', () => {
  const page = readFileSync(join(HERE, '../../deploy/tinder/page.js'), 'utf8');
  const start = page.indexOf("  document.addEventListener('keydown'");
  const end = page.indexOf('  // ---- drag', start);
  assert.ok(start >= 0 && end > start);
  let keydown;
  const actions = [];
  runInNewContext(page.slice(start, end), {
    document: { addEventListener: (_, listener) => { keydown = listener; } },
    currentView: () => 'swipe',
    decide: (vote) => actions.push(vote),
    undo: () => actions.push('undo'),
  });
  const send = (key, interactive = false, repeat = false, editable = false) => {
    let prevented = false;
    keydown({ key, repeat, target: { isContentEditable: editable, closest: () => interactive }, preventDefault: () => { prevented = true; } });
    return prevented;
  };
  assert.equal(send('ArrowRight'), true);
  assert.equal(send('z'), true);
  assert.equal(send('ArrowLeft', true), false);
  assert.equal(send('Backspace', true), false);
  assert.equal(send('ArrowRight', false, true), false);
  assert.equal(send('z', false, true), false);
  assert.equal(send('z', false, false, true), false);
  assert.deepEqual(actions, ['yes', 'undo']);
});

test('a second pointer cannot take over an active swipe', () => {
  const page = readFileSync(join(HERE, '../../deploy/tinder/page.js'), 'utf8');
  const start = page.indexOf('  function attachDrag(node)');
  const end = page.indexOf('  // ---- library', start);
  assert.ok(start >= 0 && end > start);
  const handlers = {};
  const classes = new Set();
  const node = {
    addEventListener: (name, handler) => { handlers[name] = handler; },
    classList: { add: (name) => classes.add(name), remove: (name) => classes.delete(name), contains: (name) => classes.has(name) },
    style: {}, offsetWidth: 100, setPointerCapture() {},
  };
  const votes = [];
  const state = { dragging: false };
  const marker = { style: {} };
  runInNewContext(page.slice(start, end) + '\nattachDrag(node);', {
    node, state, $: () => marker, decide: (vote) => votes.push(vote), render() {}, setTimeout,
  });
  const event = (id, x, type, primary = true) => ({
    pointerId: id, isPrimary: primary, button: 0, target: { closest: () => false },
    clientX: x, clientY: 0, timeStamp: x + 100, type,
  });
  handlers.pointerdown(event(1, 0, 'pointerdown'));
  handlers.pointerdown(event(2, 0, 'pointerdown', false));
  handlers.pointermove(event(2, -60, 'pointermove', false));
  handlers.pointerup(event(2, -60, 'pointerup', false));
  assert.deepEqual(votes, []);
  handlers.pointermove(event(1, 60, 'pointermove'));
  handlers.pointerdown(event(2, 0, 'pointerdown'));
  handlers.pointermove(event(2, -60, 'pointermove'));
  handlers.pointerup(event(2, -60, 'pointerup'));
  handlers.pointerup(event(1, 60, 'pointerup'));
  assert.deepEqual(votes, ['yes']);
  assert.equal(state.dragging, false);
  handlers.pointerdown(event(1, 0, 'pointerdown'));
  handlers.pointerdown(event(1, 0, 'pointerdown'));
  handlers.pointermove(event(1, 60, 'pointermove'));
  handlers.pointerup(event(1, 60, 'pointerup'));
  assert.deepEqual(votes, ['yes', 'yes'], 'a press released outside before dragging must not block the next swipe');
});

test('a drained voting refill retries after pending writes and stops if no progress is possible', async () => {
  const page = readFileSync(join(HERE, '../../deploy/tinder/page.js'), 'utf8');
  const start = page.indexOf('  function refill(');
  const end = page.indexOf('  function resetDeck()', start);
  assert.ok(start >= 0 && end > start);
  const state = {
    gen: 0, queue: [], seen: Object.create(null), reasonList: ['layout'], ready: true,
    category: '', voter: 'ridge', remaining: 0,
  };
  const old = { id: 'old', url: 'https://example.com/old' };
  const next = { id: 'next', url: 'https://example.com/next' };
  let resolveFirst;
  const first = new Promise((resolve) => { resolveFirst = resolve; });
  let releaseWrite;
  const pendingWrite = new Promise((resolve) => { releaseWrite = resolve; });
  let calls = 0;
  const context = runInNewContext(page.slice(start, end) + '\n({ refill })', {
    state, locked: false, encodeURIComponent,
    waitForWrites: () => calls ? pendingWrite : Promise.resolve(),
    api: () => ++calls === 1 ? first : Promise.resolve({ cards: [next], remaining: 1, total: 2 }),
    httpsOnly: (url) => url, setStatus() {}, render() {},
  });
  context.refill();
  await new Promise(setImmediate);
  state.seen.old = true;
  resolveFirst({ cards: [old], remaining: 2, total: 2 });
  await new Promise(setImmediate);
  assert.equal(calls, 1, 'retry waits for writes made after the first request began');
  releaseWrite();
  await new Promise(setImmediate);
  assert.equal(calls, 2);
  assert.deepEqual(Array.from(state.queue, (card) => card.id), ['next']);

  state.queue = [];
  state.seen.next = true;
  calls = 0;
  const stuck = runInNewContext(page.slice(start, end) + '\n({ refill })', {
    state, locked: false, encodeURIComponent, waitForWrites: () => Promise.resolve(),
    api: () => { calls++; return Promise.resolve({ cards: [next], remaining: 1, total: 2 }); },
    httpsOnly: (url) => url, setStatus() {}, render() {},
  });
  stuck.refill();
  await new Promise(setImmediate);
  assert.equal(calls, 2, 'a stale response cannot cause an infinite retry loop');
  assert.equal(state.down, true);
});

test('failed vote recovery clears reasons selected for the next design', async () => {
  const page = readFileSync(join(HERE, '../../deploy/tinder/page.js'), 'utf8');
  const start = page.indexOf('  function decide(vote, fromNode)');
  const end = page.indexOf('  function undo()', start);
  assert.ok(start >= 0 && end > start);
  const a = { id: 'a', name: 'A' };
  const b = { id: 'b', name: 'B' };
  const state = {
    queue: [a, b], reasons: { color: true }, seen: Object.create(null),
    latest: Object.create(null), history: [], remaining: 2, voter: 'ridge',
  };
  let rejectVote;
  const failed = new Promise((resolve, reject) => { rejectVote = reject; });
  const sent = [];
  const order = [];
  const context = runInNewContext(page.slice(start, end) + '\n({ decide })', {
    state, locked: false, deckEl: {}, $: () => null,
    mayAnswer: () => true, clearReasons: () => { state.reasons = {}; },
    say() {}, leave() { order.push('leave'); }, render() {}, setStatus() {},
    write: (id, send) => { order.push('write'); return send(); },
    api: (path, options) => { sent.push(options.body); return sent.length === 1 ? failed : Promise.resolve(); },
  });
  context.decide('yes');
  assert.deepEqual(order, ['write', 'leave'], 'synchronous refills see the pending write');
  state.reasons.motion = true;
  rejectVote(new Error('offline'));
  await new Promise(setImmediate);
  assert.equal(state.queue[0].id, 'a');
  assert.deepEqual(Object.keys(state.reasons), []);
  context.decide('no');
  assert.equal(sent[1].card_id, 'a');
  assert.deepEqual(Array.from(sent[1].reasons), []);
  assert.deepEqual(Array.from(sent[0].reasons), ['color']);
});

test('an import cannot hand a voted card\'s id to a different link', async () => {
  const mine = { id: 'manual:wrld/kept', name: 'Kept design', author: 'wrld', url: 'https://example.com/kept', preview: 'https://example.com/kept.png', category: 'hero' };
  assert.equal((await read(await call('POST', '/cards', { pass: PASS, body: { cards: [mine] } }))).data.saved, 1);
  assert.equal((await call('POST', '/votes', { pass: PASS, body: { card_id: mine.id, voter: 'ridge', vote: 'yes' } })).status, 200);

  const other = { ...mine, name: 'Another design', url: 'https://example.com/another', preview: 'https://example.com/another.png' };
  const fresh = { name: 'Fresh design', author: 'wrld', url: 'https://example.com/fresh', preview: 'https://example.com/fresh.png', category: 'hero' };
  const res = await read(await call('POST', '/cards', { pass: PASS, body: { cards: [fresh, other] } }));
  assert.equal(res.data.saved, 1, 'the card with a free id is still saved');
  assert.deepEqual(res.data.skipped.map((s) => s.index), [1], 'the card that reuses an id is reported by its place in the request');

  const row = await env.DB.prepare('SELECT name, url FROM cards WHERE id = ?1').bind(mine.id).first();
  assert.deepEqual({ ...row }, { name: 'Kept design', url: 'https://example.com/kept' }, 'the voted card keeps its link');
  const gone = await env.DB.prepare("SELECT COUNT(*) AS n FROM cards WHERE url = 'https://example.com/another'").first();
  assert.equal(gone.n, 0);

  // The same card sent again with its own link is an ordinary update.
  const renamed = await read(await call('POST', '/cards', { pass: PASS, body: { cards: [{ ...mine, name: 'Kept design, renamed' }] } }));
  assert.equal(renamed.data.saved, 1);
  assert.equal((await env.DB.prepare('SELECT name FROM cards WHERE id = ?1').bind(mine.id).first()).name, 'Kept design, renamed');
  await call('DELETE', '/votes', { pass: PASS, body: { card_id: mine.id, voter: 'ridge' } });
});

test('a long category is stored the same however many times it is cleaned', async () => {
  // 48 characters in, the cut lands right after a dash.
  const category = 'a'.repeat(47) + ' section with a long tail';
  const card = { name: 'Long category', author: 'wrld', url: 'https://example.com/long-category', preview: 'https://example.com/long.png', category, tags: [category] };
  assert.equal((await read(await call('POST', '/cards', { pass: PASS, body: { cards: [card] } }))).data.saved, 1);
  const row = await env.DB.prepare("SELECT category, tags FROM cards WHERE url = 'https://example.com/long-category'").first();
  assert.equal(row.category, 'a'.repeat(47), 'no dash is left at the cut');
  const again = { ...card, category: row.category };
  await call('POST', '/cards', { pass: PASS, body: { cards: [again] } });
  assert.equal((await env.DB.prepare("SELECT category FROM cards WHERE url = 'https://example.com/long-category'").first()).category, row.category);
  const deck = await read(await call('GET', `/deck?category=${row.category}&limit=5`));
  assert.equal(deck.data.cards.length, 1, 'the stored category finds its card');
});

test('hover after a press that ended off the card does not drag it', () => {
  const page = readFileSync(join(HERE, '../../deploy/tinder/page.js'), 'utf8');
  const start = page.indexOf('  function attachDrag(node)');
  const end = page.indexOf('  // ---- library', start);
  assert.ok(start >= 0 && end > start);
  const handlers = {};
  const classes = new Set();
  const node = {
    addEventListener: (name, handler) => { handlers[name] = handler; },
    classList: { add: (name) => classes.add(name), remove: (name) => classes.delete(name), contains: (name) => classes.has(name) },
    style: {}, offsetWidth: 100, setPointerCapture() {},
  };
  const votes = [];
  const state = { dragging: false };
  runInNewContext(page.slice(start, end) + '\nattachDrag(node);', {
    node, state, $: () => ({ style: {} }), decide: (vote) => votes.push(vote), render() {}, setTimeout,
  });
  const event = (x, y, type, buttons) => ({
    pointerId: 1, isPrimary: true, button: 0, buttons, target: { closest: () => false },
    clientX: x, clientY: y, timeStamp: 100 + x + y, type,
  });
  // Press, move straight down (the card is not captured), release somewhere the card never hears about.
  handlers.pointerdown(event(0, 0, 'pointerdown', 1));
  handlers.pointermove(event(0, 80, 'pointermove', 1));
  // Back over the card with no button held.
  handlers.pointermove(event(60, 10, 'pointermove', 0));
  handlers.pointermove(event(90, 10, 'pointermove', 0));
  assert.equal(state.dragging, false, 'hover is not a drag');
  assert.equal(classes.has('is-dragging'), false);
  assert.equal(node.style.transform, undefined, 'the card stays where it is');
  handlers.pointerup(event(90, 10, 'pointerup', 0));
  assert.deepEqual(votes, [], 'and a click afterwards answers nothing');

  // A real drag still answers, and a release with the button already up ends it.
  handlers.pointerdown(event(0, 0, 'pointerdown', 1));
  handlers.pointermove(event(30, 0, 'pointermove', 1));
  handlers.pointermove(event(60, 0, 'pointermove', 1));
  handlers.pointerup(event(60, 0, 'pointerup', 0));
  assert.deepEqual(votes, ['yes']);
});

test('a save that fails after the deck changed is reported, and the notice outlives a refill', async () => {
  const page = readFileSync(join(HERE, '../../deploy/tinder/page.js'), 'utf8');
  const cut = (from, to) => { const a = page.indexOf(from); const b = page.indexOf(to, a); assert.ok(a >= 0 && b > a, from); return page.slice(a, b); };
  const a = { id: 'a', name: 'A', url: 'https://example.com/a' };
  const b = { id: 'b', name: 'B', url: 'https://example.com/b' };
  const state = {
    gen: 0, queue: [a], reasons: {}, seen: Object.create(null), latest: Object.create(null), history: [],
    remaining: 1, voter: 'ridge', category: '', reasonList: ['layout'], ready: true, notice: false,
  };
  const status = [];
  let rejectVote;
  const failed = new Promise((resolve, reject) => { rejectVote = reject; });
  const context = runInNewContext([
    cut('  function refill(', '  function resetDeck()'),
    cut('  function decide(vote, fromNode)', '  function undo()'),
    '({ refill, decide })',
  ].join('\n'), {
    state, locked: false, deckEl: {}, $: () => null, encodeURIComponent,
    mayAnswer: () => true, clearReasons() {}, say() {}, leave() {}, render() {}, httpsOnly: (url) => url,
    setStatus: (text) => status.push(text), waitForWrites: () => Promise.resolve(),
    write: (id, send) => send(),
    api: (path) => (path === '/votes' ? failed : Promise.resolve({ cards: [b], remaining: 1, total: 2 })),
  });
  context.decide('yes');
  // The person switches category while the answer is on its way: the deck starts over.
  state.gen += 1; state.queue = []; state.seen = Object.create(null); state.latest = Object.create(null); state.history = [];
  rejectVote(new Error('offline'));
  await new Promise(setImmediate);
  assert.match(status.at(-1), /Your answer on "A" was not saved/);
  assert.deepEqual(Array.from(state.queue, (card) => card.id), [], 'the old card is not put on top of the new deck');

  // A deck read that succeeds afterwards leaves the notice alone.
  context.refill();
  await new Promise(setImmediate);
  await new Promise(setImmediate);
  assert.match(status.at(-1), /Your answer on "A" was not saved/);
  assert.deepEqual(Array.from(state.queue, (card) => card.id), ['b']);

  // The next answer clears it.
  context.decide('no');
  assert.equal(status.at(-1), '');
  assert.equal(state.notice, false);
});
