'use strict';
/* Feed: the endless scroll (the Feed tab). Home keeps its shelves; this is the page that never runs out.
   Signed in to YouTube (optional, Google's own page, the session stays on the phone): your own YouTube home feed
   leads, slop-checked, with a deep cut from the catalog about one in five. Not signed in: what YouTube suggests next
   to what you watched, new uploads from channels you follow, fresh videos found by searching your sub-genres, and deep cuts.
   Where videos come from, best first:
   - YouTube's own "people who watched this also watched" for what you watched lately (/api/related), slop-checked;
   - new uploads from channels you follow and channels you watch (RSS);
   - the catalog, ranked by the channels, sub-genres and genres you actually watch (not by title words);
   - about one in ten from outside your usual genres.
   It mixes them so no creator, sub-genre or topic repeats back to back, reacts to the video you just watched,
   gives new picks on every pull, and puts a row of Shorts (within the daily limit) after every few videos. */
(() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const P = {
    more: '<circle cx="12" cy="5.5" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="18.5" r="1.5" fill="currentColor" stroke="none"/>',
    mute: '<path d="M11 5 6.5 9H3v6h3.5L11 19z"/><path d="m22 9-6 6M16 9l6 6"/>',
    no: '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>',
    less: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12h8"/>',
    later: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    share: '<path d="M14 5l6 6-6 6"/><path d="M20 11H10a6 6 0 0 0-6 6v2"/>',
    why: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6v.4"/>',
    link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
    shield: '<path d="M12 3.5 5 6v5.5c0 4.4 3 7.6 7 9 4-1.4 7-4.6 7-9V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
    spark: '<path d="M12 4v4M12 16v4M4 12h4M16 12h4M6.5 6.5l2.5 2.5M15 15l2.5 2.5M6.5 17.5 9 15M15 9l2.5-2.5"/>',
    grid: '<path d="M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>'
  };
  const I = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[k]}</svg>`;

  // ---------- the library this phone keeps (shared with every page) ----------
  let ST = {};
  try { ST = JSON.parse(localStorage.getItem('gt.app.v1')) || {}; } catch (e) { /* new */ }
  ST.hist = ST.hist || []; ST.fol = ST.fol || []; ST.gfol = ST.gfol || []; ST.sfol = ST.sfol || []; ST.mut = ST.mut || []; ST.mutW = ST.mutW || [];
  ST.ni = ST.ni || []; ST.later = ST.later || []; ST.vx = ST.vx || {}; ST.set = ST.set || {};
  const saveST = () => {
    // another page may have changed the library since this one loaded: merge only what the Feed changes
    let cur = null; try { cur = JSON.parse(localStorage.getItem('gt.app.v1')); } catch (e) { /* none */ }
    const o = cur && cur.v === 2 ? cur : ST;
    o.ni = [...new Set([...(o.ni || []), ...ST.ni])].filter(id => !UNNI.has(id)); o.later = ST.later; o.vx = Object.assign(o.vx || {}, ST.vx);
    try { gtStore.set('gt.app.v1', JSON.stringify(o)); } catch (e) { /* full */ }
  };
  const UNNI = new Set();
  // the Feed's own memory: what you scrolled past, channels you want less of
  const FK = 'gt.feed.v1';
  let FS = {}; try { FS = JSON.parse(localStorage.getItem(FK)) || {}; } catch (e) { /* new */ }
  FS.imp = FS.imp || {}; FS.less = FS.less || {};
  for (const [k, v] of Object.entries(FS.imp)) if (!Array.isArray(v) || Date.now() - v[1] > 14 * 864e5) delete FS.imp[k];
  let fsT = 0; const saveFS = () => { clearTimeout(fsT); fsT = setTimeout(() => { try { gtStore.set(FK, JSON.stringify(FS)); } catch (e) { /* full */ } }, 600); };

  // ---------- the catalog ----------
  const CH = PD.ch, GEN = {}, SUB = {};
  PD.genres.forEach(g => { GEN[g.id] = g; (g.subs || []).forEach(s => { SUB[s.id] = { n: s.n, g: g.id }; }); });
  const CHI = {}; CH.forEach(c => { CHI[c.id] = c; });
  const VX = new Map();
  for (const r of PD.v) { const c = CH[r[2]]; if (c) VX.set(r[0], { id: r[0], t: r[1], cid: c.id, ch: c.n, av: c.av, dur: r[3], views: r[4], pub: r[5], s: r[6], g: c.g, cat: 1 }); }
  const meta = id => VX.get(id) || ST.vx[id] || null;
  const DENY = window.GT_DENY || new Set(), FLAG = window.GT_FLAG || new Map();

  // ---------- what you watch ----------
  const hist = ST.hist.filter(h => h && h.id).sort((a, b) => (b.at || 0) - (a.at || 0));
  const WATCHED = new Set(hist.filter(h => (h.p || 0) > .6).map(h => h.id));
  const chA = {}, subA = {}, gA = {};
  hist.slice(0, 300).forEach(h => {
    const v = meta(h.id); if (!v) return;
    const age = Math.max(0, (Date.now() - (h.at || Date.now())) / 864e5), w = Math.exp(-age / 30) * (.3 + .7 * Math.min(1, h.p || 0));
    if (v.cid) chA[v.cid] = (chA[v.cid] || 0) + w;
    if (v.s) subA[v.s] = (subA[v.s] || 0) + w;
    if (v.g) gA[v.g] = (gA[v.g] || 0) + w;
  });
  ST.fol.forEach(c => { chA[c] = (chA[c] || 0) + 1.5; const k = CHI[c]; if (k) gA[k.g] = (gA[k.g] || 0) + .4; });
  ST.gfol.forEach(g => { gA[g] = (gA[g] || 0) + 1; });
  ST.sfol.forEach(x => { const s = String(x).split('/').pop(); subA[s] = (subA[s] || 0) + 1; });
  // likes and dislikes on the watch page: a like pulls its creator and sub-genre closer, a dislike pushes them back
  // a dislike hides that one video; the creator or the topic only move when you said that was the reason
  const LK = ST.likes || {}, DR = ST.disr || {}, DISLIKED = new Set();
  for (const [id, l] of Object.entries(LK)) {
    if (l < 0) DISLIKED.add(id);
    const v = meta(id); if (!v || !l) continue;
    if (l > 0) { if (v.cid) chA[v.cid] = (chA[v.cid] || 0) + 1; if (v.s) subA[v.s] = (subA[v.s] || 0) + .5; if (v.g) gA[v.g] = (gA[v.g] || 0) + .3; continue; }
    if (DR[id] === 'creator' && v.cid) chA[v.cid] = (chA[v.cid] || 0) - 3;
    if (DR[id] === 'topic' && v.s) subA[v.s] = (subA[v.s] || 0) - 1.5;
    if (DR[id] === 'bait' && v.cid) chA[v.cid] = (chA[v.cid] || 0) - .8;
  }
  for (const c in FS.less) chA[c] = (chA[c] || 0) - 6;
  const FOL = new Set(ST.fol), MUT = new Set(ST.mut);
  const mutRe = ST.mutW.filter(Boolean).map(w => new RegExp('(^|[^\\p{L}\\p{N}])' + String(w).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(s|es)?(?=$|[^\\p{L}\\p{N}])', 'iu'));
  const NI = new Set(ST.ni);
  // shouting titles, drama and gambling stay out, wherever a video comes from ("HOW IS THIS LEGAL?", "it scared me",
  // "Dream Needs To Stop Lying", "Rainbet Might Sue Me")
  const BAITW = /\b(won'?t believe|scared me|how is this legal|insane|shocking|gone wrong|you need to see|must watch|mind[- ]?blowing|terrifying|i can'?t believe|this changes everything|nobody talks about|stop doing this)\b/i;
  const DRAMA = /\b(drama|exposed|lying|lied|sue[sd]? me|might sue|beef with|cancell?ed|apology video|rainbet|stake\.com|gambl\w*|casino|betting)\b/i;
  const baitOf = t => { t = String(t || ''); const w = t.match(/[A-Za-z]{3,}/g) || []; const caps = w.filter(x => x === x.toUpperCase()).length / Math.max(1, w.length); return Math.min(1, caps * 1.5 + (BAITW.test(t) ? .5 : 0) + ((t.match(/\p{Extended_Pictographic}/gu) || []).length * .3)); };
  // background-music mixes and AI-made videos are filler, whatever channel posts them
  // AI-made is slop for everyone. Music mixes and exam coaching are not slop, just not for most people: hidden until
  // you've watched one (a quarter or more), then shown like anything else you watch
  const AIMADE = /\b(i used ai|ai[- ](generated|made|music|song|cover|voice\w*|narrat\w*|story|stories)|made with ai)\b/i;
  // live streams and premieres are not the Feed's (the laptop's Feed kept them out first)
  const LIVE_T = /\b(live ?stream|livestream|en vivo|transmisi[oó]n|stream vod|premiere|live now)\b/i;
  const MIXES = /\b(background music|lo-?fi|study music|relaxing music|sleep music|music for (work|study|sleep|focus)|(piano|guitar|jazz|ambient|chill) mix|mix \| )/i;
  const EXAM = /\b(neet|jee( main| advanced)?|upsc|cbse|icse|class 1[0-2]|one shot|boards? 20\d\d)\b/i;
  const INTO = {};
  const into = (k, rx) => { if (k in INTO) return INTO[k]; try { const P = new Map((ST.hist || []).map(h => [h.id, h.p])); return (INTO[k] = Object.values(ST.vx || {}).some(v => rx.test(v.t || '') && (P.get(v.id) || 0) >= .25)); } catch (e) { return (INTO[k] = false); } };
  const filler = t => AIMADE.test(t) || (MIXES.test(t) && !into('mix', MIXES)) || (EXAM.test(t) && !into('exam', EXAM));
  const isBait = v => BAITW.test(v.t || '') || DRAMA.test(v.t || '') || LIVE_T.test(v.t || '') || filler(v.t || '') || Math.max(v.bait || 0, baitOf(v.t)) >= .6;
  // Shorts: no prank skits and no ads (10 of 40 were Just For Laughs Gags; two were ads tagged #ad)
  const SHORT_SLOP = /\b(prank|pranks|pranked|gags|just for laughs|caught cheating|cheating on|2nd family|second family|sponsored|paid partnership|treat yourself|link in bio|use code|giveaway)\b|(^|\s)#(ad|ads|sponsored|partner)\b/i;
  const shortBad = v => SHORT_SLOP.test((v.t || '') + ' ' + (v.ch || '')) || isBait(v);
  // what the Feed already showed you stays away for 3 days, across refreshes and visits
  FS.seen = FS.seen || {}; for (const k in FS.seen) if (Date.now() - FS.seen[k] > 3 * 864e5) delete FS.seen[k];
  FS.shs = FS.shs || {}; for (const k in FS.shs) if (Date.now() - FS.shs[k] > 6 * 36e5) delete FS.shs[k];   // offered Shorts come back after 6 hours (2 days emptied the pool)
  const blocked = v => !v || !v.id || NI.has(v.id) || DISLIKED.has(v.id) || MUT.has(v.cid) || DENY.has(v.cid) || (FLAG.has(v.cid) && !FOL.has(v.cid)) || mutRe.some(r => r.test(v.t || '')) || (FS.imp[v.id] && FS.imp[v.id][0] >= 3) || isBait(v);

  // ---------- topic words, so the same subject never comes twice in a row ----------
  const STOP = new Set('the and for with from that this what why how who you your are was were has have had not but its into over about after before when than then them they their there here just more most very will can all out one two new old part full video official episode explained history story vs'.split(' '));
  const words = t => (String(t || '').toLowerCase().match(/\p{L}[\p{L}\p{N}']+/gu) || []).filter(w => w.length > 2 && !STOP.has(w));
  const topics = t => { const w = words(t); return new Set(w.slice(1).map((b, i) => w[i] + ' ' + b)); };

  // ---------- formatting ----------
  const fN = n => !n ? '' : n >= 1e9 ? (n / 1e9).toFixed(1).replace('.0', '') + 'B' : n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace('.0', '') + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : '' + n;
  const dur = s => { if (!s) return ''; s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
  const ago = v => {
    if (v.ago) return v.ago;
    if (v.at && Date.now() - v.at < 864e5) { const m = Math.max(1, Math.round((Date.now() - v.at) / 6e4)); return m < 60 ? m + (m === 1 ? ' minute ago' : ' minutes ago') : Math.round(m / 60) + (Math.round(m / 60) === 1 ? ' hour ago' : ' hours ago'); }
    if (!v.pub) return '';
    const d = Math.round((Date.now() - new Date(String(v.pub).slice(0, 10) + 'T12:00:00')) / 864e5);
    return d <= 0 ? 'today' : d < 14 ? d + (d === 1 ? ' day ago' : ' days ago') : d < 30 ? Math.floor(d / 7) + ' weeks ago' : d < 365 ? (d < 60 ? '1 month ago' : Math.floor(d / 30) + ' months ago') : (d < 730 ? '1 year ago' : Math.floor(d / 365) + ' years ago');
  };
  const days = v => v.at ? (Date.now() - v.at) / 864e5 : v.pub ? (Date.now() - new Date(String(v.pub).slice(0, 10) + 'T12:00:00')) / 864e5 : 9999;
  const place = v => { const s = SUB[v.s], g = GEN[v.g || (s && s.g)]; return g ? g.n + (s ? ' › ' + s.n : '') : ''; };
  const j = (u, ms = 12000) => Promise.race([fetch(u).then(r => r.ok ? r.json() : Promise.reject(r.status)), new Promise((_, no) => setTimeout(() => no('slow'), ms))]);

  // ---------- candidate pools ----------
  // one stream of random numbers per refresh, so a pull gives a new order
  const mk = sd => { let x = Math.floor(sd * 2147483646) + 1; return () => (x = x * 16807 % 2147483647) / 2147483647; };
  let seed = Math.random(), rand = mk(seed);
  const reseed = () => { seed = Math.random(); rand = mk(seed); };
  const KS = ['Y', 'R', 'N', 'G', 'C', 'E'];
  const POOL = { Y: [], R: [], N: [], G: [], C: [], E: [] }, SH = [];
  const IN = new Set();   // in a pool already
  // the eight genres added after launch have a thinner, less sure catalogue: they come up about one time in four,
  // unless you follow the genre, watch it a fair amount, or watch the creator
  // genres added later, with weaker creators on average: close to none unless you follow or clearly watch one (comedy is fine)
  const LATE = new Set(['art', 'health', 'money', 'learn', 'home', 'cars', 'animals']);
  const intoG = g => (gA[g] || 0) >= 1.2 || ST.gfol.includes(g);
  const hashId = id => { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0; return Math.abs(h); };
  const hush = v => { const g = v.g || (SUB[v.s] || {}).g || (CHI[v.cid] || {}).g; return !!g && LATE.has(g) && !intoG(g) && !((chA[v.cid] || 0) > .5) && !FOL.has(v.cid); };
  const add = (k, v) => { if (!v || !v.id || IN.has(v.id) || WATCHED.has(v.id) || FS.seen[v.id] || blocked(v)) return; if (hush(v) && hashId(v.id) % 25) return; if (AIL[v.id] === 'Made with AI') return; IN.add(v.id); POOL[k].push(v); if (!CHI[v.cid] && !FOL.has(v.cid) && !(v.id in AIL)) ailQ(v.id); };
  // YouTube's own "Made with AI" label, for videos from outside the catalog (related, searches, your YouTube feed):
  // asked a few at a time; a labelled one leaves the pools, and the Feed if it is already there
  const AIL = (() => { try { return JSON.parse(localStorage.getItem('gt.ail') || '{}') || {}; } catch (e) { return {}; } })(), AILQ = new Set(); let ailT = 0;
  function ailQ(id) { AILQ.add(id); clearTimeout(ailT); ailT = setTimeout(ailAsk, 1200); }
  function ailAsk() {
    const ids = [...AILQ].slice(0, 40); ids.forEach(id => AILQ.delete(id)); if (!ids.length) return;
    j('/api/ailabel?ids=' + ids.join(','), 15000).then(m => {
      ids.forEach(id => { AIL[id] = (m && m[id]) || ''; if (AIL[id] !== 'Made with AI') return;
        for (const k of KS) { const i = POOL[k].findIndex(x => x.id === id); if (i >= 0) POOL[k].splice(i, 1); }
        document.querySelectorAll(`.vc[data-id="${id}"]`).forEach(x => x.remove()); });
      try { localStorage.setItem('gt.ail', JSON.stringify(AIL)); } catch (e) { /* cache only */ }
    }).catch(() => {}).then(() => { if (AILQ.size) ailT = setTimeout(ailAsk, 400); });
  }
  const sortPool = k => POOL[k].sort((a, b) => b.sc - a.sc);

  function catalogPools() {
    const r = rand;
    const known = Object.keys(gA).length > 0;
    const pop = Object.entries(gA).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    const usual = new Set(pop.slice(0, Math.max(2, Math.ceil(pop.length * .6))));
    const C = [], E = [];
    for (const v of VX.values()) {
      if (WATCHED.has(v.id) || blocked(v)) continue;
      // deep cuts: well watched for the size of the channel, and smaller channels first. Ranking by raw views filled the
      // Feed with Mark Rober, MKBHD and Linus while Home was niche
      const su = (CHI[v.cid] || {}).su || 0, reach = v.views && su ? Math.min(3, v.views / Math.max(su, 2e4)) : .3;
      const small = !su ? 0 : su < 3e5 ? .6 : su < 1e6 ? .35 : su < 3e6 ? 0 : -1;
      const q = .35 * Math.log10(1 + reach * 10) + small, f = Math.max(0, 1 - days(v) / 365) * .45;
      const sc = (chA[v.cid] || 0) * 1.2 + (subA[v.s] || 0) * .9 + (gA[v.g] || 0) * .5 + q + f + r() * .9;
      if (!known || usual.has(v.g) || (chA[v.cid] || 0) > .3) C.push([sc, v]);
      else if (su < 2e6 && reach > .2) E.push([q + r() * 1.5, v]);
    }
    C.sort((a, b) => b[0] - a[0]); E.sort((a, b) => b[0] - a[0]);
    // at most 8 from one channel: a followed channel's whole back catalogue filled the 500
    const perC = {};
    C.filter(([, v]) => (perC[v.cid] = (perC[v.cid] || 0) + 1) <= 8).slice(0, 500).forEach(([sc, v]) => {
      const a = chA[v.cid] || 0;
      add('C', Object.assign({}, v, { sc, src: 'C', why: FOL.has(v.cid) ? `From <b>${esc(v.ch)}</b>, a channel you follow` : a > .5 ? `More from <b>${esc(v.ch)}</b>, a channel you watch` : `A deep cut in <b>${esc(place(v) || 'genretube')}</b>` }));
    });
    E.slice(0, 120).forEach(([sc, v]) => add('E', Object.assign({}, v, { sc, src: 'E', why: `Something different: <b>${esc((GEN[v.g] || {}).n || '')}</b>` })));
    // YouTube's co-watch lists the Watch page saved for each video you opened
    let cw = {}; try { cw = JSON.parse(localStorage.getItem('gt.cowatch.v1') || '{}') || {}; } catch (e) { /* none */ }
    hist.slice(0, 12).forEach((h, hi) => {
      const sv = meta(h.id); (cw[h.id] || []).forEach((id, i) => { const v = VX.get(id); if (v) add('R', Object.assign({}, v, { sc: 3.5 - hi * .15 - i * .05 + rand() * .3, src: 'R', seed: sv && sv.t, why: sv ? `Watched by people who watched <b>“${esc(sv.t)}”</b>` : 'Watched by people who watch what you watch' })); });
    });
  }

  // what YouTube recommends next to what you watched lately, slop-checked on this phone
  const REL = {}; let relK = {}; try { relK = JSON.parse(localStorage.getItem('gt.feed.rel') || '{}') || {}; } catch (e) { /* none */ }
  async function related(id, n = 20) {
    const now = Date.now();
    if (relK[id] && now - relK[id].at < 6 * 36e5) return relK[id].l;
    const l = await j('/api/related/' + id, 15000).catch(() => null);
    if (!Array.isArray(l)) return [];
    const keep = l.map(x => ({ id: x.id, t: x.t, cid: x.cid, ch: x.ch, dur: x.dur, views: x.views, ago: x.ago, g: (x.check && x.check.g) || x.g, s: (x.check && x.check.s) || x.s,
      ok: !!(x.check && x.check.verdict === 'passed' && (!x.check.doubt || FOL.has(x.cid))) || !!CHI[x.cid], pend: !x.check && !CHI[x.cid], flag: !!x.flag })).filter(x => x.id && !x.flag).slice(0, n);
    relK[id] = { at: now, l: keep };
    const ks = Object.keys(relK); if (ks.length > 40) delete relK[ks.sort((a, b) => relK[a].at - relK[b].at)[0]];
    try { gtStore.set('gt.feed.rel', JSON.stringify(relK)); } catch (e) { /* cache only */ }
    return keep;
  }
  const PEND = new Map();
  function relItem(x, sv, i, hi) {
    const c = CHI[x.cid];
    return Object.assign({}, x, { av: c && c.av, g: x.g || (c && c.g), s: x.s || (c && c.s), src: 'R', seed: sv.t, sc: 4 - hi * .25 - i * .08 + (chA[x.cid] || 0) * .3 + rand() * .4,
      why: `Watched by people who watched <b>“${esc(sv.t)}”</b>` });
  }
  async function relatedPools() {
    const seeds = [], perCh = {};
    for (const h of hist) { const v = meta(h.id); if (!v) continue; if ((perCh[v.cid] = (perCh[v.cid] || 0) + 1) > 2) continue; seeds.push(v); if (seeds.length >= 6) break; }
    let k = 0;
    await Promise.all([0, 1, 2].map(async () => {
      while (k < seeds.length) {
        const hi = k, sv = seeds[k++];
        (await related(sv.id)).forEach((x, i) => { if (x.ok) add('R', relItem(x, sv, i, hi)); else if (x.pend && x.cid) PEND.set(x.id, relItem(x, sv, i, hi)); });
      }
    }));
    sortPool('R');
  }
  // channels YouTube suggested that this phone hadn't checked yet: they join once the check passes
  async function promote() {
    if (!PEND.size) return;
    const ids = [...new Set([...PEND.values()].map(x => x.cid))].slice(0, 60);
    const m = await j('/api/autocheck?ids=' + ids.join(','), 8000).catch(() => null);
    if (!m) return;
    for (const [id, x] of PEND) { const c = m[x.cid]; if (c && typeof c === 'object') { PEND.delete(id); if (c.verdict === 'passed' && !c.doubt) { x.g = x.g || c.g; x.s = x.s || c.s; add('R', x); } } }
    sortPool('R');
  }

  // new uploads (and Shorts) from channels you follow and channels you watch most
  async function newPools() {
    const top = Object.entries(chA).filter(([c, a]) => a > .2 && !FOL.has(c)).sort((a, b) => b[1] - a[1]).slice(0, 30).map(x => x[0]);
    const ids = [...new Set([...ST.fol, ...top])].filter(c => /^UC[\w-]{22}$/.test(c) && !MUT.has(c) && !DENY.has(c) && (FOL.has(c) || !FLAG.has(c))).slice(0, 120);
    // Shorts (only Shorts) from well-liked creators in your genres, always: the channels most people follow post long
    // videos and few Shorts, so a Shorts row every 4 videos had almost nothing to show
    const starter = new Set();
    {
      const gs = Object.entries(gA).filter(x => x[1] > 0).map(x => x[0]), per = {};
      // mid-size channels, drawn afresh each time: the biggest ones by subscribers brought prank skits and ads
      const pool = CH.filter(c => c.v === 'p' && (c.su || 0) >= 3e4 && (c.su || 0) <= 3e6 && !SHORT_SLOP.test(c.n || '') && !MUT.has(c.id) && !DENY.has(c.id) && !FLAG.has(c.id) && !ids.includes(c.id) && (!gs.length || gs.includes(c.g))).map(c => [rand(), c]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
      // channels the catalog's check saw posting Shorts go first: picked at random from the rest, a row often had none
      const shN = c => { const r = (c.r || []).find(x => x[0] === 'shorts'), m = r && /(\d+) of its last/.exec(r[2]); return m ? +m[1] : -1; };
      const known = pool.filter(c => shN(c) >= 3), other = pool.filter(c => shN(c) < 3);
      for (const c of [...known, ...other]) { if ((per[c.g] || 0) >= 6) continue; per[c.g] = (per[c.g] || 0) + 1; starter.add(c.id); if (starter.size >= 30) break; }
    }
    if (!ids.length && !starter.size) return;
    // small lookups (8 channels), three at a time, each used as it arrives: one lookup of 40 channels ran past its
    // time limit on phones and brought nothing, so new accounts never saw a Shorts row
    const st = [...starter], q = [];
    for (let i = 0; i < Math.max(ids.length, st.length); i += 8) { if (i < st.length) q.push(st.slice(i, i + 8)); if (i < ids.length) q.push(ids.slice(i, i + 8)); }
    const take = list => {
      for (const x of list || []) {
        if (!x || !x.id) continue;
        const c = CHI[x.cid], v = Object.assign({ av: c && c.av, g: c && c.g, s: c && c.s }, x, { at: x.pub ? Date.parse(x.pub) : null });
        v.pub = String(x.pub || '').slice(0, 10);
        if (x.short) { if (!blocked(v) && !shortBad(v) && !FS.shs[v.id] && (c || FOL.has(x.cid)) && !SH.some(y => y.id === v.id)) SH.push(v); continue; }
        if (starter.has(x.cid)) continue;   // their long videos already reach Feed from the catalog
        const d = days(v); if (d > 21) continue;
        add('N', Object.assign(v, { src: 'N', sc: 3 + (1 - d / 21) * 1.5 + (chA[x.cid] || 0) * .2, why: FOL.has(x.cid) ? 'New from a channel you follow' : `New from <b>${esc(x.ch || (c && c.n) || '')}</b>, a channel you watch` }));
      }
      sortPool('N');
      // newest first, but drawn differently on every pull (the same 40 Shorts came back in the same order)
      const sk = new Map(SH.map(v => [v, days(v) + rand() * 6]));
      SH.sort((a, b) => sk.get(a) - sk.get(b));
      lateShorts();
      // on the Shorts chip, the first ones show as soon as they come
      if (CHIP === 'shorts' && SH.length && !fd.querySelector('.sc') && !drawing) { moreEl.innerHTML = '<i class="spin"></i>Finding more…'; draw(10); }
    };
    let qi = 0;
    await Promise.all([0, 1, 2].map(async () => { while (qi < q.length) { const c = q[qi++]; take(await j('/api/feed?shorts=1&ids=' + c.join(','), 15000).catch(() => [])); } }));
  }
  // the first cards are drawn before the Shorts arrive: once they do, the rows go in where they belong (every 4 videos)
  function lateShorts() {
    if (CHIP !== 'all' || !SH.length) return;
    let n = 0;
    for (const el of [...fd.children]) {
      if (el.classList.contains('srow')) { n = 0; continue; }
      if (!el.classList.contains('vc')) continue;
      if (++n >= 4 && el.nextElementSibling && !el.nextElementSibling.classList.contains('srow')) { const r = shortsRow(); if (!r) break; el.insertAdjacentHTML('afterend', r); n = 0; }
    }
    F.sinceShorts = n; saveSoon();
  }

  // your own YouTube home feed, when you signed in: every video still has to pass the slop check
  let SIGN = { signedIn: false, can: false }, yTok = null, yEnd = false;
  async function ytPools(more) {
    if (!SIGN.signedIn || (more && (yEnd || !yTok))) return;
    const d = await j('/api/ythome' + (more ? '?c=' + encodeURIComponent(yTok) : ''), 20000).catch(() => null);
    if (!d) return;
    if (!d.signedIn) { SIGN.signedIn = false; SIGN.expired = true; return; }
    yTok = d.next || null; yEnd = !yTok;
    (d.videos || []).forEach((x, i) => {
      const c = CHI[x.cid];
      const ok = (x.check && x.check.verdict === 'passed' && (!x.check.doubt || FOL.has(x.cid))) || (c && c.v === 'p');
      const it = Object.assign({}, x, { av: x.av || (c && c.av), g: x.g || (c && c.g), s: x.s || (c && c.s), src: 'Y', sc: 6 - (POOL.Y.length + i) * .01 + rand() * .3, why: '' });
      if (x.flag || isBait(it)) return;
      if (ok) add('Y', it); else if (x.pend && x.cid && !(c && c.v !== 'p')) PEND.set(x.id, it);
    });
    sortPool('Y');
  }
  // fresh videos from all of YouTube, found by searching your sub-genres (checked channels only)
  async function genrePools() {
    let subs = Object.entries(subA).filter(([s2, a]) => a > 0 && SUB[s2]).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([s2]) => [SUB[s2].g, s2]);
    if (subs.length < 3) {
      const gs = ST.gfol.filter(g2 => GEN[g2]).length ? ST.gfol.filter(g2 => GEN[g2]) : Object.keys(GEN).filter(g2 => !LATE.has(g2) || intoG(g2));
      const all = [].concat(...gs.map(g2 => (GEN[g2].subs || []).map(x => [g2, x.id])));
      subs = subs.concat(all.map(x => [rand(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1])).slice(0, 4);
    }
    const lists = await Promise.all(subs.map(([g2, s2]) => j(`/api/genrefeed?g=${encodeURIComponent(g2)}&s=${encodeURIComponent(s2)}`, 20000).catch(() => null)));
    lists.forEach(d => ((d && d.videos) || []).forEach((x, i) => {
      if (x.state !== 'ok' || (x.views != null && x.views < 1000)) return;
      const c = CHI[x.cid];
      const d2 = days(x);
      add('G', Object.assign({}, x, { av: x.av || (c && c.av), src: 'G', sc: 3 - i * .05 + rand() * .8 + Math.max(0, 1 - d2 / 60), why: d2 <= 30 ? `New in <b>${esc(place(x))}</b>` : `Found on YouTube for <b>${esc(place(x))}</b>` }));
    }));
    sortPool('G');
  }

  // ---------- mixing ----------
  // signed in: your YouTube feed leads, a deep cut about one in five. Not signed in: up next, follows, sub-genre searches, deep cuts
  const PAT_YT = ['Y', 'Y', 'N', 'Y', 'C', 'Y', 'Y', 'R', 'Y', 'C'], PAT_FREE = ['R', 'N', 'G', 'R', 'C', 'G', 'N', 'R', 'G', 'C'];
  const F = { shown: [], ids: new Set(), lastCh: [], lastT: [], lastS: '', slot: 0, fam: [], sinceShorts: 0, shortsShown: new Set(), shKeys: new Set(), shLast: '' };
  let CHIP = 'all';
  // genres you made (Genres tab › Made by you): a chip each, filled from the creators you put in them
  const MY = (ST.my || []).filter(m => m.home !== 0 && (m.cs || []).length), MYL = {};
  const myOf = k => k.startsWith('my:') && MY.find(m => m.id === k.slice(3));
  let MYS = new Set();
  const chipOk = v => CHIP === 'all' || (CHIP.startsWith('my:') ? MYS.has(v.cid) : CHIP === 'new' ? days(v) <= 2 : CHIP === 'short20' ? v.dur && v.dur < 1200 : v.g === CHIP);
  async function myLoad(m) {
    if (MYL[m.id]) return MYL[m.id];
    return (MYL[m.id] = (async () => {
      const l = await j('/api/feed?ids=' + m.cs.slice(0, 150).join(','), 20000).catch(() => []);
      for (const x of Array.isArray(l) ? l : []) {
        if (!x || !x.id || x.short) continue;
        const c = CHI[x.cid], v = Object.assign({ av: c && c.av, g: c && c.g, s: c && c.s }, x, { at: x.pub ? Date.parse(x.pub) : null });
        v.pub = String(x.pub || '').slice(0, 10);
        add('N', Object.assign(v, { src: 'N', sc: 2.5 + Math.max(0, 1 - days(v) / 60) + rand() * .5, why: `In <b>${esc(m.n)}</b>, your genre` }));
      }
      sortPool('N');
    })());
  }
  function fits(v, loose) {
    if (F.ids.has(v.id) || blocked(v) || !chipOk(v)) return false;
    // a genre of yours with few creators can't space channels eight apart
    const gap = CHIP.startsWith('my:') ? Math.min(loose ? 3 : 8, MYS.size - 1) : loose ? 3 : 8;
    if (gap > 0 && F.lastCh.slice(-gap).includes(v.cid)) return false;
    if (!loose && v.s && v.s === F.lastS) return false;
    // channels you follow or watch a lot: at most 2 in any 5 cards, so the rest of the Feed finds you new creators
    // (follows weigh 1.5 in chA, so their whole back catalogue topped the pools and the Feed was only them)
    if (!loose && !CHIP.startsWith('my:') && fam(v) && (F.fam || []).slice(-4).filter(Boolean).length >= 2) return false;
    const tp = topics(v.t);
    for (const t of F.lastT.slice(loose ? -1 : -4)) for (const x of tp) if (t.has(x)) return false;
    return true;
  }
  const fam = v => FOL.has(v.cid) || (chA[v.cid] || 0) > .6;
  function take(k, loose) { const p = POOL[k]; for (let i = 0; i < p.length; i++) if (fits(p[i], loose)) return p.splice(i, 1)[0]; return null; }
  function next() {
    const pat = SIGN.signedIn && POOL.Y.length ? PAT_YT : PAT_FREE;
    const order = [pat[F.slot++ % pat.length], 'Y', 'R', 'N', 'G', 'C', 'E'];
    let v = null;
    for (const k of order) if ((v = take(k))) break;
    if (!v) for (const k of order) if ((v = take(k, true))) break;
    if (!v) return null;
    F.fam = (F.fam || []).concat(fam(v)).slice(-6);
    F.ids.add(v.id); F.shown.push(v); F.lastCh.push(v.cid); if (F.lastCh.length > 10) F.lastCh.shift();
    FS.seen[v.id] = Date.now(); saveFS();
    F.lastT.push(topics(v.t)); if (F.lastT.length > 6) F.lastT.shift(); F.lastS = v.s || '';
    return v;
  }

  // ---------- drawing ----------
  const fd = $('#fd'), moreEl = $('#more');
  const thumb = id => `https://i.ytimg.com/vi/${id}/hq720.jpg`;
  // channel pictures: YouTube's "up next" and your YouTube feed name the channel but send no picture, so channels outside
  // the catalog showed a letter. Their pictures are fetched once and kept on this phone.
  let AVC = {}; try { AVC = JSON.parse(localStorage.getItem('gt.avc') || '{}') || {}; } catch (e) { AVC = {}; }
  let AVS = {}; try { AVS = JSON.parse(localStorage.getItem('gt.avs') || '{}') || {}; } catch (e) { AVS = {}; }   // every picture the app has seen (gt-native)
  const avOf = v => v.av || (v.cid && (AVC[v.cid] || AVS[v.cid])) || '';
  const avH = v => avOf(v) ? `<img class="av" src="${esc(avOf(v))}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="av" data-cid="${esc(v.cid || '')}" style="background:${(GEN[v.g] || {}).c || '#2a2a2a'}">${esc((v.ch || '?')[0])}</span>`;
  let avBusy = false; const avTried = new Set();
  for (const k of Object.keys(AVC)) if (!AVC[k]) delete AVC[k];   // old "no picture" marks, from before lookups were retried
  async function fixAv() {
    if (avBusy) return;
    const want = [...new Set([...fd.querySelectorAll('span.av[data-cid]')].map(e => e.dataset.cid).filter(c => /^UC[\w-]{22}$/.test(c) && !avTried.has(c)))].slice(0, 20);
    if (!want.length) return;
    avBusy = true;
    const m = await j('/api/chmeta?ids=' + want.join(','), 20000).catch(() => null);
    avBusy = false;
    if (!m) return;
    // a lookup that failed is tried again on the next visit (it used to be kept as "no picture" for good)
    want.forEach(c => { avTried.add(c); const a = m[c] && m[c].av; if (!a) return; AVC[c] = a;
      fd.querySelectorAll(`span.av[data-cid="${c}"]`).forEach(e => { const im = document.createElement('img'); im.className = 'av'; im.alt = ''; im.referrerPolicy = 'no-referrer'; im.src = a; e.replaceWith(im); }); });
    const ks = Object.keys(AVC); if (ks.length > 600) ks.slice(0, ks.length - 600).forEach(k => delete AVC[k]);
    try { localStorage.setItem('gt.avc', JSON.stringify(AVC)); } catch (e) { /* full */ }
    if (fd.querySelector('span.av[data-cid^="UC"]')) setTimeout(fixAv, 300);
  }
  function card(v) {
    if (!String(v && v.t || '').replace(/[\s\u200b-\u200f\u2060\ufeff]/g, '')) return '';   // a blank title (invisible characters only) would be an empty card
    // the picture and the creator's name open the creator's page
    const chU = v.cid ? `index.html#c/${encodeURIComponent(v.cid)}` : '';
    const m = [v.ch ? (chU ? `<a class="chl" href="${chU}">${esc(v.ch)}</a>` : esc(v.ch)) : '', v.views ? esc(fN(v.views) + ' views') : '', esc(ago(v) || '')].filter(Boolean).join(' · ');
    return `<article class="vc" data-id="${v.id}"><a class="th" href="watch.html?v=${v.id}" aria-label="Play ${esc(v.t)}"><img src="${thumb(v.id)}" alt="" loading="lazy" decoding="async" onerror="if(!this.dataset.f){this.dataset.f=1;this.src=this.src.replace('hq720','hqdefault')}">${v.dur ? `<span class="d">${dur(v.dur)}</span>` : ''}<span class="mu">${I('mute')}Preview</span><span class="pv"><i></i></span></a>
      <div class="vm">${chU ? `<a class="avl" href="${chU}" aria-label="${esc(v.ch || 'Creator')}">${avH(v)}</a>` : avH(v)}<div><a href="watch.html?v=${v.id}"><h3>${esc(v.t)}</h3></a><p>${m}</p>${v.why ? `<p class="why">${v.why}</p>` : ''}</div><button class="km" data-km="${v.id}" aria-label="More for this video">${I('more')}</button></div></article>`;
  }
  // Shorts: one creator at a time. No two from one creator side by side (also across rows), one each per row while
  // there are enough creators, and the same Short under two entries (same title, same creator) only once
  const shKey = v => (v.cid || v.ch || '') + '|' + String(v.t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '').slice(0, 40);
  function pickShorts(room) {
    const keys = F.shKeys || (F.shKeys = new Set());
    const avail = SH.filter(v => !F.shortsShown.has(v.id) && !F.ids.has(v.id) && !blocked(v) && !keys.has(shKey(v)));
    const one = new Set(avail.map(v => v.cid)).size <= 1, out = [], per = {}, got = new Set();
    const fits = (v, i) => (i === 0 ? v.cid !== F.shLast || one : out[i - 1].cid !== v.cid) && (i >= out.length || out[i].cid !== v.cid);
    for (const v of avail) {
      if (out.length >= room) break;
      const k = shKey(v); if (got.has(k)) continue;
      if (!one && ((per[v.cid] || 0) >= 1 || !fits(v, out.length))) continue;
      per[v.cid] = (per[v.cid] || 0) + 1; got.add(k); out.push(v);
    }
    if (!one) for (const v of avail) {   // too few creators for a full row: a second one each, never next to its twin
      if (out.length >= Math.min(room, 4)) break;
      const k = shKey(v); if (got.has(k) || (per[v.cid] || 0) >= 2) continue;
      for (let i = 1; i <= out.length; i++) if (fits(v, i)) { out.splice(i, 0, v); per[v.cid] = (per[v.cid] || 0) + 1; got.add(k); break; }
    }
    out.forEach(v => keys.add(shKey(v)));
    if (out.length) F.shLast = out[out.length - 1].cid;
    return out;
  }
  // a Short's picture: the tall one, then the others; YouTube's grey "no picture" (120x90) counts as missing,
  // and a Short with no picture at all leaves the row
  window.gtShImg = (im, err) => {
    if (!err && !(im.naturalWidth === 120 && im.naturalHeight === 90)) return;
    const id = (/\/vi\/([\w-]{11})\//.exec(im.src) || [])[1]; if (!id) return;
    const order = ['oar2', 'oardefault', 'hqdefault', 'hq2', 'mqdefault'], cur = (/\/vi\/[\w-]{11}\/(\w+)\./.exec(im.src) || [])[1];
    const nx = order[order.indexOf(cur) + 1];
    if (nx) im.src = `https://i.ytimg.com/vi/${id}/${nx}.jpg`; else { const t = im.closest('.sc'); if (t) t.remove(); }
  };
  function shortsRow() {
    if (!window.gtShorts || gtShorts.off()) return '';
    const left = gtShorts.left(); if (!left) return '';
    // the limit counts Shorts you watch (the Shorts player stops at it); a row offers at most what's left today.
    // (Counting every offered Short against it ended the rows after two, while the Shorts chip still had some.)
    const room = left === Infinity ? 8 : Math.min(8, Math.max(3, left));
    // at most two from one channel in a row of Shorts
    const l = pickShorts(room);
    if (l.length < 3) return '';
    l.forEach(v => { F.shortsShown.add(v.id); FS.shs[v.id] = Date.now(); }); saveFS();
    const cnt = left === Infinity ? '' : `<span class="cnt">${left} of ${gtShorts.limit()} left to watch today</span>`;
    return `<section class="srow" aria-label="Shorts"><div class="sh"><h2>Shorts</h2>${cnt}<button class="shx" data-shhide>Hide Shorts</button></div><div class="rail">${l.map(v => `<a class="sc" href="#" data-short="${v.id}"><img src="https://i.ytimg.com/vi/${v.id}/oar2.jpg" alt="" loading="lazy" onload="gtShImg(this)" onerror="gtShImg(this,1)"><span>${esc(v.t)}<small>${esc(v.ch || '')}${v.views ? ' · ' + fN(v.views) + ' views' : ''}</small></span></a>`).join('')}</div></section>`;
  }
  let drawing = false;
  // the Shorts chip: only Shorts, two to a row, from checked channels, within today's Shorts limit
  function buildShorts(n) {
    const left = gtShorts.left(), room = left === Infinity ? n * 2 : Math.min(n * 2, left - F.shortsShown.size);
    if (room <= 0) { F.shDone = true; return [F.shortsShown.size ? '' : `<p class="emp shemp">You’ve watched today’s ${gtShorts.limit()} Shorts. More tomorrow, or change the limit in Settings.</p>`, 1]; }
    const l = pickShorts(room);
    if (!l.length) return ['', 0];
    l.forEach(v => { F.shortsShown.add(v.id); F.ids.add(v.id); FS.shs[v.id] = Date.now(); }); saveFS();
    const head = F.shortsShown.size === l.length && left !== Infinity ? `<div class="sgh"><span class="cnt">${left} of ${gtShorts.limit()} left to watch today</span></div>` : '';
    return [head + `<div class="sgrid">${l.map(v => `<a class="sc" href="#" data-short="${v.id}"><img src="https://i.ytimg.com/vi/${v.id}/oar2.jpg" alt="" loading="lazy" onload="gtShImg(this)" onerror="gtShImg(this,1)"><span>${esc(v.t)}<small>${esc(v.ch || '')}${v.views ? ' · ' + fN(v.views) + ' views' : ''}</small></span></a>`).join('')}</div>`, l.length];
  }
  function build(n) {
    if (CHIP === 'shorts') { const r = F.shDone ? ['', 1] : buildShorts(n); if (F.shDone) moreEl.hidden = true; return r; }
    let h = '', got = 0;
    for (let i = 0; i < n; i++) {
      const v = next(); if (!v) break;
      h += card(v); got++;
      // the Shorts rows (one after every 4 videos) are put in by lateShorts() after drawing, from the cards on the page:
      // a second count here went out of step with it and put two rows one video apart
    }
    return [h, got];
  }
  function draw(n = 8) {
    if (drawing) return; drawing = true;
    const [h, got] = build(n);
    fd.insertAdjacentHTML('beforeend', h);
    if (SH.length) lateShorts();
    observe();
    drawing = false;
    if (!got) refill(); else setTimeout(topUp, 400);
    saveSoon();
    return got;
  }
  // ---------- loading more ----------
  let filling = null, rounds = 0;
  function poolSize() { return KS.reduce((a, k) => a + POOL[k].length, 0); }
  // how many waiting videos fit the chip you're on (a full pool of other genres used to leave "Finding more…" spinning)
  function avail(cap = 40) { let n = 0; for (const k of KS) for (const v of POOL[k]) if (fits(v, true) && ++n >= cap) return n; return n; }
  // the pool is topped up in the background while you still have a screenful or two to scroll: you used to reach the
  // bottom first, and only then did it start asking YouTube (and wait for the slop checks) while "Finding more…" spun
  function refill() {
    if (filling) return filling;
    filling = (async () => {
      rounds++;
      // what's on the phone first: it's instant, so the next cards never wait for the network
      if (poolSize() < 20 || avail() < 8) { reseed(); catalogPools(); }
      if (near() && avail() && !drawing) draw();
      const slow = (p, ms) => Promise.race([Promise.resolve(p).catch(() => null), new Promise(r => setTimeout(r, ms))]);
      await Promise.all([
        slow(promote(), 9000),
        SIGN.signedIn && POOL.Y.length < 8 ? slow(ytPools(true), 12000) : null,
        // fresh finds from YouTube for your sub-genres, every other round (4 searches)
        rounds % 2 === 0 ? slow(genrePools(), 12000) : null
      ]);
      filling = null;
      if (avail()) { if (near() && !drawing) draw(); }
      else if (CHIP !== 'all' && CHIP !== 'shorts' && fd.children.length) moreEl.innerHTML = 'That’s all for this filter for now. Try All, or pull down for new picks.';
      else { moreEl.innerHTML = fd.children.length ? 'You’ve seen everything that fits for now. Pull down for new picks.' : ''; if (!fd.children.length) empty(); }
    })();
    return filling;
  }
  const topUp = () => { if (!filling && CHIP !== 'shorts' && avail() < 24) refill(); };
  const near = () => moreEl.getBoundingClientRect().top < innerHeight * 2.2;
  function onScroll() { if (near() && !drawing) { if (avail()) draw(); else refill(); } }
  addEventListener('scroll', onScroll, { passive: true });
  function empty() {
    fd.innerHTML = `<div class="empty"><b>Your feed starts with what you watch</b>Watch a few videos or follow a genre, and the Feed fills itself.<br><a href="index.html#genres">Pick genres</a></div>`;
    moreEl.hidden = true;
  }

  // ---------- what you scrolled past (a video passed over three times stops coming back) ----------
  const seen = new Set();
  const io = new IntersectionObserver(es => {
    for (const e of es) {
      const id = e.target.dataset.id;
      if (e.isIntersecting && e.intersectionRatio >= .6) e.target._t = setTimeout(() => { if (seen.has(id)) return; seen.add(id); const c = FS.imp[id] || [0, 0]; FS.imp[id] = [c[0] + 1, Date.now()]; saveFS(); }, 900);
      else clearTimeout(e.target._t);
      pvWatch(e);
    }
  }, { threshold: [0, .6, .85] });
  function observe() { fd.querySelectorAll('.vc:not([data-o])').forEach(el => { el.dataset.o = 1; io.observe(el); }); fixAv(); }

  // ---------- the session: coming back from a video puts you where you were ----------
  const SK = 'gt.feed.s';
  function saveSess() {
    try { sessionStorage.setItem(SK, JSON.stringify({ at: Date.now(), y: scrollY, top: hist[0] && hist[0].id, chip: CHIP, html: fd.innerHTML.length < 400000 ? fd.innerHTML : '', shown: F.shown.slice(-400).map(v => ({ id: v.id, t: v.t, cid: v.cid, ch: v.ch, av: v.av, dur: v.dur, views: v.views, pub: v.pub, at: v.at, ago: v.ago, g: v.g, s: v.s, src: v.src, seed: v.seed, why: v.why })), sh: [...F.shortsShown] })); } catch (e) { /* full */ }
  }
  // while you scroll it is saved when the phone is idle (a big synchronous write mid-scroll was a dropped frame); leaving saves at once
  function saveSoon() { clearTimeout(saveSoon.t); saveSoon.t = setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(saveSess, { timeout: 2000 }) : saveSess()), 800); }
  addEventListener('scroll', saveSoon, { passive: true });
  addEventListener('pagehide', saveSess);

  // ---------- the video you just watched changes what comes next ----------
  async function react(prevTop) {
    const top = hist[0]; if (!top || top.id === prevTop) return;
    const sv = meta(top.id) || { id: top.id, t: '' };
    if (!sv.t) { try { const m = await j('/api/play/' + top.id, 8000); sv.t = m.title || ''; } catch (e) { return; } }
    const l = (await related(top.id)).filter(x => x.ok && !F.ids.has(x.id) && !WATCHED.has(x.id) && !blocked(x)).slice(0, 3).map((x, i) => Object.assign(relItem(x, sv, i, 0), { why: `Because you just watched <b>“${esc(sv.t)}”</b>` }));
    if (!l.length) return;
    // right after the first card you can see
    const cards = [...fd.querySelectorAll('.vc')];
    const at = cards.find(el => el.getBoundingClientRect().bottom > 80) || cards[0];
    l.forEach(v => { F.ids.add(v.id); F.shown.push(v); });
    const tmp = document.createElement('div'); tmp.innerHTML = l.map(card).join('');
    const els = [...tmp.children];
    if (at) at.after(...els); else fd.prepend(...els);
    els.forEach(el => el.classList.add('fresh')); setTimeout(() => els.forEach(el => el.classList.remove('fresh')), 2600);
    observe(); saveSess();
    toast(`Added ${l.length} ${l.length === 1 ? 'pick' : 'picks'} from “${sv.t.length > 38 ? sv.t.slice(0, 36) + '…' : sv.t}”`);
  }

  // ---------- chips ----------
  function chips() {
    const gs = Object.entries(gA).filter(([g]) => GEN[g]).sort((a, b) => b[1] - a[1]).slice(0, 5).map(x => x[0]);
    const l = [['all', 'All'], ...(window.gtShorts && !gtShorts.off() ? [['shorts', 'Shorts']] : []), ...MY.map(m => ['my:' + m.id, m.n]), ...gs.map(g => [g, GEN[g].n]), ['new', 'New today'], ['short20', 'Under 20 min']];
    // after "Not now" on the sign-in card, the way back stays here until you sign in
    // genre chips carry the genre's dot; the sign-in chip only shows while the sign-in block at the top doesn't
    $('#chips').innerHTML = l.map(([k, n]) => `<button class="chip" data-chip="${k}" aria-pressed="${CHIP === k}">${GEN[k] && GEN[k].c ? `<i class="gd" style="--g:${GEN[k].c}"></i>` : ''}${esc(n)}</button>`).join('')
      + (SIGN.can && !SIGN.signedIn && !signCard() ? `<button class="chip ytc" data-signin>Sign in to YouTube</button>` : '');
  }
  $('#chips').addEventListener('click', e => {
    const b = e.target.closest('[data-chip]'); if (!b || b.dataset.chip === CHIP) return;   // the sign-in chip has no data-chip
    CHIP = b.dataset.chip; chips();
    const mg = myOf(CHIP); MYS = new Set(mg ? mg.cs : []);
    // put back what was drawn, so another chip can use it, and start the page again
    F.shown.forEach(v => { if (!POOL[v.src]) return; POOL[v.src].push(v); }); KS.forEach(sortPool);
    Object.assign(F, { shown: [], ids: new Set(), lastCh: [], lastT: [], lastS: '', slot: 0, fam: [], sinceShorts: 0, shDone: false });
    if (CHIP === 'shorts') { F.shortsShown = new Set(); F.shKeys = new Set(); F.shLast = ''; }
    fd.innerHTML = ''; moreEl.hidden = false; moreEl.innerHTML = '<i class="spin"></i>Finding more…'; scrollTo(0, 0);
    if (mg) { const k = CHIP; myLoad(mg).then(() => { if (CHIP === k && !F.shown.length && !draw(10)) moreEl.innerHTML = 'Nothing new from these creators yet.'; }); draw(10); return; }
    if (!draw(10)) { moreEl.innerHTML = 'Nothing here yet. Try another chip.'; }
  });
  // the chips hide and come back together with the top bar, as one piece: liquid.js moves both (#47.8)

  // ---------- pull to refresh ----------
  const ptr = $('#ptr'), ptrt = $('#ptrt');
  let y0 = null, pull = 0, refreshing = false;
  addEventListener('touchstart', e => { y0 = scrollY <= 0 && !refreshing && e.touches.length === 1 ? e.touches[0].clientY : null; pull = 0; }, { passive: true });
  addEventListener('touchmove', e => {
    if (y0 == null) return;
    pull = Math.max(0, e.touches[0].clientY - y0);
    if (scrollY > 0) { y0 = null; pull = 0; }
    ptr.style.transition = 'none'; ptr.style.height = Math.min(64, pull * .45) + 'px';
    ptrt.textContent = pull * .45 > 54 ? 'Release for new picks' : 'Pull to refresh';
  }, { passive: true });
  addEventListener('touchend', () => {
    if (y0 == null) return; y0 = null; ptr.style.transition = '';
    if (pull * .45 > 54) refresh(); else ptr.style.height = '0';
  });
  async function refresh() {
    if (refreshing) return;
    refreshing = true; scrollTo(0, 0); ptr.classList.add('go'); ptr.style.height = '48px'; ptrt.textContent = 'Checking new videos for slop…';
    reseed();
    KS.forEach(k => { POOL[k] = []; }); IN.clear(); SH.length = 0; PEND.clear(); yTok = null; yEnd = false;
    Object.assign(F, { shown: [], ids: new Set(), lastCh: [], lastT: [], lastS: '', slot: 0, fam: [], sinceShorts: 0, shortsShown: new Set(), shKeys: new Set(), shLast: '' });
    catalogPools();
    // waits at most 7 s: what arrives later joins the pool and comes in as you scroll
    await Promise.race([Promise.all([ytPools(), relatedPools(), newPools(), genrePools()]).catch(() => {}), new Promise(r => setTimeout(r, 7000))]);
    // the new page is built first and its first pictures fetched, then it replaces the old one in one go
    // (cards used to sit blank for a moment after a pull)
    const [h, got] = build(10);
    await Promise.race([Promise.all(F.shown.slice(0, 3).map(v => new Promise(r => { const im = new Image(); im.onload = im.onerror = r; im.src = thumb(v.id); }))), new Promise(r => setTimeout(r, 2500))]);
    fd.innerHTML = signCard() + h; moreEl.hidden = false; moreEl.innerHTML = '<i class="spin"></i>Finding more…';
    observe(); saveSess();
    ptr.classList.remove('go'); ptr.style.height = '0'; refreshing = false;
    toast(got ? `${got} new picks` : 'Nothing new yet');
  }
  window.gtPageRefresh = refresh;

  // ---------- optional sign-in: your own YouTube feed, minus the slop ----------
  function signCard() {
    // people who saw the "Your YouTube" first-run step already had the choice: the card is for those who skipped first run
    let wyt = false; try { wyt = !!localStorage.getItem('gt.wyt'); } catch (e) { /* show it */ }
    if (!SIGN.can || SIGN.signedIn || (wyt && !SIGN.expired) || (FS.noSign && Date.now() - FS.noSign < 14 * 864e5)) return '';
    return `<section class="signin" id="signin"><b>${SIGN.expired ? 'You were signed out of YouTube' : 'Your YouTube feed, minus the slop'}</b>
      <p>Sign in with Google and the Feed starts from your own YouTube recommendations, checks every one for slop, and mixes in deep cuts. Google's own page takes your password; the session stays on this phone.</p>
      <div><button class="btn w" data-signin>Sign in</button><button class="btn" data-signno>Not now</button></div></section>`;
  }
  document.addEventListener('click', e => {
    if (e.target.closest('[data-signin]')) { e.preventDefault(); j('/api/signin', 4000).catch(() => {}); return; }
    if (e.target.closest('[data-signno]')) { e.preventDefault(); FS.noSign = Date.now(); saveFS(); const c = $('#signin'); if (c) c.remove(); chips(); }
  });
  // the app calls this when the sign-in page closes (through GTSignIn, gt-native.js). Signed in, the Feed starts over
  // from your recommendations; the "Signed in to YouTube" note carries over the reload
  window.GT_SIGNIN = ok => { if (ok) { try { sessionStorage.removeItem(SK); } catch (e) { /* none */ } location.reload(); } else { toast('Not signed in'); return true; } };

  // ---------- menus ----------
  const scrim = $('#scrim'), sheet = $('#sheet');
  function openSheet(h) { sheet.innerHTML = '<div class="hdl"></div>' + h; scrim.classList.add('on'); sheet.classList.add('on'); }
  function closeSheet() { scrim.classList.remove('on'); sheet.classList.remove('on'); }
  scrim.addEventListener('click', closeSheet);
  const byId = id => F.shown.find(v => v.id === id) || meta(id);
  function menu(id) {
    const v = byId(id); if (!v) return;
    const L = ST.later.includes(id);
    openSheet(`<div class="shd"><h3>${esc(v.t)}</h3><p>${esc(v.ch || '')}</p></div>
      <button class="it" data-a="ni" data-id="${id}">${I('no')}<span class="tx">Not interested<small>Fewer videos like this</small></span></button>
      ${v.cid ? `<button class="it" data-a="less" data-id="${id}">${I('less')}<span class="tx">Less from ${esc(v.ch || 'this channel')}<small>Still there when you look for it</small></span></button>` : ''}
      <button class="it" data-a="later" data-id="${id}">${I(L ? 'check' : 'later')}<span class="tx">${L ? 'Saved to Watch later' : 'Save to Watch later'}</span></button>
      <button class="it" data-a="share" data-id="${id}">${I('share')}<span class="tx">Share</span></button>
      <button class="it" data-a="why" data-id="${id}">${I('why')}<span class="tx">Why you’re seeing this</span></button>`);
  }
  function why(id) {
    const v = byId(id); if (!v) return;
    const c = CHI[v.cid];
    const okRules = c && Array.isArray(c.r) ? c.r.filter(r => r[1] === 'ok').slice(0, 2).map(r => r[2]) : [];
    const src = v.src === 'R' ? [I('link'), v.seed ? `People who watched “${esc(v.seed)}” watched this` : 'People who watch what you watch watched this', 'From YouTube’s related videos, after our checks']
      : v.src === 'N' ? [I('spark'), FOL.has(v.cid) ? 'A new upload from a channel you follow' : `A new upload from ${esc(v.ch)}, a channel you watch`, ago(v)]
      : v.src === 'E' ? [I('grid'), 'Something outside your usual genres', `${esc((GEN[v.g] || {}).n || '')}, popular with people who like what you like`]
      : [I('grid'), place(v) ? `Matches what you watch: ${esc(place(v))}` : 'Matches what you watch', (chA[v.cid] || 0) > .5 ? `You often watch ${esc(v.ch)}` : 'From the genres you follow and watch'];
    openSheet(`<div class="shd"><h3>Why you’re seeing this</h3><p>${esc(v.t)}</p></div>
      <div class="sig">${src[0]}<div>${src[1]}<small>${src[2]}</small></div></div>
      <div class="sig">${I('shield')}<div>Passed the slop check<small>${okRules.length ? esc(okRules.join(' · ')) : 'Checked on this phone before it was shown'}</small></div></div>
      <div class="sig">${I('check')}<div>Not on the hate or fake-news list</div></div>
      <div class="wbs"><button class="it wb" data-a="ni" data-id="${id}">Not interested</button>${v.cid ? `<button class="it wb" data-a="less" data-id="${id}">Less from this channel</button>` : ''}</div>`);
  }
  function removeCard(id) { const el = fd.querySelector(`.vc[data-id="${id}"]`); if (!el) return null; el.classList.add('gone'); setTimeout(() => { el.style.display = 'none'; }, 260); return el; }
  sheet.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const id = b.dataset.id, v = byId(id), a = b.dataset.a;
    if (a === 'why') { why(id); return; }
    closeSheet();
    if (a === 'ni') {
      ST.ni.push(id); NI.add(id); UNNI.delete(id); saveST(); const el = removeCard(id);
      snack('Got it. You’ll see fewer like this.', () => { ST.ni = ST.ni.filter(x => x !== id); NI.delete(id); UNNI.add(id); saveST(); if (el) { el.style.display = ''; el.classList.remove('gone'); } });
    } else if (a === 'less' && v && v.cid) {
      FS.less[v.cid] = Date.now(); saveFS(); chA[v.cid] = (chA[v.cid] || 0) - 6;
      const els = [...fd.querySelectorAll('.vc')].filter(el => { const x = byId(el.dataset.id); return x && x.cid === v.cid && el.getBoundingClientRect().top > 0; });
      els.forEach(el => removeCard(el.dataset.id)); ['R', 'N', 'C', 'E'].forEach(k => { POOL[k] = POOL[k].filter(x => x.cid !== v.cid); });
      snack(`Less from ${v.ch || 'this channel'}`, () => { delete FS.less[v.cid]; saveFS(); chA[v.cid] += 6; els.forEach(el => { el.style.display = ''; el.classList.remove('gone'); }); });
    } else if (a === 'later' && v) {
      const i = ST.later.indexOf(id);
      if (i >= 0) { ST.later.splice(i, 1); snack('Removed from Watch later'); }
      else { ST.later.unshift(id); if (!VX.has(id)) ST.vx[id] = { id, t: v.t, cid: v.cid, ch: v.ch, av: v.av, dur: v.dur, views: v.views, pub: v.pub, g: v.g, s: v.s }; snack('Saved to Watch later'); }
      saveST();
    } else if (a === 'share') {
      const u = 'https://youtu.be/' + id;
      if (window.GTNative && GTNative.share) GTNative.share(u);
      else if (navigator.share) navigator.share({ url: u }).catch(() => {});
      else navigator.clipboard && navigator.clipboard.writeText(u).then(() => snack('Link copied'));
    }
  });
  fd.addEventListener('click', e => {
    const k = e.target.closest('[data-km]'); if (k) { e.preventDefault(); menu(k.dataset.km); return; }
    const s = e.target.closest('[data-short]');
    if (s) {
      e.preventDefault();
      const row = s.closest('.rail, .sgrid') || fd, ids = [...row.querySelectorAll('[data-short]')].map(a => a.dataset.short);
      const rest = SH.filter(v => !ids.includes(v.id)).slice(0, 30);
      const list = ids.map(id => SH.find(v => v.id === id)).concat(rest).filter(Boolean).map(v => ({ id: v.id, t: v.t, ch: v.ch, cid: v.cid, av: v.av, views: v.views }));
      try { sessionStorage.setItem('gt.shorts.list', JSON.stringify(list)); } catch (x) { /* full */ }
      saveSess(); location.href = 'shorts.html?v=' + s.dataset.short;
      return;
    }
    if (e.target.closest('a[href^="watch.html"]')) { pvStop(); saveSess(); }
  });

  // ---------- snack and toast ----------
  let snT = 0;
  function snack(msg, undo) {
    const el = $('#snack'), b = el.querySelector('button');
    el.querySelector('span').textContent = msg; b.hidden = !undo;
    b.onclick = () => { el.classList.remove('on'); undo && undo(); };
    el.classList.add('on'); clearTimeout(snT); snT = setTimeout(() => el.classList.remove('on'), 4200);
  }
  let toT = 0;
  function toast(msg) { const el = $('#toast'); el.textContent = msg; el.classList.add('on'); clearTimeout(toT); toT = setTimeout(() => el.classList.remove('on'), 2800); }

  // ---------- muted previews: the card you stop on plays without sound (Wi-Fi only by default) ----------
  const pref = ST.set.preview || 'wifi';
  const topish = window.parent === window || (() => { try { return !!parent.GT_TABS && parent.parent === parent; } catch (e) { return false; } })();   // the app's top, or its tab frames (tabs.html)
  const pvAllowed = () => !!window.GTNative && topish && (pref === 'on' || (pref === 'wifi' && GTNative.unmetered && GTNative.unmetered()));
  const VIS = new Map(); let pvEl = null, pvTimer = 0, pvStill = 0;
  const SRC = new Map();
  const srcOf = id => { if (!SRC.has(id)) SRC.set(id, j('/api/play/' + id, 10000).catch(() => null)); return SRC.get(id); };
  function pvWatch(e) { if (e.intersectionRatio >= .85) VIS.set(e.target, e.intersectionRatio); else { VIS.delete(e.target); if (pvEl && pvEl.closest('.vc') === e.target) pvStop(); } }
  // YouTube sometimes refuses the open-ended request a plain <video> makes (403), so a preview streams the way the Watch
  // page does: Shaka asks for exact byte ranges of one small picture track. The plain way stays as the fallback.
  let SHK = null, pvSp = null;
  const shakaReady = () => SHK || (SHK = new Promise((ok, no) => { if (window.shaka) return ok(); const sc = document.createElement('script'); sc.src = 'vendor/shaka-dash.min.js'; sc.onload = () => ok(); sc.onerror = () => { SHK = null; no(new Error('shaka')); }; document.head.appendChild(sc); }));
  const xq = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const pvMpd = (r, D) => `<?xml version="1.0" encoding="UTF-8"?><MPD xmlns="urn:mpeg:dash:schema:mpd:2011" type="static" profiles="urn:mpeg:dash:profile:isoff-on-demand:2011" minBufferTime="PT1.5S" mediaPresentationDuration="PT${D || 1}S"><Period><AdaptationSet contentType="video" mimeType="${xq(r.mime || 'video/mp4')}" subsegmentAlignment="true"><Representation id="${xq(r.id)}" codecs="${xq(r.codecs)}" bandwidth="${r.bw | 0}" width="${r.w | 0}" height="${r.h | 0}"><BaseURL>${xq(r.url)}</BaseURL><SegmentBase indexRange="${r.index}"><Initialization range="${r.init}"/></SegmentBase></Representation></AdaptationSet></Period></MPD>`;
  async function pvShaka(v, r, D, start) {
    await shakaReady();
    if (pvEl !== v) return false;
    if (pvSp) { const old = pvSp; pvSp = null; await old.destroy().catch(() => {}); }
    const sp = pvSp = new shaka.Player();
    await sp.attach(v);
    sp.configure({ abr: { enabled: false }, streaming: { bufferingGoal: 12, rebufferingGoal: .5, retryParameters: { maxAttempts: 3, baseDelay: 300, timeout: 8000 } } });
    const u = URL.createObjectURL(new Blob([pvMpd(r, D)], { type: 'application/dash+xml' }));
    try { await sp.load(u, start, 'application/dash+xml'); } finally { URL.revokeObjectURL(u); }
    return pvEl === v && pvSp === sp;
  }
  function pvStop() { clearTimeout(pvTimer); if (pvSp) { const sp = pvSp; pvSp = null; sp.destroy().catch(() => {}); } if (!pvEl) return; const th = pvEl.parentNode; pvEl.pause(); pvEl.removeAttribute('src'); pvEl.load(); pvEl.remove(); if (th) th.classList.remove('pvon'); pvEl = null; }
  function pvPick() {
    if (!pvAllowed() || document.hidden) return;
    // the fully visible card closest to the middle of the screen
    let best = null, bd = 1e9; const mid = innerHeight * .45;
    for (const el of VIS.keys()) { const th = el.querySelector('.th'); if (!th) continue; const r = th.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - mid); if (d < bd) { bd = d; best = el; } }
    if (!best || (pvEl && pvEl.closest('.vc') === best)) return;
    pvStop(); pvStart(best);
  }
  async function pvStart(el) {
    const id = el.dataset.id, th = el.querySelector('.th');
    const s = await srcOf(id);
    if (!s || s.error || !el.isConnected || !VIS.has(el)) return;
    const qs = (s.qualities || []).filter(q => q.url && q.h).sort((a, b) => a.h - b.h);
    const q = qs.find(x => x.h >= 240 && /avc/.test(x.codec || '')) || qs.find(x => x.h >= 240) || qs[0];
    if (!q) return;
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.dataset.nopip = '1';   // a preview never goes to picture-in-picture
    const D = s.duration || 0, start = D > 600 ? Math.round(D * .12) : D > 120 ? 20 : 0;
    th.prepend(v); pvEl = v;
    const dv = ((s.dash && s.dash.video) || []).filter(r => /^avc1/.test(r.codecs || '') && r.h >= 240 && r.url && r.index && r.init).sort((a, b) => a.h - b.h)[0];
    let viaShaka = false;
    if (dv) { try { viaShaka = await pvShaka(v, dv, D, start); } catch (e) { viaShaka = false; } if (pvEl !== v) return; }
    if (!viaShaka) { if (pvSp) { const sp = pvSp; pvSp = null; await sp.destroy().catch(() => {}); } if (pvEl !== v) return; v.src = q.url + (start ? '#t=' + start : ''); }
    const bar = th.querySelector('.pv i'); bar.style.transition = 'none'; bar.style.width = '0';
    v.addEventListener('playing', () => { if (pvEl !== v) return; v.classList.add('on'); th.classList.add('pvon'); requestAnimationFrame(() => { bar.style.transition = 'width 20s linear'; bar.style.width = '100%'; }); pvTimer = setTimeout(pvStop, 20000); }, { once: true });
    v.addEventListener('error', () => { if (pvEl === v) pvStop(); }, { once: true });
    v.play().catch(() => {});
    // the next card's stream address is ready before you reach it
    const nx = el.nextElementSibling && el.nextElementSibling.classList.contains('vc') ? el.nextElementSibling : null;
    if (nx) srcOf(nx.dataset.id);
  }
  addEventListener('scroll', () => { clearTimeout(pvStill); if (pvEl && !VIS.has(pvEl.closest('.vc'))) pvStop(); pvStill = setTimeout(pvPick, 700); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pvStop(); });
  addEventListener('pagehide', pvStop);

  // ---------- start ----------
  async function start() {
    chips();
    try { SIGN = Object.assign(SIGN, await j('/api/signedin', 3000)); chips(); } catch (e) { /* the desktop app has no sign-in */ }
    let sess = null; try { sess = JSON.parse(sessionStorage.getItem(SK)); } catch (e) { /* none */ }
    // back from a video: the same feed, where you were. From the tab bar: the same feed, but at the top, so the first
    // pull refreshes (it reopened deep in the old list, and pulling just scrolled up)
    let ret = false; try { ret = sessionStorage.getItem('gt.feed.ret') === '1'; sessionStorage.removeItem('gt.feed.ret'); } catch (e) { /* none */ }
    const navT = ((performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {}).type;
    if (navT === 'back_forward') ret = true;
    catalogPools();
    if (sess && Date.now() - sess.at < 45 * 6e4 && sess.html && sess.shown && sess.shown.length) {
      // coming back: the same feed, where you left it
      CHIP = sess.chip || 'all'; if (CHIP.startsWith('my:')) { const mg = myOf(CHIP); if (mg) { MYS = new Set(mg.cs); myLoad(mg); } else CHIP = 'all'; } chips();
      fd.innerHTML = sess.html.replace(/<section class="signin"[\s\S]*?<\/section>/, '');
      if (!ret) fd.insertAdjacentHTML('afterbegin', signCard());
      fd.querySelectorAll('.vc').forEach(el => { el.removeAttribute('data-o'); el.classList.remove('gone', 'fresh'); el.style.display = ''; });
      fd.querySelectorAll('.th video').forEach(v => v.remove()); fd.querySelectorAll('.th.pvon').forEach(t => t.classList.remove('pvon'));
      sess.shown.forEach(v => { F.ids.add(v.id); F.shown.push(v); IN.add(v.id); F.lastCh.push(v.cid); });
      (sess.sh || []).forEach(id => F.shortsShown.add(id));
      F.lastCh = F.lastCh.slice(-10);
      // remove what was drawn from the pools so it isn't drawn twice
      KS.forEach(k => { POOL[k] = POOL[k].filter(v => !F.ids.has(v.id)); });
      observe();
      requestAnimationFrame(() => scrollTo(0, ret ? sess.y || 0 : 0));
      Promise.all([ytPools(), relatedPools(), newPools(), genrePools()]).then(() => react(sess.top)).catch(() => {});
      return;
    }
    // first visit this session: signed in, wait for your YouTube feed so it leads; otherwise the catalog draws at once
    // and YouTube's picks, new uploads and sub-genre searches join as they arrive
    fd.innerHTML = signCard();
    const early = !SIGN.signedIn && POOL.C.length ? draw(4) : 0;
    // only your YouTube feed is waited for, and at most 2.5 s: the page draws with it (or the catalog) and the other
    // sources join the pool as they arrive (waiting for all four, up to 6 s, made the Feed feel slow to open)
    const ytP = ytPools().catch(() => {});
    const all = Promise.all([ytP, relatedPools(), newPools(), genrePools()]).catch(() => {});
    await Promise.race([SIGN.signedIn ? ytP : all, new Promise(r => setTimeout(r, SIGN.signedIn ? 2500 : 1500))]);
    all.then(() => { if (near() && !drawing) draw(); });
    if (!early) { fd.innerHTML = signCard(); }
    if (!poolSize() && !fd.children.length) { empty(); return; }
    draw(early ? 6 : 10);
    setTimeout(() => promote().then(() => { if (near()) draw(); }), 25000);
  }
  // "Hide Shorts" on a Shorts row: a second tap hides them everywhere for good (Settings › Feed and Shorts brings them back)
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-shhide]'); if (!b) return;
    e.preventDefault();
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Hide everywhere?'; b.classList.add('sure'); setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = 'Hide Shorts'; b.classList.remove('sure'); } }, 4000); return; }
    let o = {}; try { o = JSON.parse(localStorage.getItem('gt.app.v1')) || {}; } catch (x) { /* none */ }
    if (o.v !== 2) return;
    o.set = o.set || {}; o.set.shortsCap = 0; gtStore.set('gt.app.v1', JSON.stringify(o));
    document.querySelectorAll('.srow, .sgrid, .sgh').forEach(x => x.remove());
    if (CHIP === 'shorts') { CHIP = 'all'; }
    chips(); toast('Shorts are hidden everywhere. Settings › Feed and Shorts brings them back.');
  }, true);
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="watch.html"], [data-short]'); if (a) try { sessionStorage.setItem('gt.feed.ret', '1'); } catch (x) { /* full */ } }, true);
  // a page restored from the back-forward cache: the history may have a new video on top
  addEventListener('pageshow', e => { if (!e.persisted) return; let t = null; try { t = JSON.parse(sessionStorage.getItem(SK)).top; } catch (x) { /* none */ } try { const s = JSON.parse(localStorage.getItem('gt.app.v1')); hist.splice(0, hist.length, ...(s.hist || []).filter(h => h && h.id).sort((a, b) => (b.at || 0) - (a.at || 0))); } catch (x) { /* none */ } react(t); });
  start();
})();
