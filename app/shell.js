/* One look for every page: Home's own top bar and tab bar (same markup as home.html), shown wherever the page's
   own bar would show. Search goes to the real search page; "/" focuses the box like on Home. */
(function () {
  const file = location.pathname.split('/').pop() || 'index.html';
  const I = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"></path></svg>`;
  const ICON = {
    search: 'M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM15.5 15.5l5 5',
    you: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c1.1-3.6 4-5.5 7.5-5.5s6.4 1.9 7.5 5.5',
    home: 'M3.5 10.5 12 3.5l8.5 7V20a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z',
    genres: 'M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z',
    following: 'M6 3.5h12M4 7h16v13.5H4zM10.3 10.8v6l5-3z',
    music: 'M9 18V6.2l10.5-2.4v11.7M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19.5 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
    feed: 'M5 3.5h14a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 12V5A1.5 1.5 0 0 1 5 3.5zM3.5 17h17M3.5 20.5h11'
  };
  const onIndex = file === 'index.html';
  const HREF = { home: 'home.html', genres: onIndex ? '#genres' : 'index.html#genres', following: 'following.html', feed: 'feed.html', you: onIndex ? '#you' : 'index.html#you', search: onIndex ? '#search' : 'index.html#search', music: 'music.html' };
  const TABS = [['home', 'Home'], ['feed', 'Feed'], ['genres', 'Genres'], ['following', 'Following']];
  const NAVT = [['home', 'Home'], ['feed', 'Feed'], ['genres', 'Genres'], ['following', 'Following'], ['music', 'Music'], ['you', 'You']];
  const which = () => {
    if (file === 'following.html') return 'following';
    if (file === 'feed.html') return 'feed';
    if (file === 'watch.html') return '';
    const h = location.hash.slice(1).split('/')[0];
    if (h === 'genres' || h === 'g') return 'genres';
    if (['you', 'history', 'pl', 'notes', 'stats', 'settings'].includes(h)) return 'you';
    return '';
  };
  const logo = '<img src="icons/icon-192.png" alt="" aria-hidden="true" width="24" height="24" style="width:24px;height:24px;border-radius:7px;display:block">';
  const bar = document.createElement('header'); bar.id = 'gtbar'; bar.className = 'bar';
  bar.innerHTML = `<div class="in">
    <a class="wm" href="home.html" aria-label="genretube home">${logo}<span>genretube</span></a>
    <nav class="nav" aria-label="Main">${NAVT.map(([k, t]) => `<a href="${HREF[k]}" data-k="${k}">${t}</a>`).join('')}</nav>
    <form class="srch" role="search"><label>${I(ICON.search)}<span class="sr">Search</span><input type="search" placeholder="Search videos, creators, genres" autocomplete="off" enterkeyhint="search"></label><kbd>/</kbd></form>
    <a class="me" href="${HREF.you}" aria-label="You">${I(ICON.you)}</a>
    <div class="mob"><a class="vmp" href="music.html" aria-label="Switch to Music"><span class="on">Video</span><span>Music</span></a><a class="ib" href="${HREF.search}" aria-label="Search">${I(ICON.search)}</a><a class="ib mav" href="${HREF.you}" data-k="you" aria-label="You"><span>${I(ICON.you)}</span></a></div></div>`;
  const tb = document.createElement('nav'); tb.id = 'gttb'; tb.setAttribute('aria-label', 'Main');
  tb.innerHTML = TABS.map(([k, t]) => `<a href="${HREF[k]}" data-k="${k}">${I(ICON[k])}${t}</a>`).join('');
  document.documentElement.classList.add('gt-shell');
  if (!document.querySelector('script[src="smooth.js"]')) { const s = document.createElement('script'); s.src = 'smooth.js'; document.head.appendChild(s); }
  document.body.prepend(bar); document.body.append(tb);

  const input = bar.querySelector('input');
  bar.querySelector('form').addEventListener('submit', e => {
    e.preventDefault(); const q = input.value.trim(); if (!q) return; input.blur();
    if (onIndex && typeof window.commit === 'function') { commit(q); return; }
    location.href = 'index.html#search/' + encodeURIComponent(q);
  });
  // on the search page the query box (with suggestions) is the page's own: no second, empty box in the bar
  const srchSync = () => { const f = bar.querySelector('form.srch'); if (f) f.style.visibility = onIndex && /^#search\//.test(location.hash) ? 'hidden' : ''; };
  srchSync(); addEventListener('hashchange', srchSync);
  // "/" focuses search, as on Home
  addEventListener('keydown', e => {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (bar.hidden || !input.offsetParent) return; e.preventDefault(); input.focus();
  });

  // show our bars exactly where the page's own bars would show (the page still decides per route and width)
  const sync = () => {
    const top = document.querySelector('header.top'), tab = document.querySelector('nav.tabbar');
    const shown = el => !!el && getComputedStyle(el).display !== 'none';
    bar.hidden = file === 'watch.html' ? !shown(top) : !(top ? shown(top) : true);
    tb.hidden = !shown(tab);
    const k = which();
    for (const a of bar.querySelectorAll('.nav a, .mob .mav')) a.toggleAttribute('aria-current', a.dataset.k === k), a.dataset.k === k && a.setAttribute('aria-current', 'page');
    for (const a of tb.querySelectorAll('a')) a.toggleAttribute('aria-current', a.dataset.k === k), a.dataset.k === k && a.setAttribute('aria-current', 'page');
  };
  sync(); document.addEventListener('DOMContentLoaded', sync); addEventListener('load', sync);
  addEventListener('hashchange', () => setTimeout(sync, 0));
  addEventListener('resize', sync);
  new MutationObserver(() => sync()).observe(document.body, { attributes: true, attributeFilter: ['class', 'data-p', 'style'] });
  new MutationObserver(() => sync()).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
})();
// the sliding chip pill (pill.js) on every page that has this shell
(function () { const s = document.createElement('script'); s.src = 'pill.js'; s.defer = true; document.head.appendChild(s); })();
// bottom sheets close with a downward drag on phones (sheet-drag.js)
(function () { const s = document.createElement('script'); s.src = 'sheet-drag.js'; s.defer = true; document.head.appendChild(s); })();
// Watch blocks plain link clicks (it routes its own links through data-go). The bar and tab bar are real links:
// stop the click at the bar so Watch never sees it, and let the browser follow it (Watch saves progress on pagehide)
(function () {
  const pass = e => { if (e.target.closest && e.target.closest('a[href]')) e.stopPropagation(); };
  const hook = () => ['gtbar', 'gttb'].forEach(id => { const el = document.getElementById(id); if (el && !el.dataset.pass) { el.dataset.pass = 1; el.addEventListener('click', pass); } });
  hook(); addEventListener('DOMContentLoaded', hook); addEventListener('load', hook);
})();
// pages without warm.js (Watch) still get search prefetch from the shared bar
(function () { if (document.querySelector('script[src="warm.js"]')) return; const s = document.createElement('script'); s.src = 'warm.js'; s.defer = true; document.head.appendChild(s); })();
// Under Watch's mini player (this page is in its frame): a video opens in the player, never a second Watch inside the frame
(function () {
  let host = null; try { if (window.parent !== window && typeof parent.openVideo === 'function') host = parent; } catch (e) { /* other origin */ }
  if (!host) return;
  const vid = u => { const m = /watch\.html\?(?:.*&)?v=([\w-]{11})/.exec(u || ''); return m && m[1]; };
  if (window.navigation) navigation.addEventListener('navigate', e => { const id = vid(e.destination.url); if (id) { e.preventDefault(); host.openVideo(id); } });
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href]'); const id = a && vid(a.href); if (id) { e.preventDefault(); e.stopPropagation(); host.openVideo(id); } }, true);
})();
// tapping the tab you're already on: back to the top and refresh, as on YouTube (also in Video's tab frames, tabs.html)
(function () {
  if (window.parent !== window && !(() => { try { return !!parent.GT_TABS; } catch (e) { return false; } })()) return;
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('#gttb a[data-k], #gtbar .nav a[data-k]');
    if (!a) return;
    const file = location.pathname.split('/').pop() || 'index.html';
    const here = file === 'following.html' ? 'following' : file === 'feed.html' ? 'feed' : (() => { const h = location.hash.slice(1).split('/')[0]; return h === 'genres' ? 'genres' : h === 'you' ? 'you' : ''; })();
    if (a.dataset.k !== here) return;
    e.preventDefault(); e.stopPropagation();
    if (typeof window.gtPageRefresh === 'function') { scrollTo({ top: 0, behavior: 'smooth' }); window.gtPageRefresh(); return; }
    try { history.scrollRestoration = 'manual'; } catch (x) { /* old browser */ }
    scrollTo(0, 0); location.reload();
  }, true);
})();

