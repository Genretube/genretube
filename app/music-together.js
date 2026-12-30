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
    } catch (e) { r.c = []; r.pick = -1; r.st = 'err'; }   // the search itself failed: that's not "not found"
  }
  const gap = ms => new Promise(res => setTimeout(res, ms + Math.random() * ms * .6));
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
    // two at a time, with a pause between: a burst of searches (four at once, back to back) is what gets a connection
    // Google's "Sorry" page, and then every search fails for a while
    await Promise.all(Array.from({ length: 2 }, async () => { while (Q.length && IMP === me) { const r = Q.shift(); await matchOne(r); me.n++; paintImport(true); if (Q.length) await gap(450); } }));
    // the ones whose search failed get one more try, slowly, one at a time
    const again = me.rows.filter(r => r.st === 'err');
    if (again.length && IMP === me) { await gap(2500); for (const r of again) { if (IMP !== me) break; await matchOne(r); paintImport(true); await gap(1100); } }
    if (IMP === me) { me.busy = false; paintImport(); }
  }
  const stTag = r => r.st === 'wait' ? '<span class="tg-st wait">Matching</span>' : r.st === 'err' ? '<span class="tg-st no">Couldn\'t search</span>' : r.pick < 0 ? '<span class="tg-st no">Not found</span>' : r.st === 'unsure' ? '<span class="tg-st un">Check</span>' : r.st === 'fixed' ? '<span class="tg-st ok">Fixed</span>' : '';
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
      <div class="tg-alts">${!(r.c || []).length ? `<p class="s tg-none" id="tgnone">${r.st === 'wait' ? '' : 'Searching…'}</p>` : ''}${(r.c || []).map((c, k) => `<div class="tg-altw"><button class="tg-alt${k === r.pick ? ' on' : ''}" data-tg="pick" data-i="${i}" data-c="${k}"><img src="${esc(M.art(c))}" alt=""><div class="tx"><b class="one">${esc(c.t)}</b><span class="one">${esc(M.an(c))}${c.d ? ' · ' + M.clock(c.d) : ''}${c.kind === 'video' ? ' · video' : ''}</span></div>${k === r.pick ? ic('check') : ''}</button><button class="tg-pv press" data-tg="prev" data-i="${i}" data-c="${k}" aria-label="Play it">${ic('play', 1)}</button></div>`).join('') || '<p class="foot">YouTube Music had nothing close.</p>'}
      <button class="tg-alt${r.pick < 0 ? ' on' : ''}" data-tg="pick" data-i="${i}" data-c="-1"><div class="tg-skip">${ic('x')}</div><div class="tx"><b>Leave it out</b><span>This song won't be imported</span></div></button></div>
      <form class="tg-in" data-i="${i}" id="tgfixf" style="margin-top:12px"><input class="inp" id="tgfixq" placeholder="Search for it yourself" value="${esc(r.s.t + ' ' + r.s.a.split(/,\s*/)[0])}"><button class="pill g press" type="submit">Search</button></form>`);
    if (!(r.c || []).length && r.st !== 'wait') fixSearch(i, r.s.t + ' ' + r.s.a.split(/,\s*/)[0]);
  }
  // Fix's own search: what comes back is listed to choose from, each with a play button to hear it first
  function fixSearch(i, q) {
    const r = IMP && IMP.rows[i]; if (!r || !q) return;
    j('/api/m/search?f=songs&q=' + enc(q)).then(d => {
      if (!IMP || IMP.rows[i] !== r) return;
      r.c = [].concat(d.top && d.top.id ? [d.top] : [], d.songs || [], d.videos || []).filter(M.playable).filter((x, k, a) => a.findIndex(y => y.id === x.id) === k).slice(0, 8).map(x => Object.assign(x, { sc: score(x, r.s) }));
      r.pick = r.c.length ? 0 : -1; r.st = r.c.length ? 'fixed' : 'none'; fixSheet(i); paintImport();
      if (!r.c.length) { const n = $('#tgnone'); if (n) n.textContent = 'Nothing came back. Try other words.'; }
    }).catch(() => { const n = $('#tgnone'); if (n) n.textContent = 'Search could not be reached. Try again in a minute.'; else toast('Search could not be reached'); });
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
  // A room is a topic on ntfy.sh. Every post is sealed (AES-GCM) with a key made from the room code, so the relay only
  // ever carries ciphertext. The host's phone is the room: it plays, and tells everyone what plays, where, what comes
  // next and who is here; guests follow it to the second. Only the host plays, pauses, seeks and skips. Everyone adds
  // songs and changes their order. ntfy.sh takes about 250 posts a day from one address, so posts are few: a heartbeat
  // every three minutes only while someone else is here (half as often once the day's posts run low), edits gathered
  // for a second and a half, a state that never outgrows one post.
  const RK = 'gt.music.room', CODEA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', COLS = ['#ff375f', '#0a84ff', '#30d158', '#ff9f0a', '#bf5af2', '#64d2ff'];
  const colOf = id => COLS[[...String(id)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % COLS.length];
  const ini = n => (String(n || '?').trim()[0] || '?').toUpperCase();
  const b64 = u => btoa(String.fromCharCode(...u)), unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const AWAY = 7 * 60e3, HELD = 30 * 60e3, BEAT = 180e3, QN = 15, LOGN = 60, BUDGET = 220, PMAX = 2700;
  let R = null;   // { code, host, me:{id,n}, hostId, key, topic, es, conn, err, members:{id:{n,at,hw,aw}}, chat:[], by:{}, state, log:[], evq:[], kicked:Set, mv:[] }
  const meId = () => { let id = localStorage.getItem('gt.music.me'); if (!id) { id = Math.random().toString(36).slice(2, 10); localStorage.setItem('gt.music.me', id); } return id; };
  // a room message can run to two lines: the toast wraps for these and goes back to one line for the next toast
  const TW = new Set();
  function tw(s) { TW.add(s); toast(s); const t = $('#toast'); if (t) t.classList.add('tg-w'); }
  (function () { const t = $('#toast'); if (t) new MutationObserver(() => { if (!TW.has(t.textContent)) t.classList.remove('tg-w'); }).observe(t, { childList: true, characterData: true, subtree: true }); })();
  const te = new TextEncoder();
  async function keys(code) {
    const c = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const base = await crypto.subtle.importKey('raw', te.encode(c), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: te.encode('genretube-together-v1'), iterations: 150000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode('genretube-room:' + c)));
    return { key, topic: 'gtm-' + [...h.slice(0, 16)].map(x => x.toString(16).padStart(2, '0')).join('') };
  }
  // a room code from whatever was typed or pasted: the six boxes take "GT-48K2Q7", "48k2q7" or a whole shared message
  function codeOf(raw) {
    const u = String(raw || '').toUpperCase(), m = /GT[\s-]?([A-Z0-9]{6})(?![A-Z0-9])/.exec(u);
    if (m) return m[1];
    const c = u.replace(/[^A-Z0-9]/g, '');
    if (/^\s*GT/.test(u) && c.length <= 8) return c.slice(2);   // GT typed first is the prefix the boxes already show
    return c.slice(0, 6);
  }
  // the day's posts from this phone (ntfy.sh's limit is per address)
  const BK = 'gt.music.room.n';
  const spent = () => { try { const o = JSON.parse(localStorage.getItem(BK) || '{}'); return o.d === M.dayKey() ? o.n || 0 : 0; } catch (e) { return 0; } };
  const spend = () => { try { localStorage.setItem(BK, JSON.stringify({ d: M.dayKey(), n: spent() + 1 })); } catch (e) { /* full */ } };

  async function seal(key, s) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(s)));
    const all = new Uint8Array(12 + ct.length); all.set(iv); all.set(ct, 12); return b64(all);
  }
  async function unseal(key, e) {   // null: not ours, or not for this room
    try { const m = JSON.parse(e.data); if (!m.message) return null; const u = unb64(m.message); const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, key, u.slice(12)); return JSON.parse(new TextDecoder().decode(pt)); } catch (er) { return null; }
  }
  // one post, never bigger than the relay takes: a state loses the far end of its queue first
  function fit(o) {
    let s = JSON.stringify(o);
    while (te.encode(s).length > PMAX && o.q && o.q.length) { o.q.pop(); s = JSON.stringify(o); }
    if (te.encode(s).length > PMAX) { delete o.ev; delete o.qa; delete o.by; s = JSON.stringify(o); }
    return s;
  }
  async function post(ctx, o) {
    const b = await seal(ctx.key, fit(Object.assign({ from: meId(), n: ctx.n, v: 2 }, o)));
    let d; try { d = await j(`/api/m/ntfy?t=${ctx.topic}&b=${enc(b)}`); } catch (e) { d = { ok: false, status: 0 }; }
    spend();
    if (!d || !d.ok) throw Object.assign(new Error('relay'), { status: (d && d.status) || 0 });
  }
  const ERRS = { busy: 'The room relay is busy. Updates will be slower for a minute.', offline: "You're offline. The room catches up when you're back.", down: 'The room relay is not answering. Trying again.' };
  let sendQ = Promise.resolve(), errT = 0, lastSent = 0;
  function send(o, tries = 0) {
    if (!R) return Promise.resolve();
    const r = R; lastSent = Date.now();
    sendQ = sendQ.then(() => (R === r ? post({ key: r.key, topic: r.topic, n: r.me.n }, o) : null)).then(() => { if (r.err) { r.err = ''; paintRoom(); } }).catch(e => {
      if (R !== r) return;
      const st = e.status || 0;
      r.err = st === 429 ? 'busy' : !st || navigator.onLine === false ? 'offline' : 'down';
      paintRoom();
      // what someone did (a song added or moved, a message, a removal) is tried once more; a state is replaced by the next one anyway
      if (tries < 1 && /^(add|move|chat|kick)$/.test(o.k)) setTimeout(() => { if (R === r) send(o, tries + 1); }, st === 429 ? 20e3 : 5e3);
      if (Date.now() - errT > 30e3) { errT = Date.now(); tw(ERRS[r.err]); }
    });
    return sendQ;
  }
  async function open(e) {
    if (!R) return;
    const r = R, o = await unseal(r.key, e);
    if (R !== r || !o || o.from === R.me.id) return;
    handle(o);
  }

  // what happened in the room, as this phone saw it; the host's own doings go out with its next state
  function logAdd(tx, at, out) {
    if (!R) return;
    at = at || Date.now();
    if (R.log.some(x => x[1] === tx && Math.abs(x[0] - at) < 8000)) return;
    R.log.push([at, tx]); R.log.sort((a, b) => a[0] - b[0]); if (R.log.length > LOGN) R.log = R.log.slice(-LOGN);
    if (R.host && out) R.evq.push([at, out]);
    keep();
  }
  // the room survives a reload (six hours): its code, who the host removed, the last of what happened
  function keep() { if (!R) return; try { localStorage.setItem(RK, JSON.stringify({ code: R.code, host: R.host, at: Date.now(), kicked: [...R.kicked].slice(-30), log: R.log.slice(-30) })); } catch (e) { /* fine */ } }

  const away = v => !!v && (v.hw || Date.now() - v.at > AWAY);
  function seen(o) {
    if (!o.from) return false;
    const was = R.members[o.from];
    R.members[o.from] = { n: String(o.n || 'Guest').slice(0, 24), at: Date.now(), hw: false, aw: false };
    if (was && was.aw) logAdd(`${R.members[o.from].n} is back`);
    return !was;
  }
  // who has gone quiet (Away: their place is kept) and who has been gone too long
  function sweep() {
    if (!R) return false;
    let ch = false;
    for (const [id, v] of Object.entries(R.members)) {
      if (Date.now() - v.at > HELD && !(!R.host && id === R.hostId)) { delete R.members[id]; logAdd(`${v.n} left`); ch = true; continue; }
      const a = away(v);
      if (a !== !!v.aw) { v.aw = a; if (a) logAdd(`${v.n} is away`); ch = true; }
    }
    return ch;
  }
  const titleOf = id => { const L = R.host ? M.ST.queue.concat(M.ST.radio.slice(0, 3)) : ((R.state && R.state.q) || []).concat((R.state && R.state.qa) || []); const x = L.find(y => y.id === id); return x ? x.t : ''; };
  function applyMove(id, after) {   // the host's queue: the song goes after another one, or to the top
    const Q = M.ST.queue, i = Q.findIndex(x => x.id === id); if (i < 0 || id === after) return false;
    const [x] = Q.splice(i, 1);
    let to = 0; if (after) { const k = Q.findIndex(y => y.id === after); to = k < 0 ? i : k + 1; }
    Q.splice(Math.min(to, Q.length), 0, x); M.addQueue([]); return true;
  }
  let pkAns = 0;
  const kAns = {};
  function handle(o) {
    if (R.host && R.kicked.has(o.from)) { if (o.k === 'hi' && Date.now() - (kAns[o.from] || 0) > 20e3) { kAns[o.from] = Date.now(); send({ k: 'kick', who: o.from }); } return; }   // removed: told again, heard no more
    if (o.k === 'hi' && o.peek) { if (R.host && Date.now() - pkAns > 8000) { pkAns = Date.now(); broadcast(); } return; }   // someone looking before they join
    if (o.k === 'kick') {
      if (R.hostId && o.from !== R.hostId) return;
      if (o.who === R.me.id) { const h = o.n || 'The host'; leave(true); tw(`${h} removed you from the room`); return; }
      const w = R.members[o.who]; if (w) { logAdd(`${o.n || 'The host'} removed ${w.n}`); delete R.members[o.who]; paintRoom(); }
      return;
    }
    const isNew = seen(o), nm = R.members[o.from] ? R.members[o.from].n : 'Someone';
    if (o.k === 'hi') { if (isNew) logAdd(`${nm} joined`); if (R.host) broadcast(); paintRoom(); return; }
    if (o.k === 'bye') { delete R.members[o.from]; if (o.from === R.hostId) { tw(`${o.n || 'The host'} closed the room`); leave(true); return; } logAdd(`${nm} left`); paintRoom(); return; }
    if (o.k === 'ping') { paintRoom(); return; }
    if (o.k === 'chat') { R.chat.push({ from: o.from, n: o.n, text: String(o.text || '').slice(0, 300), at: Date.now() }); R.chat = R.chat.slice(-60); paintRoom(); return; }
    if (o.k === 'add' && o.tr && o.tr.id) {
      logAdd(`${nm} added ${o.tr.t}`);
      if (R.host) { M.addQueue([o.tr], !!o.nx); R.by[o.tr.id] = nm; tw(`${nm} added ${o.tr.t}`); broadcast(); } else paintRoom();
      return;
    }
    if (o.k === 'move' && Array.isArray(o.mv)) {
      o.mv.slice(0, 20).forEach(m => { if (!Array.isArray(m)) return; const t = titleOf(m[0]); if (t) logAdd(`${nm} moved ${t}`); if (R.host) applyMove(m[0], m[1] || null); });
      if (R.host) broadcast(); else paintRoom();
      return;
    }
    if (o.k === 'state' && !R.host) {
      o.rx = Date.now(); R.hostId = o.from; R.state = o;
      // the host's list says who is here; what this phone heard itself in the last minute wins
      const here = new Set([o.from]);
      (o.m || []).forEach(x => { if (!x || !x.id || x.id === R.me.id) return; here.add(x.id); const w = R.members[x.id]; if (!w) R.members[x.id] = { n: String(x.n || 'Guest').slice(0, 24), at: Date.now(), hw: !!x.aw, aw: !!x.aw }; else { w.n = String(x.n || w.n).slice(0, 24); w.hw = !!x.aw && Date.now() - w.at > 60e3; } });
      for (const id of Object.keys(R.members)) if (!here.has(id) && Date.now() - R.members[id].at > 60e3) delete R.members[id];
      (o.ev || []).forEach(x => { if (Array.isArray(x) && x[1]) logAdd(String(x[1]).slice(0, 200), +x[0] || Date.now()); });
      sweep(); follow(); paintRoom();
    }
  }
  // the host's state: what's playing, where, the next songs, who is here, what the host did since the last one
  const qi = x => ({ id: x.id, t: x.t, a: (x.a || []).slice(0, 2).map(a => ({ n: a.n })) });
  const qsig = () => M.ST.queue.slice(0, QN).map(x => x.id).join(',') + '|' + (M.ST.queue.length ? '' : M.ST.radio.slice(0, 3).map(x => x.id).join(','));
  let qSig = '', lastB = 0, bT = 0, qT = 0, mvT = 0;
  function broadcast() {
    clearTimeout(bT); clearTimeout(qT);
    if (!R || !R.host) return;
    const c = M.cur(), m = M.media(), Q = M.ST.queue;
    sweep();
    const mem = Object.entries(R.members).map(([id, v]) => Object.assign({ id, n: v.n }, away(v) ? { aw: 1 } : {}));
    const q = Q.slice(0, QN).map(qi), qa = Q.length ? [] : M.ST.radio.slice(0, 3).map(qi);
    const ids = new Set([c && c.id].concat(q.map(x => x.id))), by = {};
    for (const k in R.by) if (ids.has(k)) by[k] = R.by[k];
    const ev = R.evq.splice(0, 8);
    send(Object.assign({ k: 'state', song: c ? M.slim(c) : null, t: m && m.src ? m.currentTime : 0, playing: M.playing(), at: Date.now(), q, by, m: mem, hn: R.me.n }, qa.length ? { qa } : {}, ev.length ? { ev } : {}));
    qSig = qsig(); lastB = Date.now();
    paintRoom();
  }
  const soon = () => { clearTimeout(bT); bT = setTimeout(broadcast, 500); };
  // every 30 seconds: the heartbeat when it's due (only while someone else is here), Away and gone
  let beatN = 0;
  setInterval(() => {
    if (!R) return;
    if (sweep()) paintRoom();
    if (spent() >= BUDGET && beatN++ % 2) return;
    if (R.host) { if (Object.keys(R.members).length && Date.now() - lastB > BEAT - 10e3) broadcast(); }
    else if (Date.now() - lastSent > BEAT - 10e3) send({ k: 'ping' });
  }, 30e3);
  // the host's own queue edits (moved, removed, added from anywhere) go out together, a second and a half after the last
  setInterval(() => { if (!R || !R.host) return; const s = qsig(); if (s !== qSig) { qSig = s; clearTimeout(qT); qT = setTimeout(broadcast, 1500); } }, 2000);

  // a guest follows: same song, same second (within a second and a half), playing or paused with the host
  const RAW = { toggle: M.toggle, seek: M.seek, playOne: M.playOne, playList: M.playList, next: M.next, prev: M.prev };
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
      RAW.playOne(s.song, 'Listening together');
      const go = () => { if (!R || !R.state || !R.state.song || R.state.song.id !== s.song.id) return; if (Math.abs(m.currentTime - want()) > 1.5) RAW.seek(want()); if (!s.playing) m.pause(); };
      m.addEventListener('playing', go, { once: true });
      return;
    }
    loading = null;
    if (s.playing && !M.playing()) RAW.toggle(); else if (!s.playing && M.playing()) m.pause();
    if (m.src && m.readyState > 0 && Math.abs(m.currentTime - want()) > 1.5) RAW.seek(want());
  }
  // a guest keeps checking it is still with the host (a stall, a skipped beat, a song that ended early)
  setInterval(() => { if (R && !R.host && R.state && !document.hidden) follow(); }, 4000);

  /* the room's rule: the host plays, pauses, seeks and skips; everyone adds songs and changes their order.
     A guest's tap on a host-only control says so instead of doing nothing, and a song a guest picks is offered to the room. */
  const guest = () => !!(R && !R.host);
  const hostName = () => !R ? '' : R.host ? R.me.n : (R.members[R.hostId] || {}).n || (R.state && (R.state.hn || R.state.n)) || '';
  let refT = 0;
  function refuse(pick) {
    if (Date.now() - refT < 1500) return; refT = Date.now();
    const h = hostName();
    tw(pick ? (h ? `In ${h}'s room, ${h} picks what plays. Add songs to the room's queue instead.` : "In this room, the host picks what plays. Add songs to the room's queue instead.")
      : `Only ${h || 'the host'} can play, pause or skip in this room. You can add songs and change their order.`);
  }
  // a song row, read off the page when the row has no list behind it
  function scrape(el) {
    const id = el && (el.dataset.id || (el.closest('[data-id]') || {}).dataset && el.closest('[data-id]').dataset.id); if (!id) return null;
    const t = (el.querySelector('.hl, b, h3') || {}).textContent || '', a = ((el.querySelector('.sub, span') || {}).textContent || '').split(' · ')[0];
    const im = el.querySelector('img');
    return { id, t: t.trim() || 'A song', a: a.trim() ? [{ n: a.trim() }] : [], th: im ? im.getAttribute('src') || '' : '', kind: 'song' };
  }
  let OFFER = null;
  function offerAdd(tr) {
    if (!tr || !tr.id || !M.playable(tr)) { refuse(true); return; }
    OFFER = M.slim(tr); const h = hostName();
    M.sheet(`<div class="tg-off"><h3 class="adh">Add to the room?</h3>
      <div class="tg-np"><img src="${esc(M.art(OFFER))}" alt=""><div class="tx"><b class="one">${esc(OFFER.t)}</b><span class="one">${esc(M.an(OFFER))}</span></div></div>
      <p class="s">${h ? esc(h) + ' picks' : 'The host picks'} what plays here. Your song joins the room's queue for everyone.</p>
      <div class="btn2"><button class="pill press" data-tg="offadd">Add to the queue</button><button class="pill g press" data-tg="offadd" data-nx="1">Play it next</button></div></div>`);
  }
  function roomAdd(tr, nx) {
    if (!R || !tr || !tr.id) return;
    tr = M.slim(tr);
    if (R.host) { M.addQueue([tr], !!nx); R.by[tr.id] = R.me.n; logAdd(`You added ${tr.t}`, 0, `${R.me.n} added ${tr.t}`); broadcast(); }
    else {
      send(Object.assign({ k: 'add', tr }, nx ? { nx: 1 } : {})); logAdd(`You added ${tr.t}`);
      if (R.state) { const q = R.state.q = R.state.q || []; if (nx) q.unshift(qi(tr)); else q.push(qi(tr)); R.state.by = Object.assign({}, R.state.by, { [tr.id]: R.me.n }); }
      paintRoom();
    }
    tw(nx ? `${tr.t} plays next in the room` : `Added ${tr.t} to the room`);
  }
  const PB = /^(toggle|next|prev|jb|jf|bestpart|bestgo)$/, PICKS = /^(playall|shufall|dialplay|lmix|lmixplay|dig|aradio|aplay)$/;
  let MROW = null;
  addEventListener('click', e => {
    if (!guest() || !e.target.closest) return;
    const t = e.target, stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    const a = t.closest('[data-a]'), k = a && a.dataset.a;
    if (k === 'more') { MROW = a; return; }
    if (k && PB.test(k)) { stop(); refuse(); return; }
    if (k && PICKS.test(k)) { stop(); refuse(true); return; }
    if (k === 'que') { stop(); M.closeNP(); location.hash = 'together'; return; }   // the queue that matters is the room's
    const mi = t.closest('#sheet [data-m]');
    if (mi) {
      const m = mi.dataset.m;
      if (m === 'radio') { stop(); M.closeSheet(); refuse(true); return; }
      if ((m === 'playnext' || m === 'addq') && MROW && MROW.isConnected) { const tr = M.track(MROW) || scrape(MROW.closest('[data-play]') || MROW); if (tr) { stop(); M.closeSheet(); roomAdd(tr, m === 'playnext'); return; } }
      return;
    }
    const pl = t.closest('[data-play]');
    if (pl && !(a && pl.contains(a))) {
      stop();
      const s = R.state && R.state.song;
      if (s && pl.dataset.id === s.id) { M.openNP(); return; }   // the room's song: the player, as it is
      offerAdd(M.track(pl) || scrape(pl)); return;
    }
    const ln = t.closest('.ln[data-li]'); if (ln && ln.dataset.at) { stop(); refuse(); }
  }, true);
  addEventListener('pointerdown', e => { if (guest() && e.target.closest && e.target.closest('[data-scrub], #np .vin .rec')) { e.preventDefault(); e.stopImmediatePropagation(); refuse(); } }, true);
  addEventListener('keydown', e => { if (guest() && e.code === 'Space' && !(e.target.closest && e.target.closest('input, textarea'))) { e.preventDefault(); e.stopImmediatePropagation(); refuse(); } }, true);
  // the laptop's window, its keys and media keys, other pages: they all come through these
  ['toggle', 'next', 'prev', 'seek'].forEach(k => { M[k] = function () { if (guest()) { refuse(); return; } return RAW[k].apply(this, arguments); }; });
  M.playOne = function (tr) { if (guest()) { offerAdd(tr); return; } return RAW.playOne.apply(this, arguments); };
  M.playList = function (list, i) { if (guest()) { offerAdd(list && list[i || 0]); return; } return RAW.playList.apply(this, arguments); };
  // the notification, the lock screen, earbuds
  if (window.GT_MUSIC && GT_MUSIC.act) { const act0 = GT_MUSIC.act; GT_MUSIC.act = function (a) { if (guest() && /^(play|pause|toggle|next|prev|fwd|back|seek)$/.test(a)) { refuse(); try { M.rk().sync(); } catch (er) { /* fine */ } return; } return act0.apply(this, arguments); }; }

  async function join(code, host, back, nm) {
    const cc = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!/^GT[A-Z0-9]{6}$/.test(cc)) { tw('Room codes look like GT-48K2Q7'); return; }
    code = 'GT-' + cc.slice(2);
    const name = String(nm || ($('#tgname') || {}).value || M.SET.tgName || '').trim().slice(0, 24) || 'Guest';
    M.SET.tgName = name; M.saveSet();
    let kept = null; try { kept = back ? JSON.parse(localStorage.getItem(RK) || 'null') : null; } catch (e) { /* none */ }
    if (R) leave(true);
    const k = await keys(code);
    R = Object.assign({ code, host, me: { id: meId(), n: name }, hostId: host ? meId() : '', members: {}, chat: [], by: {}, state: null, log: [], evq: [], kicked: new Set(), mv: [], conn: '', err: '' }, k);
    if (kept && kept.code === code) { R.kicked = new Set(kept.kicked || []); R.log = Array.isArray(kept.log) ? kept.log : []; }
    M.hold = !host;   // a guest's song end waits for the host instead of playing its own next song
    if (!back) logAdd(host ? 'You opened the room' : 'You joined');
    keep();
    paintRoom();
    await connect();
    if (!R || R.code !== code) return;
    send({ k: 'hi' });
    if (host) { if (M.cur()) R.by[M.cur().id] = name; broadcast(); }
    if (back) { paintRoom(); return; }   // back after a reload: no toast, stay on the page you were on
    tw(host ? `Room ${code} is open. Share the code.` : `Joined ${code}`);
    if (location.hash === '#together') paintRoom(); else location.hash = 'together';
  }
  // listen to the room (ntfy keeps none of it: posts go out with Cache: no). After a drop a guest says hi again and the host answers with where it is
  function connect() {
    if (!R) return Promise.resolve();
    if (R.es) R.es.close();
    const es = new EventSource(`https://ntfy.sh/${R.topic}/sse`);
    es.onmessage = open;
    es.onopen = () => { if (R && R.es === es && R.conn !== 'on') { const was = R.conn; R.conn = 'on'; if (was === 'off') paintRoom(); } };
    es.onerror = () => {
      if (!R || R.es !== es) return;
      if (R.conn !== 'off') { R.conn = 'off'; paintRoom(); }
      if (es.readyState === 2) setTimeout(() => { if (R && R.es === es) connect().then(() => { if (R && !R.host) send({ k: 'hi' }); }); }, 4000);
    };
    R.es = es;
    return new Promise(ok => { es.addEventListener('open', ok, { once: true }); setTimeout(ok, 6000); });
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && R && (!R.es || R.es.readyState === 2)) { connect(); if (!R.host) send({ k: 'hi' }); } });
  function leave(silent) {
    if (!R) return;
    const r = R;
    if (!silent) send({ k: 'bye' });
    clearTimeout(mvT); R = null; M.hold = false; DR = null;
    setTimeout(() => { if (r.es) r.es.close(); }, 1500);
    try { localStorage.removeItem(RK); } catch (e) { /* fine */ }
    paintRoom();
  }
  onHook('change', () => {
    if (R && R.host) soon();
    // anything that changed a guest's song past the guards (a gesture, another page): back to the room's song
    if (guest() && R.state && R.state.song && !following) { const c = M.cur(); if (c && c.id !== R.state.song.id) { loading = null; follow(); refuse(true); } }
  });
  let lastPl = null;
  onHook('state', p => { if (R && R.host && p !== lastPl) soon(); lastPl = p; });
  // the media clock: a host seek goes out to everyone
  (function () { const m = M.media(); if (!m) return; m.addEventListener('seeked', () => { if (R && R.host && !following) soon(); }); })();

  /* ---- joining: six boxes, then a look at the room before you're in it ---- */
  let PK = null, pkLast = '';
  function pkEnd() { if (!PK) return; clearTimeout(PK.tm); clearInterval(PK.iv); if (PK.es) PK.es.close(); PK = null; }
  async function peek(raw) {
    const cc = codeOf(raw);
    if (cc.length !== 6) { tw('Room codes have 6 letters and numbers, like GT-48K2Q7'); return; }
    const code = 'GT-' + cc;
    if (R && R.code === code) { location.hash = 'together'; return; }
    pkEnd();
    const name = String(($('#tgname') || {}).value || M.SET.tgName || '').trim().slice(0, 24);
    const me = PK = { code, st: null, none: false, err: false, n: name };
    pkSheet();
    const k = await keys(code); if (PK !== me) return;
    Object.assign(me, k);
    const es = me.es = new EventSource(`https://ntfy.sh/${k.topic}/sse`);
    es.onmessage = async e => {
      const o = await unseal(k.key, e); if (PK !== me || !o || o.from === meId()) return;
      if (o.k === 'state') { me.st = o; me.none = false; pkSheet(); }
      else if (o.k === 'bye' && me.st && o.from === me.st.from) { me.st = null; me.none = true; pkSheet(); }
      else if (o.k === 'kick' && o.who === meId()) { me.st = null; me.none = true; me.out = o.n || 'The host'; pkSheet(); }
    };
    await new Promise(ok => { es.addEventListener('open', ok, { once: true }); setTimeout(ok, 5000); });
    if (PK !== me) return;
    // ask whoever is in the room what's playing (one sealed post); the host answers, a guest doesn't
    post({ key: k.key, topic: k.topic, n: name || 'Guest' }, { k: 'hi', peek: 1 }).catch(() => { if (PK === me && !me.st) { me.none = true; me.err = true; pkSheet(); } });
    me.tm = setTimeout(() => { if (PK === me && !me.st) { me.none = true; pkSheet(); } }, 9000);
    me.iv = setInterval(() => { if (PK === me && !document.body.classList.contains('sh-on')) pkEnd(); }, 800);   // the sheet was closed
  }
  function pkSheet() {
    if (!PK) return;
    const st = PK.st, nmI = $('#tgpkn'), nm = nmI ? nmI.value : PK.n;
    let h;
    if (st) {
      const host = st.hn || st.n || 'Someone', mem = [[st.from, host]].concat((st.m || []).filter(x => x && x.id && !x.aw).map(x => [x.id, x.n])), n = mem.length, s = st.song;
      h = `<div class="tg-pkav">${mem.slice(0, 3).map(([id, x]) => ava(id, x)).join('')}${n > 3 ? `<span class="tg-av tg-avn">+${n - 3}</span>` : ''}</div>
        <h3>Join ${esc(host)}'s room?</h3><p class="s">${n} listening · ${esc(host)} controls playback · <span class="tg-nw">${esc(PK.code)}</span></p>
        ${s ? `<div class="tg-np"><img src="${esc(M.art(s))}" alt=""><div class="tx"><small class="tg-ey"><i class="${st.playing ? 'on' : ''}"></i>${st.playing ? 'Playing now' : 'Paused'}</small><b class="one">${esc(s.t)}</b><span class="one">${esc(M.an(s))}</span></div></div>` : '<p class="s tg-pk0">Nothing playing yet.</p>'}
        <label class="tg-lb" for="tgpkn">Your name</label><input class="inp tg-big" id="tgpkn" maxlength="24" placeholder="What friends see" autocomplete="off" value="${esc(nm || '')}">
        <button class="pill press tg-wide" data-tg="pkjoin">Join</button><button class="tg-txt" data-tg="pkx">Not now</button>`;
    } else if (PK.out) {
      h = `<h3>You can't join this room</h3><p class="s">${esc(PK.out)} removed you from ${esc(PK.code)}.</p><button class="pill press tg-wide" data-tg="pkx">Close</button>`;
    } else if (PK.none) {
      h = `<h3>No one answered</h3><p class="s">${PK.err ? 'The room relay could not be reached. Check your connection and try again.' : `Nobody is in ${esc(PK.code)} right now. Check the code, or ask the host to open the room first.`}</p>
        <button class="pill press tg-wide" data-tg="pkretry">Try again</button><button class="tg-txt" data-tg="pkjoin">Join anyway</button>`;
    } else h = `<div class="tg-pkw8"><span class="tg-spin" aria-hidden="true"></span><b>Looking for ${esc(PK.code)}</b><span>Asking the room what's playing</span></div><button class="tg-txt" data-tg="pkx">Cancel</button>`;
    const w = $('#sheet .tg-pkw');
    if (w && document.body.classList.contains('sh-on')) w.innerHTML = h; else M.sheet(`<div class="tg-pkw">${h}</div>`);
  }
  function paintCode(inp) {
    const f = inp.closest('form'), c = codeOf(inp.value);
    if (inp.value !== c) inp.value = c;
    $$('.tg-cells i', f).forEach((x, i) => { x.textContent = c[i] || ''; x.classList.toggle('f', !!c[i]); x.classList.toggle('on', document.activeElement === inp && i === Math.min(c.length, 5) && !(i === 5 && c[5])); });
    const b = $('button[type=submit]', f); if (b) b.disabled = c.length !== 6;
    if (c.length === 6 && c !== pkLast) { pkLast = c; inp.blur(); peek(c); }   // all six: look at the room straight away
    if (c.length < 6) pkLast = '';
  }
  document.addEventListener('input', e => { if (e.target.id === 'tgcode') paintCode(e.target); });
  document.addEventListener('focusin', e => { if (e.target.id === 'tgcode') paintCode(e.target); });
  document.addEventListener('focusout', e => { if (e.target.id === 'tgcode') setTimeout(() => { if (e.target.isConnected) paintCode(e.target); }, 0); });

  /* ---- Up next: everyone drags a song by its handle to change the order ---- */
  let DR = null;
  // the scroller the list sits in (the page on the phone, the Music pane on the laptop)
  const scroller = el => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowY; if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) return p; } return document.scrollingElement; };
  document.addEventListener('pointerdown', e => {
    const g = e.target.closest && e.target.closest('#tgroom .tg-grip'); if (!g || !R || e.button > 0) return;
    const row = g.closest('.tg-qr'), rows = $$('.tg-qr.dg', row.parentNode), i0 = rows.indexOf(row); if (i0 < 0) return;
    e.preventDefault(); try { g.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
    const sc = scroller(row);
    // rows can be one or two lines tall: each row's middle decides when the song passes it
    DR = { row, rows, i0, to: i0, y0: e.clientY, cy: e.clientY, sc, s0: sc.scrollTop, h: row.getBoundingClientRect().height, pid: e.pointerId, ids: rows.map(r => r.dataset.qid), mids: rows.map(r => { const b = r.getBoundingClientRect(); return b.top + b.height / 2; }) };
    row.classList.add('tg-lift'); rows.forEach(r => { if (r !== row) r.classList.add('tg-mv'); });
  });
  function drMove() {
    const d = DR, dy = d.cy - d.y0 + d.sc.scrollTop - d.s0, c = d.mids[d.i0] + dy, last = d.mids.length - 1;
    let to = d.i0;
    d.mids.forEach((m, k) => { if (k > d.i0 && c > m) to = Math.max(to, k); if (k < d.i0 && c < m) to = Math.min(to, k); });
    d.row.style.transform = `translateY(${Math.max(d.mids[0] - d.mids[d.i0] - 8, Math.min(d.mids[last] - d.mids[d.i0] + 8, dy))}px)`;
    if (to !== d.to) { d.to = to; d.rows.forEach((r, k) => { if (r === d.row) return; const sh = k > d.i0 && k <= to ? -d.h : k < d.i0 && k >= to ? d.h : 0; r.style.transform = sh ? `translateY(${sh}px)` : ''; }); }
  }
  // held near the top or bottom edge: the list scrolls on its own, faster the closer the finger is
  function drEdge() {
    const d = DR; if (!d) return;
    const doc = d.sc === document.scrollingElement, b = doc ? { top: 0, bottom: innerHeight } : d.sc.getBoundingClientRect();
    const desk = document.documentElement.classList.contains('desk'), top = b.top + (doc && !desk ? 110 : 70), bot = b.bottom - (doc && !desk ? 170 : 70);
    const v = d.cy < top ? -Math.min(18, (top - d.cy) / 4) : d.cy > bot ? Math.min(18, (d.cy - bot) / 4) : 0;
    const s = d.sc.scrollTop; if (v) d.sc.scrollTop = s + v;
    if (!v || d.sc.scrollTop === s) { d.raf = 0; return; }
    drMove(); d.raf = requestAnimationFrame(drEdge);
  }
  document.addEventListener('pointermove', e => {
    if (!DR || e.pointerId !== DR.pid) return;
    DR.cy = e.clientY; drMove();
    if (!DR.raf) DR.raf = requestAnimationFrame(drEdge);
  });
  const drEnd = e => {
    if (!DR || e.pointerId !== DR.pid) return;
    const d = DR; DR = null; if (d.raf) cancelAnimationFrame(d.raf);
    d.rows.forEach(r => { r.style.transform = ''; r.classList.remove('tg-lift', 'tg-mv'); });
    if (R && d.to !== d.i0) dropMove(d.ids[d.i0], d.i0, d.to, d.ids); else paintRoom();
  };
  document.addEventListener('pointerup', drEnd); document.addEventListener('pointercancel', drEnd);
  function dropMove(id, from, to, ids) {
    const order = ids.slice(); order.splice(from, 1); order.splice(to, 0, id);
    const after = to ? order[to - 1] : null, t = titleOf(id) || 'a song';
    if (R.host) { applyMove(id, after); logAdd(`You moved ${t}`, 0, `${R.me.n} moved ${t}`); qSig = qsig(); clearTimeout(qT); qT = setTimeout(broadcast, 1500); }
    else {
      const q = R.state && R.state.q; if (q) { const i = q.findIndex(y => y.id === id); if (i >= 0) { const [y] = q.splice(i, 1); q.splice(to, 0, y); } }
      R.mv.push([id, after]); logAdd(`You moved ${t}`);
      clearTimeout(mvT); mvT = setTimeout(() => { if (R && R.mv.length) send({ k: 'move', mv: R.mv.splice(0, 20) }); }, 1500);   // moves made together go as one post
    }
    paintRoom();
  }

  const ava = (id, n, cls) => `<span class="tg-av${cls ? ' ' + cls : ''}" style="background:${colOf(id)}" title="${esc(n)}">${esc(ini(n))}</span>`;
  const tm = at => new Date(at).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' });
  function paintRoom() {
    const box = $('#tgroom'); if (!box) return;
    if (!R) {
      box.innerHTML = `<div class="fx tg-room"><h4>Start or join a room</h4><p class="s">Share a code. Everyone hears the same second of the same song. The host plays and skips; anyone can add songs and change their order.</p>
        <label class="tg-lb" for="tgname">Your name</label><input class="inp tg-big" id="tgname" maxlength="24" placeholder="What friends see" value="${esc(M.SET.tgName || '')}" autocomplete="off">
        <button class="pill press tg-wide" data-tg="host">${ic('users')}Start a room</button>
        <div class="tg-or"><span>or join one</span></div>
        <form class="tg-jf" id="tgjf" autocomplete="off"><label class="tg-code"><span class="tg-pre">GT</span><span class="tg-cells" aria-hidden="true">${'<i></i>'.repeat(6)}</span><input id="tgcode" class="tg-ci" type="text" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="80" aria-label="Room code: 6 letters and numbers"></label><button class="pill g press tg-wide" type="submit" disabled>Join</button></form></div>
        <p class="foot" style="margin:18px 0 8px">Rooms pass through ntfy.sh, a free open-source relay. Every message is locked with a key made from the room code before it leaves this phone, so the relay can't read any of it.</p>`;
      return;
    }
    if (DR) return;   // mid-drag: drawn again on the drop
    const s = R.host ? null : R.state, c = R.host ? M.cur() : s && s.song;
    const by = R.host ? R.by : (s && s.by) || {};
    const q = R.host ? M.ST.queue.slice(0, QN).map(qi) : (s && s.q) || [];
    const qa = R.host ? (M.ST.queue.length ? [] : M.ST.radio.slice(0, 3).map(qi)) : (s && s.qa) || [];
    const hn = hostName(), hm = R.members[R.hostId], hostAway = !R.host && hm && away(hm);
    const ppl = [[R.me.id, R.me.n, { me: 1, host: R.host }]].concat(Object.entries(R.members).map(([id, v]) => [id, v.n, { host: !R.host && id === R.hostId, aw: away(v) }])).sort((x, y) => (y[2].host ? 1 : 0) - (x[2].host ? 1 : 0));
    const status = R.conn === 'off' ? 'Reconnecting…' : R.err === 'offline' ? "You're offline. The room catches up when you're back." : R.err === 'busy' ? 'The relay is busy. Updates are slower for a minute.' : R.err === 'down' ? 'The relay is not answering. Trying again.'
      : hostAway ? `${hn || 'The host'} is away. The room waits for them.` : spent() >= BUDGET ? "Fewer updates for the rest of today, to stay inside the relay's daily limit." : '';
    const ph = !M.wide();   // phone: the board's room (what's playing with a line above it, numbered Up next, Chat, a round Send)
    const qrow = (x, i, dg) => `<div class="tg-qr${dg ? ' dg' : ''}" data-qid="${esc(x.id)}"><em>${i + 1}</em><div><b>${esc(x.t)}</b><span>${esc(M.an(x))}${by[x.id] ? ' · added by ' + esc(by[x.id]) : ''}</span></div>${dg ? `<button class="tg-grip" type="button" aria-label="Move ${esc(x.t)}">${ic('grip')}</button>` : ''}</div>`;
    const role = p => p.me ? (p.host ? 'You · host' : 'You') : p.host ? (p.aw ? 'Host · away' : 'Host') : p.aw ? 'Away · their place is kept' : 'Listening';
    const L = R.log, shown = (R.logAll ? L.slice() : L.slice(-4)).reverse();
    const top = `<div class="tg-rh"><div class="tg-avs">${ppl.slice(0, 6).map(([id, n, p]) => ava(id, n, p.aw ? 'aw' : '')).join('')}</div><div class="tx"><b>Room <span class="tg-cd">${esc(R.code)}</span></b><span>${ppl.length} listening · ${R.host ? 'you control playback' : esc(hn || 'the host') + ' controls playback'}</span>${status ? `<em class="tg-stl${R.conn === 'off' || R.err ? ' bad' : ''}">${esc(status)}</em>` : ''}</div><button class="chip" data-tg="share">${ph ? ic('share') : ''}Share</button></div>
        ${c ? `<div class="tg-np"><img src="${esc(M.art(c))}" alt=""><div class="tx">${ph ? `<small class="tg-ey">${R.host ? 'Playing for everyone' : `<i class="${s && s.playing ? 'on' : ''}"></i>${s && s.playing ? 'Playing' : 'Paused'}`}</small>` : ''}<b class="one">${esc(c.t)}</b><span class="one">${esc(M.an(c))}${by[c.id] ? ' · added by ' + esc(by[c.id]) : ''}</span></div>${R.host || ph ? '' : `<span class="tg-live">${s && s.playing ? 'Playing' : 'Paused'}</span>`}</div>` : `<div class="tg-np empty2"><div class="tx"><b>Nothing playing yet</b><span>${R.host ? 'Play anything: everyone hears it.' : `Waiting for ${esc(hn || 'the host')} to play something.`}</span></div></div>`}
        <div class="tg-q" id="tgq"><small>Up next</small>${q.length ? `<div class="tg-ql">${q.map((x, i) => qrow(x, i, true)).join('')}</div>` : `<p class="foot tg-qe">${qa.length ? 'Nothing queued. These play on their own.' : 'Nothing queued yet. Add a song below.'}</p>`}${qa.length ? `<small class="tg-qah">Then, on their own</small>${qa.map((x, i) => qrow(x, q.length + i, false)).join('')}` : ''}</div>
        <small class="tg-lh">People</small><div class="tg-ppl">${ppl.map(([id, n, p]) => `<div class="tg-pr${p.aw ? ' aw' : ''}">${ava(id, n)}<div class="tx"><b class="one">${esc(n)}</b><span>${role(p)}</span></div>${R.host && !p.me ? `<button class="chip tg-kick" data-tg="kick" data-id="${esc(id)}">Remove</button>` : ''}</div>`).join('')}</div>
        ${L.length ? `<small class="tg-lh">Activity</small><div class="tg-log">${shown.map(([at, tx]) => `<div><time>${tm(at)}</time><span>${esc(tx)}</span></div>`).join('')}</div>${L.length > 4 ? `<button class="tg-txt tg-lgm" data-tg="logall">${R.logAll ? 'Show less' : `Show all ${L.length}`}</button>` : ''}` : ''}
        <small class="tg-lh">Chat</small><div class="tg-chat" id="tgchat">${R.chat.length ? R.chat.map(m => m.from === R.me.id ? (ph ? `<div class="msg me"><p>${esc(m.text)}</p></div>` : `<div class="msg me"><div>${esc(m.text)}</div></div>`) : ph ? `<div class="msg">${ava(m.from, m.n)}<div><small>${esc(m.n)}</small><p>${esc(m.text)}</p></div></div>` : `<div class="msg">${ava(m.from, m.n)}<div><small>${esc(m.n)}</small>${esc(m.text)}</div></div>`).join('') : '<p class="foot" style="text-align:center;margin:14px 0 4px">Say hello. Messages stay in this room.</p>'}</div>`;
    // already in the room: only what is above the message box changes, so what you're typing (and a song search) stays
    const f = $('#tgcf', box);
    if (f) { const r = f.parentNode; while (r.firstChild !== f) r.removeChild(r.firstChild); f.insertAdjacentHTML('beforebegin', top); }
    else box.innerHTML = `<div class="fx tg-room">
        ${top}
        <form class="tg-in" id="tgcf"><input class="inp tg-big" id="tgmsg" placeholder="Message" maxlength="300" autocomplete="off"><button class="pill press" type="submit" aria-label="Send">${ph ? '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>' : 'Send'}</button></form>
      </div>
      <div class="fx"><h4>Add a song</h4><p class="s">It joins the room's queue. Anyone can drag songs in Up next to change the order.</p>
        <form class="tg-in" id="tgaf" style="margin-top:12px"><input class="inp tg-big" id="tgaq" placeholder="Search YouTube Music" autocomplete="off"><button class="pill g press" type="submit">Search</button></form><div id="tgares"></div></div>
      <button class="pill g press tg-wide" data-tg="leave" style="margin-top:14px">${R.host ? 'Close the room' : 'Leave the room'}</button>`;
    const ch = $('#tgchat'); if (ch) ch.scrollTop = ch.scrollHeight;
  }
  function kickSheet(id) {
    const w = R && R.members[id]; if (!w || !R.host) return;
    M.sheet(`<div class="tg-off"><h3 class="adh">Remove ${esc(w.n)}?</h3><p class="s">They stop hearing the room straight away. If they join again from the same phone, they're removed again.</p>
      <div class="btn2"><button class="pill press tg-red" data-tg="kickok" data-id="${esc(id)}">Remove</button><button class="pill g press" data-a="sclose">Cancel</button></div></div>`);
  }
  function kick(id) {
    const w = R && R.host && R.members[id]; if (!w) return;
    R.kicked.add(id); delete R.members[id];
    send({ k: 'kick', who: id }); logAdd(`You removed ${w.n}`); keep();
    tw(`Removed ${w.n}`); paintRoom();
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
  // back in a room after the page reloaded (within six hours of the last thing that happened in it)
  try { const r = JSON.parse(localStorage.getItem(RK) || 'null'); if (r && Date.now() - r.at < 6 * 3600e3) setTimeout(() => join(r.code, r.host, true), 800); else localStorage.removeItem(RK); } catch (e) { /* none */ }

  /* ================= input ================= */
  document.addEventListener('submit', e => {
    const f = e.target;
    if (f.id === 'tgimf') { e.preventDefault(); const u = $('#tgimu').value.trim(); if (u) readSpotify(u); else toast('Paste a Spotify link first'); }
    else if (f.id === 'tgjf') { e.preventDefault(); peek($('#tgcode').value); }
    else if (f.id === 'tgcf') { e.preventDefault(); const i = $('#tgmsg'), t = i.value.trim(); if (!t || !R) return; send({ k: 'chat', text: t }); R.chat.push({ from: R.me.id, n: R.me.n, text: t, at: Date.now() }); i.value = ''; paintRoom(); const n = $('#tgmsg'); if (n) n.focus(); }
    else if (f.id === 'tgaf') { e.preventDefault(); addSearch($('#tgaq').value); }
    else if (f.id === 'tgfixf') {
      e.preventDefault(); const i = +f.dataset.i, r = IMP && IMP.rows[i], q = $('#tgfixq').value.trim(); if (!r || !q) return;
      fixSearch(i, q);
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
    else if (k === 'prev') { const r = IMP && IMP.rows[+b.dataset.i], c = r && r.c && r.c[+b.dataset.c]; if (c) { M.addQueue([c], true); M.next(); } }   // hear it first; the queue stays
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
    else if (k === 'radd') { const x = ADD[+b.dataset.i]; if (!x || !R) return; roomAdd(x); b.textContent = 'Added'; b.disabled = true; }
    else if (k === 'offadd') { const tr = OFFER; OFFER = null; M.closeSheet(); if (tr) roomAdd(tr, b.dataset.nx === '1'); }
    else if (k === 'kick') kickSheet(b.dataset.id);
    else if (k === 'kickok') { M.closeSheet(); kick(b.dataset.id); }
    else if (k === 'pkjoin') { const p = PK; if (!p) return; const nm = ($('#tgpkn') || {}).value; pkEnd(); M.closeSheet(); join(p.code, false, false, nm); }
    else if (k === 'pkx') { pkEnd(); M.closeSheet(); }
    else if (k === 'pkretry') { const p = PK; if (p) peek(p.code); }
    else if (k === 'logall') { if (R) { R.logAll = !R.logAll; paintRoom(); } }
  });

  M.page('charts', 'Charts', pCharts);
  M.page('import', 'From Spotify', pImport);
  M.page('ytsync', 'YouTube Music', pYtsync);
  M.page('together', 'Listen together', pTogether);
  if (/^#(charts|import|ytsync|together)\b/.test(location.hash)) M.render();
  // likes and linked playlists stay in step on their own, at most every half hour while Music is open
  setTimeout(async () => { if ((M.SET.ysL !== false || M.SET.ysP !== false) && YS.at && Date.now() - YS.at > 30 * 60e3 && await isSigned()) syncNow(true); }, 6000);
})();
