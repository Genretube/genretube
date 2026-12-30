/* genretube for Windows: what the app keeps on this PC, shared by every page (and the floating player window).
   Everything lives in localStorage under "gt.d.<key>"; pages hear changes through the "gtstore" event, including
   changes made in another window of the app. Nothing leaves the PC.

   Videos are kept as V = {id, t, ch, cid, th, dur, views, up}   (dur in seconds, up = upload date YYYY-MM-DD or '')
   Channels as C = {id, n, av, h, g}                                  (h = @handle, g = genre id or '')

   GS.follows()            -> [C]               GS.follow(C, on)          GS.isFollowing(cid)
   GS.genres()             -> [genre id]        GS.setGenres([ids])       GS.hasGenre(id)   GS.toggleGenre(id)
   GS.history()            -> [V + {pos, at}]   newest first; GS.watched(V, pos)  GS.posOf(id)  GS.forget(id)  GS.clearHistory()
   GS.setPos(id, pos)      -> the place in one video, its time in the history kept (0 takes it out of Continue watching)
   GS.lists()              -> {later:{n,items}, fav:{n,items}, <uid>:{n,items}}   items = [V + {at}]
   GS.addTo(list, V) / GS.rmFrom(list, id) / GS.inList(list, id) / GS.newList(name) -> uid / GS.renameList / GS.dropList
   GS.notes(id)            -> [{t, text, at}]   GS.addNote(V, t, text)   GS.allNotes() -> [{v, notes}]
   GS.hidden()             -> {v:{id:1}, c:{cid:1}}   GS.hideVideo(id) / GS.hideChannel(cid) / GS.unhide(kind, id)
   GS.pref(k[, v])         -> app settings, the same keys on every page (settings.html sets most of them):
                              q 'auto'|'1080'|'720'|'480'|'360', sp speed, cc 'off'|'on'|'tr', auto autoplay, resume, sb (skip sponsors, on unless false),
                              check 'relaxed'|'balanced'|'strict' (slop filter), shortsCap '0'|'5'|'15'|'30'|'-1',
                              views, country, histPaused (no history while true), mutedWords [..], laterDone, laterAuto, vol (player volume)
   GS.shortsToday()        -> Shorts played today (the Feed's daily limit);  GS.shortSeen(id) when a Short starts playing
   GS.get(k, def) / GS.set(k, v) for anything else a page needs to keep */
