// Feed board data: real videos, each tagged with the pool the app's Feed draws it from (feed.js), and real Shorts.
// Catalogue rows come from app/catalog-data.js, new uploads and Shorts from the channels' RSS (feed-rss.json).
// Writes feed.json; fetch_feed.py then adds durations for RSS videos and downloads the pictures.
const fs = require('fs');
let src = fs.readFileSync('C:/Users/stopi/genretube/app/catalog-data.js', 'utf8').replace('const REAL =', 'global.REAL ='); eval(src);
let pd = fs.readFileSync('C:/Users/stopi/genretube/app/gt-data.js', 'utf8').replace(/^const PD=/m, 'global.PD='); eval(pd);
const RSS = JSON.parse(fs.readFileSync('feed-rss.json', 'utf8'));
const V = {}; for (const v of REAL.videos) V[v.id] = v;
const R = {}; for (const l of Object.values(RSS)) if (Array.isArray(l)) for (const v of l) R[v.id] = v;
const CHN = {}; for (const c of PD.ch) CHN[c.n] = c;
const GN = {}, SN = {}; for (const g of PD.genres) { GN[g.id] = g.n; for (const s of g.subs || []) SN[g.id + '/' + s.id] = s.n; }
const clean = t => t.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}\uFE0F]/gu, '').replace(/\s{2,}/g, ' ').trim();

// what this person follows and watches (the same as the sidebar, Home and Watch boards)
const FOLCH = ['Practical Engineering', 'Branch Education', 'Asianometry', 'Technology Connections', 'Kurzgesagt – In a Nutshell', 'Tasting History with Max Miller', 'Steve Mould', 'Real Engineering'];
const SEEDS = { aero: 'Making aerogel', tunnel: 'How the Channel Tunnel Works', topo: 'This open problem taught me what topology is', stone: 'Why you can’t touch Stonehenge any more', japan: 'We Raced The Entire Length Of Japan' };
const JUST = 'The Closest Thing We Have to Alien Technology';

// [id, pool, seed]  pools as in feed.js: R related, N new from channels, G new in your sub-genres, C catalogue, E outside your genres, J just watched
const LIST = [
  ['WH4E2UaiTiQ', 'N'], ['vDwLVl_A_Sk', 'N', null, 'electronics'], ['pxkCeRGgvqM', 'N'], ['Qltb4iDnizw', 'N', null, 'physics'], ['3edb4xqo-k4', 'N'], ['3dDEkK_QHD0', 'N'], ['0r6DrlY6Yqw', 'N'],
  ['QdPBNbWylK8', 'N'], ['NWLjgryF9oM', 'N'], ['A_5xGnBny0k', 'N'], ['j2OwxOGwadU', 'N'], ['PKdZJl1kkuY', 'N'],
  ['i97S466yThI', 'G'], ['71h5lav3Gss', 'G'], ['JKVvMnfQrAo', 'G'], ['rZwuDOaWbCc', 'G'], ['QyuKlGEKtY0', 'G'], ['wWyB3UKfO0c', 'G'], ['2h06J7tRbDQ', 'G'],
  ['NrfGzkI8Qu0', 'G'], ['1wtqXOAHfks', 'G'], ['LWdG_shXm5I', 'G'], ['aAzrqFCEwBQ', 'G'], ['gvCZPp5-jek', 'G'],
  ['GmwaJnj6pfY', 'R', 'aero'], ['zcWkApGjyGM', 'R', 'aero'], ['3zmkq2uSFi4', 'R', 'aero'],
  ['rj-G_gmFWtE', 'R', 'tunnel', 'energy'], ['y1KipwEoRBA', 'R', 'tunnel'], ['of60wacXiTQ', 'R', 'tunnel'],
  ['qbsb9DpdZ6s', 'R', 'topo'], ['VYcKYvGsiYc', 'R', 'topo'],
  ['cW7P3LVV-YA', 'R', 'stone'], ['nHe54mWdVuU', 'R', 'stone'], ['wAMK53GV42M', 'R', 'japan'],
  ['TfhL5kBiQVI', 'C'], ['6zq5XtyV3yg', 'C'], ['Ip2RRTeTGOQ', 'C'], ['1BlfFfvj9C4', 'C', null, 'machines'], ['LOdoO-Fp6oY', 'C'], ['SDpX7Us28dE', 'C'],
  ['T7rX6KXAZK0', 'E'], ['iP6n2zTHtUQ', 'E'], ['etYZZHNv40g', 'E'], ['R-VDsnhMPCg', 'E'],
  ['B2482h_TNwg', 'J'], ['cDxVYQrxeiQ', 'J'], ['Ozj_xU0rSyY', 'J'],
];
const SHORTS = ['QazQbr7aFWo', '_ak28Nr7JAU', '4zelp6bbky4', 'zRYDe4JAmeA', 'FRxrnyYaNuc', 'aKznO1RwMVE', 'VUPxowV0fsk', 'K56LuXCQ0ik',
  '2i-S2N7cENw', 'hCkyIuXEGGk', 'CTdZHcYrAMA', '45SdxNllwBE', 'jDa0PE8k-5o', 'vGTg6pOGZkY', 'oslcU6TyxxU', 'S2Plm9KZCN4'];

const chans = {};
const chOf = n => {
  const c = CHN[n]; if (!c) { console.error('no channel', n); return null; }
  if (!chans[c.id]) chans[c.id] = { n: c.n, av: c.av, su: c.su || 0, fol: FOLCH.includes(c.n), rules: (c.r || []).filter(r => r[1] === 'ok' && !/^0\.0 /.test(r[2])).sort((a, b) => ['length', 'likes'].indexOf(b[0]) - ['length', 'likes'].indexOf(a[0])).map(r => r[2]).slice(0, 3) };
  return c;
};
const items = [];
for (const [id, pool, seed, sub] of LIST) {
  const v = V[id], r = R[id];
  if (!v && !r) { console.error('missing', id); continue; }
  const name = v ? v.ch : r.ch, c = chOf(name); if (!c) continue;
  const g = v ? v.g : c.g, s = sub || (v ? v.s : c.s);
  items.push({ id, t: clean(v ? v.t : r.t), cid: c.id, ch: name, dur: v ? v.dur : null, g, s, place: (GN[g] || '') + (SN[g + '/' + s] ? ' › ' + SN[g + '/' + s] : ''),
    views: r ? r.views : v.views, pub: (r ? r.pub : v.pub).slice(0, 10), src: pool, seed: seed ? SEEDS[seed] : pool === 'J' ? JUST : undefined });
}
const shorts = SHORTS.map(id => { const r = R[id]; if (!r) { console.error('missing short', id); return null; } const c = chOf(r.ch); return { id, t: clean(r.t), cid: c.id, ch: r.ch, views: r.views }; }).filter(Boolean);
fs.writeFileSync('feed.json', JSON.stringify({ items, shorts, chans, just: JUST }, null, 1));
console.log(items.length, 'videos,', shorts.length, 'shorts,', Object.keys(chans).length, 'channels');
for (const x of items) console.log(x.src, x.id, x.pub, x.dur, x.ch, '|', x.place, '|', x.t.slice(0, 60));
