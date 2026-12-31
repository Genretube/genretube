/* genretube Music: more than songs (GitHub #46). Podcasts from YouTube Music; audiobooks from LibriVox (public-domain
   books read by volunteers, the files kept by archive.org); live radio from every country, found through radio-browser.info.
   All of it plays in music.js's own player, and none of it counts as music: no plays, no Replay, no mixes.
   Pages register with music.js through window.GTMusic. */
'use strict';
(function () {
  const M = window.GTMusic; if (!M) return;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const { esc, ic, enc, j, toast, ST, SET } = M;
  const back = `<div class="ph" style="padding-bottom:0"><a class="bkc" href="#" data-a="back" aria-label="Back">${ic('chevL')}</a></div>`;
  const hm = s => { s = Math.max(0, Math.round(s || 0)); const h = Math.floor(s / 3600), m = Math.round(s % 3600 / 60); return h ? h + ' h' + (m ? ' ' + m + ' min' : '') : Math.max(1, m) + ' min'; };
  const pos = id => (ST.pos || {})[id];
  const nowId = () => { const c = M.cur(); return c ? c.id : ''; };
  const field = (id, ph) => `<form class="field wfield" id="${id}f" role="search">${ic('search')}<input id="${id}q" type="search" placeholder="${esc(ph)}" autocomplete="off" enterkeyhint="search"><button type="button" class="x" data-w="clear" aria-label="Clear">${ic('x')}</button></form>`;
  const seg = on => `<div class="wseg"><a href="#podcasts" class="${on === 'p' ? 'on' : ''}">Podcasts</a><a href="#books" class="${on === 'b' ? 'on' : ''}">Audiobooks</a></div>`;
  const more = (k, i) => `<button class="mo" data-a="more" data-k="${k}" data-i="${i}" aria-label="More">${ic('more', 0, ' style="stroke-width:3"')}</button>`;
  const spin = '<div class="srm"><i></i></div>';
  const empty = (b, p) => `<div class="empty"><b>${esc(b)}</b>${p ? esc(p) : ''}</div>`;
  // how far you are in an episode or a chapter
  const prog = x => {
    const p = pos(x.id); if (!p) return '';
    if (p.done) return '<span class="wdone">Played</span>';
    const d = p.d || x.d; return d && p.t > 15 ? `<span class="wbar"><i style="width:${Math.min(100, p.t / d * 100).toFixed(1)}%"></i></span><span>${hm(d - p.t)} left</span>` : '';
  };
  function searchWire(id, run) {
    const f = $('#' + id + 'f'), q = $('#' + id + 'q'); let t = 0, last = '';
    const go = () => { const v = q.value.trim(); if (v === last) return; last = v; run(v); };
    q.addEventListener('input', () => { f.classList.toggle('has', !!q.value); clearTimeout(t); t = setTimeout(go, 450); });
    f.addEventListener('submit', e => { e.preventDefault(); clearTimeout(t); q.blur(); go(); });
  }
  // a search shows its results in place of the page's own shelves
  function searching(on) { const a = $('#wmine'), b = $('#wbr'); if (a) a.hidden = on; if (b) b.hidden = on; if (!on) $('#wres').innerHTML = ''; }

  /* ================= Podcasts ================= */
  const epRow = (x, k, i, mine) => `<div class="ep press${nowId() === x.id ? ' now' : ''}" data-play data-id="${esc(x.id)}" data-k="${k}" data-i="${i}">
    <img class="eth" src="${esc(x.th || `https://i.ytimg.com/vi/${x.id}/hqdefault.jpg`)}" alt="" loading="lazy">
    <div class="tx"><div class="em">${esc([x.ago, !mine && x.sh && x.sh.n].filter(Boolean).join(' · '))}</div><div class="hl">${esc(x.t)}</div>
      ${x.desc ? `<p class="ed">${esc(x.desc)}</p>` : ''}<div class="ef">${prog(x) || (x.d ? `<span>${hm(x.d)}</span>` : '')}</div></div>${more(k, i)}</div>`;
  const showCard = s => `<a class="sq press" href="#show/${esc(s.bid)}"><img class="art" src="${esc(s.th)}" alt="" loading="lazy"><div class="hl one">${esc(s.t)}</div><div class="sub one">${esc(s.by || 'Podcast')}</div></a>`;
  function minePods() {
    let h = '';
    const go = Object.values(ST.pos || {}).filter(p => p.tr && p.tr.kind === 'episode' && !p.done && p.t > 15 && !(ST.cxh || {})[p.tr.id]).sort((a, b) => b.at - a.at).slice(0, 6).map(p => p.tr);
    if (go.length) { const k = M.keep(go, 'Continue listening'); h += `<div class="sh"><h2>Continue listening</h2></div>${go.map((x, i) => epRow(x, k, i)).join('')}`; }
    if ((ST.shows || []).length) h += M.shelf('Your shows', '', ST.shows.map(showCard).join(''));
    const sv = (ST.eps || []).slice(0, 20);
    if (sv.length) { const k = M.keep(sv, 'Saved episodes'); h += `<div class="sh"><h2>Saved episodes</h2></div>${sv.map((x, i) => epRow(x, k, i)).join('')}`; }
    return h;
  }
  let PTOK = 0;
  async function pPods(tok, main) {
    PTOK = tok; const pc = pcc();
    main.innerHTML = `${M.bhead('Podcasts')}${seg('p')}${field('wp', 'Search shows and episodes')}<div id="wres"></div><div id="wmine">${minePods()}</div><div id="wnew"></div>
      <div class="sh"><h2 id="wpch">${esc(cname(pc))}</h2><span class="sp"></span><button class="wpick press" data-w="pcpick">${ic('search')}All countries</button></div>
      <div class="chips" id="wpcc">${ccChips(pc, 'pcc')}</div><div id="wbr">${M.skel(2)}</div>`;
    searchWire('wp', q => podSearch(tok, q));
    newEps(tok); loadPods(tok);
  }
  // the popular shows, episodes and topics of a country (yours, or any other picked above)
  async function loadPods(tok) {
    const pc = pcc(); let D;
    try { D = await j('/api/m/pods?gl=' + enc(pc)); } catch (e) { if (M.live(tok) && pcc() === pc) $('#wbr').innerHTML = M.errBox('Podcasts could not load. ' + M.because(e), 'reload'); return; }
    if (!M.live(tok) || pcc() !== pc) return;
    $('#wbr').innerHTML = (D.shelves || []).slice(0, 14).map(M.shelfOf).join('') || empty('Nothing here right now');
  }
  // the newest episodes of the shows you follow, from the last two weeks
  const agoS = s => { const m = /(\d+)\s*(mo|y|w|d|h|m)/i.exec(s || ''); return m ? +m[1] * { mo: 2.6e6, y: 3.15e7, w: 604800, d: 86400, h: 3600, m: 60 }[m[2].toLowerCase()] : 1e9; };
  async function newEps(tok) {
    const L = (ST.shows || []).slice(0, 8); if (!L.length) return;
    const S = await Promise.all(L.map(x => j('/api/m/show/' + x.bid).then(r => Object.assign(r, { bid: x.bid })).catch(() => null)));
    if (!M.live(tok)) return;
    const eps = S.filter(Boolean).flatMap(x => (x.eps || []).slice(0, 2).map(e => Object.assign({}, e, { sh: { n: x.t, id: x.bid }, a: [{ n: x.t, id: '' }] })))
      .filter(e => agoS(e.ago) <= 14 * 86400 && !(pos(e.id) && pos(e.id).done)).sort((a, b) => agoS(a.ago) - agoS(b.ago)).slice(0, 8);
    const box = $('#wnew'); if (!box || !eps.length) return;
    const k = M.keep(eps, 'New episodes');
    box.innerHTML = `<div class="sh"><h2>New episodes</h2><span class="sp"></span><span class="shs">From the shows you follow</span></div>${eps.map((x, i) => epRow(x, k, i)).join('')}`;
  }
  async function podSearch(tok, q) {
    searching(!!q); if (!q) return;
    const box = $('#wres'); box.innerHTML = spin;
    let R;
    try { R = await j('/api/m/psearch?q=' + enc(q)); } catch (e) { if (M.live(tok)) box.innerHTML = M.errBox('Search did not work. ' + M.because(e), 'reload'); return; }
    if (!M.live(tok) || $('#wpq').value.trim() !== q) return;
    const k = M.keep(R.eps, q);
    box.innerHTML = (R.shows.length ? M.shelf('Shows', '', R.shows.map(s => showCard({ bid: s.bid, t: s.t, th: s.th, by: M.an(s) })).join('')) : '')
      + (R.eps.length ? `<div class="sh"><h2>Episodes</h2></div>${R.eps.map((x, i) => epRow(x, k, i)).join('')}` : '') || empty('Nothing found', 'Try the name of the show, or a topic.');
  }
  let SHOW = null;
  async function pShow(tok, main, bid) {
    main.innerHTML = `${back}<div class="alh"><div class="skl cv" style="width:min(240px,64vw);aspect-ratio:1;border-radius:14px"></div></div>`;
    let S;
    try { S = await j('/api/m/show/' + bid); } catch (e) { if (M.live(tok)) main.innerHTML = back + M.errBox('This show could not load. ' + M.because(e), 'reload'); return; }
    if (!M.live(tok)) return;
    const fill = l => l.forEach(x => { if (!x.sh || !x.sh.id) { x.sh = { n: S.t, id: bid }; x.a = [{ n: S.t, id: '' }]; } });
    const eps = S.eps.slice(); fill(eps);
    const k = M.keep(eps, S.t);
    SHOW = { bid, t: S.t, by: S.by, th: S.th, eps };
    const fol = (ST.shows || []).some(s => s.bid === bid), p0 = eps[0] && pos(eps[0].id);
    main.innerHTML = `${back}<div class="alh"><img class="cv" src="${esc(S.th)}" alt=""><div class="meta"><div class="t1">${esc(S.t)}</div>${S.by ? `<div class="by">${esc(S.by)}</div>` : ''}<div class="foot">Podcast</div>
      <div class="btn2">${eps.length ? `<button class="pill press" data-w="latest">${ic('play', 1)}${p0 && !p0.done && p0.t > 15 ? 'Resume latest' : 'Play latest'}</button>` : ''}<button class="pill g press" data-w="follow">${fol ? 'Following' : 'Follow'}</button></div></div></div>
      <div class="sh"><h2>Episodes</h2><span class="sp"></span><span class="shs">Newest first</span></div>
      <div id="weps">${eps.map((x, i) => epRow(x, k, i, 1)).join('') || empty('No episodes yet')}</div>${S.next ? `<div class="srm" id="wmore"><i></i></div>` : ''}`;
    let next = S.next, busy = false;
    const sen = $('#wmore'); if (!sen) return;
    const io = new IntersectionObserver(async es => {
      if (!es.some(e => e.isIntersecting) || busy || !next) return;
      busy = true;
      try {
        const R = await j(`/api/m/show/${bid}?c=${enc(next)}`); if (!M.live(tok)) return;
        fill(R.eps); const at = eps.length; eps.push(...R.eps);
        $('#weps').insertAdjacentHTML('beforeend', R.eps.map((x, i) => epRow(x, k, at + i, 1)).join('')); next = R.next;
      } catch (e) { next = ''; }
      busy = false; if (!next) { io.disconnect(); sen.remove(); }
    }, { rootMargin: '1200px' });
    io.observe(sen);
  }

  /* ================= Audiobooks ================= */
  // well-known books to start from: LibriVox id: [title as people know it, author, archive.org id, seconds]
  const LVB = {253: ["Pride and Prejudice", "Jane Austen", "pride_and_prejudice_librivox", 47204],
    314: ["The Adventures of Sherlock Holmes", "Arthur Conan Doyle", "adventures_holmes", 37079],
    200: ["Alice's Adventures in Wonderland", "Lewis Carroll", "alice_in_wonderland_librivox", 10731],
    381: ["Frankenstein", "Mary Shelley", "frankenstein_shelley", 29808],
    271: ["Dracula", "Bram Stoker", "dracula_librivox", 59469],
    16113: ["The Great Gatsby", "F. Scott Fitzgerald", "greatgatsby_2101_librivox", 20283],
    1095: ["Meditations", "Marcus Aurelius", "meditations_0708_librivox", 25160],
    119: ["The Art of War", "Sun Tzu", "art_of_war_librivox", 4334],
    3745: ["Gitanjali", "Rabindranath Tagore", "gitanjali_1002_librivox", 6033],
    1708: ["The Home and the World", "Rabindranath Tagore", "homeandtheworld_0908_librivox", 26320],
    662: ["The Jungle Book", "Rudyard Kipling", "jungle_book_mh_0808_librivox", 18149],
    13702: ["The Prophet", "Kahlil Gibran", "prophet1_1901_librivox", 5349],
    18645: ["The Panchatantra", "Vishnu Sharma", "panchatantra_2305_librivox", 40949],
    958: ["The Arabian Nights", "Anonymous", "arabian_nights_01_0806", 48570],
    47: ["The Count of Monte Cristo", "Alexandre Dumas", "count_monte_cristo_0711_librivox", 178995],
    755: ["Crime and Punishment", "Fyodor Dostoyevsky", "crime_and_punishment_0902_librivox", 84367],
    527: ["The Metamorphosis", "Franz Kafka", "metamorphosis_librivox", 9265],
    365: ["The Picture of Dorian Gray", "Oscar Wilde", "dorian_gray_librivox", 22292],
    140: ["A Christmas Carol", "Charles Dickens", "A_Christmas_Carol", 11669],
    817: ["The Time Machine", "H. G. Wells", "time_machine_0805_librivox", 14969],
    436: ["The War of the Worlds", "H. G. Wells", "war_of_the_worlds_librivox", 24200],
    714: ["Around the World in Eighty Days", "Jules Verne", "around_the_world1_librivox", 31681],
    665: ["Twenty Thousand Leagues Under the Sea", "Jules Verne", "20000_leagues_under_the_seas_librivox", 59409],
    449: ["Treasure Island", "Robert Louis Stevenson", "treasureisland_librivox", 27008],
    628: ["Little Women", "Louisa May Alcott", "little_women_0711_librivox", 68379],
    753: ["Moby Dick", "Herman Melville", "moby_dick_librivox", 88670],
    65: ["The Odyssey", "Homer", "odyssey_butler_librivox", 40705],
    816: ["Peter Pan", "J. M. Barrie", "peter_pan_0707_librivox", 18249],
    332: ["The Wonderful Wizard of Oz", "L. Frank Baum", "wizard_of_oz", 13491],
    56: ["The Secret Garden", "Frances Hodgson Burnett", "secret_garden_librivox", 32905],
    146: ["Anne of Green Gables", "Lucy Maud Montgomery", "anne_of_green_gables_librivox", 37811],
    3582: ["The Science of Getting Rich", "Wallace D. Wattles", "science_gettingrich_1005_librivox", 7689],
    1968: ["As a Man Thinketh", "James Allen", "as_a_man_thinketh_mc_librivox", 3247],
    901: ["The Hound of the Baskervilles", "Arthur Conan Doyle", "hound_baskervilles_librivox", 21179],
    417: ["Dr Jekyll and Mr Hyde", "Robert Louis Stevenson", "jekyll_and_hyde_librivox", 11305],
    1332: ["Kim", "Rudyard Kipling", "kim_ap_librivox", 47300],
    2027: ["Siddhartha", "Hermann Hesse", "siddhartha_ap_librivox", 18376],
    690: ["The Iliad", "Homer", "illiad_0801_librivox3", 52183],
    549: ["Walden", "Henry David Thoreau", "walden_librivox", 51472],
    158: ["The Call of the Wild", "Jack London", "call_of_the_wild", 12216],
    22314: ["The Richest Man in Babylon", "George Clason", "richestman_2604_librivox", 4175],
    884: ["The Story of My Life", "Helen Keller", "story_keller_librivox", 13861]
  };
  const SHELVES = [
    ['Start here', [253, 314, 1095, 16113, 200, 271, 381, 119]],
    ['India', [3745, 1708, 18645, 662, 1332, 2027]],
    ['Ideas to live by', [13702, 1968, 3582, 22314, 549, 884]],
    ['Mystery and adventure', [901, 449, 47, 714, 665, 158, 417, 817, 436, 753]],
    ['Great novels', [755, 365, 527, 628, 140, 146, 56]],
    ['Myths and tales', [65, 690, 958, 816, 332]]
  ];
  const BYIA = {}; for (const k in LVB) BYIA[LVB[k][2]] = LVB[k];
  const named = B => (BYIA[B.ia] || [B.t])[0];   // the title as people know it ("The Jungle Book", not "Jungle Book")
  const cover = ia => ia ? `https://archive.org/services/img/${ia}` : 'icons/icon-192.png';
  const bookCard = (ia, t, by, th) => `<a class="sq press wbk" href="#book/${esc(ia)}"><img class="art" src="${esc(th)}" alt="" loading="lazy"><div class="hl one">${esc(t)}</div><div class="sub one">${esc(by)}</div></a>`;
  const curated = id => { const b = LVB[id]; return bookCard(b[2], b[0], b[1], cover(b[2])); };
  function mineBooks() {
    let h = '';
    // the books you're in the middle of: the last chapter you played in each
    const seen = new Set(), go = [];
    for (const p of Object.values(ST.pos || {}).filter(p => p.tr && p.tr.kind === 'chapter' && p.tr.sh && !(ST.cxh || {})[p.tr.sh.id]).sort((a, b) => b.at - a.at)) if (!seen.has(p.tr.sh.id)) { seen.add(p.tr.sh.id); go.push(p); }
    if (go.length) h += `<div class="sh"><h2>Continue listening</h2></div>${go.slice(0, 5).map(p => `<div class="wcont press" role="button" tabindex="0" data-w="bresume" data-b="${esc(p.tr.sh.id)}"><img src="${esc(p.tr.th || cover(''))}" alt=""><div class="tx"><div class="hl">${esc(p.tr.sh.n)}</div><div class="sub">${esc(p.tr.t)}${p.done ? ' · finished' : p.t > 15 ? ' · ' + hm((p.d || p.tr.d) - p.t) + ' left' : ''}</div></div><span class="wpl">${ic('play', 1)}</span><button class="mo" data-w="bmore" data-b="${esc(p.tr.sh.id)}" aria-label="More">${ic('more', 0, ' style="stroke-width:3"')}</button></div>`).join('')}`;
    if ((ST.books || []).length) h += M.shelf('Your books', '', ST.books.map(b => bookCard(b.lv, b.t, b.by, b.th || cover(''))).join(''));
    return h;
  }
  // more than the picks (#48): LibriVox's own subjects, and books read in other languages
  const BGEN = [['', 'Picked'], ['mystery', 'Mystery'], ['adventure', 'Adventure'], ['scifi', 'Science fiction'], ['horror', 'Horror'], ['romance', 'Romance'], ['stories', 'Short stories'], ['poetry', 'Poetry'], ['children', 'Children'], ['fairy', 'Fairy tales'], ['humour', 'Humour'], ['history', 'History'], ['lives', 'Biography'], ['philosophy', 'Philosophy'], ['religion', 'Religion'], ['war', 'War'], ['money', 'Money and economics'], ['selfhelp', 'Self-help']];
  const BLANG = [['', 'Any language'], ['india', 'Indian languages'], ['deu', 'German'], ['spa', 'Spanish'], ['fre', 'French'], ['nld', 'Dutch'], ['por', 'Portuguese'], ['ita', 'Italian'], ['rus', 'Russian'], ['jpn', 'Japanese']];
  const bChips = (L, on, w) => L.map(([v, n]) => `<button class="${v === on ? 'on' : ''}" data-w="${w}" data-v="${v}">${esc(n)}</button>`).join('');
  let BTOK = 0, BS = null;
  function pBooks(tok, main) {
    BTOK = tok;
    const bg = SET.bgen || '', bl = SET.blang || '', pk = !bg && !bl;
    main.innerHTML = `${M.bhead('Audiobooks')}${seg('b')}${field('wb', 'Search books and authors')}<div id="wres"></div><div id="wmine">${mineBooks()}</div>
      <div id="wbr"><div class="chips" id="wbg">${bChips(BGEN, bg, 'bgen')}</div><div class="chips wtags" id="wbl">${bChips(BLANG, bl, 'blang')}</div>
      <div id="wpk"${pk ? '' : ' hidden'}>${M.shelf(SHELVES[0][0], '', SHELVES[0][1].map(curated).join(''))}<div id="wtop"></div>${M.shelf(SHELVES[1][0], '', SHELVES[1][1].map(curated).join(''))}<div id="wind"></div>${SHELVES.slice(2).map(([n, ids]) => M.shelf(n, '', ids.map(curated).join(''))).join('')}</div>
      <div id="wgl"${pk ? ' hidden' : ''}><div class="lgrid" id="wgg" style="margin-top:16px"></div><div class="srm" id="wgm" hidden><i></i></div></div>
      <p class="wnote">Read by volunteers at LibriVox. Every book here is in the public domain, so it is free to listen to.</p></div>`;
    searchWire('wb', q => bookSearch(tok, q));
    if (!pk) loadBooks(tok, true);
    // the few LibriVox books read in Indian languages, after the India shelf
    j('/api/m/books?l=india').then(L => { const el = M.live(tok) && $('#wind'); if (el && L.length >= 3) el.innerHTML = M.shelf('In Indian languages', '', L.map(b => bookCard(b.ia, named(b), b.by, cover(b.ia))).join('')); }).catch(() => { });
    // the most listened of all, after the first shelf (what's already on it left out)
    j('/api/m/books?q=').then(L => {
      if (!M.live(tok)) return;
      const have = new Set(SHELVES[0][1].map(id => LVB[id][2])), l = L.filter(b => !have.has(b.ia)).slice(0, 16);
      if (l.length) $('#wtop').innerHTML = M.shelf('Most listened', '', l.map(b => bookCard(b.ia, named(b), b.by, cover(b.ia))).join(''));
    }).catch(() => { });
  }
  // a genre or a language: every book in it, the most listened first, more as you scroll
  async function loadBooks(tok, fresh) {
    const bg = SET.bgen || '', bl = SET.blang || '', pk = !bg && !bl;
    const a = $('#wpk'), b = $('#wgl'); if (!a || !b) return;
    a.hidden = !pk; b.hidden = pk; if (pk) { BS = null; return; }
    if (fresh || !BS) { BS = { p: 1, list: [], busy: false, more: false }; $('#wgg').innerHTML = Array.from({ length: 4 }, () => '<div><div class="skl" style="aspect-ratio:1;border-radius:10px"></div><div class="skl" style="height:14px;width:70%;margin-top:10px"></div></div>').join(''); }
    const S = BS; if (S.busy) return; S.busy = true;
    let L;
    try { L = await j(`/api/m/books?g=${enc(bg)}&l=${enc(bl)}&page=${S.p}`); }
    catch (e) { S.busy = false; if (M.live(tok) && BS === S && !S.list.length) $('#wgg').innerHTML = M.errBox('Books could not load.', 'reload'); return; }
    S.busy = false;
    if (!M.live(tok) || BS !== S) return;
    const at = S.list.length, add = L.filter(x => !S.list.some(y => y.ia === x.ia));
    S.list.push(...add); S.p++; S.more = L.length >= 20 && add.length > 0;
    const box = $('#wgg');
    if (at === 0) box.innerHTML = '';
    box.insertAdjacentHTML('beforeend', add.map(x => bookCard(x.ia, named(x), x.by, cover(x.ia))).join(''));
    if (!S.list.length) box.innerHTML = empty('No books here yet', 'Try another genre, or any language.');
    const sm = $('#wgm'); if (!sm) return;
    sm.hidden = !S.more;
    if (!sm._io) { sm._io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting) && BS && BS.more && !BS.busy && M.live(BTOK)) loadBooks(BTOK, false); }, { rootMargin: '900px' }); sm._io.observe(sm); }
  }
  async function bookSearch(tok, q) {
    searching(!!q); if (!q) return;
    const box = $('#wres'); box.innerHTML = spin;
    let L;
    try { L = await j('/api/m/books?q=' + enc(q)); } catch (e) { if (M.live(tok)) box.innerHTML = M.errBox('Search did not work.', 'reload'); return; }
    if (!M.live(tok) || $('#wbq').value.trim() !== q) return;
    box.innerHTML = L.length ? `<div class="lgrid" style="margin-top:14px">${L.map(b => bookCard(b.ia, named(b), b.by, cover(b.ia))).join('')}</div>` : empty('No books found', 'Try the title, or the author’s last name.');
  }
  const chapters = B => B.secs.map(s => Object.assign({}, s, { a: [{ n: B.by, id: '' }], th: cover(B.ia), sh: { n: named(B), id: B.ia } }));
  // where to go on from: the chapter you were in, or the one after the last you finished
  function resumeAt(L) {
    let best = -1, at = 0;
    L.forEach((x, i) => { const p = pos(x.id); if (p && p.at > at) { at = p.at; best = p.done ? i + 1 : i; } });
    return best < 0 ? { i: 0, on: false } : { i: Math.min(best, L.length - 1), on: true };
  }
  let BOOK = null;
  async function bookPlay(id, fresh) {
    let B = BOOK && BOOK.B.ia === id ? BOOK.B : null;
    if (!B) { try { B = await j('/api/m/book?id=' + enc(id)); } catch (e) { toast('This book could not load.'); return; } }
    const L = chapters(B); if (!L.length) return;
    M.playList(L, fresh ? 0 : resumeAt(L).i, L[0].sh.n);
  }
  async function pBook(tok, main, id) {
    main.innerHTML = `${back}<div class="alh"><div class="skl cv" style="width:min(240px,64vw);aspect-ratio:1;border-radius:14px"></div></div>`;
    let B;
    try { B = await j('/api/m/book?id=' + enc(id)); } catch (e) { if (M.live(tok)) main.innerHTML = back + M.errBox('This book could not load.', 'reload'); return; }
    if (!M.live(tok)) return;
    const name = named(B), L = chapters(B), k = M.keep(L, name, { seq: true });
    BOOK = { B, L };
    const saved = (ST.books || []).some(b => b.lv === B.ia), r = resumeAt(L);
    main.innerHTML = `${back}<div class="alh"><img class="cv" src="${esc(cover(B.ia))}" alt=""><div class="meta"><div class="t1">${esc(name)}</div><div class="by">${esc(B.by)}</div><div class="foot">${esc([hm(B.d), L.length + (L.length === 1 ? ' chapter' : ' chapters'), B.lang].filter(Boolean).join(' · '))}</div>
      <div class="btn2"><button class="pill press" data-w="bplay" data-b="${esc(B.ia)}">${ic('play', 1)}${r.on ? 'Resume' : 'Play'}</button><button class="pill g press" data-w="bsave">${saved ? 'Saved' : 'Save'}</button></div>
      ${B.desc ? `<p class="desc wclamp" data-w="desc">${esc(B.desc)}</p>` : ''}</div></div>
      <div style="margin-top:22px">${L.map((x, i) => `<div class="trk wch${nowId() === x.id ? ' now' : ''}" data-play data-id="${esc(x.id)}" data-k="${k}" data-i="${i}"><span class="n tn">${x.n || i + 1}</span><div class="tx"><b>${esc(x.t)}</b><span class="wcs">${prog(x) || (x.d ? hm(x.d) : '')}</span></div></div>`).join('')}</div>
      <p class="alf">From LibriVox: read by volunteers from a public-domain text.</p>`;
  }

  /* ================= Radio ================= */
  const BIGC = ['IN', 'US', 'GB', 'DE', 'FR', 'BR', 'JP', 'KR', 'CA', 'AU', 'ES', 'IT', 'MX', 'NL', 'AE'];
  const TAGS = [['', 'All'], ['pop', 'Pop'], ['hits', 'Hits'], ['news', 'News'], ['talk', 'Talk'], ['rock', 'Rock'], ['jazz', 'Jazz'], ['classical', 'Classical'], ['bollywood', 'Bollywood'], ['devotional', 'Devotional'], ['electronic', 'Electronic'], ['lofi', 'Lo-fi'], ['sports', 'Sports'], ['oldies', 'Oldies']];
  const here = () => { let l = ''; try { l = Intl.DateTimeFormat().resolvedOptions().locale; } catch (e) { /* old */ } const r = ((l.split('-')[1] || (navigator.language || '').split('-')[1]) || '').toUpperCase(); return /^[A-Z]{2}$/.test(r) ? r : 'IN'; };
  const rcc = () => SET.rcc != null ? SET.rcc : here();   // '' is worldwide
  const pcc = () => SET.pcc || here();   // podcasts: always a country, YouTube Music's charts are per country
  let DN = null;
  const cname = c => { if (!c) return 'Worldwide'; try { DN = DN || new Intl.DisplayNames(['en'], { type: 'region' }); return DN.of(c) || c; } catch (e) { return c; } };
  const logo = (x, cls) => `<img class="${cls} rlogo" src="${esc(x.th || M.mono(x))}" data-n="${esc(x.t)}" alt="" loading="lazy">`;
  const stRow = (x, k, i) => `<div class="row press wst${nowId() === x.id ? ' now' : ''}" data-play data-id="${esc(x.id)}" data-k="${k}" data-i="${i}">${logo(x, 'slogo')}<div class="tx"><div class="hl">${esc(x.t)}</div><div class="sub">${esc([M.an(x), x.ln].filter(Boolean).join(' · '))}</div></div>${more(k, i)}</div>`;
  const stTile = (x, k, i) => `<div class="sq press wtile" data-play data-id="${esc(x.id)}" data-k="${k}" data-i="${i}">${logo(x, 'art')}<div class="hl one">${esc(x.t)}</div><div class="sub one">${esc(M.an(x))}</div></div>`;
  const skelRows = n => Array.from({ length: n }, () => '<div class="row"><div class="skl" style="width:48px;height:48px;border-radius:10px;flex:none"></div><div class="tx"><div class="skl" style="height:14px;width:60%"></div></div></div>').join('');
  const ccChips = (cc, w = 'cc') => { const l = [...(w === 'cc' ? [''] : []), here(), ...BIGC.filter(x => x !== here())]; if (cc && !l.includes(cc)) l.splice(w === 'cc' ? 1 : 0, 0, cc); return l.map(c => `<button class="${c === cc ? 'on' : ''}" data-w="${w}" data-v="${c}">${esc(cname(c))}</button>`).join(''); };
  function mineRadio() {
    let h = '';
    const sv = ST.stations || [], rr = (ST.rrec || []).filter(x => !sv.some(s => s.id === x.id)).slice(0, 10);
    if (sv.length) { const k = M.keep(sv, 'Your stations', { seq: true }); h += M.shelf('Your stations', '', sv.map((x, i) => stTile(x, k, i)).join('')); }
    if (rr.length) { const k = M.keep(rr, 'Radio you played', { seq: true }); h += M.shelf('Played lately', '', rr.map((x, i) => stTile(x, k, i)).join('')); }
    return h;
  }
  let RTOK = 0, RS = null;
  function pRadio(tok, main) {
    RTOK = tok;
    const cc = rcc(), tag = SET.rtag || '';
    main.innerHTML = `${M.bhead('Radio')}${field('wr', 'Search stations worldwide')}<div id="wres"></div><div id="wmine">${mineRadio()}</div>
      <div id="wbr"><div class="sh"><h2 id="wcch">${esc(cname(cc))}</h2><span class="sp"></span><button class="wpick press" data-w="ccpick">${ic('search')}All countries</button></div>
      <div class="chips" id="wcc">${ccChips(cc)}</div><div class="chips wtags" id="wtag">${TAGS.map(([v, n]) => `<button class="${v === tag ? 'on' : ''}" data-w="tag" data-v="${v}">${n}</button>`).join('')}</div>
      <div id="wst" style="margin-top:10px"></div><div class="srm" id="wsm" hidden><i></i></div>
      <p class="wnote">Stations from radio-browser.info, a free directory kept by listeners. Only stations with a secure stream are shown.</p></div>`;
    searchWire('wr', q => radioSearch(tok, q));
    loadStations(tok, true);
  }
  async function loadStations(tok, fresh) {
    const cc = rcc(), tag = SET.rtag || '';
    if (fresh || !RS) { RS = { o: 0, list: [], k: '', busy: false, more: false, key: cc + '|' + tag }; const b = $('#wst'); if (b) b.innerHTML = skelRows(8); }
    const S = RS; if (S.busy) return; S.busy = true;
    let R;
    try { R = await j(`/api/m/stations?cc=${enc(cc)}&tag=${enc(tag)}&o=${S.o}`); }
    catch (e) { S.busy = false; if (M.live(tok) && RS === S && !S.list.length) $('#wst').innerHTML = M.errBox('Stations could not load.', 'reload'); return; }
    S.busy = false;
    if (!M.live(tok) || RS !== S) return;
    const at = S.list.length, add = R.st.filter(s => !S.list.some(x => x.id === s.id));
    S.list.push(...add); S.o += 60; S.more = R.more && add.length > 0;
    if (!S.k) S.k = M.keep(S.list, 'Radio · ' + cname(cc) + (tag ? ' · ' + TAGS.find(t => t[0] === tag)[1] : ''), { seq: true });
    const box = $('#wst');
    if (at === 0) box.innerHTML = '';
    box.insertAdjacentHTML('beforeend', add.map((x, i) => stRow(x, S.k, at + i)).join(''));
    if (!S.list.length) box.innerHTML = empty('No stations here yet', 'Try another kind, or Worldwide.');
    const sm = $('#wsm'); if (!sm) return;
    sm.hidden = !S.more;
    if (!sm._io) { sm._io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting) && RS && RS.more && !RS.busy && M.live(RTOK)) loadStations(RTOK, false); }, { rootMargin: '900px' }); sm._io.observe(sm); }
  }
  async function radioSearch(tok, q) {
    searching(!!q); if (!q) return;
    const box = $('#wres'); box.innerHTML = spin;
    let R;
    try { R = await j('/api/m/stations?q=' + enc(q)); } catch (e) { if (M.live(tok)) box.innerHTML = M.errBox('Search did not work.', 'reload'); return; }
    if (!M.live(tok) || $('#wrq').value.trim() !== q) return;
    const k = M.keep(R.st, 'Radio · ' + q, { seq: true });
    box.innerHTML = R.st.length ? `<div style="margin-top:10px">${R.st.map((x, i) => stRow(x, k, i)).join('')}</div>` : empty('No stations found', 'Try a city, a language or a station’s name.');
  }
  let RCC = null;
  async function ccSheet(w = 'cc') {
    if (!RCC) { try { RCC = await j('/api/m/rcountries'); } catch (e) { toast('Countries could not load'); return; } }
    const pod = w === 'pcc', cc = pod ? pcc() : rcc(), l = RCC.map(c => [c[0], cname(c[0]), pod ? '' : c[2]]).sort((a, b) => a[1].localeCompare(b[1]));
    M.sheet(`<h3>${pod ? 'Podcasts from' : 'Radio from'}</h3><input class="inp" id="wccq" type="search" placeholder="Search ${l.length} countries" autocomplete="off" spellcheck="false">
      <div class="tg-ccl" data-nopull>${pod ? '' : `<button class="tg-ccr${cc === '' ? ' on' : ''}" data-w="cc" data-v="" data-n="worldwide"><span>Worldwide</span></button>`}${l.map(([k, n, c]) => `<button class="tg-ccr${k === cc ? ' on' : ''}" data-w="${w}" data-v="${k}" data-n="${esc(n.toLowerCase())}"><span>${esc(n)}</span><small>${c}</small></button>`).join('')}</div>`);
  }
  document.addEventListener('input', e => {
    if (e.target.id !== 'wccq') return;
    const q = e.target.value.trim().toLowerCase();
    $$('.tg-ccl .tg-ccr').forEach(b => { b.hidden = !!q && !b.dataset.n.includes(q); });
  });
  // a station logo that doesn't load, or is a tiny icon: its initials instead, here and when it plays
  const noLogo = t => {
    if (t.dataset.f) return; t.dataset.f = '1'; t.src = M.mono({ t: t.dataset.n });
    const id = (t.closest('[data-id]') || {}).dataset; if (!id) return;
    for (const L of [RS ? RS.list : [], ST.stations || [], ST.rrec || []]) { const s = L.find(x => x.id === id.id); if (s) s.th = ''; }
  };
  document.addEventListener('error', e => { const t = e.target; if (t && t.classList && t.classList.contains('rlogo')) noLogo(t); }, true);
  document.addEventListener('load', e => { const t = e.target; if (t && t.classList && t.classList.contains('rlogo') && !t.dataset.f && t.naturalWidth && t.naturalWidth < 64) noLogo(t); }, true);

  /* ================= taps ================= */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-w]'); if (!b) return;
    const k = b.dataset.w;
    if (k === 'clear') { const f = b.closest('form'), q = f && $('input', f); if (q) { q.value = ''; f.classList.remove('has'); f.dispatchEvent(new Event('submit', { cancelable: true })); q.focus(); } return; }
    if (k === 'cc') {
      SET.rcc = b.dataset.v; M.saveSet(); M.closeSheet();
      if (M.route().k !== 'radio') return;
      $('#wcch').textContent = cname(SET.rcc); $('#wcc').innerHTML = ccChips(SET.rcc); $('#wcc').scrollLeft = 0;
      loadStations(RTOK, true); return;
    }
    if (k === 'tag') { SET.rtag = b.dataset.v; M.saveSet(); $$('#wtag button').forEach(x => x.classList.toggle('on', x === b)); loadStations(RTOK, true); return; }
    if (k === 'bgen' || k === 'blang') { SET[k] = b.dataset.v; M.saveSet(); $$('#' + (k === 'bgen' ? 'wbg' : 'wbl') + ' button').forEach(x => x.classList.toggle('on', x === b)); loadBooks(BTOK, true); return; }
    if (k === 'ccpick') { ccSheet(); return; }
    if (k === 'pcpick') { ccSheet('pcc'); return; }
    if (k === 'pcc') {
      SET.pcc = b.dataset.v === here() ? '' : b.dataset.v; M.saveSet(); M.closeSheet();
      if (M.route().k !== 'podcasts') return;
      $('#wpch').textContent = cname(pcc()); $('#wpcc').innerHTML = ccChips(pcc(), 'pcc'); $('#wpcc').scrollLeft = 0;
      $('#wbr').innerHTML = M.skel(2); loadPods(PTOK); return;
    }
    if (k === 'latest' && SHOW && SHOW.eps[0]) { M.playList([SHOW.eps[0]], 0, SHOW.t); return; }
    if (k === 'follow' && SHOW) {
      const L = ST.shows || (ST.shows = []), i = L.findIndex(s => s.bid === SHOW.bid);
      if (i >= 0) L.splice(i, 1); else L.unshift({ bid: SHOW.bid, t: SHOW.t, by: SHOW.by, th: SHOW.th });
      M.save(); b.textContent = i >= 0 ? 'Follow' : 'Following'; return;
    }
    if (k === 'bplay') { bookPlay(b.dataset.b, false); return; }
    if (k === 'bmore') { const p = Object.values(ST.pos || {}).filter(x => x.tr && x.tr.kind === 'chapter' && x.tr.sh && x.tr.sh.id === b.dataset.b).sort((x, y) => y.at - x.at)[0]; if (p) M.menu(p.tr); return; }
    if (k === 'bresume') { bookPlay(b.dataset.b, false); return; }
    if (k === 'bsave' && BOOK) {
      const B = BOOK.B, L = ST.books || (ST.books = []), i = L.findIndex(x => x.lv === B.ia);
      if (i >= 0) L.splice(i, 1); else L.unshift({ lv: B.ia, t: named(B), by: B.by, th: cover(B.ia) });
      M.save(); b.textContent = i >= 0 ? 'Save' : 'Saved'; return;
    }
    if (k === 'desc') { b.classList.toggle('open'); return; }
  });
  // saved from a menu or the player: the page's own lists catch up
  const prevSaved = M.on.saved;
  M.on.saved = tr => {
    if (prevSaved) try { prevSaved(tr); } catch (e) { /* theirs */ }
    const r = M.route().k, box = $('#wmine'); if (!box) return;
    if (r === 'radio') box.innerHTML = mineRadio(); else if (r === 'podcasts') box.innerHTML = minePods(); else if (r === 'books') box.innerHTML = mineBooks();
  };

  M.page('podcasts', 'Podcasts', (tok, main) => pPods(tok, main));
  M.page('books', 'Audiobooks', (tok, main) => pBooks(tok, main));
  M.page('show', 'Podcast', (tok, main, a) => pShow(tok, main, a[0]));
  M.page('book', 'Audiobook', (tok, main, a) => pBook(tok, main, a[0]));
  M.page('radio', 'Radio', (tok, main) => pRadio(tok, main));
  if (/^#(podcasts|books|show|book|radio)\b/.test(location.hash)) M.render();
})();
