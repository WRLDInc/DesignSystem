// Menu, phone drawer, light and dark, tabs. No framework, no dependencies.
// The theme button remembers the choice under the key in its data-store attribute; without one it lasts for the visit.
(() => {
  const root = document.documentElement;
  const setTheme = (t) => {
    root.dataset.theme = t;
    document.querySelector('meta[name=theme-color]:not([media])')?.setAttribute('content', t === 'dark' ? '#0a0a0a' : '#ffffff');
    dispatchEvent(new CustomEvent('wrld:theme'));
  };
  if (!['light', 'dark'].includes(root.dataset.theme)) root.dataset.theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  const swap = document.querySelector('.theme');
  let picked = false;
  swap?.addEventListener('click', () => {
    picked = true;
    const t = root.dataset.theme === 'dark' ? 'light' : 'dark';
    if (swap.dataset.store) try { localStorage.setItem(swap.dataset.store, t); } catch { /* private window: the choice lasts for the visit */ }
    setTheme(t);
  });
  // The button says what a press will do, whichever way the theme was set.
  const say = () => swap?.setAttribute('aria-label', `Switch to ${root.dataset.theme === 'dark' ? 'light' : 'dark'}`);
  say(); addEventListener('wrld:theme', say);
  new MutationObserver(say).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  // Until someone picks a theme here, the page keeps following the system.
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    let kept = picked; if (swap?.dataset.store) try { kept ||= /^(light|dark)$/.test(localStorage.getItem(swap.dataset.store) || ''); } catch { /* private window */ }
    const t = e.matches ? 'dark' : 'light';
    if (!kept && t !== root.dataset.theme) setTheme(t);
  });

  const nav = document.querySelector('[data-nav]');
  const box = nav.querySelector('[data-panels]');
  // A plain link until a script can open the site's search dialog from it.
  nav.querySelector('a.seek')?.setAttribute('aria-haspopup', 'dialog');
  const tops = [...nav.querySelectorAll('.ntop[aria-controls]')];
  let open = null, timer;
  // The phone menu and a repeated link show an icon by reference, and a reference can't move on hover. Each gets a drawing of its own when a menu first opens.
  const draw = () => nav.querySelectorAll('use').forEach((u) => {
    const own = document.querySelector(u.getAttribute('href')).cloneNode(true);
    own.removeAttribute('id'); u.parentNode.classList.add('la'); u.replaceWith(own);
  });
  // As tall as the open panel, or as the space under the bar when the window is short: then the panel scrolls.
  const fit = () => {
    const full = open ? document.getElementById(open.getAttribute('aria-controls')).offsetHeight + 2 : 0;
    const room = innerHeight - Math.max(0, box.getBoundingClientRect().top);
    box.classList.toggle('long', full > room);
    box.style.height = Math.min(full, room) + 'px';
  };
  const show = (btn) => {
    clearTimeout(timer);
    if (btn === open) return;
    tops.forEach((b) => b.setAttribute('aria-expanded', String(b === btn)));
    if (btn) { draw(); box.querySelectorAll('.panel').forEach((p) => { p.hidden = p.id !== btn.getAttribute('aria-controls'); }); }
    open = btn; box.scrollTop = 0; // a menu starts at its first link, also after a long one was scrolled
    fit();
    nav.classList.toggle('open', !!btn);
  };
  // Text wraps differently at another width or zoom, so an open menu is measured again.
  addEventListener('resize', () => { if (open) fit(); });
  const hover = matchMedia('(hover: hover) and (pointer: fine)');
  let byHover = 0;
  // A pointer passing by must not hide a menu someone is moving through with the keyboard.
  const held = () => !!open && (open.matches(':focus-visible') || !!box.querySelector(':focus-visible'));
  tops.forEach((b) => {
    // Down arrow opens the menu and steps into it.
    b.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown') return;
      e.preventDefault(); show(b); document.getElementById(b.getAttribute('aria-controls')).querySelector('a')?.focus();
    });
    // A click right after the hover that opened the menu must not close it again.
    b.addEventListener('click', () => show(open === b && performance.now() - byHover > 400 ? null : b));
    b.addEventListener('pointerenter', () => {
      if (!hover.matches) return;
      clearTimeout(timer);
      timer = setTimeout(() => { if (held()) return; if (open !== b) byHover = performance.now(); show(b); }, open ? 60 : 120);
    });
  });
  nav.addEventListener('pointerleave', () => { if (hover.matches) { clearTimeout(timer); timer = setTimeout(() => { if (!held()) show(null); }, 220); } });
  box.addEventListener('pointerenter', () => clearTimeout(timer));
  nav.querySelectorAll('a.ntop').forEach((a) => a.addEventListener('pointerenter', () => { if (open && !held()) show(null); }));
  nav.addEventListener('focusout', (e) => { if (open && e.relatedTarget && !nav.contains(e.relatedTarget)) show(null); });
  document.addEventListener('pointerdown', (e) => { if (open && !nav.contains(e.target)) show(null); });

  const burger = nav.querySelector('.burger'), drawer = nav.querySelector('.drawer');
  drawer.hidden = true; drawer.dataset.ready = '';
  // Everything the open drawer covers, skip link included, leaves the tab order until it closes.
  let covered = [], frozen = root, was = ['', ''];
  // The page is held still where the browser reads the window's own overflow: on the root if the page sets one there, else on the body.
  // Anywhere else it would make a scroller inside the page, and a sticky menu would leave the screen.
  const holder = () => {
    const { overflowX, overflowY } = getComputedStyle(root);
    return overflowX === 'visible' && overflowY === 'visible' ? document.body : root;
  };
  // How far down the window the bar sits, as it does while a notice above it is in view. The phone menu is that much shorter.
  const drop = () => nav.style.setProperty('--drop', Math.max(0, nav.getBoundingClientRect().top) + 'px');
  addEventListener('resize', () => { if (!drawer.hidden) drop(); });
  let dock = () => {};
  const setDrawer = (on) => {
    if (on === !drawer.hidden) return;
    if (on) {
      draw(); drop();
      covered = [];
      for (let el = nav; el !== document.body; el = el.parentElement) covered.push(...[...el.parentElement.children].filter((s) => s !== el && !s.inert));
      frozen = holder(); was = [frozen.style.overflowX, frozen.style.overflowY];
    }
    drawer.hidden = !on; dock(); covered.forEach((el) => { el.inert = on; }); burger.setAttribute('aria-expanded', String(on));
    [frozen.style.overflowX, frozen.style.overflowY] = on ? ['hidden', 'hidden'] : was;
  };
  burger.addEventListener('click', () => setDrawer(drawer.hidden));
  // A link to a section of this page loads nothing, so the menu lets go of the page itself.
  nav.addEventListener('click', (e) => { if (e.target.closest('.drawer a, .panels a')) { setDrawer(false); show(null); } });
  // The search button opens a dialog the open drawer has made inert, so the drawer closes first, before the dialog's own listener.
  nav.addEventListener('click', (e) => { if (e.target.closest('.seek')) { setDrawer(false); show(null); } }, true);
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (open) { const b = open; show(null); b.focus(); } else if (!drawer.hidden) { setDrawer(false); burger.focus(); }
  });
  // A site's search dialog on ⌘K or Ctrl+K opens over the page, so the drawer lets go of the page first.
  addEventListener('keydown', (e) => {
    if (drawer.hidden || !(e.metaKey || e.ctrlKey) || e.key?.toLowerCase() !== 'k') return;
    setDrawer(false); burger.focus();
  }, true);
  const notch = nav.classList.contains('notch');
  matchMedia(`(min-width: ${notch ? 1080 : 960}px)`).addEventListener('change', () => { show(null); setDrawer(false); });

  // The notched menu docks once the page moves, or while the phone menu is open: the one black notch widens and takes in the logo and the buttons.
  // One that scrolls away with the page (flow) has nothing to dock for.
  if (notch) {
    const flow = nav.classList.contains('flow'), items = nav.querySelector('.tab ul').children;
    const side = [nav.querySelector('.brand'), nav.querySelector('.nav-end')], desk = matchMedia('(min-width: 1080px)');
    // Every width is what the menu holds, so no empty black shows. The tab rests 12px outside its links. The notch leaves 16px inside each end,
    // 16px after the logo and 8px before the buttons, whose first icon has room of its own. On a phone, the window less its fillets.
    const size = () => {
      const links = items[items.length - 1].getBoundingClientRect().right - items[0].getBoundingClientRect().left;
      const [logo, buttons] = side.map((el) => el.offsetWidth);
      const need = desk.matches ? Math.min(root.clientWidth - 32, logo + links + buttons + 56) : Math.min(root.clientWidth - 24, 720);
      const set = (name, px) => nav.style.setProperty(name, px + 'px');
      const dock = 2 * Math.round(need / 2), flush = dock < 808;
      set('--dock', dock);
      // A panel is 680px, as at the top of the page. Under a notch within 64px of that on each side it lines up with the notch, so no small step shows.
      set('--drop-w', flush ? dock : 680); nav.classList.toggle('flush', flush);
      set('--rest', 2 * Math.ceil(links / 2) + 24);
      set('--shift', (logo - buttons) / 2 + 4); // the links leave the middle of the window by half of what the buttons are wider than the logo
    };
    dock = () => {
      const on = (!flow && scrollY > 8) || !drawer.hidden;
      if (on === nav.classList.contains('docked')) return;
      nav.classList.toggle('docked', on);
      if (open) fit(); // the open panel may have another width now, so its lines may wrap differently
    };
    size(); addEventListener('resize', size); document.fonts?.ready.then(size);
    addEventListener('scroll', dock, { passive: true }); dock();
  }

  // Tabs: [data-tabs] > [role=tablist] with panels named by aria-controls. Only the ones inside the menu's own .k27 wrapper: a site may have tabs of its own.
  (nav.closest('.k27') || document).querySelectorAll('[data-tabs]').forEach((t) => {
    const tabs = [...t.querySelectorAll('[role=tab]')];
    const pick = (i, focus) => tabs.forEach((b, j) => {
      const on = i === j;
      b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1;
      document.getElementById(b.getAttribute('aria-controls')).hidden = !on;
      if (on && focus) b.focus();
    });
    tabs.forEach((b, i) => {
      b.addEventListener('click', () => pick(i));
      b.addEventListener('keydown', (e) => {
        const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (d) { e.preventDefault(); pick((i + d + tabs.length) % tabs.length, true); }
      });
    });
    pick(0);
  });
})();
