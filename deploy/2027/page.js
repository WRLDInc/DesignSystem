// wrld.design/2027 only: the token key over the hero, the copy buttons, and the heavier demos, which load when the gallery comes near.
(() => {
  const all = (s, el = document) => [...el.querySelectorAll(s)], one = (s) => document.querySelector(s);

  /* ---------- copy ---------- */
  const said = one('[data-said]');
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-copy]'); if (!b) return;
    let ok = true; try { await navigator.clipboard.writeText(b.dataset.copy); } catch { ok = false; }
    const label = b.querySelector('span'), was = (b.was ??= label.textContent);
    label.textContent = ok ? 'Copied' : 'Press and hold to copy'; said.textContent = ok ? 'Copied to the clipboard' : 'Copying is blocked in this browser';
    clearTimeout(b.timer); b.timer = setTimeout(() => { label.textContent = was; said.textContent = ''; }, 1800);
  });

  /* ---------- the token key ----------
     Nothing here is written down twice: sizes, colors and radii are read from the page, then matched to the token that holds the same value. */
  const hero = one('.ds'), layer = one('[data-spec-layer]'), hint = one('[data-spec-hint]'), text = one('[data-spec-text]'), keys = all('[data-spec]'), rest = hint.textContent;
  const root = () => getComputedStyle(document.documentElement);
  const px = (v) => (/rem$/.test(v) ? parseFloat(v) * parseFloat(root().fontSize) : parseFloat(v));
  const probe = document.createElement('i'); probe.hidden = true; document.body.append(probe);
  const rgb = (v) => { probe.style.color = v; return getComputedStyle(probe).color; };
  const hex = (c) => '#' + c.match(/[\d.]+/g).slice(0, 3).map((n) => Math.round(n).toString(16).padStart(2, '0')).join('');
  const named = (list, value) => list.find(([, v]) => Math.abs(v - value) < 0.6)?.[0];
  const sizes = (kind, names) => names.map((n) => [`${kind}-${n}`, px(root().getPropertyValue(`--wrld-${kind}-${n}`).trim())]);
  const shade = (c) => { const n = ['fg', 'fg-muted', 'bg', 'border', 'accent-primary'].find((t) => rgb(`var(--wrld-${t})`) === c); return `${n ? n + ' ' : ''}${hex(c)}`; };
  const box = (el) => { const r = el.getBoundingClientRect(), h = hero.getBoundingClientRect(); return { x: r.left - h.left, y: r.top - h.top, w: r.width, h: r.height }; };
  const ink = (el) => { const range = document.createRange(); range.selectNodeContents(el); const r = range.getBoundingClientRect(), h = hero.getBoundingClientRect(); return { x: r.left - h.left, y: r.top - h.top, w: r.width, h: r.height }; };
  const add = (cls, r, label) => { const d = document.createElement('div'); d.className = cls; Object.assign(d.style, { left: `${r.x}px`, top: `${r.y}px`, width: r.w && `${r.w}px`, height: r.h && `${r.h}px` }); if (label) d.textContent = label; layer.append(d); return d; };
  const tag = (r, label, below) => { const t = add('t', { x: r.x, y: 0 }, label); t.style.left = `${Math.max(8, Math.min(r.x, hero.clientWidth - t.offsetWidth - 8))}px`; t.style.top = `${below ? r.y + r.h : r.y - t.offsetHeight}px`; };
  const mark = (r, label, below) => { add('o', r); tag(r, label, below); };

  const DRAW = {
    color([h1, lede, btn]) {
      const cs = getComputedStyle, main = cs(btn).getPropertyValue('--blue-fill').trim();
      return [[ink(h1), 'Headline', shade(cs(h1).color)], [ink(lede), 'Text', shade(cs(lede).color)], [box(btn), 'Main action', `${hex(rgb(main))}, accent-primary stepped down for white text`], [null, 'Page', shade(cs(one('.k27')).backgroundColor)]];
    },
    type([h1, lede, btn]) {
      const say = (el) => { const c = getComputedStyle(el); return `${c.fontFamily.split(',')[0].replace(/["']/g, '')} ${c.fontWeight}, ${Math.round(parseFloat(c.fontSize) * 10) / 10}px`; };
      return [[ink(h1), 'Headline', say(h1)], [ink(lede), 'Text', say(lede)], [box(btn), 'Button', say(btn)]];
    },
    space([h1, lede, btn, row]) {
      const S = sizes('space', [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 30]), a = box(h1), b = box(lede), c = box(row), d = box(btn), pad = parseFloat(getComputedStyle(btn).paddingLeft), size = (n) => `${named(S, n) ? named(S, n) + ' ' : ''}${Math.round(n)}px`;
      const next = box(btn.nextElementSibling), gap = next.y === d.y ? next.x - d.x - d.w : 0;
      add('gap', { x: d.x, y: d.y, w: pad, h: d.h }); add('gap', { x: d.x + d.w - pad, y: d.y, w: pad, h: d.h });
      if (gap) add('gap', { x: d.x + d.w, y: d.y, w: gap, h: d.h });
      const w = Math.min(ink(lede).w, 260);
      const strips = [['Headline to text', { x: a.x, y: a.y + a.h, w, h: b.y - a.y - a.h }], ['Text to buttons', { x: a.x, y: b.y + b.h, w, h: c.y - b.y - b.h }]];
      strips.forEach(([, r]) => add('gap', r));
      return [...strips.map(([n, r]) => [{ ...r, x: r.x + r.w, y: r.y + r.h / 2 + 11, w: 0, h: 0 }, n, size(r.h), 'bare']), [d, 'Button', `${size(pad)} each side${gap ? `, ${size(gap)} apart` : ''}`, 'below']];
    },
    radius([, , btn]) {
      const R = sizes('radius', ['sm', 'md', 'lg']), of = (el, side) => { const n = parseFloat(getComputedStyle(el)[side]); return `${named(R, n) ? named(R, n) + ' ' : ''}${n}px`; }, tab = one('.nav .tab'), list = [[box(btn), 'Buttons', of(btn, 'borderTopLeftRadius')], [null, 'Sections', '0, so rules meet square']];
      if (tab.offsetWidth) list.unshift([box(tab), 'Menu', of(tab, 'borderBottomLeftRadius'), 'below']);
      return list;
    },
  };
  const draw = (kind) => {
    layer.replaceChildren();
    keys.forEach((k) => k.setAttribute('aria-pressed', String(k.dataset.spec === kind)));
    hint.textContent = kind ? 'Read from the page as it is now. Press again to hide.' : rest;
    if (!kind) { text.textContent = ''; return; }
    const parts = [one('.ds h1'), one('.ds .lede'), one('.ds .btn'), one('.ds .row')], list = DRAW[kind](parts);
    list.forEach(([r, name, value, how]) => { if (!r) return; if (how === 'bare') tag(r, `${name}: ${value}`); else mark(r, `${name}: ${value}`, how === 'below'); });
    text.textContent = list.map(([, name, value]) => `${name}: ${value}.`).join(' ');
  };
  let now = '', wait = 0;
  keys.forEach((k) => k.addEventListener('click', () => draw((now = now === k.dataset.spec ? '' : k.dataset.spec))));
  addEventListener('resize', () => { cancelAnimationFrame(wait); wait = requestAnimationFrame(() => now && draw(now)); });
  addEventListener('wrld:theme', () => now && setTimeout(() => draw(now), 260)); // after the button's own color change

  /* ---------- demos that need the earth or the blocks ---------- */
  const near = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return; near.disconnect();
    for (const f of ['earth-data', 'earth', 'slabs']) { const s = document.createElement('script'); s.src = `/kits/2027/js/${f}.js`; s.async = false; document.head.append(s); }
  }, { rootMargin: '800px' });
  near.observe(one('.tiles'));
})();