// Video | Music: the white half slides over, then Music opens
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('.vmp'); if (!a || e.defaultPrevented) return; e.preventDefault(); a.classList.add('go'); document.documentElement.classList.add('gt-leave'); try { document.head.insertAdjacentHTML('beforeend', '<style>@view-transition{navigation:auto}</style>'); } catch (er) { } setTimeout(() => { location.href = 'music.html'; }, 200); });
addEventListener('pageshow', () => { document.documentElement.classList.remove('gt-leave'); document.querySelectorAll('.vmp.go').forEach(a => a.classList.remove('go')); });
// a tap whose finger wobbled a little is still a tap (tap-slop.js), on every Video page
(function () { if (document.querySelector('script[src="tap-slop.js"]')) return; const s = document.createElement('script'); s.src = 'tap-slop.js'; s.defer = true; document.head.appendChild(s); })();
// messages sit above Music's player bar, and it steps aside for a bottom sheet (under-mini.js), on every Video page
(function () { if (document.querySelector('script[src="under-mini.js"]')) return; const s = document.createElement('script'); s.src = 'under-mini.js'; s.defer = true; document.head.appendChild(s); })();
// pull a bottom sheet down to close it (sheet-pull.js), on every Video page
(function () { if (document.querySelector('script[src="sheet-pull.js"]')) return; const s = document.createElement('script'); s.src = 'sheet-pull.js'; s.defer = true; document.head.appendChild(s); })();
