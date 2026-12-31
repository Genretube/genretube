'use strict';
/* v4: the YouTube basics, done for real.
   - every card: channel avatar, channel name (verified tick), views and age, like YouTube
   - channel pages from YouTube itself: banner, avatar, subscribers, every upload (Latest / Popular / Oldest), search, About
   - real comments: avatars, pinned, hearted, creator badge, real replies, more comments, Top / Newest
   - search: YouTube's filters (upload date, length, sort), suggestions as you type, search history, channels with
     avatars and subscriber counts (tiny and slop channels pushed down)
   - picks that come from what you watch, like, follow and finish, each with the reason it was picked
   - no shelf shows the same creator twice, and nothing repeats between shelves on a page
   - Continue watching and History items can be removed; the old placeholder buttons now do their job
   Loaded last (after extras.js); it replaces functions by name. */

// ---------- channel facts: avatar, subscribers, handle, banner ----------
const META2 = {};   // channel id -> { av, subs, handle, verified, name } learned at run time (search, comments, channel pages)
S.p.chIds = S.p.chIds || {};   // channel name -> id, for channels you follow that aren't in the catalog
function chMeta(cid) {
  if (!cid) return null;
  const m = (window.CHMETA || {})[cid];
  if (m) return Object.assign({ av: m[0], subs: m[1], handle: m[2], banner: m[3], nv: m[4], verified: !!m[5] }, META2[cid] || {});
  return META2[cid] || (AVS0[cid] ? { av: AVS0[cid] } : null);
}
// every channel picture the app has seen anywhere (gt-native keeps them), so Home shows it without asking again
const AVS0 = (() => { try { return JSON.parse(localStorage.getItem('gt.avs') || '{}') || {}; } catch (e) { return {}; } })();
const cidByName = n => (window.CHANNEL_ID || {})[n] || (CREATORS.find(c => c.name === n) || {}).id || (S.p.myCreators[n] || {}).id || S.p.chIds[n] || null;
const cidOf = v => v.cid || cidByName(v.ch);
const avSize = (u, s = 88) => (u || '').replace(/=s\d+(-|$)/, `=s${s}$1`);
CREATORS.forEach(c => { const m = chMeta(c.id); if (m && m.av) AVATAR.set(c.name, m.av); });
const VER = `<svg class="ver" viewBox="0 0 24 24" aria-label="Verified"><path d="M12 2.5l2.3 1.7 2.8-.2.9 2.7 2.4 1.5-.7 2.8 1 2.6-2 2 .1 2.9-2.8.6-1.6 2.3-2.7-.9-2.7.9-1.6-2.3-2.8-.6.1-2.9-2-2 1-2.6-.7-2.8 2.4-1.5.9-2.7 2.8.2z" fill="currentColor"/><path d="M8.5 12.2l2.4 2.4 4.8-5" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const HEART = `<svg class="hrt" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" fill="#ff4e45"/></svg>`;
const PIN = `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3.5h6l-1 5 3.5 3.5h-11L10 8.5zM12 12v8.5"/></svg>`;
function avHTML(name, cid, cls = '') {
  const m = chMeta(cid), u = (m && m.av) || AVATAR.get(name);
  return `<span class="av ${cls}" aria-hidden="true">${u ? `<img src="${esc(avSize(u))}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}${esc(((name || '?').replace(/^@/, '')[0] || '?').toUpperCase())}</span>`;
}
avatar = function (name, gid, cls = '') {   // eslint-disable-line no-global-assign
  return avHTML(name, cidByName(name), cls).replace('class="av', `style="--g:${(genre(gid) || { hue: '#888' }).hue}" class="av`);
};
function chHref(name, cid) {
  if (name && CREATORS.some(c => c.name === name) || S.p.myCreators[name]) return '#creator/' + slug(name);
  if (cid) return '#channel/' + cid;
  return name ? '#search/' + encodeURIComponent(name) : '#';
}
const subsText = n => n ? `${fmtC(n)} subscriber${n === 1 ? '' : 's'}` : '';
const ageOf = v => v.pub ? ago(v.pub) : (v.ago || '');
const viewsText = n => n ? `${fmtC(n)} view${n === 1 ? '' : 's'}` : '';
// look up channels we know nothing about (a search result you opened, a channel you follow from Takeout)
const MQ = new Set(); let mqT = null;
function wantMeta(cid) {
  if (!cid || chMeta(cid) || MQ.has(cid)) return; MQ.add(cid);
  clearTimeout(mqT); mqT = setTimeout(() => {
    const ids = [...MQ].filter(i => !META2[i]).slice(0, 40); if (!ids.length) return;
    fetch(`${API}/api/chmeta?ids=${ids.join(',')}`).then(r => r.json()).then(d => {
      Object.entries(d).forEach(([i, m]) => { META2[i] = m; });
      document.querySelectorAll('[data-cid]').forEach(el => { const m = META2[el.dataset.cid]; if (!m) return; if (el.classList.contains('av') && m.av && !el.querySelector('img')) el.insertAdjacentHTML('afterbegin', `<img src="${esc(avSize(m.av))}" alt="" referrerpolicy="no-referrer">`); if (el.classList.contains('subsn')) el.textContent = subsText(m.subs); });
    }).catch(() => {});
  }, 120);
}

// ---------- the card: thumbnail, then avatar + title, channel, views · age ----------
card = function (v, o = {}) {   // eslint-disable-line no-global-assign
  const p = o.p !== undefined ? o.p : PROG[v.id];
  const g = genre(v.g) || { hue: '#888', name: '' };
  const cid = cidOf(v), m = chMeta(cid), href = chHref(v.ch, cid);
  if (!m && cid) wantMeta(cid);
  const pre = typeof o.pre === 'function' ? o.pre(v) : o.pre, age = ageOf(v);
  const st = [p >= 1 ? 'Watched' : p ? left(v, p) : '', viewsText(v.views), age, pre && pre !== age && !/views$/.test(pre) ? pre : '', o.len ? words(secs(v.dur)) : ''].filter(Boolean);
  const rm = o.rm || (location.hash.startsWith('#history') ? 'hist' : '');
  const dur = v.dur && v.dur !== '0:00' ? `<span class="du">${v.dur}</span>` : '';
  return `<article class="vc" data-v="${v.id}" style="--g:${g.hue}"><div class="th"><img src="${img(v.id, o.hd)}" alt="" loading="lazy" onerror="this.parentNode.classList.add('err')">${p ? `<i class="pg"><b style="width:${Math.round(Math.min(1, p) * 100)}%"></b></i>` : ''}${dur}${rm === 'cont' && p > 0 && p < 1 ? `<span class="lft">${left(v, p)}</span>` : ''}${rm ? `<button class="rmx" data-rm="${rm}" data-v="${v.id}" aria-label="Remove ${esc(v.t)} from ${rm === 'cont' ? 'Continue watching' : 'history'}">${I('x')}</button>` : ''}</div>`
    + `<div class="vm ya"><a class="cav" href="${href}" tabindex="-1" aria-hidden="true">${avHTML(v.ch, cid).replace('class="av', `data-cid="${cid || ''}" class="av`)}</a><div class="vt">`
    + `<h3><a class="cv" href="#watch/${v.id}${o.list ? '/' + o.list : ''}">${o.rank ? `<span class="rk">${o.rank}</span>` : ''}${esc(v.t)}</a></h3>`
    + (o.why && (o.reason || v.why) ? `<p class="why">${esc(o.reason || v.why)}</p>` : '')
    + `<p class="cnl"><a class="cn" href="${href}">${esc(v.ch || '')}</a>${m && m.verified ? VER : ''}</p>`
    + `<p class="st num">${st.join(' · ')}</p>`
    + (o.full && !o.noGenre && !v.ext ? `<p class="gl">${gdot(v.g)}<span>${g.name} › ${subName(v.g, v.s)}</span></p>` : '')
    + `</div><button class="km" data-menu="${v.id}" aria-haspopup="menu" aria-label="More for ${esc(v.t)}">${I('more')}</button></div></article>`;
};
// creator rows: real avatar and subscriber count
crItem = function (n, o = {}) {   // eslint-disable-line no-global-assign
  const f = S.creators.has(n), info = CREATOR_INFO[n] || {}, gid = chGenre(n), cid = cidByName(n), m = chMeta(cid);
  const bits = [m && m.subs ? subsText(m.subs) : '', o.sub || o.note || info.note || (genre(gid) || {}).name].filter(Boolean);
  return `<li${o.mine ? ' class="mine"' : ''}>${avatar(n, gid)}<span class="nm"><b><a href="${chHref(n, cid)}">${esc(n)}</a>${m && m.verified ? VER : ''}</b><span>${esc(bits.join(' · '))}</span></span><button class="btn g sm" data-fcr="${esc(n)}" aria-pressed="${f}">${f ? 'Following' : 'Follow'}</button>${o.menu ? `<button class="btn g icon sm km2" data-chmenu="${esc(n)}" data-g="${o.g}"${o.s ? ` data-s="${o.s}"` : ''} aria-haspopup="menu" aria-label="More for ${esc(n)}">${I('more')}</button>` : ''}</li>`;
};

