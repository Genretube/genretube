'use strict';
/* Recommendations engine.
   - Tokenizes titles + tags down to 2-char domain terms (ai, ml, cpu, gpu, dna, ww2...) plus bigrams
   - Builds a topic/keyword taste vector (T.tok), creator/sub-genre taste, and short-term session intent (T.sessTok)
   - Penalizes quick bounces instead of rewarding them; scales positive weight by log(watch minutes)
   - Uses Bayesian-smoothed like-rate quality, smooth freshness decay, and local YouTube co-watch graph (gt.cowatch.v1)
   - Diversifies results on purpose (at most perCh per creator and perSub per sub-genre) */
const STOP = new Set(('a an and are as at be been before being between both but by can could did do does doing done down during each else for from further had has have having he her here hers him his how if in into is it its just know last like made make many may me more most much must my new no nor not now of off on once only or other our out over own part really right same see she should since so some still such than that the their them then there these they this those through to too under until up us very want was we well were what when where which while who why will with would you your ' +
  'about after again all almost also always among another any because every first full get got going good great guide history hour hours inside life little long look lot lots make making minute minutes most never next official one part people play playing review said say says story stories thing things think time two three four five video videos watch watching way ways whole world year years').split(' '));
const TOKRE = /[a-z0-9]{2,}/g, DIG = /^\d+$/;
const tokens = (t, tags) => {
  const m = ((t || '') + ' ' + (Array.isArray(tags) ? tags.slice(0, 8).join(' ') : '')).toLowerCase().match(TOKRE);
  if (!m) return [];
  const words = [], out = [], seenT = new Set();
  for (const x of m) {
    if (STOP.has(x) || (DIG.test(x) && x.length !== 4)) continue;
    words.push(x);
    if (!seenT.has(x)) { seenT.add(x); out.push(x); }
  }
  for (let i = 0; i < words.length - 1; i++) {
    const bg = words[i] + '_' + words[i + 1];
    if (!seenT.has(bg)) { seenT.add(bg); out.push(bg); }
  }
  return out;
};
let TOK = null, DF = null;
let IDXN = -1, IDXI = 0;
function index(until) {   // only the videos added since the last call are read: the list grows while you browse
  if (TOK && IDXN === V.length) return true;
  if (!TOK) { TOK = new Map(); DF = new Map(); IDXI = 0; }
  if (IDXI > V.length) IDXI = 0;
  while (IDXI < V.length) {   // "until": stop at that moment and go on from here next time (Home starts in small pieces)
    if (until && !(IDXI & 63) && performance.now() > until) return false;
    const v = V[IDXI++];
    if (TOK.has(v.id)) continue;
    const ts = tokens(v.t, v.tags);
    TOK.set(v.id, ts);
    for (const x of ts) DF.set(x, (DF.get(x) || 0) + 1);
  }
  IDXN = V.length;
  return true;
}
// strongest first, each video's score worked out once (inside a sort it was worked out again for every comparison).
// top: only that many are wanted: they come back in a new list, and the thousands below them are never sorted
const rank = (list, score, top) => {
  const n = list.length, sc = new Float64Array(n), at = [];
  for (let i = 0; i < n; i++) sc[i] = score(list[i]);
  const cut = top && n > top * 2 ? sc.slice().sort()[n - top] : NaN;
  for (let i = 0; i < n; i++) if (cut !== cut || sc[i] >= cut) at.push(i);
  at.sort((a, b) => sc[b] - sc[a]);
  const out = at.map(i => list[i]);
  if (top) return out.slice(0, top);
  for (let i = 0; i < n; i++) list[i] = out[i];
  return list;
};
const idf = x => {
  const base = Math.log((V.length + 1) / ((DF.get(x) || 0) + 1));
  return x.includes('_') ? base * 1.35 : base;   // bigrams carry sharper topic signal
};
function sim(a, b) {
  const ta = TOK.get(a.id) || tokens(a.t, a.tags), tb = TOK.get(b.id) || tokens(b.t, b.tags);
  let s = 0;
  for (const x of tb) if (ta.includes(x)) s += idf(x);
  return s;
}

// ---------- Bayesian quality score per video (normalized by genre median likeRate) ----------
let GMED = null;
function genreMedianLikeRate() {
  if (GMED && GMED.n === V.length) return GMED.m;
  const by = new Map();
  for (const v of V) {
    if (v.views >= 1000 && v.likes) {
      const r = v.likes / v.views;
      (by.get(v.g) || by.set(v.g, []).get(v.g)).push(r);
    }
  }
  const m = new Map();
  by.forEach((l, g) => { l.sort((a, b) => a - b); m.set(g, l[l.length >> 1] || 0.03); });
  GMED = { n: V.length, m };
  return m;
}
function qualityScore(v) {
  if (!v.views || !v.likes) return 0;
  const gMed = genreMedianLikeRate().get(v.g) || 0.03;
  // Bayesian smoothed like rate with prior weight of 2000 views
  const bayes = (v.likes + 2000 * gMed) / (v.views + 2000);
  const ratio = bayes / Math.max(0.008, gMed);
  return Math.max(-0.5, Math.min(1.6, (ratio - 1) * 1.4));
}

