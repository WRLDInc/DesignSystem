# Design swipe deck: the vote API

The page at <https://wrld.design/tinder> shows one design at a time and asks yes or no. This folder holds the small
Worker that keeps the answers and adds them up. The page itself is static and lives in `deploy/tinder/`.

| Piece | Where | What it does |
| --- | --- | --- |
| Page | `deploy/tinder/` (`index.html`, `page.css`, `page.js`) | Swipe, Library and Taste views. Ships with the site. |
| API Worker | `workers/tinder/src/index.js` | Serves `/tinder/api/*`. Plain JavaScript, no dependencies. |
| Database | D1, `wrlddesign-tinder` | Two tables: `cards` and `votes` (`schema.sql`). |
| Seed | `cards.seed.json` to `seed.sql` | 249 designs from public 21st.dev category pages. |

## Why a second Worker

The site Worker (`wrlddesign`, root `wrangler.jsonc`) is assets-only and stays that way: no script, no billable
requests. This Worker is attached by a **route** on `wrld.design/tinder/api/*`. Cloudflare runs a matching route
before the Custom Domain Worker on the same hostname, so only those paths reach a script. Every other path on
wrld.design is still served straight from assets.

Workers Builds deploys the site on every merge to `main`. It does **not** deploy this Worker. Deploy it by hand
with `npm run tinder:deploy`.

Until this Worker is deployed, the page loads and says the deck is not available yet. Nothing else on the site is
affected.

## First-time setup

Run these from the repo root, signed in to the WRLD Inc. Cloudflare account (`npx wrangler login`).

1. Create the database and note the id it prints.

   ```sh
   npx wrangler d1 create wrlddesign-tinder
   ```

2. Paste that id into `database_id` in `workers/tinder/wrangler.jsonc` and commit it. The id is not a secret.

3. Create the tables and load the seed deck.

   ```sh
   npx wrangler d1 execute wrlddesign-tinder --remote --file workers/tinder/schema.sql --config workers/tinder/wrangler.jsonc
   npx wrangler d1 execute wrlddesign-tinder --remote --file workers/tinder/seed.sql --config workers/tinder/wrangler.jsonc
   ```

   Both files are safe to run again: tables use `IF NOT EXISTS` and cards use `INSERT OR IGNORE`.

4. Deploy the Worker. This also attaches the route.

   ```sh
   npm run tinder:deploy
   ```

5. Set the voting passcode. Wrangler asks for the value, so it never lands in a file or in shell history.

   ```sh
   npx wrangler secret put TINDER_PASSCODE --config workers/tinder/wrangler.jsonc
   ```

   Pick a long phrase (four or more random words). The passcode is shared by everyone who votes, and guesses are
   only slowed, not locked out. Until it is set, every write answers `503 voting_off` and the deck is read-only.

6. Open <https://wrld.design/tinder>, enter a name and the passcode, and swipe one card each way. The Taste tab
   should count both.

## Endpoints

All under `/tinder/api`. Responses are JSON and never cached. Reads are public. Writes need the passcode in the
`x-tinder-passcode` header. JSON request bodies are limited to 256 KiB (UTF-8 bytes).

| Method and path | Passcode | What it returns or does |
| --- | --- | --- |
| `GET /deck?voter=&category=&limit=` | no | Cards this voter has not judged, in random order, plus counts and the category list. Add `seed=` (1 to 1000002) and `offset=` for a fixed shuffle that can be paged; the look-only view uses it to reach every card once. |
| `GET /library?category=&voter=` | no | Cards with at least one yes, most agreed-on first. `voter=` keeps only that voter's yeses; tallies still count everyone. Paged with `limit=` (60 by default, 120 at most) and `offset=`; `more` says whether another page exists. |
| `GET /taste` | no | Totals, yes rate by category and trait, reasons, `leans_toward`, `leans_away`, top cards. |
| `POST /session` | yes | Checks a passcode before the first swipe. |
| `POST /votes` | yes | `{card_id, voter, vote: "yes" or "no", reasons: []}`. A second vote on the same card replaces the first. |
| `DELETE /votes` | yes | `{card_id, voter}`. Undo. |
| `POST /cards` | yes | `{cards: [...]}`, up to 200. Adds or updates cards. |

