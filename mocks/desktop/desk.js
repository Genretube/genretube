/* genretube for Windows: the shared window around every board (wallpaper, board bar, glass, sidebar, title bar,
   right-click menu, tooltips, toast, themes). A board has <div class="win" id="win"><div class="main" id="main">…</div></div>,
   loads data.js and this file, then its own script. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
// Settings > Open the window on: only the first page a new window shows (Home, as the app opens it), never Home opened later
(function () {
  try {
    if (window.top !== window || sessionStorage.getItem('gt.win')) return; sessionStorage.setItem('gt.win', '1');
    if (document.body.dataset.page !== 'home' || location.search || location.hash) return;
    const go = { feed: 'feed.html', genres: 'genres.html', following: 'following.html', music: 'music.html' }[(JSON.parse(localStorage.getItem('gt.d.prefs') || 'null') || {}).start];
    if (go) location.replace(go);
  } catch (e) { }
})();
const TODAY = /^https?:$/.test(location.protocol) && window.GTNative ? new Date() : new Date('2026-12-22T12:00:00Z');
const G = Object.fromEntries(D.genres.map(g => [g.id, g]));
const lift = hex => { const n = parseInt(hex.slice(1), 16); const r = n >> 16, g = n >> 8 & 255, b = n & 255, m = Math.max(r, g, b), k = 205 / m; return `rgb(${Math.min(255, r * k | 0)},${Math.min(255, g * k | 0)},${Math.min(255, b * k | 0)})`; };
const col = gid => lift(G[gid].color);
const I = (d, cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const P = {
  home: 'M3.5 10.5 12 3.5l8.5 7V20a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z',
  feed: 'M5 3.5h14a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 12V5A1.5 1.5 0 0 1 5 3.5zM3.5 17h17M3.5 20.5h11',
  genres: 'M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z',
  following: 'M6 3.5h12M4 7h16v13.5H4zM10.3 10.8v6l5-3z',
  paths: 'M6 20.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM18 8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM8.5 18H16a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h7.5',
  history: 'M3.8 12a8.2 8.2 0 1 0 2.4-5.8M3.8 3.8v4h4M12 8v4.2l2.8 1.8',
  later: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 7.5V12l3 2',
  lists: 'M4 6h13M4 11h13M4 16h7M15.5 14v6.5l5-3.25z',
  dl: 'M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14',
  play: 'M8 5.5v13l11-6.5z',
  pause: 'M7 5h3.6v14H7zM13.4 5H17v14h-3.6z',
  plus: 'M12 5v14M5 12h14', check: 'M5 12.5l4.5 4.5L19 7.5', x: 'M6 6l12 12M18 6 6 18',
  left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', down: 'M6 9l6 6 6-6', up: 'M6 15l6-6 6 6',
  pip: 'M3.5 6.5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2zM12.5 12.5h6v5h-6z',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  no: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM6 6l12 12',
  ch: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c1.1-3.6 4-5.5 7.5-5.5s6.4 1.9 7.5 5.5',
  sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  search: 'M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM15.5 15.5l5 5',
  listen: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM10 8.8v6.4l5.2-3.2z',
  studio: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4',
  library: 'M5 4v16M9 4v16M13.5 4.5l5.5 15',
  mic: 'M12 14.5a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5.5a3 3 0 0 0 3 3zM6.5 11a5.5 5.5 0 0 0 11 0M12 16.5V20',
  radio: 'M4 9.5h16v10.5H4zM7 9.5 17 4M8.5 18a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4zM14 14h3.5M14 17.5h3.5',
  book: 'M4.5 5.5c2.6-1.2 5.1-1.2 7.5.6 2.4-1.8 4.9-1.8 7.5-.6v13c-2.6-1.2-5.1-1.2-7.5.6-2.4-1.8-4.9-1.8-7.5-.6zM12 6.1v13',
  heart: 'M12 19.5s-7.5-4.4-7.5-10a4.2 4.2 0 0 1 7.5-2.6 4.2 4.2 0 0 1 7.5 2.6c0 5.6-7.5 10-7.5 10z',
  chart: 'M5 20V11M10 20V4M15 20v-7M20 20V8',
};
const views = n => n >= 1e9 ? (n / 1e9).toFixed(1).replace(/\.0$/, '') + 'B' : n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : '' + n;
const ago = d => { const days = Math.round((TODAY - new Date(d + 'T12:00:00Z')) / 864e5);
  if (days < 1) return 'today'; if (days < 7) return days + (days === 1 ? ' day ago' : ' days ago');
  if (days < 30) { const w = Math.round(days / 7); return w + (w === 1 ? ' week ago' : ' weeks ago'); }
  if (days < 365) { const m = Math.round(days / 30.4); return m + (m === 1 ? ' month ago' : ' months ago'); }
  const y = Math.round(days / 365); return y + (y === 1 ? ' year ago' : ' years ago'); };
const secs = s => s.split(':').reduce((a, b) => a * 60 + +b, 0);
const clock = t => { t = Math.max(0, Math.floor(t)); const h = t / 3600 | 0, m = (t % 3600) / 60 | 0, s = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/* ---------- the window around the page ---------- */
const BOARDS = [['home', 'Home', 'home.html'], ['feed', 'Feed', 'feed.html'], ['genres', 'Genres', 'genres.html'], ['following', 'Following', 'following.html'], ['paths', 'Paths', 'paths.html'], ['you', 'You', 'you.html'], ['search', 'Search', 'search.html'], ['music', 'Music', 'music.html'], ['watch', 'Watch', 'watch.html'], ['settings', 'Settings', 'settings.html']];
const LIB = { history: 'history', later: 'pl/later', lists: 'lists', dl: 'pl/dl' };
const PAGE = document.body.dataset.page;
(function chrome() {
  const win = $('#win');
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const theme = store('gt.desk.theme') || 'wall', wall = store('gt.desk.wall') || 'dusk';
  document.body.classList.add('t-' + theme);
  // inside genretube for Windows: the window is the real one (no board bar, no painted desktop behind it)
  if (window.GTApp) document.body.classList.add('app');
  // the app ships only the board pictures it uses: one it doesn't have stays empty instead of showing a broken picture
  if (window.GTApp) document.addEventListener('error', e => { const t = e.target; if (t && t.tagName === 'IMG' && /\/img\//.test(t.src)) t.style.visibility = 'hidden'; }, true);
  daThumbs();
  win.insertAdjacentHTML('beforebegin', `<div class="wall w-${wall}" id="wall"></div>
  <div class="board">
    <div class="tag"><img src="img/icon-192.png" alt=""><b>genretube for Windows</b><span>${esc(document.body.dataset.label || '')}</span></div>
    <div class="bseg" data-set="board"><em>Page</em>${BOARDS.map(([k, t, f]) => `<button data-v="${f}" aria-pressed="${k === PAGE}">${t}</button>`).join('')}</div>
    <div class="sp"></div>
    <div class="bseg" data-set="theme"><em>Theme</em>${[['wall', 'Wallpaper'], ['forest', 'Forest'], ['dark', 'Dark'], ['light', 'Light']].map(([k, t]) => `<button data-v="${k}" aria-pressed="${k === theme}">${t}</button>`).join('')}</div>
    <div class="bseg" data-set="wall"><em>Desktop</em>${[['dusk', 'Dusk'], ['ocean', 'Ocean'], ['pale', 'Pale']].map(([k, t]) => `<button data-v="${k}" aria-pressed="${k === wall}">${t}</button>`).join('')}</div>
  </div>`);
  const FOLLOW = window.GS && (window.GTApp || (/^https?:$/.test(location.protocol) && window.GTNative)) ? GS.genres().filter(g => G[g]).slice(0, 12) : ['science', 'history', 'engineering', 'docs', 'food'], MUSIC = PAGE === 'music';
  const navA = (k, t, ic) => `<a href="#" data-k="${k}"${k === 'history' ? ' data-l="History (what you watched)"' : ''} aria-label="${esc(t)}">${ic}<span class="lbl">${esc(t)}</span></a>`;
  win.insertAdjacentHTML('afterbegin', `<div class="acr"></div>
  <aside class="side">
    <div class="brand"><button class="navt" data-navt aria-label="Menu">${I('M4 6.5h16M4 12h16M4 17.5h16')}</button><img src="img/icon-192.png" alt=""><b>genretube</b></div>
    <div class="vm${MUSIC ? ' mu' : ''}" id="vm"><i></i><button${MUSIC ? '' : ' class="on"'}>Video</button><button${MUSIC ? ' class="on"' : ''}>Music</button></div>
    <div class="scroll"><nav class="nav" id="nav"><span class="ind"></span>
      ${MUSIC ? `${[['m-', 'Listen Now', 'listen'], ['m-studio', 'Studio', 'studio'], ['m-s', 'Search', 'search'], ['m-lib', 'Library', 'library']].map(([k, t, ic]) => navA(k, t, I(P[ic]))).join('')}
      <div class="grp">Listen to</div>
      ${[['m-pods', 'Podcasts', 'mic'], ['m-radio', 'Radio', 'radio'], ['m-books', 'Audiobooks', 'book']].map(([k, t, ic]) => navA(k, t, I(P[ic]))).join('')}
      <div class="grp">Your library</div>
      ${[['m-lib/liked', 'Liked songs', 'heart'], ['m-lib/recent', 'Recently played', 'history'], ['m-lib/pls', 'Playlists', 'lists'], ['m-stats', 'Your Replay', 'chart'], ...(window.GTApp && !(window.GTNative && GTNative.dlStart) ? [] : [['m-lib/dl', 'Downloads', 'dl']])].map(([k, t, ic]) => navA(k, t, I(P[ic]))).join('')}
      ${navA('m-set', 'Music settings', I(P.sliders))}` : `${[['home', 'Home'], ['feed', 'Feed'], ['genres', 'Genres'], ['following', 'Following'], ['paths', 'Paths']].map(([k, t]) => navA(k, t, I(P[k]))).join('')}
      <div class="grp">Library</div>
      ${[['history', 'History'], ['later', 'Watch later'], ['lists', 'Playlists'], ...(window.GTApp && !(window.GTNative && GTNative.dlStart) ? [] : [['dl', 'Downloads']])].map(([k, t]) => navA(k, t, I(P[k]))).join('')}
      <div class="grp" data-grp="genres">Your genres</div>
      ${FOLLOW.map(g => navA('g-' + g, G[g].name, `<span class="dot"><i style="--c:${col(g)}"></i></span>`)).join('')}
      ${navA('add', FOLLOW.length ? 'Follow more genres' : 'Pick your genres', I(P.plus)).replace('<a ', '<a class="more" ')}`}
    </nav></div>
    <div class="me" role="link" aria-label="You"><span class="av">${I(P.ch)}</span><b>You</b><button aria-label="Settings" data-tip="Settings">${I(P.sliders)}</button></div>
  </aside>`);
  win.insertAdjacentHTML('beforeend', `<div class="navscrim" id="navscrim"></div><div class="tb" id="tb">
    <button class="navt" data-navt aria-label="Menu">${I('M4 6.5h16M4 12h16M4 17.5h16')}</button>
    <button class="back" aria-label="Back" data-tip="Back" data-key="Alt+Left" data-tip-down${PAGE === 'home' && history.length < 2 ? ' disabled' : ''}>${I(P.left)}</button>
    <div class="vm tbvm${MUSIC ? ' mu' : ''}" role="group" aria-label="Video or Music"><i></i><button${MUSIC ? '' : ' class="on"'}>Video</button><button${MUSIC ? ' class="on"' : ''}>Music</button></div>
    <label class="srch">${I(P.search)}<input id="q" placeholder="${MUSIC ? 'Search songs, artists, albums, lyrics' : 'Search videos, creators, genres'}" autocomplete="off"><kbd>/</kbd></label>
    <div class="cap">
      <button class="mn" aria-label="Minimize"><svg viewBox="0 0 10 10"><path d="M0 5.5h10"/></svg></button>
      <button aria-label="Maximize" id="maxb"><svg viewBox="0 0 10 10"><rect x=".5" y=".5" width="9" height="9" rx="1"/></svg></button>
      <button class="x" aria-label="Close"><svg viewBox="0 0 10 10"><path d="M.5.5l9 9M9.5.5l-9 9"/></svg></button>
    </div></div>`);
  document.body.insertAdjacentHTML('beforeend', `<div class="menu" id="menu"></div><div class="tip" id="tip"></div>
    <div class="toast" id="toast">${I(P.check)}<span></span><button class="tu" hidden>Undo</button></div>`);
  $('#toast .tu').addEventListener('click', () => { const f = _tu; _tu = null; $('#toast').classList.remove('on', 'act'); if (f) f(); });
  // Back goes one step, like a browser: a page can handle it first (Genres: a genre goes back to the list)
  $('.back').addEventListener('click', () => { if (window.onBack && window.onBack()) return; if (history.length > 1) history.back(); else if (PAGE !== 'home') location.href = 'home.html'; });
  addEventListener('keydown', e => { if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); $('.back').click(); } });
  addEventListener('mouseup', e => { if (e.button === 3) { e.preventDefault(); $('.back').click(); } });

  // sidebar: always folded to its icons. Resting the mouse on it opens it and the page moves over to make room;
  // it folds again when the mouse leaves. Picking a page keeps it open while the mouse is still on it.
  // On a narrow window it hides completely and the title bar's menu button brings it in over the page.
  const B = document.body, side = $('.side');
  let mode = '', pT = null, armed = false;
  // nothing slides while the page is first drawn: the sidebar is simply there, folded or open
  B.classList.add('boot'); requestAnimationFrame(() => requestAnimationFrame(() => B.classList.remove('boot')));
  const fit = () => {
    const m = win.clientWidth < 760 ? 'mini' : 'rail';
    if (m !== mode) { mode = m; B.classList.remove('navopen', 'peek', 'pin'); }
    B.classList.toggle('rail', mode === 'rail' && !B.classList.contains('peek')); B.classList.toggle('mini', mode === 'mini');
  };
  const open = pin => { clearTimeout(pT); B.classList.add('peek'); B.classList.toggle('pin', !!pin); B.classList.remove('rail'); };
  const shut = () => { clearTimeout(pT); B.classList.remove('navopen', 'peek', 'pin'); B.classList.toggle('rail', mode === 'rail'); };
  // coming from a page where the sidebar was open under the mouse: it is still open here
  let carried = false; try { carried = sessionStorage.getItem('gt.peek') === '1'; sessionStorage.removeItem('gt.peek'); } catch (e) {}
  fit(); if (carried && mode === 'rail') { open(); armed = true; }
  new ResizeObserver(fit).observe(win);
  addEventListener('pagehide', () => { try { sessionStorage.setItem('gt.peek', B.classList.contains('peek') && side.matches(':hover') ? '1' : ''); } catch (e) {} });
  // a page that loads under the mouse waits until the mouse has left the sidebar once, so it never springs open by itself
  addEventListener('mousemove', e => { const inside = side.contains(e.target); if (!inside) armed = true;
    if (carried && !inside && B.classList.contains('peek') && !B.classList.contains('pin')) pT = setTimeout(shut, 240); }, { once: true });
  side.addEventListener('mouseenter', () => { clearTimeout(pT); if (!armed || mode !== 'rail' || B.classList.contains('peek')) return; pT = setTimeout(() => open(), 40); });
  side.addEventListener('mouseleave', () => { armed = true; clearTimeout(pT); if (B.classList.contains('peek') && !B.classList.contains('pin')) pT = setTimeout(shut, 260); });
  document.addEventListener('click', e => {
    if (e.target.closest('[data-navt]')) {
      if (mode === 'mini') { B.classList.toggle('navopen'); return; }
      if (B.classList.contains('peek')) { shut(); armed = false; } else open(true);
      return;
    }
    if (e.target.closest('#navscrim') || (B.classList.contains('navopen') && e.target.closest('#nav a'))) B.classList.remove('navopen');
  });
  addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });

  // the genres you made come first under Your genres, on every page
  window.navOwn = () => { const at = $('#nav [data-grp=genres]'); if (!at || !window.GS || !GS.own) return; const on = ($('#nav a.on') || { dataset: {} }).dataset.k;
    $$('#nav a[data-k^="o-"]').forEach(a => a.remove());
    at.insertAdjacentHTML('afterend', GS.own().my.slice(0, 12).map(m => navA('o-' + m.id, m.n, `<span class="dot"><i style="--c:${lift(/^#[0-9a-f]{6}$/i.test(m.c) ? m.c : '#5B3A8C')}"></i></span>`)).join(''));
    const a = on && $(`#nav a[data-k="${on}"]`); if (a) a.classList.add('on'); };
  navOwn(); document.addEventListener('gtstore', e => { if (e.detail && e.detail.key === 'own') { navOwn(); placeInd($('#nav a.on')); } });

  // sidebar: Win11's sliding accent bar
  const ind = $('#nav .ind');
  window.placeInd = (a, jump) => { if (!a) { ind.style.opacity = 0; return; } ind.style.opacity = 1; if (jump) ind.style.transition = 'none'; ind.style.transform = `translateY(${a.offsetTop + 11}px)`; if (jump) { ind.offsetHeight; ind.style.transition = ''; } };
  const on = $(`#nav a[data-k="${PAGE}"]`); if (on) on.classList.add('on');
  placeInd(on, true); document.fonts.ready.then(() => placeInd($('#nav a.on'), true));
  $('#nav').addEventListener('click', e => { const a = e.target.closest('a'); if (!a) return; e.preventDefault();
    // Music's places belong to the Music page
    if (/^m-/.test(a.dataset.k)) { if (window.mNav) mNav(a.dataset.k.slice(2)); return; }
    const bd = BOARDS.find(b => b[0] === a.dataset.k); if (bd) { if (PAGE !== bd[0]) location.href = bd[2]; else document.dispatchEvent(new Event('navself')); return; }
    // a genre in the sidebar opens it on the Genres page
    if (/^o-/.test(a.dataset.k)) { const h = '#my/' + a.dataset.k.slice(2); if (PAGE === 'genres') location.hash = h; else location.href = 'genres.html' + h; return; }   // one you made
    if (/^g-|^add$/.test(a.dataset.k)) { const h = a.dataset.k === 'add' ? '' : '#' + a.dataset.k.slice(2); if (PAGE === 'genres') { if (h) location.hash = h; } else location.href = 'genres.html' + h; return; }
    // Library opens a part of the You page
    const lib = LIB[a.dataset.k]; if (lib) { if (PAGE === 'you') location.hash = lib; else location.href = 'you.html#' + lib; } });
  // You (bottom of the sidebar) opens the You page; its button opens Settings
  $('.me').addEventListener('click', e => { if (e.target.closest('button')) { const mus = PAGE === 'music'; if (PAGE !== 'settings') location.href = 'settings.html' + (mus ? '#m' : ''); return; }
    if (PAGE === 'you') { if (location.hash) location.hash = ''; else document.dispatchEvent(new Event('navself')); } else location.href = 'you.html'; });
  // a page with parts (You) says which sidebar item is the current one
  window.navOn = (k, jump) => { $$('#nav a').forEach(x => x.classList.toggle('on', x.dataset.k === k)); $('.me').classList.toggle('on', k === 'you'); placeInd($('#nav a.on'), jump); };
  // Video and Music: the pill slides, then the other side of the app opens
  // (one in the sidebar, one in the title bar: the sidebar is folded to icons most of the time, so the title bar's is the one you see)
  const vmSet = mu => $$('.vm').forEach(v => { v.classList.toggle('mu', mu); v.querySelectorAll('button').forEach(x => x.classList.toggle('on', ((window.GTLang ? GTLang.src(x) : x.textContent) === 'Music') === mu)); });
  $$('.vm').forEach(el => el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.classList.contains('on')) return;
    const mu = (window.GTLang ? GTLang.src(b) : b.textContent) === 'Music'; vmSet(mu);
    // in the app both sides stay open (a song keeps playing while you browse videos): the switch only swaps them
    if (window.GTApp) { setTimeout(() => GTApp.side(mu ? 'music' : 'video'), 200); setTimeout(() => vmSet(MUSIC), 700); return; }
    setTimeout(() => { location.href = mu ? 'music.html' : 'home.html'; }, 280); }));

  // board bar: pages, themes (the new one opens as a circle from the click), desktop wallpaper
  $('.board').addEventListener('click', e => {
    const em = e.target.closest('.bseg em'); if (em) { const bs = [...em.parentElement.querySelectorAll('button')]; const i = bs.findIndex(x => x.getAttribute('aria-pressed') === 'true'); bs[(i + 1) % bs.length].click(); return; }
    const b = e.target.closest('.bseg button'); if (!b) return; const set = b.parentElement.dataset.set, v = b.dataset.v;
    if (set === 'board') { if (b.getAttribute('aria-pressed') !== 'true') location.href = v; return; }
    b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    if (set === 'theme') setTheme(v, e.clientX, e.clientY);
    else if (set === 'wall') { $('#wall').className = 'wall w-' + v; store('gt.desk.wall', v); }
    else document.dispatchEvent(new CustomEvent('bset', { detail: { set, v } }));   // a board's own switch
  });
  window.setTheme = (v, x, y) => {
    store('gt.desk.theme', v);
    const apply = () => { document.body.classList.remove('t-wall', 't-forest', 't-dark', 't-light'); document.body.classList.add('t-' + v); document.dispatchEvent(new Event('theme')); };
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return apply();
    document.documentElement.style.setProperty('--vx', (x ?? innerWidth / 2) + 'px'); document.documentElement.style.setProperty('--vy', (y ?? 0) + 'px');
    document.documentElement.classList.add('vt-theme');
    document.startViewTransition(apply).finished.finally(() => document.documentElement.classList.remove('vt-theme'));
  };

  // window: maximize button and double-click on the title bar
  const toggleMax = () => window.GTApp ? GTApp.max() : win.classList.toggle('max');
  $('#maxb').addEventListener('click', toggleMax);
  if (window.GTApp) {
    // Windows moves the window by its title bar and maximizes it on a double-click there
    $('.cap .mn').addEventListener('click', () => GTApp.min());
    $('.cap .x').addEventListener('click', () => GTApp.close());
    const maxIcon = m => { $('#maxb').innerHTML = m ? '<svg viewBox="0 0 10 10"><path d="M2.5 2.5V1.5a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-1"/><rect x=".5" y="2.5" width="7" height="7" rx="1"/></svg>' : '<svg viewBox="0 0 10 10"><rect x=".5" y=".5" width="9" height="9" rx="1"/></svg>'; $('#maxb').setAttribute('aria-label', m ? 'Restore' : 'Maximize'); document.body.classList.toggle('wmax', m); };
    try { maxIcon(GTApp.state().max); } catch (e) { }
    GTApp.onMax(maxIcon);
    // a newer version: offered once a day, on whichever page is open
    GTApp.onUpdate(u => {
      try { const l = (localStorage.getItem('gt.desk.updlater') || '').split('|'); if (l[0] === u.v && Date.now() - +l[1] < 864e5) return; } catch (e) { }
      if ($('#upd')) return;
      document.body.insertAdjacentHTML('beforeend', `<div class="upd" id="upd" role="status"><span>genretube ${esc(u.v)} for Windows is ready</span><button data-u="get">Update</button><button data-u="later">Later</button></div>`);
      requestAnimationFrame(() => $('#upd').classList.add('on'));
      const bar = $('#upd'), close = () => { bar.classList.remove('on'); setTimeout(() => bar.remove(), 400); };
      bar.addEventListener('click', e => { const b = e.target.closest('[data-u]'); if (!b) return;
        if (b.dataset.u === 'later') { localStorage.setItem('gt.desk.updlater', u.v + '|' + Date.now()); close(); return; }
        if (!u.inApp || !GTApp.runUpdate) { GTApp.open(u.url); close(); return; }
        window.gtUpdate(u.v, bar.querySelector('span'), () => { bar.querySelectorAll('button').forEach(x => x.remove()); bar.classList.add('busy'); }, close);
      });
    });
    // Update: the installer downloads inside the app, then genretube closes and opens again on the new version
    window.gtUpdate = (v, label, start, failed) => {
      start && start();
      label.textContent = 'Downloading genretube ' + v + '…';
      const off = GTApp.onUpdateProgress(p => { label.textContent = p >= 1 ? 'Restarting to update…' : 'Downloading genretube ' + v + '… ' + Math.round(p * 100) + '%'; });
      return GTApp.runUpdate().then(r => {
        if (r && r.ok) return true;
        off(); label.textContent = 'The update didn’t download. Try again later.';
        setTimeout(() => failed && failed(), 3500); return false;
      });
    };
  } else $('#tb').addEventListener('dblclick', e => { if (!e.target.closest('.srch, button')) toggleMax(); });

  // title bar turns to glass once the page scrolls under it
  const main = $('#main');
  main.addEventListener('scroll', () => $('#tb').classList.toggle('solid', main.scrollTop > 40 || document.body.classList.contains('tb-solid')), { passive: true });

  // keyboard: "/" focuses search, Esc closes things
  addEventListener('keydown', e => {
    const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName);
    if (e.key === '/' && !typing) { e.preventDefault(); $('#q').focus(); }
    if (e.key === 'Escape') { closeMenu(); if (typing) document.activeElement.blur(); }
  });
})();

