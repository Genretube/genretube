/* Video's tabs stay open. Home, Feed, Genres and Following each keep their own frame here, loaded once, so going from
   one to another shows the page as you left it, scrolled where it was, instead of loading it all again (Music works
   the same way). Pages opened from them (a search, a channel, a genre, You) open in the Genres frame, which is the
   app's index.html. A video, a Short and Music still take the whole screen. A tab page opened on its own (home.html,
   feed.html, following.html, index.html) comes here first: the first script in each page sends it. */
(function () {
  'use strict';
  const PAGES = { home: 'home.html', feed: 'feed.html', genres: 'index.html', following: 'following.html' };
  const ORIGIN = location.origin;
  const topLevel = window.parent === window;
  // the page this one sits in, which takes videos: Music (Video in its frame) or Watch (the page under the mini player)
  let up = null; try { if (!topLevel && typeof parent.openVideo === 'function') up = parent; } catch (e) { up = null; }
  // where you are is kept for Watch (its Back and the page under the mini player), as every top page does (gt-store.js)
  const atTop = topLevel || (() => { try { return /\/watch\.html$/.test(parent.location.pathname); } catch (e) { return false; } })();
  window.GT_TABS = true;
  if (up) window.openVideo = (id, t) => up.openVideo(id, t);

  // a link or an address: which tab it belongs to, and the page in that tab
  function where(href) {
    let u; try { u = new URL(href, location.href); } catch (e) { return null; }
    if (u.origin !== ORIGIN) return null;
    const f = u.pathname.split('/').pop() || 'home.html';
    if (f === 'tabs.html') return where(u.hash.slice(1) || 'home.html');
    if (f === 'home.html') return { tab: 'home', url: 'home.html' + u.search + u.hash };
    if (f === 'feed.html') return { tab: 'feed', url: 'feed.html' + u.search + u.hash };
    if (f === 'following.html') return { tab: 'following', url: 'following.html' + u.search + u.hash };
    if (f === 'index.html') {
      const h = u.hash.replace(/^#/, '');
      if (!h || h === 'home') return { tab: 'home', url: 'home.html' };
      return { tab: 'genres', url: 'index.html#' + h, route: h === 'genres' ? '' : h };
    }
    return null;
  }

  const st = document.createElement('style');
  st.textContent = 'html,body{margin:0;height:100%;background:#000;overflow:hidden}'
    + '.vt{position:fixed;left:0;top:0;width:100%;height:100%;border:0;background:#000;z-index:1}'
    + '.vt.on{z-index:2}.vt.off{visibility:hidden;pointer-events:none}';
  document.head.appendChild(st);

  const F = {}, base = {}, sig = {};
  let touched = 0;   // the last time a finger was on a tab
  let cur = '', hist = [], ret = null, pendRoute = null;
  const navIx = w => { try { return w.navigation && w.navigation.currentEntry ? w.navigation.currentEntry.index : -1; } catch (e) { return -1; } };
  const win = t => { try { return F[t] && F[t].__ready ? F[t].contentWindow : null; } catch (e) { return null; } };

  // what changes a page's content: follows, mutes, "not interested", your own genres and the settings. A tab you come
  // back to after one of these changed somewhere else loads again; anything else (what you watched) it takes in itself
  const SIGK = ['fol', 'lvl', 'gfol', 'sfol', 'mut', 'mutW', 'ni', 'custom', 'set'];   // and the genres you made (my): Home has a shelf for each, Feed a filter
  function signature() { try { const s = JSON.parse(localStorage.getItem('gt.app.v1') || '{}') || {}; return JSON.stringify(SIGK.map(k => s[k] === undefined ? null : s[k]).concat([(s.my || []).map(m => [m.id, m.n, m.home, m.cs])])); } catch (e) { return ''; } }

  function frame(tab, url) {
    if (F[tab]) return F[tab];
    const f = document.createElement('iframe');
    // out of sight by visibility, not display: a frame that isn't laid out loses its scroll place
    f.className = 'vt off'; f.title = 'genretube'; f.dataset.tab = tab;
    f.setAttribute('allow', 'autoplay; fullscreen; picture-in-picture; encrypted-media; clipboard-write; web-share');
    f.allowFullscreen = true;
    f.addEventListener('load', () => hook(tab, f));
    f.src = url;
    document.body.appendChild(f);
    F[tab] = f;
    early(tab, f, null);
    return f;
  }
  // a tab is ready when its page is built, not when its last picture has arrived: on a slower phone that wait was up to
  // half a second of the old tab staying put after a tap. (old: the page a reload is about to replace)
  function early(tab, f, old) {
    clearInterval(f.__w); const t0 = Date.now();
    f.__w = setInterval(() => {
      if (f.__ready || Date.now() - t0 > 20000) { clearInterval(f.__w); return; }
      try {
        const d = f.contentDocument, nv = d && d !== old && d.URL !== 'about:blank' && f.contentWindow.performance.getEntriesByType('navigation')[0];
        if (nv && nv.domContentLoadedEventEnd > 0) { clearInterval(f.__w); hook(tab, f); }
      } catch (e) { clearInterval(f.__w); /* its load event does it */ }
    }, 24);
  }

  // each time a frame has loaded: watch where its links go, and give it back its place
  function hook(tab, f) {
    let w; try { w = f.contentWindow; w.location.pathname; } catch (e) { return; }
    const mine = PAGES[tab];
    const p = w.location.pathname.split('/').pop();
    if (p !== mine) {
      // the frame went somewhere else by itself (a WebView without the navigation hooks below)
      const r = where(w.location.href), href = w.location.href;
      try { w.location.replace(tab === 'genres' ? 'index.html#genres' : mine); } catch (e) { /* it stays */ }
      if (r && r.tab !== tab) open(r, tab); else leave(href);
      return;
    }
    if (f.__doc === w.document) return;   // done when the page was built (early); this is its load event
    f.__doc = w.document; f.__ready = true;
    base[tab] = navIx(w);
    ['touchstart', 'touchmove', 'scroll', 'keydown'].forEach(k => w.addEventListener(k, () => { touched = Date.now(); try { top.GT_TOUCH = touched; } catch (e) { /* not ours */ } }, { passive: true, capture: true }));
    if (w.navigation) {
      w.navigation.addEventListener('navigate', e => onNav(e, tab, w));
      w.navigation.addEventListener('currententrychange', e => {
        // a page opened in Genres from another tab: back past it, back to that tab
        if (tab === 'genres' && ret && ret.base >= 0 && navIx(w) <= ret.base && !(e && e.navigationType === 'replace')) { const to = ret.from; ret = null; if (cur === 'genres') { hist.pop(); show(to, true); } }
        if (tab === cur) mark();
      });
    }
    w.addEventListener('hashchange', () => { if (tab === cur) mark(); });
    // a video playing with sound: Music hides its bar (music.js listens for this on the frame it opened)
    w.document.addEventListener('play', ev => { const v = ev.target; if (v && v.tagName === 'VIDEO') { try { document.dispatchEvent(new CustomEvent('gtplay', { detail: v })); } catch (x) { /* old */ } } }, true);
    if (tab === 'genres' && pendRoute) {
      const r = pendRoute; pendRoute = null;
      if (ret && ret.base < 0) ret.base = navIx(w);
      if (r === 'genres') toList(w); else step(w, r);
      setTimeout(() => { f.style.visibility = ''; }, 80);
    }
    if (tab === cur) { reveal(tab, true); mark(); }
    else if (!f.__shown) f.classList.add('off');
  }

  function onNav(e, tab, w) {
    if (e.defaultPrevented || !e.cancelable || e.navigationType === 'traverse' || e.navigationType === 'reload' || e.downloadRequest) return;
    const url = e.destination.url;
    if (e.destination.sameDocument) {
      // Home's old #routes (its search box, an avatar tap) open another page: straight there, so Home's history stays clean
      let t = null; try { t = typeof w.gtMap === 'function' ? w.gtMap(new URL(url).hash) : null; } catch (x) { t = null; }
      if (t) { e.preventDefault(); go(new URL(t, w.location.href).href, tab); }
      return;
    }
    const r = where(url);
    // its own page again with a new address (Following with a different view): the frame does it itself
    if (r && r.tab === tab && tab !== 'genres' && new URL(url).pathname === w.location.pathname) return;
    e.preventDefault();
    go(url, tab);
  }

  // the Genres frame back on the list of genres. Its whole address: a short one ('#genres') is read from this page's own
  // address, not the frame's, and led nowhere (after You or a search, Genres showed that page again until a second tap)
  const isList = w => w.location.hash.replace(/^#/, '') === 'genres';
  function toList(w) { try { if (!isList(w)) w.location.replace(w.location.pathname + w.location.search + '#genres'); } catch (e) { /* stays */ } }

  // open a page inside a frame, always as a new step. While the frame is still loading, setting its address alone swaps
  // the step it is on, which looked like Back: You, tapped just after the app started, went straight back to Home
  function step(w, h) {
    try {
      if (w.document.readyState !== 'complete' && w.navigation && w.navigation.navigate && w.location.hash !== '#' + h) {
        const p = w.navigation.navigate(w.location.pathname + w.location.search + '#' + h, { history: 'push' });
        p.committed.catch(() => { w.location.hash = h; }); p.finished.catch(() => {}); return;
      }
    } catch (e) { /* the plain way */ }
    w.location.hash = h;
  }

  function go(url, from) { const r = where(url); if (r) open(r, from); else leave(url); }

  // a page that isn't a tab (a video, a Short, Music, a path): it takes the whole screen, as before
  function leave(url) {
    let u; try { u = new URL(url, location.href); } catch (e) { return; }
    const f = u.pathname.split('/').pop();
    if (up && u.origin === ORIGIN) {
      const v = f === 'watch.html' && u.searchParams.get('v');
      if (v && /^[\w-]{11}$/.test(v)) { up.openVideo(v); return; }
      if (f === 'music.html') {
        let mm = null; try { mm = parent.gtMusicMode; } catch (x) { mm = null; }
        // a page of Music (Settings' Kept out, Your taste, Bring your music): that page, and Back from it is here again
        let mp = null; try { mp = u.hash.length > 1 && parent.gtMusicPage; } catch (x) { mp = null; }
        if (typeof mm === 'function') { if (typeof mp === 'function') mp(u.hash.slice(1)); else mm(); setTimeout(() => { unGo(cur); wake(cur, true); }, 450); return; }
      }
    }
    if (topLevel && f === 'music.html' && u.hash.length > 1) try { sessionStorage.setItem('gt.vret', u.hash); } catch (e) { /* blocked */ }   // Back from it comes back here (music.js)
    location.href = u.href;
  }

  let taps = 0;   // each page asked for; a later one wins
  function open(r, from) {
    const tab = r.tab; taps++;
    if (tab === 'genres') {
      const w = win('genres');
      if (r.route) {
        // a page of the Genres frame: a search, a channel, a genre, You. Back (or its arrow) returns to the tab you were on
        ret = from && from !== 'genres' ? { from, base: -1 } : ret;
        if (from && from !== 'genres') prev(from);
        if (w) { if (ret && ret.base < 0) ret.base = navIx(w); step(w, r.route); }
        else { if (!F.genres) frame('genres', 'index.html#genres'); pendRoute = r.route; }
      } else {
        ret = null;
        if (w && !isList(w)) {
          // the list is drawn first, then shown: the page that was open there doesn't flash by
          let done = false; const then = () => { if (done) return; done = true; w.removeEventListener('hashchange', then); base.genres = navIx(w); if (tap === taps) show('genres'); };
          const tap = taps; w.addEventListener('hashchange', then); setTimeout(then, 120); toList(w); return;
        }
        if (w) base.genres = navIx(w);
        else if (!F.genres) frame('genres', 'index.html#genres');
        else pendRoute = 'genres';   // still loading, maybe for a page you no longer want
      }
      show('genres', false, !!r.route);
      return;
    }
    const w = win(tab);
    if (w) {
      try {
        const u = new URL(r.url, location.href);
        if (u.search && u.search !== w.location.search) w.location.replace(r.url);
        else if (u.hash && u.hash !== w.location.hash) step(w, u.hash.slice(1));
      } catch (e) { /* as it is */ }
    } else if (!F[tab]) frame(tab, r.url);
    show(tab);
  }

  // where the Genres page you open came from, for its back arrow (gt.js asks gt.prev)
  function prev(from) { if (!atTop) return; try { sessionStorage.setItem('gt.prev', inner(here(from))); } catch (e) { /* blocked */ } }

  function show(tab, isBack, sub) {
    if (!F[tab]) frame(tab, tab === 'genres' ? 'index.html#genres' : PAGES[tab]);
    // Home is the root: from it Back leaves; from another tab it goes to the tab before
    if (!isBack) { if (tab === 'home') hist = ['home']; else { hist = hist.filter(t => t !== tab); hist.push(tab); } }
    seen(tab);
    if (cur === tab) { reveal(tab); return; }
    cur = tab; mark();
    if (F[tab].__ready) reveal(tab);
    else {
      if (!sub) early1(tab);
      setTimeout(() => { if (cur === tab) reveal(tab); }, 1500);   // still loading: show it loading rather than wait on
    }
  }

  function reveal(tab, loaded) {
    if (tab !== cur) return;
    const f = F[tab];
    if (f.classList.contains('on') && !f.classList.contains('off')) { if (loaded) tint(tab); return; }
    const was = Object.keys(F).find(k => k !== tab && F[k].classList.contains('on'));
    fixBar(tab);
    f.classList.remove('off'); f.__shown = true; f.classList.add('on');
    if (was && ahead !== tab) slidePill(tab, was);
    ahead = '';
    // a tab you switch to is there at once, as in Music; the pill's slide is the movement
    Object.keys(F).forEach(k => {
      if (k === tab || F[k].classList.contains('off')) return;
      const g = F[k]; g.classList.remove('on'); g.classList.add('off');
      quiet(k);
    });
    wake(tab);
  }

  // the tab bar inside a frame: which tab a link is (Home's own links are #routes, gtMap says where they go)
  function tabOf(a, w) {
    const h = a.getAttribute('href') || '';
    if (h.charAt(0) === '#') {
      let t = null; try { t = typeof w.gtMap === 'function' ? w.gtMap(h) : null; } catch (e) { t = null; }
      if (t) return (where(new URL(t, w.location.href).href) || {}).tab;
    }
    return (where(a.href) || {}).tab;
  }
  const barOf = w => { try { return [...w.document.querySelectorAll('#gttb, nav.tb')].find(b => b.getClientRects().length); } catch (e) { return null; } };
  // its own tab lit (a page under it, a search say, lights none), the pill where it belongs
  function fixBar(tab) {
    const w = win(tab), bar = w && barOf(w); if (!bar) return;
    const sub = tab === 'genres' && !/^#?(genres|g|my|mye|myo)?(\/|$)/.test(w.location.hash);
    bar.querySelectorAll('a[href]').forEach(a => { const on = !sub && tabOf(a, w) === tab; if (on !== a.hasAttribute('aria-current')) { if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); } });
    const p = bar.querySelector('.liq-p'); if (p && p.getAnimations) p.getAnimations().forEach(x => x.cancel());
  }
  // the pill slides from the tab you left to this one, as it does between pages
  function slidePill(tab, from) {
    const w = win(tab), bar = w && barOf(w), p = bar && bar.querySelector('.liq-p'); if (!p || !p.animate) return;
    const links = [...bar.querySelectorAll('a[href]')], a1 = links.find(a => tabOf(a, w) === tab), a0 = links.find(a => tabOf(a, w) === from);
    if (a0 && a1 && a1.hasAttribute('aria-current')) slide(p, a0, a1);
  }
  function slide(p, a0, a1) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = a => ({ l: a.offsetLeft + 4, w: a.offsetWidth - 8 }), b0 = box(a0), b1 = box(a1);
    p.animate([{ transform: `translate3d(${b0.l}px,0,0)`, width: b0.w + 'px', opacity: 1 }, { transform: `translate3d(${b1.l}px,0,0)`, width: b1.w + 'px', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  // a tab that still has to load: the bar you tapped moves its pill there now, so the tap is answered at once. That bar
  // is put right again when its own tab comes back (fixBar), and the new tab's pill then has no way left to slide
  let ahead = '';
  function early1(tab) {
    const on = Object.keys(F).find(k => k !== tab && F[k].classList.contains('on')), w = on && win(on), bar = w && barOf(w); if (!bar) return;
    const links = [...bar.querySelectorAll('a[href]')], to = links.find(a => tabOf(a, w) === tab); if (!to || to.hasAttribute('aria-current')) return;
    const from = links.find(a => a.hasAttribute('aria-current')), p = bar.querySelector('.liq-p');
    links.forEach(a => { if (a !== to) a.removeAttribute('aria-current'); }); to.setAttribute('aria-current', 'page');
    if (from && p && p.animate) slide(p, from, to);
    ahead = tab;
  }
  // a tab going out of sight: its videos stop, a box you were typing in lets go, and what it was built from is noted
  function quiet(tab) {
    const w = win(tab); if (!w) return;
    sig[tab] = signature();
    try { w.document.querySelectorAll('video,audio').forEach(m => { if (!m.paused) m.pause(); }); } catch (e) { /* gone */ }
    try { const a = w.document.activeElement; if (a && a !== w.document.body && a.blur) a.blur(); } catch (e) { /* gone */ }   // no keyboard left up over the next tab
  }
  // a tab coming back: loads again if your follows or settings changed meanwhile; otherwise it hears it was shown
  // again (Feed marks what you watched since, the status bar takes its colour)
  function wake(tab, skipSig) {
    const w = win(tab); if (!w) return;
    if (!skipSig && sig[tab] && sig[tab] !== signature()) { sig[tab] = ''; F[tab].__ready = false; const d0 = w.document; try { w.location.reload(); early(tab, F[tab], d0); } catch (e) { /* stays */ } return; }
    try { w.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); } catch (e) { /* old */ }
    try { if (w.gtTopTint) w.gtTopTint(); } catch (e) { /* none */ }
  }
  // the Video / Music switch in a tab stays on Music after a tap that went to Music: put it back on Video, whichever
  // script drew it (since 1.63 the Video side stays loaded under Music, so nothing else resets it)
  function unGo(tab) { const w = win(tab); try { w.document.querySelectorAll('.vmp.go').forEach(a => a.classList.remove('go')); w.document.documentElement.classList.remove('gt-leave'); } catch (e) { /* gone */ } }
  function tint(tab) { const w = win(tab); try { if (w && w.gtTopTint) w.gtTopTint(); } catch (e) { /* none */ } }
  // Music and Watch ask the page they show for the status bar colour
  window.gtTopTint = () => { const w = win(cur); try { if (w && w.gtTopTint) w.gtTopTint(); } catch (e) { /* none */ } };

  // asked by a tab with a lot to work out (Home, home7.js): 2 = a tab you tapped is still opening, 1 = you're on another tab
  window.gtTabWait = tab => (cur === tab ? 0 : F[cur] && !F[cur].__ready ? 2 : 1);

  const inner = s => String(s || '').replace(/^tabs\.html#/, '');
  function here(tab) { const w = win(tab || cur); try { const L = w.location; return L.pathname.split('/').pop() + L.search + L.hash; } catch (e) { return PAGES[tab || cur] || 'home.html'; } }
  // this page's address says which tab and page you're on (a reload, the app's Back and Watch go by it)
  function mark() {
    const h = here();
    try { history.replaceState(history.state, '', location.pathname + '#' + h); } catch (e) { /* blocked */ }
    if (!atTop) return;
    try {
      const last = inner(sessionStorage.getItem('gt.from'));
      if (last && last.split(/[?#]/)[0] !== h.split(/[?#]/)[0]) sessionStorage.setItem('gt.prev', last);
      sessionStorage.setItem('gt.from', 'tabs.html#' + h);
    } catch (e) { /* blocked */ }
  }

  // Back: the page's own first (a sheet, a view, a page opened inside it), then the tab before, then out of Video
  window.GT_BACK = () => {
    const w = win(cur);
    try { if (w && w.GT_BACK && w.GT_BACK()) return true; } catch (e) { /* its own */ }
    // an open sheet closes first (Back went to the tab before and left it open)
    try { const s = w && w.document.querySelector('.sheet.on'), sc = s && w.document.getElementById('scrim'); if (sc) { sc.click(); return true; } } catch (e) { /* not drawn */ }
    try {
      if (w && w.navigation && w.navigation.canGoBack && navIx(w) > (base[cur] == null ? 0 : base[cur])) {
        const p = w.navigation.back(); if (p) { if (p.committed) p.committed.catch(() => {}); if (p.finished) p.finished.catch(() => {}); }
        return true;
      }
    } catch (e) { /* no navigation API */ }
    if (ret && cur === 'genres') { const to = ret.from; ret = null; hist.pop(); show(to, true); return true; }
    if (hist.length > 1) { hist.pop(); show(hist[hist.length - 1], true); return true; }
    // at the top of the app the frames' own history entries are skipped too (MainActivity), so one Back leaves
    return topLevel ? 'leave:tabs.html' : false;
  };

  // the address changed from outside (Watch pointing the page under its mini player somewhere): go there
  addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h && h !== here()) { const r = where(h); if (r) open(r, cur); } });
  // Watch: a page opened under its mini player goes into the tab it belongs to here
  window.gtTabsGo = url => { const r = where(url); if (!r) return false; open(r, cur); return true; };

  // Music opened a page here from its Settings (Edit Home, your subscriptions): true when that page is the one you see,
  // with nothing open over it; this side then steps back to where it was, and Music shows again
  window.gtTabsOff = url => {
    const w = win(cur), r = where(url); if (!w || !r || r.tab !== cur || here() !== r.url) return false;
    try { if (w.document.querySelector('.sheet.on')) return false; } catch (e) { return false; }
    window.GT_BACK(); return true;
  };

  // the tabs you used last time load out of sight once this one is up, one at a time, so they're ready when you go
  const SEEN = 'gt.tabs.seen';
  function seen(tab) { try { const s = (JSON.parse(localStorage.getItem(SEEN) || '[]') || []).filter(t => t !== tab && PAGES[t]); s.unshift(tab); localStorage.setItem(SEEN, JSON.stringify(s.slice(0, 4))); } catch (e) { /* blocked */ } }
  function warm() {
    if (document.hidden || (navigator.deviceMemory && navigator.deviceMemory < 4)) return;
    let s = []; try { s = JSON.parse(localStorage.getItem(SEEN) || '[]') || []; } catch (e) { s = []; }
    // the Genres frame also opens channels, search, You and Settings, so it is made ready even before you ever went there
    if (!s.includes('genres')) s.splice(1, 0, 'genres');
    const next = s.find(t => PAGES[t] && !F[t]); if (!next) return;
    // a page starting up holds every tab still for a moment (they share one thread): never while you scroll or tap
    // (nor while Music is on screen with Video waiting behind it)
    let away = false, last = touched;
    try { last = Math.max(touched, top.GT_TOUCH || 0); away = !topLevel && typeof parent.gtMusicMode === 'function' && !parent.document.body.classList.contains('vmode'); } catch (e) { away = false; }
    if (away || Date.now() - last < 3000) { setTimeout(warm, away ? 4000 : 1500); return; }
    frame(next, next === 'genres' ? 'index.html#genres' : PAGES[next]).addEventListener('load', warmSoon, { once: true });
  }
  function warmSoon() { setTimeout(() => { if (window.requestIdleCallback) requestIdleCallback(warm, { timeout: 4000 }); else warm(); }, 1500); }

  // the first page: the address after # (tabs.html#feed.html), Home when there's none. A cold start (?intro=1) opens
  // on the page chosen in Settings > Open the app on, as intro.js did
  let start = where(location.hash.slice(1) || 'home.html') || { tab: 'home', url: 'home.html' };
  if (/[?&]intro=1/.test(start.url)) {
    let pick = ''; try { pick = ((JSON.parse(localStorage.getItem('gt.app.v1') || 'null') || {}).set || {}).start || ''; } catch (e) { pick = ''; }
    if (pick === 'music') { location.replace('music.html'); return; }
    const to = { feed: 'feed.html', genres: 'index.html#genres', following: 'following.html' }[pick];
    if (to) start = where(to);
  }
  hist = [start.tab]; cur = start.tab;
  if (start.tab === 'genres') { frame('genres', 'index.html#genres'); if (start.route) { pendRoute = start.route; F.genres.style.visibility = 'hidden'; } }
  else frame(start.tab, start.url);
  F[start.tab].classList.remove('off'); F[start.tab].__shown = true; F[start.tab].classList.add('on');
  seen(start.tab);
  F[start.tab].addEventListener('load', warmSoon, { once: true });
})();