A voter is a name people type, not an account. It is lower-cased and trimmed, so "Ridge" and "ridge" are one voter.
Letters and digits in any script are kept, along with spaces, `_` and `-`; a name with none of those is refused.

### What Taste means

`/tinder/api/taste` is the copy meant for agents and for design decisions.

- `yes_rate` is yeses divided by all answers for that category or trait.
- `leans_toward` lists categories and traits with a yes rate of 0.65 or more **and** at least five answers. The
  exact share decides, not the rounded `yes_rate` shown.
- `leans_away` lists those at 0.3 or less, with the same five-answer floor.
- Traits (`glass`, `gradient`, `motion`, `minimal` and so on) are read from each card's name when the seed is
  built, so they are a rough signal. The reasons people tap while swiping are the stronger one.

Votes inform; people decide. Nothing here changes `tokens/`, `brand/` or the registry.

## Growing the deck

**From the seed file.** Add entries to `cards.seed.json`, run `npm run tinder:seed`, commit both files, then run
the `seed.sql` command from step 3 again. Existing cards and their votes are untouched.

**Through the API.** Send cards straight to the live deck:

```sh
curl -sS https://wrld.design/tinder/api/cards \
  -H 'content-type: application/json' \
  -H "x-tinder-passcode: $TINDER_PASSCODE" \
  --data '{"cards":[{"name":"Aurora hero","author":"someone","url":"https://21st.dev/...","preview":"https://cdn.21st.dev/...","category":"hero","tags":["gradient"],"source":"21st.dev"}]}'
```

Each card needs a name, an `https` link, an `https` preview image and a category. Cards that miss one are listed
under `skipped` in the answer. The link is a card's identity: a card sent without an `id` updates the card that already has
that link (votes stay with it), and only a link the deck has never seen gets a new id. The database keeps one
card per link, so this holds even for two imports at the same moment. An `id` that already belongs to a card with
a different link is never moved to the new link: that card is listed under `skipped` and the existing card keeps
its link and its votes.

**From the full 21st catalog.** The seed came from public category pages, 16 designs a page. Searching the whole
catalog needs a 21st API key (`API_KEY_21ST`, free at <https://21st.dev/mcp>). With the key in place, search
results can be posted to `/cards` in the shape above.

To retire a card without losing its votes, set `active = 0` on its row.

## Previews and credit

Preview images load from `cdn.21st.dev` and every card links to its page on 21st.dev. The designs belong to their
authors. The deck is a reference for taste, not a source of code: installing a component still goes through
21st.dev and its license.

## Local preview and tests

```sh
npm run build          # assemble dist/, including /tinder
npm run tinder:dev     # http://localhost:4749/tinder/ with a throwaway local database
npm run tinder:check   # seed file is current, and the API tests pass
```

`tinder:dev` runs the real Worker code against an in-memory D1 with the seed loaded. Its passcode is `local-dev`
unless `TINDER_PASSCODE` is set in the environment. Votes vanish when it stops.

The tests (`test/api.test.mjs`) cover the seed, the deck and its paged shuffle, the passcode gate, voting, undo, the
library filter, the Taste maths and card imports. They do not cover the rate limit, which only exists on Cloudflare.

## Things to know

- The page is `noindex` and is left out of the sitemap. It is not linked from the homepage.
- The passcode is remembered in the browser (`localStorage`) so a phone does not ask every visit. Like every page
  on wrld.design, this one loads the HubSpot embed, and any script on a page can read that page's storage. Treat
  the passcode as a light gate on a vote counter, not as a credential, and never reuse a real password for it.
- The unlock card is a plain group, not a `<form>`, so HubSpot's form collection has nothing to pick up.
- Writes are limited to 120 a minute per visitor address. Change `ratelimits` in `wrangler.jsonc` to adjust.
- To rename the path later, change the route in `wrangler.jsonc`, `BASE` in `src/index.js`, the folder under
  `deploy/`, `SERVED_ELSEWHERE` in `scripts/build_site.mjs` and the `API` constant in `page.js` together.
