# Consumers of wrld.design

Who links the tokens, type, and components served from <https://wrld.design>,
and what each depends on. Keep this current: a token rename or a `_headers`
change is a contract change for every row below.

Every consumer that is a public site must also meet
[`DEPLOYMENT_REQUIREMENTS.md`](DEPLOYMENT_REQUIREMENTS.md) (HubSpot embed), and
has a row in its baseline log.

| Consumer | Repo | What it links | Components used | Notes |
| --- | --- | --- | --- | --- |
| wrld.tech (rebuild) | `WRLDInc/wrld.tech` | `styles.css`, fonts, logos | `Header`, `Hero`, `ServicesGrid`, `ValuesStrip`, `CTA`, `Footer` | Flagship marketing kit |
| WRLD.one | `WRLDInc/wrld.one` | `tokens/tokens.css`, `registry/theme/wrld.css` | `WrldButton`, `WrldStatCard`, `WrldTopBar` | Reads Better Stack for its own status strip |
| WRLD.AI dashboard | `WRLDInc/CentralizeWRLD` | `registry/theme/wrld.css` | `WrldSidebar`, `WrldTopBar`, `WrldStatCard`, `WrldAgentList`, `WrldAgentDetail`, `WrldRunHistory`, `WrldHelpButton` | shadcn host |
| **calendar.wrld.tech** — Trafft booking site | this repo, [`integrations/trafft/`](../integrations/trafft/README.md) | `fonts/Ubuntu-*.ttf`, `fonts/UbuntuMono-Regular.ttf`, `assets/logos/wrld-tech-white.png` (dark theme) — hotlinked from wrld.design; tokens are inlined in `custom.css` | None — Trafft's Nuxt / Element Plus components themed through its own CSS variables | Custom CSS + JS pasted into the admin's Custom Code fields. A token change needs a re-paste; renaming a listed font or logo breaks the live booking site. Sub-brand wrld.tech. |
| **PulseWRLD** — public services status | `WRLDInc/publicServicesStatus-web` | `styles.css`, favicons, `wrld-mark-white.png` | `WrldTopBar`, `WrldEyebrow`, `WrldStatCard`; local stand-ins for a status pill and an uptime bar | Cloudflare Worker `pulsewrld` at <https://pulse.wrld.tech> (name decided 2026-09-06). Needs two new atoms — see below. |
| WRLD.Tel — business VoIP landing | `WRLDInc/wrld.tel` | `styles.css` (tokens + type + fonts), favicons, `wrld-mark-{black,white}.png` | Static HTML on the `wrld-tech` kit patterns: pill header, hero, card grid, closing CTA band, footer | Cloudflare Pages at https://wrld.tel; portal at dash.wrld.tel |

## Shared search endpoint

Every row above may also call the WRLD AI Search namespace endpoint
(`https://search.wrld.ai`) from the browser, which means its apex and preview
hosts must be in the endpoint's **authorized hosts**. Rules, the read-append-
write flow and the overlay spec are in [`AI_SEARCH_AGENTS.md`](AI_SEARCH_AGENTS.md).

| Consumer | Calls the endpoint | Origin in authorized hosts (checked 2026-12-26) |
| --- | --- | --- |
| wrld.tech | via its same-origin proxy `/api/ai-search`, which sends `Origin: https://wrld.tech` | `wrld.tech` (exact; the wildcards in the list do not match on preflight) |
| wrld.design | directly (assets-only Worker), `#aiDialog` | `wrld.design` (exact). The `*.wrldtech.workers.dev` wildcard does not match, so branch previews still show the unavailable state |
| WRLD.one, WRLD.AI dashboard | `WrldSearchDialog` from the registry | Not yet. `*.wrld.ai` is listed but does not match, so add each exact host when it adopts the dialog |

## Requested atoms

PulseWRLD needs two atoms that do not exist in the kit or the registry. They
are tracked in [issue #15 — Status pill and uptime bar atoms](https://github.com/WRLDInc/DesignSystem/issues/15) and belong in
`registry/ui/` with a mirrored `ui_kits/wrld-ai/` source, per CONTRIBUTING.

| Atom | Behaviour | Token rules |
| --- | --- | --- |
| `WrldStatusPill` | Dot + label. Six states: `operational`, `slow`, `degraded`, `outage`, `maintenance`, `unknown`. | Colour on the dot only, from `--wrld-status-*`. `unknown` renders a hollow dot, never grey-green. Hairline border, pill radius, mono surface. |
| `WrldUptimeBar` | 90 cells (configurable), one per day, hover tooltip with day, availability, worst state. | `null` days render hatched, not green — a figure is either measured or absent. Cells are 1px-gapped rectangles, radius 0 or 2, no gradients. |

Until they land, PulseWRLD carries local equivalents built on the same tokens
in `public/index.html`; the swap is a one-file change on their side.
