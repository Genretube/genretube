'use strict';
/* Genre TV: one endless channel per genre. It plays checked long videos from the genre back to back,
   never the same creator twice in a row, leaning on the creators and sub-genres you watch, skipping what
   you've finished and what you skipped. The queue lives on this device (gt.tv.v1) and grows as it plays.
   Loaded on the watch page before watch-data.js; needs PD (gt-data.js). */
window.GT_TV = (function () {
  const KEY = 'gt.tv.v1', SKIP = 'gt.tv.skip', MIN = 480, KEEP = 12 * 3600e3;
  const rd = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* full */ } };
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
  let _cv = null; const CV = () => { if (!_cv) { _cv = new Map(); PD.v.forEach(r => _cv.set(r[0], r)); } return _cv; };
  const days = d => (Date.now() - Date.parse(d || '2000-01-01')) / 864e5;

  // what this person likes inside the genre: creators and sub-genres from what they finished or watched a while
  function taste(SH) {
    const CI = CV();
    const ch = new Map(), sub = new Map(); let n = 0;
    (SH.hist || []).slice(0, 400).forEach(h => {
      const r = CI.get(h.id); if (!r) return; const w = (h.p || 0) >= .5 ? 1 : .4, c = PD.ch[r[2]]; if (!c) return;
      ch.set(c.id, (ch.get(c.id) || 0) + w); const s = r[6] || c.s; if (s) sub.set(s, (sub.get(s) || 0) + w); n += w;
    });
    return { ch, sub, n: Math.max(1, n) };
  }

  // the next stretch of the channel, `want` videos long, after `after` (ids already queued)
  function more(g, SH, after, want, seed) {
    const watched = new Set((SH.hist || []).filter(h => (h.p || 0) >= .9).map(h => h.id));
    const ni = new Set(SH.ni || []), mut = new Set(SH.mut || []), fol = new Set(SH.fol || []), had = new Set(after);
    const sk = rd(SKIP) || {}, t = taste(SH);
    const pool = [];
    PD.v.forEach(r => {
      const c = PD.ch[r[2]];
      if (!c || c.g !== g || c.v !== 'p' || r[3] < MIN || had.has(r[0]) || watched.has(r[0]) || ni.has(r[0]) || mut.has(c.id)) return;
      const s = r[6] || c.s;
      const sc = Math.log10(1 + r[4]) * .55                       // what people watch
        + (days(r[5]) < 60 ? .5 : 0)                               // a little news on the channel
        + (fol.has(c.id) ? 1.4 : 0)                                // creators you follow
        + Math.min(1.8, (t.ch.get(c.id) || 0) * .45)               // creators you finish
        + (s ? 2.2 * (t.sub.get(s) || 0) / t.n : 0)                // sub-genres you watch
        - Math.min(2.4, (sk[c.id] || 0) * .8)                      // creators you keep skipping
        + hash(seed + r[0]) * 1.6;                                 // a different channel every day
      pool.push([sc, r, c.id]);
    });
    pool.sort((a, b) => b[0] - a[0]);
    // deal: never the same creator twice in a row, at most once in any eight, and each creator's next turn
    // counts for less, so the channel goes round the whole genre instead of looping its eight biggest names
    const cidOf = id => { const r = CV().get(id); return r && PD.ch[r[2]].id; };
    const recent = after.slice(-7).map(cidOf), used = new Map();
    after.forEach(id => { const c = cidOf(id); if (c) used.set(c, (used.get(c) || 0) + 1); });
    const left = pool.slice(0, 900), out = [];
    while (out.length < want && left.length) {
      let k = -1, best = -1e9;
      for (let i = 0; i < left.length; i++) {
        const x = left[i]; if (recent.includes(x[2])) continue;
        const v = x[0] - 1.3 * (used.get(x[2]) || 0); if (v > best) { best = v; k = i; }
      }
      if (k < 0) k = left.findIndex(x => x[2] !== recent[recent.length - 1]);
      if (k < 0) break;
      const [x] = left.splice(k, 1); out.push(x[1][0]); recent.push(x[2]); if (recent.length > 7) recent.shift();
      used.set(x[2], (used.get(x[2]) || 0) + 1);
    }
    return out;
  }

  // the channel's queue with `vid` in it (or where you left it), grown so at least `ahead` videos wait after it
  function queue(g, SH, vid, ahead = 25) {
    const all = rd(KEY) || {}; let q = all[g];
    if (!q || Date.now() - q.at > KEEP || (vid && !q.ids.includes(vid))) {
      const seed = g + ':' + new Date().toISOString().slice(0, 10) + ':' + Math.floor(Math.random() * 1e6);
      q = { ids: vid ? [vid] : [], at: Date.now(), seed, cur: vid || '' };
      q.ids.push(...more(g, SH, q.ids, ahead + 15, seed));
    }
    if (!vid) {
      // coming back to the channel: the one you were on, unless you finished it
      const done = new Set((SH.hist || []).filter(h => (h.p || 0) >= .9).map(h => h.id));
      const i = Math.max(0, q.ids.indexOf(q.cur));
      vid = q.ids.slice(i).find(id => !done.has(id)) || '';
      if (!vid) { q.ids.push(...more(g, SH, q.ids, ahead + 15, q.seed)); vid = q.ids.slice(i).find(id => !done.has(id)) || ''; }
    }
    const at = q.ids.indexOf(vid);
    if (q.ids.length - at - 1 < ahead) q.ids.push(...more(g, SH, q.ids, ahead + 15, q.seed));
    if (q.ids.length > 400) { const cut = Math.max(0, at - 40); q.ids = q.ids.slice(cut); }
    q.cur = vid; q.at = Date.now(); all[g] = q; wr(KEY, all);
    return { ids: q.ids, at: q.ids.indexOf(vid), vid };
  }

  // skipped early: that creator comes round less on this channel
  function skipped(cid) { if (!cid) return; const s = rd(SKIP) || {}; s[cid] = Math.min(4, (s[cid] || 0) + 1); wr(SKIP, s); }
  function finished(cid) { if (!cid) return; const s = rd(SKIP) || {}; if (s[cid]) { s[cid] = Math.max(0, s[cid] - .5); wr(SKIP, s); } }

  // genres that have a channel: enough checked long videos
  function channels() {
    const n = {}; PD.v.forEach(r => { const c = PD.ch[r[2]]; if (c && c.v === 'p' && r[3] >= MIN) n[c.g] = (n[c.g] || 0) + 1; });
    return PD.genres.filter(g => (n[g.id] || 0) >= 30).map(g => ({ id: g.id, n: g.n, c: g.c, count: n[g.id] }));
  }
  return { queue, skipped, finished, channels, MIN };
})();
