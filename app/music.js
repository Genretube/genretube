/* genretube Music: Listen Now, Search, Library, albums, artists and Now Playing, on YouTube Music's catalogue
   (android/gt-music.js answers /api/m/*). One <audio> plays songs; Video swaps in the song's official video.
   Everything personal (likes, plays, saved albums, settings) stays in this phone's storage. */
'use strict';
(function () {
  // opened inside Music's own app frame (Video): hand back to the Music around it, never run twice
  try { if (window.parent !== window && parent.document.getElementById('vframe')) return; } catch (e) { /* another site */ }
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const clock = s => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const wide = () => matchMedia('(min-width:900px)').matches;
  const enc = encodeURIComponent;
  const HERE = window.GT_DESKTOP ? 'this computer' : 'this phone', HERE_C = window.GT_DESKTOP ? 'This computer' : 'This phone';
  async function j(u) {
    const r = await fetch(u); let d = null;
    try { d = await r.json(); } catch (e) { /* empty */ }
    if (!r.ok || (d && d.error)) throw new Error((d && d.error) || 'HTTP ' + r.status);
    return d;
  }
  const an = tr => (tr && tr.a || []).map(x => x.n).filter(Boolean).join(', ');
  /* songs kept on the phone (DlService through gt-native.js): they play, with their lyrics, with no connection */
  const CANDL = !!(window.GTNative && GTNative.dlStart);
  const dlNorm = m => Object.assign({}, m, { mb: m.mb != null ? m.mb : Math.round((m.bytes || m.total || 0) / 1e6) });
  let DLS = (() => { try { return CANDL ? (JSON.parse(GTNative.dlList()) || []).map(dlNorm) : []; } catch (e) { return []; } })();
  const dlOf = id => DLS.find(x => x.id === id);
  const isDl = id => { const d = id && dlOf(id); return !!(d && d.state === 'done'); };
  // a station with no logo of its own: its initials on a colour taken from its name
  const mono = tr => {
    let h = 0; for (const c of tr.t || '') h = (h * 31 + c.charCodeAt(0)) % 360;
    const ini = (tr.t || '?').replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
    return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h} 55% 34%)"/><stop offset="1" stop-color="hsl(${(h + 40) % 360} 60% 14%)"/></linearGradient></defs><rect width="300" height="300" fill="url(#g)"/><text x="150" y="150" dy=".35em" text-anchor="middle" font-family="-apple-system,Segoe UI,Roboto,sans-serif" font-size="${ini.length > 1 ? 112 : 136}" font-weight="700" letter-spacing="-4" fill="#fff">${ini.replace(/[<&>]/g, '')}</text></svg>`);
  };
  const art = tr => tr && isDl(tr.id) ? '/dl/' + tr.id + '/thumb.jpg' : (tr && tr.th) || (tr && tr.kind === 'radio' ? mono(tr) : tr && tr.kind === 'chapter' ? 'icons/icon-192.png' : tr && tr.id ? `https://i.ytimg.com/vi/${tr.id}/hqdefault.jpg` : 'icons/icon-192.png');
  const artOut = tr => { const u = art(tr); return /^data:/.test(u) ? '' : u; };   // for the widgets and the lock screen, which can't draw a data: picture
  const frame = tr => tr && tr.id ? `https://i.ytimg.com/vi/${tr.id}/maxresdefault.jpg` : art(tr);
  const slim = tr => tr && Object.assign({ id: tr.id, t: tr.t, a: (tr.a || []).slice(0, 4), al: tr.al || null, d: tr.d || 0, th: tr.th || '', kind: tr.kind || 'song' },
    tr.url ? { url: tr.url } : {}, tr.sh ? { sh: tr.sh } : {}, tr.ln ? { ln: tr.ln } : {}, tr.home ? { home: tr.home } : {});
  const playable = x => x && x.id && /^(song|video|ugc)$/.test(x.kind || 'song');
  // the spoken and the live (GitHub #46: podcasts, audiobooks, world radio): played by the same player, never counted as music
  const TALK = x => !!x && (x.kind === 'episode' || x.kind === 'chapter');
  const LIVE = x => !!x && x.kind === 'radio';
  const NOTSONG = x => TALK(x) || LIVE(x);
  const canPlay = x => playable(x) || (!!x && !!x.id && (x.kind === 'episode' || (/^(chapter|radio)$/.test(x.kind) && !!x.url)));
  const ssrc = u => '/api/stream?u=' + encodeURIComponent(u);
  const plays = x => { const m = /([\d.]+)\s*([KMB]?)/i.exec((x && x.plays) || ''); return m ? +m[1] * ({ K: 1e3, M: 1e6, B: 1e9 }[m[2].toUpperCase()] || 1) : null; };
  const mix = l => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const r = Math.floor(Math.random() * (i + 1)); [l[i], l[r]] = [l[r], l[i]]; } return l; };
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const ACACHE = {};
  const artistOf = id => ACACHE[id] || (ACACHE[id] = j('/api/m/artist/' + id).then(A => Object.assign(A, { id })).catch(e => { delete ACACHE[id]; throw e; }));
  const fansOf = A => { const s = A && (A.shelves || []).find(x => /fans might also like|similar/i.test(x.title)); return s ? s.items.filter(x => x.bid && /^UC/.test(x.bid)) : []; };
  const uniqBid = l => l.filter((x, i) => l.findIndex(y => y.bid === x.bid) === i);
  // Deep cuts: songs under a million plays, from your artists and smaller artists close to them.
  // Obscure: songs in the thousands of plays, from very small artists further out.
  const DIG = { deep: { max: 1e6, aud: 3e6, hops: 2, per: 2, n: 10 }, obscure: { max: 1e5, aud: 2e5, hops: 3, per: 2, n: 12 } };
  async function cutsOf(A, L, take) {
    const quiet = x => { const p = plays(x); return p != null && p < L.max; };
    const ok = x => playable(x) && (x.d || 200) >= 75 && !/\b(intro|interlude|outro|skit|commentary|instrumental|sped up|slowed)\b/i.test(x.t);
    let pool = (A.top || []).filter(x => ok(x) && quiet(x));
    if (pool.length < take) {
      // their albums and EPs: the songs that never became hits
      const albs = (A.shelves || []).filter(s => /^(albums|singles)/i.test(s.title)).flatMap(s => s.items).filter(x => x.bid).slice(0, 3);
      const L2 = await Promise.all(albs.map(x => j('/api/m/album/' + x.bid).then(r => r.tracks || []).catch(() => [])));
      pool = pool.concat(L2.flat().filter(x => ok(x) && quiet(x)));
    }
    pool = pool.filter((x, i, l) => l.findIndex(y => y.id === x.id || y.t.toLowerCase() === x.t.toLowerCase()) === i);
    return mix(pool).slice(0, take).map(x => (x.a || []).length ? x : Object.assign({}, x, { a: [{ n: A.n, id: A.id }] }));
  }
  // a dig takes several rounds of YouTube Music pages, so each one is kept for a while (gt.music.dig) and shown in parts:
  // onPart(list) gets songs as soon as a group of artists is ready, the rest follow while it digs further out
  const DIGK = 'gt.music.dig', DIG_FRESH = 3 * 3600e3, DIG_KEEP = 12 * 3600e3;
  const digStore = () => { try { return JSON.parse(localStorage.getItem(DIGK) || '{}') || {}; } catch (e) { return {}; } };
  function digKeep(key, l) {
    const all = digStore(); all[key] = { at: Date.now(), l: l.map(slim) };
    const keys = Object.keys(all).sort((x, y) => all[y].at - all[x].at); keys.slice(30).forEach(k => delete all[k]);
    try { localStorage.setItem(DIGK, JSON.stringify(all)); } catch (e) { }
  }
  const DIGRUN = {};
  async function digCuts(seeds, level, onPart) {
    const key = level + ':' + seeds.slice(0, 4).join(','), kept = digStore()[key];
    if (kept && kept.l.length && Date.now() - kept.at < DIG_KEEP) {
      const l = mix(kept.l);
      if (onPart) onPart(l);
      if (Date.now() - kept.at > DIG_FRESH && !DIGRUN[key]) digFresh(seeds, level, null).catch(() => { });   // a newer dig for next time
      return l;
    }
    return digFresh(seeds, level, onPart);
  }
  function digFresh(seeds, level, onPart) {
    const key = level + ':' + seeds.slice(0, 4).join(',');
    if (DIGRUN[key]) return onPart ? DIGRUN[key].then(l => { onPart(l); return l; }) : DIGRUN[key];
    return (DIGRUN[key] = dig(seeds, level, onPart).then(l => { if (l.length) digKeep(key, l); return l; }).finally(() => { delete DIGRUN[key]; }));
  }
  async function dig(seeds, level, onPart) {
    const L = DIG[level] || DIG.deep;
    const As = (await Promise.all(seeds.slice(0, 4).map(id => artistOf(id).catch(() => null)))).filter(Boolean);
    const known = new Set([...seeds, ...topArtists(60).map(a => a.id), ...ST.artists.map(a => a.id)]);
    const small = x => { const a = plays(x); return a != null && a <= L.aud && a >= 500; };
    const out = [], parts = [];
    // a group of artists' songs, taken in turns so no one artist comes twice in a row
    const put = lists => { const add = []; for (let i = 0; i < 3; i++) for (const l of mix(lists)) if (l[i] && !out.some(y => y.id === l[i].id) && !add.some(y => y.id === l[i].id)) add.push(l[i]);
      if (!add.length) return; out.push(...add); if (onPart) try { onPart(add); } catch (e) { } };
    const group = ps => { if (ps.length) parts.push(Promise.all(ps).then(put)); };
    // deep cuts: your artist's own quiet songs come first
    if (level === 'deep') group(As.map(A => cutsOf(A, L, 3).catch(() => [])));
    // walk out from your artists, a step at a time, always toward the smaller ones; each step's small artists are
    // asked for their songs at once, while the walk goes on
    let ring = As, found = [], picked = 0; const pk = new Set();
    for (let h = 0; h < L.hops && ring.length; h++) {
      const next = uniqBid(ring.flatMap(fansOf)).filter(x => !known.has(x.bid) && !found.some(y => y.bid === x.bid));
      found = found.concat(next);
      const room = h === L.hops - 1 ? L.n - picked : Math.ceil(L.n / L.hops), take = mix(next.filter(small)).sort((a, b) => plays(a) - plays(b)).slice(0, Math.max(0, room));
      picked += take.length; take.forEach(x => pk.add(x.bid));
      group(take.map(x => artistOf(x.bid).then(A => cutsOf(A, L, L.per)).catch(() => [])));
      const step = next.filter(x => plays(x) != null).sort((a, b) => plays(a) - plays(b)).slice(0, 4);
      if (h < L.hops - 1) ring = (await Promise.all(step.map(x => artistOf(x.bid).catch(() => null)))).filter(Boolean);
    }
    // the walk ended early or found few small artists on a step: the smallest others it did find
    if (picked < L.n) { const more = mix(found.filter(x => small(x) && !pk.has(x.bid))).sort((a, b) => plays(a) - plays(b)).slice(0, L.n - picked);
      group(more.map(x => artistOf(x.bid).then(A => cutsOf(A, L, L.per)).catch(() => []))); }
    await Promise.all(parts);
    return out;
  }
  // an artist's songs: YouTube Music's "Songs" list for them, most played first
  async function songsOf(id) {
    const A = await artistOf(id);
    if (!A.topMore) return { A, all: (A.top || []).filter(playable) };
    try { const S = await j('/api/m/album/' + A.topMore); const all = (S.tracks || []).filter(x => playable(x) && (x.a || []).some(y => y.id === id || y.n === A.n)); return { A, all: all.length ? all : (A.top || []).filter(playable) }; }
    catch (e) { return { A, all: (A.top || []).filter(playable) }; }
  }
  // the artists you play most (plays count most, then recent plays and the artists you follow)
  function topArtists(n) {
    const by = {}, add = (a, w) => { if (!a || !a.id) return; (by[a.id] = by[a.id] || { id: a.id, n: a.n, c: 0 }).c += w; };
    for (const p of Object.values(ST.plays)) add((p.tr.a || [])[0], p.n);
    ST.recent.slice(0, 30).forEach(r => add((r.a || [])[0], .5));
    ST.artists.forEach(a => add(a, 1));
    const W = [.25, .5, 1, 2, 4];
    return Object.values(by).filter(a => !rested(a.id)).map(a => Object.assign(a, { c: a.c * W[((ST.boost || {})[a.id] || 0) + 2] })).sort((x, y) => y.c - x.c).slice(0, n);
  }

  // an artist you asked to rest: left out of mixes and radios until the date
  // never play (ST.never, undone in Music settings): left out the same way, for good
  const rested = id => { if (id && ST.never && ST.never[id]) return true; const r = ST.rest && ST.rest[id]; return !!(r && r.until > Date.now()); };
  const notRested = x => !rested(((x && x.a) || [])[0] && x.a[0].id);
  // Not for me: a song you never want offered again. It leaves what's coming and every mix made here; albums and playlists keep it
  const nope = id => !!(id && ST.no && ST.no.includes(id));

  /* ================= saved state ================= */
  const K = 'gt.music.v1', KS = 'gt.music.set';
  const load = (k, d) => { try { return Object.assign(d, JSON.parse(localStorage.getItem(k) || 'null') || {}); } catch (e) { return d; } };
  const ST = load(K, { cur: null, t: 0, queue: [], radio: [], gone: [], hist: [], from: '', liked: [], recent: [], plays: {}, mins: 0, albums: [], artists: [], lmode: 'orig', shuf: false, rep: false, auto: true, left: {}, pls: [], genres: [], log: [], days: {}, rmode: 'similar', g: '' });
  if (ST.rep === true) ST.rep = 2;   // it was one state (this song); now off, all, this song
  if (ST.logv !== 1) {
    const dk = dayKey(), logged = {};
    const sum = Object.values(ST.days).reduce((s, v) => s + v, 0);
    if (ST.mins > sum) ST.days[dk] = (ST.days[dk] || 0) + (ST.mins - sum);
    ST.log.forEach(l => { logged[l.id] = (logged[l.id] || 0) + 1; });
    for (const p of Object.values(ST.plays)) { const a0 = (p.tr.a || [])[0] || {}; for (let n = logged[p.tr.id] || 0; n < p.n; n++) ST.log.unshift({ id: p.tr.id, t: p.tr.t, a: a0.n || '', ai: a0.id || '', at: Date.now() - 1000, g: '' }); }
    ST.logv = 1;
  }
  const SET = load(KS, { slow: true, eightd: true, aicov: true, aiart: true, aiok: [], juke: true, covers: false, ytm: false, lb: '', lbUser: '', q: 'high', qm: 'normal', trans: true, tint: 'soft', np: 'ambient', seek: 'wavy', skin: 'genretube', eqOn: false, eq: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], eqp: 'flat', level: true, skipq: false, fadep: true, xf: 0, xfalb: true, speed: 1, semi: 0, lockp: false, verb: false });
  let saveT = 0;
  const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { ST.t = media() ? media().currentTime || ST.t : ST.t; localStorage.setItem(K, JSON.stringify(ST)); } catch (e) { /* full */ } }, 300); };
  const saveSet = () => { try { localStorage.setItem(KS, JSON.stringify(SET)); } catch (e) { /* full */ } };
  const keepState = () => { try { ST.t = media() ? media().currentTime : ST.t; localStorage.setItem(K, JSON.stringify(ST)); } catch (e) { /* full */ } };
  addEventListener('pagehide', keepState);
  // the re-uploads left out this week, by id, so the footnote counts each once
  function leftOut(list) {
    const wk = Math.floor(Date.now() / 6048e5);
    if (ST.left.wk !== wk) ST.left = { wk, ids: [] };
    for (const x of list || []) if (x && x.id && !ST.left.ids.includes(x.id)) { ST.left.ids.push(x.id); if (x.ai) ST.left.ai = (ST.left.ai || 0) + 1; }
    if (ST.left.ids.length > 2000) ST.left.ids = ST.left.ids.slice(-2000);
    save();
  }
  const isLiked = id => ST.liked.some(x => x.id === id);
  const loved = tr => !tr ? false : LIVE(tr) ? (ST.stations || []).some(x => x.id === tr.id) : tr.kind === 'episode' ? (ST.eps || []).some(x => x.id === tr.id) : tr.kind === 'chapter' ? !!tr.sh && (ST.books || []).some(x => String(x.lv) === String(tr.sh.id)) : isLiked(tr.id);

  /* ================= icons ================= */
  const P = {
    listen: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', listenIn: 'M10 8.6v6.8l5.4-3.4z',
    search: 'M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM15.5 15.5l5 5', studio: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4',
    library: 'M4.5 4v16M9 4v16M13.4 4.6l5.4 15.2',
    play: 'M7 4.9v14.2c0 .8.9 1.3 1.6.9l11-7.1a1 1 0 0 0 0-1.8l-11-7.1C7.9 3.6 7 4.1 7 4.9z',
    pause: 'M6.5 4.5h3.6a.9.9 0 0 1 .9.9v13.2a.9.9 0 0 1-.9.9H6.5a.9.9 0 0 1-.9-.9V5.4a.9.9 0 0 1 .9-.9zM13.9 4.5h3.6a.9.9 0 0 1 .9.9v13.2a.9.9 0 0 1-.9.9h-3.6a.9.9 0 0 1-.9-.9V5.4a.9.9 0 0 1 .9-.9z',
    next: 'M2.8 6.4v11.2c0 .7.8 1.1 1.4.7l7.6-5.6v4.9c0 .7.8 1.1 1.4.7l8-5.6a.9.9 0 0 0 0-1.4l-8-5.6c-.6-.4-1.4 0-1.4.7v4.9L4.2 5.7c-.6-.4-1.4 0-1.4.7z',
    prev: 'M21.2 6.4v11.2c0 .7-.8 1.1-1.4.7l-7.6-5.6v4.9c0 .7-.8 1.1-1.4.7l-8-5.6a.9.9 0 0 1 0-1.4l8-5.6c.6-.4 1.4 0 1.4.7v4.9l7.6-5.6c.6-.4 1.4 0 1.4.7z',
    heart: 'M12 20.2s-7.6-4.6-7.6-10.4A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.6 2.8c0 5.8-7.6 10.4-7.6 10.4z',
    more: 'M5.5 12h.01M12 12h.01M18.5 12h.01',
    lyrics: 'M4.5 5h15a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H10l-4.5 3.5v-3.5h-1a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM9 9.3v2.4M9 9.3h1.6M14 9.3v2.4M14 9.3h1.6',
    queue: 'M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01', pnext: 'M4.5 5.2v5.6l4.6-2.8zM13 6.5h7M13 10.5h7M4.5 15h15.5M4.5 19h15.5', minus: 'M6 12h12',
    shuffle: 'M3 7h3.4c2 0 3.3.9 4.4 2.7l2.4 4.6c1 1.8 2.4 2.7 4.4 2.7H21M18.2 14.2 21 17l-2.8 2.8M3 17h3.4c1.3 0 2.3-.4 3.1-1.1M14.5 8.1c.8-.7 1.8-1.1 3.1-1.1H21M18.2 4.2 21 7l-2.8 2.8',
    repeat: 'M17 3l3 3-3 3M4 11.5V10a4 4 0 0 1 4-4h12M7 21l-3-3 3-3M20 12.5V14a4 4 0 0 1-4 4H4',
    inf: 'M7.6 15.4c2.5 0 4.4-3.4 4.4-3.4s1.9-3.4 4.4-3.4a3.4 3.4 0 0 1 0 6.8c-2.5 0-4.4-3.4-4.4-3.4S10.1 8.6 7.6 8.6a3.4 3.4 0 0 0 0 6.8z',
    moon: 'M20 14.6A8 8 0 1 1 9.4 4a6.4 6.4 0 0 0 10.6 10.6z',
    hph: 'M4 15v-3a8 8 0 0 1 16 0v3M4 15h3v5H5a1 1 0 0 1-1-1v-4zM20 15h-3v5h2a1 1 0 0 0 1-1v-4z',
    chevR: 'M9.5 5.5 16 12l-6.5 6.5', chevL: 'M14.5 5.5 8 12l6.5 6.5', chevD: 'M5.5 9.5 12 16l6.5-6.5',
    x: 'M6 6l12 12M18 6 6 18', plus: 'M12 5v14M5 12h14', check: 'M5 12.5l4.5 4.5L19 7.5',
    spkLo: 'M4 9.5h3l4-3.5v12l-4-3.5H4z', spkHi: 'M4 9.5h3l4-3.5v12l-4-3.5H4zM15 9a4 4 0 0 1 0 6M17.6 6.5a7.5 7.5 0 0 1 0 11',
    expand: 'M14.5 4H20v5.5M9.5 20H4v-5.5M20 4l-6.5 6.5M4 20l6.5-6.5',
    grip: 'M5 9h14M5 15h14',
    down: 'M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14',
    album: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c1.1-3.6 4-5.5 7.5-5.5s6.4 1.9 7.5 5.5',
    note: 'M9 18V6.2l10.5-2.4v11.7M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19.5 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
    clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
    pban: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c1.1-3.6 4-5.5 7.5-5.5s6.4 1.9 7.5 5.5M3.5 3.5l17 17',
    chart: 'M5 20V11M10 20V4M15 20v-7M20 20V8', grid: 'M4.5 4.5h6v6h-6zM13.5 4.5h6v6h-6zM4.5 13.5h6v6h-6zM13.5 13.5h6v6h-6z',
    hist: 'M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4',
    eq: 'M6 4v6M6 14v6M12 4v2M12 10v10M18 4v10M18 18v2M4 12h4M10 8h4M16 16h4',
    inbox: 'M12 3.5v10M8 9.5l4 4 4-4M4.5 13.5v4a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-4',
    sync: 'M19.5 8.5A8 8 0 0 0 5.2 7M4.5 3.5V7.5h4M4.5 15.5A8 8 0 0 0 18.8 17M19.5 20.5v-4h-4',
    brush: 'M14.5 4.5l5 5L10 19l-5.5 1 1-5.5zM12.5 6.5l5 5',
    share: 'M12 3v12M7.5 7.5 12 3l4.5 4.5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6',
    users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.8-3.3 3.3-5 6.5-5s5.7 1.7 6.5 5M16 4.3a3.5 3.5 0 0 1 0 6.4M18 15.3c1.9.6 3.1 2.2 3.5 4.7',
    mic: 'M12 3.5a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0v-5a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v3.5M9 20.5h6',
    radio: 'M5 9.5h14a1.5 1.5 0 0 1 1.5 1.5v7.5A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5V11A1.5 1.5 0 0 1 5 9.5zM7.5 9.5 17 4.5M15.5 16.8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6.5 13.5h4.5M6.5 16.5h4.5',
    book: 'M3.5 5.8c3-1.2 5.8-.9 8.5 1v13c-2.7-1.9-5.5-2.2-8.5-1zM20.5 5.8c-3-1.2-5.8-.9-8.5 1v13c2.7-1.9 5.5-2.2 8.5-1z',
    rew: 'M5 12.5a7.5 7.5 0 1 0 2.4-5.5M7.5 3v4h4',
    fwd: 'M19 12.5a7.5 7.5 0 1 1-2.4-5.5M16.5 3v4h-4',
    sort: 'M7 4v16M3.5 16.5 7 20l3.5-3.5M17 20V4M13.5 7.5 17 4l3.5 3.5'
  };
  const ic = (k, f, x = '') => `<svg class="i${f ? ' f' : ''}" viewBox="0 0 24 24" aria-hidden="true"${x}><path d="${P[k]}"/></svg>`;
  const SEAL = tip => `<span class="seal" data-tip="${esc(tip)}" aria-label="${esc(tip)}"><svg viewBox="0 0 16 16"><path d="M2.2 12.8 7 3.2l4.8 9.6z" fill="none" stroke="rgba(235,235,245,.62)" stroke-width="1.2" stroke-linejoin="round"/><path d="M8.6 8.4h6.2" stroke="url(#sg)" stroke-width="1.4" stroke-linecap="round"/><defs><linearGradient id="sg" x1="8" x2="15" y1="0" y2="0" gradientUnits="userSpaceOnUse"><stop stop-color="#ff5e5e"/><stop offset=".5" stop-color="#ffd25e"/><stop offset="1" stop-color="#3ea6ff"/></linearGradient></defs></svg></span>`;
  const sealFor = tr => !tr ? '' : tr.kind === 'song' ? SEAL('Official audio') : tr.kind === 'video' ? SEAL('Official video') : '';

  /* ================= colour from the art: the prism ray, the glow under covers ================= */
  const COL = {};
  function hues(tr) {
    const key = tr && (isDl(tr.id) ? 'dl:' + tr.id : tr.th || tr.id);
    if (!key) return Promise.resolve(null);
    if (COL[key]) return Promise.resolve(COL[key]);
    return new Promise(res => {
      const im = new Image();
      im.onload = () => {
        try {
          const c = document.createElement('canvas'); c.width = c.height = 24;
          const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 24, 24);
          const d = x.getImageData(0, 0, 24, 24).data, bins = {};
          for (let i = 0; i < d.length; i += 4) {
            const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, s = mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1));
            if (l < .12 || l > .92) continue;
            let h = 0; if (mx !== mn) { h = mx === r ? ((g - b) / (mx - mn)) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4; h = (h * 60 + 360) % 360; }
            const w = .3 + s, k = Math.round(h / 24) % 15, bin = bins[k] || (bins[k] = { w: 0, h: 0, s: 0 });
            bin.w += w; bin.h += h * w; bin.s += s * w;
          }
          // the three strongest hues, kept light enough to glow on black
          const cols = Object.values(bins).sort((p, q) => q.w - p.w).slice(0, 3).map(b => [b.h / b.w, Math.min(.85, Math.max(.35, b.s / b.w + .15))]);
          while (cols.length < 3) cols.push(cols[0] || [215, .12]);
          const out = cols.map(([h, s]) => `hsl(${Math.round(h)} ${Math.round(s * 100)}% 66%)`);
          COL[key] = { c: out, g: cols[0] };
          res(COL[key]);
        } catch (e) { res(null); }
      };
      im.onerror = () => res(null);
      const u = art(tr).replace(/=w\d+-h\d+[^&?#]*$/, '=w60-h60');
      im.src = /^(\/|data:)/.test(u) ? u : '/api/media?u=' + enc(u);
    });
  }
  function applyArt() {
    const tr = ST.cur;
    hues(tr).then(c => {
      if (!c || ST.cur !== tr) return;
      const st = document.documentElement.style, [h, s] = c.g;
      st.setProperty('--r1', c.c[0]); st.setProperty('--r2', c.c[1]); st.setProperty('--r3', c.c[2]);
      const a = p => `hsla(${Math.round(h)} ${Math.round(s * 100)}% 60% / ${p})`;
      st.setProperty('--artimg', `url("${art(tr).replace(/"/g, '')}")`);
      st.setProperty('--g40', a(.4)); st.setProperty('--g35', a(.35)); st.setProperty('--g20', a(.2)); st.setProperty('--g3', a(.7));
      tint(h, s);
    });
  }
  // Subtle: a glow of the album's colour behind the page. Strong: the whole page in it, darkening down.
  function tint(h, s) {
    const st = document.documentElement.style, cl = document.documentElement.classList, m = SET.tint;
    cl.toggle('tstrong', m === 'strong' && h != null);
    if (h == null || m === 'off') { st.setProperty('--tint', 'transparent'); return; }
    const H = Math.round(h), S = Math.round(Math.min(.75, Math.max(.25, s)) * 100);
    st.setProperty('--tint', `hsla(${H} ${S}% 40% / .55)`);
    st.setProperty('--tintbg', `linear-gradient(180deg,hsl(${H} ${S}% 24%) 0,hsl(${H} ${Math.round(S * .8)}% 13%) 38%,hsl(${H} ${Math.round(S * .6)}% 6%) 75%,#000 100%)`);
  }

  /* ================= playback ================= */
  const au = $('#au');
  let vv = null, vidOn = false, vidId = null, loadTok = 0, listened = 0, lastT = 0, scrobbled = false, nowSent = false, buf = false;
  const media = () => au;
  const playing = () => !media().paused && !media().ended;
  const msrc = u => location.host === 'appassets.androidplatform.net' || u.startsWith('/') ? u : '/api/media?u=' + enc(u);   // the phone adds the CORS headers Web Audio needs; elsewhere the proxy does
  const metered = () => { try { return window.GTNative && GTNative.unmetered ? !GTNative.unmetered() : false; } catch (e) { return false; } };
  function pickAudio(d) {
    const want = metered() ? SET.qm : SET.q;
    const orig = (d.audios && d.audios[0] && d.audios[0].lang) || null;
    let A = ((d.dash && d.dash.audio) || []).filter(a => a.url && (!a.lang || !orig || a.lang === orig));
    if (!A.length) return d.audios && d.audios[0] ? { url: d.audios[0].url, label: d.offline ? 'Downloaded' : '' } : null;
    A.sort((x, y) => y.bw - x.bw);
    let a;
    if (want === 'low') a = A[A.length - 1];
    else if (want === 'normal') a = A.find(x => /mp4/.test(x.mime)) || A[0];
    else a = A.find(x => /webm/.test(x.mime)) || A[0];
    const codec = /opus/.test(a.codecs) ? 'Opus' : /mp4a/.test(a.codecs) ? 'AAC' : a.codecs;
    return { url: a.url, ld: a.ld, label: `${codec} · ${Math.round(a.bw / 1000)} kbps` };
  }
  let qLabel = '';
  async function loadTrack(tr, at, go) {
    const tok = ++loadTok;
    leaveVideo(true);
    au.pause(); buf = true; document.body.classList.add('buf');
    if (!at && TALK(tr)) { const p = (ST.pos || {})[tr.id]; if (p && !p.done && p.t > 15) at = p.t; }   // an episode or chapter goes on from where you left it
    listened = 0; scrobbled = false; nowSent = false; lastT = at || 0;
    if (tr.url) {   // a station or an audiobook chapter: straight from its own server, through the app's stream relay
      qLabel = LIVE(tr) ? (tr.ln || 'Live') : 'LibriVox'; curLd = null;
      au.src = ssrc(tr.url); fxTrack();
      if (at && !LIVE(tr)) au.addEventListener('loadedmetadata', () => { try { au.currentTime = at; } catch (e) { /* not ready */ } }, { once: true });
      if (go) au.play().catch(() => { /* needs a tap */ });
      if (LIVE(tr)) j('/api/m/rclick?u=' + enc(tr.id.slice(2))).catch(() => { });   // the directory counts a listen, so good stations rise
      paintTimes(); return;
    }
    let d;
    try { d = await j('/api/play/' + tr.id); }
    catch (e) {
      if (tok !== loadTok) return;
      buf = false; document.body.classList.remove('buf');
      toast(/YouTube says/.test(e.message) ? e.message : 'This song would not play. Skipping it.');
      if (go) setTimeout(() => { if (tok === loadTok) next(); }, 1500);
      return;
    }
    if (tok !== loadTok) return;
    const a = pickAudio(d);
    if (!a) { toast('No sound for this one. Skipping it.'); if (go) next(); return; }
    qLabel = a.label; curLd = a.ld;
    au.src = msrc(a.url); fxTrack();
    if (at) { const seek = () => { try { au.currentTime = at; } catch (e) { /* not ready */ } }; au.addEventListener('loadedmetadata', seek, { once: true }); }
    if (go) au.play().catch(() => { /* needs a tap */ });
    paintTimes();
    // still not playing after 9 s: the saved stream address may have stopped working (a new network), so ask once for
    // a fresh one instead of waiting out every retry
    if (go) setTimeout(() => {
      if (tok !== loadTok || !buf || au.paused) return;
      const t = au.currentTime || at || 0;
      j('/api/play/' + tr.id + '?fresh=1').then(d2 => { if (tok !== loadTok || !buf) return; const a2 = pickAudio(d2); if (!a2) return; au.src = msrc(a2.url); if (t) au.addEventListener('loadedmetadata', () => { try { au.currentTime = t; } catch (e) { /* not ready */ } }, { once: true }); au.play().catch(() => { }); }).catch(() => { });
    }, 9000);
  }
  au.addEventListener('playing', () => { buf = false; document.body.classList.remove('buf'); if (window.GTFX) GTFX.rise(); });
  au.addEventListener('waiting', () => { buf = true; });
  // a stream address runs out after some hours: ask for a fresh one and carry on from the same place
  let retried = '';
  au.addEventListener('error', () => {
    if (!ST.cur || !au.src) return;
    if (ST.cur.url) {
      buf = false; document.body.classList.remove('buf');
      if (LIVE(ST.cur) && retried !== ST.cur.id) { retried = ST.cur.id; const c = ST.cur; setTimeout(() => { if (ST.cur === c) { au.src = ssrc(c.url); au.play().catch(() => { }); } }, 1500); return; }
      toast(LIVE(ST.cur) ? 'This station is not on air right now. Try another one.' : 'This chapter would not play. Try again in a moment.'); return;
    }
    const at = au.currentTime || ST.t || 0;
    if (retried === ST.cur.id) { toast('This song stopped playing. Skipping it.'); next(); return; }
    retried = ST.cur.id;
    j('/api/play/' + ST.cur.id + '?fresh=1').then(d => { const a = pickAudio(d); if (!a) return; au.src = msrc(a.url); au.addEventListener('loadedmetadata', () => { au.currentTime = at; au.play().catch(() => { }); }, { once: true }); }).catch(() => next());
  });
  ['play', 'pause', 'ended'].forEach(t => au.addEventListener(t, () => { if (t === 'ended') { acc(); onEnded(); } else { if (t === 'play') lastW = performance.now(); sync(); } }));
  // repeat: 0 off, 1 all (the list you played starts again when it ends), 2 this song
  const REPN = () => ST.rep === true ? 2 : +ST.rep || 0;
  const REPT = ['Repeat', 'Repeat all', 'Repeat this song'];
  const repIc = () => REPN() === 2 ? ic('repeat').replace('</svg>', '<text x="12" y="14.6" text-anchor="middle" style="font:700 7.5px/1 system-ui,sans-serif;fill:currentColor;stroke:none">1</text></svg>') : ic('repeat');
  function repCycle() { ST.rep = (REPN() + 1) % 3; save(); paintQueueIfOpen(); sync(); return ['Repeat off', 'Repeat all', 'Repeat this song'][ST.rep]; }
  const LOOPK = 'gt.music.loop';
  const loopSet = l => { try { if (l && l.length) localStorage.setItem(LOOPK, JSON.stringify(l.slice(0, 500).map(slim))); else localStorage.removeItem(LOOPK); } catch (e) { /* full */ } };
  const loopGet = () => { try { return JSON.parse(localStorage.getItem(LOOPK) || '[]') || []; } catch (e) { return []; } };
  function onEnded() {
    if (window.GTMusic && GTMusic.hold) return;   // a Listen together guest: the host says what plays next
    if (LIVE(ST.cur)) { if (Date.now() - liveRe > 20000) { liveRe = Date.now(); au.src = ssrc(ST.cur.url); au.play().catch(() => { }); } else media().pause(); return; }   // the station dropped us: once more
    if (TALK(ST.cur)) { ST.pos = ST.pos || {}; ST.pos[ST.cur.id] = { t: 0, d: ST.cur.d || 0, at: Date.now(), done: true, tr: slim(ST.cur) }; save(); }
    if (REPN() === 2) { media().currentTime = 0; media().play().catch(() => { }); return; }
    const n = ST.queue[0] || ST.radio[0];
    if (sleepEnd === 'song' || (sleepEnd === 'album' && !(n && sameAlb(ST.cur, n)))) { sleepOff(); toast('Sleep timer: stopped'); return; }
    next();
  }
  let liveRe = 0, pausedAt = 0;
  au.addEventListener('pause', () => { pausedAt = Date.now(); });
  const sameAlb = (x, y) => !!(x && y && x.al && y.al && (x.al.id ? x.al.id === y.al.id : x.al.n === y.al.n));

  function setCur(tr, from) {
    waitRadio = false;   // a song was picked: nothing waits to play on by itself
    if (ST.cur && ST.cur.id !== tr.id) { ST.hist.unshift(ST.cur); ST.hist = ST.hist.slice(0, 50); }
    ST.cur = slim(tr); ST.t = 0; if (from != null) ST.from = from;
    if (!NOTSONG(tr)) ST.recent = [ST.cur].concat(ST.recent.filter(x => x.id !== tr.id)).slice(0, 60);
    else if (LIVE(tr)) ST.rrec = [ST.cur].concat((ST.rrec || []).filter(x => x.id !== tr.id)).slice(0, 12);
    LY = null; retried = '';
    save();
  }
  // play one song: the radio after it is YouTube Music's own, with re-uploads taken out
  function playOne(tr, from) {
    setCur(tr, from || 'Listen Now');
    ST.queue = []; ST.radio = []; ST.gone = []; loopSet(null);
    loadTrack(ST.cur, 0, true); changed(); fillRadio(true);
  }
  // play from a list (an album, Liked songs, an artist's top songs): the rest of it is the queue
  function playList(list, i, from, shuffle) {
    list = list.filter(canPlay); ST.fromK = '';
    if (!list.length) return;
    if (shuffle) { list = list.slice(); for (let k = list.length - 1; k > 0; k--) { const r = Math.floor(Math.random() * (k + 1));[list[k], list[r]] = [list[r], list[k]]; } i = 0; }
    setCur(list[i], from);
    ST.queue = list.slice(i + 1).map(slim); ST.radio = []; ST.gone = []; ST.shuf = !!shuffle; loopSet(list);
    loadTrack(ST.cur, 0, true); changed();
    if (ST.queue.length < 3) fillRadio(true);
  }
  let radioBusy = false, waitRadio = false;
  async function fillRadio(fresh) {
    if (!ST.auto || radioBusy || !ST.cur || NOTSONG(ST.cur)) return;
    const seed = ST.queue.length ? ST.queue[ST.queue.length - 1] : ST.cur;
    radioBusy = true;
    try {
      const have = new Set([ST.cur.id, ...ST.queue.map(x => x.id), ...ST.radio.map(x => x.id), ...ST.hist.slice(0, 20).map(x => x.id)]);
      const a0 = (ST.cur.a || []).find(x => x.id);
      if (ST.rmode !== 'similar' && a0) {
        // deep cuts and obscure come in parts: the first songs are in the queue while it digs further out
        let first = fresh, n = 0; const mode = ST.rmode;
        const part = l => {
          if (ST.rmode !== mode) return;
          const add = l.filter(x => !have.has(x.id) && notRested(x) && !nope(x.id)).slice(0, 40 - n).map(slim); if (!add.length) return;
          add.forEach(x => have.add(x.id)); n += add.length;
          ST.radio = (first ? [] : ST.radio).concat(add).slice(0, 60); if (first) { ST.gone = []; first = false; }
          save(); if (isNP()) renderNP(); else paintQueueIfOpen();
          if (waitRadio) { waitRadio = false; next(); }   // the queue ran out while it was digging: play on
        };
        if (mode === 'artist') part(mix((await songsOf(a0.id)).all));
        else part(await digCuts([a0.id], mode, part));
        radioBusy = false; return;
      }
      const d = await j(`/api/m/next/${seed.id}?audio=1`);
      const add = d.tracks.filter(x => playable(x) && !have.has(x.id) && notRested(x) && !nope(x.id)).map(slim);
      ST.radio = (fresh ? [] : ST.radio).concat(add).slice(0, 60);
      ST.gone = (fresh ? [] : ST.gone).concat(d.gone || []).slice(0, 20);
      leftOut(d.gone);
      if (d.lyrics && seed.id === ST.cur.id) { LYB = d.lyrics; if (LY && LY.none && LY.id === seed.id) { LY = null; getLyrics(); } }
      save(); if (isNP()) renderNP(); else paintQueueIfOpen();
    } catch (e) { /* no radio this time: the queue still plays */ }
    radioBusy = false;
  }
  function next() {
    if (!ST.queue.length && REPN() === 1) { const L = loopGet(); if (L.length) ST.queue = L; }   // repeat all: the list again, before any radio
    const n = ST.queue.shift() || ST.radio.shift();
    if (!n) { if (ST.auto && !radioBusy) { fillRadio(false).then(() => { if (ST.queue.length || ST.radio.length) next(); }); } else if (radioBusy) waitRadio = true; media().pause(); return; }
    setCur(n); loadTrack(ST.cur, 0, true); changed();
    if (ST.queue.length + ST.radio.length < 5) fillRadio(false);
  }
  function prev(hard) {
    const m = media();
    if (LIVE(ST.cur)) { if (!ST.hist.length) return; hard = true; }
    if ((!hard && m.currentTime > 4) || !ST.hist.length) { m.currentTime = 0; return; }
    const p = ST.hist.shift();
    ST.queue.unshift(ST.cur); ST.cur = p; ST.t = 0; LY = null; save();
    loadTrack(ST.cur, 0, true); changed();
  }
  function toggle() {
    if (!ST.cur) return;
    const m = media();
    if (!m.src) { loadTrack(ST.cur, ST.t, true); return; }
    if (m.paused && LIVE(ST.cur) && Date.now() - pausedAt > 8000) m.src = ssrc(ST.cur.url);   // back to live, not to where it stopped
    const fx = SET.fadep && window.GTFX && GTFX.on;
    if (m.paused) { if (fx) GTFX.snap(0); m.play().then(() => { if (fx) GTFX.fadeTo(1, .35); }).catch(() => { if (fx) GTFX.snap(1); }); }
    else if (fx) GTFX.fadeTo(0, .3).then(() => { m.pause(); GTFX.snap(1); });
    else m.pause();
  }
  // the system's play, pause, next and previous (notification, lock screen, earbuds): gt-native.js sends them here
  window.GT_MUSIC = {
    act(a) {
      if (a === 'play') { if (!playing()) toggle(); } else if (a === 'pause') { if (playing()) media().pause(); }
      else if (a === 'toggle') toggle(); else if (a === 'next') next(); else if (a === 'prev') prev();
      else if (a === 'open') { if (ST.cur && !isNP()) openNP(); }
      else if (a === 'like') { if (ST.cur) { like(ST.cur); const lv = loved(ST.cur); $$('#np [data-a="love"]').forEach(b => { b.classList.toggle('lv', lv); const sv = $('svg', b); if (sv) sv.classList.toggle('f', lv); }); widgetPush(); } }
      else if (a === 'shuf') { ST.shuf = !ST.shuf; if (ST.shuf) { for (let i = ST.queue.length - 1; i > 0; i--) { const r = Math.floor(Math.random() * (i + 1));[ST.queue[i], ST.queue[r]] = [ST.queue[r], ST.queue[i]]; } } save(); paintQueueIfOpen(); sync(); }
      else if (a === 'rep') repCycle();
      else if (a === 'fwd' || a === 'back') { const m = media(); m.currentTime = Math.max(0, m.currentTime + (a === 'back' ? -10 : 10)); }
      else if (a === 'seek') { const m = media(); if (m.src) { m.currentTime = Math.max(0, +arguments[1] || 0); lastT = m.currentTime; lastLine = -2; tick(true); } }
    },
    pos() { const m = media(); if (!ST.cur) return null; return { t: m.src ? m.currentTime || 0 : ST.t || 0, d: (m.duration && isFinite(m.duration) ? m.duration : 0) || ST.cur.d || 0, r: m.playbackRate || 1 }; },
    now() { return ST.cur ? { id: ST.cur.id + (vidOn ? 'v' : ''), t: ST.cur.t, a: an(ST.cur), th: artOut(ST.cur) } : null; }
  };

  // counting plays: half the song or four minutes, whichever comes first (the rule Last.fm and ListenBrainz use)
  // Counted from the player's own clock, not from timer gaps: with the screen off the timers sleep, the player doesn't
  // (GitHub #46, item 52). Whatever the song moved on since last time counts, but never more than the real time that
  // passed, so a jump forward is a seek, not listening. The player's own events call this, so the background counts too.
  let lastW = 0, lastKeep = 0;
  function acc() {
    const m = media(); if (!ST.cur || !m.src) return;
    const t = m.currentTime || 0, w = performance.now();
    if (playing() || m.ended) { const dt = t - lastT, wall = lastW ? (w - lastW) / 1000 * Math.max(.5, m.playbackRate || 1) + .5 : .5; if (dt > 0) count(Math.min(dt, wall)); }
    lastT = t; lastW = w;
    if (document.hidden && w - lastKeep > 20000) { lastKeep = w; keepState(); }
  }
  au.addEventListener('timeupdate', acc);
  au.addEventListener('seeking', () => { lastT = au.currentTime || 0; lastW = performance.now(); });
  function posKeep() {
    const m = media(), d = (isFinite(m.duration) && m.duration) || ST.cur.d || 0, t = m.currentTime || 0;
    ST.pos = ST.pos || {};
    ST.pos[ST.cur.id] = { t: Math.round(t), d: Math.round(d), at: Date.now(), done: d > 60 && t > d - 30, tr: slim(ST.cur) };
    if (ST.cxh) { delete ST.cxh[ST.cur.id]; if (ST.cur.sh) delete ST.cxh[ST.cur.sh.id]; }   // played again: back in Continue listening
    const ks = Object.keys(ST.pos); if (ks.length > 320) ks.sort((a, b) => ST.pos[a].at - ST.pos[b].at).slice(0, ks.length - 300).forEach(k => delete ST.pos[k]);
  }
  function count(dt) {
    if (ST.cur && NOTSONG(ST.cur)) { if (TALK(ST.cur) && dt > 0) posKeep(); return; }
    if (!ST.cur || dt <= 0 || dt > 900) return;
    listened += dt;
    if (!nowSent && listened > 5) { nowSent = true; scrobble('playing_now'); }
    const d = ST.cur.d || media().duration || 0;
    if (!scrobbled && d > 30 && listened >= Math.min(d / 2, 240)) {
      scrobbled = true;
      ST.plays[ST.cur.id] = ST.plays[ST.cur.id] || { n: 0, tr: ST.cur }; ST.plays[ST.cur.id].n++; ST.plays[ST.cur.id].tr = ST.cur;
      const a0 = (ST.cur.a || [])[0] || {};
      ST.log.push({ id: ST.cur.id, t: ST.cur.t, a: a0.n || '', ai: a0.id || '', at: Date.now(), g: ST.g || '' });
      if (ST.log.length > 30000) ST.log = ST.log.slice(-30000);
      scrobble('single'); ytmHistory(ST.cur.id); save();
    }
    ST.mins += dt / 60;
    const dk = dayKey(); ST.days[dk] = (ST.days[dk] || 0) + dt / 60;
  }
  function scrobble(kind) {
    if (!SET.lb || !ST.cur) return;
    const tr = { id: ST.cur.id, t: ST.cur.t, a: (ST.cur.a[0] || {}).n || an(ST.cur), al: ST.cur.al && ST.cur.al.n, d: ST.cur.d, at: Date.now() };
    j('/api/m/lb?b=' + enc(JSON.stringify({ token: SET.lb, kind, tr }))).catch(() => { });
  }
  function ytmHistory(id) { if (SET.ytm) j('/api/m/history/' + id).catch(() => { }); }

  /* ================= video: the song's official video, with its own sound ================= */
  // the picture plays muted on top; its own sound goes through the same <audio> as songs, so the clock, the ray and
  // the lock-screen controls work the same in both. YouTube gives a video's picture and sound apart (no single file).
  async function enterVideo() {
    const tr = ST.cur; if (!tr) return;
    vidOn = true; if (!wide()) PANEL = null; renderNP();
    try {
      let vid = /^(video|ugc|episode)$/.test(tr.kind) ? tr.id : vidId && vidId.for === tr.id ? vidId.id : null;
      if (!vid) { const r = await j(`/api/m/video?t=${enc(tr.t)}&a=${enc((tr.a[0] || {}).n || '')}&d=${tr.d || Math.round(au.duration || 0)}&c=${(tr.a[0] || {}).id || ''}`); vid = r.id; vidId = { for: tr.id, id: vid }; }
      if (!vid) throw new Error('none');
      const d = await j('/api/play/' + vid);
      const qs = (d.qualities || []).filter(q => q.url && q.h <= (metered() ? 480 : 720));
      const q = qs.find(x => x.codec === 'avc1') || qs[0];
      const a = pickAudio(d);
      if (!q || !a) throw new Error('none');
      if (!vidOn || ST.cur !== tr) return;
      const at = au.currentTime || 0, was = !au.paused || true;
      vv = vv || document.createElement('video');
      vv.muted = true; vv.playsInline = true; vv.setAttribute('playsinline', ''); vv.dataset.nopip = '1';
      vv.src = msrc(q.url);
      if (vid !== tr.id) { au.src = msrc(a.url); qLabel = 'Music video'; }
      const seek = () => { try { au.currentTime = Math.min(at, (au.duration || at + 1) - 1); } catch (e) { /* fine */ } };
      if (vid !== tr.id) au.addEventListener('loadedmetadata', seek, { once: true });
      if (was) { au.play().catch(() => { }); vv.play().catch(() => { }); }
      renderNP();
    } catch (e) {
      vidOn = false; renderNP();
      toast('No official video for this song');
    }
  }
  function leaveVideo(silent) {
    if (!vidOn && !(vv && vv.getAttribute('src'))) return;
    vidOn = false;
    if (vv) { vv.pause(); vv.removeAttribute('src'); vv.load(); }
    if (silent) return;
    const tr = ST.cur;
    if (tr && !/^(video|ugc)$/.test(tr.kind)) loadTrack(tr, au.currentTime || 0, !au.paused);   // back to the song's own sound
    renderNP();
  }
  // the picture follows the sound
  function follow() {
    if (!vidOn || !vv || !vv.getAttribute('src')) return;
    if (au.paused !== vv.paused) { if (au.paused) vv.pause(); else vv.play().catch(() => { }); }
    if (vv.readyState >= 2 && Math.abs(vv.currentTime - au.currentTime) > .35) { try { vv.currentTime = au.currentTime; } catch (e) { /* fine */ } }
  }

  /* ================= lyrics ================= */
  let LY = null, LYB = '', lyBusy = '';
  // Lyrics (GitHub #46, item 60): the words show first and the English joins them when it's ready; they stay on the
  // phone for the last 80 songs; once you've used lyrics, the next two songs' are fetched ahead.
  const LYK = 'gt.music.lyr';
  let lyWant = localStorage.getItem('gt.music.lyw') === '1';
  const lyStore = () => { try { return JSON.parse(localStorage.getItem(LYK) || '{}'); } catch (e) { return {}; } };
  function lyKeep(id, d) {
    if (!d || !(d.lines || d.instrumental)) return;
    const s = lyStore(); s[id] = { at: Date.now(), d };
    const ks = Object.keys(s).sort((a, b) => s[b].at - s[a].at); ks.slice(80).forEach(k => delete s[k]);
    for (let i = 1; i <= 4; i++) { try { localStorage.setItem(LYK, JSON.stringify(s)); return; } catch (e) { Object.keys(s).sort((a, b) => s[a].at - s[b].at).slice(0, 15 * i).forEach(k => delete s[k]); } }
  }
  const lyUrl = (tr, b, w) => `/api/m/lyrics/${tr.id}?t=${enc(tr.t)}&a=${enc((tr.a[0] || {}).n || '')}&al=${enc(tr.al ? tr.al.n : '')}&d=${tr.d || 0}&b=${enc(b || '')}${w ? '&w=1' : ''}`;
  async function lyFetch(tr, b, onWords) {
    const s = lyStore()[tr.id];
    let w = s && s.d;
    if (w && (w.done || !w.gloss)) { if (onWords) onWords(w); return w; }
    if (!w) w = await j(lyUrl(tr, b, 1));
    if (onWords) onWords(w);
    if (!w.lines || !w.gloss) { lyKeep(tr.id, w); return w; }
    const f = await j(lyUrl(tr, b)).catch(() => w);
    const full = Object.assign({}, f, { done: !!(f.lines && f.lines.some(l => l[2] || l[3])) });
    lyKeep(tr.id, full);
    return full;
  }
  function lyAhead() { [...ST.queue, ...ST.radio].filter(playable).slice(0, 2).forEach(x => { if (!lyStore()[x.id]) lyFetch(x, '').catch(() => { }); }); }
  async function getLyrics() {
    const tr = ST.cur; if (!tr || (LY && LY.id === tr.id) || lyBusy === tr.id) return;
    if (NOTSONG(tr)) { LY = { id: tr.id, none: true }; return; }
    lyBusy = tr.id;
    if (!lyWant) { lyWant = true; try { localStorage.setItem('gt.music.lyw', '1'); } catch (e) { /* full */ } }
    const show = d => {
      if (ST.cur !== tr || (LY && LY._d === d)) return;
      const had = LY && LY.id === tr.id && Array.isArray(LY.lines);
      LY = Object.assign({ id: tr.id, _d: d }, d);
      widgetLyrics();
      if (isNP()) { const p = had && $('.panel.ly'); if (p) { p.innerHTML = lyricsPanel(); lastLine = -2; tick(true); } else renderNP(); }
    };
    try { show(await lyFetch(tr, LYB, show)); }
    catch (e) { if (ST.cur === tr && !(LY && LY.id === tr.id)) { LY = { id: tr.id, none: true, err: true }; widgetLyrics(); if (isNP()) renderNP(); } }
    lyBusy = '';
    lyAhead();
  }
  const lineText = l => SET.trans && ST.lmode === 'en' && l[3] ? l[3] : ST.lmode === 'rom' && l[2] ? l[2] : l[1];

  /* ================= chrome ================= */
  const ROUTES = [['listen', 'Listen Now', 'listen'], ['studio', 'Studio', 'studio'], ['search', 'Search', 'search'], ['library', 'Library', 'library']];
  const modeSw = () => `<div class="mode" data-mode><button data-video>Video</button><button class="on">Music</button></div>`;
  const listenIc = on => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P.listen}"${on ? ' style="fill:#fff;stroke:#fff"' : ''}/><path d="${P.listenIn}" style="fill:${on ? '#000' : 'currentColor'};stroke:none"/></svg>`;
  function chrome() {
    const r = route().k, tab = /^st-/.test(r) ? 'studio' : /^(album|artist|cat|mood|mix|podcasts|books|show|book|radio)$/.test(r) ? (LASTTAB || 'listen') : /^(liked|recent|albums|artists|stats|downloads|pls|pl|genres)$/.test(r) ? 'library' : r;
    $('#side').innerHTML = `<div class="brand"><img src="icons/icon-192.png" alt="">genretube</div>${modeSw()}
      <nav>${ROUTES.map(([k, n, i]) => `<a href="#${k}"${tab === k ? ' class="on"' : ''}>${k === 'listen' ? listenIc(false) : ic(i)}${n}</a>`).join('')}</nav>
      <div class="eyb">Your library</div>
      <a class="pl" href="#liked"><img src="${esc(ST.liked[0] ? art(ST.liked[0]) : 'icons/icon-192.png')}" alt="">Liked songs</a>
      <a class="pl" href="#recent"><img src="${esc(ST.recent[0] ? art(ST.recent[0]) : 'icons/icon-192.png')}" alt="">Recently played</a>
      ${ST.pls.slice(0, 5).map(p => `<a class="pl" href="#pl/${esc(p.id)}"><img src="${esc(p.tracks[0] ? art(p.tracks[0]) : 'icons/icon-192.png')}" alt="">${esc(p.n)}</a>`).join('')}
      ${ST.albums.slice(0, 5).map(x => `<a class="pl" href="#album/${esc(x.bid)}"><img src="${esc(x.th)}" alt="">${esc(x.t)}</a>`).join('')}
      <div class="sp"></div><button class="set" data-settings><img src="icons/icon-192.png" alt="">Music settings</button>`;
    $('#tabs').innerHTML = ROUTES.map(([k, n, i]) => `<a href="#${k}"${tab === k ? ' class="on"' : ''}>${k === 'listen' ? listenIc(tab === k) : ic(i)}${n}</a>`).join('');
  }
  let LASTTAB = 'listen';
  // the mini player has one line for the title and one for the artist: a longer one slides across slowly instead of
  // being cut with "…" (titles are never cut); reduced motion wraps it onto two lines instead
  function marq(el) {
    if (!el || el.scrollWidth <= el.clientWidth + 2) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.classList.add('mq-wrap'); return; }
    const d = el.clientWidth - el.scrollWidth - 12;
    el.innerHTML = '<span>' + el.innerHTML + '</span>';
    el.style.setProperty('--d', d + 'px'); el.style.setProperty('--mt', (Math.abs(d) / 28 + 4).toFixed(1) + 's');
    el.classList.add('mq');
  }
  function miniHTML() {
    const tr = ST.cur; if (!tr) return '';
    const pl = playing();
    return `<div class="now narrow"><img class="art" src="${esc(art(tr))}" alt=""><div class="tx"><div class="hl one">${esc(tr.t)}</div><div class="sub one">${esc(an(tr))}</div></div>
      <div class="ctl"><button data-a="toggle" aria-label="${pl ? 'Pause' : 'Play'}">${ic(pl ? 'pause' : 'play', 1)}</button><button data-a="next" aria-label="Next">${ic('next', 1)}</button></div>
      <div class="ray"><div class="el"></div></div></div>
    <div class="now wide" data-a="open"><img class="art" src="${esc(art(tr))}" alt=""><div class="tx" style="min-width:0"><div class="hl one">${esc(tr.t)}</div><div class="sub one" style="display:flex;gap:6px;align-items:center">${esc(an(tr))} ${sealFor(tr)}</div></div></div>
    <div class="cen wide"><div class="tr"><button class="tg${ST.shuf ? ' on' : ''}" data-a="shuf" aria-label="Shuffle" style="width:30px;height:30px">${ic('shuffle')}</button><button class="skl" data-a="prev" aria-label="Previous">${ic('prev', 1)}</button><button class="pp" data-a="toggle" aria-label="${pl ? 'Pause' : 'Play'}">${ic(pl ? 'pause' : 'play', 1)}</button><button class="skl" data-a="next" aria-label="Next">${ic('next', 1)}</button><button class="tg${REPN() ? ' on' : ''}" data-a="rep" aria-label="${REPT[REPN()]}" data-tip="${REPT[REPN()]}" style="width:30px;height:30px">${repIc()}</button></div>
      <div class="row2 tn"><span data-t>0:00</span><div class="ray big" data-scrub><div class="el"></div></div><span data-r>-0:00</span></div></div>
    <div class="rt wide">${window.GT_DESK && GT_DESK.bar ? GT_DESK.bar() : ''}<button data-a="lyr" aria-label="Lyrics">${ic('lyrics')}</button><button data-a="que" aria-label="Queue">${ic('queue')}</button><button data-a="open" aria-label="Full screen">${ic('expand')}</button></div>`;
  }
  const isNP = () => document.body.classList.contains('npo');
  let PANEL = null;

  /* ================= now playing ================= */
  const qRow = (tr, where, i) => `<div class="row" data-q="${where}" data-i="${i}"><img src="${esc(art(tr))}" alt="" loading="lazy"><div class="tx"><div class="hl one">${esc(tr.t)}</div><div class="sub one">${esc(an(tr))}</div></div><button class="mo" data-a="qx" data-q="${where}" data-i="${i}" aria-label="Remove">${ic('x')}</button></div>`;
  function lyricsPanel() {
    const tr = ST.cur;
    if (!LY || LY.id !== tr.id) return `<div class="nolyr"><b>Finding the words</b></div>`;
    if (LY.instrumental) return `<div class="nolyr"><b>Instrumental</b>No words in this one.</div>`;
    if (LY.none || !Array.isArray(LY.lines)) return `<div class="nolyr"><b>No lyrics for this song</b>${LY.err ? 'They could not be loaded. Check your connection.' : 'LRCLIB and YouTube Music have none for it yet.'}</div>`;
    const hasRom = LY.lines.some(l => l[2]), hasEn = LY.lines.some(l => l[3]);
    const modes = [['orig', 'Original']].concat(hasRom ? [['rom', 'Romanised']] : []).concat(hasEn && SET.trans ? [['en', 'English']] : []);
    if (!modes.some(m => m[0] === ST.lmode)) ST.lmode = 'orig';
    return `<div class="lyh">${LY.synced || LY.lines.length ? `<button class="lsh" data-a="lcard" aria-label="Share lyrics">${ic('share')}</button>` : ''}${modes.length > 1 ? `<div class="seg" role="tablist">${modes.map(([k, n]) => `<button data-lm="${k}" class="${ST.lmode === k ? 'on' : ''}">${n}</button>`).join('')}</div>` : '<span class="eyb">Lyrics</span>'}</div>
      <div class="lyw"${LY.synced ? '' : ' style="overflow-y:auto;-webkit-mask-image:none;mask-image:none"'}><div class="lyc${LY.synced ? '' : ' plain'}" id="lyc"${LY.synced ? '' : ' style="padding:8px 2px 60px"'}>${LY.lines.map((l, i) => !l[1] ? (LY.synced ? `<div class="ln gap" data-li="${i}" data-at="${l[0]}"><p><i></i><i></i><i></i></p></div>` : '<div style="height:18px"></div>') : `<div class="ln${LY.synced ? '' : ' on'}" data-li="${i}" data-at="${l[0] == null ? '' : l[0]}"><p>${LY.synced ? words(lineText(l)) : esc(lineText(l))}</p>${SET.trans && l[3] && ST.lmode !== 'en' ? `<small>${esc(l[3])}</small>` : ''}</div>`).join('')}</div></div>
      <div class="lyf">Lyrics · ${esc(LY.src || 'LRCLIB')}${hasEn && SET.trans ? ' · English by Google Translate' : ''}</div>`;
  }
  /* four looks for Now Playing (Make it yours): Ambient, Turntable, Canvas, Glass. Video keeps the ambient light. */
  const STY = { ambient: 'Ambient', turntable: 'Turntable', canvas: 'Canvas', glass: 'Glass' };
  const sty = () => vidOn ? 'video' : (STY[SET.np] ? SET.np : 'ambient');
  // Now Playing's title: "(feat. …)" goes on its own smaller line, and a long title is set smaller (never cut)
  const FEAT = /\s*[(\[]\s*(?:feat\.?|ft\.?|featuring|with)\s+([^)\]]+)[)\]]\s*$/i;
  const ttl = t => { const m = FEAT.exec(t || ''); return m ? `${esc(t.slice(0, m.index))} <span class="ft">feat. ${esc(m[1])}</span>` : esc(t); };
  const tlen = t => { const n = String(t || '').replace(FEAT, '').length; return n > 40 ? 'xl' : n > 24 ? 'l' : ''; };
  const hiArt = tr => art(tr).replace(/=w544-h544/, '=w1080-h1080');
  const CVIMG = {};
  function canvasImg(tr) {
    const a = (tr.a || []).find(x => x.id); if (!a) return hiArt(tr);
    if (CVIMG[a.id]) return CVIMG[a.id];
    artistOf(a.id).then(A => { if (!A.hero) return; CVIMG[a.id] = A.hero; const im = $('#np .cv img'); if (im && ST.cur === tr) im.src = A.hero; }).catch(() => { });
    return hiArt(tr);
  }
  function bgHTML(k, tr) {
    const amb = o => `<div class="amb" id="amb"${o ? ` style="${o}"` : ''}>${('<img src="' + esc(art(tr)) + '" alt="">').repeat(4)}</div>`;
    if (k === 'turntable') return '<div class="ttbg"></div>';
    if (k === 'canvas') return `<div class="cv"><img src="${esc(canvasImg(tr))}" alt=""></div><div class="grain"></div>`;
    if (k === 'glass') return amb('opacity:.55;filter:blur(80px) saturate(1.8)') + '<div class="dim gl"></div>';
    return amb('') + '<div class="dim"></div>';
  }
  const ARM = '<div class="arm"><svg viewBox="0 0 60 200"><circle cx="46" cy="18" r="13" fill="#2b2b2b" stroke="#555" stroke-width="2"/><circle cx="46" cy="18" r="5" fill="#888"/><path d="M46 18 L40 150 L24 182" fill="none" stroke="#c9c9c9" stroke-width="4.5" stroke-linecap="round"/><rect x="12" y="176" width="22" height="16" rx="3" fill="#d9d9d9" transform="rotate(28 23 184)"/></svg></div>';
  function stageHTML(k, tr) {
    if (k === 'video') return `<div class="vidbox" id="vbox">${vv && vv.getAttribute('src') ? '' : '<div class="ld">Finding the video</div>'}</div>`;
    if (k === 'turntable') return `<div class="vin"><div class="rec" id="rec"><div class="lab" style="background-image:url(${esc(art(tr))})"></div></div>${ARM}</div>`;
    if (k === 'canvas') return '';
    const sin = slideIn; slideIn = '';
    return `<img class="cover${sin ? ' cin-' + sin : ''}" src="${esc(hiArt(tr))}" alt="">`;
  }
  let slideIn = '';
  // the record follows the finger: 10 seconds of the song for every turn, either way
  let recRot = 0;
  const recTurn = deg => { recRot += deg; const r = $('#rec'); if (r) r.style.rotate = recRot.toFixed(1) + 'deg'; };
  const loveBtn = (lv, x) => `<button class="ib${lv ? ' lv' : ''}" data-a="love" aria-label="Love"${x || ''}>${ic('heart', lv)}<span class="burst"></span></button>`;
  function npHTML() {
    const tr = ST.cur, lv = loved(tr), pl = playing(), k = sty(), live = LIVE(tr), talk = TALK(tr), ns = live || talk;
    return `${bgHTML(k, tr)}
  <div class="in">
    <div class="grab" data-a="close" aria-label="Close"></div>
    <div class="npt"><div class="from"><div class="eyb">Playing from</div><b class="one">${esc(ST.from || 'Music')}</b></div>
      <div class="sv${vidOn ? ' v' : ''}" id="sv"${live || tr.kind === 'chapter' ? ' style="visibility:hidden"' : ''}><button class="${vidOn ? '' : 'on'}" data-sv="0">${talk ? 'Audio' : 'Song'}</button><button class="${vidOn ? 'on' : ''}" data-sv="1">Video</button></div>
      ${wide() ? `<button class="ib" data-a="more" aria-label="More">${ic('more', 0, ' style="stroke-width:3"')}</button><button class="ib" data-a="close" aria-label="Close">${ic('chevD')}</button>` : ''}</div>
    <div class="left">
      <div class="mini2"><img src="${esc(art(tr))}" alt=""><div class="tx"><div class="hl one">${esc(tr.t)}</div><div class="sub one">${esc(an(tr))}</div></div>${loveBtn(lv, ' style="width:34px;height:34px;border-radius:50%;background:rgba(255,255,255,.1);display:grid;place-items:center"')}</div>
      <div class="stage${vidOn ? ' vid' : ''}">${stageHTML(k, tr)}</div>
      <div class="lock"><img class="lkart" src="${esc(art(tr))}" alt=""><div class="tx">${tr.sh && tr.sh.id ? `<a class="t2" data-l="${tlen(tr.t)}" href="#${tr.kind === 'chapter' ? 'book' : 'show'}/${esc(tr.sh.id)}" data-a="close-go">${ttl(tr.t)}</a>` : tr.al && tr.al.id ? `<a class="t2" data-l="${tlen(tr.t)}" href="#album/${esc(tr.al.id)}" data-a="close-go">${ttl(tr.t)}</a>` : `<div class="t2" data-l="${tlen(tr.t)}">${ttl(tr.t)}</div>`}<div class="by">${(tr.a || []).length ? '<span class="nms">' + tr.a.map(a => a.id ? `<a href="#artist/${a.id}" data-a="close-go" class="one">${esc(a.n)}</a>` : `<span class="one">${esc(a.n)}</span>`).join('<span class="cm">, </span>') + '</span>' : ''}${sealFor(tr)}</div></div>
        ${loveBtn(lv)}<button class="ib" data-a="more" aria-label="More">${ic('more', 0, ' style="stroke-width:3"')}</button></div>
      <div class="live" data-a="lyr" id="live"></div>
      ${live ? `<div class="scrub"><div class="onair"><i></i>Live</div></div>
      <div class="tms tn"><span></span><span class="q">${esc(tr.ln || 'Radio')}</span><span></span></div>` : `<div class="scrub"><div class="ray big skb" data-scrub data-wave="${esc(SET.seek || 'wavy')}"><svg class="wvs" aria-hidden="true"></svg><div class="el"></div></div></div>
      <div class="tms tn"><span data-t>0:00</span>${talk ? `<button class="q tspd" data-a="tspd" aria-label="Speed">${SET.tspeed || 1}×</button>` : `<span class="q">${esc(vidOn ? 'Music video' : k === 'turntable' && tr.al && tr.al.n ? tr.al.n : qLabel)}</span>`}<span data-r>-0:00</span></div>`}
      <div class="trans${k === 'glass' ? ' glass' : ''}">${talk ? `<button class="skl jmp" data-a="jb" aria-label="Back 15 seconds">${ic('rew')}<b>15</b></button>` : `<button class="skl" data-a="prev" aria-label="Previous">${ic('prev', 1)}</button>`}<button class="pp" data-a="toggle" aria-label="${pl ? 'Pause' : 'Play'}">${ic(pl ? 'pause' : 'play', 1)}</button>${talk ? `<button class="skl jmp" data-a="jf" aria-label="Forward 30 seconds">${ic('fwd')}<b>30</b></button>` : `<button class="skl" data-a="next" aria-label="Next">${ic('next', 1)}</button>`}</div>
      ${!wide() && !live && (ST.queue[0] || ST.radio[0]) ? (n => `<button class="nxt" data-a="que" aria-label="Next: ${esc(n.t)}. Open the queue"><img src="${esc(art(n))}" alt=""><span class="tx"><small>Next</small><b class="one">${esc(n.t)} · ${esc(an(n))}</b></span>${ic('chevR')}</button>`)(ST.queue[0] || ST.radio[0]) : ''}
      <div class="bot">${ns ? '' : `<button data-a="lyr" class="${PANEL === 'lyr' ? 'on' : ''}" aria-label="Lyrics">${ic('lyrics')}</button>`}<button data-a="sleep" class="${sleepAt || sleepEnd ? 'on' : ''}" aria-label="Sleep timer">${ic('moon')}</button><button data-go="sound" data-a="close-sound" aria-label="Sound">${ic('eq')}</button><button data-a="que" class="${PANEL === 'que' ? 'on' : ''}" aria-label="Queue">${ic('queue')}</button></div>
    </div>
    <div class="right">
      <div class="panel ly">${lyricsPanel()}</div>
      <div class="panel qu" id="qpanel">${queueHTML()}</div>
    </div>
  </div>`;
  }

  /* the moving parts of Now Playing, drawn every frame while it's open: the seek bar, the beat, the words */
  const BARS = Array.from({ length: 64 }, (_, i) => .25 + .75 * Math.abs(Math.sin(i * .7) * .6 + Math.sin(i * 1.9) * .3 + Math.sin(i * 4.3) * .2));
  function drawWave(el, p, ph, amp) {
    const svg = el.firstElementChild, w = el.clientWidth || 300, h = 26, m = 13, x = Math.max(6, Math.min(w - 6, p * w)), kind = el.dataset.wave;
    let s = '';
    if (kind === 'bars') {
      const n = 48, bw = w / n;
      for (let i = 0; i < n; i++) { const bh = 4 + BARS[i] * 18 * (i * bw < x ? 1 : .8) * (.55 + .45 * amp); s += `<rect x="${(i * bw + 1).toFixed(1)}" y="${(m - bh / 2).toFixed(1)}" width="${(bw - 2.5).toFixed(1)}" height="${bh.toFixed(1)}" rx="1.5" fill="${i * bw < x ? '#fff' : 'rgba(255,255,255,.25)'}"/>`; }
    } else if (kind === 'beat') {
      let d = `M0 ${m}`; for (let X = 0; X < w; X += 2) { const k = (X + ph * 12) % 60; const y = k > 26 && k < 30 ? m - 10 * amp : k >= 30 && k < 33 ? m + 8 * amp : k >= 33 && k < 35 ? m - 3 * amp : m; d += ` L${X} ${y.toFixed(1)}`; }
      s = `<clipPath id="wvc"><rect width="${x}" height="${h}"/></clipPath><path d="${d}" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="2.5"/><path d="${d}" fill="none" stroke="#fff" stroke-width="2.5" clip-path="url(#wvc)"/><circle cx="${x}" cy="${m}" r="5" fill="#fff"/>`;
    } else {
      const a = kind === 'wavy' ? amp * 3.6 : 0;
      let d = `M3 ${m}`; if (a > .05) for (let X = 3; X <= x; X += 2) d += ` L${X} ${(m + Math.sin(X / 5.5 + ph) * a).toFixed(2)}`; else d += ` L${x} ${m}`;
      const sw = kind === 'slim' ? 3 : 4;
      s = `<path d="M${x + 6} ${m} L${w - 3} ${m}" stroke="rgba(255,255,255,.22)" stroke-width="${sw}" fill="none" stroke-linecap="round"/><path d="${d}" stroke="#fff" stroke-width="${sw}" fill="none" stroke-linecap="round"/>${kind === 'slim' ? '' : `<circle cx="${x}" cy="${m}" r="${el.classList.contains('drag') ? 8 : 6}" fill="#fff"/>`}`;
    }
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.innerHTML = s;
  }
  let rafOn = false, amp = 0, lastF = 0, kLine = -1;
  function npFrame(now) {
    if (!isNP() || document.hidden) { rafOn = false; return; }
    const dt = Math.min(.1, (now - (lastF || now)) / 1000); lastF = now;
    const pl = playing();
    amp += ((pl ? 1 : 0) - amp) * Math.min(1, dt * 5);
    const w = $('#np .ray.skb'); if (w) drawWave(w, (parseFloat($('.el', w).style.width) || 0) / 100, now / 380, amp);
    // the beat: the light behind swells with the low end of the song itself
    const b = pl && window.GTFX && GTFX.on ? GTFX.pulse() : 0, amb = $('#amb');
    if (amb) amb.style.setProperty('--beat', (1 + b * .08).toFixed(4));
    const cv = $('#np .cover'); if (cv) cv.style.setProperty('--bt', (1 + b * .018).toFixed(4));
    karaoke();
    requestAnimationFrame(npFrame);
  }
  function frames() { if (!rafOn && isNP()) { rafOn = true; lastF = 0; requestAnimationFrame(npFrame); } }
  document.addEventListener('visibilitychange', frames);
  // word by word: the line's words fill in as it's sung (LRCLIB times lines; the words share the line's time)
  function karaoke() {
    if (!LY || !LY.synced || !ST.cur || LY.id !== ST.cur.id) return;
    const on = $('#lyc .ln.on'); if (!on || on.classList.contains('gap')) return;
    const L = LY.lines, i = +on.dataset.li, t0 = L[i][0], t = media().currentTime || 0;
    if (i !== kLine) { kLine = i; $$('#lyc .ln').forEach((e, j) => { e.classList.toggle('sung', j < i); if (j !== i) $$('.w', e).forEach(x => x.style.removeProperty('--p')); }); }
    let t1 = null; for (let k = i + 1; k < L.length; k++) if (L[k][0] != null) { t1 = L[k][0]; break; }
    const ws = $$('.w', on); if (!ws.length) return;
    const chars = ws.reduce((n, x) => n + x.dataset.w.length, 0);
    const dur = Math.max(.8, Math.min((t1 != null ? t1 - t0 : 6) - .2, chars * .085 + .5));
    let fill = Math.max(0, Math.min(1, (t - t0) / dur)) * chars;
    for (const x of ws) { const n = x.dataset.w.length, f = Math.max(0, Math.min(1, fill / n)); fill -= n; x.style.setProperty('--p', (f * 100).toFixed(1) + '%'); x.classList.toggle('lit', f > 0 && f < 1); }
  }
  const words = s => esc(s).split(/(\s+)/).map(w => !w || /^\s+$/.test(w) ? w : `<span class="w" data-w="${w}">${w}</span>`).join('');
  function burst(b) {
    const bs = $('.burst', b); if (!bs) return;
    bs.innerHTML = Array.from({ length: 14 }, (_, i) => { const a = i / 14 * Math.PI * 2, r = 26 + Math.random() * 18; return `<i style="--x:${(Math.cos(a) * r).toFixed(1)}px;--y:${(Math.sin(a) * r).toFixed(1)}px;background:${['#ff375f', '#ff9f0a', '#fff', '#bf5af2'][i % 4]}"></i>`; }).join('');
  }

  /* the sound engine (music-fx.js): this phone's settings, applied */
  let curLd = null, xfFor = '';
  function fxApply() {
    au.defaultPlaybackRate = au.playbackRate = rateNow();
    try { au.preservesPitch = !SET.lockp; } catch (e) { /* old */ }
    if (!window.GTFX) return;
    Object.assign(GTFX.S, { eqOn: SET.eqOn, eq: SET.eq, verb: SET.verb, level: SET.level, hp: !!SET.hp, pre: SET.hp ? SET.hp.pre : 0 });
    GTFX.apply(); GTFX.pitch(SET.lockp ? 0 : SET.semi); GTFX.level(curLd);
  }
  const rateNow = () => LIVE(ST.cur) ? 1 : TALK(ST.cur) ? (SET.tspeed || 1) : SET.speed;
  function fxTrack() { au.defaultPlaybackRate = au.playbackRate = rateNow(); try { au.preservesPitch = !SET.lockp; } catch (e) { /* old */ } if (window.GTFX) GTFX.level(curLd); }
  if (window.GTFX) { GTFX.enabled = () => true; const b = GTFX.build; GTFX.build = () => { const r = b(); if (r) fxApply(); return r; }; }
  // every quarter second while playing: crossfade into the next song, and skip a silent ending
  function fxTick(t, d) {
    if (!window.GTFX || !GTFX.on || !playing() || vidOn || !d || d < 40 || window.GTMusic && GTMusic.hold || NOTSONG(ST.cur)) return;
    const n = ST.queue[0] || ST.radio[0], left = d - t;
    if (n && NOTSONG(n)) return;
    if (SET.xf && n && REPN() !== 2 && !sleepEnd && xfFor !== ST.cur.id && left <= SET.xf && left > 1 && !(SET.xfalb && sameAlb(ST.cur, n))) { xfFor = ST.cur.id; if (GTFX.ghost(SET.xf)) next(); return; }
    if (SET.skipq && left < 25 && t > 30 && GTFX.quiet() && n) { next(); return; }
    // a long quiet gap inside a song (a hidden track's minutes of nothing, a long pause): hop over it a second and a half at a time
    if (SET.skipq && t > 5 && left >= 25 && GTFX.quiet()) { const m = media(); m.currentTime = Math.min(d - 20, t + 1.5); lastT = m.currentTime; }
  }

  function queueHTML() {
    return `<div class="quh"><b class="t3">Queue</b><button class="tg${ST.shuf ? ' on' : ''}" data-a="shuf" aria-label="Shuffle">${ic('shuffle')}</button><button class="tg${REPN() ? ' on' : ''}" data-a="rep" aria-label="${REPT[REPN()]}">${repIc()}</button><button class="tg${ST.auto ? ' on' : ''}" data-a="auto" aria-label="Keep playing similar songs">${ic('inf')}</button></div>
        <div class="qs">
          <div class="eyb">Playing next</div>${ST.queue.map((x, i) => qRow(x, 'queue', i)).join('') || '<p class="foot" style="padding:6px 0">Nothing queued. Use ··· on any song to add it.</p>'}
          ${ST.auto && !NOTSONG(ST.cur) ? `<div class="eyb">Continue playing</div><div class="seg rmode" role="tablist">${[['similar', 'Similar'], ['artist', 'This artist'], ['deep', 'Deep cuts'], ['obscure', 'Obscure']].map(([k, n]) => `<button data-rm="${k}" class="${ST.rmode === k ? 'on' : ''}">${n}</button>`).join('')}</div><div class="why">${{ similar: 'Similar songs, official releases only.', artist: `Only ${esc(((ST.cur && ST.cur.a) || [])[0] ? ST.cur.a[0].n : 'this artist')}, shuffled.`, deep: 'Songs under a million plays, from this artist and smaller artists like them.', obscure: 'Songs with only thousands of plays, from very small artists further out.' }[ST.rmode] || ''}</div>${ST.radio.map((x, i) => qRow(x, 'radio', i)).join('') || '<p class="foot">Finding similar songs</p>'}` : ''}
          ${ST.gone.length ? `<div class="hid" id="qhid"><button data-a="hid">${ic('chevR')}Left out of this radio · ${ST.gone.length}</button><div class="ls">${gone(ST.gone)}</div></div>` : ''}
        </div>`;
  }
  const gone = l => l.map((x, i) => `<div class="gone"><img src="${esc(art(x))}" alt=""><div class="t"><b class="one">${esc(x.t)}</b><span>${esc(x.why || '')}</span></div>${window.GTSafe ? GTSafe.btn(x) : ''}<button data-a="anyway" data-i="${i}">Play</button></div>`).join('');
  let GONE = [];
  function paintQueueIfOpen() { const q = $('#qpanel'); if (q && isNP()) { q.innerHTML = queueHTML(); GONE = ST.gone; } }
  function openNP(panel) {
    if (!ST.cur) return;
    if (panel !== undefined) PANEL = panel;
    if (wide() && !PANEL) PANEL = NOTSONG(ST.cur) ? 'que' : 'lyr';
    document.body.classList.add('npo'); renderNP();
    if (window.GTFX && !GTFX.on && SET.fx !== false) GTFX.build();
  }
  function closeNP() { document.body.classList.remove('npo'); }
  // close Now Playing (or the sheet), then go: the Back that closes it lands first, so it can't undo the new page
  function closeThen(h) {
    document.body.classList.remove('npo', 'sh-on');
    if (VMODE) { VMODE = false; document.body.classList.remove('vmode'); if (location.hash === '#' + h) render(); }
    location.hash = h;
  }
  function renderNP() {
    if (!ST.cur) return;
    const np = $('#np');
    if (PANEL === 'lyr' && NOTSONG(ST.cur)) PANEL = wide() ? 'que' : null;
    np.className = 'np s-' + sty() + (PANEL === 'lyr' ? ' lyr' : PANEL === 'que' ? ' que' : '');
    np.innerHTML = npHTML(); GONE = ST.gone; kLine = -1;
    if (vidOn && vv && vv.getAttribute('src')) { const b = $('#vbox'); if (b) b.appendChild(vv); }
    if (PANEL === 'lyr' || wide()) getLyrics();
    lastLine = -2; tick(true); frames();
  }

  /* every quarter second: times, the ray, the lyric line */
  let lastLine = -2;
  function paintTimes() {
    const m = media(), d = (m.duration && isFinite(m.duration) ? m.duration : 0) || (ST.cur && ST.cur.d) || 0, t = m.src ? m.currentTime : ST.t;
    const p = d ? Math.min(100, t / d * 100) + '%' : '0%';
    $$('.ray .el').forEach(e => { if (!e.closest('.drag')) e.style.width = p; });
    $$('[data-t]').forEach(e => e.textContent = clock(t));
    $$('[data-r]').forEach(e => e.textContent = '-' + clock(d - t));
    return t;
  }
  function tick(force) {
    const t = paintTimes();
    follow();
    { const m = media(); fxTick(t, m.duration && isFinite(m.duration) ? m.duration : 0); }
    acc();
    const live = $('#live');
    if (!LY || !ST.cur || LY.id !== ST.cur.id || !LY.lines || !LY.synced) { if (live) live.innerHTML = ''; return; }
    const L = LY.lines;
    let k = 0; for (let i = 0; i < L.length; i++) if (L[i][0] != null && L[i][0] <= t + .25) k = i;
    if (live) { const l = L[k]; live.innerHTML = !l[1] ? '' : `<i>${esc(ST.lmode === 'rom' && l[2] ? l[2] : l[1])}</i>${l[3] && SET.trans ? ' · ' + esc(l[3]) : ''}`; }
    // you scrolled the words yourself: they stay where you put them for a few seconds, then follow the song again
    const back = lyHold && Date.now() >= lyHold; if (back) { lyHold = 0; const w = $('.lyw.free'); if (w) w.classList.remove('free'); }
    if (k === lastLine && !force && !back) return;
    const lyc = $('#lyc'); if (!lyc) return;
    const ls = $$('.ln', lyc);
    if (k !== lastLine || force) ls.forEach((e, i) => { const dd = Math.abs(i - k); e.classList.toggle('on', i === k); e.classList.toggle('d1', dd === 1); e.classList.toggle('d2', dd >= 2); });
    lastLine = k;
    const on = ls[k]; if (!on || lyHold) return;
    const wrap = lyc.parentElement;
    wrap.scrollTo({ top: Math.max(0, on.offsetTop - wrap.clientHeight * .32), behavior: force ? 'auto' : 'smooth' });
  }
  let lyHold = 0;
  const holdLyrics = e => { const w = e.target.closest && e.target.closest('.lyw'); if (w) { lyHold = Date.now() + 4000; w.classList.add('free'); } };
  ['touchstart', 'touchmove', 'wheel'].forEach(t => document.addEventListener(t, holdLyrics, { passive: true }));
  setInterval(() => { if (ST.cur && (playing() || isNP() || vidOn)) tick(); sleepTick(); }, 250);
  setInterval(() => { if (playing()) save(); }, 5000);

  function changed() {   // a new song
    applyArt(); LY = null; LYB = ''; hook('change', ST.cur);
    if (lyWant) setTimeout(getLyrics, 400);
    if (isNP()) renderNP();
    sync();
  }
  function sync() {
    const has = !!ST.cur; hook('state', playing()); widgetPush();
    $('#mini').hidden = !has;
    document.body.classList.toggle('has-mini', has);
    document.body.classList.toggle('paused', !playing());
    if (has) { $('#mini').innerHTML = miniHTML(); requestAnimationFrame(() => $$('#mini .now.narrow .tx .one').forEach(marq)); }
    const pp = $('#np .trans .pp'); if (pp) pp.innerHTML = ic(playing() ? 'pause' : 'play', 1);
    $$('[data-play]').forEach(e => e.classList.toggle('now', !!ST.cur && e.dataset.id === ST.cur.id));
    paintTimes();
  }

  /* ================= cards ================= */
  // every list the pages draw is kept by key, so a tap finds the track or album it was drawn from
  const LISTS = {};
  let lk = 0;
  const keep = (list, name, more) => { const k = 'l' + (++lk); LISTS[k] = Object.assign({ list, name }, more || {}); return k; };
  const row = (x, k, i, extra = '') => `<div class="row press${ST.cur && x.id === ST.cur.id ? ' now' : ''}" data-play data-id="${esc(x.id)}" data-k="${k}" data-i="${i}"><img src="${esc(art(x))}" alt="" loading="lazy"><div class="tx"><div class="hl one">${esc(x.t)}</div><div class="sub one">${x.kind === 'video' ? 'Video · ' : x.kind === 'ugc' ? 'Upload · ' : ''}${isDl(x.id) ? ic('down', 0, ' style="width:13px;height:13px;vertical-align:-2px;margin:0 1px 0 -2px;stroke-width:2.4"') : ''}${esc(an(x))}${extra}</div></div><button class="mo" data-a="more" data-k="${k}" data-i="${i}" aria-label="More">${ic('more', 0, ' style="stroke-width:3"')}</button></div>`;
  function card(x, k, i, square) {
    const sub = x.kind === 'album' ? [x.type || 'Album', an(x) || x.y].filter(Boolean).join(' · ') : x.kind === 'playlist' ? (an(x) ? 'Playlist · ' + an(x) : 'Playlist') : x.kind === 'artist' ? (x.plays || 'Artist') : an(x);
    if (x.kind === 'artist') return `<a class="ci press" href="#artist/${esc(x.bid)}"><img src="${esc(x.th)}" alt="" loading="lazy"><b class="one">${esc(x.t)}</b>${x.plays ? `<span class="one">${esc(String(x.plays).replace(/monthly audience/i, 'listeners').replace(/subscribers/i, 'subscribers'))}</span>` : ''}</a>`;
    if (x.bid && x.kind === 'podcast') return `<a class="sq press" href="#show/${esc(x.bid)}"><img class="art" src="${esc(x.th)}" alt="" loading="lazy"><div class="hl one">${esc(x.t)}</div><div class="sub one">${esc(an(x) || 'Podcast')}</div></a>`;
    if (x.kind === 'episode') return `<div class="wv press" data-play data-id="${esc(x.id)}" data-k="${k}" data-i="${i}"><img class="art" src="${esc(art(x))}" alt="" loading="lazy"><div class="hl one">${esc(x.t)}</div><div class="sub one">${esc([an(x), x.ago].filter(Boolean).join(' · '))}</div></div>`;
    if (x.bid) return `<a class="sq press" href="#album/${esc(x.bid)}"><img class="art" src="${esc(x.th)}" alt="" loading="lazy"><div class="hl one">${esc(x.t)}</div><div class="sub one">${esc(sub)}</div></a>`;
    if (!square && (x.wide || x.kind === 'video')) return `<div class="wv press" data-play data-id="${esc(x.id)}" data-k="${k}" data-i="${i}" data-video="1"><img class="art" src="${esc(x.th && x.wide ? x.th : frameSmall(x))}" alt="" loading="lazy"><div class="hl one">${esc(x.t)}</div><div class="sub one">${esc(sub)}</div></div>`;
    return `<div class="sq press" data-play data-id="${esc(x.id)}" data-k="${k}" data-i="${i}"><img class="art" src="${esc(art(x))}" alt="" loading="lazy"><div class="hl one">${esc(x.t)}</div><div class="sub one">${esc(sub)}</div></div>`;
  }
  const frameSmall = x => `https://i.ytimg.com/vi/${x.id}/hqdefault.jpg`;
  const WCHIPS = () => `<button class="wchip" data-go="podcasts">${ic('mic')}Podcasts</button><button class="wchip" data-go="radio">${ic('radio')}Radio</button><button class="wchip" data-go="books">${ic('book')}Audiobooks</button>`;
  const WTILES = () => `<div class="tiles6 wtl">${[['podcasts', 'Podcasts', 'Shows and audiobooks', 'mic'], ['radio', 'Radio', 'Live from any country', 'radio'], ['charts', 'Charts', 'Any country', 'chart'], ['together', 'Listen together', 'Same song, same second', 'users']].map(([k, n, sub, i]) => `<a class="t6 press" href="#${k}"><span class="ic3">${ic(i)}</span><b>${n}</b><small>${sub}</small></a>`).join('')}</div>`;
  const usable = x => x && (canPlay(x) || (x.bid && /^(album|playlist|artist|podcast)$/.test(x.kind)));
  const shelf = (title, sub, inner, cls = 'rail', link) => `<div class="sh"><h2>${esc(title)}</h2>${link ? `<a class="chev" href="${link}">${ic('chevR')}</a>` : ''}<span class="sp"></span><span class="arw"><button data-scroll="-1" aria-label="Back">${ic('chevL')}</button><button data-scroll="1" aria-label="More">${ic('chevR')}</button></span></div>${sub ? `<div class="shs">${esc(sub)}</div>` : ''}<div class="${cls}">${inner}</div>`;
  function shelfOf(s) {
    const list = s.items.filter(usable); if (!list.length) return '';
    const songsOnly = list.every(x => playable(x) && !x.wide && x.kind === 'song');
    const k = keep(list, s.title);
    if (songsOnly && list.length >= 8) return shelf(s.title, s.sub, list.map((x, i) => row(x, k, i)).join(''), 'grid4');
    return shelf(s.title, s.sub, list.map((x, i) => card(x, k, i)).join(''));
  }
  const head = (title, eyb, right = '') => `${wide() ? '' : modeSw()}<div class="ph"><div class="tx">${eyb ? `<div class="eyb">${esc(eyb)}</div>` : ''}<h1 class="display" data-big>${esc(title)}</h1></div>${right}</div>`;
  const setBtn = `<button class="prismbtn press" data-settings aria-label="Music settings"><img src="icons/icon-192.png" alt=""></button>`;
  // Listen Now on a phone: no big title (the tab bar already says where you are), just Video | Music and settings on one row
  const listenHead = () => wide() ? head('Listen Now', 'Music', setBtn) : `<div class="mrow">${modeSw()}${setBtn}</div>`;
  const skel = n => `<div style="margin-top:24px">${Array.from({ length: n }, () => `<div class="skl" style="height:18px;width:40%;margin:26px 0 14px"></div><div style="display:flex;gap:14px;overflow:hidden">${Array.from({ length: 6 }, () => '<div class="skl" style="width:156px;height:156px;flex:none"></div>').join('')}</div>`).join('')}</div>`;
  const errBox = (msg, again) => `<div class="err">${esc(msg)}<button data-a="${again}">Try again</button></div>`;

  /* ================= pages ================= */
  let RT = 0;
  const live = tok => tok === RT;
  let LASTH = null;
  async function pListen(tok, main) {
    // the page is always made from your taste; with nothing played yet, from a starter mix for this time of day (#32, #39)
    main.innerHTML = (wide() ? listenHead() : '') + meshHTML() + skel(2);
    meshTint();
    let H;
    try { H = await j('/api/m/home'); } catch (e) { if (live(tok)) { main.innerHTML = (wide() ? listenHead() : `<div class="mrow">${modeSw()}${setBtn}</div>`) + errBox('Music could not load. Check your connection.', 'reload') + dlShelf(); meshTint(); } return; }
    if (!live(tok)) return;
    LASTH = H;
    leftOut([]);
    // podcasts, radio and audiobooks first (their own pages), then YouTube Music's moods
    const moods = `<div class="chips">${WCHIPS()}${(H.moods || []).filter(m => !/^(podcasts?|audiobooks?)$/i.test(m.n)).map(m => `<button data-go="mood/${enc(m.p)}/${enc(m.n)}">${esc(m.n)}</button>`).join('')}</div>`;
    const recent = ST.recent.slice(0, 12);
    const rk = keep(recent, 'Recently played');
    const mesh = $('#mesh');
    main.innerHTML = (wide() ? listenHead() : '') + (mesh ? mesh.outerHTML : meshHTML()) + moods
      + (recent.length ? shelf('Recently played', '', recent.map((x, i) => card(x, rk, i, true)).join(''), 'rail', '#recent') : '')
      + `<div id="foryou">${skel(2)}</div><div id="albs"></div><div id="dial"></div><div id="mem"></div><div id="upnext"></div><div id="mvids"></div>`
      + `<div id="tgc">${togCard()}</div><div id="shows"></div><div id="lives"></div><div id="comm"></div><div id="afy"></div><div id="ytm"></div>`
      + `<p class="note"><img src="icons/icon-192.png" alt="">${ST.left.ids && ST.left.ids.length ? `This week genretube left out ${ST.left.ids.length} re-uploads, sped-up versions and AI covers.` : 'genretube leaves out re-uploads, sped-up versions and AI covers.'}</p>`;
    sync(); meshTint();
    hourMix(H).then(o => { if (live(tok)) meshFill(o); }).catch(() => { if (live(tok)) meshFill(null); });
    forYou(tok, H);
    showsFor(tok);
    dialHTML(); memories(tok);
    // "Up next for you": the radio after what you played last
    if (ST.recent[0]) j(`/api/m/next/${ST.recent[0].id}?audio=1`).then(d => {
      if (!live(tok)) return;
      const l = d.tracks.filter(x => playable(x) && !ST.recent.slice(0, 6).some(r => r.id === x.id)).slice(0, 12);
      leftOut(d.gone);
      if (l.length < 4) return;
      const k = keep(l, 'Up next for you');
      $('#upnext').innerHTML = shelf('Up next for you', `Because you played ${ST.recent[0].t}`, l.map((x, i) => row(x, k, i)).join(''), 'grid4');
      sync();
    }).catch(() => { });
  }
  // YouTube Music's own shelves, further down: only what's close to what you play (#39). Its community shelf is
  // replaced by one made from your artists (#45).
  function ytmShelves(H, close) {
    const box = $('#ytm'); if (!box || !H) return;
    const fresh = close.size < 3;
    const out = (H.shelves || []).filter(sh => !/community/i.test(sh.title || '')).map(sh => {
      if (fresh) return sh;
      const items = sh.items.filter(x => (x.a || []).some(a => close.has(a.id)) || (x.bid && close.has(x.bid)));
      return items.length >= 4 ? Object.assign({}, sh, { items }) : null;
    }).filter(Boolean).slice(0, fresh ? 3 : 4);
    box.innerHTML = out.length ? `<div class="divh">Also on YouTube Music</div>` + out.map(shelfOf).join('') : '';
    sync();
  }
  // community playlists around your artists and genres: real listeners' playlists, the most played first, off-topic
  // and junk ones already left out by the search (#45, same rules as #33)
  async function commPls(tok, As) {
    const box = $('#comm'); if (!box) return;
    const qs = As.slice(0, 3).map(A => A.n).concat(ST.genres.slice(0, 2).map(g => g.n)).filter(Boolean);
    if (!qs.length) return;
    const R = await Promise.all(qs.map(q => j(`/api/m/search?q=${enc(q)}&f=playlists`).then(r => (r.playlists || []).filter(x => x.bid && !/^youtube music$/i.test(an(x)) && (plays(x) || 0) >= 2000).sort((a, b) => plays(b) - plays(a))).catch(() => [])));
    if (!live(tok)) return;
    const out = [];
    for (let i = 0; i < 8; i++) for (const l of R) { const x = l[i]; if (x && !out.some(y => y.bid === x.bid)) out.push(x); }
    if (out.length < 4) return;
    box.innerHTML = shelf('Community playlists', 'Made by listeners, around your artists', out.slice(0, 16).map((x, i) => card(x, '', i)).join(''));
    sync();
  }
  // Listen Now's own shelves (#48): new albums and singles, music videos, live performances and albums for you, from
  // the artists you play and the ones their fans play, with what YouTube Music lists as new from them on top
  const LYRVID = /\b(lyrics?|lyric video|visuali[sz]er|official audio|audio only|static video|full album)\b|\(audio\)/i;
  const rr = lists => { const out = [], seen = new Set(); for (let i = 0; lists.some(l => i < l.length); i++) for (const l of lists) { const x = l[i], key = x && (x.bid || x.id); if (key && !seen.has(key)) { seen.add(key); out.push(x); } } return out; };
  const shelfIn = (id, title, sub, list, cls) => { const box = $('#' + id); if (!box) return; if (list.length < 4) { box.innerHTML = ''; return; } const k = keep(list.filter(playable), title); box.innerHTML = shelf(title, sub, list.map((x, i) => card(x, k, list.filter(playable).indexOf(x))).join(''), cls); sync(); };
  async function moreShelves(tok, As, close) {
    const Fs = (await Promise.all(uniqBid(As.flatMap(fansOf)).slice(0, 4).map(x => artistOf(x.bid).catch(() => null)))).filter(x => x && x.n);
    if (!live(tok)) return;
    const Ps = As.concat(Fs);
    // an artist page's own shelves carry no artist name on each item: it's the page's
    const of = (A, re) => (A.shelves || []).filter(s => re.test(s.title)).flatMap(s => s.items).map(x => x.a && x.a.length ? x : Object.assign({}, x, { a: [{ n: A.n, id: A.id }] }));
    const near = x => (x.a || []).some(a => close.has(a.id));
    const [NA, NV] = await Promise.all(['albums', 'videos'].map(k => j('/api/m/newrel?k=' + k).then(d => (d.items || []).filter(near)).catch(() => [])));
    if (!live(tok)) return;
    const yr = new Date().getFullYear();
    // albums and singles: the newest first; this year's and last year's, then the rest
    const rel = rr(Ps.map(A => of(A, /^(albums|singles)/i).filter(x => x.bid))).sort((a, b) => (+b.y || 0) - (+a.y || 0));
    const albs = rr([NA, rel.filter(x => +x.y >= yr - 1), rel.filter(x => !(+x.y >= yr - 1))]).slice(0, 16);
    shelfIn('albs', 'Albums & singles', (albs.filter(x => NA.includes(x) || +x.y >= yr - 1).length >= 4 ? 'New' : 'Latest') + (topArtists(3).length >= 2 ? ' from artists you play' : ' from the artists in your first mix'), albs, 'rail bigc');
    // music videos: the real videos, not lyric videos or visualisers; new ones first
    const vids = rr([NV, ...Ps.map(A => of(A, /^videos$/i))]).filter(x => x.id && playable(x) && !LYRVID.test(x.t)).slice(0, 16);
    shelfIn('mvids', 'Music videos', '', vids.map(x => Object.assign(x, { wide: true })));
    // live performances: the artists' own first, fans' recordings after
    const lv = rr(Ps.map(A => of(A, /^live performances?$/i))).filter(x => x.id && playable(x)).sort((a, b) => (a.kind === 'ugc') - (b.kind === 'ugc')).slice(0, 14);
    shelfIn('lives', 'Live performances', '', lv.map(x => Object.assign(x, { wide: true })));
    // albums for you: whole albums by the artists their fans play, then yours, that you haven't played
    const heard = new Set(ST.recent.map(r => r.al && r.al.id).concat((ST.albums || []).map(a => a.bid)).filter(Boolean));
    const inAlbs = new Set(albs.map(x => x.bid));
    const afy = rr(Fs.concat(As).map(A => of(A, /^albums$/i))).filter(x => x.bid && !/^(single|ep)$/i.test(x.type || '') && !heard.has(x.bid) && !inAlbs.has(x.bid)).slice(0, 14);
    shelfIn('afy', 'Albums for you', 'From artists close to what you play', afy, 'rail bigc');
  }
  // Shows for you (#48): podcasts around what this phone already knows, no sign-in. Video's library (same origin:
  // gt.app.v1, or the older genretube.v1 it came from) has the creators followed there, the genres and sub-genres added
  // and the person's own; Music has the genres played here. In that order: the followed creators' own shows, one search
  // per interest (6 at most), then popular shows only to fill up to 16. Kept 6 h, so a Listen Now usually asks nothing.
  const GQ = { history: 'history', computing: 'technology', engineering: 'engineering', essays: 'culture', comedy: 'comedy', science: 'science', ideas: 'ideas', games: 'video games', docs: 'investigative journalism', food: 'food', outdoors: 'travel', music: 'music', sports: 'sports', plants: 'gardening', art: 'art', health: 'health', money: 'business', learn: 'learning', home: 'home improvement', cars: 'cars', animals: 'animals' };
  // sub-genres whose id is a poor search by itself
  const SQ = { ai: 'AI', languages: 'programming', systems: 'cybersecurity', web: 'web development', design: 'software engineering', lectures: 'computer science', workshop: 'restoration', machines: 'how things work', metal: 'machining', '3dprint': '3D printing', construction: 'architecture', craft: 'writing', challenges: 'gaming', world: 'world affairs', people: 'biography', crime: 'true crime', wild: 'survival', offgrid: 'homesteading', sea: 'sailing', lang: 'language learning', folklore: 'mythology', ferment: 'fermentation', motorsport: 'F1', combat: 'MMA', ev: 'electric vehicles', nfl: 'NFL', earth: 'climate', neuro: 'neuroscience', maps: 'geography', photo: 'photography' };
  // not shows: reaction channels, re-uploaded documentaries, sleep sounds, AI-made ones
  const PJUNK = /\b(reactions?|reacts?|documentar(y|ies)|ai[\s-]?generated|asmr|subliminals?|affirmations?|white noise|rain sounds|sleep sounds|audiobooks?|compilations?)\b/i;
  const MOODQ = /^(chill|commute|energi[sz]e|energy boosters?|feel good|focus|gaming|party|romance|sad|sleep|workout|fitness|relax|study)$/i;
  function videoTaste() {
    const arr = x => Array.isArray(x) ? x : [], words = s => String(s || '').replace(/-/g, ' ').trim();
    let V = null; try { V = JSON.parse(localStorage.getItem('gt.app.v1') || 'null'); } catch (e) { /* none */ }
    if (!V || V.v !== 2) { let O = null; try { O = JSON.parse(localStorage.getItem('genretube.v1') || 'null'); } catch (e) { /* none */ } V = O ? { fol: O.creators, gfol: O.follow, sfol: O.subs, mut: (O.p || {}).mutedCh, mutW: (O.p || {}).mutedKw } : {}; }
    // the newest first; a sub-genre searches with its genre ("cold war history"), unless its own name says enough
    const sub = x => { const [g, s] = x.split('/'), w = words(s); return { g, q: SQ[s] || (GQ[g] && !w.includes(GQ[g]) ? w + ' ' + GQ[g] : w) }; };
    const cand = [].concat(arr(V.custom).slice().reverse().map(x => ({ g: x.g, q: x.n })),
      arr(V.sfol).filter(x => typeof x === 'string' && x.includes('/')).slice().reverse().map(sub),
      arr(V.my).slice().reverse().map(x => ({ g: 'my' + x.id, q: x.n })),
      arr(V.gfol).slice().reverse().map(g => ({ g, q: GQ[g] || words(g) })));
    // one search per genre first, then a second sub-genre of one
    const terms = [], gs = new Set();
    for (const pass of [0, 1]) for (const c of cand) { const q = String(c.q || '').trim().toLowerCase(); if (!q || terms.includes(q) || (!pass && gs.has(c.g))) continue; gs.add(c.g); terms.push(q); }
    return { fol: arr(V.fol).filter(id => /^UC[\w-]{22}$/.test(id)).reverse(), terms, mut: arr(V.mut).map(String), mutW: arr(V.mutW).map(w => String(w).trim().toLowerCase()).filter(Boolean) };
  }
  // the genres played here, the followed ones first; moods ("Chill", "Workout") say nothing about a show
  function musicTerms() {
    const c = {}; ST.log.forEach(l => { if (l.g) c[l.g] = (c[l.g] || 0) + 1; });
    const out = [];
    ST.genres.map(g => g.n).concat(Object.keys(c).sort((a, b) => c[b] - c[a])).forEach(n => { n = String(n || '').trim(); if (n && !MOODQ.test(n) && !out.includes(n)) out.push(n); });
    return out.slice(0, 2).map(n => n.replace(/&/g, 'and').toLowerCase() + (/music|podcast/i.test(n) ? '' : ' music'));
  }
  async function showsFor(tok) {
    const box = $('#shows'); if (!box) return;
    const T = videoTaste(), mq = musicTerms(), qs = T.terms.slice(0, 4).concat(mq).slice(0, 6);
    const draw = (l, mine) => { if (l.length < 4 || !box.isConnected) return; box.innerHTML = shelf('Shows for you', mine ? 'From what you watch and play' : 'Popular podcasts right now', l.map((x, i) => card(x, '', i)).join(''), 'rail', '#podcasts'); sync(); };
    const cp = ST.cpod || (ST.cpod = {}), now = Date.now();
    Object.keys(cp).forEach(id => { if (!T.fol.includes(id)) delete cp[id]; });
    const todo = T.fol.filter(id => !cp[id] || now - cp[id].at > 7 * 864e5).slice(0, 6);
    const sig = JSON.stringify([T.fol, qs, T.mut, T.mutW, (ST.shows || []).length]), P = ST.pfor;
    if (P && P.l) draw(P.l, P.mine);
    if (P && P.sig === sig && now - P.at < 6 * 36e5 && !todo.some(id => !cp[id])) return;
    // 1. a followed creator's own shows: their YouTube Music channel page lists only shows that channel owns. Six
    // creators a time, each looked at again after a week
    const look = id => j('/api/m/artist/' + id).then(A => { cp[id] = { at: Date.now(), s: (A.shelves || []).filter(s => /^podcasts?$/i.test(s.title)).flatMap(s => s.items).filter(x => x.kind === 'podcast' && x.bid).slice(0, 2).map(x => ({ bid: x.bid, t: x.t, th: x.th, kind: 'podcast', a: [{ n: A.n || '', id }] })) }; }).catch(() => { });
    const [D, R] = await Promise.all([j('/api/m/pods').catch(() => null),
      // 2 and 3. a search per interest: YouTube Music's best three of each that pass, one show per channel
      Promise.all(qs.map(q => j('/api/m/psearch?s=1&q=' + enc(q + ' podcast')).then(r => r.shows || []).catch(() => []))),
      Promise.all(todo.map(look))]);
    if (!live(tok)) return;
    const mut = new Set(T.mut), mw = T.mutW.map(w => new RegExp('(^|[^\\p{L}\\p{N}])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(s|es)?(?=$|[^\\p{L}\\p{N}])', 'iu'));
    // a followed creator's own show is never judged by its title; your Video mutes still apply to every show
    const ok = (x, own) => x && x.bid && x.th && (own || !PJUNK.test(x.t)) && !(x.a || []).some(a => mut.has(a.id)) && !mw.some(r => r.test(x.t + ' ' + (x.a || []).map(a => a.n).join(' ')));
    const by = x => ((x.a || [])[0] || {}).id || '';
    const yours = new Set((ST.shows || []).map(s => s.bid));   // already under Your shows in Podcasts
    const l = [], seen = new Set(), chans = new Set();
    // k: 'c' a followed creator's own, 's' found by a search (one show per channel), 'p' popular
    const add = (x, k) => { if (l.length >= 16 || !ok(x, k === 'c') || seen.has(x.bid) || yours.has(x.bid) || (k === 's' && (!by(x) || chans.has(by(x))))) return; seen.add(x.bid); chans.add(by(x)); l.push(x); };
    T.fol.forEach(id => ((cp[id] || {}).s || []).forEach(x => add(x, 'c')));
    const best = list => list.filter(x => ok(x) && by(x)).slice(0, 3), nv = T.terms.slice(0, 4).length;
    rr(R.slice(0, nv).map(best)).forEach(x => add(x, 's'));
    rr(R.slice(nv).map(best)).forEach(x => add(x, 's'));
    const n = l.length;
    // 4. popular shows where you are, only to fill
    ((D && D.shelves) || []).flatMap(s => s.items).filter(x => x.kind === 'podcast').forEach(x => add(x, 'p'));
    ST.pfor = { sig, at: Date.now(), mine: n > 0, l }; save();
    draw(l, n > 0);
  }
  // Listen together, one tap from Listen Now
  const togCard = () => `<a class="tgc press" href="#together"><span class="ic3">${ic('users')}</span><span class="tx"><b>Listen together</b><small>The same song, at the same second, on a friend's phone</small></span>${ic('chevR')}</a>`;
  const OBS = [];
  const mixCard = (kind, A) => {
    const pic = kind === 'this' ? A.hero : art((A.top || []).find(playable) || {}) || A.hero;
    const img = `<div class="mixa${kind === 'this' ? '' : ' rd'}"><img src="${esc(pic)}" alt="" loading="lazy"><span><small>${kind === 'this' ? 'This is' : 'Radio'}</small>${esc(A.n)}</span></div>`;
    return kind === 'this'
      ? `<a class="sq press mix" href="#album/${esc(A.topMore)}">${img}<div class="hl">This is ${esc(A.n)}</div><div class="sub">Their top songs</div></a>`
      : `<a class="sq press mix" href="#mix/radio:${esc(A.id)}">${img}<div class="hl">${esc(A.n)} radio</div><div class="sub">Them and similar artists</div></a>`;
  };
  // a mix's cover: real album covers (never an artist banner, whose lettering got cropped: #39), four when there are
  // four different ones, else one
  const mosaic = urls => { const u = [...new Set(urls.filter(Boolean))]; return u.length >= 4 ? `<div class="mos4">${u.slice(0, 4).map(x => `<img src="${esc(x)}" alt="" loading="lazy">`).join('')}</div>` : u.length ? `<div class="mos4 one1"><img src="${esc(u[0])}" alt="" loading="lazy"></div>` : '<div class="mos4"></div>'; };
  // real interest in an artist before "This is" and radio cards show up for them (one play is never enough): you follow
  // them or saved an album of theirs, or 3 of their songs are in Liked songs, or you played 3 different songs of theirs
  // on 2 different days, or about 20 minutes of them in all
  function fanSet() {
    const ok = new Set(ST.artists.map(a => a.id)), by = {}, lv = {}, off = new Date().getTimezoneOffset() * 6e4;
    for (const x of ST.albums) for (const a of Array.isArray(x.a) ? x.a : []) if (a && a.id) ok.add(a.id);
    for (const x of ST.liked) { const a = (x.a || [])[0]; if (a && a.id && (lv[a.id] = (lv[a.id] || 0) + 1) >= 3) ok.add(a.id); }
    for (const l of ST.log) {
      if (!l.ai) continue;
      const o = by[l.ai] || (by[l.ai] = { s: new Set(), d: new Set(), sec: 0 });
      o.s.add(l.id); o.d.add(Math.floor((l.at - off) / 864e5)); o.sec += ((ST.plays[l.id] || {}).tr || {}).d || 180;
    }
    for (const id in by) { const o = by[id]; if (o.s.size >= 3 && o.d.size >= 2 || o.sec >= 1200) ok.add(id); }
    return ok;
  }
  const andList = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0] || '';
  /* Made for you, every day: once you've played 15 songs over 2 days, up to three mixes, made the next day and new each
     day after. Each is one corner of your taste: artists you play that go together (one lists the other among the
     artists their fans also like), your songs of theirs mixed with their other songs and songs of two artists close to them */
  const dailyCard = m => `<div class="sq press mix daily" data-go="mix/${esc(m.key)}"><div class="mixa">${mosaic(m.list.map(art))}<span><small>Made for you</small>${esc(m.t)}</span></div><div class="hl">${esc(m.t)}</div><div class="sub">${esc(andList(m.names))}</div></div>`;
  let dailyRun = null;
  function dailyMixes() {
    const today = dayKey();
    if (ST.dmix && ST.dmix.day === today) return Promise.resolve(ST.dmix.list);
    const off = new Date().getTimezoneOffset() * 6e4, t0 = Math.floor((Date.now() - off) / 864e5), days = new Set(); let n = 0;
    for (const l of ST.log) { const d = Math.floor((l.at - off) / 864e5); if (d < t0) { n++; days.add(d); } }
    if (n < 15 || days.size < 2) return Promise.resolve([]);
    return dailyRun || (dailyRun = dailyMake(today).finally(() => { dailyRun = null; }));
  }
  async function dailyMake(today) {
    const since = Date.now() - 45 * 864e5, by = {}, nm = {}, A = {};
    for (const l of ST.log) if (l.at >= since && l.ai && !rested(l.ai)) { by[l.ai] = (by[l.ai] || 0) + 1; nm[l.ai] = l.a; }
    const top = Object.keys(by).sort((a, b) => by[b] - by[a]).slice(0, 9);
    await Promise.all(top.map(id => artistOf(id).then(x => { A[id] = x; }, () => { })));
    if (!Object.keys(A).length) return [];   // offline: try again later, don't keep an empty day
    const near = (a, b) => fansOf(A[a]).some(f => f.bid === b) || fansOf(A[b]).some(f => f.bid === a);
    const groups = [];
    for (const id of top) { const g = groups.find(G => G.some(x => near(x, id))); if (g) g.push(id); else if (groups.length < 3) groups.push([id]); }
    let seed = [...today].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 2147483647, 7) || 1;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const mixUp = l => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; } return l; };
    const lead = tr => ((tr && tr.a) || [])[0] || {};
    const out = [];
    for (const G of groups) {
      if (G.reduce((s, id) => s + by[id], 0) < 4) continue;   // too little of it yet to be a corner of your taste
      const ids = new Set(G);
      const mine = Object.values(ST.plays).filter(p => ids.has(lead(p.tr).id)).sort((a, b) => b.n - a.n).map(p => p.tr).concat(ST.liked.filter(x => ids.has(lead(x).id)));
      // their songs (YouTube Music's list of them, most played first), and three artists close to them you don't play yet
      const S2 = await Promise.all(G.slice(0, 3).map(id => songsOf(id).then(o => o.all.slice(0, 30), () => (A[id] || {}).top || [])));
      const close = uniqBid(G.flatMap(id => fansOf(A[id]))).filter(x => !by[x.bid] && !rested(x.bid)).slice(0, 3);
      const B = await Promise.all(close.map(x => artistOf(x.bid).catch(() => null)));
      const pools = [mixUp(mine.slice(0, 16)), mixUp(S2.flat()), mixUp(B.flatMap(b => ((b || {}).top || []).slice(0, 5)))];
      const seen = new Set(), list = [], ok = x => x && x.id && !seen.has(x.id) && playable(x) && !NOTSONG(x) && notRested(x);
      // one of yours, one of their others, one of yours, one from close by...
      for (let i = 0; list.length < 40 && pools.some(p => p.length); i++) {
        const want = pools[[0, 1, 0, 2, 1, 0, 2, 1][i % 8]], x = (want.length ? want : pools.find(p => p.length)).shift();
        if (ok(x)) { seen.add(x.id); list.push(slim(x)); }
      }
      if (list.length >= 12) out.push({ key: 'daily:' + (out.length + 1), t: 'Daily mix ' + (out.length + 1), names: [...new Set(G.map(id => (A[id] || {}).n || nm[id]).concat(close.map(x => x.t)).filter(Boolean))].slice(0, 4), list });
    }
    ST.dmix = { day: today, list: out };
    if (ST.mixed) for (const k in ST.mixed) if (/^daily:/.test(k)) delete ST.mixed[k];   // edits to yesterday's mixes stay with yesterday
    save();
    return out;
  }
  async function forYou(tok, H) {
    const box = $('#foryou'); if (!box) return;
    const As = (await Promise.all((await seedArtists(6)).map(a => artistOf(a.id).catch(() => null)))).filter(x => x && x.n);
    if (!live(tok)) return;
    if (!As.length) { box.innerHTML = ''; ytmShelves(H, new Set()); return; }
    const known = new Set([...topArtists(60).map(a => a.id), ...ST.artists.map(a => a.id)]);
    const songsOf = As.flatMap(A => (A.top || []).filter(playable).slice(0, 2));
    const digCard = (l, t, s, urls) => `<div class="sq press mix dig ${l}" data-go="mix/${l}"><div class="mixa">${mosaic(urls)}<span><small>Mix</small>${esc(t)}</span></div><div class="hl">${esc(t)}</div><div class="sub">${esc(s)}</div></div>`;
    const dm = ST.dmix && ST.dmix.day === dayKey() ? ST.dmix.list : [];
    const cards = [...dm.map(dailyCard), digCard('deep', 'Deep cuts', 'Under a million plays', songsOf.map(art)), digCard('obscure', 'Obscure', 'Thousands of plays, tiny artists', uniqBid(As.flatMap(fansOf)).map(x => x.th))];
    const rep7 = onRepeat(), forgot = forgotten();
    const lcard = (l, t, sub, list) => `<div class="sq press mix dig ${l}" data-go="mix/${l}"><div class="mixa">${mosaic(list.map(art))}<span><small>Mix</small>${esc(t)}</span></div><div class="hl">${esc(t)}</div><div class="sub">${esc(sub)}</div></div>`;
    if (rep7.length >= 4) cards.push(lcard('repeat', 'On repeat', 'Your songs this week', rep7));
    if (forgot.length >= 4) cards.push(lcard('forgot', 'Forgotten favourites', 'Loved before, not lately', forgot));
    const F = fanSet();
    As.filter(A => F.has(A.id)).slice(0, 4).forEach(A => { if (A.topMore) cards.push(mixCard('this', A)); if (A.radio && (A.top || []).length) cards.push(mixCard('radio', A)); });
    let h = shelf('Made for you', topArtists(3).length >= 2 ? 'From the artists you play most' : 'From a first mix, until you play more', cards.join(''));
    // smaller artists you haven't played, close to the ones you have
    const disc = uniqBid(As.flatMap(fansOf)).filter(x => !known.has(x.bid)).sort((a, b) => (plays(a) || 1e9) - (plays(b) || 1e9));
    if (disc.length >= 4) h += shelfOf({ title: 'Artists to discover', sub: 'Smaller artists close to what you play', items: disc.slice(0, 14) });
    const fans = [];
    As.filter(A => F.has(A.id)).slice(0, 2).forEach(A => {
      const feat = (A.shelves || []).find(s => /featured on/i.test(s.title));
      if (feat && feat.items.length) { const s1 = shelfOf({ title: 'For fans of ' + A.n, items: feat.items }); if (s1) fans.push([A.n, s1]); }
    });
    // phone: one "For fans of" with a chip per artist; the chip swaps the row (radio buttons, no script)
    if (wide() || fans.length < 2) h += fans.map(f => f[1]).join('');
    else h += `<div class="fans8"><div class="sh"><h2>For fans of</h2></div><div class="chips fanc" role="radiogroup" aria-label="For fans of">${fans.map((f, i) => `<label class="chip"><input type="radio" name="fans8" value="${i}"${i ? '' : ' checked'}>${esc(f[0])}</label>`).join('')}</div>${fans.map((f, i) => `<div class="fanr" data-f="${i}">${f[1]}</div>`).join('')}</div>`;
    h += '<div id="gshelves"></div>';
    box.innerHTML = h; sync();
    // today's mixes, the first time Listen Now opens today: they join the front of the shelf when they're made
    if (!dm.length) dailyMixes().then(l => {
      const c = live(tok) && $('.dig.deep', box); if (!c || !l.length) return;
      const r = c.parentElement, x0 = r.scrollLeft;
      c.insertAdjacentHTML('beforebegin', l.map(dailyCard).join('')); sync();
      if (x0 < 4) r.scrollLeft = 0;   // the shelf stays at its start, where the new mixes are
    }).catch(() => { });
    // the dig covers become the mix's own songs once it's ready
    digList('deep').then(l => { const c = live(tok) && $('.dig.deep .mixa'); if (c && l.length >= 4) c.firstElementChild.outerHTML = mosaic(l.slice(0, 8).map(art)); }).catch(() => { });
    const close = new Set([...known, ...As.map(A => A.id), ...As.flatMap(fansOf).map(x => x.bid)]);
    ytmShelves(H, close);
    commPls(tok, As);
    moreShelves(tok, As, close);
    // the genres you follow: the first shelves of each
    for (const g of ST.genres.slice(0, 5)) {
      try {
        const C = g.bid ? await j(`/api/m/category?b=${enc(g.bid)}&p=${enc(g.p || '')}`) : await j('/api/m/mood?p=' + enc(g.p || ''));
        if (!live(tok)) return;
        const el = $('#gshelves'); if (!el) return;
        el.insertAdjacentHTML('beforeend', (C.shelves || []).slice(0, 2).map(s => shelfOf({ title: g.n, sub: s.title && !/^songs$/i.test(s.title) ? s.title : 'A genre you follow', items: s.items })).join(''));
        sync();
      } catch (e) { /* the next genre */ }
    }
  }

  /* ================= Listen Now, made on this phone ================= */
  // The top card: a mix for this moment (#32, #41-43). Parts of the day, each with a line and its colours.
  const BANDS = [
    [5, 8, 'early', 'Soft and slow, for waking up.', ['#ffb340', '#ff6a3d', '#64d2ff']],
    [8, 11, 'morning', 'Easy, bright and awake.', ['#ffd60a', '#ff9f0a', '#30b0c7']],
    [11, 14, 'midday', 'Light on its feet.', ['#30d158', '#64d2ff', '#ffd60a']],
    [14, 17, 'afternoon', 'Steady, for getting things done.', ['#30d158', '#0a84ff', '#ffd60a']],
    [17, 19, 'golden', 'Warm light, long shadows.', ['#ff9f0a', '#ff375f', '#ffd60a']],
    [19, 21, 'evening', 'Warm, for winding down.', ['#ff9f0a', '#ff375f', '#bf5af2']],
    [21, 24, 'night', 'Low lights, good company.', ['#5e5ce6', '#ff2d78', '#0a84ff']],
    [0, 3, 'late', 'Slow, warm and a little blue.', ['#ff6a3d', '#7b5cff', '#ff2d78']],
    [3, 5, 'small', 'Hushed, for the quiet hours.', ['#5856d6', '#30b0c7', '#ff2d78']]];
  const band = (d = new Date()) => BANDS.find(b => d.getHours() >= b[0] && d.getHours() < b[1]);
  // its name: never "Monday afternoon"; picked for the hour, the day and the week, and not repeated soon (DRAFT names)
  const NAMES = {
    early: ['Before the kettle', 'First light', 'Eyes half open', 'Slow start', 'Up with the birds', 'Soft launch'],
    morning: ['Coffee, then everything', 'Out the door', 'Commute mode', 'Fresh start', 'Sun on the desk', 'Morning, properly'],
    midday: ['Midday drift', 'Lunch break', 'Halfway there', 'Sun at the top', 'Window seat'],
    afternoon: ['Second wind', 'Heads down', 'The long middle', 'Afternoon in motion', 'Tea and focus'],
    golden: ['Golden hour', 'The walk home', 'Off the clock', 'Long shadows', 'Sunset run'],
    evening: ['Dinner is on', 'Lights low', 'Kitchen dance', 'Evening, unwinding', 'Feet up'],
    night: ['After hours', 'Night drive', 'Headphones on', 'City lights', 'One more song'],
    late: ['Still awake?', 'Midnight snack', 'Under the covers', 'Moonlit and blue', 'The 2 am club'],
    small: ['The quiet hours', 'Night shift', 'Before the birds', 'Nobody else is up'] };
  const DAYNAMES = {   // day of the week (0 is Sunday) and part of the day
    '1:early': ['Monday, gently'], '1:morning': ['Monday, gently', 'Back at it'],
    '5:golden': ['Friday, finally'], '5:evening': ['Friday, finally', 'Weekend loading'], '5:night': ['Friday night', 'Out tonight'],
    '6:early': ['No alarm today'], '6:morning': ['Slow Saturday', 'Pancake hours', 'Nowhere to be'], '6:night': ['Saturday night', 'Out tonight'],
    '0:early': ['No alarm today'], '0:morning': ['Sunday, slowly', 'Late breakfast', 'Nowhere to be'], '0:afternoon': ['Sunday drive'], '0:evening': ['Sunday reset', 'Tomorrow can wait'] };
  const UID = (() => { let u = localStorage.getItem('gt.music.uid'); if (!u) { u = Math.random().toString(36).slice(2, 10); try { localStorage.setItem('gt.music.uid', u); } catch (e) { /* full */ } } return u; })();
  const hsh = x => { let h = 2166136261; for (const c of String(x)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const smix = (l, seed) => { l = l.slice(); let a = seed >>> 0 || 1; const r = () => { a = a + 0x6D2B79F5 >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; } return l; };
  const bandKey = (d = new Date()) => dayKey(d) + ':' + band(d)[2];
  function hourName(d = new Date()) {
    const k = bandKey(d);
    if (ST.hname && ST.hname.k === k) return ST.hname.t;
    const b = band(d)[2], special = DAYNAMES[d.getDay() + ':' + b] || [], first = (ST.days[dayKey(d)] || 0) < 1 && /early|morning|midday/.test(b) ? ['First song of the day'] : [];
    const used = ST.hlog || [], fresh = l => l.filter(x => !used.includes(x));
    const pool = fresh(special.concat(first)).length && hsh(k + UID) % 5 < 3 ? fresh(special.concat(first)) : fresh(NAMES[b]).length ? fresh(NAMES[b]) : NAMES[b];
    const t = pool[hsh(UID + k) % pool.length];
    ST.hname = { k, t }; ST.hlog = [t].concat(used.filter(x => x !== t)).slice(0, 10); save();
    return t;
  }
  function hourPool() {
    const now = new Date(), h = now.getHours(), cut = Date.now() - 120 * 864e5, n = {};
    for (const l of ST.log) { if (l.at < cut) continue; const lh = new Date(l.at).getHours(); if (Math.min(Math.abs(lh - h), 24 - Math.abs(lh - h)) <= 2) n[l.id] = (n[l.id] || 0) + 1; }
    let ids = Object.keys(n).sort((a, b) => n[b] - n[a]);
    if (ids.length < 10) ids = ids.concat(Object.keys(ST.plays).sort((a, b) => ST.plays[b].n - ST.plays[a].n).filter(id => !n[id]));
    return ids.map(id => ST.plays[id] && ST.plays[id].tr).filter(Boolean).filter(notRested).slice(0, 60);
  }
  // the mix itself, the same for the whole part of the day: your songs for this hour, or before you have any, a fresh
  // mix from YouTube Music's moods for this time of day, shuffled for this phone
  let HM = null;
  function hourMix(H) {
    const k = bandKey();
    if (HM && HM.k === k) return HM.p;
    const c = ST.mixc && ST.mixc.hour;
    if (c && c.k === k && c.list.length) { HM = { k, p: Promise.resolve(c) }; return HM.p; }
    const p = (async () => {
      const pool = hourPool(); let list, starter = false;
      if (pool.length >= 8) list = smix(pool, hsh(k + UID));
      else { starter = true; const st = await starterMix(H, k); list = pool.concat(st.filter(x => !pool.some(y => y.id === x.id))); }
      const o = { k, starter, list: list.slice(0, 50).map(slim) };
      if (o.list.length) { ST.mixc = ST.mixc || {}; ST.mixc.hour = o; save(); }
      return o;
    })();
    HM = { k, p }; p.catch(() => { HM = null; });
    return p;
  }
  const BANDMOOD = { early: /chill|relax|feel good|commute/i, morning: /energi|feel good|commute|focus/i, midday: /feel good|focus|energi/i, afternoon: /focus|workout|feel good/i, golden: /chill|feel good|romance/i, evening: /chill|relax|romance|party/i, night: /party|romance|chill/i, late: /sleep|sad|romance|chill/i, small: /sleep|chill|relax/i };
  async function starterMix(H, k) {
    // before there's enough listening: the artists you follow and the songs you like (Get started fills both), taking turns
    // so no one artist runs the mix. Too few of those and the mood playlists below make up the rest
    const seed = await seedMix(k);
    if (seed.length >= 10) return seed;
    H = H || LASTH || await j('/api/m/home').catch(() => ({}));
    const moods = (H.moods || []).filter(m => BANDMOOD[band()[2]].test(m.n));
    const pick = smix(moods, hsh(k + UID)).slice(0, 2);
    const items = (await Promise.all(pick.map(m => j('/api/m/mood?p=' + enc(m.p)).catch(() => ({}))))).flatMap(C => (C.shelves || []).flatMap(x => x.items));
    const lists = smix(items.filter(x => x.bid && x.kind === 'playlist'), hsh(UID + k)).slice(0, 3);
    const tracks = (await Promise.all(lists.map(x => j('/api/m/album/' + x.bid).then(r => (r.tracks || []).filter(t => playable(t) && t.kind === 'song')).catch(() => [])))).flat();
    let all = seed.concat(items.filter(playable), tracks);
    if (all.length < 10) all = all.concat((H.shelves || []).flatMap(x => x.items).filter(playable));
    const seen = new Set(), out = [];
    for (const x of smix(all, hsh(k + UID + 'm'))) if (!seen.has(x.id) && notRested(x)) { seen.add(x.id); out.push(x); }
    return out;
  }
  async function seedMix(k) {
    const As = ST.artists.filter(a => a && a.id && !rested(a.id)).slice(0, 8);
    if (!As.length && !ST.liked.length) return [];
    const tops = await Promise.all(As.map(a => artistOf(a.id).then(A => smix((A.top || []).filter(playable), hsh(k + a.id)).slice(0, 6)).catch(() => [])));
    const lists = tops.concat([smix(ST.liked.filter(playable), hsh(k + 'liked')).slice(0, 20)]);
    const seen = new Set(), out = [];
    for (let i = 0; lists.some(l => l.length > i); i++) for (const l of lists) { const x = l[i]; if (x && !seen.has(x.id) && !nope(x.id) && notRested(x)) { seen.add(x.id); out.push(x); } }
    return out;
  }
  // whose music the rest of Listen Now is made from: the artists you play, or before there are two, the first mix's
  async function seedArtists(n) {
    const t = topArtists(n); if (t.length >= 2) return t;
    const o = await hourMix(LASTH).catch(() => null), by = {};
    for (const x of (o && o.list) || []) { const a = (x.a || [])[0]; if (a && a.id && !rested(a.id)) { by[a.id] = by[a.id] || { id: a.id, n: a.n, c: 0 }; by[a.id].c++; } }
    return t.concat(Object.values(by).filter(a => !t.some(x => x.id === a.id)).sort((x, y) => y.c - x.c)).slice(0, n);
  }
  const POS = [[-9, -26, 10], [6, 18, 0], [-1, 0, 0], [12, 34, 14]];
  const posCss = i => { const [r, x, y] = POS[i % POS.length]; return `--r:${r}deg;--x:${x}px;--y:${y}px;z-index:${i === 2 ? 3 : i === 3 ? 0 : i + 1}`; };
  // the switch and the settings button sit on the card, which runs to the very top (#42, #43)
  function meshHTML() {
    const d = new Date(), B = band(d), nm = hourName(d);
    return `<div class="mesh2" id="mesh" data-go="mix/hour" style="--c0:${B[4][0]};--c1:${B[4][1]};--c2:${B[4][2]};--top:${topOf(B[4][0])}"><div class="mbg" aria-hidden="true"></div>
      ${wide() ? '' : `<div class="mrow">${modeSw()}${setBtn}</div>`}
      <div class="mtx"><div class="eyb">${d.toLocaleDateString('en-GB', { weekday: 'long' })} · ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase()}</div><div class="mt">${esc(nm)}</div><div class="ml">${esc(B[3])}</div></div>
      <div class="stack" id="stack">${[0, 1, 2].map(i => `<i style="${posCss(i)}"></i>`).join('')}</div>
      <div class="mbot"><div class="mwho" id="mwho"></div><div class="mfirst" id="mfirst">Putting it together</div></div>
      <button class="play press" data-a="lmix" data-l="hour" aria-label="Play ${esc(nm)}">${ic('play', 1)}</button></div>`;
  }
  // the strip behind the status bar takes the card's top colour while the card is in view
  const topOf = hex => { const n = parseInt(hex.slice(1), 16), f = c => Math.round(c * .42).toString(16).padStart(2, '0'); return '#' + f(n >> 16 & 255) + f(n >> 8 & 255) + f(n & 255); };
  let tintSent = '';
  function meshTint() {
    const m = $('#mesh'), want = m && route().k === 'listen' && !isNP() && !document.body.classList.contains('sh-on') && m.getBoundingClientRect().bottom > 60 && scrollY < 140 ? m.style.getPropertyValue('--top') : '#000000';
    if (want === tintSent) return; tintSent = want;
    try { if (window.GTNative && GTNative.topTint) GTNative.topTint(want); } catch (e) { /* older app */ }
  }
  new MutationObserver(() => meshTint()).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  function meshFill(o) {
    const st = $('#stack'), L = (o && o.list) || [];
    const pics = [...new Set(L.map(art).filter(Boolean))].slice(0, 4);
    if (st && pics.length) st.innerHTML = pics.map((u, i) => `<img src="${esc(u)}" alt="" style="${posCss(i)}">`).join('');
    const names = [...new Set(L.map(x => (x.a[0] || {}).n).filter(Boolean))], f = L[0];
    const w = $('#mwho'), fs = $('#mfirst');
    if (w) w.textContent = names.length > 3 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more` : names.join(', ');
    if (fs) fs.innerHTML = f ? `Starts with <b>${esc(f.t)}</b> · ${esc(an(f))}` : 'Play a few songs and this fills in';
    meshRun();
  }
  // the covers trade places, like the design board
  let meshT = 0;
  function meshRun() {
    clearInterval(meshT);
    meshT = setInterval(() => {
      const st = $('#stack'); if (!st) { clearInterval(meshT); return; }
      if (document.hidden || isNP() || st.getBoundingClientRect().bottom < 0) return;
      const im = $$('img', st); if (im.length < 2) return;
      im.forEach(x => { x.dataset.p = ((+x.dataset.p || im.indexOf(x)) + 1) % im.length; x.style.cssText = posCss(+x.dataset.p); });
    }, 2800);
  }
  // your songs this week, most played first
  function onRepeat() {
    const cut = Date.now() - 7 * 864e5, n = {};
    for (let i = ST.log.length - 1; i >= 0 && ST.log[i].at >= cut; i--) n[ST.log[i].id] = (n[ST.log[i].id] || 0) + 1;
    return Object.keys(n).filter(id => n[id] >= 2 && ST.plays[id]).sort((a, b) => n[b] - n[a]).map(id => ST.plays[id].tr).slice(0, 40);
  }
  // played a lot before, not in the last six weeks
  function forgotten() {
    const last = {}; for (const l of ST.log) last[l.id] = l.at;
    const cut = Date.now() - 42 * 864e5;
    return Object.values(ST.plays).filter(p => p.n >= 3 && (last[p.tr.id] || 0) < cut).sort((a, b) => b.n - a.n).map(p => p.tr).slice(0, 40);
  }
  // the depth dial: Popular, Deep cuts, Obscure, from the artists you play most
  const DIGC = {};
  const DEPTH = [['pop', 'Popular', 'Their biggest songs'], ['deep', 'Deep cuts', 'Under 1M plays'], ['obscure', 'Obscure', 'Thousands of plays']];
  function digList(l) {
    if (DIGC[l]) return DIGC[l];
    DIGC[l] = seedArtists(5).then(S => { const seeds = S.map(a => a.id); return l === 'pop' ? Promise.all(seeds.slice(0, 3).map(id => artistOf(id).then(A => (A.top || []).filter(playable).slice(0, 8)).catch(() => []))).then(x => mix(x.flat())) : digCuts(seeds, l); }).catch(e => { delete DIGC[l]; throw e; });
    return DIGC[l];
  }
  let DIAL = 1;
  function dialHTML() {
    const box = $('#dial'); if (!box) return;
    const [k, n, sub] = DEPTH[DIAL];
    box.innerHTML = `<div class="depth"><div class="val"><b>${n}</b><span>${sub}</span></div>
      <input type="range" min="0" max="2" step="1" value="${DIAL}" data-depth aria-label="How deep to dig">
      <div class="dl">${DEPTH.map(d => `<span>${d[1]}</span>`).join('')}</div><div id="dlist" class="dlist"><div class="skl" style="height:52px;margin-top:8px"></div><div class="skl" style="height:52px;margin-top:8px"></div></div>
      <div class="dialb"><button class="pill press" data-a="dialplay">${ic('play', 1)}Play ${n.toLowerCase()}</button><button class="pill g press" data-go="mix/${k}">Open</button></div></div>`;
    const tok = RT;
    digList(k).then(l => { if (!live(tok) || DEPTH[DIAL][0] !== k) return; const full = mixFinal(k, l), L = full.slice(0, 4), kk = keep(full, n + ', for you', { seq: true, mix: k }); const el = $('#dlist'); if (el) { el.innerHTML = L.length ? L.map((x, i) => row(x, kk, i)).join('') : '<p class="foot">Play a few more songs and this fills in.</p>'; el.dataset.k = kk; } sync(); }).catch(() => { const el = $('#dlist'); if (el) el.innerHTML = '<p class="foot">That did not load. Check your connection.</p>'; });
  }
  document.addEventListener('input', e => { const r = e.target.closest('[data-depth]'); if (!r) return; const v = +r.value; if (v === DIAL) return; DIAL = v; const [, n, sub] = DEPTH[v]; const box = r.closest('.depth'); $('.val b', box).textContent = n; $('.val span', box).textContent = sub; clearTimeout(dialT); dialT = setTimeout(dialHTML, 220); });
  let dialT = 0;
  // memories: this week a year ago, and albums you started but never finished
  async function memories(tok) {
    const box = $('#mem'); if (!box) return;
    const yr = Date.now() - 365 * 864e5, n = {};
    for (const l of ST.log) if (Math.abs(l.at - yr) < 3.5 * 864e5) n[l.id] = (n[l.id] || 0) + 1;
    const ago = Object.keys(n).filter(id => ST.plays[id]).sort((a, b) => n[b] - n[a]).slice(0, 12).map(id => Object.assign({}, ST.plays[id].tr, { _n: n[id] }));
    let h = '';
    if (ago.length >= 3) { const k = keep(ago, 'A year ago'); h += shelf('This week, a year ago', 'Lost memories', ago.map((x, i) => `<div class="sq press" data-play data-id="${esc(x.id)}" data-k="${k}" data-i="${i}"><img class="art" src="${esc(art(x))}" alt="" loading="lazy"><div class="hl one">${esc(x.t)}</div><div class="sub one">${esc(an(x))} · ${x._n} play${x._n === 1 ? '' : 's'}</div></div>`).join('')); }
    h += '<div id="halfh"></div><div id="chartsr"></div>';
    box.innerHTML = h; sync();
    // half-heard: albums with two or more songs played, checked against their full track list
    const al = {};
    for (const p of Object.values(ST.plays)) { const a = p.tr.al; if (a && a.id && /^MPRE/.test(a.id)) (al[a.id] = al[a.id] || { id: a.id, n: a.n, ids: new Set(), th: art(p.tr) }).ids.add(p.tr.id); }
    const cand = Object.values(al).filter(a => a.ids.size >= 2).sort((a, b) => b.ids.size - a.ids.size).slice(0, 8);
    const half = [];
    for (const a of cand) {
      try { const A = await j('/api/m/album/' + a.id); if (!live(tok)) return; const tot = (A.tracks || []).filter(playable).length; if (tot >= 5 && a.ids.size < tot * .7) half.push({ bid: a.id, t: A.t || a.n, th: A.th || a.th, got: a.ids.size, tot }); } catch (e) { /* skip */ }
      if (half.length >= 6) break;
    }
    const hh = $('#halfh');
    if (hh && half.length >= 2) { hh.innerHTML = shelf("Albums you've half-heard", 'Finish them', half.map(x => `<a class="sq press" href="#album/${esc(x.bid)}"><img class="art" src="${esc(x.th)}" alt="" loading="lazy"><div class="hl one">${esc(x.t)}</div><div class="sub one">${x.got} of ${x.tot} songs played</div></a>`).join('')); }
    // the charts where you are
    const cc = SET.cc || ((navigator.language || '').split('-')[1] || 'ZZ').toUpperCase();
    try {
      const C = await j('/api/m/charts?c=' + enc(cc)); if (!live(tok)) return;
      const top = (C.artists || []).slice(0, 5), el = $('#chartsr');
      const mvT = x => x.move === 'up' ? 'Up this week' : x.move === 'down' ? 'Down this week' : x.move === 'new' ? 'New entry' : 'Steady';
      // phone: Apple TV's ranked shelf, the big outlined number beside the picture, the movement under the name
      if (el && top.length >= 3) el.innerHTML = shelf('Charts', cc === 'ZZ' ? 'Global' : (new Intl.DisplayNames(['en'], { type: 'region' }).of(cc) || cc), top.map((x, i) => wide() ? `<a class="cc press" href="#charts"><img src="${esc(x.th)}" alt="" loading="lazy"><small>#${x.rank || i + 1} ${cc === 'ZZ' ? 'Global' : esc(cc)}</small><b class="one">${esc(x.t)}</b><span>${mvT(x)}</span></a>` : `<a class="rk8 press" href="#charts" aria-label="Number ${x.rank || i + 1} ${cc === 'ZZ' ? 'Global' : esc(cc)}: ${esc(x.t)}"><span class="num" aria-hidden="true">${x.rank || i + 1}</span><span class="w"><img src="${esc(x.th)}" alt="" loading="lazy"><b class="one">${esc(x.t)}</b><span>${mvT(x)}</span></span></a>`).join(''), 'rail', '#charts');
    } catch (e) { /* no charts today */ }
  }
  async function playLocal(l) {
    if (l === 'hour') { try { const o = await hourMix(LASTH), L = mixFinal('hour', o.list); if (!L.length) { toast('Nothing to play yet. Check your connection.'); return; } playList(L, 0, hourName()); ST.fromK = 'hour'; } catch (e) { toast('That did not load. Check your connection.'); } return; }
    const list = l === 'repeat' ? onRepeat() : forgotten();
    if (list.length) playList(list, 0, l === 'repeat' ? 'On repeat' : 'Forgotten favourites', true);
  }
  async function playDig(level) {
    const seeds = topArtists(5).map(a => a.id);
    if (ST.cur && ST.cur.a && ST.cur.a[0] && ST.cur.a[0].id && !seeds.includes(ST.cur.a[0].id)) seeds.unshift(ST.cur.a[0].id);
    if (!seeds.length) { toast('Play a few songs first'); return; }
    toast(level === 'obscure' ? 'Digging for obscure songs' : 'Finding deep cuts');
    try {
      const l = await digCuts(seeds, level);
      if (l.length < 3) { toast('Not enough found this time. Try again later.'); return; }
      playList(l, 0, level === 'obscure' ? 'Obscure, for you' : 'Deep cuts, for you');
    } catch (e) { toast('That did not load. Check your connection.'); }
  }
  // Mixes open as playlist pages (#40, #44): cover, songs, Play and Shuffle. Songs you add or take out stay with the mix.
  const MIXT = { deep: ['Deep cuts', 'Under a million plays, from your artists and ones close to them'], obscure: ['Obscure', 'Thousands of plays, from very small artists'], pop: ['Popular', 'The biggest songs of the artists you play most'], repeat: ['On repeat', 'Your songs this week'], forgot: ['Forgotten favourites', 'Loved before, not lately'] };
  async function mixMeta(key) {
    if (key === 'hour') return [hourName(), band()[3]];
    if (key.startsWith('daily:')) { const m = (await dailyMixes()).find(x => x.key === key); return m ? [m.t, andList(m.names)] : ['Daily mix', '']; }
    if (key.startsWith('radio:')) { const A = await artistOf(key.slice(6)).catch(() => ({})); return [(A.n || 'Artist') + ' radio', 'Them and similar artists']; }
    return MIXT[key] || ['Mix', ''];
  }
  async function radioOf(id) {
    const A = await artistOf(id), seed = (A.top || []).find(playable); if (!seed) return [];
    const d = await j(`/api/m/next/${seed.id}?list=${enc(A.radio || '')}&audio=1`);
    return [seed].concat(d.tracks.filter(x => playable(x) && x.id !== seed.id));
  }
  async function mixBase(key) {
    if (key === 'hour') return (await hourMix(LASTH)).list;
    if (key === 'repeat') return onRepeat();
    if (key === 'forgot') return forgotten();
    if (key.startsWith('daily:')) { const m = (await dailyMixes()).find(x => x.key === key); return m ? m.list : []; }
    const c = ST.mixc && ST.mixc[key]; if (c && c.day === dayKey() && c.list.length) return c.list;
    const l = /^(deep|obscure|pop)$/.test(key) ? await digList(key) : key.startsWith('radio:') ? await radioOf(key.slice(6)) : [];
    if (l.length) {
      ST.mixc = ST.mixc || {}; ST.mixc[key] = { day: dayKey(), list: l.slice(0, 60).map(slim) };
      const old = Object.keys(ST.mixc).filter(x => x !== 'hour' && ST.mixc[x].day !== dayKey()); old.forEach(x => delete ST.mixc[x]);
      save();
    }
    return l;
  }
  const mixEd = key => { ST.mixed = ST.mixed || {}; return ST.mixed[key] || (ST.mixed[key] = { add: [], rm: [] }); };
  function mixFinal(key, base) { const e = (ST.mixed || {})[key] || { add: [], rm: [] }, rm = new Set(e.rm), add = e.add.filter(x => !rm.has(x.id)); return add.concat((base || []).filter(x => !rm.has(x.id) && !nope(x.id) && !add.some(y => y.id === x.id))); }
  // a mix, kept: a copy in your playlists of the songs it has today
  const saveBtn = (key, k) => { const had = ST.pls.some(p => p.from === key + '@' + dayKey()); return `<button class="pill g press" data-a="mixsave" data-mix="${esc(key)}" data-k="${k}">${ic(had ? 'check' : 'library')}${had ? 'Saved' : 'Save to Library'}</button>`; };
  function mixSave(a) {
    const L = LISTS[a.dataset.k]; if (!L || !L.list.length) return;
    const from = a.dataset.mix + '@' + dayKey(), had = ST.pls.find(p => p.from === from);
    if (had) { location.hash = 'pl/' + had.id; return; }
    const n = /^daily:/.test(a.dataset.mix) ? L.name + ' · ' + new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : L.name;
    const p = { id: 'p' + Date.now().toString(36), n, tracks: [], at: Date.now(), from };
    ST.pls.unshift(p); plAdd(p, L.list);
    a.innerHTML = ic('check') + 'Saved'; toast('Saved to your Library');
  }
  async function pMix(tok, main, key) {
    key = decodeURIComponent(key || 'hour');
    const bk = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#" data-a="back" aria-label="Back">${ic('chevL')}</a></div>`;
    main.innerHTML = bk + `<div class="alh"><div class="skl cv" style="width:min(260px,70vw);aspect-ratio:1;border-radius:16px"></div></div>`;
    let base, meta;
    try { [base, meta] = await Promise.all([mixBase(key), mixMeta(key)]); } catch (e) { if (live(tok)) main.innerHTML = bk + errBox('This mix could not load. Check your connection.', 'reload'); return; }
    if (!live(tok)) return;
    const list = mixFinal(key, base).filter(playable), [t, sub] = meta, k = keep(list, t, { seq: true, mix: key });
    const B = band()[4], g = key === 'hour' ? `linear-gradient(135deg,${B[0]},${B[2]})` : '';
    main.innerHTML = bk + `<div class="alh"><div class="mixcv dig ${esc(key.split(':')[0])}"${g ? ` style="--g:${g}"` : ''}>${mosaic(list.slice(0, 12).map(art))}<span><small>${key.startsWith('radio:') ? 'Radio' : key.startsWith('daily:') ? 'Made for you' : 'Mix'}</small>${esc(t)}</span></div>
      <div class="meta"><div class="t1">${esc(t)}</div><div class="foot">${esc(sub)}${list.length ? ` · ${list.length} songs` : ''}</div>
      ${list.length ? `<div class="btn2"><button class="pill press" data-a="playall" data-k="${k}">${ic('play', 1)}Play</button><button class="pill g press" data-a="shufall" data-k="${k}">${ic('shuffle')}Shuffle</button></div>` : ''}</div></div>
      <div class="mixadd"><button class="pill g press" data-a="addsongs" data-mix="${esc(key)}">${ic('plus')}Add songs</button>${list.length ? saveBtn(key, k) : ''}</div>
      <div style="margin-top:10px">${list.map((x, i) => row(x, k, i)).join('') || `<div class="empty"><b>Nothing here yet</b>Play a few songs and this mix fills in, or add some yourself.</div>`}</div>
      <p class="alf">Songs you add stay in this mix. Take one out with ···.</p>`;
    sync();
  }
  async function artistRadio(id) {
    try {
      const A = await artistOf(id), seed = (A.top || []).find(playable);
      if (!seed) { toast('No radio for this artist yet'); return; }
      const d = await j(`/api/m/next/${seed.id}?list=${enc(A.radio || '')}&audio=1`);
      const l = [seed].concat(d.tracks.filter(x => playable(x) && x.id !== seed.id));
      playList(l, 0, A.n + ' radio');
    } catch (e) { toast('The radio could not start. Check your connection.'); }
  }

  let Q = '', SCOPE = 'top', suggT = 0;
  function pSearch(tok, main, arg) {
    Q = arg ? decodeURIComponent(arg) : '';
    main.innerHTML = `${head('Search')}
      <form class="field${Q ? ' has' : ''}" id="field" role="search">${ic('search')}<input id="q" type="search" placeholder="Songs, artists, albums, lyrics" value="${esc(Q)}" autocomplete="off" enterkeyhint="search"><button type="button" class="x" data-a="clearq" aria-label="Clear">${ic('x')}</button></form>
      <div id="sugg" class="sugg"></div>${Q ? '' : WTILES()}<div id="sres"></div>`;
    const q = $('#q'), f = $('#field');
    f.addEventListener('submit', e => { e.preventDefault(); const v = q.value.trim(); if (v) { q.blur(); location.hash = 'search/' + enc(v); } });
    q.addEventListener('input', () => {
      f.classList.toggle('has', !!q.value);
      clearTimeout(suggT);
      const v = q.value.trim();
      if (!v) { $('#sugg').innerHTML = ''; return; }
      suggT = setTimeout(() => j('/api/m/suggest?q=' + enc(v)).then(l => { if (q.value.trim() === v && live(tok)) $('#sugg').innerHTML = l.map(s => `<button data-go="search/${enc(s)}">${ic('search')}${esc(s)}</button>`).join(''); }).catch(() => { }), 220);
    });
    if (Q) results(tok); else browse(tok);
  }
  async function browse(tok) {
    const box = $('#sres');
    box.innerHTML = `<div class="sh"><h2>Browse</h2></div><div class="cats">${Array.from({ length: 8 }, () => '<div class="skl" style="aspect-ratio:16/10"></div>').join('')}</div>`;
    try {
      const C = await j('/api/m/categories');
      if (!live(tok)) return;
      box.innerHTML = C.slice(0, 3).map(s => `<div class="sh"><h2>${esc(s.title)}</h2></div><div class="cats">${s.items.map(x => { const ck = x.bid + '|' + (x.p || ''); return `<a class="cat press" data-cat="${esc(ck)}" style="--c:${argb(x.c)}" href="#cat/${enc(x.bid)}/${enc(x.p || '')}/${enc(x.n)}">${CART[ck] ? `<img src="${esc(CART[ck])}" alt="" loading="lazy">` : ''}<b>${esc(x.n)}</b></a>`; }).join('')}</div>`).join('');
      catArt(box, tok);
    } catch (e) { if (live(tok)) box.innerHTML = errBox('Categories could not load.', 'reload'); }
  }
  const CART = (() => { try { return JSON.parse(localStorage.getItem('gt.music.catart') || '{}') || {}; } catch (e) { return {}; } })();
  function catArt(box, tok) {
    const q = []; let busy = 0;
    const pump = () => {
      while (busy < 3 && q.length) {
        const el = q.shift(), ck = el.dataset.cat, [b, p] = ck.split('|'); busy++;
        j(`/api/m/category?b=${enc(b)}&p=${enc(p || '')}`).then(C => {
          const it = (C.shelves || []).flatMap(s => s.items).find(x => x.th && !x.wide && x.kind !== 'artist');
          if (!it) return;
          CART[ck] = it.th.replace(/=w\d+-h\d+/, '=w240-h240');
          try { localStorage.setItem('gt.music.catart', JSON.stringify(CART)); } catch (e) { /* full */ }
          if (live(tok) && !el.querySelector('img')) el.insertAdjacentHTML('afterbegin', `<img src="${esc(CART[ck])}" alt="" class="fadein">`);
        }).catch(() => { }).finally(() => { busy--; pump(); });
      }
    };
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); q.push(e.target); pump(); } }), { rootMargin: '300px' });
    $$('.cat[data-cat]', box).filter(e => !e.querySelector('img')).forEach(e => io.observe(e));
    OBS.push(io);
  }
  // YouTube Music gives a tile's colour as a signed 32-bit ARGB number; darker, so white text reads on it
  const argb = n => { if (n == null) return '#26262a'; n = n >>> 0; const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255; return `rgb(${Math.round(r * .62)},${Math.round(g * .62)},${Math.round(b * .62)})`; };
  async function results(tok) {
    const box = $('#sres');
    const scopes = [['top', 'Top results'], ['songs', 'Songs'], ['albums', 'Albums'], ['artists', 'Artists'], ['videos', 'Videos'], ['playlists', 'Playlists']];
    box.innerHTML = `<div class="scope">${scopes.map(([k, n]) => `<button class="${SCOPE === k ? 'on' : ''}" data-scope="${k}">${n}</button>`).join('')}</div><div id="sr">${skel(2)}</div>`;
    let R;
    try { R = await j(`/api/m/search?q=${enc(Q)}${SCOPE === 'top' ? '' : '&f=' + SCOPE}`); } catch (e) { if (live(tok)) $('#sr').innerHTML = errBox('Search did not work. Check your connection.', 'research'); return; }
    if (!live(tok)) return;
    leftOut(R.gone);
    const sr = $('#sr');
    const hid = R.gone.length ? `<div class="hid" id="shid"><button data-a="hid2">${ic('chevR')}Also: ${R.gone.length} ${R.gone.some(x => x.ai) ? 'left out' : `re-upload${R.gone.length > 1 ? 's' : ''} hidden`}</button><div class="ls">${R.gone.map((x, i) => `<div class="gone"><img src="${esc(art(x))}" alt=""><div class="t"><b class="one">${esc(x.t)}</b><span>${esc(x.why)}</span></div>${window.GTSafe ? GTSafe.btn(x) : ''}<button data-a="anyway2" data-i="${i}">Play</button></div>`).join('')}</div></div>` : '';
    SGONE = R.gone;
    if (SCOPE !== 'top') {
      // every filter keeps loading as you scroll, with YouTube Music's next page
      const sc = SCOPE, q = Q, l = (R[sc] || []).filter(usable), k = keep(l, 'Search'), rows = sc === 'songs' || sc === 'videos';
      const seen = new Set(l.map(x => x.id || x.bid));
      const html = (xs, from) => xs.map((x, i) => rows ? row(x, k, from + i, x.d ? ` · ${clock(x.d)}` : '') : card(x, k, from + i)).join('');
      sr.innerHTML = (l.length ? `<div id="srl"${rows ? '' : ' class="lgrid" style="margin-top:14px"'}>${html(l, 0)}</div>` : `<div class="empty"><b>Nothing here</b>Try another spelling, or the Top results.</div>`) + hid;
      sync();
      let next = R.next, busy = false, dry = 0;
      if (!next || !l.length) return;
      $('#srl').insertAdjacentHTML('afterend', '<div class="srm" id="srm" aria-hidden="true"><i></i></div>');
      const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) more(); }, { rootMargin: '0px 0px 1200px 0px' });
      const more = async () => {
        if (busy || !next) return; busy = true;
        let M; try { M = await j(`/api/m/search?q=${enc(q)}&f=${sc}&c=${enc(next)}`); } catch (e) { busy = false; setTimeout(() => { const m = $('#srm'); if (m && live(tok)) { io.unobserve(m); io.observe(m); } }, 4000); return; }
        if (!live(tok) || SCOPE !== sc || Q !== q || !$('#srl')) return;
        leftOut(M.gone);
        const add = (M[sc] || []).filter(usable).filter(x => { const id = x.id || x.bid; if (seen.has(id)) return false; seen.add(id); return true; });
        next = M.next && M.next !== next ? M.next : '';
        if (add.length) { const from = l.length; l.push(...add); $('#srl').insertAdjacentHTML('beforeend', html(add, from)); sync(); dry = 0; } else dry++;
        busy = false;
        const m = $('#srm');
        if (!next || dry > 3) { io.disconnect(); if (m) m.remove(); return; }
        if (m) { io.unobserve(m); io.observe(m); }
      };
      io.observe($('#srm')); OBS.push(io);
      return;
    }
    const T = R.top;
    let top = '';
    if (T && T.kind === 'artist') top = `<a class="top press" href="#artist/${esc(T.bid)}"><img class="circ" src="${esc(T.th)}" alt=""><div class="tx"><div class="eyb">Artist</div><div class="t2 one">${esc(T.t)}</div><div class="sub one">${esc(T.plays || '')}</div></div>${ic('chevR', 0, ' style="color:var(--l3)"')}</a>`;
    else if (T && T.bid) top = `<a class="top press" href="#album/${esc(T.bid)}"><img src="${esc(T.th)}" alt="" style="border-radius:10px"><div class="tx"><div class="eyb">${esc(T.type || T.kind)}</div><div class="t2 one">${esc(T.t)}</div><div class="sub one">${esc(an(T))}</div></div>${ic('chevR', 0, ' style="color:var(--l3)"')}</a>`;
    else if (T && T.id) { const k = keep([T], 'Search'); top = `<div class="top press" data-play data-id="${esc(T.id)}" data-k="${k}" data-i="0"><img src="${esc(art(T))}" alt="" style="border-radius:10px"><div class="tx"><div class="eyb">${T.kind === 'video' ? 'Video' : 'Song'}</div><div class="t2 one">${esc(T.t)}</div><div class="sub one" style="display:flex;gap:6px;align-items:center">${esc(an(T))} ${sealFor(T)}</div></div><span class="pill press">${ic('play', 1)}Play</span></div>`; }
    const songs = R.songs.slice(0, 6), sk = keep(R.songs, 'Search');
    sr.innerHTML = top
      + (songs.length ? `<div class="sh"><h2>Songs</h2><span class="sp"></span><button class="chev" data-scope="songs" style="color:var(--acc);font-size:14px;font-weight:600">See all</button></div>${songs.map((x, i) => row(x, sk, i)).join('')}` : '')
      + hid
      + (R.albums.length ? shelf('Albums', '', R.albums.map((x, i) => card(x, keep(R.albums), i)).join('')) : '')
      + (R.artists.length ? shelf('Artists', '', R.artists.map((x, i) => card(x, '', i)).join('')) : '')
      + (R.videos.length ? (() => { const vk = keep(R.videos, 'Search'); return shelf('Videos', '', R.videos.map((x, i) => card(Object.assign({}, x, { kind: 'video' }), vk, i)).join('')); })() : '')
      + (R.playlists.length ? shelf('Playlists', '', R.playlists.map((x, i) => card(x, '', i)).join('')) : '')
      + (!top && !songs.length && !R.albums.length ? `<div class="empty"><b>No results for "${esc(Q)}"</b>Check the spelling, or search for the artist.</div>` : '');
    sync();
    lyrHit(tok, T, R.songs);
  }
  // search by lyrics: a line of a song finds it on YouTube Music; when the words aren't its title or artist, the first
  // hits' lyrics are checked, and the one that has the line gets a "Lyrics match" card with it, on top
  async function lyrHit(tok, T, songs) {
    const q = Q, w = s => String(s || '').normalize('NFKC').toLowerCase().replace(/['’]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean), qw = [...new Set(w(q))];
    if (qw.length < 4) return;
    const named = x => { const tw = new Set(w(x.t + ' ' + an(x))); return qw.filter(z => tw.has(z)).length / qw.length >= .6; };
    const cand = [T && T.id && playable(T) ? T : null, ...(songs || []).slice(0, 3)].filter((x, i, a) => x && a.findIndex(y => y && y.id === x.id) === i && !named(x));
    if (!cand.length) return;
    const hits = await Promise.all(cand.map(x => j(`/api/m/lyrmatch?q=${enc(q)}&t=${enc(x.t)}&a=${enc(an(x))}&d=${x.d || 0}`).then(r => r && r.line ? Object.assign({}, x, { line: r.line }) : null).catch(() => null)));
    const h = hits.find(Boolean);
    if (!h || !live(tok) || Q !== q || SCOPE !== 'top' || !$('#sr')) return;
    const k = keep([h], 'Search');
    const card = `<div class="top press lym fadein" data-play data-id="${esc(h.id)}" data-k="${k}" data-i="0"><img src="${esc(art(h))}" alt="" style="border-radius:10px"><div class="tx"><div class="eyb">Lyrics match</div><div class="t2">${esc(h.t)}</div><div class="sub">${esc(an(h))}</div><div class="lyq">${esc(h.line)}</div></div></div>`;
    const old = $('#sr > .top');
    if (old && old.dataset.id === h.id) old.outerHTML = card; else $('#sr').insertAdjacentHTML('afterbegin', card);
    sync();
  }
  let SGONE = [];

  async function pAlbum(tok, main, bid) {
    main.innerHTML = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#" data-a="back" aria-label="Back">${ic('chevL')}</a></div><div class="alh"><div class="skl cv" style="width:min(260px,70vw);aspect-ratio:1;border-radius:14px"></div></div>`;
    let A;
    try { A = await j('/api/m/album/' + bid); } catch (e) { if (live(tok)) main.innerHTML += errBox('This album could not load.', 'reload'); return; }
    if (!live(tok)) return;
    leftOut(A.gone);
    const k = keep(A.tracks, A.t, A.book ? { seq: true } : null);   // an audiobook plays in order, chapter after chapter
    const saved = ST.albums.some(x => x.bid === bid);
    const total = A.tracks.reduce((s, x) => s + (x.d || 0), 0);
    ALB = { bid, t: A.t, th: A.th, a: A.a, kind: A.kind };
    main.innerHTML = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#" data-a="back" aria-label="Back">${ic('chevL')}</a><span style="flex:1"></span>${CANDL ? `<button class="ib2 press" data-a="dlall" data-k="${k}" aria-label="Download" style="margin-right:8px">${ic(A.tracks.length && A.tracks.every(x => isDl(x.id)) ? 'check' : 'down')}</button>` : ''}<button class="ib2 press" data-a="save" aria-label="${saved ? 'Remove from library' : 'Add to library'}">${ic(saved ? 'check' : 'plus')}</button></div>
    <div class="alh">${wide() ? '' : `<img class="alwash" src="${esc(A.th)}" alt="" aria-hidden="true">`}<img class="cv" src="${esc(A.th)}" alt=""><div class="meta">
      <div class="t1">${esc(A.t)}</div>${(A.a || []).length ? `<div class="by">${A.a.map(a => a.id ? `<a href="#artist/${a.id}">${esc(a.n)}</a>` : esc(a.n)).join(', ')}</div>` : ''}<div class="foot">${esc([A.type, A.y, A.book && String(A.count || '').replace(/\s*•\s*/g, ' · ')].filter(Boolean).join(' · '))}</div>
      <div class="btn2"><button class="pill press" data-a="playall" data-k="${k}">${ic('play', 1)}Play</button>${A.book ? '' : `<button class="pill g press" data-a="shufall" data-k="${k}">${ic('shuffle')}Shuffle</button>`}</div>
      ${A.desc ? `<p class="desc">${esc(A.desc.length > 220 ? A.desc.slice(0, 220).replace(/\s\S*$/, '') + '…' : A.desc)}</p>` : ''}</div></div>
    <div style="margin-top:22px">${A.tracks.map((x, i) => `<div class="trk${ST.cur && ST.cur.id === x.id ? ' now' : ''}" data-play data-id="${esc(x.id)}" data-k="${k}" data-i="${i}"><span class="n tn">${A.kind === 'album' ? x.n || i + 1 : `<img src="${esc(art(x))}" alt="" style="width:40px;height:40px;border-radius:6px;object-fit:cover">`}</span><div class="tx"><b class="one">${esc(x.t)}${A.kind !== 'album' ? `<span style="display:block;font-size:13px;color:var(--l2);font-weight:400">${esc(an(x))}</span>` : ''}</b><span class="tn">${x.d ? clock(x.d) : ''}</span></div></div>`).join('')}</div>
    ${window.GTSafe ? GTSafe.albumNote(A) : ''}${A.gone.filter(x => !x.ai).length ? `<p class="alf">${A.gone.filter(x => !x.ai).length} re-upload${A.gone.filter(x => !x.ai).length > 1 ? 's' : ''} left out of this list.</p>` : ''}
    <p class="alf">${esc(A.count || `${A.tracks.length} songs, ${Math.round(total / 60)} minutes`)}</p>
    ${(A.more || []).map(shelfOf).join('')}`;
    if (A.kind !== 'album') $$('.trk .n', main).forEach(e => { e.style.width = '40px'; });
    sync();
  }
  let ALB = null, ART = null;
  // the name, written in like a signature
  function signSVG(n) {
    const fs = Math.max(24, Math.min(50, 560 / Math.max(6, n.length)));
    return `<svg class="sign" viewBox="0 0 330 90" aria-hidden="true"><text x="4" y="62" font-family="'Segoe Script','Brush Script MT','Snell Roundhand','Dancing Script',cursive" font-size="${fs.toFixed(0)}" fill="#fff">${esc(n)}</text></svg>`;
  }
  // you and this artist: plays, time, and where they stand for you this month
  function artHist(id, n) {
    const mine = ST.log.filter(l => l.ai === id); if (!mine.length) return '';
    const mins = mine.reduce((m, l) => m + ((ST.plays[l.id] && ST.plays[l.id].tr.d) || 200) / 60, 0);
    const mk = (d => `${d.getFullYear()}-${d.getMonth()}`)(new Date()), cnt = {};
    for (const l of ST.log) { const d = new Date(l.at); if (`${d.getFullYear()}-${d.getMonth()}` === mk && l.ai) cnt[l.ai] = (cnt[l.ai] || 0) + 1; }
    const rank = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).indexOf(id) + 1;
    const f = new Date(mine[0].at), since = f.toLocaleDateString('en-GB', f.getFullYear() === new Date().getFullYear() ? { month: 'long' } : { month: 'long', year: 'numeric' });
    // phone: the three numbers as one line under the chips
    if (!wide()) return `<p class="you8"><span class="sr">You and ${esc(n)}: </span><b>${mine.length} play${mine.length === 1 ? '' : 's'}</b> · <b>${mins >= 60 ? (mins / 60).toFixed(mins >= 600 ? 0 : 1) + ' h' : Math.round(mins) + ' min'}</b> listened · <b>${rank ? '#' + rank : '-'}</b> this month · since ${esc(since)}</p>`;
    return `<div class="sh"><h2>You and ${esc(n)}</h2><span class="sp"></span><span class="shs">Since ${esc(since)}</span></div><div class="tiles3"><div><b>${mine.length}</b><span>play${mine.length === 1 ? '' : 's'}</span></div><div><b>${mins >= 60 ? (mins / 60).toFixed(mins >= 600 ? 0 : 1) + 'h' : Math.round(mins) + 'm'}</b><span>listened</span></div><div><b>${rank ? '#' + rank : '-'}</b><span>this month</span></div></div>`;
  }
  async function pArtist(tok, main, cid) {
    main.innerHTML = `<div class="arh"><div class="skl" style="position:absolute;inset:0;border-radius:0"></div><a class="bkc" href="#" data-a="back" aria-label="Back">${ic('chevL')}</a></div>${skel(2)}`;
    let A;
    try { A = await j('/api/m/artist/' + cid); } catch (e) { if (live(tok)) main.innerHTML += errBox('This artist could not load.', 'reload'); return; }
    if (!live(tok)) return;
    const fol = ST.artists.some(x => x.id === cid);
    ART = { id: cid, n: A.n, th: A.hero };
    const tk = keep(A.top || [], A.n, { seq: true });
    main.innerHTML = `<div class="arh kb"><img src="${esc(A.hero)}" alt="">${signSVG(A.n)}<a class="bkc" href="#" data-a="back" aria-label="Back">${ic('chevL')}</a><button class="fl press${fol ? ' on' : ''}" data-a="follow">${fol ? ic('check') + 'Following' : ic('plus') + 'Follow'}</button><div class="cap"><h1 class="sr">${esc(A.n)}</h1><div class="arl">${esc(A.subs ? A.subs + ' subscribers' : '')}</div><button class="pp press" id="arplay" data-a="playall" data-k="${tk}" aria-label="Play">${ic('play', 1, ' style="width:26px;height:26px"')}</button></div></div>
    <div class="chips arch" style="margin-top:14px">${[['songs', 'Songs'], ['deep', 'Deep cuts'], ...(A.shelves || []).filter(x => /^(albums|singles|videos)/i.test(x.title)).map(x => ['sh:' + x.title, x.title.replace(/ & EPs/i, '')])].map(([k, n], i) => `<button class="${i ? '' : 'on'}" data-arc="${esc(k)}">${esc(n)}</button>`).join('')}</div>
    ${artHist(cid, A.n)}${window.GTSafe ? GTSafe.note(A, cid) : ''}
    <div id="artop">${(A.top || []).length ? shelf('Songs', '', A.top.map((x, i) => row(x, tk, i)).join(''), 'grid4', A.topMore ? '#album/' + A.topMore : '') : ''}</div>
    ${A.shelves.map(shelfOf).join('')}
    ${A.about ? `<div class="sh"><h2>About</h2></div><p class="about">${esc(A.about.length > 600 ? A.about.slice(0, 600).replace(/\s\S*$/, '') + '…' : A.about)}</p>${A.subs ? `<p class="foot" style="margin-top:8px">${esc(A.subs)} subscribers on YouTube</p>` : ''}` : ''}`;
    sync();
    // all their songs (YouTube Music's "Songs" list, most played first): the shelf shows them, Play goes through them
    if (A.topMore) j('/api/m/album/' + A.topMore).then(S => {
      if (!live(tok)) return;
      const all = (S.tracks || []).filter(x => playable(x) && (x.a || []).some(y => y.id === cid || y.n === A.n));
      if (all.length <= (A.top || []).length) return;
      const k = keep(all, A.n, { seq: true });
      $('#artop').innerHTML = shelf(`Songs · ${all.length}`, '', all.map((x, i) => row(x, k, i)).join(''), 'grid4', '#album/' + A.topMore);
      const pb = $('#arplay'); if (pb) pb.dataset.k = k;
      ART.all = all; sync();
    }).catch(() => { });
  }
  let CATCUR = { n: '' };
  async function pCat(tok, main, bid, p, name) {
    const title = decodeURIComponent(name || '') || 'Music';
    CATCUR = { n: title, bid: bid ? decodeURIComponent(bid) : '', p: decodeURIComponent(p || '') };
    const fol = ST.genres.some(x => x.n === title);
    const fbtn = `<button class="gfl press${fol ? ' on' : ''}" data-a="gfollow">${fol ? 'Following' : 'Follow'}</button>`;
    main.innerHTML = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#" data-a="back" aria-label="Back">${ic('chevL')}</a></div>${head(title)}${skel(3)}`;
    let C;
    try { C = bid ? await j(`/api/m/category?b=${enc(decodeURIComponent(bid))}&p=${enc(decodeURIComponent(p || ''))}`) : await j('/api/m/mood?p=' + enc(decodeURIComponent(p || ''))); } catch (e) { if (live(tok)) main.innerHTML += errBox('This could not load.', 'reload'); return; }
    if (!live(tok)) return;
    { const f = C.shelves.flatMap(s => s.items || []).find(x => x.th); if (f) CATCUR.th = f.th.replace(/=w\d+-h\d+/, '=w240-h240'); const g = ST.genres.find(x => x.n === title); if (g && !g.th && CATCUR.th) { g.th = CATCUR.th; save(); } }
    main.innerHTML = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#" data-a="back" aria-label="Back">${ic('chevL')}</a></div>${head(title, '', fbtn)}${C.shelves.map(shelfOf).join('') || '<div class="empty"><b>Nothing here yet</b></div>'}`;
    sync();
  }

  /* Library: four pinned tiles (Liked songs, Downloaded, Recently played, Your Replay), chips to filter what you saved,
     a sort, a search inside it, and one list (GitHub #48). Where the old "More to do" tiles went: Podcasts and Radio stay
     as chips on Listen Now and tiles in Search; Charts and Listen together are on Listen Now and in Search; From Spotify,
     YouTube Music, Make it yours and Sound are in Music settings; Your taste and Genres are at the bottom of Replay. */
  let LCH = '', LSORT = 'r', LMORE = 60, LQ = '', LIBY = 0, PREVK = '';
  const LCHIPS = () => [['pl', 'Playlists'], ['so', 'Songs'], ['al', 'Albums'], ['ar', 'Artists'], ['po', 'Podcasts'], ...(CANDL ? [['dl', 'Downloaded']] : [])];
  const LSORTS = () => ['r', 'a', ...(['so', 'ar', 'dl'].includes(LCH) ? ['m'] : [])];
  const nOf = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const lnk = (h, th, t, sub, cls = '') => `<a class="row press${cls}" href="${h}">${th ? `<img src="${esc(th)}" alt="" loading="lazy">` : `<div class="mos none">${ic('note')}</div>`}<div class="tx"><div class="hl">${esc(t)}</div><div class="sub">${esc(sub)}</div></div></a>`;
  // everything you saved, as rows; each list is newest first, so "Recent" takes them in turn
  function libItems(which) {
    const out = [], want = k => !which || which === k;
    const L = (key, list, f, m) => list.forEach((x, i) => out.push({ key, i, n: String(x.t || x.n || '').toLowerCase(), s: [x.t, x.n, x.by, an(x)].filter(Boolean).join(' ').toLowerCase(), m: m ? m(x) : 0, h: f(x, i) }));
    const pn = x => (ST.plays[x.id] && ST.plays[x.id].n) || 0;
    if (want('pl')) L('pl', ST.pls, p => `<a class="row press" href="#pl/${esc(p.id)}">${plArt(p)}<div class="tx"><div class="hl">${esc(p.n)}</div><div class="sub">Playlist · ${plSub(p)}</div></div></a>`);
    if (want('so')) { const k = keep(ST.liked, 'Liked songs'); L('so', ST.liked, (x, i) => row(x, k, i), pn); }
    if (want('al')) L('al', ST.albums, x => lnk('#album/' + enc(x.bid), x.th, x.t, (x.kind === 'playlist' ? 'Playlist' : 'Album') + (an(x) ? ' · ' + an(x) : '')));
    if (want('ar')) { const c = {}; if (LSORT === 'm') for (const l of ST.log) if (l.ai) c[l.ai] = (c[l.ai] || 0) + 1; L('ar', ST.artists, x => lnk('#artist/' + enc(x.id), x.th, x.n, 'Artist', ' lar'), x => c[x.id] || 0); }
    if (want('po')) {
      L('po', ST.shows || [], x => lnk('#show/' + enc(x.bid), x.th, x.t, 'Podcast' + (x.by ? ' · ' + x.by : '')));
      const ke = keep(ST.eps || [], 'Saved episodes'); L('po', ST.eps || [], (x, i) => row(x, ke, i));
      L('po', ST.books || [], x => lnk('#book/' + enc(x.lv), x.th, x.t, 'Audiobook' + (x.by ? ' · ' + x.by : '')));
      const ks = keep(ST.stations || [], 'Your stations', { seq: true }); L('po', ST.stations || [], (x, i) => row(x, ks, i));
    }
    if (which === 'dl') { const d = dlSongs(), k = keep(d, 'Downloaded'); L('dl', d, (x, i) => row(x, k, i), pn); }
    const q = LQ.trim().toLowerCase(), l = q ? out.filter(x => q.split(/\s+/).every(w => x.s.includes(w))) : out;
    return LSORT === 'a' ? l.sort((p, q2) => p.n.localeCompare(q2.n)) : LSORT === 'm' ? l.sort((p, q2) => q2.m - p.m || p.i - q2.i) : l.sort((p, q2) => p.i - q2.i);
  }
  function libBar() {
    if (!LSORTS().includes(LSORT)) LSORT = 'r';
    const lbl = { '': 'everything you saved', pl: 'playlists', so: 'songs', al: 'albums', ar: 'artists', po: 'podcasts, books and radio', dl: 'downloads' }[LCH];
    return `<button class="lsort" data-a="lsort" aria-label="Change the order">${ic('sort')}<span>${{ r: 'Recent', a: 'A to Z', m: 'Most played' }[LSORT]} · ${lbl}</span></button><button class="lfind${LQ ? ' on' : ''}" data-a="lfind" aria-label="Search your library">${ic('search')}</button>`;
  }
  function libList() {
    const all = libItems(LCH), nw = `<button class="row press lnw" data-a="plnew"><div class="mos none">${ic('plus')}</div><div class="tx"><div class="hl">New playlist</div><div class="sub">Name it, then add songs</div></div></button>`;
    const E = LQ.trim() ? ['Nothing matches', 'Try another word, or clear the search.'] : { '': ['Nothing saved yet', 'Songs you like, albums, artists and shows you save show here.'], pl: ['No playlists yet', 'Make one, or bring yours from Spotify or YouTube Music in Music settings.'], so: ['No liked songs yet', 'Tap the heart in Now Playing to keep a song here.'], al: ['No saved albums yet', 'Albums you save show here.'], ar: ['No artists yet', 'Tap Follow on an artist to keep them here.'], po: ['Nothing saved yet', 'Shows, episodes, audiobooks and radio stations you save show here.'], dl: ['No downloads yet', 'Songs you download play without a connection.'] }[LCH];
    return `${(!LCH || LCH === 'pl') && !LQ.trim() ? nw : ''}${all.length ? all.slice(0, LMORE).map(x => x.h).join('') : `<div class="empty lemp"><b>${E[0]}</b>${E[1]}</div>`}
      ${all.length > LMORE ? `<button class="pill g press lmore" data-a="lmore">Show more</button>` : ''}`;
  }
  function libPaint() { const b = $('#lbar'), l = $('#llist'); if (b) b.innerHTML = libBar(); if (l) { l.innerHTML = libList(); sync(); } }
  function pLibrary(tok, main) {
    const dl = CANDL ? dlSongs().length : 0, mk = dayKey().slice(0, 7);
    const mins = Math.round(Object.entries(ST.days).filter(([d]) => d.startsWith(mk)).reduce((n, [, v]) => n + v, 0));
    const pins = [['heart', 'Liked songs', nOf(ST.liked.length, 'song'), '#liked'], ...(CANDL ? [['down', 'Downloaded', dl ? nOf(dl, 'song') : 'Offline', '#downloads']] : []), ['hist', 'Recently played', nOf(ST.recent.length, 'song'), '#recent'], ['chart', 'Your Replay', mins + ' min this month', '#stats']];
    main.innerHTML = `${head('Library', '', `<div class="lhb"><button class="lbtn press" data-a="plnew" aria-label="New playlist">${ic('plus')}</button>${setBtn}</div>`)}
    <div class="lpins">${pins.map(([i, n, s, h]) => `<a class="lpin press" href="${h}">${ic(i)}<span><b>${n}</b><small>${s}</small></span></a>`).join('')}</div>
    <div class="chips lch">${LCHIPS().map(([k, n]) => `<button class="${LCH === k ? 'on' : ''}" data-a="lchip" data-v="${k}">${n}</button>`).join('')}</div>
    <div class="lbar" id="lbar">${libBar()}</div>
    <div class="lqw"${LQ ? '' : ' hidden'}><input class="inp lq" type="search" placeholder="Search your library" value="${esc(LQ)}" autocomplete="off" spellcheck="false" enterkeyhint="search"><button class="lqx" data-a="lqx" aria-label="Clear">${ic('x')}</button></div>
    <div class="lib" id="llist">${libList()}</div>`;
    const q = $('.lq', main); let t = 0;
    q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { LQ = q.value; LMORE = 60; const b = $('#lbar'); if (b) b.innerHTML = libBar(); const l = $('#llist'); if (l) { l.innerHTML = libList(); sync(); } }, 120); });
    q.addEventListener('keydown', e => { if (e.key === 'Enter') q.blur(); });
    sync();
  }
  function pList(tok, main, which) {
    const L = which === 'liked' ? ST.liked : ST.recent;
    const title = which === 'liked' ? 'Liked songs' : 'Recently played';
    const k = keep(L, title, which === 'liked' ? { liked: 1 } : null);
    main.innerHTML = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#library" aria-label="Back">${ic('chevL')}</a></div>${head(title)}
      ${L.length ? `<div class="btn2"><button class="pill press" data-a="playall" data-k="${k}">${ic('play', 1)}Play</button><button class="pill g press" data-a="shufall" data-k="${k}">${ic('shuffle')}Shuffle</button></div>${L.map((x, i) => row(x, k, i)).join('')}` : `<div class="empty"><b>Nothing yet</b>${which === 'liked' ? 'Tap ♡ in Now Playing to keep a song here.' : 'Songs you play show up here.'}</div>`}`;
    sync();
  }
  function pSaved(tok, main, which) {
    const title = which === 'albums' ? 'Albums and playlists' : 'Artists';
    const L = which === 'albums' ? ST.albums : ST.artists;
    main.innerHTML = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#library" aria-label="Back">${ic('chevL')}</a></div>${head(title)}
      ${L.length ? `<div class="lgrid" style="margin-top:14px">${L.map(x => which === 'albums' ? `<a class="sq press" href="#album/${esc(x.bid)}"><img class="art" src="${esc(x.th)}" alt=""><div class="hl one">${esc(x.t)}</div><div class="sub one">${esc(an(x))}</div></a>` : `<a class="ci press" href="#artist/${esc(x.id)}" style="width:auto"><img src="${esc(x.th)}" alt="" style="width:100%;height:auto;aspect-ratio:1"><b class="one">${esc(x.n)}</b></a>`).join('')}</div>` : `<div class="empty"><b>Nothing yet</b>${which === 'albums' ? 'Tap + on an album or playlist to keep it here.' : 'Tap Follow on an artist to keep them here.'}</div>`}`;

    if (which === 'artists') suggestArtists(tok, main);
  }
  // artists close to the ones you play that you don't follow yet
  async function suggestArtists(tok, main) {
    const fol = new Set(ST.artists.map(a => a.id)), seeds = topArtists(5);
    if (!seeds.length) return;
    const As = await Promise.all(seeds.map(a => artistOf(a.id).catch(() => null)));
    if (!live(tok)) return;
    const items = uniqBid(As.flatMap(fansOf)).filter(x => !fol.has(x.bid) && !seeds.some(a => a.id === x.bid));
    if (!items.length) return;
    main.insertAdjacentHTML('beforeend', shelfOf({ title: 'Suggested artists', sub: 'Close to what you play. Open one and tap Follow.', items: mix(items).slice(0, 16) }));
    sync();
  }
  // genres and moods from YouTube Music you don't follow yet
  async function suggestGenres(tok, main) {
    let C; try { C = await j('/api/m/categories'); } catch (e) { return; }
    if (!live(tok)) return;
    const fol = new Set(ST.genres.map(g => g.n)), played = new Set(ST.log.map(l => l.g).filter(Boolean));
    const secs = C.filter(s => s.items && s.items.length).map(s => ({ title: s.title, items: s.items.filter(x => !fol.has(x.n)).sort((a, b) => played.has(b.n) - played.has(a.n)) })).filter(s => s.items.length).sort((a, b) => /genre/i.test(b.title) - /genre/i.test(a.title));
    main.insertAdjacentHTML('beforeend', secs.slice(0, 3).map(s => `<div class="sh"><h2>${esc(/genre/i.test(s.title) ? 'Suggested genres' : s.title)}</h2></div><div class="cats sugg">${s.items.map(x => { const ck = x.bid + '|' + (x.p || ''); return `<a class="cat press" data-cat="${esc(ck)}" style="--c:${argb(x.c)}" href="#cat/${enc(x.bid)}/${enc(x.p || '')}/${enc(x.n)}">${CART[ck] ? `<img src="${esc(CART[ck])}" alt="" loading="lazy">` : ''}<b>${esc(x.n)}</b></a>`; }).join('')}</div>`).join(''));
    catArt(main, tok);
  }

  /* ================= your playlists ================= */
  let PICK = [];
  const plOf = id => ST.pls.find(p => p.id === id);
  function plAdd(p, trs) { let n = 0; for (const tr of trs || []) if (playable(tr) && !p.tracks.some(x => x.id === tr.id)) { p.tracks.push(slim(tr)); n++; } p.up = Date.now(); save(); return n; }
  const plArt = (p, cls) => { const a = [...new Set(p.tracks.map(art))].slice(0, 4); return a.length >= 4 ? `<div class="mos ${cls || ''}">${a.map(u => `<img src="${esc(u)}" alt="" loading="lazy">`).join('')}</div>` : a.length ? `<img class="art ${cls || ''}" src="${esc(a[0])}" alt="" loading="lazy">` : `<div class="mos none ${cls || ''}">${ic('note')}</div>`; };
  const plSub = p => { const m = Math.round(p.tracks.reduce((s, x) => s + (x.d || 0), 0) / 60); return `${p.tracks.length} song${p.tracks.length === 1 ? '' : 's'}${m ? ' · ' + m + ' min' : ''}`; };
  function plSheet(trs) {
    PICK = trs;
    $('#sheet').innerHTML = `<div class="grab" data-a="sclose"></div><h3>Add to playlist</h3>
      <div class="box" style="background:var(--s2);border-radius:14px;overflow:hidden;margin-top:14px">
      <button class="opt" data-a="plnew" style="width:100%;text-align:left"><span class="plic">${ic('plus')}</span><div class="tx"><b>New playlist</b></div></button>
      ${ST.pls.map(p => `<button class="opt" data-a="pladd" data-id="${esc(p.id)}" style="width:100%;text-align:left">${plArt(p, 'sm')}<div class="tx"><b class="one">${esc(p.n)}</b><span>${plSub(p)}</span></div></button>`).join('')}</div>`;
    document.body.classList.add('sh-on');
  }
  // pick up to three sounds, or type one
  const SOUNDS = ['psych pop', 'dream pop', 'indie pop', 'bedroom pop', 'shoegaze', 'indie rock', 'pop rock', 'soft rock', 'garage rock', 'post-punk', 'synth-pop', 'city pop', 'art pop', 'chamber pop', 'jangle pop', 'folk', 'indie folk', 'alt R&B', 'neo-soul', 'funk', 'jazz rap', 'trip hop', 'lo-fi', 'ambient', 'house', 'Bollywood', 'Punjabi', 'Hindi indie', 'K-indie', 'Latin indie'];
  function styleSheet(p) {
    const cur = (p.style || '').split(/\s*\+\s*/).filter(Boolean);
    $('#sheet').innerHTML = `<div class="grab" data-a="sclose"></div><h3>Choose a sound</h3><p>Pick up to three. Suggestions mix them.</p>
      <div class="chips wrap" id="sndc" style="margin:14px 0 0">${SOUNDS.concat(cur.filter(c => !SOUNDS.includes(c))).map(s => `<button data-a="snd" class="${cur.includes(s) ? 'on' : ''}">${esc(s)}</button>`).join('')}</div>
      <form id="sndf" style="display:flex;gap:8px;margin-top:16px"><input class="inp" id="sndi" placeholder="Or type one, like 90s shoegaze" maxlength="40" autocomplete="off" style="height:44px;font-size:16px"><button class="pill press" type="submit" data-id="${esc(p.id)}" style="height:44px">Show</button></form>`;
    $('#sndf').dataset.id = p.id;
    document.body.classList.add('sh-on');
  }
  document.addEventListener('submit', e => {
    if (e.target.id !== 'sndf') return;
    e.preventDefault();
    const p = plOf(e.target.dataset.id); if (!p) return;
    const typed = ($('#sndi').value || '').trim();
    const v = [...document.querySelectorAll('#sndc .on')].map(b => b.textContent).concat(typed ? [typed] : []).slice(0, 3);
    p.style = v.join(' + '); p.f = v.length ? 'style' : 'like'; save(); closeSheet(); plSuggest(p, RT);
  });
  let NAMING = '';
  function nameSheet(title, val, btn, mode) {
    NAMING = mode;
    $('#sheet').innerHTML = `<div class="grab" data-a="sclose"></div><h3>${esc(title)}</h3>
      <form id="plf" style="display:flex;gap:8px;margin-top:14px"><input class="inp" id="pln" value="${esc(val || '')}" placeholder="Playlist name" maxlength="80" autocomplete="off" style="height:44px;font-size:16px"><button class="pill press" type="submit" style="height:44px">${esc(btn)}</button></form>`;
    document.body.classList.add('sh-on');
    setTimeout(() => { const i = $('#pln'); if (i) { i.focus(); i.select(); } }, 380);
  }
  document.addEventListener('submit', e => {
    if (e.target.id !== 'plf') return;
    e.preventDefault();
    const n = ($('#pln').value || '').trim() || 'My playlist';
    if (NAMING === 'new') {
      const p = { id: 'p' + Date.now().toString(36), n, tracks: [], at: Date.now() };
      ST.pls.unshift(p); const c = plAdd(p, PICK); PICK = [];
      closeSheet(); toast(c ? `Added to ${n}` : `${n} is ready`);
      if (!c) location.hash = 'pl/' + p.id; else if (/^(pls|library)$/.test(route().k)) render();
    } else if (NAMING.startsWith('ren:')) { const p = plOf(NAMING.slice(4)); if (p) { p.n = n; save(); } closeSheet(); render(); }
    else if (NAMING.startsWith('style:')) { const p = plOf(NAMING.slice(6)), v = ($('#pln').value || '').trim(); if (p) { p.style = v; p.f = v ? 'style' : 'like'; save(); } closeSheet(); if (p) plSuggest(p, RT); return; }
    save(); chrome();
  });
  function plMenu(p) {
    if (!p) return;
    $('#sheet').innerHTML = `<div class="grab" data-a="sclose"></div><h3 class="one">${esc(p.n)}</h3><p>${plSub(p)}</p>
      <div class="box" style="background:var(--s2);border-radius:14px;overflow:hidden;margin-top:14px">
      <button class="opt" data-a="plren" data-id="${esc(p.id)}" style="width:100%;text-align:left"><div class="tx"><b>Rename</b></div></button>
      ${CANDL && p.tracks.length ? `<button class="opt" data-a="dlall" data-k="${keep(p.tracks, p.n)}" style="width:100%;text-align:left"><div class="tx"><b>Download all</b></div></button>` : ''}
      <button class="opt" data-a="pldel" data-id="${esc(p.id)}" style="width:100%;text-align:left"><div class="tx"><b style="color:var(--love)">Delete playlist</b></div></button></div>`;
    document.body.classList.add('sh-on');
  }
  function askSheet(title, text, btn, attrs) {
    setTimeout(() => {
      $('#sheet').innerHTML = `<div class="grab" data-a="sclose"></div><h3 class="one">${esc(title)}</h3><p>${esc(text)}</p>
        <div class="btn2" style="margin-top:18px"><button class="pill press" ${attrs} style="background:var(--love);color:#fff">${esc(btn)}</button><button class="pill g press" data-a="sclose">Cancel</button></div>`;
      document.body.classList.add('sh-on');
    }, 60);
  }
  function delSheet(p) {
    $('#sheet').innerHTML = `<div class="grab" data-a="sclose"></div><h3>Delete ${esc(p.n)}?</h3><p>The songs stay where they were. Only this list goes.</p>
      <div class="btn2" style="margin-top:18px"><button class="pill press" data-a="pldelok" data-id="${esc(p.id)}" style="background:var(--love);color:#fff">Delete</button><button class="pill g press" data-a="sclose">Cancel</button></div>`;
    document.body.classList.add('sh-on');
  }
  function pPls(tok, main) {
    main.innerHTML = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#library" aria-label="Back">${ic('chevL')}</a></div>${head('Playlists')}
      <div class="lgrid" style="margin-top:14px"><button class="sq press plnew" data-a="plnew"><div class="mos none art">${ic('plus')}</div><div class="hl one">New playlist</div><div class="sub one">Name it, then add songs</div></button>
      ${ST.pls.map(p => `<a class="sq press" href="#pl/${esc(p.id)}">${plArt(p, 'art')}<div class="hl one">${esc(p.n)}</div><div class="sub one">${plSub(p)}</div></a>`).join('')}</div>`;
  }
  async function pPl(tok, main, id) {
    const p = plOf(id);
    if (!p) { main.innerHTML = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#pls" aria-label="Back">${ic('chevL')}</a></div><div class="empty"><b>This playlist is gone</b></div>`; return; }
    const k = keep(p.tracks, p.n, { seq: true, pl: p.id });
    main.innerHTML = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#" data-a="back" aria-label="Back">${ic('chevL')}</a><span style="flex:1"></span><button class="ib2 press" data-a="plmore" data-id="${esc(p.id)}" aria-label="More">${ic('more', 0, ' style="stroke-width:3"')}</button></div>
      <div class="alh">${plArt(p, 'cv')}<div class="meta"><div class="t1">${esc(p.n)}</div><div class="foot">${plSub(p)}</div>
      ${p.tracks.length ? `<div class="btn2"><button class="pill press" data-a="playall" data-k="${k}">${ic('play', 1)}Play</button><button class="pill g press" data-a="shufall" data-k="${k}">${ic('shuffle')}Shuffle</button></div>` : ''}</div></div>
      <div class="mixadd"><button class="pill g press" data-a="addsongs" data-id="${esc(p.id)}">${ic('plus')}Add songs</button></div>
      <div style="margin-top:10px">${p.tracks.map((x, i) => row(x, k, i)).join('') || `<div class="empty"><b>No songs yet</b>Add some above, or pick from the suggestions below.</div>`}</div>
      <div id="plsug"></div>`;
    sync();
    plSuggest(p, tok);
  }

  function pGenres(tok, main) {
    main.innerHTML = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#library" aria-label="Back">${ic('chevL')}</a></div>${head('Genres')}
      <p class="sub" style="margin-top:6px">The genres and moods you follow. Their playlists show up in Listen Now.</p>
      ${ST.genres.length ? `<div class="cats" style="margin-top:16px">${ST.genres.map(g => { const ck = g.bid + '|' + (g.p || ''); return `<a class="cat press" style="--c:#26262a" href="${g.bid ? `#cat/${enc(g.bid)}/${enc(g.p || '')}/${enc(g.n)}` : `#mood/${enc(g.p || '')}/${enc(g.n)}`}">${CART[ck] || g.th ? `<img src="${esc(CART[ck] || g.th)}" alt="">` : ''}<b>${esc(g.n)}</b></a>`; }).join('')}</div>`
        : `<div class="empty"><b>No genres yet</b>Open a genre or mood in Search, or a chip in Listen Now, and tap Follow.</div>`}`;

    suggestGenres(tok, main);
  }

  // ---------- Your listening: a month at a time (from this version on), or all time ----------
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  /* ================= Replay: your month (or all time), and a story to share ================= */
  function statsOf(M) {
    const inM = l => M === 'all' || dayKey(new Date(l.at)).startsWith(M);
    const L = ST.log.filter(inM);
    const dayE = Object.entries(ST.days).filter(([d]) => M === 'all' || d.startsWith(M));
    const mins = dayE.reduce((s2, [, v]) => s2 + v, 0);
    const count = (key, list) => { const o = {}; for (const l of list) { const k = l[key]; if (k) o[k] = (o[k] || 0) + 1; } return Object.entries(o).sort((a, b) => b[1] - a[1]); };
    let arts, songs;
    if (M === 'all') {
      const byA = {}, P2 = Object.values(ST.plays).sort((a, b) => b.n - a.n);
      for (const p2 of P2) { const a = (p2.tr.a || [])[0]; if (a) { byA[a.n] = byA[a.n] || { n: 0, id: a.id }; byA[a.n].n += p2.n; } }
      arts = Object.entries(byA).sort((a, b) => b[1].n - a[1].n).map(([n, o]) => ({ n, id: o.id, c: o.n }));
      songs = P2.map(p2 => ({ tr: p2.tr, c: p2.n }));
    } else {
      const ids = {}; L.forEach(l => { if (l.ai) ids[l.a] = l.ai; });
      arts = count('a', L).map(([n, c]) => ({ n, id: ids[n] || '', c }));
      const trs = {}; Object.values(ST.plays).forEach(p2 => { trs[p2.tr.id] = p2.tr; });
      songs = count('id', L).map(([id, c]) => ({ tr: trs[id] || { id, t: (L.find(l => l.id === id) || {}).t || '', a: [] }, c }));
    }
    const plays = songs.reduce((n, x) => n + x.c, 0);
    const first = {}, firstS = {};
    for (const l of ST.log) { if (l.a && !(l.a in first)) first[l.a] = l.at; if (!(l.id in firstS)) firstS[l.id] = l.at; }
    const newA = M === 'all' ? [] : Object.entries(first).filter(([, at]) => dayKey(new Date(at)).startsWith(M)).map(([n]) => n);
    const newS = M === 'all' ? 0 : Object.values(firstS).filter(at => dayKey(new Date(at)).startsWith(M)).length;
    const hours = Array(24).fill(0); L.forEach(l => { hours[new Date(l.at).getHours()]++; });
    const best = dayE.sort((a, b) => b[1] - a[1])[0];
    // the longest run of days with music
    const on = new Set(Object.entries(ST.days).filter(([d, v]) => v >= 1 && (M === 'all' || d.startsWith(M))).map(([d]) => d));
    let streak = 0, run = 0; [...on].sort().forEach((d, i, a) => { const prev = i && (new Date(d) - new Date(a[i - 1])) / 864e5 < 1.5; run = prev ? run + 1 : 1; streak = Math.max(streak, run); });
    const top5 = arts.slice(0, 5).reduce((n, a) => n + a.c, 0), next20 = arts.slice(5, 25).reduce((n, a) => n + a.c, 0);
    const night = L.filter(l => { const h = new Date(l.at).getHours(); return h >= 22 || h < 4; }).length;
    return { M, L, mins, arts, songs, plays, newA, newS, hours, best, streak, days: on.size, top5, next20, night, gen: count('g', L) };
  }
  // your listening type, from rules you can check
  function typeOf(S) {
    const p = S.plays || 1, top = S.songs[0];
    if (S.plays < 12) return ['Just getting started', 'Play more this month and your listening type shows up here.'];
    if (S.M !== 'all' && S.arts.length >= 5 && S.newA.length / S.arts.length >= .4) return ['The Explorer', `${S.newA.length} of the ${S.arts.length} artists you played were new to you.`];
    if (S.night / p >= .4) return ['The Night Owl', `${Math.round(S.night / p * 100)}% of your plays were between 10 pm and 4 am.`];
    if (top && top.c / p >= .12) return ['The Repeat Listener', `You played ${top.tr.t} ${top.c} times.`];
    if (S.top5 / p >= .6) return ['The Loyalist', `Your top five artists made up ${Math.round(S.top5 / p * 100)}% of everything you played.`];
    return ['The All-Rounder', `No one artist ran your month: your favourite had ${Math.round((S.arts[0] ? S.arts[0].c : 0) / p * 100)}% of your plays.`];
  }
  const hr = h => (h % 12 || 12) + (h < 12 ? ' am' : ' pm');
  function pStats(tok, main, which) {
    const months = [...new Set(ST.log.map(l => dayKey(new Date(l.at)).slice(0, 7)).concat(Object.keys(ST.days).map(d => d.slice(0, 7))))].sort().reverse();
    const cur = dayKey().slice(0, 7);
    if (!months.includes(cur)) months.unshift(cur);
    const M = which === 'all' ? 'all' : months.includes(which) ? which : cur;
    const S = statsOf(M), mins = Math.round(S.mins);
    const title = M === 'all' ? 'All time' : `${MON[+M.slice(5) - 1]} ${M.slice(0, 4)}`;
    const pm = M !== 'all' && (d => { d.setMonth(d.getMonth() - 1); return dayKey(d).slice(0, 7); })(new Date(M + '-15'));
    const prevMins = pm ? Object.entries(ST.days).filter(([d]) => d.startsWith(pm)).reduce((n, [, v]) => n + v, 0) : 0;
    const vs = prevMins >= 10 ? (mins >= prevMins * 3 ? ` · ${Math.floor(mins / prevMins)}× ${MON[+pm.slice(5) - 1]}` : ` · ${mins >= prevMins ? 'up' : 'down'} ${Math.abs(Math.round((mins - prevMins) / prevMins * 100))}% on ${MON[+pm.slice(5) - 1]}`) : '';
    // the calendar: each day of the month, or the last 15 weeks
    let cells = [];
    if (M === 'all') { for (let i = 104; i >= 0; i--) { const d = dayKey(new Date(Date.now() - i * 864e5)); cells.push([d, ST.days[d] || 0]); } }
    else { const [y, m] = M.split('-').map(Number), nd = new Date(y, m, 0).getDate(); for (let i = 1; i <= nd; i++) { const d = `${M}-${String(i).padStart(2, '0')}`; cells.push([d, ST.days[d] || 0]); } }
    const mx = Math.max(1, ...cells.map(c => c[1]));
    const hmax = Math.max(1, ...S.hours), peak = S.hours.indexOf(Math.max(...S.hours));
    const p = S.plays || 1, sh = [S.top5 / p, S.next20 / p, Math.max(0, 1 - (S.top5 + S.next20) / p)];
    const spread = sh[0] >= .6 ? 'You stay close to your favourites.' : sh[0] <= .35 ? 'You spread out widely.' : 'A mix of favourites and new names.';
    const k = keep(S.songs.slice(0, 25).map(x => x.tr).filter(x => x.id), 'Your most played');
    main.innerHTML = `<div class="replay"><div class="ph" style="padding-bottom:0"><a class="bkc" href="#library" aria-label="Back">${ic('chevL')}</a></div>
      <div class="ttlrow"><div><div class="eyb">${esc(title)}</div><h1 class="display" data-big>Replay</h1></div><div class="seg stseg"><button data-go="stats" class="${M === cur ? 'on' : ''}">Month</button>${M !== cur && M !== 'all' ? `<button class="on">${MON[+M.slice(5) - 1].slice(0, 3)}</button>` : ''}<button data-go="stats/all" class="${M === 'all' ? 'on' : ''}">All time</button></div></div>
      <div style="margin-top:22px"><div class="big" data-count="${mins}">0</div><div class="bigs">minutes · ${Math.round(mins / 60)} hour${Math.round(mins / 60) === 1 ? '' : 's'}${vs}</div></div>
      <div class="tiles3" style="margin-top:16px"><div><b data-count="${S.plays}">0</b><span>plays</span></div><div><b data-count="${S.arts.length}">0</b><span>artists</span></div><div><b data-count="${S.days}">0</b><span>${M === 'all' ? 'days with music' : `days of ${cells.length}`}</span></div></div>
      ${S.plays && M !== 'all' ? `<button class="storyb press" data-a="story" data-m="${M}"><span>Your ${MON[+M.slice(5) - 1]}, as a story</span>${ic('play', 1)}</button>` : ''}
      <div class="sh"><h2>Listening days</h2><span class="sp"></span><span class="shs">${S.streak > 1 ? `Longest streak ${S.streak}` : M === 'all' ? 'Last 15 weeks' : ''}</span></div>
      <div class="heat">${cells.map(([d, v], i) => `<i title="${d}" style="--i:${i};${v >= 1 ? `background:rgba(255,159,10,${(.18 + .82 * Math.min(1, v / mx)).toFixed(2)})` : ''}"></i>`).join('')}</div>
      ${S.plays ? `<div class="sh"><h2>Your rhythm</h2><span class="sp"></span><span class="shs">Most around ${hr(peak)}</span></div>
      <div class="rhythm">${S.hours.map((n, h) => `<i style="--h:${(n / hmax).toFixed(3)};--i:${h}"></i>`).join('')}</div>
      <div class="rhl"><span>12 am</span><span>6 am</span><span>12 pm</span><span>6 pm</span><span>11 pm</span></div>` : ''}
      ${S.arts.length ? `<div class="sh"><h2>Top artists</h2></div><div class="rail">${S.arts.slice(0, 8).map((a, i) => `<a class="ci press" ${a.id ? `href="#artist/${esc(a.id)}"` : ''}><img data-aimg="${esc(a.id)}" src="icons/icon-192.png" alt="" loading="lazy"><b class="one">${i + 1} · ${esc(a.n)}</b><span>${a.c} play${a.c === 1 ? '' : 's'}</span></a>`).join('')}</div>` : ''}
      ${S.songs.length ? `<div class="sh"><h2>Top songs</h2></div>${S.songs.slice(0, 10).map((x, i) => row(x.tr, k, i, ` · ${x.c} play${x.c === 1 ? '' : 's'}`)).join('')}` : `<div class="empty"><b>No plays counted ${M === 'all' ? 'yet' : 'this month yet'}</b>A song counts once you have heard half of it, or four minutes.</div>`}
      ${S.arts.length >= 3 ? `<div class="sh"><h2>How spread out</h2></div><div class="donut"><svg viewBox="0 0 42 42">${(() => { let o = 25; return sh.map((v, i) => { const c = `<circle cx="21" cy="21" r="15.915" stroke="${['#ff375f', '#ff9f0a', '#5e5ce6'][i]}" stroke-dasharray="${(v * 100).toFixed(1)} ${(100 - v * 100).toFixed(1)}" stroke-dashoffset="${o.toFixed(1)}"/>`; o -= v * 100; return c; }).join(''); })()}</svg><div class="legend"><div><i style="background:#ff375f"></i>Top 5 artists · ${Math.round(sh[0] * 100)}%</div><div><i style="background:#ff9f0a"></i>Next 20 · ${Math.round(sh[1] * 100)}%</div><div><i style="background:#5e5ce6"></i>Everyone else · ${Math.round(sh[2] * 100)}%</div><div class="lg2">${spread}</div></div></div>` : ''}
      ${S.plays ? `<div class="sh"><h2>Records</h2></div><div class="rec2">${S.best ? `<div><small>Best day</small><b>${S.best[1] >= 60 ? Math.floor(S.best[1] / 60) + 'h ' + Math.round(S.best[1] % 60) + 'm' : Math.round(S.best[1]) + 'm'}</b><span>${new Date(S.best[0]).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</span></div>` : ''}<div><small>Longest streak</small><b>${S.streak} day${S.streak === 1 ? '' : 's'}</b><span>in a row with music</span></div>${S.songs[0] ? `<div><small>Most played</small><b>${S.songs[0].c}×</b><span class="one">${esc(S.songs[0].tr.t)}</span></div>` : ''}${M !== 'all' ? `<div><small>New to you</small><b>${S.newA.length}</b><span>artist${S.newA.length === 1 ? '' : 's'}, ${S.newS} song${S.newS === 1 ? '' : 's'}</span></div>` : ''}</div>` : ''}
      ${S.newA.length ? `<div class="sh"><h2>New to you</h2></div><div class="chips" style="margin-top:0;flex-wrap:wrap">${S.newA.slice(0, 24).map(n => `<button>${esc(n)}</button>`).join('')}</div>` : ''}
      ${S.gen.length ? `<div class="sh"><h2>Genres you played from</h2></div><div class="chips" style="margin-top:0;flex-wrap:wrap">${S.gen.slice(0, 12).map(([n, c]) => `<button>${esc(n)} · ${c}</button>`).join('')}</div><p class="foot" style="margin-top:10px">YouTube Music doesn't tag songs with a genre, so this counts the genre and mood pages you played from.</p>` : ''}
      ${months.length > 1 ? `<div class="sh"><h2>Other months</h2></div>${[...new Set(months.map(m => m.slice(0, 4)))].map(y => `<div class="yr">${y}</div><div class="chips wrap">${months.filter(m => m.startsWith(y)).map(m => `<button data-go="stats/${m}" class="${M === m ? 'on' : ''}">${MON[+m.slice(5) - 1].slice(0, 3)}</button>`).join('')}</div>`).join('')}` : ''}
      <div style="margin-top:26px"><a class="lrow press" href="#taste">${ic('person').replace('class="i"', 'class="i g"')}<div class="tx">Your taste<em></em>${ic('chevR')}</div></a><a class="lrow press" href="#genres">${ic('grid').replace('class="i"', 'class="i g"')}<div class="tx">Genres<em>${ST.genres.length || ''}</em>${ic('chevR')}</div></a></div>
      <p class="foot" style="margin-top:22px">Counted on ${HERE} only.</p></div>`;
    sync();
    countUp(main);
    requestAnimationFrame(() => requestAnimationFrame(() => { const r = $('.replay', main); if (r) r.classList.add('in'); }));
    $$('[data-aimg]', main).forEach(im => { if (im.dataset.aimg) artistOf(im.dataset.aimg).then(A => { if (A.hero && live(tok)) im.src = A.hero; }).catch(() => { }); });
  }
  function countUp(root) {
    $$('[data-count]', root).forEach(el => {
      const to = +el.dataset.count, t0 = performance.now(), ms = to > 50 ? 1600 : 900;
      (function f(n) { const x = Math.min(1, (n - t0) / ms), e = 1 - Math.pow(1 - x, 4); el.textContent = Math.round(to * e).toLocaleString('en-US'); if (x < 1 && document.body.contains(el)) requestAnimationFrame(f); })(t0);
    });
  }

  /* the month as a story: five slides that play by themselves; tap the sides to go back or on */
  let STORY = null;
  async function story(M) {
    const S = statsOf(M), mon = MON[+M.slice(5) - 1], top = S.arts[0], song = S.songs[0], [ty, why] = typeOf(S), mins = Math.round(S.mins);
    let hero = ''; if (top && top.id) { try { hero = (await artistOf(top.id)).hero || ''; } catch (e) { /* none */ } }
    const heroes = []; for (const a of S.arts.slice(0, 3)) { try { heroes.push(a.id ? (await artistOf(a.id)).hero : ''); } catch (e) { heroes.push(''); } }
    const d = mins / 1440, ann = d >= 1 ? `That's ${d >= 2 ? 'more than ' + Math.floor(d) + ' whole days' : 'more than a whole day'}.` : `That's ${Math.round(mins / 60)} hour${Math.round(mins / 60) === 1 ? '' : 's'}.`;
    const slides = [
      `<div class="slide"><div class="bgm" style="background:radial-gradient(80% 60% at 20% 20%,#ff375f,transparent 60%),radial-gradient(80% 60% at 80% 80%,#5e5ce6,transparent 60%),#0a0012"></div><h5>Your ${mon}</h5><div class="num" data-count="${mins}">0</div><p>minutes of music. ${ann}</p></div>`,
      top ? `<div class="slide"><div class="bgm" style="background:${hero ? `url(${esc(hero)}) center/cover` : '#1c1c1e'}"></div><div class="bgm" style="background:linear-gradient(180deg,rgba(0,0,0,.2),rgba(0,0,0,.85))"></div><h5>Your top artist</h5><p class="bigname">${esc(top.n)}</p><p class="sm">${top.c} play${top.c === 1 ? '' : 's'}, more than anyone else this month.</p></div>` : '',
      `<div class="slide"><div class="bgm" style="background:radial-gradient(70% 50% at 50% 30%,#30d158,transparent 70%),radial-gradient(60% 60% at 50% 100%,#0a84ff,transparent 70%),#00100a"></div><h5>Your listening type</h5><p class="bigname" style="margin-top:30px">${esc(ty)}</p><p>${esc(why)}</p></div>`,
      song ? `<div class="slide"><div class="bgm" style="background:radial-gradient(80% 60% at 50% 20%,#ff9f0a,transparent 60%),#140800"></div><h5>Your song of the month</h5><img class="scov" src="${esc(hiArt(song.tr))}" alt=""><p>${esc(song.tr.t)}</p><p class="sm">${esc(an(song.tr))} · played ${song.c} time${song.c === 1 ? '' : 's'}</p></div>` : '',
      `<div class="slide"><div class="bgm" style="background:linear-gradient(160deg,#1c1c1e,#000)"></div><h5>Share your ${mon}</h5><div class="scard"><div class="sc1">genretube · ${mon}</div><div class="sc2">${mins.toLocaleString('en-US')}</div><div class="sc3">minutes</div><div class="sc4">${heroes.filter(Boolean).map(u => `<img src="${esc(u)}" alt="">`).join('')}</div><div class="sc5">${esc(ty)}</div></div><div class="btns" style="margin-top:auto"><button class="pill press" data-a="storyshare">${ic('share')}Share</button></div></div>`
    ].filter(Boolean);
    let el = $('#story'); if (!el) { el = document.createElement('div'); el.id = 'story'; document.body.appendChild(el); }
    el.innerHTML = `<div class="bars">${slides.map(() => '<i><b></b></i>').join('')}</div><button class="sx" data-a="storyx" aria-label="Close">${ic('x')}</button>${slides.join('')}`;
    el.className = 'story on';
    STORY = { i: -1, t0: 0, n: slides.length, M, S, ty, heroes, mon };
    storyGo(0);
    (function f(now) { if (!STORY || !$('#story.on')) return; const x = (now - STORY.t0) / 4600; if (x >= 1) { if (STORY.i < STORY.n - 1) storyGo(STORY.i + 1); } else { const b = $$('#story .bars b')[STORY.i]; if (b) b.style.width = (x * 100).toFixed(1) + '%'; } requestAnimationFrame(f); })(performance.now());
  }
  function storyGo(i) {
    if (!STORY) return; i = Math.max(0, Math.min(STORY.n - 1, i)); STORY.i = i; STORY.t0 = performance.now();
    $$('#story .slide').forEach((x, k) => x.classList.toggle('on', k === i));
    $$('#story .bars b').forEach((b, k) => { b.style.width = k < i ? '100%' : '0%'; });
    countUp($$('#story .slide')[i]);
  }
  function storyClose() { STORY = null; const el = $('#story'); if (el) { el.classList.remove('on'); setTimeout(() => el.remove(), 400); } }
  document.addEventListener('click', e => {
    const st = e.target.closest('#story'); if (!st || e.target.closest('button')) return;
    storyGo(STORY.i + (e.clientX < innerWidth * .33 ? -1 : 1));
  });

  /* images to share: drawn on a canvas, handed to Android's share sheet */
  async function bitmap(u) {
    if (!u) return null;
    try { const r = await fetch(u.startsWith('/') || u.startsWith('data:') ? u : '/api/media?u=' + enc(u)); return await createImageBitmap(await r.blob()); } catch (e) { return null; }
  }
  function cover(x, im, X, Y, W, H) { const r = Math.max(W / im.width, H / im.height), w = im.width * r, h = im.height * r; x.drawImage(im, X + (W - w) / 2, Y + (H - h) / 2, w, h); }
  function rrect(x, X, Y, W, H, R) { x.beginPath(); x.moveTo(X + R, Y); x.arcTo(X + W, Y, X + W, Y + H, R); x.arcTo(X + W, Y + H, X, Y + H, R); x.arcTo(X, Y + H, X, Y, R); x.arcTo(X, Y, X + W, Y, R); x.closePath(); }
  function wrapText(x, t, maxW) { const ws = t.split(/\s+/), out = []; let l = ''; for (const w of ws) { const tt = l ? l + ' ' + w : w; if (x.measureText(tt).width > maxW && l) { out.push(l); l = w; } else l = tt; } if (l) out.push(l); return out; }
  function shareCanvas(c, text) {
    const b64 = c.toDataURL('image/png').split(',')[1];
    try { if (window.GTNative && GTNative.shareImage) { GTNative.shareImage(b64, text || ''); return; } } catch (e) { /* fall through */ }
    const a = document.createElement('a'); a.href = 'data:image/png;base64,' + b64; a.download = 'genretube.png'; a.click(); toast('Image saved');
  }
  async function storyShare() {
    if (!STORY) return; toast('Making your image');
    const { S, ty, heroes, mon } = STORY, c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, 1080, 1350);
    const g = x.createLinearGradient(0, 0, 1080, 1350); g.addColorStop(0, '#ff375f'); g.addColorStop(1, '#5e5ce6');
    rrect(x, 90, 140, 900, 1070, 64); x.fillStyle = g; x.fill();
    x.fillStyle = 'rgba(255,255,255,.85)'; x.font = '700 40px Inter, sans-serif'; x.fillText('genretube · ' + mon, 160, 250);
    x.fillStyle = '#fff'; x.font = '800 200px Inter, sans-serif'; x.fillText(Math.round(S.mins).toLocaleString('en-US'), 150, 480);
    x.font = '650 44px Inter, sans-serif'; x.fillText('minutes', 160, 550);
    const ims = await Promise.all(heroes.filter(Boolean).map(bitmap));
    ims.filter(Boolean).forEach((im, i) => { x.save(); x.beginPath(); x.arc(250 + i * 190, 760, 80, 0, Math.PI * 2); x.clip(); cover(x, im, 170 + i * 190, 680, 160, 160); x.restore(); });
    x.font = '750 60px Inter, sans-serif'; x.fillText(ty, 160, 1000);
    x.font = '600 36px Inter, sans-serif'; x.fillStyle = 'rgba(255,255,255,.8)'; x.fillText(S.arts.slice(0, 3).map(a => a.n).join(' · ').slice(0, 48), 160, 1070);
    shareCanvas(c, `My ${mon} on genretube`);
  }

  /* lyric cards: pick lines, pick a background, share the picture */
  let LCARD = null;
  function lyricCard() {
    if (!LY || !Array.isArray(LY.lines) || !ST.cur) return;
    const L = LY.lines.map((l, i) => [i, lineText(l)]).filter(l => l[1]);
    const k = Math.max(0, L.findIndex(l => l[0] >= Math.max(0, lastLine)));
    LCARD = { sel: new Set(L.slice(k, k + 2).map(l => l[0])), bg: 'cover', L };
    paintCard();
  }
  const CARDBG = { cover: '', ink: '#1c1c1e', dusk: 'linear-gradient(135deg,#ff375f,#5e5ce6)', gold: 'linear-gradient(135deg,#ffd60a,#ff9f0a)', paper: '#f5f5f7' };
  function paintCard() {
    const tr = ST.cur, q = LCARD.L.filter(l => LCARD.sel.has(l[0])).map(l => l[1]).join(' '), light = LCARD.bg === 'paper' || LCARD.bg === 'gold';
    GTMusic.sheet(`<div class="lcs"><div class="eyb">Share lyrics</div><p class="s2">Tap a line to add or take it out</p>
      <div class="card${light ? ' lt' : ''}" style="${LCARD.bg === 'cover' ? '' : `background:${CARDBG[LCARD.bg]}`}">${LCARD.bg === 'cover' ? `<div class="cb" style="background-image:url(${esc(art(tr))})"></div>` : ''}<div class="hd"><img src="${esc(art(tr))}" alt=""><div><b>${esc(tr.t)}</b><span>${esc(an(tr))}</span></div></div><q>${esc(q || 'Pick a line below')}</q><div class="ft"><img src="icons/icon-192.png" alt="">genretube</div></div>
      <div class="sw">${Object.keys(CARDBG).map(b => `<button class="${LCARD.bg === b ? 'on' : ''}" data-cbg="${b}" style="background:${b === 'cover' ? `url(${esc(art(tr))}) center/cover` : CARDBG[b]}" aria-label="${b}"></button>`).join('')}</div>
      <div class="lcl">${LCARD.L.map(([i, t]) => `<button class="${LCARD.sel.has(i) ? 'on' : ''}" data-cl="${i}">${esc(t)}</button>`).join('')}</div>
      <div class="btns"><button class="pill g press" data-a="cardvideo" style="flex:1">${ic('play')}<span>Share video</span></button><button class="pill press" data-a="cardshare" style="flex:1">${ic('share')}Share image</button></div></div>`);
  }
  // the card, drawn at 1080 x 1350. p is how far the words have lit up (1 = all of them, as the still image)
  function drawCard(x, tr, im, q, p) {
    const light = LCARD.bg === 'paper' || LCARD.bg === 'gold';
    x.fillStyle = '#000'; x.fillRect(0, 0, 1080, 1350);
    x.save(); rrect(x, 90, 140, 900, 1070, 70); x.clip();
    if (LCARD.bg === 'cover' && im) { x.filter = 'blur(70px) saturate(1.5)'; cover(x, im, -200, -200, 1480, 1750); x.filter = 'none'; x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, 0, 1080, 1350); }
    else if (CARDBG[LCARD.bg].startsWith('linear')) { const cs = LCARD.bg === 'dusk' ? ['#ff375f', '#5e5ce6'] : ['#ffd60a', '#ff9f0a'], g = x.createLinearGradient(90, 140, 990, 1210); g.addColorStop(0, cs[0]); g.addColorStop(1, cs[1]); x.fillStyle = g; x.fillRect(0, 0, 1080, 1350); }
    else { x.fillStyle = CARDBG[LCARD.bg]; x.fillRect(0, 0, 1080, 1350); }
    x.restore();
    const ink = light ? '#1c1c1e' : '#fff';
    if (im) { x.save(); rrect(x, 160, 210, 130, 130, 18); x.clip(); cover(x, im, 160, 210, 130, 130); x.restore(); }
    x.fillStyle = ink;
    // the song and artist whole: the type gets smaller to fit, never cut
    const fit = (t, w, big, min, wt) => { let f = big; do { x.font = `${wt} ${f}px Inter, sans-serif`; } while (x.measureText(t).width > w && --f > min); return x.measureText(t).width > w ? wrapText(x, t, w).slice(0, 2) : [t]; };
    const tl = fit(tr.t, 620, 42, 28, 700); tl.forEach((l, i) => x.fillText(l, 320, 258 + i * 40 - (tl.length - 1) * 14));
    x.globalAlpha = .75; const al = fit(an(tr), 620, 36, 26, 500); x.fillText(al[0], 320, 318 + (tl.length - 1) * 14); x.globalAlpha = 1;
    x.font = '800 70px Inter, sans-serif';
    const lines = q.split('\n').flatMap(t => wrapText(x, t, 760)).slice(0, 9), total = lines.reduce((n, l) => n + l.split(' ').length, 0);
    let k = 0;
    lines.forEach((l, i) => {
      let cx = 160;
      for (const w of l.split(' ')) {
        const lit = Math.max(0, Math.min(1, p * total - k));
        x.globalAlpha = .32 + .68 * lit; x.fillText(w, cx, 480 + i * 86); cx += x.measureText(w + ' ').width; k++;
      }
    });
    x.globalAlpha = .8; x.font = '700 32px Inter, sans-serif'; x.fillText('genretube', 160, 1140); x.globalAlpha = 1;
    return total;
  }
  async function cardShare() {
    const tr = ST.cur, c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const x = c.getContext('2d');
    const q = LCARD.L.filter(l => LCARD.sel.has(l[0])).map(l => l[1]).join('\n'); if (!q) { toast('Pick a line first'); return; }
    drawCard(x, tr, await bitmap(hiArt(tr)), q, 1);
    shareCanvas(c, `${tr.t} · ${an(tr)}`);
  }
  // the same card as a few seconds of video: the words light up one by one, then it holds
  async function cardVideo(btn) {
    const tr = ST.cur, q = LCARD.L.filter(l => LCARD.sel.has(l[0])).map(l => l[1]).join('\n'); if (!q) { toast('Pick a line first'); return; }
    const mime = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
    if (!mime || !HTMLCanvasElement.prototype.captureStream) { toast(HERE_C + ' can\'t make videos here'); return; }
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const x = c.getContext('2d'), im = await bitmap(hiArt(tr));
    const words = drawCard(x, tr, im, q, 0), dur = Math.max(4, Math.min(10, .8 + words * .32 + 1.6)), lightFor = dur - 2.2;
    const rec = new MediaRecorder(c.captureStream(30), { mimeType: mime, videoBitsPerSecond: 5e6 }), parts = [];
    rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
    if (btn) { btn.disabled = true; btn.lastChild.textContent = 'Making video…'; }
    const done = new Promise(r => { rec.onstop = r; });
    rec.start(250);
    const t0 = performance.now();
    await new Promise(res => { const step = () => { const t = (performance.now() - t0) / 1000; drawCard(x, tr, im, q, Math.max(0, Math.min(1, (t - .8) / lightFor))); if (t < dur) setTimeout(step, 33); else res(); }; step(); });
    rec.stop(); await done;
    if (btn) { btn.disabled = false; btn.lastChild.textContent = 'Share video'; }
    const blob = new Blob(parts, { type: mime.split(';')[0] }), text = `${tr.t} · ${an(tr)}`;
    if (window.GTNative && GTNative.shareVideo) {
      const b64 = await new Promise(r => { const f = new FileReader(); f.onload = () => r(String(f.result).split(',')[1]); f.readAsDataURL(blob); });
      if (GTNative.shareVideo(b64, mime, text)) return;
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `genretube-lyrics.${mime.startsWith('video/mp4') ? 'mp4' : 'webm'}`; a.click(); toast('Video saved');
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-cbg]'); if (b && LCARD) { LCARD.bg = b.dataset.cbg; paintCard(); return; }
    const l = e.target.closest('[data-cl]'); if (l && LCARD) { const i = +l.dataset.cl; if (LCARD.sel.has(i)) LCARD.sel.delete(i); else if (LCARD.sel.size < 4) LCARD.sel.add(i); else { toast('Up to four lines'); return; } paintCard(); }
  });

  /* the home-screen widgets (Android): what's playing, and the words */
  let wSig = '';
  function widgetPush() {
    try {
      if (!window.GTNative || !GTNative.widget || !GTNative.widgetsOn || !GTNative.widgetsOn()) return;
      const tr = ST.cur, m = media(); if (!tr) return;
      const nx = ST.queue.concat(ST.radio).slice(0, 3).map(x => ({ t: x.t, a: an(x), art: artOut(x) }));
      // what the widgets' share button sends: songs only (a station, an episode or a book has no song link)
      const lk = loved(tr), sh = LIVE(tr) || tr.kind === 'episode' || tr.kind === 'chapter' ? '' : tr.t + ' · ' + an(tr) + '\nhttps://music.youtube.com/watch?v=' + tr.id;
      const sig = [tr.id, playing(), nx.map(x => x.t).join('|'), lk, !!ST.shuf, !!ST.rep, ST.from || ''].join('/');
      if (sig === wSig) return; wSig = sig;
      GTNative.widget(JSON.stringify({ id: tr.id, t: tr.t, a: an(tr), al: tr.al ? tr.al.n : '', art: artOut(tr), playing: playing(), pos: m.currentTime || ST.t || 0, dur: (m.duration && isFinite(m.duration) ? m.duration : tr.d) || 0, lk, sf: !!ST.shuf, rp: !!ST.rep, ctx: ST.from || '', sh, next: nx }));
      if (!LY || LY.id !== tr.id) getLyrics();
    } catch (e) { /* no widgets */ }
  }
  // a widget added mid-song, or the app back on screen: what's playing and the words go to the widgets again (#46, item 57)
  window.gtWidgetResend = () => { wSig = ''; widgetPush(); if (LY && ST.cur && LY.id === ST.cur.id) widgetLyrics(); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) window.gtWidgetResend(); });
  function widgetLyrics() {
    try {
      if (!window.GTNative || !GTNative.widgetLyrics || !GTNative.widgetsOn || !GTNative.widgetsOn() || !LY || !ST.cur || LY.id !== ST.cur.id) return;
      GTNative.widgetLyrics(JSON.stringify({ id: LY.id, lines: LY.synced && Array.isArray(LY.lines) ? LY.lines.filter(l => l[0] != null).map(l => [Math.round(l[0] * 1000), lineText(l) || '']) : [] }));
    } catch (e) { /* no widgets */ }
  }

  // ---------- suggestions for your playlist: like it, deep cuts, obscure, or leaning toward a sound you name ----------
  async function plSuggest(p, tok) {
    const box = $('#plsug'); if (!box) return;
    const F = p.tracks.length ? p.f || 'like' : 'style', style = p.style || (!p.tracks.length ? p.n : '');
    const chips = `<div class="chips" style="margin:2px -20px 12px">${[['like', 'Like this playlist'], ['deep', 'Deep cuts'], ['obscure', 'Obscure'], ['style', style ? style : 'Choose a sound']].map(([k, n]) => `<button data-pf="${k}" data-id="${esc(p.id)}" class="${F === k ? 'on' : ''}">${esc(n)}</button>`).join('')}</div>`;
    const hd = `<div class="sh"><h2>Suggested for this playlist</h2></div>${chips}`;
    box.innerHTML = hd + `<div class="shs">Finding songs</div>`;
    // under six songs: from the song added last; from six on: from the whole playlist, a few songs from all through it
    const have = new Set(p.tracks.map(x => x.id)), whole = p.tracks.length >= 6, seeds = whole ? smix(p.tracks, hsh(p.id + p.tracks.length)).slice(0, 5) : p.tracks.slice(-1);
    const byA = {}; p.tracks.forEach(x => { const a = (x.a || [])[0]; if (a && a.id) byA[a.id] = (byA[a.id] || 0) + 1; });
    const arts = Object.entries(byA).sort((a, b) => b[1] - a[1]).map(([id]) => id).slice(0, 3);
    const radio = () => Promise.all(seeds.map(s => j(`/api/m/next/${s.id}?audio=1`).then(d => d.tracks).catch(() => [])));
    const weave = lists => { const out = []; for (let i = 0; i < 60; i++) for (const l of lists) { const x = l[i]; if (x && playable(x) && !have.has(x.id) && !out.some(y => y.id === x.id)) out.push(x); } return out; };
    let out = [], why = '';
    try {
      if (F === 'like') { out = weave(await radio()); why = whole ? 'From the whole playlist.' : 'From the song you added last.'; }
      else if (F === 'deep') { out = (await digCuts(arts, 'deep')).filter(x => !have.has(x.id)); why = 'Songs under a million plays, from these artists and smaller ones like them.'; }
      else if (F === 'obscure') { out = (await digCuts(arts, 'obscure')).filter(x => !have.has(x.id)); why = 'Songs with only thousands of plays, from very small artists.'; }
      else if (F === 'style' && style) {
        // YouTube Music's own playlists for that sound first (official songs only), then the sound next to your artists
        // each sound you picked: YouTube Music playlists whose names have its words ("psych" also finds "Psychedelic")
        const q = style, parts = q.split(/\s*(?:\+|,|&|\band\b)\s*/i).filter(Boolean).slice(0, 3);
        const lists = (await Promise.all(parts.map(async sd => {
          const S2 = await Promise.all([sd, sd + ' playlist'].map(x => j(`/api/m/search?q=${enc(x)}`).catch(() => ({}))));
          const ws = sd.toLowerCase().split(/[^a-z0-9&]+/).filter(w => w.length > 2).map(w => w.slice(0, 5));
          const hits = x => ws.filter(w => (x.t || '').toLowerCase().includes(w)).length;
          const pls = uniqBid(S2.flatMap(r => r.playlists || [])).filter(x => x.bid && hits(x)).sort((x, y) => hits(y) - hits(x) || /^VLRDCLAK/.test(y.bid) - /^VLRDCLAK/.test(x.bid));
          return Promise.all(pls.slice(0, parts.length > 1 ? 2 : 3).map(x => j('/api/m/album/' + x.bid).then(r => mix((r.tracks || []).filter(t => t.kind === 'song'))).catch(() => [])));
        }))).flat();
        const near = await Promise.all(arts.slice(0, 2).map(id => artistOf(id).then(A => j(`/api/m/search?q=${enc(q + ' ' + A.n)}&f=songs`).then(r => (r.songs || []).filter(t => (t.a || []).some(x => x.n === A.n) && !/\b(lo-?fi|slowed|sped up|reverb|8d|cover|karaoke|instrumental)\b/i.test(t.t)))).catch(() => [])));
        out = weave(lists.concat(near)); why = p.tracks.length ? `From YouTube Music playlists for “${q}”, with the artists in this playlist.` : `From YouTube Music playlists for “${q}”.`;
      }
    } catch (e) { /* none */ }
    if (!live(tok)) return;
    const sk = keep(out.slice(0, 24), p.n + ' · suggested', { pl: p.id });
    box.innerHTML = hd + (out.length ? `<div class="shs">${esc(why)} Tap + to keep one.</div>${out.slice(0, 24).map((x, i) => row(x, sk, i).replace(/<button class="mo" data-a="more"([^>]*)>[\s\S]*?<\/button><\/div>$/, `<button class="mo" data-a="pladd1"$1 aria-label="Add to ${esc(p.n)}">${ic('plus')}</button></div>`)).join('')}`
      : `<div class="empty">${F === 'style' && !style ? 'Name a sound, like psych pop or pop rock.' : 'Nothing found this time. Try another filter.'}</div>`);
    sync();
  }

  /* ================= downloads ================= */
  const dlSongs = () => DLS.filter(x => x.music && x.state === 'done').sort((p, q) => (q.at || 0) - (p.at || 0)).map(x => Object.assign({}, x.music, { id: x.id }));
  function dlShelf() {
    const L = dlSongs(); if (!L.length) return '';
    const k = keep(L, 'Downloaded');
    return `<div class="sh"><h2>Your downloads</h2></div><p class="sub" style="margin:-4px 0 8px">They play with no connection.</p>${L.slice(0, 30).map((x, i) => row(x, k, i)).join('')}`;
  }
  let dlChain = Promise.resolve(), dlT = 0, dlDoneN = -1;
  async function dlSync() {
    if (!CANDL) return;
    try { DLS = (await j('/api/downloads')).map(dlNorm); } catch (e) { return; }
    clearTimeout(dlT);
    if (DLS.some(x => x.state === 'downloading' || x.state === 'queued')) dlT = setTimeout(dlSync, 1500);
    const n = DLS.filter(x => x.state === 'done').length, changed = n !== dlDoneN; dlDoneN = n;
    if (route().k === 'downloads') { if (changed) render(); else document.querySelectorAll('[data-dlk]').forEach(el => { const d = dlOf(el.dataset.dlk); if (d) el.textContent = dlState(d); }); }
  }
  const dlState = d => d.state === 'failed' ? 'Didn’t finish' : d.state === 'done' ? 'Ready' : d.state === 'queued' ? 'Waiting' : 'Downloading ' + (d.pct || 0) + '%';
  // one at a time: each asks YouTube for the song's addresses first
  function download(list) {
    if (!CANDL) { toast('Downloads work in the genretube app'); return; }
    const todo = list.filter(tr => playable(tr) && !(dlOf(tr.id) && dlOf(tr.id).state !== 'failed'));
    if (!todo.length) { toast(list.length > 1 ? 'These are downloaded' : 'Downloaded already'); return; }
    toast(todo.length > 1 ? `Downloading ${todo.length} songs. They’re in Library, Downloaded.` : 'Downloading. It’s in Library, Downloaded.');
    for (const tr0 of todo) {
      const tr = slim(tr0);
      DLS = DLS.filter(x => x.id !== tr.id).concat([{ id: tr.id, state: 'queued', pct: 0, music: tr, at: Date.now() }]);
      dlChain = dlChain.then(async () => {
        try {
          const r = await j(`/api/download/${tr.id}?h=0&m=${enc(JSON.stringify(tr))}&th=${enc(tr.th || '')}`);
          if (r.error) throw new Error(r.error);
          // its lyrics go with it
          try { const L = await j(`/api/m/lyrics/${tr.id}?t=${enc(tr.t)}&a=${enc((tr.a[0] || {}).n || '')}&al=${enc(tr.al ? tr.al.n : '')}&d=${tr.d || 0}`); if (L && !L.none) GTNative.dlPut(tr.id, 'c-lyrics.json', JSON.stringify(L)); } catch (e) { /* none */ }
        } catch (e) { DLS = DLS.filter(x => x.id !== tr.id); toast(e.message && /YouTube/.test(e.message) ? e.message : tr.t + ' didn’t download'); }
        dlSync();
      });
    }
    dlSync();
  }
  function dlRemove(id) { DLS = DLS.filter(x => x.id !== id); j('/api/dldel/' + id).catch(() => { }); toast('Download removed'); if (route().k === 'downloads') render(); }
  function pDownloads(tok, main) {
    const L = dlSongs(), k = keep(L, 'Downloaded');
    const pend = DLS.filter(x => x.music && x.state !== 'done');
    const mbs = DLS.filter(x => x.music).reduce((t, x) => t + (x.mb || 0), 0);
    main.innerHTML = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#library" aria-label="Back">${ic('chevL')}</a></div>${head('Downloaded')}
      <p class="sub" style="margin-top:6px">${L.length} song${L.length === 1 ? '' : 's'}${mbs ? ' · ' + (mbs >= 1000 ? (mbs / 1000).toFixed(1) + ' GB' : mbs + ' MB') : ''} on ${HERE}. They play with no connection.</p>
      ${pend.length ? `<div class="sh"><h2>In progress</h2></div>${pend.map(x => `<div class="row"><img src="${esc(x.music.th || art(x.music))}" alt=""><div class="tx"><div class="hl one">${esc(x.music.t)}</div><div class="sub one" data-dlk="${esc(x.id)}">${dlState(x)}</div></div>${x.state === 'failed' ? `<button class="pill g press" data-a="dlretry" data-id="${esc(x.id)}" style="height:32px;padding:0 14px">Retry</button>` : ''}<button class="mo" data-a="dlx" data-id="${esc(x.id)}" aria-label="Remove">${ic('x')}</button></div>`).join('')}` : ''}
      ${L.length ? `<div class="btn2"><button class="pill press" data-a="playall" data-k="${k}">${ic('play', 1)}Play</button><button class="pill g press" data-a="shufall" data-k="${k}">${ic('shuffle')}Shuffle</button></div>${L.map((x, i) => row(x, k, i)).join('')}`
        : pend.length ? '' : `<div class="empty"><b>Nothing downloaded yet</b>Tap ··· on a song and Download, or the arrow on an album. They play with no connection.</div>`}`;
    sync();
    if (pend.length) dlSync();
  }


  /* ================= Sound: equaliser, levelling, crossfade, sleep timer, speed and pitch ================= */
  const EQP = { flat: ['Flat', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]], bass: ['Bass', [6, 5, 4, 2, 0, 0, 0, 0, 0, 0]], treble: ['Treble', [0, 0, 0, 0, 0, 1, 2, 4, 5, 6]],
    vocal: ['Vocals', [-2, -2, -1, 0, 2, 4, 4, 2, 0, -1]], loud: ['Loudness', [5, 4, 2, 0, -1, -1, 0, 2, 4, 5]], acoustic: ['Acoustic', [3, 3, 2, 1, 1, 1, 2, 3, 2, 1]], night: ['Late night', [-2, -1, 0, 1, 2, 2, 1, -1, -3, -5]] };
  const swt = (k, n, sub, on) => `<div class="tog"><div><b>${n}</b>${sub ? `<span>${sub}</span>` : ''}</div><button class="sw2${on ? ' on' : ''}" data-fx="${k}" role="switch" aria-checked="${!!on}" aria-label="${n}"></button></div>`;
  function eqHTML() {
    const g = SET.eq;
    return `<div class="eqz${SET.eqOn ? '' : ' off'}" id="eqb"><svg class="eqc" viewBox="0 0 100 100" preserveAspectRatio="none"><path id="eqpath"/></svg>${g.map((v, i) => `<div class="b" data-band="${i}"><i style="top:${((12 - v) / 24 * 100).toFixed(1)}%"></i></div>`).join('')}</div>
      <div class="eql">${['32', '64', '125', '250', '500', '1K', '2K', '4K', '8K', '16K'].map(x => `<span>${x}</span>`).join('')}</div>`;
  }
  function eqCurve() {
    const b = $('#eqb'), pth = $('#eqpath'); if (!b || !pth) return;
    const pts = SET.eq.map((v, i) => [5 + i * 10, (12 - v) / 24 * 100]);
    let d = `M0 ${pts[0][1]} L${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], cx = (x0 + x1) / 2; d += ` C${cx} ${y0} ${cx} ${y1} ${x1} ${y1}`; }
    pth.setAttribute('d', d + ` L100 ${pts[9][1]}`);
  }
  function pSound(tok, main) {
    const x = ST.cur, n = ST.queue[0] || ST.radio[0];
    main.innerHTML = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#" data-a="back" aria-label="Back">${ic('chevL')}</a></div>${head('Sound')}
      <p class="sub" style="margin-top:6px">Tuned on ${HERE}, for every song.</p>
      <div class="fx"><div class="fxh"><h4>Equaliser</h4>${swt('eqOn', '', '', SET.eqOn).replace('class="tog"', 'class="tog bare"')}</div><p class="s">Pick a sound, or drag the bands yourself.</p>
        <div class="chips" style="margin:14px 0 0;padding:0">${Object.entries(EQP).map(([k, [nm]]) => `<button class="chip${SET.eqp === k ? ' on' : ''}" data-eqp="${k}">${nm}</button>`).join('')}${SET.eqp === 'custom' ? '<button class="chip on">Custom</button>' : ''}</div>
        <button class="hpb${SET.hp ? ' on' : ''}" data-a="hpfind">${ic('hph')}<span><b>${SET.hp ? esc(SET.hp.n) : 'Your headphones'}</b><small>${SET.hp ? 'Tuned for them by AutoEQ. Tap to change' : 'Pick your model: AutoEQ has tuned over 8,000'}</small></span>${ic('chevR')}</button>
        ${eqHTML()}</div>
      <div class="fx"><h4>Volume and silence</h4>
        ${swt('level', 'Level volume', 'Loud songs turned down and quiet ones up, using YouTube\'s own loudness figure for each song', SET.level)}
        ${swt('skipq', 'Skip silence', 'Hops over long quiet gaps, and moves on when a song ends in silence', SET.skipq)}
        ${swt('fadep', 'Fade on pause', 'Eases out instead of stopping dead', SET.fadep)}</div>
      <div class="fx"><h4>Crossfade</h4><p class="s">The end of one song runs into the start of the next.</p>
        <div class="decks${SET.xf ? ' on' : ''}" style="--xf:${SET.xf || 6}"><div class="deck a"><img src="${esc(x ? art(x) : 'icons/icon-192.png')}" alt=""><div class="wf"></div></div><div class="deck b"><img src="${esc(n ? art(n) : x ? art(x) : 'icons/icon-192.png')}" alt=""><div class="wf"></div></div></div>
        <div class="chips" style="margin:14px 0 0;padding:0">${[[0, 'Off'], [4, '4 seconds'], [8, '8 seconds'], [12, '12 seconds']].map(([v, nm]) => `<button class="chip${(SET.xf || 0) === v ? ' on' : ''}" data-xf="${v}">${nm}</button>`).join('')}</div>
        ${swt('xfalb', 'Never across an album', 'Songs from the same album play straight through, as made', SET.xfalb)}</div>
      <div class="fx"><h4>Sleep timer</h4><p class="s">The music fades out over the last minute. While it runs, it floats at the top of the screen.</p>
        <div class="opts" style="justify-content:flex-start">${[['15', '15 min'], ['30', '30 min'], ['45', '45 min'], ['60', '1 hour'], ['song', 'End of song'], ['album', 'End of album']].map(([k, nm]) => `<button class="chip" data-a="sleepset" data-v="${k}">${nm}</button>`).join('')}${sleepAt || sleepEnd ? '<button class="chip on" data-a="sleepset" data-v="off">Turn off</button>' : ''}</div></div>
      <div class="fx"><h4>Speed and pitch</h4><p class="s">Separately, or locked together for the slowed sound, made from the real song.</p>
        <div class="chips" style="margin:14px 0 0;padding:0"><button class="chip" data-sp="normal">Normal</button><button class="chip" data-sp="slowed">Slowed + reverb</button><button class="chip" data-sp="fast">Sped up</button></div>
        <div class="sl"><div><span>Speed</span><b id="spv">${SET.speed.toFixed(2)}×</b></div><input type="range" min="50" max="150" step="5" value="${Math.round(SET.speed * 100)}" data-rng="speed" aria-label="Speed"></div>
        <div class="sl${SET.lockp ? ' dis' : ''}"><div><span>Pitch</span><b id="ptv">${SET.lockp ? 'follows speed' : (SET.semi > 0 ? '+' : '') + SET.semi + ' semitones'}</b></div><input type="range" min="-6" max="6" step="1" value="${SET.semi}" data-rng="semi" aria-label="Pitch"${SET.lockp ? ' disabled' : ''}></div>
        ${swt('lockp', 'Lock them together', 'Slower is lower, like a record played slow', SET.lockp)}
        ${swt('verb', 'Add reverb', 'A big room around the song', SET.verb)}</div>
      ${rstHTML('sound')}`;
    eqCurve();
  }
  // dragging a band
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest('#eqb .b'); if (!b) return;
    e.preventDefault(); const i = +b.dataset.band, box = b.getBoundingClientRect();
    try { b.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
    if (!SET.eqOn) { SET.eqOn = true; const sw = $('[data-fx="eqOn"]'); if (sw) sw.classList.add('on'); $('#eqb').classList.remove('off'); }
    const mv = ev => { const v = Math.round(Math.max(-12, Math.min(12, 12 - (ev.clientY - box.top) / box.height * 24))); if (v === SET.eq[i]) return; SET.eq[i] = v; SET.eqp = 'custom'; SET.hp = null; $('i', b).style.top = ((12 - v) / 24 * 100) + '%'; eqCurve(); fxApply(); };
    const up = () => { b.removeEventListener('pointermove', mv); b.removeEventListener('pointerup', up); saveSet(); $$('[data-eqp]').forEach(c => c.classList.remove('on')); };
    mv(e); b.addEventListener('pointermove', mv); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
  });
  document.addEventListener('input', e => {
    const r = e.target.closest('[data-rng]'); if (!r) return;
    if (r.dataset.rng === 'speed') { SET.speed = +r.value / 100; $('#spv').textContent = SET.speed.toFixed(2) + '×'; }
    else { SET.semi = +r.value; $('#ptv').textContent = (SET.semi > 0 ? '+' : '') + SET.semi + ' semitones'; }
    saveSet(); fxApply();
  });
  // headphones: AutoEQ's published 10-band profiles (github.com/jaakkopasanen/AutoEq), fetched only when you search
  const AEQ = 'https://raw.githubusercontent.com/jaakkopasanen/AutoEq/master/results/';
  const AEQ_SRC = ['oratory1990', 'crinacle', 'Rtings', 'Innerfidelity', 'Headphone.com Legacy'];
  let hpIdx = null;
  async function hpIndex() {
    if (hpIdx) return hpIdx;
    const r = await fetch(AEQ + 'INDEX.md'); if (!r.ok) throw new Error('index');
    const best = new Map();
    for (const m of (await r.text()).matchAll(/^- \[(.+?)\]\(\.\/(.+?)\) by ([^\n]+?)(?: on [^\n]+)?$/gm)) {
      const [, n, path, src] = m, rank = AEQ_SRC.indexOf(src) < 0 ? 9 : AEQ_SRC.indexOf(src), had = best.get(n);
      if (!had || rank < had.rank) best.set(n, { n, path, src, rank });
    }
    return (hpIdx = [...best.values()]);
  }
  function hpSheet() {
    $('#sheet').innerHTML = (`<div class="grab" data-a="sclose"></div><h3>Your headphones</h3><p>Measured and tuned by AutoEQ. Type the model.</p>
      <input class="inp" id="hpq" type="search" placeholder="Sony WH-1000XM5, AirPods Pro 2, Galaxy Buds…" autocomplete="off" enterkeyhint="search">
      <div class="hpl" id="hpl"><p class="s">Loading the list…</p></div>`);
    document.body.classList.add('sh-on');
    const q = $('#hpq'), l = $('#hpl');
    const draw = async () => {
      let idx; try { idx = await hpIndex(); } catch (e) { l.innerHTML = '<p class="s">Couldn\'t reach AutoEQ. Check your connection.</p>'; return; }
      const w = q.value.toLowerCase().split(/\s+/).filter(Boolean);
      const hit = w.length ? idx.filter(x => w.every(k => x.n.toLowerCase().includes(k))).sort((a, b) => a.n.length - b.n.length).slice(0, 30) : [];
      l.innerHTML = !w.length ? `<p class="s">${idx.length.toLocaleString('en-US')} models to choose from.</p>` : hit.length ? hit.map(x => `<button class="hpr${SET.hp && SET.hp.n === x.n ? ' on' : ''}" data-hp="${esc(x.path)}" data-n="${esc(x.n)}">${ic('hph')}<span><b>${esc(x.n)}</b><small>Measured by ${esc(x.src)}</small></span></button>`).join('') : '<p class="s">No model by that name. Try fewer words.</p>';
    };
    q.addEventListener('input', draw); draw(); setTimeout(() => q.focus(), 300);
  }
  async function hpPick(b) {
    const n = b.dataset.n, path = b.dataset.hp, file = path.split('/').pop();
    b.classList.add('ld');
    try {
      const r = await fetch(AEQ + path + '/' + encodeURIComponent(decodeURIComponent(file)) + '%20FixedBandEQ.txt'); if (!r.ok) throw new Error('eq');
      const t = await r.text(), pre = +((/Preamp:\s*(-?[\d.]+)/.exec(t) || [])[1] || 0);
      const g = [...t.matchAll(/Gain\s+(-?[\d.]+)\s*dB/g)].map(m => Math.max(-12, Math.min(12, +m[1])));
      if (g.length !== 10) throw new Error('bands');
      SET.eq = g; SET.eqp = 'hp'; SET.hp = { n, pre }; SET.eqOn = true; saveSet(); fxApply(); closeSheet(); render(); toast('Tuned for ' + n);
    } catch (e) { b.classList.remove('ld'); toast('Couldn\'t load that profile'); }
  }
  // Reset to default: only the settings on that page, with Undo
  const RST = {
    sound: { n: 'Sound', d: { eqOn: false, eq: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], eqp: 'flat', hp: null, level: true, skipq: false, fadep: true, xf: 0, xfalb: true, speed: 1, semi: 0, lockp: false, verb: false }, go: () => fxApply() },
    look: { n: 'Look', d: { np: 'ambient', seek: 'wavy', skin: 'genretube', tint: 'soft' }, go: () => { applySkin(SET.skin, true); applyArt(); } } };
  const rstSame = k => Object.entries(RST[k].d).every(([x, v]) => JSON.stringify(SET[x] === undefined ? null : SET[x]) === JSON.stringify(v));
  const rstHTML = k => `<div class="rst"><button class="pill g press" data-rst="${k}"${rstSame(k) ? ' disabled' : ''}>Reset to default</button><small>${k === 'sound' ? 'Equaliser, volume, crossfade, speed and pitch' : 'Player, seek bar, skin and colour'}. Nothing else changes.</small></div>`;
  function rstDo(k) {
    const r = RST[k]; if (rstSame(k)) return;
    const was = JSON.parse(JSON.stringify(Object.fromEntries(Object.keys(r.d).map(x => [x, SET[x] === undefined ? null : SET[x]]))));
    const set = v => { const y = scrollY; Object.assign(SET, JSON.parse(JSON.stringify(v))); saveSet(); r.go(); render(); scrollTo(0, y); };
    set(r.d);
    toastUndo(r.n + ' is back to default', () => set(was));
  }
  function soundClick(t) {
    const rb = t.closest('[data-rst]'); if (rb) { rstDo(rb.dataset.rst); return true; }
    const fx = t.closest('[data-fx]');
    if (fx) { const k = fx.dataset.fx; SET[k] = !SET[k]; saveSet(); fx.classList.toggle('on', SET[k]); fx.setAttribute('aria-checked', SET[k]); fxApply(); if (k === 'eqOn') $('#eqb').classList.toggle('off', !SET.eqOn); if (k === 'lockp') render(); if (k === 'autobk') { if (SET.autobk) { SET.lastbk = 0; autoBk(); } toast(SET.autobk ? 'Backing up every week' : 'Weekly backup off'); }
      if (k === 'xfalb' || k === 'level' || k === 'skipq' || k === 'fadep') toast({ level: SET.level ? 'Levelling on' : 'Levelling off', skipq: SET.skipq ? 'Skipping silence' : 'Silence plays out', fadep: SET.fadep ? 'Fades on pause' : 'Stops dead on pause', xfalb: SET.xfalb ? 'Albums play straight through' : 'Crossfades inside albums too' }[k]); return true; }
    if (t.closest('[data-a="hpfind"]')) { hpSheet(); return true; }
    const hb = t.closest('[data-hp]'); if (hb) { hpPick(hb); return true; }
    const ep = t.closest('[data-eqp]'); if (ep) { SET.hp = null; SET.eqp = ep.dataset.eqp; SET.eq = EQP[SET.eqp][1].slice(); SET.eqOn = SET.eqp !== 'flat'; saveSet(); fxApply(); render(); return true; }
    const xf = t.closest('[data-xf]'); if (xf) { SET.xf = +xf.dataset.xf; saveSet(); $$('[data-xf]').forEach(c => c.classList.toggle('on', c === xf)); const d = $('.decks'); if (d) { d.classList.toggle('on', !!SET.xf); d.style.setProperty('--xf', SET.xf || 6); } if (SET.xf && !(window.GTFX && GTFX.on)) toast('Crossfade starts with the next song'); return true; }
    const sp = t.closest('[data-sp]'); if (sp) { const v = sp.dataset.sp; Object.assign(SET, v === 'slowed' ? { speed: .85, lockp: true, verb: true } : v === 'fast' ? { speed: 1.25, lockp: true, verb: false } : { speed: 1, lockp: false, verb: false, semi: 0 }); saveSet(); fxApply(); render(); return true; }
    return false;
  }

  /* ================= Make it yours: the player, the seek bar, skins, colour, backups ================= */
  const SKINS = { genretube: 'genretube', mono: 'Monolith', glass: 'Liquid glass', warm: 'Warm paper' };
  function applySkin(k, sweep) {
    const go = () => { const h = document.documentElement; Object.keys(SKINS).forEach(x => h.classList.toggle('skin-' + x, x === k && x !== 'genretube')); };
    if (sweep && document.startViewTransition && !matchMedia('(prefers-reduced-motion:reduce)').matches) { document.documentElement.classList.add('sweep'); const v = document.startViewTransition(go); v.finished.finally(() => document.documentElement.classList.remove('sweep')); }
    else go();
  }
  function pLook(tok, main) {
    const tr = ST.cur || ST.recent[0] || null, im = esc(tr ? hiArt(tr) : 'icons/icon-192.png');
    const prev = k => ({
      ambient: `<div class="pv amb2"><img src="${im}" alt=""><img src="${im}" alt="" class="c"></div>`,
      turntable: `<div class="pv tt2"><div class="rec2"><i style="background-image:url(${im})"></i></div></div>`,
      canvas: `<div class="pv cv2"><img src="${im}" alt=""><b></b></div>`,
      glass: `<div class="pv gl2"><img src="${im}" alt="" class="bg"><img src="${im}" alt="" class="c"><span class="glass"></span></div>` })[k];
    main.innerHTML = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#" data-a="back" aria-label="Back">${ic('chevL')}</a></div>${head('Make it yours')}
      <p class="sub" style="margin-top:6px">The look of Music, your way. All of it stays on ${HERE}.</p>
      <div class="sh"><h2>Now Playing</h2></div>
      <div class="looks">${Object.entries(STY).map(([k, n]) => `<button class="look${(SET.np || 'ambient') === k ? ' on' : ''}" data-np="${k}">${prev(k)}<b>${n}</b></button>`).join('')}</div>
      <div class="sh"><h2>Seek bar</h2></div>
      <div class="fx">${[['wavy', 'Wavy'], ['bars', 'Waveform'], ['beat', 'Heartbeat'], ['slim', 'Slim']].map(([k, n]) => `<button class="skrow${SET.seek === k ? ' on' : ''}" data-seek="${k}"><span>${n}</span><div class="ray big skb demo" data-wave="${k}"><svg class="wvs" aria-hidden="true"></svg><div class="el" style="width:${30 + Math.random() * 40}%"></div></div></button>`).join('')}</div>
      <div class="sh"><h2>Skin</h2></div>
      <div class="fx"><p class="s" style="margin:0">Each one changes the whole app, not just the colours.</p>
        <div class="chips" style="margin:14px 0 0;padding:0">${Object.entries(SKINS).map(([k, n]) => `<button class="chip${(SET.skin || 'genretube') === k ? ' on' : ''}" data-skin="${k}">${n}</button>`).join('')}</div></div>
      <div class="sh"><h2>Colour from the album</h2></div>
      <div class="fx"><p class="s" style="margin:0">Music takes on the colour of what's playing.</p>
        <div class="chips" style="margin:14px 0 0;padding:0">${[['off', 'Off'], ['soft', 'Subtle'], ['strong', 'Strong']].map(([k, n]) => `<button class="chip${SET.tint === k ? ' on' : ''}" data-tintv="${k}">${n}</button>`).join('')}</div></div>
      <div class="sh"><h2>Backup</h2></div>
      <div class="fx"><p class="s" style="margin:0">Everything (library, playlists, stats, taste and settings) in one file. Restore it on any ${window.GT_DESKTOP ? 'phone or computer' : 'phone'}.</p>
        <div class="bkf"><div class="ic2">.gtb</div><div><b>genretube-backup-${new Date().getDate()}-${MON[new Date().getMonth()].slice(0, 3).toLowerCase()}.gtb</b><span>${ST.liked.length} liked · ${ST.pls.length} playlist${ST.pls.length === 1 ? '' : 's'} · ${ST.log.length.toLocaleString('en-US')} plays</span></div></div>
        ${window.GTNative && GTNative.saveText ? swt('autobk', 'Back up every week', SET.lastbk ? 'To Downloads/genretube. Last one ' + new Date(SET.lastbk).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : 'To Downloads/genretube on ' + HERE, SET.autobk) : ''}
        <div class="btns"><button class="pill g press" data-a="restore">Restore</button><button class="pill press" data-a="backup">Back up now</button></div>
        <input type="file" id="rsf" accept=".gtb,.json,application/json" hidden></div>
      ${rstHTML('look')}`;
    lookFrames();
  }
  function lookFrames() {
    const rows = $$('.skb.demo'); if (!rows.length) return;
    (function f(now) { if (!document.body.contains(rows[0])) return; rows.forEach(r => drawWave(r, (parseFloat($('.el', r).style.width) || 40) / 100, now / 380, 1)); requestAnimationFrame(f); })(performance.now());
  }
  function backup(auto) {
    const data = JSON.stringify({ app: 'genretube-music', v: 1, at: Date.now(), st: JSON.parse(localStorage.getItem(K) || '{}'), set: SET, catart: CART });
    const name = `genretube-backup-${dayKey()}.gtb`;
    try {
      if (window.GTNative && GTNative.saveText) {
        const r = GTNative.saveText(name, data);
        if (r) { SET.lastbk = Date.now(); saveSet(); }
        if (!auto) toast(r ? 'Backed up to ' + r.replace(/^.*?(Downloads?)/i, 'Downloads') : 'Couldn\'t save the backup');
        return;
      }
    } catch (e) { /* fall through */ }
    if (auto) return;   // the desktop page has no quiet way to save: only when asked
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = name; a.click(); toast('Backup saved');
  }
  function restore(file) {
    const r = new FileReader();
    r.onload = () => {
      let d; try { d = JSON.parse(r.result); } catch (e) { toast('That file is not a genretube backup'); return; }
      if (!d || d.app !== 'genretube-music' || !d.st) { toast('That file is not a genretube backup'); return; }
      RSTORE = d;
      askSheet('Restore this backup?', `From ${new Date(d.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. It replaces your library, playlists, stats and settings on ${HERE}.`, 'Restore', 'data-a="restoreok"');
    };
    r.readAsText(file);
  }
  let RSTORE = null;
  document.addEventListener('change', e => { if (e.target.id === 'rsf' && e.target.files[0]) restore(e.target.files[0]); });
  function lookClick(t) {
    const np = t.closest('[data-np]'); if (np) { SET.np = np.dataset.np; saveSet(); $$('[data-np]').forEach(c => c.classList.toggle('on', c === np)); toast(STY[SET.np] + ' player'); if (np.closest('#sheet')) { closeSheet(); if (isNP()) renderNP(); } return true; }
    const sk = t.closest('[data-seek]'); if (sk) { SET.seek = sk.dataset.seek; saveSet(); $$('[data-seek]').forEach(c => c.classList.toggle('on', c === sk)); return true; }
    const sn = t.closest('[data-skin]'); if (sn) { if (SET.skin === sn.dataset.skin) return true; SET.skin = sn.dataset.skin; saveSet(); $$('[data-skin]').forEach(c => c.classList.toggle('on', c === sn)); applySkin(SET.skin, true); return true; }
    const tv = t.closest('[data-tintv]'); if (tv) { SET.tint = tv.dataset.tintv; saveSet(); applyArt(); $$('[data-tintv]').forEach(c => c.classList.toggle('on', c === tv)); if (!ST.cur) toast('Play a song to see it'); return true; }
    return false;
  }


  /* ================= Your taste: what the picks are made from, and how to change it ================= */
  function whyNow() {
    const tr = ST.cur; if (!tr) return '';
    const a = (tr.a || [])[0] || {}, f = ST.from || '', pl = ST.plays[tr.id];
    const why = /^Deep cuts/.test(f) ? `It's from Deep cuts: songs under a million plays, from ${esc(a.n || 'an artist')} and others close to the artists you play most.`
      : /^Obscure/.test(f) ? `It's from Obscure: songs with only thousands of plays, from very small artists a few steps out from yours.`
      : ST.fromK === 'hour' ? `You tend to play it around this time of day${pl ? `, ${pl.n} time${pl.n === 1 ? '' : 's'} so far` : ''}.`
      : f === 'On repeat' ? `You played it more than once this week.` : f === 'Forgotten favourites' ? `You played it ${pl ? pl.n + ' times' : 'a lot'}, then not for six weeks.`
      : /radio$/i.test(f) || f === 'Radio' ? `It's on YouTube Music's radio after the song you started, with re-uploads and AI covers taken out.`
      : `You picked it from ${esc(f || 'Music')}.`;
    return `<div class="why2"><img src="${esc(art(tr))}" alt=""><div><b>${esc(tr.t)}</b> by ${esc(an(tr))}<br><span>${why}</span></div></div>`;
  }
  function pTaste(tok, main) {
    const top = (() => { const b = ST.boost; ST.boost = {}; const l = topArtists(12); ST.boost = b; return l; })();
    const rest = Object.entries(ST.rest || {}).filter(([, r]) => r.until > Date.now());
    const lv = v => ['Much less', 'Less', 'As now', 'More', 'Much more'][v + 2];
    main.innerHTML = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#" data-a="back" aria-label="Back">${ic('chevL')}</a></div>${head('Your taste', 'Recommendations')}
      <p class="sub" style="margin-top:6px;line-height:1.45">What Music has learned from your plays, all of it on ${HERE}. Drag a slider to hear more or less of someone.</p>
      ${ST.cur ? `<div class="sh"><h2>Why you got this</h2></div>${whyNow()}` : ''}
      <div class="sh"><h2>Shaping your picks</h2><span class="sp"></span><span class="shs">From ${ST.log.length.toLocaleString('en-US')} plays</span></div>
      ${top.length ? top.map(a => { const v = (ST.boost || {})[a.id] || 0; return `<div class="tas"><img data-aimg="${esc(a.id)}" src="icons/icon-192.png" alt=""><div class="tx"><div class="tt"><b class="one">${esc(a.n)}</b><span id="bv-${esc(a.id)}">${lv(v)}</span></div><input type="range" min="-2" max="2" step="1" value="${v}" data-boost="${esc(a.id)}" aria-label="More or less of ${esc(a.n)}"></div></div>`; }).join('') : '<p class="foot">Play a few songs and this fills in.</p>'}
      <div class="sh"><h2>Resting for a while</h2><span class="sp"></span><span class="shs">Use ··· on a song</span></div>
      ${rest.length ? rest.map(([id, r]) => `<div class="tas"><img data-aimg="${esc(id)}" src="icons/icon-192.png" alt=""><div class="tx"><div class="tt"><b class="one">${esc(r.n)}</b><span>Back in ${Math.ceil((r.until - Date.now()) / 864e5)} days</span></div></div><button class="chip" data-a="unrest" data-id="${esc(id)}">Bring back</button></div>`).join('') : '<p class="foot">No one is resting. Tap ··· on any song and Rest, and that artist stays out of your mixes and radios for 30 days.</p>'}
      ${ST.genres.length ? `<div class="sh"><h2>Genres you follow</h2><a class="chev" href="#genres">${ic('chevR')}</a></div><div class="chips" style="margin-top:0;flex-wrap:wrap">${ST.genres.map(g => `<button data-go="${g.bid ? `cat/${enc(g.bid)}/${enc(g.p || '')}/${enc(g.n)}` : `mood/${enc(g.p || '')}/${enc(g.n)}`}">${esc(g.n)}</button>`).join('')}</div>` : ''}
      <div class="sh"><h2>Take it with you</h2></div>
      <div class="chips" style="margin-top:0;flex-wrap:wrap"><button data-a="backup">Export taste</button><button data-a="restore">Import</button><button data-a="fresh">Start fresh</button></div>
      <input type="file" id="rsf" accept=".gtb,.json,application/json" hidden>`;
    $$('[data-aimg]', main).forEach(im => artistOf(im.dataset.aimg).then(A => { if (A.hero && live(tok)) im.src = A.hero; }).catch(() => { }));
  }
  document.addEventListener('input', e => {
    const r = e.target.closest('[data-boost]'); if (!r) return;
    ST.boost = ST.boost || {}; const v = +r.value; if (v) ST.boost[r.dataset.boost] = v; else delete ST.boost[r.dataset.boost];
    const l = document.getElementById('bv-' + r.dataset.boost); if (l) l.textContent = ['Much less', 'Less', 'As now', 'More', 'Much more'][v + 2];
    Object.keys(DIGC).forEach(k => delete DIGC[k]); save();
  });

  /* ================= for the other Music files (music-*.js): state, helpers and a place to add pages ================= */
  const EXTP = {};
  // weekly backup, when it's on: checked at start and every six hours the app stays open
  const autoBk = () => { if (SET.autobk && Date.now() - (SET.lastbk || 0) > 7 * 864e5) backup(true); };
  setTimeout(autoBk, 20000); setInterval(autoBk, 6 * 36e5);
  window.GTMusic = {
    hold: false,
    ST, SET, save, saveSet, toast, j, enc, esc, ic, art, an, slim, playable, clock, dayKey, MON, wide,
    head, shelf, shelfOf, row, card, keep, skel, errBox, askSheet, closeSheet, menu, loved, like, canPlay, NOTSONG, mono,
    playList, playOne, like, isLiked, render, route, live: t => live(t), cur: () => ST.cur, playing: () => playing(), media,
    seek(t) { const m = media(); if (m.src) { m.currentTime = t; lastT = t; } else ST.t = t; },
    toggle, next, prev, addQueue(list, front) { list = list.filter(playable).map(slim); if (front) ST.queue.unshift(...list); else ST.queue.push(...list); save(); paintQueueIfOpen(); },
    sheet(html) { $('#sheet').innerHTML = '<div class="grab" data-a="sclose"></div>' + html; document.body.classList.add('sh-on'); },
    page(k, title, fn) { EXTP[k] = fn; TITLES[k] = title; },
    // Get started changed what the first mix is made from: this hour's mix is made again
    resetHour() { HM = null; if (ST.mixc) delete ST.mixc.hour; save(); },
    // for the Windows app's window around this page (window.GT_DESK): Now Playing, the words, Music settings, Back
    openNP: p => openNP(p), closeNP: () => closeNP(), isNP: () => isNP(), getLyrics: () => getLyrics(), lyr: () => LY, lineText: l => lineText(l),
    settings: () => openSheet(), back: () => window.GT_BACK(),
    on: {}   // hooks: change (a new song), state (play / pause)
  };
  const hook = (k, ...a) => { try { const f = GTMusic.on[k]; if (f) f(...a); } catch (e) { /* theirs */ } };

  /* ================= router ================= */
  function route() { const h = location.hash.slice(1) || 'listen'; const [k, ...a] = h.split('/'); return { k, a }; }
  const TITLES = { listen: 'Listen Now', search: 'Search', library: 'Library', liked: 'Liked songs', recent: 'Recently played', albums: 'Albums', artists: 'Artists', stats: 'Replay', downloads: 'Downloaded', pls: 'Playlists', genres: 'Genres', sound: 'Sound', look: 'Make it yours', taste: 'Your taste' };
  function render() {
    const r = route(), main = $('#main'), tok = ++RT;
    OBS.splice(0).forEach(o => o.disconnect());
    for (const k in LISTS) if (+k.slice(1) < lk - 400) delete LISTS[k];
    if (/^(listen|studio|search|library)$/.test(r.k)) LASTTAB = r.k;
    if (PREVK === 'library') LIBY = scrollY;
    const back = r.k === 'library' && LIBY > 0; PREVK = r.k;
    chrome();
    main.innerHTML = '';
    const pg = document.createElement('div'); pg.className = 'page'; main.appendChild(pg);
    ({ listen: () => pListen(tok, pg), search: () => pSearch(tok, pg, r.a[0]), library: () => pLibrary(tok, pg), album: () => pAlbum(tok, pg, r.a[0]), artist: () => pArtist(tok, pg, r.a[0]),
      cat: () => pCat(tok, pg, r.a[0], r.a[1], r.a[2]), mood: () => pCat(tok, pg, '', r.a[0], r.a[1]), liked: () => pList(tok, pg, 'liked'), recent: () => pList(tok, pg, 'recent'),
      albums: () => pSaved(tok, pg, 'albums'), downloads: () => pDownloads(tok, pg), pls: () => pPls(tok, pg), pl: () => pPl(tok, pg, r.a[0]), mix: () => pMix(tok, pg, r.a.join('/')), genres: () => pGenres(tok, pg), stats: () => pStats(tok, pg, r.a[0]), artists: () => pSaved(tok, pg, 'artists'), sound: () => pSound(tok, pg), look: () => pLook(tok, pg), taste: () => pTaste(tok, pg) }[r.k] || (EXTP[r.k] ? () => EXTP[r.k](tok, pg, r.a) : () => pListen(tok, pg)))();
    $('#navt').textContent = TITLES[r.k] || '';
    scrollTo(0, back ? LIBY : 0); onScroll(); sync();
  }
  // Music's own back stack: the pages you went through, so Back never walks the app frame's history
  const MST = [];
  let popping = false;
  addEventListener('hashchange', () => {
    const h = location.hash || '#listen';
    if (!popping) { if (MST[MST.length - 1] !== h) MST.push(h); } popping = false;
    if (MST.length > 60) MST.splice(0, MST.length - 60);
    if (VMODE) { VMODE = false; document.body.classList.remove('vmode'); }
    closeNP(); render();
  });
  function goBack() {
    if (MST.length < 2) { if (route().k !== 'listen') { MST.length = 0; MST.push('#listen'); popping = true; location.hash = 'listen'; return true; } return false; }
    MST.pop(); popping = true; location.hash = MST[MST.length - 1].slice(1); return true;
  }
  function onScroll() { meshTint(); onScroll2(); }
  function onScroll2() { const big = $('[data-big]'), bar = $('#navbar'); if (['listen', 'search', 'library'].includes(route().k)) { bar.classList.remove('on'); return; } if (!big) { bar.classList.toggle('on', scrollY > 220); return; } bar.classList.toggle('on', big.getBoundingClientRect().bottom < 40); }
  addEventListener('scroll', onScroll, { passive: true });
  let heroT = null;
  function heroRun() {
    clearInterval(heroT); const tr = $('#hero'); if (!tr) return;
    const cards = $$('.hc', tr), dots = $$('#hdots i');
    if (!cards.length) return;
    const mark = () => { const w = cards[0].offsetWidth + 12, k = Math.round(tr.scrollLeft / w); dots.forEach((d, i) => d.classList.toggle('on', i === k)); cards.forEach((c, i) => c.classList.toggle('cur', i === k)); return k; };
    tr.addEventListener('scroll', () => requestAnimationFrame(mark), { passive: true });
    let touched = 0; tr.addEventListener('touchstart', () => { touched = Date.now(); }, { passive: true });
    heroT = setInterval(() => { if (document.hidden || !document.body.contains(tr) || Date.now() - touched < 8000 || isNP()) return; const k = mark(), n = (k + 1) % cards.length; tr.scrollTo({ left: n * (cards[0].offsetWidth + 12), behavior: 'smooth' }); }, 6000);
  }

  /* ================= settings ================= */
  let signedIn = false;
  // back from Google's page: the sign-in line changes in place (no reload, the music keeps playing)
  if (window.GTSignIn) GTSignIn.on(ok => { signedIn = !!ok; if (document.body.classList.contains('sh-on') && $('#sheet').querySelector('[data-set="ytm"]')) $('#sheet').innerHTML = sheetHTML(); });
  function sheetHTML() {
    const sw = (k, n, s) => `<div class="opt"><div class="tx"><b>${n}</b>${s ? `<span>${s}</span>` : ''}</div><button class="sw2${SET[k] ? ' on' : ''}" data-set="${k}" role="switch" aria-checked="${!!SET[k]}" aria-label="${n}"></button></div>`;
    const QN = { high: 'High · Opus', normal: 'Normal · AAC', low: 'Data saver' };
    return `<div class="grab" data-a="sclose"></div><h3>Music settings</h3><p>All of it stays on ${HERE}.</p>
    <div class="grp"><div class="eyb">Clean music</div><div class="box">
      ${sw('slow', 'Hide slowed, sped-up and nightcore', 'Re-uploads of songs with the speed changed')}
      ${sw('eightd', 'Hide 8D and bass-boosted audio')}
      ${sw('aicov', 'Hide AI voice covers')}
      ${sw('aiart', 'Keep AI-made music out', 'Acts on a public list of AI music, and songs that say they are AI-made. When unsure, it plays.')}
      ${sw('juke', 'Hide jukebox re-upload channels', 'Hour-long mixes from channels that don\'t own the songs')}
      ${sw('covers', 'Allow covers by real people', 'Off: covers by other singers are left out')}
      ${window.GTSafe ? GTSafe.row() : ''}</div></div>
    <div class="grp"><div class="eyb">Count my plays elsewhere</div><div class="box">
      ${sw('ytm', 'Add plays to YouTube Music history', signedIn ? 'Uses your YouTube sign-in. Feeds your YouTube Music Recap.' : 'Needs you signed in to YouTube. Feeds your YouTube Music Recap.')}
      <div class="opt"><div class="tx"><b>ListenBrainz</b><span>${SET.lb ? `Connected${SET.lbUser ? ' as ' + esc(SET.lbUser) : ''}. Every song you finish is counted there.` : 'The open, non-profit scrobble service. Paste your token from listenbrainz.org/settings.'}</span>
        ${SET.lb ? '' : `<div style="display:flex;gap:8px;margin-top:8px"><input class="inp" id="lbtok" placeholder="ListenBrainz token" autocomplete="off" spellcheck="false"></div>`}</div>
        <button class="lk" data-a="${SET.lb ? 'lboff' : 'lbon'}">${SET.lb ? 'Disconnect' : 'Connect'}</button></div></div></div>
    <div class="grp"><div class="eyb">Yours</div><div class="box">
      <div class="opt" data-a="gopage" data-v="import" style="cursor:pointer"><div class="tx"><b>From Spotify</b><span>Bring your playlists</span></div>${ic('chevR')}</div>
      <div class="opt" data-a="gopage" data-v="ytsync" style="cursor:pointer"><div class="tx"><b>YouTube Music</b><span>Keep both in sync</span></div>${ic('chevR')}</div>
      ${window.GTSync ? GTSync.row('music') : ''}
      <div class="opt" data-a="gopage" data-v="look" style="cursor:pointer"><div class="tx"><b>Make it yours</b><span>Player style, seek bar, skins, colour and backups</span></div>${ic('chevR')}</div>
      <div class="opt" data-a="gopage" data-v="taste" style="cursor:pointer"><div class="tx"><b>Your taste</b><span>What your picks are made from, and how to change it</span></div>${ic('chevR')}</div>
      <div class="opt" data-a="gopage" data-v="sound" style="cursor:pointer"><div class="tx"><b>Sound</b><span>Equaliser, levelling, crossfade, sleep timer, speed and pitch</span></div>${ic('chevR')}</div></div></div>
    <div class="grp"><div class="eyb">Sound</div><div class="box">
      <div class="opt" data-a="qwifi" style="cursor:pointer"><div class="tx"><b>Quality on Wi-Fi</b></div><em>${QN[SET.q]}</em></div>
      <div class="opt" data-a="qdata" style="cursor:pointer"><div class="tx"><b>Quality on mobile data</b></div><em>${QN[SET.qm]}</em></div></div></div>
    <div class="grp"><div class="eyb">Look</div><div class="box">
      <div class="opt" data-a="tint" style="cursor:pointer"><div class="tx"><b>Colour from the album</b><span>Music takes on a little of the colour of what's playing</span></div><em>${{ off: 'Off', soft: 'Subtle', strong: 'Strong' }[SET.tint] || 'Subtle'}</em></div></div></div>
    <div class="grp"><div class="eyb">Lyrics</div><div class="box">
      ${sw('trans', 'Translate lyrics to English', 'A line of English under songs in other languages, from Google Translate')}</div></div>`;
  }
  function openSheet() {
    j('/api/signedin').then(d => { signedIn = !!(d && d.signedIn); if (document.body.classList.contains('sh-on')) $('#sheet').innerHTML = sheetHTML(); }).catch(() => { });
    $('#sheet').innerHTML = sheetHTML(); document.body.classList.add('sh-on');
  }
  function closeSheet() { document.body.classList.remove('sh-on'); if (ADDT && ADDT.dirty) { ADDT = null; const y = scrollY; render(); scrollTo(0, y); } else ADDT = null; }
  // Add songs, to a playlist or a mix (#40, #50): search, or the suggestions above it; each one added with +
  let ADDT = null, addT = 0;
  function addSheet(t) {
    ADDT = Object.assign({ dirty: false }, t);
    const p = t.pl && plOf(t.pl);
    $('#sheet').innerHTML = `<div class="grab" data-a="sclose"></div><h3 class="adh">Add songs${p ? ` to ${esc(p.n)}` : ''}</h3><form class="field" id="addf" role="search">${ic('search')}<input id="addq" type="search" placeholder="Search for a song" autocomplete="off" enterkeyhint="search"></form><div id="addr" class="addr" data-nopull><div class="shs">Finding songs</div></div>`;
    document.body.classList.add('sh-on');
    addFill('');
  }
  async function addFill(q) {
    const T = ADDT; if (!T) return;
    const box = $('#addr'); if (!box) return;
    const have = new Set(T.pl ? ((plOf(T.pl) || {}).tracks || []).map(x => x.id) : mixFinal(T.mix, (ST.mixc && ST.mixc[T.mix] && ST.mixc[T.mix].list) || []).map(x => x.id));
    let l = [], why = '';
    try {
      if (q) { l = (await j(`/api/m/search?q=${enc(q)}&f=songs`)).songs || []; }
      else {
        const p = T.pl && plOf(T.pl), last = p ? p.tracks[p.tracks.length - 1] : (mixEd(T.mix).add[0] || ((ST.mixc && ST.mixc[T.mix] && ST.mixc[T.mix].list) || [])[0]);
        if (last) { l = (await j(`/api/m/next/${last.id}?audio=1`)).tracks || []; why = 'Close to ' + last.t; }
        else if (p) { l = (await j(`/api/m/search?q=${enc(p.n)}&f=songs`)).songs || []; why = 'For the name “' + p.n + '”'; }
      }
    } catch (e) { /* none */ }
    if (ADDT !== T || ($('#addq') && $('#addq').value.trim() !== q)) return;
    l = l.filter(x => playable(x) && !have.has(x.id)).slice(0, 30);
    const k = keep(l, 'Add songs');
    box.innerHTML = (why ? `<div class="shs">${esc(why)}</div>` : '') + (l.map((x, i) => row(x, k, i).replace(/<button class="mo" data-a="more"([^>]*)>[\s\S]*?<\/button><\/div>$/, `<button class="mo" data-a="addone"$1 aria-label="Add">${ic('plus')}</button></div>`)).join('') || `<div class="empty">${q ? 'Nothing found. Try another spelling.' : 'Search for a song to add.'}</div>`);
    sync();
  }
  document.addEventListener('input', e => { if (e.target.id !== 'addq') return; clearTimeout(addT); const q = e.target.value.trim(); addT = setTimeout(() => addFill(q), 350); });
  document.addEventListener('submit', e => { if (e.target.id !== 'addf') return; e.preventDefault(); clearTimeout(addT); const i = $('#addq'); addFill(i.value.trim()); i.blur(); });
  function addOne(b) {
    const f = findTrack(b), T = ADDT; if (!f || !T || b.classList.contains('done')) return;
    if (T.pl) { const p = plOf(T.pl); if (!p) return; plAdd(p, [f.tr]); }
    else { const e2 = mixEd(T.mix); e2.rm = e2.rm.filter(x => x !== f.tr.id); if (!e2.add.some(x => x.id === f.tr.id)) e2.add.unshift(slim(f.tr)); save(); }
    T.dirty = true; b.classList.add('done'); b.innerHTML = ic('check'); toast('Added');
  }

  let toastT;
  function toastUndo(s, fn) {
    toast(s); const t = $('#toast'), b = document.createElement('button');
    b.className = 'tu'; b.textContent = 'Undo'; b.onclick = () => { clearTimeout(toastT); t.classList.remove('on', 'act'); fn(); };
    t.append(b); t.classList.add('act'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on', 'act'), 5000);
  }
  function toast(s) { const t = $('#toast'); t.classList.remove('act'); t.textContent = s; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }

  /* the ··· menu: one sheet of actions for a song */
  let MENU = null, MCTX = '';
  // two menus (GitHub #44): the song playing now leaves out what the player already has (Play next, queue, the heart,
  // Go to artist and album, which its names open) and adds Player style (#43); any other song gets the full menu
  // Continue listening (podcasts and audiobooks): an episode you're partway through, or a book you've started, until you
  // take it out; playing it again brings it back (posKeep)
  const cxid = tr => tr.kind === 'chapter' ? tr.sh && tr.sh.id : tr.id;
  function inCont(tr) {
    const id = cxid(tr); if (!id || (ST.cxh || {})[id]) return false;
    if (tr.kind === 'episode') { const p = (ST.pos || {})[tr.id]; return !!(p && !p.done && p.t > 15); }
    return tr.kind === 'chapter' && Object.values(ST.pos || {}).some(p => p.tr && p.tr.kind === 'chapter' && p.tr.sh && p.tr.sh.id === id);
  }
  function menu(tr, ctx, now) {
    MENU = tr; MCTX = ctx || '';
    const s = $('#sheet');
    if (NOTSONG(tr)) {
      const items = LIVE(tr) ? [['love', loved(tr) ? 'Remove from your stations' : 'Save to your stations'], ...(tr.home ? [['web', 'Station website']] : []), ...(route().k === 'radio' ? [] : [['go:radio', 'All radio']])]
        : tr.kind === 'episode' ? [...(now ? [] : [['playnext', 'Play next'], ['addq', 'Add to queue']]), ['love', loved(tr) ? 'Remove from saved episodes' : 'Save episode'], ['played', 'Mark as played'], ...(inCont(tr) ? [['cxrm', 'Remove from Continue listening']] : []), ...(tr.sh && tr.sh.id ? [['go:show/' + tr.sh.id, 'Go to show']] : []), ['share', 'Share']]
          : [...(now ? [] : [['playnext', 'Play next'], ['addq', 'Add to queue']]), ['love', loved(tr) ? 'Remove book from your list' : 'Save book'], ['played', 'Mark as played'], ...(inCont(tr) ? [['cxrm', 'Remove from Continue listening']] : []), ...(tr.sh && tr.sh.id ? [['go:book/' + tr.sh.id, 'Go to book']] : [])];
      s.innerHTML = `<div class="grab" data-a="sclose"></div><div class="mini2" style="display:flex;margin:6px 0 10px"><img src="${esc(art(tr))}" alt=""><div class="tx"><div class="hl one">${esc(tr.t)}</div><div class="sub one">${esc(an(tr))}</div></div></div>
      <div class="box" style="background:var(--s2);border-radius:14px;overflow:hidden">${items.map(([k, n]) => `<button class="opt" data-m="${esc(k)}" style="width:100%;text-align:left"><div class="tx"><b>${esc(n)}</b></div></button>`).join('')}</div>`;
      document.body.classList.add('sh-on'); return;
    }
    const restA = (tr.a || []).find(a => a.id), dlI = CANDL && playable(tr) ? [['dl', isDl(tr.id) ? 'Remove download' : dlOf(tr.id) && dlOf(tr.id).state !== 'failed' ? 'Downloading…' : 'Download']] : [];
    const items = now ? [['plsheet', 'Add to playlist'], ['radio', 'Start radio'], ['nope', 'Not for me'], ...(restA ? [['rest', `Rest ${restA.n} for 30 days`], ['never', `Never play ${restA.n}`]] : []), ...dlI, ['share', 'Share'], ['npstyle', 'Player style']]
      : [['playnext', 'Play next'], ['addq', 'Add to queue'], ['plsheet', 'Add to playlist'], ...(MCTX ? [['plrm', /^mix:/.test(MCTX) ? 'Remove from this mix' : 'Remove from this playlist']] : []), ['like', isLiked(tr.id) ? 'Remove from Liked songs' : 'Add to Liked songs'], ['radio', 'Start radio'], ['nope', 'Not for me'], ...(restA ? [['rest', `Rest ${restA.n} for 30 days`], ['never', `Never play ${restA.n}`]] : []), ...dlI, ...(tr.a || []).filter(a => a.id).slice(0, 2).map(a => ['go:artist/' + a.id, 'Go to ' + a.n]), ...(tr.al && tr.al.id ? [['go:album/' + tr.al.id, 'Go to album']] : []), ['share', 'Share']];
    // phone: the same items in four groups between hairlines (keep, less of this, take it with you, how it looks), each with its icon
    const MG = k => /^(nope|rest|never)$/.test(k) ? 1 : /^(dl|share|go:)/.test(k) ? 2 : k === 'npstyle' ? 3 : k === 'radio' && !now ? 1 : 0;
    const MI = { playnext: 'pnext', addq: 'queue', plsheet: 'plus', plrm: 'minus', like: 'heart', radio: 'radio', rest: 'clock', never: 'pban', dl: 'down', share: 'share', npstyle: 'brush' };
    const mic = k => k === 'nope' ? '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="m6 6 12 12"/></svg>' : ic(MI[k] || (/^go:artist/.test(k) ? 'person' : /^go:album/.test(k) ? 'album' : 'more'));
    const box = wide() ? `<div class="box" style="background:var(--s2);border-radius:14px;overflow:hidden">${items.map(([k, n]) => `<button class="opt" data-m="${esc(k)}" style="width:100%;text-align:left"><div class="tx"><b>${esc(n)}</b></div></button>`).join('')}</div>`
      : [0, 1, 2, 3].map(g => items.filter(([k]) => MG(k) === g)).filter(l => l.length).map(l => `<div class="mgrp">${l.map(([k, n]) => `<button class="opt mit" data-m="${esc(k)}">${mic(k)}<div class="tx"><b>${esc(n)}</b></div></button>`).join('')}</div>`).join('');
    s.innerHTML = `<div class="grab" data-a="sclose"></div><div class="mini2" style="display:flex;margin:6px 0 10px"><img src="${esc(art(tr))}" alt=""><div class="tx"><div class="hl one">${esc(tr.t)}</div><div class="sub one">${esc(an(tr))}</div></div></div>
      ${box}`;
    document.body.classList.add('sh-on');
  }
  // the player's look, straight from its menu (#43)
  const STYD = { ambient: 'The cover, with its colours spread behind it', turntable: 'A record that turns while it plays', canvas: 'The artist, full screen', glass: 'Frosted controls over the cover’s light' };
  function npStyleSheet() {
    const s = $('#sheet');
    const tr = ST.cur, a0 = tr ? art(tr) : 'icons/icon-192.png';
    // phone: the four looks as small previews; the one you're on has a white ring, its line under them
    s.innerHTML = `<div class="grab" data-a="sclose"></div><h3 style="font-size:20px;font-weight:700;letter-spacing:-.02em;margin:6px 2px 12px">Player style</h3>${wide() ? `<div class="box" style="background:var(--s2);border-radius:14px;overflow:hidden">${Object.entries(STY).map(([k, n]) => `<button class="opt" data-np="${k}" style="width:100%;text-align:left"><div class="tx"><b>${n}</b><span>${STYD[k]}</span></div>${sty() === k ? ic('check') : ''}</button>`).join('')}</div>`
      : `<div class="sty8">${Object.entries(STY).map(([k, n]) => `<button class="${sty() === k ? 'on' : ''}" data-np="${k}" aria-label="${n}: ${STYD[k]}"${sty() === k ? ' aria-current="true"' : ''}><span class="pv ${k}">${k === 'turntable' ? '' : '<i></i>'}<img src="${esc(k === 'canvas' && tr ? canvasImg(tr) : a0)}" alt="">${k === 'glass' ? '<b></b>' : ''}</span>${n}</button>`).join('')}</div><p class="stydesc">${STYD[sty()] || ''}</p>`}`;
    document.body.classList.add('sh-on');
  }

  /* ================= input ================= */
  function findTrack(el) { const L = LISTS[el.dataset.k]; return L ? { L, i: +el.dataset.i, tr: L.list[+el.dataset.i] } : null; }
  let sleepAt = 0, sleepEnd = '', sleepFading = false, sleepLen = 0;
  function sleepOff(keep) {
    if (sleepFading && window.GTFX) { if (playing() && !keep) { media().pause(); setTimeout(() => GTFX.snap(1), 300); } else GTFX.snap(1); }
    else if (!keep && playing()) media().pause();
    if (!window.GTFX || !GTFX.on) au.volume = 1;
    sleepAt = 0; sleepEnd = ''; sleepFading = false; paintSleep();
  }
  function sleepTick() {
    if (!sleepAt) return;
    const left = (sleepAt - Date.now()) / 1000;
    if (left <= 0) { sleepOff(); toast('Sleep timer: stopped'); return; }
    if (left <= 60 && playing()) {
      if (window.GTFX && GTFX.on) { if (!sleepFading) { sleepFading = true; GTFX.fadeTo(0, left); } }
      else au.volume = Math.max(0, Math.min(1, left / 60));
    }
    paintSleep();
  }
  // the floating timer: drag it anywhere up or down, tap it to change or stop it
  let sleepY = null;
  function paintSleep() {
    let f = $('#sleepf');
    if (!sleepAt && !sleepEnd) { if (f) f.remove(); const s = $('#np .bot [data-a="sleep"]'); if (s) s.classList.remove('on'); return; }
    if (!f) {
      f = document.createElement('button'); f.id = 'sleepf'; f.className = 'sleepf glass'; f.dataset.a = 'sleep'; document.body.appendChild(f);
      if (sleepY != null) f.style.top = sleepY + 'px';
      let y0 = 0, t0 = 0, moved = false;
      f.addEventListener('pointerdown', e => { y0 = e.clientY; t0 = f.getBoundingClientRect().top; moved = false; f.setPointerCapture(e.pointerId); });
      f.addEventListener('pointermove', e => { if (!f.hasPointerCapture(e.pointerId)) return; const dy = e.clientY - y0; if (Math.abs(dy) > 6) moved = true; if (moved) { sleepY = Math.max(40, Math.min(innerHeight - 140, t0 + dy)); f.style.top = sleepY + 'px'; } });
      f.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
    }
    const left = sleepAt ? Math.max(0, (sleepAt - Date.now()) / 1000) : 0, fr = sleepAt && sleepLen ? left / sleepLen : 1;
    f.innerHTML = `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="3"/><circle cx="18" cy="18" r="15" fill="none" stroke="#bf5af2" stroke-width="3" stroke-linecap="round" stroke-dasharray="94.2" stroke-dashoffset="${(94.2 * (1 - fr)).toFixed(1)}" transform="rotate(-90 18 18)"/></svg><b>${sleepAt ? clock(left) : sleepEnd === 'song' ? 'End of song' : 'End of album'}</b>`;
  }
  function sleepSheet() {
    const s = $('#sheet'), left = sleepAt ? Math.max(0, (sleepAt - Date.now()) / 1000) : 0;
    s.innerHTML = `<div class="grab" data-a="sclose"></div><h3>Sleep timer</h3><p>The music fades out over the last minute.</p>
      <div class="ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="none" stroke="#1d1d20" stroke-width="10"/><circle cx="60" cy="60" r="52" fill="none" stroke="url(#slg)" stroke-width="10" stroke-linecap="round" stroke-dasharray="327" stroke-dashoffset="${sleepAt && sleepLen ? (327 * (1 - left / sleepLen)).toFixed(0) : sleepEnd ? 0 : 327}" transform="rotate(-90 60 60)"/><defs><linearGradient id="slg"><stop offset="0" stop-color="#5e5ce6"/><stop offset="1" stop-color="#bf5af2"/></linearGradient></defs></svg><div class="c"><b>${sleepAt ? clock(left) : sleepEnd ? '·' : 'Off'}</b><span>${sleepAt ? 'then fade out' : sleepEnd === 'song' ? 'at the end of this song' : sleepEnd === 'album' ? 'at the end of the album' : 'Pick a time'}</span></div></div>
      <div class="opts">${[['15', '15 min'], ['30', '30 min'], ['45', '45 min'], ['60', '1 hour'], ['song', 'End of song'], ['album', 'End of album']].map(([k, n]) => `<button class="chip" data-a="sleepset" data-v="${k}">${n}</button>`).join('')}</div>
      ${sleepAt || sleepEnd ? '<button class="pill g" data-a="sleepset" data-v="off" style="width:100%;margin-top:18px">Turn off</button>' : ''}`;
    document.body.classList.add('sh-on');
  }
  document.addEventListener('click', e => {
    const t = e.target;
    const sw = t.closest('[data-set]');
    if (sw) {
      const k = sw.dataset.set;
      if (k === 'ytm' && !SET.ytm && !signedIn) { toast('Sign in to YouTube first, then turn this on'); j('/api/signin').catch(() => { }); return; }
      SET[k] = !SET[k]; saveSet(); sw.classList.toggle('on', SET[k]); sw.setAttribute('aria-checked', SET[k]);
      if (k === 'trans' && isNP()) renderNP();
      return;
    }
    const m = t.closest('[data-m]');
    if (m && MENU) {
      const k = m.dataset.m, tr = slim(MENU);
      if (k.startsWith('go:')) { closeThen(k.slice(3)); return; }
      closeSheet();
      if (k === 'plsheet') { plSheet([tr]); return; }
      if (k === 'love' && NOTSONG(tr)) { like(tr); if (ST.cur && ST.cur.id === tr.id && isNP()) renderNP(); hook('saved', tr); return; }
      if (k === 'web' && tr.home) { location.href = tr.home; return; }
      if (k === 'played') { ST.pos = ST.pos || {}; ST.pos[tr.id] = { t: 0, d: tr.d || 0, at: Date.now(), done: true, tr }; save(); toast('Marked as played'); hook('saved', tr); return; }
      if (k === 'cxrm') { const id = cxid(tr); if (!id) return; ST.cxh = ST.cxh || {}; ST.cxh[id] = Date.now(); save(); render(); toastUndo('Removed from Continue listening', () => { delete ST.cxh[id]; save(); render(); }); return; }
      if (k === 'npstyle') { setTimeout(npStyleSheet, 220); return; }
      if (k === 'radio') { playOne(tr, 'Radio'); toast('Playing ' + tr.t + ' radio'); return; }
      if (k === 'nope') {
        const id = tr.id; ST.no = (ST.no || []).filter(x => x !== id).concat(id).slice(-500);
        ST.queue = ST.queue.filter(x => x.id !== id); ST.radio = ST.radio.filter(x => x.id !== id); save(); paintQueueIfOpen();
        if (ST.cur && ST.cur.id === id) next();
        toastUndo('It won\'t come up in your mixes or radio again', () => { ST.no = (ST.no || []).filter(x => x !== id); save(); }); return;
      }
      if (k === 'rest') { const a0 = tr.a.find(x => x.id); ST.rest = ST.rest || {}; ST.rest[a0.id] = { n: a0.n, until: Date.now() + 30 * 864e5 }; ST.radio = ST.radio.filter(notRested); save(); paintQueueIfOpen(); toast(`Resting ${a0.n} for 30 days. Bring them back in Your taste.`); return; }
      if (k === 'never') { const a0 = tr.a.find(x => x.id); ST.never = ST.never || {}; ST.never[a0.id] = { n: a0.n, at: Date.now() }; ST.radio = ST.radio.filter(notRested); ST.queue = ST.queue.filter(notRested); save(); paintQueueIfOpen(); toastUndo(`${a0.n} won't play again`, () => { delete ST.never[a0.id]; save(); }); return; }
      if (k === 'plrm' && /^mix:/.test(MCTX)) { const key = MCTX.slice(4), e2 = mixEd(key); e2.rm.push(tr.id); save(); render(); toastUndo('Taken out of this mix', () => { e2.rm = e2.rm.filter(x => x !== tr.id); save(); render(); }); return; }
      if (k === 'plrm') { const p = plOf(MCTX); if (p) askSheet(`Remove ${tr.t}?`, `It comes out of ${p.n}.`, 'Remove', `data-a="plrmok" data-id="${esc(p.id)}" data-v="${esc(tr.id)}"`); return; }
      if (k === 'playnext') { ST.queue.unshift(tr); toast('Plays next'); }
      else if (k === 'addq') { ST.queue.push(tr); toast('Added to the queue'); }
      else if (k === 'like') like(tr);
      else if (k === 'dl') { const d = dlOf(tr.id); if (d && d.state === 'done') dlRemove(tr.id); else if (!d || d.state === 'failed') download([tr]); }
      else if (k === 'share') { const u = 'https://music.youtube.com/watch?v=' + tr.id; try { if (window.GTNative && GTNative.share) GTNative.share(tr.t + ' · ' + an(tr) + '\n' + u); else if (navigator.share) navigator.share({ title: tr.t, url: u }); else { navigator.clipboard.writeText(u); toast('Link copied'); } } catch (er) { /* none */ } }
      save(); paintQueueIfOpen(); return;
    }
    if (soundClick(t) || lookClick(t)) return;
    if (t.closest('[data-settings]')) { openSheet(); return; }
    if (t.closest('#scrim') || t.closest('[data-a="sclose"]')) { closeSheet(); return; }
    if (t.closest('[data-video]') && t.closest('[data-mode]')) { videoMode(); return; }
    const sv = t.closest('[data-sv]'); if (sv) { if (sv.dataset.sv === '1') { if (!vidOn) enterVideo(); } else leaveVideo(); return; }
    const lm = t.closest('[data-lm]'); if (lm) { ST.lmode = lm.dataset.lm; save(); renderNP(); return; }
    const rm = t.closest('[data-rm]'); if (rm) { ST.rmode = rm.dataset.rm; ST.radio = []; save(); paintQueueIfOpen(); fillRadio(true); return; }
    const pf = t.closest('[data-pf]'); if (pf) { const p = plOf(pf.dataset.id); if (!p) return; if (pf.dataset.pf === 'style') { styleSheet(p); return; } p.f = pf.dataset.pf; save(); plSuggest(p, RT); return; }
    const arc = t.closest('[data-arc]');
    if (arc) {
      const v = arc.dataset.arc; $$('[data-arc]').forEach(c => c.classList.toggle('on', c === arc));
      if (v.startsWith('sh:')) { const h = $$('#main .sh h2').find(x => x.textContent === v.slice(3)); if (h) h.closest('.sh').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      const box = $('#artop'); if (!box || !ART) return;
      if (v === 'songs') { const l = ART.all || []; if (l.length) { const kk = keep(l, ART.n, { seq: true }); box.innerHTML = shelf(`Songs · ${l.length}`, '', l.map((x, i) => row(x, kk, i)).join(''), 'grid4'); sync(); } else render(); return; }
      box.innerHTML = skel(1);
      const tk = RT;
      (async () => { const pool = (ART.all || []).filter(x => { const p = plays(x); return p != null && p < 1e6; }); const l = pool.length >= 5 ? pool : await cutsOf(await artistOf(ART.id), DIG.deep, 30); if (!live(tk)) return; const kk = keep(l, ART.n + ' deep cuts', { seq: true }); box.innerHTML = l.length ? shelf('Deep cuts', 'Their songs under a million plays', l.map((x, i) => row(x, kk, i)).join(''), 'grid4') : '<p class="foot" style="margin-top:20px">Every song by this artist has over a million plays.</p>'; sync(); })().catch(() => { box.innerHTML = errBox('That did not load.', 'reload'); });
      return;
    }
    const sc = t.closest('[data-scope]'); if (sc) { SCOPE = sc.dataset.scope; results(RT); return; }
    const scr = t.closest('[data-scroll]'); if (scr) { let box = scr.closest('.sh').nextElementSibling; if (box && box.matches('.shs')) box = box.nextElementSibling; if (box) box.scrollBy({ left: +scr.dataset.scroll * box.clientWidth * .8, behavior: 'smooth' }); return; }
    const a = t.closest('[data-a]');
    if (a) {
      const k = a.dataset.a;
      e.preventDefault();
      if (k === 'more') { e.stopPropagation(); const f = a.dataset.k ? findTrack(a) : null; menu(f ? f.tr : ST.cur, f && (f.L.pl || (f.L.mix ? 'mix:' + f.L.mix : '')), !f && !!a.closest('.np, .lock')); return; }
      if (k === 'plnew') { nameSheet('New playlist', '', 'Create', 'new'); return; }
      if (k === 'lchip' || k === 'lsort' || k === 'lmore') {
        if (k === 'lchip') { LCH = LCH === a.dataset.v ? '' : a.dataset.v; LMORE = 60; $$('.lch button').forEach(b => b.classList.toggle('on', b.dataset.v === LCH)); }
        if (k === 'lsort') { const s = LSORTS(); LSORT = s[(s.indexOf(LSORT) + 1) % s.length]; }
        if (k === 'lmore') LMORE += 60;
        libPaint(); return;
      }
      if (k === 'lfind') { const w = $('.lqw'); if (!w) return; if (w.hidden) { w.hidden = false; $('.lq', w).focus(); } else { $('.lq', w).focus(); } return; }
      if (k === 'lqx') { const w = $('.lqw'); LQ = ''; LMORE = 60; if (w) { $('.lq', w).value = ''; w.hidden = true; } libPaint(); return; }
      if (k === 'pladd') { const p = plOf(a.dataset.id); if (p) { const n = plAdd(p, PICK); closeSheet(); toast(n ? `Added to ${p.n}` : `Already there`); if (route().k === 'pl') render(); } return; }
      if (k === 'pladd1') { e.stopPropagation(); const f = findTrack(a), p = plOf(f && f.L.pl); if (p && f.tr) { plAdd(p, [f.tr]); toast(`Added to ${p.n}`); render(); } return; }
      if (k === 'plmore') { plMenu(plOf(a.dataset.id)); return; }
      if (k === 'plren') { const p = plOf(a.dataset.id); if (p) nameSheet('Rename playlist', p.n, 'Save', 'ren:' + p.id); return; }
      if (k === 'pldel') { const p = plOf(a.dataset.id); if (p) askSheet(`Delete ${p.n}?`, 'The songs stay where they were. Only this list goes.', 'Delete', `data-a="pldelok" data-id="${esc(p.id)}"`); return; }
      if (k === 'plrmok') { const p = plOf(a.dataset.id); if (p) { p.tracks = p.tracks.filter(x => x.id !== a.dataset.v); save(); closeSheet(); toast('Removed'); render(); } return; }
      if (k === 'snd') { const on = document.querySelectorAll('#sndc .on').length; if (a.classList.contains('on') || on < 3) a.classList.toggle('on'); else toast('Up to three'); return; }
      if (k === 'dig') { playDig(a.dataset.l); return; }
      if (k === 'addsongs') { addSheet(a.dataset.mix ? { mix: a.dataset.mix } : { pl: a.dataset.id }); return; }
      if (k === 'addone') { addOne(a); return; }
      if (k === 'lmix') { playLocal(a.dataset.l); return; }
      if (k === 'story') { story(a.dataset.m); return; }
      if (k === 'storyx') { storyClose(); return; }
      if (k === 'storyshare') { storyShare(); return; }
      if (k === 'lcard') { lyricCard(); return; }
      if (k === 'cardshare') { cardShare(); return; }
      if (k === 'cardvideo') { cardVideo(a); return; }
      if (k === 'dialplay') { const el = $('#dlist'), L = el && LISTS[el.dataset.k]; if (L) playList(L.list, 0, L.name); else toast('Still digging'); return; }
      if (k === 'lmixplay') { playLocal(a.dataset.l); return; }
      if (k === 'pldelok') { ST.pls = ST.pls.filter(x => x.id !== a.dataset.id); save(); closeSheet(); toast('Playlist deleted'); location.hash = 'pls'; return; }
      if (k === 'aradio') { artistRadio(a.dataset.id); return; }
      if (k === 'gfollow') { const i = ST.genres.findIndex(x => x.n === CATCUR.n); if (i >= 0) ST.genres.splice(i, 1); else ST.genres.unshift(Object.assign({}, CATCUR)); save(); a.textContent = i >= 0 ? 'Follow' : 'Following'; a.classList.toggle('on', i < 0); toast(i >= 0 ? `Unfollowed ${CATCUR.n}` : `Following ${CATCUR.n}. It shows up in Listen Now.`); return; }
      if (k === 'tint') { const ord = ['off', 'soft', 'strong']; SET.tint = ord[(ord.indexOf(SET.tint) + 1) % 3]; saveSet(); applyArt(); $('#sheet').innerHTML = sheetHTML(); return; }
      if (k.startsWith('dk-') && window.GT_DESK) { e.stopPropagation(); GT_DESK.act(k.slice(3), a); return; }   // the Windows app's own buttons
      if (k === 'toggle') { e.stopPropagation(); toggle(); return; }
      if (k === 'jb' || k === 'jf') { const m = media(); if (m.src) { m.currentTime = Math.max(0, m.currentTime + (k === 'jb' ? -15 : 30)); lastT = m.currentTime; tick(true); } return; }
      if (k === 'tspd') { const S = [1, 1.25, 1.5, 1.75, 2, .8], i = S.indexOf(SET.tspeed || 1); SET.tspeed = S[(i + 1) % S.length]; saveSet(); fxTrack(); a.textContent = SET.tspeed + '×'; return; }
      if (k === 'next') { e.stopPropagation(); next(); return; }
      if (k === 'prev') { e.stopPropagation(); prev(); return; }
      if (k === 'open') { openNP(); return; }
      if (k === 'close') { closeNP(); return; }
      if (k === 'close-go') { closeThen(a.getAttribute('href').slice(1)); return; }
      if (k === 'back') { goBack(); return; }
      if (k === 'love') { like(ST.cur); const lv = loved(ST.cur); $$('#np [data-a="love"]').forEach(b => { b.classList.toggle('lv', lv); const sv = $('svg', b); sv.classList.toggle('f', lv); sv.style.transform = 'scale(1.35)'; setTimeout(() => { sv.style.transform = ''; }, 180); if (lv) burst(b); }); widgetPush(); return; }
      if (k === 'lyr' || k === 'que') { if (!isNP()) { openNP(k); return; } PANEL = PANEL === k && !wide() ? null : k; renderNP(); return; }
      if (k === 'shuf') { ST.shuf = !ST.shuf; if (ST.shuf) { for (let i = ST.queue.length - 1; i > 0; i--) { const r = Math.floor(Math.random() * (i + 1));[ST.queue[i], ST.queue[r]] = [ST.queue[r], ST.queue[i]]; } } save(); paintQueueIfOpen(); sync(); return; }
      if (k === 'rep') { toast(repCycle()); return; }
      if (k === 'auto') { ST.auto = !ST.auto; save(); if (ST.auto && !ST.radio.length) fillRadio(true); paintQueueIfOpen(); return; }
      if (k === 'hid') { $('#qhid').classList.toggle('open'); return; }
      if (k === 'hid2') { $('#shid').classList.toggle('open'); return; }
      if (k === 'anyway') { const x = GONE[+a.dataset.i]; if (x) { ST.queue.unshift(slim(Object.assign({}, x, { kind: 'ugc' }))); next(); toast('Playing it this once. The radio stays clean.'); } return; }
      if (k === 'anyway2') { const x = SGONE[+a.dataset.i]; if (x) playOne(x, 'Search'); return; }
      if (k === 'qx') { e.stopPropagation(); const l = a.dataset.q === 'queue' ? ST.queue : ST.radio; l.splice(+a.dataset.i, 1); save(); paintQueueIfOpen(); return; }
      if (k === 'sleep') { sleepSheet(); return; }
      if (k === 'sleepset') {
        const v = a.dataset.v; closeSheet();
        if (sleepFading && window.GTFX) GTFX.snap(1); sleepFading = false; au.volume = 1;
        if (v === 'off') { sleepAt = 0; sleepEnd = ''; toast('Sleep timer off'); }
        else if (v === 'song' || v === 'album') { sleepAt = 0; sleepEnd = v; toast(v === 'song' ? 'Stopping at the end of this song' : 'Stopping at the end of the album'); }
        else { sleepEnd = ''; sleepLen = +v * 60; sleepAt = Date.now() + sleepLen * 1000; toast(`Stopping in ${v === '60' ? 'an hour' : v + ' minutes'}`); }
        paintSleep(); const b = $('#np .bot [data-a="sleep"]'); if (b) b.classList.toggle('on', !!(sleepAt || sleepEnd));
        return;
      }
      if (k === 'close-sound') { closeThen('sound'); return; }
      if (k === 'backup') { backup(); return; }
      if (k === 'gopage') { closeThen(a.dataset.v); return; }
      if (k === 'unrest') { delete ST.rest[a.dataset.id]; save(); toast('Back in your mixes'); render(); return; }
      if (k === 'fresh') { askSheet('Start fresh?', 'Your plays, stats and what Music has learned are cleared from ' + HERE + '. Liked songs, playlists and saved albums stay.', 'Start fresh', 'data-a="freshok"'); return; }
      if (k === 'freshok') { Object.assign(ST, { plays: {}, log: [], days: {}, mins: 0, recent: [], boost: {}, rest: {} }); save(); closeSheet(); toast('A fresh start'); render(); return; }
      if (k === 'restore') { $('#rsf').click(); return; }
      if (k === 'restoreok') { const d = RSTORE; if (!d) return; try { localStorage.setItem(K, JSON.stringify(d.st)); localStorage.setItem(KS, JSON.stringify(d.set || {})); if (d.catart) localStorage.setItem('gt.music.catart', JSON.stringify(d.catart)); } catch (er) { toast('Not enough space to restore'); return; } removeEventListener('pagehide', keepState); location.reload(); return; }
      if (k === 'follow') { const i = ST.artists.findIndex(x => x.id === ART.id); if (i >= 0) ST.artists.splice(i, 1); else ST.artists.unshift(ART); a.innerHTML = i >= 0 ? ic('plus') + 'Follow' : ic('check') + 'Following'; a.classList.toggle('on', i < 0); save(); return; }
      if (k === 'save') { const i = ST.albums.findIndex(x => x.bid === ALB.bid); if (i >= 0) ST.albums.splice(i, 1); else ST.albums.unshift(ALB); a.innerHTML = ic(i >= 0 ? 'plus' : 'check'); toast(i >= 0 ? 'Removed from your library' : 'Added to your library'); save(); chrome(); return; }
      if (k === 'clearq') { location.hash = 'search'; return; }
      if (k === 'dlall') { const L = LISTS[a.dataset.k]; if (L) download(L.list); return; }
      if (k === 'dlretry') { const d = dlOf(a.dataset.id); if (d && d.music) download([d.music]); return; }
      if (k === 'dlx') { dlRemove(a.dataset.id); return; }
      if (k === 'mixsave') { mixSave(a); return; }
      if (k === 'playall' || k === 'shufall') { const L = LISTS[a.dataset.k]; if (L) playList(L.list, 0, L.name, k === 'shufall'); return; }
      if (k === 'qwifi' || k === 'qdata') { const ord = ['high', 'normal', 'low'], f = k === 'qwifi' ? 'q' : 'qm'; SET[f] = ord[(ord.indexOf(SET[f]) + 1) % 3]; saveSet(); $('#sheet').innerHTML = sheetHTML(); return; }
      if (k === 'lbon') { const v = ($('#lbtok') || {}).value; if (!v || !v.trim()) { toast('Paste your ListenBrainz token first'); return; } j('/api/m/lb?b=' + enc(JSON.stringify({ check: 1, token: v.trim() }))).then(d => { if (d.ok) { SET.lb = v.trim(); SET.lbUser = d.user; saveSet(); toast('ListenBrainz connected'); } else toast('That token did not work'); $('#sheet').innerHTML = sheetHTML(); }).catch(() => toast('ListenBrainz could not be reached')); return; }
      if (k === 'lboff') { SET.lb = ''; SET.lbUser = ''; saveSet(); $('#sheet').innerHTML = sheetHTML(); return; }
      if (k === 'reload') { render(); return; }
      if (k === 'research') { results(RT); return; }
    }
    const go = t.closest('[data-go]'); if (go) { location.hash = go.dataset.go; return; }
    const pl = t.closest('[data-play]');
    if (pl) {
      const f = findTrack(pl); if (!f || !f.tr) return;
      ST.g = /^(cat|mood)$/.test(route().k) ? CATCUR.n : '';
      if (ST.cur && f.tr.id === ST.cur.id) { if (!playing()) toggle(); openNP(); return; }
      const lst = f.L.list;
      // a song from an album, a playlist or your own lists plays on through it; anything else starts its radio
      if (pl.classList.contains('trk') || f.L.seq || /^(Liked songs|Recently played|Your most played)$/.test(f.L.name) || (ALB && f.L.name === ALB.t) || (ART && f.L.name === ART.n)) playList(lst, f.i, f.L.name);
      else playOne(f.tr, f.L.name || 'Music');
      if (pl.dataset.video && /^(video|ugc)$/.test(f.tr.kind)) { openNP(); setTimeout(enterVideo, 50); }
      return;
    }
    const ln = t.closest('.ln'); if (ln && ln.dataset.at !== '' && LY && LY.synced) { if (media().src) media().currentTime = +ln.dataset.at; else ST.t = +ln.dataset.at; if (!playing()) toggle(); lyHold = 0; lastLine = -2; tick(); return; }
    if (t.closest('#live')) { openNP('lyr'); return; }
    if (t.closest('.mini .narrow') && !t.closest('button')) { openNP(); return; }
  });
  function like(tr) {
    if (!tr) return;
    if (NOTSONG(tr)) {
      const key = LIVE(tr) ? 'stations' : tr.kind === 'episode' ? 'eps' : 'books', L = ST[key] || (ST[key] = []);
      const id = tr.kind === 'chapter' ? tr.sh && tr.sh.id : tr.id, i = L.findIndex(x => String(x.lv || x.id) === String(id));
      const nm = { stations: ['Saved to your stations', 'Removed from your stations'], eps: ['Episode saved', 'Removed from saved episodes'], books: ['Book saved', 'Book removed from your list'] }[key];
      if (i >= 0) { L.splice(i, 1); toast(nm[1]); }
      else if (tr.kind === 'chapter') { if (!tr.sh) return; L.unshift({ lv: tr.sh.id, t: tr.sh.n, by: an(tr), th: tr.th || '' }); toast(nm[0]); }
      else { L.unshift(slim(tr)); toast(nm[0]); }
      save(); return;
    }
    const i = ST.liked.findIndex(x => x.id === tr.id);
    if (i >= 0) { ST.liked.splice(i, 1); toast('Removed from Liked songs'); } else { ST.liked.unshift(slim(tr)); toast('Added to Liked songs'); }
    save();
  }

  /* ---------- swipe a song row, as in Spotify: to the right it plays next; to the left, in your own playlists, a mix or
     Liked songs, it comes out, with Undo. Up and down stays the page's own scroll (the rows are touch-action: pan-y), and
     rows in a sideways shelf keep their sideways scroll ---------- */
  const buzz = () => { try { navigator.vibrate(12); } catch (e) { /* no motor */ } };
  let SW = null, swEat = 0;
  function swOf(el) {
    if (el.dataset.q) { const i = +el.dataset.i, tr = (el.dataset.q === 'queue' ? ST.queue : ST.radio)[i]; return tr ? { tr, q: el.dataset.q, i } : null; }
    const f = findTrack(el); if (!f || !f.tr || LIVE(f.tr)) return null;
    f.rm = f.L.pl ? !!plOf(f.L.pl) : !!(f.L.liked || f.L.mix);
    return f;
  }
  function swClean(el) { el._sw = (el._sw || 0) + 1; el.classList.remove('swp', 'swr', 'swg', 'swl', 'swx'); ['--sx', '--sw', '--sp'].forEach(v => el.style.removeProperty(v)); const b = $('.swb', el); if (b) b.remove(); }
  function swBack(el) { el.classList.remove('swg'); el.classList.add('swr'); el.style.setProperty('--sx', '0px'); el.style.setProperty('--sw', '0px'); const n = el._sw = (el._sw || 0) + 1; setTimeout(() => { if (el._sw === n) swClean(el); }, 480); }
  const reidx = (k, from, d) => $$(`[data-k="${k}"][data-i]`).forEach(x => { if (+x.dataset.i >= from) x.dataset.i = +x.dataset.i + d; });
  document.addEventListener('pointerdown', e => {
    SW = null;
    if (e.button > 0 || !e.isPrimary) return;
    const el = e.target.closest('#main .row[data-play][data-k], #qpanel .row[data-q]');
    if (!el || el.closest('.grid4, .rail, #sheet') || el.classList.contains('swx')) return;
    if (el.classList.contains('swp')) swClean(el);
    SW = { el, id: e.pointerId, x: e.clientX, y: e.clientY, on: false, past: false, side: null };
  }, true);
  document.addEventListener('pointermove', e => {
    const s = SW; if (!s || e.pointerId !== s.id) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y, a = Math.abs(dx);
    if (!s.on) {
      if (a < 8 && Math.abs(dy) < 8) return;
      if (a < Math.abs(dy) * 1.5 || !(s.w = swOf(s.el))) { SW = null; return; }   // up or down: the page scrolls
      s.on = true; s.T = s.el.offsetWidth * .3;   // past 30% of the row, letting go does it
      s.el.classList.add('swp'); s.el.insertAdjacentHTML('afterbegin', '<i class="swb"><b></b></i>'); s.b = $('.swb b', s.el);
      try { s.el.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
    }
    const side = dx > 0 ? 'nx' : s.w.rm ? 'rm' : '';
    if (side !== s.side) { s.side = side; s.past = false; s.el.classList.remove('swg'); s.el.classList.toggle('swl', side === 'rm'); s.b.innerHTML = side ? ic(side === 'rm' ? 'minus' : 'pnext') : ''; }
    const v = Math.min(side ? (a <= s.T ? a : s.T + (a - s.T) * .35) : Math.min(18, a * .15), s.el.offsetWidth * .6) * Math.sign(dx);
    const past = !!side && a >= s.T;
    if (past !== s.past) { s.past = past; s.el.classList.toggle('swg', past); if (past) buzz(); }
    s.el.style.setProperty('--sx', v + 'px'); s.el.style.setProperty('--sw', Math.abs(v) + 'px'); s.el.style.setProperty('--sp', side ? Math.min(1, a / s.T).toFixed(3) : '0');
  });
  function swUp(e, cancel) {
    const s = SW; if (!s || e.pointerId !== s.id) return; SW = null;
    if (!s.on) return;
    swEat = Date.now();   // the click after a swipe is not a tap
    const go = !cancel && s.past ? s.side : '';
    if (go === 'rm') { swGone(s.el, s.w); return; }
    swBack(s.el);
    if (go === 'nx') swNext(s.w);
  }
  document.addEventListener('pointerup', e => swUp(e), true);
  document.addEventListener('pointercancel', e => swUp(e, true), true);
  document.addEventListener('click', e => { if (Date.now() - swEat < 450) { e.preventDefault(); e.stopPropagation(); } }, true);
  function swNext(w) {
    if (w.q) { const l = w.q === 'queue' ? ST.queue : ST.radio, x = l[w.i]; if (!x) return; l.splice(w.i, 1); ST.queue.unshift(x); }
    else ST.queue.unshift(slim(w.tr));
    save(); toast('Plays next'); widgetPush(); setTimeout(paintQueueIfOpen, 480);
  }
  function swGone(el, w) {
    const { tr, L, i } = w, k = el.dataset.k, p = L.pl && plOf(L.pl);
    let undo, msg;
    if (p) { const at = p.tracks.findIndex(x => x.id === tr.id); if (at < 0) return swBack(el); p.tracks.splice(at, 1); p.up = Date.now(); undo = () => p.tracks.splice(at, 0, tr); msg = 'Removed from ' + p.n; }
    else if (L.liked) { const at = ST.liked.findIndex(x => x.id === tr.id); if (at < 0) return swBack(el); ST.liked.splice(at, 1); undo = () => ST.liked.splice(at, 0, tr); msg = 'Removed from Liked songs'; }
    else { const e2 = mixEd(L.mix); e2.rm.push(tr.id); undo = () => { e2.rm = e2.rm.filter(x => x !== tr.id); }; msg = 'Taken out of this mix'; }
    // the page's own list (the playlist itself, or the mix's copy) stays in step, so the rows after it still play right
    if ((L.list[i] || {}).id === tr.id) L.list.splice(i, 1);
    save(); buzz(); if (L.liked) widgetPush();
    const foot = () => { const f = p && route().k === 'pl' && $('.alh .foot'); if (f) f.innerHTML = plSub(p); };
    const par = el.parentNode, nxt = el.nextSibling, h = el.offsetHeight, wd = el.offsetWidth;
    let gone = false, anim = null;
    el.classList.remove('swg'); el.classList.add('swx'); el.style.setProperty('--sx', -wd + 'px'); el.style.setProperty('--sw', wd + 'px');
    const t = setTimeout(() => {
      anim = el.animate([{ height: h + 'px', opacity: 1 }, { height: '0px', opacity: 0, paddingTop: '0px', paddingBottom: '0px' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' });
      anim.onfinish = () => { gone = true; el.remove(); reidx(k, i + 1, -1); foot(); };
    }, 170);
    toastUndo(msg, () => {
      undo(); if ((L.list[i] || {}).id !== tr.id) L.list.splice(i, 0, tr); save(); if (L.liked) widgetPush();
      clearTimeout(t); if (anim) anim.cancel();
      if (gone) { if (!par.isConnected) return; reidx(k, i, 1); par.insertBefore(el, nxt && nxt.parentNode === par ? nxt : null); }
      swClean(el); foot();
    });
  }
  // scrubbing on the ray
  document.addEventListener('pointerdown', e => {
    const r = e.target.closest('[data-scrub]'); if (!r || !ST.cur) return;
    e.preventDefault(); r.classList.add('drag'); try { r.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
    const el = $('.el', r), m = media(), d = (m.duration && isFinite(m.duration) ? m.duration : ST.cur.d) || 0;
    const at = x => { const b = r.getBoundingClientRect(); return Math.max(0, Math.min(1, (x - b.left) / b.width)); };
    let lp = at(e.clientX);
    const vin = $('#np .vin'); if (vin) vin.classList.add('scr');
    const mv = ev => { const p = at(ev.clientX); el.style.width = p * 100 + '%'; if (vin) recTurn((p - lp) * d * 36); lp = p; };
    const up = ev => { const p = at(ev.clientX); r.classList.remove('drag'); if (vin) vin.classList.remove('scr'); r.removeEventListener('pointermove', mv); r.removeEventListener('pointerup', up); r.removeEventListener('pointercancel', up); if (m.src) { m.currentTime = p * d; lastT = m.currentTime; } else { ST.t = p * d; } lastLine = -2; tick(true); };
    mv(e); r.addEventListener('pointermove', mv); r.addEventListener('pointerup', up); r.addEventListener('pointercancel', up);
  });
  document.addEventListener('pointerdown', e => {
    const rec = e.target.closest('#np .vin .rec'); if (!rec || !ST.cur) return;
    e.preventDefault(); try { rec.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
    const vin = rec.closest('.vin'), m = media(), d = (m.duration && isFinite(m.duration) ? m.duration : ST.cur.d) || 0;
    const b = rec.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
    const ang = ev => Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180 / Math.PI;
    let a0 = ang(e), t = m.src ? m.currentTime : ST.t || 0, moved = 0;
    vin.classList.add('scr');
    const mv = ev => {
      let da = ang(ev) - a0; if (da > 180) da -= 360; if (da < -180) da += 360; a0 = ang(ev);
      moved += Math.abs(da); recTurn(da);
      t = Math.max(0, Math.min(d - 1, t + da / 36));
      const tt = $('#np [data-t]'), w = $('#np .skb .el'); if (tt) tt.textContent = clock(t); if (w && d) w.style.width = (t / d * 100) + '%';
    };
    const up = () => {
      vin.classList.remove('scr'); rec.removeEventListener('pointermove', mv); rec.removeEventListener('pointerup', up); rec.removeEventListener('pointercancel', up);
      if (moved < 4) { toggle(); return; }   // a tap on the record plays or pauses, as on the widget
      if (m.src) { m.currentTime = t; lastT = t; } else ST.t = t;
      lastLine = -2; tick(true);
    };
    rec.addEventListener('pointermove', mv); rec.addEventListener('pointerup', up); rec.addEventListener('pointercancel', up);
  });
  // swipe the cover or the music bar sideways: left for the next song, right for the one before
  let hs = null;
  document.addEventListener('touchstart', e => {
    const box = e.target.closest('#np .stage:not(.vid), .mini .now.narrow');
    if (!box || e.target.closest('button, .vin') || !ST.cur) { hs = null; return; }
    const els = box.matches('.stage') ? $$('.cover', box) : $$('.art, .tx', box);
    hs = { x: e.touches[0].clientX, y: e.touches[0].clientY, els, on: false, dx: 0 };
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!hs) return;
    const dx = e.touches[0].clientX - hs.x, dy = e.touches[0].clientY - hs.y;
    if (!hs.on) { if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) { hs = null; return; } if (Math.abs(dx) < 12) return; hs.on = true; sy = null; }
    hs.dx = dx;
    hs.els.forEach(el => { el.style.transition = 'none'; el.style.transform = `translateX(${dx}px)` + (el.matches('.cover') ? ` rotate(${dx / 40}deg)` : ''); el.style.opacity = String(Math.max(.35, 1 - Math.abs(dx) / 400)); });
  }, { passive: true });
  document.addEventListener('touchend', () => {
    if (!hs || !hs.on) { hs = null; return; }
    const { dx, els } = hs; hs = null;
    if (Math.abs(dx) > 70 && (dx < 0 || ST.hist.length)) {
      els.forEach(el => { el.style.transition = 'transform .22s var(--ease), opacity .22s'; el.style.transform = `translateX(${dx < 0 ? -110 : 110}%)`; el.style.opacity = '0'; });
      setTimeout(() => { slideIn = dx < 0 ? 'r' : 'l'; if (dx < 0) next(); else prev(true); els.forEach(el => { el.style.transition = ''; el.style.transform = ''; el.style.opacity = ''; }); setTimeout(() => { slideIn = ''; }, 1500); }, 200);
    } else els.forEach(el => { el.style.transition = 'transform .4s var(--spring), opacity .3s'; el.style.transform = ''; el.style.opacity = ''; });
  }, { passive: true });
  let ms = null;
  document.addEventListener('touchstart', e => { ms = e.target.closest('.mini .now.narrow') && !e.target.closest('button') ? e.touches[0].clientY : null; }, { passive: true });
  document.addEventListener('touchend', e => { if (ms != null && e.changedTouches[0].clientY - ms > 36) hideMini(); ms = null; }, { passive: true });
  function hideMini() { if (playing()) media().pause(); document.body.classList.add('mini-off'); }
  au.addEventListener('play', () => document.body.classList.remove('mini-off'));
  // swipe down on Now Playing closes it
  let sy = null;
  document.addEventListener('touchstart', e => { if (e.target.closest('#np') && !e.target.closest('.lyw,.qs,[data-scrub],.vidbox,.vin')) sy = e.touches[0].clientY; }, { passive: true });
  document.addEventListener('touchend', e => { if (sy != null && e.changedTouches[0].clientY - sy > 90) closeNP(); sy = null; }, { passive: true });
  document.addEventListener('keydown', e => {
    if (e.target.closest('input')) return;
    if (e.code === 'Space') { e.preventDefault(); toggle(); }
    if (e.key === 'Escape') { if (document.body.classList.contains('sh-on')) closeSheet(); else closeNP(); }
  });
  // Android's Back: the sheet, then Now Playing, then the page before (MainActivity asks this first)
  window.GT_BACK = () => {
    if ($('#story.on')) { storyClose(); return true; }
    if (document.body.classList.contains('sh-on')) { closeSheet(); return true; }
    if (isNP()) { closeNP(); return true; }
    if (VMODE) return frameBack();
    if (goBack()) return true;
    // Music's first page: back to where you came from. The app frame (Video) leaves entries in this page's history,
    // so once it has been open, go to Home outright rather than stepping through them.
    if (VF) { location.href = 'home.html'; return true; }
    return false;
  };
  let wasWide = wide();
  addEventListener('resize', () => { if (wide() !== wasWide) { wasWide = wide(); render(); if (isNP()) renderNP(); } });

  /* ================= Video: the rest of genretube, with the song still playing ================= */
  // The app opens in a frame over Music, and the music bar stays on top. A video you open takes over the whole screen
  // (Watch), which ends the song; the frame pages already hand videos to parent.openVideo (shell.js, home-bridge.js).
  let VF = null, VMODE = false, vfDepth = 0, vfBack = false;
  function videoMode() {
    if (window.GT_DESK) { GT_DESK.video('home.html'); return; }   // Windows: Video is the other side of the window
    closeNP(); closeSheet();
    VMODE = true;
    if (!VF) {
      VF = document.createElement('iframe'); VF.id = 'vframe'; VF.title = 'genretube'; vfDepth = 0;
      VF.addEventListener('load', vfLoad); VF.src = 'home.html';
      document.body.appendChild(VF);
      // the first time, Video fades in once it has drawn, not as a black screen (at most 1.2 s)
      let shown = false; const show = () => { if (shown) return; shown = true; if (VMODE) document.body.classList.add('vmode'); };
      VF.addEventListener('load', () => setTimeout(show, 120), { once: true }); setTimeout(show, 1200);
      return;
    }
    document.body.classList.add('vmode');
  }
  function musicMode() { VMODE = false; document.body.classList.remove('vmode', 'mini-off'); render(); }
  function vfLoad() {
    let w; try { w = VF.contentWindow; w.location.pathname; } catch (e) { return; }
    if (vfBack) vfBack = false; else vfDepth++;
    const p = w.location.pathname;
    if (/\/(watch|shorts)\.html$/.test(p)) { toTop(w.location.pathname.slice(1) + w.location.search + w.location.hash); return; }
    if (/\/music\.html$/.test(p)) { vfBack = true; w.history.back(); musicMode(); return; }
    w.document.addEventListener('play', ev => { const v = ev.target; if (v && v.tagName === 'VIDEO' && !v.muted && !v.dataset.nopip) hideMini(); }, true);
    // the app's own Music button: come back here instead of opening a second Music inside the frame
    w.document.addEventListener('click', e => {
      const a = e.target.closest && e.target.closest('a[href]');
      if (a && /(^|\/)music\.html/.test(a.getAttribute('href') || '')) { e.preventDefault(); e.stopPropagation(); musicMode(); }
    }, true);
  }
  function frameBack() {
    let w; try { w = VF.contentWindow; } catch (e) { musicMode(); return true; }
    try { if (w.GT_BACK && w.GT_BACK()) return true; } catch (e) { /* its own */ }
    if (vfDepth > 1) { vfDepth--; vfBack = true; w.history.back(); return true; }
    musicMode(); return true;
  }
  // a video or a Short: the whole screen goes to it (the song stops, its place is kept)
  function toTop(url) {
    if (window.GT_DESK) { GT_DESK.video(url); return; }   // Windows: the video opens on the Video side; the song pauses when it plays
    try { ST.t = au.currentTime || ST.t; localStorage.setItem(K, JSON.stringify(ST)); } catch (e) { /* full */ }
    au.pause(); location.href = url;
  }
  window.openVideo = id => toTop('watch.html?v=' + id);

  // back where you left off: the song, its place, the queue (paused until you press play)
  MST.push(location.hash || '#listen');
  applySkin(SET.skin || 'genretube');
  render();
  if (ST.cur) { applyArt(); sync(); paintTimes(); }
})();