// ---------- Local YouTube co-watch graph (populated by watch-data.js) ----------
const CWK = 'gt.cowatch.v1';
let CW = null, cwAt = 0;
function readCoWatch() {
  if (CW && Date.now() - cwAt < 15000) return CW;
  try { CW = JSON.parse(localStorage.getItem(CWK) || '{}') || {}; } catch (e) { CW = {}; }
  cwAt = Date.now();
  return CW;
}

// ---------- What you like: topic tokens + creators + sub-genres + short-term session intent ----------
let TASTE = null, tasteKey = '';
function taste() {
  let pSum = 0;
  for (const k in S.p.prog) pSum += S.p.prog[k];
  const key = S.p.hist.length + '|' + S.liked.size + '|' + S.p.disliked.length + '|' + S.creators.size + '|' + Math.round(pSum * 100);
  if (TASTE && key === tasteKey) return TASTE;
  index();
  const ch = new Map(), sub = new Map(), tok = new Map(), sessTok = new Map(), sessSub = new Map(), cw = new Map();
  const add = (m, k, x) => m.set(k, (m.get(k) || 0) + x);
  const now = Date.now(), SESS_MS = 3 * 3600e3;
  const cwMap = readCoWatch();

  S.p.hist.slice(0, 200).forEach(([id, at], i) => {
    const v = vid(id);
    if (!v) return;
    const p = S.p.prog[id] || 0;
    const durS = secs(v.dur) || 600;
    const watchedS = p * durS;
    const isLiked = S.liked.has(id);
    // Bounce penalty: opened >90s video and left under 8% (<45s) without liking
    let w;
    if (!isLiked && durS > 90 && p > 0 && p < 0.08 && watchedS < 45) {
      w = -0.45;
    } else if (p < 0.08 && !isLiked) {
      w = 0.05;
    } else if (p < 0.35 && !isLiked) {
      w = 0.25;
    } else {
      const timeScale = Math.min(2.4, 0.7 + Math.log10(Math.max(1, watchedS / 60)));
      w = (p > 0.75 ? 1.5 : 1.0) * timeScale;
    }
    w *= (1 - i / 260);

    add(ch, v.ch, w);
    if (!v.ext || v.s) add(sub, v.g + '/' + v.s, w);
    const ts = TOK.get(v.id) || tokens(v.t, v.tags);
    const tokW = w / Math.max(2, Math.sqrt(ts.length));
    for (const x of ts) add(tok, x, tokW * Math.min(2.5, idf(x) / 3));

    // Short-term session intent (videos watched in last 3 hours with real engagement)
    if (at && now - at < SESS_MS && w > 0.3 && i < 6) {
      const sw = w * (1 - i * 0.15);
      for (const x of ts) add(sessTok, x, (sw / Math.max(2, Math.sqrt(ts.length))) * Math.min(2.5, idf(x) / 3));
      if (!v.ext || v.s) add(sessSub, v.g + '/' + v.s, sw);
    }

    // Co-watch neighborhood from engaged/liked videos
    if ((w > 0.6 || isLiked) && Array.isArray(cwMap[id])) {
      const cwW = Math.min(2.0, w * 0.7);
      cwMap[id].forEach((rid, idx) => add(cw, rid, cwW * Math.max(0.35, 1 - idx * 0.05)));
    }
  });

  S.liked.forEach(id => {
    const v = vid(id);
    if (!v) return;
    add(ch, v.ch, 2.0);
    if (!v.ext || v.s) add(sub, v.g + '/' + v.s, 1.5);
    const ts = TOK.get(v.id) || tokens(v.t, v.tags);
    const tw = 1.6 / Math.max(2, Math.sqrt(ts.length));
    for (const x of ts) add(tok, x, tw * Math.min(2.5, idf(x) / 3));
    if (Array.isArray(cwMap[id])) cwMap[id].forEach((rid, idx) => add(cw, rid, 1.2 * Math.max(0.35, 1 - idx * 0.05)));
  });

  S.p.disliked.forEach(id => {
    const v = vid(id);
    if (!v) return;
    add(ch, v.ch, -3.0);
    if (!v.ext || v.s) add(sub, v.g + '/' + v.s, -1.5);
    const ts = TOK.get(v.id) || tokens(v.t, v.tags);
    const tw = -1.8 / Math.max(2, Math.sqrt(ts.length));
    for (const x of ts) add(tok, x, tw);
  });

  S.creators.forEach(n => add(ch, n, 1.5));
  tasteKey = key;
  TASTE = { ch, sub, tok, sessTok, sessSub, cw };
  return TASTE;
}

