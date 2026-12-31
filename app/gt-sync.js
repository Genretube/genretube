/* genretube: phone and laptop as one app (NEXT-FEATURES.md #1).
   Pair once with a code: no account. Library, playlists, follows, history and your choices (Not for me,
   Never play, Not AI, mutes, likes) stay the same on both devices; the two are one player: pressing play
   on one pauses the other and goes on at the same second, and the phone works the laptop (play, skip, queue, volume).

   Safety first, data loss is never acceptable:
   - Nothing here runs until two devices are paired (no storage hooks, no connection).
   - Before the first merge, a full copy of this device's library is kept (IndexedDB, plus a file in Downloads where the
     app can write one). Settings › Accounts and devices › Phone and laptop restores it.
   - Merges only add. Something leaves the other device only by an explicit "removed" mark, made when a person removed a
     few things here by hand (a tap or key in the last 4 seconds, at most 25, never a reset, a restore or a page that is
     closing), never because it is missing on one side. A playlist with its songs, or a genre with its creators, is one thing. A device back after weeks only adds what it has.
   - A page that saves an older copy of the library over items that arrived meanwhile is caught, and they are put back.
   - Removals that arrive are kept 30 days (Put them back); more than 30 at once wait for a yes.
   - Unpairing stops everything at once and tells the other device.

   Transport: our own small relay (cloud/link/worker.js, "the live line" below) while genretube is open on both devices; the
   sealed relay Listen together uses (ntfy.sh, posted through the engine's /api/m/ntfy) whenever that can't be reached, with
   PeerJS beside it while the remote is open. The pairing code only opens a short handshake that hands over a random 256-bit
   secret; every later message is AES-GCM sealed with a key made from that secret, and the room or topic is named by it too.
   No relay can read any of it. Changes travel, not the library: each side keeps an index of what it holds (16 hashed
   buckets a kind). On meeting, the two compare buckets and send only those that differ; changes made by hand go across
   within seconds. ntfy.sh allows about 250 messages a day per address, so there messages are batched and spent with care.

   Tests: localStorage 'gt.sync.relay' = 'http://127.0.0.1:<port>' sends everything to a local stub instead of ntfy.sh,
   'gt.sync.line' = 'ws://127.0.0.1:<port>' does the same for the live line ('0': none), 'gt.sync.peer' = '127.0.0.1:<port>'
   for the direct line's introductions, and 'gt.sync.kind' = 'phone' |
   'laptop' overrides what this device says it is. */