/* ---------- DeArrow thumbnails (Settings › Appearance › Thumbnails), as on the phone ----------
   A video's picture becomes a frame from the video, picked by DeArrow users; a video without one keeps YouTube's.
   Shorts keep their upright covers, and the player keeps its own picture. */
function daThumbs() {
  if (!(window.GS && GS.pref('thumbs') === 'dearrow')) return;
  const RX = /^https:\/\/i\.ytimg\.com\/vi\/([\w-]{11})\/(hq720|hqdefault|mqdefault|sddefault|maxresdefault)\.jpg/;
  const swap = im => {
    if (im.dataset.yt || im.closest('.plr, .pw, .pip')) return;
    const m = RX.exec(im.getAttribute('src') || ''); if (!m) return;
    im.dataset.yt = im.getAttribute('src'); im.src = 'https://dearrow-thumb.ajay.app/api/v1/getThumbnail?videoID=' + m[1];
  };
  const scan = r => { if (r.tagName === 'IMG') swap(r); else if (r.querySelectorAll) r.querySelectorAll('img[src*="i.ytimg.com/vi/"]').forEach(swap); };
  scan(document.body);
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) scan(n); }))).observe(document.body, { childList: true, subtree: true });
  // none for this video: YouTube's picture after all
  document.addEventListener('error', e => { const t = e.target; if (t && t.tagName === 'IMG' && t.dataset.yt && /dearrow-thumb/.test(t.src)) t.src = t.dataset.yt; }, true);
}

