(() => {
  /* "Report a bug" opens the WRLD Help form where that widget is on the page. Everywhere else the link goes to its page. */
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || !e.target.closest('.ft [data-gleap-bug]')) return;
    if (!window.Gleap?.startClassicForm) return;
    e.preventDefault();
    window.Gleap.startClassicForm('bugreporting', true);
  });

  /* The word beside "System status": what the public status page says right now, read once when the footer is about to
     come into view. A state it cannot read adds nothing, so it never looks like good news. */
  const WORDS = { operational: ['operational', 'success'], degraded: ['degraded', 'warning'], maintenance: ['maintenance', 'warning'], downtime: ['outage', 'danger'] };
  for (const link of document.querySelectorAll('.ft [data-status]')) {
    new IntersectionObserver(async ([entry], seen) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      try {
        const res = await fetch('https://status.wrld.host/index.json', { cache: 'no-store', signal: AbortSignal.timeout(4000) });
        const state = res.ok && (await res.json())?.data?.attributes?.aggregate_state;
        if (typeof state !== 'string' || !Object.hasOwn(WORDS, state)) return;
        const word = document.createElement('span');
        [word.textContent, word.dataset.tone] = WORDS[state];
        word.className = 'ft-state';
        link.append(' ', word);
      } catch { /* The link still opens the status page. */ }
    }, { rootMargin: '400px' }).observe(link);
  }
})();
