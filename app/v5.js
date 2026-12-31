'use strict';
/* genretube round 5. Loaded after v4.js.
   1. Automatic slop check: every channel the app shows that genretube has not checked yet is checked in the
      background. Cards from channels that fail get a "Likely slop" badge (badge only: nothing is blocked).
      Videos YouTube itself labels "Made with AI" get a badge too. */

// ---------- 1. automatic slop check ----------
const CHK = (() => { try { return JSON.parse(localStorage.getItem('gt.chk') || '{}'); } catch (e) { return {}; } })();   // cid -> {v, why, at}
const AIL = (() => { try { return JSON.parse(localStorage.getItem('gt.ail') || '{}'); } catch (e) { return {}; } })();   // video id -> label ('' = none)
const saveChk = () => { try { localStorage.setItem('gt.chk', JSON.stringify(CHK)); localStorage.setItem('gt.ail', JSON.stringify(AIL)); } catch (e) { /* full */ } };
const inCatalog = cid => !!(cid && typeof CHMETA !== 'undefined' && CHMETA[cid]);
const cardCid = el => { const v = vid(el.dataset.v); return v ? (v.cid || cidOf(v)) : null; };
const fresh = c => c && Date.now() - c.at < 7 * 86400e3;
function slopVerdict(cid) { const c = CHK[cid]; return fresh(c) ? c : null; }
function isSlopVideo(v) {   // used to keep flagged videos out of suggestions and autoplay
  if (!v) return false;
  if (AIL[v.id] === 'Made with AI') return true;
  const cid = v.cid || cidOf(v); const c = cid && slopVerdict(cid);
  return !!(c && c.v === 'rejected');
}

function badgeFor(el) {
  const id = el.dataset.v, cid = cardCid(el), c = cid && slopVerdict(cid), ai = AIL[id] === 'Made with AI';
  const th = el.querySelector('.th'); if (!th) return;
  let b = th.querySelector('.slopb');
  const text = c && c.v === 'rejected' ? `Likely slop · ${c.why || 'failed the check'}` : ai ? 'Made with AI · YouTube label' : '';
  if (!text) { if (b) { b.remove(); el.classList.remove('isslop'); } return; }
  if (!b) { b = document.createElement('span'); b.className = 'slopb'; th.appendChild(b); }
  const t2 = text.length > 70 ? text.slice(0, 68) + '…' : text;
  if (b.textContent !== t2) { b.textContent = t2; b.title = text; }
  if (!el.classList.contains('isslop')) el.classList.add('isslop');
}

const AIL_TRIED = new Set(), ASKED = new Set();
let SCAN_T = 0, POLL_T = 0, POLL_N = 0;
function scanPage() {
  clearTimeout(SCAN_T);
  SCAN_T = setTimeout(() => {
    const cards = [...document.querySelectorAll('#main .vc[data-v], #main .pk[data-v]')];
    const want = new Set(), ail = new Set();
    cards.forEach(el => {
      const cid = cardCid(el), v = vid(el.dataset.v);
      if (cid && !inCatalog(cid) && !slopVerdict(cid) && !ASKED.has(cid)) want.add(cid);
      if (v && (v.ext || !inCatalog(cid)) && !(el.dataset.v in AIL) && !AIL_TRIED.has(el.dataset.v)) ail.add(el.dataset.v);
      badgeFor(el);
    });
    if (PS && PS.w && !(PS.w.id in AIL) && !AIL_TRIED.has(PS.w.id)) ail.add(PS.w.id);
    const ailL = [...ail].slice(0, 40); ailL.forEach(x => AIL_TRIED.add(x));
    if (ailL.length) fetch(`${API}/api/ailabel?ids=${ailL.join(',')}`).then(r => r.json()).then(d => {
      Object.entries(d).forEach(([k, l]) => { if (l !== null) AIL[k] = l; }); saveChk(); repaint();
    }).catch(() => {});
    if (want.size) { want.forEach(c => ASKED.add(c)); askChecks([...want]); }
  }, 350);
}
function askChecks(ids) {
  fetch(`${API}/api/autocheck?ids=${ids.slice(0, 60).join(',')}`).then(r => r.json()).then(d => {
    let pending = 0;
    Object.entries(d).forEach(([cid, r]) => {
      if (r && r.verdict) CHK[cid] = { v: r.verdict, why: r.why || '', at: Date.now() };
      else if (r === 'pending') pending++;
    });
    saveChk(); repaint();
    clearTimeout(POLL_T);
    if (pending && POLL_N++ < 40) POLL_T = setTimeout(() => askChecks(ids.filter(c => !slopVerdict(c))), 6000);
    else POLL_N = 0;
  }).catch(() => {});
}
function repaint() {
  document.querySelectorAll('#main .vc[data-v], #main .pk[data-v]').forEach(badgeFor);
  const hide = location.hash.startsWith('#search') && S.sf && S.sf.slop === 'hide';
  document.querySelectorAll('#main .srw').forEach(el => { const h = hide && el.classList.contains('isslop'); if (el.hidden !== h) el.hidden = h; });
  watchBadge();
}
function watchBadge() {
  if (!PS || !PS.w) return; const box = document.querySelector('.wmain > h1'); if (!box) return;
  const v = PS.w, cid = v.cid || cidOf(v), c = cid && slopVerdict(cid), ai = AIL[v.id] === 'Made with AI';
  let b = document.getElementById('wslop');
  const parts = [ai ? 'YouTube labels this video “Made with AI”' : '', c && c.v === 'rejected' ? `This channel is likely slop: ${c.why}` : ''].filter(Boolean);
  if (!parts.length) { if (b) b.remove(); return; }
  const html = `<span>${esc(parts.join(' · '))}</span>`;
  if (!b) { b = document.createElement('p'); b.id = 'wslop'; b.className = 'wslop'; box.insertAdjacentElement('afterend', b); }
  if (b.innerHTML !== html) b.innerHTML = html;
}
// <body> itself: every route replaces #main (and on a second launch #main was the snapshot's, thrown away at once,
// so Home showed no slop badges and ran no checks)
new MutationObserver(() => scanPage()).observe(document.body, { childList: true, subtree: true });
addEventListener('hashchange', () => { POLL_N = 0; });

// search's own slop test also knows what the automatic check found since
const _slopOf = slopOf;
slopOf = function (x) { return _slopOf(x) || (x && x.cid && slopVerdict(x.cid) && slopVerdict(x.cid).v === 'rejected') || (x && x.id && AIL[x.id] === 'Made with AI'); };   // eslint-disable-line no-global-assign

// ---------- 2. channels like this, and a directory that grows with use ----------
const SIM = {};   // cid -> { state, list }
// kept on this device so the row is there at once on the next visit (asked again after 6 hours)
const SIMKEY = 'gt.sim.v1';
try { Object.entries(JSON.parse(localStorage.getItem(SIMKEY) || '{}')).forEach(([k, o]) => { if (o && o.list && Date.now() - o.at < 7 * 864e5) SIM[k] = { state: 'done', list: o.list, at: o.at, started: Date.now() - o.at < 6 * 36e5 }; }); } catch (e) { /* ignore */ }
function simSave() { try { const o = {}; Object.entries(SIM).forEach(([k, c]) => { if (c.state === 'done' && c.list && c.list.length) o[k] = { list: c.list, at: c.at }; }); localStorage.setItem(SIMKEY, JSON.stringify(o)); } catch (e) { /* full */ } }
function simLoad(cid) {
  const c = SIM[cid] || (SIM[cid] = { state: 'loading' });
  if (!c.started) {
    c.started = true; c.hash = location.hash;
    // asked just after the page is drawn, not in the middle of drawing it (the first one also loads the slop model)
    new Promise(ok => setTimeout(ok, 0)).then(() => fetch(`${API}/api/similar/${cid}?bg=1`)).then(r => r.json()).then(d => { if (d.error) throw new Error(d.error); c.list = d.channels || []; c.state = 'done'; c.at = Date.now(); simSave(); })
      .catch(e => { if (c.list) { c.state = 'done'; return; } c.state = 'error'; c.err = String(e.message || e); })
      .finally(() => { if (location.hash.includes(cid) || location.hash === c.hash || location.hash === '#home' || location.hash === '') rerenderSoon(); if (c.list && c.list.some(x => x.pending)) setTimeout(() => simRefresh(cid), 8000); });
  }
  return c;
}
function simRefresh(cid) {   // pending channels get their verdicts as the background checks finish
  const c = SIM[cid]; if (!c || !c.list) return;
  const ids = c.list.filter(x => x.pending).map(x => x.id); if (!ids.length) return;
  fetch(`${API}/api/autocheck?ids=${ids.join(',')}`).then(r => r.json()).then(d => {
    let left = 0, got = 0;
    c.list.forEach(x => { const v = d[x.id]; if (v && v.verdict) { got++; x.check = v; x.pending = false; CHK[x.id] = { v: v.verdict, why: v.why || '', at: Date.now() }; } else if (v === 'pending') left++; });
    c.list = c.list.filter(x => !(x.check && x.check.verdict === 'rejected'));
    // redraw only when a verdict arrived: an empty poll redrew all of Home every 8 s (and reset the carousel)
    saveChk(); if (got && (location.hash.includes(cid) || location.hash === c.hash)) rerenderSoon();
    if (left && (c.polls = (c.polls || 0) + 1) < 30) setTimeout(() => simRefresh(cid), 8000); else loadDiscovered();
  }).catch(() => {});
}
function simItem(x) {
  if (x.av) META2[x.id] = Object.assign(META2[x.id] || {}, { av: x.av, subs: x.subs, handle: x.handle, verified: x.verified, name: x.name });
  const cat = CREATORS.find(c => c.id === x.id), href = cat ? '#creator/' + slug(cat.name) : '#channel/' + x.id, f = S.creators.has(x.name || (cat && cat.name));
  const st = x.check && x.check.verdict === 'passed' ? `<span class="sb ok">${I('check')}Passed · ${esc(genre(x.check.g).name)}</span>` : x.pending ? '<span class="sb">Checking for slop…</span>' : '';
  return `<li class="simi"><a class="simav" href="${href}">${avHTML(x.name, x.id, 'lg')}</a><div class="simt"><h3><a href="${href}">${esc(x.name || 'Channel')}</a>${x.verified ? VER : ''}</h3>
    <p class="st">${[subsText(x.subs), x.why].filter(Boolean).map(esc).join(' · ')}</p>${st}</div>
    <button class="btn ${f ? 'g' : 'w'} sm" data-fcr="${esc(x.name || '')}" data-fcid="${x.id}" data-rr aria-pressed="${f}">${f ? 'Following' : 'Follow'}</button></li>`;
}
function simBody(cid, name) {
  const c = simLoad(cid);
  if (c.state === 'loading') return `<section class="sec"><div class="sload"><span class="spin2"></span>Finding channels like ${esc(name)}: what it features, and what its viewers watch next…</div></section>`;
  if (c.state === 'error') return `<section class="sec">${emptyBox('Couldn’t find similar channels right now.')}</section>`;
  const L = c.list || [];
  return `<section class="sec">${sh(`Channels like ${esc(name)}`, { sub: `${L.length} found` })}<ul class="siml">${L.map(simItem).join('')}</ul></section>`;
}
function simShelf(cid, name, base) {
  const c = simLoad(cid), L = (c.list || []).slice(0, 6);
  if (!L.length) return '';
  return `<section class="sec">${sh(`Channels like ${esc(name)}`, { href: base + '/similar', sub: 'Featured by it, or watched next to its videos' })}<ul class="siml two">${L.map(simItem).join('')}</ul></section>`;
}

