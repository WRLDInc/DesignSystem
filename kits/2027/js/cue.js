// Scroll cues. data-cue="drop|fall|peek" on any element around the page picks one; css/cue.css draws it. This file only reports where the page is.
//   --drop   0 to 1 while the hero leaves the screen: the cable fills with it.
//   .rail    links to the page's sections: its marker sits on the section in view.
(() => {
  const root = document.documentElement, hero = document.querySelector('.hero'), rail = document.querySelector('.rail');
  const stops = rail ? [...rail.querySelectorAll('a')].map((a) => [a, document.querySelector(a.hash)]).filter(([, s]) => s) : [];
  let queued = false;
  const read = () => {
    queued = false;
    if (hero) root.style.setProperty('--drop', Math.min(1, Math.max(0, scrollY / (hero.offsetHeight * 0.55))).toFixed(3));
    if (!stops.length) return;
    // The section whose top has passed the upper third. At the very end, the last one.
    let at = 0; stops.forEach(([, s], i) => { if (s.getBoundingClientRect().top < innerHeight * 0.38) at = i; });
    if (scrollY + innerHeight > root.scrollHeight - 4) at = stops.length - 1;
    stops.forEach(([a], i) => (i === at ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    rail.style.setProperty('--at', at);
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(read); } };
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); addEventListener('wrld:cue', ask); read();
})();
