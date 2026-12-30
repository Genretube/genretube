/* genretube: phone and laptop as one app (NEXT-FEATURES.md #1).
   Pair once with a code: no account, no server. Library, playlists, follows, history and your choices (Not for me,
   Never play, Not AI, mutes, likes) stay the same on both devices; what's playing moves from one to the other at the
   same second; and either device works the other as a remote (play, pause, skip, queue).

   Safety first, data loss is never acceptable:
   - Nothing here runs until two devices are paired (no storage hooks, no connection).
   - Before the first merge, a full copy of this device's library is kept (IndexedDB, plus a file in Downloads where the
     app can write one). Settings › Phone and laptop restores it.
   - Merges only add. Something leaves the other device only by an explicit "removed" mark, made when a person removed a
     few things here by hand (a tap or key in the last 4 seconds, at most 25, never a reset, a restore or a page that is
     closing), never because it is missing on one side. A device back after weeks only adds what it has.
   - A page that saves an older copy of the library over items that arrived meanwhile is caught, and they are put back.
   - Removals that arrive are kept 30 days (Put them back); more than 30 at once wait for a yes.
   - Unpairing stops everything at once and tells the other device.

   Transport: the sealed relay Listen together uses (ntfy.sh, posted through the engine's /api/m/ntfy). The pairing code
   only opens a short handshake that hands over a random 256-bit secret; every later message is AES-GCM sealed with a key
   made from that secret and goes to a topic made from it. The relay carries only ciphertext and keeps none of it.
   Changes travel, not the library: each side keeps an index of what it holds (16 hashed buckets a kind). On meeting,
   the two compare buckets and send only those that differ; changes made by hand go across within seconds. ntfy.sh allows
   about 250 messages a day per address, so messages are compressed, batched and spent with care.

   Tests: localStorage 'gt.sync.relay' = 'http://127.0.0.1:<port>' sends everything to a local stub instead of ntfy.sh,
   and 'gt.sync.kind' = 'phone' | 'laptop' overrides what this device says it is. */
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
  // continue on the other device and the remote: built, not yet tested end to end, so off for this release
  const HANDOFF = lsGet('gt.sync.handoff') === '1';

  /* ================= what this device is ================= */
  const CFG_K = 'gt.sync.v1', ME_K = 'gt.sync.me', NOW_K = 'gt.sync.now', GO_K = 'gt.sync.go', ST_K = 'gt.sync.state', RELAY_K = 'gt.sync.relay', BUD_K = 'gt.sync.budget';
  const cfg = () => { const c = jp(lsGet(CFG_K)); return c && c.S && c.peer ? c : null; };
  const kind = () => { const o = lsGet('gt.sync.kind'); if (o === 'phone' || o === 'laptop') return o; return window.GT_DESKTOP || window.GTApp ? 'laptop' : 'phone'; };
  const me = () => { let m = jp(lsGet(ME_K)); if (!m || !m.id) { const r = crypto.getRandomValues(new Uint8Array(6)); m = { id: [...r].map(x => x.toString(36).padStart(2, '0')).join('').slice(0, 10) }; lsSet(ME_K, JSON.stringify(m)); } m.kind = kind(); return m; };
  const other = c => { c = c || cfg(); const k = c && c.peer && c.peer.kind; return k === me().kind ? 'other ' + k : k || 'other device'; };   // "laptop", "phone", "other phone"
  const relay = () => (lsGet(RELAY_K) || '').replace(/\/+$/, '');
  const state = () => Object.assign({ hi: 0, seen: 0, ok: 0, err: '', pend: 0, prog: null, held: 0, trash: 0, peerNow: null }, jp(lsGet(ST_K)) || {});
  const setState = o => { const s = Object.assign(state(), o); lsSet(ST_K, JSON.stringify(s)); tellUI(); return s; };
  const deskLib = () => kind() === 'laptop' && (window.GT_DESKTOP || window.GS || lsGet('gt.d.lists') != null || lsGet('gt.d.follows') != null || lsGet('gt.d.history') != null) && lsGet('gt.sync.kind') !== 'phone';

  /* ================= kinds of things kept in step =================
     tomb: a removal made here by hand travels as a "removed" mark. cap: only the newest so many (by ord) are kept in
     step; older ones stay on each device. core: what counts as a change (default: being there at all). */
  const C = {
    'v.fol': { tomb: 1 }, 'v.lvl': { tomb: 1, core: v => v.l }, 'v.cg': { tomb: 1, core: v => v.g }, 'v.gfol': { tomb: 1 }, 'v.sfol': { tomb: 1 },
    'v.hist': { tomb: 1, cap: 1000, ord: v => v.at || 0, cold: 1 }, 'v.later': { tomb: 1 }, 'v.fav': { tomb: 1 },
    'v.pl': { tomb: 1, core: v => String(v.n || '').slice(0, 80) }, 'v.plv': { tomb: 1 }, 'v.ni': { tomb: 1 }, 'v.mut': { tomb: 1 }, 'v.mutW': { tomb: 1 },
    'v.notes': { tomb: 1 }, 'v.likes': { tomb: 1, core: v => v.r },
    'm.liked': { tomb: 1 }, 'm.albums': { tomb: 1 }, 'm.artists': { tomb: 1 }, 'm.genres': { tomb: 1 }, 'm.shows': { tomb: 1 }, 'm.stations': { tomb: 1 },
    'm.eps': { tomb: 1 }, 'm.books': { tomb: 1 },
    'm.pl': { tomb: 1, core: v => [v.n || '', v.desc || ''] }, 'm.plt': { tomb: 1 }, 'm.no': { tomb: 1 }, 'm.never': { tomb: 1 }, 'm.aiok': { tomb: 1 },
    'm.rest': { tomb: 1, core: v => v.until || 0 }, 'm.boost': { tomb: 1, core: v => v.v || 0 },
    'm.log': { cap: 2000, ord: v => v.at || 0, cold: 1 }, 'm.pos': { cap: 300, ord: v => v.at || 0, core: v => [Math.floor((v.t || 0) / 10), v.done ? 1 : 0], cold: 1 },
    'm.cxh': { cap: 300, ord: v => v.at || 0, core: v => v.at || 0, cold: 1 }, 'm.st': { tomb: 1, core: v => stab(v) },
    // minutes listened a day, one item per device and day (key "device\u0001YYYY-MM-DD"): a change is a whole minute more
    'm.day': { cap: 800, ord: v => +String(v.d || '').replace(/\D/g, '') || 0, core: v => Math.floor(+v.m || 0), cold: 1 }
  };
  const SEP = '\u0001';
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
      const meta = {}; for (const k in p) if (k !== 'tracks' && k !== 'ybase') meta[k] = p[k];
      b.put('m.pl', p.id, meta);
      for (const t of arr(p.tracks)) if (t && t.id) b.put('m.plt', p.id + SEP + t.id, slimTr(t));
    }
    for (const id of arr(st.no)) b.put('m.no', id, 1);
    if (isObj(st.never)) for (const id in st.never) b.put('m.never', id, st.never[id] || {});
    if (isObj(st.rest)) for (const id in st.rest) b.put('m.rest', id, st.rest[id] || {});
    if (isObj(st.boost)) for (const id in st.boost) b.put('m.boost', id, { v: st.boost[id] });
    for (const l of arr(st.log)) if (l && l.id && l.at) b.put('m.log', l.id + '@' + l.at, l);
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
        else if (p) { for (const kk in v) if (kk !== 'tracks' && kk !== 'ybase' && kk !== 'id') p[kk] = v[kk]; }
        else st.pls.push(Object.assign({}, v, { id: k, tracks: [], n: v.n || 'Playlist' }));
      } else if (c === 'm.plt') {
        const [pid, tid] = k.split(SEP); let p = st.pls.find(x => x.id === pid);
        if (del) { if (p) p.tracks = arr(p.tracks).filter(x => x.id !== tid); continue; }
        if (!p) { p = { id: pid, n: 'Playlist', tracks: [], at: now(), up: now() }; st.pls.push(p); }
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
    for (const g of arr(st.sfol)) b.put('v.sfol', g, 1);
    for (const h of arr(st.hist)) if (h && h.id) b.put('v.hist', h.id, { at: h.at || 0, p: h.p || 0, m: vmeta(vx, h.id) });
    for (const id of arr(st.later)) b.put('v.later', id, { m: vmeta(vx, id) });
    for (const id of arr(st.fav)) b.put('v.fav', id, { m: vmeta(vx, id) });
    for (const p of arr(st.pls)) { if (!p || !p.id) continue; b.put('v.pl', p.id, { n: p.n || '' }); for (const id of arr(p.v)) b.put('v.plv', p.id + '|' + id, { m: vmeta(vx, id) }); }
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
    ch.sort((a, b) => (a.c === 'v.pl' ? 0 : 1) - (b.c === 'v.pl' ? 0 : 1));
    for (const { c, k, v, del } of ch) {
      if (c === 'v.fol') {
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
        if (del) { st.pls = l.filter(x => !x || x.id !== k); } else if (p) p.n = v.n || p.n; else l.push({ id: k, n: v.n || 'Playlist', v: [] });
      } else if (c === 'v.plv') {
        const [pid, vid] = k.split('|'), l = L('pls'); let p = l.find(x => x && x.id === pid);
        if (del) { if (p) p.v = arr(p.v).filter(x => x !== vid); continue; }
        if (!p) { p = { id: pid, n: 'Playlist', v: [] }; l.push(p); }
        p.v = arr(p.v); if (!p.v.includes(vid)) p.v.push(vid); meta(vid, v.m);
      } else if (c === 'v.notes') {
        const l = L('notes'), i = l.findIndex(n => n && noteKey(n.vid || n.id, n.t, n.q != null ? n.q : n.text) === k);
        if (del) { if (i >= 0) l.splice(i, 1); } else if (i < 0) l.push({ id: 'n' + v.vid + now().toString(36) + Math.random().toString(36).slice(2, 5), vid: v.vid, t: v.t || 0, q: v.q || '', n: v.n || '' });
      } else {
        const f = c.slice(2), val = c === 'v.mutW' ? (v && v.w) || k : k, l = L(f);
        const i = c === 'v.mutW' ? l.findIndex(w => String(w).toLowerCase() === k) : l.indexOf(k);
        if (del) { if (i >= 0) l.splice(i, 1); }
        else if (i < 0) { if (f === 'later' || f === 'fav') (front[f] = front[f] || []).push(val); else l.push(val); if (v && v.m) meta(k, v.m); }
      }
    }
    for (const f in front) st[f] = front[f].concat(st[f]);
    return st;
  }

  /* ================= Videos on the laptop (store.js: gt.d.*, mirrored into gt.app.v1 by store.js itself) =================
     What the laptop's store has no place for (follow levels, genre picks, sub-genres, likes) is kept in gt.sync.dx,
     so it is held and handed back, never dropped. */
  const DK = ['follows', 'genres', 'history', 'lists', 'hidden', 'notes', 'prefs'];
  const DX = 'gt.sync.dx', DXC = ['v.lvl', 'v.cg', 'v.sfol', 'v.likes'];
  function parseVdesk(get) { const o = {}; for (const k of DK) o[k] = jp(get('gt.d.' + k)); o.dx = jp(get(DX)) || {}; return o; }
  const dm = x => ({ t: x.t || '', cid: x.cid || '', ch: x.ch || '', dur: +x.dur || 0, pub: x.up || '' });
  function readVdesk(o) {
    const b = bag();
    for (const c of arr(o.follows)) if (c && c.id) b.put('v.fol', c.id, { at: c.at || 0, c: { n: c.n || '', av: c.av || '', h: c.h || '' } });
    for (const g of arr(o.genres)) b.put('v.gfol', g, 1);
    for (const h of arr(o.history)) if (h && h.id) b.put('v.hist', h.id, { at: h.at || 0, p: h.dur ? Math.min(1, (h.pos || 0) / h.dur) : 0, m: dm(h) });
    const lists = isObj(o.lists) ? o.lists : {};
    for (const uid in lists) {
      const l = lists[uid]; if (!l) continue;
      if (uid === 'later' || uid === 'fav') { for (const x of arr(l.items)) if (x && x.id) b.put('v.' + uid, x.id, { m: dm(x) }); continue; }
      b.put('v.pl', uid, { n: l.n || '' });
      for (const x of arr(l.items)) if (x && x.id) b.put('v.plv', uid + '|' + x.id, { m: dm(x) });
    }
    const hid = isObj(o.hidden) ? o.hidden : {};
    for (const id in hid.v || {}) b.put('v.ni', id, 1);
    for (const id in hid.c || {}) b.put('v.mut', id, 1);
    for (const w of arr((o.prefs || {}).mutedWords)) b.put('v.mutW', String(w).toLowerCase(), { w });
    const notes = isObj(o.notes) ? o.notes : {};
    for (const vid in notes) for (const n of arr((notes[vid] || {}).notes)) b.put('v.notes', noteKey(vid, n.t, n.text), { vid, t: +n.t || 0, q: n.text || '' });
    for (const c of DXC) for (const k in (o.dx[c] || {})) b.put(c, k, o.dx[c][k]);
    return b;
  }
  function applyVdesk(o, ch) {
    const dirty = new Set();
    const vOf = (id, m) => ({ id, t: (m && m.t) || '', ch: (m && m.ch) || '', cid: (m && m.cid) || '', th: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`, dur: (m && m.dur) || 0, views: 0, up: (m && m.pub) || '' });
    const lists = () => { if (!isObj(o.lists)) o.lists = { later: { n: 'Watch later', items: [] }, fav: { n: 'Favourites', items: [] } }; dirty.add('lists'); return o.lists; };
    ch.sort((a, b) => (a.c === 'v.pl' ? 0 : 1) - (b.c === 'v.pl' ? 0 : 1));
    for (const { c, k, v, del } of ch) {
      if (c === 'v.fol') {
        o.follows = arr(o.follows); dirty.add('follows'); const i = o.follows.findIndex(x => x && x.id === k);
        if (del) { if (i >= 0) o.follows.splice(i, 1); } else if (i < 0) o.follows.push({ id: k, n: (v.c && v.c.n) || '', av: (v.c && v.c.av) || '', h: (v.c && v.c.h) || '', g: '', at: v.at || now() });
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
        if (del) { if (k !== 'later' && k !== 'fav') delete L[k]; } else if (L[k]) L[k].n = String(v.n || L[k].n).slice(0, 80); else L[k] = { n: String(v.n || 'Playlist').slice(0, 80), items: [] };
      } else if (c === 'v.plv') {
        const L = lists(), [pid, vid] = k.split('|');
        if (del) { if (L[pid]) L[pid].items = arr(L[pid].items).filter(x => x.id !== vid); continue; }
        const l = L[pid] || (L[pid] = { n: 'Playlist', items: [] }); l.items = arr(l.items);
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
        o.dx[c] = o.dx[c] || {}; dirty.add('dx'); if (del) delete o.dx[c][k]; else o.dx[c][k] = v;
      }
    }
    o._dirty = dirty;
    return o;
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
      live: () => { try { if (typeof KEY !== 'undefined' && KEY === 'gt.app.v1' && typeof ST === 'object' && ST && ST.v === 2 && typeof save === 'function') return { o: ST, save: () => save(), keep: () => save(), redraw: () => { try { if (typeof re === 'function') re(); } catch (e) { /* theirs */ } } }; } catch (e) { /* not that page */ } return null; } },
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
  const BKRE = /^(gt\.app\.v1|gt\.music\.v1|gt\.music\.set|genretube\.v1|gt\.d\.[\w.]+)$/;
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
  async function seal(key, obj) {
    const { z, u } = await deflate(te.encode(JSON.stringify(obj)));
    const id = crypto.getRandomValues(new Uint8Array(6)), n = Math.max(1, Math.ceil(u.length / PART));
    if (n > 250) throw new Error('too big');
    const out = [];
    for (let i = 0; i < n; i++) {
      const part = u.subarray(i * PART, (i + 1) * PART), pt = new Uint8Array(10 + part.length);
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
    const p = sendQ.then(async () => {
      for (const s of list) {
        if (now() < pause) throw new Error('busy');
        if (!urgent && budget().n >= 200) throw new Error('budget');
        // the relay lets about 60 through at once, then one every 5 s: keep well inside it
        recent = recent.filter(t => now() - t < 300e3);
        if (recent.length >= 40) await new Promise(r => setTimeout(r, 5200));
        else if (recent.length) await new Promise(r => setTimeout(r, 220));
        let r; try { r = await post(topic, s); } catch (e) { r = { ok: false, status: 0 }; }
        recent.push(now()); spend(1);
        if (r.status === 429) { pause = now() + 10 * 60e3; throw new Error('busy'); }
        if (!r.ok) throw new Error('failed');
      }
    });
    sendQ = p.catch(() => { });
    return p;
  }

  /* ================= keys ================= */
  async function pairKeys(code) {
    const c = String(code).toUpperCase().replace(/[^A-Z0-9]/g, '');
    const base = await crypto.subtle.importKey('raw', te.encode(c), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: te.encode('genretube-pair-v1'), iterations: 150000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode('genretube-pair:' + c)));
    return { key, topic: 'gtm-' + [...h.slice(0, 16)].map(x => x.toString(16).padStart(2, '0')).join('') };
  }
  async function mainKeys(S) {
    const raw = unb64(S);
    const base = await crypto.subtle.importKey('raw', raw, 'HKDF', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: te.encode('genretube-sync-v1'), info: te.encode('messages') }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    const t = new Uint8Array(raw.length + 20); t.set(te.encode('genretube-sync-topic'), 0); t.set(raw, 20);
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', t));
    return { key, topic: 'gtm-' + [...h.slice(0, 16)].map(x => x.toString(16).padStart(2, '0')).join('') };
  }

  /* ================= every page: the storage hooks (only while paired) ================= */
  const WATCH = new Set(['gt.music.v1', 'gt.music.set', 'gt.app.v1', ...DK.map(k => 'gt.d.' + k), DX]);
  const readStr = {}, pend = {};
  const DLOG = [], dlog = (...a) => { DLOG.push([now(), ...a]); if (DLOG.length > 80) DLOG.shift(); };
  let hooked = false, lastGesture = 0, leaving = false, self = 0;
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
    const cs = Object.keys(byC);
    if (gone.length > 25) return;
    if (cs.length > 1 && cs.some(c => cnt(B, c) === 0)) return;
    const out = [];
    for (const c of cs) { if (!C[c].tomb) continue; if (cnt(B, c) >= cnt(A, c)) continue; out.push(...byC[c].map(it => ({ c: it.c, k: it.k, h: it.h }))); }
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
    if (st == null && ad !== AD.mset) return false;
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
  function tellUI() { if (bc) bc.postMessage({ t: 'ui' }); paintSoon(); }
  if (bc) bc.onmessage = e => onLocal(e.data || {}, true);
  function onLocal(m, fromBc) {
    if (m.t === 'ui') { paintSoon(); return; }
    if (m.t === 'start') { boot(); return; }
    if (m.t === 'stop') { stopAll(true); return; }
    if (m.t === 'apply' && fromBc) {   // the leader changed the stored copy: the live library here takes the same
      const ad = AD[m.ad]; const lv = ad && ad.live && ad.live();
      if (lv) { try { ad.apply(lv.o, m.ch); lv.save(); for (const key of ad.keys) readStr[key] = lsGet(key); if (lv.redraw) lv.redraw(); } catch (e) { /* theirs */ } }
      else for (const key of (ad ? ad.keys : [])) if (lsGet(key) !== readStr[key]) { /* a stored-only page: the hooks repair any older copy it saves */ }
      return;
    }
    if (m.t === 'cmd' && fromBc) { const done = execHere(m.cmd); if (done && bc) bc.postMessage({ t: 'cmdok', rid: m.rid }); return; }
    if (m.t === 'cmdok' && isLead) { const w = CMDW.get(m.rid); if (w) { CMDW.delete(m.rid); w(true); } return; }
    if (m.t === 'peernow') { banner(m.now); return; }
    if (!isLead) return;
    if (m.t === 'dirty') { if (m.g) soonScan(2500); else soonScan(60e3); return; }
    if (m.t === 'tomb') { leaderTomb(m.list); return; }
    if (m.t === 'send') { leaderSendUser(m); return; }
  }

  /* ================= the leader: one page per device holds the connection ================= */
  let IDX = null, conn = null, stopLead = null, scanT = 0, hiT = 0;
  const CMDW = new Map();
  async function becomeLeader() {
    isLead = true;
    const c = cfg(); if (!c) { isLead = false; return; }
    const raw = await idbAll('idx').catch(() => []), keys = await idbKeys('idx').catch(() => []);
    IDX = new Map(); keys.forEach((k, i) => { const e = raw[i]; if (e && !(e.del && now() - e.at > 180 * DAY)) IDX.set(k, e); });
    await scan();
    try { const old = (await trashList().catch(() => [])).length, ks = await idbKeys('trash'); const vs = await idbAll('trash'); const gone = ks.filter((k2, i) => !vs[i] || now() - vs[i].at > 30 * DAY); await idbDelMany('trash', gone); setState({ trash: old }); } catch (e) { /* next time */ }
    const k = await mainKeys(c.S);
    conn = { key: k.key, topic: k.topic, es: null };
    connect();
    const s = state();
    if (now() - s.hi > 20 * 60e3 || s.pend || !s.ok) setTimeout(() => sayHi(0), 900);
    hiT = setInterval(() => { const s2 = state(); if (!document.hidden && s2.pend && now() - s2.hi > 10 * 60e3) sayHi(0); }, 60e3);
  }
  function connect() {
    if (!conn) return;
    if (conn.es) conn.es.close();
    const es = listen(conn.topic, msg => onWire(msg));
    es.onerror = () => { if (conn && conn.es === es && es.readyState === 2) setTimeout(() => { if (conn && conn.es === es) connect(); }, 5000); };
    conn.es = es;
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !isLead || !conn) return;
    if (!conn.es || conn.es.readyState === 2) connect();
    const s = state(); if (now() - s.hi > 20 * 60e3 || s.pend) sayHi(0);
  });
  async function sendMain(obj, urgent) {
    const c = cfg(); if (!conn || !c) return false;
    obj.from = me().id; obj.v = 1;
    try { const parts = await seal(conn.key, obj); await postAll(conn.topic, parts, urgent); setState({ err: '' }); return true; }
    catch (e) { setState({ err: e.message === 'busy' ? 'busy' : e.message === 'budget' ? 'budget' : 'offline' }); return false; }
  }
  async function onWire(msg) {
    if (!conn) return;
    const o = await unseal(conn.key, msg); const c = cfg();
    if (!o || !c || o.from === me().id) return;
    if (o.from !== c.peer.id) return;   // only the paired device
    setState({ seen: now() });
    if (o.k === 'hi') { onHi(o); return; }
    if (o.k === 'put') { await onPut(o.it || []); return; }
    if (o.k === 'unpair') { await unpair(true); toast(`Your ${other(c)} unpaired. Both keep everything they have.`); return; }
    if (o.k === 'ask') { sendMain({ k: 'now', now: await nowHere() }, true); return; }
    if (o.k === 'now') { setState({ peerNow: o.now ? Object.assign(o.now, { rx: now() }) : null }); const w = CMDW.get('ask'); if (w) { CMDW.delete('ask'); w(o.now); } return; }
    if (o.k === 'cmd') { if (HANDOFF) await runCmd(o.cmd); return; }
  }
  // digests: per kind, 16 buckets, each the sum of its items' hashes
  function digest() {
    const d = {};
    for (const [key, e] of IDX) { const c = key.slice(0, key.indexOf('\t')); if (!C[c]) continue; const b = fnv(key) & 15, a = d[c] || (d[c] = new Array(16).fill(0)); a[b] = (a[b] + fnv(key + '|' + e.h + (e.del ? 'x' : ''))) >>> 0; }
    return d;
  }
  async function sayHi(re) {
    if (!conn) return;
    await scan();
    setState({ hi: now() });
    const ok = await sendMain({ k: 'hi', re, d: digest(), now: await nowHere(), n: me().kind, dv: 1 });
    if (ok) setState({ pend: 0 });
  }
  let lastReply = 0;
  async function onHi(o) {
    await scan();
    if (o.now) setState({ peerNow: Object.assign(o.now, { rx: now() }) });
    if (o.now && o.now.playing) { banner(o.now); if (bc) bc.postMessage({ t: 'peernow', now: o.now }); }
    const mine = digest(), theirs = o.d || {}, want = [];
    for (const c of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
      if (!C[c]) continue;
      if (c === 'm.day' && !o.dv) continue;   // an older copy of the app there: it has no place for minutes a day
      const a = mine[c] || new Array(16).fill(0), b = theirs[c] || new Array(16).fill(0);
      for (let i = 0; i < 16; i++) if (a[i] !== b[i]) want.push(c + '#' + i);
    }
    if (!o.re && now() - lastReply > 20e3) { lastReply = now(); setState({ hi: now() }); await sendMain({ k: 'hi', re: 1, d: mine, now: await nowHere(), n: me().kind, dv: 1 }); }
    if (want.length) await sendBuckets(new Set(want));
    else setState({ ok: now(), pend: 0 });
  }
  async function sendBuckets(want) {
    const local = readAll(), items = [];
    for (const [key, e] of IDX) {
      const c = key.slice(0, key.indexOf('\t')); if (!want.has(c + '#' + (fnv(key) & 15))) continue;
      items.push([key, e]);
    }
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
    await sendItems(wire);
  }
  // items go in messages of at most ~60 KB before compression; library kinds first, the big lists after
  async function sendItems(wire) {
    if (!wire.length) return true;
    wire.sort((a, b) => (C[a[0]].cold ? 1 : 0) - (C[b[0]].cold ? 1 : 0));
    let batch = [], size = 0, sent = 0, okAll = true;
    const flush = async () => { if (!batch.length) return; setState({ prog: { n: sent, of: wire.length, at: now() } }); const ok = await sendMain({ k: 'put', it: batch }); if (!ok) okAll = false; sent += batch.length; batch = []; size = 0; };
    for (const w of wire) { const s = JSON.stringify(w).length; if (size + s > 60000) await flush(); if (!okAll) break; batch.push(w); size += s; }
    if (okAll) await flush();
    setState({ prog: null });
    if (!okAll) setState({ pend: 1 });
    return okAll;
  }

  // read this device's copy into the index: new or changed things get the time they were seen
  let scanning = null;
  function scan() { if (!scanning) scanning = doScan().finally(() => { scanning = null; }); return scanning; }
  async function doScan() {
    if (!IDX) return [];
    const local = readAll(), up = [], held = new Set((await idbKeys('held').catch(() => [])) || []);
    for (const [key, it] of local) {
      const e = IDX.get(key);
      if (e && !e.del && e.h === it.h) continue;
      if (e && e.del && held.has(key)) continue;   // a removal waiting for a yes
      const ne = { h: it.h, at: now(), o: it.o };
      IDX.set(key, ne); up.push([key, ne, it.v]);
    }
    capIdx();
    if (up.length) { await idbPutMany('idx', up.map(([k, e]) => [k, e])); await idbPutMany('vals', up.map(([k, , v]) => [k, v])); }
    return up;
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
    const wire = hot.map(([key, e, v]) => { const i = key.indexOf('\t'); return [key.slice(0, i), key.slice(i + 1), e.h, e.at, 0, v]; });
    await sendItems(wire);
  }
  async function leaderTomb(list) {
    if (!IDX) return;
    const wire = [], up = [];
    for (const { c, k } of list) {
      const key = c + '\t' + k, e = IDX.get(key); if (!e || e.del) continue;
      const ne = { h: e.h, at: now(), del: 1, o: e.o }; IDX.set(key, ne); up.push([key, ne]); wire.push([c, k, ne.h, ne.at, 1]);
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
    for (const w of items) {
      const [c, k, h, at, del, v] = w; if (!C[c] || typeof k !== 'string') continue;
      const key = c + '\t' + k, e = IDX.get(key);
      if (e && e.h === h && !!e.del === !!del) continue;
      if (!del && C[c].cap && !e) {   // a capped list: only if it would be among the newest kept
        let ci = capI[c]; if (!ci) { ci = capI[c] = { n: 0, min: Infinity }; for (const [kk, ee] of IDX) if (!ee.del && kk.startsWith(c + '\t')) { ci.n++; if (ee.o < ci.min) ci.min = ee.o; } }
        if (ci.n >= C[c].cap && C[c].ord(v || {}) <= ci.min) continue;
      }
      const win = !e || at > e.at || (at === e.at && (h + (del ? 'x' : '')) > (e.h + (e.del ? 'x' : '')));
      if (!win) continue;
      const ne = { h, at, o: del ? (e ? e.o : 0) : (C[c].ord ? C[c].ord(v || {}) : 0) }; if (del) ne.del = 1;
      IDX.set(key, ne); upI.push([key, ne]);
      if (del) { if (local.has(key)) { trash.push([key, { c, k, v: local.get(key).v, at: now() }]); holdL.push({ c, k, del: 1, key }); } }
      else { upV.push([key, v]); const ad = adOf(c); if (ad) { const L = apply.get(ad) || []; L.push({ c, k, v }); apply.set(ad, L); } }
    }
    // more than 30 removals at once wait for a yes in Settings › Phone and laptop
    if (holdL.length > 30) { await idbPutMany('held', holdL.map(x => [x.key, trash.find(t => t[0] === x.key)[1]])); setState({ held: (await idbKeys('held')).length }); toast(`Your ${other()} removed ${holdL.length} things. Open Settings › Phone and laptop to choose.`); }
    else {
      for (const x of holdL) { const ad = adOf(x.c); if (ad) { const L = apply.get(ad) || []; L.push({ c: x.c, k: x.k, del: 1 }); apply.set(ad, L); } }
      if (trash.length) { await idbPutMany('trash', trash); setState({ trash: (await idbKeys('trash')).length }); }
    }
    capIdx();
    await idbPutMany('idx', upI); await idbPutMany('vals', upV);
    for (const [ad, ch] of apply) {
      const name = Object.keys(AD).find(n => AD[n] === ad);
      applyLocal(ad, ch);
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
  function noteNow(onlyPlaying) {
    if (!cfg()) return;
    let n = null;
    if (window.GTMusic) { const c = GTMusic.cur(); const m = GTMusic.media(); if (c) n = { kind: 'song', tr: slimTr(c), t: m && m.src ? m.currentTime : 0, playing: !!GTMusic.playing(), at: now() }; }
    else { const id = vidHere(), v = vEl(); if (id && /^[\w-]{11}$/.test(id) && v) n = { kind: 'video', id, title: (document.title || '').replace(/\s*[-·|]\s*genretube.*$/i, '').slice(0, 140), t: v.currentTime || 0, playing: !v.paused, dur: v.duration || 0, at: now() }; }
    if (n && (!onlyPlaying || n.playing)) lsSet(NOW_K, JSON.stringify(n));
  }
  let nowT = 0;
  const noteSoon = () => { clearTimeout(nowT); nowT = setTimeout(() => noteNow(), 400); };
  for (const e of ['play', 'pause', 'seeked', 'ended', 'loadedmetadata']) document.addEventListener(e, () => noteSoon(), true);
  setInterval(() => { if (!document.hidden) noteNow(true); }, 15e3);
  addEventListener('pagehide', () => noteNow());
  async function nowHere() {
    noteNow();
    const n = jp(lsGet(NOW_K)); if (!n || now() - n.at > 6 * 3600e3) return null;
    if (n.playing) n.t = (n.t || 0) + (now() - n.at) / 1000;
    n.at = now();
    return n;
  }
  function execHere(cmd) {
    const M = window.GTMusic;
    if (cmd.c === 'playsong') { if (!M) return false; M.playOne(cmd.tr, 'From your ' + other()); const m = M.media(); if (cmd.t > 2 && m) m.addEventListener('playing', () => M.seek(cmd.t), { once: true }); return true; }
    if (cmd.c === 'queue') { if (!M) return false; M.addQueue([cmd.tr]); return true; }
    if (M && M.cur()) {
      const m = M.media();
      if (cmd.c === 'toggle') M.toggle(); else if (cmd.c === 'play') { if (!M.playing()) M.toggle(); } else if (cmd.c === 'pause') { if (M.playing() && m) m.pause(); }
      else if (cmd.c === 'next') M.next(); else if (cmd.c === 'prev') M.prev(); else if (cmd.c === 'seek') M.seek(Math.max(0, cmd.t)); else return false;
      return true;
    }
    const v = vEl(); if (!v || !vidHere()) return false;
    if (cmd.c === 'toggle') { if (v.paused) v.play().catch(() => { }); else v.pause(); }
    else if (cmd.c === 'play') v.play().catch(() => { }); else if (cmd.c === 'pause') v.pause();
    else if (cmd.c === 'seek') v.currentTime = Math.max(0, cmd.t);
    else if (cmd.c === 'next') v.currentTime = Math.min((v.duration || 1e9) - 1, v.currentTime + 10);
    else if (cmd.c === 'prev') v.currentTime = Math.max(0, v.currentTime - 10);
    else return false;
    return true;
  }
  function openSong(tr, t) {
    if (window.GTMusic) { execHere({ c: 'playsong', tr, t }); return; }
    lsSet(GO_K, JSON.stringify({ tr, t, at: now() }));
    location.href = kind() === 'laptop' ? '/music.html' : 'music.html';
  }
  function openVideo(id, t) {
    if (!/^[\w-]{11}$/.test(id || '')) return;
    t = Math.floor(t || 0);
    if (kind() === 'laptop') { const u = 'watch.html#v=' + id + (t ? '&t=' + t : ''); if (window.GT_DESK && GT_DESK.video) GT_DESK.video(u); else location.href = '/' + u; }
    else location.href = 'watch.html?v=' + id + (t ? '&t=' + t : '');
  }
  async function runCmd(cmd) {
    if (!cmd || !cmd.c) return;
    let done = execHere(cmd);
    if (!done && bc) { const rid = Math.random().toString(36).slice(2); done = await new Promise(r => { CMDW.set(rid, r); bc.postMessage({ t: 'cmd', cmd, rid }); setTimeout(() => { if (CMDW.has(rid)) { CMDW.delete(rid); r(false); } }, 700); }); }
    if (!done && cmd.c === 'playsong') { openSong(cmd.tr, cmd.t); done = true; }
    if (!done && cmd.c === 'video') { openVideo(cmd.id, cmd.t); done = true; }
    setTimeout(async () => sendMain({ k: 'now', now: await nowHere() }, true), 900);
  }
  // a song handed over from the other device, waiting for Music to open here
  function takeGo() {
    const g = jp(lsGet(GO_K)); if (!g || !window.GTMusic) return;
    lsDel(GO_K); if (now() - g.at > 120e3 || !g.tr) return;
    execHere({ c: 'playsong', tr: g.tr, t: g.t });
  }

  /* ================= user actions sent from any page (through the leader) ================= */
  async function leaderSendUser(m) {
    if (m.what === 'cmd') { await sendMain({ k: 'cmd', cmd: m.cmd }, true); return; }
    if (m.what === 'ask') { await sendMain({ k: 'ask' }, true); return; }
    if (m.what === 'hi') { await sayHi(0); return; }
    if (m.what === 'unpair') { await sendMain({ k: 'unpair' }, true); return; }
  }
  const userSend = m => { if (isLead) return leaderSendUser(m); tellLeader(Object.assign({ t: 'send' }, m)); return new Promise(r => setTimeout(r, 1500)); };
  function cmd(c) { return userSend({ what: 'cmd', cmd: c }); }
  // ask the other device what it is playing; the answer lands in state().peerNow
  function ask() { const s0 = state().peerNow; userSend({ what: 'ask' }); return new Promise(r => { let n = 0; const iv = setInterval(() => { const p = state().peerNow; if (p && (!s0 || p.rx !== s0.rx)) { clearInterval(iv); r(p); } else if (++n > 24) { clearInterval(iv); r(null); } }, 250); }); }

  /* ================= start and stop ================= */
  let booted = false;
  function boot() {
    if (!cfg()) return;
    if (!booted) { booted = true; hook(); }
    if (isLead || stopLead) return;
    const go = () => becomeLeader().catch(e => { isLead = false; setState({ err: 'offline' }); });
    if (navigator.locks && navigator.locks.request) navigator.locks.request('gt-sync-lead', () => new Promise(res => { stopLead = res; go(); })).catch(() => { });
    else { stopLead = () => { }; go(); }
  }
  function stopAll(fromBc) {
    unhook(); booted = false;
    if (conn && conn.es) conn.es.close(); conn = null; IDX = null; clearInterval(hiT); clearTimeout(scanT);
    if (stopLead) { stopLead(); stopLead = null; } isLead = false;
    if (!fromBc && bc) bc.postMessage({ t: 'stop' });
    paintSoon();
  }
  async function unpair(fromPeer) {
    // tell the other device straight from here (whichever page holds the connection), then stop either way
    const c0 = cfg();
    if (!fromPeer && c0) { try { const k = await mainKeys(c0.S); const parts = await seal(k.key, { k: 'unpair', from: me().id, v: 1 }); await Promise.race([postAll(k.topic, parts, true), new Promise(r => setTimeout(r, 5000))]); } catch (e) { /* it stops here anyway */ } }
    lsDel(CFG_K); lsDel(ST_K);
    stopAll();
    // the index goes; copies before pairing and things removed by the other device stay, so nothing can be lost
    try { await idbClear('idx'); await idbClear('vals'); await idbClear('held'); } catch (e) { /* none */ }
    tellUI();
  }
  addEventListener('storage', e => {
    if (e.key === CFG_K) { if (cfg()) boot(); else stopAll(true); }
    if (e.key === ST_K) paintSoon();
  });

  /* ================= pairing ================= */
  const CODEA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let PAIR = null;   // { code, host, es, key, topic, until, done }
  async function pairSend(p, obj) { const parts = await seal(p.key, Object.assign({ from: me().id }, obj)); await postAll(p.topic, parts, true); }
  async function startPair(host, code) {
    stopPair();
    if (host) { const r = crypto.getRandomValues(new Uint8Array(8)); code = [...r].map(x => CODEA[x % 32]).join(''); }
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!/^[A-Z0-9]{8}$/.test(code)) return { err: 'code' };
    const k = await pairKeys(code), p = PAIR = { code, host, key: k.key, topic: k.topic, until: now() + 10 * 60e3, st: host ? 'wait' : 'join' };
    p.es = listen(p.topic, async msg => {
      if (PAIR !== p) return;
      const o = await unseal(p.key, msg); if (!o || o.from === me().id) return;
      if (host && o.k === 'pair') {
        if (!p.S) p.S = b64(crypto.getRandomValues(new Uint8Array(32)));
        p.peer = { id: o.from, kind: o.kind === 'laptop' ? 'laptop' : 'phone' };
        try { await pairSend(p, { k: 'paired', S: p.S, kind: me().kind }); } catch (e) { return; }
        if (!p.done) await finishPair(p);
      } else if (!host && o.k === 'paired' && o.S && !p.done) {
        p.S = o.S; p.peer = { id: o.from, kind: o.kind === 'laptop' ? 'laptop' : 'phone' };
        await finishPair(p);
      }
    });
    if (!host) {
      await new Promise(r => { p.es.addEventListener('open', r, { once: true }); setTimeout(r, 4000); });
      for (let i = 0; i < 4 && PAIR === p && !p.done; i++) { try { await pairSend(p, { k: 'pair', kind: me().kind }); } catch (e) { /* again */ } await new Promise(r => setTimeout(r, 5000)); }
      if (PAIR === p && !p.done) { p.st = 'none'; paintSoon(); }
    }
    setTimeout(() => { if (PAIR === p && !p.done) { p.st = 'expired'; stopPairEs(p); paintSoon(); } }, 10 * 60e3);
    paintSoon();
    return { code };
  }
  function stopPairEs(p) { if (p && p.es) { p.es.close(); p.es = null; } }
  function stopPair() { if (PAIR) stopPairEs(PAIR); PAIR = null; }
  async function finishPair(p) {
    p.done = true; p.st = 'saving'; paintSoon();
    const old = cfg(); if (old) { await unpair(); }   // a new pairing replaces the old one (asked first in the UI)
    const bk = await backup();   // before anything merges
    lsSet(CFG_K, JSON.stringify({ S: p.S, peer: p.peer, at: now(), bk }));
    setState({ hi: 0, seen: now(), ok: 0, pend: 1, err: '', prog: null, held: 0, peerNow: null });
    try { await idbClear('idx'); await idbClear('vals'); } catch (e) { /* new */ }
    p.st = 'paired';
    // the host keeps listening a minute, in case its answer was lost and the other device asks again
    setTimeout(() => { if (PAIR === p) stopPair(); paintSoon(); }, p.host ? 60e3 : 0);
    if (bc) bc.postMessage({ t: 'start' });
    boot();
    paintSoon();
  }

  /* ================= what the other device removed, and copies ================= */
  async function trashList() { const ks = await idbKeys('trash').catch(() => []), vs = await idbAll('trash').catch(() => []); return ks.map((k, i) => [k, vs[i]]).filter(([, v]) => v && now() - v.at < 30 * DAY); }
  async function putBack(list) {
    // put back as new things here (so they go back to the other device too)
    const by = new Map();
    for (const [, t] of list) { const ad = adOf(t.c); if (!ad) continue; const L = by.get(ad) || []; L.push({ c: t.c, k: t.k, v: t.v }); by.set(ad, L); }
    for (const [ad, ch] of by) applyLocal(ad, ch);
    await idbDelMany('trash', list.map(([k]) => k));
    if (isLead) { for (const [k] of list) { const e = IDX && IDX.get(k); if (e) IDX.delete(k); } await idbDelMany('idx', list.map(([k]) => k)); soonScan(500); }
    else tellLeader({ t: 'dirty', g: 1 });
    setState({ trash: (await idbKeys('trash')).length });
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
    setState({ held: 0, trash: (await idbKeys('trash')).length });
  }
  // everything the index holds that this device's copy lacks, put back here
  async function fillIn() {
    const ks = await idbKeys('idx'), es = await idbAll('idx'), local = readAll(), need = [];
    ks.forEach((k, i) => { if (es[i] && !es[i].del && !local.has(k)) need.push(k); });
    const vals = await Promise.all(need.map(k => idbGet('vals', k).catch(() => null)));
    const by = new Map(); need.forEach((key, i) => { if (vals[i] == null) return; const j = key.indexOf('\t'), c = key.slice(0, j), k = key.slice(j + 1), ad = adOf(c); if (!ad) return; const L = by.get(ad) || []; L.push({ c, k, v: vals[i] }); by.set(ad, L); });
    let n = 0; for (const [ad, ch] of by) { if (applyLocal(ad, ch)) n += ch.length; }
    return n;
  }

  /* ================= the screen: Settings › Phone and laptop ================= */
  const ICO = {
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.6"/><path d="M11 18.5h2"/>',
    laptop: '<rect x="4" y="5" width="16" height="11" rx="1.8"/><path d="M2 19h20"/>',
    chevR: '<path d="m9.5 6 6 6-6 6"/>', chevL: '<path d="m14.5 6-6 6 6 6"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>', pause: '<path d="M8 5h3v14H8zM13 5h3v14h-3z" fill="currentColor" stroke="none"/>',
    next: '<path d="M6 5.5v13l9-6.5z" fill="currentColor" stroke="none"/><path d="M17.5 5.5v13"/>', prev: '<path d="M18 5.5v13l-9-6.5z" fill="currentColor" stroke="none"/><path d="M6.5 5.5v13"/>',
    send: '<path d="M5 12h12M13 7l5 5-5 5"/>', check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'
  };
  const I = (n, cls) => `<svg class="${cls || ''}" viewBox="0 0 24 24" aria-hidden="true">${ICO[n]}</svg>`;
  const ago = t => { if (!t) return 'not yet'; const s = Math.max(0, (now() - t) / 1000); return s < 60 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : s < 86400 ? Math.round(s / 3600) + ' h ago' : Math.round(s / 86400) + ' days ago'; };
  const clock = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function statusLine() {
    const c = cfg(); if (!c) return 'Pair once. The same library and what’s playing, on both';
    const s = state();
    if (s.prog) return `Sending ${s.prog.n} of ${s.prog.of}`;
    if (s.err === 'busy') return 'The relay is busy. Trying again soon';
    if (s.err === 'budget') return 'Paused for today. It picks up tomorrow';
    return `Paired with your ${other(c)} · in step ${ago(s.ok)}`;
  }
  function row(host) {
    const t = 'Phone and laptop', s = esc(statusLine()), ic = I(kind() === 'laptop' ? 'phone' : 'laptop');
    if (host === 'music') return `<div class="opt" data-gtsync="open" style="cursor:pointer"><div class="tx"><b>${t}</b><span>${s}</span></div>${I('chevR', 'i')}</div>`;
    if (host === 'desk') return `<button class="sr" data-gtsync="open"><span class="t"><b>${cfg() ? 'Your ' + esc(other()) : 'Pair with your phone'}</b><small>${cfg() ? s.replace(/^Paired with your [a-z ]+ · /, '') : 'Show a code here, enter it on the phone'}</small></span>${I('chevR', 'go')}</button>`;
    return `<button class="lr" data-gtsync="open"><span class="lr-i">${ic}</span><span class="lr-t">${t}<small>${s}</small></span><span class="lr-v">${I('chevR')}</span></button>`;
  }
  let UI = null;   // { el, view, q, res }
  const CSSURL = (document.currentScript && document.currentScript.src || 'gt-sync.js').replace(/gt-sync\.js.*$/, 'gt-sync.css');
  function open(view) {
    if (!document.getElementById('gtsync-css')) { const l = document.createElement('link'); l.id = 'gtsync-css'; l.rel = 'stylesheet'; l.href = CSSURL; document.head.appendChild(l); }
    if (window.GTMusic && GTMusic.closeSheet) try { GTMusic.closeSheet(); } catch (e) { /* none */ }
    if (!UI) { const el = document.createElement('div'); el.className = 'gts-ov'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Phone and laptop'); document.body.appendChild(el); UI = { el, view: view || 'home' }; document.documentElement.classList.add('gts-lock'); try { history.pushState({ gts: 1 }, ''); } catch (e) { /* file */ } }
    UI.view = view || UI.view || 'home';
    paint();
    if (HANDOFF && cfg() && UI.view === 'home') ask().then(paintSoon);
  }
  function close(fromPop) {
    if (!UI) return; UI.el.remove(); UI = null; document.documentElement.classList.remove('gts-lock');
    if (PAIR && !PAIR.done) stopPair();
    if (!fromPop) try { if (history.state && history.state.gts) history.back(); } catch (e) { /* none */ }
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
  const name = c => `your ${other(c)}`;
  function paint() {
    if (!UI) return;
    const c = cfg(), s = state(), v = UI.view, el = UI.el, oth = c ? other(c) : (kind() === 'laptop' ? 'phone' : 'laptop');
    const top = `<div class="gts-top"><button class="gts-ib" data-gts="close" aria-label="Back">${I('chevL')}</button><b>Phone and laptop</b></div>`;
    let body = '';
    if (!c && !PAIR) {
      body = `<div class="gts-hero"><div class="gts-devs">${I('phone')}<i></i>${I('laptop')}</div>
        <h1>One app on your phone and laptop</h1>
        <p>Pair once. Your library, playlists, follows, history and choices stay the same on both, and what’s playing moves from one to the other at the same second.</p></div>
        <div class="gts-acts"><button class="gts-btn" data-gts="host">Show a pairing code</button><button class="gts-btn g" data-gts="enter">Enter a code</button></div>
        <p class="gts-foot">No account and no server. Changes travel through ntfy.sh, a free open-source relay, locked with a key only your two devices have, so the relay can’t read any of it. A copy of everything here is saved before the first change comes in.</p>`;
    } else if (!c && PAIR && PAIR.host) {
      const st = PAIR.st, cd = PAIR.code;
      body = `<div class="gts-hero"><h1>${st === 'saving' ? 'Saving a copy first' : 'Pairing code'}</h1>
        <p>${st === 'expired' ? 'That code ran out. Make a new one.' : st === 'saving' ? 'Everything on this device is copied before anything changes.' : `On your ${oth}, open Settings › Phone and laptop › Enter a code.`}</p></div>
        ${st === 'expired' ? '' : `<div class="gts-code" aria-label="Code ${cd.split('').join(' ')}"><span>${cd.slice(0, 4)}</span><span>${cd.slice(4)}</span></div>
        <div class="gts-wait"><i class="gts-spin"></i>${st === 'saving' ? 'Saving' : `Waiting for your ${oth}`}</div><p class="gts-foot c">The code works for 10 minutes.</p>`}
        <div class="gts-acts">${st === 'expired' ? '<button class="gts-btn" data-gts="host">Make a new code</button>' : ''}<button class="gts-btn g" data-gts="cancel">Cancel</button></div>`;
    } else if (!c && PAIR) {
      const st = PAIR.st;
      body = `<div class="gts-hero"><h1>${st === 'saving' ? 'Saving a copy first' : 'Enter the code'}</h1><p>${st === 'none' ? `Your ${oth} didn’t answer. Check the code, and keep its pairing screen open.` : st === 'saving' ? 'Everything on this device is copied before anything changes.' : st === 'join' && PAIR.code ? `Looking for your ${oth}` : `It’s on your ${oth}, under Settings › Phone and laptop › Show a pairing code.`}</p></div>
        <form class="gts-in" data-gts="joinf"><input id="gts-code" maxlength="9" placeholder="ABCD 2345" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(PAIR.code ? PAIR.code.slice(0, 4) + ' ' + PAIR.code.slice(4) : '')}"${st === 'join' && PAIR.code ? ' disabled' : ''}><button class="gts-btn" type="submit"${st === 'join' && PAIR.code ? ' disabled' : ''}>${st === 'join' && PAIR.code ? '<i class="gts-spin"></i>' : 'Pair'}</button></form>
        <div class="gts-acts"><button class="gts-btn g" data-gts="cancel">Cancel</button></div>`;
    } else if (v === 'remote') {
      body = remoteHTML(c, s);
    } else {
      const pn = s.peerNow, fresh = pn && now() - (pn.rx || 0) < 15 * 60e3;
      body = `<div class="gts-dev"><span class="gts-di">${I(c.peer.kind === 'laptop' ? 'laptop' : 'phone')}</span><div class="tx"><b>Your ${esc(oth)}</b><span>${esc(statusLine().replace(/^Paired with your [a-z ]+ · /, ''))}</span></div><span class="gts-dot${now() - s.seen < 10 * 60e3 ? ' on' : ''}"></span></div>
        ${s.held ? `<div class="gts-warn"><b>Your ${esc(oth)} removed ${s.held} things</b><p>More than usual at once, so nothing was removed here yet.</p><div class="gts-acts r"><button class="gts-btn g sm" data-gts="keep">Keep them</button><button class="gts-btn sm" data-gts="remove">Remove them here too</button></div></div>` : ''}
        ${HANDOFF ? nowCard(pn, fresh, oth) : ''}
        <div class="gts-list">${HANDOFF ? `
          <button class="gts-row" data-gts="remote"><div class="tx"><b>Control your ${esc(oth)}</b><span>Play, pause, skip and add to its queue</span></div>${I('chevR')}</button>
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
        <p class="gts-foot">Changes travel through ntfy.sh, locked end to end with a key only your two devices have. Removing something by hand removes it on both; nothing is removed because it is missing on one side.</p>`;
    }
    el.innerHTML = `<div class="gts-in0">${top}<div class="gts-body">${body}</div></div>`;
    const inp = el.querySelector('#gts-code'); if (inp && !inp.disabled && document.activeElement !== inp) setTimeout(() => inp.focus(), 50);
  }
  function nowCard(pn, fresh, oth) {
    if (!pn || !fresh) return `<div class="gts-np e"><div class="tx"><small>On your ${esc(oth)}</small><b>Nothing playing</b><span>Open genretube there to see it here.</span></div></div>`;
    const t = pn.playing ? (pn.t || 0) + (now() - pn.rx) / 1000 : pn.t || 0;
    const img = pn.kind === 'song' ? (pn.tr && (pn.tr.th || `https://i.ytimg.com/vi/${pn.tr.id}/hqdefault.jpg`)) : `https://i.ytimg.com/vi/${pn.id}/mqdefault.jpg`;
    const ti = pn.kind === 'song' ? (pn.tr && pn.tr.t) : pn.title, sub = pn.kind === 'song' ? ((pn.tr && pn.tr.a) || []).map(a => a.n).filter(Boolean).join(', ') : 'Video';
    return `<div class="gts-np${pn.kind === 'video' ? ' v' : ''}"><img src="${esc(img)}" alt=""><div class="tx"><small>${pn.playing ? 'Playing' : 'Paused'} on your ${esc(oth)} · ${clock(t)}</small><b>${esc(ti || '')}</b><span>${esc(sub)}</span></div></div>
      <div class="gts-acts"><button class="gts-btn" data-gts="cont">Continue here</button></div>`;
  }
  function remoteHTML(c, s) {
    const pn = s.peerNow, oth = other(c), fresh = pn && now() - (pn.rx || 0) < 15 * 60e3;
    const back = `<button class="gts-link" data-gts="home">${I('chevL')}Phone and laptop</button>`;
    if (!fresh) return `${back}<div class="gts-hero"><h1>Your ${esc(oth)}</h1><p>${now() - s.seen < 10 * 60e3 ? 'Nothing is playing there.' : `Open genretube on your ${esc(oth)} to control it from here.`}</p></div><div class="gts-acts"><button class="gts-btn g" data-gts="ask">Look again</button></div>${addHTML(oth)}`;
    const t = pn.playing ? (pn.t || 0) + (now() - pn.rx) / 1000 : pn.t || 0, d = pn.kind === 'song' ? (pn.tr && pn.tr.d) || 0 : pn.dur || 0;
    const img = pn.kind === 'song' ? (pn.tr && (pn.tr.th || `https://i.ytimg.com/vi/${pn.tr.id}/hqdefault.jpg`)) : `https://i.ytimg.com/vi/${pn.id}/hqdefault.jpg`;
    const ti = pn.kind === 'song' ? (pn.tr && pn.tr.t) : pn.title, sub = pn.kind === 'song' ? ((pn.tr && pn.tr.a) || []).map(a => a.n).filter(Boolean).join(', ') : 'Video';
    return `${back}<div class="gts-rm${pn.kind === 'video' ? ' v' : ''}"><img src="${esc(img)}" alt=""><small>On your ${esc(oth)}</small><b>${esc(ti || '')}</b><span>${esc(sub)}</span>
      <div class="gts-bar"><i style="width:${d ? Math.min(100, t / d * 100) : 0}%"></i></div><div class="gts-tm"><span>${clock(t)}</span><span>${d ? clock(d) : ''}</span></div>
      <div class="gts-ctl"><button class="gts-ib" data-gts="prev" aria-label="${pn.kind === 'video' ? 'Back 10 seconds' : 'Previous'}">${I('prev')}</button><button class="gts-ib big" data-gts="toggle" aria-label="${pn.playing ? 'Pause' : 'Play'}">${I(pn.playing ? 'pause' : 'play')}</button><button class="gts-ib" data-gts="next" aria-label="${pn.kind === 'video' ? 'Forward 10 seconds' : 'Next'}">${I('next')}</button></div></div>
      <div class="gts-acts"><button class="gts-btn g" data-gts="cont">Continue here</button></div>${addHTML(oth)}`;
  }
  function addHTML(oth) {
    return `<h2 class="gts-h">Add to its queue</h2><form class="gts-in" data-gts="addf"><input id="gts-q" placeholder="Search songs" autocomplete="off" value="${esc((UI && UI.q) || '')}"><button class="gts-btn g" type="submit">Search</button></form>
      <div class="gts-res">${(UI && UI.res || []).map((x, i) => `<div class="gts-r"><img src="${esc(x.th || `https://i.ytimg.com/vi/${x.id}/hqdefault.jpg`)}" alt=""><div class="tx"><b>${esc(x.t)}</b><span>${esc((x.a || []).map(a => a.n).join(', '))}</span></div><button class="gts-chip" data-gts="add" data-i="${i}"${x.added ? ' disabled' : ''}>${x.added ? 'Added' : 'Add'}</button></div>`).join('')}</div>`;
  }

  /* ================= the banner when the other device is playing ================= */
  let bannerSeen = '';
  function banner(n) {
    if (!HANDOFF || !n || !n.playing || document.hidden || UI) return;
    const key = (n.kind === 'song' ? n.tr && n.tr.id : n.id) + '';
    if (key === bannerSeen) return;
    const mine = jp(lsGet(NOW_K)); if (mine && mine.playing && now() - mine.at < 60e3) return;   // playing something here already
    bannerSeen = key;
    if (!document.getElementById('gtsync-css')) { const l = document.createElement('link'); l.id = 'gtsync-css'; l.rel = 'stylesheet'; l.href = CSSURL; document.head.appendChild(l); }
    const old = document.querySelector('.gts-ban'); if (old) old.remove();
    const ti = n.kind === 'song' ? n.tr && n.tr.t : n.title, oth = other();
    const b = document.createElement('div'); b.className = 'gts-ban'; b.setAttribute('role', 'status');
    b.innerHTML = `<span class="gts-di">${I(cfg() && cfg().peer.kind === 'laptop' ? 'laptop' : 'phone')}</span><div class="tx"><small>Playing on your ${esc(oth)}</small><b>${esc(ti || '')}</b></div><button class="gts-chip" data-gts="cont">Continue here</button><button class="gts-ib s" data-gts="banx" aria-label="Close">${I('x')}</button>`;
    document.body.appendChild(b);
    setTimeout(() => b.classList.add('on'), 30);
    setTimeout(() => { b.classList.remove('on'); setTimeout(() => b.remove(), 400); }, 14e3);
  }
  function toast(t) {
    try { if (window.GTMusic && GTMusic.toast) { GTMusic.toast(t); return; } } catch (e) { /* below */ }
    const el = document.createElement('div'); el.className = 'gts-toast'; el.textContent = t;
    if (!document.getElementById('gtsync-css')) { const l = document.createElement('link'); l.id = 'gtsync-css'; l.rel = 'stylesheet'; l.href = CSSURL; document.head.appendChild(l); }
    document.body.appendChild(el); setTimeout(() => el.classList.add('on'), 30); setTimeout(() => { el.classList.remove('on'); setTimeout(() => el.remove(), 400); }, 5000);
  }
  async function continueHere() {
    const c = cfg(); if (!c) return;
    let pn = state().peerNow;
    if (!pn || now() - (pn.rx || 0) > 30e3) pn = await ask();
    if (!pn) { toast(`Your ${other(c)} didn’t answer. Open genretube there.`); return; }
    const t = pn.playing ? (pn.t || 0) + (now() - pn.rx) / 1000 : pn.t || 0;
    const b = document.querySelector('.gts-ban'); if (b) b.remove();
    if (UI) close();
    // the other device pauses (its message goes first: opening the song may leave this page)
    await Promise.race([cmd({ c: 'pause' }), new Promise(r => setTimeout(r, 4000))]);
    if (pn.kind === 'song') openSong(pn.tr, t); else openVideo(pn.id, t);
  }
  async function sendHere() {
    const n = await nowHere();
    if (!n) { toast('Nothing is playing here'); return; }
    if (n.kind === 'song') cmd({ c: 'playsong', tr: n.tr, t: n.t }); else cmd({ c: 'video', id: n.id, t: n.t });
    // pause here: it carries on there
    try { if (window.GTMusic && GTMusic.playing()) GTMusic.media().pause(); else { const v = vEl(); if (v) v.pause(); } } catch (e) { /* none */ }
    toast(`Sent to your ${other()}`);
  }

  document.addEventListener('click', async e => {
    const o = e.target.closest('[data-gtsync]'); if (o) { e.preventDefault(); e.stopPropagation(); open('home'); return; }
    const b = e.target.closest('[data-gts]'); if (!b) return;
    const k = b.dataset.gts;
    if (b.type === 'submit' && b.form) return;
    e.preventDefault(); e.stopPropagation();
    if (k === 'close') close();
    else if (k === 'host') await startPair(true);
    else if (k === 'enter') { PAIR = { st: 'code', code: '' }; paint(); }
    else if (k === 'cancel') { stopPair(); paint(); }
    else if (k === 'home') { UI.view = 'home'; paint(); }
    else if (k === 'remote') { UI.view = 'remote'; paint(); ask().then(paintSoon); }
    else if (k === 'ask') { ask().then(paintSoon); }
    else if (k === 'toggle' || k === 'next' || k === 'prev') { cmd({ c: k }); const pn = state().peerNow; if (pn && k === 'toggle') { setState({ peerNow: Object.assign({}, pn, { playing: !pn.playing, t: pn.playing ? (pn.t || 0) + (now() - pn.rx) / 1000 : pn.t, rx: now() }) }); } }
    else if (k === 'cont') continueHere();
    else if (k === 'banx') { const x = document.querySelector('.gts-ban'); if (x) x.remove(); }
    else if (k === 'sendhere') sendHere();
    else if (k === 'hi') { userSend({ what: 'hi' }); toast('Checking'); }
    else if (k === 'add') { const x = UI && UI.res && UI.res[+b.dataset.i]; if (!x) return; cmd({ c: 'queue', tr: slimTr(x) }); x.added = 1; paint(); toast(`Added ${x.t} to the queue on your ${other()}`); }
    else if (k === 'unpair') { if (!await confirmUI(`Unpair your ${other()}?`, 'Both keep everything they have now. They just stop staying in step.', 'Unpair', 1)) return; await unpair(); toast('Unpaired'); paint(); }
    else if (k === 'restore') { const c = cfg(); if (!c || !c.bk) return; if (!await confirmUI('Restore the copy from before pairing?', `From ${new Date(c.bk.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. It puts this device’s library back as it was then, and unpairs. Your ${other(c)} keeps everything it has.`, 'Restore', 1)) return; const key = c.bk.key; await unpair(); if (await restoreBackup(key)) { toast('Restored. Reloading'); setTimeout(() => location.reload(), 800); } else toast('That copy could not be read'); }
    else if (k === 'trash') { const l = await trashList(); if (!l.length) return; if (!await confirmUI(`Put back ${l.length} thing${l.length === 1 ? '' : 's'}?`, `Your ${other()} removed ${l.length === 1 ? 'it' : 'them'}. ${l.length === 1 ? 'It comes' : 'They come'} back on both.`, 'Put back')) return; await putBack(l); toast('Put back'); paint(); }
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
  // the remote's clock moves on by itself
  setInterval(() => { if (UI && UI.view === 'remote' && !document.hidden && document.activeElement && document.activeElement.id !== 'gts-q') paint(); }, 1000);

  /* ================= hooks for the pages ================= */
  window.GTSync = {
    row, open, close, paired: () => !!cfg(), status: statusLine, mount(el) { if (el) el.innerHTML = row('desk'); },
    // for tests and the lead: what is kept in step, read from this device
    _debug: { raw: lsGet, log: DLOG, pair: () => PAIR, readAll, digest: () => IDX && digest(), idx: () => IDX, state, cfg, scan, backup, fillIn, kind, isLead: () => isLead, C }
  };
  // Music: a song handed over waits for GTMusic; then its clock is noted as it plays
  const waitM = setInterval(() => {
    if (!window.GTMusic) return; clearInterval(waitM);
    takeGo();
    const M = window.GTMusic, on = (k, f) => { const prev = M.on[k]; M.on[k] = (...a) => { if (prev) try { prev(...a); } catch (e) { /* theirs */ } f(...a); }; };
    on('change', noteSoon); on('state', noteSoon);
  }, 300);
  setTimeout(() => clearInterval(waitM), 20e3);
  if (cfg()) { if (document.readyState === 'loading') { hook(); booted = true; addEventListener('DOMContentLoaded', boot, { once: true }); } else boot(); }
})();
