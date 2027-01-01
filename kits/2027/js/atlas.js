// Filter the server-rendered list by words and category.
(() => {
  const q = document.getElementById('q'), rows = [...document.querySelectorAll('.list li')];
  const count = document.querySelector('[data-count]'), none = document.querySelector('.none');
  const chips = [...document.querySelectorAll('[data-f]')];
  let cat = 'all';
  const run = () => {
    const text = q.value.trim().toLowerCase(); // the same rule as /search, where the form goes without this script
    let n = 0;
    rows.forEach((r) => { const on = (cat === 'all' || r.dataset.cat === cat) && r.dataset.text.includes(text); r.hidden = !on; n += on; });
    count.textContent = n + (n === 1 ? ' service' : ' services'); none.hidden = n > 0;
  };
  const pick = (c) => { cat = c; chips.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === c))); run(); };
  chips.forEach((b) => b.addEventListener('click', () => pick(b.dataset.f)));
  const go = () => document.getElementById('all').scrollIntoView({ block: 'start' });
  q.addEventListener('input', run);
  q.form.addEventListener('submit', (e) => { e.preventDefault(); pick('all'); go(); });
  document.querySelectorAll('.try button').forEach((b) => b.addEventListener('click', () => { q.value = b.textContent; pick('all'); go(); }));
})();