// channels that passed a live check join the directory (and their genre's pages)
let DISC_AT = 0;
function loadDiscovered() {
  if (Date.now() - DISC_AT < 20e3) return; DISC_AT = Date.now();
  fetch(`${API}/api/discovered`).then(r => r.json()).then(list => {
    let added = 0;
    list.forEach(m => {
      if (CREATORS.some(c => c.id === m.id)) return;
      (m.videos || []).forEach(x => { const v = extVideo({ ...x, ch: m.name, cid: m.id, g: m.g, s: x.s || m.s }, { why: 'Found by genretube and passed the slop check', ext: false, disc: true, sig: 1 + (m.score || 0) / 2 }); v.ext = false; });
      CREATORS.push({ name: m.name, g: m.g, n: (m.videos || []).length, note: 'Discovered: passed the slop check', id: m.id, disc: true });
      CREATOR_INFO[m.name] = { g: m.g, n: (m.videos || []).length, note: 'Discovered: passed the slop check' };
      if (typeof CHANNEL_ID !== 'undefined') CHANNEL_ID[m.name] = m.id;
      added++;
    });
    if (added && /^#(genre|sub|genres)/.test(location.hash)) rerenderSoon();
  }).catch(() => {});
}
setTimeout(loadDiscovered, 500);

// home: channels like the ones you follow
SHELVES.likech = ['Channels like the ones you follow', 'Found by what they feature and what their viewers watch'];
if (!S.p.order.includes('likech')) { const at = S.p.order.indexOf('fcr'); S.p.order.splice(at < 0 ? 4 : at + 1, 0, 'likech'); }
function likeChShelf() {
  const followed = [...S.creators].map(n => [n, cidByName(n)]).filter(x => x[1]).slice(-3);
  if (!followed.length) return '';
  const seen = new Set(), out = [];
  followed.reverse().forEach(([n, cid]) => { const c = simLoad(cid); (c.list || []).forEach(x => { if (!seen.has(x.id) && !S.creators.has(x.name) && x.id !== cid && !(CREATORS.find(k => k.id === x.id) && S.creators.has(CREATORS.find(k => k.id === x.id).name))) { seen.add(x.id); out.push({ ...x, why: `like ${n}` }); } }); });
  if (!out.length) return '';
  return `<section class="sec col">${sh('Channels like the ones you follow', { sub: window.GTLang ? GTLang.f('From {}', followed.map(x => x[0]).join(', ')) : `From ${followed.map(x => x[0]).join(', ')}` })}<ul class="siml two">${out.slice(0, 8).map(simItem).join('')}</ul></section>`;
}

// ---------- 3. Up next never runs out ----------
// For you = genretube's own picks, then YouTube's related videos for this video (slop-filtered, long-form only).
// Every list grows by 12 as you scroll; autoplay takes the first one, so it keeps going.
const REL = {};   // video id -> { state, list: [video] }
function relLoad(w) {
  const c = REL[w.id] || (REL[w.id] = { state: 'loading', list: [] });
  if (!c.started) {
    c.started = true;
    fetch(`${API}/api/related/${w.id}`).then(r => r.json()).then(list => {
      if (!Array.isArray(list)) throw new Error('bad');
      c.list = list.filter(r => !(r.check && r.check.verdict !== 'passed') && !r.flag).map(r => {
        const v = extVideo({ ...r, g: r.g || w.g, s: r.g ? r.s : w.s });
        if (r.cid && r.check) CHK[r.cid] = { v: r.check.verdict, why: r.check.why || '', at: Date.now() };
        return v;
      });
      c.state = 'done';
    }).catch(() => { c.state = 'error'; }).finally(() => { if (PS && PS.w.id === w.id) { const l = document.getElementById('unl'); if (l && unCur() === 'all') l.innerHTML = upList(PS.w); } });
  }
  return c;
}
const _upPool5 = upPool;
upPool = function (w, f) {   // eslint-disable-line no-global-assign
  const n = S.unN || 14;
  const okv = v => v && !isSlopVideo(v) && !S.p.disliked.includes(v.id) && v.id !== w.id;
  if ((f || 'all') !== 'all') {
    if (n <= 14) return _upPool5(w, f).filter(okv);
    // longer lists for the other tabs: same ranking, more of it
    const more = relatedTo(w, V.filter(v => v.id !== w.id && ok(v) && okv(v)));
    return [...new Set([..._upPool5(w, f), ...more.filter(v => f === 'creator' ? v.ch === w.ch : f === 'sub' ? v.g === w.g && v.s === w.s : f === 'genre' ? v.g === w.g : true)])].filter(okv).slice(0, n);
  }
  const base = V.filter(v => v.id !== w.id && ok(v) && !v.ext && !S.p.disliked.includes(v.id) && !S.p.queue.includes(v.id));
  const own = diversify(relatedTo(w, base), Math.ceil(n * .7), { perCh: 2, perSub: 5, avoid: w.ch }).filter(okv);
  const yt = relLoad(w).list.filter(v => okv(v) && !own.includes(v) && !seen(v.id) && ok(v));
  // interleave: two of ours, one of YouTube's related
  const out = [], a = [...own], b = [...yt];
  while (out.length < n && (a.length || b.length)) { if (a.length) out.push(a.shift()); if (a.length && out.length < n) out.push(a.shift()); if (b.length && out.length < n) out.push(b.shift()); }
  if (out.length < n) out.push(...diversify(relatedTo(w, base).filter(v => !out.includes(v) && okv(v)), n - out.length, { perCh: 2, perSub: 6 }));
  return out;
};
const _upList5 = upList;
upList = function (w) {   // eslint-disable-line no-global-assign
  return _upList5(w) + `<div class="unmore" id="unmore" aria-hidden="true"><span class="spin2"></span></div>`;
};
let UN_IO = null;
function watchUnMore() {
  const s = document.getElementById('unmore'); if (!s || s.dataset.io) return;
  s.dataset.io = '1';
  UN_IO = UN_IO || new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting || !PS) return;
    S.unN = (S.unN || 14) + 12;
    const l = document.getElementById('unl'); if (l) { const y = scrollY; l.innerHTML = upList(PS.w); scrollTo(0, y); }
  }), { rootMargin: '600px' });
  UN_IO.observe(s);
}
new MutationObserver(watchUnMore).observe(document.getElementById('main') || document.body, { childList: true, subtree: true });
addEventListener('hashchange', () => { S.unN = 14; });

