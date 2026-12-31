'use strict';
/* genretube Music: Get started (24 Dec). The first time Music opens with nothing played or followed, it asks which genres
   and artists you're into, like Video's welcome. Both steps can be skipped. Picks go into the same lists Music's own
   Follow buttons fill (ST.genres, ST.artists), which Listen Now already builds from; nothing else in Music changes.
   Open again any time at music.html#start (Listen Now shows a link while it is still empty). */
(function () {
  const M = window.GTMusic; if (!M || !M.page) return;
  const { ST, save, j, enc, esc, ic, toast } = M;
  const FLAG = 'gt.music.start';
  const flag = () => { try { return localStorage.getItem(FLAG); } catch (e) { return 'x'; } };
  const setFlag = v => { try { localStorage.setItem(FLAG, v); } catch (e) { } };
  const empty = () => !Object.keys(ST.plays || {}).length && !(ST.artists || []).length && !(ST.genres || []).length && !(ST.recent || []).length;
  // the genre tiles' pictures: the same store Browse fills, so each is fetched once for both
  const CART = (() => { try { return JSON.parse(localStorage.getItem('gt.music.catart') || '{}') || {}; } catch (e) { return {}; } })();
  // Browse's colour: YouTube Music's tile colour, darker, so white text reads on it
  const argb = n => { if (n == null) return '#26262a'; n = n >>> 0; const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255; return `rgb(${Math.round(r * .62)},${Math.round(g * .62)},${Math.round(b * .62)})`; };
  // YouTube Music lists a country's genres A to Z, so local languages crowd the top. The sounds people know everywhere
  // come first, in this order; the country's languages and local music get their own group after
  const WORLD = ['pop', 'hip-hop', 'rock', 'indie & alternative', 'dance & electronic', 'r&b & soul', 'latin', 'k-pop', 'j-pop', 'jazz', 'classical', 'metal',
    'folk & acoustic', 'country & americana', 'reggae & caribbean', 'african', 'arabic', 'blues', 'soundtracks & musicals', 'christian & gospel', 'decades', 'family'];
  const wi = n => WORLD.indexOf(String(n).toLowerCase());

  const S = { step: 1, cats: null, g: new Map(), a: new Map(), s: new Map(), sugg: null, ssug: null, q: '', sq: '' };
  ST.genres.forEach(g => S.g.set(g.n, g)); ST.artists.forEach(a => S.a.set(a.id, a));
  const known = new Map();   // id -> artist, so a tap can save the whole thing
  ST.artists.forEach(a => known.set(a.id, a));

  function page(tok, main) {
    main.classList.add('ms8');
    (S.step === 1 ? step1 : S.step === 2 ? step2 : step3)(tok, main);
  }
  const bar = () => `<div class="ms-bar">${S.step > 1 ? `<button class="ms-tx ms-bk press" data-ms="back" aria-label="Back">${ic('chevL')}</button>` : '<span></span>'}
    <div class="ms-dots" aria-label="Step ${S.step} of 3">${[1, 2, 3].map(i => `<i${i <= S.step ? ' class="on"' : ''}></i>`).join('')}</div>
    <button class="ms-tx press" data-ms="skip">Skip</button></div>`;
  const tick = `<i class="ms-ck">${ic('check')}</i>`;

  /* ---------- step 1: genres, as Browse's tiles ---------- */
  function tile(x) {
    const ck = (x.bid || '') + '|' + (x.p || '');
    return `<button class="cat press ms-cat" data-msg="${esc(x.n)}" data-cat="${esc(ck)}" aria-pressed="${S.g.has(x.n)}" style="--c:${argb(x.c)}">${CART[ck] ? `<img src="${esc(CART[ck])}" alt="" loading="lazy">` : ''}<b>${esc(x.n)}</b>${tick}</button>`;
  }
  async function step1(tok, main) {
    const sk = n => Array.from({ length: n }, () => '<div class="skl" style="aspect-ratio:16/10"></div>').join('');
    main.innerHTML = `${bar()}<div class="ms-top"><h1>What do you listen to?</h1><p class="ms-sub">Pick a few genres and Listen Now starts from them.</p></div>
      <div id="msg1"><div class="cats ms-cats">${sk(8)}</div></div>
      <div class="ms-foot"><button class="pill w press ms-go" data-ms="next">Next<span id="msn">${S.g.size ? ' · ' + S.g.size : ''}</span></button></div>`;
    try {
      if (!S.cats) { const C = await j('/api/m/categories'); const sec = C.find(s => /genre/i.test(s.title)) || C[1] || C[0]; S.cats = ((sec && sec.items) || []).filter(x => x.n); }
      if (!M.live(tok)) return;
      const world = S.cats.filter(x => wi(x.n) >= 0).sort((a, b) => wi(a.n) - wi(b.n)), local = S.cats.filter(x => wi(x.n) < 0);
      main.querySelector('#msg1').innerHTML = `<div class="cats ms-cats">${world.map(tile).join('')}</div>`
        + (local.length ? `<h3 class="ms-h">Languages and local</h3><div class="cats ms-cats">${local.map(tile).join('')}</div>` : '');
      tileArt(main, tok);
    } catch (e) { if (M.live(tok)) main.querySelector('#msg1').innerHTML = `<p class="ms-sub">Genres could not load. You can skip this and pick later.</p>`; }
  }
  // Browse's way: each tile's picture is the first cover on that genre's page, fetched as the tile comes into view
  function tileArt(main, tok) {
    const q = []; let busy = 0;
    const pump = () => { while (busy < 3 && q.length) { const el = q.shift(), ck = el.dataset.cat, [b, p] = ck.split('|'); busy++;
      j(`/api/m/category?b=${enc(b)}&p=${enc(p || '')}`).then(C => {
        const it = (C.shelves || []).flatMap(s => s.items).find(x => x.th && !x.wide && x.kind !== 'artist'); if (!it) return;
        CART[ck] = it.th.replace(/=w\d+-h\d+/, '=w240-h240');
        try { localStorage.setItem('gt.music.catart', JSON.stringify(CART)); } catch (e) { /* full */ }
        if (M.live(tok) && !el.querySelector('img')) el.insertAdjacentHTML('afterbegin', `<img src="${esc(CART[ck])}" alt="" class="fadein">`);
      }).catch(() => { }).finally(() => { busy--; pump(); }); } };
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); q.push(e.target); pump(); } }), { rootMargin: '300px' });
    main.querySelectorAll('.ms-cat').forEach(e => { if (!e.querySelector('img')) io.observe(e); });
  }

  /* ---------- step 2: artists, from your genres or a search ---------- */
  function face(x) {
    return `<button class="ms-face press" data-msa="${esc(x.id)}" aria-pressed="${S.a.has(x.id)}"><span class="ms-av${x.th ? '' : ' skl'}">${x.th ? `<img src="${esc(x.th)}" alt="" loading="lazy">` : ''}${tick}</span><b>${esc(x.n)}</b></button>`;
  }
  const sq = u => String(u || '').replace(/=w\d+-h\d+[^/]*$/, '=w240-h240-p-l90-rj');
  function step2(tok, main) {
    main.innerHTML = `${bar()}<div class="ms-top"><h1>Artists you love?</h1><p class="ms-sub">Pick a few, or search for anyone.</p></div>
      <label class="ms-find">${ic('search')}<input id="msq" type="search" placeholder="Search artists" value="${esc(S.q)}" autocomplete="off" spellcheck="false"></label>
      <div id="msres"></div>
      <div id="mssw"><h3 class="ms-h">${S.g.size ? 'From your genres' : 'Popular now'}</h3><div class="ms-faces" id="mssug">${Array.from({ length: 12 }, () => '<div class="ms-face"><span class="ms-av skl"></span><b class="skl ms-bl"></b></div>').join('')}</div></div>
      <div class="ms-foot"><button class="pill w press ms-go" data-ms="next">Next<span id="msn">${S.a.size ? ' · ' + S.a.size : ''}</span></button></div>`;
    const q = main.querySelector('#msq'); let t = 0;
    q.addEventListener('input', () => { clearTimeout(t); S.q = q.value; t = setTimeout(() => search(tok, main), 280); });
    if (S.q) search(tok, main);
    suggest(tok, main);
  }
  async function search(tok, main) {
    const box = main.querySelector('#msres'), v = S.q.trim(); if (!box) return;
    const sw = main.querySelector('#mssw');
    if (!v) { box.innerHTML = ''; if (sw) sw.hidden = false; return; }
    try {
      const R = await j(`/api/m/search?q=${enc(v)}&f=artists`); if (!M.live(tok) || S.q.trim() !== v) return;
      const L = (R.artists || []).filter(x => x.bid).slice(0, 12).map(x => ({ id: x.bid, n: x.t, th: sq(x.th) }));
      L.forEach(x => known.set(x.id, x));
      box.innerHTML = L.length ? `<div class="ms-faces">${L.map(face).join('')}</div>` : `<p class="ms-sub ms-none">No artist called that. Try another spelling.</p>`;
      if (sw) sw.hidden = true;   // the search is what you're looking at; the suggestions come back when it's cleared
    } catch (e) { if (M.live(tok)) box.innerHTML = `<p class="ms-sub ms-none">Search did not work. ${M.because(e)}</p>`; }
  }
  async function suggest(tok, main) {
    const key = [...S.g.keys()].join('|');
    if (!S.sugg || S.sugg.key !== key) {
      // the artists behind each genre's songs and albums (not playlists: those name whoever made the list),
      // taking turns across your genres so one genre doesn't fill the page
      const gs = [...S.g.values()].slice(0, 5);
      const pages = await Promise.all((gs.length ? gs : [null]).map(g => (g ? (g.bid ? j(`/api/m/category?b=${enc(g.bid)}&p=${enc(g.p || '')}`) : j('/api/m/mood?p=' + enc(g.p || ''))) : j('/api/m/home')).catch(() => null)));
      const per = pages.map(C => { const c = new Map();
        for (const s of (C && C.shelves) || []) for (const x of s.items || []) {
          if (x.kind === 'artist' && x.bid) { const e = c.get(x.bid) || { id: x.bid, n: x.t, th: sq(x.th), w: 0 }; e.w += 3; c.set(x.bid, e); continue; }
          if (!/^(song|album|video|single|ep)$/.test(x.kind || '')) continue;
          const a = (x.a || [])[0]; if (!a || !a.id || !/^UC/.test(a.id)) continue;
          const e = c.get(a.id) || { id: a.id, n: a.n, th: '', w: 0 }; e.w += x.kind === 'album' ? 2 : 1; c.set(a.id, e); }
        return [...c.values()].sort((x, y) => y.w - x.w); });
      const by = new Map();
      for (let i = 0; by.size < 24 && per.some(p => p.length > i); i++) per.forEach(p => { const x = p[i]; if (x && by.size < 24 && !by.has(x.id)) by.set(x.id, x); });
      S.sugg = { key, list: [...by.values()] };
    }
    if (!M.live(tok)) return;
    const el = main.querySelector('#mssug'); if (!el) return;
    const L = S.sugg.list; L.forEach(x => known.set(x.id, x));
    if (!L.length) { main.querySelector('#mssw').innerHTML = `<p class="ms-sub ms-none">Search for an artist above.</p>`; return; }
    el.innerHTML = L.map(face).join('');
    // songs name the artist without a picture: each one's own page has it
    const need = L.filter(x => !x.th); let busy = 0;
    const pump = () => { while (busy < 4 && need.length) { const x = need.shift(); busy++;
      j('/api/m/artist/' + x.id).then(A => { x.th = sq(A.th || A.hero); if (!x.th || !M.live(tok)) return;
        const b = main.querySelector(`#mssug [data-msa="${CSS.escape(x.id)}"] .ms-av`); if (b) { b.classList.remove('skl'); b.insertAdjacentHTML('afterbegin', `<img src="${esc(x.th)}" alt="" class="fadein">`); } })
        .catch(() => { }).finally(() => { busy--; pump(); }); } };
    pump();
  }

  /* ---------- step 3: songs, for someone with no genre or artist in mind ---------- */
  function srow(x) {
    return `<button class="ms-song press" data-mss="${esc(x.id)}" aria-pressed="${S.s.has(x.id)}"><span class="ms-cv">${M.art(x) ? `<img src="${esc(M.art(x))}" alt="" loading="lazy">` : ''}</span><span class="ms-st2"><b class="one">${esc(x.t)}</b><em class="one">${esc(M.an(x))}</em></span>${tick}</button>`;
  }
  const songs = new Map();   // id -> song
  const REUP = /slowed|sped up|reverb|nightcore|\b8d\b|lofi|lo-fi|bass boosted/i;   // re-uploads, not the song itself
  function step3(tok, main) {
    main.innerHTML = `${bar()}<div class="ms-top"><h1>Songs you love?</h1><p class="ms-sub">Not into one genre or artist? Pick songs instead. They go into Liked songs, and their artists shape Listen Now.</p></div>
      <label class="ms-find">${ic('search')}<input id="msq" type="search" placeholder="Search songs" value="${esc(S.sq)}" autocomplete="off" spellcheck="false"></label>
      <div id="msres"></div>
      <div id="mssw"><h3 class="ms-h">${S.a.size || S.g.size ? 'From your picks' : 'Popular now'}</h3><div class="ms-songs" id="mssug">${Array.from({ length: 8 }, () => '<div class="ms-song"><span class="ms-cv skl"></span><span class="ms-st2"><b class="skl ms-bl"></b></span></div>').join('')}</div></div>
      <div class="ms-foot"><button class="pill w press ms-go" data-ms="done">Build Listen Now<span id="msn">${S.s.size ? ' · ' + S.s.size : ''}</span></button></div>`;
    const q = main.querySelector('#msq'); let t = 0;
    q.addEventListener('input', () => { clearTimeout(t); S.sq = q.value; t = setTimeout(() => ssearch(tok, main), 280); });
    if (S.sq) ssearch(tok, main);
    ssuggest(tok, main);
  }
  async function ssearch(tok, main) {
    const box = main.querySelector('#msres'), v = S.sq.trim(), sw = main.querySelector('#mssw'); if (!box) return;
    if (!v) { box.innerHTML = ''; if (sw) sw.hidden = false; return; }
    try {
      const R = await j(`/api/m/search?q=${enc(v)}&f=songs`); if (!M.live(tok) || S.sq.trim() !== v) return;
      const L = (R.songs || []).filter(M.playable).slice(0, 12); L.forEach(x => songs.set(x.id, x));
      box.innerHTML = L.length ? `<div class="ms-songs">${L.map(srow).join('')}</div>` : `<p class="ms-sub ms-none">No song called that. Try another spelling.</p>`;
      if (sw) sw.hidden = true;
    } catch (e) { if (M.live(tok)) box.innerHTML = `<p class="ms-sub ms-none">Search did not work. ${M.because(e)}</p>`; }
  }
  async function ssuggest(tok, main) {
    const key = [...S.a.keys(), ...S.g.keys()].join('|');
    if (!S.ssug || S.ssug.key !== key) {
      // your artists' best-known songs, then your genres' songs; with nothing picked, what's on Music's home
      const as = [...S.a.values()].slice(0, 6), gs = [...S.g.values()].slice(0, 4);
      const [A, G] = await Promise.all([
        Promise.all(as.map(a => j('/api/m/artist/' + a.id).then(r => (r.top || r.songs || []).slice(0, 4)).catch(() => []))),
        Promise.all((gs.length || as.length ? gs : [null]).map(g => (g ? (g.bid ? j(`/api/m/category?b=${enc(g.bid)}&p=${enc(g.p || '')}`) : j('/api/m/mood?p=' + enc(g.p || ''))) : j('/api/m/home'))
          .then(C => (C.shelves || []).flatMap(s => s.items || []).filter(x => x.kind === 'song').slice(0, 8)).catch(() => [])))]);
      const lists = A.concat(G).map(l => l.filter(x => M.playable(x) && !REUP.test(x.t || ''))), by = new Map();
      for (let i = 0; by.size < 24 && lists.some(l => l.length > i); i++) lists.forEach(l => { const x = l[i]; if (x && by.size < 24 && !by.has(x.id)) by.set(x.id, x); });
      S.ssug = { key, list: [...by.values()] };
    }
    if (!M.live(tok)) return;
    const el = main.querySelector('#mssug'); if (!el) return;
    S.ssug.list.forEach(x => songs.set(x.id, x));
    if (!S.ssug.list.length) { main.querySelector('#mssw').innerHTML = `<p class="ms-sub ms-none">Search for a song above.</p>`; return; }
    el.innerHTML = S.ssug.list.map(srow).join('');
  }

  /* ---------- taps ---------- */
  function finish(how) {
    setFlag(how);
    if (how === 'done') {
      const G = [...S.g.values()], A = [...S.a.values()], T = [...S.s.values()];
      // a picked song: into Liked songs, and its artist joins the ones Listen Now is made from
      for (const x of T.reverse()) {
        if (!ST.liked.some(y => y.id === x.id)) ST.liked.unshift(M.slim(x));
        const a = (x.a || [])[0];
        if (a && a.id && /^UC/.test(a.id) && !S.a.has(a.id) && !A.some(y => y.id === a.id)) A.push({ id: a.id, n: a.n, th: '' });
      }
      ST.genres = G.concat(ST.genres.filter(g => !S.g.has(g.n)));
      ST.artists = A.concat(ST.artists.filter(a => !S.a.has(a.id)));
      save(); if (M.resetHour) M.resetHour();
      if (G.length || A.length || T.length) toast('Listen Now starts from your picks');
    }
    S.step = 1; S.q = ''; S.sq = '';
    location.hash = '#listen';
  }
  const count = n => { const c = document.getElementById('msn'); if (c) c.textContent = n ? ' · ' + n : ''; };
  document.addEventListener('click', e => {
    if (!document.querySelector('.ms8')) return;
    const g = e.target.closest('[data-msg]');
    if (g) { const n = g.dataset.msg, x = S.cats.find(c => c.n === n); if (S.g.has(n)) S.g.delete(n); else S.g.set(n, { n: x.n, bid: x.bid || '', p: x.p || '' });
      g.setAttribute('aria-pressed', S.g.has(n)); count(S.g.size); return; }
    const a = e.target.closest('[data-msa]');
    if (a) { const id = a.dataset.msa, x = known.get(id); if (S.a.has(id)) S.a.delete(id); else if (x) S.a.set(id, { id: x.id, n: x.n, th: x.th || '' });
      document.querySelectorAll(`[data-msa="${CSS.escape(id)}"]`).forEach(b => b.setAttribute('aria-pressed', S.a.has(id))); count(S.a.size); return; }
    const s = e.target.closest('[data-mss]');
    if (s) { const id = s.dataset.mss, x = songs.get(id); if (S.s.has(id)) S.s.delete(id); else if (x) S.s.set(id, x);
      document.querySelectorAll(`[data-mss="${CSS.escape(id)}"]`).forEach(b => b.setAttribute('aria-pressed', S.s.has(id))); count(S.s.size); return; }
    const b = e.target.closest('[data-ms]'); if (!b) return;
    const k = b.dataset.ms;
    if (k === 'next') { S.step = Math.min(3, S.step + 1); M.render(); }
    else if (k === 'back') { S.step = Math.max(1, S.step - 1); M.render(); }
    else if (k === 'skip') finish(S.step > 1 && (S.g.size || S.a.size || S.s.size) ? 'done' : 'skipped');
    else if (k === 'done') finish('done');
  });

  /* ---------- your genres, any time: every genre as a tile, the ones you follow ticked; a tap adds or removes one ---------- */
  const has = n => ST.genres.some(g => g.n === n);
  const gtile = x => { const ck = (x.bid || '') + '|' + (x.p || ''), im = CART[ck] || x.th;
    return `<button class="cat press ms-cat" data-mge="${esc(x.n)}" data-cat="${esc(ck)}" aria-pressed="${has(x.n)}" style="--c:${argb(x.c)}">${im ? `<img src="${esc(im)}" alt="" loading="lazy">` : ''}<b>${esc(x.n)}</b>${tick}</button>`; };
  const gline = () => ST.genres.length ? `You follow ${ST.genres.length}. Tap to add or remove; Listen Now follows along.` : 'Tap the ones you like and Listen Now fills with them.';
  const gknown = new Map();
  async function genresPage(tok, main) {
    main.innerHTML = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#" data-a="back" aria-label="Back">${ic('chevL')}</a></div>
      <div class="ms-top"><h1>Your genres</h1><p class="ms-sub" id="msgl">${gline()}</p></div>
      <div id="msg1"><div class="cats ms-cats">${Array.from({ length: 8 }, () => '<div class="skl" style="aspect-ratio:16/10"></div>').join('')}</div></div>`;
    let C = []; try { C = await j('/api/m/categories'); } catch (e) { C = []; }
    if (!M.live(tok)) return;
    const sec = C.find(s => /genre/i.test(s.title)) || C[1] || C[0], all = ((sec && sec.items) || []).filter(x => x.n), moods = C.filter(s => s !== sec).flatMap(s => s.items || []).filter(x => x.n && !all.some(y => y.n === x.n));
    const lists = [all.filter(x => wi(x.n) >= 0).sort((a, b) => wi(a.n) - wi(b.n)), moods, all.filter(x => wi(x.n) < 0)], names = new Set(lists.flat().map(x => x.n));
    // one you followed that isn't on YouTube Music's list for your country keeps its tile, so it can be taken off too
    const more = ST.genres.filter(g => !names.has(g.n)).map(g => Object.assign({}, g));
    lists.flat().concat(more).forEach(x => gknown.set(x.n, x));
    const grp = (h, l) => l.length ? `${h ? `<h3 class="ms-h">${h}</h3>` : ''}<div class="cats ms-cats">${l.map(gtile).join('')}</div>` : '';
    main.querySelector('#msg1').innerHTML = grp('', more.concat(lists[0])) + grp('Moods', lists[1]) + grp('Languages and local', lists[2])
      || '<p class="ms-sub">Genres could not load. Check your connection and open this again.</p>';
    tileArt(main, tok);
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-mge]'); if (!b) return;
    const n = b.dataset.mge, x = gknown.get(n), i = ST.genres.findIndex(g => g.n === n);
    if (i >= 0) ST.genres.splice(i, 1); else if (x) ST.genres.unshift({ n: x.n, bid: x.bid || '', p: x.p || '', th: CART[b.dataset.cat] || x.th || '' });
    save(); if (M.resetHour) M.resetHour();
    b.setAttribute('aria-pressed', has(n)); const l = document.getElementById('msgl'); if (l) l.textContent = gline();
  });
  M.page('mygenres', 'Your genres', genresPage);

  /* ---------- follow artists from Liked songs: everyone in them you don't follow yet, most liked first, all at once ---------- */
  const F = { L: [], on: new Set() };
  function likedArtists() {
    const fol = new Set(ST.artists.map(a => a.id)), by = new Map();
    ST.liked.forEach(t => (t.a || []).forEach(a => { if (!a || !a.n || !/^UC[\w-]{22}$/.test(a.id || '') || fol.has(a.id) || /^various artists$/i.test(a.n)) return;
      const e = by.get(a.id) || { id: a.id, n: a.n, c: 0, al: '' }; e.c++; if (!e.al) e.al = M.art(t); by.set(a.id, e); }));
    return [...by.values()].sort((x, y) => y.c - x.c || x.n.localeCompare(y.n));
  }
  const fgo = () => `<button class="pill w press ms-go" data-msf="go"${F.on.size ? '' : ' disabled'}>${F.on.size ? `Follow ${F.on.size} artist${F.on.size === 1 ? '' : 's'}` : 'Pick someone to follow'}</button>`;
  function likedPage(tok, main) {
    F.L = likedArtists();
    // the ones with two songs or more start ticked (everyone, when that leaves only a few)
    const twice = F.L.filter(x => x.c > 1); F.on = new Set((twice.length > 2 ? twice : F.L).map(x => x.id));
    const row = x => `<button class="ms-song press" data-msfa="${esc(x.id)}" aria-pressed="${F.on.has(x.id)}"><span class="ms-cv ms-rd">${x.al ? `<img src="${esc(x.al)}" alt="" loading="lazy">` : ''}</span><span class="ms-st2"><b class="one">${esc(x.n)}</b><em class="one">${x.c} liked song${x.c === 1 ? '' : 's'}</em></span>${tick}</button>`;
    main.innerHTML = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#" data-a="back" aria-label="Back">${ic('chevL')}</a></div>
      <div class="ms-top"><h1>Artists you like</h1><p class="ms-sub">${F.L.length ? 'From your Liked songs. Follow them and Listen Now brings their music.' : ST.liked.length ? 'You already follow everyone in your Liked songs.' : 'Like a few songs first, and their artists show up here.'}</p></div>
      ${F.L.length ? `<div class="chips ms-all"><button data-msf="all">All</button><button data-msf="none">None</button></div><div class="ms-songs">${F.L.map(row).join('')}</div><div class="ms-foot ms-ab">${fgo()}</div>` : ''}`;
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-msfa]'), b = e.target.closest('[data-msf]'); if (!a && !b) return;
    if (a) { const id = a.dataset.msfa; if (F.on.has(id)) F.on.delete(id); else F.on.add(id); a.setAttribute('aria-pressed', F.on.has(id)); }
    else if (b.dataset.msf === 'go') {
      const add = F.L.filter(x => F.on.has(x.id)); if (!add.length) return;
      ST.artists = add.map(x => ({ id: x.id, n: x.n, th: '' })).concat(ST.artists); save(); if (M.resetHour) M.resetHour();
      toast(`Following ${add.length} more artist${add.length === 1 ? '' : 's'}`); location.replace('#artists'); return;
    } else { F.on = new Set(b.dataset.msf === 'all' ? F.L.map(x => x.id) : []); document.querySelectorAll('[data-msfa]').forEach(x => x.setAttribute('aria-pressed', F.on.has(x.dataset.msfa))); }
    const f = document.querySelector('.ms-ab'); if (f) f.innerHTML = fgo();
  });
  M.page('fromliked', 'Artists you like', likedPage);
  if (/^#(mygenres|fromliked)/.test(location.hash)) M.render();

  M.page('start', 'Get started', page);
  if (/^#start/.test(location.hash)) M.render();   // opened straight at #start: Music drew before this page was added

  // first open with nothing played or followed: start here instead of an empty Listen Now
  if (!flag() && empty() && /^#?(listen)?$/.test(location.hash)) location.replace('#start');
  // while Listen Now is still empty, it offers the same two steps again
  new MutationObserver(() => {
    if (!empty() || document.querySelector('.ms-again')) return;
    const fs = document.getElementById('mfirst'), card = document.getElementById('mesh');
    if (fs && card && /^Play a few songs/.test((window.GTLang ? GTLang.src(fs) : fs.textContent))) card.insertAdjacentHTML('afterend', `<a class="ms-again press" href="#start">Pick genres and artists to start from</a>`);
  }).observe(document.getElementById('main') || document.body, { childList: true, subtree: true });
})();
