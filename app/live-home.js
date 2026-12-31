'use strict';
/* Live Home: Home is not limited to the catalog. For the genres you follow it fetches fresh long videos from all of
   YouTube (/api/genrefeed), for the sub-genres you watch most and for the thinnest ones, so a niche you like is never
   empty. The server judges every video first: about this genre, from a channel that passed the slop check in this
   genre. Videos from channels still being checked are used only where a sub-genre would otherwise be thin.
   Results are kept in localStorage, so the next Home opens with them at once; a fresh fetch happens in the background. */
(function () {
  const KEY = 'gt.live.v1', REFRESH = 3 * 3600e3, KEEP = 3 * 86400e3, THIN = 12;
  let store = {};
  try { store = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { store = {}; }
  const subsOf = g => ((genre(g) || {}).subs || []).map(s => s[0]);
  const counts = () => { const m = new Map(); for (const v of V) { const k = v.g + '/' + v.s; m.set(k, (m.get(k) || 0) + 1); } return m; };

  function addList(list, thin) {
    let n = 0;
    for (const x of list || []) {
      if (x.state !== 'ok') continue;   // unchecked channels never fill Home, however thin the sub-genre
      if (vid(x.id)) continue;
      const v = extVideo({ ...x }, { why: x.state === 'ok' ? 'New from YouTube in ' + subName(x.g, x.s) : 'New channel, slop check running', disc: true, live: true, checking: x.state !== 'ok', sig: x.state === 'ok' ? 1.1 : .6 });
      v.ext = false; n++;
    }
    return n;
  }
  function invalidate() { try { PP = null; ppKey = ''; } catch (e) {} }

  // 1. what was found last time, at once (before Home's first render)
  const c0 = counts(), now = Date.now();
  for (const [k, e] of Object.entries(store)) {
    if (!e || now - e.at > KEEP) { delete store[k]; continue; }
    addList(e.list, (c0.get(k) || 0) < THIN);
  }

  // 2. which sub-genres to refresh: the ones you watch most, then the thinnest (niche), up to 3 per followed genre
  function targets() {
    const T = taste(), cnt = counts(), out = [];
    for (const g of S.follow) {
      const subs = subsOf(g); if (!subs.length) continue;
      const liked = subs.map(s => [s, T.sub.get(g + '/' + s) || 0]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(x => x[0]);
      const thin = subs.slice().sort((a, b) => (cnt.get(g + '/' + a) || 0) - (cnt.get(g + '/' + b) || 0));
      const pick = [...new Set([...liked.slice(0, 2), ...thin])].slice(0, 3);
      pick.forEach(s => out.push([g, s, (cnt.get(g + '/' + s) || 0) < THIN]));
    }
    // six at a time, the ones asked longest ago first: each is three YouTube searches, and all twelve at once on every
    // start was part of what got people's connections refused
    const at = ([g, s]) => (store[g + '/' + s] || {}).at || 0;
    return out.slice(0, 12).sort((a, b) => at(a) - at(b)).slice(0, 6);
  }

  let dirty = false;
  function show() {
    invalidate();
    const onHome = !location.hash || location.hash === '#' || location.hash === '#home';
    const quiet = scrollY < 80 && !document.querySelector('.sheet.on,.sheet[open],dialog[open]');
    if ((onHome && quiet) || /^#(genre|sub|genres)/.test(location.hash)) { dirty = false; try { rerenderSoon(); } catch (e) {} }
    else dirty = true;
  }
  addEventListener('hashchange', () => { if (dirty) { dirty = false; invalidate(); } });

  async function fetchOne([g, s, thin]) {
    const k = g + '/' + s, e = store[k];
    if (e && Date.now() - e.at < (FORCE ? 10 * 60e3 : REFRESH) && !(e.checking && Date.now() - e.at > 120e3)) return 0;
    try {
      const d = await (await fetch(`${typeof API !== 'undefined' ? API : ''}/api/genrefeed?g=${encodeURIComponent(g)}&s=${encodeURIComponent(s)}`)).json();
      const list = (d.videos || []).slice(0, 40);
      store[k] = { at: Date.now(), list, checking: list.some(x => x.state !== 'ok') };
      try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (err) {}
      return addList(list, thin);
    } catch (err) { return 0; }
  }

  let FORCE = 0, RUNNING = false;
  // pulling Home down asks YouTube again for anything older than ten minutes
  window.gtLiveRun = force => { if (force) FORCE = 1; if (!RUNNING) run(); };
  async function run() {
    if (RUNNING) return; RUNNING = true;
    try {
    const ts = targets(); let added = 0;
    for (const t of ts) added += await fetchOne(t);   // one at a time: never crowd out the person's own searches
    if (added) show();
    } finally { RUNNING = false; FORCE = 0; }
    // channels still being checked: look again in a few minutes, when the checks have had time to run
    if (Object.values(store).some(e => e && e.checking)) setTimeout(run, 150e3);
  }
  // after Home has painted and settled, so the first screen is never slowed down
  if (document.readyState === 'complete') setTimeout(run, 2500); else addEventListener('load', () => setTimeout(run, 2500));
})();