'use strict';
(function () {
  if (window.GTSync) return;
  const LS = window.localStorage, SP = Storage.prototype;
  const rawGet = SP.getItem, rawSet = SP.setItem, rawDel = SP.removeItem;
  const lsGet = k => { try { return rawGet.call(LS, k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { rawSet.call(LS, k, v); return true; } catch (e) { return false; } };
  const lsDel = k => { try { rawDel.call(LS, k); } catch (e) { /* blocked */ } };
  const now = () => Date.now();
  const jp = s => { if (s == null) return null; try { return JSON.parse(s); } catch (e) { return null; } };
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const arr = v => Array.isArray(v) ? v : [];
  const fnv = s => { let h = 0x811c9dc5; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; };
  const hx = n => (n >>> 0).toString(16).padStart(8, '0');
  const stab = v => v === undefined ? 'u' : v === null || typeof v !== 'object' ? JSON.stringify(v) : Array.isArray(v) ? '[' + v.map(stab).join(',') + ']' : '{' + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ':' + stab(v[k])).join(',') + '}';
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const te = new TextEncoder(), td = new TextDecoder();
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const DAY = 864e5;
  // continue on the other device, and the remote ('0' switches it off, for tests)
  const HANDOFF = lsGet('gt.sync.handoff') !== '0';

  /* ================= what this device is ================= */
  const CFG_K = 'gt.sync.v1', ME_K = 'gt.sync.me', NOW_K = 'gt.sync.now', GO_K = 'gt.sync.go', ST_K = 'gt.sync.state', RELAY_K = 'gt.sync.relay', BUD_K = 'gt.sync.budget';
  const cfg = () => { const c = jp(lsGet(CFG_K)); return c && c.S && c.peer ? c : null; };
  const kind = () => { const o = lsGet('gt.sync.kind'); if (o === 'phone' || o === 'laptop') return o; return window.GT_DESKTOP || window.GTApp ? 'laptop' : 'phone'; };
  const me = () => { let m = jp(lsGet(ME_K)); if (!m || !m.id) { const r = crypto.getRandomValues(new Uint8Array(6)); m = { id: [...r].map(x => x.toString(36).padStart(2, '0')).join('').slice(0, 10) }; lsSet(ME_K, JSON.stringify(m)); } m.kind = kind(); return m; };
  const other = c => { c = c || cfg(); const k = c && c.peer && c.peer.kind; return k === me().kind ? 'other ' + k : k || 'other device'; };   // "laptop", "phone", "other phone"
  const relay = () => (lsGet(RELAY_K) || '').replace(/\/+$/, '');
  const state = () => Object.assign({ hi: 0, seen: 0, ok: 0, err: '', pend: 0, prog: null, held: 0, trash: 0, peerNow: null, live: 0 }, jp(lsGet(ST_K)) || {});
  const setState = o => { const s = Object.assign(state(), o); lsSet(ST_K, JSON.stringify(s)); if (isLead || 'peerNow' in o) PN = s.peerNow; if (isLead || 'live' in o) LV = s.live; tellUI(); return s; };
  const deskLib = () => kind() === 'laptop' && (window.GT_DESKTOP || window.GS || lsGet('gt.d.lists') != null || lsGet('gt.d.follows') != null || lsGet('gt.d.history') != null) && lsGet('gt.sync.kind') !== 'phone';

  /* ================= kinds of things kept in step =================
     tomb: a removal made here by hand travels as a "removed" mark. cap: only the newest so many (by ord) are kept in
     step; older ones stay on each device. core: what counts as a change (default: being there at all). */
  const C = {
    'v.fol': { tomb: 1 }, 'v.lvl': { tomb: 1, core: v => v.l }, 'v.cg': { tomb: 1, core: v => v.g }, 'v.gfol': { tomb: 1 }, 'v.sfol': { tomb: 1 },
    'v.hist': { tomb: 1, cap: 1000, ord: v => v.at || 0, cold: 1 }, 'v.later': { tomb: 1 }, 'v.fav': { tomb: 1 },
    'v.pl': { tomb: 1, core: v => String(v.n || '').slice(0, 80) }, 'v.plv': { tomb: 1 }, 'v.ni': { tomb: 1 }, 'v.mut': { tomb: 1 }, 'v.mutW': { tomb: 1 },
    'v.notes': { tomb: 1 }, 'v.likes': { tomb: 1, core: v => v.r },
    // how far you got in a video, apart from its place in the history (v.hist), so watching on later travels too
    'v.pos': { cap: 300, ord: v => v.at || 0, core: v => [v.at || 0, v.p > 0 ? 1 : 0], cold: 1 },
    // a playlist you put in another order by hand
    'v.plo': { tomb: 1, core: v => v.at || 0 },
    // genres you made: the genre, its sub-genres, and each creator in it (with the sub-genres they are sorted into, so
    // a move is one change); then your own sub-genres inside ours (key "genre/id") and their creators
    'v.my': { tomb: 1, swap: 1, core: v => [v.n || '', v.c || '', v.home ? 1 : 0] }, 'v.mys': { tomb: 1, swap: 1, core: v => [v.n || '', v.w || ''] },
    'v.myc': { tomb: 1, swap: 1, core: v => arr(v.s).slice().sort() },
    'v.cus': { tomb: 1, swap: 1, core: v => [v.n || '', v.w || ''] }, 'v.cusc': { tomb: 1, swap: 1 },
    'm.liked': { tomb: 1 }, 'm.albums': { tomb: 1 }, 'm.artists': { tomb: 1 }, 'm.genres': { tomb: 1 }, 'm.shows': { tomb: 1 }, 'm.stations': { tomb: 1 },
    'm.eps': { tomb: 1 }, 'm.books': { tomb: 1 },
    'm.pl': { tomb: 1, core: v => [v.n || '', v.desc || ''] }, 'm.plt': { tomb: 1 },
    // the cover you gave a playlist: a song's address, or a photo (its small copy travels with it). Its own kind, so an
    // older copy of the app on the other device passes over it and never argues about the playlist itself
    'm.plc': { tomb: 1, core: v => v.cov || '' }, 'm.no': { tomb: 1 }, 'm.never': { tomb: 1 }, 'm.aiok': { tomb: 1 },
    'm.rest': { tomb: 1, core: v => v.until || 0 }, 'm.boost': { tomb: 1, core: v => v.v || 0 },
    'm.log': { cap: 2000, ord: v => v.at || 0, cold: 1 }, 'm.pos': { cap: 300, ord: v => v.at || 0, core: v => [Math.floor((v.t || 0) / 10), v.done ? 1 : 0], cold: 1 },
    'm.cxh': { cap: 300, ord: v => v.at || 0, core: v => v.at || 0, cold: 1 }, 'm.st': { tomb: 1, core: v => stab(v) },
    // minutes listened a day, one item per device and day (key "device\u0001YYYY-MM-DD"): a change is a whole minute more
    'm.day': { cap: 800, ord: v => +String(v.d || '').replace(/\D/g, '') || 0, core: v => Math.floor(+v.m || 0), cold: 1 }
  };
  const SEP = '\u0001';
  // kinds an older copy of the app on the other device doesn't know (dv in its "hi" says how new it is)
  const NEEDS = { 'm.day': 1, 'm.plc': 2, 'v.pos': 3, 'v.plo': 3, 'v.my': 3, 'v.mys': 3, 'v.myc': 3, 'v.cus': 3, 'v.cusc': 3 }, DV = 4;
  // what a thing belongs to: a song to its playlist, a creator to their genre
  const UP = { 'm.plt': 'm.pl', 'm.plc': 'm.pl', 'v.plv': 'v.pl', 'v.plo': 'v.pl', 'v.mys': 'v.my', 'v.myc': 'v.my', 'v.cusc': 'v.cus', 'v.pos': 'v.hist' };
  const upOf = key => { const i = key.indexOf('\t'), c = key.slice(0, i), u = UP[c]; if (!u) return ''; const k = key.slice(i + 1); return u + '\t' + (c === 'v.pos' || c === 'v.plo' || c === 'm.plc' ? k : k.split(c === 'm.plt' ? SEP : '|')[0]); };
  // kinds one press can change together
  const FAM = { 'm.pl': 'mpl', 'm.plt': 'mpl', 'm.plc': 'mpl', 'v.pl': 'vpl', 'v.plv': 'vpl', 'v.plo': 'vpl', 'v.my': 'own', 'v.mys': 'own', 'v.myc': 'own', 'v.cus': 'own', 'v.cusc': 'own', 'v.fol': 'fol', 'v.lvl': 'fol', 'v.cg': 'fol', 'v.fav': 'fav', 'v.likes': 'fav', 'v.hist': 'hist', 'v.pos': 'hist' };
  const HEAD = ['m.pl', 'v.pl', 'v.my', 'v.cus'];
  // a playlist or genre whose name is still on its way: shown, never sent as if someone had named it so
  const PH = { pl: 'Playlist', my: 'Your genre', sub: 'Sub-genre' };
  const MARR = ['liked', 'albums', 'artists', 'genres', 'shows', 'stations', 'eps', 'books'];
  const kOf = x => x == null ? '' : typeof x !== 'object' ? String(x) : String(x.bid || x.id || x.n || '');

  // a set of items: Map "coll\tkey" -> {c, k, v, h, o}
  function bag() {
    const m = new Map();
    m.put = (c, k, v) => { if (!C[c] || k == null || k === '') return; k = String(k); const sp = C[c]; const h = hx(fnv(sp.core ? stab(sp.core(v)) : '')); m.set(c + '\t' + k, { c, k, v, h, o: sp.ord ? sp.ord(v) : 0 }); };
    return m;
  }

  /* ================= Music (gt.music.v1, and the Not AI choices in gt.music.set) ================= */
  const slimTr = x => { if (!x || !x.id) return x; const o = {}; for (const k of ['id', 't', 'a', 'al', 'd', 'th', 'kind', 'url', 'sh', 'vid', 'yt', 'sv', 'ex']) if (x[k] !== undefined) o[k] = x[k]; return o; };
  function readMusic(st) {
    const b = bag(); if (!isObj(st)) return b;
    for (const f of MARR) for (const x of arr(st[f])) b.put('m.' + f, kOf(x), f === 'liked' || f === 'eps' ? slimTr(x) : x);
    for (const p of arr(st.pls)) {
      if (!p || !p.id) continue;
      const meta = {}; for (const k in p) if (k !== 'tracks' && k !== 'ybase' && k !== 'cov' && k !== 'ph') meta[k] = p[k];
      if (!(p.ph && p.n === PH.pl)) b.put('m.pl', p.id, meta);
      if (p.cov) { const pic = /^pic:/.test(p.cov) ? lsGet('gt.cov.' + p.id) : ''; b.put('m.plc', p.id, pic ? { cov: p.cov, pic } : { cov: p.cov }); }
      for (const t of arr(p.tracks)) if (t && t.id) b.put('m.plt', p.id + SEP + t.id, slimTr(t));
    }
    for (const id of arr(st.no)) b.put('m.no', id, 1);
    if (isObj(st.never)) for (const id in st.never) b.put('m.never', id, st.never[id] || {});
    if (isObj(st.rest)) for (const id in st.rest) b.put('m.rest', id, st.rest[id] || {});
    if (isObj(st.boost)) for (const id in st.boost) b.put('m.boost', id, { v: st.boost[id] });
    for (const l of arr(st.log).slice(-C['m.log'].cap)) if (l && l.id && l.at) b.put('m.log', l.id + '@' + l.at, l);
    readDays(b, st);
    if (isObj(st.pos)) for (const id in st.pos) b.put('m.pos', id, st.pos[id] || {});
    if (isObj(st.cxh)) for (const id in st.cxh) b.put('m.cxh', id, { at: +st.cxh[id] || 0 });
    if (isObj(st.studio)) for (const tool in st.studio) flatStudio(b, tool, st.studio[tool]);
    return b;
  }
  /* Minutes a day (ST.days, what Replay adds up) are the sum over devices. Each device's own share is kept apart from
     the others' (ST.dpeer: device -> day -> minutes), so the two devices' days add up and a day heard twice is never
     counted twice. This device's own minutes are the day's total less the others'. ST.dev names this device inside
     the library itself, so the name and the minutes are always kept, or lost, together. ST.dpeer[ST.dev] is the most
     the other device has seen of this device's own minutes: after Start fresh here they are not counted here again,
     but this device's item says the same as the other device's copy, so the two agree and nothing is sent back and
     forth. */
  const DAYK = /^\d{4}-\d\d-\d\d$/, r1 = x => Math.round(x * 10) / 10;
  const devOf = st => st.dev || me().id;
  const ownOn = (st, dev, dk) => { let m = +st.days[dk] || 0; for (const d in st.dpeer) if (d !== dev && isObj(st.dpeer[d])) m -= +st.dpeer[d][dk] || 0; return m; };
  function readDays(b, st) {
    if (!isObj(st.days)) return;
    const dev = devOf(st), dp = isObj(st.dpeer) ? st.dpeer : {}, s2 = { days: st.days, dpeer: dp };
    const seen = isObj(dp[dev]) ? dp[dev] : {};
    for (const dk of new Set([...Object.keys(st.days), ...Object.keys(seen)])) { const m = Math.max(r1(ownOn(s2, dev, dk)), r1(+seen[dk] || 0)); if (m > 0 && DAYK.test(dk)) b.put('m.day', dev + SEP + dk, { m, d: dk }); }
    for (const d in dp) if (d !== dev && isObj(dp[d])) for (const dk in dp[d]) { const m = r1(+dp[d][dk] || 0); if (m > 0 && DAYK.test(dk)) b.put('m.day', d + SEP + dk, { m, d: dk }); }
  }
  // minutes from another device: its share of the day only grows, and the day's total grows by what is new. This
  // device's own minutes coming back are only noted (ST.dpeer[ST.dev]), never counted again.
  function applyDays(st, list) {
    st.days = isObj(st.days) ? st.days : {}; st.dpeer = isObj(st.dpeer) ? st.dpeer : {};
    const dev = st.dev || (st.dev = me().id);
    for (const [k, v] of list) {
      const i = k.indexOf(SEP), d = i > 0 ? k.slice(0, i) : '', dk = k.slice(i + 1), m = r1(+(v && v.m) || 0);
      if (!d || !DAYK.test(dk) || !(m > 0) || m > 1440) continue;
      const o = isObj(st.dpeer[d]) ? st.dpeer[d] : (st.dpeer[d] = {}), add = m - (+o[dk] || 0);
      if (add > 0) o[dk] = m;
      if (add > 0 && d !== dev) { st.days[dk] = (+st.days[dk] || 0) + add; st.mins = (+st.mins || 0) + add; }
    }
  }
  // Studio tools keep their own shapes (music-studio.js: ST.studio[tool]): a list of things with ids is kept item by
  // item, a list of plain values as a set, an object of entries entry by entry, anything else as one value
  function flatStudio(b, tool, d) {
    if (!isObj(d)) { b.put('m.st', tool, { x: d }); return; }
    for (const f in d) {
      const v = d[f], base = tool + SEP + f;
      if (Array.isArray(v)) {
        if (v.length && v.every(e => isObj(e) && (typeof e.id === 'string' || typeof e.id === 'number'))) v.forEach(e => b.put('m.st', base + SEP + 'i' + e.id, e));
        else if (v.every(e => e === null || typeof e !== 'object')) { if (!v.length) b.put('m.st', base, { x: [] }); else v.forEach(e => b.put('m.st', base + SEP + 's' + JSON.stringify(e), { s: e })); }
        else b.put('m.st', base, { x: v });
      } else if (isObj(v)) { const ks = Object.keys(v); if (!ks.length) b.put('m.st', base, { x: {} }); else ks.forEach(k => b.put('m.st', base + SEP + 'e' + k, { e: v[k] })); }
      else b.put('m.st', base, { x: v });
    }
  }
  function applyStudio(st, k, v, del) {
    st.studio = isObj(st.studio) ? st.studio : {};
    const p = k.split(SEP), tool = p[0];
    if (p.length === 1) { if (del) delete st.studio[tool]; else st.studio[tool] = v.x; return; }
    const d = isObj(st.studio[tool]) ? st.studio[tool] : (st.studio[tool] = {}), f = p[1];
    if (p.length === 2) { if (del) delete d[f]; else d[f] = v.x; return; }
    const sub = p.slice(2).join(SEP), t = sub[0], key = sub.slice(1);
    if (t === 'i') {
      const l = Array.isArray(d[f]) ? d[f] : (d[f] = []), i = l.findIndex(e => isObj(e) && String(e.id) === key);
      if (del) { if (i >= 0) l.splice(i, 1); } else if (i >= 0) l[i] = v; else l.push(v);
    } else if (t === 's') {
      const l = Array.isArray(d[f]) ? d[f] : (d[f] = []), val = jp(key), i = l.findIndex(e => JSON.stringify(e) === key);
      if (del) { if (i >= 0) l.splice(i, 1); } else if (i < 0) l.push(val);
    } else if (t === 'e') {
      const o = isObj(d[f]) ? d[f] : (d[f] = {});
      if (del) delete o[key]; else o[key] = v.e;
    }
  }
  function applyMusic(st, ch) {
    for (const f of MARR) if (!Array.isArray(st[f]) && ch.some(x => x.c === 'm.' + f)) st[f] = [];
    if (!Array.isArray(st.pls)) st.pls = [];
    const front = {};
    let logAdd = []; const dayAdd = [];
    ch.sort((a, b) => (a.c === 'm.pl' ? 0 : 1) - (b.c === 'm.pl' ? 0 : 1));
    for (const { c, k, v, del } of ch) {
      const f = c.slice(2);
      if (MARR.includes(f)) {
        const i = st[f].findIndex(x => kOf(x) === k);
        if (del) { if (i >= 0) st[f].splice(i, 1); } else if (i < 0) (front[f] = front[f] || []).push(v);
      } else if (c === 'm.pl') {
        const p = st.pls.find(x => x.id === k);
        if (del) { if (p) st.pls = st.pls.filter(x => x.id !== k); }
        else if (p) { delete p.ph; for (const kk in v) if (kk !== 'tracks' && kk !== 'ybase' && kk !== 'id' && kk !== 'cov') p[kk] = v[kk]; }
        else st.pls.push(Object.assign({}, v, { id: k, tracks: [], n: v.n || 'Playlist' }));
      } else if (c === 'm.plc') {
        const p = st.pls.find(x => x.id === k); if (!p) continue;   // its playlist always comes first; none means it was deleted here
        if (del) { delete p.cov; lsDel('gt.cov.' + k); } else if (v && typeof v.cov === 'string') { p.cov = v.cov; if (typeof v.pic === 'string') lsSet('gt.cov.' + k, v.pic); }
      } else if (c === 'm.plt') {
        const [pid, tid] = k.split(SEP); let p = st.pls.find(x => x.id === pid);
        if (del) { if (p) p.tracks = arr(p.tracks).filter(x => x.id !== tid); continue; }
        if (!p) { p = { id: pid, n: PH.pl, ph: 1, tracks: [], at: now(), up: now() }; st.pls.push(p); }
        p.tracks = arr(p.tracks); if (!p.tracks.some(x => x.id === tid)) p.tracks.push(v);
      } else if (c === 'm.no') {
        st.no = arr(st.no); const i = st.no.indexOf(k);
        if (del) { if (i >= 0) st.no.splice(i, 1); } else if (i < 0) st.no.push(k);
      } else if (c === 'm.never' || c === 'm.rest' || c === 'm.pos') {
        const o = isObj(st[f]) ? st[f] : (st[f] = {}); if (del) delete o[k]; else o[k] = v;
      } else if (c === 'm.boost') {
        const o = isObj(st.boost) ? st.boost : (st.boost = {}); if (del) delete o[k]; else o[k] = v.v;
      } else if (c === 'm.cxh') {
        const o = isObj(st.cxh) ? st.cxh : (st.cxh = {}); if (del) delete o[k]; else o[k] = v.at;
      } else if (c === 'm.log' && !del) logAdd.push(v);
      else if (c === 'm.day') { if (!del) dayAdd.push([k, v]); }
      else if (c === 'm.st') applyStudio(st, k, v, del);
    }
    for (const f in front) st[f] = front[f].concat(st[f]);
    if (dayAdd.length) applyDays(st, dayAdd);
    if (logAdd.length) {
      st.log = arr(st.log); const have = new Set(st.log.map(l => l.id + '@' + l.at));
      logAdd = logAdd.filter(l => l && l.id && !have.has(l.id + '@' + l.at));
      if (logAdd.length) {
        st.log = st.log.concat(logAdd).sort((a, b) => a.at - b.at); if (st.log.length > 30000) st.log = st.log.slice(-30000);
        // plays: each song played on the other device counts here too (once: the log keeps one entry a play)
        st.plays = isObj(st.plays) ? st.plays : {};
        for (const l of logAdd) { const p = st.plays[l.id] || (st.plays[l.id] = { n: 0, tr: { id: l.id, t: l.t || '', a: l.a ? [{ n: l.a, id: l.ai || '' }] : [] } }); p.n = (p.n || 0) + 1; }
      }
    }
    return st;
  }
  function readMset(s) { const b = bag(); if (!isObj(s)) return b; const nm = isObj(s.aion) ? s.aion : {}; for (const k of arr(s.aiok)) b.put('m.aiok', k, { n: nm[k] || '' }); return b; }
  function applyMset(s, ch) {
    s.aiok = arr(s.aiok); s.aion = isObj(s.aion) ? s.aion : {};
    for (const { k, v, del } of ch) { if (del) { s.aiok = s.aiok.filter(x => x !== k); delete s.aion[k]; } else if (!s.aiok.includes(k)) { s.aiok.push(k); if (v && v.n) s.aion[k] = v.n; } }
    return s;
  }

  /* ================= genres you make yourself =================
     The same shapes on both devices (gt-my.js): o.my = [{ id, n, c, cs, subs: [{ id, n, cs, w }], from, home, at, art }],
     o.custom = [{ id, g, n, cs, w }] and o.mych = { creator id: their name and picture }. The picture on a genre (art) is
     each device's own pick from the newest videos, so it is handed over once and never counts as a change. */
  function readOwn(b, o) {
    const mc = isObj(o.mych) ? o.mych : {};
    const who = id => { const c = mc[id]; if (!c) return undefined; const w = {}; for (const k of ['n', 'av', 'h', 'su', 'g', 's', 'v', 'vd']) if (c[k]) w[k] = c[k]; return w; };
    for (const m of arr(o.my)) {
      if (!m || !m.id) continue; const subs = arr(m.subs).filter(s => s && s.id);
      if (!(m.ph && m.n === PH.my)) b.put('v.my', m.id, { n: m.n || '', c: m.c || '', home: m.home === 0 ? 0 : 1, from: m.from || '', at: m.at || 0, art: m.art || '' });
      for (const s of subs) if (!(s.ph && s.n === PH.sub)) b.put('v.mys', m.id + '|' + s.id, { n: s.n || '', w: s.w || '' });
      for (const id of arr(m.cs)) b.put('v.myc', m.id + '|' + id, { s: subs.filter(s => arr(s.cs).includes(id)).map(s => s.id), c: who(id) });
    }
    for (const x of arr(o.custom)) {
      if (!x || !x.id || !x.g) continue; const k = x.g + '/' + x.id;
      if (!(x.ph && x.n === PH.sub)) b.put('v.cus', k, { n: x.n || '', w: x.w || '' });
      for (const id of arr(x.cs)) b.put('v.cusc', k + '|' + id, { c: who(id) });
    }
  }
  const OWNC = new Set(['v.my', 'v.mys', 'v.myc', 'v.cus', 'v.cusc']);
  function applyOwn(o, { c, k, v, del }) {
    if (!Array.isArray(o.my)) o.my = []; if (!Array.isArray(o.custom)) o.custom = []; if (!isObj(o.mych)) o.mych = {};
    // in the order they were made, on both devices
    const into = (l, x, f) => { const i = l.findIndex(y => f(y) > f(x)); if (i < 0) l.push(x); else l.splice(i, 0, x); return x; };
    const know = (id, w) => { if (w && w.n && !(o.mych[id] && o.mych[id].n)) o.mych[id] = Object.assign({ id, n: '', av: '', h: '', su: 0, g: '', s: '', v: '', vd: '' }, w); };
    const drop = ids => { for (const id of ids) if (!o.my.some(m => arr(m.cs).includes(id)) && !o.custom.some(x => arr(x.cs).includes(id))) delete o.mych[id]; };
    const [a, id] = k.split('|');
    if (c === 'v.cus' || c === 'v.cusc') {
      const j = a.indexOf('/'), g = a.slice(0, j), uid = a.slice(j + 1); if (j < 1) return;
      let x = o.custom.find(y => y.id === uid && y.g === g);
      if (del) { if (!x) return; if (c === 'v.cus') { o.custom.splice(o.custom.indexOf(x), 1); drop(arr(x.cs)); } else { x.cs = arr(x.cs).filter(y => y !== id); drop([id]); } return; }
      if (!x) x = into(o.custom, { id: uid, g, n: PH.sub, ph: 1, cs: [], w: '' }, y => y.id);
      if (c === 'v.cus') { x.n = v.n || x.n; x.w = v.w || ''; delete x.ph; } else { x.cs = arr(x.cs); if (!x.cs.includes(id)) x.cs.push(id); know(id, v.c); }
      return;
    }
    let m = o.my.find(y => y.id === a);
    if (del) {
      if (!m) return; m.subs = arr(m.subs);
      if (c === 'v.my') { o.my.splice(o.my.indexOf(m), 1); drop(arr(m.cs)); }
      else if (c === 'v.mys') { const i = m.subs.findIndex(s => s.id === id); if (i >= 0) m.subs.splice(i, 1); }
      else { m.cs = arr(m.cs).filter(y => y !== id); m.subs.forEach(s => { s.cs = arr(s.cs).filter(y => y !== id); }); drop([id]); }
      return;
    }
    if (!m) m = into(o.my, { id: a, n: PH.my, ph: 1, c: '#5B3A8C', cs: [], subs: [], from: '', home: 1, at: (c === 'v.my' && v.at) || now() }, y => y.at || 0);
    m.cs = arr(m.cs); m.subs = arr(m.subs);
    const sub = sid => m.subs.find(s => s.id === sid) || into(m.subs, { id: sid, n: PH.sub, ph: 1, cs: [], w: '' }, s => s.id);
    if (c === 'v.my') { m.n = v.n || m.n; m.c = v.c || m.c; m.home = v.home ? 1 : 0; if (!m.from) m.from = v.from || ''; if (!m.art && v.art) m.art = v.art; if (v.at) m.at = v.at; delete m.ph; }
    else if (c === 'v.mys') { const s = sub(id); s.n = v.n || s.n; s.w = v.w || ''; delete s.ph; }
    else {
      if (!m.cs.includes(id)) m.cs.push(id); know(id, v.c);
      const want = arr(v.s).map(sub);
      for (const s of m.subs) { s.cs = arr(s.cs); const i = s.cs.indexOf(id), w = want.includes(s); if (w && i < 0) s.cs.push(id); else if (!w && i >= 0) s.cs.splice(i, 1); }
    }
  }

  // the parts of one change in the order they can be put in: a playlist before its songs, a genre, its sub-genres, then who is in it
  const RANK = { 'v.pl': 0, 'm.pl': 0, 'v.my': 0, 'v.cus': 0, 'v.hist': 0, 'v.mys': 1, 'v.plo': 3 }, rank = c => RANK[c] === undefined ? 2 : RANK[c];
  const inOrder = l => { const o = arr(l.o).filter(x => typeof x === 'string'); const p = new Map(o.map((x, i) => [x, i])); return (a, b) => (p.has(a) ? p.get(a) : 1e9) - (p.has(b) ? p.get(b) : 1e9); };
  const newest = l => l.length <= C['v.pos'].cap ? l : l.slice().sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, C['v.pos'].cap);

  /* ================= Videos on the phone (gt.app.v1) ================= */
  const vmeta = (vx, id) => { const x = vx && vx[id]; return x ? { t: x.t, cid: x.cid, ch: x.ch, dur: +x.dur || 0, pub: x.pub || '' } : undefined; };
  const noteKey = (vid, t, q) => vid + '|' + Math.round(+t || 0) + '|' + hx(fnv(q || ''));
  function readVphone(st) {
    const b = bag(); if (!isObj(st) || st.v !== 2) return b;
    const vx = st.vx || {}, ych = st.ych || {}, fat = st.fat || {};
    for (const id of arr(st.fol)) b.put('v.fol', id, { at: fat[id] || 0, c: ych[id] ? { n: ych[id].n, av: ych[id].av, h: ych[id].h } : undefined });
    if (isObj(st.lvl)) for (const id in st.lvl) if (st.lvl[id]) b.put('v.lvl', id, { l: st.lvl[id] });
    if (isObj(st.cg)) for (const id in st.cg) if (st.cg[id]) b.put('v.cg', id, { g: st.cg[id] });
    for (const g of arr(st.gfol)) b.put('v.gfol', g, 1);
    const mine = new Set(arr(st.custom).filter(Boolean).map(x => x.g + '/' + x.id));   // a sub-genre of yours counts as followed by being there
    for (const g of arr(st.sfol)) if (!mine.has(g)) b.put('v.sfol', g, 1);
    readOwn(b, st);
    for (const h of arr(st.hist)) if (h && h.id) b.put('v.hist', h.id, { at: h.at || 0, p: h.p || 0, m: vmeta(vx, h.id) });
    for (const h of newest(arr(st.hist))) if (h && h.id && h.at) b.put('v.pos', h.id, { at: h.at, p: h.p || 0 });
    for (const id of arr(st.later)) b.put('v.later', id, { m: vmeta(vx, id) });
    for (const id of arr(st.fav)) b.put('v.fav', id, { m: vmeta(vx, id) });
    for (const p of arr(st.pls)) { if (!p || !p.id) continue; if (!(p.ph && p.n === PH.pl)) b.put('v.pl', p.id, { n: p.n || '' }); if (p.oat) b.put('v.plo', p.id, { at: p.oat, o: arr(p.v) }); for (const id of arr(p.v)) b.put('v.plv', p.id + '|' + id, { m: vmeta(vx, id) }); }
    for (const id of arr(st.ni)) b.put('v.ni', id, 1);
    for (const id of arr(st.mut)) b.put('v.mut', id, 1);
    for (const w of arr(st.mutW)) b.put('v.mutW', String(w).toLowerCase(), { w });
    for (const n of arr(st.notes)) { if (!n) continue; const vid = n.vid || n.id, q = n.q != null ? n.q : n.text; if (!/^[\w-]{11}$/.test(vid || '')) continue; b.put('v.notes', noteKey(vid, n.t, q), { vid, t: +n.t || 0, q: q || '', n: n.n || '' }); }
    if (isObj(st.likes)) for (const id in st.likes) if (st.likes[id]) b.put('v.likes', id, { r: st.likes[id] });
    return b;
  }
  function applyVphone(st, ch) {
    if (!isObj(st) || st.v !== 2) return null;   // never make a library here: the app makes its own
    st.vx = isObj(st.vx) ? st.vx : {};
    const L = k => (st[k] = arr(st[k]));
    const meta = (id, m) => { if (m && m.t && !st.vx[id]) st.vx[id] = { id, t: m.t, cid: m.cid, ch: m.ch, dur: m.dur || 0, views: 0, pub: m.pub || '' }; };
    const front = {};
    ch.sort((a, b) => rank(a.c) - rank(b.c));
    for (const { c, k, v, del } of ch) {
      if (OWNC.has(c)) {
        applyOwn(st, { c, k, v, del });
        if (c === 'v.cus') { const l = L('sfol'), i = l.indexOf(k); if (del) { if (i >= 0) l.splice(i, 1); } else if (i < 0) l.push(k); }
      } else if (c === 'v.pos') {
        const l = L('hist'), i = l.findIndex(h => h && h.id === k), h = l[i]; if (del || !h || !((v.at || 0) >= (h.at || 0))) continue;
        const on = v.at > (h.at || 0); h.at = v.at; h.p = v.p || 0;
        if (on) { l.splice(i, 1); const j = l.findIndex(x => (x.at || 0) < h.at); if (j < 0) l.push(h); else l.splice(j, 0, h); }
      } else if (c === 'v.plo') {
        const p = L('pls').find(x => x && x.id === k); if (del || !p) continue; p.v = arr(p.v).slice().sort(inOrder(v)); p.oat = v.at;
      } else if (c === 'v.fol') {
        const l = L('fol'), i = l.indexOf(k);
        if (del) { if (i >= 0) l.splice(i, 1); if (st.lvl) delete st.lvl[k]; if (st.fat) delete st.fat[k]; }
        else if (i < 0) { l.push(k); st.fat = isObj(st.fat) ? st.fat : {}; st.fat[k] = v.at || now(); if (v.c && v.c.n) { st.ych = isObj(st.ych) ? st.ych : {}; if (!st.ych[k]) st.ych[k] = { id: k, n: v.c.n, av: v.c.av || '', h: v.c.h || '' }; } }
      } else if (c === 'v.lvl' || c === 'v.cg' || c === 'v.likes') {
        const f = c.slice(2), o = isObj(st[f]) ? st[f] : (st[f] = {});
        if (del) delete o[k]; else o[k] = c === 'v.lvl' ? v.l : c === 'v.cg' ? v.g : v.r;
      } else if (c === 'v.hist') {
        const l = L('hist'), i = l.findIndex(h => h && h.id === k);
        if (del) { if (i >= 0) l.splice(i, 1); continue; }
        meta(k, v.m);
        if (i >= 0) { const h = l[i]; if ((v.at || 0) > (h.at || 0)) { h.at = v.at; if (v.p) h.p = v.p; } continue; }
        const rec = { id: k, at: v.at || 0, p: v.p || 0 };
        const j = v.at ? l.findIndex(h => (h.at || 0) < v.at) : -1;   // newest first: in among the others by time
        if (j < 0) l.push(rec); else l.splice(j, 0, rec);
      } else if (c === 'v.pl') {
        const l = L('pls'), p = l.find(x => x && x.id === k);
        if (del) { st.pls = l.filter(x => !x || x.id !== k); } else if (p) { p.n = v.n || p.n; delete p.ph; } else l.push({ id: k, n: v.n || 'Playlist', v: [] });
      } else if (c === 'v.plv') {
        const [pid, vid] = k.split('|'), l = L('pls'); let p = l.find(x => x && x.id === pid);
        if (del) { if (p) p.v = arr(p.v).filter(x => x !== vid); continue; }
        if (!p) { p = { id: pid, n: PH.pl, ph: 1, v: [] }; l.push(p); }
        p.v = arr(p.v); if (!p.v.includes(vid)) p.v.push(vid); meta(vid, v.m);
      } else if (c === 'v.notes') {
        const l = L('notes'), i = l.findIndex(n => n && noteKey(n.vid || n.id, n.t, n.q != null ? n.q : n.text) === k);
        if (del) { if (i >= 0) l.splice(i, 1); } else if (i < 0) l.push({ id: 'n' + v.vid + now().toString(36) + Math.random().toString(36).slice(2, 5), vid: v.vid, t: v.t || 0, q: v.q || '', n: v.n || '' });
      } else {
        const f = c.slice(2), val = c === 'v.mutW' ? (v && v.w) || k : k, l = L(f);
        const i = c === 'v.mutW' ? l.findIndex(w => String(w).toLowerCase() === k) : l.indexOf(k);
        if (f === 'fav') { const lk = isObj(st.likes) ? st.likes : (st.likes = {}); if (del) { if (lk[k] > 0) delete lk[k]; } else if (i < 0 && !lk[k]) lk[k] = 1; }
        if (del) { if (i >= 0) l.splice(i, 1); }
        else if (i < 0) { if (f === 'later' || f === 'fav') (front[f] = front[f] || []).push(val); else l.push(val); if (v && v.m) meta(k, v.m); }
      }
    }
    for (const f in front) st[f] = front[f].concat(st[f]);
    return st;
  }

  /* ================= Videos on the laptop (store.js: gt.d.*, mirrored into gt.app.v1 by store.js itself) =================
     What the laptop's store has no place for (follow levels, genre picks, sub-genres, likes) is kept in gt.sync.dx,
     so it is held and handed back, never dropped, and put in gt.app.v1 too, where the laptop's Home and Feed read it. */
  const DK = ['follows', 'genres', 'history', 'lists', 'hidden', 'notes', 'prefs', 'own'];
  const DX = 'gt.sync.dx', DXC = ['v.lvl', 'v.cg', 'v.sfol', 'v.likes'];
  function parseVdesk(get) { const o = {}; for (const k of DK) o[k] = jp(get('gt.d.' + k)); o.dx = jp(get(DX)) || {};
    if (!isObj(o.own)) { const st = jp(get('gt.app.v1')) || {}; o.own = { my: arr(st.my), custom: arr(st.custom), mych: isObj(st.mych) ? st.mych : {} }; }   // as store.js reads it the first time
    return o; }
  const dm = x => ({ t: x.t || '', cid: x.cid || '', ch: x.ch || '', dur: +x.dur || 0, pub: x.up || '' });
  function readVdesk(o) {
    const b = bag();
    for (const c of arr(o.follows)) if (c && c.id) b.put('v.fol', c.id, { at: c.at || 0, c: { n: c.n || '', av: c.av || '', h: c.h || '' } });
    for (const g of arr(o.genres)) b.put('v.gfol', g, 1);
    for (const h of arr(o.history)) if (h && h.id) b.put('v.hist', h.id, { at: h.at || 0, p: h.dur ? Math.min(1, (h.pos || 0) / h.dur) : 0, m: dm(h) });
    for (const h of newest(arr(o.history))) if (h && h.id && h.at) b.put('v.pos', h.id, { at: h.at, p: h.dur ? Math.min(1, (h.pos || 0) / h.dur) : 0 });
    readOwn(b, o.own);
    const mine = new Set(arr(o.own.custom).filter(Boolean).map(x => x.g + '/' + x.id));
    const lists = isObj(o.lists) ? o.lists : {};
    for (const uid in lists) {
      const l = lists[uid]; if (!l) continue;
      if (uid === 'later' || uid === 'fav') { for (const x of arr(l.items)) if (x && x.id) b.put('v.' + uid, x.id, { m: dm(x) }); continue; }
      if (!(l.ph && l.n === PH.pl)) b.put('v.pl', uid, { n: l.n || '' });
      if (l.oat) b.put('v.plo', uid, { at: l.oat, o: arr(l.items).map(x => x && x.id) });
      for (const x of arr(l.items)) if (x && x.id) b.put('v.plv', uid + '|' + x.id, { m: dm(x) });
    }
    const hid = isObj(o.hidden) ? o.hidden : {};
    for (const id in hid.v || {}) b.put('v.ni', id, 1);
    for (const id in hid.c || {}) b.put('v.mut', id, 1);
    for (const w of arr((o.prefs || {}).mutedWords)) b.put('v.mutW', String(w).toLowerCase(), { w });
    const notes = isObj(o.notes) ? o.notes : {};
    for (const vid in notes) for (const n of arr((notes[vid] || {}).notes)) b.put('v.notes', noteKey(vid, n.t, n.text), { vid, t: +n.t || 0, q: n.text || '' });
    for (const c of DXC) for (const k in (o.dx[c] || {})) if (c !== 'v.sfol' || !mine.has(k)) b.put(c, k, o.dx[c][k]);
    return b;
  }
  function applyVdesk(o, ch) {
    const dirty = new Set();
    const vOf = (id, m) => ({ id, t: (m && m.t) || '', ch: (m && m.ch) || '', cid: (m && m.cid) || '', th: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`, dur: (m && m.dur) || 0, views: 0, up: (m && m.pub) || '' });
    const lists = () => { if (!isObj(o.lists)) o.lists = { later: { n: 'Watch later', items: [] }, fav: { n: 'Favourites', items: [] } }; dirty.add('lists'); return o.lists; };
    const dxGone = o._dxGone = [], pick = id => { const x = (o.dx['v.cg'] || {})[id]; return (x && x.g) || ''; };
    ch.sort((a, b) => rank(a.c) - rank(b.c));
    for (const { c, k, v, del } of ch) {
      if (OWNC.has(c)) { applyOwn(o.own, { c, k, v, del }); dirty.add('own'); }
      else if (c === 'v.pos') {
        const l = arr(o.history), i = l.findIndex(h => h && h.id === k), h = l[i]; if (del || !h || !((v.at || 0) >= (h.at || 0))) continue;
        const on = v.at > (h.at || 0); h.at = v.at; if (h.dur) h.pos = Math.round((v.p || 0) * h.dur); dirty.add('history');
        if (on) { l.splice(i, 1); const j = l.findIndex(x => (x.at || 0) < h.at); if (j < 0) l.push(h); else l.splice(j, 0, h); }
      } else if (c === 'v.plo') {
        const l = lists()[k]; if (del || !l) continue; const by = inOrder(v); l.items = arr(l.items).slice().sort((a, b) => by(a.id, b.id)); l.oat = v.at;
      } else if (c === 'v.fol') {
        o.follows = arr(o.follows); dirty.add('follows'); const i = o.follows.findIndex(x => x && x.id === k);
        if (del) { if (i >= 0) o.follows.splice(i, 1); } else if (i < 0) o.follows.push({ id: k, n: (v.c && v.c.n) || '', av: (v.c && v.c.av) || '', h: (v.c && v.c.h) || '', g: pick(k), at: v.at || now() });
      } else if (c === 'v.gfol') {
        o.genres = arr(o.genres); dirty.add('genres'); const i = o.genres.indexOf(k);
        if (del) { if (i >= 0) o.genres.splice(i, 1); } else if (i < 0) o.genres.push(k);
      } else if (c === 'v.hist') {
        o.history = arr(o.history); dirty.add('history'); const i = o.history.findIndex(h => h && h.id === k);
        if (del) { if (i >= 0) o.history.splice(i, 1); continue; }
        if (i >= 0) { const h = o.history[i]; if ((v.at || 0) > (h.at || 0)) { h.at = v.at; if (h.dur && v.p) h.pos = Math.round(v.p * h.dur); } continue; }
        const rec = Object.assign(vOf(k, v.m), { pos: v.m && v.m.dur && v.p ? Math.round(v.p * v.m.dur) : 0, at: v.at || 0 });
        const j = v.at ? o.history.findIndex(h => (h.at || 0) < v.at) : -1;
        if (j < 0) o.history.push(rec); else o.history.splice(j, 0, rec);
        if (o.history.length > 2000) o.history.length = 2000;
      } else if (c === 'v.later' || c === 'v.fav') {
        const L = lists(), uid = c.slice(2), l = L[uid] || (L[uid] = { n: uid === 'later' ? 'Watch later' : 'Favourites', items: [] });
        l.items = arr(l.items); const i = l.items.findIndex(x => x && x.id === k);
        if (del) { if (i >= 0) l.items.splice(i, 1); } else if (i < 0) l.items.unshift(Object.assign(vOf(k, v.m), { at: now() }));
      } else if (c === 'v.pl') {
        const L = lists();
        if (del) { if (k !== 'later' && k !== 'fav') delete L[k]; } else if (L[k]) { L[k].n = String(v.n || L[k].n).slice(0, 80); delete L[k].ph; } else L[k] = { n: String(v.n || 'Playlist').slice(0, 80), items: [] };
      } else if (c === 'v.plv') {
        const L = lists(), [pid, vid] = k.split('|');
        if (del) { if (L[pid]) L[pid].items = arr(L[pid].items).filter(x => x.id !== vid); continue; }
        const l = L[pid] || (L[pid] = { n: PH.pl, ph: 1, items: [] }); l.items = arr(l.items);
        if (!l.items.some(x => x.id === vid)) l.items.push(Object.assign(vOf(vid, v.m), { at: now() }));
      } else if (c === 'v.ni' || c === 'v.mut') {
        o.hidden = isObj(o.hidden) ? o.hidden : { v: {}, c: {} }; dirty.add('hidden'); const f = c === 'v.ni' ? 'v' : 'c'; o.hidden[f] = o.hidden[f] || {};
        if (del) delete o.hidden[f][k]; else if (!o.hidden[f][k]) o.hidden[f][k] = now();
      } else if (c === 'v.mutW') {
        o.prefs = isObj(o.prefs) ? o.prefs : {}; dirty.add('prefs'); const l = arr(o.prefs.mutedWords), i = l.findIndex(w => String(w).toLowerCase() === k);
        if (del) { if (i >= 0) l.splice(i, 1); } else if (i < 0) l.push((v && v.w) || k); o.prefs.mutedWords = l;
      } else if (c === 'v.notes') {
        o.notes = isObj(o.notes) ? o.notes : {}; dirty.add('notes'); const e = o.notes[v ? v.vid : k.split('|')[0]];
        if (del) { if (e) { e.notes = arr(e.notes).filter(n => noteKey(k.split('|')[0], n.t, n.text) !== k); if (!e.notes.length) delete o.notes[k.split('|')[0]]; } continue; }
        const en = e || (o.notes[v.vid] = { v: vOf(v.vid), notes: [] });
        if (!arr(en.notes).some(n => noteKey(v.vid, n.t, n.text) === k)) { en.notes = arr(en.notes); en.notes.push({ t: v.t || 0, text: v.q || '', at: now() }); en.notes.sort((a, b) => a.t - b.t); }
      } else if (DXC.includes(c)) {
        o.dx[c] = o.dx[c] || {}; dirty.add('dx'); if (del) { delete o.dx[c][k]; dxGone.push({ c, k, del: 1 }); } else o.dx[c][k] = v;
        if (c === 'v.cg' && !del && v.g) { const f = arr(o.follows).find(x => x && x.id === k); if (f && f.g !== v.g) { f.g = v.g; dirty.add('follows'); } }
      }
    }
    o._dirty = dirty;
    return o;
  }

  // "show less", likes, genre picks and followed sub-genres from the phone, in the laptop's copy of the phone's library
  function dxToPhone(o) {
    const st = jp(lsGet('gt.app.v1')); if (!st || st.v !== 2) return;
    const ch = arr(o._dxGone).slice(); for (const c of DXC) for (const k in (o.dx[c] || {})) ch.push({ c, k, v: o.dx[c][k] });
    const nx = applyVphone(st, ch); if (nx) lsSet('gt.app.v1', JSON.stringify(nx));
  }

  /* ================= adapters: where each kind lives on this device ================= */
  const AD = {
    music: { keys: ['gt.music.v1'], pre: 'm.', has: c => c.startsWith('m.') && c !== 'm.aiok',
      parse: get => jp(get('gt.music.v1')), read: readMusic, apply: applyMusic,
      write: st => { const s = JSON.stringify(st); return lsSet('gt.music.v1', s) ? { 'gt.music.v1': s } : null; },
      live: () => window.GTMusic && GTMusic.ST ? { o: GTMusic.ST, save: () => GTMusic.save(), keep: () => { try { localStorage.setItem('gt.music.v1', JSON.stringify(GTMusic.ST)); } catch (e) { /* full */ } }, redraw: () => { try { const h = (location.hash || '').slice(1).split('/')[0]; if (/^(library|liked|pls|pl|albums|artists|stats|taste|studio)$/.test(h)) GTMusic.render(); } catch (e) { /* theirs */ } } } : null },
    mset: { keys: ['gt.music.set'], has: c => c === 'm.aiok',
      parse: get => jp(get('gt.music.set')), read: readMset, apply: (s, ch) => applyMset(s || {}, ch),
      write: s => { const v = JSON.stringify(s); return lsSet('gt.music.set', v) ? { 'gt.music.set': v } : null; },
      live: () => window.GTMusic && GTMusic.SET ? { o: GTMusic.SET, save: () => GTMusic.saveSet(), keep: () => GTMusic.saveSet() } : null },
    vphone: { keys: ['gt.app.v1'], has: c => c.startsWith('v.'),
      parse: get => jp(get('gt.app.v1')), read: readVphone, apply: applyVphone,
      write: st => { const s = JSON.stringify(st); return lsSet('gt.app.v1', s) ? { 'gt.app.v1': s } : null; },
      // the video app's own page (gt.js) keeps the library in a global ST and saves it with save()
      live: () => { try { if (typeof KEY !== 'undefined' && KEY === 'gt.app.v1' && typeof ST === 'object' && ST && ST.v === 2 && typeof save === 'function') return { o: ST, save: () => save(), keep: () => save(), redraw: () => { try {
        if (typeof mkCh === 'function') for (const f of [ST.ych, ST.mych]) for (const id in f || {}) try { mkCh(f[id]); } catch (e) { /* not one of ours */ }
        const a = document.activeElement, typing = a && /^(INPUT|TEXTAREA)$/.test(a.tagName);
        if (typing || (typeof cur !== 'undefined' && cur && cur[0] === 'mye')) { if (typeof myPaint === 'function') myPaint(); } else if (typeof re === 'function') re();
      } catch (e) { /* theirs */ } } }; } catch (e) { /* not that page */ } return null; } },
    vdesk: { keys: DK.map(k => 'gt.d.' + k).concat(DX), has: c => c.startsWith('v.'),
      parse: parseVdesk, read: readVdesk, apply: applyVdesk,
      write: o => {
        const out = {};
        for (const k of o._dirty || []) {
          const key = k === 'dx' ? DX : 'gt.d.' + k, val = o[k];
          if (window.GS && k !== 'dx') { self++; try { GS.set(k, val); out[key] = lsGet(key); continue; } catch (e) { /* by hand below */ } finally { self--; } }
          const s = JSON.stringify(val); if (!lsSet(key, s)) return null; out[key] = s;
        }
        if (window.GS && GS.mirror) { self++; try { GS.mirror(); } catch (e) { /* store.js does it on its next change */ } finally { self--; } }
        if (o._dirty && o._dirty.has('dx')) dxToPhone(o);
        return out;
      },
      live: () => null }
  };
  const ads = () => [AD.music, AD.mset, deskLib() ? AD.vdesk : AD.vphone];
  const adOf = c => ads().find(a => a.has(c));
  const adByKey = k => ads().find(a => a.keys.includes(k));
  const readAll = () => { const all = new Map(); for (const a of ads()) { let b; try { b = a.read(a.parse(lsGet)); } catch (e) { b = new Map(); } for (const [k, v] of b) all.set(k, v); } return all; };

  /* ================= the index of what is in step (IndexedDB) ================= */
  let dbP = null;
  const db = () => dbP || (dbP = new Promise((ok, no) => {
    const r = indexedDB.open('gt-sync', 1);
    r.onupgradeneeded = () => { const d = r.result; for (const s of ['idx', 'vals', 'trash', 'backup', 'held']) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s); };
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  }));
  async function tx(store, mode, f) {
    const d = await db();
    return new Promise((ok, no) => { const t = d.transaction(store, mode), s = t.objectStore(store); let out; const r = f(s); if (r && 'onsuccess' in r) r.onsuccess = () => { out = r.result; }; t.oncomplete = () => ok(out); t.onerror = () => no(t.error); t.onabort = () => no(t.error); });
  }
  const idbAll = store => tx(store, 'readonly', s => s.getAll());
  const idbKeys = store => tx(store, 'readonly', s => s.getAllKeys());
  const idbGet = (store, k) => tx(store, 'readonly', s => s.get(k));
  const idbPutMany = (store, list) => list.length ? tx(store, 'readwrite', s => { for (const [k, v] of list) s.put(v, k); }) : Promise.resolve();
  const idbDelMany = (store, keys) => keys.length ? tx(store, 'readwrite', s => { for (const k of keys) s.delete(k); }) : Promise.resolve();
  const idbClear = store => tx(store, 'readwrite', s => s.clear());

  /* ================= the copy kept before the first merge ================= */
  const BKRE = /^(gt\.cov\.\w+|gt\.app\.v1|gt\.music\.v1|gt\.music\.set|genretube\.v1|gt\.d\.[\w.]+)$/;
  async function backup() {
    const keys = {};
    for (let i = 0; i < LS.length; i++) { const k = LS.key(i); if (k && BKRE.test(k)) keys[k] = lsGet(k); }
    const at = now(), b = { app: 'genretube-sync-backup', v: 1, at, kind: kind(), keys };
    await idbPutMany('backup', [['before-' + at, b]]);
    // keep the three newest copies
    const ks = (await idbKeys('backup')).filter(k => /^before-/.test(k)).sort(); if (ks.length > 3) await idbDelMany('backup', ks.slice(0, ks.length - 3));
    let file = '';
    try { if (window.GTNative && GTNative.saveText) { const d = new Date(at); file = GTNative.saveText(`genretube-before-pairing-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`, JSON.stringify(b)) || ''; } } catch (e) { file = ''; }
    return { at, key: 'before-' + at, file };
  }
  async function restoreBackup(key) {
    const b = await idbGet('backup', key); if (!b || !b.keys) return false;
    // written straight past the storage hooks: a restore is never a removal that travels
    for (const k in b.keys) if (BKRE.test(k) && typeof b.keys[k] === 'string') lsSet(k, b.keys[k]);
    return true;
  }

  /* ================= wire: compress, cut, seal, post ================= */
  async function deflate(u) {
    if (!window.CompressionStream) return { z: 0, u };
    try { const ab = await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer(); return { z: 1, u: new Uint8Array(ab) }; } catch (e) { return { z: 0, u }; }
  }
  async function inflate(u) { const ab = await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(); return new Uint8Array(ab); }
  const PART = 2700;
  async function seal(key, obj, size) {   // size: how much goes in one message (the relay's limit, unless the live line takes it)
    size = size || PART;
    const { z, u } = await deflate(te.encode(JSON.stringify(obj)));
    const id = crypto.getRandomValues(new Uint8Array(6)), n = Math.max(1, Math.ceil(u.length / size));
    if (n > 250) throw new Error('too big');
    const out = [];
    for (let i = 0; i < n; i++) {
      const part = u.subarray(i * size, (i + 1) * size), pt = new Uint8Array(10 + part.length);
      pt[0] = 1; pt[1] = z; pt.set(id, 2); pt[8] = i; pt[9] = n; pt.set(part, 10);
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, pt));
      const all = new Uint8Array(12 + ct.length); all.set(iv); all.set(ct, 12); out.push(b64(all));
    }
    return out;
  }
  const PARTS = new Map();
  async function unseal(key, s) {
    let pt; try { const u = unb64(s); pt = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, key, u.slice(12))); } catch (e) { return null; }   // not ours
    if (pt[0] !== 1) return null;
    const id = b64(pt.slice(2, 8)), i = pt[8], n = pt[9], z = pt[1];
    let g = PARTS.get(id); if (!g) { g = { n, got: new Array(n), c: 0, at: now() }; PARTS.set(id, g); }
    if (!g.got[i]) { g.got[i] = pt.slice(10); g.c++; }
    for (const [k, x] of PARTS) if (now() - x.at > 120e3) PARTS.delete(k);
    if (g.c < g.n) return null;
    PARTS.delete(id);
    let len = 0; g.got.forEach(p => { len += p.length; }); const all = new Uint8Array(len); let o = 0; g.got.forEach(p => { all.set(p, o); o += p.length; });
    try { return JSON.parse(td.decode(z ? await inflate(all) : all)); } catch (e) { return null; }
  }
  // posting: ntfy.sh refuses posts carrying the app's Origin, so they go through the engine (as Listen together's do)
  async function post(topic, body) {
    const r = relay();
    if (r) { const x = await fetch(r + '/' + topic, { method: 'POST', body }); return { ok: x.ok, status: x.status }; }
    const x = await fetch('/api/m/ntfy?t=' + topic + '&b=' + encodeURIComponent(body)); const d = await x.json(); return { ok: !!d.ok, status: d.status || x.status };
  }
  const listen = (topic, onMsg) => {
    const es = new EventSource((relay() || 'https://ntfy.sh') + '/' + topic + '/sse');
    es.onmessage = e => { const m = jp(e.data); if (m && m.event === 'message' && m.message) onMsg(m.message); };
    return es;
  };
  // a day's posts from this device: ntfy.sh allows about 250 an address; sync keeps under 200 and leaves room for rooms
  const budget = () => { const d = new Date().toDateString(), b = jp(lsGet(BUD_K)); return b && b.d === d ? b : { d, n: 0 }; };
  const spend = n => { const b = budget(); b.n += n; lsSet(BUD_K, JSON.stringify(b)); return b.n; };
  let sendQ = Promise.resolve(), pause = 0, recent = [];
  function postAll(topic, list, urgent) {
    const now1 = urgent && list.length < 4;   // a press doesn't wait behind a library on its way
    const run = async () => {
      for (const s of list) {
        if (now() < pause) throw new Error('busy');
        if (!urgent && budget().n >= 200) throw new Error('budget');
        // the relay lets about 60 through at once, then one every 5 s: keep well inside it
        recent = recent.filter(t => now() - t < 300e3);
        if (now1) { /* at once */ } else if (recent.length >= 40) await new Promise(r => setTimeout(r, 5200));
        else if (recent.length) await new Promise(r => setTimeout(r, 220));
        let r; try { r = await post(topic, s); } catch (e) { r = { ok: false, status: 0 }; }
        recent.push(now()); spend(1);
        if (r.status === 429) { pause = now() + 10 * 60e3; throw new Error('busy'); }
        if (!r.ok) throw new Error('failed');
      }
    };
    if (now1) return run();
    const p = sendQ.then(run);
    sendQ = p.catch(() => { });
    return p;
  }

  /* ================= keys ================= */
  const hex16 = h => [...h.slice(0, 16)].map(x => x.toString(16).padStart(2, '0')).join('');
  async function pairKeys(code) {
    const c = String(code).toUpperCase().replace(/[^A-Z0-9]/g, '');
    const base = await crypto.subtle.importKey('raw', te.encode(c), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: te.encode('genretube-pair-v1'), iterations: 150000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode('genretube-pair:' + c)));
    const r = new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode('genretube-pair-room:' + c)));
    return { key, topic: 'gtm-' + hex16(h), room: hex16(r) };
  }
  async function mainKeys(S) {
    const raw = unb64(S);
    const base = await crypto.subtle.importKey('raw', raw, 'HKDF', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: te.encode('genretube-sync-v1'), info: te.encode('messages') }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    const t = new Uint8Array(raw.length + 20); t.set(te.encode('genretube-sync-topic'), 0); t.set(raw, 20);
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', t));
    const l = new Uint8Array(raw.length + 19); l.set(te.encode('genretube-live-room'), 0); l.set(raw, 19);
    const r = new Uint8Array(await crypto.subtle.digest('SHA-256', l));
    return { key, topic: 'gtm-' + hex16(h), room: hex16(r) };
  }

  /* ================= every page: the storage hooks (only while paired) ================= */
  const WATCH = new Set(['gt.music.v1', 'gt.music.set', 'gt.app.v1', ...DK.map(k => 'gt.d.' + k), DX]);
  const readStr = {}, pend = {};
  const DLOG = [], dlog = (...a) => { DLOG.push([now(), ...a]); if (DLOG.length > 80) DLOG.shift(); };
  let hooked = false, lastGesture = 0, leaving = false, self = 0, quietTo = 0;
  const gesture = () => { lastGesture = now(); };
  function hook() {
    if (hooked) return; hooked = true;
    for (const k of WATCH) readStr[k] = lsGet(k);
    SP.getItem = function (k) { const v = rawGet.call(this, k); if (hooked && this === LS && WATCH.has(k)) readStr[k] = v; return v; };
    SP.setItem = function (k, v) {
      if (!hooked || self || this !== LS || !WATCH.has(k)) return rawSet.call(this, k, v);
      const old = rawGet.call(this, k); rawSet.call(this, k, v); pageWrote(k, old, String(v)); return undefined;
    };
    SP.removeItem = function (k) {
      if (!hooked || self || this !== LS || !WATCH.has(k)) return rawDel.call(this, k);
      const old = rawGet.call(this, k); rawDel.call(this, k); pageWrote(k, old, null); return undefined;
    };
    for (const e of ['pointerdown', 'keydown', 'click', 'input', 'change']) addEventListener(e, gesture, true);
  }
  function unhook() {
    if (!hooked) return; hooked = false;
    SP.getItem = rawGet; SP.setItem = rawSet; SP.removeItem = rawDel;
    for (const e of ['pointerdown', 'keydown', 'click', 'input', 'change']) removeEventListener(e, gesture, true);
  }
  function pageWrote(k, old, nw) {
    let p = pend[k];
    if (!p) p = pend[k] = { old, read: readStr[k] !== undefined ? readStr[k] : old, t0: now(), g: lastGesture };
    p.nw = nw; p.g = Math.max(p.g, lastGesture); readStr[k] = nw;
    clearTimeout(p.tm); p.tm = setTimeout(() => checkWrite(k), 900);
    tellLeader({ t: 'dirty', g: now() - lastGesture < 4000 ? 1 : 0 });
  }
  // a single key as an adapter would see it, with that key's value swapped for s
  function itemsWith(ad, key, s) {
    const get = k => k === key ? s : lsGet(k);
    try { return ad.read(ad.parse(get)); } catch (e) { return new Map(); }
  }
  function checkWrite(k) {
    const p = pend[k]; delete pend[k]; if (!p || !hooked) return;
    dlog('write', k, { clob: p.read !== p.old, g: p.g - p.t0 });
    const ad = adByKey(k); if (!ad) return;
    const gest = p.g >= p.t0 - 4000, clob = p.read !== p.old;
    if (!gest && !clob) return;
    const A = itemsWith(ad, k, p.old), B = itemsWith(ad, k, p.nw);
    const removed = []; for (const key of A.keys()) if (!B.has(key)) removed.push(key);
    if (!removed.length) return;
    const R = clob ? itemsWith(ad, k, p.read) : A;
    const lost = removed.filter(x => !R.has(x)), gone = removed.filter(x => R.has(x));
    dlog('check', k, { gest, clob, removed: removed.length, lost: lost.length, gone: gone.length });
    // the page saved a copy older than what arrived meanwhile: put the newer items back
    if (lost.length) repair(ad, lost.map(x => A.get(x)));
    if (!gest || !gone.length || p.nw == null || leaving) return;
    // a removal made here, by hand: only a few, never a reset or a restore
    const byC = {}; for (const x of gone) { const c = A.get(x).c; (byC[c] = byC[c] || []).push(A.get(x)); }
    const cnt = (M, c) => { let n = 0; for (const it of M.values()) if (it.c === c) n++; return n; };
    const cs = Object.keys(byC), all = new Set(gone);
    // a playlist with its songs, or a genre with its creators, is one thing
    if (gone.filter(x => !all.has(upOf(x))).length > 25) return;
    if (new Set(cs.map(c => FAM[c] || c)).size > 1 && cs.some(c => c !== 'm.plc' && cnt(B, c) === 0)) return;
    if (now() < quietTo || HEAD.some(c => byC[c] && byC[c].length > 1 && cnt(B, c) === 0)) return;   // every playlist at once is a reset
    const out = [];
    for (const c of cs) { if (!C[c].tomb) continue; if (!C[c].swap && cnt(B, c) >= cnt(A, c)) continue; out.push(...byC[c].map(it => ({ c: it.c, k: it.k, h: it.h }))); }
    if (!out.length) return;
    // held for 3 s: a page that is closing (a reset or a restore reloads) never sends removals
    setTimeout(() => { if (!leaving && hooked) tellLeader({ t: 'tomb', list: out }); }, 3000);
  }
  function repair(ad, items) {
    const ch = items.map(it => ({ c: it.c, k: it.k, v: it.v }));
    applyLocal(ad, ch, true);
  }
  addEventListener('pagehide', () => { leaving = true; for (const k in pend) { clearTimeout(pend[k].tm); } });
  addEventListener('pageshow', e => { if (e.persisted) leaving = false; });

  // put changes into this device's own copy: the page's live library if it is open here (so its next save keeps them),
  // and the stored one
  function applyLocal(ad, ch, quiet) {
    if (!ch.length) return true;
    const lv = ad.live && ad.live();
    if (lv) { try { ad.apply(lv.o, ch.map(x => Object.assign({}, x))); } catch (e) { /* stored copy below */ } }
    let st = null; try { st = ad.parse(lsGet); } catch (e) { st = null; }
    if (ad === AD.vdesk) st = st || {};
    if (st == null && ad !== AD.mset) { if (!lv) return false; try { lv.keep(); } catch (e) { return false; } if (!quiet && lv.redraw) lv.redraw(); return true; }
    const nx = ad.apply(st || {}, ch.map(x => Object.assign({}, x))); if (!nx) return false;
    // readStr stays what the pages here last read: a page holding an older copy is caught when it saves it
    const w = ad.write(nx); if (!w) return false;
    if (lv) { try { lv.keep(); } catch (e) { /* theirs */ } if (!quiet && lv.redraw) lv.redraw(); }
    return true;
  }

  /* ================= between the pages of this device ================= */
  const bc = window.BroadcastChannel ? new BroadcastChannel('gt-sync') : null;
  let isLead = false;
  function tellLeader(m) { if (isLead) onLocal(m); else if (bc) bc.postMessage(m); }
  // what the page with the connection knows about the other device goes to every page inside the message: on the laptop the
  // pages are different programs, and what one of them stored can take a moment to be seen by the other
  function tellUI() { if (bc) bc.postMessage(isLead ? { t: 'ui', pn: PN, lv: LV, a: AC } : { t: 'ui', a: AC }); look(); }
  if (bc) bc.onmessage = e => onLocal(e.data || {}, true);
  function onLocal(m, fromBc) {
    if (m.t === 'ui') {
      if (m.pn !== undefined && !isLead) { PN = m.pn; LV = m.lv; }
      if (m.a && (isLead ? m.a.n > AC.n : m.a.n >= AC.n)) AC = m.a;
      look(); return;
    }
    if (m.t === 'start') { forget(); boot(); look(); return; }
    if (m.t === 'stop') { stopAll(true); return; }
    if (m.t === 'hush') { hushPage(); return; }
    if (m.t === 'nowis') { NW = m.n; return; }
    if (m.t === 'ses') { SS = m.v; look(); return; }
    if (m.t === 'apply' && fromBc) {   // the leader changed the stored copy: the live library here takes the same
      const ad = AD[m.ad]; const lv = ad && ad.live && ad.live();
      if (lv) { try { ad.apply(lv.o, m.ch); lv.save(); for (const key of ad.keys) readStr[key] = lsGet(key); if (lv.redraw) lv.redraw(); } catch (e) { /* theirs */ } }
      else for (const key of (ad ? ad.keys : [])) if (lsGet(key) !== readStr[key]) { /* a stored-only page: the hooks repair any older copy it saves */ }
      return;
    }
    if (m.t === 'pg?') { if (m.pg === PG) bc.postMessage({ t: 'pg!', pg: PG }); return; }
    if (m.t === 'pg!') { for (const r of PGW.get(m.pg) || []) r(true); PGW.delete(m.pg); return; }
    if (m.t === 'cmd' && fromBc) {   // for the page that plays (pg), for Music (mus), or for any that can
      if ((m.pg && m.pg !== PG) || (m.mus && !window.GTMusic)) return;
      const r = execHere(m.cmd); if (r || m.pg) bc.postMessage({ t: 'cmdok', rid: m.rid, r }); return;
    }
    if (m.t === 'cmdok') { const w = CMDW.get(m.rid); if (w) { CMDW.delete(m.rid); w(m.r || null); } return; }
    if (m.t === 'got') { const x = SENT.get(m.rid); if (x) x.got = now(); return; }
    if (m.t === 'sent') { const x = SENT.get(m.rid); if (x) { SENT.delete(m.rid); x.res(m.r || null); } return; }
    if (m.t === 'peernow') { banner(m.now); return; }
    if (!isLead) return;
    if (m.t === 'nowch') { nowSoon(); return; }
    if (m.t === 'claim') { onClaim(); return; }
    if (m.t === 'sesch') { MS = m.v; sendSes(m.force); return; }
    if (m.t === 'dirty') { if (m.g) soonScan(2500); else soonScan(60e3); return; }
    if (m.t === 'tomb') { leaderTomb(m.list); return; }
    if (m.t === 'send') {   // asked again until this page says it has it; done once
      if (bc) bc.postMessage({ t: 'got', rid: m.rid });
      if (GOT.has(m.rid)) return; GOT.add(m.rid); if (GOT.size > 300) GOT.delete(GOT.values().next().value);
      leaderSendUser(m).catch(() => null).then(r => { if (bc) bc.postMessage({ t: 'sent', rid: m.rid, r }); }); return;
    }
  }

  /* ================= nothing missed =================
     The relay keeps nothing, so what is sent while the other device sleeps is lost. Every "hi" and "put" therefore has a
     number (q). A number skipped, or a device waking up and saying how far it got ("up"), brings a "hi" and with it
     whatever is missing. out/in: the last number sent and received. gap: something was missed (1), asked for (2).
     mark: after this number the other device had everything up to that time; once it says it got that far (wm), the big
     lists send only what is newer instead of whole buckets. full: the last time they were sent whole. */
  const Q_K = 'gt.sync.q', AL_K = 'gt.sync.alive';
  const Q = () => Object.assign({ out: 0, in: 0, gap: 0, mark: null, wm: 0, full: 0, pdv: 0, up: 0, flush: 0, lat: 0 }, jp(lsGet(Q_K)) || {});
  const setQ = o => { const q = Object.assign(Q(), o); lsSet(Q_K, JSON.stringify(q)); return q; };
  function gotNumber(o) {
    if (!(o.q > 0)) return; const q = Q();
    if (o.q > q.in + 1) { setQ({ in: o.q, gap: 1 }); soonHi(1500); } else if (o.q > q.in) setQ({ in: o.q });
    else if (o.q < q.in - 50) setQ({ in: o.q, gap: 1 });   // the other device started counting again
  }
  let hiSoonT = 0;
  function soonHi(ms) {
    clearTimeout(hiSoonT);
    hiSoonT = setTimeout(() => { if (!isLead || !conn) return; const wait = (lineHere() ? 4e3 : budget().n > 150 ? 10 * 60e3 : 30e3) - (now() - state().hi); if (wait <= 0) sayHi(0); else soonHi(wait + 200); }, ms);
  }
  // this device was away: one short message, answered only if something was missed
  async function wake() {
    if (!isLead || !conn) return;
    if (lineHere()) { meet(); return; }
    if (lineOnly()) return;   // not open there: they meet when it is
    const q = Q(), s = state(), n = budget().n, gap = n > 150 ? 15 * 60e3 : n > 100 ? 5 * 60e3 : 60e3;
    if (now() - s.hi > 20 * 60e3 || s.pend || q.gap) { sayHi(0); return; }
    if (q.pdv < 3 || now() - Math.max(q.up, s.hi) < gap) return;
    setQ({ up: now() }); await sendMain({ k: 'up', got: q.gap ? 0 : q.in, sent: q.out });
  }
  // both are on the live line: is there anything one of them missed?
  let metAt = 0;
  async function meet() {
    if (now() - metAt < 3e3) return; metAt = now(); await READY; if (!isLead || !conn) return;
    const q = Q(), s = state();
    if (now() - s.hi > 20 * 60e3 || s.pend || q.gap || !s.ok) { sayHi(0); return; }
    setQ({ up: now() }); await sendMain({ k: 'up', got: q.in, sent: q.out });
  }
  function onUp(o) { const q = Q(); if (o.got < q.out || o.sent > q.in) { if (o.sent > q.in) setQ({ in: o.sent, gap: 1 }); soonHi(200); } }
  // leaving this device: what was watched and played here goes over in one message, for Continue on the other
  async function flush() {
    if (!isLead || !conn || !IDX) return; const q = Q(), t0 = now(), near = lineHere();
    if (q.pdv < 3 || t0 - q.flush < (near ? 20e3 : 3 * 60e3) || t0 - state().seen > 30 * 60e3 || (!near && budget().n > 150)) return;
    await scan(); if (!IDX) return; const from = Math.max(q.flush, q.wm, (q.mark && q.mark.at) || 0), local = readAll(), wire = [];
    for (const [key, e] of IDX) { const i = key.indexOf('\t'), c = key.slice(0, i); if (!C[c] || !C[c].cold || e.p || e.del || e.at <= from || !local.has(key)) continue; wire.push([c, key.slice(i + 1), e.h, e.at, 0, local.get(key).v]); }
    if (!wire.length || wire.length > 200) return;
    if (await sendItems(wire)) setQ({ flush: t0 });
  }

  /* ================= the leader: one page per device holds the connection ================= */
  let IDX = null, conn = null, stopLead = null, scanT = 0, hiT = 0, alT = 0, pingT = 0, hidAt = 0;
  const away = () => document.hidden && kind() === 'phone';   // on the laptop a page is hidden whenever the app shows its other side
  let READY = Promise.resolve(), readyOk = () => { };   // the line comes up first, the index of the library after: what needs the index waits for it
  const CMDW = new Map();
  let leadN = 0;
  async function becomeLeader() {
    isLead = true; const my = ++leadN, on = () => isLead && my === leadN && !!cfg();
    const c = cfg(); if (!c) { isLead = false; return; }
    const gone = now() - (+lsGet(AL_K) || 0);
    READY = new Promise(r => { readyOk = r; });
    // a page that follows another one still knows what the other device plays. After longer, that one has to say so first
    if (LV && gone > 20e3) farGone(true, now() - gone); else if (LV) awayIn(GRACE);
    const k = await mainKeys(c.S); if (!on()) return;
    conn = { key: k.key, topic: k.topic, room: k.room, dev: hx(fnv(me().id + '|' + c.S)), es: null };
    lineOpen(); connect();
    lsSet(AL_K, String(now())); clearInterval(alT); alT = setInterval(() => { if (!away() || sounds()) lsSet(AL_K, String(now())); }, 15e3);
    clearInterval(pingT); pingT = setInterval(() => { if (!away() || sounds()) linePing(); }, 25e3);
    const raw = await idbAll('idx').catch(() => []), keys = await idbKeys('idx').catch(() => []);
    if (!on()) return;
    IDX = new Map(); keys.forEach((k2, i) => { const e = raw[i]; if (e && !(e.del && now() - e.at > 180 * DAY)) IDX.set(k2, e); });
    await scan(); readyOk();
    try { const old = await trashN(), ks = await idbKeys('trash'); const vs = await idbAll('trash'); const gone = ks.filter((k2, i) => !vs[i] || now() - vs[i].at > 30 * DAY); await idbDelMany('trash', gone); if (on()) setState({ trash: old }); } catch (e) { /* next time */ }
    if (!on()) return;
    setTimeout(async () => {
      await lineKnown(2500); if (!isLead || !conn || lineHere() || lineOnly()) return;   // on the line they meet by themselves
      const s = state(); if (now() - s.hi > 20 * 60e3 || s.pend || !s.ok) sayHi(0); else if (gone > 20e3) wake();   // a page following another one has missed nothing
    }, 900);
    if (HANDOFF && now() - (+lsGet(LINK_K) || 0) < 60e3) link(true);   // being controlled when the page before this one closed
    clearInterval(hiT); hiT = setInterval(() => { const s2 = state(); if (!away() && s2.pend && now() - s2.hi > 10 * 60e3 && !lineOnly()) sayHi(0); }, 60e3);
  }
  function connect() {
    if (!conn) return;
    if (conn.es) conn.es.close();
    const es = listen(conn.topic, msg => onWire(msg));
    let was = 0; es.onopen = () => { if (was++ && conn && conn.es === es) setTimeout(wake, 1500); };   // the relay was away a while
    es.onerror = () => { if (conn && conn.es === es && es.readyState === 2) setTimeout(() => { if (conn && conn.es === es) connect(); }, 5000); };
    conn.es = es;
  }
  document.addEventListener('visibilitychange', () => {
    if (!isLead || !conn) return;
    if (document.hidden) { hidAt = now(); lsSet(AL_K, String(hidAt)); flush(); keepSoon(0); return; }
    if (!conn.es || conn.es.readyState === 2) connect();
    lineNudge();
    const was = hidAt; hidAt = 0;
    lineKnown(1500).then(() => { if (!isLead || !conn || lineOnly()) return; const s = state(); if (now() - s.hi > 20 * 60e3 || s.pend) sayHi(0); else if (was && now() - was > 20e3) wake(); });
  });
  addEventListener('online', () => lineNudge());
  try { if (navigator.connection && navigator.connection.addEventListener) navigator.connection.addEventListener('change', () => lineNudge()); } catch (e) { /* not on this WebView */ }

  // slow: past the live line, for a press nobody answered on it. The queue only makes sense now: never through the slow relay
  async function sendMain(obj, urgent, slow) {
    const c = cfg(); if (!conn || !c) return false;
    if (lineOnly() && !slow) { if (obj.k === 'hi' || obj.k === 'put') setState({ pend: 1 }); return false; }   // it isn't open there
    obj.from = me().id; obj.v = 1;
    if (obj.k === 'hi' || obj.k === 'put') { obj.q = Q().out + 1; setQ({ out: obj.q }); }
    if (lineHere() && !slow) { try { const L = LN, l = await seal(conn.key, obj, LPART); if (LN === L && lineHere()) { for (const s of l) L.ws.send(s); if (state().err) setState({ err: '' }); return true; } } catch (e) { /* the others, then */ } }
    if (!conn) return false;
    if (LIVE.has(obj.k) && linkUp() && !slow) { try { for (const s of await seal(conn.key, obj)) LINK.con.send(s); return true; } catch (e) { /* the relay, then */ } }
    if (obj.k === 'ses') return false;
    try { const parts = await seal(conn.key, obj); await postAll(conn.topic, parts, urgent); setState({ err: '' }); return true; }
    catch (e) { setState({ err: e.message === 'busy' ? 'busy' : e.message === 'budget' ? 'budget' : 'offline' }); return false; }
  }
  let openQ = Promise.resolve();   // opened one after another, in the order they came: a big one never looks skipped
  async function onWire(msg, line) {
    if (!conn) return;
    const key = conn.key, o = await (openQ = openQ.then(() => unseal(key, msg)).catch(() => null)), c = cfg();
    if (!o || !c || !conn || o.from === me().id) return;
    if (o.from !== c.peer.id) return;   // only the paired device
    if (!line) { slowAt = now(); if (lineUp()) linePing(2500); }   // it came the slow way: is the line still alive?
    if (now() - state().seen > 5e3) setState({ seen: now() });
    gotNumber(o);
    if (o.act) theirAct(o.act);
    if (o.k === 'now') { onNow(o.now); return; }
    if (o.k === 'ses') { gotSes(o); return; }
    if (o.k === 'ok') { onOk(o); return; }
    if (o.k === 'cmd') { onCmd(o, line); return; }
    if (o.k === 'hi') { await READY; onHi(o); return; }
    if (o.k === 'up') { onUp(o); return; }
    if (o.k === 'put') { await READY; await onPut(o.it || []); if (o.end && Q().gap === 2) setQ({ gap: 0 }); return; }
    if (o.k === 'unpair') { await unpair(true); toast(`Your ${other(c)} unpaired. Both keep everything they have.`); return; }
    if (o.k === 'ask') { if (HANDOFF && o.lk) link(true); sendMain({ k: 'now', now: await nowHere(), act: actOut() }, true); return; }
  }

  /* ================= the live line =================
     Our own small relay (cloud/link/worker.js): while genretube is open on both devices, what one says is on the other in
     a tenth of a second, as often as it likes. The room's name and the lock on every message are made from the secret only
     these two devices hold. It also says whether the other device is there, and keeps one locked message from each: what it
     played last. Whatever can't reach it goes the old way (ntfy.sh, and PeerJS while the remote is open).
     Tests: localStorage 'gt.sync.line' = 'ws://127.0.0.1:<port>', or '0' for none. */
  const LINE_K = 'gt.sync.line', LPART = 48000, GRACE = 6000;
  let LN = null, slowAt = 0;   // { ws, up, here, first, at: last heard, on: up since, tries, t, pt }; slowAt: last heard from the other device through the slow relay
  const lineBase = () => { const o = lsGet(LINE_K); return o === '0' ? '' : o || (relay() ? '' : 'wss://link.genretube.workers.dev'); };
  const lineUp = () => !!(LN && LN.up && LN.ws && LN.ws.readyState === 1);
  const lineHere = () => lineUp() && LN.here;
  // the line is up and the other device, which uses it too, isn't on it: it isn't open, and nothing sent would be heard
  const lineOnly = () => lineUp() && !LN.here && !LN.first && now() - Q().lat < 30 * DAY && now() - slowAt > 10 * 60e3;
  const liveUp = () => lineHere() || linkUp();
  // until the line has said whether the other device is there (or it can't be reached)
  function lineKnown(ms) {
    if (!conn || !lineBase() || typeof WebSocket !== 'function') return Promise.resolve();
    return new Promise(r => { const t0 = now(), iv = setInterval(() => { if (!LN || (lineUp() && !LN.first) || now() - t0 >= ms) { clearInterval(iv); r(); } }, 60); });
  }
  function lineOpen() {
    const c = conn, base = lineBase(); if (!c || !base || typeof WebSocket !== 'function') return;
    const L = LN || (LN = { tries: 0, up: false, here: false, first: true, at: 0, on: 0 });
    if (L.ws && L.ws.readyState < 2) return;
    clearTimeout(L.t);
    let ws; try { ws = new WebSocket(base + '/r/' + c.room + '?d=' + c.dev); } catch (e) { return; }
    L.ws = ws; L.up = false; L.here = false; L.first = true;
    const mine = () => LN === L && L.ws === ws, slow = setTimeout(() => { if (mine() && !L.up) lineDrop(0); }, 8000);
    ws.onopen = () => { clearTimeout(slow); if (!mine()) { try { ws.close(); } catch (e) { /* gone */ } return; } L.up = true; L.at = L.on = now(); };
    ws.onmessage = e => {
      if (!mine() || typeof e.data !== 'string') return; const m = e.data; L.at = now();
      if (m === 'pong') return;
      if (m === '!1' || m === '!0') { const first = L.first; L.first = false; L.here = m === '!1'; if (L.here) peerOn(first); else if (LV) awayIn(GRACE); return; }
      if (m[0] === '=') { onLast(m.slice(1)); return; }
      onWire(m, 1);
    };
    ws.onerror = () => { };
    ws.onclose = e => { clearTimeout(slow); if (mine()) lineDrop((e && e.code) || 0); };
  }
  function lineDrop(code) {
    const L = LN; if (!L) return; const ws = L.ws; L.ws = null; L.up = false; L.here = false; L.first = true; clearTimeout(L.pt); L.pt = 0;
    if (ws) { ws.onclose = ws.onmessage = ws.onopen = null; try { ws.close(); } catch (e) { /* gone */ } }
    if (!conn) return;
    if (LV) awayIn(GRACE);
    if (L.on && now() - L.on > 30e3) L.tries = 0; L.on = 0; L.tries++;
    // 4000: another page of this device took over. Otherwise at once, then slower and slower
    const ms = code === 4000 ? 4000 : L.tries < 2 ? 250 : Math.min(away() ? 5 * 60e3 : L.tries > 8 ? 3 * 60e3 : 30e3, 700 * Math.pow(2, L.tries - 2)) * (.8 + Math.random() * .4);
    clearTimeout(L.t); L.t = setTimeout(lineOpen, ms);
  }
  // is it still alive? A phone that changed from Wi-Fi to mobile data keeps a dead line that says nothing
  function linePing(ms) {
    const L = LN; if (!L) { lineOpen(); return; }
    if (!lineUp()) return;
    const t = now(), due = t + (ms || 8000); try { L.ws.send('ping'); } catch (e) { lineDrop(0); return; }
    if (L.pt) { if (L.pd <= due) return; clearTimeout(L.pt); }
    L.pd = due; L.pt = setTimeout(() => { L.pt = 0; if (LN === L && L.up && L.at < t) lineDrop(0); }, due - t);
  }
  function lineNudge() { if (!isLead || !conn) return; if (lineUp()) { linePing(2500); return; } if (LN && LN.ws && LN.ws.readyState === 0) return; if (LN) LN.tries = 0; lineOpen(); }
  function lineEnd() { const L = LN; LN = null; if (!L) return; clearTimeout(L.t); clearTimeout(L.pt); if (L.ws) try { L.ws.onclose = null; L.ws.close(); } catch (e) { /* gone */ } }

  // the other device is there: each says what it plays, then they look for anything missed
  let awayT = 0, awayAt = 0;
  function peerOn(first) {
    clearTimeout(awayT); awayT = 0; const q = Q(); setQ({ lat: now(), pdv: Math.max(q.pdv, 4) });
    LV = 1; setState({ live: 1, seen: now(), err: '' });
    sendNow(true); sendSes(true);
    if (first) setTimeout(meet, 250);
  }
  function awayIn(ms) { if (awayT) return; awayAt = now(); awayT = setTimeout(() => { awayT = 0; if (!liveUp()) farGone(0, awayAt); }, ms); }
  // it is closed, or out of reach: what it played stays, paused where it was, so it can go on here
  function farGone(quiet, at) {   // at: when it was last there
    clearTimeout(awayT); awayT = 0; const p = PN; LV = 0;
    setState({ live: 0, peerNow: p && p.playing ? Object.assign({}, p, { t: posOf(p, at), playing: false, rx: now(), gone: 1 }) : p });
    if (!quiet) keepSoon(300);
  }

  /* ================= a direct line, while the remote is open =================
     The relay's 250 messages a day are too few for a remote. Where the live line can't be reached, the two devices are
     introduced to each other by PeerJS's free server (as in Watch together) when the remote opens, and presses, and what is
     playing, go straight across, sealed with the same key. The name they meet under is made from the shared secret. On a
     network that blocks it the relay carries on.
     The device being controlled waits under that name (host); the one with the remote open calls it. */
  const LIVE = new Set(['cmd', 'now', 'ask', 'ses', 'ok']), LINK_K = 'gt.sync.link', PEER_K = 'gt.sync.peer';
  let LINK = null;   // { host, peer, con, at: last sign of the remote being open, tries, t }
  const linkUp = () => !!(LINK && LINK.con && LINK.con.open);
  const linkName = async S => { const raw = unb64(S), t = new Uint8Array(raw.length + 14); t.set(te.encode('genretube-link'), 0); t.set(raw, 14); return 'gtl-' + [...new Uint8Array(await crypto.subtle.digest('SHA-256', t))].slice(0, 16).map(x => x.toString(16).padStart(2, '0')).join(''); };
  let peerLib = null;
  const loadPeer = () => window.Peer ? Promise.resolve() : peerLib || (peerLib = new Promise((res, rej) => {
    const base = CSSURL.replace(/gt-sync\.css.*$/, ''), s = document.createElement('script');
    s.src = base + (window.GT_DESKTOP && !/\/p\/$/.test(base) ? 'p/' : '') + 'vendor/peerjs.min.js'; s.onload = res; s.onerror = () => { peerLib = null; rej(new Error('peer')); }; document.head.appendChild(s);
  }));
  // host: true on the device being controlled. Called again while the remote stays open, which keeps the line up
  async function link(host) {
    const c = cfg(); if (!conn || !c || !window.RTCPeerConnection || lineHere()) return;
    if (LINK && LINK.host === host) { LINK.at = now(); if (host) lsSet(LINK_K, String(now())); return; }
    linkEnd();
    const L = LINK = { host, peer: null, con: null, at: now(), tries: 0, t: 0 }; if (host) lsSet(LINK_K, String(now()));
    L.iv = setInterval(() => { if (LINK === L && now() - L.at > 70e3) linkEnd(); }, 10e3);
    try { await loadPeer(); } catch (e) { if (LINK === L) linkEnd(); return; }
    const id = await linkName(c.S); if (LINK !== L) return;
    const srv = (lsGet(PEER_K) || '').split(':'), opt = srv[1] ? { host: srv[0], port: +srv[1], path: '/', secure: false } : {};
    const again = ms => { clearTimeout(L.t); if (LINK !== L || L.tries++ > 12) return; L.t = setTimeout(go, ms); };
    const use = con => {
      con.on('open', () => { if (LINK !== L) { con.close(); return; } if (L.con && L.con !== con) L.con.close(); L.con = con; L.tries = 0; if (Q().pdv >= 4) { LV = 1; setState({ live: 1 }); sendNow(true); sendSes(true); } else if (host) nowSoon(); tellUI(); });
      con.on('data', m => { if (LINK === L && typeof m === 'string' && m.length < 200000) { L.at = now(); onWire(m, 1); } });
      con.on('close', () => { if (L.con === con) { L.con = null; if (LV) awayIn(GRACE); tellUI(); if (!host) again(1200); } });
    };
    const go = () => {
      if (LINK !== L) return;
      if (L.peer && !L.peer.destroyed && !L.peer.disconnected) { if (!host && !L.con) use(L.peer.connect(id, { reliable: true })); return; }
      if (L.peer) try { L.peer.destroy(); } catch (e) { /* gone */ }
      const p = L.peer = new window.Peer(host ? id : undefined, opt);
      p.on('open', () => { if (!host) use(p.connect(id, { reliable: true })); });
      if (host) p.on('connection', use);
      p.on('disconnected', () => { if (LINK === L && L.peer === p && !p.destroyed) again(2500); });
      // the other side isn't waiting yet, or this page took over from one that closed a moment ago
      p.on('error', e => { if (LINK === L && L.peer === p) again(e.type === 'peer-unavailable' ? 1200 : 2500); });
    };
    go();
  }
  function linkEnd() {
    const L = LINK; if (!L) return; LINK = null; clearInterval(L.iv); clearTimeout(L.t);
    if (L.host) lsDel(LINK_K);
    try { if (L.peer) L.peer.destroy(); } catch (e) { /* gone */ }
    if (LV) awayIn(GRACE);
    tellUI();
  }

  /* ================= one plays at a time =================
     Phone and laptop are one player with two screens. act says which of the two the sound is on: a number that goes up each
     time it moves (n) and whose it is (w). Playing something here takes it: the other device hears of it at once and pauses.
     Two that were each playing while they couldn't reach each other are left alone (both), until one of them is started again. */
  const ACT_K = 'gt.sync.act', SES_K = 'gt.sync.ses', MYS_K = 'gt.sync.mys', PBY_K = 'gt.sync.pby', ADP_K = 'gt.sync.adp', DID_K = 'gt.sync.did';
  let AC = Object.assign({ n: 0, w: '', at: 0 }, jp(lsGet(ACT_K)) || {});
  // PN: what the other device plays ({ kind, tr | id + title, t, playing, dur, rate, vol, rx: when that was so }); LV: it is there, now
  let PN = null, LV = 0, NW = null, SS = jp(lsGet(SES_K)), MS = jp(lsGet(MYS_K));   // NW: what plays here. SS, MS: the other's queue, and this one's
  { const s = jp(lsGet(ST_K)) || {}; PN = s.peerNow || null; LV = s.live || 0; }
  const act = () => AC;
  function setAct(o) { AC = Object.assign({}, AC, o); lsSet(ACT_K, JSON.stringify(AC)); tellUI(); }
  const herePlays = () => { const n = lastNow(); return !!(n && n.playing); };
  const actOut = () => { const c = cfg(); return { n: AC.n, w: AC.w === 'me' ? me().id : AC.w === 'peer' && c ? c.peer.id : '', age: AC.at ? now() - AC.at : 1e9, pl: herePlays() ? 1 : 0 }; };
  const posOf = (p, at) => { if (!p) return 0; const t = (p.t || 0) + (p.playing && !p.ld ? Math.max(0, (at || now()) - (p.rx || now())) / 1000 * (p.rate || 1) : 0), d = p.dur || (p.tr && p.tr.d) || 0; return d ? Math.min(t, d) : t; };
  // something started to sound on this page
  function claim() {
    if (AC.both || (AC.w === 'me' && !(LV && PN && PN.playing))) return;
    setAct({ n: AC.n + 1, w: 'me', at: now(), both: 0 }); tellLeader({ t: 'claim' });
  }
  async function onClaim() {
    if (AC.w !== 'me') setAct({ n: AC.n + 1, w: 'me', at: now(), both: 0 });   // the other device took it in the same moment: the last press counts
    sendNow(); sendSes(true);
    if (!liveUp() && !lineOnly() && Q().pdv >= 4 && now() - state().seen < 30 * 60e3 && budget().n < 150) sendMain({ k: 'now', now: await nowHere(), act: actOut() }, true);
  }
  function theirAct(a, old) {
    const c = cfg(); if (!c || !(a.n >= 0) || !a.w) return;
    if (a.n < AC.n || (a.n === AC.n && (a.w === (AC.w === 'me' ? me().id : c.peer.id) || !(a.w > me().id)))) return;
    const w = a.w === me().id ? 'me' : 'peer', here = w === 'peer' && herePlays(), fresh = !old && a.age < 20e3;
    const theirs = both => setAct({ n: a.n, w, at: now() - Math.min(a.age || 0, 1e9), both });
    if (here && !fresh) {   // is it so? What was written down may be of a page that is closed
      nowHere().then(n => {
        if (a.n < AC.n) return; if (!(n && n.playing)) { theirs(0); return; }
        if (old || !a.pl) { setAct({ n: a.n + 1, w: 'me', at: now(), both: 0 }); nowSoon(); } else theirs(1);   // it had the sound last, but only this one plays now
      }); return;
    }
    theirs(0); if (here) hush();
  }
  function hush() { hushPage(); if (bc) bc.postMessage({ t: 'hush' }); }
  function hushPage() {
    const M = window.GTMusic, T = window.GT_MUSIC;
    if (M) { if (!(M.rc && M.rc()) && (M.playing() || loading())) { if (T) T.act('pause'); else if (M.media()) M.media().pause(); noteNow(); } return; }
    const l = [...document.querySelectorAll('video,audio')].filter(real); if (!l.length) return;
    if (!dispatchEvent(new CustomEvent('gt-hush', { cancelable: true }))) return;   // the page did it its own way
    if (typeof window.setPlaying === 'function') window.setPlaying(false); else l.forEach(v => v.pause());
  }

  // what is playing here, told as it changes, and every half minute while it plays
  let nowTm = 0, beatT = 0;
  function nowSoon(ms) { clearTimeout(nowTm); nowTm = setTimeout(() => sendNow(), ms == null ? 60 : ms); }
  async function sendNow(first) {
    clearTimeout(nowTm); if (!isLead || !conn || !HANDOFF) return;
    const n = await nowHere(); if (!conn) return;
    // paired while something played, or an older version played it: it is on this one
    if (n && n.playing && !n.ld && !AC.w) { setAct({ n: AC.n + 1, w: 'me', at: now() - 60e3 }); sendSes(true); }
    clearTimeout(beatT); if (n && n.playing) beatT = setTimeout(() => sendNow(), 30e3);
    if (!liveUp()) { keepSoon(n && n.playing ? Math.max(0, 170e3 - (now() - keptAt)) : 700); return; }
    await sendMain({ k: 'now', now: n, act: actOut() });
    if (!first && n && !n.playing) keepSoon(700);
  }
  // the queue goes over whole, when it changed; only from the device the sound is on
  let sesSent = '';
  async function sendSes(force) {
    if (!isLead || !conn || !HANDOFF || !MS || !MS.s || AC.w !== 'me' || !liveUp()) return;
    if (!force && sesSent === MS.sg) return; sesSent = MS.sg;
    await sendMain({ k: 'ses', s: MS.s, sg: MS.sg, t: MS.t || 0, act: actOut() });
  }
  function gotSes(o) { if (!o.s || !o.s.cur) return; SS = { s: o.s, sg: o.sg, t: o.t || 0, rx: now() }; lsSet(SES_K, JSON.stringify(SS)); if (bc) bc.postMessage({ t: 'ses', v: SS }); look(); }
  function onNow(n) {
    PN = n ? Object.assign(n, { rx: now() }) : null; setState({ peerNow: PN });
    if (AC.both && !(n && n.playing) && herePlays()) { setAct({ n: AC.n + 1, w: 'me', at: now(), both: 0 }); nowSoon(); }
    for (const x of [...CMDS.values()]) if (x.old) cmdDone(x, { ok: 1 });
  }
  // the one message the line keeps: what played here last, for when the other device is opened after this one is closed
  let keepT = 0, keptAt = 0, keptK = '';
  function keepSoon(ms) { if (!isLead) return; clearTimeout(keepT); keepT = setTimeout(() => keepLast().catch(() => { }), ms); }
  async function keepLast() {
    if (!HANDOFF || !lineUp() || AC.w !== 'me' || !conn) return;
    const n = await nowHere(); if (!n) return;
    const k = [AC.n, n.id || (n.tr && n.tr.id), Math.round(n.t), n.playing, MS && MS.sg].join(); if (k === keptK) return;
    const l = await seal(conn.key, { k: 'last', from: me().id, v: 1, act: actOut(), now: n, s: MS && MS.s, sg: MS && MS.sg }, 88000);
    if (l.length !== 1 || !lineUp()) return; LN.ws.send('=' + l[0]); keptK = k; keptAt = now();
  }
  async function onLast(msg) {
    if (!conn || !HANDOFF) return; const c = cfg(), o = await unseal(conn.key, msg);
    if (!o || o.k !== 'last' || !c || o.from !== c.peer.id) return;
    if (o.bye) { await unpair(true); toast(`Your ${other(c)} unpaired. Both keep everything they have.`); return; }
    if (LV || lineHere()) return;   // it is there, and says so itself
    if (o.act) { if (o.act.n < AC.n || (AC.w === 'me' && o.act.n === AC.n)) return; theirAct(o.act, 1); }
    if (o.s && o.s.cur) gotSes({ s: o.s, sg: o.sg, t: o.now && o.now.t });
    PN = o.now ? Object.assign(o.now, { playing: false, gone: 1, rx: now() }) : null; setState({ peerNow: PN });
  }

  /* ================= doing what the other device asks, and asking it =================
     A press has a number and is asked again until the other device says it did it, and what plays there now. Asked twice,
     it is done once. */
  const CMDS = new Map(), DID = new Map(), rnd = () => Math.random().toString(36).slice(2, 11);
  function sendCmd(c, id) { return new Promise(res => { const x = { id: id || rnd(), cmd: c, n: 0, t0: now(), res }; CMDS.set(x.id, x); tryCmd(x); }); }
  function cmdDone(x, r) { clearTimeout(x.t); if (CMDS.delete(x.id)) x.res(r); }
  async function tryCmd(x) {
    clearTimeout(x.t); if (!CMDS.has(x.id)) return;
    const age = now() - x.t0, v = Q().pdv, old = v > 0 && v < 4;
    if (age > 9000) { cmdDone(x, null); return; }
    // a page there is changing, or the line is coming back: a moment
    if (!liveUp() && (LV || (LN && !lineUp() && LN.ws) || (lineUp() && LN.first)) && age < 5000) { x.t = setTimeout(() => tryCmd(x), 120); return; }
    const near = liveUp(), slow = near && x.n === 2; if (near && lineUp() && x.n) linePing(1500);   // twice without an answer: the slow way too
    const ok = await sendMain({ k: 'cmd', cmd: x.cmd, id: x.id }, true, slow); if (!CMDS.has(x.id)) return;
    if (!ok && lineOnly()) { cmdDone(x, null); return; }
    if (ok && old) { x.old = 1; x.t = setTimeout(() => cmdDone(x, null), 6000); return; }   // an older version only says what plays there, a second later
    x.n++;
    if (near) x.t = setTimeout(() => tryCmd(x), 1300);
    else if (x.n < 2) x.t = setTimeout(() => tryCmd(x), 4500); else x.t = setTimeout(() => cmdDone(x, null), 4000);   // the slow relay: twice at most
  }
  function onOk(o) { const x = CMDS.get(o.id); if (o.now) onNow(o.now); if (x) cmdDone(x, { ok: o.ok ? 1 : 0 }); }
  let cmdQ = Promise.resolve();
  function onCmd(o, line) {
    if (!HANDOFF) return;
    if (!o.id) { runCmd(o.cmd).then(() => setTimeout(async () => sendMain({ k: 'now', now: await nowHere() }, true), 900)); return; }   // an older version
    let p = DID.get(o.id);
    if (!p) {
      const did = arr(jp(lsGet(DID_K)));
      if (did.includes(o.id)) p = nowHere().then(n => ({ ok: 1, now: n }));   // done by the page before this one
      else { lsSet(DID_K, JSON.stringify(did.concat(o.id).slice(-12))); p = cmdQ.then(() => Promise.race([runCmd(o.cmd).catch(() => ({ ok: 0 })), new Promise(r => setTimeout(() => r({ ok: 0 }), 5000))])); cmdQ = p; }
      DID.set(o.id, p); if (DID.size > 60) DID.delete(DID.keys().next().value);
    }
    p.then(r => sendMain({ k: 'ok', id: o.id, ok: r.ok ? 1 : 0, now: r.now || null, act: actOut() }, true, !line && !lineHere()));
  }

  // digests: per kind, 16 buckets, each the sum of its items' hashes
  function digest() {
    const d = {};
    for (const [key, e] of IDX) { const c = key.slice(0, key.indexOf('\t')); if (!C[c]) continue; const b = fnv(key) & 15, a = d[c] || (d[c] = new Array(16).fill(0)); a[b] = (a[b] + fnv(key + '|' + e.h + (e.del ? 'x' : ''))) >>> 0; }
    return d;
  }
  // got: how far this device got in the other one's messages; 0 asks for everything that differs
  async function hiMsg(re) { const q = Q(), got = q.gap ? 0 : q.in; if (q.gap) setQ({ gap: 2 }); return { k: 'hi', re, d: digest(), now: await nowHere(), act: actOut(), n: me().kind, dv: DV, got }; }
  let hiAt = 0;
  async function sayHi(re) {
    if (!conn) return; await READY; if (!conn || !IDX || now() - hiAt < 1500) return; hiAt = now();
    await scan(); if (!conn || !IDX) return;
    setState({ hi: now() });
    const ok = await sendMain(await hiMsg(re));
    if (ok) setState({ pend: 0 });
  }
  let lastReply = 0;
  async function onHi(o) {
    const t0 = now(); await scan(); if (!conn || !IDX) return;
    if (o.now) onNow(o.now);
    if (o.now && o.now.playing && !LV) { banner(o.now); if (bc) bc.postMessage({ t: 'peernow', now: o.now }); }
    const mine = digest(), theirs = o.d || {}, want = [];
    for (const c of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
      if (!C[c]) continue;
      if (NEEDS[c] && !((o.dv || 0) >= NEEDS[c])) continue;   // an older copy of the app there has no place for it
      const a = mine[c] || new Array(16).fill(0), b = theirs[c] || new Array(16).fill(0);
      for (let i = 0; i < 16; i++) if (a[i] !== b[i]) want.push(c + '#' + i);
    }
    if (!o.re && now() - lastReply > 20e3) { lastReply = now(); setState({ hi: now() }); await sendMain(await hiMsg(1)); }
    const q = Q(), wm = o.dv >= 3 && q.mark && o.got >= q.mark.q ? q.mark.at : 0, whole = !wm || now() - q.full > 7 * DAY;
    setQ(Object.assign({ pdv: o.dv || 0, wm }, whole ? { full: now() } : {}, want.length ? {} : { mark: { q: q.out, at: t0 }, gap: 0 }));
    if (want.length) await sendBuckets(new Set(want), whole ? 0 : wm);
    else setState({ ok: now(), pend: 0 });
  }
  // since: the other device has everything of this one's up to then, so the big lists send only what is newer
  async function sendBuckets(want, since) {
    const t0 = now(), local = readAll(), items = [], pos = new Map(); let i0 = 0; for (const k of local.keys()) pos.set(k, i0++);
    for (const [key, e] of IDX) {
      const c = key.slice(0, key.indexOf('\t')); if (!want.has(c + '#' + (fnv(key) & 15))) continue;
      if (since && C[c] && C[c].cold && (e.p || e.at <= since)) continue;
      items.push([key, e]);
    }
    const at = k => pos.has(k) ? pos.get(k) : 1e9; items.sort((a, b) => at(a[0]) - at(b[0]));   // in this library's own order: a new playlist arrives as it is here
    // values: from this device's copy, or from the index's own store when the copy no longer has them
    const need = items.filter(([key, e]) => !e.del && !local.has(key)).map(([key]) => key);
    const kept = new Map(); if (need.length) { const vals = await Promise.all(need.map(k => idbGet('vals', k).catch(() => null))); need.forEach((k, i) => kept.set(k, vals[i])); }
    const wire = [];
    for (const [key, e] of items) {
      const i = key.indexOf('\t'), c = key.slice(0, i), k = key.slice(i + 1);
      if (e.del) { wire.push([c, k, e.h, e.at, 1]); continue; }
      const v = local.has(key) ? local.get(key).v : kept.get(key); if (v === undefined || v === null) continue;
      wire.push([c, k, e.h, e.at, 0, v]);
    }
    if (await sendItems(wire, 1)) setQ({ mark: { q: Q().out, at: t0 } });
  }
  // items go in messages of at most ~60 KB before compression; library kinds first, the big lists after
  async function sendItems(wire, end) {
    if (!wire.length) return true;
    wire.sort((a, b) => (C[a[0]].cold ? 1 : 0) - (C[b[0]].cold ? 1 : 0));
    let batch = [], size = 0, sent = 0, okAll = true;
    const flush = async last => { if (!batch.length) return; setState({ prog: { n: sent, of: wire.length, at: now() } }); const m = { k: 'put', it: batch }; if (last && end) m.end = 1; const ok = await sendMain(m); if (!ok) okAll = false; sent += batch.length; batch = []; size = 0; };
    for (const w of wire) { const s = JSON.stringify(w).length; if (size + s > 60000) await flush(); if (!okAll) break; batch.push(w); size += s; }
    if (okAll) await flush(1);
    setState({ prog: null });
    if (!okAll) setState({ pend: 1 });
    return okAll;
  }

  // read this device's copy into the index: new or changed things get the time they were seen
  let scanning = null;
  // a change to something seen before is later than what was seen, even when the other device's clock is ahead of this one's
  const after = e => Math.max(now(), e ? e.at + 1 : 0);
  function scan() { if (!scanning) scanning = doScan().finally(() => { scanning = null; }); return scanning; }
  async function doScan() {
    if (!IDX) return [];
    if (Q().owe) await settle().catch(() => { });
    const local = readAll(), up = [], held = new Set((await idbKeys('held').catch(() => [])) || []);
    for (const [key, it] of local) {
      const e = IDX.get(key);
      if (e && !e.del && e.h === it.h) continue;
      if (e && e.del && held.has(key)) continue;   // a removal waiting for a yes
      const ne = { h: it.h, at: after(e), o: it.o };
      IDX.set(key, ne); up.push([key, ne, it.v]);
    }
    capIdx();
    const kept = up.filter(([k, e]) => IDX.get(k) === e);   // older than the newest kept: never in step, so nothing to write down
    if (kept.length) { await idbPutMany('idx', kept.map(([k, e]) => [k, e])); await idbPutMany('vals', kept.map(([k, , v]) => [k, v])); }
    return kept;
  }
  const dropped = [];
  function capIdx() {
    const by = {};
    for (const [key, e] of IDX) { const c = key.slice(0, key.indexOf('\t')); if (C[c] && C[c].cap && !e.del) (by[c] = by[c] || []).push([key, e]); }
    for (const c in by) { const l = by[c]; if (l.length <= C[c].cap) continue; l.sort((a, b) => b[1].o - a[1].o || (a[0] < b[0] ? -1 : 1)); for (const [key] of l.slice(C[c].cap)) { IDX.delete(key); dropped.push(key); } }
    if (dropped.length) { const d = dropped.splice(0); idbDelMany('idx', d).catch(() => { }); idbDelMany('vals', d).catch(() => { }); }
  }
  function soonScan(ms) { clearTimeout(scanT); scanT = setTimeout(pushChanges, ms); }
  // what changed here by hand goes across now (if the other device was heard from lately); the big lists wait for the next meeting
  async function pushChanges() {
    if (!isLead || !conn) return;
    const up = await scan(); const hot = up.filter(([key]) => !C[key.slice(0, key.indexOf('\t'))].cold);
    if (!hot.length) return;
    if (now() - state().seen > 30 * 60e3) { setState({ pend: 1 }); return; }
    // with what each belongs to, in case that message was lost: a creator brings the genre, a song the playlist
    const m = new Map(hot.map(([key, e, v]) => [key, [e, v]])), local = readAll(), w = new Map();
    const put = key => { if (w.has(key)) return; const x = m.get(key), e = x ? x[0] : IDX.get(key); if (!e || e.del) return; const v = x ? x[1] : local.has(key) ? local.get(key).v : null; if (v == null) return; const i = key.indexOf('\t'); w.set(key, [key.slice(0, i), key.slice(i + 1), e.h, e.at, 0, v]); };
    for (const [key, , v] of hot) { const u = upOf(key); if (u) { put(u); if (key.startsWith('v.myc\t')) for (const s of arr(v.s)) put('v.mys\t' + u.slice(5) + '|' + s); } put(key); }
    await sendItems([...w.values()]);
  }
  async function leaderTomb(list) {
    if (!IDX) return;
    const wire = [], up = [], local = readAll();
    for (const { c, k } of list) {
      const key = c + '\t' + k, e = IDX.get(key); if (!e || e.del || local.has(key)) continue;   // back already: Undo
      const ne = { h: e.h, at: after(e), del: 1, o: e.o }; IDX.set(key, ne); up.push([key, ne]); wire.push([c, k, ne.h, ne.at, 1]);
    }
    if (!up.length) return;
    await idbPutMany('idx', up);
    if (now() - state().seen > 30 * 60e3) { setState({ pend: 1 }); return; }
    await sendItems(wire);
  }
  // things from the other device: the newer side wins; a removal only by its mark
  async function onPut(items) {
    await scan();
    const local = readAll(), apply = new Map(), upI = [], upV = [], trash = [], holdL = [], capI = {};
    const heads = new Set(), back = new Set(); for (const w of items) if (HEAD.includes(w[0]) || w[0] === 'v.hist') (w[4] ? heads : back).add(w[0] + '\t' + w[1]);
    for (const w of items) {
      const [c, k, h, at, del, v] = w; if (!C[c] || typeof k !== 'string') continue;
      const key = c + '\t' + k, e = IDX.get(key);
      if (e && e.h === h && !!e.del === !!del) continue;
      if (!del && C[c].cap && !e) {   // a capped list: only if it would be among the newest kept
        let ci = capI[c]; if (!ci) { ci = capI[c] = { n: 0, min: Infinity }; for (const [kk, ee] of IDX) if (!ee.del && kk.startsWith(c + '\t')) { ci.n++; if (ee.o < ci.min) ci.min = ee.o; } }
        if (ci.n >= C[c].cap && C[c].ord(v || {}) <= ci.min) continue;
      }
      const up = upOf(key), pe = up && IDX.get(up);
      const win = !e || at > e.at || (at === e.at && (h + (del ? 'x' : '')) > (e.h + (e.del ? 'x' : '')));
      if (!win) continue;
      const ne = { h, at, o: del ? (e ? e.o : 0) : (C[c].ord ? C[c].ord(v || {}) : 0), p: 1 }; if (del) ne.del = 1;
      IDX.set(key, ne); upI.push([key, ne]);
      if (del) { if (local.has(key)) { trash.push([key, { c, k, v: local.get(key).v, at: now() }]); holdL.push({ c, k, del: 1, key, sub: !!(pe && pe.del) || heads.has(up) }); } }
      else if (pe && pe.del && !back.has(up)) upV.push([key, v]);   // for a playlist or genre that was deleted here: noted, not brought back
      else { upV.push([key, v]); const ad = adOf(c); if (ad) { const L = apply.get(ad) || []; L.push({ c, k, v }); apply.set(ad, L); } }
    }
    // more than 30 removals at once wait for a yes in Settings › Accounts and devices › Phone and laptop
    // (a playlist with its songs, or a genre with its creators, counts as one)
    if (holdL.filter(x => !x.sub).length > 30) { await idbPutMany('held', holdL.map(x => [x.key, trash.find(t => t[0] === x.key)[1]])); setState({ held: (await idbKeys('held')).length }); toast(`Your ${other()} removed ${holdL.length} things. Open Settings › Accounts and devices › Phone and laptop to choose.`); }
    else {
      for (const x of holdL) { const ad = adOf(x.c); if (ad) { const L = apply.get(ad) || []; L.push({ c: x.c, k: x.k, del: 1 }); apply.set(ad, L); } }
      if (trash.length) { await idbPutMany('trash', trash); setState({ trash: await trashN() }); }
    }
    capIdx();
    await idbPutMany('idx', upI); await idbPutMany('vals', upV);
    for (const [ad, ch] of apply) {
      const name = Object.keys(AD).find(n => AD[n] === ad);
      if (!applyLocal(ad, ch)) setQ({ owe: Object.assign({}, Q().owe, { [name]: 1 }) });   // Music, or Video, was never opened here: handed over when it is
      if (bc) bc.postMessage({ t: 'apply', ad: name, ch });
    }
    setState({ ok: now() });
  }

  /* ================= what's playing here, and doing what the other device asks ================= */
  const vidHere = () => {
    if (window.GTMusic) return '';
    const q = new URLSearchParams(location.search).get('v'); if (q) return q;
    const h = new URLSearchParams(location.hash.slice(1)).get('v'); if (h) return h;
    return /\/watch\.html$/.test(location.pathname) ? (location.hash.slice(1).split(/[?&]/)[0] || '') : '';
  };
  const vEl = () => { const l = [...document.querySelectorAll('video')].filter(v => v.duration > 0 || v.src || v.currentSrc); return l.find(v => !v.paused) || l[0] || null; };
  // which page wrote it down: when that page is gone (left, or the app was closed), so is the sound; and presses go to it
  const PG = Math.random().toString(36).slice(2, 10), PGW = new Map();
  const pgAlive = pg => pg === PG ? Promise.resolve(true) : !pg || !bc ? Promise.resolve(false) : new Promise(r => { const l = PGW.get(pg) || []; l.push(r); PGW.set(pg, l); bc.postMessage({ t: 'pg?', pg }); setTimeout(() => r(false), 500); });
  const vTitle = () => { try { return typeof W === 'object' && W && typeof W.t === 'string' ? W.t : ''; } catch (e) { return ''; } };
  // a sound someone hears: not the muted previews, nor the picture that runs along with a song
  const real = m => !!m && !m.muted && !m.paused && !m.ended && !(m.dataset && m.dataset.nopip) && !!(m.currentSrc || m.src);
  const loading = () => { try { return !!(window.GT_MUSIC && GT_MUSIC.loading && GT_MUSIC.loading()); } catch (e) { return false; } };   // Music: a song on its way that will play
  const lastNow = () => { const l = jp(lsGet(NOW_K)); return NW && !(l && l.at > NW.at) ? NW : l; };
  const sounds = () => herePlays() || !!(LV && PN && PN.playing);
  // how loud this device is, 0 to 100: Music's and the video's own on the laptop, the phone's media volume on the phone
  const volNow = () => {
    try {
      if (window.GT_DESK && GT_DESK.vol) return GT_DESK.vol();
      if (kind() === 'laptop') return typeof setVol === 'function' && typeof st === 'object' && st && st.vol >= 0 ? Math.round((st.muted ? 0 : st.vol) * 100) : undefined;
      if (window.GTNative && GTNative.volume) return Math.round(GTNative.volume(-1) * 100);
    } catch (e) { /* not on this page */ }
    return undefined;
  };
  function volHere(v) {
    v = Math.max(0, Math.min(100, Math.round(v)));
    try {
      if (window.GT_DESK && GT_DESK.vol) { GT_DESK.vol(v); return true; }
      if (kind() === 'laptop') { if (typeof setVol !== 'function') return false; setVol(v / 100); return true; }
      if (window.GTNative && GTNative.volume) { GTNative.volume(v / 100); return true; }
    } catch (e) { /* not on this page */ }
    return false;
  }
  // what this page plays, or has paused
  function nowOf() {
    const M = window.GTMusic; let n = null;
    if (M) {
      const c = M.cur(); if (!c || (M.rc && M.rc())) return null;   // the sound is on the other device
      const m = M.media(), ld = loading(), p = window.GT_MUSIC && GT_MUSIC.pos ? GT_MUSIC.pos() : null;
      n = { kind: 'song', tr: slimTr(c), t: p ? p.t || 0 : m && m.src ? m.currentTime : 0, playing: !!(M.playing() || ld) };
      if (p) { n.dur = p.d || 0; n.rate = p.r || 1; } if (ld) n.ld = 1;
    } else {
      const id = vidHere(), v = vEl(); if (!id || !/^[\w-]{11}$/.test(id) || !v) return null;
      n = { kind: 'video', id, title: (vTitle() || document.title || '').replace(/\s*[-·|]\s*genretube.*$/i, '').slice(0, 140), t: v.currentTime || 0, playing: !v.paused, dur: isFinite(v.duration) ? v.duration || 0 : 0, rate: v.playbackRate || 1 };
    }
    const vol = volNow(); if (vol >= 0) n.vol = vol;
    n.at = now(); n.pg = PG;
    return n;
  }
  let noteN = 0;
  async function noteNow(onlyPlaying, quiet) {
    if (!cfg()) return;
    const n = nowOf(), my = ++noteN; if (!n || (onlyPlaying && !n.playing)) return;
    if (!n.playing) {   // something paused here never covers what another open page plays, or has paused since
      const x = lastNow();
      if (x && x.pg && x.pg !== PG && now() - x.at < 6 * 3600e3 && (await pgAlive(x.pg) || my !== noteN)) return;
    }
    NW = n; lsSet(NOW_K, JSON.stringify(n)); if (bc) bc.postMessage({ t: 'nowis', n });
    if (!quiet && HANDOFF) tellLeader({ t: 'nowch' });
  }
  let nowT = 0;
  const noteSoon = () => { clearTimeout(nowT); nowT = setTimeout(() => noteNow(), 90); };
  for (const e of ['play', 'playing', 'pause', 'seeked', 'ended', 'loadedmetadata', 'ratechange', 'volumechange']) document.addEventListener(e, () => { if (cfg()) noteSoon(); }, true);
  // sound started here, or came back from muted: this is the device that plays now
  const sounding = e => {
    const m = e.target; if (!HANDOFF || !real(m) || !cfg()) return;
    if (window.GTMusic && GTMusic.media() !== m) return;   // a tool's own sounds
    if (lsGet(PBY_K)) lsDel(PBY_K);
    noteNow(); if (window.GTMusic && AC.w !== 'me') edited(true);   // with what comes next
    claim();
  };
  document.addEventListener('playing', sounding, true); document.addEventListener('volumechange', sounding, true);
  document.addEventListener('pause', () => { if (AC.both) setTimeout(() => { if (AC.both && !herePlays()) setAct({ both: 0 }); }, 5000); }, true);
  setInterval(() => { noteNow(true, true); }, 15e3);
  addEventListener('pagehide', () => noteNow());
  async function nowHere() {
    const n0 = lastNow();
    if (!(n0 && n0.playing && n0.pg !== PG && await pgAlive(n0.pg))) await noteNow(false, true);   // another page here is the one playing
    let n = lastNow(); if (!n || now() - n.at > 6 * 3600e3) return null;
    n = Object.assign({}, n);
    if (n.playing) { if (await pgAlive(n.pg)) { if (!n.ld) n.t = (n.t || 0) + (now() - n.at) / 1000 * (n.rate || 1); } else { n.playing = false; delete n.ld; NW = Object.assign({}, n, { at: now() }); lsSet(NOW_K, JSON.stringify(NW)); } }
    return out(n);
  }
  function out(n) {
    if (!n) return null; n = Object.assign({}, n, { at: now() }); delete n.pg;
    const by = +lsGet(PBY_K) || 0; if (!n.playing && by) n.pby = Math.round((now() - by) / 1000);   // paused from the other device, so long ago
    return n;
  }
  function execHere(cmd) {
    const M = window.GTMusic, T = window.GT_MUSIC, c = cmd.c;
    const did = o => { const n = nowOf(); noteSoon(); return { ok: 1, now: n ? out(Object.assign(n, o || {})) : null }; };
    const pby = on => { if (on) lsSet(PBY_K, String(now())); else lsDel(PBY_K); };
    if (c === 'vol') return volHere(cmd.v) ? did() : null;
    if (c === 'load') {
      const s = cmd.s; if (!M || !M.take || !s || !s.cur) return null;
      const same = M.cur() && M.cur().id === s.cur.id; pby(0);
      if (cmd.live && cmd.go && LV && PN && PN.playing && PN.tr && PN.tr.id === s.cur.id) {   // it still plays there: here it starts at the second it is at by then
        if (!M.rc()) M.remote(mkRC('mirror')); D.mute++; try { M.take(s, posOf(PN)); } finally { D.mute--; } M.here();
      } else {
        const same1 = same && !M.rc() && M.media().src && !loading();
        if (M.rc()) M.remote(null);
        D.mute++; try { M.take(s, cmd.t || 0); } finally { D.mute--; }
        if (same1) { if (cmd.go) T.act('play'); } else M.load(cmd.t || 0, !!cmd.go);
      }
      if (M.more) M.more();
      edited(true); return did(cmd.go ? { playing: true } : null);
    }
    if (c === 'q') {
      const cur = M && M.cur(), s = cmd.s; if (!cur || !M.take || !s || !s.cur) return null;
      let q = arr(s.queue); if (s.cur.id !== cur.id) { const i = q.findIndex(x => x.id === cur.id); if (i < 0) { edited(true); return did(); } q = q.slice(i + 1); }   // the song moved on meanwhile
      D.mute++; try { M.take(Object.assign({}, s, { cur: null, queue: q }), null); } finally { D.mute--; }
      edited(true); return did();
    }
    if (c === 'playsong') { if (!M) return null; M.playOne(cmd.tr, 'From your ' + other()); const m = M.media(); if (cmd.t > 2 && m) m.addEventListener('playing', () => M.seek(cmd.t), { once: true }); return did(); }
    if (c === 'queue') { if (!M) return null; M.addQueue([cmd.tr]); return did(); }
    if (c === 'video') { if (M || vidHere() !== cmd.id || !vEl()) return null; execHere({ c: 'seek', t: cmd.t || 0 }); return execHere({ c: 'play' }); }
    if (M && M.cur()) {
      if (M.rc && M.rc()) {   // each took the other for the one that plays: it is this one
        if (c === 'play' || c === 'toggle') { M.here(); return did({ playing: true }); }
        if (c === 'pause') return { ok: 1, now: null };
      }
      const m = M.media(), on = M.playing() || loading();
      if (c === 'toggle' || c === 'play' || c === 'pause') {
        const go = c === 'toggle' ? !on : c === 'play'; pby(!go);
        if (go !== on) { if (T) T.act(go ? 'play' : 'pause'); else if (go) M.toggle(); else m.pause(); }
        return did({ playing: go });
      }
      if (c === 'next') { M.next(); return did(); }
      if (c === 'prev') { M.prev(!!cmd.hard); return did(); }
      if (c === 'seek') { const t = Math.max(0, +cmd.t || 0); M.seek(t); if (M.resync) M.resync(); return did({ t }); }
      return null;
    }
    const v = vEl(); if (!v || !vidHere()) return null;
    // the player's own buttons, on the phone and on the laptop: a bare <video> paused behind the player's back was started
    // again by it a moment later
    const run = on => { pby(!on); if (typeof window.setPlaying === 'function') window.setPlaying(on); else if (on) v.play().catch(() => { }); else v.pause(); return did({ playing: on }); };
    const to = t => { t = Math.max(0, Math.min((v.duration || 1e9) - 1, t)); if (typeof window.seek === 'function') window.seek(t); else v.currentTime = t; return did({ t }); };
    if (c === 'toggle') return run(v.paused);
    if (c === 'play' || c === 'pause') return run(c === 'play');
    if (c === 'seek') return to(+cmd.t || 0);
    if (c === 'next') return to(v.currentTime + 10);
    if (c === 'prev') return to(v.currentTime - 10);
    return null;
  }
  // Music on this device, brought up with a song (g: { s: its queue and song, t, go, live }) or just shown (g: { np: 1 })
  function openMusic(g) {
    if (window.GTMusic) { if (g.np) GTMusic.openNP(); else execHere(Object.assign({ c: 'load' }, g)); return; }
    if (g.np) try { const t = window.top; if (t.GTMusic) { if (t.gtMusicMode) t.gtMusicMode(); setTimeout(() => t.GTMusic.openNP(), 60); return; } } catch (e) { /* another site's frame */ }
    lsSet(GO_K, JSON.stringify(Object.assign({ at: now() }, g)));
    setTimeout(() => {
      if (kind() === 'laptop') { if (!g.np && window.GTApp && GTApp.keepMusic) GTApp.keepMusic(); else location.href = '/music.html'; return; }
      // the whole screen, whichever of Video's frames this is
      try { window.top.location.href = new URL('music.html', location.href).href; } catch (e) { location.href = 'music.html'; }
    }, 120);   // the answer goes first
  }
  function openVideo(id, t) {
    if (!/^[\w-]{11}$/.test(id || '')) return;
    t = Math.floor(t || 0);
    if (kind() === 'laptop') { const u = 'watch.html#v=' + id + (t ? '&t=' + t : ''); if (window.GT_DESK && GT_DESK.video) GT_DESK.video(u); else location.href = '/' + u; return; }
    const u = new URL('watch.html?v=' + id + (t ? '&t=' + t : ''), location.href).href;
    try { window.top.location.href = u; } catch (e) { location.href = u; }
  }
  // on the page of this device that plays (the laptop can have Music and a video open at once), else in Music, else on any that can
  const askPages = (cmd, to, ms) => { if (!bc) return Promise.resolve(null); const rid = rnd(); return new Promise(r => { CMDW.set(rid, r); bc.postMessage(Object.assign({ t: 'cmd', cmd, rid }, to)); setTimeout(() => { if (CMDW.delete(rid)) r(null); }, ms); }); };
  async function doHere(cmd) {
    const n = /^(toggle|play|pause|next|prev|seek|vol)$/.test(cmd.c) ? lastNow() : null, pg = n && n.pg && n.pg !== PG && await pgAlive(n.pg) ? n.pg : '';
    if (pg) return askPages(cmd, { pg }, 900);
    if (cmd.c === 'video') return execHere(cmd) || askPages(cmd, {}, 300);
    let r = window.GTMusic || (n && n.pg === PG) ? execHere(cmd) : null; if (r) return r;
    r = await askPages(cmd, { mus: 1 }, 400); if (r) return r;
    return execHere(cmd) || askPages(cmd, {}, 400);
  }
  async function runCmd(cmd) {
    if (!cmd || !cmd.c) return { ok: 0 };
    let r = await doHere(cmd);
    const soon = (o, t) => ({ ok: 1, now: Object.assign({ t: t || 0, playing: true, ld: 1, at: now() }, o) });
    if (!r && (cmd.c === 'load' || cmd.c === 'playsong')) { const s = cmd.s || { cur: cmd.tr, queue: [], from: 'From your ' + other() }; openMusic({ s, t: cmd.t || 0, go: cmd.c === 'playsong' || cmd.go ? 1 : 0, live: cmd.live }); r = soon({ kind: 'song', tr: slimTr(s.cur) }, cmd.t); }
    if (!r && cmd.c === 'video') { openVideo(cmd.id, cmd.t); r = soon({ kind: 'video', id: cmd.id, title: cmd.title || '' }, cmd.t); }
    if (!r && (cmd.c === 'play' || cmd.c === 'toggle')) {   // the page it was on is closed: opened again where it stopped
      const n = lastNow(), s = MS && MS.s;
      if (n && n.kind === 'video') { openVideo(n.id, n.t); r = soon({ kind: 'video', id: n.id, title: n.title }, n.t); }
      else if ((n && n.tr) || (s && s.cur)) { const x = s && s.cur && (!n || !n.tr || s.cur.id === n.tr.id) ? s : { cur: n.tr, queue: [] }, t = n ? n.t : MS.t; openMusic({ s: x, t, go: 1 }); r = soon({ kind: 'song', tr: slimTr(x.cur) }, t); }
    }
    nowSoon(250); setTimeout(() => nowSoon(), 1200);
    return r || { ok: 0 };
  }
  // a song handed over from the other device (or from a page here), waiting for Music to open
  function takeGo() {
    const g = jp(lsGet(GO_K)); if (!g || !window.GTMusic) return;
    lsDel(GO_K); if (now() - g.at > 120e3) return;
    if (g.np) { drive(); setTimeout(() => GTMusic.openNP(), 60); return; }
    if (g.tr) execHere({ c: 'playsong', tr: g.tr, t: g.t }); else if (g.s) execHere(Object.assign({ c: 'load' }, g));
  }

  /* ================= Music: one player, two devices =================
     While the other device is the one that plays, Music here shows its song, its queue and its words, and Music's own
     buttons work it (music.js, RC). On the laptop, with the phone playing, Play carries the song on here instead.
     When neither plays, Music here has the other device's song and queue, at the second it stopped: Play goes on from there. */
  const D = { mute: 0, pend: 0, ov: null, sig: '', took: 0, t: 0, st: 0, was: null };   // ov: what was just pressed, shown until the other device says so itself
  const far = () => D.ov || PN || {};
  const sigOf = s => s ? hx(fnv([s.cur && s.cur.id, arr(s.queue).map(x => x.id).join(), arr(s.radio).map(x => x.id).join(), s.shuf ? 1 : 0, +s.rep || 0, s.auto ? 1 : 0, s.rmode || '', s.from || ''].join('|'))) : '';
  function role() {
    const M = window.GTMusic, p = far(), c = cfg();
    if (!M || !M.remote || !c || !HANDOFF || !LV || M.hold || AC.w !== 'peer' || p.kind !== 'song' || !p.tr) return '';
    if (!M.rc() && (M.playing() || loading())) return '';   // the sound is here
    const r = kind() === 'laptop' && c.peer.kind === 'phone' ? 'mirror' : 'remote';
    // paused from here: Play here starts it there again, for a quarter of an hour. Paused there: Play here plays here
    return p.playing || (r === 'remote' && p.pby >= 0 && p.pby * 1000 + now() - (p.rx || 0) < 15 * 60e3) ? r : '';
  }
  const devIc = k => I(k === 'laptop' ? 'laptop' : 'phone');
  function mkRC(mode) {
    const oth = other(), k = (cfg() || { peer: {} }).peer.kind;
    return {
      mode, name: 'Your ' + oth, icon: devIc(k), now: () => posOf(PN),
      line: () => `<span class="rcl">${devIc(k)}<span>${mode === 'mirror' ? 'Playing on your ' + esc(oth) : 'Your ' + esc(oth)}</span></span>`,
      // another song picked here: it plays there. Its queue is read once Music has put it together
      load(at, go) {
        const c = GTMusic.cur(); D.ov = { kind: 'song', tr: slimTr(c), t: at || 0, playing: !!go, dur: c.d || 0, rate: 1, vol: far().vol, pby: 0, rx: now() }; D.pend++;
        setTimeout(() => { D.pend--; const s = GTMusic.session(); D.sig = sigOf(s); press({ c: 'load', s, t: at || 0, go: go ? 1 : 0 }); }, 0);
      },
      cmd(c, song) { D.sig = sigOf(GTMusic.session()); press(c, song ? { tr: slimTr(song), t: 0, playing: true, dur: song.d || 0 } : null); },
      m: {
        far: 1, src: 'far', currentSrc: '', ended: false, muted: false, readyState: 4, volume: 1, error: null, dataset: {}, style: {}, buffered: { length: 0 },
        get paused() { return mode === 'mirror' || !far().playing; },
        get currentTime() { return posOf(far()); },
        set currentTime(t) { t = Math.max(0, +t || 0); press({ c: 'seek', t }, { t }); },
        get duration() { const p = far(); return p.dur || (p.tr && p.tr.d) || NaN; },
        get playbackRate() { return far().rate || 1; }, set playbackRate(v) { /* the other device's own */ },
        play() { if (mode === 'mirror') GTMusic.here(); else press({ c: 'play' }, { playing: true }); return Promise.resolve(); },
        pause() { if (far().playing) press({ c: 'pause' }, { playing: false, pby: 0 }); },
        load() { }, addEventListener() { }, removeEventListener() { }, setAttribute() { }, removeAttribute() { }, getAttribute: () => ''
      }
    };
  }
  // a press, for the other device: shown here at once, and put right by its answer
  function press(cmd, o) {
    D.ov = Object.assign({}, far(), { t: posOf(far()), rx: now() }, o || {}); D.pend++; shown();
    return userSend({ what: 'cmd', cmd }).then(r => {
      D.pend = Math.max(0, D.pend - 1);
      if (r && r.ok && !LV && D.ov) PN = Object.assign({}, D.ov);   // the slow relay: what plays there now comes later
      if (!D.pend) D.ov = null;
      if (!r || !r.ok) { D.took = 0; toast(`Your ${other()} didn’t answer. Check that genretube is open there.`); }
      if (!D.pend) { drive(); shown(); }
      return r;
    });
  }
  let volT = 0, volV = null;
  function volTo(v) {   // while the slider moves: the newest value, eight times a second
    v = Math.max(0, Math.min(100, Math.round(v))); D.ov = Object.assign({}, far(), { t: posOf(far()), rx: now(), vol: v }); shown(); volV = v;
    if (volT) return; volT = setTimeout(() => { volT = 0; press({ c: 'vol', v: volV }, { vol: volV }); }, 120);
  }
  window.GT_FARVOL = volTo;   // the phone's volume keys, while they are the laptop's (MainActivity.remoteVol)
  let fv = -1;
  function farVol(v) { v = v >= 0 ? Math.round(v) : -1; if (v === fv) return; fv = v; try { if (window.GTNative && GTNative.remoteVol) GTNative.remoteVol(v); } catch (e) { /* an older app */ } }
  // everything on this page that shows the other device
  function shown() {
    const M = window.GTMusic; if (M && M.rc && M.rc()) { M.resync(); report(); }
    paint(); devsPaint(); farBar(); keysTo();
  }
  // the volume keys are the laptop's while this phone works it, and nothing plays here
  function keysTo() { const M = window.GTMusic; farVol(LV && !herePlays() && ((M && M.rc && M.rc() && M.rc().mode === 'remote') || (UI && UI.view === 'remote')) ? far().vol : -1); }
  const report = () => { try { const t = window.top; if (t.GT_REPORT) t.GT_REPORT(); } catch (e) { /* not ours */ } };   // the lock screen and the notification
  function drive() {
    clearTimeout(D.t); D.t = 0; const M = window.GTMusic; if (!M || !M.remote || !cfg()) { if (M && M.rc && M.rc()) { M.remote(null); M.resync(true); } return; }
    if (D.pend) return;
    const r = role(), was = M.rc();
    if (r) {
      const p = far(); if (!was || was.mode !== r) M.remote(mkRC(r));
      const cur = M.cur(), same = !!cur && cur.id === p.tr.id, fits = !!(SS && SS.s && SS.s.cur && SS.s.cur.id === p.tr.id);
      if (!was) D.took = 0;
      if (!same || (fits && SS.rx !== D.took && SS.sg !== sigOf(M.session()))) {
        D.mute++; try { M.take(fits ? SS.s : { cur: p.tr }, same ? null : posOf(p)); } finally { D.mute--; }
        D.sig = sigOf(M.session());
      }
      if (fits) D.took = SS.rx;
      if (!was || was.mode !== r) M.resync(true); shown();
      return;
    }
    if (was) { M.remote(null); M.resync(true); report(); farVol(-1); }
    adopt(M);
  }
  // nobody plays, and the other device was the last: its song and queue are here too, paused where it stopped
  function adopt(M) {
    if (AC.w !== 'peer' || M.hold || M.playing() || loading()) return;
    const p = PN && PN.kind === 'song' && PN.tr ? PN : null, c = p ? p.tr : SS && SS.s && SS.s.cur; if (!c || (p && p.playing) || (p && p.rx < AC.at - 1500)) return;
    const fits = !!(SS && SS.s && SS.s.cur && SS.s.cur.id === c.id), t = p ? posOf(p) : (SS && SS.t) || 0, k = [c.id, Math.round(t), fits ? SS.sg : ''].join('|');
    if (k === lsGet(ADP_K)) return; lsSet(ADP_K, k);
    D.mute++; try { M.take(fits ? SS.s : { cur: c }, t); } finally { D.mute--; }
    D.sig = sigOf(M.session()); M.resync(true); report();
  }
  // the queue, shuffle or repeat changed on this page: the other device hears of it
  function edited(force) {
    const M = window.GTMusic; if (!M || !M.session || !cfg() || !HANDOFF) return;
    const s = M.session(), sg = sigOf(s); if (!s.cur || (sg === D.sig && !force)) return; D.sig = sg;
    if (M.rc()) { press({ c: 'q', s }); return; }
    const m = M.media(); MS = { s, sg, t: (m && m.src && m.currentTime) || M.ST.t || 0, at: now() }; lsSet(MYS_K, JSON.stringify(MS)); tellLeader({ t: 'sesch', v: MS, force: force ? 1 : 0 });
  }
  // something about the other device changed: every page looks again
  let lookT = 0;
  function look() {
    if (lookT) return;
    lookT = setTimeout(() => {
      lookT = 0; drive(); paint(); devsPaint(); farBar(); keysTo();
      if (LV && PN && PN.playing && AC.w === 'peer') banner(PN);
    }, 30);
  }

  /* ================= user actions sent from any page (through the leader) ================= */
  async function leaderSendUser(m) {
    if (m.what === 'cmd') return sendCmd(m.cmd, m.rid);
    if (m.what === 'ask') { if (!lineHere()) await sendMain({ k: 'ask' }, true); return { ok: 1 }; }
    // the remote is open: ask over whatever is up now, and have the other device wait for a direct line
    if (m.what === 'link') {
      if (m.off) { linkEnd(); return { ok: 1 }; }
      await lineKnown(2500); if (lineHere()) return { ok: 1 };   // the live line does it
      const say = linkUp() || !LINK || now() - (LINK.asked || 0) > 120e3;   // seldom, when only the relay is there
      if (say) await sendMain({ k: 'ask', lk: 1 }, true);
      await link(false); if (LINK && say) LINK.asked = now();
      return { ok: 1 };
    }
    if (m.what === 'hi') { await lineKnown(2500); await sayHi(0); return { ok: 1 }; }
    // unpaired here: the other device hears it now, or when it is opened next
    if (m.what === 'bye') { if (!lineUp() || !conn) return { ok: 0 }; const near = lineHere(), l = await seal(conn.key, { k: near ? 'unpair' : 'last', bye: 1, from: me().id, v: 1 }, LPART); if (!lineUp()) return { ok: 0 }; for (const s of l) LN.ws.send((near ? '' : '=') + s); return { ok: 1 }; }
    return { ok: 0 };
  }
  // the page that holds the connection may be changing: asked again until it has it, and it does it once
  const SENT = new Map(), GOT = new Set();
  function userSend(m) {
    if (isLead) return leaderSendUser(m);
    return new Promise(res => {
      const rid = m.rid || rnd(), t0 = now(), x = { res, got: 0 }; SENT.set(rid, x);
      const go = () => {
        if (!SENT.has(rid)) return; if (isLead) { SENT.delete(rid); leaderSendUser(Object.assign({}, m, { rid })).then(res); return; }
        if (now() - t0 > 11e3 || !bc) { SENT.delete(rid); res(null); return; }
        if (!x.got || now() - x.got > 2500) bc.postMessage(Object.assign({}, m, { t: 'send', rid })); setTimeout(go, x.got ? 800 : 350);
      };
      go();
    });
  }
  const cmd = c => userSend({ what: 'cmd', cmd: c });
  // what the other device plays: known already on the live line, else asked for; the answer lands in state().peerNow
  function ask() { if (LV) return Promise.resolve(PN); const s0 = PN; userSend({ what: 'ask' }); return new Promise(r => { let n = 0; const iv = setInterval(() => { const p = PN; if (p && (!s0 || p.rx !== s0.rx)) { clearInterval(iv); r(p); } else if (++n > 24) { clearInterval(iv); r(null); } }, 250); }); }

  /* ================= start and stop ================= */
  let booted = false, banT = 0, leadReq = false;
  function boot() {
    if (!cfg()) return;
    if (!booted) { booted = true; hook(); setTimeout(() => settle().catch(() => { }), 2500); keepMusic(); }
    if (HANDOFF && !banT) banT = setTimeout(() => { if (!LV && PN && PN.playing && now() - (PN.rx || 0) < 45e3) banner(PN); }, 1200);
    if (isLead || stopLead || leadReq) return;
    // Music's page stays while the others come and go, so on the laptop the connection is best kept there
    lead(kind() === 'laptop' && !!window.GTMusic);
  }
  function lead(steal) {
    const go = () => becomeLeader().catch(() => { isLead = false; setState({ err: 'offline' }); });
    if (!(navigator.locks && navigator.locks.request)) { stopLead = () => { }; go(); return; }
    leadReq = true; let had = false, off = false;
    const hold = () => !cfg() ? (leadReq = false) : new Promise(res => { had = true; leadReq = false; stopLead = () => { off = true; res(); }; go(); });
    const over = () => {   // given up, or taken by Music's page: then this one waits in line again
      if (had && !off && cfg()) { dropLead(); lead(false); } else if (!had) leadReq = false;
    };
    (steal ? navigator.locks.request('gt-sync-lead', { steal: true }, hold) : navigator.locks.request('gt-sync-lead', hold)).then(over, over);
  }
  function dropLead() {
    linkEnd(); if (conn && conn.es) conn.es.close(); conn = null; lineEnd(); IDX = null; readyOk();
    for (const t of [scanT, hiSoonT, nowTm, beatT, keepT, awayT]) clearTimeout(t); awayT = 0; clearInterval(hiT); clearInterval(alT); clearInterval(pingT);
    stopLead = null; isLead = false;
    for (const x of [...CMDS.values()]) { CMDS.delete(x.id); clearTimeout(x.t); userSend({ what: 'cmd', cmd: x.cmd, rid: x.id }).then(x.res); }   // the page that has it now asks
  }
  function stopAll(fromBc) {
    unhook(); booted = false; const f = stopLead;
    for (const x of [...CMDS.values()]) cmdDone(x, null);
    if (f) f(); dropLead();
    if (!fromBc && bc) bc.postMessage({ t: 'stop' });
    forget(); look();
  }
  // what was known about the other device
  function forget() {
    const on = !!cfg(), s = (on && jp(lsGet(ST_K))) || {}; AC = Object.assign({ n: 0, w: '', at: 0 }, (on && jp(lsGet(ACT_K))) || {}); SS = on ? jp(lsGet(SES_K)) : null; PN = s.peerNow || null; LV = s.live || 0;
    D.ov = null; D.pend = 0; D.took = 0; sesSent = ''; keptK = '';
  }
  const wipe = () => { for (const k of [Q_K, ACT_K, SES_K, ADP_K, DID_K, PBY_K]) lsDel(k); };
  async function unpair(fromPeer) {
    // tell the other device straight from here (whichever page holds the connection), then stop either way
    const c0 = cfg();
    if (!fromPeer && c0) {
      const told = await Promise.race([userSend({ what: 'bye' }), new Promise(r => setTimeout(() => r(null), 2000))]);
      if (!told || !told.ok) try { const k = await mainKeys(c0.S); const parts = await seal(k.key, { k: 'unpair', from: me().id, v: 1 }); await Promise.race([postAll(k.topic, parts, true), new Promise(r => setTimeout(r, 5000))]); } catch (e) { /* it stops here anyway */ }
    }
    lsDel(CFG_K); lsDel(ST_K); wipe();
    stopAll();
    // the index goes; copies before pairing and things removed by the other device stay, so nothing can be lost
    try { await idbClear('idx'); await idbClear('vals'); await idbClear('held'); } catch (e) { /* none */ }
    tellUI();
  }
  // the laptop's Music is made ready out of sight, so what the phone asks for starts at once
  function keepMusic() { if (HANDOFF && window.GTApp && GTApp.keepMusic && !window.GTMusic) setTimeout(() => { if (cfg()) GTApp.keepMusic(); }, 4000); }
  addEventListener('storage', e => {
    if (e.key === CFG_K) { if (cfg()) boot(); else stopAll(true); }
    else if (e.key === GO_K && e.newValue) takeGo();
    else if (e.key === ST_K || e.key === ACT_K || e.key === SES_K) {
      if (isLead) return; const v = jp(e.newValue); if (!v) return;
      if (e.key === ST_K) { if (bc) return; PN = v.peerNow || null; LV = v.live || 0; } else if (e.key === ACT_K) { if (v.n >= AC.n) AC = v; } else if (!SS || v.rx >= SS.rx) SS = v;
      look();
    }
  });

  /* ================= pairing =================
     One device shows a code, the other one is given it. Both wait on the live line and on the slow relay, so whichever
     gets there first pairs them: usually within a second. */
  const CODEA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let PAIR = null;   // { code, host, es, ws, key, topic, room, until, done, st }
  const wsOpen = p => !!(p.ws && p.ws.readyState === 1);
  async function pairSend(p, obj, line) {
    const o = Object.assign({ from: me().id }, obj);
    if (line) { if (wsOpen(p)) for (const s of await seal(p.key, o, LPART)) p.ws.send(s); return; }
    await postAll(p.topic, await seal(p.key, o), true);
  }
  function pairLine(p, got, near) {
    const base = lineBase(); if (!base || typeof WebSocket !== 'function') return;
    const go = () => {
      if (PAIR !== p) return;
      let ws; try { ws = p.ws = new WebSocket(base + '/r/' + p.room + '?d=' + hx(fnv(me().id + '|pair'))); } catch (e) { return; }
      ws.onmessage = e => { const m = e.data; if (PAIR !== p || typeof m !== 'string') return; if (m === '!1') near(); else if (m[0] !== '!' && m[0] !== '=' && m !== 'pong') got(m, 1); };
      ws.onerror = () => { };
      ws.onclose = () => { if (PAIR === p && p.ws === ws && now() < p.until) setTimeout(go, 1500); };
    };
    go();
  }
  async function startPair(host, code) {
    stopPair();
    if (host) { const r = crypto.getRandomValues(new Uint8Array(8)); code = [...r].map(x => CODEA[x % 32]).join(''); }
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!/^[A-Z0-9]{8}$/.test(code)) return { err: 'code' };
    const p = PAIR = { code, host, until: now() + 10 * 60e3, st: host ? 'wait' : 'join' }; paintSoon();
    const k = await pairKeys(code); if (PAIR !== p) return { code }; p.key = k.key; p.topic = k.topic; p.room = k.room;
    const got = async (msg, line) => {
      if (PAIR !== p) return;
      const o = await unseal(p.key, msg); if (!o || o.from === me().id || PAIR !== p) return;
      if (host && o.k === 'pair') {
        if (!p.S) p.S = b64(crypto.getRandomValues(new Uint8Array(32)));
        if (p.peer && p.peer.id !== o.from) return;   // the first one that knew the code
        p.peer = { id: o.from, kind: o.kind === 'laptop' ? 'laptop' : 'phone' };
        try { await pairSend(p, { k: 'paired', S: p.S, kind: me().kind }, line); } catch (e) { return; }
        if (!p.done) await finishPair(p);
      } else if (!host && o.k === 'paired' && o.S && !p.done) {
        p.S = o.S; p.peer = { id: o.from, kind: o.kind === 'laptop' ? 'laptop' : 'phone' };
        await finishPair(p);
      }
    };
    const hello = line => pairSend(p, { k: 'pair', kind: me().kind }, line).catch(() => { /* again */ });
    pairLine(p, got, () => { if (!host && !p.done) hello(1); });
    p.es = listen(p.topic, msg => got(msg, 0));
    if (!host) {
      await new Promise(r => { p.es.addEventListener('open', r, { once: true }); setTimeout(r, 4000); });
      if (wsOpen(p)) await new Promise(r => setTimeout(r, 1200));   // the live line first; an older version is only on the relay
      for (let i = 0; i < 4 && PAIR === p && !p.done; i++) { await hello(0); for (let j = 0; j < 20 && PAIR === p && !p.done; j++) await new Promise(r => setTimeout(r, 250)); }
      if (PAIR === p && !p.done) { p.st = 'none'; stopPairEs(p); paintSoon(); }
    }
    setTimeout(() => { if (PAIR === p && !p.done) { p.st = 'expired'; stopPairEs(p); paintSoon(); } }, 10 * 60e3);
    paintSoon();
    return { code };
  }
  function stopPairEs(p) { if (!p) return; p.until = 0; if (p.es) { p.es.close(); p.es = null; } if (p.ws) { const w = p.ws; p.ws = null; try { w.close(); } catch (e) { /* gone */ } } }
  function stopPair() { if (PAIR) stopPairEs(PAIR); PAIR = null; }
  async function finishPair(p) {
    p.done = true; p.st = 'saving'; paintSoon();
    const old = cfg(); if (old) { await unpair(); }   // a new pairing replaces the old one (asked first in the UI)
    const bk = await backup();   // before anything merges
    lsSet(CFG_K, JSON.stringify({ S: p.S, peer: p.peer, at: now(), bk }));
    wipe(); lsDel(ST_K); forget();
    setState({ hi: 0, seen: now(), ok: 0, pend: 1, err: '', prog: null, held: 0, peerNow: null, live: 0 });
    try { await idbClear('idx'); await idbClear('vals'); } catch (e) { /* new */ }
    p.st = 'paired';
    // the host keeps listening a minute, in case its answer was lost and the other device asks again
    setTimeout(() => { if (PAIR === p) stopPair(); paintSoon(); }, p.host ? 60e3 : 0);
    if (UI) UI.view = 'done';
    if (bc) bc.postMessage({ t: 'start' });
    boot();
    paintSoon();
  }

  /* ================= what the other device removed, and copies ================= */
  const things = l => { const s = new Set(l.map(([k]) => k)); return l.filter(([k]) => !s.has(upOf(k))).length; };
  const trashN = async () => things(await trashList());
  async function trashList() { const ks = await idbKeys('trash').catch(() => []), vs = await idbAll('trash').catch(() => []); return ks.map((k, i) => [k, vs[i]]).filter(([, v]) => v && now() - v.at < 30 * DAY); }
  async function putBack(list) {
    // put back as new things here (so they go back to the other device too)
    const by = new Map();
    for (const [, t] of list) { const ad = adOf(t.c); if (!ad) continue; const L = by.get(ad) || []; L.push({ c: t.c, k: t.k, v: t.v }); by.set(ad, L); }
    for (const [ad, ch] of by) applyLocal(ad, ch);
    await idbDelMany('trash', list.map(([k]) => k));
    if (isLead) { for (const [k] of list) { const e = IDX && IDX.get(k); if (e) IDX.delete(k); } await idbDelMany('idx', list.map(([k]) => k)); soonScan(500); }
    else tellLeader({ t: 'dirty', g: 1 });
    setState({ trash: await trashN() });
  }
  async function heldDecide(remove) {
    const ks = await idbKeys('held').catch(() => []), vs = await idbAll('held').catch(() => []);
    const list = ks.map((k, i) => [k, vs[i]]);
    if (remove) {
      await idbPutMany('trash', list.map(([k, v]) => [k, Object.assign({}, v, { at: now() })]));
      const by = new Map(); for (const [, t] of list) { const ad = adOf(t.c); if (!ad) continue; const L = by.get(ad) || []; L.push({ c: t.c, k: t.k, del: 1 }); by.set(ad, L); }
      await idbClear('held');
      for (const [ad, ch] of by) applyLocal(ad, ch);
    } else {
      // keep them: they count as new here, so they go back to the other device as well
      await idbClear('held');
      if (IDX) { for (const [k] of list) IDX.delete(k); await idbDelMany('idx', list.map(([k]) => k)); }
      if (isLead) soonScan(500); else tellLeader({ t: 'dirty', g: 1 });
    }
    setState({ held: 0, trash: await trashN() });
  }
  // everything the index holds that this device's copy lacks, put back here
  async function fillIn(only) {
    const ks = await idbKeys('idx'), es = await idbAll('idx'), local = readAll(), need = [];
    ks.forEach((k, i) => { if (only && adOf(k.slice(0, k.indexOf('\t'))) !== only) return; if (es[i] && !es[i].del && !local.has(k)) need.push(k); });
    const vals = await Promise.all(need.map(k => idbGet('vals', k).catch(() => null)));
    const by = new Map(); need.forEach((key, i) => { if (vals[i] == null) return; const j = key.indexOf('\t'), c = key.slice(0, j), k = key.slice(j + 1), ad = adOf(c); if (!ad) return; const L = by.get(ad) || []; L.push({ c, k, v: vals[i] }); by.set(ad, L); });
    let n = 0; for (const [ad, ch] of by) { if (applyLocal(ad, ch)) n += ch.length; }
    return n;
  }

  // what arrived before Music (or Video) had ever been opened on this device goes in as soon as it has a library
  async function settle() {
    const owe = cfg() && Q().owe; if (!owe) return;
    for (const name of Object.keys(owe)) {
      const ad = AD[name]; let has = false; try { has = !!(ad && ((ad.live && ad.live()) || ad.parse(lsGet) != null)); } catch (e) { has = false; }
      if (!has) continue; await fillIn(ad); const o = Object.assign({}, Q().owe); delete o[name]; setQ({ owe: Object.keys(o).length ? o : null });
    }
  }

  /* ================= the screen: Settings › Accounts and devices › Phone and laptop ================= */
  const ICO = {
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.6"/><path d="M11 18.5h2"/>',
    laptop: '<rect x="4" y="5" width="16" height="11" rx="1.8"/><path d="M2 19h20"/>',
    both: '<path d="M18 7.2V6.4A1.9 1.9 0 0 0 16.1 4.5H4.9A1.9 1.9 0 0 0 3 6.4v8.1M1.8 18h9.7"/><rect x="14.2" y="9.8" width="7" height="10.4" rx="1.7"/>',
    chevR: '<path d="m9.5 6 6 6-6 6"/>', chevL: '<path d="m14.5 6-6 6 6 6"/>', chevD: '<path d="M5.5 9.5 12 16l6.5-6.5"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
    play: '<path d="M7 4.9v14.2c0 .8.9 1.3 1.6.9l11-7.1a1 1 0 0 0 0-1.8l-11-7.1C7.9 3.6 7 4.1 7 4.9z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M6.5 4.5h3.6a.9.9 0 0 1 .9.9v13.2a.9.9 0 0 1-.9.9H6.5a.9.9 0 0 1-.9-.9V5.4a.9.9 0 0 1 .9-.9zM13.9 4.5h3.6a.9.9 0 0 1 .9.9v13.2a.9.9 0 0 1-.9.9h-3.6a.9.9 0 0 1-.9-.9V5.4a.9.9 0 0 1 .9-.9z" fill="currentColor" stroke="none"/>',
    next: '<path d="M2.8 6.4v11.2c0 .7.8 1.1 1.4.7l7.6-5.6v4.9c0 .7.8 1.1 1.4.7l8-5.6a.9.9 0 0 0 0-1.4l-8-5.6c-.6-.4-1.4 0-1.4.7v4.9L4.2 5.7c-.6-.4-1.4 0-1.4.7z" fill="currentColor" stroke="none"/>',
    prev: '<path d="M21.2 6.4v11.2c0 .7-.8 1.1-1.4.7l-7.6-5.6v4.9c0 .7-.8 1.1-1.4.7l-8-5.6a.9.9 0 0 1 0-1.4l8-5.6c.6-.4 1.4 0 1.4.7v4.9l7.6-5.6c.6-.4 1.4 0 1.4.7z" fill="currentColor" stroke="none"/>',
    back10: '<path d="M5 12.6a7 7 0 1 0 2.2-5.1M5.4 3.6v4h4"/><text x="12.3" y="15.2" text-anchor="middle">10</text>', fwd10: '<path d="M19 12.6a7 7 0 1 1-2.2-5.1M18.6 3.6v4h-4"/><text x="11.7" y="15.2" text-anchor="middle">10</text>',
    vol0: '<path d="M4 9.5h3l4-3.5v12l-4-3.5H4z"/>', vol: '<path d="M4 9.5h3l4-3.5v12l-4-3.5H4zM15 9a4 4 0 0 1 0 6M17.6 6.5a7.5 7.5 0 0 1 0 11"/>',
    send: '<path d="M5 12h12M13 7l5 5-5 5"/>', check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'
  };
  const I = (n, cls) => `<svg class="${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[n]}</svg>`;
  const ago = t => { if (!t) return 'not yet'; const s = Math.max(0, (now() - t) / 1000); return s < 60 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : s < 86400 ? Math.round(s / 3600) + ' h ago' : Math.round(s / 86400) + ' days ago'; };
  const clock = s => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600); return (h ? h + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') : Math.floor(s / 60)) + ':' + String(s % 60).padStart(2, '0'); };
  function statusLine() {
    const c = cfg(); if (!c) return 'Pair once. The same library and what’s playing, on both';
    const s = state();
    if (s.prog) return `Sending ${s.prog.n} of ${s.prog.of}`;
    if (LV) return `Connected to your ${other(c)}`;
    if (s.err === 'busy') return 'The relay is busy. Trying again soon';
    if (s.err === 'budget') return 'Paused for today. It picks up tomorrow';
    return `Paired with your ${other(c)} · in step ${ago(s.ok)}`;
  }
  const shortStatus = c => statusLine().replace(/^Paired with your [a-z ]+ · /, '').replace(/^Connected to .*/, 'Connected');
  function row(host) {
    const t = 'Phone and laptop', s = esc(statusLine()), ic = I(kind() === 'laptop' ? 'phone' : 'laptop');
    if (host === 'music') return `<div class="opt" data-gtsync="open" style="cursor:pointer"><div class="tx"><b>${t}</b><span>${s}</span></div>${I('chevR', 'i')}</div>`;
    if (host === 'desk') return `<button class="sr" data-gtsync="open"><span class="t"><b>${cfg() ? 'Your ' + esc(other()) : 'Pair with your phone'}</b><small>${cfg() ? esc(shortStatus()) : 'Show a code here, enter it on the phone'}</small></span>${I('chevR', 'go')}</button>`;
    return `<button class="lr" data-gtsync="open"><span class="lr-i">${ic}</span><span class="lr-t">${t}<small>${s}</small></span><span class="lr-v">${I('chevR')}</span></button>`;
  }
  let UI = null;   // { el, view, q, res }
  const ROOT = document.documentElement;   // beside <body>: Home and others redraw everything inside it
  const CSSURL = (document.currentScript && document.currentScript.src || 'gt-sync.js').replace(/gt-sync\.js.*$/, 'gt-sync.css');
  function css() { if (!document.getElementById('gtsync-css')) { const l = document.createElement('link'); l.id = 'gtsync-css'; l.rel = 'stylesheet'; l.href = CSSURL; document.head.appendChild(l); } }
  function open(view) {
    css();
    if (window.GTMusic && GTMusic.closeSheet) try { GTMusic.closeSheet(); } catch (e) { /* none */ }
    const note = document.querySelector('.gts-ban'); if (note) note.remove();
    if (!UI) { const el = document.createElement('div'); el.className = 'gts-ov'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Phone and laptop'); ROOT.appendChild(el); UI = { el, view: view || 'home', first: view || 'home' }; document.documentElement.classList.add('gts-lock'); try { history.pushState({ gts: 1 }, ''); } catch (e) { /* file */ } }
    UI.view = view || UI.view || 'home';
    // not paired yet: the laptop shows its code at once, the phone waits for it
    if (!cfg() && !PAIR) { if (kind() === 'laptop') startPair(true); else PAIR = { st: 'code', code: '' }; }
    paint();
    if (UI.view === 'remote') remoteOn(); else if (HANDOFF && cfg() && UI.view === 'home') ask().then(paintSoon);
  }
  function close(fromPop) {
    if (!UI) return; if (UI.view === 'remote') remoteOff(); UI.el.remove(); UI = null; document.documentElement.classList.remove('gts-lock');
    if (PAIR && !PAIR.done) stopPair();
    if (!fromPop) try { if (history.state && history.state.gts) history.back(); } catch (e) { /* none */ }
    shown();
  }
  addEventListener('popstate', () => { if (UI) close(true); });
  // a question inside the screen (the app's WebView has no confirm box of its own)
  function confirmUI(title, text, ok, danger) {
    if (!UI) return Promise.resolve(window.confirm(title + '\n\n' + text));
    return new Promise(res => {
      const m = document.createElement('div'); m.className = 'gts-ask';
      m.innerHTML = `<div class="gts-askb" role="alertdialog" aria-label="${esc(title)}"><b>${esc(title)}</b><p>${esc(text)}</p><div class="gts-acts r"><button class="gts-btn g sm" data-ans="0">Cancel</button><button class="gts-btn sm${danger ? ' danger' : ''}" data-ans="1">${esc(ok)}</button></div></div>`;
      m.addEventListener('click', e => { const b = e.target.closest('[data-ans]'); if (!b && e.target !== m) return; e.stopPropagation(); m.remove(); res(!!(b && b.dataset.ans === '1')); }, true);
      UI.el.appendChild(m);
    });
  }
  let paintT = 0;
  function paintSoon() { clearTimeout(paintT); paintT = setTimeout(paint, 60); }
  const FOOT = 'No account. Your two devices talk through our own small relay, or through ntfy.sh, a free open-source one, when ours can’t be reached. Everything is locked with a key only the two of them have, so neither relay can read any of it. A copy of what is here is saved before the first change comes in.';
  function paint() {
    if (!UI) return;
    const c = cfg(), s = state(), v = UI.view, el = UI.el, oth = c ? other(c) : (kind() === 'laptop' ? 'phone' : 'laptop'), mine = me().kind;
    const rem = !!c && v === 'remote';
    const top = rem ? `<div class="gts-top r"><button class="gts-ib" data-gts="${UI.first === 'remote' ? 'close' : 'home'}" aria-label="Back">${I(UI.first === 'remote' ? 'chevD' : 'chevL')}</button><span class="gts-on">${devIc(c.peer.kind)}Your ${esc(oth)}</span></div>`
      : `<div class="gts-top"><button class="gts-ib" data-gts="close" aria-label="Back">${I('chevL')}</button><b>Phone and laptop</b></div>`;
    let body = '', bg = '';
    if (c && v === 'done') {
      body = `<div class="gts-hero done"><div class="gts-devs ok">${I('phone')}<i></i><span>${I('check')}</span><i></i>${I('laptop')}</div>
        <h1>Paired</h1></div>
        <div class="gts-facts"><div><b>Press play on either one</b><span>The other pauses, and it goes on at the same second.</span></div>
        <div><b>${mine === 'phone' ? 'This phone works your laptop' : 'Your phone works this laptop'}</b><span>Play, skip, the queue and the volume, from the player you know.</span></div>
        <div><b>One library</b><span>Playlists, follows and history stay the same on both.</span></div></div>
        <div class="gts-acts"><button class="gts-btn" data-gts="close">Done</button></div>`;
    } else if (!c && PAIR && PAIR.st === 'saving') {
      body = `<div class="gts-hero"><div class="gts-devs ok go">${I('phone')}<i></i>${I('laptop')}</div><h1>Found your ${esc(oth)}</h1><p>Saving a copy of everything here first.</p></div><div class="gts-wait l"><i class="gts-spin"></i>Saving</div>`;
    } else if (!c && PAIR && PAIR.host) {
      const st = PAIR.st, cd = PAIR.code;
      body = `<div class="gts-hero"><div class="gts-devs">${I('phone')}<i></i>${I('laptop')}</div><h1>Pair with your ${esc(oth)}</h1>
        <p>${st === 'expired' ? 'That code ran out. Make a new one.' : `On your ${oth}, open Settings › Accounts and devices › Phone and laptop, and type this code.`}</p></div>
        ${st === 'expired' ? '<div class="gts-acts"><button class="gts-btn" data-gts="host">Make a new code</button></div>' : `<div class="gts-code" aria-label="Code ${cd.split('').join(' ')}"><span>${cd.slice(0, 4)}</span><span>${cd.slice(4)}</span></div>
        <div class="gts-wait"><i class="gts-spin"></i>Waiting for your ${esc(oth)}</div><p class="gts-foot c">The code works for 10 minutes.</p>`}
        <button class="gts-alt" data-gts="enter">Enter a code instead</button><p class="gts-foot">${FOOT}</p>`;
    } else if (!c && PAIR) {
      const st = PAIR.st, on = st === 'join' && PAIR.code;
      body = `<div class="gts-hero"><div class="gts-devs${on ? ' go' : ''}">${I('phone')}<i></i>${I('laptop')}</div><h1>Pair with your ${esc(oth)}</h1><p>${st === 'none' ? `Your ${oth} didn’t answer. Check the code, and keep the code open on its screen.` : on ? `Looking for your ${oth}` : `On your ${oth}, open Settings › Accounts and devices › Phone and laptop. Type the code it shows.`}</p></div>
        <form class="gts-in" data-gts="joinf"><input id="gts-code" maxlength="9" placeholder="ABCD 2345" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(PAIR.code ? PAIR.code.slice(0, 4) + ' ' + PAIR.code.slice(4) : '')}"${on ? ' disabled' : ''}><button class="gts-btn" type="submit"${on ? ' disabled' : ''}>${on ? '<i class="gts-spin"></i>' : 'Pair'}</button></form>
        ${on ? '<div class="gts-acts"><button class="gts-btn g" data-gts="enter">Cancel</button></div>' : `<button class="gts-alt" data-gts="host">Show a code here instead</button><p class="gts-foot">${FOOT}</p>`}`;
    } else if (!c) {
      body = `<div class="gts-hero"><div class="gts-devs">${I('phone')}<i></i>${I('laptop')}</div><h1>One app on your phone and laptop</h1>
        <p>Pair once. Your library, playlists, follows, history and choices stay the same on both, and what’s playing moves from one to the other at the same second.</p></div>
        <div class="gts-acts"><button class="gts-btn" data-gts="host">Show a pairing code</button><button class="gts-btn g" data-gts="enter">Enter a code</button></div><p class="gts-foot">${FOOT}</p>`;
    } else if (rem) {
      body = remoteHTML(c, s); const p = far(); bg = p.kind ? picOf(p) : '';
    } else {
      const pn = far(), fresh = pn.kind && (LV || now() - (pn.rx || 0) < 15 * 60e3);
      body = `<div class="gts-dev"><span class="gts-di">${devIc(c.peer.kind)}</span><div class="tx"><b>Your ${esc(oth)}</b><span>${esc(shortStatus())}</span></div><span class="gts-dot${LV || now() - s.seen < 60e3 ? ' on' : ''}"></span></div>
        ${s.held ? `<div class="gts-warn"><b>Your ${esc(oth)} removed ${s.held} things</b><p>More than usual at once, so nothing was removed here yet.</p><div class="gts-acts r"><button class="gts-btn g sm" data-gts="keep">Keep them</button><button class="gts-btn sm" data-gts="remove">Remove them here too</button></div></div>` : ''}
        ${HANDOFF ? nowCard(pn, fresh, oth) : ''}
        <div class="gts-list">${HANDOFF ? `
          <button class="gts-row" data-gts="remote"><div class="tx"><b>Control your ${esc(oth)}</b><span>Play, pause, skip, volume and its queue</span></div>${I('chevR')}</button>
          <button class="gts-row" data-gts="sendhere"><div class="tx"><b>Send what’s playing here</b><span>It carries on there at the same second</span></div>${I('send')}</button>` : ''}
          <button class="gts-row" data-gts="hi"><div class="tx"><b>Check now</b><span>Compares both and sends only what differs</span></div>${I('check')}</button>
        </div>
        <h2 class="gts-h">Safety</h2>
        <div class="gts-list">
          ${c.bk ? `<button class="gts-row" data-gts="restore"><div class="tx"><b>Copy from before pairing</b><span>${new Date(c.bk.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}${c.bk.file ? ' · also in Downloads' : ''}. Restore it on this device</span></div>${I('chevR')}</button>` : ''}
          <button class="gts-row" data-gts="trash"${s.trash ? '' : ' disabled'}><div class="tx"><b>Removed by your ${esc(oth)}</b><span>${s.trash ? `${s.trash} in the last 30 days. Put them back` : 'Nothing in the last 30 days'}</span></div>${s.trash ? I('chevR') : ''}</button>
          <button class="gts-row" data-gts="fill"><div class="tx"><b>Fill in from your ${esc(oth)}</b><span>Puts back anything this device is missing</span></div>${I('chevR')}</button>
        </div>
        <button class="gts-btn g wide danger" data-gts="unpair">Unpair</button>
        <p class="gts-foot">Changes travel through our own small relay, or ntfy.sh when it can’t be reached, locked end to end with a key only your two devices have. Removing something by hand removes it on both; nothing is removed because it is missing on one side.</p>`;
    }
    let box = el.querySelector('.gts-in0'); if (!box) { box = document.createElement('div'); box.className = 'gts-in0'; el.prepend(box); }
    el.classList.toggle('rm', rem);
    let bd = el.querySelector('.gts-bg'); if (bg && !bd) { bd = document.createElement('div'); bd.className = 'gts-bg'; el.prepend(bd); }
    if (bd) { if (!bg) bd.remove(); else if (bd.dataset.u !== bg) { bd.dataset.u = bg; bd.style.backgroundImage = `url("${bg.replace(/["\\\n]/g, '')}")`; } }
    const html = `${top}<div class="gts-body">${body}</div>`;
    if (UI.html !== html) {
      UI.html = html;
      const was = box.querySelector('input:not([type=range])'), on = was && document.activeElement === was, sel = on ? [was.selectionStart, was.selectionEnd] : null;
      box.innerHTML = html;
      const is = was && document.getElementById(was.id);
      if (is && !is.disabled && !was.disabled) { is.value = was.value; if (on) { is.focus({ preventScroll: true }); try { is.setSelectionRange(sel[0], sel[1]); } catch (e) { /* none */ } } }
      const inp = box.querySelector('#gts-code'); if (inp && !inp.disabled && document.activeElement !== inp) setTimeout(() => inp.focus(), 50);
    }
    if (HANDOFF && c && PN && PN.playing) banSeen(PN);
    tick();
  }
  const picOf = p => p.kind === 'song' ? (p.tr && (p.tr.th || `https://i.ytimg.com/vi/${p.tr.id}/hqdefault.jpg`)) || '' : `https://i.ytimg.com/vi/${p.id}/hqdefault.jpg`;
  const nameOf = p => (p.kind === 'song' ? p.tr && p.tr.t : p.title) || '';
  const byOf = p => p.kind === 'song' ? ((p.tr && p.tr.a) || []).map(a => a.n).filter(Boolean).join(', ') : 'Video';
  const durOf = p => p.dur || (p.kind === 'song' && p.tr && p.tr.d) || 0;
  // what moves on the remote: the clock, the bar, play or pause, the volume
  let drag = null;
  function tick() {
    const p = far(), box = UI && UI.view === 'remote' && UI.el.querySelector('.gts-rm'); if (!box || !p.kind) return;
    const d = durOf(p), t = drag ? drag.t : posOf(p), bar = box.querySelector('.gts-bar'), f = d ? Math.min(1, t / d) : 0;
    if (bar) { bar.style.setProperty('--p', (f * 100).toFixed(2) + '%'); bar.setAttribute('aria-valuenow', Math.round(t)); bar.setAttribute('aria-valuetext', clock(t)); }
    const tm = box.querySelectorAll('.gts-tm span'), set = (e, x) => { if (e && e.textContent !== x) e.textContent = x; }; set(tm[0], clock(t)); set(tm[1], d ? '-' + clock(d - t) : '');
    const pp = box.querySelector('[data-gts=toggle]'), k = p.playing ? 'pause' : 'play'; if (pp && pp.dataset.k !== k) { pp.dataset.k = k; pp.innerHTML = I(k); pp.setAttribute('aria-label', p.playing ? 'Pause' : 'Play'); }
    box.classList.toggle('off', !p.playing); volPaint(box, p);
  }
  function volPaint(box, p) { const r = box.querySelector('[data-gtsv]'); if (!r || !(p.vol >= 0)) return; if (document.activeElement !== r || !r.matches(':active')) r.value = p.vol; r.style.setProperty('--p', r.value + '%'); }
  const volHTML = p => p.vol >= 0 ? `<label class="gts-vol">${I('vol0')}<input type="range" min="0" max="100" value="${p.vol}" style="--p:${Math.round(p.vol)}%" data-gtsv aria-label="Volume of your ${esc(other())}">${I('vol')}</label>` : '';
  function nowCard(pn, fresh, oth) {
    if (!fresh) return `<div class="gts-np e"><div class="tx"><small>On your ${esc(oth)}</small><b>Nothing playing</b><span>Open genretube there to see it here.</span></div></div>`;
    return `<div class="gts-np${pn.kind === 'video' ? ' v' : ''}"><img src="${esc(picOf(pn))}" alt=""><div class="tx"><small>${pn.playing ? 'Playing' : 'Paused'} on your ${esc(oth)}</small><b>${esc(nameOf(pn))}</b><span>${esc(byOf(pn))}</span></div></div>
      <div class="gts-acts"><button class="gts-btn" data-gts="cont">Play on this ${me().kind}</button></div>`;
  }
  function remoteHTML(c, s) {
    const p = far(), oth = other(c), v = p.kind === 'video', d = durOf(p);
    if (!p.kind || !(LV || now() - (p.rx || 0) < 15 * 60e3)) return `<div class="gts-hero"><h1>${LV || now() - s.seen < 60e3 ? 'Nothing is playing there' : 'Your ' + esc(oth) + ' isn’t connected'}</h1><p>${LV || now() - s.seen < 60e3 ? `Play something here and send it to your ${esc(oth)}, or press play there.` : `Open genretube on your ${esc(oth)} to control it from here.`}</p></div><div class="gts-acts"><button class="gts-btn g" data-gts="ask">Look again</button></div>${addHTML(oth)}`;
    return `<div class="gts-rm${v ? ' v' : ''}"><div class="gts-art"><img src="${esc(picOf(p))}" alt=""></div><b>${esc(nameOf(p))}</b><span>${esc(byOf(p))}</span>
      <div class="gts-bar"${d ? ` data-d="${Math.round(d)}" role="slider" tabindex="0" aria-label="Seek" aria-valuemin="0" aria-valuemax="${Math.round(d)}"` : ''}><i></i><u></u></div><div class="gts-tm"><span></span><span></span></div>
      <div class="gts-ctl"><button class="gts-ib" data-gts="prev" aria-label="${v ? 'Back 10 seconds' : 'Previous'}">${I(v ? 'back10' : 'prev')}</button><button class="gts-ib big" data-gts="toggle" aria-label="Play">${I('play')}</button><button class="gts-ib" data-gts="next" aria-label="${v ? 'Forward 10 seconds' : 'Next'}">${I(v ? 'fwd10' : 'next')}</button></div>
      ${volHTML(p)}</div>
      <div class="gts-acts c"><button class="gts-btn g" data-gts="cont">${devIc(me().kind)}Play on this ${me().kind}</button></div>${v ? '' : addHTML(oth)}`;
  }
  function addHTML(oth) {
    return `<h2 class="gts-h">Add to its queue</h2><form class="gts-in" data-gts="addf"><input id="gts-q" placeholder="Search songs" autocomplete="off" value="${esc((UI && UI.q) || '')}"><button class="gts-btn g" type="submit">Search</button></form>
      <div class="gts-res">${(UI && UI.res || []).map((x, i) => `<div class="gts-r"><img src="${esc(x.th || `https://i.ytimg.com/vi/${x.id}/hqdefault.jpg`)}" alt=""><div class="tx"><b>${esc(x.t)}</b><span>${esc((x.a || []).map(a => a.n).join(', '))}</span></div><button class="gts-chip" data-gts="add" data-i="${i}"${x.added ? ' disabled' : ''}>${x.added ? 'Added' : 'Add'}</button></div>`).join('')}</div>`;
  }

  /* ---------- "Play on": which of the two it plays on (a sheet over Now Playing) ---------- */
  function devBtn() { if (!cfg() || !HANDOFF) return ''; const M = window.GTMusic, on = !!(M && M.rc && M.rc()); return `<button data-gts="devs" class="dvb${on ? ' on' : ''}" aria-label="Phone and laptop" data-tip="Phone and laptop">${I('both')}</button>`; }
  function devsHTML() {
    const c = cfg(); if (!c) return ''; const oth = other(c), mine = me().kind, p = far(), M = window.GTMusic;
    const there = !!(LV && AC.w === 'peer' && p.kind && ((M && M.rc && M.rc()) || p.playing));
    const line = (k, on, ic, t, sub, off) => `<button class="gts-dr${on ? ' on' : ''}" data-gts="${k}"${off ? ' disabled' : ''}>${devIc(ic)}<span class="tx"><b>${t}</b><small>${sub}</small></span>${on ? '<i class="gts-eq"><u></u><u></u><u></u></i>' : off ? '' : I('chevR')}</button>`;
    return `<div class="gts-dl"><h3>Play on</h3>
      ${line('here', !there, mine, `This ${mine}`, there ? 'Goes on here at the same second' : herePlays() ? 'Playing' : 'Ready')}
      ${line('there', there, c.peer.kind, `Your ${esc(oth)}`, there ? (p.playing ? 'Playing' : 'Paused') : LV ? 'Goes on there at the same second' : `Open genretube on your ${esc(oth)} first`, !LV)}
      ${there ? volHTML(p) : ''}
      <button class="gts-more" data-gtsync="open">Phone and laptop settings</button></div>`;
  }
  function devs() { css(); if (window.GTMusic && GTMusic.sheet) GTMusic.sheet(devsHTML()); else open('home'); }
  function devsPaint() {
    const b = document.querySelector('.gts-dl'); if (!b) return; const h = devsHTML();
    if (b.__h !== h.replace(/ value="\d+"/, '')) { const t = document.createElement('div'); t.innerHTML = h; const n = t.firstElementChild; if (!n) return; n.__h = h.replace(/ value="\d+"/, ''); b.replaceWith(n); volPaint(n, far()); } else volPaint(b, far());
  }

  /* ================= what the other device plays, on the pages without Music's player ================= */
  // on the page you are looking at (the tabs and the laptop's Music are several pages at once)
  const BAN_K = 'gt.sync.ban', banKey = n => (n.kind === 'song' ? n.tr && n.tr.id : n.id) + '', banOf = n => LV ? 'a' + AC.n + n.kind[0] : banKey(n), banSeen = n => lsSet(BAN_K, JSON.stringify({ k: banOf(n), at: now() }));
  const onView = () => {
    if (document.hidden || /[?&]pip=1/.test(location.href)) return false;
    // the Windows app keeps Video and Music both loaded and shows one of them
    if (kind() === 'laptop') try { const t = window.top, g = t.GTApp; if (g && g.state && (g.state().side === 'music') !== /\/music\.html$/.test(t.location.pathname)) return false; } catch (e) { /* not in the app */ }
    try { for (let w = window; w !== w.parent; w = w.parent) { const f = w.frameElement; if (!f) break; const c = w.parent.getComputedStyle(f); if (c.display === 'none' || c.visibility === 'hidden') return false; } } catch (e) { /* another site's frame */ }
    return true;
  };
  // the phone: a bar that stays while the laptop plays. Play and pause on it, a tap opens the whole remote
  let farX = '';
  function farBar() {
    let b = document.querySelector('.gts-ban.far'); const p = far(), c = cfg();
    let on = !!c && HANDOFF && LV && !!p.kind && AC.w === 'peer' && kind() === 'phone' && !UI && !(window.GTMusic && p.kind === 'song') && !/\/(watch|shorts|path)\.html$/.test(location.pathname)
      && (p.playing || (p.pby >= 0 && p.pby * 1000 + now() - (p.rx || 0) < 15 * 60e3)) && farX !== banOf(p) + banKey(p) && onView();
    if (on && p.kind === 'song') try { if (window.top !== window && window.top.GTMusic) on = false; } catch (e) { /* another site's frame */ }   // Music's own player shows it
    if (!on) { if (b) { b.classList.remove('on'); const x = b; b.classList.remove('far'); setTimeout(() => x.remove(), 400); } return; }
    css(); const k = banKey(p);
    if (!b) { const o = document.querySelector('.gts-ban'); if (o) o.remove(); b = document.createElement('div'); b.className = 'gts-ban far'; ROOT.appendChild(b); setTimeout(() => b.classList.add('on'), 30); }
    if (b.dataset.k !== k) {
      b.dataset.k = k; b.classList.toggle('v', p.kind === 'video');
      b.innerHTML = `<button class="gts-fo" data-gts="faro"><img src="${esc(picOf(p))}" alt=""><span class="tx"><b>${esc(nameOf(p))}</b><small>${devIc(c.peer.kind)}Your ${esc(other(c))}</small></span></button><button class="gts-ib" data-gts="toggle"></button><button class="gts-ib s" data-gts="farx" aria-label="Close">${I('x')}</button>`;
    }
    const pp = b.querySelector('[data-gts=toggle]'), i = p.playing ? 'pause' : 'play'; if (pp.dataset.k !== i) { pp.dataset.k = i; pp.innerHTML = I(i); pp.setAttribute('aria-label', p.playing ? 'Pause' : 'Play'); }
  }
  // a note, once each time the other device starts to play
  function banner(n) {
    if (!HANDOFF || !n || !n.playing || UI || !onView()) return;
    const M = window.GTMusic; if (M && M.rc && M.rc()) return;   // Music's player shows it
    if (LV && kind() === 'phone' && !M) return;   // the bar above
    const was = jp(lsGet(BAN_K)); if (was && was.k === banOf(n) && now() - was.at < (LV ? DAY : 30 * 60e3)) return;
    if (herePlays()) return;   // playing something here already
    banSeen(n); css();
    const old = document.querySelector('.gts-ban'); if (old) old.remove();
    const oth = other();
    const b = document.createElement('div'); b.className = 'gts-ban'; b.setAttribute('role', 'status');
    b.innerHTML = `<span class="gts-di">${I(cfg() && cfg().peer.kind === 'laptop' ? 'laptop' : 'phone')}</span><div class="tx"><small>Playing on your ${esc(oth)}</small><b>${esc(nameOf(n))}</b></div><button class="gts-chip" data-gts="cont">Play here</button><button class="gts-ib s" data-gts="banx" aria-label="Close">${I('x')}</button>`;
    ROOT.appendChild(b);
    setTimeout(() => b.classList.add('on'), 30);
    setTimeout(() => { b.classList.remove('on'); setTimeout(() => b.remove(), 400); }, 14e3);
  }
  function toast(t) {
    try { if (window.GTMusic && GTMusic.toast) { GTMusic.toast(t); return; } } catch (e) { /* below */ }
    if (!onView()) return; css();
    const el = document.createElement('div'); el.className = 'gts-toast'; el.textContent = t;
    ROOT.appendChild(el); setTimeout(() => el.classList.add('on'), 30); setTimeout(() => { el.classList.remove('on'); setTimeout(() => el.remove(), 400); }, 5000);
  }
  async function continueHere() {
    const c = cfg(); if (!c) return;
    let p = PN; if (!LV && (!p || (now() - (p.rx || 0) > 30e3 && !p.gone))) p = await ask();
    if (!p) { toast(`Your ${other(c)} didn’t answer. Open genretube there.`); return; }
    const b = document.querySelector('.gts-ban'); if (b) b.remove();
    if (UI) { close(); await new Promise(r => setTimeout(r, 120)); }
    const M = window.GTMusic; if (p.kind === 'song' && M && M.rc && M.rc()) { M.here(); return; }
    // on the live line it pauses there when the sound starts here. On the slow one that is asked first: opening the song may leave this page
    if (!LV && !p.gone) await Promise.race([cmd({ c: 'pause' }), new Promise(r => setTimeout(r, 4000))]);
    const t = posOf(p); if (p.kind !== 'song') { openVideo(p.id, t); return; }
    const fits = SS && SS.s && SS.s.cur && p.tr && SS.s.cur.id === p.tr.id;
    openMusic({ s: fits ? SS.s : { cur: p.tr, queue: [], from: 'From your ' + other(c) }, t, go: 1, live: LV && p.playing ? 1 : 0 });
  }
  async function sendHere() {
    const M = window.GTMusic, oth = other(), n = await nowHere(), v = Q().pdv, old = v > 0 && v < 4;
    if (!n) { toast('Nothing is playing here'); return; }
    const own = M && M.session && !(M.rc && M.rc()) ? M.session() : MS && MS.s, s = own && own.cur && n.tr && own.cur.id === n.tr.id ? own : { cur: n.tr, queue: [], from: 'From your ' + me().kind };
    const c = n.kind !== 'song' ? { c: 'video', id: n.id, t: n.t, title: n.title } : old ? { c: 'playsong', tr: n.tr, t: n.t } : { c: 'load', s, t: n.t, go: 1, live: n.playing ? 1 : 0 };
    const r = await cmd(c);
    if (!r || !r.ok) { toast(`Your ${oth} didn’t answer. Open genretube there.`); return; }   // it goes on here
    if (old || !LV) doHere({ c: 'pause' }).catch(() => { });   // on the live line this one pauses when the sound starts there
    toast(`Playing on your ${oth}`);
  }

  document.addEventListener('click', async e => {
    const o = e.target.closest('[data-gtsync]'); if (o) { e.preventDefault(); e.stopPropagation(); open('home'); return; }
    const b = e.target.closest('[data-gts]'); if (!b || b.tagName === 'FORM') return;   // a form is sent by its own submit, below
    const k = b.dataset.gts;
    if (b.type === 'submit' && b.form) return;
    e.preventDefault(); e.stopPropagation();
    if (k === 'close') close();
    else if (k === 'host') await startPair(true);
    else if (k === 'enter') { stopPair(); PAIR = { st: 'code', code: '' }; paint(); }
    else if (k === 'home') { if (UI.view === 'remote') remoteOff(); UI.view = 'home'; paint(); shown(); }
    else if (k === 'remote') { UI.view = 'remote'; paint(); remoteOn(); }
    else if (k === 'ask') { ask().then(paintSoon); }
    else if (k === 'toggle') { const on = !far().playing; press({ c: on ? 'play' : 'pause' }, { playing: on, pby: on ? undefined : 0 }); }
    else if (k === 'next' || k === 'prev') { const p = far(); press(k === 'prev' && p.kind === 'song' ? { c: k, hard: posOf(p) < 4 ? 1 : 0 } : { c: k }, p.kind === 'video' ? { t: Math.max(0, posOf(p) + (k === 'next' ? 10 : -10)) } : null); }
    else if (k === 'cont' || k === 'here') { if (k === 'here' && GTMusic.closeSheet) GTMusic.closeSheet(); if (k === 'cont' || !b.classList.contains('on')) continueHere(); }
    else if (k === 'there') { if (GTMusic.closeSheet) GTMusic.closeSheet(); if (!b.classList.contains('on')) sendHere(); }
    else if (k === 'devs') devs();
    else if (k === 'faro') { if (far().kind === 'song') openMusic({ np: 1 }); else open('remote'); }
    else if (k === 'farx') { farX = banOf(far()) + banKey(far()); farBar(); }
    else if (k === 'banx') { const x = document.querySelector('.gts-ban'); if (x) x.remove(); }
    else if (k === 'sendhere') sendHere();
    else if (k === 'hi') { userSend({ what: 'hi' }); toast('Checking'); }
    else if (k === 'add') { const x = UI && UI.res && UI.res[+b.dataset.i]; if (!x) return; cmd({ c: 'queue', tr: slimTr(x) }); x.added = 1; paint(); toast(`Added ${x.t} to the queue on your ${other()}`); }
    else if (k === 'unpair') { if (!await confirmUI(`Unpair your ${other()}?`, 'Both keep everything they have now. They just stop staying in step.', 'Unpair', 1)) return; await unpair(); toast('Unpaired'); close(); }
    else if (k === 'restore') { const c = cfg(); if (!c || !c.bk) return; if (!await confirmUI('Restore the copy from before pairing?', `From ${new Date(c.bk.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. It puts this device’s library back as it was then, and unpairs. Your ${other(c)} keeps everything it has.`, 'Restore', 1)) return; const key = c.bk.key; await unpair(); if (await restoreBackup(key)) { toast('Restored. Reloading'); setTimeout(() => location.reload(), 800); } else toast('That copy could not be read'); }
    else if (k === 'trash') { const l = await trashList(); if (!l.length) return; const n = things(l); if (!await confirmUI(`Put back ${n} thing${n === 1 ? '' : 's'}?`, `Your ${other()} removed ${n === 1 ? 'it' : 'them'}. ${n === 1 ? 'It comes' : 'They come'} back on both.`, 'Put back')) return; await putBack(l); toast('Put back'); paint(); }
    else if (k === 'fill') { const n = await fillIn(); toast(n ? `Put back ${n} thing${n === 1 ? '' : 's'}` : 'Nothing was missing'); }
    else if (k === 'keep') heldDecide(false).then(paint);
    else if (k === 'remove') heldDecide(true).then(paint);
  }, true);
  document.addEventListener('submit', async e => {
    const f = e.target.closest('[data-gts]'); if (!f) return;
    e.preventDefault(); e.stopPropagation();
    if (f.dataset.gts === 'joinf') { const v = (document.getElementById('gts-code') || {}).value || ''; const r = await startPair(false, v); if (r && r.err) toast('Codes have 8 letters and numbers'); }
    if (f.dataset.gts === 'addf') {
      const q = ((document.getElementById('gts-q') || {}).value || '').trim(); if (!q || !UI) return; UI.q = q;
      try { const d = await (await fetch('/api/m/search?f=songs&q=' + encodeURIComponent(q))).json(); UI.res = (d.songs || []).filter(x => x && x.id).slice(0, 6); } catch (er) { UI.res = []; toast('Search could not be reached'); }
      paint();
    }
  }, true);
  // the code is complete: it pairs by itself
  document.addEventListener('input', e => {
    const t = e.target; if (!t || !t.matches) return;
    if (t.id === 'gts-code') { if (t.value.replace(/[^A-Za-z0-9]/g, '').length === 8 && PAIR && !PAIR.host && PAIR.st !== 'join') startPair(false, t.value); }
    else if (t.matches('[data-gtsv]')) { e.stopPropagation(); t.style.setProperty('--p', t.value + '%'); volTo(+t.value); }
  }, true);
  // the remote's bar: it follows the finger, and the other device goes there when it is let go
  const dragTo = e => { const r = drag.bar.getBoundingClientRect(); drag.t = Math.max(0, Math.min(1, (e.clientX - r.left) / (r.width || 1))) * drag.d; tick(); };
  document.addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('.gts-bar[data-d]'); if (!b) return; drag = { bar: b, d: +b.dataset.d, t: 0, id: e.pointerId }; b.classList.add('drag'); try { b.setPointerCapture(e.pointerId); } catch (x) { /* old */ } dragTo(e); }, true);
  document.addEventListener('pointermove', e => { if (drag && e.pointerId === drag.id) dragTo(e); }, true);
  const dragEnd = e => { if (!drag || e.pointerId !== drag.id) return; const g = drag; drag = null; g.bar.classList.remove('drag'); if (e.type === 'pointerup') press({ c: 'seek', t: g.t }, { t: g.t }); tick(); };
  document.addEventListener('pointerup', dragEnd, true); document.addEventListener('pointercancel', dragEnd, true);
  document.addEventListener('keydown', e => { const b = e.target.closest && e.target.closest('.gts-bar[data-d]'), n = e.key === 'ArrowRight' ? 10 : e.key === 'ArrowLeft' ? -10 : 0; if (!b || !n) return; e.preventDefault(); const t = Math.max(0, Math.min(+b.dataset.d, posOf(far()) + n)); press({ c: 'seek', t }, { t }); });
  // the remote is open: say so every 20 seconds, which keeps the direct line up where the live one can't be reached
  let remT = 0;
  function remoteOn() {
    clearInterval(remT); const s0 = PN; userSend({ what: 'link' }); shown();
    remT = setInterval(() => { if (!UI || UI.view !== 'remote') remoteOff(); else if (!document.hidden && !LV) userSend({ what: 'link' }); }, 20e3);
    setTimeout(() => { if (UI && UI.view === 'remote' && PN === s0) paint(); }, 6000);
  }
  function remoteOff() { clearInterval(remT); remT = 0; userSend({ what: 'link', off: 1 }); }
  // the remote's clock moves on by itself
  setInterval(() => { if (UI && !document.hidden && !drag) tick(); }, 500);

  /* ================= hooks for the pages ================= */
  window.GTSync = {
    // a reset or a restore on this device: what goes from here in the next seconds stays on the other one
    quiet(ms) { quietTo = now() + (ms || 8000); },
    row, open, close, paired: () => !!cfg(), status: statusLine, mount(el) { if (el) el.innerHTML = row('desk'); },
    // Music's player and the Windows bar: the button for "Play on", whether the other device is there, sending the song there
    devBtn, devs, there: () => !!LV, other: () => cfg() ? 'Your ' + other() : '', send: sendHere,
    // for tests and the lead: what is kept in step, read from this device
    _debug: { raw: lsGet, log: DLOG, pair: () => PAIR, readAll, digest: () => IDX && digest(), idx: () => IDX, state, cfg, q: Q, wake, flush, hi: () => sayHi(0), scan, backup, fillIn, kind, isLead: () => isLead, link: () => LINK && { host: LINK.host, up: linkUp(), tries: LINK.tries },
      line: () => LN && { up: lineUp(), here: lineHere(), tries: LN.tries }, act: () => AC, far, ses: () => SS, mine: () => MS, role, cmd, now: nowHere, drop: () => lineDrop(0), C }
  };
  // Music: a song handed over waits for GTMusic; then its clock is noted as it plays
  const waitM = setInterval(() => {
    if (!window.GTMusic) return; clearInterval(waitM);
    const M = window.GTMusic, on = (k, f) => { const prev = M.on[k]; M.on[k] = (...a) => { if (prev) try { prev(...a); } catch (e) { /* theirs */ } f(...a); }; };
    on('change', () => { if (cfg() && !D.mute && !(M.rc && M.rc())) edited(); noteSoon(); });
    on('state', p => { if (!cfg()) return; if (p !== D.was) { D.was = p; if (!D.pend) look(); } noteSoon(); });
    on('kept', () => { if (D.mute || !cfg()) return; clearTimeout(D.st); D.st = setTimeout(() => edited(), 250); });
    edited(true); takeGo(); setTimeout(() => settle().catch(() => { }), 800);
    if (cfg()) { css(); if (kind() === 'laptop' && !isLead) { stopLead = null; lead(true); } drive(); if (M.resync) M.resync(true); }
  }, 300);
  setTimeout(() => clearInterval(waitM), 20e3);
  if (cfg()) { if (document.readyState === 'loading') { hook(); booted = true; keepMusic(); addEventListener('DOMContentLoaded', boot, { once: true }); } else boot(); }
})();
