// Isometric slabs, after the canvas in Baseten's closing section: 25 blocks turning on one axis that part, tilt and take colour near the pointer.
// Faces are WRLD greys; the colour is WRLD blue, sky and orange, and only appears on interaction.
(() => {
  const rad = (d) => d * Math.PI / 180;
  const rx = ([x, y, z], a) => [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
  const ry = ([x, y, z], a) => [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)];
  const smooth = (x, max) => { const t = Math.min(1, Math.max(0, x / max)); return t * t * (3 - 2 * t); };
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), srgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
  const rgb = (h) => h.match(/\w\w/g).map((x) => lin(parseInt(x, 16) / 255));
  const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(srgb(v + (b[i] - v) * t) * 255)).join()})`;
  const FACES = [[[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]], [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]], [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]], [[-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]];
  const TONE = { light: ['#d4d4d8', '#18181b', '#f4f4f5', '#fafafa', '#c6c6cc', '#dcdce0'].map(rgb), dark: ['#4a4a52', '#e4e4e7', '#2c2c31', '#333339', '#3f3f46', '#52525b'].map(rgb) };
  const DEEP = ['#0071d6', '#0a93c9', '#c97a00', '#3f3f46', '#00509c'].map(rgb), PALE = ['#1b90f5', '#7fd3ff', '#ffb63d', '#e4e4e7', '#007fee'].map(rgb), INK = rgb('#0a0a0a');
  const still = window.WRLD_STILL || matchMedia('(prefers-reduced-motion: reduce)');
  document.querySelectorAll('canvas[data-slabs]').forEach((cv) => {
    const ctx = cv.getContext('2d'), st = Array.from({ length: 25 }, () => [0, 0, 0]);
    let raf = 0, last = 0, t = 0, cur, mouse = null, seen = false;
    const draw = (now) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now; t += dt;
      const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
      if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
      ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, w, h);
      const k = h * 2.55 / 8, r = mouse && !still.matches && cv.getBoundingClientRect(), inside = !!r && mouse.x >= r.left && mouse.x <= r.right && mouse.y >= r.top && mouse.y <= r.bottom;
      if (inside) { const to = (mouse.x - r.left - w / 2) / k - 3.54; cur = cur === undefined ? to : cur + (to - cur) * (1 - Math.exp(-10 * dt)); }
      const base = TONE[document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'], spin = rad(18) * t + rad(8), polys = [];
      for (let i = 0; i < 25; i++) {
        const off = -(i - 5) * 0.55 - (cur ?? 0), far = Math.abs(off), s = st[i], aim = inside ? 1 - smooth(far, 2.2) : 0, rep = inside ? 1 - smooth(far, 5.2) : 0;
        if (still.matches) s.fill(0);
        s[0] += (aim - s[0]) * (1 - Math.exp(-20 * dt)); s[1] += (aim - s[1]) * (1 - Math.exp(-10 * dt)); s[2] += (rep - s[2]) * (1 - Math.exp(-20 * dt));
        const dir = Math.max(-1, Math.min(1, off / 1.04)), tilt = Math.min(s[2], 1 - smooth(far, 5.2)) * rad(45), size = 1 + 0.35 * s[0];
        const at = (p) => { let q = p.map((v, j) => v * [0.15, 0.3, 0.75][j] * size); q = rx(q, tilt); q = ry(q, rad(33)); q = rx(q, rad(30 + i * 12)); q[0] += -(i - 5) * 0.55 + dir * s[2] * 0.24; q = rx(q, spin); q[0] += 3.54; return q; };
        FACES.forEach((f, n) => {
          const p = f.map(at), a = p[1].map((v, j) => v - p[0][j]), b = p[2].map((v, j) => v - p[0][j]);
          if (a[0] * b[1] - a[1] * b[0] <= 0) return;
          polys.push([p, p.reduce((v, q) => v + q[2], 0), mix(base[n], n === 0 ? INK : n < 4 ? PALE[i % 5] : DEEP[i % 5], s[1])]);
        });
      }
      polys.sort((a, b) => a[1] - b[1]).forEach(([p, , c]) => { ctx.beginPath(); p.forEach((q, j) => ctx[j ? 'lineTo' : 'moveTo'](w / 2 + q[0] * k, h / 2 - q[1] * k)); ctx.closePath(); ctx.fillStyle = ctx.strokeStyle = c; ctx.lineWidth = 0.6; ctx.fill(); ctx.stroke(); });
      raf = seen && !document.hidden && !still.matches ? requestAnimationFrame(draw) : 0;
    };
    const run = () => { if (!raf && seen && !document.hidden) { last = 0; raf = requestAnimationFrame(draw); } };
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }).observe(cv);
    document.addEventListener('visibilitychange', run);
    // With reduced motion the slabs are one still picture: no turning and nothing that follows the pointer. It is redrawn only when the theme or the size changes.
    still.addEventListener('change', run); addEventListener('wrld:theme', run); new ResizeObserver(run).observe(cv);
    // Touch has no hover: the row still turns, and a tap or drag across it parts the slabs.
    addEventListener('pointermove', (e) => { mouse = { x: e.clientX, y: e.clientY }; }, { passive: true });
    addEventListener('pointerdown', (e) => { mouse = { x: e.clientX, y: e.clientY }; }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { mouse = null; });
  });
})();