// ---------- your taste: picks with a reason ----------
const REASON = new Map();
function progSum() { let s = 0; for (const k in S.p.prog) s += S.p.prog[k]; return Math.round(s * 100); }
const LATE_G = new Set(['art', 'health', 'money', 'learn', 'home', 'cars', 'animals']);
// the words of what you watched lately -> which of those videos have them: a video is then compared with all eight at once
let RWM = { r: null, m: null };
function recentWords(recent) {
  if (RWM.r === recent) return RWM.m;
  const m = new Map();
  recent.forEach((h, i) => { for (const x of TOK.get(h.id) || tokens(h.t, h.tags)) { const l = m.get(x); if (l) l.push(i); else m.set(x, [i]); } });
  RWM = { r: recent, m }; return m;
}
function tasteScore(v, T, recent) {
  const c = Math.max(-3, Math.min(4, T.ch.get(v.ch) || 0)), s = Math.max(-2, Math.min(3, T.sub.get(v.g + '/' + v.s) || 0));
  let rel = 0, from = null;
  if (recent.length) {
    const rw = recentWords(recent); let sums = null;
    for (const x of TOK.get(v.id) || tokens(v.t, v.tags)) { const l = rw.get(x); if (!l) continue; if (!sums) sums = new Array(recent.length).fill(0); const w = idf(x); for (const i of l) sums[i] += w; }
    if (sums) for (let i = 0; i < sums.length; i++) if (sums[i] > rel) { rel = sums[i]; from = recent[i]; }
  }
  rel = Math.min(6, rel);
  const tTopic = typeof tokSim === 'function' ? Math.max(-1.5, Math.min(3.5, tokSim(v, T.tok))) : 0;
  const sTopic = typeof tokSim === 'function' ? Math.max(0, Math.min(2.5, tokSim(v, T.sessTok))) : 0;
  const cw = T.cw ? Math.min(2.5, T.cw.get(v.id) || 0) : 0;
  const qual = typeof qualityScore === 'function' ? qualityScore(v) : 0;
  const fresh = v.pub ? 0.75 * Math.exp(-Math.max(0, daysAgo(v.pub)) / 45) : 0;
  const fatigue = typeof window.gtImpFatigue === 'function' ? window.gtImpFatigue(v) : 0;
  // the genres added later (weaker creators on average) stay close to none unless you follow or clearly watch one
  const late = LATE_G.has(v.g) && !S.follow.has(v.g) && !S.creators.has(v.ch) && c < 1.5 && s < 1.5 ? 6 : 0;
  const sc = 1.2 * c + 0.9 * s + .5 * rel + 1.1 * tTopic + 0.95 * sTopic + cw + qual - late
    + (S.creators.has(v.ch) ? 5.5 : 0) + (v.fromRecent ? 4.5 : 0) + (S.follow.has(v.g) ? 1.2 : -1) + (S.subs.has(v.s) ? 1 : 0)
    + v.sig * mixW(v.g) / 3 + fresh - fatigue - ((S.p.prog[v.id] || 0) > .02 ? 4 : 0);
  let why;
  if (sTopic >= 1.1 && from) why = `Fits what you’re watching tonight`;
  else if (cw >= 1.2) why = `Often watched alongside your recent picks`;
  else if (from && rel >= 2.5) why = `Because you watched “${from.t.length > 48 ? from.t.slice(0, 46) + '…' : from.t}”`;
  else if (S.creators.has(v.ch)) why = v.pub && daysAgo(v.pub) <= 14 ? 'New from a creator you follow' : 'From a creator you follow';   // "new" only when it is
  else if (tTopic >= 1.4) why = `Matches topics you watch in ${subName(v.g, v.s)}`;
  else if (c >= 1.5) why = 'You often watch this creator';
  else if (s >= 1.5) why = `You watch a lot of ${subName(v.g, v.s)}`;
  else if (qual >= 0.75) why = `Highly liked in ${subName(v.g, v.s)}`;
  else if (S.subs.has(v.s)) why = `In ${subName(v.g, v.s)}, which you follow`;
  else why = v.why || `One of the most recommended in ${subName(v.g, v.s)}`;
  return [sc, why];
}
function recentWatched() {
  const out = [], seenCh = new Set();
  for (const [id] of S.p.hist) { const v = vid(id); if (!v || seenCh.has(v.id)) continue; seenCh.add(v.id); if ((S.p.prog[id] || 0) > .25 || S.liked.has(id)) out.push(v); if (out.length >= 8) break; }
  return out;
}
// scores depend on taste, not on the length chip: each video is scored once per taste (PSC), then a chip only filters.
// Discovery keeps adding videos (30k+), so new ones are scored in small slices in the background, never on a tap.
let PP = null, ppKey = '', PSC = new Map(), PSD = new Set(), PSK = '', PST = null, PSI = 0;
const psScore = max => {   // goes on from where it stopped (PSI), so a slice costs only its own videos
  if (!PST) return;
  if (PSD.size === 0) PSI = 0;
  index(); const [T, recent] = PST; let n = 0;
  while (PSI < V.length) {
    if (n >= max) return;
    const v = V[PSI++];
    if (PSD.has(v)) continue;
    n++; PSD.add(v);
    if (!v.ext) { const [sc, why] = tasteScore(v, T, recent); REASON.set(v.id, why); PSC.set(v, sc); }
  }
};
// the background slices run only when the phone is idle and the page is still: a block of scoring in the middle of a
// scroll is a dropped-frame stall (it was 2,500 videos at once, every second)
(function psBg() {
  const go = dl => {
    const busy = typeof _rrTouch !== 'undefined' && (_rrTouch || performance.now() - _rrScroll < 700);
    if (!busy && PST && PSI < V.length) {
      const end = performance.now() + Math.max(2, Math.min(8, dl && dl.timeRemaining ? dl.timeRemaining() - 1 : 6));
      while (PSI < V.length && performance.now() < end) psScore(40);
    }
    setTimeout(psBg, PST && PSI < V.length ? 60 : 1000);
  };
  window.requestIdleCallback ? requestIdleCallback(go, { timeout: 1500 }) : go();
})();
pickPool = function () {   // eslint-disable-line no-global-assign
  const L = LENS.find(l => l[0] === S.len) || LENS[0];
  const key = [S.len, S.p.hist.length, S.liked.size, S.p.disliked.length, S.creators.size, S.follow.size, S.subs.size, S.p.hidden.length, S.p.mutedCh.length, progSum()].join('|');
  if (PP && key === ppKey) return PP;
  const tkey = key.slice(key.indexOf('|') + 1);
  if (tkey !== PSK) { index(); PST = [taste(), recentWatched()]; PSC = new Map(); PSD = new Set(); PSK = tkey; }
  psScore(Infinity);
  const skip = new Set([...PICKS.map(p => p[0]), ...CONT.map(c => c[0])]);
  const cand = V.filter(v => PSC.has(v) && ok(v) && !skip.has(v.id) && !S.p.disliked.includes(v.id) && (S.p.prog[v.id] || 0) < .9 && secs(v.dur) >= L[2] && secs(v.dur) < L[3]);
  const scored = rank(cand, v => PSC.get(v));
  PP = diversify(scored.slice(0, 600), 48, { perCh: 1, perSub: 2 }); ppKey = key;
  return PP;
};
pickCard = function (v) {   // eslint-disable-line no-global-assign
  const cid = cidOf(v), m = chMeta(cid);
  return `<a class="pk" href="#watch/${v.id}"><div class="th"><img src="${img(v.id, true)}" alt="" loading="lazy" onerror="this.parentNode.classList.add('err')"><span class="du">${v.dur}</span></div>
    <div class="vm"><h3>${esc(v.t)}</h3><p class="why">${esc(REASON.get(v.id) || v.why || '')}</p><p class="cnl">${avHTML(v.ch, cid, 'xs')}<span>${esc(v.ch)}</span>${m && m.verified ? VER : ''}</p><p class="st num">${[viewsText(v.views), ageOf(v), words(secs(v.dur))].filter(Boolean).join(' · ')}</p></div></a>`;
};
picks = function () {   // eslint-disable-line no-global-assign
  const L = LENS.find(l => l[0] === S.len) || LENS[0], pool = pickPool();
  if (!pool.length) return `<div class="empty">Nothing ${L[1].toLowerCase()} for you yet.<button class="btn g" data-len="any">Any length</button></div>`;
  const n = S.pickN || S.p.pickCount || 4, shown = pool.slice(0, n);
  return `<div class="picks">${shown.map(pickCard).join('')}</div>
    <p class="cnt pkmore"><span class="num">${shown.length} of ${pool.length}</span>${pool.length > n ? `<button class="btn g sm" data-morepicks>Show ${Math.min(4, pool.length - n)} more</button>` : ''}</p>`;
};
// new in your genres: newest first, one per creator
newItems = function () {   // eslint-disable-line no-global-assign
  const gs = S.ng === 'all' ? (S.follow.size ? GENRES.filter(g => S.follow.has(g.id)).map(g => g.id) : GENRES.map(g => g.id)) : [S.ng];
  const lists = gs.map(gid => ({ w: mixW(gid), l: gV(gid).filter(v => ok(v) && !v.ext && v.pub && !SEEN.has(v.id)).sort((a, b) => b.pub.localeCompare(a.pub)) }));
  const out = [], chs = new Set();
  for (let r = 0; lists.some(x => x.l.length) && out.length < 16; r++) lists.forEach(x => {
    const n = x.w >= 2 ? 2 : x.w < 1 ? r % 2 : 1;
    for (let k = 0; k < n && x.l.length;) { const v = x.l.shift(); if (chs.has(v.ch) || out.includes(v)) continue; chs.add(v.ch); out.push(v); k++; }
  });
  out.forEach(v => SEEN.add(v.id));
  return out;
};