/* ---------- toast, right-click menu, tooltips ---------- */
let _tt = null, _tu = null;
const DQ = () => String((window.GS && GS.pref('dq')) || '720');   // Settings, Downloads: download quality
// undo: a toast with an Undo button, up for 5 seconds (a skipped sponsor goes back to its start)
function toast(t, undo) {
  const el = $('#toast'); el.querySelector('span').textContent = t; _tu = typeof undo === 'function' ? undo : null;
  const b = el.querySelector('.tu'); if (b) b.hidden = !_tu; el.classList.toggle('act', !!_tu);
  el.classList.add('on'); clearTimeout(_tt); _tt = setTimeout(() => el.classList.remove('on', 'act'), _tu ? 5000 : 1800);
}
function openMenu(html, X, Y, onPick) {
  const menu = $('#menu'); menu.innerHTML = html; menu._pick = onPick;
  menu.style.left = '0px'; menu.style.top = '0px'; const w = menu.offsetWidth, h = menu.offsetHeight;
  const fx = X + w > innerWidth - 8, fy = Y + h > innerHeight - 8; if (fx) X -= w; if (fy) Y -= h;
  // never past the window's edge, whichever way it opened
  X = Math.max(8, Math.min(X, innerWidth - w - 8)); Y = Math.max(8, Math.min(Y, innerHeight - h - 8));
  menu.style.left = X + 'px'; menu.style.top = Y + 'px'; menu.style.setProperty('--o', `${fx ? '100%' : '0'} ${fy ? '100%' : '0'}`);
  menu.classList.remove('open'); menu.offsetHeight; menu.classList.add('open');
}
function closeMenu() { $('#menu').classList.remove('open'); }
// full screen shows only the player: the menus, tooltips and notes go in with it (Settings in a full-screen video opened behind it)
document.addEventListener('fullscreenchange', () => { const box = document.fullscreenElement || document.body;
  ['#menu', '#tip', '#toast', '#keys'].forEach(q => { const el = $(q); if (el && el.parentNode !== box) box.appendChild(el); }); });
