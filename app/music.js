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
  const art = tr => tr && isDl(tr.id) ? '/dl/' + tr.id + '/thumb.jpg' : (tr && tr.th) || (tr && tr.id ? `https://i.ytimg.com/vi/${tr.id}/hqdefault.jpg` : 'icons/icon-192.png');
  const frame = tr => tr && tr.id ? `https://i.ytimg.com/vi/${tr.id}/maxresdefault.jpg` : art(tr);
  const slim = tr => tr && ({ id: tr.id, t: tr.t, a: (tr.a || []).slice(0, 4), al: tr.al || null, d: tr.d || 0, th: tr.th || '', kind: tr.kind || 'song' });
  const playable = x => x && x.id && /^(song|video|ugc)$/.test(x.kind || 'song');
  const plays = x => { const m = /([\d.]+)\s*([KMB]?)/i.exec((x && x.plays) || ''); return m ? +m[1] * ({ K: 1e3, M: 1e6, B: 1e9 }[m[2].toUpperCase()] || 1) : null; };
  const mix = l => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const r = Math.floor(Math.random() * (i + 1)); [l[i], l[r]] = [l[r], l[i]]; } return l; };
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const artistOf = id => j('/api/m/artist/' + id);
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
    return Object.values(by).sort((x, y) => y.c - x.c).slice(0, n);
  }

  /* ================= saved state ================= */
  const K = 'gt.music.v1', KS = 'gt.music.set';
  const load = (k, d) => { try { return Object.assign(d, JSON.parse(localStorage.getItem(k) || 'null') || {}); } catch (e) { return d; } };
  const ST = load(K, { cur: null, t: 0, queue: [], radio: [], gone: [], hist: [], from: '', liked: [], recent: [], plays: {}, mins: 0, albums: [], artists: [], lmode: 'orig', shuf: false, rep: false, auto: true, left: {}, pls: [], genres: [], log: [], days: {}, rmode: 'similar', g: '' });
  const SET = load(KS, { slow: true, eightd: true, aicov: true, juke: true, covers: false, ytm: false, lb: '', lbUser: '', q: 'high', qm: 'normal', trans: true, tint: 'soft' });
  let saveT = 0;
  const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { ST.t = media() ? media().currentTime || ST.t : ST.t; localStorage.setItem(K, JSON.stringify(ST)); } catch (e) { /* full */ } }, 300); };
  const saveSet = () => { try { localStorage.setItem(KS, JSON.stringify(SET)); } catch (e) { /* full */ } };
  addEventListener('pagehide', () => { try { ST.t = media() ? media().currentTime : ST.t; localStorage.setItem(K, JSON.stringify(ST)); } catch (e) { /* full */ } });
  // the re-uploads left out this week, by id, so the footnote counts each once
  function leftOut(list) {
    const wk = Math.floor(Date.now() / 6048e5);
    if (ST.left.wk !== wk) ST.left = { wk, ids: [] };
    for (const x of list || []) if (x && x.id && !ST.left.ids.includes(x.id)) ST.left.ids.push(x.id);
    if (ST.left.ids.length > 2000) ST.left.ids = ST.left.ids.slice(-2000);
    save();
  }
  const isLiked = id => ST.liked.some(x => x.id === id);

  /* ================= icons ================= */
  const P = {
    listen: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', listenIn: 'M10 8.6v6.8l5.4-3.4z',
    search: 'M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM15.5 15.5l5 5',
    library: 'M4.5 4v16M9 4v16M13.4 4.6l5.4 15.2',
    play: 'M7 4.9v14.2c0 .8.9 1.3 1.6.9l11-7.1a1 1 0 0 0 0-1.8l-11-7.1C7.9 3.6 7 4.1 7 4.9z',
    pause: 'M6.5 4.5h3.6a.9.9 0 0 1 .9.9v13.2a.9.9 0 0 1-.9.9H6.5a.9.9 0 0 1-.9-.9V5.4a.9.9 0 0 1 .9-.9zM13.9 4.5h3.6a.9.9 0 0 1 .9.9v13.2a.9.9 0 0 1-.9.9h-3.6a.9.9 0 0 1-.9-.9V5.4a.9.9 0 0 1 .9-.9z',
    next: 'M2.8 6.4v11.2c0 .7.8 1.1 1.4.7l7.6-5.6v4.9c0 .7.8 1.1 1.4.7l8-5.6a.9.9 0 0 0 0-1.4l-8-5.6c-.6-.4-1.4 0-1.4.7v4.9L4.2 5.7c-.6-.4-1.4 0-1.4.7z',
    prev: 'M21.2 6.4v11.2c0 .7-.8 1.1-1.4.7l-7.6-5.6v4.9c0 .7-.8 1.1-1.4.7l-8-5.6a.9.9 0 0 1 0-1.4l8-5.6c.6-.4 1.4 0 1.4.7v4.9l7.6-5.6c.6-.4 1.4 0 1.4.7z',
    heart: 'M12 20.2s-7.6-4.6-7.6-10.4A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.6 2.8c0 5.8-7.6 10.4-7.6 10.4z',
    more: 'M5.5 12h.01M12 12h.01M18.5 12h.01',
    lyrics: 'M4.5 5h15a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H10l-4.5 3.5v-3.5h-1a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM9 9.3v2.4M9 9.3h1.6M14 9.3v2.4M14 9.3h1.6',
    queue: 'M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01',
    shuffle: 'M3 7h3.4c2 0 3.3.9 4.4 2.7l2.4 4.6c1 1.8 2.4 2.7 4.4 2.7H21M18.2 14.2 21 17l-2.8 2.8M3 17h3.4c1.3 0 2.3-.4 3.1-1.1M14.5 8.1c.8-.7 1.8-1.1 3.1-1.1H21M18.2 4.2 21 7l-2.8 2.8',
    repeat: 'M17 3l3 3-3 3M4 11.5V10a4 4 0 0 1 4-4h12M7 21l-3-3 3-3M20 12.5V14a4 4 0 0 1-4 4H4',
    inf: 'M7.6 15.4c2.5 0 4.4-3.4 4.4-3.4s1.9-3.4 4.4-3.4a3.4 3.4 0 0 1 0 6.8c-2.5 0-4.4-3.4-4.4-3.4S10.1 8.6 7.6 8.6a3.4 3.4 0 0 0 0 6.8z',
    moon: 'M20 14.6A8 8 0 1 1 9.4 4a6.4 6.4 0 0 0 10.6 10.6z',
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
    chart: 'M5 20V11M10 20V4M15 20v-7M20 20V8', grid: 'M4.5 4.5h6v6h-6zM13.5 4.5h6v6h-6zM4.5 13.5h6v6h-6zM13.5 13.5h6v6h-6z',
    hist: 'M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4'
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
      im.src = u.startsWith('/') ? u : '/api/media?u=' + enc(u);
    });
  }
  function applyArt() {
    const tr = ST.cur;
    hues(tr).then(c => {
      if (!c || ST.cur !== tr) return;
      const st = document.documentElement.style, [h, s] = c.g;
      st.setProperty('--r1', c.c[0]); st.setProperty('--r2', c.c[1]); st.setProperty('--r3', c.c[2]);
      const a = p => `hsla(${Math.round(h)} ${Math.round(s * 100)}% 60% / ${p})`;
      st.setProperty('--g40', a(.4)); st.setProperty('--g35', a(.35)); st.setProperty('--g20', a(.2)); st.setProperty('--g3', a(.7));
      tint(h, s);
    });
  }
  const TINT = { off: 0, soft: .2, strong: .38 };
  function tint(h, s) {
    const al = TINT[SET.tint] || 0, st = document.documentElement.style;
    if (h == null || !al) { st.setProperty('--tint', 'transparent'); return; }
    st.setProperty('--tint', `hsla(${Math.round(h)} ${Math.round(Math.min(.7, s) * 100)}% 42% / ${al})`);
  }

  /* ================= playback ================= */
  const au = $('#au');
  let vv = null, vidOn = false, vidId = null, loadTok = 0, listened = 0, lastT = 0, scrobbled = false, nowSent = false, buf = false;
  const media = () => au;
  const playing = () => !media().paused && !media().ended;
  const msrc = u => window.GT_PHONE || u.startsWith('/') ? u : '/api/media?u=' + enc(u);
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
    return { url: a.url, label: `${codec} · ${Math.round(a.bw / 1000)} kbps` };
  }
  let qLabel = '';
  async function loadTrack(tr, at, go) {
    const tok = ++loadTok;
    leaveVideo(true);
    au.pause(); buf = true; document.body.classList.add('buf');
    listened = 0; scrobbled = false; nowSent = false; lastT = at || 0;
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
    qLabel = a.label;
    au.src = msrc(a.url);
    if (at) { const seek = () => { try { au.currentTime = at; } catch (e) { /* not ready */ } }; au.addEventListener('loadedmetadata', seek, { once: true }); }
    if (go) au.play().catch(() => { /* needs a tap */ });
    paintTimes();
  }
  au.addEventListener('playing', () => { buf = false; document.body.classList.remove('buf'); });
  au.addEventListener('waiting', () => { buf = true; });
  // a stream address runs out after some hours: ask for a fresh one and carry on from the same place
  let retried = '';
  au.addEventListener('error', () => {
    if (!ST.cur || !au.src) return;
    const at = au.currentTime || ST.t || 0;
    if (retried === ST.cur.id) { toast('This song stopped playing. Skipping it.'); next(); return; }
    retried = ST.cur.id;
    j('/api/play/' + ST.cur.id + '?fresh=1').then(d => { const a = pickAudio(d); if (!a) return; au.src = msrc(a.url); au.addEventListener('loadedmetadata', () => { au.currentTime = at; au.play().catch(() => { }); }, { once: true }); }).catch(() => next());
  });
  ['play', 'pause', 'ended'].forEach(t => au.addEventListener(t, () => { if (t === 'ended') onEnded(); else sync(); }));
  function onEnded() { if (ST.rep) { media().currentTime = 0; media().play().catch(() => { }); return; } next(); }

  function setCur(tr, from) {
    if (ST.cur && ST.cur.id !== tr.id) { ST.hist.unshift(ST.cur); ST.hist = ST.hist.slice(0, 50); }
    ST.cur = slim(tr); ST.t = 0; if (from != null) ST.from = from;
    ST.recent = [ST.cur].concat(ST.recent.filter(x => x.id !== tr.id)).slice(0, 60);
    LY = null; retried = '';
    save();
  }
  // play one song: the radio after it is YouTube Music's own, with re-uploads taken out
  function playOne(tr, from) {
    setCur(tr, from || 'Listen Now');
    ST.queue = []; ST.radio = []; ST.gone = [];
    loadTrack(ST.cur, 0, true); changed(); fillRadio(true);
  }
  // play from a list (an album, Liked songs, an artist's top songs): the rest of it is the queue
  function playList(list, i, from, shuffle) {
    list = list.filter(playable);
    if (!list.length) return;
    if (shuffle) { list = list.slice(); for (let k = list.length - 1; k > 0; k--) { const r = Math.floor(Math.random() * (k + 1));[list[k], list[r]] = [list[r], list[k]]; } i = 0; }
    setCur(list[i], from);
    ST.queue = list.slice(i + 1).map(slim); ST.radio = []; ST.gone = []; ST.shuf = !!shuffle;
    loadTrack(ST.cur, 0, true); changed();
    if (ST.queue.length < 3) fillRadio(true);
  }
  let radioBusy = false;
  async function fillRadio(fresh) {
    if (!ST.auto || radioBusy || !ST.cur) return;
    const seed = ST.queue.length ? ST.queue[ST.queue.length - 1] : ST.cur;
    radioBusy = true;
    try {
      const have = new Set([ST.cur.id, ...ST.queue.map(x => x.id), ...ST.radio.map(x => x.id), ...ST.hist.slice(0, 20).map(x => x.id)]);
      const a0 = (ST.cur.a || []).find(x => x.id);
      if (ST.rmode !== 'similar' && a0) {
        const { A, all } = await songsOf(a0.id);
        let pool = ST.rmode === 'artist' ? all : all.slice(Math.min(10, Math.floor(all.length / 2)));
        if (ST.rmode === 'deep') {
          // and the deeper songs of artists like them
          const fans = (A.shelves || []).find(s => /fans might also like|similar/i.test(s.title));
          const more = await Promise.all(((fans && fans.items) || []).filter(x => x.bid).slice(0, 3).map(x => songsOf(x.bid).then(r => r.all.slice(8, 30)).catch(() => [])));
          pool = pool.concat(...more);
        }
        const add = mix(pool.filter(x => !have.has(x.id))).slice(0, 40).map(slim);
        ST.radio = (fresh ? [] : ST.radio).concat(add).slice(0, 60);
        if (fresh) ST.gone = [];
        save(); if (isNP()) renderNP(); else paintQueueIfOpen();
        radioBusy = false; return;
      }
      const d = await j(`/api/m/next/${seed.id}?audio=1`);
      const add = d.tracks.filter(x => playable(x) && !have.has(x.id)).map(slim);
      ST.radio = (fresh ? [] : ST.radio).concat(add).slice(0, 60);
      ST.gone = (fresh ? [] : ST.gone).concat(d.gone || []).slice(0, 20);
      leftOut(d.gone);
      if (d.lyrics && seed.id === ST.cur.id) LYB = d.lyrics;
      save(); if (isNP()) renderNP(); else paintQueueIfOpen();
    } catch (e) { /* no radio this time: the queue still plays */ }
    radioBusy = false;
  }
  function next() {
    const n = ST.queue.shift() || ST.radio.shift();
    if (!n) { if (ST.auto && !radioBusy) { fillRadio(false).then(() => { if (ST.queue.length || ST.radio.length) next(); }); } media().pause(); return; }
    setCur(n); loadTrack(ST.cur, 0, true); changed();
    if (ST.queue.length + ST.radio.length < 5) fillRadio(false);
  }
  function prev(hard) {
    const m = media();
    if ((!hard && m.currentTime > 4) || !ST.hist.length) { m.currentTime = 0; return; }
    const p = ST.hist.shift();
    ST.queue.unshift(ST.cur); ST.cur = p; ST.t = 0; LY = null; save();
    loadTrack(ST.cur, 0, true); changed();
  }
  function toggle() {
    if (!ST.cur) return;
    const m = media();
    if (!m.src) { loadTrack(ST.cur, ST.t, true); return; }
    if (m.paused) m.play().catch(() => { }); else m.pause();
  }
  // the system's play, pause, next and previous (notification, lock screen, earbuds): gt-native.js sends them here
  window.GT_MUSIC = {
    act(a) {
      if (a === 'play') { if (!playing()) toggle(); } else if (a === 'pause') { if (playing()) media().pause(); }
      else if (a === 'toggle') toggle(); else if (a === 'next') next(); else if (a === 'prev') prev();
      else if (a === 'fwd' || a === 'back') { const m = media(); m.currentTime = Math.max(0, m.currentTime + (a === 'back' ? -10 : 10)); }
      else if (a === 'seek') { const m = media(); if (m.src) { m.currentTime = Math.max(0, +arguments[1] || 0); lastT = m.currentTime; lastLine = -2; tick(true); } }
    },
    pos() { const m = media(); if (!ST.cur) return null; return { t: m.src ? m.currentTime || 0 : ST.t || 0, d: (m.duration && isFinite(m.duration) ? m.duration : 0) || ST.cur.d || 0, r: m.playbackRate || 1 }; },
    now() { return ST.cur ? { id: ST.cur.id + (vidOn ? 'v' : ''), t: ST.cur.t, a: an(ST.cur), th: art(ST.cur) } : null; }
  };

  // counting plays: half the song or four minutes, whichever comes first (the rule Last.fm and ListenBrainz use)
  function count(dt) {
    if (!ST.cur || dt <= 0 || dt > 2) return;
    listened += dt;
    if (!nowSent && listened > 5) { nowSent = true; scrobble('playing_now'); }
    const d = ST.cur.d || media().duration || 0;
    if (!scrobbled && d > 30 && listened >= Math.min(d / 2, 240)) {
      scrobbled = true;
      ST.plays[ST.cur.id] = ST.plays[ST.cur.id] || { n: 0, tr: ST.cur }; ST.plays[ST.cur.id].n++; ST.plays[ST.cur.id].tr = ST.cur;
      const a0 = (ST.cur.a || [])[0] || {};
      ST.log.push({ id: ST.cur.id, t: ST.cur.t, a: a0.n || '', ai: a0.id || '', at: Date.now(), g: ST.g || '' });
      if (ST.log.length > 8000) ST.log = ST.log.slice(-8000);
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
      let vid = /^(video|ugc)$/.test(tr.kind) ? tr.id : vidId && vidId.for === tr.id ? vidId.id : null;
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
  async function getLyrics() {
    const tr = ST.cur; if (!tr || (LY && LY.id === tr.id) || lyBusy === tr.id) return;
    lyBusy = tr.id;
    try {
      const d = await j(`/api/m/lyrics/${tr.id}?t=${enc(tr.t)}&a=${enc((tr.a[0] || {}).n || '')}&al=${enc(tr.al ? tr.al.n : '')}&d=${tr.d || 0}&b=${enc(LYB || '')}`);
      if (ST.cur !== tr) return;
      LY = Object.assign({ id: tr.id }, d);
    } catch (e) { if (ST.cur === tr) LY = { id: tr.id, none: true, err: true }; }
    lyBusy = '';
    if (isNP()) renderNP();
  }
  const lineText = l => SET.trans && ST.lmode === 'en' && l[3] ? l[3] : ST.lmode === 'rom' && l[2] ? l[2] : l[1];

  /* ================= chrome ================= */
  const ROUTES = [['listen', 'Listen Now', 'listen'], ['search', 'Search', 'search'], ['library', 'Library', 'library']];
  const modeSw = () => `<div class="mode" data-mode><button data-video>Video</button><button class="on">Music</button></div>`;
  const listenIc = on => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P.listen}"${on ? ' style="fill:#fff;stroke:#fff"' : ''}/><path d="${P.listenIn}" style="fill:${on ? '#000' : 'currentColor'};stroke:none"/></svg>`;
  function chrome() {
    const r = route().k, tab = /^(album|artist|cat|mood)$/.test(r) ? (LASTTAB || 'listen') : /^(liked|recent|albums|artists|stats|downloads|pls|pl|genres)$/.test(r) ? 'library' : r;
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
  function miniHTML() {
    const tr = ST.cur; if (!tr) return '';
    const pl = playing();
    return `<div class="now narrow"><img class="art" src="${esc(art(tr))}" alt=""><div class="tx"><div class="hl one">${esc(tr.t)}</div><div class="sub one">${esc(an(tr))}</div></div>
      <div class="ctl"><button data-a="toggle" aria-label="${pl ? 'Pause' : 'Play'}">${ic(pl ? 'pause' : 'play', 1)}</button><button data-a="next" aria-label="Next">${ic('next', 1)}</button></div>
      <div class="ray"><div class="el"></div></div></div>
    <div class="now wide" data-a="open"><img class="art" src="${esc(art(tr))}" alt=""><div class="tx" style="min-width:0"><div class="hl one">${esc(tr.t)}</div><div class="sub one" style="display:flex;gap:6px;align-items:center">${esc(an(tr))} ${sealFor(tr)}</div></div></div>
    <div class="cen wide"><div class="tr"><button class="tg${ST.shuf ? ' on' : ''}" data-a="shuf" aria-label="Shuffle" style="width:30px;height:30px">${ic('shuffle')}</button><button class="skl" data-a="prev" aria-label="Previous">${ic('prev', 1)}</button><button class="pp" data-a="toggle" aria-label="${pl ? 'Pause' : 'Play'}">${ic(pl ? 'pause' : 'play', 1)}</button><button class="skl" data-a="next" aria-label="Next">${ic('next', 1)}</button><button class="tg${ST.rep ? ' on' : ''}" data-a="rep" aria-label="Repeat" style="width:30px;height:30px">${ic('repeat')}</button></div>
      <div class="row2 tn"><span data-t>0:00</span><div class="ray big" data-scrub><div class="el"></div></div><span data-r>-0:00</span></div></div>
    <div class="rt wide"><button data-a="lyr" aria-label="Lyrics">${ic('lyrics')}</button><button data-a="que" aria-label="Queue">${ic('queue')}</button><button data-a="open" aria-label="Full screen">${ic('expand')}</button></div>`;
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
    return `<div class="lyh">${modes.length > 1 ? `<div class="seg" role="tablist">${modes.map(([k, n]) => `<button data-lm="${k}" class="${ST.lmode === k ? 'on' : ''}">${n}</button>`).join('')}</div>` : '<span class="eyb">Lyrics</span>'}</div>
      <div class="lyw"${LY.synced ? '' : ' style="overflow-y:auto;-webkit-mask-image:none;mask-image:none"'}><div class="lyc${LY.synced ? '' : ' plain'}" id="lyc"${LY.synced ? '' : ' style="padding:8px 2px 60px"'}>${LY.lines.map((l, i) => !l[1] ? (LY.synced ? `<div class="ln gap" data-li="${i}" data-at="${l[0]}"><p><i></i><i></i><i></i></p></div>` : '<div style="height:18px"></div>') : `<div class="ln${LY.synced ? '' : ' on'}" data-li="${i}" data-at="${l[0] == null ? '' : l[0]}"><p>${esc(lineText(l))}</p>${SET.trans && l[3] && ST.lmode !== 'en' ? `<small>${esc(l[3])}</small>` : ''}</div>`).join('')}</div></div>
      <div class="lyf">Lyrics · ${esc(LY.src || 'LRCLIB')}${hasEn && SET.trans ? ' · English by Google Translate' : ''}</div>`;
  }
  function npHTML() {
    const tr = ST.cur, lv = isLiked(tr.id), pl = playing();
    const stage = vidOn ? `<div class="vidbox" id="vbox">${vv && vv.getAttribute('src') ? '' : '<div class="ld">Finding the video</div>'}</div>` : `<img class="cover" src="${esc(art(tr).replace(/=w544-h544/, '=w1080-h1080'))}" alt="">`;
    return `<div class="bd"><img src="${esc(art(tr))}" alt=""></div>
  <div class="in">
    <div class="grab" data-a="close" aria-label="Close"></div>
    <div class="npt"><div class="from"><div class="eyb">Playing from</div><b class="one">${esc(ST.from || 'Music')}</b></div>
      <div class="sv${vidOn ? ' v' : ''}" id="sv"><button class="${vidOn ? '' : 'on'}" data-sv="0">Song</button><button class="${vidOn ? 'on' : ''}" data-sv="1">Video</button></div>
      <button class="ib" data-a="more" aria-label="More">${ic('more', 0, ' style="stroke-width:3"')}</button>${wide() ? `<button class="ib" data-a="close" aria-label="Close">${ic('chevD')}</button>` : ''}</div>
    <div class="left">
      <div class="mini2"><img src="${esc(art(tr))}" alt=""><div class="tx"><div class="hl one">${esc(tr.t)}</div><div class="sub one">${esc(an(tr))}</div></div><button class="ib${lv ? ' lv' : ''}" data-a="love" aria-label="Love" style="width:34px;height:34px;border-radius:50%;background:rgba(255,255,255,.1);display:grid;place-items:center;${lv ? 'color:var(--love)' : ''}">${ic('heart', lv)}</button></div>
      <div class="stage${vidOn ? ' vid' : ''}">${stage}</div>
      <div class="lock"><div class="tx"><div class="t2 one">${esc(tr.t)}</div><div class="by">${(tr.a || []).length ? tr.a.map(a => a.id ? `<a href="#artist/${a.id}" data-a="close-go" class="one">${esc(a.n)}</a>` : `<span class="one">${esc(a.n)}</span>`).reduce((s, x, i) => s + (i ? '<span>,</span>' : '') + x, '') : ''}${sealFor(tr)}</div></div>
        <button class="ib${lv ? ' lv' : ''}" data-a="love" aria-label="Love">${ic('heart')}</button><button class="ib" data-a="more" aria-label="More">${ic('more', 0, ' style="stroke-width:3"')}</button></div>
      <div class="live" data-a="lyr" id="live"></div>
      <div class="scrub"><div class="ray big" data-scrub><div class="el"></div></div></div>
      <div class="tms tn"><span data-t>0:00</span><span class="q">${esc(vidOn ? 'Music video' : qLabel)}</span><span data-r>-0:00</span></div>
      <div class="trans"><button class="skl" data-a="prev" aria-label="Previous">${ic('prev', 1)}</button><button class="pp" data-a="toggle" aria-label="${pl ? 'Pause' : 'Play'}">${ic(pl ? 'pause' : 'play', 1)}</button><button class="skl" data-a="next" aria-label="Next">${ic('next', 1)}</button></div>
      <div class="bot"><button data-a="lyr" class="${PANEL === 'lyr' ? 'on' : ''}" aria-label="Lyrics">${ic('lyrics')}</button><button data-a="sleep" class="${sleepAt ? 'on' : ''}" aria-label="Sleep timer">${ic('moon')}</button><button data-a="que" class="${PANEL === 'que' ? 'on' : ''}" aria-label="Queue">${ic('queue')}</button></div>
    </div>
    <div class="right">
      <div class="panel ly">${lyricsPanel()}</div>
      <div class="panel qu" id="qpanel">${queueHTML()}</div>
    </div>
  </div>`;
  }
  function queueHTML() {
    return `<div class="quh"><b class="t3">Queue</b><button class="tg${ST.shuf ? ' on' : ''}" data-a="shuf" aria-label="Shuffle">${ic('shuffle')}</button><button class="tg${ST.rep ? ' on' : ''}" data-a="rep" aria-label="Repeat this song">${ic('repeat')}</button><button class="tg${ST.auto ? ' on' : ''}" data-a="auto" aria-label="Keep playing similar songs">${ic('inf')}</button></div>
        <div class="qs">
          <div class="eyb">Playing next</div>${ST.queue.map((x, i) => qRow(x, 'queue', i)).join('') || '<p class="foot" style="padding:6px 0">Nothing queued. Use ··· on any song to add it.</p>'}
          ${ST.auto ? `<div class="eyb">Continue playing</div><div class="seg rmode" role="tablist">${[['similar', 'Similar'], ['artist', 'This artist'], ['deep', 'Deep cuts']].map(([k, n]) => `<button data-rm="${k}" class="${ST.rmode === k ? 'on' : ''}">${n}</button>`).join('')}</div><div class="why">${{ similar: 'Similar songs, official releases only.', artist: `Only ${esc(((ST.cur && ST.cur.a) || [])[0] ? ST.cur.a[0].n : 'this artist')}, shuffled.`, deep: 'Songs past the hits, from this artist and artists like them.' }[ST.rmode] || ''}</div>${ST.radio.map((x, i) => qRow(x, 'radio', i)).join('') || '<p class="foot">Finding similar songs</p>'}` : ''}
          ${ST.gone.length ? `<div class="hid" id="qhid"><button data-a="hid">${ic('chevR')}Left out of this radio · ${ST.gone.length}</button><div class="ls">${gone(ST.gone)}</div></div>` : ''}
        </div>`;
  }
  const gone = l => l.map((x, i) => `<div class="gone"><img src="${esc(art(x))}" alt=""><div class="t"><b class="one">${esc(x.t)}</b><span>${esc(x.why || '')}</span></div><button data-a="anyway" data-i="${i}">Play</button></div>`).join('');
  let GONE = [];
  function paintQueueIfOpen() { const q = $('#qpanel'); if (q && isNP()) { q.innerHTML = queueHTML(); GONE = ST.gone; } }
  function openNP(panel) {
    if (!ST.cur) return;
    if (panel !== undefined) PANEL = panel;
    if (wide() && !PANEL) PANEL = 'lyr';
    document.body.classList.add('npo'); renderNP();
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
    np.className = 'np' + (PANEL === 'lyr' ? ' lyr' : PANEL === 'que' ? ' que' : '');
    np.innerHTML = npHTML(); GONE = ST.gone;
    if (vidOn && vv && vv.getAttribute('src')) { const b = $('#vbox'); if (b) b.appendChild(vv); }
    if (PANEL === 'lyr' || wide()) getLyrics();
    lastLine = -2; tick(true);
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
    if (playing()) { count(t - lastT); }
    lastT = t;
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
  setInterval(() => { if (ST.cur && (playing() || isNP() || vidOn)) tick(); if (sleepAt && Date.now() >= sleepAt) { sleepAt = 0; media().pause(); toast('Sleep timer: paused'); } }, 250);
  setInterval(() => { if (playing()) save(); }, 5000);

  function changed() {   // a new song
    applyArt(); LY = null; LYB = '';
    if (isNP()) renderNP();
    sync();
  }
  function sync() {
    const has = !!ST.cur;
    $('#mini').hidden = !has;
    document.body.classList.toggle('has-mini', has);
    document.body.classList.toggle('paused', !playing());
    if (has) $('#mini').innerHTML = miniHTML();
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
    if (x.kind === 'artist') return `<a class="ci press" href="#artist/${esc(x.bid)}"><img src="${esc(x.th)}" alt="" loading="lazy"><b class="one">${esc(x.t)}</b></a>`;
    if (x.bid) return `<a class="sq press" href="#album/${esc(x.bid)}"><img class="art" src="${esc(x.th)}" alt="" loading="lazy"><div class="hl one">${esc(x.t)}</div><div class="sub one">${esc(sub)}</div></a>`;
    if (!square && (x.wide || x.kind === 'video')) return `<div class="wv press" data-play data-id="${esc(x.id)}" data-k="${k}" data-i="${i}" data-video="1"><img class="art" src="${esc(x.th && x.wide ? x.th : frameSmall(x))}" alt="" loading="lazy"><div class="hl one">${esc(x.t)}</div><div class="sub one">${esc(sub)}</div></div>`;
    return `<div class="sq press" data-play data-id="${esc(x.id)}" data-k="${k}" data-i="${i}"><img class="art" src="${esc(art(x))}" alt="" loading="lazy"><div class="hl one">${esc(x.t)}</div><div class="sub one">${esc(sub)}</div></div>`;
  }
  const frameSmall = x => `https://i.ytimg.com/vi/${x.id}/hqdefault.jpg`;
  const usable = x => x && (playable(x) || (x.bid && /^(album|playlist|artist)$/.test(x.kind)));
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
  const skel = n => `<div style="margin-top:24px">${Array.from({ length: n }, () => `<div class="skl" style="height:18px;width:40%;margin:26px 0 14px"></div><div style="display:flex;gap:14px;overflow:hidden">${Array.from({ length: 6 }, () => '<div class="skl" style="width:156px;height:156px;flex:none"></div>').join('')}</div>`).join('')}</div>`;
  const errBox = (msg, again) => `<div class="err">${esc(msg)}<button data-a="${again}">Try again</button></div>`;

  /* ================= pages ================= */
  let RT = 0;
  const live = tok => tok === RT;
  async function pListen(tok, main) {
    main.innerHTML = head('Listen Now', 'Music', setBtn) + `<div class="hero"><div class="skl" style="aspect-ratio:16/9;border-radius:16px"></div></div>${skel(2)}`;
    let H;
    try { H = await j('/api/m/home'); } catch (e) { if (live(tok)) main.innerHTML = head('Listen Now', 'Music', setBtn) + errBox('Music could not load. Check your connection.', 'reload') + dlShelf(); return; }
    if (!live(tok)) return;
    leftOut([]);
    const all = H.shelves.flatMap(s => s.items).filter(usable);
    let heroes = all.filter(x => playable(x) && (x.wide || x.kind === 'video')).slice(0, 5);
    const sqHero = heroes.length < 3;
    if (sqHero) heroes = all.filter(x => x.bid && /^(album|playlist)$/.test(x.kind)).slice(0, 5);
    const hk = keep(heroes, 'Listen Now');
    const heroHTML = heroes.length ? `<div class="hero"><div class="track" id="hero">${heroes.map((x, i) => {
      const go = x.bid ? `data-go="album/${esc(x.bid)}"` : `data-play data-id="${esc(x.id)}" data-k="${hk}" data-i="${i}" data-video="1"`;
      const img = sqHero ? `<img class="bg" src="${esc(x.th)}" alt=""><img class="fg" src="${esc(x.th)}" alt="">` : `<img src="${esc(frame(x))}" alt="" onerror="this.onerror=null;this.src='${esc(frameSmall(x))}'">`;
      return `<div class="hc${sqHero ? ' hsq' : ''}${i === 0 ? ' cur' : ''}" ${go}>${img}<div class="cap"><div><div class="eyb">${esc(x.kind === 'video' ? 'Music video' : x.kind === 'playlist' ? 'Playlist' : x.type || 'Album')}</div><div class="t2 one">${esc(x.t)}</div><div class="sub one">${esc(an(x))}</div></div><span class="pill press">${ic('play', 1)}${x.bid ? 'Open' : 'Play'}</span></div></div>`;
    }).join('')}</div><div class="dots" id="hdots">${heroes.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div></div>` : '';
    const moods = H.moods && H.moods.length ? `<div class="chips">${H.moods.filter(m => !/^(podcasts?|audiobooks?)$/i.test(m.n)).map(m => `<button data-go="mood/${enc(m.p)}/${enc(m.n)}">${esc(m.n)}</button>`).join('')}</div>` : '';
    const recent = ST.recent.slice(0, 12);
    const rk = keep(recent, 'Recently played');
    main.innerHTML = head('Listen Now', 'Music', setBtn) + moods + heroHTML
      + `<div id="upnext"></div><div id="foryou"></div>`
      + (recent.length ? shelf('Recently played', '', recent.map((x, i) => card(x, rk, i, true)).join(''), 'rail', '#recent') : '')
      + H.shelves.map(shelfOf).join('')
      + `<div id="more"></div>`
      + `<p class="note"><img src="icons/icon-192.png" alt="">${ST.left.ids && ST.left.ids.length ? `This week genretube left out ${ST.left.ids.length} re-uploads, sped-up versions and AI covers.` : 'genretube leaves out re-uploads, sped-up versions and AI covers.'}</p>`;
    heroRun(); sync();
    forYou(tok);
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
    // the rest of YouTube Music's home, as you reach it
    let nextTok = H.next;
    const more = $('#more');
    if (nextTok && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver(async es => {
        if (!es[0].isIntersecting || !nextTok || !live(tok)) return;
        const t = nextTok; nextTok = '';
        try { const M = await j('/api/m/home?c=' + enc(t)); if (!live(tok)) return; more.insertAdjacentHTML('beforebegin', M.shelves.map(shelfOf).join('')); nextTok = M.next; sync(); } catch (e) { /* the end */ }
      }, { rootMargin: '600px' });
      io.observe(more); OBS.push(io);
    }
  }
  const OBS = [];
  const mixCard = (kind, A) => {
    const pic = kind === 'this' ? A.hero : art((A.top || []).find(playable) || {}) || A.hero;
    const img = `<div class="mixa${kind === 'this' ? '' : ' rd'}"><img src="${esc(pic)}" alt="" loading="lazy"><span><small>${kind === 'this' ? 'This is' : 'Radio'}</small>${esc(A.n)}</span></div>`;
    return kind === 'this'
      ? `<a class="sq press mix" href="#album/${esc(A.topMore)}">${img}<div class="hl one">This is ${esc(A.n)}</div><div class="sub one">Their top songs</div></a>`
      : `<div class="sq press mix" data-a="aradio" data-id="${esc(A.id)}">${img}<div class="hl one">${esc(A.n)} radio</div><div class="sub one">Them and similar artists</div></div>`;
  };
  async function forYou(tok) {
    const box = $('#foryou'); if (!box) return;
    const As = (await Promise.all(topArtists(4).map(a => artistOf(a.id).then(A => Object.assign(A, { id: a.id })).catch(() => null)))).filter(x => x && x.n);
    if (!live(tok)) return;
    const cards = [];
    As.forEach(A => { if (A.topMore) cards.push(mixCard('this', A)); if (A.radio && (A.top || []).length) cards.push(mixCard('radio', A)); });
    let h = cards.length ? shelf('Made for you', 'From the artists you play most', cards.join('')) : '';
    As.slice(0, 3).forEach((A, i) => {
      const fans = (A.shelves || []).find(s => /fans might also like|similar/i.test(s.title));
      const feat = (A.shelves || []).find(s => /featured on/i.test(s.title));
      if (i < 2 && fans && fans.items.length) h += shelfOf({ title: 'Because you like ' + A.n, items: fans.items });
      if (feat && feat.items.length) h += shelfOf({ title: 'For fans of ' + A.n, items: feat.items });
    });
    h += '<div id="gshelves"></div>';
    box.innerHTML = h; sync();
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
      <div id="sugg" class="sugg"></div><div id="sres"></div>`;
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
    const hid = R.gone.length ? `<div class="hid" id="shid"><button data-a="hid2">${ic('chevR')}Also: ${R.gone.length} re-upload${R.gone.length > 1 ? 's' : ''} hidden</button><div class="ls">${R.gone.map((x, i) => `<div class="gone"><img src="${esc(art(x))}" alt=""><div class="t"><b class="one">${esc(x.t)}</b><span>${esc(x.why)}</span></div><button data-a="anyway2" data-i="${i}">Play</button></div>`).join('')}</div></div>` : '';
    SGONE = R.gone;
    if (SCOPE !== 'top') {
      const l = (R[SCOPE] || []).filter(usable), k = keep(l, 'Search');
      sr.innerHTML = (l.length ? (SCOPE === 'songs' || SCOPE === 'videos' ? l.map((x, i) => row(x, k, i, x.d ? ` · ${clock(x.d)}` : '')).join('') : `<div class="lgrid" style="margin-top:14px">${l.map((x, i) => card(x, k, i)).join('')}</div>`) : `<div class="empty"><b>Nothing here</b>Try another spelling, or the Top results.</div>`) + hid;
      sync(); return;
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
  }
  let SGONE = [];

  async function pAlbum(tok, main, bid) {
    main.innerHTML = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#" data-a="back" aria-label="Back">${ic('chevL')}</a></div><div class="alh"><div class="skl cv" style="width:min(260px,70vw);aspect-ratio:1;border-radius:14px"></div></div>`;
    let A;
    try { A = await j('/api/m/album/' + bid); } catch (e) { if (live(tok)) main.innerHTML += errBox('This album could not load.', 'reload'); return; }
    if (!live(tok)) return;
    leftOut(A.gone);
    const k = keep(A.tracks, A.t);
    const saved = ST.albums.some(x => x.bid === bid);
    const total = A.tracks.reduce((s, x) => s + (x.d || 0), 0);
    ALB = { bid, t: A.t, th: A.th, a: A.a, kind: A.kind };
    main.innerHTML = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#" data-a="back" aria-label="Back">${ic('chevL')}</a><span style="flex:1"></span>${CANDL ? `<button class="ib2 press" data-a="dlall" data-k="${k}" aria-label="Download" style="margin-right:8px">${ic(A.tracks.length && A.tracks.every(x => isDl(x.id)) ? 'check' : 'down')}</button>` : ''}<button class="ib2 press" data-a="save" aria-label="${saved ? 'Remove from library' : 'Add to library'}">${ic(saved ? 'check' : 'plus')}</button></div>
    <div class="alh"><img class="cv" src="${esc(A.th)}" alt=""><div class="meta">
      <div class="t1">${esc(A.t)}</div>${(A.a || []).length ? `<div class="by">${A.a.map(a => a.id ? `<a href="#artist/${a.id}">${esc(a.n)}</a>` : esc(a.n)).join(', ')}</div>` : ''}<div class="foot">${esc([A.type, A.y].filter(Boolean).join(' · '))}</div>
      <div class="btn2"><button class="pill press" data-a="playall" data-k="${k}">${ic('play', 1)}Play</button><button class="pill g press" data-a="shufall" data-k="${k}">${ic('shuffle')}Shuffle</button></div>
      ${A.desc ? `<p class="desc">${esc(A.desc.length > 220 ? A.desc.slice(0, 220).replace(/\s\S*$/, '') + '…' : A.desc)}</p>` : ''}</div></div>
    <div style="margin-top:22px">${A.tracks.map((x, i) => `<div class="trk${ST.cur && ST.cur.id === x.id ? ' now' : ''}" data-play data-id="${esc(x.id)}" data-k="${k}" data-i="${i}"><span class="n tn">${A.kind === 'album' ? x.n || i + 1 : `<img src="${esc(art(x))}" alt="" style="width:40px;height:40px;border-radius:6px;object-fit:cover">`}</span><div class="tx"><b class="one">${esc(x.t)}${A.kind !== 'album' ? `<span style="display:block;font-size:13px;color:var(--l2);font-weight:400">${esc(an(x))}</span>` : ''}</b><span class="tn">${x.d ? clock(x.d) : ''}</span></div></div>`).join('')}</div>
    ${A.gone.length ? `<p class="alf">${A.gone.length} re-upload${A.gone.length > 1 ? 's' : ''} left out of this list.</p>` : ''}
    <p class="alf">${esc(A.count || `${A.tracks.length} songs, ${Math.round(total / 60)} minutes`)}</p>
    ${(A.more || []).map(shelfOf).join('')}`;
    if (A.kind !== 'album') $$('.trk .n', main).forEach(e => { e.style.width = '40px'; });
    sync();
  }
  let ALB = null, ART = null;
  async function pArtist(tok, main, cid) {
    main.innerHTML = `<div class="arh"><div class="skl" style="position:absolute;inset:0;border-radius:0"></div><a class="bkc" href="#" data-a="back" aria-label="Back">${ic('chevL')}</a></div>${skel(2)}`;
    let A;
    try { A = await j('/api/m/artist/' + cid); } catch (e) { if (live(tok)) main.innerHTML += errBox('This artist could not load.', 'reload'); return; }
    if (!live(tok)) return;
    const fol = ST.artists.some(x => x.id === cid);
    ART = { id: cid, n: A.n, th: A.hero };
    const tk = keep(A.top || [], A.n, { seq: true });
    main.innerHTML = `<div class="arh"><img src="${esc(A.hero)}" alt=""><a class="bkc" href="#" data-a="back" aria-label="Back">${ic('chevL')}</a><button class="fl press" data-a="follow">${fol ? 'Following' : 'Follow'}</button><div class="cap"><h1>${esc(A.n)}</h1><button class="pp press" id="arplay" data-a="playall" data-k="${tk}" aria-label="Play">${ic('play', 1, ' style="width:26px;height:26px"')}</button></div></div>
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

  function pLibrary(tok, main) {
    const rows = [['heart', 'Liked songs', ST.liked.length, '#liked'], ['queue', 'Playlists', ST.pls.length || '', '#pls'], ...(CANDL ? [['down', 'Downloaded', dlSongs().length || '', '#downloads']] : []), ['hist', 'Recently played', ST.recent.length, '#recent'], ['album', 'Albums and playlists', ST.albums.length, '#albums'], ['person', 'Artists', ST.artists.length, '#artists'], ['grid', 'Genres', ST.genres.length || '', '#genres'], ['chart', 'Your listening', ST.mins >= 1 ? Math.round(ST.mins) + ' min' : '', '#stats']];
    const recent = ST.albums.slice(0, 8);
    main.innerHTML = `${head('Library', '', setBtn)}
    <div style="margin-top:8px">${rows.map(([i, n, c, h]) => `<a class="lrow press" href="${h}">${ic(i).replace('class="i"', 'class="i g"')}<div class="tx">${n}<em>${c || ''}</em>${ic('chevR')}</div></a>`).join('')}</div>
    ${recent.length ? `<div class="sh"><h2>Recently added</h2></div><div class="lgrid">${recent.map(x => `<a class="sq press" href="#album/${esc(x.bid)}"><img class="art" src="${esc(x.th)}" alt="" loading="lazy"><div class="hl one">${esc(x.t)}</div><div class="sub one">${esc(an(x) || (x.kind === 'playlist' ? 'Playlist' : 'Album'))}</div></a>`).join('')}</div>` : `<div class="empty"><b>Your music lives here</b>Tap ♡ on a song, + on an album, or Follow on an artist. It all stays on this phone.</div>`}`;
  }
  function pList(tok, main, which) {
    const L = which === 'liked' ? ST.liked : ST.recent;
    const title = which === 'liked' ? 'Liked songs' : 'Recently played';
    const k = keep(L, title);
    main.innerHTML = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#library" aria-label="Back">${ic('chevL')}</a></div>${head(title)}
      ${L.length ? `<div class="btn2"><button class="pill press" data-a="playall" data-k="${k}">${ic('play', 1)}Play</button><button class="pill g press" data-a="shufall" data-k="${k}">${ic('shuffle')}Shuffle</button></div>${L.map((x, i) => row(x, k, i)).join('')}` : `<div class="empty"><b>Nothing yet</b>${which === 'liked' ? 'Tap ♡ in Now Playing to keep a song here.' : 'Songs you play show up here.'}</div>`}`;
    sync();
  }
  function pSaved(tok, main, which) {
    const title = which === 'albums' ? 'Albums and playlists' : 'Artists';
    const L = which === 'albums' ? ST.albums : ST.artists;
    main.innerHTML = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#library" aria-label="Back">${ic('chevL')}</a></div>${head(title)}
      ${L.length ? `<div class="lgrid" style="margin-top:14px">${L.map(x => which === 'albums' ? `<a class="sq press" href="#album/${esc(x.bid)}"><img class="art" src="${esc(x.th)}" alt=""><div class="hl one">${esc(x.t)}</div><div class="sub one">${esc(an(x))}</div></a>` : `<a class="ci press" href="#artist/${esc(x.id)}" style="width:auto"><img src="${esc(x.th)}" alt="" style="width:100%;height:auto;aspect-ratio:1"><b class="one">${esc(x.n)}</b></a>`).join('')}</div>` : `<div class="empty"><b>Nothing yet</b>${which === 'albums' ? 'Tap + on an album or playlist to keep it here.' : 'Tap Follow on an artist to keep them here.'}</div>`}`;
  }
  function pStats(tok, main) {
    const P2 = Object.values(ST.plays).sort((a, b) => b.n - a.n);
    const byA = {};
    for (const p of P2) for (const a of (p.tr.a || []).slice(0, 1)) { byA[a.n] = byA[a.n] || { n: 0, id: a.id }; byA[a.n].n += p.n; }
    const arts = Object.entries(byA).sort((a, b) => b[1].n - a[1].n).slice(0, 10);
    const k = keep(P2.slice(0, 25).map(p => p.tr), 'Your most played');
    main.innerHTML = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#library" aria-label="Back">${ic('chevL')}</a></div>${head('Your listening')}
      <p class="sub" style="margin-top:6px">${Math.round(ST.mins)} minutes of music on genretube. Counted on this phone only.</p>
      ${arts.length ? `<div class="sh"><h2>Top artists</h2></div>${arts.map(([n, o], i) => `<a class="lrow press" ${o.id ? `href="#artist/${o.id}"` : ''}><span class="tn" style="width:22px;color:var(--l3)">${i + 1}</span><div class="tx">${esc(n)}<em>${o.n} play${o.n > 1 ? 's' : ''}</em></div></a>`).join('')}` : ''}
      ${P2.length ? `<div class="sh"><h2>Most played</h2></div>${P2.slice(0, 25).map((p, i) => row(p.tr, k, i, ` · ${p.n} play${p.n > 1 ? 's' : ''}`)).join('')}` : `<div class="empty"><b>No plays counted yet</b>A song counts once you have heard half of it, or four minutes.</div>`}`;
    sync();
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
      <div style="margin-top:18px">${p.tracks.map((x, i) => row(x, k, i)).join('') || `<div class="empty"><b>No songs yet</b>Tap ··· on any song and Add to playlist. Suggestions show up here once it has a song or two.</div>`}</div>
      <div id="plsug"></div>`;
    sync();
    if (p.tracks.length) plSuggest(p, tok);
  }

  function pGenres(tok, main) {
    main.innerHTML = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#library" aria-label="Back">${ic('chevL')}</a></div>${head('Genres')}
      <p class="sub" style="margin-top:6px">The genres and moods you follow. Their playlists show up in Listen Now.</p>
      ${ST.genres.length ? `<div class="cats" style="margin-top:16px">${ST.genres.map(g => { const ck = g.bid + '|' + (g.p || ''); return `<a class="cat press" style="--c:#26262a" href="${g.bid ? `#cat/${enc(g.bid)}/${enc(g.p || '')}/${enc(g.n)}` : `#mood/${enc(g.p || '')}/${enc(g.n)}`}">${CART[ck] || g.th ? `<img src="${esc(CART[ck] || g.th)}" alt="">` : ''}<b>${esc(g.n)}</b></a>`; }).join('')}</div>`
        : `<div class="empty"><b>No genres yet</b>Open a genre or mood in Search, or a chip in Listen Now, and tap Follow.</div>`}`;
  }

  // ---------- Your listening: a month at a time (from this version on), or all time ----------
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function pStats(tok, main, which) {
    const months = [...new Set(ST.log.map(l => dayKey(new Date(l.at)).slice(0, 7)).concat(Object.keys(ST.days).map(d => d.slice(0, 7))))].sort().reverse();
    const cur = dayKey().slice(0, 7);
    if (!months.includes(cur)) months.unshift(cur);
    const M = which === 'all' ? 'all' : months.includes(which) ? which : cur;
    const inM = l => M === 'all' || dayKey(new Date(l.at)).startsWith(M);
    const L = ST.log.filter(inM);
    const mins = M === 'all' ? ST.mins : Object.entries(ST.days).filter(([d]) => d.startsWith(M)).reduce((s, [, v]) => s + v, 0);
    const days = M === 'all' ? Object.keys(ST.days).length : Object.entries(ST.days).filter(([d, v]) => d.startsWith(M) && v >= 1).length;
    const count = (key, list) => { const o = {}; for (const l of list) { const k = l[key]; if (k) o[k] = (o[k] || 0) + 1; } return Object.entries(o).sort((a, b) => b[1] - a[1]); };
    // all time also counts the plays from before the log began
    let arts, songs;
    if (M === 'all') {
      const byA = {}, P2 = Object.values(ST.plays).sort((a, b) => b.n - a.n);
      for (const p of P2) { const a = (p.tr.a || [])[0]; if (a) { byA[a.n] = byA[a.n] || { n: 0, id: a.id }; byA[a.n].n += p.n; } }
      arts = Object.entries(byA).sort((a, b) => b[1].n - a[1].n).map(([n, o]) => ({ n, id: o.id, c: o.n }));
      songs = P2.map(p => ({ tr: p.tr, c: p.n }));
    } else {
      const ids = {}; L.forEach(l => { if (l.ai) ids[l.a] = l.ai; });
      arts = count('a', L).map(([n, c]) => ({ n, id: ids[n] || '', c }));
      const trs = {}; Object.values(ST.plays).forEach(p => { trs[p.tr.id] = p.tr; });
      songs = count('id', L).map(([id, c]) => ({ tr: trs[id] || { id, t: (L.find(l => l.id === id) || {}).t || '', a: [] }, c }));
    }
    // new to you: the first time ever in the log falls in this month
    const first = {}, firstS = {};
    for (const l of ST.log) { if (l.a && !(l.a in first)) first[l.a] = l.at; if (!(l.id in firstS)) firstS[l.id] = l.at; }
    const newA = M === 'all' ? [] : Object.entries(first).filter(([, at]) => dayKey(new Date(at)).startsWith(M)).map(([n]) => n);
    const newS = M === 'all' ? 0 : Object.values(firstS).filter(at => dayKey(new Date(at)).startsWith(M)).length;
    const gen = count('g', L);
    const title = M === 'all' ? 'All time' : `${MON[+M.slice(5) - 1]} ${M.slice(0, 4)}`;
    const top = arts[0];
    const k = keep(songs.slice(0, 25).map(s => s.tr).filter(x => x.id), 'Your most played');
    main.innerHTML = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#library" aria-label="Back">${ic('chevL')}</a></div>${head('Your listening', title)}
      <div class="chips" style="margin-top:4px">${months.map(m => `<button data-go="stats/${m}" class="${M === m ? 'on' : ''}">${MON[+m.slice(5) - 1].slice(0, 3)} ${m.slice(2, 4)}</button>`).join('')}<button data-go="stats/all" class="${M === 'all' ? 'on' : ''}">All time</button></div>
      <div class="stg">
        <div class="stc big"><small>Minutes listened</small><b>${Math.round(mins).toLocaleString()}</b><span>${days} day${days === 1 ? '' : 's'} with music</span></div>
        ${top ? `<a class="stc art" ${top.id ? `href="#artist/${esc(top.id)}"` : ''} id="sttop"><small>Top artist</small><b class="one">${esc(top.n)}</b><span>${top.c} play${top.c === 1 ? '' : 's'}</span></a>` : ''}
        ${M !== 'all' ? `<div class="stc"><small>New artists</small><b>${newA.length}</b><span>First time you played them</span></div><div class="stc"><small>New songs</small><b>${newS}</b><span>Songs you hadn't played before</span></div>` : ''}
      </div>
      ${arts.length ? `<div class="sh"><h2>Top artists</h2></div>${arts.slice(0, 5).map((a, i) => `<a class="lrow press" ${a.id ? `href="#artist/${esc(a.id)}"` : ''}><span class="tn" style="width:22px;color:var(--l3)">${i + 1}</span><div class="tx">${esc(a.n)}<em>${a.c} play${a.c === 1 ? '' : 's'}</em></div></a>`).join('')}` : ''}
      ${songs.length ? `<div class="sh"><h2>Top songs</h2></div>${songs.slice(0, 10).map((s, i) => row(s.tr, k, i, ` · ${s.c} play${s.c === 1 ? '' : 's'}`)).join('')}` : `<div class="empty"><b>No plays counted ${M === 'all' ? 'yet' : 'this month yet'}</b>A song counts once you have heard half of it, or four minutes.</div>`}
      ${newA.length ? `<div class="sh"><h2>New to you</h2></div><div class="chips" style="margin-top:0;flex-wrap:wrap">${newA.slice(0, 24).map(n => `<button>${esc(n)}</button>`).join('')}</div>` : ''}
      ${gen.length ? `<div class="sh"><h2>Genres you played from</h2></div><div class="chips" style="margin-top:0;flex-wrap:wrap">${gen.slice(0, 12).map(([n, c]) => `<button>${esc(n)} · ${c}</button>`).join('')}</div><p class="foot" style="margin-top:10px">YouTube Music doesn't tag songs with a genre, so this counts the genre and mood pages you played from.</p>` : ''}
      <p class="foot" style="margin-top:22px">Counted on this phone only.</p>`;
    sync();
    if (top && top.id) artistOf(top.id).then(A => { const c = $('#sttop'); if (c && A.hero && live(tok)) { c.style.backgroundImage = `linear-gradient(transparent 20%,rgba(0,0,0,.75)),url("${A.hero}")`; c.classList.add('img'); } }).catch(() => { });
  }

  // ---------- suggestions for your playlist: like it, deep cuts, obscure, or leaning toward a sound you name ----------
  async function plSuggest(p, tok) {
    const box = $('#plsug'); if (!box) return;
    const F = p.f || 'like';
    const chips = `<div class="chips" style="margin:2px -20px 12px">${[['like', 'Like this playlist'], ['deep', 'Deep cuts'], ['obscure', 'Obscure'], ['style', p.style ? 'Sound: ' + p.style : 'Choose a sound…']].map(([k, n]) => `<button data-pf="${k}" data-id="${esc(p.id)}" class="${F === k ? 'on' : ''}">${esc(n)}</button>`).join('')}</div>`;
    const hd = `<div class="sh"><h2>Suggested for this playlist</h2></div>${chips}`;
    box.innerHTML = hd + `<div class="shs">Finding songs</div>`;
    const have = new Set(p.tracks.map(x => x.id)), seeds = p.tracks.slice(-3).reverse();
    const byA = {}; p.tracks.forEach(x => { const a = (x.a || [])[0]; if (a && a.id) byA[a.id] = (byA[a.id] || 0) + 1; });
    const arts = Object.entries(byA).sort((a, b) => b[1] - a[1]).map(([id]) => id).slice(0, 3);
    const radio = () => Promise.all(seeds.map(s => j(`/api/m/next/${s.id}?audio=1`).then(d => d.tracks).catch(() => [])));
    const weave = lists => { const out = []; for (let i = 0; i < 60; i++) for (const l of lists) { const x = l[i]; if (x && playable(x) && !have.has(x.id) && !out.some(y => y.id === x.id)) out.push(x); } return out; };
    let out = [], why = '';
    try {
      if (F === 'like') { out = weave(await radio()); why = 'From the songs you added last.'; }
      else if (F === 'deep') { out = weave((await Promise.all(arts.map(id => songsOf(id).then(r => mix(r.all.slice(10))).catch(() => []))))); why = 'Songs past the hits, from the artists in this playlist.'; }
      else if (F === 'obscure') {
        // artists like yours with the smallest audience, and their songs
        const As = await Promise.all(arts.map(id => artistOf(id).catch(() => null)));
        const near = []; As.forEach(A => { const s = A && (A.shelves || []).find(x => /fans might also like|similar/i.test(x.title)); if (s) near.push(...s.items.filter(x => x.bid)); });
        near.sort((a, b) => (plays(a) || 1e12) - (plays(b) || 1e12));
        const picks = near.filter((x, i, l) => l.findIndex(y => y.bid === x.bid) === i).slice(0, 5);
        out = weave(await Promise.all(picks.map(x => songsOf(x.bid).then(r => r.all.slice(0, 4)).catch(() => []))));
        why = 'Smaller artists close to the ones in this playlist.';
      } else if (F === 'style' && p.style) {
        // YouTube Music's own playlists for that sound first (official songs only), then the sound next to your artists
        const q = p.style, S2 = await Promise.all([q, q + ' playlist'].map(x => j(`/api/m/search?q=${enc(x)}`).catch(() => ({}))));
        const S = { playlists: S2.flatMap(r => r.playlists || []).filter((x, i, l) => l.findIndex(y => y.bid === x.bid) === i) };
        // only playlists whose name has the words you typed ("psych" also finds "Psychedelic"); all the words ranks first
        const ws = q.toLowerCase().split(/[^a-z0-9&]+/).filter(w => w.length > 2).map(w => w.slice(0, 5));
        const hits = x => ws.filter(w => (x.t || '').toLowerCase().includes(w)).length;
        const pls = (S.playlists || []).filter(x => x.bid && hits(x)).sort((x, y) => hits(y) - hits(x) || /^VLRDCLAK/.test(y.bid) - /^VLRDCLAK/.test(x.bid));
        const pick = pls.slice(0, 3);
        const lists = await Promise.all(pick.map(x => j('/api/m/album/' + x.bid).then(r => mix((r.tracks || []).filter(t => t.kind === 'song'))).catch(() => [])));
        const near = await Promise.all(arts.slice(0, 2).map(id => artistOf(id).then(A => j(`/api/m/search?q=${enc(q + ' ' + A.n)}&f=songs`).then(r => (r.songs || []).filter(t => (t.a || []).some(x => x.n === A.n) && !/\b(lo-?fi|slowed|sped up|reverb|8d|cover|karaoke|instrumental)\b/i.test(t.t)))).catch(() => [])));
        out = weave(lists.concat(near)); why = `From YouTube Music playlists for “${q}”, with the artists in this playlist.`;
      }
    } catch (e) { /* none */ }
    if (!live(tok)) return;
    const sk = keep(out.slice(0, 24), p.n + ' · suggested', { pl: p.id });
    box.innerHTML = hd + (out.length ? `<div class="shs">${esc(why)} Tap + to keep one.</div>${out.slice(0, 24).map((x, i) => row(x, sk, i).replace(/<button class="mo" data-a="more"([^>]*)>[\s\S]*?<\/button><\/div>$/, `<button class="mo" data-a="pladd1"$1 aria-label="Add to ${esc(p.n)}">${ic('plus')}</button></div>`)).join('')}`
      : `<div class="empty">${F === 'style' && !p.style ? 'Name a sound, like psych pop or pop rock.' : 'Nothing found this time. Try another filter.'}</div>`);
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
      <p class="sub" style="margin-top:6px">${L.length} song${L.length === 1 ? '' : 's'}${mbs ? ' · ' + (mbs >= 1000 ? (mbs / 1000).toFixed(1) + ' GB' : mbs + ' MB') : ''} on this phone. They play with no connection.</p>
      ${pend.length ? `<div class="sh"><h2>In progress</h2></div>${pend.map(x => `<div class="row"><img src="${esc(x.music.th || art(x.music))}" alt=""><div class="tx"><div class="hl one">${esc(x.music.t)}</div><div class="sub one" data-dlk="${esc(x.id)}">${dlState(x)}</div></div>${x.state === 'failed' ? `<button class="pill g press" data-a="dlretry" data-id="${esc(x.id)}" style="height:32px;padding:0 14px">Retry</button>` : ''}<button class="mo" data-a="dlx" data-id="${esc(x.id)}" aria-label="Remove">${ic('x')}</button></div>`).join('')}` : ''}
      ${L.length ? `<div class="btn2"><button class="pill press" data-a="playall" data-k="${k}">${ic('play', 1)}Play</button><button class="pill g press" data-a="shufall" data-k="${k}">${ic('shuffle')}Shuffle</button></div>${L.map((x, i) => row(x, k, i)).join('')}`
        : pend.length ? '' : `<div class="empty"><b>Nothing downloaded yet</b>Tap ··· on a song and Download, or the arrow on an album. They play with no connection.</div>`}`;
    sync();
    if (pend.length) dlSync();
  }

  /* ================= router ================= */
  function route() { const h = location.hash.slice(1) || 'listen'; const [k, ...a] = h.split('/'); return { k, a }; }
  const TITLES = { listen: 'Listen Now', search: 'Search', library: 'Library', liked: 'Liked songs', recent: 'Recently played', albums: 'Albums', artists: 'Artists', stats: 'Your listening', downloads: 'Downloaded', pls: 'Playlists', genres: 'Genres' };
  function render() {
    const r = route(), main = $('#main'), tok = ++RT;
    OBS.splice(0).forEach(o => o.disconnect());
    for (const k in LISTS) if (+k.slice(1) < lk - 400) delete LISTS[k];
    if (/^(listen|search|library)$/.test(r.k)) LASTTAB = r.k;
    chrome();
    main.innerHTML = '';
    const pg = document.createElement('div'); pg.className = 'page'; main.appendChild(pg);
    ({ listen: () => pListen(tok, pg), search: () => pSearch(tok, pg, r.a[0]), library: () => pLibrary(tok, pg), album: () => pAlbum(tok, pg, r.a[0]), artist: () => pArtist(tok, pg, r.a[0]),
      cat: () => pCat(tok, pg, r.a[0], r.a[1], r.a[2]), mood: () => pCat(tok, pg, '', r.a[0], r.a[1]), liked: () => pList(tok, pg, 'liked'), recent: () => pList(tok, pg, 'recent'),
      albums: () => pSaved(tok, pg, 'albums'), downloads: () => pDownloads(tok, pg), pls: () => pPls(tok, pg), pl: () => pPl(tok, pg, r.a[0]), genres: () => pGenres(tok, pg), stats: () => pStats(tok, pg, r.a[0]), artists: () => pSaved(tok, pg, 'artists') }[r.k] || (() => pListen(tok, pg)))();
    $('#navt').textContent = TITLES[r.k] || '';
    scrollTo(0, 0); onScroll(); sync();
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
  function onScroll() { const big = $('[data-big]'), bar = $('#navbar'); if (!big) { bar.classList.toggle('on', scrollY > 220); return; } bar.classList.toggle('on', big.getBoundingClientRect().bottom < 40); }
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
  function sheetHTML() {
    const sw = (k, n, s) => `<div class="opt"><div class="tx"><b>${n}</b>${s ? `<span>${s}</span>` : ''}</div><button class="sw2${SET[k] ? ' on' : ''}" data-set="${k}" role="switch" aria-checked="${!!SET[k]}" aria-label="${n}"></button></div>`;
    const QN = { high: 'High · Opus', normal: 'Normal · AAC', low: 'Data saver' };
    return `<div class="grab" data-a="sclose"></div><h3>Music settings</h3><p>All of it stays on this phone.</p>
    <div class="grp"><div class="eyb">Clean music</div><div class="box">
      ${sw('slow', 'Hide slowed, sped-up and nightcore', 'Re-uploads of songs with the speed changed')}
      ${sw('eightd', 'Hide 8D and bass-boosted audio')}
      ${sw('aicov', 'Hide AI voice covers')}
      ${sw('juke', 'Hide jukebox re-upload channels', 'Hour-long mixes from channels that don\'t own the songs')}
      ${sw('covers', 'Allow covers by real people', 'Off: covers by other singers are left out')}</div></div>
    <div class="grp"><div class="eyb">Count my plays elsewhere</div><div class="box">
      ${sw('ytm', 'Add plays to YouTube Music history', signedIn ? 'Uses your YouTube sign-in. Feeds your YouTube Music Recap.' : 'Needs you signed in to YouTube. Feeds your YouTube Music Recap.')}
      <div class="opt"><div class="tx"><b>ListenBrainz</b><span>${SET.lb ? `Connected${SET.lbUser ? ' as ' + esc(SET.lbUser) : ''}. Every song you finish is counted there.` : 'The open, non-profit scrobble service. Paste your token from listenbrainz.org/settings.'}</span>
        ${SET.lb ? '' : `<div style="display:flex;gap:8px;margin-top:8px"><input class="inp" id="lbtok" placeholder="ListenBrainz token" autocomplete="off" spellcheck="false"></div>`}</div>
        <button class="lk" data-a="${SET.lb ? 'lboff' : 'lbon'}">${SET.lb ? 'Disconnect' : 'Connect'}</button></div>
      <div class="opt"><div class="tx"><b>Spotify</b><span>Spotify doesn't let any other app add plays to your Spotify stats or Wrapped.</span></div></div></div></div>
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
  function closeSheet() { document.body.classList.remove('sh-on'); }

  let toastT;
  function toast(s) { const t = $('#toast'); t.textContent = s; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }

  /* the ··· menu: one sheet of actions for a song */
  let MENU = null, MCTX = '';
  function menu(tr, ctx) {
    MENU = tr; MCTX = ctx || '';
    const s = $('#sheet');
    s.innerHTML = `<div class="grab" data-a="sclose"></div><div class="mini2" style="display:flex;margin:6px 0 10px"><img src="${esc(art(tr))}" alt=""><div class="tx"><div class="hl one">${esc(tr.t)}</div><div class="sub one">${esc(an(tr))}</div></div></div>
      <div class="box" style="background:var(--s2);border-radius:14px;overflow:hidden">${[['playnext', 'Play next'], ['addq', 'Add to queue'], ['plsheet', 'Add to playlist'], ...(MCTX ? [['plrm', 'Remove from this playlist']] : []), ['like', isLiked(tr.id) ? 'Remove from Liked songs' : 'Add to Liked songs'], ['radio', 'Start radio'], ...(CANDL && playable(tr) ? [['dl', isDl(tr.id) ? 'Remove download' : dlOf(tr.id) && dlOf(tr.id).state !== 'failed' ? 'Downloading…' : 'Download']] : []), ...(tr.a || []).filter(a => a.id).slice(0, 2).map(a => ['go:artist/' + a.id, 'Go to ' + a.n]), ...(tr.al && tr.al.id ? [['go:album/' + tr.al.id, 'Go to album']] : []), ['share', 'Share']].map(([k, n]) => `<button class="opt" data-m="${esc(k)}" style="width:100%;text-align:left"><div class="tx"><b>${esc(n)}</b></div></button>`).join('')}</div>`;
    document.body.classList.add('sh-on');
  }

  /* ================= input ================= */
  function findTrack(el) { const L = LISTS[el.dataset.k]; return L ? { L, i: +el.dataset.i, tr: L.list[+el.dataset.i] } : null; }
  let sleepAt = 0;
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
      if (k === 'radio') { playOne(tr, 'Radio'); toast('Playing ' + tr.t + ' radio'); return; }
      if (k === 'plrm') { const p = plOf(MCTX); if (p) { p.tracks = p.tracks.filter(x => x.id !== tr.id); save(); toast('Removed from ' + p.n); render(); } return; }
      if (k === 'playnext') { ST.queue.unshift(tr); toast('Plays next'); }
      else if (k === 'addq') { ST.queue.push(tr); toast('Added to the queue'); }
      else if (k === 'like') like(tr);
      else if (k === 'dl') { const d = dlOf(tr.id); if (d && d.state === 'done') dlRemove(tr.id); else if (!d || d.state === 'failed') download([tr]); }
      else if (k === 'share') { const u = 'https://music.youtube.com/watch?v=' + tr.id; try { if (window.GTNative && GTNative.share) GTNative.share(tr.t + ' · ' + an(tr) + '\n' + u); else if (navigator.share) navigator.share({ title: tr.t, url: u }); else { navigator.clipboard.writeText(u); toast('Link copied'); } } catch (er) { /* none */ } }
      save(); paintQueueIfOpen(); return;
    }
    if (t.closest('[data-settings]')) { openSheet(); return; }
    if (t.closest('#scrim') || t.closest('[data-a="sclose"]')) { closeSheet(); return; }
    if (t.closest('[data-video]') && t.closest('[data-mode]')) { videoMode(); return; }
    const sv = t.closest('[data-sv]'); if (sv) { if (sv.dataset.sv === '1') { if (!vidOn) enterVideo(); } else leaveVideo(); return; }
    const lm = t.closest('[data-lm]'); if (lm) { ST.lmode = lm.dataset.lm; save(); renderNP(); return; }
    const rm = t.closest('[data-rm]'); if (rm) { ST.rmode = rm.dataset.rm; ST.radio = []; save(); paintQueueIfOpen(); fillRadio(true); return; }
    const pf = t.closest('[data-pf]'); if (pf) { const p = plOf(pf.dataset.id); if (!p) return; if (pf.dataset.pf === 'style') { nameSheet('Lean toward a sound', p.style || '', 'Show', 'style:' + p.id); const i = $('#pln'); if (i) i.placeholder = 'psych pop, pop rock, 90s shoegaze…'; return; } p.f = pf.dataset.pf; save(); plSuggest(p, RT); return; }
    const sc = t.closest('[data-scope]'); if (sc) { SCOPE = sc.dataset.scope; results(RT); return; }
    const scr = t.closest('[data-scroll]'); if (scr) { let box = scr.closest('.sh').nextElementSibling; if (box && box.matches('.shs')) box = box.nextElementSibling; if (box) box.scrollBy({ left: +scr.dataset.scroll * box.clientWidth * .8, behavior: 'smooth' }); return; }
    const a = t.closest('[data-a]');
    if (a) {
      const k = a.dataset.a;
      e.preventDefault();
      if (k === 'more') { e.stopPropagation(); const f = a.dataset.k ? findTrack(a) : null; menu(f ? f.tr : ST.cur, f && f.L.pl); return; }
      if (k === 'plnew') { nameSheet('New playlist', '', 'Create', 'new'); return; }
      if (k === 'pladd') { const p = plOf(a.dataset.id); if (p) { const n = plAdd(p, PICK); closeSheet(); toast(n ? `Added to ${p.n}` : `Already in ${p.n}`); if (route().k === 'pl') render(); } return; }
      if (k === 'pladd1') { e.stopPropagation(); const f = findTrack(a), p = plOf(f && f.L.pl); if (p && f.tr) { plAdd(p, [f.tr]); toast(`Added to ${p.n}`); render(); } return; }
      if (k === 'plmore') { plMenu(plOf(a.dataset.id)); return; }
      if (k === 'plren') { const p = plOf(a.dataset.id); if (p) nameSheet('Rename playlist', p.n, 'Save', 'ren:' + p.id); return; }
      if (k === 'pldel') { const p = plOf(a.dataset.id); if (p) delSheet(p); return; }
      if (k === 'pldelok') { ST.pls = ST.pls.filter(x => x.id !== a.dataset.id); save(); closeSheet(); toast('Playlist deleted'); location.hash = 'pls'; return; }
      if (k === 'aradio') { artistRadio(a.dataset.id); return; }
      if (k === 'gfollow') { const i = ST.genres.findIndex(x => x.n === CATCUR.n); if (i >= 0) ST.genres.splice(i, 1); else ST.genres.unshift(Object.assign({}, CATCUR)); save(); a.textContent = i >= 0 ? 'Follow' : 'Following'; a.classList.toggle('on', i < 0); toast(i >= 0 ? `Unfollowed ${CATCUR.n}` : `Following ${CATCUR.n}. It shows up in Listen Now.`); return; }
      if (k === 'tint') { const ord = ['off', 'soft', 'strong']; SET.tint = ord[(ord.indexOf(SET.tint) + 1) % 3]; saveSet(); applyArt(); $('#sheet').innerHTML = sheetHTML(); return; }
      if (k === 'toggle') { e.stopPropagation(); toggle(); return; }
      if (k === 'next') { e.stopPropagation(); next(); return; }
      if (k === 'prev') { e.stopPropagation(); prev(); return; }
      if (k === 'open') { openNP(); return; }
      if (k === 'close') { closeNP(); return; }
      if (k === 'close-go') { closeThen(a.getAttribute('href').slice(1)); return; }
      if (k === 'back') { goBack(); return; }
      if (k === 'love') { like(ST.cur); renderNP(); return; }
      if (k === 'lyr' || k === 'que') { if (!isNP()) { openNP(k); return; } PANEL = PANEL === k && !wide() ? null : k; renderNP(); return; }
      if (k === 'shuf') { ST.shuf = !ST.shuf; if (ST.shuf) { for (let i = ST.queue.length - 1; i > 0; i--) { const r = Math.floor(Math.random() * (i + 1));[ST.queue[i], ST.queue[r]] = [ST.queue[r], ST.queue[i]]; } } save(); paintQueueIfOpen(); sync(); return; }
      if (k === 'rep') { ST.rep = !ST.rep; save(); paintQueueIfOpen(); sync(); toast(ST.rep ? 'Repeating this song' : 'Repeat off'); return; }
      if (k === 'auto') { ST.auto = !ST.auto; save(); if (ST.auto && !ST.radio.length) fillRadio(true); paintQueueIfOpen(); return; }
      if (k === 'hid') { $('#qhid').classList.toggle('open'); return; }
      if (k === 'hid2') { $('#shid').classList.toggle('open'); return; }
      if (k === 'anyway') { const x = GONE[+a.dataset.i]; if (x) { ST.queue.unshift(slim(Object.assign({}, x, { kind: 'ugc' }))); next(); toast('Playing it this once. The radio stays clean.'); } return; }
      if (k === 'anyway2') { const x = SGONE[+a.dataset.i]; if (x) playOne(x, 'Search'); return; }
      if (k === 'qx') { e.stopPropagation(); const l = a.dataset.q === 'queue' ? ST.queue : ST.radio; l.splice(+a.dataset.i, 1); save(); paintQueueIfOpen(); return; }
      if (k === 'sleep') { if (sleepAt) { sleepAt = 0; toast('Sleep timer off'); } else { sleepAt = Date.now() + 30 * 60e3; toast('Pausing in 30 minutes'); } renderNP(); return; }
      if (k === 'follow') { const i = ST.artists.findIndex(x => x.id === ART.id); if (i >= 0) ST.artists.splice(i, 1); else ST.artists.unshift(ART); a.textContent = i >= 0 ? 'Follow' : 'Following'; save(); return; }
      if (k === 'save') { const i = ST.albums.findIndex(x => x.bid === ALB.bid); if (i >= 0) ST.albums.splice(i, 1); else ST.albums.unshift(ALB); a.innerHTML = ic(i >= 0 ? 'plus' : 'check'); toast(i >= 0 ? 'Removed from your library' : 'Added to your library'); save(); chrome(); return; }
      if (k === 'clearq') { location.hash = 'search'; return; }
      if (k === 'dlall') { const L = LISTS[a.dataset.k]; if (L) download(L.list); return; }
      if (k === 'dlretry') { const d = dlOf(a.dataset.id); if (d && d.music) download([d.music]); return; }
      if (k === 'dlx') { dlRemove(a.dataset.id); return; }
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
    const i = ST.liked.findIndex(x => x.id === tr.id);
    if (i >= 0) { ST.liked.splice(i, 1); toast('Removed from Liked songs'); } else { ST.liked.unshift(slim(tr)); toast('Added to Liked songs'); }
    save();
  }

  // scrubbing on the ray
  document.addEventListener('pointerdown', e => {
    const r = e.target.closest('[data-scrub]'); if (!r || !ST.cur) return;
    e.preventDefault(); r.classList.add('drag'); try { r.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
    const el = $('.el', r), m = media(), d = (m.duration && isFinite(m.duration) ? m.duration : ST.cur.d) || 0;
    const at = x => { const b = r.getBoundingClientRect(); return Math.max(0, Math.min(1, (x - b.left) / b.width)); };
    const mv = ev => { el.style.width = at(ev.clientX) * 100 + '%'; };
    const up = ev => { const p = at(ev.clientX); r.classList.remove('drag'); r.removeEventListener('pointermove', mv); r.removeEventListener('pointerup', up); r.removeEventListener('pointercancel', up); if (m.src) { m.currentTime = p * d; lastT = m.currentTime; } else { ST.t = p * d; } lastLine = -2; tick(true); };
    mv(e); r.addEventListener('pointermove', mv); r.addEventListener('pointerup', up); r.addEventListener('pointercancel', up);
  });
  // swipe the cover or the music bar sideways: left for the next song, right for the one before
  let hs = null;
  document.addEventListener('touchstart', e => {
    const box = e.target.closest('#np .stage:not(.vid), .mini .now.narrow');
    if (!box || e.target.closest('button') || !ST.cur) { hs = null; return; }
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
      setTimeout(() => { if (dx < 0) next(); else prev(true); els.forEach(el => { el.style.transition = ''; el.style.transform = ''; el.style.opacity = ''; }); }, 200);
    } else els.forEach(el => { el.style.transition = 'transform .4s var(--spring), opacity .3s'; el.style.transform = ''; el.style.opacity = ''; });
  }, { passive: true });
  let ms = null;
  document.addEventListener('touchstart', e => { ms = e.target.closest('.mini .now.narrow') && !e.target.closest('button') ? e.touches[0].clientY : null; }, { passive: true });
  document.addEventListener('touchend', e => { if (ms != null && e.changedTouches[0].clientY - ms > 36) hideMini(); ms = null; }, { passive: true });
  function hideMini() { if (playing()) media().pause(); document.body.classList.add('mini-off'); }
  au.addEventListener('play', () => document.body.classList.remove('mini-off'));
  // swipe down on Now Playing closes it
  let sy = null;
  document.addEventListener('touchstart', e => { if (e.target.closest('#np') && !e.target.closest('.lyw,.qs,[data-scrub],.vidbox')) sy = e.touches[0].clientY; }, { passive: true });
  document.addEventListener('touchend', e => { if (sy != null && e.changedTouches[0].clientY - sy > 90) closeNP(); sy = null; }, { passive: true });
  document.addEventListener('keydown', e => {
    if (e.target.closest('input')) return;
    if (e.code === 'Space') { e.preventDefault(); toggle(); }
    if (e.key === 'Escape') { if (document.body.classList.contains('sh-on')) closeSheet(); else closeNP(); }
  });
  // Android's Back: the sheet, then Now Playing, then the page before (MainActivity asks this first)
  window.GT_BACK = () => {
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
    closeNP(); closeSheet();
    if (!VF) {
      VF = document.createElement('iframe'); VF.id = 'vframe'; VF.title = 'genretube'; vfDepth = 0;
      VF.addEventListener('load', vfLoad); VF.src = 'home.html';
      document.body.appendChild(VF);
    }
    VMODE = true; document.body.classList.add('vmode');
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
    try { ST.t = au.currentTime || ST.t; localStorage.setItem(K, JSON.stringify(ST)); } catch (e) { /* full */ }
    au.pause(); location.href = url;
  }
  window.openVideo = id => toTop('watch.html?v=' + id);

  // back where you left off: the song, its place, the queue (paused until you press play)
  MST.push(location.hash || '#listen');
  render();
  if (ST.cur) { applyArt(); sync(); paintTimes(); }
})();
