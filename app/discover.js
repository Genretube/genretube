'use strict';
/* Search across the catalog and all of YouTube, live slop checks of any channel, and adding channels yourself.
   Loaded after pages.js; it replaces searchPage and adds the #check route. */

// ---------- videos from outside the catalog (search results you opened, channels you added) ----------
S.p.ext = S.p.ext || {};
S.p.myCreators = S.p.myCreators || {};
const fmtDur = s => clock(Math.round(s || 0));
function extVideo(r, extra = {}) {
  let v = vid(r.id);
  if (v) return v;
  const g = GENRES.some(x => x.id === r.g) ? r.g : 'ideas';
  const s = genre(g).subs.some(x => x[0] === r.s) ? r.s : genre(g).subs[0][0];
  v = Object.assign({ id: r.id, t: r.t, ch: r.ch, cid: r.cid, dur: typeof r.dur === 'number' ? fmtDur(r.dur) : r.dur, g, s, why: '', sig: 1, kind: '',
    pub: r.pub || null, year: r.pub ? +r.pub.slice(0, 4) : null, views: r.views, likes: r.likes, tags: r.tags || [], ext: true }, extra);
  V.push(v);
  return v;
}
function keepExt(v) {   // so history and lists still know a video you watched from search
  if (!v || !v.ext) return;
  S.p.ext[v.id] = { id: v.id, t: v.t, ch: v.ch, cid: v.cid, dur: v.dur, g: v.g, s: v.s, views: v.views, pub: v.pub, why: v.why };
  const ids = Object.keys(S.p.ext); if (ids.length > 400) delete S.p.ext[ids[0]];
  save();
}
function addMine(name, m) {
  (m.videos || []).forEach(x => extVideo({ ...x, ch: name, cid: m.id, g: m.g, s: x.s || m.s }, { why: m.verdict === 'passed' ? 'From a channel you added' : 'From a channel you added (it failed the slop check)', ext: false, mine: true }));
  if (!CREATORS.some(c => c.name === name)) CREATORS.push({ name, g: m.g, n: (m.videos || []).length, note: 'Added by you', id: m.id });
  CREATOR_INFO[name] = { g: m.g, n: (m.videos || []).length, note: 'Added by you' };
}
Object.values(S.p.ext).forEach(r => extVideo(r));
// videos watched from outside the catalog (a YouTube search, a channel page): the watch page keeps what they are in vx,
// so Continue watching and History on Home know them too
try {
  const st = JSON.parse(localStorage.getItem('gt.app.v1') || 'null'), vx = (st && st.vx) || {};
  let n = 0;
  ((st && st.hist) || []).slice(0, 200).forEach(h => { const x = vx[h.id]; if (x && x.t && !vid(h.id)) { extVideo({ id: x.id || h.id, t: x.t, ch: x.ch, cid: x.cid, dur: x.dur, g: x.g, s: x.s, pub: x.pub, views: x.views, tags: x.tags }); n++; } });
  if (n) syncMine();
} catch (e) { /* storage blocked */ }
Object.entries(S.p.myCreators).forEach(([name, m]) => { if (m.id) addMine(name, m); });