addEventListener('click', e => { if (!$('#menu').contains(e.target)) closeMenu(); });
$('#menu').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; closeMenu(); $('#menu')._pick && $('#menu')._pick(b.dataset.a); });
$('#main').addEventListener('scroll', closeMenu, { passive: true });
// tooltips: data-tip="Label" data-key="k"
let _tipT = null;
document.addEventListener('mouseover', e => {
  const el = e.target.closest && e.target.closest('[data-tip]'); const tip = $('#tip');
  clearTimeout(_tipT); if (!el) { tip.classList.remove('on'); return; }
  _tipT = setTimeout(() => {
    tip.innerHTML = esc(el.dataset.tip) + (el.dataset.key ? `<kbd>${esc(el.dataset.key)}</kbd>` : '');
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, up = el.dataset.tipDown == null;
    if (el.dataset.tipSide != null) { tip.style.left = (r.right + 10) + 'px'; tip.style.top = (r.top + r.height / 2 - 14) + 'px'; }
    else { tip.style.left = Math.min(innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2)) + 'px'; tip.style.top = (up ? r.top - 36 : r.bottom + 8) + 'px'; }
    tip.classList.add('on');
  }, 380);
});
document.addEventListener('mousedown', () => { clearTimeout(_tipT); $('#tip').classList.remove('on'); });

