// Dia Text, after the React component by animbits. No framework: each phrase slides up into its slot while one band of WRLD colour sweeps through it and settles to plain text.
// [data-dia='["…"]'] rotates its phrases. [data-dia-once] plays the sweep once, when it scrolls into view.
(() => {
  const still = window.WRLD_STILL || matchMedia('(prefers-reduced-motion: reduce)');
  // Slower than the component on purpose: a long glide with no bounce, then the colour passes through unhurried.
  const MS = 960, GLIDE = 'cubic-bezier(.22,1,.36,1)';
  // Turning motion off lets every running glide and sweep land at once.
  const live = new Set(), run = (el, frames, how) => {
    const a = el.animate(frames, how), done = () => live.delete(a);
    live.add(a); a.finished.then(done, done);
    return a;
  };
  still.addEventListener('change', () => { if (still.matches) [...live].forEach((a) => a.finish()); });
  const sweep = (el, delay = 100) => {
    el.classList.add('dia-on');
    run(el, [{ backgroundPosition: '100% 0' }, { backgroundPosition: '0% 0' }], { duration: 1700, delay, easing: 'ease-in-out', fill: 'backwards' }).finished.then(() => el.classList.remove('dia-on'), () => {});
  };
  document.querySelectorAll('[data-dia]').forEach((box) => {
    const phrases = JSON.parse(box.dataset.dia), hold = +box.dataset.hold || 3600;
    let i = 0, timer = 0;
    const next = () => {
      if (document.hidden) { wait(); return; }
      const old = box.lastElementChild, el = old.cloneNode();
      i = (i + 1) % phrases.length;
      el.classList.remove('dia-on'); el.textContent = phrases[i]; box.append(el);
      run(el, [{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: MS, easing: GLIDE });
      run(el, [{ opacity: 0, filter: 'blur(3px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: 520, easing: 'ease-out' });
      sweep(el);
      run(old, [{ transform: 'none' }, { transform: 'translateY(-100%)' }], { duration: MS, easing: GLIDE, fill: 'forwards' });
      run(old, [{ opacity: 1, filter: 'blur(0)' }, { opacity: 0, filter: 'blur(3px)' }], { duration: 380, easing: 'ease-in', fill: 'forwards' }).finished.then(() => old.remove(), () => {});
      wait();
    };
    const wait = () => { clearTimeout(timer); if (!still.matches) timer = setTimeout(next, hold + 700); };
    still.addEventListener('change', wait);
    if (!still.matches) sweep(box.lastElementChild, 300);
    wait();
  });
  const seen = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    seen.unobserve(e.target); e.target.classList.add('in');
    if (!still.matches) e.target.querySelectorAll('[data-dia-once]').forEach((el) => sweep(el, 500));
  }), { threshold: 0.35 });
  document.querySelectorAll('[data-seen]').forEach((el) => seen.observe(el));
})();
