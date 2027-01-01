# The menu, footer and search on wrld.design

One copy of each, for every page of the site. Change a link here and it changes everywhere. The footer's lists are shared by
every WRLD site, so those links are in `kits/2027/footer.mjs`: change one there and copy the kit to the other sites.

| File | What it is |
| --- | --- |
| `header.html` | The menu: the bar, its panels, and the phone drawer |
| `footer.mjs` | What this site brings to the shared footer: its line, contact details, row of its own pages and legal line |
| `search.html` | The WRLD.AI search dialog that the menu's search button opens |
| `head.html` | The styles and scripts the reference pages need for the three above. The home page has its own head |

`scripts/build_site.mjs` puts them where a page has these markers, and stops when one is missing:

| Marker | Home page | `/system/`, `/styleguide/` and `/tinder/` |
| --- | --- | --- |
| `<!--SITE_HEAD-->` | not used | before `</head>` |
| `<!--SITE_HEADER-->` | inside the page's `.k27` wrapper | first in `<body>` |
| `<!--SITE_FOOTER-->` | inside the page's `.k27` wrapper | after the page's content |
| `<!--SITE_SEARCH-->` | last in `<body>` | last in `<body>` |

- On the reference pages the build wraps the menu and footer in the kit's `.k27` class and keeps the menu in view on scroll.
- The link to the page you are on gets `aria-current="page"`.
- Every link starts with `/` or `https://`, so it works from any page. Use the address that answers directly, such as `/system/`, not `/system`.
- These files are not published on their own.

The look is the 2027 kit's (`kits/2027/`, see `docs/KIT_2027.md`). The four links to `#foundations`, `#components`, `#brand` and
`#agents` are sections that `deploy/system/app.js` makes from the manifest's card groups.
