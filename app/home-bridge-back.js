'use strict';
// home.html, after boot: every change Home saves (follows, Watch later, removing from Continue watching, mutes)
// is written back to the shared library, so the other pages see it.
(function () {
  const GTKEY = 'gt.app.v1';
  const idOf = n => { const c = CREATORS.find(x => x.name === n); return c && c.id; };
  const known = new Set(CREATORS.map(c => c.id).filter(Boolean));
  const subG = s => { const g = GENRES.find(x => x.subs.some(y => y[0] === s)); return g && g.id; };
  // what Home has seen of the history: only those can be removed from here. A video the watch page added
  // since (from the mini player, or another page) is not Home's to drop.
  const KH = new Set(S.p.hist.map(h => h[0])), KP = new Set(Object.keys(S.p.prog));
  // the playlists Home started with: one of these gone from Home was deleted here, so it goes from the library too
  const KL = new Set(Object.keys(S.p.lists || {}));
  // channels outside the catalog muted here (by name): their ids, so an unmute here reaches the library too
  const MV = new Set();
  // the queue as Home last wrote it: one of these gone from the library was played on Watch
  const KQ = new Set(S.p.queue || []);
  // a choice made in first-run setup that belongs to Settings: written there with the next save
  const WSET = {};
  window.gtSetPref = (k, v) => { WSET[k] = v; };
  function back() {
    let st = null; try { st = JSON.parse(localStorage.getItem(GTKEY) || 'null'); } catch (e) { return; }
    if (!st || st.v !== 2) st = { v: 2, fol: [], lvl: {}, gfol: [], sfol: [], mut: [], mutW: [], ni: [], rec: [], hist: [], hpause: 0, later: [], fav: [], pls: [], dl: [], notes: [], vx: {}, custom: [], set: {} };
    st.gfol = [...S.follow];
    const fol = [...S.creators].map(idOf).filter(Boolean);
    st.fol = [...new Set([...(st.fol || []).filter(c => !known.has(c) || fol.includes(c)), ...fol])];
    const subs = [...S.subs];
    st.sfol = [...new Set([...(st.sfol || []).filter(k => subs.includes(k.split('/')[1])), ...subs.map(s => subG(s) ? subG(s) + '/' + s : '').filter(Boolean)])];
    st.later = [...new Set([...(st.later || []).filter(x => S.saved.has(x)), ...S.saved])];
    const inHist = new Set(S.p.hist.map(h => h[0]));
    st.hist = (st.hist || []).filter(h => inHist.has(h.id) || !KH.has(h.id));
    st.hist.forEach(h => { if (h.p && KP.has(h.id) && !(h.id in S.p.prog)) { h.p = 0; h.t = 0; } });
    // a channel outside the catalog (a live video on Home) is muted by its id too, taken from one of its videos, so Watch hides it
    const vcid = n => { const v = V.find(x => x.ch === n && /^UC[\w-]{22}$/.test(x.cid || '')); if (v) MV.add(v.cid); return v && v.cid; };
    const mut = S.p.mutedCh.map(n => idOf(n) || vcid(n)).filter(Boolean);
    st.mut = [...new Set([...(st.mut || []).filter(c => !(known.has(c) || MV.has(c)) || mut.includes(c)), ...mut])];
    // a channel outside the catalog has no id here: keep its mute by name, or it comes back on the next load
    st.mutN = [...new Set(S.p.mutedCh.filter(n => !idOf(n)))];
    // playlists made, renamed, filled or deleted on Home (they were rebuilt from the library on every load and lost)
    const L = S.p.lists || {};
    const pls = (st.pls || []).filter(pl => pl && (pl.sys || L[pl.id] || !KL.has(pl.id)));
    pls.forEach(pl => { const h = !pl.sys && L[pl.id]; if (h) { pl.n = h.name; pl.d = h.desc || ''; pl.v = h.ids.slice(); } });
    Object.entries(L).forEach(([id, h]) => { if (h && !pls.some(pl => pl.id === id)) pls.push({ id, n: h.name, d: h.desc || '', v: h.ids.slice() }); });
    st.pls = pls; KL.clear(); Object.keys(L).forEach(k => KL.add(k));
    st.ni = [...new Set(S.p.hidden)];
    st.mutW = S.p.mutedKw.slice();
    // muted sub-genres (⋮ Mute): Watch leaves them out of Up next
    st.msub = (S.p.mutedSub || []).slice();
    // the queue (⋮ Play next, Add to queue): Watch plays it after the video on screen and takes out each one it starts
    if (Array.isArray(st.q)) { const lq = new Set(st.q); S.p.queue = S.p.queue.filter(id => lq.has(id) || !KQ.has(id)); }
    st.q = S.p.queue.filter(id => vid(id) || (st.vx || {})[id]); KQ.clear(); st.q.forEach(id => KQ.add(id));
    st.vx = st.vx || {};   // a video from outside the catalog: what Watch needs to show it as Up next
    st.q.forEach(id => { const v = vid(id); if (v && 'ext' in v && !st.vx[id]) st.vx[id] = { id, t: v.t, ch: v.ch, cid: v.cid, dur: v.dur, views: v.views, pub: v.pub, g: v.g, s: v.s }; });
    st.set = Object.assign(st.set || {}, WSET); Object.keys(WSET).forEach(k => delete WSET[k]);
    if (st.set.minlen === undefined) st.set.minlen = String(S.p.minLen || 0);   // chosen before these two were in Settings
    if (st.set.deflen === undefined) st.set.deflen = S.p.defLen || 'any';
    if (window.__gtOnb) st.onb = 1;   // welcome finished or skipped: never shown again
    const cx = {}; Object.entries(S.p.place || {}).forEach(([n, ks]) => { const id = idOf(n); if (id && ks.length) cx[id] = ks.slice(); });
    Object.entries(st.cx || {}).forEach(([id, ks]) => { if (!known.has(id)) cx[id] = ks; });
    st.cx = cx;
    if (!st.fat) { st.fat = {}; st.fol.forEach(c => st.fat[c] = 0); }
    st.fol.forEach(c => { if (!(c in st.fat)) st.fat[c] = Date.now(); }); Object.keys(st.fat).forEach(c => { if (!st.fol.includes(c)) delete st.fat[c]; });
    try { (window.gtStore ? gtStore.set : (k, v) => localStorage.setItem(k, v))(GTKEY, JSON.stringify(st)); } catch (e) { /* blocked */ }
  }
  // the watch page (the mini player over Home, or another page) saved: take in what it watched
  addEventListener('storage', e => {
    if (e.key !== GTKEY || !e.newValue) return;
    let st; try { st = JSON.parse(e.newValue); } catch (x) { return; }
    if (!st || st.v !== 2 || !Array.isArray(st.hist)) return;
    const before = CONT.map(c => c[0]).join(), vx = st.vx || {};
    let changed = false;
    const know = id => { if (!vid(id)) { const x = vx[id]; if (x && x.t && typeof extVideo === 'function') extVideo({ id, t: x.t, ch: x.ch, cid: x.cid, dur: x.dur, g: x.g, s: x.s, pub: x.pub, views: x.views }); } };
    // Watch later, the queue and your playlists changed there: Home's copies follow, or its next save put the old ones back
    if (Array.isArray(st.later)) { S.saved.clear(); st.later.forEach(id => { know(id); S.saved.add(id); }); }
    if (Array.isArray(st.q)) { S.p.queue = st.q.filter(id => typeof id === 'string'); KQ.clear(); S.p.queue.forEach(id => { know(id); KQ.add(id); }); }
    if (Array.isArray(st.pls)) {
      const L = {}; st.pls.forEach(pl => { if (pl && pl.id && pl.n && !pl.sys) { L[pl.id] = { name: pl.n, desc: pl.d || '', ids: (pl.v || []).slice() }; L[pl.id].ids.forEach(know); } });
      S.p.lists = L; KL.clear(); Object.keys(L).forEach(k => KL.add(k));
    }
    // the shortest video to show, or the length you usually have, changed in Settings: Home is picked again
    const se = st.set || {}, ml = se.minlen === undefined ? S.p.minLen : +se.minlen || 0, dl = se.deflen === undefined ? S.p.defLen : se.deflen;
    if (ml !== S.p.minLen || dl !== S.p.defLen) {
      if (dl !== S.p.defLen) S.len = dl;
      S.p.minLen = ml; S.p.defLen = dl; PP = null;
      try { _save(); if (/^#?(home)?$/.test(location.hash)) rerenderSoon(); } catch (x) { /* keep the page */ }
    }
    // cleared or removed on another page (You, History, the laptop): what Home knew of goes from here too, or Home kept
    // showing it in Continue watching until the app was opened again. The library is the history's one copy.
    const inLib = new Set(st.hist.map(h => h && h.id).filter(Boolean));
    const keep = S.p.hist.filter(h => inLib.has(h[0]) || !KH.has(h[0]));
    if (keep.length !== S.p.hist.length) { S.p.hist = keep; changed = true; }
    Object.keys(S.p.prog).forEach(id => { if (!inLib.has(id) && KP.has(id)) { delete S.p.prog[id]; changed = true; } });
    st.hist.slice(0, 200).forEach(h => {
      if (!h || !h.id) return;
      if (!vid(h.id)) { const x = vx[h.id]; if (x && x.t && typeof extVideo === 'function') extVideo({ id: h.id, t: x.t, ch: x.ch, cid: x.cid, dur: x.dur, g: x.g, s: x.s, pub: x.pub, views: x.views }); }
      const i = S.p.hist.findIndex(y => y[0] === h.id);
      if (i < 0 || S.p.hist[i][1] < h.at) { if (i >= 0) S.p.hist.splice(i, 1); S.p.hist.push([h.id, h.at]); changed = true; }
      KH.add(h.id);
      if (h.p > 0) { const p = (h.t >= 20 && h.p <= .02) ? .021 : h.p; if (S.p.prog[h.id] !== p) { S.p.prog[h.id] = p; changed = true; } KP.add(h.id); }
      else if (h.id in S.p.prog && KP.has(h.id)) { delete S.p.prog[h.id]; changed = true; }
    });
    if (!changed) return;
    S.p.hist.sort((a, b) => b[1] - a[1]);
    try { _save(); } catch (x) { /* full */ }
    syncMine();
    // a video in or out of Continue watching shows at once; progress alone waits for the next visit, so Home never jumps under you
    if (CONT.map(c => c[0]).join() !== before && /^#?(home)?$/.test(location.hash)) { PP = null; try { rerenderSoon(); } catch (x) { /* keep the page */ } }
  });
  const _save = save;
  save = function () { _save(); try { back(); } catch (e) { /* keep Home working */ } };   // eslint-disable-line no-global-assign
})();
// the bar says "You" like every other page (it said "Library")
NAV[3] = ['you', 'You', '#you'];
document.querySelectorAll('.bar .nav a[href="#library"]').forEach(a => { a.textContent = 'You'; a.setAttribute('href', '#you'); });
// "Made for you": the picture opens the playlist, like every other playlist (it used to start the first video)
mfyTile = function (L) {   // eslint-disable-line no-global-assign
  const ids = L.ids.filter(id => vid(id)), mosaic = ids.slice(0, 4).map(id => `<img src="${img(id)}" alt="" loading="lazy">`).join('');
  return `<article class="plt mfy"><a class="th mos" href="#list/${L.key}" tabindex="-1" aria-hidden="true">${mosaic}<span class="cnt">${I('lib')}${ids.length} videos · ${totalLen(ids)}</span></a>
    <h3><a href="#list/${L.key}">${esc(L.name)}</a></h3><p>${esc(L.desc)}</p><p class="pcn">${ids.length} videos · ${totalLen(ids)}</p></article>`;
};
/* instant Home (see home.html): the last Home stays on screen while the new one is worked out in small pieces, then it is
   drawn once */
(async function () {
  const isHome = () => /^#?(home)?$/.test(location.hash);
  if (isHome()) {
    window.__gtHomeOn = 1;
    try { if (window.gtHomePrep) await gtHomePrep(); } catch (e) { /* it is worked out while drawing instead */ }
    const s = document.getElementById('gtsnap'); if (s) window.__gtsnapTop = s.scrollTop;
    if (isHome() || !document.getElementById('main')) route();
  }
  // the first route already replaced the snapshot, so a tap made on it was dropped: carry it out now
  const snap = document.getElementById('gtsnap');
  if (snap || window.__gtsnapWas) {
    const top = snap ? snap.scrollTop : window.__gtsnapTop || 0; if (snap) snap.remove(); if (top) scrollTo(0, top);
    const q = window.__gtq;
    if (q) { const a = [...document.querySelectorAll('a[href]')].find(x => x.getAttribute('href') === q); if (a) a.click(); else if (q.startsWith('#')) location.hash = q; else location.href = q; }
  }
  let t = 0;
  const save = () => { if (!isHome()) return; try {
    const parts = ['#bar', '#main', '.tb'].map(s => document.querySelector(s)).filter(Boolean).map(e => e.outerHTML).join('');
    if (parts.length > 1000 && parts.length < 1500000) localStorage.setItem('gt.homeSnap', parts);
  } catch (e) {} };
  const later = () => { clearTimeout(t); t = setTimeout(save, 2500); };
  later(); addEventListener('hashchange', later); addEventListener('pagehide', save);
})();
