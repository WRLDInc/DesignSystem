# WRLD.Tech Design System

> **Modern minimalist. Dark/light monochromatic. Accents are interactive, never decorative.** The single source of truth for any WRLD-branded interface, deck, mock, or asset.

**Owner:** WRLD Inc. (DBA WRLD Tech Co.) **Maintainer:** Ridgeway Lawrence — Lead Dev & Design | Founder **Source of truth:** [github.com/WRLDInc/DesignSystem](https://github.com/WRLDInc/DesignSystem)

---

## What this is

A Claude-readable design system that bundles brand briefs, design tokens, fonts, logos, sample slides, and per-product UI kits. Use it to make any new artifact (mock, slide, prototype, production component) look unmistakably WRLD without having to reverse-engineer the brand.

## Sources used to build this

| Source | What we pulled |
| --- | --- |
| `github.com/WRLDInc/DesignSystem` (main) | `tokens/tokens.css`, `tokens/tokens.json`, `styleguide/index.html`, all SVG logo lockups (mark + wordmark + per-sub-brand), favicons, the master brand brief `brand/CLAUDE.md`, and per-sub-brand briefs (wrld-tech, wrld-host, wrld-design, wrld-ai, wrld-services). |
| Uploaded fonts | Montserrat (variable), Ubuntu Light/Regular/Medium/Bold, Ubuntu Mono Regular/Bold. |
| Uploaded logos | `cr-wrld-tech-black.png`, `cr-wrld-tech-white.png`, `wrld-logo-dark-bg.png`, `WRLD_logo_dark-color-Master.png` — preserved as PNG fallbacks alongside the SVG set. |
| `wrld.host/brand` (referenced) | Not crawled — content reflected via the brand briefs above. Refresh on next pass if Ridgeway publishes a public web version. |

---

## Entity map

WRLD is a federation of brands under one parent. Names matter.

| Name | Kind | Use when |
| --- | --- | --- |
| **WRLD Inc.** | Legal entity | Contracts, MSAs, SOWs, compliance |
| **WRLD Tech Co.** | DBA / operating brand | Proposals, invoices, business comms |
| **WRLD.Tech** | Flagship property | Primary website, cross-service marketing |
| **WRLD.Host** | Hosting platform | cPanel/WHM hosting, domains, SSL, dedicated servers; billing and provisioning for WRLD.Tel |
| **WRLD.Design** | Design services | Web design + dev proposals, brand decks |
| **WRLD.One** | Unified platform (emerging) | Reserved — confirm scope before externalizing |
| **WRLD.AI** | AI assistant product | Business AI, Copilot agents, automations |
| **WRLD.Services** | MSP / managed IT | IT management, network security, cloud, backup |
| **WRLD.Support** | 24/7 support | Technical support, troubleshooting, SLA |
| **WRLD.Press** | WordPress premium | WP plugins, premium hosting for WP clients |
| **WRLD.Tel** | UCaaS / VoIP front door | VoIP lead gen and platform logins. Commercial plumbing runs through WRLD.Host |
| **WRLD.Dev** | Preview / staging | Working build of the WRLD.Tech homepage. Internal reference only, never linked client-facing |

**Naming rules.** `WRLD` is always uppercase and the descriptor is always capitalized in displayed text, for every brand: `WRLD.Tech`, `WRLD.Host`, `WRLD.One`, `WRLD.Design`, `WRLD.Dev`, `WRLD.AI`, `WRLD.Services`, `WRLD.Support`, `WRLD.Press`, `WRLD.Tel`. Always keep the dot. Never "Wrld", "wrld" or `WRLD.tech`. Machine-readable strings stay lowercase: URLs, `href` values, email addresses, DNS records, package names and code. Link text is `WRLD.Host` even when the `href` is `https://wrld.host`.

## Mission, vision, values

- **Mission.** Provide clients the most proficient technology-focused solutions to expedite and streamline their growth.
- **Vision.** Be the leading technology partner for businesses leveraging modern tools to unlock productivity, efficiency, growth.
- **Values.** Move with urgency · Innovation at the edge · Foundational integrity · Excellence measured by action · Collaboration and humility.

## Taglines

- Primary: **"Your Strategic Partner in Technology and Business Growth."**
- Descriptor: *WRLD · Tech · Design · Support — SMB Business Technology, Automation and AI Solutions.*
- Short: *Tech that moves with you.*

---

## Content fundamentals

### Voice (constant)

**Confident, direct, and warm.** A knowledgeable friend who happens to be a technologist. Authoritative but never condescending. Always explains the *why* alongside the *how*.

| We are | We are not |
| --- | --- |
| Confident, knowledgeable | Arrogant or condescending |
| Approachable, human | Slangy or overly casual |
| Direct, clear | Blunt or cold |
| Proactive, forward-looking | Passive, wait-and-see |
| Honest about trade-offs | Overselling, "10x", "revolutionary" |
| Technical when needed | Jargon-heavy by default |
| Urgency-driven | Panicky, alarmist |
| Partner-minded | Vendor-like, transactional |

### Tone dial (by product)

| Product | Warmth | Formality | Technicality | Urgency |
| --- | --- | --- | --- | --- |
| WRLD.Tech (flagship) | High | Medium | Low | Low |
| WRLD.Host | Medium | Low–Med | Med–High | Medium |
| WRLD.Design | High | Medium | Low–Med | Low |
| WRLD.AI | High | Medium | Low–Med | Medium |
| WRLD.Services / Support | Medium | Medium | Med–High | Med–High |

### Casing & typography in copy

- Sentence case for headings and buttons. **Not** Title Case Like This. Not ALL CAPS as a default — caps are reserved for the wordmark, eyebrow labels, and `h6`-level micro-headings.
- Use the brand's tall, ultra-tracked uppercase treatment (`letter-spacing: 0.28em`) for the WRLD wordmark when rendering it as type, never for body.
- Numbers: spell out one through nine, numerals 10+, always numerals for specs (`24/7`, `99.99%`, `512GB`).

### Pronouns & directness

- Use **"we"** for WRLD, **"you"** for the client. We never say "the client" or "the user" in client-facing copy.
- Active voice always. *"We detected an issue."* — never *"An issue was detected."*
- Contractions are fine: *we're*, *you'll*, *don't*.
- No hedging. *"We believe we can"* → *"We will."* (Unless honestly uncertain — say so plainly.)
- Short paragraphs (2–3 sentences) in client-facing comms.

### Emoji & ornamentation

**No emoji** in product UI, marketing pages, decks, or proposals. WRLD never uses emoji as iconography. The internal brand brief permits ✅ / ⚠️ / ❌ in *internal docs only* (e.g., the AI-claims policy table) — never in client-facing surfaces.

### Vibe

**Quietly premium.** Confident-without-shouting. Reads more like a high-end consultancy than a bargain MSP — but technical enough that a developer respects it.

### Examples — on-brand vs off-brand

| ✅ On-brand | ❌ Off-brand |
| --- | --- |
| "Your strategic partner in technology and business growth." | "We're the BEST IT company in Dallas! 🚀" |
| "Hosting chosen deliberately. Fast by default. No noisy neighbors." | "Unlimited hosting with FREE everything, sign up now!" |
| "Agents tuned by humans who know your operations." | "Revolutionary AI that 10x's your team overnight." |
| "Start a conversation." | "Buy now / Click here / Limited time!" |
| "We detected an SSL renewal issue and rotated the cert." | "An SSL issue may have been detected by our system." |

### Avoid (anti-patterns)

- *"IT guy"*, *"tech support"*, *"call us when it breaks"*. We are explicitly not break-fix.
- Enterprise-coded language: *"Fortune 500"*, *"hyperscale"*, unless literally accurate.
- Sci-fi AI tropes: *"revolutionary"*, *"game-changing"*, *"sentient"*, glowing-brain imagery.
- Comparing competitors by name. Lead with WRLD's philosophy.
- "Unlimited" anything without an asterisk.

---

## Visual foundations

### Aesthetic

**Modern minimalist, monochromatic, dark/light dual-mode.** Static surfaces stay grayscale, with `#0a0a0a` as the near-black anchor in light mode and `#fafafa` as the near-white anchor in dark mode. Negative space is generous. Geometry is precise. The system reads as confident, technical, quietly premium — never busy, never "tech-bro neon".

### Color

- Static surfaces are 100% monochromatic. No gradient hero backgrounds. No accent fills behind cards.
- The three legacy accents — `#007fee` (primary blue), `#00adee` (sky), `#EE9300` (warm) — are **interactive only**. They appear on hover glows, focus rings, motion sweeps, and brand-touching elements (the wordmark, the logo, primary CTAs).
- Per-product accent weighting: WRLD.Tech → `#007fee`. WRLD.Host → `#00adee` (cooler, more technical). WRLD.AI → `#00adee` (signal/intelligence). Commerce moments anywhere → `#EE9300`.
- Status colors (`success #10b981`, `warning #f59e0b`, `danger #ef4444`, `info #3b82f6`) are system semantic, not brand. Use them on alerts/health, not on marketing surfaces.

### Type

- **Display / headings:** Montserrat, weight 500–700, `letter-spacing: -0.02em`, line-height \~1.05–1.2.
- **Body:** Ubuntu, weight 300–500, body line-height 1.6.
- **Mono:** Ubuntu Mono, weights 400/700 (replaces the brief's "JetBrains Mono", which is not bundled and is no longer used in the font stacks).
- **Eyebrow labels & tall wordmark:** uppercase Montserrat with `letter-spacing: 0.12em` (eyebrow) or `0.28em` (wordmark-as-type).

### Spacing

4px base. Scale: `4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 120`. Sections breathe — minimum vertical rhythm of 64px between major hero blocks.

### Backgrounds

- Solid mono surfaces are the default. `--bg`, `--bg-subtle`, `--bg-muted` cover 99% of cases.
- **No** stock photography. **No** AI-generated imagery in the showcase.
- Repeating textures and full-bleed gradients are off-brand. Geometry, rules, dot-grids, and the starburst mark are the canonical visual ornaments.
- Subtle dot-grid or hairline ruled overlays (`rgb(0 0 0 / 0.04)` light · `rgb(255 255 255 / 0.06)` dark) are acceptable for technical surfaces (dashboards, infrastructure pages).

### Animation

- Durations: 120ms (micro), 200ms (default), 320ms (emphasis), 600ms (reveal).
- Easings: `cubic-bezier(0.2, 0.8, 0.2, 1)` standard · `cubic-bezier(0.4, 0, 0.2, 1)` enter · `cubic-bezier(0.4, 0, 1, 1)` exit · `cubic-bezier(0.83, 0, 0.17, 1)` precise.
- **Tight, precise** — never bouncy, springy, or playful. WRLD does not use overshoot.
- Honor `prefers-reduced-motion: reduce` — collapse all durations to 1ms.

### Hover states

- Default: text shifts to `--accent-primary`, with a subtle `0 10px 40px -8px` accent-tinted shadow lift on cards and buttons.
- WRLD wordmark hover cycles a glow through `#007fee → #00adee → #EE9300`.
- Buttons: background fills with `--fg`, text inverts. Borders strengthen one step.
- Links: underline thickness stays 1px; color shifts to `--accent-primary`.

### Press states

- 1–2px translateY down, no shadow. No color change beyond removing hover-state lift. We never use the "shrink-on-press" pattern (off-brand, too playful).

### Focus rings

- 3px outset ring at `rgb(var(--accent-primary-rgb) / 0.28)` light, `0.40` dark. Never blurred. Always visible — accessibility-first.

### Borders

- Hairline (1px) is the workhorse. Standard (2px) for emphasis. Emphasis (3px) only on selected/active states.
- Border color: `--border` (mono-200 light / mono-800 dark). On hover: `--border-strong`.

### Shadows

- **Static (neutral):** `xs / sm / md / lg` with neutral black-alpha. Light-mode alphas 0.04–0.10; dark mode 0.30–0.55.
- **Interactive (tinted):** `--shadow-accent-primary / -secondary / -warm` — only appear on hover/focus, never static.
- No inner shadows on cards. No glow-around-everything.

### Radii

- `0` (sharp), `4` (inputs), `8` (cards), `12` (modals), `9999` (pills). **Sharp or 4px is preferred.** Avoid 16+ radii — too soft for the brand.

### Cards

- Border: 1px hairline `--border`. Background: `--bg-elevated`. Radius 8px. Padding 24px+.
- Resting shadow: none or `--shadow-xs`. On hover: `--shadow-md` plus the accent-tinted shadow if interactive.
- Never: rounded corners with a colored left-border accent (off-brand cliché).

### Layout rules

- One hero element per view. No visual competition.
- Max content width 1280px. Hero copy max-width \~640px.
- Grids you can feel — 12-col on desktop, 4-col on mobile, 24px gutter default.
- Sticky chrome: minimal. Top nav at 64px height max.

### Transparency & blur

- Avoid glassmorphism as primary chrome. A subtle `backdrop-filter: blur(12px)` on a sticky nav at 80% bg-alpha is acceptable. Floating buttons / cards do not use glass.

### Imagery vibe

- When photography is unavoidable: cool, technical, b&w or low-saturation. No warm sunset gradients. No people-pointing-at-screens stock.
- **Geometry beats illustration.** Diagrams, dot-grids, the starburst mark, network topology — these are the brand's visual vocabulary.

---

## Iconography

### Approach

WRLD does **not** ship a custom icon font. Iconography is sparse — the brand favors typography and whitespace over icon-rich UI. When icons are used, they need to feel like the rest of the system: precise, monochrome, geometry-driven.

### What we use

1. **The starburst mark** is the hero. The authentic artwork is raster — `assets/logos/wrld-mark-master.png` and its black/white siblings; the old parametric SVG set is retired. It does double duty as logo, favicon (`logos/favicons/`), and ornamental geometric element. Never substitute a circle, disc, or gear.
2. **Lockups** — the WRLD.TECH lockup ships as black/white PNGs (`assets/logos/wrld-tech-{black,white}.png`). Every other lockup is a *recipe* (mark + Montserrat WRLD + uppercase sub-label), not a separate asset.
3. **Lucide** as the working icon set (CDN: `https://unpkg.com/lucide@latest`). Stroke-based, geometric, monochrome — matches brand DNA. Substituted because the design-system repo doesn't (yet) ship a curated icon set. **Flagged for the maintainer** — see "Open questions" below.
4. **Emoji are not used.** Never as iconography in product, marketing, slides, or proposals.
5. **Unicode arrows / glyphs** (→, ↗, ✕, ⌘) are acceptable inline within UI labels and are preferred over importing a stroke icon for one-off use.

### Iconography rules

- Stroke weight 1.5px at 24px size (Lucide default). Round line caps + joins.
- Color: `currentColor` always. Never tinted.
- Size scale: 16, 20, 24, 32. 24 is default.
- No filled variants for primary UI. Filled only for status badges (success/warning/danger).

### Files

- `assets/logos/wrld-mark-{master,black,white}.png` — starburst alone (original artwork).
- Lockups are a live-markup recipe — mark + Montserrat **WRLD** + uppercase sub-label (see the styleguide Logos section).
- `assets/logos/wrld-tech-{black,white}.png` — WRLD.TECH lockup with blue rule (original artwork).
- `assets/logos/favicons/` — full starburst favicon set: 16–512 PNGs, `favicon.ico`, `apple-touch-icon.png`, both `android-chrome-*.png` icons, and `site.webmanifest` (consumed by the styleguide, preview, and UI-kit pages; `deploy/index.html` uses the mirrored root `logos/favicons/` tree). Never the old circular disc.
- `assets/logos/wrld-tech-{black,white}.png` and `wrld-mark-master.png` — uploaded PNG references, preserved as fallbacks.

---

## Index — what's where

```
WRLD.Tech Design System/
├── README.md                         ← you are here
├── SKILL.md                          ← Claude Code skill manifest
├── CLAUDE.md                         ← how Claude works in this repo: TypeSafe review and triage
├── .claude/settings.json             ← project-scope Claude Code config: TypeSafe plugin + marketplace
├── colors_and_type.css               ← drop-in tokens + semantic styles + @font-face
├── fonts/                            ← Montserrat + Ubuntu (Light/Regular/Medium/Bold) + Ubuntu Mono
├── tokens/
│   ├── tokens.css                    ← canonical full token suite (mirrors upstream repo)
│   └── tokens.json                   ← platform-agnostic JSON copy
├── styleguide/
│   └── index.html                    ← upstream interactive reference, viewable as-is
├── styles.css                        ← global entry: @imports tokens + colors_and_type
├── assets/logos/
│   ├── favicons/                     ← starburst PNG/ICO + touch/Android icons + site.webmanifest
│   └── *.png                         ← authentic artwork: mark master + black/white, WRLD.TECH lockups
├── preview/                          ← Design System tab cards (one HTML file each)
├── ui_kits/
│   ├── wrld-tech/                    ← flagship marketing site UI kit
│   └── wrld-ai/                      ← AI product / dashboard UI kit
├── registry/                         ← 21st.dev registry: self-contained TSX ports of the kits + demos
│   ├── manifest.json                 ← what publishes where, and the stable component refs
│   ├── theme/wrld.css                ← GENERATED shadcn / Tailwind v4 theme (:root + .dark)
│   ├── ui/                           ← atoms: button, eyebrow, lockup, help button, stat card, top bar, run history, agent list
│   └── blocks/                       ← sections: hero, CTA, values strip, services grid, footer, sidebar, agent detail, header
├── kits/2027/                        ← the 2027 homepage kit: dot field, menu, logo rows, map key, falling chevron (plain CSS + JS)
├── wrangler.jsonc                    ← Cloudflare Worker config for wrld.design
├── deploy/                           ← web-root overlay: landing page, 404, _headers, robots
├── deploy/tinder/                    ← the design swipe deck page at wrld.design/tinder (static)
├── workers/tinder/                   ← its vote API: a second Worker + D1 on wrld.design/tinder/api/* (see its README)
├── partials/                         ← the one menu, footer and search every wrld.design page gets at build time
├── scripts/build_site.mjs            ← assembles the published dist/ (allowlist + link check)
├── scripts/build_21st_theme.mjs      ← generates registry/theme/wrld.css from tokens/tokens.css
├── scripts/publish_21st.mjs          ← manifest-driven publisher for the 21st.dev team library
├── docs/CLOUDFLARE_DEPLOY.md         ← how wrld.design is built and deployed
├── docs/KIT_2027.md                  ← the 2027 kit's components: states, options, accessibility
├── docs/DESIGN_CRITIQUE_2027.md      ← critique and system audit behind the 2027 pages
├── docs/DEPLOYMENT_REQUIREMENTS.md   ← what every public WRLD site ships with (HubSpot embed) + baseline log
└── docs/21ST_PUBLISHING.md           ← how components reach the 21st.dev team library
```

## Published at WRLD.Design

This repo is deployed to <https://wrld.design> on Cloudflare Workers with
Static Assets, built by Workers Builds on every push to `main`. Consumers
link the token files directly from that origin (CORS is open):

```html
<link rel="stylesheet" href="https://wrld.design/styles.css">
```

`npm run build` assembles the publishable subset into `dist/` and fails if
any published file references an asset that didn't make it. `npm run serve`
previews the result. Full setup, the exact dashboard build settings, and the
runbook are in [`docs/CLOUDFLARE_DEPLOY.md`](docs/CLOUDFLARE_DEPLOY.md).

Every public WRLD site, this one included, must meet the deployment
requirements in [`docs/DEPLOYMENT_REQUIREMENTS.md`](docs/DEPLOYMENT_REQUIREMENTS.md)
(currently: the HubSpot embed code). The same file is the deployment baseline
log, one row per site.

### Agent-readable surfaces

The origin is meant to be read by agents as well as people, and says so:

| Surface | Path | Standard |
| --- | --- | --- |
| Content signals (`search=yes, ai-input=yes, ai-train=yes`) | [`/robots.txt`](https://wrld.design/robots.txt) | [contentsignals.org](https://contentsignals.org/) |
| LLM overview | [`/llms.txt`](https://wrld.design/llms.txt) | [llmstxt.org](https://llmstxt.org/) |
| API catalog + `Link` headers on `/` | [`/.well-known/api-catalog`](https://wrld.design/.well-known/api-catalog) | RFC 9727, RFC 8288 |
| OpenAPI description of the static surface | [`/openapi.json`](https://wrld.design/openapi.json) | OpenAPI 3.1 |
| Agent skill + discovery index (digest generated at build) | [`/SKILL.md`](https://wrld.design/SKILL.md), [`/.well-known/agent-skills/index.json`](https://wrld.design/.well-known/agent-skills/index.json) | Agent Skills Discovery v0.2.0 |
| Agent registration and credential guidance | [`/auth.md`](https://wrld.design/auth.md) | Auth.md |
| Protected resource metadata (authorization servers, `agent_auth`) | [`/.well-known/oauth-protected-resource`](https://wrld.design/.well-known/oauth-protected-resource) | RFC 9728 |
| Login design guidelines for agents building a WRLD surface | [`docs/LOGIN_DESIGN.md`](docs/LOGIN_DESIGN.md) | — |
| Quote and agreement guidelines (printable framework, client documents) | [`docs/QUOTE_DESIGN.md`](docs/QUOTE_DESIGN.md) | — |
| AI Search, MCP and agents guideline (namespaces, endpoints, overlay spec, web rules) | [`docs/AI_SEARCH_AGENTS.md`](docs/AI_SEARCH_AGENTS.md) | Cloudflare AI Search, MCP |
| MCP client registration for the WRLD search endpoint | [`.mcp.json`](.mcp.json) | MCP (Streamable HTTP) |

Re-run the readiness scan after any change to these (`POST https://isitagentready.com/api/scan` with
`{"url": "https://wrld.design"}`); the expected results are listed in
[`docs/CLOUDFLARE_DEPLOY.md`](docs/CLOUDFLARE_DEPLOY.md).

### Search, MCP and agents

Every WRLD property gets search, answers and an agent tool from **one Cloudflare
AI Search namespace endpoint**, `https://search.wrld.ai` (`/search`,
`/chat/completions`, `/mcp`), which merges the wrld.tech crawl and the
help.wrld.tech docs. wrld.design uses it too: the search button in the pill nav
(⌘K) opens the **WRLD.AI overlay** — the same dialog wrld.tech ships, called
straight from the browser because this Worker is assets-only.

| What | Where |
| --- | --- |
| The guideline: inventory, namespace rules, public vs private, the overlay spec, Agents SDK, web rules and metadata | [`docs/AI_SEARCH_AGENTS.md`](docs/AI_SEARCH_AGENTS.md) |
| Annotated reference cards (`/system#agents`) | [`preview/agents-search-overlay.html`](preview/agents-search-overlay.html) · [`preview/agents-answer.html`](preview/agents-answer.html) · [`preview/agents-discovery.html`](preview/agents-discovery.html) |
| React / shadcn components | [`registry/ui/wrld-search-trigger.tsx`](registry/ui/wrld-search-trigger.tsx) · [`registry/blocks/wrld-search-dialog.tsx`](registry/blocks/wrld-search-dialog.tsx) |
| Reference Cloudflare McpAgent to build from | [`agents/wrld-search-agent/`](agents/wrld-search-agent/) |
| The static implementation | [`deploy/index.html`](deploy/index.html) (`#searchBtn`, `#aiDialog`), [`deploy/home/search.js`](deploy/home/search.js), [`deploy/home/search.css`](deploy/home/search.css) |

### Quotes and agreements

Client quotes, managed services agreements and SOWs share one printable
framework: `wq-` blocks on the `--wrld-*` tokens, US Letter sheets, a running
head that carries the client's mark, one inverted total band, and signatures
for both parties. Paper is monochrome; the lockup carries the colour.

| What | Where |
| --- | --- |
| The guideline: anatomy, block reference, tokens, copy rules, producing a client document | [`docs/QUOTE_DESIGN.md`](docs/QUOTE_DESIGN.md) |
| Framework stylesheet | [`templates/quote/quote.css`](templates/quote/quote.css) |
| Reference agreement (seven sheets) and one-page tiered quote, sample client | [`templates/quote/index.html`](templates/quote/index.html) · [`templates/quote/tiered.html`](templates/quote/tiered.html) |
| Annotated card (`/system#documents`) | [`preview/documents-quote.html`](preview/documents-quote.html) |
| React / shadcn port for portals and proposal links | [`registry/blocks/wrld-quote.tsx`](registry/blocks/wrld-quote.tsx) |

Real client documents are produced from the template outside this repo; client
names, contacts and pricing never land in a public tree.

## Component registry (21st.dev)

Every UI-kit component also ships as a **self-contained TypeScript port** under
`registry/`, published to the WRLD team library on [21st.dev](https://21st.dev)
so any WRLD or client project on React can install it with the shadcn CLI.
The registry follows the rules 21st enforces: one component file plus one demo,
every import declared in `package.json`, and portable tokens — each file resolves
`--wrld-*` first, then the host's shadcn / Tailwind v4 theme (`--color-*`), then
the WRLD light-mode literal, so a component looks right in the 21st preview, in a
stock shadcn app, and on a page that links `tokens.css`.

| What | Where | Command |
| --- | --- | --- |
| Install a component | any React project | `npx @21st-dev/cli add @ridgelawrence/wrld-button` — see [`docs/21ST_PUBLISHING.md`](docs/21ST_PUBLISHING.md) for the shadcn `components.json` registry setup |
| Apply the WRLD theme to shadcn | `globals.css` | paste [`registry/theme/wrld.css`](registry/theme/wrld.css) (also served at `https://wrld.design/registry/theme/wrld.css`) |
| Preview locally before publishing | `registry/.renders/` | `npm run registry:render` |
| Publish or revise the library | 21st.dev, library `wrld-tech` | `npm run registry:publish` (Studio review) · `-- --auto` (headless) |
| Regenerate the theme after a token change | `registry/theme/wrld.css` | `npm run registry:theme` (CI fails if it is stale) |

`registry/manifest.json` is the source of truth for names, slugs, descriptions,
tags and the stable `component:<id>` refs the publisher writes back; commit it
after every publish so the next run revises instead of colliding. Publishing needs
a **team** API key in `API_KEY_21ST` — never in the repo. The full runbook, the
exit-code table and the CI workflow are in
[`docs/21ST_PUBLISHING.md`](docs/21ST_PUBLISHING.md).

## Components

React components compiled into `_ds_bundle.js` and exposed on `window.WRLDTechDesignSystemRemix_6276ea`. Import in card/DC HTML via `const { Button } = window.WRLDTechDesignSystemRemix_6276ea`.

**Shared**
- `Lockup` — canonical mark + wordmark + optional sub-brand label.

**wrld-tech** (marketing UI kit)
- `Header` — sticky nav with animated submenu + traveling underline.
- `Hero` — display headline + lede + CTA row.
- `Eyebrow` — uppercase letter-spaced label above headings.
- `Button` — primary / secondary / ghost / warm, hover-only accents.
- `ServicesGrid` — grid of sub-brand service cards.
- `ValuesStrip` — numbered values strip.
- `CTA` — closing call-to-action band.
- `Footer` — link columns + lockup + legal line.

**wrld-ai** (dashboard UI kit)
- `Sidebar` — dashboard left nav.
- `TopBar` — title + subtitle + primary action.
- `StatCard` — single KPI tile with signed delta.
- `AgentList` — selectable list of agents.
- `AgentDetail` — detail pane for one agent + run history.
- `RunHistory` — chronological list of agent run outcomes.

Each of these has a typed, self-contained port in `registry/ui` or
`registry/blocks` (prefixed `Wrld`, e.g. `WrldButton`), which is what the
21st.dev team library serves. Change the kit and the port together.

## Caveats & open questions

- **Icon set.** Lucide is substituted via CDN until WRLDInc/WRLD_Iconibrary publishes a curated set. Pull that repo in on a future revision.
- **wrld.host/brand crawl.** Not fetched in this pass. Re-fetch and reconcile when the public brand site is canonical.