// live-fetch uploads for followed creators + recently watched channels + YouTube related for last 2 watched videos so Home adapts immediately
setTimeout(() => {
  try {
    const st = JSON.parse(localStorage.getItem('gt.app.v1') || 'null');
    if (!st) return;
    const p2 = n => String(n).padStart(2, '0');
    const pubAgo = a => { const m = String(a || '').match(/(\d+)\s*(mo|[smhdwy])/); if (!m) return null; const n = +m[1], k = m[2], d = new Date(); d.setDate(d.getDate() - (k === 'y' ? n * 365 : k === 'mo' ? n * 30 : k === 'w' ? n * 7 : k === 'd' ? n : 0)); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
    const notify = () => {
      if (typeof window.gtResetFeed === 'function') window.gtResetFeed();
      if (typeof rerenderSoon === 'function') rerenderSoon();
    };
    const recentCids = (st.hist || []).slice(0, 6).map(h => st.vx && st.vx[h.id] && st.vx[h.id].cid).filter(Boolean);
    const cids = [...new Set([...(st.fol || []), ...recentCids])].filter(cid => !V.some(v => !v.ext && v.cid === cid)).slice(0, 5);
    cids.forEach(cid => {
      fetch(`${API}/api/channel/${encodeURIComponent(cid)}`).then(r => r.json()).then(ch => {
        if (!ch || ch.error || !Array.isArray(ch.videos) || !ch.videos.length) return;
        if (!(st.fol || []).includes(cid) && ch.check && ch.check.verdict === 'rejected') return;
        const name = ch.name || 'Channel';
        if ((st.fol || []).includes(cid)) S.creators.add(name);
        let added = 0;
        ch.videos.slice(0, 15).forEach(x => {
          if (!x || !x.id || vid(x.id)) return;
          extVideo({ id: x.id, t: x.t, ch: name, cid, dur: x.dur, views: x.views, pub: x.pub || pubAgo(x.ago) }, { why: `From ${name}, who you watch`, ext: false, fromRecent: true, sig: 2.6 });
          added++;
        });
        if (added) notify();
      }).catch(() => {});
    });
    const recentVids = (st.hist || []).slice(0, 2).map(h => h && h.id).filter(Boolean);
    recentVids.forEach(id => {
      fetch(`${API}/api/related/${encodeURIComponent(id)}`).then(r => r.json()).then(list => {
        if (!Array.isArray(list)) return;
        let added = 0;
        list.slice(0, 12).forEach(x => {
          if (!x || !x.id || (x.dur || 0) < 61 || x.flag) return;
          if (x.check && x.check.verdict === 'rejected') return;
          const ex = vid(x.id);
          if (ex) { ex.relatedToId = id; ex.fromRecent = true; return; }
          extVideo({ id: x.id, t: x.t, ch: x.ch || 'Creator', cid: x.cid, dur: x.dur, views: x.views, pub: pubAgo(x.ago) }, { why: 'Related to what you just watched', ext: false, fromRecent: true, relatedToId: id, sig: 2.3 });
          added++;
        });
        if (added) notify();
      }).catch(() => {});
    });
  } catch (e) { /* storage blocked */ }
}, 400);

// refresh channels you added, at most twice a day, in the background
setTimeout(() => {
  Object.entries(S.p.myCreators).filter(([, m]) => m.id && Date.now() - (m.at || 0) > 12 * 3600e3).slice(0, 5).forEach(([name, m]) => {
    fetch(`${API}/api/check?c=${encodeURIComponent(m.id)}`).then(r => r.json()).then(r => {
      if (r.error) return;
      Object.assign(m, { videos: r.videos, verdict: r.verdict, score: r.score, at: Date.now() }); save(); addMine(name, m);
    }).catch(() => {});
  });
}, 4000);

// ---------- watch: videos that aren't in the catalog ----------
const _watchData = watchData;
watchData = function (id) {   // eslint-disable-line no-global-assign
  if (!vid(id)) extVideo({ id, t: 'Loading…', ch: '', dur: 0, g: 'ideas' });
  const w = _watchData(id);
  const v = vid(id);
  if (v && v.ext) keepExt(v);
  if (v && v.t === 'Loading…') {
    fetch(`${API}/api/play/${id}`).then(r => r.json()).then(p => {
      if (p.error) return;
      Object.assign(v, { t: p.title, ch: p.channel || '', cid: p.channel_id, dur: fmtDur(p.duration) });
      if (PS && PS.w.id === id) { Object.assign(PS.w, { t: p.title, ch: p.channel }); const h = document.querySelector('.wmain h1'); if (h) h.textContent = p.title; document.title = p.title + ' · genretube'; }
      keepExt(v);
    }).catch(() => {});
  }
  return w;
};

// ---------- search ----------
const SR = {};   // query -> { state, videos, channels, error }
function localHits(q) {
  const terms = q.toLowerCase().split(/\s+/).filter(t => t.length > 1);
  if (!terms.length) return [];
  const out = [];
  for (const v of V) {
    if (!ok(v) || v.ext) continue;
    const t = v.t.toLowerCase(), c = v.ch.toLowerCase(), gs = (subName(v.g, v.s) + ' ' + genre(v.g).name).toLowerCase();
    let sc = 0, all = true;
    for (const x of terms) { const inT = t.includes(x), inC = c.includes(x), inG = gs.includes(x); if (!inT && !inC && !inG) { all = false; break; } sc += inT ? 6 : 0; sc += inC ? 8 : 0; sc += inG ? 2 : 0; }
    if (all) out.push([v, sc + v.sig / 4]);
  }
  return out.sort((a, b) => b[1] - a[1]).map(x => x[0]);
}
function badge(chk, bait, flag) {
  if (chk && chk.verdict === 'passed') return `<span class="sb ok">${I('check')}Passed the slop check</span>`;
  if (chk && (chk.verdict === 'short' || chk.verdict === 'thin')) return `<span class="sb warn">${esc(chk.why || (chk.verdict === 'short' ? 'Mostly short videos' : 'Too few uploads to judge'))}</span>`;
  if (chk) return `<span class="sb bad">Likely slop · ${esc(chk.why || 'failed the check')}</span>`;
  if (flag) return `<span class="sb bad">Likely slop · ${esc(flag)}</span>`;
  if (bait > .4) return `<span class="sb warn">Unchecked channel · bait-style title</span>`;
  return `<span class="sb">Unchecked channel</span>`;
}
function ytCard(r) {
  const v = extVideo(r);
  return card(v, { full: true, extra: () => '', pre: r.views ? fmtC(r.views) + ' views' : '' }).replace('<p class="gl">', `<p class="sbl">${badge(r.check, r.bait, r.flag)}${!r.check && r.cid ? `<a class="sbk" href="#check/${r.cid}">Check channel</a>` : ''}</p><p class="gl">`);
}
function chRow(c) {
  const known = CREATORS.find(x => x.id === c.id) || (c.check && c.check.verdict === 'passed');
  const mine = Object.values(S.p.myCreators).some(m => m.id === c.id);
  const st = c.check ? (c.check.verdict === 'passed' ? `<span class="sb ok">${I('check')}In genretube · ${genre(c.check.g).name}</span>` : `<span class="sb bad">Likely slop · ${esc(c.check.why)}</span>`) : mine ? '<span class="sb ok">Added by you</span>' : c.flag ? `<span class="sb bad">Likely slop · ${esc(c.flag)}</span>` : '<span class="sb">Not checked yet</span>';
  const btn = known && c.check && c.check.verdict === 'passed' ? `<a class="btn g sm" href="#creator/${slug(c.name)}">Open</a>` : `<a class="btn ${c.check ? 'g' : 'w'} sm" href="#check/${c.id}">${c.check ? 'See why' : 'Check'}</a>`;
  if (c.thumb && !AVATAR.has(c.name)) AVATAR.set(c.name, c.thumb);
  return `<li>${avatar(c.name, c.check ? c.check.g : 'ideas')}<span class="nm"><b>${esc(c.name)}</b><span>${c.subs ? fmtC(c.subs) + ' subscribers' : ''}</span>${st}</span>${btn}</li>`;
}
function looksLikeChannel(q) { return /youtube\.com\/|youtu\.be\/|^@[\w.-]+$|^UC[\w-]{22}$/.test(q.trim()); }
searchPage = function (q) {   // eslint-disable-line no-global-assign
  const box = `<form class="psearch col" role="search" data-search><label>${I('search')}<span class="sr">Search</span><input type="search" name="q" value="${esc(q)}" placeholder="Search videos, creators, or paste a channel link" autocomplete="off"></label></form>`;
  if (!q) {
    return box + ptitle('Search', 'Searches genretube’s catalog and all of YouTube. Anything from YouTube shows whether its channel passed the slop check.')
      + (S.p.recent.length ? `<section class="sec col">${sh('Recent')}<div class="chips">${S.p.recent.map(r => `<a class="chip" href="#search/${encodeURIComponent(r)}">${I('hist')}${esc(r)}</a>`).join('')}</div></section>` : '')
      + `<section class="sec col">${sh('Add a channel yourself')}<form class="chkf" data-checkf><input type="text" placeholder="Paste a channel link, @handle or a video link" aria-label="Channel to check" required><button class="btn w" type="submit">Check it</button></form><p class="cnt">genretube reads its last 30 uploads, likes, dislikes, top comments and titles, and tells you if it's slop.</p></section>`
      + `<section class="sec col">${sh('Browse genres', { href: '#genres' })}<div class="gts">${GENRES.map(g => tile(g, { home: true })).join('')}</div></section>` + foot();
  }
  if (looksLikeChannel(q)) { setTimeout(() => { location.replace('#check/' + encodeURIComponent(q.trim())); }, 0); return box; }
  const sq = S.sq || (S.sq = { type: 'all', len: 'any', slop: 'hide' });
  const L = LENS.find(l => l[0] === sq.len) || LENS[0];
  const inLen = v => secs(v.dur) >= L[2] && secs(v.dur) < L[3];
  const local = localHits(q).filter(inLen);
  const r = SR[q] || (SR[q] = { state: 'loading' });
  if (r.state === 'loading' && !r.started) {
    r.started = true;
    fetch(`${API}/api/search?q=${encodeURIComponent(q)}`).then(x => x.json()).then(d => {
      if (d.error) throw new Error(d.error);
      Object.assign(r, { state: 'done', videos: d.videos, channels: d.channels });
    }).catch(e => Object.assign(r, { state: 'error', error: String(e.message || e) })).finally(() => { if (location.hash === '#search/' + encodeURIComponent(q)) rerender(); });
  }
  const localIds = new Set(local.map(v => v.id));
  const yt = (r.videos || []).filter(x => !localIds.has(x.id) && secs(fmtDur(x.dur)) >= L[2] && secs(fmtDur(x.dur)) < L[3]);
  const isSlop = x => (x.check && x.check.verdict !== 'passed') || (!x.check && x.flag);
  const slop = yt.filter(isSlop);
  const ytShown = sq.slop === 'show' ? yt : yt.filter(x => !isSlop(x));
  const qa = q.toLowerCase();
  const localCh = CREATORS.filter(c => c.name.toLowerCase().includes(qa)).slice(0, 4).map(c => ({ id: c.id, name: c.name, check: { verdict: 'passed', g: c.g } }));
  const chans = [...localCh, ...(r.channels || []).filter(c => !localCh.some(x => x.id === c.id))].slice(0, 8);
  const fchips = (key, opts) => opts.map(([k, l]) => `<button class="chip" data-sq="${key}" data-val="${k}" aria-pressed="${sq[key] === k}">${l}</button>`).join('');
  const filters = `<div class="sfil2"><div class="chips scroll" role="group" aria-label="Show">${fchips('type', [['all', 'All'], ['videos', 'Videos'], ['creators', 'Channels']])}</div>
    <div class="sfr"><div class="chips scroll" role="group" aria-label="Length">${fchips('len', LENS.map(l => [l[0], l[1]]))}</div>
    <div class="sortw"><span>Slop</span><div class="seg" role="group" aria-label="Slop">${[['hide', 'Hide'], ['show', 'Show']].map(([k, l]) => `<button type="button" data-sq="slop" data-val="${k}" aria-pressed="${sq.slop === k}">${l}</button>`).join('')}</div></div></div></div>`;
  const showV = sq.type !== 'creators', showC = sq.type !== 'videos';
  const loading = r.state === 'loading' ? `<div class="sload"><span class="spin2"></span>Searching YouTube…</div>` : r.state === 'error' ? `<div class="empty">YouTube search failed: ${esc(r.error)}</div>` : '';
  const cpart = showC && (chans.length || r.state === 'loading') ? `<section class="sec">${sh('Channels', { sub: 'Check any channel before you add it' })}${chans.length ? `<ul class="crl">${chans.map(chRow).join('')}</ul>` : ''}</section>` : '';
  const lpart = showV && local.length ? `<section class="sec">${sh('In genretube', { sub: `${local.length} video${local.length === 1 ? '' : 's'} from channels that passed` })}<div class="list sres">${local.slice(0, sq.type === 'videos' ? 60 : 12).map(v => card(v, { full: true, why: true, pre: v.pub ? ago(v.pub) : '' })).join('')}</div></section>` : '';
  const ypart = showV ? `<section class="sec">${sh('From YouTube', { sub: r.state === 'done' ? `${ytShown.length} long videos${slop.length && sq.slop === 'hide' ? ` · ${slop.length} slop hidden` : ''} · Shorts are never shown` : '' })}${loading}${ytShown.length ? `<div class="list sres">${ytShown.map(ytCard).join('')}</div>` : r.state === 'done' ? '<div class="empty">Nothing long-form on YouTube for this.</div>' : ''}</section>` : '';
  return box + `<div class="col ptitle"><div class="pt"><h1>Results for “${esc(q)}”</h1></div></div><div class="col">${filters}${cpart}${lpart}${ypart}</div>` + foot();
};

// ---------- check a channel ----------
const CK = {};   // input -> { state, r, error }
function checkPage(raw) {
  const q = decodeURIComponent(raw || '').trim();
  const form = `<form class="chkf" data-checkf><input type="text" value="${esc(q)}" placeholder="Paste a channel link, @handle or a video link" aria-label="Channel to check" required><button class="btn w" type="submit">Check</button></form>`;
  if (!q) return ptitle('Check a channel', 'Paste any YouTube channel. genretube reads its recent uploads and tells you whether it’s likely slop.') + `<div class="col sec">${form}</div>` + foot();
  const c = CK[q] || (CK[q] = { state: 'loading' });
  if (c.state === 'loading' && !c.started) {
    c.started = true;
    fetch(`${API}/api/check?c=${encodeURIComponent(q)}`).then(x => x.json()).then(r => { if (r.error) throw new Error(r.error); Object.assign(c, { state: 'done', r }); })
      .catch(e => Object.assign(c, { state: 'error', error: String(e.message || e) })).finally(() => { if (location.hash.startsWith('#check/')) rerender(); });
  }
  if (c.state === 'loading') return ptitle('Checking…', esc(q)) + `<div class="col sec">${form}<div class="ckload"><span class="spin2"></span><div><b>Reading this channel</b><p>Its last 30 uploads and their lengths, upload rate, likes per view, dislikes (Return YouTube Dislike), top comments, title style and DeArrow rewrites. About 10–20 seconds.</p></div></div></div>` + foot();
  if (c.state === 'error') return ptitle('Couldn’t check that channel', esc(q)) + `<div class="col sec">${form}<div class="empty">${esc(c.error)}</div></div>` + foot();
  const r = c.r, pass = r.verdict === 'passed';
  const mine = S.p.myCreators[r.name];
  const order = { fail: 0, warn: 1, ok: 2, info: 3, na: 4 };
  const NAMES = { length: 'Length', rate: 'Upload rate', likes: 'Likes', dislikes: 'Dislikes', comments: 'Comments', titles: 'Titles', dearrow: 'DeArrow', hn: 'Hacker News', active: 'Activity', shorts: 'Shorts', farm: 'Sleep / content farm', ai: 'AI-made titles', lists: 'List videos', template: 'Templated titles', aivoice: 'AI voice (comments)', aidesc: 'AI disclosure', mystery: 'Mystery bait', marathon: 'Marathon format', listfarm: 'List-channel', trained: 'Trained slop check' };
  const rules = Object.entries(r.rules).sort((a, b) => order[a[1].status] - order[b[1].status])
    .map(([k, x]) => `<li class="${x.status}"><b>${NAMES[k] || k}</b><span>${esc(x.text)}</span></li>`).join('');
  const gsel = `<select id="ckg" aria-label="Genre">${GENRES.map(g => `<option value="${g.id}"${g.id === r.g ? ' selected' : ''}>${esc(g.name)}</option>`).join('')}</select>`;
  const ssel = gid => `<select id="cks" aria-label="Sub-genre">${genre(gid).subs.map(([sid, n]) => `<option value="${sid}"${sid === r.s ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
  const vids = r.videos.slice(0, 12).map(x => extVideo({ ...x, ch: r.name, cid: r.id, g: r.g, s: x.s || r.s }));
  const fails = Object.values(r.rules).filter(x => x.status === 'fail').length, warns = Object.values(r.rules).filter(x => x.status === 'warn').length;
  return `<div class="col ckhead"><div class="ckid">${avatar(r.name, r.g, 'lg')}<div><h1>${esc(r.name)}</h1><p>${esc(r.handle || '')}${r.in_catalog ? ' · already in genretube' : ''}</p></div></div>
      <div class="ckv ${pass ? 'ok' : 'bad'}"><b>${pass ? 'Not slop' : 'Slop'}</b><span>${pass ? `Passed every rule${warns ? ` (${warns} warning${warns > 1 ? 's' : ''})` : ''} · score ${r.score}` : `${fails ? `${fails} rule${fails > 1 ? 's' : ''} failed` : `${warns} warnings`} · score ${r.score}`}</span></div></div>
    <div class="col cklay"><section class="sec"><h2 class="ckh">Why</h2><ul class="ckr">${rules}</ul><p class="cnt">A channel counts as likely slop if one rule fails, three warn, or two content-farm rules warn. Long-form means 8+ minutes.</p></section>
      <section class="sec ckadd"><h2 class="ckh">${mine ? 'In your genretube' : 'Add to genretube'}</h2>
        <div class="ckpl"><label>Genre ${gsel}</label><label>Sub-genre <span id="cksw">${ssel(r.g)}</span></label></div>
        <p class="cnt">Suggested because it was ${esc(r.placed_by.replace(/^placed /, ''))}.</p>
        <div class="ckb">${mine ? `<button class="btn g" data-ckrm="${esc(r.name)}">Remove</button><a class="btn w" href="#creator/${slug(r.name)}">Open channel</a>` : `<button class="btn ${pass ? 'w' : 'g'}" data-ckadd="${esc(q)}">${I('plus')}${pass ? 'Add channel' : 'Add anyway'}</button>`}</div></section></div>
    <section class="sec col">${sh('Recent long uploads', { sub: `${r.videos.length} of 8+ minutes in its last 30` })}${grid(vids, { full: true })}</section>` + foot();
}
ROUTES.check = [a => checkPage(a.join('/')), '', '', 'Check a channel'];

document.addEventListener('change', e => {
  if (e.target.id === 'ckg') { const sw = document.getElementById('cksw'); sw.innerHTML = `<select id="cks" aria-label="Sub-genre">${genre(e.target.value).subs.map(([sid, n]) => `<option value="${sid}">${esc(n)}</option>`).join('')}</select>`; }
});
document.addEventListener('submit', e => {
  const f = e.target;
  if (f.dataset.checkf !== undefined) { e.preventDefault(); const v = f.querySelector('input').value.trim(); if (v) location.hash = '#check/' + encodeURIComponent(v); return; }
  if (f.dataset.crlink !== undefined) {   // the Add creator dialog's paste box: check before adding
    e.preventDefault(); e.stopImmediatePropagation();
    const v = f.querySelector('input').value.trim(); if (!v) return;
    S.checkAt = S.dlg && (S.dlg.s ? S.dlg.g + '/' + S.dlg.s : S.dlg.g);
    closeDlg(); location.hash = '#check/' + encodeURIComponent(v);
  }
}, true);
document.addEventListener('click', e => {
  const t = e.target.closest('[data-ckadd], [data-ckrm]'); if (!t) return;
  if (t.dataset.ckrm) {
    const n = t.dataset.ckrm; delete S.p.myCreators[n]; S.creators.delete(n);
    for (let i = V.length - 1; i >= 0; i--) if (V[i].mine && V[i].ch === n) V.splice(i, 1); VID.clear(); VIDN = 0;
    save(); rerender(); snack(`${esc(n)} removed`); return;
  }
  const c = CK[t.dataset.ckadd]; if (!c || !c.r) return;
  const r = c.r, g = document.getElementById('ckg').value, s = document.getElementById('cks').value;
  const m = { id: r.id, handle: r.handle, added: new Date().toISOString().slice(0, 10), g, s, verdict: r.verdict, score: r.score, at: Date.now(),
    videos: r.videos.map(x => ({ id: x.id, t: x.t, dur: x.dur, views: x.views, likes: x.likes, pub: x.pub, s: x.s })) };
  for (let i = V.length - 1; i >= 0; i--) if (V[i].cid === r.id && V[i].ext) V.splice(i, 1); VID.clear(); VIDN = 0;
  S.p.myCreators[r.name] = m; S.creators.add(r.name); addMine(r.name, m);
  if (S.checkAt) { addPlace(r.name, S.checkAt); S.checkAt = null; }
  save(); snack(`${esc(r.name)} added to ${esc(genre(g).name)} › ${esc(subName(g, s))}. You follow them now.`);
  location.hash = '#creator/' + slug(r.name);
});

// ---------- share and download on the watch page ----------
document.addEventListener('click', e => {
  const sh = e.target.closest('[data-share]');
  if (sh) {
    const t = PS ? Math.floor(PS.t) : 0, url = `https://www.youtube.com/watch?v=${sh.dataset.share}${t > 5 ? '&t=' + t : ''}`;
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => snack(t > 5 ? `Link copied, starting at ${clock(t)}` : 'Link copied'), () => prompt('Copy this link', url));
    return;
  }
  const dl = e.target.closest('[data-dl]');
  if (dl) {
    const h = parseInt(S.p.dlQuality) || 720;
    fetch(`${API}/api/download/${dl.dataset.dl}?h=${h}`).then(r => r.json()).then(st => {
      if (st.error) throw new Error(st.error);
      snack(`Downloading in ${st.h}p to Downloads/genretube…`);
      const poll = setInterval(() => fetch(`${API}/api/downloads`).then(r => r.json()).then(list => {
        const x = list.find(d => d.id === dl.dataset.dl); if (!x) return;
        const b = document.querySelector(`[data-dl="${x.id}"]`); if (b) b.lastChild.textContent = x.state === 'done' ? 'Downloaded' : x.state === 'failed' ? 'Failed' : `${x.pct}%`;
        if (x.state !== 'downloading') { clearInterval(poll); snack(x.state === 'done' ? `Saved: ${x.title}` : `Download failed: ${x.error || ''}`); }
      }), 1500);
    }).catch(err => snack(`Download failed: ${esc(err.message)}`));
  }
});
