// Following board data: the creators you follow (real channels from the app's catalog, gt-data.js) and their
// real uploads from YouTube's RSS (feed-rss.json, fetched for the Feed board), plus uploads this week from
// passed creators you don't follow in your genres. Shorts are left out. fetch_following.py adds lengths and pictures.
const fs = require('fs');
eval(fs.readFileSync('C:/Users/stopi/genretube/app/gt-data.js', 'utf8').replace(/^const PD=/m, 'global.PD='));
const RSS = JSON.parse(fs.readFileSync('feed-rss.json', 'utf8'));
const byName = {}; PD.ch.forEach(c => byName[c.n] = c);
const FOL = ['Practical Engineering', 'Branch Education', 'Asianometry', 'Technology Connections', 'Kurzgesagt – In a Nutshell',
  'Tasting History with Max Miller', 'Steve Mould', 'Real Engineering', 'Veritasium', '3Blue1Brown', 'Wendover Productions', 'Tom Scott',
  'Map Men', 'NileRed', 'Numberphile', 'CGP Grey', 'Chinese Cooking Demystified', 'Jet Lag: The Game', 'Primitive Technology'];
const GF = ['science', 'history', 'engineering', 'docs', 'food'];       // the genres you follow (same five as every board)
const TODAY = new Date('2026-12-22T12:00:00Z');
const days = iso => (TODAY - new Date(iso)) / 864e5;
const clean = t => t.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\u200d]/gu, '').replace(/\s{2,}/g, ' ').trim();
// how often it uploads, the app's words (following.html pace())
const out = { creators: {}, fol: [], vids: [], gf: GF };
for (const [name, list] of Object.entries(RSS)) {
  const c = byName[name]; if (!c) continue;
  const f = FOL.includes(name), longs = list.filter(v => !v.short);
  if (!f && !GF.includes(c.g)) continue;
  const keep = f ? longs.slice(0, 12) : longs.filter(v => days(v.pub) <= 7).slice(0, 2);
  if (!keep.length && !f) continue;
  out.creators[c.id] = { n: c.n, su: c.su || 0, g: c.g, s: c.s, vf: !!c.vf, av: c.av || '', b: c.b || '',
    last: longs.length ? longs[0].pub.slice(0, 10) : '', n56: longs.filter(v => days(v.pub) <= 56).length };
  if (f) out.fol.push(c.id);
  keep.forEach(v => out.vids.push({ id: v.id, t: clean(v.t), at: v.pub, pub: v.pub.slice(0, 10), views: v.views, cid: c.id, ch: c.n, g: c.g }));
}
// every genre's sub-genres, for Manage > Genres (the app's parts you turn on and off)
out.gsubs = Object.fromEntries(PD.genres.map(g => [g.id, (g.subs || []).map(x => [x.id, x.n, x.nv || 0])]));
out.fol.sort((a, b) => FOL.indexOf(out.creators[a].n) - FOL.indexOf(out.creators[b].n));
fs.writeFileSync('following-src.json', JSON.stringify(out, null, 1));
const nw = out.vids.filter(v => days(v.at) <= 7);
console.log(out.fol.length, 'followed,', Object.keys(out.creators).length, 'creators,', out.vids.length, 'videos,', nw.filter(v => out.fol.includes(v.cid)).length, 'new from followed,', nw.filter(v => !out.fol.includes(v.cid)).length, 'new in genres');