/* ---------- chips: one pill slides to the chip you pick ---------- */
function placePill(box, jump) { const on = box.querySelector('[aria-pressed=true]'), pl = box.querySelector('.pl'); if (!on || !pl) return;
  if (jump) pl.style.transition = 'none'; pl.style.width = on.offsetWidth + 'px'; pl.style.transform = `translateX(${on.offsetLeft}px)`; if (jump) { pl.offsetHeight; pl.style.transition = ''; }
  // in another language the words change just after they are drawn: measured again then
  if (window.GTLang && GTLang.on && jump !== 2) { const was = pl.style.width + pl.style.transform; Promise.resolve().then(() => { const o = box.querySelector('[aria-pressed=true]'); if (o && was !== o.offsetWidth + 'px' + `translateX(${o.offsetLeft}px)`) placePill(box, 2); }); } }
document.fonts.ready.then(() => $$('.chips').forEach(c => placePill(c, true)));
addEventListener('resize', () => $$('.chips').forEach(c => placePill(c, true)));

/* ---------- skim: move the mouse across a thumbnail to look inside the video ---------- */
let _skT = null;
document.addEventListener('mousemove', e => {
  const th = e.target.closest && e.target.closest('.th'); const v = th && th.parentElement;
  $$('.v.skim').forEach(x => { if (x !== v) x.classList.remove('skim'); });
  if (!th || !th.querySelector('.sk')) return;
  const r = th.getBoundingClientRect(), f = Math.min(.999, Math.max(0, (e.clientX - r.left) / r.width)), n = Math.floor(f * 12);
  th.querySelector('.sk').style.backgroundPosition = `${n / 11 * 100}% 0`;
  th.querySelector('.skb i').style.width = (f * 100) + '%';
  if (!v.classList.contains('skim')) { clearTimeout(_skT); _skT = setTimeout(() => { if (th.matches(':hover')) v.classList.add('skim'); }, 180); }
});

