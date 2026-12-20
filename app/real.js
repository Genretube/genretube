'use strict';
// Merges the real catalog (REAL, from catalog-data.js) into the lists the screens use.
// Loaded after base-data.js and more-data.js, before app.js.
(function () {
  if (typeof REAL === 'undefined') return;
  // genres: real counts, plus genres and sub-genres the catalog added
  REAL.genres.forEach(rg => {
    let g = GENRES.find(x => x.id === rg.id);
    if (!g) { g = { id: rg.id, name: rg.name, color: rg.color, subs: [] }; GENRES.push(g); }
    g.count = rg.count; g.creators = rg.creators; g.newMonth = rg.new; g.realArt = rg.art;
    // the catalog decides the sub-genres offered and their order (History by period, others biggest first, none under 5 videos)
    g.hsubs = (rg.hsubs || []).concat(g.subs.map(x => [x[0], x[1]]));
    g.subs = rg.subs.map(([sid, name, n]) => [sid, name, n]);
  });
  // videos: the catalog's, with the mock's hand-written lines kept where a video is in both
  const byId = new Map(V.map(v => [v.id, v]));
  V.forEach(v => { v.sig = Math.round(v.sig / 3 * 10) / 10; });
  // "On Hacker News 6 times, 620 points" meant nothing to anyone who doesn't read Hacker News: say it plainly
  const plainWhy = w => /Hacker News|points on|online discussions/i.test(w || '') ? '' : w;
  REAL.videos.forEach(r => {
    r.why = plainWhy(r.why);
    const m = byId.get(r.id);
    // the mock's hand-written "why" lines were invented for the design: the catalog's real reason, or none
    if (m) Object.assign(m, { views: r.views || m.views, likes: r.likes, pub: r.pub || m.pub, year: r.year || m.year, sig: r.sig, cid: r.cid, hn: r.hn, why: r.why || '' });
    else { V.push(r); byId.set(r.id, r); }
  });
  // creators
  const have = new Set(CREATORS.map(c => c.name));
  REAL.creators.forEach(c => {
    const m = CREATORS.find(x => x.name === c.name);
    if (m) Object.assign(m, { id: c.id, avatar: c.avatar, n: c.n, passed: c.passed });
    else if (!have.has(c.name)) { CREATORS.push(c); have.add(c.name); }
  });
  // drop the mock's sample video for the watch page: every video is real now
  window.CHANNEL_ID = Object.fromEntries(REAL.creators.map(c => [c.name, c.id]));
})();
