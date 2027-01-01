# The 2027 kit

The look the 2027 WRLD homepages share: a field of dots that draws the hero, a notched menu, client logo rows with
notes, a map key that filters what it names, a falling chevron that says there is more, a ruled services grid and a closing row of turning
blocks. Plain CSS and JavaScript, no framework and no dependencies.

See it working at [wrld.design](https://wrld.design/#new). The pattern for each piece, with its states and
accessibility notes, is in [`docs/KIT_2027.md`](../../docs/KIT_2027.md).

## What is here

| File | Holds |
| --- | --- |
| `kit.css` | Everything the marketing pages use. Generated, do not edit by hand. |
| `atlas.css` | The directory page: a pinned earth beside a searchable list. Use it instead of `kit.css`, not with it. Generated. |
| `chrome.css` | The menu and footer alone, for a site's other pages. Leave it off a page that loads `kit.css` or `atlas.css`; both already include it. Generated. |
| `js/` | One small file per behavior. Load `motion.js` first, the rest in any order, all with `defer`. |
| `footer.mjs` | The footer every WRLD site shares: its lists of links and its markup. Change a shared link here. |
| `logos/` | The profile and device marks the footer shows. |
| `icons.json` | The animated icons the kit uses, 24 px grid, 1.5 px stroke. Generated. |
| `icons.css` | How each icon moves on hover and keyboard focus. Load it beside any of the stylesheets above. Generated. |
| `astro/` | Menu, footer, lockup and icon as Astro components, for the sites built on Astro. |

| Script | Turns on |
| --- | --- |
| `motion.js` | Any `[data-motion-toggle]` button. Every other script asks it before moving. |
| `foot.js` | In the footer: the live word beside "System status", and the bug form where the WRLD Help widget is on the page. |
| `nav.js` | The menu panels, the notch that gathers the whole menu once the page scrolls, the phone drawer and the `.theme` button that switches light and dark. |
| `pixel.js` | `<canvas data-pixels>`: the dot field, the printed light hero, a mark drawn in dots, the falling chevrons. |
| `earth-data.js`, `earth.js` | `<canvas data-earth>` and the map key buttons, `[data-lit]`. |
| `dia.js` | `[data-dia]`: phrases that take turns, each with one sweep of color. |
| `brands.js` | Notes on the client logo rows. |
| `slabs.js` | The closing blocks. |
| `atlas.js` | Search and filters on the directory page. |

## Use it

```html
<link rel="stylesheet" href="https://wrld.design/colors_and_type.css">
<link rel="stylesheet" href="https://wrld.design/kits/2027/kit.css">
<link rel="stylesheet" href="https://wrld.design/kits/2027/icons.css">
<style>:root { --wrld-mark: url(https://wrld.design/assets/logos/wrld-mark-black.svg); }</style>

<div class="k27" data-cue="fall">
  <main>
    <section class="hero ground">
      <canvas class="px" data-pixels aria-hidden="true"></canvas>
      …
    </section>
  </main>
</div>

<script defer src="https://wrld.design/kits/2027/js/motion.js"></script>
<script defer src="https://wrld.design/kits/2027/js/pixel.js"></script>
```

- **Wrap the page in `class="k27"`.** Every rule sits under that wrapper, so the kit never restyles what is around it.
- **Set `--wrld-mark` on `:root`** to your copy of the starburst. The lockups and the menu art paint it as a mask.
- **Theme** follows `data-theme="light"` or `"dark"` on `<html>`, the same as the rest of the system.
- **Color comes from the tokens.** The kit reads `--wrld-mono-*` and `--wrld-accent-*`, or the unprefixed names, and
  only falls back to a value when a page has neither. Change the token and the kit follows.
- **Type and space follow the scale.** Text lands on the system's sizes and everything from 12 px up on the 4 px grid.
  Hero headlines are the one fluid size, 40 to 96 px.
- **One menu per site, one footer for all of them.** Keep the menu's links in one file. The footer's lists are in
  `footer.mjs`, so every WRLD site shows the same ones; a site adds only its own row, contact details and legal line. Inner
  pages load `chrome.css` and place the menu with `stick`. See
  [On every page of a site](../../docs/KIT_2027.md#on-every-page-of-a-site).
- **Icons are the animated ones.** Give the `svg` the class `la`, fill it from `icons.json` and load `icons.css`. In Astro
  use `astro/Icon.astro`. See [Icons](../../docs/KIT_2027.md#icons).
- **Production sites keep their own copy.** Copy this folder in whole and leave it unedited, so an update is a copy
  too. wrld.tech, WRLD.one and WRLD.AI each do this under `src/kit-2027/`.

## Rules that travel with it

1. **Motion has an off switch.** Anything that moves by itself for more than five seconds needs a visible
   `[data-motion-toggle]` button on the page (WCAG 2.2.2). With reduced motion on, the kit draws one still frame.
2. **Canvas is decoration.** Give it `aria-hidden="true"` and say the same thing in text.
3. **One sweep of color at a time.** Accents appear on interaction, on a live line, or in the sweep that changes a
   phrase. They are never a resting fill. `--wash: 1` (the printed light hero) is for wrld.tech, whose light hero already
   carries those colors.
4. **The project graph shows levels only.** No repository names and no private counts reach the page.

## Where the pieces come from

Each was rebuilt in plain CSS and JavaScript with WRLD's own colors, type and copy.

| Piece | After |
| --- | --- |
| Menu | [Navbar Section 2](https://21st.dev/@solaceui/components/navbar-section-2) by solaceui |
| Dot field | The background of "Pixel perfect Hero" by jahed, on 21st.dev |
| Taking turns | Text Word Flip by wensity, Flip Words by manuarora700, Dia Text by animbits |
| Solid buttons | [Shiny Button](https://21st.dev/@designali-in/components/shiny-button) by designali-in |
| Logo rows | [Customer brands](https://21st.dev/community/sites/customer.io) from Customer.io; Marquee by xevrion and Logo Marquee by grootstudio |
| WRLD.AI band | Dynamic Animated Hero Section by minhxthanh |
| Closing blocks | The closing section on baseten.co |
| Icons | [lucide-animated](https://lucide-animated.com) by pqoqubbw, MIT license, on [Lucide](https://lucide.dev) shapes, ISC license |
| Coastlines | [Natural Earth](https://www.naturalearthdata.com), public domain |