function tokSim(v, map) {
  if (!map || !map.size) return 0;
  const ts = TOK.get(v.id) || tokens(v.t, v.tags);
  let s = 0;
  for (const x of ts) { const w = map.get(x); if (w) s += w; }
  return s;
}

const seen = id => (S.p.prog[id] || 0) >= .9;
// keep the order, but no creator more than `perCh` times and no sub-genre more than `perSub` times
function diversify(list, n, o = {}) {
  const perCh = o.perCh || 2, perSub = o.perSub || 5, cc = new Map(), sc = new Map(), out = [], rest = [];
  if (o.avoid) cc.set(o.avoid, perCh - (o.avoidCap ?? 1));
  for (const v of list) {
    if (out.length >= n) break;
    const c = cc.get(v.ch) || 0, s = sc.get(v.g + '/' + v.s) || 0;
    if (c >= perCh || s >= perSub) { rest.push(v); continue; }
    if (o.avoid && v.ch === o.avoid && out.length < 2) { rest.push(v); continue; }
    out.push(v); cc.set(v.ch, c + 1); sc.set(v.g + '/' + v.s, s + 1);
  }
  return out.length >= n || o.strict ? out : out.concat(rest.slice(0, n - out.length));
}

// every catalog video scored against the one you're on, once per video (and again only when your taste changes)
let RSC = { key: '', m: null, i: 0 };
// until: stop there and carry on at the next call (Home's preparation does it in small pieces); true once all are scored
function relFill(w, until) {
  index(); const T = taste();
  // the list grows while you browse: only the new ones are scored (one new video used to score all of them again)
  const key = w.id + '|' + tasteKey;
  if (RSC.key !== key || RSC.i > V.length) RSC = { key, m: new Map(), i: 0 };
  if (RSC.i < V.length) {
    const wt = new Map((TOK.get(w.id) || tokens(w.t, w.tags)).map(x => [x, idf(x)]));
    const simW = v => { let s = 0; for (const x of TOK.get(v.id) || tokens(v.t, v.tags)) { const i = wt.get(x); if (i) s += i; } return s; };
    const cwMap = readCoWatch(), wCo = new Set(cwMap[w.id] || []);
    const m = RSC.m;
    for (; RSC.i < V.length; RSC.i++) {
      if (until && !(RSC.i & 31) && performance.now() > until) return false;
      const v = V[RSC.i];
      const fresh = v.pub ? 0.65 * Math.exp(-Math.max(0, daysAgo(v.pub)) / 45) : 0;
      const tTopic = Math.max(-1.5, Math.min(2.5, tokSim(v, T.tok)));
      const sTopic = Math.max(0, Math.min(2.0, tokSim(v, T.sessTok)));
      const coScore = (wCo.has(v.id) ? 2.6 : 0) + Math.min(2.2, T.cw.get(v.id) || 0);
      m.set(v,
        2.3 * Math.min(6, simW(v))
        + (v.g === w.g && v.s === w.s ? 2.6 : 0)
        + (v.g === w.g ? 1.1 : 0)
        + .65 * Math.max(-3, Math.min(3, T.ch.get(v.ch) || 0))
        + .45 * Math.max(-2, Math.min(3, T.sub.get(v.g + '/' + v.s) || 0))
        + 0.75 * tTopic + 0.6 * sTopic + coScore
        + v.sig / 6 + qualityScore(v) + fresh
      );
    }
  }
  return true;
}
function relatedTo(w, base, top) {
  relFill(w);
  const sc = v => (RSC.m.get(v) ?? 0) - (seen(v.id) ? 6 : 0) - (S.p.prog[v.id] ? 1 : 0);
  return rank(base, sc, top || base.length || 1);
}

