'use strict';
// home.html runs the approved Home (the round-6 Home code) on the library the new pages use (gt.app.v1).
// Loaded after real.js and before app.js: seeds the old store, and sends every page Home doesn't own to the new app.
(function () {
  const GTKEY = 'gt.app.v1', OLD = 'genretube.v1';
  const slugOf = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const KEEP = new Set(['', 'home', 'list', 'collections', 'edit-home', 'main', 'welcome']);
  // where each old route lives now
  window.gtMap = function (h) {
    const parts = String(h || '').replace(/^#/, '').split('/'), r = parts[0], a = parts.slice(1);
    if (KEEP.has(r)) return null;
    switch (r) {
      case 'watch': {   // from a playlist: Watch gets the list, so it plays on in order
        if (!a[0]) return null;
        let L = null;
        try { if (a[1]) { const c = typeof COLLECTIONS !== 'undefined' && COLLECTIONS[a[1]], p = !c && typeof PLAYLISTS !== 'undefined' && PLAYLISTS[a[1]]; L = c ? { n: c.name, v: c.ids } : p ? { n: p.name, v: p.ids() } : null; } } catch (e) { L = null; }
        // Shuffle (#watch/<id>/<list>/shuffle): a new order each time, not the last one Watch kept for this list
        const shuf = a[2] === 'shuffle';
        if (L && L.v && L.v.includes(a[0])) { try { sessionStorage.setItem('gt.q.' + a[1], JSON.stringify(L)); if (shuf) sessionStorage.removeItem('gt.qo.' + a[1] + '.shuf'); } catch (e) { /* full */ } return 'watch.html?v=' + a[0] + '&list=' + encodeURIComponent(a[1]) + (shuf ? '&order=shuf' : ''); }
        return 'watch.html?v=' + a[0];
      }
      case 'genres': return 'index.html#genres';
      case 'genre': return 'index.html#g/' + a[0];
      case 'sub': return 'index.html#g/' + a[0] + '/' + a[1];
      case 'creator': { const c = CREATORS.find(x => slugOf(x.name) === a[0]); return c && c.id ? 'index.html#c/' + c.id : 'index.html#search/' + encodeURIComponent(a[0].replace(/-/g, ' ')); }
      case 'channel': return 'index.html#c/' + a[0];
      case 'search': return 'index.html#search' + (a[0] ? '/' + a[0] : '');
      case 'following': return 'following.html';
      case 'saved': return 'index.html#pl/later';
      case 'history': return 'index.html#history';
      case 'notes': return 'index.html#notes';
      case 'library': case 'you': case 'taste': return 'index.html#you';
      default: return 'index.html#settings';
    }
  };
  // inside Watch's mini player a video opens in the player; every other page opens here, under the mini player, so the video keeps playing (as on YouTube)
  const inMini = window.parent !== window && (() => { try { return typeof parent.openVideo === 'function'; } catch (e) { return false; } })();
  const go = t => { const v = /^watch\.html\?v=([\w-]{11})/.exec(t); if (inMini && v) parent.openVideo(v[1]); else location.href = t; };
  const first = gtMap(location.hash);
  if (first) { location.replace(first); return; }
  // links: go straight to the new page, so the hash never changes here
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a) return;
    const t = gtMap(a.getAttribute('href')); if (!t) return;
    e.preventDefault(); e.stopImmediatePropagation(); go(t);
  }, true);
  // code that sets location.hash itself (search box, avatar taps): undo the hash, then go
  let lastHash = location.hash;
  addEventListener('hashchange', e => {
    const t = gtMap(location.hash);
    if (t) { e.stopImmediatePropagation(); history.replaceState(null, '', location.pathname + lastHash); go(t); return; }
    lastHash = location.hash;
  });
  // seed the old store from the shared library
  let st = null; try { st = JSON.parse(localStorage.getItem(GTKEY) || 'null'); } catch (e) { /* blocked */ }
  // first run: nothing followed, nothing watched, welcome never finished. Start with the genre picker instead of a
  // Home that says "From your genres" before any were picked
  const fresh = !st || st.v !== 2 || (!st.onb && !(st.gfol || []).length && !(st.fol || []).length && !(st.sfol || []).length && !(st.hist || []).length);
  const topish = window.parent === window || (() => { try { return !!parent.GT_TABS && parent.parent === parent; } catch (e) { return false; } })();   // the app's top, or its tab frames (tabs.html)
  if (fresh && /^#?(home)?$/.test(location.hash) && topish) history.replaceState(null, '', location.pathname + location.search + '#welcome/1');
  if (!st || st.v !== 2) return;
  let o = {}; try { o = JSON.parse(localStorage.getItem(OLD) || '{}') || {}; } catch (e) { o = {}; }
  const p = o.p || {}, byId = {};
  CREATORS.forEach(c => { if (c.id) byId[c.id] = c.name; });
  o.follow = (st.gfol || []).slice();
  o.creators = (st.fol || []).map(id => byId[id]).filter(Boolean);
  o.subs = (st.sfol || []).map(k => k.split('/')[1]).filter(Boolean);
  o.saved = (st.later || []).slice();
  o.liked = Object.keys(st.likes || {}).filter(k => st.likes[k] > 0);
  const sortedHist = (st.hist || []).slice().sort((a, b) => (b.at || 0) - (a.at || 0));
  p.hist = sortedHist.map(h => [h.id, h.at]);
  // 20 seconds watched counts as started, even when that is under 2% of a long video
  p.prog = {}; sortedHist.forEach(h => { if (h.p) p.prog[h.id] = (h.t >= 4 && h.p <= .02) ? .021 : h.p; });
  // mutes: catalog channels by id, plus channels outside the catalog, kept by name (mutN)
  p.mutedCh = [...new Set((st.mut || []).map(id => byId[id]).filter(Boolean).concat((st.mutN || []).filter(n => typeof n === 'string' && n)))];
  p.hidden = (st.ni || []).slice();
  // choices kept in Settings (home-bridge-back.js writes the ones made in first-run setup)
  const sv = st.set || {};
  if (sv.minlen !== undefined) p.minLen = +sv.minlen || 0;
  if (sv.deflen !== undefined) p.defLen = String(sv.deflen);
  if (sv.dearrow !== undefined) p.dearrow = !!sv.dearrow;
  if (sv.sb_sponsor !== undefined) p.sb = Object.assign({}, p.sb, { sponsor: sv.sb_sponsor ? 'skip' : 'show' });
  // the queue: Watch takes out each video it starts (home-bridge-back.js writes it)
  if (Array.isArray(st.q)) p.queue = st.q.filter(id => typeof id === 'string');
  const lk = st.likes || {};
  p.disliked = [...new Set((p.disliked || []).concat(Object.keys(lk).filter(k => lk[k] < 0)))].filter(k => !(lk[k] > 0));
  // genres you put creators in (by channel name in this store)
  p.place = {}; Object.entries(st.cx || {}).forEach(([id, ks]) => { if (byId[id]) p.place[byId[id]] = ks.slice(); });
  // custom playlists from gt.app.v1
  o.p = p; p.mutedKw = Array.isArray(st.mutW) ? st.mutW.filter(w => typeof w === 'string') : [];
  p.lists = {}; (st.pls || []).forEach(pl => { if (pl && pl.id && pl.n && !pl.sys) p.lists[pl.id] = { name: pl.n, desc: pl.d || '', ids: (pl.v || []).slice() }; });
  if ((st.pls || []).length && Array.isArray(p.off)) p.off = p.off.filter(k => k !== 'lists');
  o.p = p;
  try { (window.gtStore ? gtStore.set : (k, v) => localStorage.setItem(k, v))(OLD, JSON.stringify(o)); } catch (e) { /* blocked */ }
})();
