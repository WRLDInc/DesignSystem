// Opens the dialog in partials/search.html, which the build puts on every page. The spec is docs/AI_SEARCH_AGENTS.md, section 5.
// WRLD.AI search (docs/AI_SEARCH_AGENTS.md §5). Port of wrld.tech's AISearch.astro:
//    the namespace public endpoint search.wrld.ai answers /search and /chat/completions for
//    wereallylovedesign (wrld.tech) + wrld-search (help.wrld.tech); this origin must be in its
//    authorized hosts or the widgets show the outage copy. Script loads on first open only.
(function () {
  var dialog = document.getElementById('aiDialog'); if (!dialog || !dialog.showModal) return;
  var toggle = document.getElementById('searchBtn'), notice = dialog.querySelector('.ai-notice'), status = document.getElementById('aiStatus');
  var retry = document.getElementById('aiRetry'), contact = document.getElementById('aiContact'), expand = document.getElementById('aiExpand');
  var tabs = Array.prototype.slice.call(dialog.querySelectorAll('[role="tab"]'));
  var widgets = Array.prototype.slice.call(dialog.querySelectorAll('search-bar-snippet, chat-page-snippet'));
  var endpoint = dialog.getAttribute('data-endpoint'), loading = null, ready = false, prevOverflow = '', returnFocus = null;
  var modeErrors = { search: null, chat: null };
  var translations = JSON.stringify({
    searchInputAriaLabel: 'Search WRLD', emptyStateTitle: 'What are you looking for?',
    emptyStateDescription: 'Find services, guides and the design system from WRLD.', noResultsTitle: 'No matching pages',
    chatTitle: 'WRLD.AI', chatEmptyTitle: 'Ask WRLD.AI', chatEmptyDescription: 'Ask about our services, or how to build on the design system.',
    chatInputAriaLabel: 'Your question for WRLD.AI', newChatButton: 'New chat', clearChatButton: 'Clear chat',
    loadingMessages: ['Searching WRLD…', 'Finding relevant pages…']
  });
  widgets.forEach(function (w) { w.setAttribute('api-url', endpoint); w.setAttribute('translations', translations); });
  function adopt(root, css) { try { var sh = new CSSStyleSheet(); sh.replaceSync(css); root.adoptedStyleSheets = root.adoptedStyleSheets.concat([sh]); } catch (e) { var st = document.createElement('style'); st.textContent = css; root.appendChild(st); } }
  // v0.0.40 hard-codes white labels on primary buttons; primary is --wrld-fg here (near-white in dark).
  var inkCss = '.button:not(.button-secondary),.new-chat-button,.chat-message-avatar{color:var(--wrld-fg-inverse)}.button:not(.button-secondary):hover:not(:disabled){color:var(--wrld-mono-0)}';
  var narrow = window.matchMedia('(max-width: 600px)');
  function drawer(root) {
    if (!root) return;
    adopt(root, '@media (max-width:600px){.chat-page-container{position:relative}.chat-sidebar{position:absolute;top:0;bottom:0;left:0;z-index:2;width:min(280px,84%);min-width:0;box-shadow:var(--search-snippet-shadow-lg)}.chat-sidebar.collapsed{width:0;min-width:0;box-shadow:none;visibility:hidden}.chat-main{width:100%;min-width:0}}');
    function expanded() { var s = root.querySelector('.chat-sidebar'); return !!s && !s.classList.contains('collapsed'); }
    function collapse() { if (narrow.matches && expanded()) { var b = root.querySelector('.toggle-sidebar-button'); if (b) b.click(); } }
    collapse(); narrow.addEventListener && narrow.addEventListener('change', collapse);
    root.addEventListener('click', function (e) { var t = e.target; if (t && t.closest && t.closest('.chat-list-item, .new-chat-button')) setTimeout(collapse, 0); });
    root.addEventListener('pointerdown', function (e) { var t = e.target; if (t && t.closest && t.closest('.chat-main') && !t.closest('.toggle-sidebar-button')) collapse(); });
  }
  function syncTheme() { var t = document.documentElement.getAttribute('data-theme') || 'auto'; widgets.forEach(function (w) { w.setAttribute('theme', t); }); }
  syncTheme(); new MutationObserver(syncTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  function renderNotice() {
    if (!ready) return;
    var mode = tabs[1].getAttribute('aria-selected') === 'true' ? 'chat' : 'search', msg = modeErrors[mode];
    notice.hidden = !msg; contact.hidden = !msg; retry.hidden = true; status.textContent = msg || '';
  }
  function focusInput() {
    var panel = dialog.querySelector('[role="tabpanel"]:not([hidden])'), w = panel && panel.querySelector('search-bar-snippet, chat-page-snippet');
    var el = w && w.shadowRoot && w.shadowRoot.querySelector('input, textarea'); if (el) el.focus();
  }
  function setFull(on) { dialog.setAttribute('data-fullscreen', String(on)); expand.setAttribute('aria-pressed', String(on)); expand.setAttribute('aria-label', on ? 'Exit fullscreen WRLD.AI' : 'Expand WRLD.AI'); expand.title = on ? 'Exit fullscreen WRLD.AI' : 'Expand WRLD.AI'; }
  setFull(false);
  function load() {
    if (ready) return Promise.resolve();
    if (loading) return loading;
    notice.hidden = false; retry.hidden = true; contact.hidden = true; status.textContent = 'Loading WRLD.AI…';
    loading = new Promise(function (resolve, reject) {
      var s = document.createElement('script'), timer = setTimeout(function () { s.remove(); reject(new Error('timeout')); }, 15000);
      s.type = 'module'; s.src = dialog.getAttribute('data-script');
      s.onload = function () { clearTimeout(timer); if (widgets.every(function (w) { return customElements.get(w.localName); })) resolve(); else reject(new Error('registration')); };
      s.onerror = function () { clearTimeout(timer); s.remove(); reject(new Error('load')); };
      document.head.appendChild(s);
    }).then(function () {
      ready = true; notice.hidden = true;
      widgets.forEach(function (w) { w.hidden = false; if (w.shadowRoot) adopt(w.shadowRoot, inkCss); });
      var sr = widgets[0].shadowRoot;
      if (sr) new MutationObserver(function () {
        var f = sr.querySelector('.error'), m = 'Search is temporarily unavailable. Please try again later or contact WRLD.';
        if (f && f.textContent !== m) { f.textContent = m; modeErrors.search = 'WRLD.AI could not complete your search.'; renderNotice(); }
        else if (modeErrors.search && !f && sr.querySelector('.search-results, .search-empty')) { modeErrors.search = null; renderNotice(); }
      }).observe(sr, { childList: true, subtree: true });
      drawer(widgets[1].shadowRoot);
      if (dialog.open) focusInput();
    }).catch(function () {
      loading = null; notice.hidden = false; status.textContent = 'WRLD.AI could not load. Try again or talk to our team.'; retry.hidden = false; contact.hidden = false;
    });
    return loading;
  }
  function open() {
    if (dialog.open) return;
    returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : toggle;
    prevOverflow = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    dialog.showModal(); toggle.setAttribute('aria-expanded', 'true');
    load().then(function () { if (dialog.open && ready) focusInput(); });
  }
  toggle.setAttribute('aria-keyshortcuts', 'Meta+K Control+K');
  toggle.addEventListener('click', function () { dialog.open ? dialog.close() : open(); });
  expand.addEventListener('click', function () { setFull(dialog.getAttribute('data-fullscreen') !== 'true'); });
  document.getElementById('aiClose').addEventListener('click', function () { dialog.close(); });
  retry.addEventListener('click', function () { load(); });
  dialog.addEventListener('close', function () {
    setFull(false); toggle.setAttribute('aria-expanded', 'false'); document.documentElement.style.overflow = prevOverflow;
    var shown = function (el) { return el.checkVisibility ? el.checkVisibility() : el.getClientRects().length > 0; };
    (returnFocus && returnFocus.isConnected && shown(returnFocus) ? returnFocus : toggle).focus();
  });
  dialog.addEventListener('click', function (e) {
    if (e.target !== dialog) return; var r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });
  document.addEventListener('keydown', function (e) {
    if (!(e.metaKey || e.ctrlKey) || e.altKey || (e.key || '').toLowerCase() !== 'k') return;
    e.preventDefault(); dialog.open ? dialog.close() : open();
  });
  function selectTab(tab) {
    tabs.forEach(function (t) { var on = t === tab; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; document.getElementById(t.getAttribute('aria-controls')).hidden = !on; });
    renderNotice(); if (dialog.open && ready) focusInput();
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { selectTab(tab); });
    tab.addEventListener('keydown', function (e) {
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].indexOf(e.key) < 0) return; e.preventDefault();
      var next = e.key === 'Home' ? tabs[0] : e.key === 'End' ? tabs[tabs.length - 1] : tabs[1 - i]; selectTab(next); next.focus();
    });
  });
  dialog.addEventListener('error', function () { modeErrors.chat = 'WRLD.AI is temporarily unavailable. Please try again later or talk to our team.'; renderNotice(); });
  dialog.addEventListener('message', function (e) {
    if (!ready || !modeErrors.chat) return; var m = e && e.detail && e.detail.message;
    if (!m || m.role !== 'assistant' || !(m.content || '').trim()) return; modeErrors.chat = null; renderNotice();
  });
})();
