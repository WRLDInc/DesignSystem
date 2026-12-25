// The wrld.tech earth, ported from site/src/lib/hero-network.ts to one small canvas file.
// Same dots, tilt, spin, edge locations, data centres and colours. Drag to spin it.
// <canvas data-earth="right|rise|frame|fly" [data-stars] [data-size=".5"] [data-top=".46"] [data-year]></canvas>
//   data-size: radius as a share of the width. data-top: where the horizon sits, as a share of the height.
//   data-year="ring": stand the project graph on the earth, one tower a day.  data-year="rays": fan it out along the horizon.
//   Both need window.WRLD_YEAR = {start, level, months}.
// canvas.earth is the page's handle on it: rot(), turn(), go(), show(), clear(), place(), week(), face(), onturn.
(() => {
  const RAD = Math.PI / 180, SPIN = 0.0005;
  const CITIES = [['Dallas', 32.78, -96.8], ['Miami', 25.76, -80.19], ['Los Angeles', 34.05, -118.24], ['Buffalo', 42.89, -78.88], ['London', 51.51, -0.13, 1]];
  const LINKS = [[0, 1], [0, 2], [0, 3], [1, 3], [2, 3], [0, 4], [3, 4]];
  const POPS = [[39, -77.5, 'IAD'], [40.7, -74, 'EWR'], [41.9, -87.6, 'ORD'], [33.7, -84.4, 'ATL'], [25.8, -80.2, 'MIA'], [29.7, -95.4, 'IAH'], [34.1, -118.2, 'LAX'], [37.3, -121.9, 'SJC'], [47.6, -122.3, 'SEA'], [21.3, -157.8, 'HNL'], [43.7, -79.4, 'YYZ'], [49.2, -123.2, 'YVR'], [19.4, -99.1, 'MEX'], [-23.6, -46.6, 'GRU'], [-34.6, -58.4, 'EZE'], [-33.5, -70.7, 'SCL'], [4.7, -74.1, 'BOG'], [-12, -77, 'LIM'], [51.5, -0.1, 'LHR'], [48.9, 2.4, 'CDG'], [52.4, 4.9, 'AMS'], [50.1, 8.7, 'FRA'], [47.4, 8.5, 'ZRH'], [40.4, -3.7, 'MAD'], [41.9, 12.5, 'FCO'], [59.3, 18.1, 'ARN'], [59.9, 10.8, 'OSL'], [52.2, 21, 'WAW'], [55.8, 37.6, 'SVO'], [41, 29, 'IST'], [25.2, 55.3, 'DXB'], [32.1, 34.8, 'TLV'], [24.7, 46.7, 'RUH'], [30, 31.2, 'CAI'], [6.5, 3.4, 'LOS'], [-1.3, 36.8, 'NBO'], [-26.2, 28, 'JNB'], [28.6, 77.1, 'DEL'], [19.1, 72.9, 'BOM'], [13.1, 80.3, 'MAA'], [1.4, 103.8, 'SIN'], [3.1, 101.7, 'KUL'], [13.7, 100.5, 'BKK'], [14.5, 121, 'MNL'], [10.8, 106.7, 'SGN'], [22.3, 114.2, 'HKG'], [31.1, 121.4, 'PVG'], [35.7, 139.7, 'NRT'], [37.6, 127, 'ICN'], [-33.9, 151.2, 'SYD'], [-36.8, 174.8, 'AKL'], [-37.7, 144.8, 'MEL'], [-31.9, 115.9, 'PER']];
  const LONG = [['EWR', 'LHR'], ['MIA', 'CDG'], ['LAX', 'NRT'], ['SEA', 'NRT'], ['HNL', 'NRT'], ['HNL', 'ICN'], ['SIN', 'NRT'], ['SYD', 'NRT'], ['JNB', 'LHR'], ['GRU', 'LHR']];
  const vec = (lat, lon) => { const c = Math.cos(lat * RAD); return [c * Math.cos(lon * RAD), Math.sin(lat * RAD), c * Math.sin(lon * RAD)]; };
  const pack = (pts) => Float32Array.from(pts.flatMap(([a, b]) => vec(a, b)));
  const dot = (a, b) => Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  // Great-circle points that rise a little off the surface.
  const arc = (a, b, n) => {
    const w = Math.acos(dot(a, b)), s = Math.sin(w) || 1;
    return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, p = Math.sin((1 - t) * w) / s, q = Math.sin(t * w) / s, up = 1 + 0.1 * Math.sin(t * Math.PI); return [0, 1, 2].map((k) => (a[k] * p + b[k] * q) * up); });
  };
  const D = window.WRLD_DOTS;
  const outline = pack(D.outline), land = pack(D.fill), ocean = pack(D.ocean);
  const grid = [];
  for (let m = 0; m < 14; m++) for (let i = 0; i < 64; i++) grid.push([-90 + (i * 180) / 63, (m * 360) / 14]);
  for (let p = 1; p <= 7; p++) for (let i = 0; i < 96; i++) grid.push([-90 + p * 22.5, (i * 360) / 96]);
  const mesh = pack(grid);
  const pv = POPS.map(([a, b]) => vec(a, b)), cv = CITIES.map((c) => vec(c[1], c[2]));
  const pairs = new Set();
  pv.forEach((a, i) => pv.map((b, j) => [dot(a, b), j]).filter(([d, j]) => j !== i && d > 0).sort((x, y) => y[0] - x[0]).slice(0, 5).forEach(([, j]) => pairs.add(Math.min(i, j) + ',' + Math.max(i, j))));
  const code = (c) => POPS.findIndex((p) => p[2] === c);
  LONG.forEach(([a, b]) => pairs.add(code(a) + ',' + code(b)));
  const popArcs = [...pairs].map((k, i) => { const [a, b] = k.split(',').map(Number); return { pts: arc(pv[a], pv[b], 16), ph: (i * 0.37) % 1 }; });
  const cityArcs = LINKS.map(([a, b], i) => ({ pts: arc(cv[a], cv[b], 36), plan: b === 4, ph: i / LINKS.length }));
  const mix = (a, b, t) => a.map((v, i) => Math.min(255, Math.round(v + (b[i] - v) * t)));
  const COOL = [0, 127, 238], WARM = [238, 147, 0];
  const still = window.WRLD_STILL || matchMedia('(prefers-reduced-motion: reduce)'), frozen = new URLSearchParams(location.search).has('still');

  // Where the earth sits in its canvas: [x, y, radius].
  const PLACE = {
    right: (w, h) => (w < 900 ? [w * 0.6, h * 0.5, Math.min(w * 0.5, h * 0.46)] : [w * 0.775, h * 0.47, Math.min(h * 0.42, w * 0.27)]),
    rise: (w, h, k, top) => { const r = Math.min(w * (k || (w < 700 ? 0.82 : 0.44)), 820); return [w / 2, top ? h * top + r : r * 1.03 + 12, r]; },
    // Placed by the page through canvas.earth.place().
    fly: (w, h) => [w / 2, h * 0.46 + w * 0.44, w * 0.44],
    frame: (w, h) => [w / 2, h / 2, Math.min(w, h) * 0.445],
  };

  document.querySelectorAll('canvas[data-earth]').forEach((cv2) => {
    const ctx = cv2.getContext('2d'), size0 = +cv2.dataset.size, top0 = +cv2.dataset.top;
    let place = PLACE[cv2.dataset.earth]; const fly = cv2.dataset.earth === 'fly';
    // The live tilt looks down on the Arctic. A cropped earth leans back instead, so North America rides the horizon.
    const TILT = /rise|fly/.test(cv2.dataset.earth) ? -0.2 : 0.62, COS = Math.cos(TILT), SIN = Math.sin(TILT);
    let w = 0, h = 0, X = 0, Y = 0, R = 1, rot = 3.2, cr = 1, sr = 0, push = 0, time = 0, last = 0, raf = 0, seen = true, drag = null, lit = '', pin = '', aim = null, hold = false, stars = [], mx = -1e4, my = -1e4, busy = 0, on = -1;
    const api = (cv2.earth = {});
    const px = (v) => X - (v[0] * cr - v[2] * sr) * R;
    const py = (v) => Y - (v[1] * COS - (v[2] * cr + v[0] * sr) * SIN) * R;
    const pz = (v) => v[1] * SIN + (v[2] * cr + v[0] * sr) * COS;
    const dark = () => document.documentElement.dataset.theme === 'dark';

    const cloud = (a, base, size, mono, accent, hot) => {
      // Dots grow with the earth, so land still reads when it is enormous.
      const lut = [], grow = Math.min(1.6, Math.max(1, R / 380)), reach = 95 * grow;
      let was = '';
      for (let i = 0; i < a.length; i += 3) {
        const u = a[i], v = a[i + 1], q = a[i + 2], rz = q * cr + u * sr, d = v * SIN + rz * COS;
        if (d < -0.4) continue;
        const x = X - (u * cr - q * sr) * R, y = Y - (v * COS - rz * SIN) * R;
        if (x < -4 || x > w + 4 || y < -4 || y > h + 4) continue;
        const f = (d + 1) / 2;
        let near = 0;
        if (hot) for (const z of hot) { const dx = x - z[0], dy = y - z[1], s = dx * dx + dy * dy; if (s < reach * reach) near = Math.max(near, (1 - Math.sqrt(s) / reach) * f); }
        const n = (near * 20) | 0, k = n * 64 + ((f * 63) | 0);
        const st = lut[k] || (lut[k] = `rgba(${mix(mono, accent, Math.min(1.1, 0.1 * f + (n / 20) * 1.5))},${Math.min(0.95, base * (1 + f) + (n / 20) * 0.55).toFixed(3)})`);
        if (st !== was) ctx.fillStyle = was = st;
        const s = (size + f * 0.7 + near * 0.8) * grow;
        ctx.fillRect(x - s / 2, y - s / 2, s, s);
      }
    };
    const line = (pts, pulse, r) => {
      let pen = false;
      ctx.beginPath();
      pts.forEach((p, i) => { if (i && (pz(p) + pz(pts[i - 1])) / 2 < -0.15) { pen = false; return; } ctx[pen ? 'lineTo' : 'moveTo'](px(p), py(p)); pen = true; });
      ctx.stroke();
      if (pulse == null || still.matches || frozen) return;
      const t = (pulse % 1) * (pts.length - 1), i = Math.min(pts.length - 2, t | 0), p = pts[i].map((v, k) => v + (pts[i + 1][k] - v) * (t - i));
      if (pz(p) > 0) { ctx.beginPath(); ctx.arc(px(p), py(p), r, 0, 7); ctx.fill(); }
    };
    const tag = (text, x, y, strong) => {
      ctx.font = `${strong ? 500 : 400} 14px Ubuntu, Arial, sans-serif`; ctx.textAlign = 'left';
      const tw = ctx.measureText(text).width, flip = x + tw + 28 > w ? -1 : 1, bx = flip > 0 ? x + 10 : x - tw - 26;
      ctx.fillStyle = dark() ? (strong ? '#fafafa' : 'rgba(24,24,27,.94)') : strong ? '#0a0a0a' : 'rgba(255,255,255,.95)';
      ctx.fillRect(bx, y - 13, tw + 16, 26);
      ctx.fillStyle = dark() === !!strong ? '#0a0a0a' : '#fafafa'; ctx.fillText(text, bx + 8, y + 5);
    };

    // The year as a ring of towers around the north: 52 weeks of longitude, 7 days of latitude, newest week to the right.
    const year = 'year' in cv2.dataset && window.WRLD_YEAR, rays = cv2.dataset.year === 'rays', SLOT = 360 / 54, ROW = 2.3, NORTH = 71, LAST = -52;
    const cells = [], WORD = ['No commits', 'Quiet day', 'Quiet day', 'Steady day', 'Steady day', 'Busy day', 'Busiest days'];
    let ramp = null, risen = still.matches || frozen ? 1 : 0;
    if (year && !rays) for (let d = 0; d < 7; d++) for (let k = 0; k < 52; k++) {
      const a = NORTH - d * ROW, b = LAST - (51 - k) * SLOT, i = k * 7 + d, l = year.level[i];
      cells.push({ i, l, k, d, c: vec(a - ROW / 2, b), nw: vec(a - 0.3, b - SLOT * 0.38), ne: vec(a - 0.3, b + SLOT * 0.38), sw: vec(a - ROW + 0.3, b - SLOT * 0.38), se: vec(a - ROW + 0.3, b + SLOT * 0.38), h: l ? 0.012 + (l / 6) ** 1.35 * 0.15 : 0 });
    }
    const shade = (c, k) => `rgb(${c.map((v) => Math.round(v * k))})`;
    const colours = () => { const s = getComputedStyle(cv2); ramp = [0, 1, 2, 3, 4, 5, 6].map((i) => { const x = s.getPropertyValue('--l' + i).trim(), c = [1, 3, 5].map((j) => parseInt(x.slice(j, j + 2), 16)), dk = dark(); return [shade(c, 1), shade(c, dk ? 0.66 : 0.88), shade(c, dk ? 0.42 : 0.72)]; }); };
    const towers = () => {
      if (!ramp) colours();
      const up = (v, k) => [X + (px(v) - X) * k, Y + (py(v) - Y) * k];
      const face = (pts, f) => { ctx.fillStyle = f; ctx.beginPath(); pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1])); ctx.fill(); };
      let hit = null, best = 16;
      for (let d = 0; d < 7; d++) {
        cells.slice(d * 52, d * 52 + 52).map((c) => [pz(c.c), c]).filter(([z]) => z > 0).sort((a, b) => a[0] - b[0]).forEach(([z, c]) => {
          const t = Math.max(0, Math.min(1, risen * 1.7 - ((51 - c.k) / 51) * 0.7)), k = 1 + c.h * (1 - (1 - t) ** 3), [cap, south, side] = ramp[c.l];
          ctx.globalAlpha = Math.min(1, z / 0.1);
          const nw = up(c.nw, k), ne = up(c.ne, k), sw = up(c.sw, k), se = up(c.se, k);
          if (c.l) {
            const s0 = up(c.sw, 1), s1 = up(c.se, 1);
            face(px(c.c) < X ? [ne, se, s1, up(c.ne, 1)] : [nw, sw, s0, up(c.nw, 1)], side);
            face([sw, se, s1, s0], south);
          }
          face([nw, ne, se, sw], cap);
          const m = up(c.c, k), q = Math.hypot(m[0] - mx, m[1] - my);
          if (q < best) { best = q; hit = [c, m]; }
        });
      }
      ctx.globalAlpha = 1; ctx.font = '500 13px Ubuntu, Arial, sans-serif'; ctx.textAlign = 'center';
      year.months.forEach((m) => {
        const v = vec(NORTH - 7 * ROW - 2.1, LAST - (51 - m.week) * SLOT), z = pz(v); if (z < 0.12) return;
        const e = vec(NORTH - 7 * ROW - 2.1, LAST - (51 - m.week) * SLOT + 2);
        ctx.save(); ctx.translate(px(v), py(v)); ctx.rotate(Math.atan2(py(e) - py(v), px(e) - px(v))); ctx.globalAlpha = Math.min(1, (z - 0.12) / 0.15);
        ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeStyle = dark() ? '#0a0a0a' : '#fff'; ctx.strokeText(m.label, 0, 0); ctx.fillStyle = dark() ? '#fafafa' : '#0a0a0a'; ctx.fillText(m.label, 0, 0); ctx.restore();
      });
      if (hit) {
        tag(`${dayName(hit[0].i)}: ${WORD[hit[0].l].toLowerCase()}`, hit[1][0], hit[1][1] - 18, 1);
      }
      return !!hit;
    };

    const dayName = (i) => new Date(Date.parse(year.start) + i * 864e5).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
    // The year as light off the horizon: oldest day at the left, today at the right. Narrow screens get the latest weeks.
    const fan = () => {
      if (!ramp) colours();
      const reach = Math.asin(Math.min(0.966, (w / 2 - 14) / R)), days = Math.min(364, Math.floor((2 * reach * R) / 3.6 / 7) * 7), from = 364 - days, gap = (2 * reach) / days;
      const bw = Math.max(1.6, gap * R * 0.64), base = R * 1.012, tall = Math.min(R * 0.21, Y - R - 24);
      ctx.save(); ctx.translate(X, Y);
      let hit = -1, best = gap * 1.5; const ma = Math.atan2(mx - X, Y - my), mr = Math.hypot(mx - X, my - Y);
      for (let j = 0; j < days; j++) {
        const i = from + j, l = year.level[i], a = -reach + (j + 0.5) * gap, t = Math.max(0, Math.min(1, risen * 1.8 - (j / days) * 0.8));
        if (mr > R && mr < base + tall + 20 && Math.abs(a - ma) < best) { best = Math.abs(a - ma); hit = i; }
        ctx.save(); ctx.rotate(a); ctx.fillStyle = ramp[l][0]; const len = l ? (0.05 + 0.95 * (l / 6) ** 1.5) * tall * (1 - (1 - t) ** 3) : 2; ctx.fillRect(-bw / 2, -base - len, bw, len); ctx.restore();
      }
      ctx.font = '500 13px Ubuntu, Arial, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = dark() ? '#a1a1aa' : '#52525b';
      year.months.forEach((m, k) => { const a = -reach + (m.week * 7 - from + 14) * gap; if (!k || m.week * 7 < from || Math.abs(a) > reach - 0.03) return; ctx.save(); ctx.rotate(a); ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeStyle = dark() ? '#0a0a0a' : '#fff'; ctx.strokeText(m.label, 0, -R + 24); ctx.fillText(m.label, 0, -R + 24); ctx.restore(); });
      ctx.restore();
      if (hit >= 0) { const a = -reach + (hit - from + 0.5) * gap; tag(`${dayName(hit)}: ${WORD[year.level[hit]].toLowerCase()}`, X + Math.sin(a) * (base + tall * 0.6), Y - Math.cos(a) * (base + tall * 0.6), 1); }
      return hit >= 0;
    };

    const draw = () => {
      const all = lit === 'edge', dk = dark(), mono = dk ? [212, 212, 216] : [39, 39, 42], tight = w < 900;
      cr = Math.cos(rot); sr = Math.sin(rot); if (api.onturn) api.onturn(rot);
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        const d = Math.hypot(s.x - X, s.y - Y) / R, fade = Math.min(1, Math.max(0, (d - 1.02) / 0.22)) * (fly ? Math.min(1, Math.max(0, (1.5 - d) / 0.3)) : 1); // on a page that scrolls copy past, keep the sky near the earth
        if (!fade) continue;
        const e = Math.min(1, Math.hypot(s.vx, s.vy) / 3);
        ctx.fillStyle = `rgba(${mix(mono, COOL, e)},${((dk ? 0.62 : 0.5) + e * 0.3) * fade})`; ctx.fillRect(s.x, s.y, s.s + e, s.s + e);
      }
      ctx.strokeStyle = `rgba(${mono},${dk ? 0.38 : 0.34})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(X, Y, R, 0, 7); ctx.stroke();
      const hot = pv.filter((p) => pz(p) > -0.15).sort((a, b) => pz(b) - pz(a)).slice(0, 14).map((p) => [px(p), py(p)]);
      cloud(mesh, dk ? 0.22 : 0.2, 1.3, mono, COOL);
      cloud(ocean, dk ? 0.1 : 0.09, 1.2, mono, COOL);
      cloud(land, dk ? 0.17 : 0.15, 1.4, mono, WARM, hot);
      cloud(outline, dk ? 0.36 : 0.32, 1.6, mono, WARM, hot);
      ctx.fillStyle = 'rgb(0,127,238)'; ctx.setLineDash([2, 5]);
      ctx.strokeStyle = `rgba(0,127,238,${all ? 0.85 : lit ? 0.12 : tight ? 0.38 : 0.5})`; ctx.lineWidth = all ? 2.4 : tight ? 1 : 1.5;
      popArcs.forEach((a, i) => { if (!tight || all || i % 3 === 0) line(a.pts, time * 0.18 + a.ph, all ? 2.6 : tight ? 1.2 : 2); });
      pv.forEach((p) => { if (pz(p) < -0.1) return; const x = px(p), y = py(p), r = lit === 'pop' ? 6 : 3.4; ctx.fillStyle = `rgba(${WARM},${lit && lit !== 'pop' ? 0.35 : 0.92})`; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.fill(); });
      ctx.fillStyle = 'rgb(0,127,238)';
      cityArcs.forEach((a) => { ctx.setLineDash(a.plan ? [5, 7] : []); ctx.strokeStyle = `rgba(0,127,238,${lit && lit !== 'own' ? 0.18 : a.plan ? 0.5 : 0.85})`; ctx.lineWidth = (a.plan ? 1.8 : 2.6) + (lit === 'own' ? 1 : 0); line(a.pts, a.plan ? null : time * 0.22 + a.ph, 2.4); });
      ctx.setLineDash([]);
      cv.forEach((p, i) => { if (pz(p) < -0.1) return; ctx.beginPath(); ctx.arc(px(p), py(p), i === on ? 7 : 4, 0, 7); if (CITIES[i][3]) { ctx.strokeStyle = 'rgb(0,127,238)'; ctx.lineWidth = 1.8; ctx.stroke(); } else ctx.fill(); });
      if (year && (rays ? fan() : towers())) return;
      // One label at a time: the chosen data centre, or whatever the pointer is on.
      const near = (list) => list.reduce((b, p, i) => { const d = Math.hypot(px(p) - mx, py(p) - my); return pz(p) > 0 && d < b[0] ? [d, i] : b; }, [18, -1])[1];
      const c = near(cv), p = near(pv);
      if (on >= 0 && pz(cv[on]) > 0) tag(CITIES[on][0] + (CITIES[on][3] ? ', planned' : ''), px(cv[on]), py(cv[on]), 1);
      if (c >= 0 && c !== on) tag(CITIES[c][0] + (CITIES[c][3] ? ', planned' : ''), px(cv[c]), py(cv[c]));
      else if (c < 0 && p >= 0) tag(POPS[p][2] + ' edge location', px(pv[p]), py(pv[p]));
    };
    const step = (dt) => {
      time += 0.016 * dt; if (risen < 1) risen = Math.min(1, risen + 0.011 * dt);
      if (aim != null) { const d = aim - rot; rot += d * Math.min(1, 0.09 * dt); if (Math.abs(d) < 0.002) aim = null; }
      else if (!drag) { rot += push * dt + (hold ? 0 : SPIN * dt); push *= Math.pow(0.94, dt); }
      for (const s of stars) {
        const dx = s.x - mx, dy = s.y - my, d = Math.hypot(dx, dy);
        if (d < 130) { const f = (1 - d / 130) * 0.9; s.vx += (dx / (d || 1)) * f; s.vy += (dy / (d || 1)) * f; }
        s.vx = (s.vx + (s.hx - s.x) * 0.012) * 0.92; s.vy = (s.vy + (s.hy - s.y) * 0.012) * 0.92; s.x += s.vx * dt; s.y += s.vy * dt;
      }
    };
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      const live = drag || aim != null || Math.abs(push) > 1e-5 || (year && risen < 1) || now - busy < 1500;
      if (now - last < (live ? 14.6 : 31.3)) return;
      step(Math.min(2.5, (now - last) / 16.7)); last = now; draw();
    };
    const run = () => { cancelAnimationFrame(raf); if (!w || !seen) return; if (still.matches || frozen) return draw(); last = performance.now(); raf = requestAnimationFrame(loop); };
    const size = () => {
      w = cv2.clientWidth; h = cv2.clientHeight; if (!w || !h || h > 4000) return;
      const k = Math.min(devicePixelRatio || 1, 2, Math.sqrt(9e6 / (w * h)));
      cv2.width = Math.round(w * k); cv2.height = Math.round(h * k); ctx.setTransform(k, 0, 0, k, 0, 0);
      [X, Y, R] = place(w, h, size0, top0);
      let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      stars = 'stars' in cv2.dataset ? Array.from({ length: Math.min(420, (w * h) / 3400) | 0 }, () => { const x = rnd() * w, y = rnd() * h; return { x, y, hx: x, hy: y, vx: 0, vy: 0, s: 1 + rnd() * 1.4 }; }) : [];
      draw();
    };
    const at = (e) => { const b = cv2.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    const over = (x, y) => Math.hypot(x - X, y - Y) < R * 1.05;
    const moved = () => { busy = performance.now(); if (still.matches) draw(); };
    cv2.addEventListener('pointerdown', (e) => { const [x, y] = at(e); if (!over(x, y)) return; drag = { x, v: 0 }; push = 0; aim = null; hold = false; cv2.setPointerCapture(e.pointerId); });
    cv2.addEventListener('pointermove', (e) => { const [x, y] = at(e); mx = x; my = y; if (drag) { const d = (x - drag.x) * (1.4 / R); rot += d; drag.v = drag.v * 0.6 + d * 0.4; drag.x = x; } cv2.style.cursor = drag ? 'grabbing' : over(x, y) ? 'grab' : ''; moved(); });
    const up = () => { if (drag) push = drag.v; drag = null; };
    cv2.addEventListener('pointerup', up); cv2.addEventListener('pointercancel', up);
    cv2.addEventListener('pointerleave', () => { mx = my = -1e4; moved(); });
    addEventListener('wrld:theme', () => { ramp = null; if (w) draw(); });
    still.addEventListener('change', run);
    new ResizeObserver(() => { size(); run(); }).observe(cv2);
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }).observe(cv2);
    document.fonts.ready.then(() => w && draw());

    // Page controls: [data-go="0"] turns the earth to a data centre, [data-lit] shows one layer of the map.
    const go = (i) => {
      on = i; hold = true; push = 0;
      const to = Math.PI / 2 - CITIES[i][2] * RAD, d = (((to - rot + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
      if (still.matches || frozen) { rot += d; draw(); } else aim = rot + d;
    };
    const btns = [...document.querySelectorAll('[data-go]')];
    btns.forEach((b) => b.addEventListener('click', () => { btns.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); go(+b.dataset.go); }));
    const first = btns.find((b) => b.getAttribute('aria-pressed') === 'true'); if (first) go(+first.dataset.go);
    Object.assign(api, {
      rot: () => rot,
      turn(to, ease) { on = -1; hold = false; push = 0; if (ease && !still.matches && !frozen) { const d = (((to - rot + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; aim = rot + d; } else { aim = null; rot = to; if (w) draw(); } busy = performance.now(); },
      // Ring only: which week faces you, and turning to one. It stays there until the earth is dragged.
      week: () => 51 + ((90 - rot / RAD - LAST - 180) % 360 - 180) / SLOT, face(k) { api.turn((90 - LAST + (51 - k) * SLOT) * RAD, true); hold = true; },
      go, show: (v) => { pin = v; show(v); }, clear: () => { on = -1; hold = false; },
      place(fn) { place = fn; if (!w) return; [X, Y, R] = fn(w, h); busy = performance.now(); if (still.matches || frozen) draw(); },
    });
    const keys = [...document.querySelectorAll('[data-lit]')], show = (v) => { lit = v; if (w) draw(); };
    keys.forEach((b) => {
      const v = b.dataset.lit;
      b.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && show(v)); b.addEventListener('pointerleave', () => show(pin));
      b.addEventListener('focus', () => b.matches(':focus-visible') && show(v)); b.addEventListener('blur', () => show(pin));
      b.addEventListener('click', () => { pin = pin === v ? '' : v; keys.forEach((k) => k.setAttribute('aria-pressed', String(k.dataset.lit === pin))); show(pin); });
    });
  });
})();