// ---------- home ----------
SHELVES.because = ['Because you watched', 'Videos like the last one you finished'];
SHELVES.fcr = ['From creators you follow', 'Their latest uploads'];
['because', 'fcr'].forEach((k, i) => { if (!S.p.order.includes(k)) { const at = S.p.order.indexOf('picks'); S.p.order.splice(at < 0 ? 2 : at + 1 + i, 0, k); } });
function lastFinished() {
  for (const [id] of S.p.hist) { const v = vid(id); if (v && ((S.p.prog[id] || 0) > .02 || S.liked.has(id))) return v; }
  return null;
}
home = function () {   // eslint-disable-line no-global-assign
  const on = S.p.order.filter(k => !S.p.off.includes(k) && SHELVES[k]);
  SEEN = new Set(on.includes('hero') ? PICKS.map(p => p[0]) : []);
  const cont = CONT.filter(([id]) => ok(vid(id)));   // a started video always shows here; the carousel skips it instead
  if (on.includes('cont')) cont.forEach(([id]) => SEEN.add(id));
  const followed = GENRES.filter(g => S.follow.has(g.id));
  const take = (list, n, perCh = 1) => { const out = diversify(list.filter(v => !SEEN.has(v.id)), n, { perCh, perSub: 3, strict: true }); out.forEach(v => SEEN.add(v.id)); return out; };
  const B = {
    hero: () => hero(),
    likech: () => (typeof likeChShelf === 'function' ? likeChShelf() : ''),
    moment: () => (typeof momentShelf === 'function' ? momentShelf(SEEN) : ''),
    mfy: () => (typeof mfyShelf === 'function' ? mfyShelf() : ''),
    series: () => (typeof seriesShelf === 'function' ? seriesShelf() : ''),
    // videos you're partway through, and (a day after you finish one) its path, newest first
    cont: () => {
      const pc = typeof GT_PATHCARDS === 'function' ? GT_PATHCARDS(S.p.hist, S.p.prog) : [], at = new Map(); S.p.hist.forEach(([id, t]) => { if (!at.has(id)) at.set(id, +t || 0); });
      const items = cont.map(([id, p]) => ({ at: at.get(id) || 0, html: card(vid(id), { p, noGenre: true, rm: 'cont' }) })).concat(pc).sort((a, b) => b.at - a.at).slice(0, 12);
      const sub = [cont.length ? `${cont.length} in progress` : '', pc.length ? `${pc.length} path${pc.length === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ') + ' · × removes one';
      return items.length ? `<section class="sec col">${sh('Continue watching', { href: '#history', sub, end: arrows })}<div class="row five">${items.map(x => x.html).join('')}</div></section>` : '';
    },
    picks: () => { const chips = LENS.map(([k, label]) => `<button class="chip" data-len="${k}" aria-pressed="${S.len === k}">${label}</button>`).join('');
      const html = `<section class="sec col" aria-labelledby="len-h">${sh('How long have you got?', { id: 'len-h', wide: true, end: `<div class="chips scroll" role="group" aria-labelledby="len-h">${chips}</div>` })}<div id="picks">${picks()}</div></section>`;
      pickPool().slice(0, S.pickN || S.p.pickCount || 4).forEach(v => SEEN.add(v.id)); return html; },
    because: () => { const w = lastFinished(); if (!w) return ''; index();
      const liveRel = V.filter(v => v.relatedToId === w.id && v.id !== w.id && ok(v) && (S.p.prog[v.id] || 0) < .9 && !S.p.disliked.includes(v.id));
      const catRel = relatedTo(w, V.filter(v => v.id !== w.id && v.relatedToId !== w.id && ok(v) && !v.ext && (S.p.prog[v.id] || 0) < .9 && !S.p.disliked.includes(v.id)), 200);
      const vs = take([...liveRel, ...catRel], 8);
      return vs.length ? row(`Because you watched ${esc(w.t)}`, vs.map(v => card(v)).join(''), { sub: `Close to it in subject, from ${new Set(vs.map(v => v.ch)).size} different creators` }) : ''; },
    fcr: () => { if (!S.creators.size) return ''; const vs = take(V.filter(v => S.creators.has(v.ch) && ok(v) && v.pub && (S.p.prog[v.id] || 0) < .9).sort((a, b) => b.pub.localeCompare(a.pub)), 10);
      return vs.length ? row('From creators you follow', vs.map(v => card(v)).join(''), { href: '#following', sub: 'The newest from each, one per creator' }) : ''; },
    new: () => {
      // no genres followed: chips for the genres you watch most, then those with the most new videos (only "All" before)
      const chipG = followed.length ? followed : (() => { const w = new Map(); (S.p.hist || []).slice(0, 300).forEach(([id]) => { const x = vid(id); if (x) w.set(x.g, (w.get(x.g) || 0) + 1); });
        const fresh = new Map(); V.forEach(x => { if (x.pub && !x.ext && daysAgo(x.pub) <= 30) fresh.set(x.g, (fresh.get(x.g) || 0) + 1); });
        return GENRES.filter(g => fresh.get(g.id)).sort((a, b2) => ((w.get(b2.id) || 0) * 50 + (fresh.get(b2.id) || 0)) - ((w.get(a.id) || 0) * 50 + (fresh.get(a.id) || 0))).slice(0, 6); })();
      const nchips = `<button class="chip" data-ng="all" aria-pressed="${S.ng === 'all'}">All</button>` + chipG.map(g => `<button class="chip" data-ng="${g.id}" aria-pressed="${S.ng === g.id}">${gdot(g.id)}${g.name}</button>`).join('');
      return `<section class="sec col">${sh(S.follow.size ? 'New in your genres' : 'New uploads', { href: '#following', sub: 'Newest first, one per creator', end: arrows })}<div class="chips scroll nchips" role="group" aria-label="Show new videos from">${nchips}</div><div id="nwrap">${newRowHTML()}</div></section>`; },
    genres: () => followed.length ? `<section class="sec col">${sh('Your genres', { href: '#genres', sub: `${followed.length} followed · open one to see everything in it` })}<div class="gts">${followed.map(g => tile(g, { home: true })).join('')}</div></section>` : '',
    outside: () => { const n = S.p.balance >= 3 ? 8 : S.p.balance <= 1 ? 4 : 6;
      // a fresh draw from the strongest 400 each visit (it showed the same videos after every refresh), newer ones first
      const hj = window.gtHj || (() => Math.random()), osc = v => v.sig / 3 + (v.pub ? 1.2 * Math.exp(-Math.max(0, daysAgo(v.pub)) / 180) : 0) + 4 * hj(v.id) - 2 * (window.gtImpPen ? gtImpPen(v.id) : 0);
      const strong = [...new Set([...OUTSIDE.map(vid).filter(Boolean), ...rank(V.filter(v => !v.ext), v => v.sig, 400)])].filter(v => ok(v) && !S.follow.has(v.g));
      const out = take(rank(strong, osc), n);
      return out.length ? row(S.follow.size ? 'Outside your genres' : 'Something different', out.map(v => card(v, { full: true })).join(''), { sub: S.follow.size ? 'Same bar, different subjects, one per creator' : 'Strong videos from every genre, one per creator' }) : ''; },
    lists: () => { const ks = Object.keys(PLAYLISTS).filter(k => PLAYLISTS[k].ids().length);
      return ks.length ? `<section class="sec col">${sh('Your playlists', { href: '#library', sub: `${ks.length} with videos in them` })}<div class="plg">${ks.slice(0, 4).map(k => plTile(k)).join('')}</div></section>` : ''; },
  };
  const body = on.map(k => B[k]()).join('');
  return `<h1 class="sr">Home</h1>` + (on.includes('hero') ? '' : '<div class="hgap"></div>') + body
    + `<p class="col cnt endl">That's everything for now. <a href="#following">See every new upload</a>, <a href="#genres">follow another genre</a>, or <a href="#edit-home">edit this page</a>.</p>` + foot();
};

// ---------- genre and sub-genre pages: no creator twice in a shelf, nothing twice on a page ----------
genreBody = function (g) {   // eslint-disable-line no-global-assign
  const sub = S.sub !== 'all' ? g.subs.find(s => s[0] === S.sub) : null;
  const vs = (sub ? V.filter(v => inS(v, g.id, sub[0])) : gV(g.id)).filter(v => ok(v) && !v.ext).sort((a, b) => b.sig - a.sig);
  const line = sub
    ? `<div class="subline"><span><b>${sub[1]}</b> · ${fmtN(subN(g, sub))} videos · <a href="#sub/${g.id}/${sub[0]}">Open ${sub[1]}${I('chevR')}</a></span><span class="bt"><button class="btn g" data-fsub="${sub[0]}" aria-pressed="${S.subs.has(sub[0])}">${I(S.subs.has(sub[0]) ? 'check' : 'plus')}${S.subs.has(sub[0]) ? 'Following' : 'Follow'} ${sub[1]}</button></span></div>` : '';
  if (!vs.length) return line + `<div class="sec"><div class="empty">Nothing here yet. Add a creator to it.<button class="btn g" data-dlg="addcr" data-g="${g.id}"${sub ? ` data-s="${sub[0]}"` : ''}>${I('plus')}Add creator</button></div></div>`;
  const used = new Set(), take = (list, n, o = {}) => { const out = diversify(list.filter(v => !used.has(v.id)), n, { perCh: 1, perSub: o.perSub || (sub ? 99 : 2), strict: true }); out.forEach(v => used.add(v.id)); return out; };
  const start = take(vs, 3, { perSub: 1 });
  const fresh = take(vs.filter(v => v.pub).sort((a, b) => b.pub.localeCompare(a.pub)), 12);
  const ess = take(vs, 8, { perSub: sub ? 99 : 2 });
  const longs = take(vs.filter(v => secs(v.dur) >= 2700), 10);
  return line
    + `<section class="sec">${sh('Start here', { sub: 'Three to watch first, from three different creators' })}<div class="grid three ingenre">${start.map((v, i) => card(v, { rank: i + 1, why: true })).join('')}</div></section>`
    + (fresh.length >= 3 ? `<section class="sec">${sh('New', { sub: 'Newest first, one per creator', end: arrows })}<div class="row">${fresh.map(v => card(v, { noGenre: true })).join('')}</div></section>` : '')
    + (ess.length ? `<section class="sec">${sh('Essentials', { sub: 'Recommended again and again, one per creator' })}<div class="grid ingenre">${ess.map(v => card(v)).join('')}</div></section>` : '')
    + (longs.length >= 3 ? `<section class="sec">${sh('Long watches', { sub: 'Over 45 minutes', end: arrows })}<div class="row">${longs.map(v => card(v, { noGenre: true, len: true })).join('')}</div></section>` : '')
    + collRow(g.id, sub ? sub[0] : '')
    + creatorsSec(g.id, sub ? sub[0] : '');
};
const _subPage = subPage;
subPage = function (gid, sid) {   // eslint-disable-line no-global-assign
  // keep the page's header and sub-genre chips, then re-deal its shelves so no creator repeats
  const g = genre(gid), sb = g && g.subs.find(x => x[0] === sid);
  const html = _subPage(gid, sid); if (!sb) return html;
  if (!V.some(v => inS(v, gid, sid) && ok(v) && !v.ext)) return html;
  const cut = html.indexOf('<section class="sec">'); if (cut < 0) return html;
  const keep = S.sub; S.sub = sid;
  const body = genreBody(g).replace(/^<div class="subline">[\s\S]*?<\/span><\/span><\/div>/, '');
  S.sub = keep;
  return html.slice(0, cut) + body + '</div>' + foot();
};

// ---------- watch page: channel avatar, subscribers ----------
const _watchPage = watchPage;
watchPage = function (id, listKey, mode) {   // eslint-disable-line no-global-assign
  let h = _watchPage(id, listKey, mode);
  const v = vid(id) || {}, cid = cidOf(v), m = chMeta(cid);
  if (!m && cid) wantMeta(cid);
  h = h.replace(/<div class="nm"><b><a href="#creator\/[^"]*">[\s\S]*?<\/a><\/b><span>[^<]*<\/span><\/div>/,
    `<div class="nm"><b><a href="${chHref(v.ch, cid)}">${esc(v.ch || '')}</a>${m && m.verified ? VER : ''}</b><span class="subsn" data-cid="${cid || ''}">${m ? subsText(m.subs) : ''}</span></div>`);
  h = h.replace(/<span class="av cav"/, `<span data-cid="${cid || ''}" class="av cav"`);
  // comments load straight away, not after the video has started
  if ((S.p.comments === 'show' || S.p.comments === 'collapsed') && !COMS[id]) setTimeout(() => {
    if (COMS[id]) return;
    cget(id).then(d => { if (!COMS[id] || COMS[id].error) { COMS[id] = d; if (PS && PS.w.id === id) redrawComments(); } })
      .catch(err => { if (!COMS[id]) { COMS[id] = { error: String(err.message || err), list: [] }; if (PS && PS.w.id === id) redrawComments(); } });
  }, 30);
  return h;
};

// ---------- comments: real, from YouTube ----------
const CREP = {};   // comment id -> { open, list, next, loading }
const CBY = {};    // comment id -> comment
function normC(c) {
  if (c.ago !== undefined) return c;
  return { id: c.id || (c.u + c.x.slice(0, 20)), u: '@' + String(c.u || '').replace(/^@/, ''), x: c.x, ago: agoN(c.d || 0), likes: c.likes, likesText: c.likes ? fmtC(c.likes) : '', creator: c.creator, pinned: c.pinned ? 'Pinned' : '', hearted: c.hearted, replies: 0 };
}
function cmItem(c0, w, reply) {
  const c = normC(c0); CBY[c.id] = c;
  const r = CREP[c.id], long = (c.x || '').length > 420 || (c.x || '').split('\n').length > 6;
  const av = c.av ? `<img src="${esc(c.av)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : '';
  return `<li class="cm${c.creator ? ' own' : ''}"><a class="av ${reply ? 'xs' : 'sm'} cmav" ${c.cid ? `href="${chHref(null, c.cid)}"` : ''} aria-hidden="true" tabindex="-1">${av}${esc((c.u.replace('@', '')[0] || '?').toUpperCase())}</a><div class="cmb">`
    + (c.pinned ? `<p class="cmpin">${PIN}${esc(c.pinned)}</p>` : '')
    + `<p class="cmh"><b class="${c.creator ? 'cre' : ''}">${esc(c.u)}</b>${c.verified ? VER : ''}<span>${esc(c.ago)}</span></p>`
    + `<p class="cmt${long ? ' clamp' : ''}">${withTimes(c.x || '')}</p>${long ? `<button class="lnk cexp" data-cexp>Read more</button>` : ''}`
    + `<p class="cmf"><span class="cl">${I('like')}<span class="num">${esc(c.likesText || '')}</span></span>${c.hearted ? `<span class="chrt" title="Hearted by ${esc(c.heartBy || 'the creator')}">${avHTML(w.ch, cidOf(w), 'xxs')}${HEART}</span>` : ''}</p>`
    + (!reply && c.replies && c.rtok ? `<button class="crb" data-crep="${esc(c.id)}" aria-expanded="${!!(r && r.open)}">${I('chevD')}${fmtC(c.replies)} repl${c.replies === 1 ? 'y' : 'ies'}</button>` : '')
    + (!reply && r && r.open ? `<ul class="rep">${r.list ? r.list.map(x => cmItem(x, w, 1)).join('') : ''}${r.loading ? '<li class="cmload">Loading replies…</li>' : ''}${r.next && !r.loading ? `<li><button class="crb" data-crmore="${esc(c.id)}">${I('chevD')}Show more replies</button></li>` : ''}</ul>` : '')
    + `</div></li>`;
}
commentList = function (w) {   // eslint-disable-line no-global-assign
  const C = COMS[w.id];
  if (!C) return `<li class="cmload">Loading comments from YouTube…</li>`;
  if (C.error) return `<li class="cmload">Couldn't load comments: ${esc(C.error)} <button class="btn g sm" data-cretry>Try again</button></li>`;
  if (C.off) return `<li class="cmload">Comments are turned off for this video.</li>`;
  const L = C.list || [];
  if (!L.length) return `<li class="cmload">No comments on this video yet.</li>`;
  return L.map(c => cmItem(c, w)).join('') + (C.next ? `<li class="cmmore"><button class="btn g" data-cmore${C.loadingMore ? ' disabled' : ''}>${C.loadingMore ? 'Loading…' : 'Show more comments'}</button></li>` : '');
};
const cCount = C => C ? (typeof C.count === 'number' ? fmtN(C.count) : (C.count || '')) : '';
commentsBlock = function (w) {   // eslint-disable-line no-global-assign
  if (S.p.comments === 'off') return `<p class="coff">${I('cmt')}Comments are off. <a href="#settings/appearance">Turn them on</a></p>`;
  if (S.p.comments === 'hidden' && !CSHOW.has(w.id)) return `<section class="cmts chid" id="cmts" aria-label="Comments"><button class="btn g" data-cshow>${I('cmt')}Show comments</button><span class="chidn">Hidden so they don't pull you out of the video. <a href="#settings/appearance">Change</a></span></section>`;
  const C = COMS[w.id], top = C && C.list && C.list[0] ? normC(C.list[0]) : null;
  const sorts = (C && C.sorts) || [];
  const cur = (C && C.sort) || 'Top';
  return `<section class="cmts${S.p.comments === 'collapsed' ? ' fold' : ''}" id="cmts" aria-label="Comments">
    <button class="ctz" data-ctz aria-expanded="false"><span class="ctzh"><b>Comments</b><span class="num">${cCount(C)}</span>${I('chevD')}</span><span class="ctzc">${top ? `${top.av ? `<span class="av xs"><img src="${esc(top.av)}" alt="" referrerpolicy="no-referrer"></span>` : ''}<span>${esc(top.x)}</span>` : `<span>${C ? 'No comments yet' : 'Loading comments…'}</span>`}</span></button>
    <div class="cbody"><div class="chd"><h2>${cCount(C) ? `${cCount(C)} Comments` : 'Comments'}</h2>${sorts.length ? `<div class="seg" role="group" aria-label="Sort comments">${sorts.map(s => `<button data-csort2="${esc(s.name)}" aria-pressed="${cur === s.name}">${s.name === 'Top' ? 'Top' : 'Newest'}</button>`).join('')}</div>` : ''}</div>
      <p class="cro">Read-only here: replying needs a YouTube account. <a href="https://www.youtube.com/watch?v=${w.id}" target="_blank" rel="noopener">Reply on YouTube${I('ext')}</a></p>
      <ul class="cmlist" id="cml">${commentList(w)}</ul></div></section>`;
};
function redrawComments() {
  if (!PS) return; const box = document.getElementById('cmts'); if (!box) return;
  const o = box.classList.contains('open'); box.outerHTML = commentsBlock(PS.w); if (o) document.getElementById('cmts').classList.add('open');
}
const cget = (id, tok) => fetch(`${API}/api/comments/${id}${tok ? '?c=' + encodeURIComponent(tok) : ''}`).then(r => r.json()).then(d => { if (d.error) throw new Error(d.error); return d; });
document.addEventListener('click', e => {
  const t = e.target.closest('[data-cmore],[data-csort2],[data-crep],[data-crmore],[data-cexp],[data-cretry]'); if (!t || !PS) return;
  const w = PS.w, C = COMS[w.id];
  if (t.dataset.cexp !== undefined) { const p = t.previousElementSibling; const open = p.classList.toggle('clamp'); t.textContent = open ? 'Read more' : 'Show less'; return; }
  if (t.dataset.cretry !== undefined) { delete COMS[w.id]; redrawComments(); cget(w.id).then(d => { COMS[w.id] = d; redrawComments(); }).catch(err => { COMS[w.id] = { error: String(err.message || err) }; redrawComments(); }); return; }
  if (!C) return;
  if (t.dataset.cmore !== undefined && C.next && !C.loadingMore) {
    C.loadingMore = true; t.disabled = true; t.textContent = 'Loading…';
    cget(w.id, C.next).then(d => { C.list = C.list.concat(d.list); C.next = d.next; }).catch(() => snack('Couldn’t load more comments')).finally(() => { C.loadingMore = false; const l = document.getElementById('cml'); if (l) l.innerHTML = commentList(w); });
    return;
  }
  if (t.dataset.csort2) {
    const s = (C.sorts || []).find(x => x.name === t.dataset.csort2); if (!s || C.sort === s.name) return;
    C.sort = s.name; const l = document.getElementById('cml'); if (l) l.innerHTML = '<li class="cmload">Loading…</li>';
    document.querySelectorAll('[data-csort2]').forEach(b => b.setAttribute('aria-pressed', b.dataset.csort2 === s.name));
    cget(w.id, s.token).then(d => { C.list = d.list; C.next = d.next; }).catch(() => snack('Couldn’t sort the comments')).finally(() => { const l2 = document.getElementById('cml'); if (l2) l2.innerHTML = commentList(w); });
    return;
  }
  const rid = t.dataset.crep || t.dataset.crmore;
  if (rid) {
    const c = CBY[rid]; if (!c) return;
    const r = CREP[rid] || (CREP[rid] = { open: false });
    if (t.dataset.crep && r.open) { r.open = false; } else {
      r.open = true;
      if (!r.list || t.dataset.crmore) {
        r.loading = true;
        cget(w.id, t.dataset.crmore ? r.next : c.rtok).then(d => { r.list = (r.list || []).concat(d.list); r.next = d.next; }).catch(() => snack('Couldn’t load replies')).finally(() => { r.loading = false; const l = document.getElementById('cml'); if (l) l.innerHTML = commentList(w); });
      }
    }
    const l = document.getElementById('cml'); if (l) l.innerHTML = commentList(w);
  }
});

// ---------- remove from Continue watching / History ----------
const _videoMenu = videoMenu;
videoMenu = function (id) {   // eslint-disable-line no-global-assign
  const h = _videoMenu(id);
  const extra = (CONT.some(c => c[0] === id) ? mi('rmcont', 'x', 'Remove from Continue watching', id) : '') + (HISTORY.includes(id) ? mi('rmhist', 'trash', 'Remove from watch history', id) : '');
  return extra ? h.replace('<hr>' + mi('hide', 'eyeoff', 'Not interested', id), '<hr>' + extra + mi('hide', 'eyeoff', 'Not interested', id)) : h;
};
function removeWatched(id, kind) {
  const snap = JSON.stringify([S.p.prog[id], S.p.hist]);
  if (kind === 'hist') S.p.hist = S.p.hist.filter(h => h[0] !== id);
  delete S.p.prog[id]; save(); syncMine(); PP = null; rerender();
  snack(kind === 'hist' ? 'Removed from watch history' : 'Removed from Continue watching', () => { const [p, h] = JSON.parse(snap); if (p != null) S.p.prog[id] = p; S.p.hist = h; save(); syncMine(); rerender(); });
}
document.addEventListener('click', e => {
  const x = e.target.closest('[data-rm]');
  if (x) { e.preventDefault(); e.stopPropagation(); removeWatched(x.dataset.v, x.dataset.rm); return; }
  const m = e.target.closest('[data-mi="rmcont"],[data-mi="rmhist"]');
  if (m) { closeMenu(); removeWatched(m.dataset.v, m.dataset.mi === 'rmhist' ? 'hist' : 'cont'); return; }
  const mp = e.target.closest('[data-morepicks]');
  if (mp) { S.pickN = (S.pickN || S.p.pickCount || 4) + 4; const b = document.getElementById('picks'); if (b) b.innerHTML = picks(); }
}, true);

// ---------- channel pages, straight from YouTube ----------
const CHP = {};   // channel id -> { state, d, sort, lists: { latest|popular|oldest: { videos, next, loading } }, q, sres }
let CUR_CH = null;
function chLoad(cid) {
  const c = CHP[cid] || (CHP[cid] = { state: 'loading', sort: 'latest', lists: {} });
  if (c.state === 'loading' && !c.started) {
    c.started = true;
    fetch(`${API}/api/channel/${cid}`).then(r => r.json()).then(d => {
      if (d.error) throw new Error(d.error);
      c.d = d; c.state = 'done'; c.lists.latest = { videos: d.videos, next: d.next };
      META2[cid] = Object.assign(META2[cid] || {}, { av: d.av, subs: d.subs, handle: d.handle, verified: d.verified, name: d.name, banner: d.banner, nv: d.nv });
      if (d.av && d.name && !AVATAR.has(d.name)) AVATAR.set(d.name, d.av);
    }).catch(e => { c.state = 'error'; c.error = String(e.message || e); }).finally(() => { if (CUR_CH === cid) rerender(); });
  }
  return c;
}
function chVideo(r, c, name, gid) {
  const v = extVideo({ ...r, ch: r.ch || name, cid: r.cid || c, g: gid || 'ideas' });
  if (!v.pub && r.ago) v.ago = r.ago;
  if (r.views && (!v.views || r.views > v.views)) v.views = r.views;
  return v;
}
function chList(cid, sort) {
  const c = CHP[cid]; if (!c || !c.d) return null;
  const L = c.lists[sort];
  if (!L && c.d.sorts && c.d.sorts[sort]) {
    c.lists[sort] = { loading: true, videos: [] };
    fetch(`${API}/api/channel/${cid}?c=${encodeURIComponent(c.d.sorts[sort])}`).then(r => r.json()).then(d => { c.lists[sort] = { videos: d.videos || [], next: d.next }; })
      .catch(() => { c.lists[sort] = { videos: [], error: 1 }; }).finally(() => { if (CUR_CH === cid) rerender(); });
    return c.lists[sort];
  }
  return L;
}
function channelPage(cid, tab = 'home', arg) {
  CUR_CH = cid;
  const c = chLoad(cid), d = c.d || {}, m = chMeta(cid) || {};
  const name = d.name || m.name || Object.keys(window.CHANNEL_ID || {}).find(n => CHANNEL_ID[n] === cid) || Object.keys(S.p.chIds).find(n => S.p.chIds[n] === cid) || 'Channel';
  const inCat = CREATORS.find(x => x.id === cid || x.name === name), gid = inCat ? inCat.g : (chMeta(cid) && d.check ? d.check.g : null) || 'ideas';
  const base = inCat ? `#creator/${slug(name)}` : `#channel/${cid}`;
  const f = S.creators.has(name), subs = d.subs || m.subs, nv = d.nv || m.nv, handle = d.handle || m.handle, banner = d.banner || m.banner, ver = d.verified || m.verified;
  const chk = d.check || (inCat ? { verdict: 'passed', g: inCat.g } : null);
  const status = chk ? (chk.verdict === 'passed' ? `<a class="sb ok" href="#genre/${chk.g}">${I('check')}In genretube · ${esc(genre(chk.g).name)}</a>` : `<a class="sb bad" href="#check/${cid}">Likely slop · ${esc(chk.why || 'failed the check')}</a>`) : `<a class="sb" href="#check/${cid}">Not checked · check it</a>`;
  const desc = d.desc || (inCat && (CREATOR_INFO[name] || {}).note) || '';
  const head = `<section class="ych">${banner ? `<div class="ybn"><img src="${esc(banner)}" alt="" referrerpolicy="no-referrer"></div>` : ''}<div class="ychi col">${avHTML(name, cid, 'xl')}
      <div class="ycht"><h1>${esc(name)}${ver ? VER : ''}</h1><p class="ycm">${[handle ? `<b>${esc(handle)}</b>` : '', subsText(subs), nv ? `${fmtN(nv)} videos` : ''].filter(Boolean).join(' · ')}</p>
        ${desc ? `<a class="ycd" href="${base}/about">${esc(desc.split('\n')[0].slice(0, 140))}${desc.length > 140 || desc.includes('\n') ? '…more' : ''}</a>` : ''}
        <div class="ycb"><button class="btn ${f ? 'g' : 'w'}" data-fcr="${esc(name)}" data-fcid="${cid}" data-rr aria-pressed="${f}">${I(f ? 'check' : 'plus')}${f ? 'Following' : 'Follow'}</button>${status}<button class="btn g" data-copy="https://www.youtube.com/channel/${cid}">${I('share')}Share</button>${inCat ? `<button class="btn g icon" data-chmenu="${esc(name)}" aria-haspopup="menu" aria-label="More for ${esc(name)}">${I('more')}</button>` : ''}</div></div></div></section>`;
  const tabsH = `<div class="ytabs">${tabs([['home', 'Home', base], ['videos', 'Videos', base + '/videos'], ['similar', 'Like this', base + '/similar'], ['about', 'About', base + '/about']], tab === 'search' ? '' : tab, name)}<form class="ychs" data-chsearch="${cid}" data-base="${base}"><label>${I('search')}<input type="search" placeholder="Search ${esc(name)}" value="${tab === 'search' ? esc(decodeURIComponent(arg || '')) : ''}" aria-label="Search this channel"></label></form></div>`;
  let body = '';
  const g4 = vs => `<div class="grid">${vs.map(v => card(v, { noGenre: true })).join('')}</div>`;
  const loadingBox = `<div class="sload"><span class="spin2"></span>Loading from YouTube…</div>`;
  if (c.state === 'error' && !inCat) body = `<div class="sec">${emptyBox(`Couldn’t load this channel: ${esc(c.error)}`, `<a class="btn g" href="https://www.youtube.com/channel/${cid}" target="_blank" rel="noopener">Open on YouTube${I('ext')}</a>`)}</div>`;
  else if (tab === 'videos') {
    const srt = c.sort || 'latest', L = chList(cid, srt);
    const chips = `<div class="chips" role="group" aria-label="Sort">${[['latest', 'Latest'], ['popular', 'Popular'], ['oldest', 'Oldest']].map(([k, l]) => `<button class="chip" data-chsort="${k}" data-cid="${cid}" aria-pressed="${srt === k}">${l}</button>`).join('')}</div>`;
    const vs = L && L.videos ? L.videos.filter(r => r.id).map(r => chVideo(r, cid, name, gid)) : [];
    body = `<div class="sec">${chips}</div><section class="sec" style="margin-top:16px">${c.state === 'loading' || (L && L.loading) ? loadingBox : vs.length ? g4(vs) : emptyBox('No long uploads found.')}${L && L.next ? `<div class="morebar"><button class="btn g" data-chmore="${cid}" data-sort="${srt}">${L.more ? 'Loading…' : 'Show more'}</button></div>` : ''}</section>`;
  } else if (tab === 'search') {
    const q = decodeURIComponent(arg || ''), key = q.toLowerCase();
    if (!c.sres || c.sres.q !== key) { c.sres = { q: key, state: 'loading' }; fetch(`${API}/api/channel/${cid}?q=${encodeURIComponent(q)}`).then(r => r.json()).then(dd => { c.sres.videos = dd.videos || []; c.sres.state = 'done'; }).catch(() => { c.sres.state = 'error'; }).finally(() => { if (CUR_CH === cid) rerender(); }); }
    const vs = (c.sres.videos || []).map(r => chVideo(r, cid, name, gid));
    body = `<section class="sec">${sh(`Results for “${esc(q)}”`, { sub: c.sres.state === 'done' ? `${vs.length} video${vs.length === 1 ? '' : 's'} in ${esc(name)}` : '' })}${c.sres.state === 'loading' ? loadingBox : vs.length ? g4(vs) : emptyBox('Nothing in this channel matches.')}</section>`;
  } else if (tab === 'similar') {
    body = simBody(cid, name);
  } else if (tab === 'about') {
    const info = CREATOR_INFO[name] || {};
    const pls = inCat ? placesOf(name) : [], plText = pls.map(([g2, ss]) => genre(g2).name + (ss.length ? ' › ' + ss.map(x => subName(g2, x)).join(', ') : '')).join('; ');
    body = `<div class="about2"><section class="sec"><h2 class="h2">Description</h2><p class="lead ycdesc">${desc ? linkify2(desc) : 'No description.'}</p>${d.links ? `<p class="cnt">Links: ${esc(d.links)}</p>` : ''}
      ${inCat && (info.passed || inCat.passed) ? `<h2 class="h2">Why it’s on genretube</h2><ul class="ckr">${(info.passed || inCat.passed || []).map(x => `<li class="ok"><span>${esc(x)}</span></li>`).join('')}</ul>` : ''}</section>
      ${panel('', srow('Subscribers', null, `<span class="tv num">${subs ? fmtN(subs) : '—'}</span>`) + srow('Videos', null, `<span class="tv num">${nv ? fmtN(nv) : '—'}</span>`) + (handle ? srow('Handle', null, `<span class="tv">${esc(handle)}</span>`) : '')
        + (inCat ? srow('On genretube in', plText || 'Nowhere yet', `<button class="btn g sm" data-dlg="place" data-ch="${esc(name)}">${I('edit')}Edit</button>`) : srow('Slop check', null, `<a class="btn g sm" href="#check/${cid}">${chk ? 'See result' : 'Check now'}</a>`))
        + `<a class="lrow" href="https://www.youtube.com/channel/${cid}" target="_blank" rel="noopener"><span class="lt"><b>Open on YouTube</b><span>youtube.com</span></span>${I('ext')}</a>`)}</div>`;
  } else {
    const cat = inCat ? vidsOf(name).filter(v => ok(v) && !v.ext).sort((a, b) => b.sig - a.sig).slice(0, 4) : [];
    const L = c.lists.latest, pop = c.state === 'done' ? chList(cid, 'popular') : null;
    const latest = L ? L.videos.slice(0, 12).map(r => chVideo(r, cid, name, gid)) : [];
    const popular = pop && pop.videos ? pop.videos.slice(0, 12).map(r => chVideo(r, cid, name, gid)) : [];
    body = (cat.length ? `<section class="sec">${sh('Most recommended', { sub: 'What genretube viewers point to first' })}${grid(cat, { noGenre: true, why: true })}</section>` : '')
      + `<section class="sec">${sh('Latest uploads', { href: base + '/videos', end: arrows })}${c.state === 'loading' ? loadingBox : latest.length ? `<div class="row">${latest.map(v => card(v, { noGenre: true })).join('')}</div>` : emptyBox('No uploads found.')}</section>`
      + (popular.length ? `<section class="sec">${sh('Popular', { href: base + '/videos', end: arrows })}<div class="row">${popular.map(v => card(v, { noGenre: true })).join('')}</div></section>` : '')
      + simShelf(cid, name, base);
  }
  return head + `<div class="col">${tabsH}${body}</div>` + foot();
}
const linkify2 = s => esc(s).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/\n/g, '<br>');
ROUTES.channel = [a => channelPage(a[0], a[1] || 'home', a[2]), '', '', a => ((chMeta(a[0]) || {}).name || 'Channel')];
const _creatorPage = creatorPage;
creatorPage = function (s, tab = 'home', arg) {   // eslint-disable-line no-global-assign
  const c = creatorBySlug(s); if (!c) return home();
  const cid = cidByName(c.name);
  if (cid && !S.p.mutedCh.includes(c.name)) return channelPage(cid, tab, arg);
  return _creatorPage(s, tab);
};
ROUTES.creator = [a => creatorPage(a[0], a[1], a[2]), '', '', a => (creatorBySlug(a[0]) || {}).name || 'Creator'];
document.addEventListener('click', e => {
  const s = e.target.closest('[data-chsort]');
  if (s) { const c = CHP[s.dataset.cid]; if (c) { c.sort = s.dataset.chsort; rerender(); } return; }
  const mo = e.target.closest('[data-chmore]');
  if (mo) {
    const cid = mo.dataset.chmore, c = CHP[cid], L = c && c.lists[mo.dataset.sort]; if (!L || !L.next || L.more) return;
    L.more = true; mo.textContent = 'Loading…';
    fetch(`${API}/api/channel/${cid}?c=${encodeURIComponent(L.next)}`).then(r => r.json()).then(d => { L.videos = L.videos.concat(d.videos || []); L.next = d.next; }).finally(() => { L.more = false; rerender(); });
    return;
  }
  const cp = e.target.closest('[data-copy]');
  if (cp) { const u = cp.dataset.copy; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => snack('Link copied'), () => prompt('Copy this link', u)); }
  const fc = e.target.closest('[data-fcid]');
  if (fc) { S.p.chIds[fc.dataset.fcr] = fc.dataset.fcid; save(); }
}, true);
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-chsearch]'); if (!f) return;
  e.preventDefault(); const q = f.querySelector('input').value.trim(); if (!q) return;
  location.hash = f.dataset.base + '/search/' + encodeURIComponent(q);
}, true);

