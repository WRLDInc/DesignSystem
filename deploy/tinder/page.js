/* wrld.design/tinder: the design swipe deck.
   Plain JavaScript, no dependencies. Talks to /tinder/api on the same origin
   (a separate Worker; see workers/tinder/). Text from the API is only ever
   written with textContent, and image and link addresses must be https. */
(function () {
  'use strict';

  var API = '/tinder/api';
  var KEY_VOTER = 'wrld-tinder-voter';
  var KEY_PASS = 'wrld-tinder-pass';
  var REASON_LABELS = { layout: 'Layout', motion: 'Motion', color: 'Color', type: 'Type', texture: 'Texture', density: 'Density' };

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var el = function (tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };
  var store = {
    get: function (k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  // The constructor is taken by another name because scripts/build_site.mjs reads
  // any "url(" in a shipped file, in any letter case, as a reference to a local file.
  var Address = window['URL'];
  var httpsOnly = function (value) {
    try { var parsed = new Address(String(value)); return parsed.protocol === 'https:' ? parsed.href : ''; } catch (e) { return ''; }
  };
  // The same rule the vote store applies (cleanVoter in workers/tinder/src/index.js): letters and digits in any
  // script, spaces, _ and -. A name with none of those would be refused on every answer, so it is caught here.
  var NOT_NAME; try { NOT_NAME = new RegExp('[^\\p{L}\\p{N} _-]', 'gu'); } catch (e) { NOT_NAME = /[^a-z0-9 _-]/g; }
  var cleanVoter = function (value) { return String(value || '').trim().toLowerCase().replace(NOT_NAME, '').replace(/\s+/g, ' ').slice(0, 32).trim(); };
  var newSeed = function () { return 1 + Math.floor(Math.random() * 1000001); };
  var reduced = function () { return matchMedia('(prefers-reduced-motion: reduce)').matches; };

  var state = {
    voter: store.get(KEY_VOTER),
    pass: store.get(KEY_PASS),
    queue: [],          // cards waiting, top first
    seen: Object.create(null), // ids judged in this visit, so a refill never repeats one
    history: [],        // [{card, vote}] for undo
    remaining: 0,
    total: 0,
    category: '',
    reasons: {},        // reasons picked for the top card
    reasonList: [],
    loading: false,
    gen: 0,             // goes up when the deck is reset; a reply to an older request is dropped
    busy: false,        // a card is on its way out; the next answer waits for the card under it
    dragging: false,    // a card is under a finger or the mouse
    repaint: false,     // a repaint was held back for one of the two above
    seed: newSeed(),    // looking only: a fixed shuffle to page through, since nothing is saved
    offset: 0,
    lookMore: true,
    latest: Object.create(null), // card id -> token of the last answer or undo, so a late failure cannot undo a newer step
    down: false,        // the vote store did not answer
    notice: false,      // the status line holds a notice about an answer that was not saved; it stays until the next answer
    ready: false
  };

  var deckEl = $('[data-deck]');
  var statusEl = $('[data-status]');
  var announceEl = $('[data-announce]');

  function say(text) { announceEl.textContent = ''; setTimeout(function () { announceEl.textContent = text; }, 30); }
  function setStatus(text) { statusEl.textContent = text || ''; }

  function api(path, options) {
    options = options || {};
    var headers = {};
    if (options.body) headers['content-type'] = 'application/json';
    if (options.write) headers['x-tinder-passcode'] = state.pass;
    return fetch(API + path, {
      method: options.method || 'GET',
      headers: headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      credentials: 'omit'
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) { var err = new Error(data.detail || data.error || ('HTTP ' + res.status)); err.status = res.status; throw err; }
        return data;
      });
    });
  }

  // ---- theme ---------------------------------------------------------------
  $('[data-theme-toggle]').addEventListener('click', function () {
    var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    store.set('wrld-theme', next);
    var meta = $('meta[name=theme-color]');
    if (meta) meta.content = next === 'dark' ? '#0a0a0a' : '#ffffff';
  });

  // ---- views ---------------------------------------------------------------
  function show(view) {
    $$('.tab').forEach(function (tab) { tab.setAttribute('aria-pressed', String(tab.dataset.view === view)); });
    $$('[data-panel]').forEach(function (panel) { panel.hidden = panel.dataset.panel !== view; });
    if (view === 'library') loadLibrary(false);
    if (view === 'taste') loadTaste();
  }
  $$('.tab').forEach(function (tab) { tab.addEventListener('click', function () { show(tab.dataset.view); }); });
  var currentView = function () { var t = $('.tab[aria-pressed="true"]'); return t ? t.dataset.view : 'swipe'; };

  // ---- unlock --------------------------------------------------------------
  var unlockForm = $('[data-unlock]');
  var unlockError = $('[data-unlock-error]');
  var deckParts = $$('[data-deck-wrap]');   // the reasons and the yes and no buttons
  var lookRow = $('[data-look]');
  var locked = true;                         // locked: anyone can look through the deck, nothing is saved
  var whoBtn = $('[data-who]');

  function showUnlock(message) {
    show('swipe');
    deckParts.forEach(function (part) { part.hidden = true; });
    locked = true;
    lookRow.hidden = false;
    deckEl.classList.add('is-look');
    unlockForm.hidden = false;
    whoBtn.hidden = true;
    // Keep a name that is already typed: a wrong passcode should not cost the person their name.
    if (!$('#voter').value) $('#voter').value = state.voter;
    unlockError.hidden = !message;
    unlockError.textContent = message || '';
  }
  function showDeck() {
    unlockForm.hidden = true;
    deckParts.forEach(function (part) { part.hidden = false; });
    locked = false;
    lookRow.hidden = true;
    deckEl.classList.remove('is-look');
    whoBtn.hidden = false;
    $('[data-who-name]').textContent = state.voter;
  }
  whoBtn.addEventListener('click', function () { showUnlock(''); resetDeck(); $('#voter').focus(); });

  function unlock() {
    var voter = $('#voter').value.trim().slice(0, 32);
    var pass = $('#pass').value;
    var button = $('[data-unlock-go]');
    if (button.disabled) return;
    var named = !!cleanVoter(voter);
    if (!named || !pass) {
      unlockError.hidden = false;
      unlockError.textContent = !voter ? 'Add your name so your answers can be told apart.'
        : !named ? 'Use letters or numbers in your name.' : 'Enter the passcode.';
      $(!named ? '#voter' : '#pass').focus();
      return;
    }
    button.disabled = true;
    state.pass = pass;
    api('/session', { method: 'POST', write: true }).then(function () {
      state.voter = voter;
      store.set(KEY_VOTER, voter);
      store.set(KEY_PASS, pass);
      $('#pass').value = '';
      showDeck();
      resetDeck();
      window.scrollTo(0, 0);   // on a phone the unlock card sits under the deck
    }).catch(function (err) {
      state.pass = '';
      store.del(KEY_PASS);
      showUnlock(err.status === 401 ? 'That passcode is not right.' : err.status === 429 ? 'Too many tries. Wait a minute and try again.' : err.status === 503 ? 'Voting is not set up yet.' : 'The vote store is not answering. Try again shortly.');
    }).then(function () { button.disabled = false; });
  }
  $('[data-unlock-go]').addEventListener('click', unlock);
  ['#voter', '#pass'].forEach(function (sel) {
    $(sel).addEventListener('keydown', function (event) { if (event.key === 'Enter') { event.preventDefault(); unlock(); } });
  });

  // ---- deck ----------------------------------------------------------------
  function fillCategories(select, categories, keep) {
    while (select.options.length > 1) select.remove(1);
    (categories || []).forEach(function (c) {
      var option = el('option', '', c.category.replace(/-/g, ' ') + ' (' + c.n + ')');
      option.value = c.category;
      select.appendChild(option);
    });
    select.value = keep || '';
  }

  // More cards to fetch? Voting: the store still holds unjudged ones. Looking only: the shuffle has pages left.
  function more() { return locked ? state.lookMore : state.remaining > state.queue.length; }

  function refill(retried) {
    if (state.loading) return;
    state.loading = true;
    var gen = state.gen, look = locked;
    var query = '?category=' + encodeURIComponent(state.category) + '&limit=24' +
      (look ? '&seed=' + state.seed + '&offset=' + state.offset : '&voter=' + encodeURIComponent(state.voter));
    // Let answers already sent land first, so the store's count of what is left needs no correcting here.
    var settled = look ? Promise.resolve() : waitForWrites();
    settled.then(function () { return api('/deck' + query); }).then(function (data) {
      if (gen !== state.gen) return;   // the category or the voter changed while this was on its way
      var have = Object.create(null);
      state.queue.forEach(function (c) { have[c.id] = true; });
      data.cards.forEach(function (card) {
        if (!have[card.id] && !state.seen[card.id] && httpsOnly(card.url)) state.queue.push(card);
      });
      state.total = data.total;
      if (look) {
        state.offset += data.cards.length;
        state.lookMore = data.cards.length > 0 && state.offset < data.total;
      }
      // An answer given while this request was out may or may not be in the store's count. Keep the store's
      // number: at worst it is briefly high, which costs one extra refill and never hides the last card.
      state.remaining = Math.max(data.remaining, state.queue.length);
      if (!state.reasonList.length) { state.reasonList = data.reasons || []; buildReasons(); }
      state.down = false;
      if (!state.ready) {
        fillCategories($('[data-category]'), data.categories, state.category);
        fillCategories($('[data-lib-category]'), data.categories, '');
        state.ready = true;
      }
      if (!state.notice) setStatus('');   // a notice about an answer that was not saved stays until the next answer
    }).catch(function () {
      if (gen === state.gen) state.down = true;
    }).then(function () {
      state.loading = false;
      // A reset that arrived mid-request could not start its own; start it now.
      if (gen !== state.gen) { refill(); return; }
      // Looking only, a page can hold nothing new (cards already passed). The offset has moved on, so ask again.
      if (look && locked && !state.queue.length && state.lookMore && !state.down) { refill(); return; }
      if (!look && !state.queue.length && state.remaining > 0 && !state.down) {
        if (!retried) { refill(true); return; }
        state.down = true;
      }
      render();
    });
  }

  function resetDeck() {
    state.gen += 1;
    state.queue = []; state.seen = Object.create(null); state.history = []; state.latest = Object.create(null);
    clearReasons();
    state.seed = newSeed(); state.offset = 0; state.lookMore = true; state.down = false;
    render();
    refill();
  }

  $('[data-category]').addEventListener('change', function (event) { state.category = event.target.value; resetDeck(); });

  function buildReasons() {
    var box = $('[data-reasons]');
    $$('.reason', box).forEach(function (b) { b.remove(); });
    state.reasonList.forEach(function (reason) {
      var button = el('button', 'reason', REASON_LABELS[reason] || reason);
      button.type = 'button';
      button.dataset.reason = reason;
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', function () {
        state.reasons[reason] = !state.reasons[reason];
        button.setAttribute('aria-pressed', String(!!state.reasons[reason]));
      });
      box.appendChild(button);
    });
  }
  function clearReasons() {
    state.reasons = {};
    $$('.reason').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
  }

  function shot(card, eager) {
    var box = el('div', 'shot');
    var src = httpsOnly(card.preview);
    var fallback = function () { box.textContent = ''; box.appendChild(el('div', 'no-shot', 'The preview did not load. Open it on 21st.dev to see it.')); };
    if (!src) { fallback(); return box; }
    var img = el('img');
    img.alt = 'Preview of ' + card.name;
    img.decoding = 'async';
    img.loading = eager ? 'eager' : 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.draggable = false;
    img.addEventListener('error', fallback);
    img.src = src;
    box.appendChild(img);
    return box;
  }

  function cardNode(card, depth) {
    var node = el('article', 'card ' + (depth === 0 ? 'is-top' : depth === 1 ? 'is-next' : 'is-third'));
    node.dataset.id = card.id;
    if (depth > 0) node.setAttribute('aria-hidden', 'true');
    var picture = shot(card, depth < 2);
    picture.appendChild(el('span', 'stamp yes', 'Yes'));
    picture.appendChild(el('span', 'stamp no', 'No'));
    picture.appendChild(el('span', 'chip', card.category.replace(/-/g, ' ')));
    node.appendChild(picture);

    // Title, then one row with the credit and the link, so the preview keeps most of the card.
    var meta = el('div', 'meta');
    meta.appendChild(el('h2', '', card.name));
    var by = el('div', 'by');
    by.appendChild(el('span', '', (card.author ? 'by @' + card.author + ' on ' : 'on ') + card.source));
    var link = el('a', 'open', 'Open the live version');
    link.href = httpsOnly(card.url);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    if (depth > 0) link.tabIndex = -1;
    by.appendChild(link);
    meta.appendChild(by);
    node.appendChild(meta);
    if (depth === 0) attachDrag(node);
    return node;
  }

  function render() {
    // Repainting replaces the card nodes. Under a finger that would drop the drag, so wait for it to end.
    if (state.dragging || state.busy) { state.repaint = true; return; }
    state.repaint = false;
    deckEl.textContent = '';
    var top = state.queue.slice(0, 3);
    if (!top.length) {
      var empty = el('div', 'empty');
      if (state.loading) {
        empty.appendChild(el('p', '', 'Loading the deck.'));
      } else if (state.down) {
        empty.appendChild(el('h2', '', 'The deck is not available yet'));
        empty.appendChild(el('p', '', 'The vote store is not answering. Try again shortly.'));
      } else {
        empty.appendChild(el('h2', '', state.category ? 'That is every card in this category' : 'That is every card for now'));
        empty.appendChild(el('p', '', 'New designs are added as they are found. See what your answers add up to in the Taste tab.'));
      }
      deckEl.appendChild(empty);
    }
    // Paint back to front so the top card sits last in the DOM.
    for (var i = top.length - 1; i >= 0; i--) deckEl.appendChild(cardNode(top[i], i));
    var judged = Object.keys(state.seen).length;
    $('[data-count]').textContent = !state.total ? '' : locked ? state.total + ' designs in the deck'
      : state.remaining + ' to go of ' + state.total + (judged ? ', ' + judged + ' this visit' : '');
    $('[data-look-next]').disabled = !top.length;
    $$('[data-act="yes"], [data-act="no"]').forEach(function (b) { b.disabled = !top.length; });
    $('[data-act="undo"]').disabled = !state.history.length;
  }

  // Writes for one card run one after another, in the order they were asked for, so an undo can never
  // overtake the answer it undoes and a new answer can never be erased by a late undo.
  var chains = Object.create(null);
  function waitForWrites() {
    return Promise.all(Object.keys(chains).map(function (id) { return chains[id]; }));
  }
  function write(cardId, send) {
    var next = (chains[cardId] || Promise.resolve()).then(send);
    chains[cardId] = next.catch(function () {});
    return next;
  }

  // Send the top card off to one side, then paint what is under it.
  // While it is leaving, no new answer is taken: the next one must be for a card the person can see on top.
  function leave(node, dir) {
    var finish = function () { state.busy = false; if (state.queue.length < 6 && more()) refill(); render(); };
    if (node && !reduced()) {
      state.busy = true;
      node.classList.remove('settle');
      node.classList.add('leave');
      node.style.transform = 'translate(' + dir * 140 + '%, 8%) rotate(' + dir * 14 + 'deg)';
      setTimeout(finish, 240);
    } else {
      finish();
    }
  }

  // An answer must be for the card the person is looking at. While a card is being dragged, only its own
  // release may answer (keys and buttons wait). And if the queue changed under a drag, say because an earlier
  // answer failed and came back on top, the released card is no longer the top one: put it back and repaint.
  function mayAnswer(card, fromNode) {
    if (!card || state.busy) return false;
    if (!fromNode) return !state.dragging;
    if (fromNode.dataset.id === card.id) return true;
    fromNode.classList.add('settle');
    fromNode.style.transform = '';
    render();
    return false;
  }

  // Looking only: move on to the next card. Nothing is sent and nothing is saved.
  function skip(dir, fromNode) {
    var card = state.queue[0];
    if (!mayAnswer(card, fromNode)) return;
    state.queue.shift();
    state.seen[card.id] = true;
    say(state.queue[0] ? 'Next: ' + state.queue[0].name : 'That is every card for now');
    leave(fromNode || $('.card.is-top', deckEl), dir);
  }

  function decide(vote, fromNode) {
    if (locked) { skip(vote === 'yes' ? 1 : -1, fromNode); return; }
    var card = state.queue[0];
    if (!mayAnswer(card, fromNode)) return;
    var reasons = Object.keys(state.reasons).filter(function (r) { return state.reasons[r]; });
    if (state.notice) { state.notice = false; setStatus(''); }
    state.queue.shift();
    state.seen[card.id] = true;
    state.history.push({ card: card, vote: vote });
    if (state.history.length > 30) state.history.shift();
    state.remaining = Math.max(state.remaining - 1, state.queue.length);
    clearReasons();
    say((vote === 'yes' ? 'Yes: ' : 'No: ') + card.name);

    var token = {};
    if (state.latest[card.id]) state.latest[card.id].gone = true;
    state.latest[card.id] = token;
    var voter = state.voter, gen = state.gen;
    write(card.id, function () {
      return api('/votes', { method: 'POST', write: true, body: { card_id: card.id, voter: voter, vote: vote, reasons: reasons } });
    }).then(null, function (err) {
      // Undone or answered again since: that later step owns the card now.
      if (token.gone) return;
      // The deck has changed since (another category or voter), so the card does not go back on top of it.
      // The person still has to know that nothing was saved: the card will come round again.
      if (gen !== state.gen) {
        if (err.status === 401) { state.pass = ''; store.del(KEY_PASS); showUnlock('The passcode has changed. Enter the new one to keep going.'); resetDeck(); }
        else { state.notice = true; setStatus('Your answer on "' + card.name + '" was not saved. It will come up again.'); }
        return;
      }
      // Put the card back: an answer that was not saved has not been given.
      delete state.seen[card.id];
      state.history = state.history.filter(function (h) { return h.card.id !== card.id; });
      state.queue.unshift(card);
      state.remaining += 1;
      clearReasons();
      render();
      if (err.status === 401) { state.pass = ''; store.del(KEY_PASS); showUnlock('The passcode has changed. Enter the new one to keep going.'); resetDeck(); }
      else { state.notice = true; setStatus(err.status === 429 ? 'Slow down a little: that answer was not saved.' : 'That answer was not saved. It is back on top of the deck.'); }
    });
    leave(fromNode || $('.card.is-top', deckEl), vote === 'yes' ? 1 : -1);
  }

  function undo() {
    if (locked || state.busy || state.dragging) return;
    var last = state.history.pop();
    if (!last) return;
    if (state.notice) { state.notice = false; setStatus(''); }
    if (state.latest[last.card.id]) state.latest[last.card.id].gone = true;
    state.latest[last.card.id] = {};
    var voter = state.voter;
    delete state.seen[last.card.id];
    state.queue.unshift(last.card);
    state.remaining += 1;
    clearReasons();
    render();
    say('Brought back: ' + last.card.name);
    write(last.card.id, function () {
      return api('/votes', { method: 'DELETE', write: true, body: { card_id: last.card.id, voter: voter } });
    }).catch(function () {
      state.notice = true;
      setStatus('The earlier answer could not be removed. Answer this card again to replace it.');
    });
  }

  $('[data-look-next]').addEventListener('click', function () { skip(-1); });

  $$('[data-act]').forEach(function (button) {
    button.addEventListener('click', function () {
      if (button.dataset.act === 'undo') undo(); else decide(button.dataset.act);
    });
  });

  document.addEventListener('keydown', function (event) {
    if (event.defaultPrevented || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    if (currentView() !== 'swipe') return;
    if (event.target.isContentEditable || (event.target.closest && event.target.closest('input, select, textarea, button, a'))) return;
    if (event.key === 'ArrowRight') { event.preventDefault(); decide('yes'); }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); decide('no'); }
    else if (event.key === 'z' || event.key === 'Z' || event.key === 'Backspace') { event.preventDefault(); undo(); }
  });

  // ---- drag ----------------------------------------------------------------
  function attachDrag(node) {
    var startX = 0, startY = 0, dx = 0, dy = 0, lastX = 0, lastT = 0, speed = 0, active = false, pointer = null;
    var yes = $('.stamp.yes', node), no = $('.stamp.no', node);

    node.addEventListener('pointerdown', function (event) {
      if (state.dragging || event.isPrimary === false || event.button !== 0 || event.target.closest('a, button')) return;
      active = true; pointer = event.pointerId;
      startX = lastX = event.clientX; startY = event.clientY; lastT = event.timeStamp; dx = dy = speed = 0;
      node.classList.remove('settle');
    });
    node.addEventListener('pointermove', function (event) {
      if (!active || event.pointerId !== pointer) return;
      // No button held and no drag under way: the press ended somewhere this card did not see (released off
      // the card before it was captured). Forget it, or plain hover would drag the card and a click would answer.
      if (event.buttons === 0 && !node.classList.contains('is-dragging')) { active = false; return; }
      dx = event.clientX - startX; dy = event.clientY - startY;
      if (!node.classList.contains('is-dragging')) {
        // Let a mostly vertical move scroll the page instead of dragging the card.
        if (Math.abs(dx) < 8 || Math.abs(dy) > Math.abs(dx)) return;
        node.classList.add('is-dragging');
        state.dragging = true;
        try { node.setPointerCapture(pointer); } catch (e) {}
      }
      var dt = event.timeStamp - lastT;
      if (dt > 0) speed = (event.clientX - lastX) / dt;
      lastX = event.clientX; lastT = event.timeStamp;
      node.style.transform = 'translate(' + dx + 'px, ' + dy * 0.25 + 'px) rotate(' + Math.max(-9, Math.min(9, dx / 30)) + 'deg)';
      var pull = Math.min(Math.abs(dx) / (node.offsetWidth * 0.3), 1);
      yes.style.opacity = dx > 0 ? pull : 0;
      no.style.opacity = dx < 0 ? pull : 0;
    });
    var end = function (event) {
      if (!active || (event.pointerId != null && event.pointerId !== pointer)) return;
      active = false;
      var dragging = node.classList.contains('is-dragging');
      node.classList.remove('is-dragging');
      if (!dragging) return;
      state.dragging = false;
      // Speed only counts as a fling if the pointer was still moving when it let go.
      if (event.timeStamp - lastT > 120) speed = 0;
      var far = Math.abs(dx) > node.offsetWidth * 0.32;
      var fast = Math.abs(speed) > 0.6 && Math.abs(dx) > 40;
      if (event.type === 'pointerup' && (far || fast)) { decide(dx > 0 ? 'yes' : 'no', node); return; }
      node.classList.add('settle');
      node.style.transform = '';
      yes.style.opacity = 0; no.style.opacity = 0;
      if (state.repaint) setTimeout(render, 220);   // a refill landed mid-drag; paint it once the card is back
    };
    node.addEventListener('pointerup', end);
    node.addEventListener('pointercancel', end);
    // No lostpointercapture handler: on touch, taking capture fires one straight away, which would end the drag.
  }

  // ---- library -------------------------------------------------------------
  var LIBRARY_PAGE = 60;
  var librarySeq = 0;
  var libraryShown = 0;   // how many cards the store has handed over for the current filter
  // append: add the next page under what is there. Otherwise start the list again for the current filter.
  function loadLibrary(append) {
    var grid = $('[data-library]');
    var status = $('[data-lib-status]');
    var moreBtn = $('[data-lib-more]');
    var seq = ++librarySeq;   // only the newest request may paint
    var mine = $('[data-lib-mine]').checked;
    if (!append) { libraryShown = 0; moreBtn.hidden = true; grid.textContent = ''; }
    if (mine && !cleanVoter(state.voter)) {
      grid.textContent = '';
      status.textContent = 'Unlock voting on the Swipe tab first. Your own yeses show here after that.';
      return;
    }
    var query = '?category=' + encodeURIComponent($('[data-lib-category]').value) + (mine ? '&voter=' + encodeURIComponent(state.voter) : '') +
      '&limit=' + LIBRARY_PAGE + '&offset=' + libraryShown;
    status.textContent = 'Loading.';
    moreBtn.disabled = true;
    waitForWrites().then(function () {
      if (seq === librarySeq) return api('/library' + query);
    }).then(function (data) {
      if (seq !== librarySeq || !data) return;
      if (!append) grid.textContent = '';
      libraryShown += data.cards.length;
      data.cards.forEach(function (card) {
        var href = httpsOnly(card.url);
        if (!href) return;
        var tile = el('a', 'tile');
        tile.href = href; tile.target = '_blank'; tile.rel = 'noopener noreferrer';
        tile.appendChild(shot(card, false));
        var meta = el('div', 'meta');
        meta.appendChild(el('h3', '', card.name));
        meta.appendChild(el('span', 'tally', card.yes + ' yes, ' + card.no + ' no, ' + card.category.replace(/-/g, ' ')));
        tile.appendChild(meta);
        grid.appendChild(tile);
      });
      moreBtn.hidden = !data.more;
      moreBtn.disabled = false;
      status.textContent = libraryShown ? '' : 'Nothing here yet. A yes on the Swipe tab puts a design in the library.';
    }).catch(function () {
      if (seq !== librarySeq) return;
      moreBtn.disabled = false;
      status.textContent = 'The vote store is not answering.';
    });
  }
  $('[data-lib-category]').addEventListener('change', function () { loadLibrary(false); });
  $('[data-lib-mine]').addEventListener('change', function () { loadLibrary(false); });
  $('[data-lib-more]').addEventListener('click', function () { loadLibrary(true); });

  // ---- taste ---------------------------------------------------------------
  function panel(title, wide) {
    var box = el('section', 'panel' + (wide ? ' wide' : ''));
    box.appendChild(el('div', 'eyebrow', title));
    return box;
  }
  function rows(items, nameKey) {
    var box = el('div', 'rows');
    items.forEach(function (item) {
      var row = el('div', 'row');
      row.appendChild(el('span', 'name', String(item[nameKey]).replace(/-/g, ' ')));
      var bar = el('div', 'bar');
      var fill = el('i');
      fill.style.width = Math.round((item.yes_rate || 0) * 100) + '%';
      bar.appendChild(fill);
      bar.setAttribute('role', 'img');
      bar.setAttribute('aria-label', Math.round((item.yes_rate || 0) * 100) + ' percent yes');
      row.appendChild(bar);
      row.appendChild(el('span', 'num', item.yes + ' of ' + item.votes));
      box.appendChild(row);
    });
    return box;
  }
  function chips(list, emptyText) {
    if (!list.length) return el('p', 'muted', emptyText);
    var box = el('div', 'lean');
    list.forEach(function (name) { box.appendChild(el('span', 'chip', String(name).replace(/-/g, ' '))); });
    return box;
  }
  var tasteSeq = 0;
  function loadTaste() {
    var root = $('[data-taste]');
    var status = $('[data-taste-status]');
    var seq = ++tasteSeq;   // only the newest request may paint
    root.textContent = '';
    status.textContent = 'Loading.';
    waitForWrites().then(function () {
      if (seq === tasteSeq) return api('/taste');
    }).then(function (data) {
      if (seq !== tasteSeq || !data) return;
      root.textContent = '';
      var totals = panel('So far', true);
      var stats = el('div', 'stats');
      [[data.totals.votes, 'answers'], [data.totals.voters, 'people'], [data.totals.cards, 'designs in the deck']].forEach(function (pair) {
        var stat = el('div', 'stat');
        stat.appendChild(el('b', '', String(pair[0] || 0)));
        stat.appendChild(el('span', '', pair[1]));
        stats.appendChild(stat);
      });
      totals.appendChild(stats);
      root.appendChild(totals);

      var toward = panel('Leaning toward');
      toward.appendChild(chips(data.leans_toward, 'Not enough answers yet. A lean needs five on one category or tag.'));
      root.appendChild(toward);
      var away = panel('Leaning away from');
      away.appendChild(chips(data.leans_away, 'Nothing is being turned down consistently yet.'));
      root.appendChild(away);

      if (data.categories.length) {
        var cats = panel('Yes rate by category', true);
        cats.appendChild(rows(data.categories, 'category'));
        root.appendChild(cats);
      }
      if (data.tags.length) {
        var tags = panel('Yes rate by trait', true);
        tags.appendChild(rows(data.tags, 'tag'));
        root.appendChild(tags);
      }
      var why = Object.keys(data.reasons).map(function (key) {
        var r = data.reasons[key];
        return { reason: REASON_LABELS[key] || key, yes: r.yes, votes: r.yes + r.no, yes_rate: r.yes + r.no ? r.yes / (r.yes + r.no) : 0 };
      }).filter(function (r) { return r.votes; });
      if (why.length) {
        var reasons = panel('When a reason was given', true);
        reasons.appendChild(rows(why, 'reason'));
        root.appendChild(reasons);
      }
      status.textContent = data.totals.votes ? '' : 'No answers yet. Start on the Swipe tab.';
    }).catch(function () { if (seq !== tasteSeq) return; root.textContent = ''; status.textContent = 'The vote store is not answering.'; });
  }

  // ---- start ---------------------------------------------------------------
  if (state.voter && state.pass) showDeck(); else showUnlock('');
  refill();
})();
