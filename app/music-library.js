'use strict';
/* genretube Music: the Library (#library), and the cover you give a playlist.
   The page: your liked covers drifting behind Liked songs, chips that stay at the top while you scroll, then playlists,
   albums as a stack of records to flick through, artists, shows, and everything as one list. A chip opens one kind, with
   its own order, covers or a list, and A to Z down the side. Everything it draws and plays goes through music.js.
   A cover: a song's own (its address, in p.cov) or a photo. A photo is cut square and kept on this device: full size in
   IndexedDB (gt-cov), and a small copy in gt.cov.<playlist>, which is the one phone and laptop share (gt-sync.js).
   p.cov then says "pic:<stamp>", so a new photo counts as a change.
   Loaded before music.js: the first page drawn may already need a playlist's cover. */
(function () {
  let M = null, H = null, ST = null, esc, enc, ic, art, keep;
  const boot = () => { if (M || !window.GTMusic || !GTMusic.lk) return !!M; M = window.GTMusic; H = M.lk(); ({ ST, esc, enc, ic, art, keep } = M); setTimeout(loadPics, 0); return true; };
  setTimeout(boot, 1200);   // the photos are read even when the Library is never opened: a weekly backup has them too
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const MY = { cam: 'M4 7.5h3.3L9 5h6l1.7 2.500H20V19H4zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z', photo: 'M4.500 5h15v14h-15zM4.500 16l4.500-4.500 3.500 3.500 2.500-2.500 4.500 4.500M15.500 9.500h.01', list: 'M9 6.500h11M9 12h11M9 17.500h11M4.500 6.500h.01M4.500 12h.01M4.500 17.500h.01', grid: 'M4.500 4.500h6v6h-6zM13.500 4.500h6v6h-6zM4.500 13.500h6v6h-6zM13.500 13.500h6v6h-6z' };
  const ix = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${MY[k]}"/></svg>`;

  /* ================= a playlist's own cover ================= */
  const PK = id => 'gt.cov.' + id, isPic = p => /^pic:/.test((p && p.cov) || '');
  const FULL = {};   // the photos at full size, once read: id -> { s, d (to save again), u (to show) }
  const small = id => { try { const v = localStorage.getItem(PK(id)) || '', i = v.indexOf('|'); return i > 0 ? { s: v.slice(0, i), d: v.slice(i + 1) } : null; } catch (e) { return null; } };
  // a cover's address in the size it is shown at
  const at = (u, n) => String(u || '').replace(/=w\d+-h\d+/, `=w${n}-h${n}`).replace(/\/hqdefault\.jpg$/, n <= 226 ? '/mqdefault.jpg' : '/hqdefault.jpg');
  function cov(p, big) {
    const c = p && p.cov; if (!c) return '';
    if (!isPic(p)) return at(c, big ? 544 : 226);
    const s = c.slice(4), f = FULL[p.id]; if (f && f.s === s) return f.u;
    const m = small(p.id); return m ? m.d : '';   // not here (its picture never arrived): the four covers show instead
  }
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((ok, no) => { const r = indexedDB.open('gt-cov', 1); r.onupgradeneeded = () => { r.result.createObjectStore('c'); }; r.onsuccess = () => ok(r.result); r.onerror = () => { dbp = null; no(r.error); }; }));
  const dbDo = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('c', mode), r = f(t.objectStore('c')); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error); }); };
  function blobOf(d) { const i = d.indexOf(','), b = atob(d.slice(i + 1)), u = new Uint8Array(b.length); for (let k = 0; k < b.length; k++) u[k] = b.charCodeAt(k); return URL.createObjectURL(new Blob([u], { type: (/^data:([^;,]+)/.exec(d) || [])[1] || 'image/jpeg' })); }
  const hold = (id, x) => { if (FULL[id]) URL.revokeObjectURL(FULL[id].u); FULL[id] = { s: x.s, d: x.d, u: blobOf(x.d) }; };
  const NEW = new Set();   // put here by a backup just now: its playlist arrives with the restart
  // at the start: the full photos are read, and one whose playlist is gone (or went back to its songs' covers) is let go
  async function loadPics() {
    const want = new Map(ST.pls.filter(isPic).map(p => [p.id, p]));
    let gone = 0;
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k && k.startsWith('gt.cov.') && !want.has(k.slice(7)) && !NEW.has(k.slice(7))) { localStorage.removeItem(k); gone++; } }
      if (!want.size && !gone) return;
      const ks = await dbDo('readonly', s => s.getAllKeys());
      for (const id of ks) {
        const p = want.get(id) || ST.pls.find(x => x.id === id && isPic(x));
        if (!p) { if (!NEW.has(id)) await dbDo('readwrite', s => s.delete(id)); continue; }
        const x = await dbDo('readonly', s => s.get(id)); if (x && x.d && 'pic:' + x.s === p.cov) hold(id, x);
      }
      $$('img[data-cov]').forEach(im => { const p = ST.pls.find(x => x.id === im.dataset.cov), u = p && isPic(p) && cov(p, true); if (u && im.src !== u) im.src = u; });
    } catch (e) { /* no database here: the small copies show */ }
  }
  // for a backup file, and back from one
  const pics = () => { const o = {}; if (!boot()) return o; for (const p of ST.pls) if (isPic(p)) { const f = FULL[p.id], m = small(p.id), x = f && 'pic:' + f.s === p.cov ? f : m; if (x) o[p.id] = { s: x.s, d: x.d, m: m ? m.d : '' }; } return o; };
  async function putPics(o) {
    for (const id in o || {}) {
      const x = o[id]; if (!x || !/^data:image\//.test(x.d || '')) continue; NEW.add(id);
      try { localStorage.setItem(PK(id), x.s + '|' + (/^data:image\//.test(x.m || '') ? x.m : x.d)); } catch (e) { /* full: the big one may still fit */ }
      try { await dbDo('readwrite', s => s.put({ s: x.s, d: x.d }, id)); } catch (e) { /* the small one shows */ }
    }
  }
  const plOf = id => ST.pls.find(p => p.id === id);
  const coverBtn = p => boot() ? `<button class="lb-cov press" data-lb="cov" data-id="${esc(p.id)}" aria-label="Change cover">${H.plArt(p, 'cv')}<span>${ix('cam')}</span></button>` : H.plArt(p, 'cv');
  const own = x => x.th || (x.id ? `https://i.ytimg.com/vi/${x.id}/hqdefault.jpg` : '');   // never the downloaded copy: that one goes with the download
  function covSheet(p) {
    if (!p || !boot()) return;
    const seen = new Set(), L = p.tracks.filter(x => { const u = own(x); return u && !seen.has(u) && seen.add(u); }).slice(0, 40);
    M.sheet(`<h3>Playlist cover</h3><div class="lb-cs"><button class="opt" data-lb="covfile">${ix('photo')}<div class="tx"><b>Choose a photo</b></div></button>
      ${L.length ? `<p>Or a cover from its songs</p><div class="lb-pick" data-nopull>${L.map(x => `<button class="press" data-lb="covset" data-id="${esc(p.id)}" data-u="${esc(own(x))}" aria-label="${esc(x.t)}" translate="no"><img src="${esc(H.artS(x))}" alt="" loading="lazy" decoding="async"></button>`).join('')}</div>` : ''}
      ${p.cov ? `<button class="opt" data-lb="covset" data-id="${esc(p.id)}" data-u="">${ix('grid')}<div class="tx"><b>Back to four covers</b></div></button>` : ''}</div>
      <input type="file" id="lbcf" accept="image/*" data-id="${esc(p.id)}" hidden>`);
  }
  function setCov(p, v) {
    if (!p) return; if (v) p.cov = v; else delete p.cov;
    M.save(); M.closeSheet(); M.render(); M.toast(v ? 'Cover changed' : 'Back to four covers');
  }
  /* a photo is placed in the square first: drag it, pinch or slide to make it bigger, use it */
  let C = null;
  function crop(p, file) {
    if (C) URL.revokeObjectURL(C.url);
    const url = URL.createObjectURL(file), im = new Image(), c = C = { p, im, url, z: 1, x: 0, y: 0 };
    im.onerror = () => { URL.revokeObjectURL(url); if (C === c) C = null; M.toast('That picture could not be opened'); };
    im.onload = () => {
      if (C !== c || !im.naturalWidth) return;
      M.sheet(`<h3>Move and zoom</h3><div class="lb-crop" data-nopull><img src="${url}" alt="" draggable="false"></div><input class="lb-zoom" type="range" min="100" max="300" value="100" aria-label="Zoom">
        <div class="btn2"><button class="pill g press" data-lb="cov" data-id="${esc(p.id)}">Cancel</button><button class="pill press" data-lb="covuse">Use photo</button></div>`);
      const box = $('#sheet .lb-crop'), pi = $('img', box), zi = $('#sheet .lb-zoom'), S = c.S = box.clientWidth || 300, W = im.naturalWidth, Hh = im.naturalHeight, fit = c.fit = S / Math.min(W, Hh);
      const put = () => { const w = W * fit * c.z, h = Hh * fit * c.z; c.x = Math.min(0, Math.max(S - w, c.x)); c.y = Math.min(0, Math.max(S - h, c.y)); pi.style.cssText = `width:${w}px;height:${h}px;transform:translate(${c.x}px,${c.y}px)`; };
      const zoom = (z, cx, cy) => { z = Math.min(3, Math.max(1, z)); c.x = cx - (cx - c.x) * z / c.z; c.y = cy - (cy - c.y) * z / c.z; c.z = z; put(); };
      c.x = (S - W * fit) / 2; c.y = (S - Hh * fit) / 2; put();
      zi.addEventListener('input', () => zoom(zi.value / 100, S / 2, S / 2));
      const F = new Map(), mid = () => { const [a, b] = [...F.values()], r = box.getBoundingClientRect(); return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2 - r.left, y: (a.y + b.y) / 2 - r.top }; };
      box.addEventListener('pointerdown', e => { e.preventDefault(); F.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { box.setPointerCapture(e.pointerId); } catch (er) { /* gone already */ } });
      box.addEventListener('pointermove', e => {
        const f = F.get(e.pointerId); if (!f) return;
        if (F.size === 1) { c.x += e.clientX - f.x; c.y += e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; put(); return; }
        const m0 = mid(); f.x = e.clientX; f.y = e.clientY; const m1 = mid();
        c.x += m1.x - m0.x; c.y += m1.y - m0.y; zoom(c.z * m1.d / m0.d, m1.x, m1.y); zi.value = Math.round(c.z * 100);
      });
      const up = e => F.delete(e.pointerId); box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
      box.addEventListener('wheel', e => { e.preventDefault(); const r = box.getBoundingClientRect(); zoom(c.z * (e.deltaY < 0 ? 1.08 : 1 / 1.08), e.clientX - r.left, e.clientY - r.top); zi.value = Math.round(c.z * 100); }, { passive: false });
    };
    im.src = url;
  }
  async function covUse() {
    const c = C; if (!c || !c.S) return; C = null;
    const out = (n, q) => {
      const cv = document.createElement('canvas'), g = cv.getContext('2d'), k = n / c.S; cv.width = cv.height = n;
      g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.imageSmoothingQuality = 'high';
      g.drawImage(c.im, c.x * k, c.y * k, c.im.naturalWidth * c.fit * c.z * k, c.im.naturalHeight * c.fit * c.z * k);
      const u = cv.toDataURL('image/webp', q); return /^data:image\/webp/.test(u) ? u : cv.toDataURL('image/jpeg', q);
    };
    let full = '', sm = ''; try { full = out(640, .86); sm = out(320, .74); } catch (e) { /* said below */ }
    URL.revokeObjectURL(c.url);
    const p = plOf(c.p.id), s = Date.now().toString(36); let ok = false;
    if (p && full) {
      try { localStorage.setItem(PK(p.id), s + '|' + sm); ok = true; } catch (e) { try { localStorage.removeItem(PK(p.id)); } catch (er) { /* fine */ } }
      try { await dbDo('readwrite', t => t.put({ s, d: full }, p.id)); ok = true; } catch (e) { /* the small one shows */ }
    }
    if (!ok) { M.closeSheet(); M.toast('That picture could not be saved'); return; }
    hold(p.id, { s, d: full }); setCov(p, 'pic:' + s);
  }

  /* ================= what you saved ================= */
  const VK = 'gt.lib.v';
  const V = Object.assign({ sort: { so: 'a', dl: 'a' }, lst: {} }, (() => { try { return JSON.parse(localStorage.getItem(VK) || '{}'); } catch (e) { return {}; } })());
  const keepV = () => { try { localStorage.setItem(VK, JSON.stringify(V)); } catch (e) { /* full: as it was next time */ } };
  const S = { f: '', q: '', find: false, more: 60, at: -1 };
  let PG = null, L = [], K = {}, SEQ = 0;
  const KINDS = () => [['pl', 'Playlists'], ['so', 'Songs'], ['al', 'Albums'], ['ar', 'Artists'], ['po', 'Podcasts'], ...(H.CANDL ? [['dl', 'Downloaded']] : [])];
  const ORDER = { r: 'Recent', a: 'A to Z', m: 'Most played' };
  const orders = () => ['r', 'a', ...(/^(so|ar|dl)$/.test(S.f) ? ['m'] : [])];
  const order = () => { const s = V.sort[S.f || 'all'] || 'r'; return orders().includes(s) ? s : 'r'; };
  const songs = () => /^(so|dl)$/.test(S.f), covers = () => /^(pl|al|ar)$/.test(S.f) && !V.lst[S.f] && !S.find;
  const len = l => { const m = Math.round(l.reduce((s, x) => s + (x.d || 0), 0) / 60); return `${H.nOf(l.length, 'song')}${m ? ' · ' + (m >= 60 ? Math.floor(m / 60) + ' h ' + m % 60 + ' min' : m + ' min') : ''}`; };
  const letter = t => { const c = String(t || '').normalize('NFD').replace(/^[^\p{L}\p{N}]+/u, '').charAt(0).toUpperCase(); return /[A-Z]/.test(c) ? c : '#'; };
  // everything saved of one kind (or all), in the order asked for: { k: kind, x: the thing, i: its place in its own list, t: name }
  function pool(as, cap = Infinity) {
    const f = S.f && S.f !== 'all' ? S.f : '', out = [], o = as || order(), want = k => f ? f === k : k !== 'dl';
    const add = (k, list, m) => { for (let i = 0; i < list.length && i < cap; i++) { const x = list[i]; if (x) out.push({ k, x, i, t: String(x.t || x.n || ''), m: m ? m(x) : 0 }); } };
    const pn = x => (ST.plays[x.id] && ST.plays[x.id].n) || 0;
    if (want('pl')) add('pl', ST.pls);
    if (want('so')) add('so', ST.liked, pn);
    if (want('al')) add('al', ST.albums);
    if (want('ar')) { const c = {}; if (o === 'm') for (const l of ST.log) if (l.ai) c[l.ai] = (c[l.ai] || 0) + 1; add('ar', ST.artists, x => c[x.id] || 0); }
    if (want('po')) { add('sh', ST.shows || []); add('ep', ST.eps || []); add('bk', ST.books || []); add('st', ST.stations || []); }
    if (want('dl')) add('dl', H.dlSongs(), pn);
    const q = S.find ? S.q.trim().toLowerCase().split(/\s+/).filter(Boolean) : [];
    const l = q.length ? out.filter(o2 => { const s = [o2.t, o2.x.by, M.an(o2.x)].filter(Boolean).join(' ').toLowerCase(); return q.every(w => s.includes(w)); }) : out;
    if (o === 'a') { for (const x of l) x.z = letter(x.t); return l.sort((a, b) => (a.z === '#') - (b.z === '#') || a.t.localeCompare(b.t)); }
    return o === 'm' ? l.sort((a, b) => b.m - a.m || a.i - b.i) : l.sort((a, b) => a.i - b.i);   // newest first, each kind in turn
  }

  const total = () => [ST.pls, ST.liked, ST.albums, ST.artists, ST.shows, ST.eps, ST.books, ST.stations].reduce((n, l) => n + (l || []).filter(Boolean).length, 0);

  /* ================= drawing it: the app's own rows, squares and circles ================= */
  const nameOf = t => `<div class="hl one" translate="no">${esc(t)}</div>`;
  const pic = (u, i) => u ? `<img class="art" src="${esc(u)}" alt="" loading="lazy" decoding="async" width="156" height="156">` : `<div class="mos none art">${ic(i || 'note')}</div>`;
  const sq = (h, p, t, sub) => `<a class="sq press" href="${h}">${p}${nameOf(t)}<div class="sub one">${esc(sub)}</div></a>`;
  const sqPlay = (x, k, i, sub) => `<div class="sq press" data-play data-id="${esc(x.id)}" data-k="${k}" data-i="${i}">${pic(at(art(x), 360))}${nameOf(x.t)}<div class="sub one">${esc(sub)}</div></div>`;
  const nwSq = () => `<button class="sq press plnew" data-a="plnew"><div class="mos none art">${ic('plus')}</div><div class="hl one">New playlist</div><div class="sub one">Name it, then add songs</div></button>`;
  const nwRow = () => `<button class="row press lnw" data-a="plnew"><div class="mos none">${ic('plus')}</div><div class="tx"><div class="hl">New playlist</div><div class="sub">Name it, then add songs</div></div></button>`;
  const albumSub = x => (x.kind === 'playlist' ? 'Playlist' : 'Album') + (M.an(x) ? ' · ' + M.an(x) : '');
  function square(o) {
    const x = o.x;
    if (o.k === 'pl') return sq('#pl/' + esc(x.id), H.plArt(x, 'art'), x.n, H.nOf(x.tracks.length, 'song'));
    if (o.k === 'al') return sq('#album/' + enc(x.bid), pic(at(x.th, 360)), x.t, M.an(x) || (x.kind === 'playlist' ? 'Playlist' : 'Album'));
    if (o.k === 'ar') return `<a class="ci press" href="#artist/${enc(x.id)}">${H.aImg(x.id, x.th, 'loading="lazy" decoding="async" width="104" height="104"')}<b class="one">${esc(x.n)}</b></a>`;
    if (o.k === 'sh') return sq('#show/' + enc(x.bid), pic(at(x.th, 360), 'mic'), x.t, 'Podcast');
    if (o.k === 'bk') return sq('#book/' + enc(x.lv), pic(x.th, 'book'), x.t, 'Audiobook');
    if (o.k === 'st') return sqPlay(x, K.st || (K.st = keep(ST.stations || [], 'Your stations', { seq: true })), o.i, 'Radio');
    return sqPlay(x, K.ep || (K.ep = keep(ST.eps || [], 'Saved episodes')), o.i, M.an(x) || 'Podcast');
  }
  // j: its place in the list on screen, so a list of songs plays on in the order you see
  function line(o, j) {
    const x = o.x;
    if (o.k === 'pl') return `<a class="row press" href="#pl/${esc(x.id)}">${H.plArt(x)}<div class="tx"><div class="hl" translate="no">${esc(x.n)}</div><div class="sub">Playlist · ${H.plSub(x)}</div></div></a>`;
    if (o.k === 'al') return H.lnk('#album/' + enc(x.bid), at(x.th, 226), x.t, albumSub(x));
    if (o.k === 'ar') return H.lnk('#artist/' + enc(x.id), x.th, x.n, 'Artist', ' lar');
    if (o.k === 'sh') return H.lnk('#show/' + enc(x.bid), at(x.th, 226), x.t, 'Podcast' + (x.by ? ' · ' + x.by : ''));
    if (o.k === 'bk') return H.lnk('#book/' + enc(x.lv), x.th, x.t, 'Audiobook' + (x.by ? ' · ' + x.by : ''));
    if (o.k === 'ep') return M.row(x, K.ep || (K.ep = keep(ST.eps || [], 'Saved episodes')), o.i);
    if (o.k === 'st') return M.row(x, K.st || (K.st = keep(ST.stations || [], 'Your stations', { seq: true })), o.i);
    if (songs()) return M.row(x, K.list || (K.list = keep(L.map(y => y.x), S.f === 'so' ? 'Liked songs' : 'Downloaded', S.f === 'so' ? { liked: 1 } : { seq: true })), j);
    return M.row(x, K.so || (K.so = keep(ST.liked, 'Liked songs')), o.i);
  }

  // four slow rows of covers. A colour block stands in where you have too few of them
  function wall(blank) {
    const seen = new Set(), T = [];
    const put = u => { u = at(u, 226); if (u && !/icon-192|^data:/.test(u) && !seen.has(u)) { seen.add(u); T.push(u); } };
    if (!blank) { for (const x of ST.liked) { if (T.length > 60) break; put(H.artS(x)); } if (T.length < 16) { ST.albums.forEach(x => put(x.th)); ST.recent.forEach(x => put(H.artS(x))); ST.pls.forEach(p => p.tracks.slice(0, 8).forEach(x => put(H.artS(x)))); } }
    while (T.length < 7) T.push('');
    const n = M.wide() ? Math.min(22, Math.ceil((innerWidth + 260) / 161) + 1) : Math.ceil((innerWidth + 190) / 133), step = Math.max(1, Math.floor(T.length / 4));
    const still = document.documentElement.classList.contains('gt-lite');   // smooth.js: nothing drifts on a phone that can't keep up
    const css = u => u ? ` data-u="${esc(u.replace(/['"()\\\s]/g, c => '%' + c.charCodeAt(0).toString(16)))}"` : '';
    return `<div class="lb-wm" aria-hidden="true"><div class="lb-wp"><div class="lb-wall">${[0, 1, 2, 3].map(r => { const h = Array.from({ length: n }, (_, i) => `<i${css(T[(r * (step + (step > 1 ? 0 : 2)) + i) % T.length])}></i>`).join(''); return `<div class="lb-wr"${still ? '' : ` style="animation-duration:${M.wide() ? 120 : Math.round(120 * n / (n + 2))}s"`}>${h}${still ? '' : h}</div>`; }).join('')}</div></div></div>`;
  }
  // a row's covers are shown together, once they're all here (or after a second): shown one by one, every cover that
  // arrived had the phone paint its whole strip again, thirty times over while the page was opening
  const HERE = new Set();
  function fill(pg) {
    $$('.lb-wr', pg).forEach(r => {
      const C = $$('i[data-u]', r), U = [...new Set(C.map(i => i.dataset.u))].filter(u => !HERE.has(u)); let left = U.length, t = 0, done = false;
      const put = () => { if (done) return; done = true; clearTimeout(t); C.forEach(i => { i.style.backgroundImage = `url("${i.dataset.u}")`; }); };
      if (!left) { put(); return; }
      t = setTimeout(put, 1000);
      U.forEach(u => { const im = new Image(), one = ok => { if (ok) HERE.add(u); if (!--left) put(); }; im.onload = () => one(true); im.onerror = () => one(false); im.src = u; });
    });
  }
  const bar = () => `<div class="lb-mrow">${M.wide() ? '' : H.modeSw()}<button class="lbtn press" data-lb="find" aria-label="Search your library">${ic('search')}</button><button class="lbtn press" data-a="plnew" aria-label="New playlist">${ic('plus')}</button>${H.setBtn}</div>`;
  const title = '<h1 class="display" data-big>Library</h1>';
  const chips = () => `<div class="chips lb-chips">${S.f ? `<button class="x" data-lb="chip" data-v="" aria-label="Clear">${ic('x')}</button>` : ''}${KINDS().map(([k, n]) => `<button class="${S.f === k ? 'on' : ''}" data-lb="chip" data-v="${k}">${n}</button>`).join('')}</div>`;
  const shelf = (t, n, f, inner, arrows) => `<div class="sh lb-sh"><button data-lb="chip" data-v="${f}"><h2>${t}</h2><em>${n}</em>${ic('chevR')}</button>${arrows ? `<span class="arw"><button data-scroll="-1" aria-label="Back">${ic('chevL')}</button><button data-scroll="1" aria-label="More">${ic('chevR')}</button></span>` : ''}</div>${inner}`;
  const rail = (l, c = '') => `<div class="rail lb-rail${c}">${l}</div>`;
  const mine = () => !!ST.cur && ST.from === 'Liked songs' && ST.liked.some(x => x.id === ST.cur.id);

  // the three ways in under the title
  function quick() {
    const R = ST.recent.slice(0, 3), dl = H.CANDL ? H.dlSongs().length : 0, D = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); return ST.days[M.dayKey(d)] || 0; }), top = Math.max(...D, 1);
    const mk = M.dayKey().slice(0, 7), mins = Math.round(Object.entries(ST.days).filter(([d]) => d.startsWith(mk)).reduce((n, [, v]) => n + v, 0));
    return `<div class="lb-qs"><a class="lb-q" href="#recent">${ic('hist')}<b>Recently played</b><span class="lb-st">${R.map(x => `<img src="${esc(H.artS(x))}" alt="" decoding="async">`).join('')}</span></a>
      ${H.CANDL ? `<a class="lb-q" href="#downloads">${ic('down')}<b>Downloaded</b><small>${dl ? H.nOf(dl, 'song') : 'Offline'}</small></a>` : ''}
      <a class="lb-q" href="#stats">${ic('chart')}<span class="lb-qt"><b>Your Replay</b><small>${mins} min this month</small></span><span class="lb-bars" aria-hidden="true">${D.map(d => `<i style="height:${Math.max(3, Math.round(d / top * 26))}px"></i>`).join('')}</span></a></div>`;
  }
  function home() {
    const P = ST.pls, A = ST.albums, R = ST.artists, Q = pool('r', 24), W = Q.filter(o => /^(sh|ep|bk|st)$/.test(o.k)), n = total(), nw = [ST.shows, ST.eps, ST.books, ST.stations].reduce((s, l) => s + (l || []).filter(Boolean).length, 0);
    if (!n) return `<div class="lb-hero">${wall(true)}<div class="lb-top">${bar()}${title}</div><div class="lb-new"><b>Nothing saved yet</b><p>Songs you like, albums, artists and shows you save show here.</p></div></div>
      <div class="lb-stack"><a class="pill press" href="#import">Bring your music</a><button class="pill g press" data-a="plnew">New playlist</button></div>${ST.recent.length || H.dlSongs().length ? quick() : ''}`;
    const nl = ST.liked.length;
    return `<div class="lb-hero">${wall()}<div class="lb-top">${bar()}${title}</div>
        <div class="lb-lk"><button class="tx" data-lb="chip" data-v="so"><b>Liked songs</b><small>${nl ? len(ST.liked) : 'Tap the heart in Now Playing to keep a song here.'}</small></button>${nl ? `<button class="lb-sf press" data-lb="shuf" aria-label="Shuffle">${ic('shuffle')}</button><button class="lb-go press" data-lb="play" aria-label="Play" data-ic="play">${ic('play', 1)}</button>` : ''}</div></div>
      ${chips()}<div class="lb-body">${quick()}
      ${shelf('Playlists', P.length, 'pl', rail(nwSq() + P.slice(0, 20).map((x, i) => square({ k: 'pl', x, i })).join('')), P.length > 2)}
      ${A.length ? shelf('Albums', A.length, 'al', `<div class="lb-fl">${A.slice(0, 24).map((x, i) => `<button data-lb="fl" data-i="${i}" aria-label="${esc(x.t)}" translate="no"><span class="lb-rc"><img src="${esc(at(x.th, 400))}" alt="" draggable="false" decoding="async"${i > 6 ? ' loading="lazy"' : ''}></span></button>`).join('')}</div><div class="lb-fc"></div>`) : ''}
      ${R.length ? shelf('Artists', R.length, 'ar', rail(R.slice(0, 20).map((x, i) => square({ k: 'ar', x, i })).join('')), R.length > 5) : ''}
      ${W.length ? shelf('Podcasts, books and radio', nw, 'po', rail(W.slice(0, 20).map(square).join(''), ' s'), nw > 5) : ''}
      ${shelf('Everything', n, 'all', `<div class="lib">${Q.slice(0, 6).map(line).join('')}</div>`)}${n > 6 ? '<button class="pill g press lb-all" data-lb="chip" data-v="all">Show everything</button>' : ''}</div>`;
  }

  const NONE = { all: ['Nothing saved yet', 'Songs you like, albums, artists and shows you save show here.'], pl: ['No playlists yet', 'Make one, or bring yours from Spotify or YouTube Music in Music settings.'], so: ['No liked songs yet', 'Tap the heart in Now Playing to keep a song here.'], al: ['No saved albums yet', 'Albums you save show here.'], ar: ['No artists yet', 'Tap Follow on an artist to keep them here.'], po: ['Nothing saved yet', 'Shows, episodes, audiobooks and radio stations you save show here.'], dl: ['No downloads yet', 'Songs you download play without a connection.'] };
  // one kind, or everything, as covers or as a list; more of it is drawn as you come near the end
  const piece = (from, to) => L.slice(from, to).map((o, i) => covers() ? square(o) : line(o, from + i)).join('');
  function results() {
    L = pool(); K = {};
    if (S.find && !S.q.trim() && !S.f) return '<div class="empty lemp">Songs, playlists, albums, artists and shows you saved</div>';
    const g = covers(), nw = S.f === 'pl' && !(S.find && S.q.trim()), E = S.find && S.q.trim() ? ['Nothing matches', 'Try another word, or clear the search.'] : NONE[S.f || 'all'];
    const none = L.length ? '' : `<div class="empty lemp"><b>${E[0]}</b>${E[1]}</div>`;
    return `${g ? `<div class="lgrid lb-grid${S.f === 'ar' ? ' a3' : ''}">${nw ? nwSq() : ''}${piece(0, S.more)}</div>` : `<div class="lib" id="llist">${nw ? nwRow() : ''}${piece(0, S.more)}</div>`}${none}${L.length > S.more ? '<button class="pill g press lmore lb-more" data-lb="more">Show more</button>' : ''}`;
  }
  function list() {
    const g = covers(), nq = !S.find, has = S.f === 'so' ? ST.liked.length : S.f === 'dl' ? H.dlSongs().length : 0, kl = S.f === 'so' && nq && has ? keep(ST.liked, 'Liked songs', { liked: 1 }) : '';
    const res = results(), az = nq && songs() && order() === 'a' && L.length >= 20 && !M.wide() ? [...new Set(L.map(o => o.z))] : [];
    return `<div class="lb-top lb-flat">${S.find ? `<div class="lb-find"><label class="field">${ic('search')}<input type="search" placeholder="Search your library" value="${esc(S.q)}" autocomplete="off" spellcheck="false" enterkeyhint="search" aria-label="Search your library"></label><button data-lb="unfind">Cancel</button></div>` : bar() + title}</div>
      ${chips()}<div class="lb-body${az.length ? ' az' : ''}">
      ${nq ? `<div class="lbar"><button class="lsort" data-lb="sort" aria-label="Change the order">${ic('sort')}<span>${ORDER[order()]}</span></button>${/^(pl|al|ar)$/.test(S.f) ? `<button class="lfind" data-lb="view" aria-label="${g ? 'Show as a list' : 'Show covers'}">${ix(g ? 'list' : 'grid')}</button>` : ''}${kl ? H.dlBtn('liked', kl, { n: 'Liked songs', kind: 'liked' }) : ''}</div>` : ''}
      ${nq && has ? `<div class="btn2"><button class="pill press" data-lb="play">${ic('play', 1)}Play</button><button class="pill g press" data-lb="shuf">${ic('shuffle')}Shuffle</button></div>` : ''}
      ${kl ? `<a class="lrow press" href="#fromliked">${ic('person').replace('class="i"', 'class="i g"')}<div class="tx">Follow these artists<em></em>${ic('chevR')}</div></a>` : ''}
      ${nq && S.f === 'ar' && ST.liked.length ? `<div class="btn2 lb-one"><a class="pill g press" href="#fromliked">${ic('heart')}Add from Liked songs</a></div>` : ''}
      <div id="lbres">${res}</div></div>${az.length ? `<div class="lb-az" aria-hidden="true">${az.map(l => `<span data-l="${l}">${l}</span>`).join('')}</div><div class="lb-azb" aria-hidden="true"></div>` : ''}`;
  }

  /* ================= the page ================= */
  function draw(top, anim) {
    const pg = PG; if (!pg) return; SEQ++;
    if (IO) { IO.disconnect(); IO = null; }
    const cx = !top && $('.lb-chips', pg) ? $('.lb-chips', pg).scrollLeft : -1; K = {};
    pg.innerHTML = `<div class="lb${anim ? ' lb-in' : ''}">${S.f || S.find ? list() : home()}</div>`;
    if (top && pg.isConnected) scrollTo(0, 0);
    after(pg);
    const c = $('.lb-chips', pg), on = $('.lb-chips .on', pg); if (c && cx >= 0) c.scrollLeft = cx; else if (on) c.scrollLeft = Math.max(0, on.offsetLeft - 70);
    H.sync();
  }
  function after(pg) {
    const f = $('.lb-fl', pg);
    if (f) { let q = 0; f.addEventListener('scroll', () => { if (!q) q = requestAnimationFrame(() => { q = 0; flow(); }); }, { passive: true }); FN = -1; f.__w = 0; const w = $('button', f).offsetWidth || 86; f.scrollLeft = Math.max(0, S.at < 0 ? Math.min(3, f.children.length - 1) : Math.min(S.at, f.children.length - 1)) * w; flow(); }
    const i = $('.lb-find input', pg); let t = 0;
    if (i) { i.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { S.q = i.value; S.more = 60; const r = $('#lbres', pg); if (r) { r.innerHTML = results(); watch(); H.sync(); } }, 90); }); i.addEventListener('keydown', e => { if (e.key === 'Enter') i.blur(); if (e.key === 'Escape') { e.stopPropagation(); back(); } }); }
    fill(pg); watch(); measure(); onScroll(); live();
  }
  // near the end of the list the next sixty are added below, without touching the ones above
  let IO = null;
  function watch() {
    if (IO) { IO.disconnect(); IO = null; }
    const b = PG && $('.lb-more', PG); if (!b) return;
    IO = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) more(60); }, { rootMargin: '900px 0px' }); IO.observe(b);
  }
  // a song swiped out of the list on screen (or put back with Undo): the rows still to come count on from there
  function inStep() {
    const T = songs() && K.list && H.LISTS[K.list]; if (!T || T.list.length === L.length) return;
    S.more = Math.max(0, S.more + T.list.length - L.length); L = T.list.map((x, i) => ({ k: S.f, x, i, t: String(x.t || ''), z: letter(x.t) }));
  }
  function more(n) {
    const b = PG && $('.lb-more', PG), box = PG && ($('#llist', PG) || $('.lb-grid', PG)); if (!b || !box) return;
    inStep(); const from = S.more; S.more += n; box.insertAdjacentHTML('beforeend', piece(from, S.more));
    if (S.more >= L.length) { b.remove(); if (IO) { IO.disconnect(); IO = null; } } else watch();
    H.sync();
  }
  // the records: each one turns with how far it is from the middle
  let FN = -1;
  function flow() {
    const f = PG && $('.lb-fl', PG); if (!f) return;
    const B = f.children, w = f.__w || (f.__w = B[0].offsetWidth || 86), p = f.scrollLeft / w, mid = Math.round(p);
    for (let i = 0; i < B.length; i++) {
      const b = B[i], d = i - p, far = Math.abs(d) > 5; if (far && b.__far) continue;
      if (b.__far !== far) { b.__far = far; b.style.visibility = far ? 'hidden' : ''; const im = $('img', b); if (!far && im.loading === 'lazy') im.loading = 'eager'; }
      if (far) continue;
      // only what changed is written: past its neighbour a record keeps its angle, and the order changes with the middle one
      const c = Math.max(-1, Math.min(1, d)), z = 100 - Math.abs(i - mid), t = `perspective(760px) translateX(${(c * w * .62).toFixed(1)}px) translateZ(${(-Math.abs(c) * 130).toFixed(1)}px) rotateY(${(-c * 56).toFixed(1)}deg)`;
      if (b.__z !== z) b.style.zIndex = b.__z = z;
      if (b.__t !== t) b.firstElementChild.style.transform = b.__t = t;
    }
    const n = Math.max(0, Math.min(B.length - 1, mid));
    if (n !== FN) { FN = S.at = n; const x = ST.albums[n], c = $('.lb-fc', PG); if (x && c) c.innerHTML = `<div translate="no"><b>${esc(x.t)}</b><span>${esc(M.an(x))}</span></div>`; }
  }
  // the covers move only while you can see them and nothing covers them: Now Playing, Video, a sheet. A scroll doesn't stop
  // them: stopping and starting them was itself work, at the very moment the finger moves
  let scT = 0, sq0 = 0, seen = false, CT = 0, HH = 0;
  // where the chips reach the top, and how tall the wall is: measured as a scroll begins, not on every frame of it
  function measure() {
    const c = PG && $('.lb-chips', PG), h = PG && $('.lb-hero', PG), p = c && c.previousElementSibling; HH = h ? h.offsetHeight : 0;
    CT = c ? (p ? p.getBoundingClientRect().bottom + scrollY : 0) - (parseFloat(getComputedStyle(c).top) || 0) : 0;
  }
  // the wall slides slower than the page: the browser does that by itself where it can (music-library.css), without this code
  const SELF = !!(window.CSS && CSS.supports && CSS.supports('animation-timeline', 'scroll()'));
  function live() {
    const h = PG && PG.isConnected && $('.lb-hero', PG), c = document.body.classList;
    seen = scrollY < HH - 60;
    const on = !!h && seen && !document.hidden && !c.contains('npo') && !c.contains('vmode') && !c.contains('sh-on');
    if (h && h.classList.contains('live') !== on) h.classList.toggle('live', on);
  }
  function onScroll() {
    sq0 = 0; const pg = PG; if (!pg || !pg.isConnected) return;
    const c = $('.lb-chips', pg), w = $('.lb-wp', pg); if (!c && !w) return;
    if (c) { const s = scrollY > 4 && scrollY >= CT - 1; if (c.classList.contains('stk') !== s) c.classList.toggle('stk', s); }
    if (w && (scrollY < HH - 60) !== seen) live();
    if (w && !SELF && scrollY < 560) w.style.transform = `translate3d(0,${(scrollY * .32).toFixed(1)}px,0)`;
  }
  addEventListener('scroll', () => {
    if (!PG || !PG.isConnected) return; if (!scT) measure(); if (!sq0) sq0 = requestAnimationFrame(onScroll);
    clearTimeout(scT); scT = setTimeout(() => { scT = 0; }, 170);
  }, { passive: true });
  document.addEventListener('visibilitychange', live);
  addEventListener('resize', () => { const f = PG && PG.isConnected && $('.lb-fl', PG); if (f) { f.__w = 0; const n = Math.max(0, FN); f.scrollLeft = n * (f.children[0].offsetWidth || 86); flow(); } if (PG && PG.isConnected) { measure(); onScroll(); live(); } });
  const watchBody = () => new MutationObserver(live).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  if (document.body) watchBody(); else addEventListener('DOMContentLoaded', watchBody);

  const go = (o, anim = true) => { Object.assign(S, { more: 60 }, o); draw(true, anim); };
  function back() {
    if (!PG || !PG.isConnected || !(S.f || S.find)) return false;
    if (S.find) go({ find: false, q: '' }); else go({ f: '' });
    return true;
  }
  function page(tok, pg) {
    if (!boot()) return false;
    PG = pg; S.more = Math.max(60, S.more);
    // a mouse drags what a finger swipes
    pg.addEventListener('dragstart', e => { if (e.target.closest && e.target.closest('.lb-fl,.lb-rail')) e.preventDefault(); });
    pg.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) drag(e); azDown(e); });
    draw(false, false);
    return true;
  }
  let dragged = 0;
  function drag(e) {
    const el = e.target.closest('.lb-fl,.lb-rail,.lb-chips'); if (!el || el.scrollWidth <= el.clientWidth) return;
    const x0 = e.clientX, s0 = el.scrollLeft; let on = false, last = x0, v = 0;
    const mv = ev => { if (!on && Math.abs(ev.clientX - x0) > 5) { on = true; el.classList.add('drag'); } if (on) { v = ev.clientX - last; last = ev.clientX; el.scrollLeft = s0 - (ev.clientX - x0); } };
    const up = () => {
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (!on) return;
      dragged = Date.now(); el.classList.remove('drag');
      if (el.classList.contains('lb-fl')) { const w = el.children[0].offsetWidth; el.scrollTo({ left: Math.max(0, Math.round((el.scrollLeft - v * 7) / w)) * w, behavior: 'smooth' }); } else el.scrollBy({ left: -v * 7, behavior: 'smooth' });
    };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  // the end of a drag isn't a tap
  document.addEventListener('click', e => { if (Date.now() - dragged < 90 && e.target.closest && e.target.closest('.lb')) { e.preventDefault(); e.stopPropagation(); } }, true);
  // A to Z: slide along the letters and the list follows
  function azDown(e) {
    const az = e.target.closest('.lb-az'); if (!az) return; e.preventDefault();
    const bub = $('.lb-azb', PG), Ls = [...az.children]; let was = '';
    inStep(); if (S.more < L.length) more(L.length);
    const mv = ev => {
      const s = Ls.find(x => ev.clientY <= x.getBoundingClientRect().bottom) || Ls[Ls.length - 1], l = s.dataset.l, r = s.getBoundingClientRect(); if (l === was) return; was = l;
      Ls.forEach(x => x.classList.toggle('on', x === s)); bub.textContent = l; bub.style.top = r.top + r.height / 2 + 'px'; bub.classList.add('on');
      const i = L.findIndex(o => o.z === l), row = $(`#llist .row[data-i="${i}"]`, PG); if (!row) return;
      const c = $('.lb-chips', PG), to = () => scrollBy(0, row.getBoundingClientRect().top - (c ? c.offsetHeight : 56) - 4); to(); requestAnimationFrame(to);   // twice: rows drawn on the way change the height above
    };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); bub.classList.remove('on'); Ls.forEach(x => x.classList.remove('on')); };
    mv(e); addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }

  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-lb]'); if (!b || !boot()) return; const k = b.dataset.lb;
    if (k === 'cov') { covSheet(plOf(b.dataset.id)); return; }
    if (k === 'covfile') { const f = $('#lbcf'); if (f) f.click(); return; }
    if (k === 'covset') { setCov(plOf(b.dataset.id), b.dataset.u); return; }
    if (k === 'covuse') { covUse(); return; }
    if (k === 'setsort') { V.sort[S.f || 'all'] = b.dataset.v; keepV(); M.closeSheet(); go({}); return; }
    if (!PG || !PG.isConnected) return;
    if (k === 'chip') { const v = b.dataset.v; go({ f: S.f === v ? '' : v }); }
    else if (k === 'find') { go({ find: true, q: '' }); const i = $('.lb-find input', PG); if (i) i.focus({ preventScroll: true }); }
    else if (k === 'unfind') go({ find: false, q: '' });
    else if (k === 'view') { V.lst[S.f] = !V.lst[S.f]; keepV(); S.more = 60; draw(false, true); }
    else if (k === 'more') more(60);
    else if (k === 'sort') M.sheet(`<h3>Sort by</h3><div class="lb-cs">${orders().map(s => `<button class="opt" data-lb="setsort" data-v="${s}" aria-pressed="${order() === s}"><div class="tx"><b>${ORDER[s]}</b></div>${order() === s ? ic('check') : ''}</button>`).join('')}</div>`);
    else if (k === 'fl') { const i = +b.dataset.i, x = ST.albums[i]; if (i === FN) { if (x) location.hash = 'album/' + enc(x.bid); } else b.parentElement.scrollTo({ left: i * b.offsetWidth, behavior: 'smooth' }); }
    else if (k === 'play' || k === 'shuf') {
      inStep(); const own2 = songs(), T = own2 ? L.map(o => o.x) : ST.liked, n = S.f === 'dl' ? 'Downloaded' : 'Liked songs';
      if (k === 'play' && !own2 && mine()) M.toggle(); else M.playList(T, 0, n, k === 'shuf');
    }
  });
  document.addEventListener('change', e => { if (e.target.id !== 'lbcf') return; const f = e.target.files && e.target.files[0], p = plOf(e.target.dataset.id); if (f && p) crop(p, f); });
  // the Library tab, tapped while a chip or the search is open: back to the whole Library
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('#tabs a[href="#library"], #side a[href="#library"]'); if (a && M && M.route().k === 'library' && back()) { while (back()) { /* the search, then the chip */ } } });

  window.GTLib = {
    page, back, cov, covSheet, coverBtn, pics, putPics, len,
    // the page was kept while you were elsewhere and is back: a browser sets a row that left the page to its start, so the
    // records are turned to the one that was in the middle
    shown() { if (!PG || !PG.isConnected) return; const f = $('.lb-fl', PG); if (f) { f.__w = 0; f.scrollLeft = Math.max(0, FN) * (f.children[0].offsetWidth || 86); flow(); } measure(); onScroll(); live(); },
    // music.js says when play or pause changed: the big button on Liked songs shows it
    sync() { const g = PG && PG.isConnected && $('.lb-go', PG); if (!g) return; const k = M.playing() && mine() ? 'pause' : 'play'; if (g.dataset.ic !== k) { g.dataset.ic = k; g.innerHTML = ic(k, 1); g.setAttribute('aria-label', k === 'pause' ? 'Pause' : 'Play'); } }
  };
})();
