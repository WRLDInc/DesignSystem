# Design swipe deck: the vote API

The page at <https://wrld.design/tinder> shows one design at a time and asks yes or no. This folder holds the small
Worker that keeps the answers and adds them up. The page itself is static and lives in `deploy/tinder/`.

| Piece | Where | What it does |
| --- | --- | --- |
| Page | `deploy/tinder/` (`index.html`, `page.css`, `page.js`) | Swipe, Library and Taste views. Ships with the site. |
| API Worker | `workers/tinder/src/index.js` | Serves `/tinder/api/*`. Plain JavaScript, no dependencies. |
| Database | D1, `wrlddesign-tinder` | Two tables: `cards` and `votes` (`schema.sql`). |
| Sign-in | Cloudflare Access, team `wrld.cloudflareaccess.com` | Two applications on wrld.design decide who may vote and who may change the deck. |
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

## Who can do what

Anyone can open the page, look through the deck and read the Library and Taste views. Saving a yes or no takes a
sign-in, and Cloudflare Access does that. There is no shared passcode and the page never sees a password.

| Paths | Who | Decided by |
| --- | --- | --- |
| `/tinder/api/deck`, `/library`, `/taste` | Anyone | Nothing to decide. No response names a person. |
| `/tinder/api/my/*` | People who may vote | Access application **WRLD design swipe deck - voting (wrld.design/tinder)** |
| `/tinder/api/admin/*` | People who may change the deck | Access application **WRLD design swipe deck - card admin (wrld.design/tinder)** |

How a vote is trusted:

1. The page's **Sign in to vote** button opens `/tinder/api/my/login`. Access shows the WRLD sign-in page first,
   then lets the request through, and the Worker sends the person back to `/tinder/`.
2. From then on the browser holds Access's own cookie for wrld.design (`HttpOnly`, `SameSite=Lax`). On every
   request to `/tinder/api/my/*`, Access checks it and adds a signed token, `Cf-Access-Jwt-Assertion`.
3. The Worker checks that token itself: signature against the team's published keys, issuer, audience tag and
   expiry. The voter is the email address inside it, lower case. Nothing the browser sends can name another voter.
4. When the session has ended, Access answers with a redirect to its sign-in page. A background request cannot
   follow that, so the page treats it as "not signed in": it goes back to looking only, keeps the card that was
   not saved, and offers the sign-in button again.

**To let someone vote or stop them**, change the policies on the voting application in Zero Trust (Access
controls, Applications). Today it uses the reusable policy `wrld.tech Email Users`: any wrld.tech address, by
the WRLD Inc. Microsoft sign-in or a one-time PIN. To invite someone outside WRLD, add a policy that allows their
email address; they sign in with a one-time PIN sent to that address. No code changes and no deploy.

**To let someone add or change cards**, do the same on the card admin application. It uses the reusable policy
`Allow WRLD admins`.

Sessions last 24 hours, the account's usual length. Signing out from the page uses Access's own sign-out, which
ends the person's Access session for every WRLD application in that browser, not only this one.

## First-time setup

Done once, on 2026-12-27. Kept here so the setup can be repeated or checked. Run from the repo root, signed in to
the WRLD Inc. Cloudflare account (`npx wrangler login`).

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

4. In Zero Trust, create two self-hosted Access applications on the wrld.design zone:

   | Application | Path | Sign-in methods | Policy |
   | --- | --- | --- | --- |
   | Voting | `wrld.design/tinder/api/my` | WRLD Inc. (Microsoft), One-time PIN | Allow: who may vote |
   | Card admin | `wrld.design/tinder/api/admin` | WRLD Inc. (Microsoft) | Allow: who may change the deck |

   On both, turn on the `HttpOnly` cookie setting and set `SameSite` to `Lax`, and leave them out of the App
   Launcher (the paths are an API, not a page). A path covers everything under it.

5. Copy each application's **audience (AUD) tag** into `ACCESS_AUD` and `ACCESS_ADMIN_AUD` in
   `workers/tinder/wrangler.jsonc`, and check `ACCESS_TEAM_DOMAIN`. None of the three is a secret: they only tell
   the Worker which tokens to accept. With a tag left empty, those paths answer `503 voting_off` and the deck is
   look-only.

6. Deploy the Worker. This also attaches the route.

   ```sh
   npm run tinder:deploy
   ```

7. Open <https://wrld.design/tinder>, sign in, and swipe one card each way. The Taste tab should count both.

## Endpoints

All under `/tinder/api`. Responses are JSON and never cached. JSON request bodies are limited to 256 KiB (UTF-8
bytes).

