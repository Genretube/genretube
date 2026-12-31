'use strict';
/* Shorts: works like YouTube's Shorts player. Swipe up for the next one; tap to pause, double tap to like, hold an edge for 2x, hold the middle to see the
   video alone,
   drag the bar to seek; Like, Dislike, Comments, Share and More on the right; the creator with Follow, the title (tap
   for the description) and, from genretube, one long video by the same creator at the bottom.
   Only from channels that passed the slop check (or that you follow), with the daily limit always in sight. At the
   limit: once a day "5 more", otherwise back to Home or change the limit. */
(() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const P = {
    share: '<path d="M14 5l6 6-6 6"/><path d="M20 11H10a6 6 0 0 0-6 6v2"/>',
    no: '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z"/>',
    pause: '<path d="M8 5.5v13M16 5.5v13"/>',
    like: '<path d="M7 10.5V20H4.5V10.5zM7 10.5l4-7.5c1.6 0 2.6 1.1 2.3 2.7L12.7 9.5H19a2 2 0 0 1 2 2.3l-1.2 6.5A2 2 0 0 1 17.8 20H7"/>',
    dis: '<path d="M17 13.5V4h2.5v9.5zM17 13.5l-4 7.5c-1.6 0-2.6-1.1-2.3-2.7l.6-3.8H5a2 2 0 0 1-2-2.3l1.2-6.5A2 2 0 0 1 6.2 4H17"/>',
    cm: '<path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.2A8 8 0 1 1 20 12z"/>',
    more: '<circle cx="12" cy="5.5" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="12" cy="18.5" r="1.3"/>',
    vol: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10"/>',
    mute: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="m16 9.5 5 5m0-5-5 5"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    block: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 9.5-6.5M16 16l5 5m0-5-5 5"/>',
    open: '<path d="M14 4h6v6M20 4l-8 8M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6v.4"/>',
    heart: '<path d="M12 20s-7-4.4-9-9.3C1.7 7.2 4 4 7.3 4c2 0 3.6 1.2 4.7 2.8C13.1 5.2 14.7 4 16.7 4 20 4 22.3 7.2 21 10.7 19 15.6 12 20 12 20z"/>'
  };
  const I = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[k]}</svg>`;
  const fN = n => !n ? '' : n >= 1e9 ? (n / 1e9).toFixed(1).replace('.0', '') + 'B' : n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace('.0', '') + 'M' : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace('.0', '') + 'K' : '' + n;
  const j = (u, ms = 12000) => Promise.race([fetch(u).then(r => r.ok ? r.json() : Promise.reject(r.status)), new Promise((_, no) => setTimeout(() => no('slow'), ms))]);
  const CHI = {}; (PD.ch || []).forEach(c => { CHI[c.id] = c; });
  const rdST = () => { try { return JSON.parse(localStorage.getItem('gt.app.v1')) || {}; } catch (e) { return {}; } };
  let ST = rdST();
  // changes to the shared library are made on a fresh copy, so nothing another page wrote is lost
  const upd = f => { const o = rdST(); if (o.v !== 2) return; f(o); gtStore.set('gt.app.v1', JSON.stringify(o)); ST = o; };
  const NI = new Set(ST.ni || []), MUT = new Set(ST.mut || []), DENY = window.GT_DENY || new Set(), FLAG = window.GT_FLAG || new Map();
  const FOL = () => new Set(ST.fol || []);
  const feed = $('#feed'), cnt = $('#cnt');
  const start = new URLSearchParams(location.search).get('v');

  $('#back').onclick = () => { if (sheetOpen()) return closeSheet(); if (history.length > 1 && document.referrer) history.back(); else location.href = 'feed.html'; };
  window.GT_BACK = () => { $('#back').onclick(); return true; };

  // sound: on by default, and your choice is kept
  const MK = 'gt.shorts.muted';
  GTEngine.P.muted = localStorage.getItem(MK) === '1';
  const muteBtn = $('#mute');
  const drawMute = () => { muteBtn.innerHTML = I(GTEngine.P.muted ? 'mute' : 'vol'); muteBtn.setAttribute('aria-label', GTEngine.P.muted ? 'Sound on' : 'Sound off'); };
  muteBtn.onclick = () => { GTEngine.P.muted = !GTEngine.P.muted; try { localStorage.setItem(MK, GTEngine.P.muted ? '1' : '0'); } catch (e) { /* full */ } if (E) E.applyVol(); drawMute(); };
  drawMute();

  function counter() {
    if (gtShorts.unlimited()) { cnt.hidden = true; return; }
    cnt.hidden = false; cnt.textContent = `${Math.min(gtShorts.used(), gtShorts.limit())} of ${gtShorts.limit()} today`;
  }
  let snT = 0; const snack = m => { const el = $('#snack'); el.textContent = m; el.classList.add('on'); clearTimeout(snT); snT = setTimeout(() => el.classList.remove('on'), 2600); };

  // ---------- the list ----------
  let L = [];
  try { L = JSON.parse(sessionStorage.getItem('gt.shorts.list')) || []; } catch (e) { /* none */ }
  // channels to ask, in order: the ones you follow, then your genres' channels known to post Shorts (the catalog's check
  // counted them), then the rest of your genres' channels by size, then the others who post Shorts. The ones you follow
  // take turns with the rest: many of them post none. Each has a list of only Shorts, 15 in one request (/api/shorts)
  const shN = c => { const r = (c.r || []).find(x => x[0] === 'shorts'), m = r && /(\d+) of its last (\d+)/.exec(r[2]); return m ? +m[1] : -1; };
  const mix = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
  let CAND = null, AT = 0;
  function cands() {
    const g = (PD.ch || []).filter(c => (ST.gfol || []).includes(c.g) && c.v === 'p');
    const known = mix(g.filter(c => shN(c) >= 3)).sort((a, b) => Math.min(shN(b), 8) - Math.min(shN(a), 8));
    const rest = g.filter(c => shN(c) < 3).sort((a, b) => (b.su || 0) - (a.su || 0));
    const more = mix((PD.ch || []).filter(c => c.v === 'p' && !g.includes(c) && shN(c) >= 3 && (c.su || 0) <= 3e6));
    const f = mix(ST.fol || []), o = [...known, ...rest, ...more].map(c => c.id), out = [];
    while (f.length || o.length) out.push(...f.splice(0, 2), ...o.splice(0, 2));
    return [...new Set(out)].filter(c => /^UC[\w-]{22}$/.test(c));
  }
  // newest first, one channel at a time (a channel with 11 Shorts in a row filled the whole page)
  function weave(xs) {
    const by = new Map();
    xs.sort((a, b) => (a.pub < b.pub ? 1 : -1)).forEach(x => { if (!by.has(x.cid)) by.set(x.cid, []); by.get(x.cid).push(x); });
    const qs = [...by.values()], out = [];
    for (let k = 0; qs.some(q => q.length); k++) for (const q of qs) if (q.length) out.push(q.shift());
    return out;
  }
  async function loadMore() {
    if (!CAND) CAND = cands();
    const have = new Set(L.map(x => x.id)), got = [], was = gtShorts.seen ? gtShorts.seen() : new Set(), lv = L.length ? 1 : 0;
    // four creators a round, up to three rounds while they bring fewer than 10 new Shorts. With nothing to show yet you're
    // waiting for them, so they go at once
    for (let round = 0; round < 3 && AT < CAND.length && got.length < 10; round++) {
      const ids = CAND.slice(AT, AT + 4); AT += 4;
      const res = await Promise.all(ids.map(c => j('/api/shorts?lv=' + lv + '&ids=' + c, 12000).catch(() => null)));
      if (!res.some(r => r && (r.have || []).length)) { AT -= ids.length; break; }   // no answer at all: not the next ones too
      for (const x of res.flatMap(r => (r && r.videos) || [])) if (x && x.id && !have.has(x.id) && !was.has(x.id)) { have.add(x.id); got.push(x); }
    }
    return weave(got).map(x => ({ id: x.id, t: x.t, ch: x.ch, cid: x.cid, av: CHI[x.cid] && CHI[x.cid].av, views: x.views, pub: x.pub }));
  }
  const ok = x => x && x.id && !NI.has(x.id) && !MUT.has(x.cid) && !DENY.has(x.cid) && (FOL().has(x.cid) || !FLAG.has(x.cid));
  const AVS = (() => { try { return JSON.parse(localStorage.getItem('gt.avs') || '{}') || {}; } catch (e) { return {}; } })();
  const avOf = x => x.av || (x.cid && (AVS[x.cid] || (CHI[x.cid] || {}).av)) || '';
  const agoOf = p => { if (!p) return ''; const ms = Date.now() - Date.parse(p), d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5); return isNaN(d) ? '' : d < 1 ? (h < 1 ? 'just now' : h + (h === 1 ? ' hour ago' : ' hours ago')) : d < 7 ? d + (d === 1 ? ' day ago' : ' days ago') : d < 30 ? Math.floor(d / 7) + (d < 14 ? ' week ago' : ' weeks ago') : d < 365 ? Math.max(1, Math.floor(d / 30)) + (d < 60 ? ' month ago' : ' months ago') : Math.floor(d / 365) + (d < 730 ? ' year ago' : ' years ago'); };

  // ---------- slides ----------
  function slide(x, i) {
    const a = avOf(x), av = a ? `<img src="${esc(a)}" alt="" referrerpolicy="no-referrer">` : `<span>${esc((x.ch || '?')[0])}</span>`;
    const lk = (ST.likes || {})[x.id] || 0, fol = FOL().has(x.cid);
    return `<section class="s" data-i="${i}" data-id="${x.id}" data-cid="${esc(x.cid || '')}"><img class="po" src="https://i.ytimg.com/vi/${x.id}/oar2.jpg" alt="" onerror="this.src='https://i.ytimg.com/vi/${x.id}/hqdefault.jpg'"><div class="box"></div><i class="wait"></i><div class="shade"></div>
      <div class="pz">${I('play')}</div><div class="x2">2x ${I('play')}</div><div class="hb">${I('heart')}</div>
      <div class="info">
        <div class="chr"><a class="ch" href="${x.cid ? 'index.html#c/' + x.cid : '#'}">${av}<b>${esc(x.ch || '')}</b></a>${x.cid ? `<button class="fol${fol ? ' on' : ''}" data-a="fol">${fol ? 'Following' : 'Follow'}</button>` : ''}</div>
        <button class="t" data-a="desc">${esc(x.t || '')}</button>
        <p class="meta">${[x.views ? fN(x.views) + ' views' : '', agoOf(x.pub)].filter(Boolean).join(' · ')}</p>
        <a class="lc" hidden href="#"></a>
      </div>
      <div class="rail">
        <button data-a="like" aria-pressed="${lk === 1}" aria-label="Like"><span>${I('like')}</span><em class="nl">Like</em></button>
        <button data-a="dis" aria-pressed="${lk === -1}" aria-label="Dislike"><span>${I('dis')}</span><em>Dislike</em></button>
        <button data-a="cm" aria-label="Comments"><span>${I('cm')}</span><em class="nc">Comments</em></button>
        <button data-a="share" aria-label="Share"><span>${I('share')}</span><em>Share</em></button>
        <button data-a="more" aria-label="More"><span>${I('more')}</span></button>
      </div>
      <div class="pb" data-a="seek"><div class="tr"><i></i><b></b></div><span class="tt"></span></div></section>`;
  }
  function capSlide(i) {
    const lim = gtShorts.limit();
    return `<section class="s cap" data-i="${i}" data-cap="1"><div class="ring">${lim}</div><h2>That’s your ${lim} Shorts for today</h2><p>More tomorrow. Long videos are still there whenever you want them.</p>
      ${gtShorts.canStretch() ? '<button class="btn w" data-a="plus">5 more, just today</button>' : ''}
      <a class="btn${gtShorts.canStretch() ? '' : ' w'}" href="home.html">Back to Home</a><a class="btn" href="index.html#settings/home">Change the limit</a><button class="btn ghost" data-a="hideall">Hide Shorts for good</button></section>`;
  }
  function render(from) {
    // from the slide you are on: Shorts while the limit allows, then the limit screen
    const items = L.filter(ok);
    feed.innerHTML = items.map(slide).join('') || `<div class="empty"><b>No Shorts right now</b>${(ST.gfol || []).length || (ST.fol || []).length ? 'Nothing new from the channels in your genres. Try again in a bit.' : 'Follow a few genres or channels and their Shorts show up here.'}</div>`;
    if (from != null) { const el = feed.querySelector(`.s[data-id="${from}"]`); if (el) feed.scrollTop = el.offsetTop; }
    io.disconnect(); feed.querySelectorAll('.s').forEach(s => io.observe(s));
  }

  // ---------- playing ----------
  const SRC = new Map();
  const srcOf = id => { if (!SRC.has(id)) SRC.set(id, j('/api/play/' + id, 12000).catch(() => null)); return SRC.get(id); };
  let cur = null, E = null, countT = 0, raf = 0;
  function stop() {
    clearTimeout(countT); cancelAnimationFrame(raf);
    if (E) { try { E.destroy(); } catch (e) { /* gone */ } E = null; }
    if (cur) cur.classList.remove('on', 'paused', 'fast');
  }
  async function activate(s) {
    if (s === cur) return;
    stop(); cur = s; closeSheet();
    if (s.dataset.cap) return;
    const id = s.dataset.id;
    // at the limit, the next Short is the limit screen (one you already watched today can still replay)
    if (!gtShorts.unlimited() && gtShorts.left() <= 0 && !seenToday(id)) {
      const i = +s.dataset.i;
      counter(); s.outerHTML = capSlide(i);
      [...feed.querySelectorAll('.s')].filter(x => +x.dataset.i > i).forEach(x => x.remove());
      cur = null; return;
    }
    const src = await srcOf(id);
    if (cur !== s) return;
    if (!src || src.error) { const w = s.querySelector('.wait'); if (w) w.remove(); snack('This Short won’t play. Swipe for the next one.'); return; }
    E = new GTEngine.Engine({ id, t: (L.find(x => x.id === id) || {}).t || '' }, src);
    E.on('started', () => { if (cur === s) s.classList.add('on'); });
    E.on('ended', () => { if (cur === s && E) { E.seek(0); E.play(); } });
    E.on('error', () => { if (cur === s) snack('This Short stopped. Swipe for the next one.'); });
    // an upright Short fills the screen, as on YouTube; a sideways one is shown whole
    E.v.addEventListener('loadedmetadata', () => s.classList.toggle('wide', E && E.v.videoWidth > E.v.videoHeight * .8));
    E.mount(s.querySelector('.box')); E.load(0); E.applyVol(); E.play();
    const bar = s.querySelector('.pb i'), knob = s.querySelector('.pb b');
    const tick = () => { if (!E || cur !== s) return; const d = E.D || src.duration || 0, k = d ? Math.min(1, (E.t || 0) / d) : 0; if (!s.classList.contains('scrub')) { bar.style.width = k * 100 + '%'; knob.style.left = k * 100 + '%'; } raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    // a Short counts after a moment of watching, once a day
    countT = setTimeout(() => { if (cur === s) { gtShorts.count(id); counter(); } }, 1500);
    fill(s, src);
    // the next two are ready before you swipe
    let nx = s.nextElementSibling; for (let k = 0; k < 2 && nx; k++, nx = nx.nextElementSibling) if (nx.dataset.id) srcOf(nx.dataset.id);
  }
  // what the player says about the Short: counts, the description, and the long video from the same creator
  function fill(s, src) {
    if (s.dataset.filled) return; s.dataset.filled = 1;
    const x = L.find(y => y.id === s.dataset.id) || {};
    x.desc = src.description || ''; x.comments = src.comments; x.likes = src.likes;
    if (src.likes) s.querySelector('.nl').textContent = fN(src.likes);
    if (src.comments) s.querySelector('.nc').textContent = fN(src.comments);
    if (!x.views && src.views) s.querySelector('.meta').textContent = [fN(src.views) + ' views', agoOf(src.upload_date || x.pub)].filter(Boolean).join(' · ');
    // a Short opened by itself (a link, search) learns its channel only now: put the name, picture and Follow in
    if (!x.cid && src.channel_id) {
      x.cid = src.channel_id; x.ch = x.ch || src.channel; s.dataset.cid = x.cid;
      const a = s.querySelector('.ch'), av = avOf(x); a.href = 'index.html#c/' + x.cid;
      a.innerHTML = (av ? `<img src="${esc(av)}" alt="" referrerpolicy="no-referrer">` : `<span>${esc((x.ch || '?')[0])}</span>`) + `<b>${esc(x.ch || '')}</b>`;
      if (!s.querySelector('.fol')) { const f = FOL().has(x.cid); a.insertAdjacentHTML('afterend', `<button class="fol${f ? ' on' : ''}" data-a="fol">${f ? 'Following' : 'Follow'}</button>`); }
    }
    if (!x.t && src.title) { x.t = src.title; s.querySelector('.t').textContent = x.t; }
    longOne(x, src).then(v => {
      if (!v || !s.isConnected) return;
      const a = s.querySelector('.lc');
      a.href = 'watch.html?v=' + v.id; a.hidden = false;
      a.innerHTML = `<span class="lth" style="background-image:url(https://i.ytimg.com/vi/${v.id}/mqdefault.jpg)">${v.dur ? `<em>${dur(v.dur)}</em>` : ''}</span><span class="ltx"><small>${v.full ? 'Full video' : (window.GTLang ? GTLang.f('From {}', esc(x.ch || 'this creator')) : 'From ' + esc(x.ch || 'this creator')) + ' · long video'}</small><b>${esc(v.t)}</b></span>`;
    });
  }
  const dur = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), z = n => String(n).padStart(2, '0'); return h ? `${h}:${z(m)}:${z(s % 60)}` : `${m}:${z(s % 60)}`; };
  // one long video by the same creator: the one the Short links to when it's theirs ("Full video"), else the one whose
  // title shares the most words with the Short's, else their most popular recent one. Never another channel's video.
  const LONG = new Map();
  const STOPW = new Set('the a an of and or to in on at for by with is are was this that it its my your you i me we he she they his her their what why how who when where not no so but if just from into out up shorts short video videos'.split(' '));
  const wds = t => (String(t || '').toLowerCase().replace(/#\w+/g, ' ').match(/[a-z0-9]{3,}/g) || []).filter(w => !STOPW.has(w));
  function longOne(x, src) {
    if (!x.cid) return Promise.resolve(null);
    if (LONG.has(x.id)) return LONG.get(x.id);
    const p = (async () => {
      const linked = [...new Set((String(src.description || '').match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/live\/)([\w-]{11})/g) || []).map(u => u.slice(-11)))].filter(v => v !== x.id);
      const q = wds(x.t).slice(0, 6).join(' ');
      const [srch, ch] = await Promise.all([q ? j('/api/channel/' + x.cid + '?q=' + encodeURIComponent(q), 10000).catch(() => null) : null, j('/api/channel/' + x.cid, 10000).catch(() => null)]);
      const pool = [...((srch && srch.videos) || []), ...((ch && ch.videos) || [])].filter(v => v.id && v.id !== x.id && (v.dur || 0) >= 180);
      const hit = pool.find(v => linked.includes(v.id));
      if (hit) return Object.assign({ full: true }, hit);
      const mine = new Set(wds(x.t));
      let best = null, bs = 0;
      for (const v of pool) { const sc = wds(v.t).filter(w => mine.has(w)).length; if (sc > bs) { bs = sc; best = v; } }
      if (best) return best;
      const recent = ((ch && ch.videos) || []).filter(v => (v.dur || 0) >= 180).slice(0, 12).sort((a, b) => (b.views || 0) - (a.views || 0));
      return recent[0] || null;
    })().catch(() => null);
    LONG.set(x.id, p); return p;
  }
  const seenToday = id => { try { const o = JSON.parse(localStorage.getItem('gt.shorts.v1')); return !!(o && (o.seen || []).includes(id)); } catch (e) { return false; } };
  const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting && e.intersectionRatio > .7) activate(e.target); }, { root: feed, threshold: [.7] });

  // ---------- like, dislike, follow ----------
  function setLike(s, v) {
    const id = s.dataset.id; let now = 0;
    upd(o => { o.likes = o.likes || {}; o.fav = o.fav || []; now = o.likes[id] === v ? 0 : v; if (now) o.likes[id] = now; else delete o.likes[id];
      const fi = o.fav.indexOf(id); if (now === 1 && fi < 0) o.fav.unshift(id); else if (now !== 1 && fi >= 0) o.fav.splice(fi, 1); });
    s.querySelector('[data-a=like]').setAttribute('aria-pressed', now === 1);
    s.querySelector('[data-a=dis]').setAttribute('aria-pressed', now === -1);
    if (now === 1) snack('Added to Liked videos'); else if (now === -1) snack('Got it. Fewer like this.');
    return now;
  }
  function toggleFollow(s) {
    const cid = s.dataset.cid; if (!cid) return; let on = false;
    upd(o => { o.fol = o.fol || []; const i = o.fol.indexOf(cid); if (i < 0) { o.fol.push(cid); on = true; } else o.fol.splice(i, 1);
      if (on) { const x = L.find(y => y.cid === cid) || {}; o.ych = o.ych || {}; if (!CHI[cid] && !o.ych[cid]) o.ych[cid] = { n: x.ch || '', av: avOf(x) || '' }; } });
    feed.querySelectorAll(`.s[data-cid="${cid}"] .fol`).forEach(b => { b.classList.toggle('on', on); b.textContent = on ? 'Following' : 'Follow'; });
    snack(on ? `Following ${(L.find(y => y.cid === cid) || {}).ch || ''}` : 'Unfollowed');
  }
  function heart(s) { const h = s.querySelector('.hb'); h.classList.remove('go'); void h.offsetWidth; h.classList.add('go'); }

  // ---------- sheets: comments, description, more ----------
  const sh = $('#sheet'), shb = $('#shb');
  const sheetOpen = () => sh.classList.contains('on');
  function openSheet(title, body) { $('#sht').textContent = title; shb.innerHTML = body; sh.classList.add('on'); sh.setAttribute('aria-hidden', 'false'); }
  function closeSheet() { if (!sheetOpen()) return; sh.classList.remove('on'); sh.setAttribute('aria-hidden', 'true'); }
  $('#shx').onclick = closeSheet; $('#shd').onclick = closeSheet;
  const linkify = t => esc(t).replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`).replace(/\n/g, '<br>');
  async function comments(id) {
    openSheet('Comments', '<p class="shl">Loading comments…</p>');
    const d = await j('/api/comments/' + id, 12000).catch(() => null);
    if (!sheetOpen()) return;
    const l = (d && d.list) || [];
    if (d && d.count) $('#sht').textContent = 'Comments · ' + d.count;
    CMS = { id, list: l.slice(), next: (d && d.next) || null, busy: false };
    shb.innerHTML = l.length ? l.map((c, i) => cmtH(c, i)).join('') + cmMoreH()
      : `<p class="shl">${d && d.off ? 'Comments are off for this Short.' : 'No comments yet.'}</p>`;
  }
  // replies open under their comment, and more comments load at the bottom (the sheet showed the first page only)
  let CMS = { id: null, list: [], next: null, busy: false };
  const cmtH = (c, i, rep) => `<div class="cmt${rep ? ' rep' : ''}"><span class="cav">${c.av ? `<img src="${esc(c.av)}" alt="" referrerpolicy="no-referrer">` : esc((c.u || '?').replace('@', '')[0] || '?')}</span><div><small>${esc(c.u)}${c.creator ? ' · Creator' : ''} · ${esc(c.ago)}</small><p>${linkify(c.x)}</p>${c.likes ? `<small class="cl">${I('like')}${fN(c.likes)}</small>` : ''}${!rep && c.replies && c.rtok ? `<button class="crp" data-crp="${i}">${c.replies === 1 ? '1 reply' : fN(c.replies) + ' replies'}</button><div class="crl" id="crl${i}"></div>` : ''}</div></div>`;
  const cmMoreH = () => CMS.next ? `<button class="cmore" data-cmore>More comments</button>` : '';
  async function cmReplies(i, more) {
    const c = CMS.list[i], box = $('#crl' + i); if (!c || !box) return;
    if (!more && c.rOpen) { c.rOpen = false; box.innerHTML = ''; return; }
    if (c.rBusy) return; c.rBusy = true; c.rOpen = true;
    if (!more) { c.rList = []; c.rNext = c.rtok; }
    box.insertAdjacentHTML('beforeend', '<p class="crw">Loading replies…</p>');
    const x = await j('/api/comments/' + CMS.id + '?c=' + encodeURIComponent(c.rNext), 12000).catch(() => null);
    c.rBusy = false; if (!box.isConnected) return;
    const w = box.querySelector('.crw'); if (w) w.remove();
    if (!x) { box.insertAdjacentHTML('beforeend', `<button class="crp" data-crm="${i}">Couldn’t load. Try again</button>`); return; }
    const nb = box.querySelector('[data-crm]'); if (nb) nb.remove();
    box.insertAdjacentHTML('beforeend', (x.list || []).map(r => cmtH(r, -1, true)).join(''));
    c.rNext = x.next || null;
    if (c.rNext) box.insertAdjacentHTML('beforeend', `<button class="crp" data-crm="${i}">More replies</button>`);
  }
  async function cmMore(b) {
    if (CMS.busy || !CMS.next) return; CMS.busy = true; b.textContent = 'Loading…';
    const x = await j('/api/comments/' + CMS.id + '?c=' + encodeURIComponent(CMS.next), 12000).catch(() => null);
    CMS.busy = false; if (!b.isConnected) return;
    if (!x) { b.textContent = 'Couldn’t load. Try again'; return; }
    const at = CMS.list.length; CMS.list = CMS.list.concat(x.list || []); CMS.next = x.next || null;
    b.insertAdjacentHTML('beforebegin', (x.list || []).map((c, k) => cmtH(c, at + k)).join(''));
    if (CMS.next) b.textContent = 'More comments'; else b.remove();
  }
  function describe(s) {
    const x = L.find(y => y.id === s.dataset.id) || {};
    openSheet('Description', `<h3 class="dt">${esc(x.t || '')}</h3><p class="dm">${[x.likes ? fN(x.likes) + ' likes' : '', x.views ? fN(x.views) + ' views' : '', agoOf(x.pub)].filter(Boolean).join(' · ')}</p><p class="dd">${x.desc ? linkify(x.desc) : 'No description.'}</p>`);
  }
  function more(s) {
    const x = L.find(y => y.id === s.dataset.id) || {};
    openSheet('', `<button class="it" data-a="ni">${I('no')}<span>Not interested<small>Fewer Shorts like this</small></span></button>
      ${x.cid ? `<button class="it" data-a="mutech">${I('block')}<span>Don’t show ${esc(x.ch || 'this channel')}<small>Hidden everywhere in genretube</small></span></button>` : ''}
      <button class="it" data-a="desc">${I('info')}<span>Description</span></button>
      <a class="it" href="https://www.youtube.com/shorts/${s.dataset.id}" target="_blank" rel="noopener">${I('open')}<span>Open on YouTube</span></a>`);
  }
  shb.addEventListener('click', e => {
    const rp = e.target.closest('[data-crp]'); if (rp) { cmReplies(+rp.dataset.crp, false); return; }
    const rm = e.target.closest('[data-crm]'); if (rm) { cmReplies(+rm.dataset.crm, true); return; }
    const cm = e.target.closest('[data-cmore]'); if (cm) { cmMore(cm); return; }
    const b = e.target.closest('[data-a]'); if (!b || !cur) return;
    const s = cur, id = s.dataset.id;
    if (b.dataset.a === 'ni') {
      upd(o => { o.ni = [...new Set([...(o.ni || []), id])]; }); NI.add(id); closeSheet(); snack('Got it. Fewer like this.');
      const nx = s.nextElementSibling; if (nx) feed.scrollTo({ top: nx.offsetTop, behavior: 'smooth' });
    } else if (b.dataset.a === 'mutech') {
      const cid = s.dataset.cid; upd(o => { o.mut = [...new Set([...(o.mut || []), cid])]; }); MUT.add(cid); closeSheet();
      snack('You won’t see this channel again');
      const nx = [...feed.querySelectorAll('.s')].find(x => +x.dataset.i > +s.dataset.i && x.dataset.cid !== cid); if (nx) feed.scrollTo({ top: nx.offsetTop, behavior: 'smooth' });
    } else if (b.dataset.a === 'desc') describe(s);
  });

  // ---------- touch: tap pauses, double tap likes, the bar seeks; hold an edge for 2x, hold the middle for the video
  // alone (title, creator, buttons and bar fade away until you let go), #47.11 ----------
  let tapT = 0, lastTap = 0, holdT = 0, held = false, holdKind = '', scrub = null;
  const playPause = s => { if (!E || s !== cur) return; if (E.want) { E.pause(); s.classList.add('paused'); } else { E.play(); s.classList.remove('paused'); } };
  feed.addEventListener('pointerdown', e => {
    const s = e.target.closest('.s'); if (!s || s !== cur || !E) return;
    if (e.target.closest('.pb')) { scrub = { s, id: e.pointerId }; s.classList.add('scrub'); seekTo(s, e.clientX); try { e.target.closest('.pb').setPointerCapture(e.pointerId); } catch (x) { /* old */ } return; }
    if (e.target.closest('button, a, .info, .rail')) return;
    held = false; holdKind = ''; clearTimeout(holdT);
    const r = s.getBoundingClientRect(), fx = (e.clientX - r.left) / (r.width || 1), edge = fx < .28 || fx > .72;
    holdT = setTimeout(() => {
      if (!E || cur !== s) return; held = true; holdKind = edge ? 'fast' : 'clean';
      if (edge) { E.setRate(2); s.classList.add('fast'); } else document.body.classList.add('clean');
    }, 450);
  });
  const endHold = () => {
    clearTimeout(holdT); if (!held) return;
    if (holdKind === 'fast') { if (E) E.setRate(1); if (cur) cur.classList.remove('fast'); }
    else if (holdKind === 'clean') document.body.classList.remove('clean');
  };
  feed.addEventListener('pointermove', e => { if (scrub && e.pointerId === scrub.id) seekTo(scrub.s, e.clientX); else if (holdT && !held && Math.abs(e.movementY) > 2) clearTimeout(holdT); });
  feed.addEventListener('pointerup', e => {
    if (scrub && e.pointerId === scrub.id) { const s = scrub.s, k = scrub.k; scrub = null; s.classList.remove('scrub'); if (E && k != null) E.seek(k * (E.D || 0)); return; }
    endHold();
  });
  feed.addEventListener('pointercancel', () => { endHold(); if (scrub) { scrub.s.classList.remove('scrub'); scrub = null; } });
  function seekTo(s, x) {
    const tr = s.querySelector('.pb .tr').getBoundingClientRect(), k = Math.max(0, Math.min(1, (x - tr.left) / tr.width));
    scrub && (scrub.k = k);
    s.querySelector('.pb i').style.width = k * 100 + '%'; s.querySelector('.pb b').style.left = k * 100 + '%';
    const d = (E && E.D) || 0; s.querySelector('.tt').textContent = d ? `${dur(k * d)} / ${dur(d)}` : '';
  }

  feed.addEventListener('click', async e => {
    const b = e.target.closest('[data-a]');
    if (b) {
      const s = b.closest('.s'), id = s && s.dataset.id, a = b.dataset.a;
      if (a === 'plus') { gtShorts.stretch(); counter(); const at = s.dataset.i; render(L.filter(ok)[+at] ? L.filter(ok)[+at].id : null); snack('5 more Shorts, just for today'); return; }
      if (a === 'seek') return;
      if (a === 'hideall') { upd(o => { o.set = o.set || {}; o.set.shortsCap = 0; }); location.replace('home.html'); return; }
      if (a === 'like') { setLike(s, 1); return; }
      if (a === 'dis') { setLike(s, -1); return; }
      if (a === 'fol') { toggleFollow(s); return; }
      if (a === 'cm') { comments(id); return; }
      if (a === 'desc') { describe(s); return; }
      if (a === 'more') { more(s); return; }
      if (a === 'share') { const u = 'https://youtube.com/shorts/' + id; if (window.GTNative && GTNative.share) GTNative.share(u); else if (navigator.share) navigator.share({ url: u }).catch(() => {}); return; }
    }
    if (e.target.closest('a, .rail, .info')) return;
    if (held) { held = false; return; }
    // one tap pauses and plays; a second tap within a moment is a like (with a heart where you tapped)
    const s = e.target.closest('.s'); if (!s || s !== cur || !E) return;
    const now = Date.now();
    if (now - lastTap < 280) {
      clearTimeout(tapT); lastTap = 0;
      const h = s.querySelector('.hb'); h.style.left = e.clientX + 'px'; h.style.top = (e.clientY - s.getBoundingClientRect().top) + 'px'; heart(s);
      if (((ST.likes || {})[s.dataset.id] || 0) !== 1) setLike(s, 1);
      return;
    }
    lastTap = now; tapT = setTimeout(() => playPause(s), 260);
  });
  // your other device plays now (gt-sync.js)
  addEventListener('gt-hush', e => { if (E && E.want) { e.preventDefault(); E.pause(); if (cur) cur.classList.add('paused'); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden && E) { E.pause(); if (cur) cur.classList.add('paused'); } });
  addEventListener('pagehide', stop);

  // more Shorts when you near the end
  feed.addEventListener('scroll', async () => {
    if (feed.scrollTop + feed.clientHeight * 3 < feed.scrollHeight || loadMore.busy || feed.querySelector('[data-cap]')) return;
    loadMore.busy = true;
    const more2 = (await loadMore()).filter(ok);
    loadMore.busy = false;
    if (!more2.length) return;
    const n = L.filter(ok).length; L = L.concat(more2);
    feed.insertAdjacentHTML('beforeend', more2.map((x, k) => slide(x, n + k)).join(''));
    feed.querySelectorAll('.s:not([data-ob])').forEach(s => { s.dataset.ob = 1; io.observe(s); });
  }, { passive: true });

  (async () => {
    if (gtShorts.off()) { feed.innerHTML = '<div class="empty"><b>Shorts are off</b>Turn them on in Settings › Home, Feed and Shorts.</div>'; return; }
    counter();
    if (!L.length) L = await loadMore();
    if (start && !L.some(x => x.id === start)) L.unshift({ id: start });
    render(start);
  })();
})();
