'use strict';
// Saving to localStorage fails when the app's share of storage is full (about 5-10 MB in a WebView). The library
// (follows, playlists, mutes, history) must never be lost without a word: drop what can be rebuilt, try again,
// and if it still fails, tell the person once and point them at Export.
window.gtStore = (function () {
  // caches only: each one is rebuilt by the page that made it
  const CACHES = ['gt.homeSnap', 'gt.feed.rel', 'gtn:checks', 'gt.ail', 'gt.sim.v1', 'gt.chk'];
  let warned = false;
  function warn() {
    if (warned) return; warned = true;
    const show = () => {
      const d = document.createElement('div');
      d.setAttribute('role', 'alert');
      d.style.cssText = 'position:fixed;left:12px;right:12px;bottom:84px;z-index:2147483000;padding:12px 14px;border-radius:12px;background:#5b1f1f;color:#fff;font:14px/1.4 system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.45)';
      d.textContent = 'genretube couldn’t save your library: the app’s storage on this device is full. Settings › History and data keeps a copy.';
      d.onclick = () => d.remove();
      document.body.appendChild(d);
      setTimeout(() => d.remove(), 12000);
    };
    if (document.body) show(); else addEventListener('DOMContentLoaded', show);
  }
  function set(key, value) {
    try { localStorage.setItem(key, value); return true; } catch (e) { /* full, or blocked */ }
    for (const k of CACHES) {
      if (k === key) continue;
      try { if (localStorage.getItem(k) == null) continue; localStorage.removeItem(k); } catch (e) { continue; }
      try { localStorage.setItem(key, value); return true; } catch (e) { /* still full */ }
    }
    warn();
    return false;
  }
  return { set };
})();

// Channels genretube never suggests or shows (Feed, Up next, "Channels like", Shorts), whatever YouTube recommends:
// hate groups and repeated fake news, from the list published with the verdict file on GitHub (the slop judge
// downloads it at most once a day and keeps the ids here). Ordinary politics, from any side, is not on it.
// where you were, with the #part (a search, a channel, a genre). The pages send no referrer (and a referrer drops
// everything after #), so this is how the watch page goes back to your search, and how a page opened from another
// one (Home's search button) knows its back arrow should return there. gt.from: the page you are on (or left for a
// video); gt.prev: the page before it.
const gtTop = window.parent === window || (() => { try { return /\/watch\.html$/.test(parent.location.pathname); } catch (e) { return false; } })();
if (!/\/watch\.html$/.test(location.pathname) && gtTop) {
  const here = () => location.pathname.replace(/^\//, '') + location.search + location.hash;
  const keep = () => { try { sessionStorage.setItem('gt.from', here()); } catch (e) { /* blocked */ } };
  try { const last = sessionStorage.getItem('gt.from'); if (last && last.split(/[?#]/)[0] !== here().split(/[?#]/)[0]) sessionStorage.setItem('gt.prev', last); } catch (e) { /* blocked */ }
  addEventListener('pagehide', keep); addEventListener('hashchange', keep); keep();
}
window.GT_DENY = new Set((() => { try { return (JSON.parse(localStorage.getItem('gt.deny.v1')) || []).filter(x => /^UC[\w-]{22}$/.test(x)); } catch (e) { return []; } })());
// Channels on the same list that are not blocked, from the same file: never suggested to people who do not follow
// them, but they open and play normally. k: 'w' carries a warning label (one source, police case without a
// conviction, or a very large channel with some false claims), 's' a state-media label, 'n' no label (softer
// pseudoscience: kept out of suggestions only). {cid: [k, why, source url]}
window.GT_FLAG = new Map((() => { try { const o = JSON.parse(localStorage.getItem('gt.flag.v1')) || {}; return Object.entries(o).filter(([c, x]) => /^UC[\w-]{22}$/.test(c) && Array.isArray(x) && /^[wsn]$/.test(x[0])); } catch (e) { return []; } })());
// true when genretube should not suggest this channel (Feed, Up next, Channels like this, Shorts)
window.gtNoRec = (cid, followed) => GT_DENY.has(cid) || (!followed && GT_FLAG.has(cid));
// the label shown on its channel page and under its videos, or '' (only https sources are linked)
window.gtFlagHTML = cid => {
  const x = GT_FLAG.get(cid); if (!x || x[0] === 'n') return '';
  const e = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const src = /^https:\/\/[^\s"<>]+$/.test(x[2] || '') ? ` <a href="${e(x[2])}" target="_blank" rel="noopener">Source</a>` : '';
  return `<p class="gtflag${x[0] === 's' ? ' st' : ''}"><b>${x[0] === 's' ? 'State media' : 'Warning'}</b><span>${e(x[1])}${src}</span></p>`;
};

// Shorts have a daily limit (Settings › Home, Feed and Shorts): 15 by default, Off hides them, No limit removes the counter.
// Counted on this phone per calendar day; once a day the limit can be stretched by 5.
window.gtShorts = (function () {
  const K = 'gt.shorts.v1';
  const day = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const read = () => { let o = null; try { o = JSON.parse(localStorage.getItem(K)); } catch (e) { /* new */ } return o && o.d === day() ? o : { d: day(), n: 0, plus: 0, seen: [], was: [...((o && o.was) || []), ...((o && o.seen) || [])].slice(-500) }; };
  const write = o => { try { (window.gtStore ? gtStore.set : (k, v) => localStorage.setItem(k, v))(K, JSON.stringify(o)); } catch (e) { /* full */ } };
  const cap = () => { let s = {}; try { s = (JSON.parse(localStorage.getItem('gt.app.v1')) || {}).set || {}; } catch (e) { /* none */ } const c = s.shortsCap; return c === undefined || c === null ? 15 : +c; };
  return {
    cap,
    off: () => cap() === 0,
    unlimited: () => cap() < 0,
    used: () => read().n,
    limit: () => { const c = cap(); return c < 0 ? Infinity : c + (read().plus ? 5 : 0); },
    left() { const c = cap(); if (c < 0) return Infinity; if (c === 0) return 0; const o = read(); return Math.max(0, c + (o.plus ? 5 : 0) - o.n); },
    canStretch: () => cap() > 0 && !read().plus,
    stretch() { const o = read(); if (o.plus) return false; o.plus = 1; write(o); return true; },
    // watched today or lately: the Feed offers others
    seen() { const o = read(); return new Set([...(o.was || []), ...(o.seen || [])]); },
    // a Short counts once a day, however often it is replayed
    count(id) { const o = read(); if (o.seen.includes(id)) return; o.seen.push(id); if (o.seen.length > 300) o.seen.shift(); o.n++; write(o); }
  };
})();
