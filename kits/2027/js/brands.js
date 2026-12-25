// Notes on the client logo rows. Hover waits a beat so the pointer can pass over; click and Enter open at once. Escape closes.
// While the keyboard is in a row, that row stops, shows its one real list and scrolls the focused button or link into view. Tab goes from an open note's button to the note's link, then on along the row.
(() => {
  const box = document.querySelector('.brands'); if (!box) return;
  let timer = 0, open = null;
  // Rows glide to a stop and back up to speed over about a second, so nothing jerks under the pointer.
  const pace = new WeakMap(), glide = (row) => {
    const to = row.matches(':hover,:focus-within,.held') ? 0 : 1, runs = [...row.querySelectorAll('ul')].flatMap((u) => u.getAnimations()), from = pace.get(row)?.at ?? 1, t0 = performance.now(), me = { at: from };
    pace.set(row, me);
    const step = (t) => { if (pace.get(row) !== me) return; const k = Math.min(1, Math.max(0, t - t0) / 900); me.at = from + (to - from) * (1 - (1 - k) ** 3); runs.forEach((a) => a.updatePlaybackRate(me.at)); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  box.classList.add('eased');
  box.querySelectorAll('.brow').forEach((row) => ['pointerenter', 'pointerleave', 'focusin', 'focusout'].forEach((e) => row.addEventListener(e, () => requestAnimationFrame(() => glide(row)))));
  const close = () => { clearTimeout(timer); if (!open) return; open.note.hidden = true; open.btn.setAttribute('aria-expanded', 'false'); open.row.classList.remove('held'); glide(open.row); open = null; };
  const show = (btn) => {
    if (open?.btn === btn) { clearTimeout(timer); return; }
    close();
    const note = box.querySelector(`.bnote[data-for="${btn.dataset.note}"]`), row = btn.closest('.brow');
    row.classList.add('held'); note.hidden = false; btn.setAttribute('aria-expanded', 'true');
    const b = btn.getBoundingClientRect(), o = box.getBoundingClientRect(), w = note.offsetWidth;
    note.style.left = Math.max(8, Math.min(innerWidth - w - 8, b.left + b.width / 2 - w / 2)) - o.left + 'px';
    note.style.top = b.bottom - o.top + 8 + 'px';
    open = { btn, note, row };
  };
  // With motion off the rows scroll by hand, so they take focus.
  const still = window.WRLD_STILL || matchMedia('(prefers-reduced-motion: reduce)');
  const byHand = () => box.querySelectorAll('.brow').forEach((row) => { if (still.matches) row.tabIndex = 0; else { row.removeAttribute('tabindex'); row.scrollLeft = 0; } });
  still.addEventListener('change', byHand); byHand();
  const later = (f, ms) => { clearTimeout(timer); timer = setTimeout(f, ms); };
  box.querySelectorAll('[data-note]').forEach((btn) => {
    btn.addEventListener('mouseenter', () => later(() => show(btn), 350));
    btn.addEventListener('mouseleave', () => later(close, 300));
    btn.addEventListener('click', () => show(btn));
  });
  box.querySelectorAll('.bnote').forEach((n) => {
    n.addEventListener('mouseenter', () => clearTimeout(timer)); n.addEventListener('mouseleave', () => later(close, 300));
  });
  const stops = [...box.querySelectorAll('ul:not([aria-hidden]) :is([data-note], a)')];
  const settle = (row) => box.querySelectorAll('.brow.kb').forEach((r) => { if (r !== row) { r.classList.remove('kb'); r.scrollLeft = 0; } });
  box.addEventListener('focusin', (e) => {
    if (!stops.includes(e.target) || !e.target.matches(':focus-visible')) return;
    const row = e.target.closest('.brow'); settle(row); row.classList.add('kb');
    e.target.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' });
  });
  box.addEventListener('focusout', (e) => { if (!box.contains(e.relatedTarget)) settle(null); });
  // A click can land on the moving copy of a logo. The keyboard carries on from its twin in the real list, never from the copy.
  const real = (b) => stops.includes(b) ? b : stops.find((s) => s.dataset.note === b.dataset.note) || b;
  box.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || !open) return;
    const { btn, note } = open, at = real(btn), link = note.querySelector('a');
    if (e.target === link && e.shiftKey) { e.preventDefault(); at.focus({ preventScroll: true }); show(at); return; }
    const to = e.shiftKey ? null : e.target === btn ? link : e.target === link ? stops[stops.indexOf(at) + 1] : null;
    if (to) { e.preventDefault(); to.focus({ preventScroll: true }); }
  });
  box.addEventListener('focusout', (e) => { if (open && !open.note.contains(e.relatedTarget) && e.relatedTarget !== open.btn) later(close, 150); });
  box.addEventListener('focusin', (e) => { if (open?.note.contains(e.target)) clearTimeout(timer); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) { const b = open.note.contains(document.activeElement) ? real(open.btn) : open.btn; close(); b.focus({ preventScroll: true }); } });
  addEventListener('pointerdown', (e) => { if (open && !open.note.contains(e.target) && !e.target.closest('[data-note]')) close(); });
})();