/* ---------- a video card, the same everywhere ---------- */
const VID = Object.fromEntries(['hero', 'cont', 'picks', 'fresh', 'outside', 'next'].flatMap(k => D[k] || []).concat(Object.values(D.un || {}).flat()).map(v => [v.id, v]));
if (D.fw) D.fw.vids.forEach(v => { VID[v.id] = VID[v.id] || v; });
if (D.gx) D.gx.genres.forEach(g => g.new.concat(...g.subs.map(s => s.v)).forEach(v => { VID[v.id] = VID[v.id] || v; }));
function card(v, o = {}) {
  const p = o.p;
  const left = p != null ? Math.max(1, Math.round(secs(v.dur) * (1 - p) / 60)) : 0;
  return `<a class="v" href="watch.html#v=${v.id}" data-id="${v.id}"${v.cid ? ` data-cid="${esc(v.cid)}"` : ''}><div class="th"><img src="${o.src || `img/${v.id}.webp`}" alt="" loading="lazy">
    ${SK.has(v.id) ? `<div class="sk" style="background-image:url(img/sk/${v.id}.webp)"></div><div class="skb"><i></i></div>` : ''}
    <span class="du">${v.dur}</span>${p != null ? `<div class="pg"><i style="width:${p * 100}%"></i></div>` : ''}</div>
    <div class="tx"><b>${esc(v.t)}</b><span class="ch">${esc(v.ch)}</span>
    <span class="mt">${p != null ? `<span class="left">${left} min left</span>` : (window.GS && GS.pref('views') === false ? ago(v.pub) : `${views(v.views)} views · ${ago(v.pub)}`)}</span></div></a>`;
}
// right-click on any video: the same menu everywhere
const VMENU = ch => `<button data-a="play">${I(P.play)}Play</button><button data-a="pip">${I(P.pip)}Play in a floating window</button><button data-a="later">${I(P.later)}Save to Watch later</button><button data-a="list">${I(P.lists)}Add to a playlist</button><button data-a="dl">${I(P.dl)}Download</button><hr><button data-a="ch">${I(P.ch)}Go to ${esc(ch)}</button><button data-a="link">${I(P.link)}Copy link</button><hr><button data-a="no">${I(P.no)}Not for me</button>`;
const VSAY = { later: 'Saved to Watch later', list: 'Added to “Long reads”', dl: 'Downloading to Downloads\\genretube', ch: 'Channel page gets its own board', link: 'Link copied', no: 'You will see less like this' };
const LIVEPG = /^https?:$/.test(location.protocol) && !!window.GTNative;
// the app downloads (the Rust build): Downloads in the sidebar and on every video's menu, as on the phone
var DLON = !!(window.GTNative && window.GTNative.dlStart);
// what a card says about its video (a live card may not be in the board's data)
const vOfCard = el => { const id = el.dataset.id, x = VID[id] || {}, img = el.querySelector('img');
  return { id, t: x.t || (el.querySelector('.tx b, b') || {}).textContent || '', ch: x.ch || (el.querySelector('.ch') || {}).textContent || '', cid: el.dataset.cid || x.cid || '',
    th: img && /^https?:/.test(img.src) ? img.src : `https://i.ytimg.com/vi/${id}/mqdefault.jpg`, dur: x.dur ? secs(x.dur) : 0, views: x.views || 0 }; };
// the floating window: the app's own always-on-top window; on the board, the Watch page's
window.playPip = (id, t) => { const u = `watch.html#v=${id}${t ? '&t=' + Math.floor(t) : ''}&pip=1`; if (window.GTApp) GTApp.pip(u); else location.href = u; };
function listMenu(v, X, Y) {
  const L = GS.lists(), ks = Object.keys(L).filter(k => k !== 'later');
  openMenu(`<div class="mh" style="padding:7px 12px 5px;font-size:11.5px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--fg3)">Add to a playlist</div>${ks.map(k => `<button data-a="${esc(k)}">${I(P.lists)}${esc(L[k].n)}</button>`).join('')}<hr><button data-a="+new">${I(P.plus)}New playlist</button>`, X, Y, k => {
    // (Windows apps have no prompt box: the new list gets a plain name, renamed on the You page)
    if (k === '+new') k = GS.newList('Playlist ' + (Object.keys(GS.lists()).length - 1));
    GS.addTo(k, v); toast('Added to “' + GS.lists()[k].n + '”');
  });
}
// a video's menu shows only what works here: no Download where the app can't, no Go to for a channel it doesn't know
function vMenuOf(html, cid) {
  if (LIVEPG) { if (!DLON) html = html.replace(/<button data-a="dl">.*?<\/button>/, ''); if (!cid) html = html.replace(/<button data-a="ch">.*?<\/button>/, ''); }
  return html;
}
// the two items every page's menu does the same way; the playlists open where the menu was. true: done here
function vMore(a, x) {
  if (!LIVEPG || (a !== 'list' && a !== 'dl')) return false;
  if (a === 'dl') fetch(`/api/download/${x.id}?h=${DQ() === 'audio' ? 0 : DQ()}`).then(r => r.json()).then(j => toast(j && j.error ? j.error : `Downloading in ${{ 2160: '4K', audio: 'audio only' }[DQ()] || DQ() + 'p'}. It’s in You, Downloads.`)).catch(() => toast('The download didn’t start. Try again.'));
  else { const m = $('#menu').style, X = parseFloat(m.left) || 0, Y = parseFloat(m.top) || 0; setTimeout(() => listMenu(x, X, Y), 0); }   // after this click, which closes menus
  return true;
}
document.addEventListener('contextmenu', e => {
  const v = e.target.closest('.v[data-id]'); if (!v || !v.closest('.win')) return; e.preventDefault();
  const x = vOfCard(v);
  openMenu(vMenuOf(VMENU(x.ch || ''), x.cid), e.clientX, e.clientY, a => {
    if (a === 'play') location.href = 'watch.html#v=' + x.id;
    else if (a === 'pip') playPip(x.id);
    else if (!LIVEPG) toast(VSAY[a]);
    else if (a === 'later') { GS.addTo('later', x); toast('Saved to Watch later'); }
    else if (vMore(a, x)) return;
    else if (a === 'ch') location.href = 'following.html#c/' + x.cid;
    else if (a === 'link') { navigator.clipboard.writeText('https://www.youtube.com/watch?v=' + x.id).then(() => toast('Link copied'), () => toast('Link copied')); }
    else if (a === 'no') { GS.hideVideo(x.id); v.style.transition = 'opacity .3s'; v.style.opacity = '.25'; toast('You will see less like this'); }
  });
});

