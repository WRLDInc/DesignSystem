// Pixel field, after the background of "Pixel perfect Hero" by jahed: a fine grid that ripples outward from one point, then shimmers.
// Colours come from CSS and follow the theme: --px (quiet, four parts) and --px2 (one part).
//   data-x, data-y  (0 to 1) say where the ripple, or the mark, is centred; --at-x and --at-y do the same from CSS, for a layout that moves it, and also take pixels (a negative one counts from the far edge).
//   --wash: 1   prints the light hero's old gradient as a halftone instead: --px2, --px3 and --px4 dots, larger where the light was stronger.
//   data-mark   (a URL) draws that mark in the middle of the field, dot by dot, and turns it slowly. Dots under the pointer swell and take --px2.
//               --mark-r is the mark's radius and --px-mark its colour. data-signal sends a ring of --px2 outward along the arms.
//               <button data-ring="0 .4" aria-pressed="false"> in the same section lights that part of the radius, so a key can name the mark's layers.
//   data-fall   (on the canvas or the page root's data-cue="fall") sends a chevron of dots down the middle and off the bottom edge.
(() => {
  const still = window.WRLD_STILL || matchMedia('(prefers-reduced-motion: reduce)'), frozen = new URLSearchParams(location.search).has('still');
  // The gradient, light by light: colour, centre, reach and strength. Same numbers as .ground in css/tight.css.
  const LIGHTS = [[1, 0.5, 0.52, 0.52, 0.66, 0.3], [1, 0, 0, 0.5, 0.6, 0.16], [2, 0.74, 0.24, 0.38, 0.52, 0.46], [3, 0.39, 0.92, 0.44, 0.58, 0.34]];
  // A mark as a polar table: how much ink there is at each distance and angle. Turning it is then one addition per dot.
  const RINGS = 72, STEPS = 1080, SIZE = 480;
  const polar = (img) => {
    const c = document.createElement('canvas'); c.width = c.height = SIZE;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, SIZE, SIZE);
    const px = x.getImageData(0, 0, SIZE, SIZE).data, ink = new Float32Array(RINGS * STEPS);
    for (let r = 0; r < RINGS; r++) for (let a = 0; a < STEPS; a++) {
      let sum = 0;
      for (const q of [0.25, 0.75]) { const d = ((r + q) / RINGS) * SIZE / 2, t = ((a + 0.5) / STEPS) * Math.PI * 2; sum += px[(Math.round(SIZE / 2 + d * Math.sin(t)) * SIZE + Math.round(SIZE / 2 + d * Math.cos(t))) * 4 + 3] || 0; }
      ink[r * STEPS + a] = sum / 510;
    }
    return ink;
  };
  document.querySelectorAll('canvas[data-pixels]').forEach((cv) => {
    const ctx = cv.getContext('2d'), rand = (a, b) => a + Math.random() * (b - a);
    let groups = [], colours = [], W = 0, H = 0, raf = 0, last = 0, seen = true, count = 0, clock = 0, wash = false, ink = null, cells = [], turn = 0, at = null, band = null, markColour = '';
    const falls = () => 'fall' in cv.dataset || cv.closest('[data-cue]')?.dataset.cue === 'fall';
    const css = () => { const s = getComputedStyle(cv), v = (n) => s.getPropertyValue(n).trim(); colours = ['--px', '--px2', '--px3', '--px4'].map((n) => v(n) || v('--px2')); markColour = v('--px-mark') || s.color; return v('--wash') === '1'; };
    const paint = () => {
      ctx.clearRect(0, 0, W, H);
      groups.forEach((g, c) => { ctx.fillStyle = colours[c]; for (const p of g) if (p.s > 0.05) { const o = 1 - p.s / 2; ctx.fillRect(p.x + o, p.y + o, p.s, p.s); } });
      if (ink) mark();
      if (falls()) chevron();
    };
    const mark = () => {
      const top = cv.markGap * 0.84, arms = +cv.dataset.arms || 18, grow = Math.min(1, count / (Math.hypot(W, H) * 0.5)), signal = 'signal' in cv.dataset && !still.matches && !frozen, wave = signal ? ((clock % 5200) / 3600) * 1.25 : 9, blue = [];
      ctx.fillStyle = markColour;
      for (const c of cells) {
        let a = Math.floor((c.a + turn) * STEPS) % STEPS; if (a < 0) a += STEPS;
        const near = at ? Math.max(0, 1 - Math.hypot(c.x - at[0], c.y - at[1]) / 120) : 0, lit = band ? +(c.r >= band[0] && c.r < band[1]) : 0, hit = band ? 0 : Math.max(0, 1 - Math.abs(c.r - wave) / 0.16);
        const fold = ((c.a + turn) * arms) % 1, shade = (0.42 + 0.58 * fold) * (0.5 + 0.5 * c.r); // each arm runs dark to light, like a pleat
        const s = Math.min(top, ink[c.ring * STEPS + a] * top * Math.min(1, Math.max(0, grow * 1.6 - c.r * 0.6)) * Math.min(1, shade + 0.55 * near + 0.3 * hit + 0.4 * lit));
        if (s < 0.5) continue;
        if (lit || near * 1.5 > c.k || hit > c.k) { blue.push(c.x - s / 2, c.y - s / 2, s); continue; }
        ctx.fillRect(c.x - s / 2, c.y - s / 2, s, s);
      }
      ctx.fillStyle = colours[1];
      for (let i = 0; i < blue.length; i += 3) ctx.fillRect(blue[i], blue[i + 1], blue[i + 2], blue[i + 2]);
    };
    // Two chevrons, 90px apart, every 4.2 seconds. Each dot sits on the field's own grid and swells as the V passes over it.
    const chevron = () => {
      const g = cv.gap, half = Math.min(104, W * 0.24), cx = Math.round(W / 2 / g) * g, floor = cv.floor, from = floor - 250, t = still.matches || frozen ? 0.6 : (clock % 4200) / 2900;
      if (t > 1) return;
      const y0 = from + t * 350;
      ctx.fillStyle = colours[1];
      for (let dx = -half; dx <= half; dx += g) {
        const x = Math.round((cx + dx) / g) * g, tip = y0 - Math.abs(dx) * 0.55;
        for (const back of [0, 56]) for (let y = Math.ceil((tip - back - 20) / g) * g; y < tip - back + 20; y += g) {
          if (y < from - 60 || y > floor) continue;
          const near = 1 - Math.abs(y - tip + back) / 20, edge = Math.min(1, (half + g - Math.abs(dx)) / 32) * Math.min(1, (y - from + 60) / 90), s = 6.4 * near * edge * (back ? 0.62 : 1);
          if (s > 0.4) ctx.fillRect(x + 1 - s / 2, y + 1 - s / 2, s, s);
        }
      }
    };
    const init = () => {
      cancelAnimationFrame(raf);
      const key = cv.parentElement.querySelector('.base .key'), r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), gap = (cv.gap = r.width < 700 ? 7 : r.width > 1900 ? 10 : 8);
      if (!r.width || r.height > 4000) return; // over 4000 the stylesheet is missing, and the canvas would grow without end
      W = r.width; H = r.height; cv.floor = W < 760 && key ? key.getBoundingClientRect().top - r.top - 4 : H; // on a phone the map key spans the width, so the chevron stops above it
      cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
      const at = (axis, size) => { const raw = getComputedStyle(cv).getPropertyValue('--at-' + axis).trim(), n = parseFloat(raw); return /px$/.test(raw) ? (n < 0 ? size + n : n) : size * ([n, parseFloat(cv.dataset[axis])].find((v) => !Number.isNaN(v)) ?? 0.5); }, ox = at('x', W), oy = at('y', H);
      wash = css(); groups = [[], [], [], []]; count = 0;
      for (let x = 0; x < W; x += gap) for (let y = 0; y < H; y += gap) {
        let c = Math.random() < 0.2 ? 1 : 0, max = rand(0.6, 2), min = 0.5;
        if (wash) {
          // Dither: the stronger a light is here, the likelier its colour and the larger its dot.
          let best = 0, sum = 0, hue = 0;
          for (const [k, lx, ly, rx, ry, a] of LIGHTS) { const q = a * Math.max(0, 1 - Math.hypot((x / W - lx) / rx, (y / H - ly) / ry) / 0.92); sum += q; if (q * Math.random() > best) { best = q * Math.random(); hue = k; } }
          c = Math.random() < 0.1 + sum * 1.9 ? hue : 0; max = c ? 1.1 + sum * 5.4 * rand(0.72, 1) : rand(0.7, 1.7); min = c ? max * 0.62 : 0.5;
        }
        groups[c].push({ x, y, s: 0, max, min, step: rand(0.12, 0.28) * Math.max(1, max / 2), v: rand(0.08, 0.4) * 0.06 * Math.max(1, max / 2.6), wait: Math.hypot(x - ox, y - oy) * 0.65, up: false, on: false });
      }
      if (ink) {
        const R = parseFloat(getComputedStyle(cv).getPropertyValue('--mark-r')) || Math.min(W, H) * 0.4, g = (cv.markGap = R < 190 ? 5 : 6);
        cells = [];
        for (let x = -R; x <= R; x += g) for (let y = -R; y <= R; y += g) { const r = Math.hypot(x, y) / R; if (r < 1) cells.push({ x: ox + x, y: oy + y, r, ring: Math.min(RINGS - 1, Math.floor(r * RINGS)), a: Math.atan2(y, x) / (Math.PI * 2) + 1, k: 0.08 + 0.92 * Math.random() }); }
        // The quiet field keeps clear of the mark.
        groups = groups.map((g) => g.filter((p) => Math.hypot(p.x - ox, p.y - oy) > R + 14));
      }
      if (still.matches || frozen) rest(); else run();
    };
    const rest = () => { cancelAnimationFrame(raf); groups.flat().forEach((p) => { if (!p.on) { p.s = p.max * 0.9; p.on = true; } }); if (!count) count = 1e6; paint(); };
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      if (now - last < 32) return; // 30 frames a second is plenty for a shimmer
      clock += Math.min(100, now - last); last = now; if (ink) turn += 0.00028; count += 2 * (2.4 + (W + H) * 0.008);
      for (const g of groups) for (const p of g) {
        if (!p.on) { if (count > p.wait) { p.s += p.step * 2; if (p.s >= p.max) { p.s = p.max; p.on = true; } } continue; }
        if (p.s >= p.max) p.up = false; else if (p.s <= p.min) p.up = true;
        p.s += p.up ? p.v : -p.v;
      }
      paint();
    };
    const run = () => { cancelAnimationFrame(raf); if (seen && !document.hidden && !still.matches && !frozen) raf = requestAnimationFrame(tick); };
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }).observe(cv);
    document.addEventListener('visibilitychange', run);
    addEventListener('wrld:theme', () => { const was = wash; if (css() !== was) init(); else paint(); });
    addEventListener('wrld:cue', () => { clock = 0; paint(); });
    still.addEventListener('change', () => (still.matches ? rest() : run()));
    if (cv.dataset.mark) {
      const img = new Image(); img.onload = () => { ink = polar(img); init(); }; img.src = cv.dataset.mark;
      const host = cv.parentElement; // the canvas sits behind the copy, so the pointer is read from the section
      host.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; const r = cv.getBoundingClientRect(); at = [e.clientX - r.left, e.clientY - r.top]; if (still.matches) paint(); });
      host.addEventListener('pointerleave', () => { at = null; if (still.matches) paint(); });
      const keys = [...host.querySelectorAll('[data-ring]')];
      keys.forEach((b) => b.addEventListener('click', () => {
        const on = b.getAttribute('aria-pressed') !== 'true';
        keys.forEach((k) => k.setAttribute('aria-pressed', String(on && k === b)));
        band = on ? b.dataset.ring.split(' ').map(Number) : null; paint();
      }));
    }
    let w0 = 0, h0 = 0; new ResizeObserver(([e]) => { const w = Math.round(e.contentRect.width), h = Math.round(e.contentRect.height); if (w !== w0 || Math.abs(h - h0) > 90) { w0 = w; h0 = h; init(); } }).observe(cv);
  });
})();
