# Design critique: the 2027 pages

December 25, 2026. Four pages reviewed together at final polish: [wrld.tech/2027](https://wrld.tech/2027/),
[wrld.one/2027](https://wrld.one/2027), [wrld.design/2027](https://wrld.design/2027/) and
[wrld.ai/2027](https://wrld.ai/2027/). Each was read in light and dark, at 320, 390, 768, 1024, 1440 and 1920 px, with
scripts off, and with reduced motion on. Contrast and structure were checked with axe-core, speed with Lighthouse on
its mobile profile. Three of the four have since become their site's homepage, so `/2027` redirects there on wrld.tech,
WRLD.one and wrld.design.

🔴 stops someone or breaks a rule of the system. 🟡 slows someone down or weakens the page. 🟢 is worth tidying.

## Overall impression

The dot field and the notched menu make four separate sites read as one company within a second, and each still leads
with its own subject: a network, a directory, a mark, a machine. The biggest risk was that the look had been drawn by
eye, outside the system. Type, spacing and color now land on the tokens, so the pages can be built from the kit.

## Usability

| Finding | Severity | Outcome |
| --- | --- | --- |
| Plain links in the phone menu lost their row style and ran together ("StudioSovereign AI") on wrld.design and WRLD.AI | 🔴 | Fixed in the kit. Every row is 54 px high and ruled. |
| Headline, logos and dots move for longer than five seconds with no way to stop them | 🔴 | Fixed. "Pause motion" sits in the hero, and the choice holds for the whole page. |
| On short laptop screens the WRLD.AI mark ran under the hero buttons, and a chat bar covered its key | 🔴 | Fixed. The mark is sized from the height of the screen, and the key sits above the bar. |
| Service cells held a heading inside a `<span>` inside a link, which is invalid and reads out badly | 🟡 | Fixed. The markup is valid and each cell reads as one link. |
| The lone menu button on wrld.design cut off its own label | 🟡 | Fixed. A single button takes the full row. |
| The WRLD.one list keeps the earth pinned for about four screens | 🟡 | Kept. It is a directory, and search is always in reach. Watch how far people scroll. |
| The rotating headline on wrld.tech holds room for its longest phrase, which leaves a gap on phones | 🟢 | Kept. The other choice is a page that jumps each time the phrase changes. |
| The map key wraps to uneven rows on phones | 🟢 | Open. A two-column key under 480 px would settle it. |

## Visual hierarchy

- **What draws the eye first:** the headline, then the earth or the mark. That is the right order on all four. On
  wrld.design the mark competes, which suits a page about the brand.
- **Reading flow:** headline, one sentence, two buttons, proof (client rows, status or key), then the detail. The
  scroll cue names the next section instead of saying "scroll".
- **Emphasis:** the hero's main button is ink, and the blue button lives in the menu, so there is one of each on the
  first screen. wrld.design used blue for both and now matches the others.
- **One bold thing per page:** the hero. The ruled grid, the client rows and the footer stay quiet around it.

## Consistency

| Element | Issue | Outcome |
| --- | --- | --- |
| Type | Eleven font sizes the scale does not have, from 13 and 15 px to 44 and 52 px | Fixed. Text is 14, 16, 18, 20, 24, 32, 36, 40 or 48 px. Only hero headlines are fluid, and they stop at 96 px. |
| Spacing | Gaps and padding at 13, 14, 18, 22, 26, 30, 62 and 78 px | Fixed. Everything from 12 px up is on the 4 px grid, except the menu tab, whose curves are drawn around its padding. |
| Color | Literal hex values in the kit | Fixed. The kit reads the tokens and falls back to a value only when a page has none. |
| Accents as fills | The big "A" on WRLD.AI and the light wash on wrld.design were resting color | Fixed. Both are monochrome. |
| Accents as fills | The blue "Not sure where to start?" tile in the services grid | Kept. The whole tile is a call to action. |
| Light hero on wrld.tech | Prints two colors, `#22b8cf` and `#8f7cf0`, that are not tokens | Kept. The printed dots were picked for the light hero, and these are two of their print colors. They stay in the kit as print colors, not tokens. |
| Secondary accent | wrld.tech's own token file sets `--wrld-accent-secondary` to `#007fee`; the system says `#00adee` | Open. One of them has to change. |
| Copy | The current wrld.tech headline phrases are in title case | Fixed on `/2027`: sentence case. |
| Buttons | WRLD.AI's site styles put its buttons in Montserrat | Fixed. Every button is Ubuntu 500. |
| Footers | Each site lists its own phone number, and one was a year ahead | The year is fixed. The numbers are each site's own. |

## Accessibility

- **Color contrast:** passes AA everywhere. Text is 19.8:1 in light and 19.0:1 in dark, quiet text 7.7:1 in both, white
  on the blue button 4.9:1. Links on tinted panels measured 4.4:1 and now use a deeper blue at 5.7:1.
- **Touch targets:** all at least 24 px, buttons 48 px. The two header buttons on phones were 40 px and are now 44.
  Phone numbers in the footers missed 24 px by a fifth of a pixel and were corrected.
- **Text readability:** body text is 16 to 20 px, notes and list descriptions 14 px, in lines under 80 characters.
- **Keyboard and screen readers:** one `h1` and one `main` per page, no skipped heading levels, a visible focus ring on
  every control, a skip link, Escape closes menus. Canvases are hidden from assistive technology and their meaning is
  in text. The brand link's name now contains the words it shows.
- **Without scripts:** every section, link and logo is there. The dots are not.

axe-core reports no failures on the four pages themselves. The chat widget's own frame reports one minor role warning.

| Lighthouse, mobile, first-party code only | Performance | Accessibility |
| --- | --- | --- |
| wrld.tech/2027 | 85 | 100 |
| wrld.one/2027 | 100 | 100 |
| wrld.design/2027 | 100 | 100 |
| wrld.ai/2027 | 99 | 100 |

## What works well

- The mark, the map and the falling chevrons are all made of the same dots, so motion, brand and data share one
  language.
- The map key does a job. It names each line and lights it up, where the old control only switched it on and off.
- Client rows carry a note on the work, which says more than a wall of logos.
- Light mode is its own design. The dots print in ink and color on white instead of inverting the dark page.

## Priority recommendations

1. **Settle the secondary accent.** Two official files disagree, and every new page has to guess. Pick `#00adee` or
   `#007fee` in `tokens/` and copy it to wrld.tech.
2. **Cut the scripts wrld.tech loads on every page.** They cost about 470 ms of blocked time on a mid-range phone, more
   than the hero does, and hold the score at 85.
3. **Choose one scroll cue and one light hero for wrld.tech.** Done: the falling chevron and the printed dots. The other
   two cues, their script and the review panel are gone.
4. **Finish each page before it replaces a homepage.** Done: search on wrld.tech, and the live demos on WRLD.AI. The
   search dialog is on wrld.design too, but it answers "could not complete your search" there, as it does on the current
   homepage, until `wrld.design` is on the search service's list of allowed sites (`docs/AI_SEARCH_AGENTS.md`, 3.3).
   Still to do on all four, on the day: lift `noindex` and add the page to the sitemap.

---

# Design system audit: the 2027 kit

**Pieces reviewed:** 10 | **Issues found:** 22 | **Fixed:** 16, 4 kept on purpose, 2 open | **Score:** 85/100

## Naming

| Issue | Pieces | Recommendation |
| --- | --- | --- |
| Short class names (`.px`, `.nl`, `.acard`) carried over from the drafts | All | Safe today, since every rule sits under `.k27`. Rename as each piece becomes a registry block. |
| Behavior set by `data-*`, look set by classes | All | Keep. It is consistent across every script. |

## Token coverage

| Category | Source | Left as literals |
| --- | --- | --- |
| Color | `--wrld-mono-*`, `--wrld-accent-*` | Print colors of the light hero, chart steps, the sweep's mid tones |
| Type | The type scale | Fluid hero headlines, the 10 px label in the lockup |
| Spacing | The 4 px grid | Optical insets under 12 px, the menu tab |
| Radius | 4 px controls, 8 px menu | None |
| Motion | One pause switch for everything | Durations live in each script |

## Completeness

| Piece | States | Options | Docs | Score |
| --- | --- | --- | --- | --- |
| Notched menu | ✅ | ✅ | ✅ | 9/10 |
| Pixel field | ✅ | ✅ | ✅ | 9/10 |
| Earth and map key | ✅ | ✅ | ✅ | 9/10 |
| Headline sweep | ✅ | ✅ | ✅ | 9/10 |
| Client rows | ✅ | ⚠️ one layout | ✅ | 8/10 |
| Scroll cue | ✅ | ✅ | ✅ | 9/10 |
| Shiny button | ⚠️ no disabled or loading | ✅ | ✅ | 7/10 |
| Ruled grid | ✅ | ✅ | ✅ | 9/10 |
| Turning blocks | ✅ | ⚠️ one size | ✅ | 8/10 |
| Pinned directory | ✅ | ⚠️ one layout | ✅ | 8/10 |

## Priority actions

1. Settle the secondary accent, then record the answer in `tokens/`.
2. Add disabled and loading states to the shiny button before a form uses it.
3. Port the menu, the client rows and the shiny button to `registry/` once a page goes live with them.