(function () {
  const PRE = 'gt.d.';
  const mem = {};
  const read = (k, def) => {
    if (k in mem) return mem[k];
    try { const s = localStorage.getItem(PRE + k); mem[k] = s == null ? def : JSON.parse(s); } catch (e) { mem[k] = def; }
    return mem[k];
  };
  const tell = k => { try { document.dispatchEvent(new CustomEvent('gtstore', { detail: { key: k } })); } catch (e) { } };
  const write = (k, v) => {
    mem[k] = v;
    try { localStorage.setItem(PRE + k, JSON.stringify(v)); } catch (e) { }
    tell(k);
    return v;
  };
  // another window of the app (the floating player, a second page) changed something
  addEventListener('storage', e => { if (e.key && e.key.startsWith(PRE)) { const k = e.key.slice(PRE.length); delete mem[k]; tell(k); } });

  const vOf = v => ({ id: v.id, t: v.t || '', ch: v.ch || '', cid: v.cid || '', th: v.th || (v.id ? `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg` : ''), dur: +v.dur || 0, views: +v.views || 0, up: v.up || '' });
  const cOf = c => ({ id: c.id, n: c.n || c.name || '', av: c.av || '', h: c.h || c.handle || '', g: c.g || '' });

  const GS = {
    get: read,
    set: write,
    pref(k, v) { const p = read('prefs', {}); if (v === undefined) return p[k]; p[k] = v; write('prefs', p); return v; },

    follows: () => read('follows', []),
    isFollowing: cid => read('follows', []).some(c => c.id === cid),
    follow(c, on) {
      const l = read('follows', []).filter(x => x.id !== c.id);
      if (on) l.unshift(Object.assign(cOf(c), { at: Date.now() }));
      return write('follows', l);
    },

    genres: () => read('genres', []),
    hasGenre: id => read('genres', []).includes(id),
    setGenres: ids => write('genres', [...new Set(ids)]),
    toggleGenre(id) { const l = read('genres', []); return write('genres', l.includes(id) ? l.filter(x => x !== id) : l.concat(id)); },

    history: () => read('history', []),
    posOf(id) { const h = read('history', []).find(x => x.id === id); return h ? h.pos || 0 : 0; },
    watched(v, pos) {
      const l = read('history', []), old = l.find(x => x.id === v.id);
      const rec = Object.assign(old || {}, vOf(Object.assign({}, old || {}, v)), { pos: Math.max(0, +pos || 0), at: Date.now() });
      const out = [rec].concat(l.filter(x => x.id !== v.id)).slice(0, 2000);
      return write('history', out);
    },
    forget: id => write('history', read('history', []).filter(x => x.id !== id)),
    // out of Continue watching, still in the history: where you were goes back to the start (Undo puts it back)
    setPos(id, pos) { const l = read('history', []); l.forEach(x => { if (x.id === id) x.pos = Math.max(0, +pos || 0); }); return write('history', l); },
    clearHistory: () => write('history', []),

    lists() {
      const l = read('lists', null);
      if (l) return l;
      return write('lists', { later: { n: 'Watch later', items: [] }, fav: { n: 'Favourites', items: [] } });
    },
    inList: (list, id) => !!((GS.lists()[list] || {}).items || []).some(x => x.id === id),
    addTo(list, v) {
      const l = GS.lists(); if (!l[list]) return l;
      l[list].items = [Object.assign(vOf(v), { at: Date.now() })].concat(l[list].items.filter(x => x.id !== v.id));
      return write('lists', l);
    },
    rmFrom(list, id) { const l = GS.lists(); if (l[list]) l[list].items = l[list].items.filter(x => x.id !== id); return write('lists', l); },
    newList(name) { const l = GS.lists(), uid = 'l' + Date.now().toString(36); l[uid] = { n: String(name || 'New list').slice(0, 80), items: [] }; write('lists', l); return uid; },
    renameList(uid, name) { const l = GS.lists(); if (l[uid] && uid !== 'later' && uid !== 'fav') { l[uid].n = String(name).slice(0, 80); write('lists', l); } return l; },
    dropList(uid) { const l = GS.lists(); if (uid !== 'later' && uid !== 'fav') { delete l[uid]; write('lists', l); } return l; },

    notes: id => (read('notes', {})[id] || {}).notes || [],
    addNote(v, t, text) {
      const n = read('notes', {}), e = n[v.id] || { v: vOf(v), notes: [] };
      e.notes.push({ t: Math.max(0, +t || 0), text: String(text || ''), at: Date.now() });
      e.notes.sort((a, b) => a.t - b.t); n[v.id] = e;
      return write('notes', n);
    },
    allNotes: () => Object.values(read('notes', {})).sort((a, b) => Math.max(...b.notes.map(x => x.at)) - Math.max(...a.notes.map(x => x.at))),

    // Shorts played today, by local date: each Short counts once a day
    shortsToday() { const s = read('shortsDay', null), d = new Date().toLocaleDateString('en-CA'); return s && s.d === d ? s.ids.length : 0; },
    shortSeen(id) {
      const d = new Date().toLocaleDateString('en-CA'); let s = read('shortsDay', null);
      if (!s || s.d !== d) s = { d, ids: [] };
      if (id && !s.ids.includes(id)) { s.ids.push(id); write('shortsDay', s); }
      return s.ids.length;
    },

    hidden: () => read('hidden', { v: {}, c: {} }),
    hideVideo(id) { const h = GS.hidden(); h.v[id] = Date.now(); return write('hidden', h); },
    hideChannel(cid) { const h = GS.hidden(); h.c[cid] = Date.now(); return write('hidden', h); },
    unhide(kind, id) { const h = GS.hidden(); delete h[kind === 'c' ? 'c' : 'v'][id]; return write('hidden', h); },
  };
  window.GS = GS;

  // ---------- the phone's library (gt.app.v1) ----------
  // Home, Feed and the genre pages run the phone's own code (served under p/), which reads the phone's library. Every
  // change here is written there too, in the phone's shape, so both apps decide what to show from the same library.
  // It is also the file format Export and Import share with the phone. Fields the phone code keeps for itself stay.
  const PKEY = 'gt.app.v1';
  const mirror = () => {
    let st = null; try { st = JSON.parse(localStorage.getItem(PKEY) || 'null'); } catch (e) { st = null; }
    if (!st || st.v !== 2) st = { v: 2, fol: [], lvl: {}, gfol: [], sfol: [], mut: [], mutW: [], ni: [], rec: [], hist: [], hpause: 0, later: [], fav: [], pls: [], dl: [], notes: [], vx: {}, custom: [], set: {} };
    const fol = read('follows', []), hist = read('history', []), lists = read('lists', null) || {}, hid = read('hidden', { v: {}, c: {} }), notes = read('notes', {});
    const prefs = read('prefs', {});
    st.gfol = read('genres', []).slice();
    st.fol = fol.map(c => c.id).filter(Boolean);
    st.ych = st.ych || {}; st.cg = st.cg || {};
    fol.forEach(c => { if (!c.id) return; st.ych[c.id] = { id: c.id, n: c.n, av: c.av, h: c.h }; if (c.g) st.cg[c.id] = c.g; });
    st.hist = hist.slice(0, 2000).map(h => ({ id: h.id, at: h.at || 0, p: h.dur ? Math.min(1, (h.pos || 0) / h.dur) : 0, t: Math.round(h.pos || 0) }));
    st.hpause = prefs.histPaused ? 1 : 0;
    const ids = l => ((lists[l] || {}).items || []).map(x => x.id);
    st.later = ids('later'); st.fav = ids('fav');
    st.pls = Object.keys(lists).filter(k => k !== 'later' && k !== 'fav').map(k => ({ id: k, n: lists[k].n, v: ids(k) }));
    st.ni = Object.keys(hid.v || {}); st.mut = Object.keys(hid.c || {});
    st.mutW = [].concat(prefs.mutedWords || []);
    st.notes = Object.values(notes).flatMap(e => (e.notes || []).map(n => ({ id: e.v.id, t: n.t, text: n.text, at: n.at })));
    // videos the catalog may not know: their title, channel and length, so the phone code can show them
    st.vx = st.vx || {};
    const vx = v => { if (v && v.id && !st.vx[v.id]) st.vx[v.id] = { id: v.id, t: v.t, cid: v.cid, ch: v.ch, dur: +v.dur || 0, views: +v.views || 0, pub: v.up || '' }; };
    hist.slice(0, 400).forEach(vx); Object.values(lists).forEach(l => (l.items || []).forEach(vx));
    if (st.gfol.length || st.fol.length || st.hist.length) st.onb = 1;
    try { localStorage.setItem(PKEY, JSON.stringify(st)); } catch (e) { }
  };
  let mT = 0;
  document.addEventListener('gtstore', e => { if (['follows', 'genres', 'history', 'lists', 'hidden', 'notes', 'prefs'].includes(e.detail.key)) { clearTimeout(mT); mT = setTimeout(mirror, 250); } });
  try { mirror(); } catch (e) { }
  GS.mirror = mirror;
})();
