/* genretube Music: Bring your music. A playlist or album from a Spotify or YouTube link, or from a file, becomes one of
   your playlists here. A YouTube list is taken as it is. A Spotify song is looked up on YouTube Music, and the few that
   are in doubt are asked about one at a time. Pages: #import (start), #import/now (what is coming in), #import/check
   (one song at a time) and #import/files (which playlists of a file). Built on the approved board design-lab/import. */
'use strict';
(function () {
  const M = window.GTMusic; if (!M) return;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const { esc, ic, enc, j, toast } = M;
  const fold = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const gap = ms => new Promise(res => setTimeout(res, ms + Math.random() * ms * .6));
  const nOf = (n, w) => `${n.toLocaleString('en-US')} ${w}${n === 1 ? '' : 's'}`;

  /* ================= matching ================= */
  // what is coming in: { name, by, cover, src, kind, rows:[{s, c:[candidates], pick, st}], n, busy }; file:1 for the long
  // job, which has its playlist (into) from the start; yt:1 for a YouTube list, where every song is already the right one
  let IMP = null, DONE = null, SL = null, SS = new Set(), LINK = { v: '', err: '', busy: 0 }, CK = null, ALL = false;
  const words = s => fold(s).replace(/\(.*?\)|\[.*?\]|- .*remaster.*|feat\..*|ft\..*/g, ' ').replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(Boolean);
  function score(c, s) {
    const a = new Set(words(s.t)), b = new Set(words(c.t));
    const inter = [...a].filter(x => b.has(x)).length, title = a.size ? inter / Math.max(a.size, Math.min(b.size, a.size + 2)) : 0;
    const sa = s.a.split(/,\s*/).map(fold), ca = (c.a || []).map(x => fold(x.n));
    const artist = sa.some(x => ca.some(y => y && (y.includes(x) || x.includes(y)))) ? 1 : 0;
    const dur = c.d && s.d ? Math.max(0, 1 - Math.abs(c.d - s.d) / 15) : .5;
    return title * .55 + artist * .35 + dur * .1;
  }
  const first = s => s.t + ' ' + s.a.split(/,\s*/)[0];
  const listOf = d => { const seen = new Set(); return [].concat(d.top && d.top.id ? [d.top] : [], d.songs || [], d.videos || []).filter(M.playable).filter(x => !seen.has(x.id) && seen.add(x.id)); };
  async function matchOne(r) {
    r.on = 1;
    try {
      const list = listOf(await j('/api/m/search?f=songs&q=' + enc(first(r.s))))
        .map(x => Object.assign(x, { sc: Math.max(score(x, r.s), r.s.x ? score(x, { t: r.s.a, a: r.s.t, d: 0 }) : 0) })).sort((p, q) => q.sc - p.sc).slice(0, 5);
      r.c = list; r.pick = list[0] && list[0].sc >= .35 ? 0 : -1; r.st = !list[0] ? 'none' : list[0].sc >= .62 ? 'ok' : list[0].sc >= .35 ? 'unsure' : 'none';
    } catch (e) { r.c = []; r.pick = -1; r.st = 'err'; }   // the search itself failed: that's not "not found"
    r.on = 0;
  }
  const got = o => o.rows.reduce((n, r) => n + (r.pick >= 0 ? 1 : 0), 0);
  const pickOf = r => r.pick >= 0 && r.c ? r.c[r.pick] : null;
  const asks = o => o.rows.map((r, i) => i).filter(i => /^(none|unsure|err)$/.test(o.rows[i].st));

  /* ================= the link ================= */
  const LK = /(?:https?:\/\/)?[\w.-]*(?:spotify\.com|spotify\.link|spotify\.app\.link|spoti\.fi|youtube\.com|youtu\.be)\/[^\s"'<>]+|spotify:(?:playlist|album):\w{22}/i;
  const isYt = u => /youtube\.com|youtu\.be/i.test(u);
  const here = () => { const r = M.route(); return r.k === 'import' ? r.a[0] || 'start' : ''; };
  const go = v => { const h = v ? 'import/' + v : 'import'; if (location.hash.slice(1) !== h) location.hash = h; else M.render(); };
  async function paste() {
    let t = '', n = 0;
    try { if (window.GTNative && GTNative.clipLink) { n = 1; t = GTNative.clipLink() || ''; } } catch (e) { n = 0; }
    if (!n) try { t = await navigator.clipboard.readText(); n = 1; } catch (e) { /* not allowed: typed or pasted by hand */ }
    const l = LK.exec(t), i = $('#tgimu'); if (!i) return;
    if (l) { i.value = l[0]; read(l[0]); } else { i.focus(); toast(n ? 'Copy a playlist link first' : 'Paste the link in the box'); }
  }
  async function read(u) {
    if (LINK.busy) return;
    if (!LK.test(u)) { LINK = { v: u, busy: 0, err: 'That is not a Spotify or YouTube link.' }; paint(); return; }
    LINK = { v: u, err: '', busy: 1 }; paint();
    const yt = isYt(u), who = yt ? 'YouTube' : 'Spotify';
    let d = null, er = '';
    try { d = await j((yt ? '/api/m/ylink?u=' : '/api/m/spotify?u=') + enc(u)); } catch (e) { er = String(e && e.message || ''); }
    if (d && !d.tracks.length) er = `That one has no songs ${who} shows publicly`;
    if (!d || er) {
      LINK = { v: u, busy: 0, err: /no public/.test(er) ? er + (yt ? '.' : '. If it\u2019s private, open it from a file.') : /Spotify|YouTube|link|mix/.test(er) ? er.replace(/\.?$/, '.') : `${who} could not be reached. Check your connection.` };
      paint(); return;
    }
    LINK = { v: '', err: '', busy: 0 };
    const long = IMP && IMP.file && IMP.busy, base = { name: d.name, by: d.by, cover: d.cover, src: u, kind: d.kind };
    if (yt) {   // nothing to look up: the songs are YouTube's own
      const o = Object.assign(base, { yt: 1, part: 0, rows: d.tracks.map(x => ({ s: { t: x.t, a: M.an(x), d: x.d || 0 }, c: [x], pick: 0, st: 'ok' })), n: d.tracks.length, busy: false, fresh: 1 });
      if (long) { const p = add(o); toast(`${o.name} is in your Library`); location.hash = 'pl/' + p.id; return; }
      stash(); IMP = o; DONE = null; ALL = false; if (here()) go('now'); return;
    }
    const list = { n: d.name, rows: d.tracks, by: d.by, cover: d.cover, src: u, kind: d.kind };
    if (long) { IMP.q.push(list); jkeep(); toast(`${d.name} comes in after ${IMP.name}`); paint(); return; }
    if (d.tracks.length > 100) { jstart([list]); if (here()) go('now'); return; }   // a long one fills up in its own time
    stash(); IMP = Object.assign(base, { part: d.part, rows: d.tracks.map(s => ({ s, c: null, pick: -1, st: 'wait' })), n: 0, busy: true }); DONE = null; ALL = false;
    if (here()) go('now');
    const Q = IMP.rows.slice(), me = IMP;
    // two at a time, with a pause between: a burst of searches (four at once, back to back) is what gets a connection
    // Google's "Sorry" page, and then every search fails for a while
    await Promise.all(Array.from({ length: 2 }, async () => { while (Q.length && IMP === me) { const r = Q.shift(); me.cur = r; const w = matchOne(r); paint(true); await w; me.n++; if (IMP === me) paint(true); if (Q.length) await gap(450); } }));
    // the ones whose search failed get one more try, slowly, one at a time
    const again = me.rows.filter(r => r.st === 'err');
    if (again.length && IMP === me) { await gap(2500); for (const r of again) { if (IMP !== me) break; await matchOne(r); paint(true); await gap(1100); } }
    if (IMP !== me) return;
    await new Promise(r => setTimeout(r, 450));   // the last cover lands first
    if (IMP === me) { me.busy = false; paint(); if (!here()) toast(`${me.name} is ready in Bring your music`); }
  }

  /* ================= a long playlist, from a link or a file =================
     A link gives the first 100 songs by name and the rest by address: those get their name when their turn comes. A
     private playlist comes as a file (subs-file.js reads it, on the device). Every song is a search on YouTube Music, and
     hundreds at once get a connection refused: a hundred an hour go quickly, the rest one every five or six seconds. The
     playlist is there from the start and fills up. The job is kept on the device, so it carries on the next time Music is
     open. */
  const jst = f => new Promise((ok, no) => { const r = indexedDB.open('gtimp', 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onerror = () => no(r.error);
    r.onsuccess = () => { const d = r.result, t = d.transaction('s', 'readwrite'), q = f(t.objectStore('s')); t.oncomplete = () => { d.close(); ok(q && q.result); }; t.onerror = () => { d.close(); no(t.error); }; }; });
  const jpack = o => ({ v: 1, name: o.name, into: o.into, n: o.n, busy: o.busy, f: o.f, rest: o.rest || 0, who: o.who || '', q: o.q || [], cover: o.cover, by: o.by, src: o.src, kind: o.kind, rows: o.rows.map(r => [r.s, r.st, pickOf(r) ? M.slim(pickOf(r)) : null]) });
  const jkeep = () => { const o = IMP; jst(s => o && o.file ? s.put(jpack(o), 'job') : s.delete('job')).catch(() => { }); };
  // opened again, a song has only the match that was kept: the others are looked up when you ask for them (re)
  const jopen = o => ({ file: 1, name: o.name, into: o.into, n: o.n, busy: o.busy, f: o.f, rest: o.rest, who: o.who, q: o.q || [], cover: o.cover || '', by: o.by || '', kind: o.kind || 'file', src: o.src || '', rows: o.rows.map(([s, st, x]) => ({ s, st, c: x ? [x] : null, pick: x ? 0 : -1, re: st !== 'wait' })) });
  const jpl = o => M.ST.pls.find(p => p.id === o.into);
  const skey = (t, a) => fold(t).trim() + '|' + fold(String(a || '').split(/,\s*/)[0]).trim();
  const inTracks = (p, id) => p.tracks.findIndex(t => t.id === id);
  // into the playlist, after the song that comes before it in the list
  function jput(o, i) {
    const p = jpl(o), x = p && pickOf(o.rows[i]); if (!x || inTracks(p, x.id) >= 0) return;
    let at = 0;
    for (let k = i - 1; k >= 0; k--) { const y = pickOf(o.rows[k]), w = y ? inTracks(p, y.id) : -1; if (w >= 0) { at = w + 1; break; } }
    p.tracks.splice(at, 0, M.slim(x)); p.up = Date.now();
  }
  // another match chosen by hand: the wrong song leaves the playlist
  function jswap(o, i, c) {
    const p = jpl(o), r = o.rows[i], old = pickOf(r);
    if (p && old && !o.rows.some((q, k) => k !== i && pickOf(q) && pickOf(q).id === old.id)) { const w = inTracks(p, old.id); if (w >= 0) p.tracks.splice(w, 1); }
    r.pick = c; if (p) { jput(o, i); p.up = Date.now(); } M.save(); jkeep();
  }
  // a playlist that is in, with songs still to check, when the next one starts: kept, and opened again from the start page
  let OLD = [];
  const asked = o => o.rows.filter(r => /^(none|unsure|err)$/.test(r[1])).length;
  const okeep = () => { const L = OLD; jst(s => s.put(L, 'old')).catch(() => { }); };
  const oback = () => jst(s => s.get('old')).then(L => { if (Array.isArray(L) && !OLD.length) OLD = L.filter(o => o && o.v === 1 && jpl(o)); }).catch(() => { });
  function stash() { const o = IMP; if (!o || !o.file || o.busy || !asks(o).length || !jpl(o)) return; OLD = [Object.assign(jpack(o), { q: [] })].concat(OLD.filter(x => x.into !== o.into)).slice(0, 20); okeep(); }
  function oopen(id) {
    const k = OLD.findIndex(o => o.into === id); if (k < 0) return;
    if (IMP && (IMP.busy || !IMP.file)) { toast(IMP.busy ? `You can check these once ${IMP.name} is in` : `Add ${IMP.name} first`); return; }
    const o = OLD.splice(k, 1)[0]; stash(); IMP = jopen(o); okeep(); jkeep(); DONE = null; ALL = false; go('now');
  }
  const FASTN = 100;
  function jstart(lists) {
    stash();
    const l = lists[0], p = { id: 'p' + Date.now().toString(36), n: l.n, tracks: [], at: Date.now(), up: Date.now(), from: 'spotify', via: l.src ? 'link' : 'file' };
    M.ST.pls.unshift(p); M.save();
    IMP = { file: 1, name: l.n, into: p.id, n: 0, busy: true, f: IMP && IMP.f, q: lists.slice(1), cover: l.cover || '', by: l.by || '', kind: l.kind || 'file', src: l.src || '', rows: l.rows.map(s => ({ s, c: null, pick: -1, st: 'wait' })) };
    DONE = null; ALL = false; jkeep(); paint(); jrun();
  }
  let JR = null;
  async function jrun() {
    const me = IMP; if (!me || !me.file || !me.busy || JR === me) return; JR = me;
    // songs you already have need no search
    const own = new Map(); [M.ST.liked, ...M.ST.pls.map(p => p.tracks)].forEach(l => (l || []).forEach(x => { if (x && x.id && !x.url) { const k = skey(x.t, ((x.a || [])[0] || {}).n); if (!own.has(k)) own.set(k, x); } }));
    let bad = 0, sv = 0, jk = 0;
    const hold = async () => { if (me.rest > Date.now()) { paint(true); while (me.rest > Date.now() && IMP === me) await gap(4000); } };
    const save = end => { const t = Date.now(); if (end || t - sv > 4000) { sv = t; M.save(); } if (end || t - jk > 15000) { jk = t; jkeep(); } };
    const rest = who => { bad = 0; me.rest = Date.now() + 600e3; me.who = who; jkeep(); };
    for (let i = 0; i < me.rows.length && IMP === me; i++) {
      const r = me.rows[i]; if (r.st !== 'wait') continue;
      if (!jpl(me)) { IMP = null; jkeep(); break; }   // the playlist was deleted meanwhile
      if (!r.s.t && r.s.u) {   // known by address only: its name first
        await hold(); await gap(400); if (IMP !== me) break;
        let s = null; try { s = await j('/api/m/spotify?u=' + r.s.u); } catch (e) { /* no answer */ }
        if (IMP !== me) break;
        if (s && s.t) { r.s = { t: s.t, a: s.a, d: s.d }; bad = 0; }
        else {
          r.tries = (r.tries || 0) + 1;
          if (!s && r.tries < 4) { i--; if (++bad >= 3) rest('Spotify'); continue; }
          r.s = { t: 'Song ' + (i + 1), a: 'Spotify didn\u2019t say which', d: 0, no: 1 }; r.c = []; r.st = 'none'; me.n++; save(); paint(true); continue;
        }
        r.tries = 0;
      }
      const had = own.get(skey(r.s.t, r.s.a));
      if (had) { r.c = [had]; r.pick = 0; r.st = 'ok'; r.re = 1; } else {
        await hold(); if (IMP !== me) break;
        if (!me.f || Date.now() - me.f.at > 3600e3) me.f = { at: Date.now(), n: 0 };
        await gap(me.f.n++ < FASTN ? 450 : 4500); if (IMP !== me) break;
        await matchOne(r); if (IMP !== me) break;
        if (r.st === 'err') {   // refused or no connection: the same song again, and after three in a row a rest
          r.tries = (r.tries || 0) + 1;
          if (r.tries < 4) { r.st = 'wait'; i--; if (++bad >= 3) rest('YouTube'); continue; }
        } else bad = 0;
      }
      me.n++; if (r.pick >= 0) jput(me, i);
      save(); paint(true);
    }
    if (JR === me) JR = null;
    if (IMP !== me) return;
    me.busy = false; save(true);
    toast(`${me.name}: ${got(me)} of ${me.rows.length} songs are in`);
    if (me.q.length) jstart(me.q); else paint();
  }
  const waiting = o => {   // minutes left: a hundred an hour quickly, then one every six seconds or so
    const left = o.rows.filter(r => r.st === 'wait').length, fast = Math.max(0, FASTN - (o.f && Date.now() - o.f.at < 3600e3 ? o.f.n : 0));
    return Math.ceil((Math.min(left, fast) * 1.2 + Math.max(0, left - fast) * 6.3) / 60);
  };
  // a job from last time: shown here, and carried on by itself a little after Music opens
  const jback = () => jst(s => s.get('job')).then(o => { if (!o || o.v !== 1 || IMP) return; IMP = jopen(o); paint(); jrun(); }).catch(() => { });
  setTimeout(() => { if (!IMP) jback(); }, 9000);
  addEventListener('pagehide', () => { if (IMP && IMP.file && IMP.busy) jkeep(); });

  /* ================= a file ================= */
  function pickFile() {
    const no = m => toast(m, 5000);
    if (!window.GTImport) { no('Not ready yet. Try again in a second.'); return; }
    window.GTImport.pick(async f => {
      let l; try { l = await window.GTImport.songs(f); } catch (e) { no(e.message || 'That file couldn\u2019t be read.'); return; }
      if (l.length === 1) { bring(l); return; }
      SL = l; SS = new Set(l.map((x, i) => i)); go('files');
    });
  }
  function bring(l) {
    if (IMP && IMP.file && IMP.busy) { IMP.q.push(...l); jkeep(); toast(`${l.length === 1 ? l[0].n + ' comes' : nOf(l.length, 'playlist') + ' come'} in after ${IMP.name}`); }
    else jstart(l);
    go('now');
  }
  // into your Library
  function add(o) {
    const seen = new Set(), tracks = o.rows.map(pickOf).filter(Boolean).map(M.slim).filter(x => !seen.has(x.id) && seen.add(x.id));
    const p = { id: 'p' + Date.now().toString(36), n: o.name, tracks, at: Date.now(), up: Date.now(), from: o.yt ? 'youtube' : 'spotify' };
    M.ST.pls.unshift(p); M.save(); return p;
  }

  /* ================= what you see ================= */
  const SP = '<svg class="im-src" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#1ed760"/><path d="M6 9.1c4-1.2 8.7-.8 12.2 1.2M6.7 12.5c3.3-.9 7-.6 9.9 1.1M7.4 15.7c2.7-.7 5.4-.4 7.7.9" fill="none" stroke="#000" stroke-width="1.7" stroke-linecap="round"/></svg>';
  const YT = '<svg class="im-src" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#ff0033"/><circle cx="12" cy="12" r="6.4" fill="none" stroke="#fff" stroke-width="1.3"/><path d="M10.3 8.900v6.200l5-3.100z" fill="#fff"/></svg>';
  const svg = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const LKI = svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>'), FLI = svg('<path d="M13.500 3.500H7A1.500 1.500 0 0 0 5.500 5v14A1.500 1.500 0 0 0 7 20.500h10a1.500 1.500 0 0 0 1.500-1.500V8.500z"/><path d="M13.500 3.500v5h5"/>');
  const bar = (x, mid, right) => `<div class="im-b"><a class="im-rb press" href="#" data-a="back" aria-label="${x ? 'Close' : 'Back'}">${ic(x ? 'x' : 'chevL')}</a>${mid || '<span class="im-sp"></span>'}${right || ''}</div>`;
  // a cover at the size it's shown: a wall of a thousand full covers is what makes a phone hot
  const cov = (x, px) => { const u = M.art(x) || ''; return esc(u.replace(/=w\d+-h\d+[^&?#]*$/, `=w${px}-h${px}`).replace(/\/(hq|sd|maxres)default\.jpg$/, '/mqdefault.jpg')); };
  const from1 = o => `<p class="im-from">${o.yt ? YT : o.kind === 'file' ? FLI : SP}<span>${o.kind === 'file' ? 'From a file' : `${o.yt ? 'YouTube' : 'Spotify'} ${o.kind === 'album' ? 'album' : 'playlist'}`}${o.q && o.q.length ? ` \u00b7 ${nOf(o.q.length, 'more playlist')} after it` : ''}</span></p>`;
  const wd = () => M.wide();

  // the wall: one square per song, in the playlist's order (over a thousand songs, a square stands for a few)
  const per = o => Math.ceil(o.rows.length / 1000);
  const cellSt = r => r.st === 'wait' ? (r.on ? 'now' : '') : r.st + (r.pick >= 0 && r.c && r.c[r.pick] ? r.c[r.pick].id : '');
  function cell(r, px, cls) {
    const x = pickOf(r);
    if (r.st === 'wait') return r.on ? '<i class="im-now"></i>' : '<i></i>';
    if (r.st === 'out') return '<i></i>';
    if (!x) return '<i class="im-no"></i>';
    return `<i class="${r.st === 'unsure' ? 'im-see' : ''}${cls || ''}"><img src="${cov(x, px)}" alt="" loading="lazy" decoding="async"></i>`;
  }
  function wall(o, big) {
    const k = per(o), L = o.rows.filter((r, i) => i % k === 0), N = L.length, W = wd() ? 400 : Math.min(innerWidth, 900) - 40, H = wd() ? Math.min(300, Math.max(180, innerHeight - 600)) : big ? Math.min(300, Math.max(180, innerHeight - (o.file ? 590 : 540))) : 150;
    const n = Math.max(big ? 5 : 8, Math.ceil(Math.sqrt(N * W / H))), t = W / n, px = t > 30 ? 120 : 60;
    const fr = o.fresh; o.fresh = 0;
    return `<div class="im-wall${t < 20 ? ' im-tiny' : ''}" data-px="${px}" style="--n:${n};--g:${t > 42 ? 5 : t > 28 ? 4 : t > 18 ? 3 : 2}px;--r:${t > 42 ? 9 : t > 28 ? 6 : t > 18 ? 4 : 2.5}px">${L.map((r, i) => fr && i < 120 ? cell(r, px, ' im-in').replace('<i ', `<i style="--d:${i * 12}ms" `) : cell(r, px)).join('')}</div>`;
  }
  // the light behind the page takes the colour of the last cover: two layers that cross-fade, at most every two seconds
  let GA = 0, GC = '';
  const glow = () => `<div class="im-gl" aria-hidden="true"><i class="on" style="${GC ? `--c:${GC}` : ''}"></i><i></i></div>`;
  function light(x, now) {
    if (!x || (!now && Date.now() - GA < 2000)) return; GA = Date.now();
    M.hues(x).then(c => {
      const g = $('.im-gl'); if (!c || !g) return;
      GC = `hsl(${Math.round(c.g[0])} ${Math.round(c.g[1] * 75)}% 36%)`;
      const on = $('.on', g), off = g.children[on === g.children[0] ? 1 : 0]; off.style.setProperty('--c', GC); off.classList.add('on'); on.classList.remove('on');
    });
  }
  const ring = p => `<svg class="im-ring" viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="11"/><circle cx="13" cy="13" r="11" stroke-dasharray="69" stroke-dashoffset="${Math.round(69 * (1 - p))}"/></svg>`;
  const thumb = (cover, tr) => cover ? `<img class="im-ti" src="${esc(cover)}" alt="" loading="lazy">` : tr ? `<img class="im-ti" src="${cov(tr, 120)}" alt="" loading="lazy">` : `<span class="im-ti">${ic('note')}</span>`;

  /* ---- start ---- */
  const jobRow = () => {
    const o = IMP; if (!o) return '';
    const g = got(o), f = o.rows.find(pickOf);
    return `<a class="im-ln press" id="imjob" href="#import/now">${thumb(o.cover, f && pickOf(f))}<span class="im-tx"><b class="one">${esc(o.name)}</b><small class="one">${o.busy ? `${o.file ? g : o.n} of ${nOf(o.rows.length, 'song')} so far` : o.file ? `${nOf(g, 'song')}, ${asks(o).length ? asks(o).length + ' to check' : 'done'}` : `${nOf(g, 'song')}, ready to add`}</small></span>${o.busy ? ring(o.n / Math.max(1, o.rows.length)) : `<span class="im-end">${ic('chevR')}</span>`}</a>`;
  };
  const mark = v => !v ? LKI : isYt(v) ? YT : /spotify|spoti\.fi/i.test(v) ? SP : LKI;
  function startHTML() {
    const L = M.ST.pls.filter(p => /^(spotify|youtube)$/.test(p.from) && !(IMP && IMP.into === p.id)).slice(0, 8);
    return `${bar()}<h1 class="im-h" data-big>Bring your music</h1><p class="im-sub">Playlists and albums, any length.</p>
      <form class="im-f${LINK.v ? ' has' : ''}${LINK.busy ? ' rd' : ''}" id="tgimf"><span class="im-mk">${mark(LINK.v)}</span><input id="tgimu" placeholder="Spotify or YouTube link" aria-label="Spotify or YouTube link" autocomplete="off" autocapitalize="off" spellcheck="false" inputmode="url" enterkeyhint="go" value="${esc(LINK.v)}"${LINK.busy ? ' readonly' : ''}><button class="im-pb w press" type="button" data-tg="ipaste"${LINK.busy ? ' hidden' : ''}>${LINK.v ? 'Go' : 'Paste'}</button></form>
      ${LINK.err ? `<p class="im-err" role="alert">${esc(LINK.err)}</p>` : ''}<p class="im-hint">In Spotify or YouTube: <b>Share</b>, then <b>Copy link</b>.</p>
      <h2 class="im-h2">Or start from</h2>
      <a class="im-ln press" href="#ytsync"><span class="im-ti im-bare">${YT}</span><span class="im-tx"><b class="one">YouTube Music</b><small class="one">Your playlists and liked songs</small></span><span class="im-end">${ic('chevR')}</span></a>
      <button class="im-ln press" data-tg="filepick"><span class="im-ti">${FLI}</span><span class="im-tx"><b class="one">A file</b><small class="one">Private playlists, or many at once</small></span><span class="im-end">${ic('chevR')}</span></button>
      ${IMP || L.length ? `<h2 class="im-h2">Brought over</h2>${jobRow()}${((IMP && IMP.q) || []).map(x => `<div class="im-ln">${thumb(x.cover)}<span class="im-tx"><b class="one">${esc(x.n)}</b><small class="one">${nOf(x.rows.length, 'song')}, next</small></span></div>`).join('')}${L.map(p => { const w = OLD.find(o => o.into === p.id); return w ? `<button class="im-ln press" data-tg="iold" data-v="${esc(p.id)}">${thumb('', p.tracks[0])}<span class="im-tx"><b class="one">${esc(p.n)}</b><small class="one">${nOf(p.tracks.length, 'song')}, ${asked(w)} to check</small></span><span class="im-end"><i class="im-dot"></i>${ic('chevR')}</span></button>` : `<a class="im-ln press" href="#pl/${esc(p.id)}">${thumb('', p.tracks[0])}<span class="im-tx"><b class="one">${esc(p.n)}</b><small class="one">${nOf(p.tracks.length, 'song')}, from ${p.via === 'file' ? 'a file' : p.from === 'youtube' ? 'YouTube' : 'Spotify'}</small></span><span class="im-end">${ic('chevR')}</span></a>`; }).join('')}` : ''}`;
  }

  /* ---- what is coming in ---- */
  const tick = o => { const r = o.cur; return r && r.s.t ? `<div><b class="one">${esc(r.s.t)}</b><small class="one">${esc(r.s.a)}</small></div>` : ''; };
  const restTx = o => o.rest > Date.now() ? `${o.who || 'YouTube'} asked for a short break. Carries on at ${new Date(o.rest).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.` : 'Already in your Library, filling up as you listen. Close the app and it carries on next time.';
  const leftTx = o => { if (o.rest > Date.now()) return ''; const m = waiting(o); return m > 1 ? `About ${m} min` : 'Nearly done'; };
  const chk = o => { const L = asks(o); return L.length && !wd() ? `<a class="im-chk press" href="#import/check"><span class="im-st">${L.slice(0, 4).reverse().map(i => { const x = pickOf(o.rows[i]); return x ? `<img src="${cov(x, 120)}" alt="">` : '<u></u>'; }).join('')}</span><b>Check ${nOf(L.length, 'song')}</b>${ic('chevR')}</a>` : ''; };
  const addB = o => { const n = got(o); return `<button class="im-pb w press" data-tg="impgo"${n ? '' : ' disabled'}>Add ${nOf(n, 'song')}</button>`; };
  const songs = o => {
    const A = o.rows.map((r, i) => [r, i]).filter(([r]) => pickOf(r)), cut = ALL ? A : A.slice(0, 100);
    return A.length ? `<h2 class="im-h2 im-l2">Songs</h2><p class="im-note">${o.yt ? '' : 'Tap a song to pick another version.'}</p>${cut.map(([r, i]) => { const x = pickOf(r); return `<${o.yt ? 'div' : 'button data-tg="fix"'} class="im-ln${o.yt ? '' : ' press'}" data-i="${i}"><img class="im-ti" src="${cov(x, 120)}" alt="" loading="lazy" decoding="async"><span class="im-tx"><b class="one">${esc(x.t)}</b><small class="one">${esc(M.an(x))}</small></span><span class="im-end">${r.st === 'unsure' ? '<i class="im-dot" aria-label="To check"></i>' : ''}${x.d ? M.clock(x.d) : ''}</span></${o.yt ? 'div' : 'button'}>`; }).join('')}${A.length > cut.length ? `<button class="im-pb g press im-all" data-tg="iall">Show all ${A.length.toLocaleString('en-US')}</button>` : ''}` : '';
  };
  function nowHTML(o) {
    const head = `${from1(o)}<h1 class="im-h" data-big>${esc(o.name)}</h1>`, N = o.rows.length;
    if (o.busy && !o.file) return `${glow()}${bar()}<div class="im-two"><div class="im-l">${head}${wall(o, 1)}<div class="im-n"><b id="tgimtx">${o.n.toLocaleString('en-US')}</b><span>of ${nOf(N, 'song')}</span></div><div class="im-tick" id="imtk">${tick(o)}</div><button class="im-pb g press im-w" data-tg="istop">Stop</button></div></div>`;
    if (o.busy) return `${glow()}${bar()}<div class="im-two"><div class="im-l">${head}${wall(o, 1)}<div class="im-n"><b id="tgimtx">${o.n.toLocaleString('en-US')}</b><span>of ${nOf(N, 'song')}</span><span class="im-r" id="tgimrt">${leftTx(o)}</span></div><div id="imck">${chk(o)}</div><p class="im-p" id="imp">${restTx(o)}</p><div class="im-pbs"><button class="im-pb g press" data-tg="filestop">Stop</button><button class="im-pb w press" data-tg="fileopen">Open playlist</button></div></div>${wd() ? `<div class="im-rt" id="imrt">${inline(o)}</div>` : ''}</div>`;
    const acts = o.file ? `<div class="im-pbs"><button class="im-pb g press" data-tg="filedone">Done</button><button class="im-pb w press" data-tg="fileopen">Open playlist</button></div>` : '';
    return `${glow()}${bar()}<div class="im-two"><div class="im-l">${head}${wall(o)}<div class="im-n"><b>${got(o).toLocaleString('en-US')}</b><span>${o.yt ? (got(o) === 1 ? 'song' : 'songs') : `of ${nOf(N, 'song')} found`}</span></div>
      ${o.part ? '<p class="im-p">Spotify only gave the first 100 songs this time. If yours is longer, try again later, or open it from a file.</p>' : ''}${chk(o)}${acts}${!o.file && wd() ? `<div class="im-pbs">${addB(o)}</div>` : ''}</div>
      <div class="im-rt">${wd() ? inline(o) : ''}${songs(o)}</div></div>${!o.file && !wd() ? `<div class="im-pin">${addB(o)}</div>` : ''}`;
  }
  // the laptop has room for every question at once
  const inline = o => { const L = asks(o); return L.length ? `<h2 class="im-h2">Check ${nOf(L.length, 'song')}</h2>${L.slice(0, 12).map(i => q(i, 'row')).join('')}` : ''; };
  const doneHTML = d => {
    const p = M.ST.pls.find(x => x.id === d.id), T = p ? p.tracks : [], seen = new Set(), four = T.filter(x => { const u = M.art(x); return !seen.has(u) && seen.add(u); }).slice(0, 4), own = p && window.GTLib ? GTLib.cov(p, true) : '';
    return `${glow()}${bar(1)}<div class="im-done"><div class="im-cov${own || four.length < 4 ? ' im-one' : ''}">${own ? `<img src="${esc(own)}" alt="">` : (four.length < 4 ? four.slice(0, 1) : four).map(x => `<img src="${cov(x, 300)}" alt="">`).join('')}</div><h1 class="im-h" data-big>${esc(d.n)}</h1><p class="im-sub"><span class="im-ck">${ic('check')}</span>${nOf(T.length, 'song')} in your Library</p>
      <div class="im-pbs"><a class="im-pb g press" href="#pl/${esc(d.id)}">Open</a><button class="im-pb w press" data-tg="iplay">${ic('play', 1)}Play</button></div><button class="im-txb press" data-tg="iagain">Bring another</button></div>`;
  };

  /* ---- one question: which of these is the song? full (its own page), sheet (from the list) and row (on the laptop) ---- */
  const diff = (c, s) => { if (!c.d || !s.d) return ''; const x = c.d - s.d, a = Math.abs(x); return a <= 2 ? 'Same length' : `${a < 60 ? nOf(a, 'second') : M.clock(a)} ${x > 0 ? 'longer' : 'shorter'}`; };
  const opt = (c, k, r) => { const w = diff(c, r.s), on = k === r.pick && /^(ok|fixed)$/.test(r.st); return `<div class="im-op${on ? ' on' : ''}" data-tg="ipick" data-c="${k}" role="button" tabindex="0"><button class="im-cv" data-tg="ihear" data-c="${k}" data-id="${esc(c.id)}" aria-label="Play it"><img src="${cov(c, 226)}" alt=""><svg class="im-pr" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20"/></svg><span class="a">${ic('play', 1)}</span><span class="b">${ic('pause', 1)}</span></button><span class="im-tx"><b>${esc(c.t)}</b><small>${esc([M.an(c), c.d ? M.clock(c.d) : '', c.kind === 'video' ? 'video' : ''].filter(Boolean).join(' \u00b7 '))}</small>${w ? `<em${w === 'Same length' ? ' class="y"' : ''}>${w}</em>` : ''}</span><span class="im-rad">${ic('check')}</span></div>`; };
  function qIn(i, m) {
    const o = IMP, r = o.rows[i], C = r.c || [], none = !C.length && !r.sg, how = r.sg && !C.length ? 'Looking for it' : none ? (r.st === 'err' ? 'Couldn\u2019t search' : 'Not on YouTube Music') : 'Which one is it?';
    const who = [r.s.a, r.s.d ? M.clock(r.s.d) : ''].filter(Boolean).join(' \u00b7 ');
    const form = `<form class="im-sf"><span>${ic('search')}</span><input type="search" enterkeyhint="search" autocomplete="off" placeholder="${none ? 'Search for another version' : 'None of these? Search'}" aria-label="Search" value="${esc(r.q || '')}"></form>`;
    if (m === 'row') return `<div class="im-qh"><b class="one">${esc(r.s.t)}</b><span class="one">${esc(r.s.a)}${none ? ` \u00b7 ${how[0].toLowerCase() + how.slice(1)}` : r.s.d ? ' \u00b7 ' + M.clock(r.s.d) : ''}</span><button data-tg="ileave">Leave it out</button></div>${C.length ? `<div class="im-ch">${C.slice(0, 2).map((c, k) => opt(c, k, r)).join('')}</div>` : ''}${form}`;
    return `<p class="im-from">${o.kind === 'file' ? FLI : SP}<span>${how}</span></p><h1 class="im-h">${esc(r.s.t)}</h1><p class="im-who">${esc(who)}</p><div class="im-ops">${C.map((c, k) => opt(c, k, r)).join('')}${r.sg ? '<p class="im-note">Searching\u2026</p>' : ''}</div>${none ? '' : '<span class="im-push"></span>'}${form}${none ? '<span class="im-push"></span>' : ''}<button class="im-txb press" data-tg="ileave">Leave it out</button>`;
  }
  const q = (i, m) => `<div class="im-q im-${m}" data-i="${i}" data-m="${m}">${qIn(i, m)}</div>`;
  const qDraw = i => { $$(`.im-q[data-i="${i}"]`).forEach(e => { e.innerHTML = qIn(i, e.dataset.m); }); hear(); };
  // nothing to choose from yet (the search failed, or the job was opened again): looked up once
  function qAsk(i) { const r = IMP.rows[i]; if (!r.s.no && !r.sg && (r.re || !r.c || (r.st === 'err' && !r.c.length))) { r.re = 0; search(i, first(r.s), 1); } }
  // the laptop shows the questions all at once: a job opened again has theirs looked up one after another, not in a burst
  let LA = null;
  async function looks(o) {
    if (LA === o || !wd() || o.busy) return; LA = o;
    for (const i of asks(o).slice(0, 12)) {
      if (IMP !== o || here() !== 'now') break;
      const r = o.rows[i], e = $(`.im-q[data-i="${i}"]`); if (!r.re || !e || e.contains(document.activeElement)) continue;
      qAsk(i); await gap(900);
    }
    if (LA === o) LA = null;
  }
  function search(i, t, own) {
    const o = IMP, r = o && o.rows[i]; if (!r || !t) return; r.sg = 1; if (!own) { r.q = t; } qDraw(i);
    j('/api/m/search?f=songs&q=' + enc(t)).then(d => {
      const was = pickOf(r), l = listOf(d).filter(x => !was || x.id !== was.id);
      // the one chosen so far stays first, so nothing changes until you choose
      if (own) l.sort((a, b) => score(b, r.s) - score(a, r.s));
      r.c = (was ? [was] : []).concat(l).slice(0, own ? 5 : 8); r.pick = was ? 0 : -1; if (r.st === 'err') r.st = 'none';
      if (!l.length && !own) toast('Nothing came back. Try other words.');
    }).catch(() => { if (!own) toast('Search could not be reached. Try again in a minute.'); }).then(() => { r.sg = 0; if (IMP === o) qDraw(i); });
  }
  function checkHTML() {
    const L = CK.order;
    return `${glow()}${bar(1, L.length > 14 ? `<span class="im-sp im-cnt">${CK.at + 1} of ${L.length}</span>` : `<span class="im-dash">${L.map((x, k) => `<i class="${k < CK.at ? 'd' : ''}"></i>`).join('')}</span>`, '<button class="im-skip" data-tg="iskip">Skip</button>')}${q(L[CK.at], 'full')}`;
  }
  function next() {
    if (!CK || !IMP) return; CK.at++;
    if (CK.at < CK.order.length) { paint(); scrollTo(0, 0); } else { CK = null; if (here() === 'check') M.back(); }
  }
  function chose(i, k, el) {
    const o = IMP, r = o && o.rows[i], box = el.closest('.im-q'), m = box && box.dataset.m; if (!r || !box || box.dataset.go) return;
    box.dataset.go = 1;
    if (o.file) jswap(o, i, k); else r.pick = k;
    r.st = k < 0 ? 'out' : 'fixed';
    $$('.im-op', box).forEach(e => e.classList.toggle('on', +e.dataset.c === k));
    if (m === 'full') { const d = $$('.im-dash i')[CK ? CK.at : 0]; if (d) d.classList.add('d'); }
    setTimeout(() => { if (IMP !== o) return; if (m === 'full') next(); else { if (m === 'sheet') M.closeSheet(); paint(); } }, k < 0 ? 0 : 400);
  }
  function fix(i) { if (!IMP || !IMP.rows[i]) return; M.sheet(`<div class="imp im-insh">${q(i, 'sheet')}</div>`); qAsk(i); hear(); }

  /* ---- hearing one of them: the real song, through the player; the queue stays ---- */
  let HT = 0;
  function hear() {
    const cur = M.cur(), on = cur && M.playing(), m = M.media(); let any = false;
    $$('.im-cv').forEach(e => { const me = !!on && e.dataset.id === cur.id; any = any || me; e.classList.toggle('on', me); if (me) $('circle', e).style.strokeDashoffset = 126 * (1 - Math.min(1, m.duration ? m.currentTime / m.duration : 0)); });
    if (any && !HT) HT = setInterval(hear, 1000); else if (!any && HT) { clearInterval(HT); HT = 0; }
  }
  for (const k of ['change', 'state']) { const prev = M.on[k]; M.on[k] = (...a) => { if (prev) try { prev(...a); } catch (e) { /* theirs */ } if ($('.im-cv')) hear(); }; }

  /* ---- which playlists of a file ---- */
  const filesHTML = () => `${bar()}<h1 class="im-h" data-big>Which playlists?</h1><p class="im-sub">${SL.length} in this file</p><div class="im-hr"><span></span><button data-tg="ifall">${SS.size === SL.length ? 'Clear' : 'Select all'}</button></div>
    ${SL.map((x, i) => `<button class="im-ln im-nt press" role="checkbox" aria-checked="${SS.has(i)}" data-tg="ifsel" data-i="${i}"><span class="im-tx"><b class="one">${esc(x.n)}</b><small>${nOf(x.rows.length, 'song')}</small></span><span class="im-sel">${ic('check')}</span></button>`).join('')}
    ${SS.size ? `<div class="im-pin"><button class="im-pb w press" data-tg="ifgo">Bring ${nOf(SS.size, 'playlist')}</button></div>` : ''}`;

  /* ---- drawing ---- */
  function paint(small) {
    const box = $('#tgimp'); if (!box) return;
    const v = box.dataset.v, o = IMP;
    if (v === 'start') { if (small) { const r = $('#imjob'); if (r && o) r.outerHTML = jobRow(); } else { const i = $('#tgimu'), f = i && document.activeElement === i; box.innerHTML = startHTML(); if (f && !LINK.busy) $('#tgimu').focus(); } return; }
    if (v === 'now') {
      if (DONE) { box.dataset.s = 'done'; box.innerHTML = doneHTML(DONE); return; }
      if (!o) { box.dataset.v = 'start'; box.innerHTML = startHTML(); return; }
      if (small && o.busy && box.dataset.s === 'busy' + o.name) { step(box, o); return; }
      if (small) return;
      box.dataset.s = (o.busy ? 'busy' : 'ready') + o.name; box.innerHTML = nowHTML(o);
      const k = per(o); box.__st = o.rows.filter((r, i) => i % k === 0).map(cellSt);
      const f = o.rows.find(pickOf); if (f) light(pickOf(f), 1); hear(); looks(o); return;
    }
    if (v === 'check') { if (small) return; box.innerHTML = checkHTML(); const i = CK.order[CK.at], x = (o.rows[i].c || [])[0]; if (x) light(x, 1); qAsk(i); hear(); return; }
    if (v === 'files') box.innerHTML = filesHTML();
  }
  // one more song found: only its square, the number and the line under it
  function step(box, o) {
    const W = $('.im-wall', box), k = per(o), px = +W.dataset.px, st = box.__st; let last = null;
    for (let g = 0; g < st.length; g++) {
      const r = o.rows[g * k], s = cellSt(r); if (s === st[g]) continue; st[g] = s;
      const t = document.createElement('template'); t.innerHTML = cell(r, px, ' im-in'); W.children[g].replaceWith(t.content.firstChild); if (pickOf(r)) last = pickOf(r);
    }
    if (last) light(last);
    $('#tgimtx').textContent = o.n.toLocaleString('en-US');
    if (!o.file) { const k2 = $('#imtk'), h = tick(o); if (k2 && k2.__h !== h) { k2.__h = h; k2.innerHTML = h; } return; }
    const rt = $('#tgimrt'), p = $('#imp'), a = leftTx(o), b = restTx(o), c = $('#imck'), n = asks(o).length;
    if (rt.textContent !== a) rt.textContent = a; if (p.textContent !== b) p.textContent = b;
    if (c && +(c.dataset.n || 0) !== n) { c.dataset.n = n; c.innerHTML = chk(o); const R = $('#imrt'); if (R && !R.contains(document.activeElement)) R.innerHTML = inline(o); }
  }
  function page(tok, main) {
    let v = here(); const o = IMP;
    if (!/^(start|now|check|files)$/.test(v) || (v === 'now' && !o && !DONE) || (v === 'files' && !SL)) v = 'start';
    if (v === 'check' && !(o && asks(o).length)) v = o ? 'now' : 'start';
    if (v === 'start') DONE = null;
    if (v === 'check') { if (!CK || CK.o !== o) CK = { o, order: asks(o), at: 0 }; } else CK = null;
    main.innerHTML = `<div class="imp${v === 'start' || v === 'files' ? ' im-flat' : ''}" id="tgimp" data-v="${v}"></div>`;
    paint();
    if (!window.GTImport && !$('#gtsf')) { const s = document.createElement('script'); s.id = 'gtsf'; s.src = 'subs-file.js'; document.head.appendChild(s); }
    // opened straight on the job's own page: that page, once the kept job is back
    if (!OLD.length) oback().then(() => { if (OLD.length && here() === 'start' && M.live(tok) && document.activeElement !== $('#tgimu')) paint(); });
    if (!o) jback().then(() => { if (IMP && here() === 'now' && M.live(tok)) M.render(); });
  }

  /* ================= input ================= */
  document.addEventListener('submit', e => {
    const f = e.target;
    if (f.id === 'tgimf') { e.preventDefault(); const u = $('#tgimu').value.trim(); if (u) { $('#tgimu').blur(); read(u); } else paste(); }
    else if (f.classList.contains('im-sf')) { e.preventDefault(); const i = $('input', f), t = i.value.trim(), b = f.closest('.im-q'); if (t && b) { i.blur(); search(+b.dataset.i, t); } }
  }, true);
  document.addEventListener('input', e => {
    if (e.target.id !== 'tgimu') return;
    const v = e.target.value.trim(), f = $('#tgimf'), m = $('.im-mk', f), h = mark(v);
    f.classList.toggle('has', !!v); $('[data-tg="ipaste"]', f).textContent = v ? 'Go' : 'Paste'; if (m.__h !== h) { m.__h = h; m.innerHTML = h; }
    if (/^insertFromPaste/.test(e.inputType || '')) { const l = LK.exec(v); if (l) { e.target.blur(); read(l[0]); } }
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-tg]'); if (!b) return;
    const k = b.dataset.tg, box = b.closest('.im-q'), i = box ? +box.dataset.i : +b.dataset.i;
    if (k === 'ipaste') { const v = $('#tgimu').value.trim(); if (v) read(v); else paste(); }
    else if (k === 'filepick') pickFile();
    else if (k === 'fix') fix(i);
    else if (k === 'ihear') { const r = IMP && IMP.rows[i], c = r && r.c && r.c[+b.dataset.c], cur = M.cur(); if (!c) return; if (cur && cur.id === c.id) M.toggle(); else { M.addQueue([c], true); M.next(); } setTimeout(hear, 60); }
    else if (k === 'ipick') chose(i, +b.dataset.c, b);
    else if (k === 'ileave') chose(i, -1, b);
    else if (k === 'iskip') next();
    else if (k === 'iall') { ALL = true; const y = scrollY; paint(); scrollTo(0, y); }
    else if (k === 'impgo') { if (!IMP || IMP.file) return; const p = add(IMP); DONE = { id: p.id, n: p.n }; IMP = null; paint(); scrollTo(0, 0); }
    else if (k === 'iplay') { const p = DONE && M.ST.pls.find(x => x.id === DONE.id); if (p) M.playList(p.tracks, 0, p.n); }
    else if (k === 'iagain') { DONE = null; M.back(); }
    else if (k === 'iold') oopen(b.dataset.v);
    else if (k === 'istop') { IMP = null; M.back(); }
    else if (k === 'fileopen') { if (IMP && IMP.into) location.hash = 'pl/' + IMP.into; }
    else if (k === 'filestop' || k === 'filedone') { const o = IMP; IMP = null; jkeep(); M.save(); if (k === 'filestop' && o) { const p = jpl(o); const n = p ? p.tracks.length : 0; toast(`Stopped. ${nOf(n, 'song')} ${n === 1 ? 'is' : 'are'} in ${o.name}`); } M.back(); }
    else if (k === 'ifsel') { SS.has(i) ? SS.delete(i) : SS.add(i); const y = scrollY; paint(); scrollTo(0, y); }
    else if (k === 'ifall') { SS = SS.size === SL.length ? new Set() : new Set(SL.map((x, n) => n)); paint(); }
    else if (k === 'ifgo') { const l = SL && SL.filter((x, n) => SS.has(n)); if (!l || !l.length) return; SL = null; M.back(); setTimeout(() => bring(l), 90); }
  });
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('im-op')) { e.preventDefault(); e.target.click(); } });

  M.page('import', 'Bring your music', page);
  if (/^#import\b/.test(location.hash)) M.render();
})();