| Method and path | Sign-in | What it returns or does |
| --- | --- | --- |
| `GET /deck?category=&limit=` | no | Every active card, in random order, plus counts and the category list. Add `seed=` (1 to 1000002) and `offset=` for a fixed shuffle that can be paged; the look-only view uses it to reach every card once. |
| `GET /library?category=` | no | Cards with at least one yes, most agreed-on first. Paged with `limit=` (60 by default, 120 at most) and `offset=`; `more` says whether another page exists. |
| `GET /taste` | no | Totals, yes rate by category and trait, reasons, `leans_toward`, `leans_away`, top cards. |
| `GET /my` | voting | `{email}`: who is signed in. The page asks this on load. |
| `GET /my/login` | voting | Sends the browser back to `/tinder/`. Opening it is how a person signs in. |
| `GET /my/deck?category=&limit=` | voting | The cards this person has not judged yet. |
| `GET /my/library?category=` | voting | Only this person's yeses. Tallies still count everyone. |
| `POST /my/votes` | voting | `{card_id, vote: "yes" or "no", reasons: []}`. A second vote on the same card replaces the first. |
| `DELETE /my/votes` | voting | `{card_id}`. Undo. Only ever removes the signed-in person's own answer. |
| `POST /admin/cards` | card admin | `{cards: [...]}`, up to 200. Adds or updates cards. |

A voter is the signed-in email address. It is kept in the `votes` table so answers can be told apart and undone,
and it never appears in a response: the public views only carry counts.

Without a valid token the personal paths answer `401 sign_in` (on wrld.design Access redirects to its sign-in
page before the Worker is reached). A write whose `Origin` header names another site is refused with
`403 cross_site`.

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
cloudflared access curl https://wrld.design/tinder/api/admin/cards \
  -H 'content-type: application/json' \
  --data '{"cards":[{"name":"Aurora hero","author":"someone","url":"https://21st.dev/...","preview":"https://cdn.21st.dev/...","category":"hero","tags":["gradient"],"source":"21st.dev"}]}'
```

`cloudflared access curl` opens the WRLD sign-in in a browser the first time and then sends the request as you.
Only people on the card admin application's policy get through. For an unattended import, add an Access service
token to that application with a Service Auth policy; the Worker accepts a service token on `/admin` and nowhere
else.

Each card needs a name, an `https` link, an `https` preview image and a category. Cards that miss one are listed
under `skipped` in the answer. The link is a card's identity: a card sent without an `id` updates the card that already has
that link (votes stay with it), and only a link the deck has never seen gets a new id. The database keeps one
card per link, so this holds even for two imports at the same moment. An `id` that already belongs to a card with
a different link is never moved to the new link: that card is listed under `skipped` and the existing card keeps
its link and its votes.

**From the full 21st catalog.** The seed came from public category pages, 16 designs a page. Searching the whole
catalog needs a 21st API key (`API_KEY_21ST`, free at <https://21st.dev/mcp>). With the key in place, search
results can be posted to `/admin/cards` in the shape above.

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

`tinder:dev` runs the real Worker code against an in-memory D1 with the seed loaded. It also stands in for
Cloudflare Access: **Sign in to vote** leads to a local page where any email address works, and the script signs
a token for it with a key made at start-up. The Worker checks that token the same way it checks a real one, so the
whole sign-in path is exercised. Votes vanish when it stops.

The tests (`test/api.test.mjs`) cover the seed, the deck and its paged shuffle, the Access token check (forged,
expired, wrong audience, wrong team and tampered tokens are all refused), voting, undo, the library filter, the
Taste maths and card imports. They do not cover the rate limit or Access itself, which only exist on Cloudflare.

## Things to know

- The page is `noindex` and is left out of the sitemap. It is not linked from the homepage.
- The page stores nothing about the person: no password, no token, no name. The sign-in lives in Access's own
  `HttpOnly` cookie, which scripts on the page (the site-wide HubSpot embed included) cannot read.
- Signing in is a link, not a `<form>`, so HubSpot's form collection has nothing to pick up.
- Writes are limited to 120 a minute per signed-in person. Change `ratelimits` in `wrangler.jsonc` to adjust.
- A voter's answers are stored under their email address in D1. Removing someone from the Access policy stops new
  answers; it does not delete the ones already given.
- To rename the path later, change the route in `wrangler.jsonc`, `BASE` in `src/index.js`, the folder under
  `deploy/`, `SERVED_ELSEWHERE` in `scripts/build_site.mjs`, the `API` constant in `page.js`, the sign-in and
  sign-out links in `index.html` and the paths of both Access applications together.