upPool = function (w, f) {   // eslint-disable-line no-global-assign
  const base = V.filter(v => v.id !== w.id && ok(v) && !S.p.disliked.includes(v.id) && !S.p.queue.includes(v.id));
  const bySig = (a, b) => b.sig - a.sig;
  const by = {
    all: () => diversify(relatedTo(w, base), 14, { perCh: 2, perSub: 5, avoid: w.ch }),
    creator: () => base.filter(v => v.ch === w.ch).sort((a, b) => (seen(a.id) - seen(b.id)) || (b.pub || '').localeCompare(a.pub || '')),
    sub: () => diversify(relatedTo(w, base.filter(v => v.g === w.g && v.s === w.s)), 14, { perCh: 2, perSub: 99, avoid: w.ch }),
    genre: () => diversify(relatedTo(w, base.filter(v => v.g === w.g && v.s !== w.s)), 14, { perCh: 2, perSub: 3 }),
    later: () => [...S.saved].reverse().map(vid).filter(v => v && base.includes(v)),
    short: () => diversify(relatedTo(w, base.filter(v => secs(v.dur) < 1800)), 14, { perCh: 2, avoid: w.ch }),
    diff: () => diversify(base.filter(v => v.g !== w.g && !seen(v.id)).sort(bySig), 14, { perCh: 1, perSub: 2 }),
    // deep cuts: liked far more than they were watched, compared with the same creator's usual views
    deep: () => diversify(base.filter(v => v.g === w.g && isDeep(v) && !seen(v.id)).sort((a, b) => deepScore(b) - deepScore(a)), 14, { perCh: 1, perSub: 4 }),
    follow: () => diversify(relatedTo(w, base.filter(v => S.creators.has(v.ch) && !seen(v.id))), 14, { perCh: 2, perSub: 6 }),
    new: () => diversify(base.filter(v => v.pub && daysAgo(v.pub) <= 45 && (v.g === w.g || S.follow.has(v.g) || S.creators.has(v.ch))).sort((a, b) => (b.pub || '').localeCompare(a.pub || '')), 14, { perCh: 1, perSub: 4 }),
    classic: () => diversify(relatedTo(w, base.filter(v => v.pub && daysAgo(v.pub) > 365 * 3 && v.g === w.g && v.sig >= 1)), 14, { perCh: 1, perSub: 5 }),
    long: () => diversify(relatedTo(w, base.filter(v => secs(v.dur) >= 2700)), 14, { perCh: 1, perSub: 4, avoid: w.ch }),
  };
  return (by[f] || by.all)().slice(0, 14);
};

// deep cuts: a video with few views for its creator but a strong like ratio (people who found it loved it)
let CHMED = null;
function chMedian() {
  if (CHMED && CHMED.n === V.length) return CHMED.m;
  const by = new Map(); V.forEach(v => { if (v.views) (by.get(v.ch) || by.set(v.ch, []).get(v.ch)).push(v.views); });
  const m = new Map(); by.forEach((l, ch) => { l.sort((a, b) => a - b); m.set(ch, l[l.length >> 1]); });
  CHMED = { n: V.length, m }; return m;
}
const likeRate = v => (v.likes && v.views ? v.likes / v.views : 0);
function isDeep(v) { const med = chMedian().get(v.ch); return !!(v.views && med && v.views < med * .45 && likeRate(v) >= .025 && v.views >= 2000); }
function deepScore(v) { const med = chMedian().get(v.ch) || v.views; return likeRate(v) * 40 + Math.log10(med / v.views) + v.sig / 4; }

// Home: "How long have you got?" picks
pickPool = function () {   // eslint-disable-line no-global-assign
  const L = LENS.find(l => l[0] === S.len), T = taste();
  const skip = new Set([...PICKS.map(p => p[0]), ...CONT.map(c => c[0])]);
  const score = v => {
    const fresh = v.pub ? 0.7 * Math.exp(-Math.max(0, daysAgo(v.pub)) / 45) : 0;
    const tTopic = Math.max(-1.5, Math.min(3.5, tokSim(v, T.tok)));
    const sTopic = Math.max(0, Math.min(2.5, tokSim(v, T.sessTok)));
    const cw = Math.min(2.5, T.cw.get(v.id) || 0);
    return (S.follow.has(v.g) ? 3 : 0) * mixW(v.g) + v.sig / 3
      + 1.2 * Math.max(-2, Math.min(3, T.sub.get(v.g + '/' + v.s) || 0))
      + .8 * Math.max(-3, Math.min(3, T.ch.get(v.ch) || 0))
      + 1.1 * tTopic + 0.9 * sTopic + cw + qualityScore(v)
      - (seen(v.id) ? 8 : 0) + fresh;
  };
  const pool = V.filter(v => ok(v) && !skip.has(v.id) && !S.p.disliked.includes(v.id) && secs(v.dur) >= L[2] && secs(v.dur) < L[3])
    .map(v => [v, score(v)]).sort((a, b) => b[1] - a[1]).slice(0, 400).map(x => x[0]);
  return diversify(pool, 40, { perCh: 1, perSub: 2 });
};
const _newItems = newItems;
newItems = function () {   // eslint-disable-line no-global-assign
  return diversify(_newItems().concat(), 16, { perCh: 2, perSub: 6 });
};