/* ---------- a YouTube link opens here: pasted anywhere, dropped on the window, or typed in Search ---------- */
// videos, Shorts, live streams, music links (with their start time) and channels
function ytLink(s) {
  s = String(s || '').trim(); if (!/youtu\.?be/i.test(s) || /\s/.test(s)) return null;
  let u; try { u = new URL(/^https?:/i.test(s) ? s : 'https://' + s); } catch (e) { return null; }
  const h = u.hostname.replace(/^(www|m)\./, ''), p = u.pathname, tt = u.searchParams.get('t') || u.searchParams.get('start') || '';
  const n = k => +((tt.match(new RegExp('(\\d+)' + k)) || [])[1] || 0), t = /^\d+$/.test(tt) ? +tt : n('h') * 3600 + n('m') * 60 + n('s');
  let id = null;
  if (h === 'youtu.be') id = p.slice(1, 12);
  else if (/(^|\.)youtube(-nocookie)?\.com$/.test(h)) id = u.searchParams.get('v') || (p.match(/^\/(?:shorts|live|embed|v)\/([\w-]{11})/) || [])[1];
  if (id && /^[\w-]{11}$/.test(id)) return 'watch.html#v=' + id + (t > 0 ? '&t=' + t : '');
  const c = p.match(/^\/channel\/(UC[\w-]{22})/); if (c) return 'following.html#c/' + c[1];
  return null;
}
document.addEventListener('paste', e => {
  const t = e.target; if (t && t.closest && t.closest('input,textarea,[contenteditable]')) return;
  const go = ytLink(e.clipboardData && e.clipboardData.getData('text')); if (go) { e.preventDefault(); location.href = go; }
});
addEventListener('dragover', e => { const d = e.dataTransfer; if (d && [...d.types].some(x => x === 'text/uri-list' || x === 'text/plain')) e.preventDefault(); });
addEventListener('drop', e => {
  const d = e.dataTransfer, go = d && ytLink((d.getData('text/uri-list') || d.getData('text/plain') || '').split('\n')[0]);
  if (go) { e.preventDefault(); location.href = go; }
});

/* ---------- no connection: what plays without one ---------- */
(function offline() {
  if (!window.GTNative || !window.GTNative.dlStart || /[?&]run=1/.test(location.search)) return;
  const say = () => { if (!navigator.onLine) toast('You’re offline. Your downloads still play. They’re in You, Downloads.'); };
  addEventListener('offline', say);
  addEventListener('online', () => toast('Back online'));
  setTimeout(say, 800);
})();

