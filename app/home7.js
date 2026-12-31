'use strict';
/* Round 7: a Home that changes, like YouTube's.
   - A new mix every visit: picks, the big carousel and the shelves are reshuffled among the videos that fit you
     (a "seed" kept for 20 minutes, so coming back from a video finds the same Home), never a fixed top list.
   - Videos Home showed you and you passed over sink for a few days.
   - Pull down at the top for a fresh mix (and a fresh look at YouTube for your genres).
   - The carousel goes round and round, and Home never ends: "More for you" keeps loading as you scroll.
   Loaded after live-home.js, before boot.js. */
(function () {
  const now = () => Date.now();
  const isHome = () => /^#?(home)?$/.test(location.hash);
  // ---------- the seed of this visit ----------
  const SK = 'gt.hseed';
  let HS = null;
  try { HS = JSON.parse(localStorage.getItem(SK) || 'null'); } catch (e) { HS = null; }
  const navType = (performance.getEntriesByType && (performance.getEntriesByType('navigation')[0] || {}).type) || '';
  if (!HS || !HS.s || navType === 'reload' || now() - (HS.at || 0) > 2 * 60e3) {
    HS = { s: Math.random(), at: now(), prevHero: (HS && HS.hero) || [], prevPick: (HS && HS.prevPick) || [] };
  }
  const keepSeed = () => { HS.at = now(); try { localStorage.setItem(SK, JSON.stringify(HS)); } catch (e) { /* full */ } };
  keepSeed();
  // the carousel turns by itself again (asked for in issue #4); it waits 10 s per slide and 15 s after a touch.
  // "Change pick by itself" in Edit home turns it off
  if (S.p.heroAutoMig !== 2) { S.p.heroAuto = true; S.p.heroAutoMig = 2; try { save(); } catch (e) { /* storage */ } }
  const hj = id => {   // a steady random number per video for this seed
    let h = (2166136261 ^ Math.floor(HS.s * 4294967295)) >>> 0;
    for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619) >>> 0;
    h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  };
  window.gtHj = hj;
  window.gtImpPen = id => impPen(id);
  // newer videos lead: a bonus that fades over a few months (the top of Home was 9 months to 4 years old)
  const recB = (v, w, d) => v.pub ? w * Math.exp(-Math.max(0, daysAgo(v.pub)) / d) : 0;
  // only reasons about you are worth a line under a video; catalog trivia ("635 points on Hacker News",
  // "Liked 2.9x more than most of Science") is left out, as YouTube leaves it out
  const PERSONAL = /^(Because you watched|(New from|From) a creator you follow|You often watch|You watch a lot of|Fits what you|Often watched alongside|Matches topics you watch|In .+, which you follow|Like .+)$/;
  window.gtPersonalWhy = w => (w && PERSONAL.test(w) ? w : '');

  // ---------- what Home showed and you passed over (video + creator + sub-genre CTR fatigue) ----------
  const IK = 'gt.imp.v1', IK2 = 'gt.imp2.v1';
  let IMP = {}, IMP2 = { ch: {}, sub: {} };
  try { IMP = JSON.parse(localStorage.getItem(IK) || '{}') || {}; } catch (e) { IMP = {}; }
  try { const x = JSON.parse(localStorage.getItem(IK2) || 'null'); if (x && x.ch && x.sub) IMP2 = x; } catch (e) { /* empty */ }
  const DAY3 = 3 * 864e5, DAY7 = 7 * 864e5;
  // in "windows": passed over once sinks half a window, four times two windows
  const impPen = id => { const x = IMP[id]; return x && now() - x[1] < DAY3 ? .5 * Math.min(4, x[0]) : 0; };
  window.gtImpFatigue = v => {
    const t = now(), c = IMP2.ch[v.ch], s = IMP2.sub[v.g + '/' + v.s];
    const cp = c && t - c[1] < DAY7 ? Math.min(1.6, Math.max(0, c[0] - 2) * 0.25) : 0;
    const sp = s && t - s[1] < DAY7 ? Math.min(1.0, Math.max(0, s[0] - 4) * 0.12) : 0;
    return cp + sp;
  };
  const SHOWN = new Set(), OPENED = new Set();
  const idOf = el => el.dataset.v || ((el.getAttribute('href') || '').match(/#watch\/([\w-]{11})/) || [])[1];
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; const id = idOf(e.target); if (id) SHOWN.add(id); io.unobserve(e.target);
  }), { threshold: .6 }) : null;
  let wq = 0;
  const watchCards = () => { wq = 0; if (!io || !isHome()) return;
    document.querySelectorAll('#main .vc[data-v]:not([data-io]), #main a.pk:not([data-io])').forEach(el => { el.dataset.io = 1; io.observe(el); }); };
  addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href*="#watch/"]');
    if (!a) return;
    const id = idOf(a);
    if (!id) return;
    OPENED.add(id);
    const v = typeof vid === 'function' ? vid(id) : null;
    if (v) {
      if (IMP2.ch[v.ch]) IMP2.ch[v.ch][0] = Math.max(0, IMP2.ch[v.ch][0] - 2);
      const sk = v.g + '/' + v.s;
      if (IMP2.sub[sk]) IMP2.sub[sk][0] = Math.max(0, IMP2.sub[sk][0] - 2);
      try { localStorage.setItem(IK2, JSON.stringify(IMP2)); } catch (e2) { /* full */ }
    }
  }, true);
  function noteShown() {
    const t = now();
    for (const k in IMP) if (t - IMP[k][1] > DAY3) delete IMP[k];
    for (const k in IMP2.ch) if (t - IMP2.ch[k][1] > DAY7) delete IMP2.ch[k];
    for (const k in IMP2.sub) if (t - IMP2.sub[k][1] > DAY7) delete IMP2.sub[k];
    SHOWN.forEach(id => {
      if (OPENED.has(id) || (S.p.prog[id] || 0) > 0) return;
      const x = IMP[id];
      const freshImp = !x || t - x[1] > 30 * 60e3;
      IMP[id] = [x ? (freshImp ? x[0] + 1 : x[0]) : 1, t];
      if (freshImp && typeof vid === 'function') {
        const v = vid(id);
        if (v) {
          const c = IMP2.ch[v.ch]; IMP2.ch[v.ch] = [c ? c[0] + 1 : 1, t];
          const sk = v.g + '/' + v.s, s = IMP2.sub[sk]; IMP2.sub[sk] = [s ? s[0] + 1 : 1, t];
        }
      }
    });
    SHOWN.clear();
    try { localStorage.setItem(IK, JSON.stringify(IMP)); localStorage.setItem(IK2, JSON.stringify(IMP2)); } catch (e) { /* full */ }
  }
  // the list stays in order of fit, but each visit draws differently from the top of it:
  // a video can move up or down by up to one window of places
  const reorder = (list, win) => list.map((v, i) => [v, i + win * (hj(v.id) + impPen(v.id))]).sort((a, b) => a[1] - b[1]).map(x => x[0]);

  // ---------- picks: high-confidence top slots + UCB exploration (never blind top-900 scramble) ----------
  // your taste, worked out once until something you do changes it: what every video is scored against
  const tasteKey7 = () => [S.p.hist.length, S.liked.size, S.p.disliked.length, S.creators.size, S.follow.size, S.subs.size, S.p.hidden.length, S.p.mutedCh.length, typeof progSum === 'function' ? progSum() : 0].join('|');
  const tasteNow = k => { if (k !== PSK) { index(); PST = [taste(), recentWatched()]; PSC = new Map(); PSD = new Set(); PSI = 0; PSK = k; } };
  // Before the first Home of a visit is drawn: every title is read and every video scored here, a few milliseconds at a
  // time, with a pause for your finger between the pieces. All in one go it froze a slow phone for seconds, right when
  // you start tapping.
  window.gtHomePrep = async () => {
    // the pause goes to the back of the line (scheduler.yield goes to the front of it, so a tab you had just tapped waited
    // for all of this). While that tab opens, nothing here runs; while Home is out of sight, it leaves half the time free
    const rest = ms => new Promise(r => setTimeout(r, ms)), turn = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
    const busy = () => { try { return parent !== window && parent.gtTabWait ? parent.gtTabWait('home') : 0; } catch (e) { return 0; } };
    const nap = async () => { let b = busy(); for (let i = 0; b === 2 && i < 120; i++) { await rest(50); b = busy(); } if (b) await rest(12); else await turn(); };
    while (!index(performance.now() + 10)) await nap();
    await nap(); tasteNow(tasteKey7()); await nap();
    while (PSI < V.length || PSD.size === 0) { const end = performance.now() + 10, was = PSD.size; while (PSI < V.length && performance.now() < end) psScore(40); if (PSD.size === was) break; await nap(); }
    // what every shelf asks of every video: is it allowed, how long is it, how old
    for (let i = 0; i < V.length;) { const end = performance.now() + 10; do { const v = V[i++]; if (ok(v) && v.dur) secs(v.dur); if (v.pub) daysAgo(v.pub); } while (i < V.length && ((i & 31) || performance.now() < end)); await nap(); }
    // the Made for you mixes, when it is time for new ones (every 6 hours)
    if (typeof mfyBuild === 'function' && !(S.p.off || []).includes('mfy') && !(S.p.mfy && S.p.mfy.day === mfySlot())) {
      for (let i = 0; i < V.length;) { const end = performance.now() + 10; do mfyTitle(V[i++].t); while (i < V.length && ((i & 31) || performance.now() < end)); await nap(); }
      const b = H6BUILD; H6BUILD = true; try { mfyBuild(); } finally { H6BUILD = b; }
      await nap();
    }
    // "Because you watched ...": how close each one is to the last video you finished
    const w = typeof lastFinished === 'function' && lastFinished();
    if (w) while (!relFill(w, performance.now() + 10)) await nap();
    while (!momentFill(performance.now() + 10)) await nap();   // the row for the time of day
  };
  // genres picked and little watched yet: only those genres, as long as they have enough to show. With nothing to go
  // on, the best of the whole catalog came first, so someone who picked History was met with cooking and repairs
  function mine7(l, n) {
    if (!S.follow.size || S.p.hist.length >= 5) return l;
    const m = l.filter(v => S.follow.has(v.g));
    return m.length >= n ? m : l;
  }
  function pickPool7() {
    const L = LENS.find(l => l[0] === S.len) || LENS[0];
    const tkey = tasteKey7(), key = [HS.s, S.len, tkey, PICKS.map(p => p[0]).join(',')].join('|');
    if (PP && key === ppKey) return PP;
    tasteNow(tkey);
    psScore(Infinity);
    const skip = new Set([...PICKS.map(p => p[0]), ...CONT.map(c => c[0])]);
    let cand = V.filter(v => PSC.has(v) && ok(v) && !skip.has(v.id) && !S.p.disliked.includes(v.id) && (S.p.prog[v.id] || 0) < .9 && secs(v.dur) >= L[2] && secs(v.dur) < L[3]);
    cand = mine7(cand, 24);
    const heroCh = new Set(PICKS.map(p => (vid(p[0]) || {}).ch));
    // creators of the last visit's carousel and picks step aside, so a refresh brings new faces, not the same ones moved down
    const lastCh = new Set([...(HS.prevHeroCh || []), ...(HS.prevPickCh || [])]);
    const rs = v => PSC.get(v) + recB(v, 3.5, 90) - (heroCh.has(v.ch) || lastCh.has(v.ch) ? 4 : 0);
    const young = cand.filter(v => v.pub && daysAgo(v.pub) <= 730);
    const scored = rank(young.length >= 40 ? young : cand, rs, 600);
    // Exploit + wide draw: avoid alternating X <-> Y by drawing across top 180 and deprioritizing previous visit's picks
    const prevP = new Set([...(HS.prevPick || []), ...(HS.prevHero || [])]);
    const freshCand = scored.slice(0, 180).filter(v => !prevP.has(v.id));
    const topPool = freshCand.length >= 16 ? freshCand : scored.slice(0, 180);
    const top = diversify(reorder(topPool, 45), 6, { perCh: 1, perSub: 2, nojit: 1 });
    // Explore: UCB-style bonus for under-explored sub-genres & fresh high-quality creators
    const T = PST ? PST[0] : taste();
    const used = new Set(top.map(v => v.id));
    const exploreCand = scored.slice(12, 600).filter(v => !used.has(v.id) && !prevP.has(v.id) && (T.sub.get(v.g + '/' + v.s) || 0) < 1.2);
    const explore = diversify(reorder(exploreCand, 40), 6, { perCh: 1, perSub: 1, nojit: 1 });
    // Blend: first 6 from wide top draw, then interleave explore slots, then controlled draw from top 420
    const rest = diversify(reorder(scored.slice(0, 420).filter(v => !used.has(v.id)), 90), 36, { perCh: 1, perSub: 2, nojit: 1 });
    const blended = [...top.slice(0, 4), ...explore.slice(0, 2), ...top.slice(4), ...explore.slice(2), ...rest];
    const seenIds = new Set(), finalPool = [];
    for (const v of blended) if (!seenIds.has(v.id)) { seenIds.add(v.id); finalPool.push(v); }
    PP = finalPool.slice(0, 48); ppKey = key;
    return PP;
  }
  pickPool = function () {   // eslint-disable-line no-global-assign
    const heroCh = new Set(PICKS.map(p => (vid(p[0]) || {}).ch));
    const pool = pickPool7().filter(v => !heroCh.has(v.ch));
    const other = H6BUILD ? new Set(SEEN) : new Set([...document.querySelectorAll('#main .vc[data-v]')].filter(e => !e.closest('#picks')).map(e => e.dataset.v));
    return other.size ? pool.filter(v => !other.has(v.id)) : pool;
  };

  // every other shelf on Home (because you watched, outside your genres, ...) draws a little differently too
  const _div = diversify;
  diversify = function (list, n, o = {}) {   // eslint-disable-line no-global-assign
    if (H6BUILD && !o.nojit && list.length > n) {
      list = reorder(list, Math.max(4, Math.min(16, Math.round(n * .9))));
    }
    return _div(list, n, o);
  };

  // ---------- the big carousel: your picks for this visit, not a fixed list ----------
  // kept with the seed, so a new video arriving from YouTube never swaps the carousel under you within a visit
  let heroSeed = null;
  function heroPicks() {
    // following or unfollowing a genre or creator draws the carousel again (it kept the last visit's picks)
    const tk = [...S.follow].sort().join(',') + '|' + S.creators.size + '|' + (S.p.minLen || 0) + '|h3';   // h3: a new person's own genres first
    if (HS.tk !== tk) { HS.hero = []; HS.tk = tk; heroSeed = null; }
    if (heroSeed === HS.s && PICKS.length && !PICKS.some(p => CONT.some(c => c[0] === p[0]))) return;
    heroSeed = HS.s;
    let ids = (HS.hero || []).filter(id => { const v = vid(id); return v && ok(v) && !S.p.disliked.includes(id) && (S.p.prog[id] || 0) < .9 && !CONT.some(c => c[0] === id); });
    if (ids.length < 3) {
      PICKS.splice(0, PICKS.length);   // so the pool may use every video
      PP = null; ppKey = '';
      psScore(Infinity);
      const prevH = new Set(HS.prevHero || []), prevC = new Set(HS.prevHeroCh || []);
      // newer first, but not at the cost of your genres: outside them the bonus is smaller
      const hs = v => PSC.get(v) + recB(v, 4, 90) * (S.follow.size && !S.follow.has(v.g) ? .35 : 1);
      const skipH = new Set(CONT.map(c => c[0]));
      const LIVE_T = /\b(live ?stream|livestream|en vivo|transmisi[oó]n|stream vod|premiere|live now)\b/i;
      const all = mine7(V.filter(v => PSC.has(v) && ok(v) && !LIVE_T.test(v.t || '') && !skipH.has(v.id) && !prevH.has(v.id) && !prevC.has(v.ch) && !S.p.disliked.includes(v.id) && (S.p.prog[v.id] || 0) < .9 && secs(v.dur) >= 240), 14);
      // mostly great videos from creators you don't follow yet (the follow bonus made it all followed creators,
      // which hid the gems), plus a couple from the ones you do: about 2 of 7
      const yng = l => { const y = l.filter(v => v.pub && daysAgo(v.pub) <= 365); return y.length >= 20 ? y : l; };
      const hCand = yng(rank(all.filter(v => !S.creators.has(v.ch)), hs, 160)), fCand = yng(rank(all.filter(v => S.creators.has(v.ch)), hs, 40));
      const pool = reorder(hCand.length >= 10 ? hCand : pickPool7().filter(v => secs(v.dur) >= 240 && !S.creators.has(v.ch)), 75);
      let oth = _div(pool, 7, { perCh: 1, perSub: 1, strict: true, nojit: 1 });
      if (oth.length < 6) oth = _div(pool, 7, { perCh: 1, perSub: 3, strict: true, nojit: 1 });   // one genre has only a few sub-genres
      const fol = fCand.length ? _div(reorder(fCand, 20), 2, { perCh: 1, perSub: 1, strict: true, nojit: 1 }) : [];
      const mix = oth.slice(0, 7 - fol.length);
      fol.forEach((v, k) => mix.splice(Math.min(mix.length, 1 + k * 3), 0, v));   // 2nd and 5th
      ids = mix.map(v => v.id);
      HS.hero = ids; keepSeed();
    }
    if (!ids.length) return;
    PICKS.splice(0, PICKS.length);
    // the label says only what is true: nothing watched and nothing followed is not "from your genres"
    const label = v => S.creators.has(v.ch) ? 'From a creator you follow' : S.p.hist.length ? 'Picked for you' : S.follow.has(v.g) ? 'From your genres' : (v.pub && daysAgo(v.pub) <= 14 ? 'New this week' : 'Today’s pick');
    ids.forEach(id => { const v = vid(id); PICKS.push([id, '', label(v), window.gtPersonalWhy(REASON.get(id) || v.why || '')]); });
    PP = null; ppKey = '';
  }
  // ---------- New since last visit: fresh uploads from followed creators & genres ----------
  function freshStripHTML() {
    // "New in your genres" already does this job; two "new" rows sat on one Home
    if (S.p.order.includes('new') && !S.p.off.includes('new')) return '';
    const fresh = V.filter(v => ok(v) && !v.ext && v.pub && daysAgo(v.pub) <= 7 && (S.creators.has(v.ch) || S.follow.has(v.g)) && (S.p.prog[v.id] || 0) < .1 && !SEEN.has(v.id))
      .sort((a, b) => (S.creators.has(b.ch) - S.creators.has(a.ch)) || b.pub.localeCompare(a.pub));
    const list = _div(fresh, 10, { perCh: 1, perSub: 3 });
    if (list.length < 3) return '';
    return `<section class="sec col">${sh('New this week', { href: '#following', sub: 'Fresh from creators & genres you follow', end: arrows })}<div class="row">${list.map(v => card(v, { noGenre: true })).join('')}</div></section>`;
  }
  // One pass over the finished page, after every shelf has picked on its own:
  //  - a creator shows at most twice across Home's shelves (one creator filled six cards for a new user)
  //  - a video you finished, or watched in the last day, isn't suggested again
  // The carousel and Continue watching are left as they are, and no shelf drops below 4 cards.
  function spread(h) {
    const per = {}, t = now();
    PICKS.forEach(p => { const v = vid(p[0]); if (v) per[v.ch] = 1; });
    const recent = new Set(S.p.hist.filter(x => t - x[1] < 864e5).map(x => x[0]));
    return h.replace(/<section\b[\s\S]*?<\/section>/g, sec => {
      if (/class="hero"|Continue watching|class="sec col homeend"/.test(sec)) return sec;
      const cards = sec.match(/<article class="vc" data-v="[^"]+"[\s\S]*?<\/article>/g);
      if (!cards || cards.length < 2) return sec;
      let left = cards.length;
      for (const c of cards) {
        const id = /data-v="([^"]+)"/.exec(c)[1], v = typeof vid === 'function' && vid(id);
        if (!v) continue;
        const seen = (S.p.prog[id] || 0) >= .9 || recent.has(id), n = per[v.ch] || 0;
        if ((seen || n >= 1) && left > 3) { sec = sec.replace(c, ''); left--; continue; }
        per[v.ch] = n + 1;
      }
      return sec;
    });
  }
  const _home7 = home;
  home = function () {   // eslint-disable-line no-global-assign
    try { heroPicks(); } catch (e) { /* the old picks stay */ }
    let h = _home7();
    const strip = freshStripHTML();
    if (strip) h = h.replace(/(<section class="sec col" aria-labelledby="len-h">)/, strip + '$1');
    h = spread(h).replace(/<footer class="foot col">[\s\S]*?<\/footer>/, '');
    const mm = /<div class="momw">([\s\S]*?<\/section>)<\/div>/.exec(h);
    if (mm) {
      h = h.replace(mm[0], '');
      // right after Continue watching when that shows, else where the shelves start
      const cw = h.search(/<section[^>]*>(?:(?!<section)[\s\S])*?Continue watching/), nx = cw >= 0 ? h.indexOf('<section', cw + 8) : -1;
      const at = nx >= 0 ? nx : ['Genre TV', 'Made for you', 'Playlists to start with', 'New in your genres', 'New uploads'].map(t => h.search(new RegExp('<section[^>]*>(?:(?!<section)[\\s\\S])*?' + t))).find(i => i >= 0);
      h = at >= 0 ? h.slice(0, at) + mm[1] + h.slice(at) : h.replace(/(<section class="sec col homeend")/, mm[1] + '$1');
    }
    // the endless scroll lives in the Feed tab now: Home ends with its shelves and a way into the Feed
    return h.replace(/<p class="col cnt endl">[\s\S]*?<\/p>/, `<section class="sec col homeend"><p><b>That’s Home.</b> The Feed keeps going from here.</p><div class="heb"><a class="btn w" href="feed.html">Open Feed</a><a class="btn g" href="#edit-home">${I('edit')}Edit Home</a></div></section>`);
  };

  // ---------- More for you: Home never ends ----------
  let F = null;
  function feedState() {
    if (F && F.s === HS.s) return F;
    psScore(Infinity);
    const cand = V.filter(v => ok(v) && !S.p.disliked.includes(v.id) && (S.p.prog[v.id] || 0) < .9 && secs(v.dur) >= 61);
    const sc = v => PSC.has(v) ? PSC.get(v) : -1e9 + (v.sig || 0);
    rank(cand, sc);
    F = { s: HS.s, list: reorder(cand, 70), i: 0, defer: [], last: [], shown: [] };
    return F;
  }
  function feedNext(n) {
    const f = feedState(), out = [], taken = new Set(f.shown);
    const fits = v => !taken.has(v.id) && !SEEN.has(v.id) && !f.last.includes(v.ch);
    const take = v => { out.push(v); taken.add(v.id); f.shown.push(v.id); f.last.push(v.ch); if (f.last.length > 10) f.last.shift(); };
    for (let j = 0; j < f.defer.length && out.length < n;) { if (fits(f.defer[j])) take(f.defer.splice(j, 1)[0]); else j++; }
    while (out.length < n && f.i < f.list.length) {
      const v = f.list[f.i++];
      if (taken.has(v.id) || SEEN.has(v.id)) continue;
      if (f.last.includes(v.ch)) { f.defer.push(v); continue; }
      take(v);
    }
    if (!out.length && f.defer.length) { const v = f.defer.shift(); if (!taken.has(v.id)) take(v); }
    return out;
  }
  const fcard = v => card(v, { full: true });
  function feedHTML() {
    const f = feedState();
    let first = f.shown.map(vid).filter(v => v && !SEEN.has(v.id));
    if (!first.length) first = feedNext(12);
    const end = f.i >= f.list.length && !f.defer.length;
    return `<section class="sec col feed7" aria-label="More for you">${sh('More for you')}
      <div class="feed7g" id="feed7">${first.map(fcard).join('')}</div>
      <div class="feed7s" id="feed7s"${end ? ' hidden' : ''}><span class="spin7"></span>Loading more…</div>
      ${end ? `<p class="cnt endl">You’ve seen everything that fits. <a href="#genres">Follow another genre</a> for more.</p>` : ''}</section>`;
  }
  let busy = false;
  function feedMore() {
    const s = document.getElementById('feed7s'), g = document.getElementById('feed7');
    if (!s || !g || busy || s.hidden) return;
    if (s.getBoundingClientRect().top > innerHeight * 2.2) return;
    busy = true;
    requestAnimationFrame(() => {
      const vs = feedNext(12);
      if (vs.length) g.insertAdjacentHTML('beforeend', vs.map(fcard).join(''));
      else { s.hidden = true; s.insertAdjacentHTML('afterend', `<p class="cnt endl">You’ve seen everything that fits. <a href="#genres">Follow another genre</a> for more.</p>`); }
      busy = false;
      if (vs.length) setTimeout(feedMore, 60);
    });
  }
  addEventListener('scroll', feedMore, { passive: true });
  if (io) new MutationObserver(() => { if (!wq) wq = requestAnimationFrame(watchCards); }).observe(document.body, { childList: true, subtree: true });
  addEventListener('resize', feedMore);

  // ---------- the carousel goes round: a copy of the last slide sits before the first and a copy of the first after the last;
  // landing on a copy jumps (unseen) to the real slide, so swiping or auto-play never meets an end ----------
  const _heroStart = heroStart;
  const jump = (t, k) => { const st = t.style.scrollSnapType; t.style.scrollSnapType = 'none'; t.style.scrollBehavior = 'auto'; t.scrollLeft = k * t.clientWidth; t.offsetWidth; t.style.scrollSnapType = st === 'none' ? 'none' : ''; t.style.scrollBehavior = ''; };
  // Home redraws itself as data arrives: the carousel keeps its slide and its timer across redraws of the same picks
  // (each redraw used to send it back to slide 1 and restart the 8 s wait, so it never moved on)
  let heroKeep = { seed: null, i: 0, n: 0 }, heroAt = 0;
  const noHover = matchMedia('(hover: none)').matches;   // after a tap, :hover stays stuck on Android
  heroStart = function () {   // eslint-disable-line no-global-assign
    _heroStart();
    const t = document.getElementById('ht'); if (!t || t._loop) return;
    const sl = [...t.children], n = sl.length; if (n < 2) return;
    t._loop = n;
    const keepI = heroKeep.seed === HS.s && heroKeep.n === n ? heroKeep.i : 0;
    const copy = (el, k) => { const c = el.cloneNode(true); c.dataset.copy = k; c.setAttribute('aria-hidden', 'true'); c.inert = true; c.querySelectorAll('a,button').forEach(x => x.tabIndex = -1); return c; };
    t.insertBefore(copy(sl[n - 1], 'l'), sl[0]); t.appendChild(copy(sl[0], 'f'));
    hi = keepI; jump(t, keepI + 1); dotsTo(keepI); heroKeep = { seed: HS.s, i: keepI, n };
    // if the carousel's width settles after this (fonts, a scrollbar going away), keep the slide lined up:
    // a sliver of the previous slide showed at the left edge
    if ('ResizeObserver' in window) { let lw = t.clientWidth; new ResizeObserver(() => { if (t.clientWidth !== lw) { lw = t.clientWidth; if (lw >= 40) jump(t, hi + 1); } }).observe(t); }
    // on a phone the carousel follows the finger itself: past 18% of the width, or a flick, is the next slide;
    // less springs back. The browser keeps vertical scrolling (touch-action: pan-y), so the page scrolls as usual.
    if (matchMedia('(pointer: coarse)').matches) {
      t.style.scrollSnapType = 'none'; t.style.touchAction = 'pan-y'; t.style.overflowX = 'hidden';
      let x0 = 0, y0 = 0, t0 = 0, base = 0, lock = '', dx = 0, trail = [];
      t.addEventListener('touchstart', e => { if (e.touches.length !== 1) { lock = 'n'; return; } x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = performance.now(); base = t.scrollLeft; lock = ''; dx = 0; trail = [[t0, 0]]; t.style.scrollBehavior = 'auto'; }, { passive: true });
      t.addEventListener('touchmove', e => {
        if (lock === 'n' || lock === 'y') return;
        const mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
        if (!lock) { if (Math.abs(mx) < 8 && Math.abs(my) < 8) return; lock = Math.abs(mx) > Math.abs(my) ? 'x' : 'y'; if (lock === 'y') return; }
        dx = mx; t.scrollLeft = base - dx;
        const now = performance.now(); trail.push([now, mx]); while (trail.length > 2 && now - trail[0][0] > 100) trail.shift();
      }, { passive: true });
      const release = () => {
        if (lock !== 'x') { lock = ''; return; }
        lock = ''; t.style.scrollBehavior = '';
        const w = t.clientWidth || 1, k0 = Math.round(base / w), a = trail[0], b = trail[trail.length - 1], v = (b[1] - a[1]) / Math.max(16, b[0] - a[0]);
        let k = k0; if (dx < -w * .18 || (v < -.3 && dx < -12)) k = k0 + 1; else if (dx > w * .18 || (v > .3 && dx > 12)) k = k0 - 1;
        k = Math.max(0, Math.min(t._loop + 1, k));
        t.scrollTo({ left: k * w, behavior: 'smooth' });
      };
      t.addEventListener('touchend', release, { passive: true });
      t.addEventListener('touchcancel', release, { passive: true });
    }
    // auto-advance never fights your thumb: it waits 15 s after you last touched the carousel
    if (heroT) {
      clearInterval(heroT);
      if (!heroAt || heroKeep.i !== keepI) heroAt = Date.now() + 10000;
      const touched = () => { heroAt = Math.max(heroAt, Date.now() + 15000); };
      ['touchstart', 'pointerdown', 'wheel'].forEach(ev => t.addEventListener(ev, touched, { passive: true }));
      heroT = setInterval(() => {
        if (document.hidden || !t.isConnected) return;
        if (!noHover && t.matches(':hover')) { heroAt = Math.max(heroAt, Date.now() + 2000); return; }
        if (Date.now() >= heroAt) { heroAt = Date.now() + 10000; heroGo(hi + 1); }
      }, 1000);
    }
  };
  heroSync = function () {   // eslint-disable-line no-global-assign
    const t = document.getElementById('ht'); if (!t) return;
    // while the app opens the carousel can have no width yet: its position then reads as "swiped back to the copy of
    // the last slide", which jumped to the last pick and back to the first as Home redrew (the top video flipped)
    if (t.clientWidth < 40) return;
    const w = t.clientWidth, n = t._loop;
    if (!n) { const i = Math.round(t.scrollLeft / w); if (i === hi && t._init) return; hi = i; t._init = 1; dotsTo(i); return; }
    let k = Math.round(t.scrollLeft / w);
    if (k <= 0) { k = n; jump(t, k); } else if (k >= n + 1) { k = 1; jump(t, k); }
    hi = k - 1; dotsTo(hi); heroKeep = { seed: HS.s, i: hi, n };
  };
  heroGo = function (i) {   // eslint-disable-line no-global-assign
    const t = document.getElementById('ht'); if (!t) return;
    const n = t._loop, smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    if (!n) { const m = PICKS.length || 1; hi = ((i % m) + m) % m; dotsTo(hi); t.scrollTo({ left: hi * t.clientWidth, behavior: smooth }); return; }
    // from the last slide, "next" goes on to the copy of the first (and from the first, "back" to the copy of the last)
    const k = Math.max(0, Math.min(n + 1, i + 1));
    dotsTo(((i % n) + n) % n);
    t.scrollTo({ left: k * t.clientWidth, behavior: smooth });
  };
  addEventListener('resize', () => { const t = document.getElementById('ht'); if (t && t._loop) jump(t, hi + 1); });

  // ---------- pull down at the top for a fresh Home ----------
  const pull = document.createElement('div');
  pull.className = 'pull7'; pull.setAttribute('aria-hidden', 'true');
  pull.innerHTML = '<span class="ring7"></span>';
  // every route redraws <body>, so the ring is put back whenever a pull starts
  const attach = () => { if (!pull.isConnected) document.body.appendChild(pull); };
  // a pull is a downward drag that starts at the very top; a sideways drag (the carousel, a shelf) is never a pull
  let y0 = null, x0 = 0, dy = 0, armed = false, dir = '', lostT = 0;
  const blocked = () => !isHome() || document.querySelector('.sheet.on,.sheet[open],dialog[open],#gtsnap,.menu.on,[role=menu]:not([hidden])');
  const reset = () => { pull.style.transform = ''; pull.style.opacity = ''; pull.classList.remove('on', 'arm'); };
  addEventListener('touchstart', e => {
    if (e.touches.length !== 1 || scrollY > 2 || blocked() || e.target.closest('input,textarea,select,[contenteditable]')) { y0 = null; return; }
    y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dy = 0; armed = false; dir = '';
    attach();
  }, { passive: true });
  addEventListener('touchmove', e => {
    if (y0 == null) return;
    if (e.touches.length !== 1) { y0 = null; reset(); return; }
    const mx = e.touches[0].clientX - x0; dy = e.touches[0].clientY - y0;
    if (!dir && Math.abs(mx) + Math.abs(dy) > 10) dir = Math.abs(dy) > Math.abs(mx) * 1.2 && dy > 0 ? 'v' : 'x';
    if (dir === 'x') { y0 = null; reset(); return; }
    if (dir !== 'v' || dy <= 0 || scrollY > 2) { reset(); return; }
    const d = Math.min(110, dy * .5);
    pull.classList.add('on');
    pull.style.transform = `translate(-50%, ${d}px) rotate(${d * 4}deg)`;
    pull.style.opacity = String(Math.min(1, d / 50));
    const a = d > 62;
    if (a !== armed) { armed = a; pull.classList.toggle('arm', a); if (a) try { navigator.vibrate && navigator.vibrate(8); } catch (err) { /* not allowed */ } }
    // if the phone keeps the release to itself, an armed pull still refreshes once the finger has stopped
    clearTimeout(lostT); if (armed) lostT = setTimeout(() => { if (y0 != null && armed) { y0 = null; refresh(); } }, 700);
  }, { passive: true });
  const end = () => {
    clearTimeout(lostT);
    if (y0 == null) return;
    y0 = null;
    if (armed) refresh(); else reset();
  };
  addEventListener('touchend', end, { passive: true });
  addEventListener('touchcancel', () => { if (y0 != null && armed) { y0 = null; refresh(); } else { y0 = null; reset(); } }, { passive: true });
  function refresh() {
    attach();
    pull.classList.add('spin'); pull.style.transform = 'translate(-50%, 64px)';
    try { noteShown(); } catch (e) { /* keep going */ }
    const prevHero = (HS.hero || []).slice(), prevPick = (PP || []).slice(0, 12).map(v => v.id);
    // the last three visits' creators, so refreshes don't swing back and forth between two sets
    const prevHeroCh = [...new Set(prevHero.map(id => (vid(id) || {}).ch).filter(Boolean).concat(HS.prevHeroCh || []))].slice(0, 21);
    const prevPickCh = [...new Set((PP || []).slice(0, 8).map(v => v.ch).concat(HS.prevPickCh || []))].slice(0, 16);
    HS = { s: Math.random(), at: now(), prevHero, prevPick, prevHeroCh, prevPickCh }; keepSeed();
    PICKS.splice(0, PICKS.length); PP = null; ppKey = ''; F = null; heroSeed = null;
    setTimeout(() => {
      try { rerender(); } catch (e) { /* keep the page */ }
      scrollTo(0, 0);
      if (typeof window.gtLiveRun === 'function') window.gtLiveRun(true);
      setTimeout(() => { pull.classList.remove('spin', 'on', 'arm'); pull.style.transform = ''; pull.style.opacity = ''; }, 350);
    }, 60);
  }
  window.gtHomeRefresh = refresh;
  window.gtResetFeed = () => {
    PP = null; ppKey = ''; PSK = ''; PSD = new Set(); PSI = 0;
    F = null; heroSeed = null; HS.hero = []; PICKS.splice(0, PICKS.length);
  };
  addEventListener('pagehide', () => { if (isHome()) try { noteShown(); } catch (e) { /* storage */ } });

  // ---------- cards: the line above the channel only when it is about you ----------
  const _card7 = card;
  card = function (v, o = {}) {   // eslint-disable-line no-global-assign
    if (o.why) { const r = window.gtPersonalWhy(o.reason || v.why || ''); o = Object.assign({}, o, r ? { reason: r } : { why: false }); }
    return _card7(v, o);
  };
  // ---------- a row for the time of day, only at four times ----------
  //  8-11 am  something calm and simple to learn from      1-3 pm  lunch: something you like
  //  8-10 pm  dinner: something you like                    12-2 am  late night: a rabbit hole to fall into
  // Any other time there is no such row. It sits right after Continue watching.
  const CALM_S = /^(physics|biology|maths|earth|chemistry|nature|world|philosophy|psychology|craft|theory|ancient|medieval|tech-history|food-history|houseplants|garden|travel|wild|baking|food-science|design|design-essays)$/;
  const HOLE_S = /^(mystery|internet|folklore|film|media|ancient|medieval|modern|tech-history|retro|speedrun|game-design|people|society|physics|psychology|stories)$/;
  const HOLE_T = /\b(rabbit hole|strange|stranger|mystery|mysteries|bizarre|unsolved|weird|forgotten|lost|secret|hidden|deep dive|the (story|history|rise|fall) of|how .{3,40} (became|happened|works)|why .{3,60}\?|what happened|iceberg)\b/i;
  const LOUD_T = /\b(insane|shocking|worst|destroyed|exposed|war|murder|killer|horror|scariest|disturbing)\b/i;
  function momentNow() {
    const h = new Date().getHours();
    if (h >= 8 && h < 11) return { k: 'morning', name: 'Good morning. Something calm to learn from', sub: 'Simple, unhurried, 8 to 25 minutes', lo: 8, hi: 25 };
    if (h >= 13 && h < 15) return { k: 'lunch', name: 'Lunch break? Something you’ll enjoy', sub: 'From what you like, 10 to 30 minutes', lo: 10, hi: 30 };
    if (h >= 20 && h < 22) return { k: 'dinner', name: 'Dinner time? Something you’ll enjoy', sub: 'From what you like, 15 to 40 minutes', lo: 15, hi: 40 };
    if (h >= 0 && h < 2) return { k: 'night', name: 'Still up? Fall down a rabbit hole', sub: 'Strange stories, deep dives, things you won’t stop thinking about', lo: 18, hi: 120 };
    return null;
  }
  // how well each video of the right length fits the moment, kept until your taste or the row changes (until: as relFill)
  let MSC = { key: '', m: null, i: 0 };
  function momentFill(until) {
    const m = momentNow(); if (!m) return true;
    index(); const T = taste(), key = m.k + '|' + HS.s + '|' + tasteKey7();
    if (MSC.key !== key || MSC.i > V.length) MSC = { key, m: new Map(), i: 0 };
    const like = v => Math.max(-3, Math.min(3, T.sub.get(v.g + '/' + v.s) || 0)) + (S.follow.has(v.g) ? 1.5 : 0) + (S.creators.has(v.ch) ? 1.5 : 0);
    const sc = v => {
      let x = v.sig / 3 + hj(v.id) * 1.2 + recB(v, .6, 120);
      if (m.k === 'morning') x += .5 * like(v) + (CALM_S.test(v.s || '') ? 1.6 : -1) - (LOUD_T.test(v.t) ? 3 : 0);
      else if (m.k === 'night') x += .5 * like(v) + (HOLE_S.test(v.s || '') ? 1.2 : 0) + (HOLE_T.test(v.t) ? 1.8 : 0) + (secs(v.dur) >= 1800 ? .5 : 0);
      else x += 1.2 * like(v);
      return x;
    };
    for (; MSC.i < V.length; MSC.i++) {
      if (until && !(MSC.i & 31) && performance.now() > until) return false;
      const v = V[MSC.i]; if (!v.ext && secs(v.dur) >= m.lo * 60 && secs(v.dur) <= m.hi * 60) MSC.m.set(v, sc(v));
    }
    return true;
  }
  momentShelf = function (SEEN2) {   // eslint-disable-line no-global-assign
    const m = momentNow(); if (!m) return '';
    momentFill();
    const inMfy = new Set(typeof mfyBuild === 'function' ? mfyBuild().flatMap(L => L.ids) : []);
    const pool = V.filter(v => MSC.m.has(v) && ok(v) && !seen(v.id) && !(S.p.prog[v.id] > .05) && !(SEEN2 && SEEN2.has(v.id)) && !inMfy.has(v.id) && !isSlopVideo(v));
    const vs = _div(rank(pool, v => MSC.m.get(v), 300), 4, { perCh: 1, perSub: 1, strict: true, nojit: 1 });
    if (SEEN2) vs.forEach(v => SEEN2.add(v.id));
    return vs.length ? `<div class="momw">${row(m.name, vs.map(v => card(v, { full: true })).join(''), { sub: m.sub })}</div>` : '';
  };

  // ---------- New in your genres: still newest first, but a fresh draw each visit ----------
  // (it showed the same 26 videos in the same order after every refresh). Anything from the last 2 days always shows;
  // the rest is drawn from the newest upload of up to 48 creators, then put back in date order.
  newItems = function () {   // eslint-disable-line no-global-assign
    const gs = S.ng === 'all' ? (S.follow.size ? GENRES.filter(g => S.follow.has(g.id)).map(g => g.id) : GENRES.map(g => g.id)) : [S.ng];
    const byDate = (a, b) => b.pub < a.pub ? -1 : b.pub > a.pub ? 1 : 0;
    // catalog creators, and channels found on YouTube only once you follow or have watched them: the live search's
    // quick check let AI-voice farms through ("Peasant Tales", "BookSpokify"); AI-made and bait titles never
    const watchedCh = new Set(), gAff = new Map();
    for (const [id] of (S.p.hist || []).slice(0, 300)) { const w = vid(id); if (!w) continue; watchedCh.add(w.ch); gAff.set(w.g, (gAff.get(w.g) || 0) + 1); gAff.set(w.g + '/' + w.s, (gAff.get(w.g + '/' + w.s) || 0) + 1); }
    const AIT = /\b(ai[- ](generated|made|voice\w*|narrat\w*|story|stories)|made with ai|chat ?gpt|study once|full course 20\d\d|give me \d+ minutes)\b/i;
    const known = v => !v.disc || S.creators.has(v.ch) || watchedCh.has(v.ch);
    const late = V.filter(v => v.pub && !v.ext && daysAgo(v.pub) <= 60 && !SEEN.has(v.id) && ok(v) && known(v) && !AIT.test(v.t || ''));
    const all = [].concat(...gs.map(gid => late.filter(v => inG(v, gid)))).sort(byDate);
    const pool = [], chs = new Set();
    for (const v of all) { if (chs.has(v.ch)) continue; chs.add(v.ch); pool.push(v); if (pool.length >= 48) break; }
    // what you watch comes first (its genre, more so its sub-genre, most of all its creator), then a fresh draw
    const taste = v => Math.log1p(gAff.get(v.g) || 0) * .6 + Math.log1p(gAff.get(v.g + '/' + v.s) || 0) + (watchedCh.has(v.ch) || S.creators.has(v.ch) ? 1.5 : 0);
    const fresh = pool.filter(v => daysAgo(v.pub) <= 2).sort((a, b) => taste(b) - taste(a)).slice(0, 8);
    const rest = pool.filter(v => daysAgo(v.pub) > 2).sort((a, b) => (taste(b) - taste(a)) + (hj(a.id) + impPen(a.id) - hj(b.id) - impPen(b.id)));
    const out = fresh.concat(rest).slice(0, 16).sort(byDate);
    out.forEach(v => SEEN.add(v.id));
    return out;
  };

  const css = document.createElement('style');
  css.textContent = `
html,body{overscroll-behavior-y:none}
.pull7{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 6px);z-index:2147483000;width:38px;height:38px;margin-top:-44px;border-radius:50%;background:#272727;box-shadow:0 2px 10px rgba(0,0,0,.5);display:grid;place-items:center;opacity:0;transform:translate(-50%,0);transition:opacity .15s;pointer-events:none}
.pull7.on{transition:none}.pull7.spin{transition:transform .2s;opacity:1}
.ring7{width:18px;height:18px;border-radius:50%;border:2.5px solid #aaa;border-top-color:transparent}
.pull7.arm .ring7,.pull7.spin .ring7{border-color:#fff;border-top-color:transparent}
.pull7.spin .ring7{animation:spin7 .7s linear infinite}
@keyframes spin7{to{transform:rotate(360deg)}}
.homeend{display:flex;flex-direction:column;align-items:center;gap:12px;padding:8px 0 28px;color:var(--muted,#b4b4b4);font-size:13px}
.homeend .btn{height:34px;padding:0 18px;border-radius:849px;background:#fff;color:#000;font-weight:600;display:inline-flex;align-items:center}
.feed7g{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:28px 16px}
.feed7g .vc{display:block}
.feed7s{display:flex;align-items:center;justify-content:center;gap:10px;padding:26px 0;color:var(--mute,#aaa);font-size:13px}
.spin7{width:16px;height:16px;border-radius:50%;border:2px solid #666;border-top-color:transparent;animation:spin7 .8s linear infinite}
@media (max-width:700px){
  .feed7g{grid-template-columns:1fr;gap:22px;margin-inline:calc(-1*var(--m))}
  .feed7g .vc{display:block}
  .feed7g .vc .th{border-radius:0}
  .feed7g .vc .vm{padding:10px var(--m) 0}
  .feed7g .vm h3{font-size:15px;line-height:20px}
  .feed7g .vm p{font-size:12px;line-height:16px}
}`;
  document.head.appendChild(css);
})();
// the carousel: tapping the picture or the title plays it, like the Play button (a swipe scrolls and sends no tap)
document.addEventListener('click', e => {
  const t = e.target.closest('.hs .art, .hs h2'); if (!t) return;
  const p = t.closest('.hs').querySelector('.bt a.btn.w'); if (p) { e.preventDefault(); p.click(); }
});
