/* genretube for Windows: Music. The phone's own Music page (p/music.html: Listen Now, Library, playlists, Replay, Sound,
   player styles, podcasts, radio, audiobooks and the rest) runs inside the desktop window (desk.js: sidebar, title bar,
   search, window buttons). This file joins the two and adds what only Windows has: the mini player (pill and card), the
   volume and the speaker to play on, the keyboard, and, once, moving the library the laptop's earlier Music kept. */
(function () {
  const mf = $('#mf'), GA = window.GTApp;
  const fw = () => { try { return mf.contentWindow; } catch (e) { return null; } };
  const M = () => { const w = fw(); return w && w.GTMusic; };
  const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };

  /* ---------- once: the laptop's earlier Music library (gt.desk.m*) joins the phone's (gt.music.v1) ---------- */
  (function move() {
    if (localStorage.getItem('gt.desk.mmoved')) return;
    const ST = get('gt.music.v1') || {}, meta = Object.assign({ t: {}, al: {}, ar: {}, sh: {} }, get('gt.desk.mmeta') || {});
    const list = k => (ST[k] = Array.isArray(ST[k]) ? ST[k] : []);
    const add = (k, x, key = 'id') => { if (x && x[key] && !list(k).some(y => y[key] === x[key])) ST[k].push(x); };
    (get('gt.desk.mliked') || []).forEach(id => add('liked', meta.t[id]));
    (get('gt.desk.mfol') || []).forEach(id => { const a = meta.ar[id]; if (a) add('artists', { id, n: a.t || a.n || '', th: a.th || '' }); });
    (get('gt.desk.msaved') || []).forEach(b => { const a = meta.al[b]; if (a) add('albums', Object.assign({}, a, { bid: b }), 'bid'); });
    (get('gt.desk.mshows') || []).forEach(b => { const s = meta.sh[b]; if (s) add('shows', { bid: b, t: s.t || '', th: s.th || '', by: ((s.a || [])[0] || {}).n || '' }, 'bid'); });
    (get('gt.desk.mrst') || []).forEach(x => add('stations', x));
    (get('gt.desk.mrecent') || []).forEach(x => add('recent', x));
    const plays = get('gt.desk.mplays') || {}; ST.plays = ST.plays || {};
    for (const id in plays) if (plays[id] && plays[id].tr && !ST.plays[id]) ST.plays[id] = { tr: plays[id].tr, n: plays[id].n || 1 };
    // the log: the phone keeps it newest first, with the song's title
    const log = (get('gt.desk.mlog') || []).slice().reverse().map(l => ({ id: l.id, t: ((plays[l.id] || {}).tr || meta.t[l.id] || {}).t || '', a: l.a || '', ai: l.ai || '', at: l.at, g: '' }));
    ST.log = log.concat(Array.isArray(ST.log) ? ST.log : []).sort((x, y) => y.at - x.at); ST.logv = 1;
    ST.pos = Object.assign({}, get('gt.desk.mpos') || {}, ST.pos || {});
    const days = (get('gt.desk.mhour') || {}).days || {}; ST.days = ST.days || {};
    for (const d in days) ST.days[d] = Math.max(ST.days[d] || 0, days[d]);
    // songs marked Not for me, and the repeat setting (the same numbers: 1 all, 2 this song)
    ST.no = [...new Set([...(Array.isArray(ST.no) ? ST.no : []), ...((get('gt.desk.mhour') || {}).no || [])])].slice(-500);
    // what was playing, paused where it was
    const n = get('gt.desk.mnow');
    if (!ST.cur && n && Array.isArray(n.q) && n.q[n.i || 0]) { ST.cur = n.q[n.i || 0]; ST.queue = n.q.slice((n.i || 0) + 1, (n.i || 0) + 60); ST.t = n.t || 0; ST.from = n.from || ''; }
    if (n && n.rep && !ST.rep) ST.rep = n.rep;
    put('gt.music.v1', ST);
    localStorage.setItem('gt.desk.mmoved', '1');
  })();

  /* ---------- places: the sidebar's keys and the phone page's routes ---------- */
  const toPhone = h => {
    h = String(h || '').replace(/^#/, ''); const [k, ...r] = h.split('/'), a = r.join('/');
    const map = { '': 'listen', s: a ? 'search/' + a : 'search', pods: 'podcasts', radio: 'radio', books: 'books', stats: 'stats', ar: 'artist/' + a, al: 'album/' + a,
      lib: a ? ({ liked: 'liked', recent: 'recent', pls: 'pls', albums: 'albums', artists: 'artists', dl: 'downloads' }[a] || 'library') : 'library' };
    return k in map ? map[k] : h;
  };
  const deskKey = h => ({ listen: 'm-', search: 'm-s', library: 'm-lib', albums: 'm-lib', artists: 'm-lib', liked: 'm-lib/liked', recent: 'm-lib/recent', pls: 'm-lib/pls', pl: 'm-lib/pls',
    podcasts: 'm-pods', show: 'm-pods', radio: 'm-radio', books: 'm-books', book: 'm-books', stats: 'm-stats', studio: 'm-studio' })[String(h || '').replace(/^#/, '').split('/')[0].replace(/^st-.*/, 'studio') || 'listen'] || '';
  window.mNav = k => {
    const m = M(), w = fw(); if (!w) return;
    if (k === 'set') { if (m) m.settings(); return; }
    if (m && m.isNP()) m.closeNP();
    w.location.hash = toPhone(k);
  };
  addEventListener('hashchange', () => { const w = fw(); if (w && location.hash) w.location.hash = toPhone(location.hash); });
  // desk.js's Back asks the page first: Music's own back (a sheet, Now Playing, then the page before)
  window.onBack = () => { const m = M(); if (m) m.back(); return true; };

  /* ---------- the phone page asks the window for things (window.GT_DESK inside it) ---------- */
  const DK = window.gtDesk = {
    // a video page: the window opens it on the Video side (main.js), and the song pauses when the video plays
    video: url => { location.href = String(url).replace(/^\/?p\//, ''); },
    // the Windows-only buttons in the phone's player bar
    bar: () => `<button data-a="dk-pill" aria-label="Mini player" data-tip="Mini player">${I('M3.5 6.5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2zM12.5 12.5h6v5h-6z')}</button>`
      + (CANOUT ? `<button data-a="dk-out" aria-label="Play on" data-tip="Play on">${I('M4 5.5h16v10H4zM9 19.5h6M12 15.5v4')}</button>` : '')
      + `<span class="dkvol"><button data-a="dk-mute" aria-label="Mute" data-tip="Mute" data-key="M">${I(VOL.v ? 'M4 9.5h3l4-3.5v12l-4-3.5H4zM15 9a4 4 0 0 1 0 6M17.6 6.5a7.5 7.5 0 0 1 0 11' : 'M4 9.5h3l4-3.5v12l-4-3.5H4zM15.5 9.5l5 5M20.5 9.5l-5 5')}</button><input type="range" min="0" max="100" value="${VOL.v}" aria-label="Volume" data-dkvol></span>`,
    act: (k, el) => {
      if (k === 'pill') openPill();
      else if (k === 'mute') { setVol(VOL.v ? 0 : VOL.last || 80); }
      else if (k === 'out') pickOut(el);
    },
    vol: v => { if (v != null) setVol(v); return VOL.v; },   // from the phone, too (gt-sync.js)
  };

  /* ---------- volume (gt.desk.mvol) and the speaker it plays on (gt.desk.mout) ---------- */
  const VOL = Object.assign({ v: 80, last: 80 }, get('gt.desk.mvol') || {});
  const media = () => { const m = M(); return m && m.media(); };
  const applyVol = () => { const a = media(); if (a) a.volume = Math.pow(VOL.v / 100, 1.6); };
  function setVol(v) {
    v = Math.max(0, Math.min(100, Math.round(v))); if (v) VOL.last = v; VOL.v = v; put('gt.desk.mvol', VOL); applyVol();
    const d = fw() && fw().document; if (!d) return;
    d.querySelectorAll('[data-dkvol]').forEach(x => { x.value = v; x.style.setProperty('--p', v + '%'); });
    d.querySelectorAll('[data-a="dk-mute"]').forEach(b => { b.innerHTML = I(v ? 'M4 9.5h3l4-3.5v12l-4-3.5H4zM15 9a4 4 0 0 1 0 6M17.6 6.5a7.5 7.5 0 0 1 0 11' : 'M4 9.5h3l4-3.5v12l-4-3.5H4zM15.5 9.5l5 5M20.5 9.5l-5 5'); b.setAttribute('aria-label', v ? 'Mute' : 'Unmute'); });
  }
  const CANOUT = 'setSinkId' in HTMLMediaElement.prototype && !!(navigator.mediaDevices && navigator.mediaDevices.enumerateDevices);
  let OUT = (CANOUT && get('gt.desk.mout')) || '';
  const sinkTo = id => { const a = media(); return a && a.setSinkId ? a.setSinkId(id) : Promise.resolve(); };
  async function outs() {
    const l = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audiooutput' && d.deviceId !== 'communications');
    let n = 0; const def = d => !d.deviceId || d.deviceId === 'default';
    return l.map(d => ({ id: def(d) ? '' : d.deviceId, n: def(d) ? 'Default speaker' : (d.label || '').replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)$/i, '') || 'Speaker ' + ++n }));
  }
  function pickOut(el) {
    const r = el.getBoundingClientRect(), o = mf.getBoundingClientRect();
    outs().then(l => openMenu(`<div class="mh">Play on</div>` + l.map((d, i) => `<button data-a="${i}">${d.id === OUT ? I(P.check) : '<svg></svg>'}${esc(d.n)}</button>`).join(''), o.left + r.right - 236, o.top + r.top - 8,
      k => { const d = l[+k]; if (!d) return; sinkTo(d.id).then(() => { OUT = d.id; put('gt.desk.mout', OUT); toast('Playing on ' + d.n); }).catch(() => toast('That speaker could not be used')); }));
  }

  /* ---------- the keyboard: the same keys on the window and inside the page ---------- */
  function keys(e) {
    const ae = e.target, typing = ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName) && ae.type !== 'range';
    if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); $('.back').click(); return; }
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
    const m = M(), k = e.key; if (!m) return;
    if (k === '/') { e.preventDefault(); $('#q').focus(); }
    else if (k === 'k' || k === 'K' && !e.shiftKey) { e.preventDefault(); m.toggle(); }
    else if (k === 'N' && e.shiftKey) m.next(); else if (k === 'P' && e.shiftKey) m.prev(true);
    else if (k === 'ArrowRight' || k === 'ArrowLeft') { const a = media(); if (a && a.src && !(m.cur() || {}).live) { e.preventDefault(); m.seek(Math.max(0, a.currentTime + (k === 'ArrowRight' ? 5 : -5))); } }
    else if (k === 'ArrowUp' || k === 'ArrowDown') { if (m.isNP()) { e.preventDefault(); setVol(VOL.v + (k === 'ArrowUp' ? 5 : -5)); } }
    else if (k === 'm' || k === 'M') setVol(VOL.v ? 0 : VOL.last || 80);
  }
  addEventListener('keydown', e => { if (e.target === $('#q')) return; if (e.key === ' ' && !/^(INPUT|TEXTAREA|BUTTON)$/.test(e.target.tagName)) { e.preventDefault(); const m = M(); if (m) m.toggle(); return; } keys(e); });

  /* ---------- the page inside: joined to the window each time it loads ---------- */
  mf.addEventListener('load', () => {
    const w = fw(); if (!w) return; const d = w.document;
    w.addEventListener('keydown', keys);
    w.addEventListener('mouseup', e => { if (e.button === 3) { e.preventDefault(); $('.back').click(); } });
    // the title bar turns to glass once the page scrolls under it
    w.addEventListener('scroll', () => $('#tb').classList.toggle('solid', w.scrollY > 40), { passive: true });
    // the sidebar shows where you are; the search box shows what you searched
    const mark = () => { const h = w.location.hash; d.documentElement.dataset.dkr = h.slice(1).split('/')[0] || 'listen'; window.navOn && navOn(deskKey(h)); const s = /^#search\/(.+)/.exec(h); if (document.activeElement !== $('#q')) $('#q').value = s ? decodeURIComponent(s[1]) : '';
      if (h === '#search' && mark.was !== h) $('#q').focus();   // Search: the title bar's box is the page's box
      mark.was = h; };
    w.addEventListener('hashchange', mark); mark();
    // links to the rest of genretube (a video, Home) open on the Video side
    d.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href]'); if (!a) return; const h = a.getAttribute('href') || '';
      if (/^(\/|\.\/)?(watch|home|shorts|index|feed|genres|following|you|settings)\.html/.test(h)) { e.preventDefault(); e.stopPropagation(); DK.video(h); } }, true);
    d.addEventListener('input', e => { if (e.target.matches && e.target.matches('[data-dkvol]')) setVol(+e.target.value); });
    // the volume and the speaker follow the player whenever it loads a new song
    d.addEventListener('loadstart', () => { applyVol(); if (OUT) sinkTo(OUT).catch(() => { OUT = ''; }); }, true);
    applyVol(); if (OUT) sinkTo(OUT).catch(() => { OUT = ''; });
    setVol(VOL.v);
    // the card: closing Now Playing makes it small again
    new w.MutationObserver(() => { if (CARD && !d.body.classList.contains('npo')) GA.miniMode('pill'); }).observe(d.body, { attributes: true, attributeFilter: ['class'] });
  });
  mf.src = 'p/music.html?desk=1#' + toPhone(location.hash);

  /* ---------- the mini player: the pill (its own window) and the card (this window, shrunk) ---------- */
  let CARD = false;
  function openPill() { const m = M(); if (m && m.isNP()) m.closeNP(); push(true); GA && GA.miniMode && GA.miniMode('pill'); }
  let sent = '', sentAt = 0;
  // what the pill shows: {t title, a artist, th picture, on playing, line the sung line, secs its length, p progress, live}
  function push(force) {
    if (!GA || !GA.mstate) return;
    const m = M(); if (!m) return; const c = m.cur(); if (!c || !c.id) return;
    const a = media(), t = a ? a.currentTime || 0 : 0;
    m.getLyrics();
    const L = m.lyr(); let k = -1;
    if (L && L.id === c.id && L.synced && Array.isArray(L.lines)) for (let i = 0; i < L.lines.length; i++) { if (L.lines[i][0] != null && L.lines[i][0] <= t + .25) k = i; else if (L.lines[i][0] > t + .25) break; }
    const line = k >= 0 ? String(m.lineText(L.lines[k]) || '') : '', nx = k >= 0 && L.lines[k + 1] ? L.lines[k + 1][0] - t : 4;
    const live = c.kind === 'radio', d = (a && isFinite(a.duration) && a.duration) || c.d || 0;
    const st = { t: c.t || '', a: (c.a || []).map(x => x.n).filter(Boolean).join(', ') || (c.sh && c.sh.n) || '', th: m.art(c) || '', on: !!m.playing(), line, secs: Math.max(1, nx), live, p: live || !d ? 0 : Math.min(1, t / d) };
    const key = [st.t, st.a, st.th, st.on, st.line, st.live].join('|');
    if (!force && key === sent && Date.now() - sentAt < 1000) return;
    sent = key; sentAt = Date.now(); GA.mstate(st);
  }
  /* ---------- Windows' own media controls: the keyboard's media keys, the volume panel, the lock screen ---------- */
  let msKey = '';
  setInterval(() => {
    const m = M(), w = fw(); if (!m || !w || !w.navigator || !w.navigator.mediaSession) return;
    const c = m.cur(); if (!c || !c.id) return;
    const ms = w.navigator.mediaSession, th = m.art(c) || '', k = [c.id, c.t, th].join('|');
    if (k !== msKey) {
      msKey = k;
      try {
        const al = typeof c.al === 'string' ? c.al : (c.al && (c.al.n || c.al.t)) || '';
        ms.metadata = new w.MediaMetadata({ title: c.t || '', artist: (c.a || []).map(x => x.n).filter(Boolean).join(', ') || (c.sh && c.sh.n) || '', album: al,
          artwork: th ? [{ src: new URL(th, w.location.href).href, sizes: '512x512' }] : [] });
        [['play', () => { if (!m.playing()) m.toggle(); }], ['pause', () => { if (m.playing()) m.toggle(); }], ['nexttrack', () => m.next()], ['previoustrack', () => m.prev(true)]]
          .forEach(([a, f]) => { try { ms.setActionHandler(a, f); } catch (e) { } });
      } catch (e) { }
    }
    ms.playbackState = m.playing() ? 'playing' : 'paused';
  }, 1000);
  if (GA && GA.miniMode) {
    setInterval(push, 250);   // only sends when something changed, or once a second for the progress line
    // the pill's buttons
    window.gtMini = cmd => { const m = M(); if (!m) return; if (cmd === 'pp') m.toggle(); else if (cmd === 'next') m.next(); else if (cmd === 'prev') m.prev(true); setTimeout(() => push(true), 60); };
    // a video started: one sound at a time
    window.gtPauseForVideo = () => { const m = M(); if (m && m.playing()) m.toggle(); };
    GA.onMiniMode(mode => {
      CARD = mode === 'card';
      document.documentElement.classList.toggle('appcard', CARD);
      try { fw().document.documentElement.classList.toggle('card', CARD); } catch (e) { }   // the page lays Now Playing out for the card
      const m = M(); if (!m) return;
      if (CARD) m.openNP(); else if (mode === 'off' && m.isNP()) m.closeNP();
    });
    // the card's own buttons, on hover: the small player, back to genretube; dragging its top moves it
    const mcw = $('#mcw');
    mcw.innerHTML = `<button data-c="pill" aria-label="Small player" data-tip="Small player" data-tip-down>${I('M19.5 10H14V4.5M4.5 14H10v5.5M14 10l5.5-5.5M10 14l-5.5 5.5')}</button>`
      + `<button data-c="back" aria-label="Back to genretube" data-tip="Back to genretube" data-tip-down>${I('M9 15H4v-5M4 15l7-7M14 5h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-1')}</button>`;
    mcw.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) GA.miniMode(b.dataset.c); });
    mcw.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('button')) return;
      const p = GA.cardPos(); if (!p) return;
      const sx = e.screenX, sy = e.screenY; let moved = false;
      mcw.setPointerCapture(e.pointerId);
      const mv = ev => { const dx = ev.screenX - sx, dy = ev.screenY - sy; if (!moved && Math.abs(dx) + Math.abs(dy) < 4) return; moved = true; GA.cardMove(p.x + dx, p.y + dy); };
      const up = () => { mcw.removeEventListener('pointermove', mv); mcw.removeEventListener('pointerup', up); if (moved) GA.cardSnap(); };
      mcw.addEventListener('pointermove', mv); mcw.addEventListener('pointerup', up);
    });
  }
})();
