// One switch for everything that moves by itself. Load it first: the other scripts read window.WRLD_STILL, which answers like matchMedia('(prefers-reduced-motion: reduce)').
// [data-motion-toggle] is the button. The choice is kept on this device, and <html data-motion="off"> lets CSS stop its own animations.
(() => {
  const root = document.documentElement, KEY = 'wrld-motion', os = matchMedia('(prefers-reduced-motion: reduce)'), heard = new Set();
  const preview = new URLSearchParams(location.search).has('still'); // the comparison view's frames
  let off = false; try { off = localStorage.getItem(KEY) === 'off'; } catch {}
  const still = (window.WRLD_STILL = { get matches() { return os.matches || preview || off; }, addEventListener: (_, f) => heard.add(f) });
  const show = () => {
    root.dataset.motion = still.matches ? 'off' : 'on';
    document.querySelectorAll('[data-motion-toggle]').forEach((b) => { b.hidden = os.matches || preview; b.setAttribute('aria-pressed', off); b.querySelector('span').textContent = off ? 'Play motion' : 'Pause motion'; });
  };
  const tell = () => { show(); heard.forEach((f) => f()); };
  os.addEventListener('change', tell);
  document.addEventListener('click', (e) => { if (!e.target.closest('[data-motion-toggle]')) return; off = !off; try { localStorage.setItem(KEY, off ? 'off' : 'on'); } catch {} tell(); });
  show();
})();
