// Genres board data, from the app's own data (gt-data.js): every genre with its art, counts and sub-genres,
// its biggest creators that passed the slop check, and the most watched videos of its biggest sub-genres
// (the app sorts a sub-genre's rail by views). "New this week" is added by fetch_genres.py from the creators' RSS.
const fs = require('fs');
let pd = fs.readFileSync('C:/Users/stopi/genretube/app/gt-data.js', 'utf8').replace(/^const PD=/m, 'global.PD='); eval(pd);
const clean = t => t.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}\uFE0F]/gu, '').replace(/\s{2,}/g, ' ').trim();
const clock = s => { const h = s / 3600 | 0, m = (s % 3600) / 60 | 0, x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
// the app hides shouting, drama and gambling titles wherever they come from (feed.js)
const BAITW = /\b(won'?t believe|scared me|how is this legal|insane|shocking|gone wrong|you need to see|must watch|mind[- ]?blowing|terrifying|i can'?t believe|this changes everything|nobody talks about|stop doing this)\b/i;
const DRAMA = /\b(drama|exposed|lying|lied|sue[sd]? me|might sue|beef with|cancell?ed|apology video|rainbet|stake\.com|gambl\w*|casino|betting)\b/i;
const caps = t => { const w = t.match(/[A-Za-z]{3,}/g) || []; return w.filter(x => x === x.toUpperCase()).length / Math.max(1, w.length); };
const bait = t => BAITW.test(t) || DRAMA.test(t) || caps(t) * 1.5 >= .6;

const SUBS_MAX = 6, PER_SUB = 8, PER_CREATOR = 2, CREATORS = 14;
// a rail is the sub-genre's most watched videos, at most two from one creator, no repeated titles
const rail = rows => { const n = {}, seen = new Set(), out = [];
  for (const r of rows.sort((a, b) => b[4] - a[4])) { const t = clean(r[1]).toLowerCase();
    if (seen.has(t) || (n[r[2]] || 0) >= PER_CREATOR || (t.match(/[a-z]{2,}/g) || []).length < 2) continue;
    seen.add(t); n[r[2]] = (n[r[2]] || 0) + 1; out.push(r); if (out.length === PER_SUB) break; }
  return out; };
const out = { genres: [], creators: {} };
for (const g of PD.genres) {
  const chs = PD.ch.map((c, i) => [c, i]).filter(([c]) => c.g === g.id && c.v === 'p');
  const crs = chs.map(([c]) => c).sort((a, b) => (b.su || 0) - (a.su || 0));
  crs.slice(0, CREATORS).forEach(c => { out.creators[c.id] = { n: c.n, av: c.av, su: c.su || 0 }; });
  const idx = new Set(chs.map(([, i]) => i));
  const vids = PD.v.filter(r => idx.has(r[2]) && !bait(r[1]));
  const bySub = {}; for (const r of vids) (bySub[r[6]] = bySub[r[6]] || []).push(r);
  const subs = g.subs.filter(s => (bySub[s.id] || []).length >= PER_SUB).sort((a, b) => (bySub[b.id].length) - (bySub[a.id].length)).slice(0, SUBS_MAX)
    .map(s => ({ id: s.id, n: s.n, nv: Math.max(s.nv || 0, bySub[s.id].length),
      v: rail(bySub[s.id]).map(r => { const c = PD.ch[r[2]]; out.creators[c.id] = out.creators[c.id] || { n: c.n, av: c.av, su: c.su || 0 };
        return { id: r[0], t: clean(r[1]), ch: c.n, cid: c.id, dur: clock(r[3]), views: r[4], pub: r[5], g: g.id }; }) }));
  out.genres.push({ id: g.id, n: g.n, c: g.c, cr: g.cr, nv: g.nv, art: g.art, nsub: g.subs.length, subs, top: crs.slice(0, CREATORS).map(c => c.id), rss: crs.slice(0, 10).map(c => c.id) });
}
fs.writeFileSync('genres-src.json', JSON.stringify(out, null, 1));
console.log(out.genres.length, 'genres,', out.genres.reduce((a, g) => a + g.subs.length, 0), 'sub-genre rails,', out.genres.reduce((a, g) => a + g.subs.reduce((b, s) => b + s.v.length, 0), 0), 'videos,', Object.keys(out.creators).length, 'creators');
for (const g of out.genres) console.log(g.id.padEnd(12), g.subs.map(s => s.n + '(' + s.nv + ')').join(', '));