/* ---------- search box: recent searches, then suggestions as you type; Enter opens the results ---------- */
(function searchBox() {
  const q = $('#q'), tb = $('#tb');
  tb.insertAdjacentHTML('beforeend', '<div class="sdrop" id="sdrop" role="listbox" aria-label="Search suggestions"></div>');
  const MU = PAGE === 'music';
  const dd = $('#sdrop'), REC = MU ? 'gt.desk.mrec' : 'gt.desk.rec', DEF = /^https?:$/.test(location.protocol) && window.GTNative ? [] : MU ? ['prateek kuhad', 'golden hour', 'coldplay live', 'ghazal'] : ['ancient egypt', 'euv lithography', 'fall of civilizations egypt', 'sourdough starter'];   // live: recent searches start empty
  const rec = () => { try { return JSON.parse(localStorage.getItem(REC)) || DEF; } catch (e) { return DEF; } };
  const setRec = l => { try { localStorage.setItem(REC, JSON.stringify(l.slice(0, 8))); } catch (e) {} };
  const words = t => t.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const UL = 'M17 17 7 7M7 15V7h8';
  let items = [], sel = -1, typed = '';
  const LIVE = /^https?:$/.test(location.protocol) && !!window.GTNative, LSG = {}; let lsT = 0, lsLast = '', lsWant = '';
  // the results page reads the hash: #q=<what you typed>[&g=<genre>]
  window.goSearch = (t, g) => { t = t.trim(); if (!t) return; setRec([t, ...rec().filter(x => x !== t)]); shut(); q.blur();
    if (MU) { location.hash = '#s/' + encodeURIComponent(t); return; }
    const h = '#' + new URLSearchParams(Object.assign({ q: t }, g ? { g } : {})); if (PAGE === 'search') location.hash = h; else location.href = 'search.html' + h; };
  // when you haven't searched much: one sub-genre from each genre to start from (the app's "explore a genre")
  const tryList = () => MU ? [] : (D.gx ? D.gx.genres : []).map(g => { const s = [...g.subs].sort((a, b) => b.nv - a.nv)[0]; return s && { k: 'try', g: g.id, n: s.n }; }).filter(Boolean).slice(0, 8);
  function sugg(t) {
    const k = t.trim().toLowerCase().replace(/\s+/g, ' '), ws = words(t); if (!ws.length) return [];
    // YouTube's own completions for what you typed, then phrases from video titles, then sub-genres and creators
    // live (with the app's engine): YouTube's completions as you type, as on the phone; the last answer stays while the next loads
    if (LIVE && !LSG[k] && lsWant !== k) { lsWant = k; clearTimeout(lsT); lsT = setTimeout(() => fetch('/api/suggest?q=' + encodeURIComponent(k)).then(r => r.json())
      .then(d => { LSG[k] = Array.isArray(d) ? d.map(s => String(s).toLowerCase()) : []; lsLast = k; if (q.value.trim().toLowerCase().replace(/\s+/g, ' ') === k && dd.classList.contains('on') && sel < 0) draw(); }).catch(() => {}), 110); }
    const live = LIVE ? (LSG[k] && LSG[k].length ? LSG[k] : (LSG[lsLast] || []).filter(s => s.startsWith(k))) : [];
    if (MU) { const own = window.mSugg ? mSugg(k) : { q: [], m: [] };
      return [{ k: 'q', q: k }, ...[...new Set([...live, ...own.q])].filter(s => s.startsWith(k) && s !== k).slice(0, 6).map(s => ({ k: 'q', q: s })), ...own.m]; }
    const qs = [...new Set([...live, ...Object.values((D.sr || {}).sug || {}).flat()])].filter(s => s.startsWith(k) && s !== k).sort((a, b) => live.length ? 0 : a.length - b.length).slice(0, 7);
    if (qs.length < 4) Object.values(VID).forEach(v => { if (qs.length >= 7 || !v.t) return; const tl = v.t.toLowerCase(), i = tl.indexOf(k); if (i < 0 || (i && /\w/.test(tl[i - 1]))) return;
      const ph = tl.slice(i).split(/[|:?!()"“”–—]| - /)[0].trim().split(/\s+/).slice(0, 5).join(' ').replace(/[^\p{L}\p{N}]+$/u, ''); if (ph.length > k.length && !qs.includes(ph)) qs.push(ph); });
    const out = [{ k: 'q', q: k }, ...qs.map(s => ({ k: 'q', q: s }))];
    (D.gx ? D.gx.genres : []).forEach(g => g.subs.forEach(s => { if (out.filter(x => x.k === 'sub').length < 2 && ws.every(w => (s.n + ' ' + g.n).toLowerCase().includes(w))) out.push({ k: 'sub', g: g.id, n: s.n, gn: g.n }); }));
    if (D.fw) Object.entries(D.fw.creators).filter(([, c]) => ws.every(w => c.n.toLowerCase().includes(w))).sort((a, b) => (b[1].su || 0) - (a[1].su || 0)).slice(0, 2).forEach(([id, c]) => out.push({ k: 'ch', id, n: c.n }));
    return out;
  }
  const bold = (s, k) => s.startsWith(k) ? esc(s.slice(0, k.length)) + '<b>' + esc(s.slice(k.length)) + '</b>' : esc(s);
  const row = (x, i, k) => x.k === 'rec' ? `<div class="sdi rec" data-i="${i}" role="option">${I(P.history, 'i ic')}<span class="t">${esc(x.q)}</span><button class="sdx" data-rm tabindex="-1" aria-label="Remove ${esc(x.q)} from recent searches">${I(P.x)}</button></div>`
    : x.k === 'try' ? `<div class="sdi" data-i="${i}" role="option"><span class="ic"><i class="gd2" style="--c:${col(x.g)}"></i></span><span class="t">${esc(x.n)}<span class="k"> · ${esc(G[x.g].name)}</span></span><span></span></div>`
    : x.k === 'sub' ? `<div class="sdi" data-i="${i}" role="option">${I(P.genres, 'i ic')}<span class="t">${esc(x.n)}<span class="k"> · sub-genre in ${esc(x.gn)}</span></span><span></span></div>`
    : x.k === 'm' ? `<div class="sdi" data-i="${i}" role="option"><span class="ic"><img src="${esc(x.img)}" alt=""${x.round ? '' : ' style="border-radius:5px"'}></span><span class="t">${esc(x.n)}<span class="k"> · ${esc(x.sub)}</span></span><span></span></div>`
    : x.k === 'ch' ? `<div class="sdi" data-i="${i}" role="option"><span class="ic"><img src="img/av/${x.id}.webp" alt=""></span><span class="t">${esc(x.n)}<span class="k"> · channel</span></span><span></span></div>`
    : `<div class="sdi" data-i="${i}" role="option">${I(P.search, 'i ic')}<span class="t">${bold(x.q, k)}</span><button class="sdx" data-fill tabindex="-1" aria-label="Edit with ${esc(x.q)}" data-tip="Edit with this">${I(UL)}</button></div>`;
  function draw() {
    const t = q.value, k = t.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!k) { const r = rec(), tr = r.length >= 6 ? [] : tryList(); items = [...r.map(x => ({ k: 'rec', q: x })), ...tr];
      dd.innerHTML = (r.length ? '<div class="sdh">Recent searches</div>' : '') + r.map((x, i) => row(items[i], i)).join('')
        + (tr.length ? `<div class="sdh">${r.length ? 'Or explore a genre' : 'Explore a genre, or search for a video, creator or topic'}</div>` + tr.map((x, j) => row(x, r.length + j)).join('') : ''); }
    else { items = sugg(t); dd.innerHTML = items.map((x, i) => row(x, i, k)).join(''); }
    dd.insertAdjacentHTML('beforeend', `<div class="sdf"><span><kbd>↑</kbd><kbd>↓</kbd> to choose</span><span><kbd>Enter</kbd> to search</span><span><kbd>Esc</kbd> to close</span></div>`);
    sel = -1; typed = t; dd.classList.toggle('on', items.length > 0 && document.activeElement === q);
  }
  const shut = () => { dd.classList.remove('on'); sel = -1; };
  const hi = () => $$('.sdi', dd).forEach((r, i) => r.classList.toggle('sel', i === sel));
  function pick(i) { const x = items[i]; if (!x) return;
    if (x.k === 'rec' || x.k === 'q') goSearch(x.q);
    else if (x.k === 'try' || x.k === 'sub') location.href = 'genres.html#' + x.g;
    else if (x.k === 'ch') location.href = 'following.html#c/' + x.id;
    else if (x.k === 'm') { shut(); q.blur(); window.mPick && mPick(x); } }
  q.addEventListener('focus', draw);
  q.addEventListener('input', draw);
  q.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== q) shut(); }, 120));
  q.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!dd.classList.contains('on')) { draw(); return; }
      sel = e.key === 'ArrowDown' ? (sel + 1 >= items.length ? -1 : sel + 1) : (sel < 0 ? items.length - 1 : sel - 1); hi();
      const x = items[sel]; q.value = x && (x.k === 'q' || x.k === 'rec') ? x.q : typed; return; }
    if (e.key === 'Enter' && ytLink(q.value)) { e.preventDefault(); location.href = ytLink(q.value); return; }
    if (e.key === 'Enter') { e.preventDefault(); if (sel >= 0 && items[sel] && !(items[sel].k === 'q' || items[sel].k === 'rec')) pick(sel); else goSearch(q.value); }
    if (e.key === 'Escape') shut();
  });
  dd.addEventListener('mousedown', e => e.preventDefault());   // a click in the list keeps the box focused
  dd.addEventListener('mousemove', e => { const r = e.target.closest('.sdi'); if (r && +r.dataset.i !== sel) { sel = +r.dataset.i; hi(); } });
  dd.addEventListener('click', e => { const r = e.target.closest('.sdi'); if (!r) return; const i = +r.dataset.i, x = items[i];
    if (e.target.closest('[data-rm]')) { setRec(rec().filter(s => s !== x.q)); draw(); return; }
    if (e.target.closest('[data-fill]')) { q.value = x.q + ' '; draw(); return; }
    pick(i); });
  // the results page shows what you searched in the box
  if (MU) { const mq = () => /^#s\/./.test(location.hash) ? decodeURIComponent(location.hash.slice(3)) : ''; q.value = mq(); addEventListener('hashchange', () => { q.value = mq(); }); }
  if (PAGE === 'search') { const p = new URLSearchParams(location.hash.slice(1)); const dq = () => new URLSearchParams(location.hash.slice(1)).get('q') || (D.sr ? D.sr.q : ''); q.value = dq(); addEventListener('hashchange', () => { q.value = dq(); }); }
})();
