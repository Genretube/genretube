/* genretube Music: Together. Charts for any country, playlists brought over from Spotify, your YouTube Music library
   kept in step both ways, and Listen together (a room on ntfy.sh, sealed end to end with a key made from the room code,
   so the relay only ever carries ciphertext). Pages register with music.js through window.GTMusic. */
'use strict';
(function () {
  const M = window.GTMusic; if (!M) return;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const { esc, ic, enc, j, toast } = M;
  const fold = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const ago = t => { const s = Math.max(0, (Date.now() - t) / 1000); return s < 60 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : s < 86400 ? Math.round(s / 3600) + ' h ago' : Math.round(s / 86400) + ' days ago'; };
  const back = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#" data-a="back" aria-label="Back">${ic('chevL')}</a></div>`;
  const ARROW = { up: '<svg class="mv up" viewBox="0 0 10 10" aria-label="Up"><path d="M5 2 9 8H1z"/></svg>', down: '<svg class="mv dn" viewBox="0 0 10 10" aria-label="Down"><path d="M5 8 1 2h8z"/></svg>', same: '<svg class="mv eq" viewBox="0 0 10 10" aria-label="Same"><path d="M2 5h6"/></svg>', new: '<b class="mv nw">New</b>' };
  // chain onto music.js's hooks without taking them from anyone else
  const onHook = (k, f) => { const prev = M.on[k]; M.on[k] = (...a) => { if (prev) try { prev(...a); } catch (e) { /* theirs */ } f(...a); }; };
  // a song row that plays its list from here (music.js handles [data-play] with the list kept under data-k)
  const rank = (x, k, i, n, right) => `<div class="row press tg-rk${M.cur() && M.cur().id === x.id ? ' now' : ''}" data-play data-id="${esc(x.id)}" data-k="${k}" data-i="${i}"><em class="no">${n}</em><img src="${esc(M.art(x))}" alt="" loading="lazy"><div class="tx"><div class="hl one">${esc(x.t)}</div><div class="sub one">${esc(M.an(x))}</div></div>${right || ''}</div>`;

  /* ================= Charts ================= */
  const CC0 = [['ZZ', 'Global'], ['IN', 'India'], ['US', 'United States'], ['GB', 'United Kingdom'], ['KR', 'South Korea'], ['JP', 'Japan'], ['BR', 'Brazil'], ['DE', 'Germany'], ['FR', 'France'], ['MX', 'Mexico'], ['ID', 'Indonesia'], ['CA', 'Canada'], ['AU', 'Australia'], ['ES', 'Spain'], ['IT', 'Italy'], ['NG', 'Nigeria'], ['ZA', 'South Africa'], ['PH', 'Philippines'], ['TR', 'Turkey']];
  // the countries come from YouTube Music's own chart menu (kept on the phone); order: Global, here, the big ones, then A to Z
  const BIG = ['IN', 'US', 'GB', 'KR', 'JP', 'BR', 'DE', 'FR', 'MX', 'CA', 'AU', 'ID', 'ES', 'IT'];
  const ccHere = () => ((navigator.language || '').split('-')[1] || '').toUpperCase();
  let CC = CC0;
  function ccOrder(l) {
    const here = l.some(c => c[0] === ccHere()) ? ccHere() : 'IN', pri = ['ZZ', here, ...BIG.filter(x => x !== here)];
    const by = new Map(l.map(c => [c[0], c]));
    return [...pri.filter(x => by.has(x)).map(x => by.get(x)), ...l.filter(c => !pri.includes(c[0])).sort((a, b) => a[1].localeCompare(b[1]))];
  }
  try { const s = JSON.parse(localStorage.getItem('gt.music.ccs') || 'null'); if (Array.isArray(s) && s.length > 20) CC = s; } catch (e) { /* the built-in list */ }
  CC = ccOrder(CC);
  const ccNow = () => { const s = M.SET.cc; if (s && CC.some(c => c[0] === s)) return s; const r = ccHere(); return CC.some(c => c[0] === r) ? r : 'ZZ'; };
  const ccChips = cc => CC.map(([k, n]) => `<button class="chip${k === cc ? ' on' : ''}" data-tg="cc" data-v="${k}">${esc(n)}</button>`).join('');
  function ccSheet() {
    const cc = ccNow();
    M.sheet(`<h3>Charts for</h3><input class="inp" id="tgccq" type="search" placeholder="Search ${CC.length} countries" autocomplete="off" spellcheck="false">
      <div class="tg-ccl" data-nopull>${CC.map(([k, n]) => `<button class="tg-ccr${k === cc ? ' on' : ''}" data-tg="cc" data-v="${k}" data-n="${esc(n.toLowerCase())}"><span>${esc(n)}</span>${k === cc ? ic('check') : ''}</button>`).join('')}</div>`);
  }
  document.addEventListener('input', e => {
    if (e.target.id !== 'tgccq') return;
    const q = e.target.value.trim().toLowerCase();
    document.querySelectorAll('.tg-ccr').forEach(b => { b.hidden = !!q && !b.dataset.n.split(/[\s-]+/).some(w => w.startsWith(q)) && !b.dataset.n.startsWith(q); });
  });
  let chartAll = false;
  async function pCharts(tok, main) {
    const cc = ccNow(), name = (CC.find(c => c[0] === cc) || [, 'Global'])[1];
    main.innerHTML = `${back}${M.head('Charts', '', `<button class="ib2 press tg-ccb" data-tg="ccpick" aria-label="Find a country">${ic('search')}</button>`)}
      <p class="sub" style="margin-top:6px">Top songs and the artists rising fastest, from YouTube Music. Updated every week.</p>
      <div class="chips tg-cc" style="margin-top:16px">${ccChips(cc)}</div>
      <div id="tgch">${M.skel(2)}</div>`;
    const sc = $('.tg-cc .chip.on'); if (sc) sc.scrollIntoView({ inline: 'center', block: 'nearest' });
    let d;
    try { d = await j('/api/m/charts?c=' + cc); } catch (e) { if (M.live(tok)) $('#tgch').innerHTML = M.errBox('The charts could not load. Check your connection.', 'reload'); return; }
    if (!M.live(tok)) return;
    if ((d.countries || []).length > 20 && JSON.stringify(d.countries) !== localStorage.getItem('gt.music.ccs')) {
      try { localStorage.setItem('gt.music.ccs', JSON.stringify(d.countries)); } catch (e) { /* full */ }
      CC = ccOrder(d.countries); const ch = $('.tg-cc'); if (ch) { const x = ch.scrollLeft; ch.innerHTML = ccChips(cc); ch.scrollLeft = x; }
    }
    const songs = (d.songs || []).filter(M.playable), k = M.keep(songs, 'Charts · ' + name, { seq: true });
    const show = chartAll ? songs : songs.slice(0, 20), lead = songs[0];
    $('#tgch').innerHTML = !songs.length && !(d.artists || []).length ? `<div class="empty"><b>No chart for ${esc(name)} this week</b>YouTube Music has none to show. Try another country.</div>` : `
      ${lead ? `<div class="tg-chhero"><img src="${esc(lead.th)}" alt=""><div class="tx"><small>Top songs this week</small><b>${esc(name)}</b><span>${songs.length} songs from YouTube Music</span></div>
        <div class="btns" style="margin-top:0"><button class="pill press" data-a="playall" data-k="${k}">${ic('play', 1)}Play</button><button class="pill g press" data-a="shufall" data-k="${k}">${ic('shuffle')}Shuffle</button></div></div>` : ''}
      ${songs.length ? `<div class="sh"><h2>Top songs</h2></div><div>${show.map((x, i) => rank(x, k, i, x.rank || i + 1, x.move ? ARROW[x.move] : '')).join('')}</div>
        ${songs.length > 20 ? `<button class="pill g press tg-more" data-tg="chall">${chartAll ? 'Show the top 20' : `Show all ${songs.length}`}</button>` : ''}` : ''}
      ${(d.artists || []).length ? `<div class="sh"><h2>Top artists</h2></div><div class="rail">${d.artists.slice(0, 20).map(a => `<a class="ci press tg-ca" href="#artist/${esc(a.bid)}"><img src="${esc(a.th)}" alt="" loading="lazy"><b class="one">${a.rank} · ${esc(a.t)}</b><span>${a.move ? ARROW[a.move] : ''}${esc((a.plays || '').replace(/ subscribers$/, ''))}</span></a>`).join('')}</div>` : ''}
      <p class="foot" style="margin:22px 0 8px">From YouTube Music's own charts. Songs are its top music videos for ${esc(name)}.</p>`;
  }

  /* ================= From Spotify ================= */
  let IMP = null;   // { name, by, cover, src, rows:[{s, c:[candidates], pick, st}], done, busy }
  const words = s => fold(s).replace(/\(.*?\)|\[.*?\]|- .*remaster.*|feat\..*|ft\..*/g, ' ').replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(Boolean);
  function score(c, s) {
    const a = new Set(words(s.t)), b = new Set(words(c.t));
    const inter = [...a].filter(x => b.has(x)).length, title = a.size ? inter / Math.max(a.size, Math.min(b.size, a.size + 2)) : 0;
    const sa = s.a.split(/,\s*/).map(fold), ca = (c.a || []).map(x => fold(x.n));
    const artist = sa.some(x => ca.some(y => y && (y.includes(x) || x.includes(y)))) ? 1 : 0;
    const dur = c.d && s.d ? Math.max(0, 1 - Math.abs(c.d - s.d) / 15) : .5;
    return title * .55 + artist * .35 + dur * .1;
  }
  async function matchOne(r) {
    try {
      const d = await j('/api/m/search?f=songs&q=' + enc(r.s.t + ' ' + r.s.a.split(/,\s*/)[0]));
      const c = [].concat(d.top && d.top.id ? [d.top] : [], d.songs || [], d.videos || []).filter(M.playable);
      const seen = new Set(), list = c.filter(x => !seen.has(x.id) && seen.add(x.id)).map(x => Object.assign(x, { sc: score(x, r.s) })).sort((p, q) => q.sc - p.sc).slice(0, 5);
      r.c = list; r.pick = list[0] && list[0].sc >= .35 ? 0 : -1; r.st = !list[0] ? 'none' : list[0].sc >= .62 ? 'ok' : list[0].sc >= .35 ? 'unsure' : 'none';
    } catch (e) { r.c = []; r.pick = -1; r.st = 'none'; }
  }
  async function readSpotify(u) {
    const btn = $('[data-tg="spread"]'); if (btn) { btn.disabled = true; btn.textContent = 'Reading…'; }
    let d;
    try { d = await j('/api/m/spotify?u=' + enc(u)); }
    catch (e) { toast(/Spotify|link|changed/.test(e.message) ? e.message : 'Spotify could not be reached'); if (btn) { btn.disabled = false; btn.textContent = 'Read it'; } return; }
    if (!d.tracks.length) { toast('That one has no songs Spotify shows publicly'); if (btn) { btn.disabled = false; btn.textContent = 'Read it'; } return; }
    if (btn) { btn.disabled = false; btn.textContent = 'Read it'; }
    IMP = { name: d.name, by: d.by, cover: d.cover, src: u, kind: d.kind, rows: d.tracks.map(s => ({ s, c: null, pick: -1, st: 'wait' })), n: 0, busy: true };
    paintImport();
    const Q = IMP.rows.slice(), me = IMP;
    await Promise.all(Array.from({ length: 4 }, async () => { while (Q.length && IMP === me) { const r = Q.shift(); await matchOne(r); me.n++; paintImport(true); } }));
    if (IMP === me) { me.busy = false; paintImport(); }
  }
  const stTag = r => r.st === 'wait' ? '<span class="tg-st wait">Matching</span>' : r.pick < 0 ? '<span class="tg-st no">Not found</span>' : r.st === 'unsure' ? '<span class="tg-st un">Check</span>' : r.st === 'fixed' ? '<span class="tg-st ok">Fixed</span>' : '';
  function impRow(r, i) {
    const c = r.pick >= 0 && r.c ? r.c[r.pick] : null;
    return `<div class="tg-im${r.pick < 0 && r.st !== 'wait' ? ' miss' : ''}"><img src="${esc(c ? M.art(c) : IMP.cover || 'icons/icon-192.png')}" alt=""><div class="tx"><b class="one">${esc(c ? c.t : r.s.t)}</b><span class="one">${esc(c ? M.an(c) : r.s.a)}</span>${c && (fold(c.t) !== fold(r.s.t)) ? `<small class="one">Spotify: ${esc(r.s.t)} · ${esc(r.s.a)}</small>` : ''}</div>${stTag(r)}${r.st !== 'wait' ? `<button class="chip tg-fix" data-tg="fix" data-i="${i}">Fix</button>` : ''}</div>`;
  }
  function paintImport(light) {
    const box = $('#tgimp'); if (!box || !IMP) return;
    const R = IMP.rows, got = R.filter(r => r.pick >= 0).length, pct = R.length ? IMP.n / R.length * 100 : 0;
    if (light && $('#tgimbar')) {   // while matching: only the bar, the count and the new rows
      $('#tgimbar').style.width = pct + '%'; $('#tgimtx').textContent = `Matching ${IMP.n} of ${R.length}`;
      $$('.tg-im', box).forEach((el, i) => { const r = R[i]; if (r && r.st !== 'wait' && !el.dataset.done) { el.outerHTML = impRow(r, i); } });
      $$('.tg-im', box).forEach((el, i) => { if (R[i] && R[i].st !== 'wait') el.dataset.done = '1'; });
      return;
    }
    box.innerHTML = `<div class="tg-imh"><img src="${esc(IMP.cover || 'icons/icon-192.png')}" alt=""><div class="tx"><small>Spotify ${esc(IMP.kind || 'playlist')}</small><b class="one">${esc(IMP.name)}</b><span class="one">${esc(IMP.by || '')}${IMP.by ? ' · ' : ''}${R.length} songs</span></div></div>
      <div class="tg-prog"><i id="tgimbar" style="width:${pct}%"></i></div>
      <div class="tg-progtx"><span id="tgimtx">${IMP.busy ? `Matching ${IMP.n} of ${R.length}` : `${got} of ${R.length} found on YouTube Music`}</span><span>${IMP.busy ? '' : R.filter(r => r.st === 'unsure').length ? 'Check the ones marked' : 'Tap Fix to change any'}</span></div>
      <div class="tg-iml">${R.map(impRow).join('')}</div>
      ${IMP.busy ? '' : `<div class="btns"><button class="pill g press" data-tg="impx">Start over</button><button class="pill press" data-tg="impgo"${got ? '' : ' disabled'}>Import ${got} song${got === 1 ? '' : 's'}</button></div>`}`;
    $$('.tg-im', box).forEach((el, i) => { if (R[i] && R[i].st !== 'wait') el.dataset.done = '1'; });
  }
  function pImport(tok, main) {
    main.innerHTML = `${back}${M.head('From Spotify')}
      <p class="sub" style="margin-top:6px">Paste a playlist or album link. Each song is matched to YouTube Music, and any wrong match can be fixed with one tap. No Spotify account needed; private playlists can't be read.</p>
      <form class="fx tg-imf" id="tgimf"><h4>Bring your Spotify playlists</h4><p class="s">In Spotify: ··· on a playlist, Share, Copy link.</p>
        <div class="tg-in"><input class="inp" id="tgimu" placeholder="open.spotify.com/playlist/…" autocomplete="off" spellcheck="false" inputmode="url" value="${esc(IMP ? IMP.src : '')}"><button class="pill press" data-tg="spread" type="submit">Read it</button></div></form>
      <div id="tgimp">${IMP ? '' : `<div class="empty"><b>Nothing to bring over yet</b>Playlists you import show up in Library, under Playlists.</div>`}</div>`;
    if (IMP) paintImport();
  }
  function fixSheet(i) {
    const r = IMP && IMP.rows[i]; if (!r) return;
    M.sheet(`<h3>Fix a match</h3><p class="one">${esc(r.s.t)} · ${esc(r.s.a)}</p>
      <div class="tg-alts">${(r.c || []).map((c, k) => `<button class="tg-alt${k === r.pick ? ' on' : ''}" data-tg="pick" data-i="${i}" data-c="${k}"><img src="${esc(M.art(c))}" alt=""><div class="tx"><b class="one">${esc(c.t)}</b><span class="one">${esc(M.an(c))}${c.d ? ' · ' + M.clock(c.d) : ''}${c.kind === 'video' ? ' · video' : ''}</span></div>${k === r.pick ? ic('check') : ''}</button>`).join('') || '<p class="foot">YouTube Music had nothing close.</p>'}
      <button class="tg-alt${r.pick < 0 ? ' on' : ''}" data-tg="pick" data-i="${i}" data-c="-1"><div class="tg-skip">${ic('x')}</div><div class="tx"><b>Leave it out</b><span>This song won't be imported</span></div></button></div>
      <form class="tg-in" data-i="${i}" id="tgfixf" style="margin-top:12px"><input class="inp" id="tgfixq" placeholder="Search for it yourself" value="${esc(r.s.t + ' ' + r.s.a.split(/,\s*/)[0])}"><button class="pill g press" type="submit">Search</button></form>`);
  }
  function importNow() {
    const R = IMP.rows.filter(r => r.pick >= 0), seen = new Set();
    const tracks = R.map(r => M.slim(r.c[r.pick])).filter(x => !seen.has(x.id) && seen.add(x.id));
    const p = { id: 'p' + Date.now().toString(36), n: IMP.name, tracks, at: Date.now(), up: Date.now(), from: 'spotify' };
    M.ST.pls.unshift(p); M.save();
    toast(`Imported ${tracks.length} song${tracks.length === 1 ? '' : 's'}`);
    IMP = null; location.hash = 'pl/' + p.id;
  }

  /* ================= YouTube Music sync ================= */
  const YK = 'gt.music.ysync';
  const YS = (() => { try { return Object.assign({ at: 0, likes: null, pls: [] }, JSON.parse(localStorage.getItem(YK) || '{}')); } catch (e) { return { at: 0, likes: null, pls: [] }; } })();
  const ysSave = () => { try { localStorage.setItem(YK, JSON.stringify(YS)); } catch (e) { /* full */ } };
  let signed = null, ysBusy = false, ysErr = '';
  async function isSigned() { try { const d = await j('/api/signedin'); signed = !!(d && d.signedIn); } catch (e) { signed = false; } return signed; }
  // back from Google's page: the YouTube Music page changes in place (it kept saying "Sign in to YouTube first")
  if (window.GTSignIn) GTSignIn.on(ok => { signed = !!ok; if (ok && ysErr === 'Sign in to YouTube first.') ysErr = ''; paintSync(); });
  // likes, three ways: what changed there since last time comes here, what changed here goes there
  async function syncLikes() {
    const d = await j('/api/m/ylikes');
    const remote = (d.tracks || []).filter(M.playable), rids = remote.map(x => x.id), rset = new Set(rids);
    const base = new Set(YS.likes || []), lset = new Set(M.ST.liked.map(x => x.id));
    const first = YS.likes == null;
    const add = remote.filter(x => !lset.has(x.id) && (first || !base.has(x.id)));            // liked there since
    const drop = M.ST.liked.filter(x => !first && base.has(x.id) && !rset.has(x.id));         // unliked there since
    const push = M.ST.liked.filter(x => !rset.has(x.id) && (first || !base.has(x.id))).slice(0, 200);   // liked here
    const pull = remote.filter(x => !first && base.has(x.id) && !lset.has(x.id)).slice(0, 200);   // unliked here
    if (drop.length) { const ds = new Set(drop.map(x => x.id)); M.ST.liked = M.ST.liked.filter(x => !ds.has(x.id)); }
    if (add.length) M.ST.liked = add.map(M.slim).concat(M.ST.liked);
    for (const x of push) { try { await j(`/api/m/ylike/${x.id}?on=1`); rset.add(x.id); } catch (e) { /* next time */ } }
    for (const x of pull) { try { await j(`/api/m/ylike/${x.id}?on=0`); rset.delete(x.id); } catch (e) { /* next time */ } }
    YS.likes = [...new Set(M.ST.liked.map(x => x.id).filter(id => rset.has(id)))];
    M.save();
    return { add: add.length, drop: drop.length, push: push.length, pull: pull.length };
  }
  // playlists linked to one on YouTube Music: songs added on either side show up on the other
  async function syncPlaylists() {
    const d = await j('/api/m/yplaylists');
    YS.pls = d.playlists || [];
    for (const p of M.ST.pls.filter(x => x.yid)) {
      try {
        const R = await j('/api/m/yplaylist?b=' + enc(p.yid)), rt = (R.tracks || []).filter(M.playable);
        const base = new Set(p.ybase || []), rset = new Set(rt.map(x => x.id)), lset = new Set(p.tracks.map(x => x.id));
        const add = rt.filter(x => !lset.has(x.id) && !base.has(x.id)), push = p.tracks.filter(x => !rset.has(x.id) && !base.has(x.id)).map(x => x.id);
        // removals both ways: in the last sync on both sides, now gone from one, so it goes from the other too
        const allR = new Set((R.tracks || []).map(x => x.id)), gone = new Set(p.tracks.filter(x => base.has(x.id) && !allR.has(x.id)).map(x => x.id));   // taken out there
        const pull = rt.filter(x => base.has(x.id) && !lset.has(x.id));                                  // taken out here
        if (gone.size) { p.tracks = p.tracks.filter(x => !gone.has(x.id)); p.up = Date.now(); }
        if (add.length) { p.tracks = p.tracks.concat(add.map(M.slim)); p.up = Date.now(); }
        if (push.length) await j('/api/m/ypladd?b=' + enc(JSON.stringify({ p: p.yid, ids: push })));
        if (pull.length) await j('/api/m/yplrm?b=' + enc(JSON.stringify({ p: p.yid, items: pull.map(x => ({ id: x.id, sv: x.sv })) })));
        const pulled = new Set(pull.map(x => x.id));
        p.ybase = [...new Set([...[...rset].filter(id => !pulled.has(id) && !gone.has(id)), ...push, ...add.map(x => x.id)])];
      } catch (e) { /* this one next time */ }
    }
    M.save();
  }
  async function syncNow(quiet) {
    if (ysBusy) return; ysBusy = true; ysErr = ''; paintSync();
    try {
      if (!(await isSigned())) throw new Error('signin');
      let r = null;
      if (M.SET.ysL !== false) r = await syncLikes();
      if (M.SET.ysP !== false) await syncPlaylists();
      YS.at = Date.now(); ysSave();
      if (!quiet) toast(r && (r.add || r.drop || r.push || r.pull) ? `Synced: ${r.add + r.drop} change${r.add + r.drop === 1 ? '' : 's'} here, ${r.push + r.pull} on YouTube Music` : 'Everything is the same in both places');
    } catch (e) { ysErr = e.message === 'signin' ? 'Sign in to YouTube first.' : 'YouTube Music could not be reached. Nothing was changed.'; if (!quiet) toast(ysErr); }
    ysBusy = false; paintSync();
  }
  function paintSync() {
    const box = $('#tgys'); if (!box) return;
    const nl = M.ST.liked.length, linked = M.ST.pls.filter(p => p.yid).length;
    box.innerHTML = signed === false ? `<div class="fx tg-ysin"><h4>Sign in to YouTube first</h4><p class="s">Use the account your YouTube Music library is on. genretube keeps the sign-in on this phone and only sends it to YouTube.</p><button class="pill press" data-tg="signin" style="margin-top:16px;width:100%;justify-content:center;height:46px">Sign in to YouTube</button></div>` : `
      <div class="fx"><div class="tg-sync${ysBusy ? ' on' : ''}"><img src="icons/icon-192.png" alt=""><svg viewBox="0 0 80 30"><path d="M4 10h70l-8-7M76 20H6l8 7" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="6 6"/></svg><div class="yt"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="#fff" stroke-width="2"/><path d="M10 8.5v7l6-3.5z" fill="#fff"/></svg></div></div>
        <div class="tog"><div><b>Liked songs</b><span>${nl.toLocaleString('en-US')}${YS.at && M.SET.ysL !== false ? ' · synced ' + ago(YS.at) : ' · both directions'}</span></div><button class="sw2${M.SET.ysL !== false ? ' on' : ''}" data-tg="ys" data-v="ysL" role="switch" aria-label="Liked songs"></button></div>
        <div class="tog"><div><b>Playlists</b><span>${YS.pls.length ? YS.pls.length + ' on YouTube Music · ' + linked + ' linked' : 'Both directions'}</span></div><button class="sw2${M.SET.ysP !== false ? ' on' : ''}" data-tg="ys" data-v="ysP" role="switch" aria-label="Playlists"></button></div>
        <div class="tog"><div><b>Plays to your YouTube history</b><span>Better recommendations there too</span></div><button class="sw2${M.SET.ytm ? ' on' : ''}" data-set="ytm" role="switch" aria-label="Plays to your YouTube history"></button></div>
        ${ysErr ? `<p class="foot" style="color:var(--love);margin-top:10px">${esc(ysErr)}</p>` : ''}
        <button class="pill press" data-tg="sync" style="margin-top:16px;width:100%;justify-content:center;height:46px"${ysBusy ? ' disabled' : ''}>${ysBusy ? 'Syncing…' : 'Sync now'}</button></div>
      ${YS.pls.length ? `<div class="sh"><h2>On YouTube Music</h2></div>${YS.pls.map((p, i) => { const l = M.ST.pls.find(x => x.yid === p.bid); return `<div class="row tg-yp"><img src="${esc(p.th)}" alt=""><div class="tx"><div class="hl one">${esc(p.t)}</div><div class="sub one">${esc([p.by, p.count].filter(Boolean).join(' · '))}</div></div>${l ? `<a class="chip" href="#pl/${esc(l.id)}">Open</a>` : `<button class="chip" data-tg="ypin" data-i="${i}">Bring here</button>`}</div>`; }).join('')}` : ''}
      ${M.ST.pls.filter(p => !p.yid && p.tracks.length).length ? `<div class="sh"><h2>Only on this phone</h2></div>${M.ST.pls.filter(p => !p.yid && p.tracks.length).map(p => `<div class="row tg-yp"><img src="${esc(M.art(p.tracks[0]))}" alt=""><div class="tx"><div class="hl one">${esc(p.n)}</div><div class="sub one">${p.tracks.length} song${p.tracks.length === 1 ? '' : 's'}</div></div><button class="chip" data-tg="ypout" data-id="${esc(p.id)}">Copy there</button></div>`).join('')}` : ''}
      <p class="foot" style="margin:20px 0 8px">Likes, playlist songs and removals stay the same on both sides.</p>`;
  }
  async function pYtsync(tok, main) {
    main.innerHTML = `${back}${M.head('YouTube Music')}
      <p class="sub" style="margin-top:6px">Sign in once. Likes and playlists stay the same in both places, in both directions, and what you play here counts on YouTube too.</p>
      <div id="tgys"><div class="fx">${M.skel(1)}</div></div>`;
    await isSigned(); if (!M.live(tok)) return;
    paintSync();
    if (signed && Date.now() - YS.at > 5 * 60e3) syncNow(true);
  }

  /* ================= Listen together ================= */
  const RK = 'gt.music.room', CODEA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', COLS = ['#ff375f', '#0a84ff', '#30d158', '#ff9f0a', '#bf5af2', '#64d2ff'];
  const colOf = id => COLS[[...String(id)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % COLS.length];
  const ini = n => (String(n || '?').trim()[0] || '?').toUpperCase();
  const b64 = u => btoa(String.fromCharCode(...u)), unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  let R = null;   // { code, host, me:{id,n}, hostId, key, topic, es, members:{}, chat:[], by:{}, state, hb, ping }
  const meId = () => { let id = localStorage.getItem('gt.music.me'); if (!id) { id = Math.random().toString(36).slice(2, 10); localStorage.setItem('gt.music.me', id); } return id; };
  async function keys(code) {
    const te = new TextEncoder(), c = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const base = await crypto.subtle.importKey('raw', te.encode(c), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: te.encode('genretube-together-v1'), iterations: 150000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode('genretube-room:' + c)));
    return { key, topic: 'gtm-' + [...h.slice(0, 16)].map(x => x.toString(16).padStart(2, '0')).join('') };
  }
  let sendQ = Promise.resolve();
  function send(o) {
    if (!R) return;
    const r = R;
    sendQ = sendQ.then(async () => {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, r.key, new TextEncoder().encode(JSON.stringify(Object.assign({ from: r.me.id, n: r.me.n, v: 1 }, o)))));
      const all = new Uint8Array(12 + ct.length); all.set(iv); all.set(ct, 12);
      const d = await j(`/api/m/ntfy?t=${r.topic}&b=${enc(b64(all))}`);
      if (!d.ok) throw new Error(d.status === 429 ? 'busy' : 'failed');
    }).catch(e => { if (R === r) toast(e.message === 'busy' ? 'The room relay is busy. Messages will be slower for a minute.' : 'The room could not be reached. Check your connection.'); });
    return sendQ;
  }
  async function open(e) {
    let m; try { m = JSON.parse(e.data); } catch (er) { return; }
    if (!R || !m.message) return;
    let o; try { const u = unb64(m.message); const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, R.key, u.slice(12)); o = JSON.parse(new TextDecoder().decode(pt)); } catch (er) { return; }   // not ours, or not for this room
    if (!R || !o || o.from === R.me.id) return;
    handle(o);
  }
  function seen(o) { if (!o.from) return; R.members[o.from] = { n: o.n || 'Guest', at: Date.now() }; }
  function handle(o) {
    seen(o);
    if (o.k === 'hi') { if (R.host) broadcast(); paintRoom(); return; }
    if (o.k === 'bye') { delete R.members[o.from]; if (o.from === R.hostId) { toast(`${o.n || 'The host'} closed the room`); leave(true); return; } paintRoom(); return; }
    if (o.k === 'ping') { paintRoom(); return; }
    if (o.k === 'chat') { R.chat.push({ from: o.from, n: o.n, text: String(o.text || '').slice(0, 300), at: Date.now() }); R.chat = R.chat.slice(-60); paintRoom(); return; }
    if (o.k === 'add' && R.host && o.tr && o.tr.id) { M.addQueue([o.tr]); R.by[o.tr.id] = o.n; toast(`${o.n} added ${o.tr.t}`); broadcast(); return; }
    if (o.k === 'state' && !R.host) { o.rx = Date.now(); R.hostId = o.from; R.state = o; (o.m || []).forEach(x => { if (x.id !== R.me.id) R.members[x.id] = { n: x.n, at: Date.now() }; }); follow(); paintRoom(); }
  }
  // the host's state: what's playing, where, the next few, who is here
  function broadcast() {
    if (!R || !R.host) return;
    const c = M.cur(), m = M.media();
    const mem = Object.entries(R.members).filter(([, v]) => Date.now() - v.at < 7 * 60e3).map(([id, v]) => ({ id, n: v.n }));
    send({ k: 'state', song: c ? M.slim(c) : null, t: m && m.src ? m.currentTime : 0, playing: M.playing(), at: Date.now(), q: M.ST.queue.slice(0, 5).map(M.slim), by: R.by, m: mem });
    paintRoom();
  }
  let bT = 0;
  const soon = () => { clearTimeout(bT); bT = setTimeout(broadcast, 500); };
  // a guest follows: same song, same second (within a second and a half), playing or paused with the host
  let following = false, loading = null;
  function follow() {
    const s = R && R.state; if (!s || !s.song) return;
    // time from when this phone got the state (phones' clocks differ), plus a little for the relay
    const c = M.cur(), want = () => s.t + (s.playing ? (Date.now() - s.rx) / 1000 + .4 : 0);
    following = true; setTimeout(() => { following = false; }, 1500);
    const m = M.media();
    if (!c || c.id !== s.song.id) {
      if (loading && loading.id === s.song.id && Date.now() - loading.at < 10e3) return;
      loading = { id: s.song.id, at: Date.now() };
      M.playOne(s.song, 'Listening together');
      const go = () => { if (!R || !R.state || R.state.song.id !== s.song.id) return; if (Math.abs(m.currentTime - want()) > 1.5) M.seek(want()); if (!s.playing) m.pause(); };
      m.addEventListener('playing', go, { once: true });
      return;
    }
    loading = null;
    if (s.playing && !M.playing()) M.toggle(); else if (!s.playing && M.playing()) m.pause();
    if (m.src && m.readyState > 0 && Math.abs(m.currentTime - want()) > 1.5) M.seek(want());
  }
  // a guest keeps checking it is still with the host (a stall, a skipped beat, a song that ended early)
  setInterval(() => { if (R && !R.host && R.state && !document.hidden) follow(); }, 4000);
  async function join(code, host, back) {
    const cc = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!/^GT[A-Z0-9]{6}$/.test(cc)) { toast('Room codes look like GT-48K2Q7'); return; }
    code = 'GT-' + cc.slice(2);
    const name = (($('#tgname') || {}).value || M.SET.tgName || '').trim().slice(0, 24) || 'Guest';
    M.SET.tgName = name; M.saveSet();
    if (R) leave(true);
    const k = await keys(code);
    R = Object.assign({ code, host, me: { id: meId(), n: name }, hostId: host ? meId() : '', members: {}, chat: [], by: {}, state: null }, k);
    M.hold = !host;   // a guest's song end waits for the host instead of playing its own next song
    try { localStorage.setItem(RK, JSON.stringify({ code, host, at: Date.now() })); } catch (e) { /* fine */ }
    paintRoom();
    await connect();
    if (!R || R.code !== code) return;
    send({ k: 'hi' });
    if (host) { if (M.cur()) R.by[M.cur().id] = name; broadcast(); }
    R.hb = setInterval(() => { if (!R) return; if (R.host) broadcast(); else send({ k: 'ping' }); }, R.host ? 90e3 : 180e3);
    if (back) { paintRoom(); return; }   // back after a reload: no toast, stay on the page you were on
    toast(host ? `Room ${code} is open. Share the code.` : `Joined ${code}`);
    if (location.hash === '#together') paintRoom(); else location.hash = 'together';
  }
  // listen to the room (ntfy keeps none of it: posts go out with Cache: no). After a drop a guest says hi again and the host answers with where it is
  function connect() {
    if (!R) return Promise.resolve();
    if (R.es) R.es.close();
    const es = new EventSource(`https://ntfy.sh/${R.topic}/sse`);
    es.onmessage = open;
    es.onerror = () => { if (R && R.es === es && es.readyState === 2) setTimeout(() => { if (R && R.es === es) connect().then(() => { if (R && !R.host) send({ k: 'hi' }); }); }, 4000); };
    R.es = es;
    return new Promise(ok => { es.addEventListener('open', ok, { once: true }); setTimeout(ok, 6000); });
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && R && (!R.es || R.es.readyState === 2)) { connect(); if (!R.host) send({ k: 'hi' }); } });
  function leave(silent) {
    if (!R) return;
    const r = R;
    if (!silent) send({ k: 'bye' });
    clearInterval(r.hb); R = null; M.hold = false;
    setTimeout(() => { if (r.es) r.es.close(); }, 1500);
    try { localStorage.removeItem(RK); } catch (e) { /* fine */ }
    paintRoom();
  }
  onHook('change', () => { if (R && R.host) soon(); });
  let lastPl = null;
  onHook('state', p => { if (R && R.host && p !== lastPl) soon(); lastPl = p; });
  // the media clock: a host seek goes out to everyone
  (function () { const m = M.media(); if (!m) return; m.addEventListener('seeked', () => { if (R && R.host && !following) soon(); }); })();

  const ava = (id, n, me) => `<span class="tg-av" style="background:${colOf(id)}" title="${esc(n)}">${esc(ini(n))}${me ? '' : ''}</span>`;
  function paintRoom() {
    const box = $('#tgroom'); if (!box) return;
    if (!R) {
      box.innerHTML = `<div class="fx tg-room"><h4>Start or join a room</h4><p class="s">Share a code. Everyone hears the same second of the same song, and anyone can add to the queue.</p>
        <label class="tg-lb">Your name</label><input class="inp tg-big" id="tgname" maxlength="24" placeholder="What friends see" value="${esc(M.SET.tgName || '')}" autocomplete="off">
        <button class="pill press tg-wide" data-tg="host">${ic('users')}Start a room</button>
        <div class="tg-or"><span>or join one</span></div>
        <form class="tg-in" id="tgjf"><input class="inp tg-big" id="tgcode" placeholder="GT-48K2Q7" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="pill g press" type="submit">Join</button></form></div>
        <p class="foot" style="margin:18px 0 8px">Rooms pass through ntfy.sh, a free open-source relay. Every message is locked with a key made from the room code before it leaves this phone, so the relay can't read any of it.</p>`;
      return;
    }
    const s = R.host ? null : R.state, c = R.host ? M.cur() : s && s.song;
    const mem = [[R.me.id, R.me.n, 1], ...Object.entries(R.members).filter(([, v]) => Date.now() - v.at < 7 * 60e3).map(([id, v]) => [id, v.n])];
    const by = R.host ? R.by : (s && s.by) || {}, q = R.host ? M.ST.queue.slice(0, 5) : (s && s.q) || [];
    const hostName = R.host ? 'you' : (R.members[R.hostId] || {}).n || 'the host';
    const ph = !M.wide();   // phone: the board's room (what's playing with a line above it, numbered Up next, Chat, a round Send)
    const top = `<div class="tg-rh"><div class="tg-avs">${mem.slice(0, 6).map(([id, n]) => ava(id, n)).join('')}</div><div class="tx"><b>Room ${esc(R.code)}</b><span>${mem.length} listening · ${R.host ? "you're the host" : 'hosted by ' + esc(hostName)}</span></div><button class="chip" data-tg="share">${ph ? ic('share') : ''}Share</button></div>
        ${c ? `<div class="tg-np"><img src="${esc(M.art(c))}" alt=""><div class="tx">${ph ? `<small class="tg-ey">${R.host ? 'Playing for everyone' : `<i class="${s && s.playing ? 'on' : ''}"></i>${s && s.playing ? 'Playing' : 'Paused'}`}</small>` : ''}<b class="one">${esc(c.t)}</b><span class="one">${esc(M.an(c))}${by[c.id] ? ' · added by ' + esc(by[c.id]) : ''}</span></div>${R.host || ph ? '' : `<span class="tg-live">${s && s.playing ? 'Playing' : 'Paused'}</span>`}</div>` : `<div class="tg-np empty2"><div class="tx"><b>Nothing playing yet</b><span>${R.host ? 'Play anything: everyone hears it.' : 'Waiting for the host to play something.'}</span></div></div>`}
        ${q.length ? `<div class="tg-q"><small>Up next</small>${q.map((x, i) => ph ? `<div class="tg-qr"><em>${i + 1}</em><div><b>${esc(x.t)}</b><span>${esc(M.an(x))}${by[x.id] ? ' · ' + esc(by[x.id]) : ''}</span></div></div>` : `<div class="one">${esc(x.t)} <span>· ${esc(M.an(x))}${by[x.id] ? ' · ' + esc(by[x.id]) : ''}</span></div>`).join('')}</div>` : ''}
        ${ph ? '<small class="tg-lh">Chat</small>' : ''}<div class="tg-chat" id="tgchat">${R.chat.length ? R.chat.map(m => m.from === R.me.id ? (ph ? `<div class="msg me"><p>${esc(m.text)}</p></div>` : `<div class="msg me"><div>${esc(m.text)}</div></div>`) : ph ? `<div class="msg">${ava(m.from, m.n)}<div><small>${esc(m.n)}</small><p>${esc(m.text)}</p></div></div>` : `<div class="msg">${ava(m.from, m.n)}<div><small>${esc(m.n)}</small>${esc(m.text)}</div></div>`).join('') : '<p class="foot" style="text-align:center;margin:14px 0 4px">Say hello. Messages stay in this room.</p>'}</div>`;
    // already in the room: only what is above the message box changes, so what you're typing (and a song search) stays
    const f = $('#tgcf', box);
    if (f) { const r = f.parentNode; while (r.firstChild !== f) r.removeChild(r.firstChild); f.insertAdjacentHTML('beforebegin', top); }
    else box.innerHTML = `<div class="fx tg-room">
        ${top}
        <form class="tg-in" id="tgcf"><input class="inp tg-big" id="tgmsg" placeholder="Message" maxlength="300" autocomplete="off"><button class="pill press" type="submit" aria-label="Send">${ph ? '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>' : 'Send'}</button></form>
      </div>
      <div class="fx"><h4>Add a song</h4><p class="s">It goes into the room's queue${R.host ? '' : ' on the host\'s phone'}.</p>
        <form class="tg-in" id="tgaf" style="margin-top:12px"><input class="inp tg-big" id="tgaq" placeholder="Search YouTube Music" autocomplete="off"><button class="pill g press" type="submit">Search</button></form><div id="tgares"></div>
        ${M.cur() && !R.host && (!c || M.cur().id !== c.id) ? '' : ''}</div>
      <button class="pill g press tg-wide" data-tg="leave" style="margin-top:14px">${R.host ? 'Close the room' : 'Leave the room'}</button>`;
    const ch = $('#tgchat'); if (ch) ch.scrollTop = ch.scrollHeight;
  }
  let ADD = [];
  async function addSearch(q) {
    const box = $('#tgares'); if (!box || !q.trim()) return;
    box.innerHTML = '<p class="foot" style="margin-top:10px">Searching…</p>';
    try { const d = await j('/api/m/search?f=songs&q=' + enc(q)); ADD = (d.songs || []).filter(M.playable).slice(0, 5); }
    catch (e) { box.innerHTML = '<p class="foot" style="margin-top:10px">Search could not be reached.</p>'; return; }
    box.innerHTML = ADD.map((x, i) => `<div class="row tg-yp"><img src="${esc(M.art(x))}" alt=""><div class="tx"><div class="hl one">${esc(x.t)}</div><div class="sub one">${esc(M.an(x))}</div></div><button class="chip" data-tg="radd" data-i="${i}">Add</button></div>`).join('') || '<p class="foot" style="margin-top:10px">Nothing found.</p>';
  }
  function pTogether(tok, main) {
    main.innerHTML = `${back}${M.head('Listen together')}<p class="sub" style="margin-top:6px">The same song, at the same second, on everyone's phone.</p><div id="tgroom"></div>`;
    paintRoom();
  }
  // back in a room after the page reloaded (within six hours)
  try { const r = JSON.parse(localStorage.getItem(RK) || 'null'); if (r && Date.now() - r.at < 6 * 3600e3) setTimeout(() => join(r.code, r.host, true), 800); else localStorage.removeItem(RK); } catch (e) { /* none */ }

  /* ================= input ================= */
  document.addEventListener('submit', e => {
    const f = e.target;
    if (f.id === 'tgimf') { e.preventDefault(); const u = $('#tgimu').value.trim(); if (u) readSpotify(u); else toast('Paste a Spotify link first'); }
    else if (f.id === 'tgjf') { e.preventDefault(); join($('#tgcode').value, false); }
    else if (f.id === 'tgcf') { e.preventDefault(); const i = $('#tgmsg'), t = i.value.trim(); if (!t || !R) return; send({ k: 'chat', text: t }); R.chat.push({ from: R.me.id, n: R.me.n, text: t, at: Date.now() }); i.value = ''; paintRoom(); const n = $('#tgmsg'); if (n) n.focus(); }
    else if (f.id === 'tgaf') { e.preventDefault(); addSearch($('#tgaq').value); }
    else if (f.id === 'tgfixf') {
      e.preventDefault(); const i = +f.dataset.i, r = IMP && IMP.rows[i], q = $('#tgfixq').value.trim(); if (!r || !q) return;
      j('/api/m/search?f=songs&q=' + enc(q)).then(d => { r.c = (d.songs || []).concat(d.videos || []).filter(M.playable).slice(0, 5).map(x => Object.assign(x, { sc: score(x, r.s) })); r.pick = r.c.length ? 0 : -1; r.st = 'fixed'; fixSheet(i); paintImport(); }).catch(() => toast('Search could not be reached'));
    }
  }, true);
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-tg]'); if (!b) return;
    const k = b.dataset.tg; e.preventDefault();
    // a submit button (Read it, Join, Send) still sends its form: preventDefault above stopped it (GitHub #46, item 47)
    if (b.type === 'submit' && b.form) { if (b.form.requestSubmit) b.form.requestSubmit(); else b.form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); return; }
    if (k === 'cc') { if (b.closest('#sheet')) M.closeSheet(); M.SET.cc = b.dataset.v; M.saveSet(); chartAll = false; M.render(); }
    else if (k === 'ccpick') ccSheet();
    else if (k === 'chall') { chartAll = !chartAll; M.render(); }
    else if (k === 'fix') fixSheet(+b.dataset.i);
    else if (k === 'pick') { const r = IMP && IMP.rows[+b.dataset.i]; if (r) { r.pick = +b.dataset.c; r.st = r.pick < 0 ? 'none' : 'fixed'; M.closeSheet(); paintImport(); } }
    else if (k === 'impgo') importNow();
    else if (k === 'impx') { IMP = null; M.render(); }
    else if (k === 'signin') { j('/api/signin').catch(() => { }); toast('Sign in, then come back here'); const iv = setInterval(async () => { if (document.hidden) return; if (await isSigned()) { clearInterval(iv); paintSync(); syncNow(); } }, 3000); setTimeout(() => clearInterval(iv), 5 * 60e3); }
    else if (k === 'sync') syncNow();
    else if (k === 'ys') { const f = b.dataset.v; M.SET[f] = M.SET[f] === false; M.saveSet(); b.classList.toggle('on', M.SET[f] !== false); }
    else if (k === 'ypin') {
      const p = YS.pls[+b.dataset.i]; if (!p) return; b.disabled = true; b.textContent = 'Bringing…';
      j('/api/m/yplaylist?b=' + enc(p.bid)).then(R2 => { const tr = (R2.tracks || []).filter(M.playable).map(M.slim); const np = { id: 'p' + Date.now().toString(36), n: p.t, tracks: tr, at: Date.now(), up: Date.now(), yid: p.bid, ybase: tr.map(x => x.id) }; M.ST.pls.unshift(np); M.save(); toast(`${p.t} is here, linked both ways`); paintSync(); }).catch(() => { toast('That playlist could not be read'); paintSync(); });
    }
    else if (k === 'ypout') {
      const p = M.ST.pls.find(x => x.id === b.dataset.id); if (!p) return; b.disabled = true; b.textContent = 'Copying…';
      j('/api/m/yplcreate?b=' + enc(JSON.stringify({ t: p.n, ids: p.tracks.map(x => x.id) }))).then(d => { if (!d.id) throw new Error('none'); p.yid = 'VL' + d.id; p.ybase = p.tracks.map(x => x.id); M.save(); toast(`${p.n} is on YouTube Music now, private`); syncNow(true); }).catch(() => { toast('YouTube Music did not take it. Try again later.'); paintSync(); });
    }
    else if (k === 'host') { let c = 'GT-'; const r = crypto.getRandomValues(new Uint8Array(6)); r.forEach(x => { c += CODEA[x % CODEA.length]; }); join(c, true); }
    else if (k === 'leave') { leave(); toast('You left the room'); }
    else if (k === 'share') { const t = `Listen with me on genretube Music. Room code: ${R.code}`; try { if (window.GTNative && GTNative.share) GTNative.share(t); else if (navigator.share) navigator.share({ text: t }); else { navigator.clipboard.writeText(R.code); toast('Code copied'); } } catch (er) { /* none */ } }
    else if (k === 'radd') { const x = ADD[+b.dataset.i]; if (!x || !R) return; const tr = M.slim(x); if (R.host) { M.addQueue([tr]); R.by[tr.id] = R.me.n; broadcast(); } else send({ k: 'add', tr }); b.textContent = 'Added'; b.disabled = true; toast(`Added ${tr.t} to the room`); }
  });

  M.page('charts', 'Charts', pCharts);
  M.page('import', 'From Spotify', pImport);
  M.page('ytsync', 'YouTube Music', pYtsync);
  M.page('together', 'Listen together', pTogether);
  if (/^#(charts|import|ytsync|together)\b/.test(location.hash)) M.render();
  // likes and linked playlists stay in step on their own, at most every half hour while Music is open
  setTimeout(async () => { if ((M.SET.ysL !== false || M.SET.ysP !== false) && YS.at && Date.now() - YS.at > 30 * 60e3 && await isSigned()) syncNow(true); }, 6000);
})();
