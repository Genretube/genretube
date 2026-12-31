/* Round 6: Home, rebuilt as one system.
   One video card everywhere (thumbnail, title, channel, views · age), one shelf header,
   rails that scroll sideways on a phone, channel tiles instead of a form-like list. */

// mark Home so its layout rules apply only there
const _home6 = home;
let H6BUILD = false;
home = function () { H6BUILD = true; try { return `<div class="h6">${_home6()}</div>`; } finally { H6BUILD = false; } };   // eslint-disable-line no-global-assign

// picks never repeat a video shown in another shelf, also after "Show more"
const _pickPool6 = pickPool;
pickPool = function () {   // eslint-disable-line no-global-assign
  const pool = _pickPool6();
  const other = H6BUILD ? new Set(SEEN) : new Set([...document.querySelectorAll('#main .vc[data-v]')].filter(e => !e.closest('#picks')).map(e => e.dataset.v));
  return other.size ? pool.filter(v => !other.has(v.id)) : pool;
};

// "How long have you got?" uses the same card as every other shelf, with the reason on one line
pickCard = function (v) {   // eslint-disable-line no-global-assign
  return card(v, { why: true, reason: REASON.get(v.id) || v.why || '', noGenre: true });
};

// channels like the ones you follow: tiles in a rail
function chTile6(x) {
  if (x.av) META2[x.id] = Object.assign(META2[x.id] || {}, { av: x.av, subs: x.subs, handle: x.handle, verified: x.verified, name: x.name });
  const cat = CREATORS.find(c => c.id === x.id), name = x.name || (cat && cat.name) || 'Channel';
  const href = cat ? '#creator/' + slug(cat.name) : '#channel/' + x.id, f = S.creators.has(name);
  const ok6 = x.check && x.check.verdict === 'passed';
  return `<article class="cht6"><a class="cht6a" href="${href}" aria-label="${esc(name)}">${avHTML(name, x.id, 'lg')}</a>
    <h3><a href="${href}">${esc(name)}</a>${x.verified ? VER : ''}</h3>
    <p class="num">${esc(subsText(x.subs) || '')}</p>
    <p class="why6">${ok6 ? `${I('check')}` : ''}${esc(x.why || '')}</p>
    <button class="btn ${f ? 'g' : 'w'} sm" data-fcr="${esc(name)}" data-fcid="${x.id}" data-rr aria-pressed="${f}">${f ? 'Following' : 'Follow'}</button></article>`;
}
likeChShelf = function () {   // eslint-disable-line no-global-assign
  // from several channels you follow, not just the latest few: the 4 you followed last, plus 4 more that change each day
  const all = [...S.creators].map(n => [n, cidByName(n)]).filter(x => x[1]);
  if (!all.length) return '';
  const last = all.slice(-4).reverse(), rest = all.slice(0, -4), day = Math.floor(Date.now() / 864e5);
  const hash = s => { let h = day; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; };
  const followed = last.concat(rest.sort((a, b) => hash(a[1]) - hash(b[1])).slice(0, 4));
  const seen6 = new Set(), out = [];
  const byId = new Map(); for (const c of CREATORS) if (!byId.has(c.id)) byId.set(c.id, c.name);
  const isFollowed = id => byId.has(id) && S.creators.has(byId.get(id));
  // each followed channel's own list of lookalikes, cleaned
  const lists = followed.map(([n, cid]) => { const c = simLoad(cid); return (c.list || []).filter(x =>
    // only channels that passed the check, are not on the deny list and are not muted: YouTube's own similar-channels
    // list is where propaganda channels got in (GitHub #4)
    !S.creators.has(x.name) && x.id !== cid && !isFollowed(x.id) && x.check && x.check.verdict === 'passed' && !S.p.mutedCh.includes(x.name) && !(window.gtNoRec && gtNoRec(x.id, false))).map(x => ({ ...x, why: `Like ${n}` })); });
  // take turns: one from each followed channel, then the next round, at most 3 from any one of them
  for (let r = 0; r < 3 && out.length < 14; r++) for (const L of lists) { while (L.length && seen6.has(L[0].id)) L.shift(); const x = L.shift(); if (x && out.length < 14) { seen6.add(x.id); out.push(x); } }
  if (!out.length) return '';
  return `<section class="sec col">${sh('Channels like the ones you follow', { end: arrows })}<div class="row cht6r">${out.slice(0, 14).map(chTile6).join('')}</div></section>`;
};

// avatars open the channel everywhere: the watch page row too
document.addEventListener('click', e => {
  const av = e.target.closest('.chrow .av, .cmh .av');
  if (!av) return;
  const a = (av.closest('.chrow') || av.parentNode).querySelector('.nm a[href], a.cn[href]');
  if (a && a.getAttribute('href') && a.getAttribute('href') !== '#') { e.preventDefault(); location.hash = a.getAttribute('href').slice(1); }
});

// series: a rail like every other shelf, not a two-row block
seriesShelf = function () {   // eslint-disable-line no-global-assign
  const ks = Object.keys(COLLECTIONS).filter(k => COLLECTIONS[k].series && (S.follow.has(COLLECTIONS[k].g) || S.creators.has(COLLECTIONS[k].by)) && !COLLECTIONS[k].ids.every(seen));
  if (!ks.length) return '';
  // series you're partway through first, then a fresh order each day (it showed the same rail every time),
  // with series by creators you follow nudged forward
  const day = Math.floor(Date.now() / 864e5), hj = k => { let h = day; for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) | 0; return ((h >>> 0) % 1000) / 1000; };
  const started = k => COLLECTIONS[k].ids.some(seen) ? 1 : 0;
  const sc = k => started(k) * 10 + (S.creators.has(COLLECTIONS[k].by) ? .6 : 0) + hj(k);
  ks.sort((a, b) => sc(b) - sc(a));
  return `<section class="sec col">${sh('Series to binge', { sub: `${ks.length} multi-part series in your genres, played in order`, end: arrows })}<div class="row">${ks.slice(0, 16).map(k => plTile(k, { coll: true })).join('')}</div></section>`;
};

// ---------- genre page: on a phone, long lists end in "Show all" ----------
{
  const _gb = genreBody;
  genreBody = function (g) {   // eslint-disable-line no-global-assign
    return _gb(g).replace(/(<div class="grid ingenre">[\s\S]*?<\/div><\/section>)/, m => {
      const n = (m.match(/class="vc/g) || []).length;
      return n > 4 ? m.replace(/<\/section>$/, `<button class="btn g more6" data-more6>Show all ${n}</button></section>`) : m;
    }).replace(/(<ul class="crl">[\s\S]*?<\/ul>)/, m => { const n = (m.match(/<li/g) || []).length; return n > 5 ? m + `<button class="btn g more6" data-more6>Show all ${n} creators</button>` : m; });
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-more6]'); if (!b) return;
    const list = b.previousElementSibling; if (list) list.classList.add('open');
  });
}