// ---------- 4. faster starts: look up the two most likely clicks on Home before you click ----------
let HOME_PF = 0;
function homePrefetch() {
  clearTimeout(HOME_PF);
  if (location.hash && location.hash !== '#home') return;
  HOME_PF = setTimeout(() => {
    const ids = [];
    const c = CONT.find(([id]) => ok(vid(id))); if (c) ids.push(c[0]);
    const p = document.querySelector('#picks [data-v], #picks a[href^="#watch/"]');
    const pid = p && (p.dataset.v || (p.getAttribute('href') || '').split('/')[1]); if (pid) ids.push(pid);
    ids.slice(0, 2).forEach((id, i) => setTimeout(() => player.prefetch(id), i * 1500));
  }, 2500);
}
addEventListener('hashchange', homePrefetch); setTimeout(homePrefetch, 1500);

// ---------- 5. the reader: Wikipedia beside the video, set like a book ----------
P.book = 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5';
const WK = { open: false, stack: [], cache: {}, q: '', res: null, theme: S.p.wkTheme || 'night', size: S.p.wkSize || 19 };
function wkEl() {
  let el = document.getElementById('wk');
  if (!el) { el = document.createElement('aside'); el.id = 'wk'; el.className = 'rdr'; el.setAttribute('aria-label', 'Reader'); document.body.appendChild(el); }
  return el;
}
const WK_GENERIC = new Set('intro introduction outro conclusion summary recap preview series example examples part chapter section sponsor credits ending final thoughts question questions answer answers overview background update bonus extra review demo setup start begin beginning end result results test tests the and for with from what why how this that your into about more less some most first last next other part'.split(' '));
const wkWords = t => (t || '').toLowerCase().match(/[a-zÀ-ɏ]{4,}/g)?.filter(x => !WK_GENERIC.has(x)) || [];
function wkTopics() {   // what to suggest before you search: the video's own subject and its chapters
  const w = PS && PS.w; if (!w) return [];
  const clean = s => (s || '').replace(/\s*[|–—:(\[].*$/, '').replace(/#\w+/g, '').trim();
  const qs = [clean(w.t)];
  (w.chapters || []).slice(1, 8).forEach(c => { const t = clean(c[1]); if (wkWords(t).length) qs.push(t); });
  return [...new Set(qs)].filter(Boolean);
}
function wkOpen(q) {
  WK.open = true; const el = wkEl(); el.classList.add('on'); document.body.classList.add('wkon');
  if (innerWidth < 1000) {   // phone: a sheet under the video, so the video stays in view
    scrollTo(0, 0);
    const pw = document.querySelector('.pw'), b = pw ? pw.getBoundingClientRect().bottom : 0;
    el.style.top = Math.max(120, Math.min(innerHeight * .5, b)) + 'px'; el.style.height = 'auto';
  } else { el.style.top = ''; el.style.height = ''; }
  if (q) { wkSearch(q); } else if (!WK.stack.length && !WK.res) { const t = wkTopics(); WK.q = ''; wkSuggest(t); } else wkDraw();
}
function wkClose() { WK.open = false; const el = document.getElementById('wk'); if (el) el.classList.remove('on'); document.body.classList.remove('wkon'); }
function wkSuggest(topics) {
  WK.res = { suggest: true, list: null, topics }; wkDraw();
  Promise.all(topics.slice(0, 4).map(t => fetch(`${API}/api/wiki/search?q=${encodeURIComponent(t)}`).then(r => r.json()).catch(() => [])))
    .then(rs => { const seen = new Set(), out = []; rs.forEach((l, i) => { const want = wkWords(topics[i]); (l || []).slice(0, 3).forEach(p => { const hay = (p.title + ' ' + (p.desc || '')).toLowerCase(); if (!seen.has(p.title) && (i === 0 || want.some(x => hay.includes(x.slice(0, -1))))) { seen.add(p.title); out.push(p); } }); }); WK.res = { suggest: true, list: out, topics }; WK.stack = []; wkDraw(); });
}
function wkSearch(q) {
  WK.q = q; WK.res = { q, list: null }; WK.stack = []; wkDraw();
  fetch(`${API}/api/wiki/search?q=${encodeURIComponent(q)}`).then(r => r.json()).then(l => { WK.res = { q, list: Array.isArray(l) ? l : [] }; wkDraw(); })
    .catch(() => { WK.res = { q, list: [], err: true }; wkDraw(); });
}
function wkRead(title, push = true) {
  if (push) WK.stack.push({ title, y: 0 });
  const top = WK.stack[WK.stack.length - 1];
  if (!WK.cache[title]) {
    WK.cache[title] = { state: 'loading' }; wkDraw();
    fetch(`${API}/api/wiki/page?t=${encodeURIComponent(title)}`).then(r => r.json()).then(a => { if (a.error) throw new Error(a.error); WK.cache[title] = { state: 'done', a }; })
      .catch(e => { WK.cache[title] = { state: 'error', err: String(e.message || e) }; }).finally(() => { if (WK.stack.length && WK.stack[WK.stack.length - 1] === top) wkDraw(); });
  } else wkDraw();
}
function wkBar() {
  const back = WK.stack.length ? `<button class="wkb" data-wk="back" aria-label="Back">${I('chevL')}</button>` : '';
  return `<div class="wkbar"><div class="wkprog"><span id="wkp"></span></div>${back}
    <form class="wks" data-wkform><label>${I('search')}<input type="search" name="q" placeholder="Search Wikipedia" value="${esc(WK.q || '')}" aria-label="Search Wikipedia" autocomplete="off"></label></form>
    <div class="wkt"><button class="wkb" data-wk="smaller" aria-label="Smaller text">A−</button><button class="wkb" data-wk="bigger" aria-label="Bigger text">A+</button>
    <button class="wkb" data-wk="theme" aria-label="Change page colour" title="Night · Sepia · Paper"><span class="wksw"></span></button>
    <button class="wkb" data-wk="close" aria-label="Close the reader">${I('x')}</button></div></div>`;
}
function wkResult(p) {
  return `<li><button class="wkr" data-wkread="${esc(p.title)}">${p.thumb ? `<img src="${esc(p.thumb)}" alt="" loading="lazy">` : '<span class="wkni"></span>'}<span><b>${esc(p.title)}</b><span class="d">${esc(p.desc || '')}</span><span class="x">${esc((p.excerpt || '').slice(0, 140))}</span></span></button></li>`;
}
function wkDraw() {
  const el = wkEl(); el.dataset.theme = WK.theme; el.style.setProperty('--wks', WK.size + 'px');
  let body = '';
  const top = WK.stack[WK.stack.length - 1];
  if (top) {
    const c = WK.cache[top.title] || { state: 'loading' };
    if (c.state === 'loading') body = `<div class="wkload"><span class="spin2"></span>Opening “${esc(top.title)}”…</div>`;
    else if (c.state === 'error') body = `<div class="wkload">Couldn’t open this article. <button class="btn g sm" data-wkread="${esc(top.title)}">Try again</button></div>`;
    else {
      const a = c.a;
      const toc = a.toc.filter(t => t[0] === 'h2');
      body = `<article class="wka">${a.image ? `<figure class="wklead"><img src="${esc(a.image)}" alt=""></figure>` : ''}
        <header><p class="wkk">Wikipedia · ${a.minutes} min read</p><h1>${esc(a.title)}</h1>${a.desc ? `<p class="wkd">${esc(a.desc)}</p>` : ''}</header>
        ${a.facts.length ? `<dl class="wkf">${a.facts.slice(0, 8).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
        ${toc.length > 2 ? `<details class="wktoc"><summary>Contents · ${toc.length} sections</summary><ol>${toc.map(t => `<li><a href="#" data-wkjump="w-${esc(t[1])}">${esc(t[2])}</a></li>`).join('')}</ol></details>` : ''}
        <div class="wkbody">${a.html}</div>
        <footer class="wkfoot">${esc(a.license)} · <a href="${esc(a.url)}" target="_blank" rel="noopener">Open on Wikipedia</a></footer></article>`;
    }
  } else if (WK.res) {
    const r = WK.res;
    const head = r.suggest ? `<h2 class="wkh">About this video</h2><p class="wksub">Articles on what this video covers${r.topics && r.topics.length > 1 ? ' and its chapters' : ''}. Or search above.</p>` : `<h2 class="wkh">Results for “${esc(r.q)}”</h2>`;
    body = head + (r.list === null ? `<div class="wkload"><span class="spin2"></span>Searching…</div>` : r.list.length ? `<ul class="wkrl">${r.list.map(wkResult).join('')}</ul>` : `<p class="wksub">${r.err ? 'Couldn’t reach Wikipedia.' : 'No articles found.'}</p>`);
  }
  el.innerHTML = `${wkBar()}<div class="wkscroll" id="wks">${body}</div><div class="wksel" id="wksel" hidden><button data-wk="savesel">Save to notes</button><button data-wk="looksel">Look up</button></div>`;
  const sc = document.getElementById('wks');
  if (top && top.y) sc.scrollTop = top.y;
  sc.addEventListener('scroll', () => { const t2 = WK.stack[WK.stack.length - 1]; if (t2) t2.y = sc.scrollTop; const p = document.getElementById('wkp'); if (p) p.style.width = Math.min(100, 100 * sc.scrollTop / Math.max(1, sc.scrollHeight - sc.clientHeight)) + '%'; }, { passive: true });
}
document.addEventListener('click', e => {
  const r = e.target.closest('[data-wkread]'); if (r) { e.preventDefault(); wkRead(r.dataset.wkread); return; }
  const l = e.target.closest('#wk a[data-wiki]'); if (l) { e.preventDefault(); wkRead(l.dataset.wiki); return; }
  const j = e.target.closest('[data-wkjump]'); if (j) { e.preventDefault(); const t = document.getElementById(j.dataset.wkjump); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  const o = e.target.closest('[data-wkopen]'); if (o) { e.preventDefault(); WK.open ? wkClose() : wkOpen(); return; }
  const b = e.target.closest('#wk [data-wk]'); if (!b) return;
  const k = b.dataset.wk;
  if (k === 'close') wkClose();
  else if (k === 'back') { WK.stack.pop(); wkDraw(); }
  else if (k === 'bigger' || k === 'smaller') { WK.size = Math.max(15, Math.min(26, WK.size + (k === 'bigger' ? 1 : -1))); S.p.wkSize = WK.size; save(); document.getElementById('wk').style.setProperty('--wks', WK.size + 'px'); }
  else if (k === 'theme') { WK.theme = { night: 'sepia', sepia: 'paper', paper: 'night' }[WK.theme]; S.p.wkTheme = WK.theme; save(); document.getElementById('wk').dataset.theme = WK.theme; }
  else if (k === 'savesel' || k === 'looksel') {
    const s = String(getSelection() || '').trim(); if (!s) return;
    if (k === 'looksel') { wkSearch(s.slice(0, 80)); getSelection().removeAllRanges(); return; }
    const top = WK.stack[WK.stack.length - 1];
    addNote(`“${s.slice(0, 600)}”`, { src: top ? top.title : '', kind: 'wiki' });
    getSelection().removeAllRanges(); document.getElementById('wksel').hidden = true; snack('Saved to your notes for this video');
  }
});
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-wkform]'); if (!f) return; e.preventDefault();
  const q = f.q.value.trim(); if (q) wkSearch(q);
});
// select text: in the reader → Save to notes / Look up; elsewhere on a watch page → Look up
document.addEventListener('selectionchange', () => {
  clearTimeout(WK.selT);
  WK.selT = setTimeout(() => {
    const sel = getSelection(), s = String(sel || '').trim();
    const inWk = sel.anchorNode && document.getElementById('wk') && document.getElementById('wk').contains(sel.anchorNode);
    const bar = document.getElementById('wksel');
    if (inWk && bar) {
      if (s.length < 2) { bar.hidden = true; return; }
      const rr = sel.getRangeAt(0).getBoundingClientRect(), box = document.getElementById('wk').getBoundingClientRect();
      bar.hidden = false; bar.style.top = Math.max(56, rr.top - box.top - 44) + 'px'; bar.style.left = Math.max(8, Math.min(box.width - 220, rr.left - box.left)) + 'px';
      return;
    }
    let chip = document.getElementById('lookchip');
    const onWatch = location.hash.startsWith('#watch/') && sel.anchorNode && sel.anchorNode.parentElement && sel.anchorNode.parentElement.closest('.wmain, #ppanel, .pp, .tr, #wchv, #desc, .cmts, aside');
    if (!onWatch || s.length < 2 || s.length > 120) { if (chip) chip.hidden = true; return; }
    if (!chip) { chip = document.createElement('button'); chip.id = 'lookchip'; chip.className = 'lookchip'; chip.innerHTML = `${I('book')}Look up`; document.body.appendChild(chip);
      chip.addEventListener('mousedown', ev => ev.preventDefault());
      chip.addEventListener('click', () => { const t = String(getSelection() || '').trim(); chip.hidden = true; if (t) wkOpen(t); }); }
    const rr = sel.getRangeAt(0).getBoundingClientRect();
    chip.hidden = false; chip.style.top = (rr.top + scrollY - 40) + 'px'; chip.style.left = (rr.left + scrollX) + 'px';
  }, 250);
});
addEventListener('keydown', e => {
  if (e.key === 'Escape' && WK.open) { wkClose(); return; }
  if ((e.key === 'w' || e.key === 'W') && !e.ctrlKey && !e.metaKey && !e.altKey && location.hash.startsWith('#watch/') && !/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || '') && !(document.activeElement || {}).isContentEditable) { e.preventDefault(); WK.open ? wkClose() : wkOpen(); }
});
addEventListener('hashchange', () => { if (!location.hash.startsWith('#watch/')) wkClose(); else { WK.res = null; WK.stack = []; if (WK.open) wkOpen(); } });
// a "Read" button beside Save and Share on every watch page
const _watchPage5 = watchPage;
watchPage = function (...a) {   // eslint-disable-line no-global-assign
  const h = _watchPage5(...a);
  return h.replace(/(<button class="btn g" data-share="[^"]+">)/, `<button class="btn g" data-wkopen aria-label="Read about this on Wikipedia (w)">${I('book')}Read</button>$1`);
};

// notes: one place to add them (the player's own note box, Wikipedia highlights, Learn mode)
function addNote(x, extra = {}) {
  if (!PS || !PS.w) return;
  const E2 = player._E(), t = E2 && E2.w.id === PS.w.id ? E2.t : 0;
  S.p.notes = S.p.notes || {};
  const L = S.p.notes[PS.w.id] = S.p.notes[PS.w.id] || [];
  L.push({ t, x, at: Date.now(), title: PS.w.t, ch: PS.w.ch, g: PS.w.g, s: PS.w.s, ...extra });
  save();
}

// ---------- 6. the notebook: by video or by topic, searchable, editable, exportable ----------
function allNotes() { return Object.entries(S.p.notes || {}).flatMap(([id, l]) => l.map(n => ({ ...n, id }))); }
function noteTopic(n) { const v = vid(n.id); const g = (v && v.g) || n.g, s = (v && v.s) || n.s; return g ? genre(g).name + (s ? ' › ' + subName(g, s) : '') : 'Other'; }
function noteLi(n) {
  const kind = n.kind === 'wiki' ? `<span class="nk">Wikipedia${n.src ? ` · <a href="#" data-wkfrom="${esc(n.src)}">${esc(n.src)}</a>` : ''}</span>` : n.kind === 'recap' ? '<span class="nk">Recap</span>' : '';
  return `<li class="nli${n.kind ? ' ' + n.kind : ''}"><a class="ts" href="#watch/${n.id}" data-at="${Math.floor(n.t || 0)}">${clock(Math.floor(n.t || 0))}</a>
    <div class="nx">${kind}<p class="ntx" contenteditable="plaintext-only" spellcheck="true" data-nedit="${n.id}|${n.at}">${esc(n.x)}</p></div>
    <button class="btn g icon sm" data-ndel2="${n.id}|${n.at}" aria-label="Delete note">${I('x')}</button></li>`;
}
notesPage = function () {   // eslint-disable-line no-global-assign
  const all = allNotes(), q = (S.nq || '').toLowerCase(), by = S.nby || 'video';
  const hit = q ? all.filter(n => (n.x + ' ' + (n.title || '') + ' ' + (n.src || '')).toLowerCase().includes(q)) : all;
  const head = ptitle('Notebook', all.length ? `${all.length} note${all.length === 1 ? '' : 's'} on ${new Set(all.map(n => n.id)).size} video${new Set(all.map(n => n.id)).size === 1 ? '' : 's'} · saved on this device` : 'Press n while a video plays, or select text in the reader and choose Save to notes.');
  if (!all.length) return head + `<div class="col sec"><div class="empty">Nothing in your notebook yet.</div></div>` + foot();
  const bar = `<div class="nbar"><div class="seg" role="group" aria-label="Group notes">${[['video', 'By video'], ['topic', 'By topic'], ['time', 'Newest']].map(([k, l]) => `<button data-nby="${k}" aria-pressed="${by === k}">${l}</button>`).join('')}</div>
    <label class="nsrch">${I('search')}<input type="search" data-nq placeholder="Search your notes" value="${esc(S.nq || '')}"></label>
    <button class="btn g" data-nexport>${I('dl')}Export</button></div>`;
  let body = '';
  if (by === 'time') body = `<ol class="nl">${hit.sort((a, b) => b.at - a.at).map(n => noteLi(n).replace('<div class="nx">', `<div class="nx"><a class="nsrc" href="#watch/${n.id}">${esc((vid(n.id) || {}).t || n.title || '')}</a>`)).join('')}</ol>`;
  else {
    const groups = new Map();
    hit.forEach(n => { const k = by === 'topic' ? noteTopic(n) : n.id; (groups.get(k) || groups.set(k, []).get(k)).push(n); });
    body = [...groups.entries()].sort((a, b) => Math.max(...b[1].map(n => n.at)) - Math.max(...a[1].map(n => n.at))).map(([k, l]) => {
      if (by === 'topic') {
        const vids = [...new Set(l.map(n => n.id))];
        return `<section class="sec nsec"><h2 class="h2">${esc(k)}</h2><p class="cnt">${l.length} notes from ${vids.length} video${vids.length === 1 ? '' : 's'}</p>${vids.map(id => { const v = vid(id) || { t: l.find(n => n.id === id).title || id }; return `<h3 class="nvt"><a href="#watch/${id}">${esc(v.t)}</a></h3><ol class="nl">${l.filter(n => n.id === id).sort((a, b) => a.t - b.t).map(noteLi).join('')}</ol>`; }).join('')}</section>`;
      }
      const v = vid(k) || { t: l[0].title || k, ch: l[0].ch || '' };
      return `<section class="sec nsec"><a class="nvh" href="#watch/${k}"><img src="${img(k)}" alt="" loading="lazy"><span><b>${esc(v.t)}</b><span>${esc(v.ch || '')} · ${l.length} note${l.length === 1 ? '' : 's'}</span></span></a><ol class="nl">${l.sort((a, b) => a.t - b.t).map(noteLi).join('')}</ol></section>`;
    }).join('');
  }
  return head + `<div class="col">${bar}${body || `<div class="sec"><div class="empty">No notes match “${esc(S.nq)}”.</div></div>`}</div>` + foot();
};
ROUTES.notes = [() => notesPage(), 'library', 'you', 'Notebook'];
document.addEventListener('click', e => {
  const b = e.target.closest('[data-nby]'); if (b) { S.nby = b.dataset.nby; rerender(); return; }
  const w = e.target.closest('[data-wkfrom]'); if (w) { e.preventDefault(); const n = w.closest('.nli').querySelector('.ts').getAttribute('href'); location.hash = n.slice(1); setTimeout(() => { wkOpen(); wkRead(w.dataset.wkfrom); }, 900); return; }
  if (e.target.closest('[data-nexport]')) {
    const by = new Map(); allNotes().forEach(n => (by.get(n.id) || by.set(n.id, []).get(n.id)).push(n));
    const md = '# genretube notebook\n\n' + [...by.entries()].map(([id, l]) => { const v = vid(id) || { t: l[0].title || id, ch: l[0].ch || '' };
      return `## ${v.t}\n${v.ch ? `*${v.ch}* · ` : ''}https://youtu.be/${id}\n\n` + l.sort((a, b) => a.t - b.t).map(n => `- [${clock(Math.floor(n.t || 0))}](https://youtu.be/${id}?t=${Math.floor(n.t || 0)}) ${n.kind === 'wiki' ? `(Wikipedia: ${n.src}) ` : n.kind === 'recap' ? '(Recap) ' : ''}${n.x.replace(/\n/g, '\n  ')}`).join('\n'); }).join('\n\n') + '\n';
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' })); a.download = 'genretube-notebook.md'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    snack('Exported genretube-notebook.md');
  }
});
document.addEventListener('input', e => {
  const q = e.target.closest('[data-nq]'); if (q) { S.nq = q.value; clearTimeout(S.nqT); S.nqT = setTimeout(() => { rerender(); const i = document.querySelector('[data-nq]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); }
});
document.addEventListener('focusout', e => {
  const p = e.target.closest('[data-nedit]'); if (!p) return;
  const [id, at] = p.dataset.nedit.split('|'), L = (S.p.notes || {})[id] || [], n = L.find(x => String(x.at) === at);
  const x = p.innerText.trim(); if (n && x && x !== n.x) { n.x = x; save(); snack('Note saved'); }
});

// videos from outside the catalog: fill in the channel once the stream info arrives
setInterval(() => {
  if (!PS || !PS.w || !location.hash.startsWith('#watch/')) return;
  const E2 = player._E(); if (!E2 || E2.w.id !== PS.w.id || !E2.src || !E2.src.channel) return;
  const v = vid(PS.w.id), a0 = document.querySelector('.chrow .nm a');
  if (!a0 || a0.textContent.trim()) return;
  PS.w.ch = E2.src.channel; PS.w.cid = E2.src.channel_id; if (v) { v.ch = v.ch || E2.src.channel; v.cid = v.cid || E2.src.channel_id; }
  // a known creator gives the right genre; otherwise keep the topic line quiet instead of guessing
  const cat = CREATORS.find(c => c.id === E2.src.channel_id || c.name === E2.src.channel);
  if (v && v.ext) { if (cat) { v.g = cat.g; v.s = cat.s || ''; PS.w.g = v.g; PS.w.s = v.s; } else { v.s = ''; } }
  const ml = document.querySelector('#desc .ml');
  if (ml && v && v.ext) {
    const G = cat && GENRES.find(x => x.id === v.g), d = E2.src.upload_date || '';
    const when = d ? new Date(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8)).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '';
    ml.innerHTML = (G ? `<a href="#genre/${G.id}">${gdot(G.id)}${esc(G.name)}${v.s ? ' › ' + esc(subName(G.id, v.s)) : ''}</a>` : '<span>From YouTube, outside the catalog</span>')
      + (E2.src.views ? `<span class="num">${fmtC(E2.src.views)} views</span>` : '') + (when ? `<span>${when}</span>` : '');
  }
  const a = document.querySelector('.chrow .nm a'); if (a) { a.textContent = E2.src.channel; a.setAttribute('href', chHref(E2.src.channel, E2.src.channel_id)); }
  const av = document.querySelector('.chrow .av'); if (av && E2.src.channel_id) { av.dataset.cid = E2.src.channel_id; av.textContent = E2.src.channel[0].toUpperCase(); wantMeta(E2.src.channel_id); }
  const sn = document.querySelector('.chrow .subsn'); if (sn && E2.src.channel_id) sn.dataset.cid = E2.src.channel_id;
  const f = document.querySelector('.chrow [data-fcr]'); if (f) { f.dataset.fcr = E2.src.channel; f.dataset.fcid = E2.src.channel_id; }
}, 1500);

// ---------- 7. series, playlists made for you, and a pick for the moment ----------
// Series: a creator's numbered parts (Part 3, Episode 12, Chapter Two, (2/4)) become one collection that plays in order.
const NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const SER_RX = /\b(?:part|pt\.?|ep(?:isode)?\.?|chapter|vol(?:ume)?\.?|lecture|lesson)\s*(\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b|#(\d{1,3})\b|\((\d{1,2})\s*(?:\/|of)\s*\d{1,2}\)/i;
const SERIES_OF = {};
function buildSeries() {
  const by = new Map();
  V.forEach(v => {
    if (v.ext && !v.disc) return;
    const m = v.t.match(SER_RX); if (!m) return;
    const raw = (m[1] || m[2] || m[3] || '').toLowerCase(), n = NUMW[raw] || +raw; if (!n) return;
    const stem = v.t.replace(SER_RX, ' ').toLowerCase().replace(/[^a-z0-9 ]/g, '').split(/\s+/).filter(Boolean).slice(0, 4).join(' ');
    if (stem.length < 4) return;
    const k = v.ch + '|' + stem; (by.get(k) || by.set(k, []).get(k)).push([n, v]);
  });
  by.forEach((l, k) => {
    const nums = new Set(l.map(x => x[0])); if (nums.size < 3) return;
    l.sort((a, b) => a[0] - b[0] || (a[1].pub || '').localeCompare(b[1].pub || ''));
    const uniq = []; const got = new Set(); l.forEach(([n, v]) => { if (!got.has(n)) { got.add(n); uniq.push(v); } });
    const first = uniq[0], cut = first.t.search(SER_RX);
    const name = (cut > 3 ? first.t.slice(0, cut) : first.t).replace(/[\s\-–—|:,(]+$/, '').trim() || first.t;
    const key = 'ser-' + (k.split('').reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)).toString(36);
    COLLECTIONS[key] = { name, g: first.g, s: first.s, by: first.ch, series: true, desc: `${uniq.length} parts by ${first.ch}, in order`, ids: uniq.map(v => v.id) };
    uniq.forEach(v => { SERIES_OF[v.id] = key; });
  });
}
buildSeries();
// watching a part of a series: the series becomes the list (so it shows beside the video and plays on in order)
const _watchPage7 = watchPage;
watchPage = function (id, listKey, mode) {   // eslint-disable-line no-global-assign
  return _watchPage7(id, listKey || SERIES_OF[id], mode);
};

// Made for you: a few playlists rebuilt every 6 hours from what you watch, kept as collections so they play like any list
const MFY_PART = h => ['night', 'morning', 'afternoon', 'evening'][Math.floor(h / 6)];
function mfySlot() { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() + '/' + Math.floor(d.getHours() / 6); }
function mfyNext() { const d = new Date(); d.setHours(Math.floor(d.getHours() / 6) * 6 + 6, 0, 0, 0); return d; }
// a playlist is for watching: no trailers, specials, announcements, Q&As, livestreams or channel news
const MFY_FILLER = /\b(trailer|teaser|announcement|announcing|q ?& ?a|ama|livestream|live stream|stream vod|channel update|update video|merch|patreon|giveaway|christmas special|merry christmas|holiday special|i wrote a book|my book|book tour|podcast|bloopers|outtakes|behind the scenes|subscriber special|\d+[km]? subscribers|1m on youtube|we're back|hiatus|apology|sponsor|answers your questions|your questions answered|channel updates?|thanks for 20\d\d|year in review|state of the channel)\b/i;
// and no bait: a list genretube recommends should not shout
const MFY_BAIT = /\b(won'?t show|don'?t want you|suck|sucks|debunked|terrifying|insane|shocking|you won'?t believe|exposed|destroyed|gone wrong|must watch|mind[- ]blowing|terrible human( being)?|worst person|is a fraud)\b/i;
const MFY_T = new Map();   // each title is read once
const mfyTitle = t => { let r = MFY_T.get(t); if (r === undefined) { r = !MFY_FILLER.test(t) && !MFY_BAIT.test(t); MFY_T.set(t, r); } return r; };
function mfyBuild() {
  const day = mfySlot();
  index(); const T = taste();
  const topSubs = [...T.sub.entries()].filter(([k]) => S.follow.has(k.split('/')[0]) || T.sub.get(k) > 1).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  // rebuilt each day, and as soon as what you watch most changes (watch three Roman videos: an Ancient world mix appears)
  const top = topSubs.slice(0, 2).join('|') + '|' + [...S.follow].sort().join(',');
  if (S.p.mfy && S.p.mfy.day === day && S.p.mfy.v === 8 && S.p.mfy.top === top && S.p.mfy.nf === S.follow.size) { S.p.mfy.lists.forEach(L => { COLLECTIONS[L.key] = L; }); return S.p.mfy.lists; }
  // close to what you watched: rare words shared with your history (Rome, Caesar, Empire...) lift a video in your mixes
  const HW = new Map();
  S.p.hist.slice(0, 40).forEach(([id]) => { const v = vid(id); if (!v) return; const w = .4 + Math.min(1, S.p.prog[id] || 0); for (const x of (TOK.get(v.id) || tokens(v.t))) HW.set(x, Math.max(HW.get(x) || 0, idf(x) * w)); });
  const near = v => { let n = 0; for (const x of (TOK.get(v.id) || tokens(v.t))) { const w = HW.get(x); if (w) n += w; } return Math.min(8, n); };
  const pool = V.filter(v => ok(v) && !v.ext && !seen(v.id) && !isSlopVideo(v) && !(S.p.prog[v.id] > .05) && secs(v.dur) >= 360 && mfyTitle(v.t));
  // every 6 hours the mixes draw again: a steady random lift per video for this slot, and what the last mixes had sinks
  const prev = new Set(S.p.mfy && S.p.mfy.lists ? S.p.mfy.lists.flatMap(L => L.ids) : []);
  const sj = id => { let h = 2166136261; const k = day + id; for (let i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 16777619) >>> 0; return (h >>> 0) / 4294967296; };
  const fresh = v => 1.4 * sj(v.id) - (prev.has(v.id) ? 2.5 : 0);
  const lists = [];
  const mk = (key, name, desc, vs, g, s) => { if (vs.length >= 4) lists.push({ key, name, desc, g: g || vs[0].g, s: s || vs[0].s, by: 'genretube, for you', mfy: true, ids: vs.map(v => v.id) }); };
  topSubs.slice(0, 2).forEach((k, i) => {
    const [g, s] = k.split('/');
    mk('mfy-mix' + i, `${subName(g, s)} mix`, 'The best of what you keep coming back to, one per creator', diversify(rank(pool.filter(v => v.g === g && v.s === s), v => v.sig + .4 * near(v) + fresh(v)), 8, { perCh: 1, strict: true }), g, s);
  });
  // your mix for this part of the day: the creators you follow and the sub-genres you watch most, together
  const mine = new Set(topSubs.slice(0, 5));
  const part = MFY_PART(new Date().getHours());
  mk('mfy-you', `Your ${part} mix`, 'Creators you follow and the subjects you watch most, mixed', diversify(rank(pool.filter(v => S.creators.has(v.ch) || mine.has(v.g + '/' + v.s)), v => v.sig + .5 * near(v) + (S.creators.has(v.ch) ? 1 : 0) + fresh(v)), 10, { perCh: 1, perSub: 3, strict: true }));
  const fg = [...S.follow];
  if (fg.length) {
    const g = fg[new Date().getDate() % fg.length];
    mk('mfy-deep', `Deep cuts in ${genre(g).name}`, 'Loved by the few who found them', diversify(rank(pool.filter(v => v.g === g && isDeep(v)), v => deepScore(v) + fresh(v)), 8, { perCh: 1, strict: true }), g);
  }
  // one evening: about two hours across your genres
  const eve = []; let tot = 0;
  for (const v of diversify(rank(pool.filter(v => S.follow.has(v.g) && secs(v.dur) >= 900 && secs(v.dur) <= 3000), v => v.sig + fresh(v)), 40, { perCh: 1, perSub: 1, strict: true })) { if (tot + secs(v.dur) > 7800) continue; eve.push(v); tot += secs(v.dur); if (tot > 6600) break; }
  mk('mfy-evening', 'One evening, about two hours', 'Different subjects that sit well together', eve);
  if (!fg.length) {
    // nothing followed yet: nothing is "outside your usual". Two genres to try, drawn again every 6 hours, and a bit of everything
    const gs = GENRES.map(g => g.id).sort((a, b) => sj(a) - sj(b)).slice(0, 2);
    gs.forEach((g, i) => mk('mfy-try' + i, `The best of ${genre(g).name}`, 'A way into a genre, one per creator', diversify(rank(pool.filter(v => v.g === g && v.sig >= 1), v => v.sig + fresh(v)), 8, { perCh: 1, perSub: 2, strict: true }), g));
  }
  mk('mfy-outside', fg.length ? 'Outside your usual' : 'A bit of everything', fg.length ? 'Strong picks from genres you don’t follow' : 'Strong picks from every genre, one per creator', diversify(rank(pool.filter(v => !S.follow.has(v.g) && v.sig >= 1.5), v => v.sig + fresh(v)), 8, { perCh: 1, perSub: 1, strict: true }));
  S.p.mfy = { day, v: 8, top, nf: S.follow.size, lists }; save();
  lists.forEach(L => { COLLECTIONS[L.key] = L; });
  return lists;
}
function mfyTile(L) {
  const ids = L.ids.filter(id => vid(id)), mosaic = ids.slice(0, 4).map(id => `<img src="${img(id)}" alt="" loading="lazy">`).join('');
  return `<article class="plt mfy"><a class="th mos" href="#watch/${ids[0]}/${L.key}" tabindex="-1" aria-hidden="true">${mosaic}<span class="cnt">${I('play', 1)}${ids.length} videos · ${totalLen(ids)}</span></a>
    <h3><a href="#list/${L.key}">${esc(L.name)}</a></h3><p>${esc(L.desc)}</p><p class="pcn">${ids.length} videos · ${totalLen(ids)}</p></article>`;
}
SHELVES.mfy = ['Made for you', 'Playlists genretube puts together from what you watch, new every 6 hours'];
SHELVES.series = ['Series to binge', 'Multi-part videos, kept in order'];
SHELVES.moment = ['A pick for right now', 'Changes with the time of day'];
['moment', 'mfy', 'series'].forEach((k, i) => { if (!S.p.order.includes(k)) { const at = k === 'moment' ? S.p.order.indexOf('cont') + 1 : S.p.order.indexOf('likech') + 1; S.p.order.splice(at > 0 ? at : 3 + i, 0, k); } });
save();
function momentNow() {
  const h = new Date().getHours();
  if (h >= 6 && h < 10) return { name: 'Morning? 15 minutes to wake your brain up', lo: 8, hi: 18, avoid: /mystery/ };
  if (h >= 12 && h < 15) return { name: 'Eating? Learn something in 20 minutes', lo: 10, hi: 25, avoid: /mystery|horror/ };
  if (h >= 19 && h < 21) return { name: 'Dinner time? Something easy, about half an hour', lo: 15, hi: 35, avoid: /lectures|languages|systems|chips|gamedev/ };
  if (h >= 21 || h < 1) return { name: 'Tonight: one long watch worth it', lo: 45, hi: 120, avoid: /lectures/ };
  if (h >= 1 && h < 6) return { name: 'Can’t sleep? Calm and interesting', lo: 15, hi: 45, avoid: /mystery|horror|comedy|military/ };
  return { name: 'Got half an hour?', lo: 15, hi: 35, avoid: /lectures/ };
}
function momentShelf(SEEN) {
  const m = momentNow(); index(); const T = taste();
  const inMfy = new Set(mfyBuild().flatMap(L => L.ids));   // never the same videos as a Made for you playlist
  const sc = v => .9 * Math.max(-3, Math.min(3, T.sub.get(v.g + '/' + v.s) || 0)) + (S.follow.has(v.g) ? 1.5 : 0) + v.sig / 3 + (v.pub && daysAgo(v.pub) < 60 ? .4 : 0);
  const pool = V.filter(v => ok(v) && !v.ext && !seen(v.id) && !(S.p.prog[v.id] > .05) && !isSlopVideo(v) && !(SEEN && SEEN.has(v.id)) && !inMfy.has(v.id) && !m.avoid.test(v.s || '') && secs(v.dur) >= m.lo * 60 && secs(v.dur) <= m.hi * 60);
  const SC = new Map(pool.map(v => [v, sc(v)]));
  const vs = diversify(pool.sort((a, b) => SC.get(b) - SC.get(a)).slice(0, 300), 4, { perCh: 1, perSub: 1, strict: true });
  if (SEEN) vs.forEach(v => SEEN.add(v.id));
  return vs.length ? row(m.name, vs.map(v => card(v, { full: true, why: true, reason: REASON.get(v.id) || v.why })).join(''), { sub: `${m.lo}–${m.hi} min` }) : '';
}
function mfyShelf() {
  const L = mfyBuild(); if (!L.length) return '';
  const nx = mfyNext().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return `<section class="sec col">${sh(S.p.hist.length || S.follow.size ? 'Made for you' : 'Playlists to start with', { sub: `${S.p.hist.length ? 'From what you watch' : S.follow.size ? 'From the genres you follow' : 'From every genre'}. New every 6 hours, next at ${nx}.` })}<div class="plg">${L.map(mfyTile).join('')}</div></section>`;
}
function seriesShelf() {
  const ks = Object.keys(COLLECTIONS).filter(k => COLLECTIONS[k].series && (S.follow.has(COLLECTIONS[k].g) || S.creators.has(COLLECTIONS[k].by)) && !COLLECTIONS[k].ids.every(seen));
  if (!ks.length) return '';
  ks.sort((a, b) => (S.creators.has(COLLECTIONS[b].by) - S.creators.has(COLLECTIONS[a].by)) || COLLECTIONS[b].ids.length - COLLECTIONS[a].ids.length);
  return `<section class="sec col">${sh('Series to binge', { sub: `${ks.length} multi-part series in your genres, kept in order` })}<div class="plg">${ks.slice(0, 8).map(k => plTile(k, { coll: true })).join('')}</div></section>`;
}

// ---------- 8. Listen mode, Learn mode, and search inside transcripts ----------
P.head = 'M3 14v-2a9 9 0 0 1 18 0v2M3 14h3v6H4a1 1 0 0 1-1-1zM21 14h-3v6h2a1 1 0 0 0 1-1z';
P.learn = 'M2 8l10-5 10 5-10 5zM6 10v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5M22 8v6';
const TR = {};   // video id -> { state, cues }
function trLoad(id) {
  const c = TR[id] || (TR[id] = { state: 'loading', cues: [] });
  if (!c.started) {
    c.started = true;
    fetch(`${API}/api/transcript/${id}`).then(r => r.json()).then(d => { c.cues = (d && d.cues) || []; c.key = d && d.key; c.state = c.cues.length ? 'done' : 'none'; })
      .catch(() => { c.state = 'error'; }).finally(() => { if (PS && PS.w.id === id) { lsnDraw(true); learnRefresh(); } });
  }
  return c;
}
// Listen: audio only (less data, plays with the screen off), with the transcript moving along as you listen
const _watchPage8 = watchPage;
watchPage = function (...a) {   // eslint-disable-line no-global-assign
  const h = _watchPage8(...a);
  return h.replace(/(<button class="btn g" data-wkopen)/, `<button class="btn g" data-listen aria-pressed="${!!S.p.audioOnly}" aria-label="Listen: audio only, with the transcript">${I('head')}Listen</button><button class="btn g" data-learn aria-label="Learn: recap and questions">${I('learn')}Learn</button>$1`);
};
function setListen(on) {
  S.p.audioOnly = on; save();
  const E2 = player._E(); if (E2 && E2.setAudioOnly) E2.setAudioOnly(on);
  document.querySelectorAll('[data-listen]').forEach(b => b.setAttribute('aria-pressed', on));
  document.body.classList.toggle('listening', on);
  snack(on ? 'Listening: audio only, with the transcript' : 'Video back on');
  lsnDraw(true);
}
let LSN_I = -2;
function lsnDraw(force) {
  const box = document.getElementById('lsn'), pl = document.querySelector('.pw .player, .pw');
  const on = S.p.audioOnly && PS && location.hash.startsWith('#watch/');
  if (!on) { if (box) box.remove(); document.body.classList.remove('listening'); return; }
  document.body.classList.add('listening');
  let b = box;
  if (!b) { if (!pl) return; b = document.createElement('div'); b.id = 'lsn'; b.className = 'lsn'; pl.appendChild(b); force = true; }
  const E2 = player._E(), t = E2 && E2.w.id === PS.w.id ? E2.t : PS.t || 0, c = trLoad(PS.w.id);
  const L = c.cues, i = L.length ? Math.max(0, L.findIndex(x => x[0] > t) - 1 < 0 ? (t >= (L[L.length - 1] || [0])[0] ? L.length - 1 : 0) : L.findIndex(x => x[0] > t) - 1) : -1;
  if (!force && i === LSN_I) return; LSN_I = i;
  const line = (k, cls) => L[k] ? `<button class="${cls}" data-seek="${Math.floor(L[k][0])}">${esc(L[k][2])}</button>` : `<span class="${cls}"></span>`;
  b.innerHTML = `<div class="lsnbg" style="background-image:url('${img(PS.w.id, true)}')"></div><div class="lsnin">
    <img class="lsnart" src="${img(PS.w.id, true)}" alt=""><div class="lsnt"><p class="lsnk">${I('head')}Listening · audio only</p>
    ${c.state === 'done' ? `<div class="lsnl">${line(i - 1, 'p')}${line(i, 'c')}${line(i + 1, 'n')}</div>` : `<p class="lsnno">${c.state === 'loading' ? 'Loading the transcript…' : 'No transcript for this video.'}</p>`}
    <button class="btn g sm" data-listen>${I('play', 1)}Show the video</button></div></div>`;
}
setInterval(() => { if (S.p.audioOnly && PS && location.hash.startsWith('#watch/')) lsnDraw(false); }, 350);
addEventListener('hashchange', () => setTimeout(() => lsnDraw(true), 400));
document.addEventListener('click', e => {
  if (e.target.closest('[data-listen]')) { e.preventDefault(); setListen(!S.p.audioOnly); }
});

// Learn: a recap picked from the transcript, three fill-the-gap questions, and what to read next
const LSTOP = new Set('about above after again against also although always among another anything around because been before being below between both but came come could does doing done down during each either else even ever every first from further going gonna gotta have having here hers herself himself however into itself just know like look made make many maybe more most much must myself need never next once only other ours ourselves over own really right same said says seen should since some something still such sure take than that thats their theirs them themselves then there these they thing things think this those though through thus together too under until upon very want wanna well were what whatever when where whether which while will with within without would yeah your yours yourself okay actually basically going kind sort lot lots pretty quite little bit back even way also one two three get got let lets see saw say yes'.split(' '));
function learnMake(cues) {
  if (!cues || cues.length < 20) return null;
  // units of ~30 words on cue boundaries (auto captions have no full stops)
  const units = []; let cur = { t: cues[0][0], x: [] };
  cues.forEach(c => { cur.x.push(c[2]); const n = cur.x.join(' ').split(/\s+/).length; if (n >= 28 || /[.!?]["”]?$/.test(c[2]) && n >= 12) { units.push({ t: cur.t, x: cur.x.join(' ').replace(/\s+/g, ' ').trim() }); cur = { t: c[1], x: [] }; } });
  if (cur.x.length) units.push({ t: cur.t, x: cur.x.join(' ').trim() });
  const words = s => (s.toLowerCase().match(/[a-z][a-z'-]{3,}/g) || []).filter(w => !LSTOP.has(w));
  const tf = new Map(); units.forEach(u => words(u.x).forEach(w => tf.set(w, (tf.get(w) || 0) + 1)));
  const top = [...tf.entries()].sort((a, b) => b[1] - a[1]);
  const score = u => { const ws = [...new Set(words(u.x))]; return ws.reduce((a, w) => a + Math.log(1 + (tf.get(w) || 0)), 0) / Math.pow(Math.max(8, u.x.split(' ').length), .55); };
  const end = units[units.length - 1].t || 1, parts = 5, recap = [];
  for (let k = 0; k < parts; k++) {
    const seg = units.filter(u => u.t >= end * k / parts && u.t < end * (k + 1) / parts && u.x.split(' ').length >= 10);
    if (!seg.length) continue;
    const best = seg.reduce((a, b) => (score(b) > score(a) ? b : a));
    recap.push({ t: best.t, x: best.x.charAt(0).toUpperCase() + best.x.slice(1).replace(/[,;:\s]*$/, '') + (/[.!?]$/.test(best.x) ? '' : '.') });
  }
  // questions: hide the most telling word of three recap lines
  const qs = recap.filter((_, i) => i % 2 === 0).slice(0, 3).map(r => {
    const ws = [...new Set(words(r.x))].filter(w => (tf.get(w) || 0) >= 2 && w.length >= 5);
    const num = r.x.match(/\b\d[\d,.]*\b/);
    const ans = num ? num[0] : ws.sort((a, b) => (tf.get(b) || 0) - (tf.get(a) || 0))[0];
    if (!ans) return null;
    const rx = new RegExp(`\\b${ans.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    return { t: r.t, q: r.x.replace(rx, '_____'), a: (r.x.match(rx) || [ans])[0] };
  }).filter(Boolean);
  const terms = top.slice(0, 12).map(x => x[0]).filter(w => w.length >= 5).slice(0, 4);
  return { recap, qs, terms };
}
const LEARN = { open: false };
function learnBox() {
  if (!PS) return '';
  const c = trLoad(PS.w.id), L = c.state === 'done' ? learnMake(c.cues) : null;
  const body = c.state === 'loading' ? `<p class="lrnno"><span class="spin2"></span>Reading the transcript…</p>`
    : !L ? `<p class="lrnno">${c.state === 'none' || c.state === 'done' ? 'This video has no transcript to learn from.' : 'Couldn’t load the transcript.'}</p>`
    : `<h3>Recap</h3><ol class="lrnr">${L.recap.map(r => `<li><button class="ts" data-seek="${Math.floor(r.t)}">${clock(Math.floor(r.t))}</button><span>${esc(r.x)}</span></li>`).join('')}</ol>
      ${L.qs.length ? `<h3>Check yourself</h3><ol class="lrnq">${L.qs.map((q, i) => `<li><p>${esc(q.q).replace('_____', '<span class="gap">_____</span>')}</p><details><summary>Show the answer</summary><p><b>${esc(q.a)}</b> · <button class="lnk" data-seek="${Math.floor(q.t)}">hear it at ${clock(Math.floor(q.t))}</button></p></details></li>`).join('')}</ol>` : ''}
      <h3>Read next</h3><div class="lrnw"><button class="chip" data-wkopen>${I('book')}About this video</button>${L.terms.map(t => `<button class="chip" data-wkq="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      <div class="lrnb"><button class="btn w" data-lsave>${I('plus')}Save the recap to your notebook</button>${LEARN.held ? `<button class="btn g" data-lnext>Next video${I('chevR')}</button>` : ''}</div>`;
  return `<section class="lrn" id="lrn"><div class="lrnh"><h2>${I('learn')}Learn</h2><span class="cnt">Lines picked from the transcript, not written by AI</span><button class="btn g icon sm" data-lclose aria-label="Close">${I('x')}</button></div>${body}</section>`;
}
function learnOpen() {
  LEARN.open = true; const old = document.getElementById('lrn'); if (old) old.remove();
  const at = document.querySelector('.wmain .acts'); if (!at) return;
  (at.closest('.wbar, .chrow, .wmain > div') || at).insertAdjacentHTML('afterend', learnBox());
}
function learnRefresh() { if (LEARN.open && document.getElementById('lrn')) { document.getElementById('lrn').outerHTML = learnBox(); } }
function learnClose() { LEARN.open = false; const b = document.getElementById('lrn'); if (b) b.remove(); if (LEARN.held) { S.p.autoplay = LEARN.held.was; LEARN.held = null; } }
document.addEventListener('click', e => {
  if (e.target.closest('[data-learn]')) { e.preventDefault(); LEARN.open && document.getElementById('lrn') ? learnClose() : (learnOpen(), document.getElementById('lrn') && document.getElementById('lrn').scrollIntoView({ block: 'nearest', behavior: 'smooth' })); return; }
  if (e.target.closest('[data-lclose]')) { learnClose(); return; }
  const q = e.target.closest('[data-wkq]'); if (q) { wkOpen(q.dataset.wkq); return; }
  if (e.target.closest('[data-lnext]')) { const n = (LEARN.held = LEARN.held || {}, nextUp()); learnClose(); if (n) location.hash = '#watch/' + n.id + (n.list ? '/' + n.list : ''); return; }
  if (e.target.closest('[data-lsave]')) {
    const c = TR[PS.w.id], L = c && learnMake(c.cues); if (!L) return;
    L.recap.forEach(r => { S.p.notes = S.p.notes || {}; (S.p.notes[PS.w.id] = S.p.notes[PS.w.id] || []).push({ t: r.t, x: r.x, at: Date.now() + Math.random(), title: PS.w.t, ch: PS.w.ch, g: PS.w.g, s: PS.w.s, kind: 'recap' }); });
    save(); snack('Recap saved to your notebook');
  }
});
// at the end of a video in a learning genre: open Learn and hold autoplay until you choose Next
const LEARN_G = new Set(['science', 'history', 'computing', 'engineering', 'ideas', 'docs']);
setInterval(() => {
  if (!PS || !location.hash.startsWith('#watch/') || S.p.learnAuto === false || !LEARN_G.has(PS.w.g)) return;
  const E2 = player._E(); if (!E2 || E2.w.id !== PS.w.id || !PS.D) return;
  if (E2.t >= PS.D - 8 && !LEARN.autoFor && E2.want) {
    LEARN.autoFor = PS.w.id; LEARN.held = { was: S.p.autoplay }; S.p.autoplay = false; learnOpen();
  }
}, 1000);
addEventListener('hashchange', () => { if (LEARN.held) { S.p.autoplay = LEARN.held.was; LEARN.held = null; } LEARN.open = false; LEARN.autoFor = null; });

// search what was said: transcripts of everything you watched or saved, searched on your own server
function myVideoIds() { return [...new Set([...HISTORY, ...S.saved, ...S.liked, ...Object.keys(S.p.notes || {})])].filter(id => /^[\w-]{11}$/.test(id)); }
setTimeout(() => { const ids = myVideoIds().slice(0, 150); if (ids.length) fetch(`${API}/api/tprefetch?ids=${ids.join(',')}`).catch(() => {}); }, 4000);
const SAID = {};
function saidBox(q) {
  const k = q.toLowerCase(), c = SAID[k];
  if (!c) {
    SAID[k] = { state: 'loading' };
    fetch(`${API}/api/tsearch?q=${encodeURIComponent(q)}&ids=${myVideoIds().slice(0, 500).join(',')}`).then(r => r.json()).then(d => { SAID[k] = { state: 'done', ...d }; }).catch(() => { SAID[k] = { state: 'error' }; })
      .finally(() => { const b = document.getElementById('saidbox'); if (b && location.hash.includes(encodeURIComponent(q).slice(0, 8))) b.innerHTML = saidInner(q); });
  }
  return saidInner(q);
}
function saidInner(q) {
  const c = SAID[q.toLowerCase()] || {};
  if (c.state !== 'done' || !c.hits || !c.hits.length) return '';
  const rx = new RegExp(`(${q.trim().split(/\s+/).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  return `<section class="sec said">${sh('Said in your videos', { sub: `In the transcripts of ${c.have} video${c.have === 1 ? '' : 's'} you watched or saved` })}<ul class="saidl">${c.hits.slice(0, 6).map(h => { const v = vid(h.id) || { t: h.id, ch: '' };
    return `<li><a class="saidv" href="#watch/${h.id}"><img src="${img(h.id)}" alt="" loading="lazy"><span><b>${esc(v.t)}</b><span>${esc(v.ch || '')} · said ${h.n} time${h.n === 1 ? '' : 's'}</span></span></a>
      <ol>${h.at.slice(0, 3).map(a => `<li><a href="#watch/${h.id}" data-at="${Math.floor(a.t)}"><span class="ts">${clock(Math.floor(a.t))}</span>${esc(a.text).replace(rx, '<mark>$1</mark>')}</a></li>`).join('')}</ol></li>`; }).join('')}</ul></section>`;
}
new MutationObserver(() => {
  return;   // "Said in your videos" is off: it rarely found anything useful
  if (!location.hash.startsWith('#search/')) return;
  const q = decodeURIComponent(location.hash.slice(8).split('/')[0] || ''); if (q.length < 3) return;
  if (document.getElementById('saidbox')) return;
  const at = document.querySelector('#main .ysf'); if (!at) return;
  const b = document.createElement('div'); b.id = 'saidbox'; at.insertAdjacentElement('afterend', b); b.innerHTML = saidBox(q);
}).observe(document.getElementById('main') || document.body, { childList: true, subtree: true });

// ---------- drag to reorder your own playlists (the up/down buttons stay for touch and keyboard) ----------
const _playlistPage5 = playlistPage;
playlistPage = function (key) {   // eslint-disable-line no-global-assign
  return _playlistPage5(key).replace(/<li class="ro">([\s\S]*?data-v="([\w-]{11})" data-pl)/g, (m, a, id) => `<li class="ro" draggable="true" data-dv="${id}" data-dpl="${esc(key)}">${a}`);
};
let DRAG = null;
document.addEventListener('dragstart', e => {
  const li = e.target.closest && e.target.closest('li[data-dv]'); if (!li) return;
  DRAG = { id: li.dataset.dv, pl: li.dataset.dpl }; li.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move';
  try { e.dataTransfer.setData('text/plain', DRAG.id); } catch {}
});
document.addEventListener('dragover', e => {
  if (!DRAG) return; const li = e.target.closest && e.target.closest('li[data-dv]'); if (!li || li.dataset.dv === DRAG.id) return;
  e.preventDefault(); const b = li.getBoundingClientRect(), after = e.clientY > b.top + b.height / 2;
  document.querySelectorAll('.dropb, .dropa').forEach(x => x.classList.remove('dropb', 'dropa'));
  li.classList.add(after ? 'dropa' : 'dropb');
});
document.addEventListener('drop', e => {
  if (!DRAG) return; const li = e.target.closest && e.target.closest('li[data-dv]'); if (!li) return; e.preventDefault();
  const L = S.p.lists[DRAG.pl]; if (!L) return;
  const after = li.classList.contains('dropa'), ids = L.ids.filter(x => x !== DRAG.id);
  let at = ids.indexOf(li.dataset.dv); if (at < 0) return; if (after) at++;
  ids.splice(at, 0, DRAG.id); L.ids = ids; save(); DRAG = null; route(); snack('Moved');
});
document.addEventListener('dragend', () => { DRAG = null; document.querySelectorAll('.dragging, .dropb, .dropa').forEach(x => x.classList.remove('dragging', 'dropb', 'dropa')); });