// ---------- search: YouTube's filters, suggestions, channels with avatars ----------
const VS = {};   // key -> { state, videos, next, more }
const CHS = {};  // query -> { state, list }
const SF_DEF = { type: 'all', date: '', len: '', sort: '', slop: 'show' };
function sKey(q, f) { return [q.toLowerCase(), f.date, f.len, f.sort].join('|'); }
function slopOf(x) { return (x.check && x.check.verdict !== 'passed') || (!x.check && !!x.flag); }
function srBadge(r) {
  if (r.check && r.check.verdict === 'passed') return `<span class="sb ok">${I('check')}In genretube</span>`;
  if (r.check) return `<span class="sb bad">Likely slop · ${esc(r.check.why || 'failed the check')}</span>`;
  if (r.flag) return `<span class="sb bad">Likely slop · ${esc(r.flag)}</span>`;
  if (r.bait > .4) return `<span class="sb warn">Bait-style title</span>`;
  return '';
}
function srRow(r) {
  if (r.cid && r.av) { META2[r.cid] = Object.assign({ av: r.av }, META2[r.cid] || {}); if (!AVATAR.has(r.ch)) AVATAR.set(r.ch, r.av); }
  const v = extVideo(r); if (!v.pub && r.ago) v.ago = r.ago; if (r.views) v.views = r.views;
  const href = chHref(r.ch, r.cid), m = chMeta(r.cid) || {};
  return `<article class="vc srw" data-v="${v.id}"><a class="th" href="#watch/${v.id}" tabindex="-1" aria-hidden="true"><img src="${img(v.id)}" alt="" loading="lazy" onerror="this.parentNode.classList.add('err')">${v.dur && v.dur !== '0:00' ? `<span class="du">${v.dur}</span>` : ''}${PROG[v.id] ? `<i class="pg"><b style="width:${Math.round(PROG[v.id] * 100)}%"></b></i>` : ''}</a>
    <div class="vm"><h3><a class="cv" href="#watch/${v.id}">${esc(v.t)}</a></h3><p class="st num">${[viewsText(v.views), ageOf(v)].filter(Boolean).join(' · ')}</p>
      <p class="cnl"><a class="cn" href="${href}">${avHTML(r.ch, r.cid, 'xs')}<span>${esc(r.ch || '')}</span></a>${m.verified ? VER : ''}</p>
      ${r.snip ? `<p class="snip">${esc(r.snip)}</p>` : ''}<p class="sbl">${srBadge(r)}</p>
      <button class="km" data-menu="${v.id}" aria-haspopup="menu" aria-label="More for ${esc(v.t)}">${I('more')}</button></div></article>`;
}
function chCard(c) {
  if (c.av) { META2[c.id] = Object.assign(META2[c.id] || {}, { av: c.av, subs: c.subs, handle: c.handle, verified: c.verified, name: c.name }); }
  const cat = CREATORS.find(x => x.id === c.id), href = cat ? '#creator/' + slug(cat.name) : '#channel/' + c.id;
  const f = S.creators.has(c.name);
  const st = c.check ? (c.check.verdict === 'passed' ? `<span class="sb ok">${I('check')}In genretube · ${esc(genre(c.check.g).name)}</span>` : `<span class="sb bad">Likely slop · ${esc(c.check.why || 'failed')}</span>`) : c.flag ? `<span class="sb bad">Likely slop · ${esc(c.flag)}</span>` : `<a class="sb" href="#check/${c.id}">Not checked · check it</a>`;
  return `<article class="ysc"><a class="yscav" href="${href}">${avHTML(c.name, c.id, 'xl')}</a><div class="ysct"><h3><a href="${href}">${esc(c.name)}</a>${c.verified ? VER : ''}</h3><p class="st">${[c.handle, subsText(c.subs)].filter(Boolean).map(esc).join(' · ')}</p>${c.desc ? `<p class="snip">${esc(c.desc)}</p>` : ''}<p class="sbl">${st}</p></div>
    <button class="btn ${f ? 'g' : 'w'}" data-fcr="${esc(c.name)}" data-fcid="${c.id}" data-rr aria-pressed="${f}">${f ? 'Following' : 'Follow'}</button></article>`;
}
const inGT = c => (c.check && c.check.verdict === 'passed') || CREATORS.some(x => x.id === c.id);
const exactCh = (c, q) => { const qa = q.toLowerCase().replace(/\s+/g, ''); return c.name.toLowerCase().replace(/\s+/g, '') === qa || (c.handle || '').toLowerCase() === '@' + qa; };
function rankChannels(list, q) {
  // channels nobody watches (under 10K subscribers) are left out unless they are in genretube
  return list.filter(c => inGT(c) || (c.subs || 0) >= 10000)
    .map(c => [c, (inGT(c) ? 1e12 : 0) + (exactCh(c, q) ? 1e11 : 0) - (slopOf(c) ? 1e13 : 0) + (c.subs || 0)]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
}
// on the All tab a channel goes on top only when it is clearly what you meant
const topChannels = (chans, q) => chans.filter(c => !slopOf(c) && ((exactCh(c, q) && (c.subs || 0) >= 50000) || (inGT(c) && q.length > 3 && c.name.toLowerCase().includes(q.toLowerCase())))).slice(0, 2);
searchPage = function (q) {   // eslint-disable-line no-global-assign
  const box = `<form class="psearch col" role="search" data-search><label>${I('search')}<span class="sr">Search</span><input type="search" name="q" value="${esc(q)}" placeholder="Search YouTube, without the slop" autocomplete="off"></label></form>`;
  if (!q) {
    return box + ptitle('Search', 'Searches all of YouTube. Shorts never show; slop channels are hidden unless you ask.')
      + (S.p.recent.length ? `<section class="sec col">${sh('Recent searches', { end: `<button class="btn g sm" data-clrrecent>Clear</button>` })}<ul class="rsl">${S.p.recent.map(r => `<li><a href="#search/${encodeURIComponent(r)}">${I('hist')}<span>${esc(r)}</span></a><button class="btn g icon sm" data-rmrecent="${esc(r)}" aria-label="Remove ${esc(r)}">${I('x')}</button></li>`).join('')}</ul></section>` : '')
      + `<section class="sec col">${sh('Check a channel yourself')}<form class="chkf" data-checkf><input type="text" placeholder="Paste a channel link, @handle or a video link" aria-label="Channel to check" required><button class="btn w" type="submit">Check it</button></form></section>`
      + `<section class="sec col">${sh('Browse genres', { href: '#genres' })}<div class="gts">${GENRES.map(g => tile(g, { home: true })).join('')}</div></section>` + foot();
  }
  if (looksLikeChannel(q)) { setTimeout(() => { location.replace('#check/' + encodeURIComponent(q.trim())); }, 0); return box; }
  const f = S.sf || (S.sf = { ...SF_DEF });
  const key = sKey(q, f), R = VS[key] || (VS[key] = { state: 'loading' });
  const rer = () => { if (location.hash === '#search/' + encodeURIComponent(q)) rerender(); };
  if (R.state === 'loading' && !R.started) {
    R.started = true;
    fetch(`${API}/api/vsearch?q=${encodeURIComponent(q)}&sort=${f.sort}&date=${f.date}&len=${f.len}`).then(x => x.json()).then(d => { if (d.error) throw new Error(d.error); Object.assign(R, { state: 'done', videos: d.videos, next: d.next }); })
      .catch(e => Object.assign(R, { state: 'error', error: String(e.message || e) })).finally(rer);
  }
  const CR = CHS[q.toLowerCase()] || (CHS[q.toLowerCase()] = { state: 'loading' });
  if (CR.state === 'loading' && !CR.started) {
    CR.started = true;
    fetch(`${API}/api/csearch?q=${encodeURIComponent(q)}`).then(x => x.json()).then(d => Object.assign(CR, { state: 'done', list: Array.isArray(d) ? d : [] })).catch(() => Object.assign(CR, { state: 'error', list: [] })).finally(rer);
  }
  const long = r => !r.dur || r.dur >= 180;
  const all = (R.videos || []).filter(long), slop = all.filter(slopOf), shown = f.slop === 'show' ? all : all.filter(r => !slopOf(r));
  const chans = rankChannels(CR.list || [], q).filter(c => f.slop === 'show' || !slopOf(c));
  const opt = (k, v, l) => `<button class="chip" data-sf="${k}" data-val="${v}" aria-pressed="${f[k] === v}">${l}</button>`;
  const filt = `<div class="ysf"><div class="chips scroll" role="group" aria-label="Show">${opt('type', 'all', 'All')}${opt('type', 'videos', 'Videos')}${opt('type', 'channels', 'Channels')}<span class="sfsep"></span>${opt('slop', 'show', 'Slop badged')}${opt('slop', 'hide', 'Hide slop')}<button class="chip" data-sfopen aria-expanded="${!!S.sfOpen}">${I('set')}Filters${(f.date || f.len || f.sort) ? ` · ${[f.date, f.len, f.sort].filter(Boolean).length}` : ''}</button></div>
    ${S.sfOpen ? `<div class="sfp"><div><h3>Upload date</h3>${[['', 'Any time'], ['today', 'Today'], ['week', 'This week'], ['month', 'This month'], ['year', 'This year']].map(([v, l]) => `<button data-sf="date" data-val="${v}" aria-pressed="${f.date === v}">${l}</button>`).join('')}</div>
      <div><h3>Length</h3>${[['', 'Any length'], ['medium', '4–20 minutes'], ['long', 'Over 20 minutes']].map(([v, l]) => `<button data-sf="len" data-val="${v}" aria-pressed="${f.len === v}">${l}</button>`).join('')}</div>
      <div><h3>Sort by</h3>${[['', 'Relevance'], ['date', 'Upload date'], ['views', 'View count'], ['rating', 'Rating']].map(([v, l]) => `<button data-sf="sort" data-val="${v}" aria-pressed="${f.sort === v}">${l}</button>`).join('')}</div></div>` : ''}</div>`;
  const loading = `<div class="sload"><span class="spin2"></span>Searching YouTube…</div>`;
  const local = !f.date && !f.sort ? localHits(q).slice(0, 8) : [];
  const cpart = f.type !== 'videos' && (f.type === 'channels' ? chans.length : topChannels(chans, q).length) ? `<section class="sec ysc-l">${f.type === 'all' ? '' : sh('Channels', { sub: `${chans.length} found · tiny and slop channels are left out` })}${(f.type === 'channels' ? chans : topChannels(chans, q)).map(chCard).join('')}${f.type === 'all' && chans.length > topChannels(chans, q).length ? `<button class="lnk" data-sf="type" data-val="channels">All ${chans.length} channels${I('chevR')}</button>` : ''}</section>` : (f.type === 'channels' ? (CR.state === 'loading' ? loading : emptyBox('No channels found.')) : '');
  const lpart = f.type !== 'channels' && local.length ? `<section class="sec">${sh('From genretube', { sub: 'Already in the catalog', end: arrows })}<div class="row">${local.map(v => card(v)).join('')}</div></section>` : '';
  const vpart = f.type !== 'channels' ? `<section class="sec">${R.state === 'loading' ? loading : R.state === 'error' ? emptyBox(`YouTube search failed: ${esc(R.error)}`, `<button class="btn g" data-sretry>Try again</button>`) : shown.length ? `<div class="slist">${shown.map(srRow).join('')}</div>` : emptyBox('Nothing long-form for this. Try other words or fewer filters.')}
      ${R.next && R.state === 'done' ? `<div class="morebar" id="smore"><button class="btn g" data-smore>${R.more ? 'Loading…' : 'More results'}</button></div>` : ''}
      ${slop.length && f.slop === 'hide' ? `<p class="cnt">${slop.length} result${slop.length === 1 ? '' : 's'} from slop channels hidden · <button class="lnk" data-sf="slop" data-val="show">Show them</button></p>` : ''}</section>` : '';
  return box + `<div class="col">${filt}${cpart}${lpart}${vpart}</div>` + foot();
};
document.addEventListener('click', e => {
  const t = e.target.closest('[data-sf],[data-sfopen],[data-smore],[data-sretry],[data-rmrecent],[data-clrrecent]'); if (!t) return;
  const q = decodeURIComponent((location.hash.match(/^#search\/(.*)$/) || [])[1] || '');
  if (t.dataset.sfopen !== undefined) { S.sfOpen = !S.sfOpen; rerender(); return; }
  if (t.dataset.sf) { const f = S.sf || (S.sf = { ...SF_DEF }); f[t.dataset.sf] = t.dataset.val; rerender(); return; }
  if (t.dataset.rmrecent) { S.p.recent = S.p.recent.filter(x => x !== t.dataset.rmrecent); save(); rerender(); return; }
  if (t.dataset.clrrecent !== undefined) { S.p.recent = []; save(); rerender(); return; }
  const f = S.sf || SF_DEF, R = VS[sKey(q, f)]; if (!R) return;
  if (t.dataset.sretry !== undefined) { delete VS[sKey(q, f)]; rerender(); return; }
  if (t.dataset.smore !== undefined && R.next && !R.more) {
    R.more = true; t.textContent = 'Loading…';
    fetch(`${API}/api/vsearch?q=${encodeURIComponent(q)}&c=${encodeURIComponent(R.next)}`).then(x => x.json()).then(d => { const have = new Set(R.videos.map(v => v.id)); R.videos = R.videos.concat((d.videos || []).filter(v => !have.has(v.id))); R.next = d.next; })
      .finally(() => { R.more = false; rerender(); });
  }
}, true);
// more results as you reach the bottom
addEventListener('scroll', () => {
  const b = document.querySelector('#smore button'); if (!b || (window.GTLang ? GTLang.src(b) : b.textContent) === 'Loading…') return;
  if (b.getBoundingClientRect().top < innerHeight + 400) b.click();
}, { passive: true });
// suggestions as you type, and your recent searches when the box is empty
let SG = null, sgT = null, sgI = -1;
function sgClose() { if (SG) { SG.remove(); SG = null; } sgI = -1; }
function sgShow(input, items, recent) {
  sgClose(); if (!items.length) return;
  const r = input.getBoundingClientRect();
  SG = document.createElement('div'); SG.className = 'sugg'; SG.setAttribute('role', 'listbox');
  SG.style.cssText = `left:${r.left}px;top:${r.bottom + 6}px;width:${Math.max(r.width, 320)}px`;
  SG.innerHTML = items.map((s, i) => `<button type="button" role="option" data-sg="${esc(s)}" data-i="${i}">${I(recent ? 'hist' : 'search')}<span>${esc(s)}</span>${recent ? `<i data-sgx="${esc(s)}" aria-label="Remove">${I('x')}</i>` : ''}</button>`).join('');
  document.body.appendChild(SG);
}
function sgGo(q) { q = q.trim(); if (!q) return; sgClose(); S.p.recent = [q, ...S.p.recent.filter(x => x !== q)].slice(0, 12); save(); location.hash = '#search/' + encodeURIComponent(q); }
document.addEventListener('input', e => {
  const inp = e.target.closest('form[data-search] input, form.srch input'); if (!inp) return;
  clearTimeout(sgT); const q = inp.value.trim();
  if (!q) { sgShow(inp, S.p.recent.slice(0, 8), true); return; }
  sgT = setTimeout(() => fetch(`${API}/api/suggest?q=${encodeURIComponent(q)}`).then(r => r.json()).then(list => {
    if (inp.value.trim() !== q || document.activeElement !== inp) return;
    const rec = S.p.recent.filter(x => x.toLowerCase().startsWith(q.toLowerCase()) && x.toLowerCase() !== q.toLowerCase()).slice(0, 2);
    sgShow(inp, [...new Set([...rec, ...list])].slice(0, 10), false);
  }).catch(() => {}), 120);
});
document.addEventListener('focusin', e => { const inp = e.target.closest('form[data-search] input, form.srch input'); if (inp && !inp.value.trim() && S.p.recent.length) sgShow(inp, S.p.recent.slice(0, 8), true); });
document.addEventListener('focusout', e => { if (e.target.closest('form[data-search] input, form.srch input')) setTimeout(() => { if (!SG || !SG.contains(document.activeElement)) sgClose(); }, 180); });
document.addEventListener('keydown', e => {
  if (!SG) return; const inp = e.target.closest('form[data-search] input, form.srch input'); if (!inp) return;
  const bs = [...SG.querySelectorAll('[data-sg]')];
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sgI = (sgI + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length; bs.forEach((b, i) => b.classList.toggle('on', i === sgI)); inp.value = bs[sgI].dataset.sg; }
  else if (e.key === 'Escape') sgClose();
  else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); sgGo(inp.value); }
}, true);
document.addEventListener('mousedown', e => {
  const x = e.target.closest('[data-sgx]'); if (x) { e.preventDefault(); S.p.recent = S.p.recent.filter(r => r !== x.dataset.sgx); save(); const inp = document.querySelector('form.srch input, form[data-search] input'); x.closest('button').remove(); if (inp) inp.focus(); return; }
  const b = e.target.closest('[data-sg]'); if (b) { e.preventDefault(); sgGo(b.dataset.sg); }
});
addEventListener('hashchange', sgClose);
document.addEventListener('click', e => { if (e.target.closest('[data-ffall]')) { S.ffAll = true; rerender(); } });
addEventListener('hashchange', () => { if (!location.hash.startsWith('#following')) S.ffAll = false; });

// ---------- Following: live uploads from every creator you follow (their RSS feeds) ----------
const FEED = { at: 0, state: 'idle' };
const _followingPage = followingPage;
followingPage = function (tab) {   // eslint-disable-line no-global-assign
  if (tab !== 'manage') {
    const ids = [...S.creators].map(n => [n, cidByName(n)]).filter(x => x[1]);
    if (ids.length && FEED.state !== 'loading' && Date.now() - FEED.at > 10 * 60e3) {
      FEED.state = 'loading';
      fetch(`${API}/api/feed?ids=${ids.map(x => x[1]).join(',')}`).then(r => r.json()).then(list => {
        const byId = Object.fromEntries(ids.map(([n, c]) => [c, n]));
        list.forEach(r => {
          const name = byId[r.cid] || r.ch, cat = CREATORS.find(c => c.name === name);
          const v = extVideo({ id: r.id, t: r.t, ch: name, cid: r.cid, dur: 0, g: cat ? cat.g : 'ideas', pub: r.pub.slice(0, 10), views: r.views });
          if (!v.pub) v.pub = r.pub.slice(0, 10);
          if (r.views && (!v.views || r.views > v.views)) v.views = r.views;
        });
        FEED.state = 'done'; FEED.at = Date.now(); FEED.n = list.length;
      }).catch(() => { FEED.state = 'error'; FEED.at = Date.now(); }).finally(() => { if (location.hash.startsWith('#following') && location.hash !== '#following/manage') rerenderSoon(); });
    }
    const h = _followingPage(tab);
    const note = FEED.state === 'loading' ? `<div class="sload col"><span class="spin2"></span>Getting the newest uploads from the ${ids.length} creators you follow…</div>` : '';
    return h.replace('<div class="col"><div class="sec" style="margin-top:20px">', `${note}<div class="col"><div class="sec" style="margin-top:20px">`);
  }
  return _followingPage(tab);
};

// ---------- the buttons that used to only say what they would do ----------
function pickFile(accept) {
  return new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => res(i.files[0] || null); i.click(); });
}
function parseCSV(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { row.push(cur); cur = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; } else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim()));
}
async function importPlaylist() {
  const u = prompt('Paste a YouTube playlist link'); if (!u) return;
  snack('Importing the playlist…');
  try {
    const d = await fetch(`${API}/api/playlist?u=${encodeURIComponent(u.trim())}`).then(r => r.json());
    if (d.error) throw new Error(d.error);
    if (!d.videos.length) throw new Error('that playlist is empty or private');
    d.videos.forEach(r => { const v = extVideo(r); if (r.ago && !v.pub) v.ago = r.ago; keepExt(v); });
    const k = 'yt' + d.id.slice(-10);
    S.p.lists[k] = { name: d.title, desc: `Imported from YouTube · ${d.videos.length} videos`, ids: d.videos.map(v => v.id) };
    save(); location.hash = '#list/' + k; setTimeout(() => snack(`Imported “${esc(d.title)}” · ${d.videos.length} videos`), 80);
  } catch (err) { snack(`Couldn’t import: ${esc(err.message || err)}`); }
}
function exportBackup() {
  const blob = new Blob([JSON.stringify({ app: 'genretube', v: 1, at: new Date().toISOString(), data: JSON.parse(localStorage.getItem(STORE) || '{}') }, null, 1)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `genretube-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000); snack('Backup saved to your Downloads folder');
}
async function importBackup() {
  const f = await pickFile('.json,application/json'); if (!f) return;
  try {
    const j2 = JSON.parse(await f.text()), data = j2.data || j2;
    if (!data || !data.p) throw new Error('not a genretube backup');
    if (!confirm('Replace everything on this device with this backup?')) return;
    localStorage.setItem(STORE, JSON.stringify(data)); location.reload();
  } catch (err) { snack(`Couldn’t read that file: ${esc(err.message || err)}`); }
}
async function importTakeout() {
  const f = await pickFile('.csv,text/csv'); if (!f) return;
  const rows = parseCSV(await f.text());
  const hd = rows[0] ? rows[0].map(x => x.trim().toLowerCase()) : [];
  const ci = hd.findIndex(x => x.includes('channel id')), ti = hd.findIndex(x => x.includes('title'));
  if (ci < 0) { snack('That isn’t subscriptions.csv from Google Takeout (no “Channel Id” column)'); return; }
  let inCat = 0, other = 0;
  rows.slice(1).forEach(r => {
    const id = (r[ci] || '').trim(), title = (r[ti] || '').trim(); if (!/^UC[\w-]{22}$/.test(id)) return;
    const cat = CREATORS.find(c => c.id === id);
    if (cat) { S.creators.add(cat.name); inCat++; } else if (title) { S.creators.add(title); S.p.chIds[title] = id; other++; }
  });
  save(); FEED.at = 0; location.hash = '#following';
  setTimeout(() => snack(`Imported ${inCat + other} subscriptions: ${inCat} already in genretube, ${other} followed straight from YouTube`), 80);
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-fake]'); if (!t) return;
  const f = t.dataset.fake; e.preventDefault(); e.stopImmediatePropagation();
  if (f === 'Link copied') { const u = location.href; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => snack('Link copied'), () => prompt('Copy this link', u)); return; }
  if (f.startsWith('Paste a YouTube playlist')) { importPlaylist(); return; }
  if (f.startsWith('Exported')) { exportBackup(); return; }
  if (f.startsWith('Choose a genretube backup')) { importBackup(); return; }
  if (f.startsWith('Choose subscriptions.csv')) { importTakeout(); return; }
}, true);

// ---------- You: real numbers instead of the mock's ----------
const _youPage = youPage;
youPage = function () {   // eslint-disable-line no-global-assign
  const week = Date.now() - 7 * 864e5, ids = [...new Set(S.p.hist.filter(h => h[1] >= week).map(h => h[0]))];
  const secsW = ids.reduce((a, id) => { const v = vid(id); return a + (v ? secs(v.dur) * Math.min(1, S.p.prog[id] || 0) : 0); }, 0);
  const fin = ids.filter(id => (S.p.prog[id] || 0) >= .95).length;
  const gc = {}; ids.forEach(id => { const v = vid(id); if (v && !v.ext) gc[v.g] = (gc[v.g] || 0) + 1; });
  const topG = Object.keys(gc).sort((a, b) => gc[b] - gc[a])[0];
  return _youPage().replace(/<div class="wk">[\s\S]*?<\/div><\/section>/, `<div class="wk"><div><b class="num">${secsW ? words(secsW) : '0 min'}</b><span>watched this week</span></div><div><b class="num">${fin}</b><span>videos finished this week</span></div><div><b>${topG ? gdot(topG) + genre(topG).name : '—'}</b><span>what you watched most</span></div></div></section>`)
    .replace(/'3 videos · 1.2 GB'|3 videos · 1\.2 GB/, 'Saved on this computer').replace('3 waiting for your vote', 'Help decide what gets in');
};

// ---------- hero: drop blurbs that only repeat "title — channel" ----------
PICKS.forEach(p => { const v = vid(p[0]); if (v && (!p[1] || p[1].startsWith(v.t) || p[1].replace(/[^a-z]/gi, '').toLowerCase().includes(v.t.replace(/[^a-z]/gi, '').toLowerCase()))) p[1] = ''; });
const _hero = hero;
hero = function () { return _hero().replace(/<p class="blurb"><\/p>/g, ''); };   // eslint-disable-line no-global-assign

// ---------- comments hidden until asked (the default from round 5) ----------
const CSHOW = new Set();
if (!S.p.cmv5) { if (S.p.comments === 'show' || S.p.comments === 'collapsed') S.p.comments = 'hidden'; S.p.cmv5 = 1; save(); }
document.addEventListener('click', e => {
  if (!e.target.closest('[data-cshow]') || !PS) return;
  const id = PS.w.id; CSHOW.add(id); redrawComments(); const b = document.getElementById('cmts'); if (b) b.classList.add('open');
  if (!COMS[id] || COMS[id].error) cget(id).then(d => { COMS[id] = d; }).catch(err => { COMS[id] = { error: String(err.message || err), list: [] }; }).finally(() => { if (PS && PS.w.id === id) redrawComments(); });
});

// ---------- a click anywhere on a thumbnail opens the video ----------
document.addEventListener('click', e => {
  if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey) return;
  const th = e.target.closest('.th'); if (!th || e.target.closest('a,button,[data-rm],input')) return;
  const card = th.closest('.vc,.pk,.srw,article,li'); const a = card && card.querySelector('a[href^="#watch/"]'); if (!a) return;
  e.preventDefault(); location.hash = a.getAttribute('href');
});

// ---------- chapters: a visible strip under the title, not hidden in the description ----------
function chStrip(chs) {
  const box = document.getElementById('wchv'); if (!box || !chs || chs.length < 2) return;
  box.innerHTML = `<div class="chsh"><b>${chs.length} chapters</b></div><ol class="chs">${chs.map(([t, n]) => `<li><button data-seek="${t}"><span class="t">${clock(t)}</span><span class="n">${esc(n)}</span></button></li>`).join('')}</ol>`;
  box.hidden = false;
}
const _watchPage4 = watchPage;
watchPage = function (...a) {   // eslint-disable-line no-global-assign
  let h = _watchPage4(...a);
  h = h.replace('<div class="desc" id="desc">', '<div class="wchv" id="wchv" hidden></div><div class="desc" id="desc">');
  return h;
};

// ---------- search boxes: the app's own × (Android's built-in clear button looked like a plus) ----------
(function () {
  const st = document.createElement('style');
  st.textContent = 'input[type=search]::-webkit-search-cancel-button{-webkit-appearance:none;appearance:none;width:16px;height:16px;cursor:pointer;background:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27%3E%3Cpath d=%27M6 6l12 12M18 6 6 18%27 stroke=%27%23aaa%27 stroke-width=%272.2%27 stroke-linecap=%27round%27 fill=%27none%27/%3E%3C/svg%3E") center/16px no-repeat}' + 'form[data-search] input::-webkit-search-cancel-button{-webkit-appearance:none;display:none}'
    + 'form[data-search] .sqx{display:grid;place-items:center;width:28px;height:28px;margin-right:-6px;border-radius:50%;color:var(--muted);flex:none;background:none;border:0;cursor:pointer}'
    + 'form[data-search] .sqx[hidden]{display:none}form[data-search] .sqx .i{width:16px;height:16px}';
  document.head.appendChild(st);
  const sync = f => {
    const i = f.querySelector('input'); if (!i) return;
    let b = f.querySelector('.sqx');
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'sqx'; b.setAttribute('aria-label', 'Clear search'); b.innerHTML = I('x'); i.insertAdjacentElement('afterend', b); }
    b.hidden = !i.value;
  };
  let q = 0;
  const all = () => { q = 0; document.querySelectorAll('form[data-search]').forEach(sync); };
  new MutationObserver(() => { if (!q) q = requestAnimationFrame(all); }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('input', e => { const f = e.target.closest && e.target.closest('form[data-search]'); if (f) sync(f); });
  document.addEventListener('click', e => {
    const b = e.target.closest('form[data-search] .sqx'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const i = b.closest('form').querySelector('input'); i.value = ''; b.hidden = true; i.focus();
    i.dispatchEvent(new Event('input', { bubbles: true }));
  }, true);
  all();
})();

// ---------- Home tab tapped while on Home: back to the top and a fresh Home ----------
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('nav.tb a[aria-current="page"]');
  if (!a || !/^#?(home)?$/.test(location.hash)) return;
  e.preventDefault(); e.stopPropagation();
  scrollTo({ top: 0, behavior: 'smooth' });
  if (typeof window.gtHomeRefresh === 'function') window.gtHomeRefresh();
}, true);
