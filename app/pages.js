'use strict';
/* genretube app mock: every page beyond Home, Genre and Watch, plus the ⋮ menu, the snackbar and the
   settings controls. Loaded after app.js; it boots the app at the bottom. Counts and dates marked mock
   are invented for the design; video titles, channels, lengths and upload dates are real. */

// ---------- data for these pages ----------
const TODAY = new Date();
const DAYS = new Map();
const daysAgo = pub => { let d = DAYS.get(pub); if (d === undefined) { d = Math.max(0, Math.round((TODAY - new Date(pub + 'T12:00:00')) / 864e5)); DAYS.set(pub, d); } return d; };
const ago = pub => pub ? agoN(daysAgo(pub)) : '';
function agoN(n) {
  if (!isFinite(n)) return '';
  if (n === 0) return 'today'; if (n < 14) return `${n} day${n === 1 ? '' : 's'} ago`;
  if (n < 30) return `${Math.floor(n / 7)} weeks ago`; if (n < 365) return `${Math.round(n / 30.4)} month${n < 46 ? '' : 's'} ago`;
  return `${Math.round(n / 365)} year${n < 548 ? '' : 's'} ago`;
}
const CREATOR_INFO = Object.fromEntries(CREATORS.map(c => [c.name, { g: c.g, n: c.n, note: c.note }]));
Object.assign(CREATOR_INFO, {
  'Historia Civilis': { g: 'history', n: 64, since: 2014, handle: 'HistoriaCivilis', note: 'Roman Republic, battle by battle', about: 'Narrated history of the late Roman Republic and, lately, Europe after Napoleon. Square armies move across a hand-drawn map, the voice stays dry and there is no music. A video takes months to make.', why: 'Recommended by people in 31 separate months. 78% of people who start one here finish it.' },
  'Tasting History': { g: 'history', n: 212, since: 2020, handle: 'TastingHistory', note: 'History through recipes', about: 'Max Miller cooks a dish from the past, from a real source, and tells the history around it while it bakes. Ancient Rome to the Second World War.', why: 'Recommended in 22 separate months. Most-saved creator in Food history.' },
  'Summoning Salt': { g: 'games', n: 58, since: 2017, handle: 'SummoningSalt', note: 'World-record histories', about: 'Documentaries about speedrun world records, told in order, with every player named and every trick explained. Most run between 30 and 80 minutes.', why: 'Recommended in 27 separate months. The standard people point to for this kind of video.' },
  'Technology Connections': { g: 'engineering', n: 260, since: 2015, handle: 'TechnologyConnections', note: 'How everyday technology works', about: 'Alec Watson takes apart the ordinary: dishwashers, heat pumps, ceiling fans, old video formats. Long, careful and often funny.', why: 'Recommended in 40 separate months, more than any other creator in Engineering & Making.' },
  'Practical Engineering': { g: 'engineering', n: 240, since: 2014, handle: 'PracticalEngineeringChannel', note: 'Civil engineering, with a model for every idea', about: 'Grady Hillhouse explains dams, roads, bridges and the grid, usually with a tabletop model that shows the idea working, or failing.', why: 'Recommended in 29 separate months. Rarely a weak video.' },
});
const allChannels = () => [...new Set([...V.map(v => v.ch), ...CREATORS.map(c => c.name), ...Object.keys(S.p.myCreators)])];
const creatorBySlug = s => { const n = allChannels().find(c => slug(c) === s); return n ? { name: n } : null; };
const vidsOf = ch => V.filter(v => v.ch === ch);
const chGenre = ch => (CREATOR_INFO[ch] || {}).g || (vidsOf(ch)[0] || {}).g || ((S.p.place[ch] || [])[0] || 'history').split('/')[0];
// where a creator shows up: their own genres (unless you took them out) plus the ones you added. [[gid, [sid…]]]
function placesOf(ch) {
  const m = new Map(), add = k => { const [g, s] = k.split('/'); if (!m.has(g)) m.set(g, new Set()); if (s) m.get(g).add(s); };
  vidsOf(ch).forEach(v => { if (!taken(ch, v.g)) { add(v.g); if (!taken(ch, v.g + '/' + v.s)) add(v.g + '/' + v.s); } });
  const c = CREATORS.find(x => x.name === ch); if (c && !taken(ch, c.g)) add(c.g);
  (S.p.place[ch] || []).forEach(add);
  return [...m].filter(([g]) => genre(g)).map(([g, s]) => [g, [...s].filter(x => genre(g).subs.some(y => y[0] === x))]);
}
const isDefault = (ch, k) => { const [g, s] = k.split('/'); return vidsOf(ch).some(v => v.g === g && (!s || v.s === s)) || (!s && CREATORS.some(c => c.name === ch && c.g === g)); };
function addPlace(ch, k) {
  const g = k.split('/')[0];
  S.p.unplace[ch] = (S.p.unplace[ch] || []).filter(x => x !== k && x !== g);
  if (!isDefault(ch, k) && !placed(ch, k)) S.p.place[ch] = (S.p.place[ch] || []).concat(k);
  if (!S.p.unplace[ch].length) delete S.p.unplace[ch];
}
function removePlace(ch, k) {
  const sub = k.includes('/');
  S.p.place[ch] = (S.p.place[ch] || []).filter(x => sub ? x !== k : x !== k && !x.startsWith(k + '/'));
  if (!S.p.place[ch].length) delete S.p.place[ch];
  if (isDefault(ch, k) && !taken(ch, k)) S.p.unplace[ch] = (S.p.unplace[ch] || []).concat(k);
}
const placeLabel = k => { const [g, s] = k.split('/'); return genre(g).name + (s ? ' › ' + subName(g, s) : ''); };
const AVATAR = new Map(CREATORS.filter(c => c.avatar).map(c => [c.name, c.avatar]));
function avatar(name, gid, cls = '') {
  const u = AVATAR.get(name);
  return `<span class="av ${cls}" style="--g:${(genre(gid) || { hue: '#888' }).hue}" aria-hidden="true">${u ? `<img src="${esc(u.replace(/=s\d+-/, '=s88-'))}" alt="" loading="lazy" onerror="this.remove()">` : ''}${esc(name[0])}</span>`;
}

// playlists the owner made (kept in prefs) plus the two built in
const SYS = {
  later: { name: 'Watch later', desc: 'Everything you saved', ids: () => [...S.saved].reverse(), sys: true },
  liked: { name: 'Liked videos', desc: 'Every video you liked', ids: () => [...S.liked].reverse(), sys: true },
};
const PLAYLISTS = new Proxy({}, { get: (_, k) => SYS[k] || (S.p.lists[k] && { ...S.p.lists[k], ids: () => S.p.lists[k].ids }), ownKeys: () => [...Object.keys(SYS), ...Object.keys(S.p.lists)], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) });
// curated paths, picked by the community (mock curators)
const COLLECTIONS = {
  'roman-republic': { name: 'The fall of the Roman Republic', g: 'history', s: 'ancient', by: '4 curators', desc: 'Seven videos in story order, from Philippi to the death of Cleopatra.', ids: ['gdavaK3d4Pc', '8rt67AqrR74', 'POHNhn3WcCc', 'HURI6EHXybc', 't7Y-1qMKY_0', 'EezHXh-UG-c'] },
  'food-through-time': { name: 'History you can cook', g: 'history', s: 'food-history', by: '3 curators', desc: 'From a Sumerian royal feast to a wartime field kitchen.', ids: ['ddIkCLz1d_U', 'N0BWllpOptc', '7oHqZbOjl48', '6l-RWZ8KiFU', 'Hk4FjJ53hDQ'] },
  'computer-bottom-up': { name: 'How a computer works, bottom up', g: 'computing', s: 'chips', by: '6 curators', desc: 'Sand to silicon to a language. Six talks, about seven hours.', ids: ['dX9CGRZwD-w', 'NGFhc8R_uO4', 'B1J2RMorJXM', '-J_xL4IGhJA', 'OyfBQmvr2Hc', 'SxdOUGdseq4'] },
  'the-grid': { name: 'The grid, explained', g: 'engineering', s: 'energy', by: '3 curators', desc: 'Where your power comes from, and why it is harder than it looks.', ids: ['7G4ipM2qjfw', 'rj-G_gmFWtE', 'n_1wzYQwnts', 'KtQ9nt2ZeGM', 'L0KuAx1COEk'] },
  'speedrun-start': { name: 'Speedrun histories to start with', g: 'games', s: 'speedrun', by: '5 curators', desc: 'No game knowledge needed. Each one is a full story.', ids: ['mmJ_LT8bUj0', 'u0aRVjtjmB4', '9c3oXERMTCM', 'iYJC4QYmdog', 'EUW6f95UpCE'] },
  'write-speak': { name: 'Write and speak better', g: 'ideas', s: 'craft', by: '2 curators', desc: 'Three lectures people rewatch every year.', ids: ['vtIzMaLkCaM', 'Unzc731iCUY', 'eC7xzavzEKY'] },
};
const totalLen = ids => words(ids.map(vid).filter(Boolean).reduce((a, v) => a + secs(v.dur), 0));
const SUB_ART = { ancient: 'aq4G-7v-_xI' };
const SUBABOUT = { ancient: 'Rome, Greece, Egypt and the Bronze Age, told as stories with maps.', europe: 'Napoleon to 1900: congresses, revolutions and the year without a summer.', 'food-history': 'History through what people cooked and ate, usually cooked on camera.', speedrun: 'The histories of world records: who, how, and the tricks that changed everything.', energy: 'Power plants, the grid, batteries and the maths of keeping the lights on.', infrastructure: 'Roads, dams, bridges and pipes: the things you only notice when they fail.', machines: 'How ordinary machines really work, taken apart and explained.' };

// ---------- small shared pieces ----------
const getP = path => path.split('.').reduce((o, k) => (o == null ? o : o[k]), S.p);
function setP(path, val) { const ks = path.split('.'); const last = ks.pop(); const o = ks.reduce((a, k) => (a[k] = a[k] || {}), S.p); o[last] = val; }
const seg = (key, opts, label, o = {}) => `<div class="seg" role="group" aria-label="${label}">${opts.map(([v, l]) => `<button type="button" data-pref="${key}" data-val="${v}"${typeof v === 'number' ? ' data-num' : ''}${o.rr ? ' data-rr' : ''} aria-pressed="${String(getP(key) === undefined ? 0 : getP(key)) === String(v)}">${l}</button>`).join('')}</div>`;
const sw = (key, label, o = {}) => `<button type="button" class="sw" role="switch" aria-checked="${!!getP(key)}" aria-label="${label}" data-pref="${key}" data-bool${o.rr ? ' data-rr' : ''}></button>`;
const srow = (title, desc, ctl, o = {}) => `<div class="srow${o.cls ? ' ' + o.cls : ''}"${o.id ? ` id="${o.id}"` : ''}><div class="sl"><b>${title}</b>${desc ? `<span>${desc}</span>` : ''}</div>${ctl ? `<div class="sc">${ctl}</div>` : ''}</div>`;
const panel = (title, body, o = {}) => `<section class="sec pn"${o.id ? ` id="${o.id}"` : ''}>${title ? `<div class="ph"><h2>${title}</h2>${o.sub ? `<p>${o.sub}</p>` : ''}</div>` : ''}<div class="panel">${body}</div>${o.note ? `<p class="pnote">${o.note}</p>` : ''}</section>`;
const ptitle = (h, p, o = {}) => `<div class="col ptitle${o.cls ? ' ' + o.cls : ''}"><div class="pt"><h1>${h}</h1>${p ? `<p>${p}</p>` : ''}</div>${o.end ? `<div class="pend">${o.end}</div>` : ''}</div>`;
const tabs = (items, cur, label) => `<nav class="tabs" aria-label="${label}">${items.map(([k, n, h]) => `<a href="${h}"${k === cur ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`;
const linkRow = (href, icon, title, sub, o = {}) => `<a class="lrow" href="${href}">${icon ? `<span class="li">${I(icon)}</span>` : ''}<span class="lt"><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</span>${o.end || I('chevR')}</a>`;
const chipX = (kind, val, label) => `<span class="chip on xchip">${label}<button type="button" data-unmute="${kind}" data-val="${esc(val)}" aria-label="Unmute ${esc(label)}">${I('x')}</button></span>`;
function plTile(key, o = {}) {
  const L = o.coll ? COLLECTIONS[key] : PLAYLISTS[key]; if (!L) return '';
  const ids = (o.coll ? L.ids : L.ids()).filter(id => vid(id));
  const cover = ids[0] ? img(ids[0], true) : '';
  return `<article class="plt"${o.coll ? ` style="--g:${genre(L.g).hue}"` : ''}><a class="th" href="#list/${key}" tabindex="-1" aria-hidden="true">${cover ? `<img src="${cover}" alt="" loading="lazy">` : ''}<span class="cnt">${I('lib')}${ids.length} video${ids.length === 1 ? '' : 's'}</span></a>
    <h3><a href="#list/${key}">${L.name}</a></h3><p>${o.coll ? `${gdot(L.g)}${genre(L.g).name} · ${totalLen(ids)}` : (L.sys ? L.desc : `${totalLen(ids)} · ${L.desc || 'Your playlist'}`)}</p><p class="pcn">${ids.length} video${ids.length === 1 ? '' : 's'}</p></article>`;
}
function collRow(gid, sid) {
  const ks = Object.keys(COLLECTIONS).filter(k => COLLECTIONS[k].g === gid && (!sid || COLLECTIONS[k].s === sid)); if (!ks.length) return '';
  return `<section class="sec">${sh('Collections', { href: '#collections', sub: 'Paths picked by curators, in order' })}<div class="plg">${ks.map(k => plTile(k, { coll: true })).join('')}</div></section>`;
}
const grid = (vs, o = {}) => `<div class="grid${o.cls ? ' ' + o.cls : ''}">${vs.map(v => card(v, o)).join('')}</div>`;
const emptyBox = (msg, btn) => `<div class="empty">${msg}${btn || ''}</div>`;

// ---------- sub-genre ----------
function subPage(gid, sid) {
  const g = genre(gid); if (!g) return home();
  const sb = g.subs.find(x => x[0] === sid); if (!sb) return genrePage(gid);
  const all = V.filter(v => inS(v, gid, sid)), vs = all.filter(ok), mine = !!sb[3], count = mine ? all.length : sb[2];
  const best = vs.slice().sort((a, b) => b.sig - a.sig), fresh = vs.filter(v => v.pub).sort((a, b) => b.pub.localeCompare(a.pub));
  const on = S.subs.has(sid), hart = SUB_ART[sid] ? art(SUB_ART[sid]) : best[0] && mine ? img(best[0].id, true) : img(ART[gid], true);
  const chs = creatorsOf(gid, sid);
  // nothing repeats on this page: each shelf takes only what the shelves above did not show
  const used = new Set(), take = (list, n) => { const out = list.filter(v => !used.has(v.id)).slice(0, n); out.forEach(v => used.add(v.id)); return out; };
  const start = take(best, 3);
  const freshLeft = fresh.filter(v => !used.has(v.id)), newS = freshLeft.length >= 3 ? take(fresh, 10) : [];
  const essLeft = best.filter(v => !used.has(v.id)).length, ess = take(best, essLeft >= 4 ? Math.min(8, essLeft - essLeft % 4) : essLeft);
  const longs = take(best.filter(v => secs(v.dur) >= 2700), 10);
  const add = `<button class="btn g" data-dlg="addcr" data-g="${gid}" data-s="${sid}">${I('plus')}Add creator</button>`;
  return `<section class="ghead sub" style="--g:${g.hue}"><img class="art" src="${hart}" alt=""><div class="in col">
      <a class="back" href="#genre/${gid}">${I('chevL')}${g.name}</a>
      <div class="txt"><h1>${sb[1]}</h1><p class="d">${mine ? `Your own sub-genre inside ${g.name}. Only you see it.` : SUBABOUT[sid] || `Everything in ${sb[1]}, inside ${g.name}.`}</p>
        <p class="st num"><b>${fmtN(count)}</b> videos · <b>${mine ? chs.length : Math.max(chs.length, Math.round(sb[2] / 14))}</b> creators${mine ? '' : ` · <b>${fresh.filter(v => daysAgo(v.pub) <= 31).length || 3}</b> new this month`}</p>
        <div class="bt"><button class="btn ${on ? 'g' : 'w'}" data-fsub="${sid}" aria-pressed="${on}">${I(on ? 'check' : 'plus')}${on ? 'Following' : 'Follow'}</button>${mine ? `<button class="btn g" data-dlg="editsub" data-g="${gid}" data-s="${sid}">${I('edit')}Edit</button>` + add : `<button class="btn g" data-fake="Link copied">${I('share')}Share</button>`}</div></div></div></section>
    <div class="col"><div class="sec" style="margin-top:24px"><div class="chips scroll" role="group" aria-label="Other sub-genres in ${g.name}">${g.subs.map(([k, n]) => `<a class="chip" href="#sub/${gid}/${k}" aria-pressed="${k === sid}">${S.subs.has(k) ? I('check') : ''}${n}</a>`).join('')}</div></div>`
    + (!vs.length ? `<div class="sec">${mine ? emptyBox(`${sb[1]} has no videos yet. Add a creator and their videos land here.`, add) : emptyBox(`No sample videos in ${sb[1]} yet. The real app would list all ${fmtN(sb[2])}.`, `<a class="btn g" href="#genre/${gid}">Back to ${g.name}</a>`)}</div>` : '')
    + (start.length ? `<section class="sec">${sh('Start here', { sub: 'Three to watch first, in this order' })}${grid(start, { cls: 'three ingenre', why: true, rankOf: true })}</section>` : '')
    + (newS.length ? `<section class="sec">${sh('New', { sub: 'Newest first', end: arrows })}<div class="row">${newS.map(v => card(v, { noGenre: true, extra: ` · ${ago(v.pub)}` })).join('')}</div></section>` : '')
    + (ess.length ? `<section class="sec">${sh('Essentials', { sub: 'Recommended again and again, over years' })}${grid(ess, { cls: 'ingenre' })}</section>` : '')
    + (longs.length >= 2 ? `<section class="sec">${sh('Long watches', { sub: 'Over 45 minutes', end: arrows })}<div class="row">${longs.map(v => card(v, { noGenre: true, len: true })).join('')}</div></section>` : '')
    + collRow(gid, sid)
    + creatorsSec(gid, sid)
    + `</div>` + foot();
}
function crItem(n, o = {}) {
  const f = S.creators.has(n), info = CREATOR_INFO[n] || {}, gid = chGenre(n), cnt = info.n || vidsOf(n).length, fresh = S.p.myCreators[n];
  const sub = o.sub || `${o.note || info.note || genre(gid).name} · ${fresh && !cnt ? 'videos arriving' : `${cnt} video${cnt === 1 ? '' : 's'}`}`;
  return `<li${o.mine ? ' class="mine"' : ''}>${avatar(n, gid)}<span class="nm"><b><a href="#creator/${slug(n)}">${n}</a></b><span>${sub}</span></span><button class="btn g sm" data-fcr="${esc(n)}" aria-pressed="${f}">${f ? 'Following' : 'Follow'}</button>${o.menu ? `<button class="btn g icon sm km2" data-chmenu="${esc(n)}" data-g="${o.g}"${o.s ? ` data-s="${o.s}"` : ''} aria-haspopup="menu" aria-label="More for ${esc(n)}">${I('more')}</button>` : ''}</li>`;
}

// ---------- creator ----------
function creatorPage(s, tab = 'home') {
  const c = creatorBySlug(s); if (!c) return home();
  const n = c.name, info = CREATOR_INFO[n] || {}, gid = chGenre(n), g = genre(gid);
  const vs = vidsOf(n).filter(ok), all = vidsOf(n);
  const pls = placesOf(n), plText = pls.map(([g2, ss]) => genre(g2).name + (ss.length ? ' › ' + ss.map(x => subName(g2, x)).join(', ') : '')).join('; ');
  const f = S.creators.has(n), muted = S.p.mutedCh.includes(n);
  const latest = vs.filter(v => v.pub).sort((a, b) => b.pub.localeCompare(a.pub)), best = vs.slice().sort((a, b) => b.sig - a.sig);
  const colls = Object.keys(COLLECTIONS).filter(k => COLLECTIONS[k].ids.some(id => (vid(id) || {}).ch === n));
  const similar = allChannels().filter(x => x !== n && chGenre(x) === gid).slice(0, 4);
  const base = `#creator/${s}`;
  let body = '';
  if (muted) body = `<div class="sec">${emptyBox(`You muted ${n}, so their videos are hidden everywhere.`, `<button class="btn g" data-unmute="mutedCh" data-val="${esc(n)}">Unmute</button>`)}</div>`;
  else if (!all.length && tab !== 'about') body = `<div class="sec">${emptyBox(S.p.myCreators[n] ? `You added ${n} ${agoN(daysAgo(S.p.myCreators[n].added))}. genretube is fetching their uploads; they show up after the next refresh, usually within the hour.` : `No sample videos from ${n} in this mock. The real app lists all ${info.n || 'of them'}.`, `<button class="btn g" data-dlg="place" data-ch="${esc(n)}">${I('genres')}Genres and sub-genres</button>`)}</div>`;
  else if (tab === 'videos') {
    const sort = S.csort || 'latest';
    const list = sort === 'best' ? best : sort === 'long' ? vs.slice().sort((a, b) => secs(b.dur) - secs(a.dur)) : (latest.length ? latest.concat(vs.filter(v => !v.pub)) : best);
    body = `<div class="sec"><div class="chips" role="group" aria-label="Sort videos">${[['latest', 'Latest'], ['best', 'Most recommended'], ['long', 'Longest']].map(([k, l]) => `<button class="chip" data-csort="${k}" aria-pressed="${sort === k}">${l}</button>`).join('')}</div></div><section class="sec" style="margin-top:20px">${grid(list, { noGenre: true, extra: '' })}</section>`;
  } else if (tab === 'about') {
    body = `<div class="about2"><section class="sec"><h2 class="h2">About</h2><p class="lead">${info.about || `${n} makes ${g.name.toLowerCase()} videos. Added to genretube after people recommended them in several separate months.`}</p>
      <h2 class="h2">Why they're on genretube</h2><p class="lead">${info.why || 'Recommended by people in several separate months, with no slop reports.'}</p></section>
      ${panel('', srow('On genretube in', plText || 'Nowhere yet', `<button class="btn g sm" data-dlg="place" data-ch="${esc(n)}">${I('edit')}Edit</button>`) + srow('Videos', null, `<span class="tv num">${info.n || all.length}</span>`) + srow('On YouTube since', null, `<span class="tv num">${info.since || '2016'}</span>`) + `<a class="lrow" href="https://www.youtube.com/${info.handle ? '@' + info.handle : 'results?search_query=' + encodeURIComponent(n)}" target="_blank" rel="noopener"><span class="lt"><b>Their YouTube channel</b><span>Opens youtube.com</span></span>${I('ext')}</a>`)}</div>`;
  } else {
    body = (best.length ? `<section class="sec">${sh('Most recommended', { sub: 'What people point to first' })}${grid(best.slice(0, 4), { noGenre: true, why: true })}</section>` : '')
      + (latest.length > 1 ? `<section class="sec">${sh('Latest', { href: base + '/videos', sub: `Newest first`, end: arrows })}<div class="row">${latest.slice(0, 10).map(v => card(v, { noGenre: true, extra: ` · ${ago(v.pub)}` })).join('')}</div></section>` : '')
      + (colls.length ? `<section class="sec">${sh('In collections')}<div class="plg">${colls.map(k => plTile(k, { coll: true })).join('')}</div></section>` : '')
      + (similar.length ? `<section class="sec">${sh('Similar creators', { sub: `Also in ${g.name}` })}<ul class="crl">${similar.map(x => crItem(x)).join('')}</ul></section>` : '');
  }
  return `<section class="chead" style="--g:${g.hue}"><div class="in col">${avatar(n, gid, 'xl')}
      <div class="txt"><h1>${n}</h1><p class="d">${info.note || g.name}</p>
        <p class="st num"><span class="pi"><b>${info.n || all.length}</b> videos${pls.length ? ' ·' : ''}</span>${pls.map(([g2, ss], i) => `<span class="pi">${gdot(g2)}<a href="#genre/${g2}">${genre(g2).name}</a>${ss.length ? ` › ${ss.slice(0, 2).map(x => subName(g2, x)).join(', ')}` : ''}${i < pls.length - 1 ? ' ·' : ''}</span>`).join('')}<button class="stedit" data-dlg="place" data-ch="${esc(n)}">${I('edit')}Edit genres</button></p></div>
      <div class="bt"><button class="btn ${f ? 'g' : 'w'}" data-fcr="${esc(n)}" data-rr aria-pressed="${f}">${I(f ? 'check' : 'plus')}${f ? 'Following' : 'Follow'}</button><button class="btn g" data-fake="Link copied">${I('share')}Share</button><button class="btn g icon" data-chmenu="${esc(n)}" aria-haspopup="menu" aria-label="More for ${esc(n)}">${I('more')}</button></div></div></section>
    <div class="col">${tabs([['home', 'Home', base], ['videos', `Videos`, base + '/videos'], ['about', 'About', base + '/about']], tab, n)}${body}</div>` + foot();
}

// ---------- search ----------
const SYN = {
  rome: ['roman', 'caesar', 'antony', 'cleopatra', 'caligula', 'actium', 'philippi', 'parthia', 'sextus', 'b.c.e'], roman: ['rome'],
  grid: ['solar', 'transmission', 'electrical', 'renewable', 'fusion', 'energy', 'outlet'], power: ['grid', 'energy'],
  nixie: ['tube', 'vacuum'], speedrun: ['world record', 'human limit', 'shortcut', 'speedruns'], chips: ['microchips', 'cpu', 'silicon', 'computer chips'],
  cooking: ['recipe', 'pie', 'roast', 'feeding', 'bread', 'pizza'], food: ['cooking'],
};
function searchHits(q) {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean); const extra = new Set();
  terms.forEach(t => (SYN[t] || []).forEach(x => extra.add(x)));
  const score = v => {
    const hay = [v.t, v.ch, v.why || '', subName(v.g, v.s), genre(v.g).name].map(x => x.toLowerCase());
    let sc = 0, direct = false;
    terms.forEach(t => { if (hay[0].includes(t)) { sc += 6; direct = true; } if (hay[1].includes(t)) { sc += 4; direct = true; } if (hay[3].includes(t) || hay[4].includes(t)) sc += 2; if (hay[2].includes(t)) sc += 1; });
    extra.forEach(x => { if (hay[0].includes(x)) sc += 2; if (hay[3].includes(x)) sc += 1; });
    return [sc, direct];
  };
  return V.filter(ok).map(v => [v, ...score(v)]).filter(x => x[1] > 0);
}
function searchPage(q) {
  const box = `<form class="psearch col" role="search" data-search><label>${I('search')}<span class="sr">Search</span><input type="search" name="q" value="${esc(q)}" placeholder="Search videos, creators, genres" autocomplete="off"></label></form>`;
  if (!q) {
    return box + ptitle('Search', 'Search works by meaning: “rome” also finds videos about Caesar and Cleopatra.')
      + `<section class="sec col">${sh('Recent')}<div class="chips">${S.p.recent.map(r => `<a class="chip" href="#search/${encodeURIComponent(r)}">${I('hist')}${esc(r)}</a>`).join('')}</div></section>`
      + `<section class="sec col">${sh('Browse genres', { href: '#genres' })}<div class="gts">${GENRES.map(g => tile(g, { home: true })).join('')}</div></section>` + foot();
  }
  const sq = S.sq || (S.sq = { type: 'all', len: 'any', sort: 'best' });
  const L = LENS.find(l => l[0] === sq.len);
  let hits = searchHits(q).filter(([v]) => secs(v.dur) >= L[2] && secs(v.dur) < L[3]);
  hits.sort((a, b) => sq.sort === 'new' ? (b[0].pub || '0').localeCompare(a[0].pub || '0') : sq.sort === 'long' ? secs(b[0].dur) - secs(a[0].dur) : (b[1] - a[1]) || (b[0].sig - a[0].sig));
  const byMeaning = hits.filter(h => !h[2]).length;
  const chs = [...new Set(hits.map(h => h[0].ch))].map(n => [n, hits.filter(h => h[0].ch === n).length]).sort((a, b) => b[1] - a[1]);
  const subsHit = [...new Set(hits.map(h => h[0].g + '/' + h[0].s))].map(k => [k, hits.filter(h => h[0].g + '/' + h[0].s === k).length]).filter(x => x[1] >= 2).sort((a, b) => b[1] - a[1]);
  const fchips = (key, opts) => opts.map(([k, l]) => `<button class="chip" data-sq="${key}" data-val="${k}" aria-pressed="${sq[key] === k}">${l}</button>`).join('');
  // three kinds of filter, three shapes: what to show, how long (chips), the order (a segmented control)
  const filters = `<div class="sfil2"><div class="chips scroll" role="group" aria-label="Show">${fchips('type', [['all', 'All'], ['videos', 'Videos'], ['creators', 'Creators'], ['genres', 'Sub-genres']])}</div>
    <div class="sfr"><div class="chips scroll" role="group" aria-label="Length">${fchips('len', LENS.map(l => [l[0], l[1]]))}</div>
      <div class="sortw"><span>Sort</span><div class="seg" role="group" aria-label="Sort">${[['best', 'Best match'], ['new', 'Newest'], ['long', 'Longest']].map(([k, l]) => `<button type="button" data-sq="sort" data-val="${k}" aria-pressed="${sq.sort === k}">${l}</button>`).join('')}</div></div></div></div>`;
  const showV = sq.type === 'all' || sq.type === 'videos', showC = sq.type === 'all' || sq.type === 'creators', showG = sq.type === 'all' || sq.type === 'genres';
  const subPic = k => { const sid = k.split('/')[1], top = hits.find(h => h[0].g + '/' + h[0].s === k); return SUB_ART[sid] ? art(SUB_ART[sid]) : img(top[0].id); };
  const gpart = showG && subsHit.length ? `<section class="sec">${sh('Sub-genres')}<ul class="crl">${subsHit.slice(0, 3).map(([k, c]) => { const [gid, sid] = k.split('/'), on = S.subs.has(sid); return `<li><span class="gsq" style="--g:${genre(gid).hue}"><img src="${subPic(k)}" alt="" loading="lazy"></span><span class="nm"><b><a href="#sub/${gid}/${sid}">${subName(gid, sid)}</a></b><span>${genre(gid).name} · ${c} results here</span></span><button class="btn g sm" data-fsub="${sid}" aria-pressed="${on}">${on ? 'Following' : 'Follow'}</button></li>`; }).join('')}</ul></section>` : '';
  const cpart = showC && chs.length ? `<section class="sec">${sh('Creators')}<ul class="crl">${chs.slice(0, sq.type === 'creators' ? 12 : 3).map(([n, c]) => crItem(n, { sub: `${genre(chGenre(n)).name} · ${c} result${c === 1 ? '' : 's'}` })).join('')}</ul></section>` : '';
  const vpart = showV ? `<section class="sec">${sq.type === 'all' ? sh('Videos', { sub: `${hits.length} result${hits.length === 1 ? '' : 's'}` }) : ''}${hits.length ? `<div class="list sres">${hits.map(([v]) => card(v, { full: true, why: true, len: false, pre: v.pub ? ago(v.pub) : '' })).join('')}</div>` : emptyBox(`Nothing ${L[1].toLowerCase()} for “${esc(q)}”.`, `<button class="btn g" data-sq="len" data-val="any">Any length</button>`)}</section>` : '';
  return box + `<div class="col ptitle"><div class="pt"><h1>Results for “${esc(q)}”</h1><p>${hits.length} videos, ${chs.length} creators${byMeaning ? `. ${byMeaning} matched by meaning, not by the word` : ''}.</p></div></div>`
    + `<div class="col">${filters}${!hits.length && !chs.length ? `<div class="sec">${emptyBox(`Nothing for “${esc(q)}” yet. Try fewer words, or <a href="#community/suggest">suggest a video</a>.`)}</div>` : gpart + cpart + vpart}</div>` + foot();
}

// ---------- following ----------
function followingPage(tab) {
  const t = tab === 'manage' ? 'manage' : 'new';
  const head = ptitle('Following', t === 'new' ? 'Every new upload from your genres and creators, newest first. Nothing is ranked here.' : `${S.follow.size} genres, ${S.subs.size} sub-genres and ${S.creators.size} creators`);
  const tb = `<div class="col">${tabs([['new', 'New uploads', '#following'], ['manage', 'Manage', '#following/manage']], t, 'Following')}</div>`;
  if (t === 'manage') {
    const fg = GENRES.filter(g => S.follow.has(g.id));
    const watchedNotFollowed = [...new Set(HISTORY.concat(CONT.map(c => c[0])).map(id => (vid(id) || {}).ch).filter(Boolean))].filter(n => !S.creators.has(n));
    return head + tb + `<div class="col">`
      + `<section class="sec">${sh('Genres', { href: '#genres', sub: 'Turn sub-genres on and off. Less or more changes how much of each you see on Home.' })}<div class="mgl">${fg.map(g => `<article class="mg" style="--g:${g.hue}"><div class="mgh"><a class="gimg" href="#genre/${g.id}" tabindex="-1" aria-hidden="true"><img src="${img(ART[g.id], true)}" alt="" loading="lazy"></a><div class="mgt"><h3><a href="#genre/${g.id}">${g.name}</a></h3>${seg('mix.' + g.id, [[-1, 'Less'], [0, 'Normal'], [1, 'More']], `How much ${g.name}`)}</div><button class="btn g sm" data-follow="${g.id}" aria-pressed="true">${I('check')}Following</button></div>
          <div class="chips">${g.subs.map(([k, nm]) => `<button class="chip" data-fsub="${k}" aria-pressed="${S.subs.has(k)}">${S.subs.has(k) ? I('check') : I('plus')}${nm}</button>`).join('')}</div></article>`).join('')}</div></section>`
      + `<section class="sec">${sh('Creators', { sub: 'You also see them outside the genres you follow' })}<ul class="crl">${[...S.creators].map(n => crItem(n)).join('')}</ul></section>`
      + (watchedNotFollowed.length ? `<section class="sec">${sh('You watch, but don’t follow')}<ul class="crl">${watchedNotFollowed.slice(0, 6).map(n => crItem(n)).join('')}</ul></section>` : '')
      + `<section class="sec">${emptyBox(`${S.p.mutedCh.length + S.p.mutedSub.length + S.p.mutedKw.length} things are muted. You never see them anywhere.`, `<a class="btn g" href="#taste">Edit mutes</a>`)}</section></div>` + foot();
  }
  const fil = S.ff || 'all';
  const items0 = V.filter(v => v.pub && ok(v) && (S.follow.has(v.g) || S.creators.has(v.ch)));
  // a chip for every genre your uploads come from (your creators' too), most uploads first; "Creators you follow" only
  // when you also follow genres (without them it was the same list as All)
  const gN = new Map(); items0.forEach(v => gN.set(v.g, (gN.get(v.g) || 0) + 1));
  const chipG = GENRES.filter(g => gN.get(g.id)).sort((a, b) => gN.get(b.id) - gN.get(a.id));
  const items = items0
    .filter(v => fil === 'all' || (fil === 'creators' ? S.creators.has(v.ch) : v.g === fil))
    .sort((a, b) => b.pub.localeCompare(a.pub));
  const groups = [['Today', 0, 0], ['Yesterday', 1, 1], ['This week', 2, 7], ['This month', 8, 31], ['Earlier', 32, 1e9]];
  const chips = `<div class="chips scroll" role="group" aria-label="Show uploads from"><button class="chip" data-ff="all" aria-pressed="${fil === 'all'}">All</button>${S.follow.size && S.creators.size ? `<button class="chip" data-ff="creators" aria-pressed="${fil === 'creators'}">${I('you')}Creators you follow</button>` : ''}${chipG.map(g => `<button class="chip" data-ff="${g.id}" aria-pressed="${fil === g.id}">${gdot(g.id)}${g.name}</button>`).join('')}</div>`;
  const body = groups.map(([name, a, b]) => { const vs = items.filter(v => { const d = daysAgo(v.pub); return d >= a && d <= b; }); return vs.length ? `<section class="sec">${sh(name, { sub: name === 'Earlier' && !S.ffAll ? `${Math.min(8, vs.length)} of ${vs.length}` : `${vs.length} new` })}${grid(name === 'Earlier' && !S.ffAll ? vs.slice(0, 8) : vs, { full: true, pre: v => ago(v.pub) })}${name === 'Earlier' && !S.ffAll && vs.length > 8 ? `<div class="morebar"><button class="btn g" data-ffall>Show all ${vs.length}</button></div>` : ''}</section>` : ''; }).join('');
  return head + tb + `<div class="col"><div class="sec" style="margin-top:20px">${chips}</div>${body || `<div class="sec">${emptyBox('Nothing new from what you follow.', '<a class="btn g" href="#genres">Follow a genre</a>')}</div>`}<p class="cnt endl">You're up to date. Older uploads live on each genre page.</p></div>` + foot();
}

// ---------- library, playlists, history ----------
function libraryPage() {
  const hist = HISTORY.map(vid).filter(ok);
  const later = [...S.saved].reverse().map(vid).filter(ok);
  const keys = Object.keys(PLAYLISTS);
  return ptitle('Library', 'Everything you saved, liked and watched. It stays on this device.')
    + `<div class="col">`
    + `<section class="sec">${sh('History', { href: '#history', sub: 'Pick up where you left off', end: arrows })}<div class="row five">${hist.map(v => card(v, { noGenre: true })).join('')}</div></section>`
    + `<section class="sec">${sh('Playlists', { sub: `${keys.length} playlists · yours are private and stay on this device`, end: `<button class="btn g" data-fake="Paste a YouTube playlist link to copy it here">${I('ext')}Import</button><button class="btn w" data-dlg="newpl">${I('plus')}New playlist</button>` })}<div class="plg">${keys.map(k => plTile(k)).join('')}</div></section>`
    + (later.length ? `<section class="sec">${sh('Watch later', { href: '#list/later', sub: `${later.length} videos · ${totalLen(later.map(v => v.id))}`, end: arrows })}<div class="row">${later.map(v => card(v, { full: true })).join('')}</div></section>` : '')
    + `<section class="sec">${sh('Downloads', { sub: 'Saved for offline viewing on this device' })}<div class="row">${['wxL4ElboiuA', 'baFaEvBywGc', 'N0BWllpOptc'].map(id => card(vid(id), { noGenre: true, extra: ' · 720p' })).join('')}</div></section>`
    + `</div>` + foot();
}
function playlistPage(key) {
  const coll = COLLECTIONS[key], L = coll || PLAYLISTS[key];
  if (!L) return ptitle('Playlist not found', 'It may have been deleted.') + `<div class="col sec"><a class="btn g" href="#library">Back to Library</a></div>` + foot();
  const ids = (coll ? coll.ids : L.ids()).filter(id => ok(vid(id)));
  const vs = ids.map(vid), first = vs[0], g = coll ? genre(coll.g) : first ? genre(first.g) : genre('history');
  const own = !coll && !L.sys, editing = own && S.plEdit === key;
  const meta = coll ? `${gdot(coll.g)}<a href="#genre/${coll.g}">${g.name}</a> · picked by ${coll.by}` : (L.sys ? 'Built in · private' : 'Your playlist · private');
  const shuf = vs.length ? vs[Math.floor(Math.random() * vs.length)].id : '';
  const tools = own ? `<div class="pltools"><button class="btn g sm" data-dlg="addv" data-pl="${key}">${I('plus')}Add videos</button>${vs.length > 1 ? `<button class="btn ${editing ? 'w' : 'g'} sm" data-plorder="${key}" aria-pressed="${editing}">${I(editing ? 'check' : 'grip')}${editing ? 'Done' : 'Reorder'}</button>` : ''}<span class="hint">${editing ? 'Move videos up or down, or take them out.' : ''}</span></div>` : '';
  const rowsHTML = vs.map((v, i) => editing
    ? `<li class="ro"><span class="ix num">${i + 1}</span>${card(v, { full: true, len: false, list: key })}<span class="rbt"><button class="btn g icon sm" data-plmv="-1" data-v="${v.id}" data-pl="${key}" aria-label="Move ${esc(v.t)} up"${i === 0 ? ' disabled' : ''}>${I('up')}</button><button class="btn g icon sm" data-plmv="1" data-v="${v.id}" data-pl="${key}" aria-label="Move ${esc(v.t)} down"${i === vs.length - 1 ? ' disabled' : ''}>${I('down')}</button><button class="btn g icon sm" data-plx="${v.id}" data-pl="${key}" aria-label="Remove ${esc(v.t)}">${I('x')}</button></span></li>`
    : `<li><span class="ix num">${i + 1}</span>${card(v, { full: !coll, noGenre: !!coll, why: !!coll, len: false, list: key })}</li>`).join('');
  return `<div class="col plwrap"><aside class="plcard" style="--g:${g.hue}">${first ? `<a class="th" href="#watch/${first.id}/${key}"><img src="${img(first.id, true)}" alt=""></a>` : '<div class="th"></div>'}
      <h1>${esc(L.name)}</h1><p class="m">${meta}</p><p class="m num">${vs.length} video${vs.length === 1 ? '' : 's'} · ${totalLen(ids)}</p>${L.desc ? `<p class="d">${esc(L.desc)}</p>` : ''}
      <div class="bt">${first ? `<a class="btn w" href="#watch/${first.id}/${key}">${I('play', 1)}Play all</a><a class="btn g" href="#watch/${shuf}/${key}/shuffle">${I('shuffle')}Shuffle</a>` : ''}${coll ? `<button class="btn g" data-copycoll="${key}">${I('listadd')}Save</button>` : own ? `<button class="btn g icon" data-dlg="editpl" data-pl="${key}" aria-label="Rename or delete this playlist">${I('edit')}</button>` : ''}</div></aside>
    <section class="pll" aria-label="Videos">${tools}${vs.length ? `<ol class="list plist${editing ? ' editing' : ''}">${rowsHTML}</ol>` : emptyBox(key === 'later' ? 'Nothing saved yet. Tap Save on any video and it lands here.' : 'No videos yet.', own ? `<button class="btn w" data-dlg="addv" data-pl="${key}">${I('plus')}Add videos</button>` : '')}</section></div>` + foot();
}
function historyPage() {
  const q = (S.hq || '').toLowerCase();
  // group your real history by day: Today, Yesterday, the weekday, then the date
  const dayName = ts => { const d = new Date(ts), n = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(ts).setHours(0, 0, 0, 0)) / 864e5);
    return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : n < 7 ? d.toLocaleDateString('en-GB', { weekday: 'long' }) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }); };
  const days = []; S.p.hist.forEach(([id, ts]) => { const k = dayName(ts), last = days[days.length - 1]; if (last && last[0] === k) last[1].push(id); else days.push([k, [id]]); });
  const body = days.map(([d, ids]) => { const vs = ids.map(vid).filter(v => ok(v) && (!q || v.t.toLowerCase().includes(q) || v.ch.toLowerCase().includes(q))); return vs.length ? `<section class="sec">${sh(d)}<div class="list">${vs.map(v => card(v, { full: true, p: FINISHED.includes(v.id) ? 1 : PROG[v.id] })).join('')}</div></section>` : ''; }).join('');
  return ptitle('History', S.p.history ? 'What you watched. It never leaves this device.' : 'History is paused. New videos you watch are not added.')
    + `<div class="col hwrap"><div class="hmain">${body || `<div class="sec">${emptyBox(q ? `Nothing in your history matches “${esc(S.hq)}”.` : 'Your history is empty.')}</div>`}</div>
      <aside class="hside"><form class="psearch in" role="search" data-hsearch><label>${I('search')}<span class="sr">Search history</span><input type="search" value="${esc(S.hq || '')}" placeholder="Search your history"></label></form>
        <div class="panel">${srow('Keep watch history', 'Used for Continue watching and your picks', sw('history', 'Keep watch history', { rr: 1 }))}<button class="lrow" data-clearhist><span class="lt"><b>Clear all history</b><span>Continue watching starts empty</span></span>${I('trash')}</button></div></aside></div>` + foot();
}

// ---------- you ----------
function youPage() {
  const nl = Object.keys(S.p.lists).length + 2, mutes = S.p.mutedCh.length + S.p.mutedSub.length + S.p.mutedKw.length;
  return `<div class="col yhead"><span class="av xl" style="--g:#8a8a8a" aria-hidden="true">${I('you')}</span><div><h1>You</h1><p>Not signed in. Everything below lives on this device.</p></div><a class="btn g" href="#settings/data">${I('dl')}Back up</a></div>
    <div class="col"><section class="sec"><div class="wk"><div><b class="num">6 h 20 min</b><span>watched this week</span></div><div><b class="num">9</b><span>videos finished</span></div><div><b>${gdot('history')}History</b><span>what you watched most</span></div></div></section>
    <div class="ygrid">
      ${panel('Your library', linkRow('#history', 'hist', 'History', 'Pick up where you left off') + linkRow('#list/later', 'saved', 'Watch later', `${S.saved.size} videos`) + linkRow('#library', 'lib', 'Playlists', `${nl} playlists`) + linkRow('#list/liked', 'like', 'Liked videos', `${S.liked.size} videos`) + linkRow('#library', 'dl', 'Downloads', '3 videos · 1.2 GB'))}
      ${panel('Make it yours', linkRow('#taste', 'taste', 'Your taste', `Genre mix, ${mutes} mutes, filters`) + linkRow('#edit-home', 'homeEd', 'Edit home', 'Reorder or hide shelves') + linkRow('#following/manage', 'feed', 'Following', `${S.follow.size} genres · ${S.subs.size} sub-genres · ${S.creators.size} creators`) + linkRow('#settings/appearance', 'eyeoff', 'Thumbnails and theme', S.p.thumbs === 'orig' ? 'Original thumbnails · true black' : S.p.thumbs === 'still' ? 'Still frames' : 'Thumbnails off'))}
      ${panel('App', linkRow('#settings', 'set', 'Settings', 'Playback, sponsor skip, servers') + linkRow('#settings/app', 'phone', 'Install on your phone', 'Works offline, no app store') + linkRow('#welcome', 'genres', 'Run setup again', 'Pick genres from scratch'))}
      ${panel('Community', linkRow('#community', 'users', 'Vote on new videos', '3 waiting for your vote') + linkRow('#community/suggest', 'plus', 'Suggest a video or creator', 'Long-form, made by people') + linkRow('#about', 'info', 'About genretube', 'How it works, data and credits'))}
    </div></div>` + foot();
}

// ---------- your taste ----------
function tastePage(sec) {
  const fg = GENRES.filter(g => S.follow.has(g.id)), ng = GENRES.filter(g => !S.follow.has(g.id));
  const mixRows = fg.map(g => srow(`${gdot(g.id)}${g.name}`, `${{ '-1': 'About half as much', 0: 'Its fair share', 1: 'About twice as much' }[S.p.mix[g.id] || 0]} on Home`, seg('mix.' + g.id, [[-1, 'Less'], [0, 'Normal'], [1, 'More']], `How much ${g.name}`, { rr: 1 }))).join('')
    + srow('Genres you don’t follow', ng.map(g => g.name).join(', '), `<a class="btn g sm" href="#genres">Follow more</a>`);
  const hidden = S.p.hidden.map(vid).filter(Boolean);
  const mutes = `<div class="mutes"><div class="mgp"><h3>Creators</h3><div class="chips">${S.p.mutedCh.map(n => chipX('mutedCh', n, n)).join('') || '<p class="hint">None. Use ⋮ › Don’t recommend on any video.</p>'}</div></div>
      <div class="mgp"><h3>Sub-genres</h3><div class="chips">${S.p.mutedSub.map(sid => { const g = GENRES.find(x => x.subs.some(y => y[0] === sid)); return chipX('mutedSub', sid, g ? subName(g.id, sid) : sid); }).join('') || '<p class="hint">None.</p>'}</div></div>
      <div class="mgp"><h3>Words in titles</h3><div class="chips">${S.p.mutedKw.map(k => chipX('mutedKw', k, `“${esc(k)}”`)).join('')}</div><form class="kwf" data-kwform><label class="sr" for="kw">Add a word to mute</label><input id="kw" type="text" placeholder="Add a word or phrase" autocomplete="off"><button class="btn g sm" type="submit">${I('plus')}Mute</button></form></div></div>`;
  // what the owner changed about who belongs where
  const added = Object.entries(S.p.place).flatMap(([n, ks]) => ks.map(k => [n, k, 'add'])), out = Object.entries(S.p.unplace).flatMap(([n, ks]) => ks.map(k => [n, k, 'out']));
  const mySubs = GENRES.flatMap(g => g.subs.filter(x => x[3]).map(x => [g, x]));
  const crRows = added.concat(out).map(([n, k, kind]) => `<div class="srow"><span class="av sm" style="--g:${genre(k.split('/')[0]).hue}" aria-hidden="true">${esc(n[0])}</span><div class="sl"><b><a href="#creator/${slug(n)}">${esc(n)}</a></b><span>${kind === 'add' ? 'Added to' : 'Taken out of'} ${placeLabel(k)}</span></div><div class="sc"><button class="btn g sm" data-replace="${esc(n)}" data-k="${k}" data-kind="${kind}">Undo</button></div></div>`).join('')
    + mySubs.map(([g, x]) => `<div class="srow"><span class="gsq sm" style="--g:${g.hue}"></span><div class="sl"><b><a href="#sub/${g.id}/${x[0]}">${esc(x[1])}</a></b><span>Your sub-genre in ${g.name} · ${creatorsOf(g.id, x[0]).length} creators · ${subN(g, x)} videos</span></div><div class="sc"><button class="btn g sm" data-dlg="editsub" data-g="${g.id}" data-s="${x[0]}">Edit</button></div></div>`).join('');
  const nav = [['mix', 'Genre mix'], ['balance', 'Balance'], ['muted', 'Muted'], ['filters', 'Filters'], ['creators', 'Creators and sub-genres'], ['hidden', 'Not interested'], ['rank', 'How Home is ranked']];
  return ptitle('Your taste', 'What genretube shows you and how much of it. Changes apply to Home straight away.', { end: `<a class="btn g" href="#home">${I('home')}See Home</a>` })
    + `<div class="col setwrap"><nav class="snav" aria-label="Taste sections">${nav.map(([k, n]) => `<a href="#taste/${k}"${(sec || 'mix') === k ? ' aria-current="true"' : ''}>${n}</a>`).join('')}</nav><div class="sbody">`
    + panel('Genre mix', mixRows, { id: 'tst-mix', sub: 'More means a genre takes two turns in your rows; less means every other turn.' })
    + panel('Balance', srow('Something different', 'How many videos from outside your genres appear on Home', seg('balance', [[1, 'Rarely'], [2, 'Sometimes'], [3, 'Often']], 'Something different')) + srow('Classics or new', 'Old favourites people keep recommending, or this week’s uploads', seg('classics', [[1, 'Classics'], [2, 'Mixed'], [3, 'New']], 'Classics or new')) + srow('Time you usually have', 'The length Home opens on', `<div class="chips">${LENS.map(([k, l]) => `<button class="chip" data-pref="defLen" data-val="${k}" aria-pressed="${S.p.defLen === k}">${l}</button>`).join('')}</div>`, { cls: 'wrap' }), { id: 'tst-balance' })
    + panel('Muted', mutes, { id: 'tst-muted', sub: 'Muted things never appear anywhere: Home, genres, search or Up next.' })
    + panel('Filters', srow('Hide short videos', 'Anything shorter than this is left out', seg('minLen', [[0, 'Off'], [5, '5 min'], [10, '10 min'], [20, '20 min']], 'Minimum length')) + srow('Hide videos you finished', 'They still show in History', sw('hideDone', 'Hide finished videos')) + srow('Community titles', 'Swap clickbait titles for plain ones written by people (DeArrow)', sw('dearrow', 'Community titles')) + srow('Thumbnails', 'Still frame shows a random moment from the video, not the designed thumbnail', seg('thumbs', [['orig', 'Original'], ['still', 'Still frame'], ['off', 'Off']], 'Thumbnails'))
      + srow('Disliked videos', S.p.disliked.length ? `${S.p.disliked.length} so far. Home shows less from their sub-genres.` : 'None yet. A dislike means “less like this”.', S.p.disliked.length ? `<button class="btn g sm" data-cleardis>Clear</button>` : ''), { id: 'tst-filters' })
    + panel('Creators and sub-genres', crRows || `<p class="pin">Nothing changed yet. Open a genre and tap Add creator, use ⋮ on any creator, or make a sub-genre of your own.</p>`, { id: 'tst-creators', sub: 'Creators you put into genres, ones you took out, and sub-genres you made.' })
    + panel(`Not interested · ${hidden.length}`, hidden.length ? `<div class="list hl">${hidden.map(v => `<div class="hli">${card(v, { full: true })}<button class="btn g sm" data-unmute="hidden" data-val="${v.id}">Show again</button></div>`).join('')}</div>` : `<p class="pin">Nothing hidden. Use ⋮ › Not interested on any video.</p>`, { id: 'tst-hidden' })
    + `<section class="sec pn" id="tst-rank"><div class="ph"><h2>How Home is ranked</h2></div><div class="prose"><p>Each video's score is the number of <b>separate months</b> in which different people recommended it, not views or watch time. Your genre mix then decides how often each genre gets a turn. Nothing here is tuned to keep you watching longer.</p><p><a href="#about">More about how it works</a></p></div></section>`
    + `</div></div>` + foot();
}

// ---------- edit home ----------
function editHomePage() {
  const order = S.p.order, n = order.length;
  const rows = order.map((k, i) => {
    const on = !S.p.off.includes(k), [name, desc] = SHELVES[k];
    const opt = k === 'hero' ? srow('Change pick by itself', 'Moves to the next pick every 10 seconds', sw('heroAuto', 'Change pick by itself'), { cls: 'sub' })
      : k === 'picks' ? srow('How many picks', null, seg('pickCount', [[2, '2'], [4, '4'], [6, '6']], 'How many picks'), { cls: 'sub' }) : '';
    return `<li class="shl${on ? '' : ' off'}"><div class="shr"><span class="ord num">${i + 1}</span><span class="sl"><b>${name}</b><span>${desc}</span></span>
      <span class="mv"><button class="btn g icon sm" data-shelf="${k}" data-mv="-1" aria-label="Move ${name} up"${i === 0 ? ' disabled' : ''}>${I('up')}</button><button class="btn g icon sm" data-shelf="${k}" data-mv="1" aria-label="Move ${name} down"${i === n - 1 ? ' disabled' : ''}>${I('down')}</button></span>
      <button class="sw" role="switch" aria-checked="${on}" aria-label="Show ${name}" data-shelfoff="${k}"></button></div>${on ? opt : ''}</li>`;
  }).join('');
  // the preview shows real pictures from each shelf, in the order Home will show them
  const pvIds = { hero: [PICKS[0][0]], cont: CONT.map(c => c[0]), picks: pickPool().slice(0, 2).map(v => v.id), new: newItems().map(v => v.id), genres: GENRES.filter(g => S.follow.has(g.id)).map(g => ART[g.id]),
    outside: OUTSIDE, lists: Object.keys(PLAYLISTS).map(k => PLAYLISTS[k].ids()[0]).filter(Boolean) };
  const prev = order.filter(k => !S.p.off.includes(k)).map(k => `<div class="pv pv-${k}"><span>${SHELVES[k][0]}</span><span class="pvt">${(pvIds[k] || []).slice(0, k === 'hero' ? 1 : k === 'picks' ? 2 : 4).map(id => `<img src="${img(id)}" alt="" loading="lazy">`).join('')}</span></div>`).join('');
  return ptitle('Edit home', 'Put the shelves in the order you want and switch off the ones you never use.', { end: `<button class="btn g" data-reset="home">Reset</button><a class="btn w" href="#home">Done</a>` })
    + `<div class="col ehwrap"><ol class="shlist panel">${rows}</ol><aside class="ehprev" aria-label="Preview"><p class="cap">Preview</p><div class="pvw">${prev || '<p class="hint">Every shelf is off. Home will only say that.</p>'}</div></aside></div>` + foot();
}

// ---------- settings ----------
const SERVERS = [['local', 'This computer', 'yt-dlp, run by server.py', 1]];
const SB = [['sponsor', 'Sponsor', 'Paid promotion inside the video'], ['selfpromo', 'Self-promotion', 'Their own merch, Patreon or other channel'], ['interaction', 'Like and subscribe', 'Reminders to like, subscribe or comment'], ['intro', 'Intro animation', 'Title sequences with no content'], ['outro', 'End cards and credits', 'The last seconds after the video ends'], ['preview', 'Recap and preview', 'Clips of what is coming or what you saw']];
function settingsPage(sec) {
  const nav = [['playback', 'Playback'], ['skip', 'Sponsor skip'], ['servers', 'Servers'], ['appearance', 'Appearance'], ['app', 'App and downloads'], ['data', 'Data and privacy']];
  const sbRows = SB.map(([k, n, d]) => srow(n, d, seg('sb.' + k, [['skip', 'Skip'], ['ask', 'Ask'], ['show', 'Show']], n))).join('');
  const srv = SERVERS.map(([id, kind, city, ms]) => `<label class="srow radio${ms ? '' : ' down'}"><input type="radio" name="srv" value="${id}" data-server ${S.p.server === id ? 'checked' : ''}${ms ? '' : ' disabled'}><span class="sl"><b>${kind} · ${city}</b><span>${city}</span></span></label>`).join('');
  return ptitle('Settings', 'Saved on this device.')
    + `<div class="col setwrap"><nav class="snav" aria-label="Settings sections">${nav.map(([k, n]) => `<a href="#settings/${k}"${(sec || 'playback') === k ? ' aria-current="true"' : ''}>${n}</a>`).join('')}</nav><div class="sbody">`
    + panel('Playback', srow('Quality', 'Auto picks the best your connection can hold', seg('quality', [['auto', 'Auto'], ['1080p', '1080p'], ['720p', '720p'], ['480p', '480p']], 'Quality')) + srow('Speed', null, seg('speed', [['1', '1×'], ['1.25', '1.25×'], ['1.5', '1.5×'], ['2', '2×']], 'Speed')) + srow('Captions', null, seg('captions', [['off', 'Off'], ['en', 'English'], ['auto', 'Auto-translate']], 'Captions')) + srow('Autoplay next video', 'Plays your queue first, then the playlist you are in, then Up next', sw('autoplay', 'Autoplay')) + srow('Up next opens on', 'You can switch it on the watch page too', seg('unDef', [['all', 'For you'], ['creator', 'Same creator'], ['sub', 'Same sub-genre']], 'Up next opens on')) + srow('Resume where you left off', null, sw('resume', 'Resume')) + srow('Keep playing with the screen off', 'Audio continues when you lock your phone', sw('bgplay', 'Background play')), { id: 'set-playback' })
    + panel('Sponsor skip', sbRows, { id: 'set-skip', sub: 'Skip jumps past it, Ask shows a button, Show plays it.', note: 'Segments are marked by the SponsorBlock community (CC BY-NC-SA 4.0).' })
    + panel('Servers', srow('Pick the fastest server', 'If one stops working, genretube switches to the next', sw('autoServer', 'Pick the fastest server')) + srv + `<form class="srow addsrv" data-addsrv><label class="sr" for="srvu">Server address</label><input id="srvu" type="url" placeholder="Add a server: https://…"><button class="btn g sm" type="submit">${I('plus')}Add</button></form>`, { id: 'set-servers', sub: 'Videos come straight from YouTube’s own files, fetched by yt-dlp on your computer. No ads, no YouTube player, no middleman. The Android app will do the same on the phone itself.' })
    + panel('Appearance', srow('Theme', 'Dim is easier on the eyes in a lit room', seg('theme', [['black', 'True black'], ['dim', 'Dim']], 'Theme')) + srow('Thumbnails', 'Still frame and Off take the clickbait out of browsing', seg('thumbs', [['orig', 'Original'], ['still', 'Still frame'], ['off', 'Off']], 'Thumbnails')) + srow('Motion', 'Reduce stops the pick of the day moving by itself', seg('motion', [['system', 'Follow system'], ['reduce', 'Reduce']], 'Motion'))
      + srow('Comments', 'Hidden: nothing loads until you ask. Collapsed shows one line under the video.', seg('comments', [['hidden', 'Hidden'], ['collapsed', 'Collapsed'], ['show', 'Show'], ['off', 'Off']], 'Comments'))
      + srow('Like and dislike counts', 'Off hides the numbers; the buttons still work', sw('counts', 'Like and dislike counts')), { id: 'set-appearance' })
    + panel('App and downloads', srow('Install on this phone', 'Adds genretube to your home screen. Opens full screen, works offline.', `<button class="btn w sm" data-install>${I('phone')}Install</button>`) + srow('Download quality', null, seg('dlQuality', [['480p', '480p'], ['720p', '720p'], ['1080p', '1080p']], 'Download quality')) + `<div class="srow"><div class="sl"><b>Storage</b><span class="num">1.2 GB of 4 GB used · 3 videos</span><span class="meter"><i style="width:30%"></i></span></div></div>`, { id: 'set-app' })
    + panel('Data and privacy', srow('Keep watch history', null, sw('history', 'Keep watch history')) + `<button class="lrow" data-fake="Exported genretube-backup.json"><span class="lt"><b>Export everything</b><span>Follows, playlists, history and settings as one file</span></span>${I('dl')}</button><button class="lrow" data-fake="Choose a genretube backup file"><span class="lt"><b>Import a backup</b><span>From another phone or browser</span></span>${I('up')}</button><button class="lrow" data-fake="Choose subscriptions.csv from Google Takeout"><span class="lt"><b>Import from YouTube</b><span>Your subscriptions from Google Takeout. Each channel is matched to its genres; nothing is uploaded.</span></span>${I('ext')}</button><button class="lrow" data-reset="all"><span class="lt"><b>Reset all settings</b><span>Follows and playlists stay</span></span>${I('trash')}</button>`, { id: 'set-data' })
    + `<p class="cnt">genretube mock · 6 December 2026 · <a href="#about">About</a></p></div></div>` + foot();
}

// ---------- community ----------
const QUEUE = [
  { id: 'Bks3gVLnlNw', t: 'quaternions with @3blue1brown', ch: 'Freya Holmér', dur: '2:07:29', g: 'science', ask: 'Add to Science › Maths?', note: 'Suggested by 3 people: “Two of the best maths explainers working it out live.”', votes: [7, 12], yes: 'Add it', no: 'Not for genretube' },
  { id: 'hvk_XylEmLo', ask: 'Move from Ancient world to Ideas › Economics?', note: 'Two people say it’s about the history of work, not Rome.', votes: [4, 12], yes: 'Move it', no: 'Leave it' },
  { id: 'KtQ9nt2ZeGM', ask: 'Reported as clickbait title. Keep it?', note: 'One report: “Title is ragebait.” Its community title is “Why renewable tech gets compared unfairly”.', votes: [9, 12], yes: 'Keep', no: 'Remove' },
];
function communityPage(tab) {
  const t = tab || 'vote';
  const head = ptitle('Community', 'Every video here was suggested and voted in by people. Help keep it free of slop.');
  const tb = `<div class="col">${tabs([['vote', 'Vote', '#community'], ['suggest', 'Suggest', '#community/suggest'], ['yours', 'Your suggestions', '#community/yours']], t, 'Community')}</div>`;
  const rules = panel('What belongs here', `<div class="prose"><p><b>Long-form.</b> Ten minutes or more, with a few classics as exceptions.</p><p><b>Made by people.</b> No AI voiceovers, no stock-footage channels.</p><p><b>The original.</b> No reuploads, no reaction videos, no compilations of other people’s work.</p><p><b>Worth recommending twice.</b> If you’d only watch it once, it probably doesn’t belong.</p></div>`);
  let body = '';
  if (t === 'suggest') {
    const sg = S.sg || 'science';
    body = `<div class="cwrap"><form class="panel sform" data-suggest><label class="fl" for="sl">Link to a video or channel</label><input id="sl" type="url" placeholder="https://www.youtube.com/watch?v=…" required>
      <span class="fl">Genre</span><div class="chips">${GENRES.map(g => `<button type="button" class="chip" data-sg="${g.id}" aria-pressed="${sg === g.id}">${gdot(g.id)}${g.name}</button>`).join('')}</div>
      <span class="fl">Sub-genre</span><div class="chips">${genre(sg).subs.map(([k, n], i) => `<button type="button" class="chip" data-ssub="${k}" aria-pressed="${i === 0}">${n}</button>`).join('')}</div>
      <label class="fl" for="sw2">Why is it good? <span>One sentence</span></label><textarea id="sw2" rows="3" placeholder="What would you tell a friend?"></textarea>
      <div class="bt"><button class="btn w" type="submit">Send suggestion</button><span class="hint">12 people vote on it. Most suggestions are decided within a week.</span></div></form>${rules}</div>`;
  } else if (t === 'yours') {
    const mine = [['N0BWllpOptc', 'Added', 'In History › Food history since March'], ['wxL4ElboiuA', 'Added', 'In Engineering & Making › Workshop & restoration'], ['yY96hTb8WgI', 'Not added', 'Under ten minutes. Kept as a classic only if it gets 20 votes'], ['Ol18JoeXlVI', 'Waiting', '5 of 12 votes so far']];
    body = `<div class="list mylist">${mine.map(([id, st, d]) => `<div class="myi">${card(vid(id), { full: true })}<p class="stt"><b>${st}</b>${d}</p></div>`).join('')}</div>`;
  } else {
    body = `<div class="cwrap"><div>${QUEUE.map((q, i) => { const v = vid(q.id) || q; const done = (S.votes || {})[i]; return `<article class="panel qi"><div class="qv">${card(Object.assign({ why: '', s: 'maths' }, v), { full: !vid(q.id) ? false : true, noGenre: !vid(q.id) })}</div><div class="qa"><h3>${q.ask}</h3><p>${q.note}</p><p class="num cnt">${q.votes[0] + (done ? 1 : 0)} of ${q.votes[1]} votes</p>${done ? `<p class="thx">${I('check')}Thanks, your vote is in.</p>` : `<div class="bt"><button class="btn w sm" data-vote="${i}">${q.yes}</button><button class="btn g sm" data-vote="${i}">${q.no}</button></div>`}</div></article>`; }).join('')}</div>${rules}</div>`;
  }
  return head + tb + `<div class="col">${body}</div>` + foot();
}

// ---------- about ----------
function aboutPage() {
  return `<article class="col prose about"><h1>About genretube</h1>
    <p class="lead">A personal YouTube for long-form videos. You follow genres and sub-genres, not just channels, and nothing gets in unless people recommended it more than once.</p>
    <h2>How videos get in</h2><p>A video is added when different people recommend it in at least three separate months, or when the community votes it in. Reaction videos, reuploads and AI voiceovers are left out. Anyone can report a video as slop; twelve votes decide.</p>
    <h2>How Home is ranked</h2><p>By the number of separate months people recommended a video, then by your genre mix. There is no watch-time target, no autoplay into the night unless you turn it on, and no Shorts.</p>
    <h2>Playback</h2><p>genretube fetches each video's own stream files from YouTube with yt-dlp, on your own computer, so there are no ads and no YouTube player. SponsorBlock segments are skipped as you set in <a href="#settings/skip">Settings</a>. If YouTube limits your computer for a while, the player says so and links to the video on YouTube.</p>
    <h2>Data and credits</h2><ul><li>HackerTube video list and summaries (ODC-By 1.0)</li><li>fmhy YouTube channel lists</li><li>Wikidata channel facts (CC0)</li><li>SponsorBlock segments and DeArrow titles (CC BY-NC-SA 4.0)</li><li>Thumbnails and videos belong to their creators and are shown from YouTube.</li></ul>
    <p class="cnt">This is a design mock. Videos, channels, lengths and upload dates are real; reasons, counts and votes are written for the design.</p></article>` + foot();
}

// ---------- welcome (first run) ----------
// the "Your YouTube" step: signed in or not (asked of the app), then the subscriptions
async function wytFill() {
  const box = document.getElementById('wyt'); if (!box) return;
  let st = null; try { st = await fetch('/api/signedin').then(r => r.json()); } catch (e) { st = null; }
  if (!document.getElementById('wyt')) return;
  const job = (() => { try { return JSON.parse(localStorage.getItem('gt.subjob') || 'null'); } catch (e) { return null; } })();
  if (!st || st.signedIn === undefined) { box.innerHTML = `<div class="srow"><span class="lt"><b>Sign-in works in the Android app</b><span>Skip this step here.</span></span></div>`; return; }
  if (!st.signedIn) { box.innerHTML = `<button class="lrow" data-wsignin><span class="li">${I('ext')}</span><span class="lt"><b>Sign in with Google</b><span>Your Feed, minus the slop</span></span>${I('chevR')}</button>`; return; }
  const n = job && job.ch ? job.ch.length : 0;
  box.innerHTML = `<div class="srow"><span class="lt"><b>Signed in to YouTube</b><span>The Feed now starts from your recommendations.</span></span>${I('check')}</div>`
    + (job && (job.state === 'checking' || job.state === 'ready' || job.state === 'done')
      ? `<div class="srow"><span class="lt"><b>Checking your ${n} subscriptions</b><span>They're sorted into genres in the background. You'll get a note to pick which ones to follow.</span></span></div>`
      : `<button class="lrow" data-wsubs><span class="li">${I('plus')}</span><span class="lt"><b>Bring my subscriptions</b><span>Each channel is checked for slop first. Nothing is followed until you choose.</span></span>${I('chevR')}</button>`);
}
// back from Google's page: the step's row changes in place (it used to reload the whole page to find out)
if (window.GTSignIn) GTSignIn.on(() => { if (document.getElementById('wyt')) wytFill(); });
function welcomePage(step) {
  const chosen = GENRES.filter(g => S.follow.has(g.id));
  const steps = ['Genres', 'Your YouTube', 'Sub-genres', 'How you watch'];
  let body = '';
  if (step === 1) body = `${window.GTLang ? `<div class="wlang" role="radiogroup" aria-label="Language" translate="no">${Object.entries(GTLang.all).map(([k, n]) => `<button role="radio" data-wlang="${k}" aria-checked="${k === GTLang.cur}">${n}</button>`).join('')}</div>` : ''}<h1>What do you like watching?</h1><p class="lead">Pick a few genres. You can change this any time.</p>
      <button class="lrow imp" data-wrestore style="margin-bottom:14px"><span class="li">${I('ext')}</span><span class="lt"><b>Had genretube before?</b><span>Restore the library you exported (follows, history, playlists)</span></span>${I('chevR')}</button>
      <div class="wgg">${GENRES.map(g => { const on = S.follow.has(g.id); return `<button class="wg" style="--g:${g.hue}" data-wpick="${g.id}" aria-pressed="${on}"><span class="gimg"><img src="${img(ART[g.id], true)}" alt="" loading="lazy"></span><span class="wn"><b>${g.name}</b><span class="num">${fmtN(g.count)} videos</span></span><span class="ck">${I(on ? 'check' : 'plus')}</span></button>`; }).join('')}</div>`;
  else if (step === 2) {
    // optional: sign in and bring the subscriptions here, so the Feed's sign-in card is only for people who skipped this
    try { localStorage.setItem('gt.wyt', '1'); } catch (e) { /* the Feed may still offer sign-in */ }
    setTimeout(wytFill, 30);
    body = `<h1>Bring your YouTube</h1><p class="lead">Optional. Sign in with Google and your Feed starts from your own YouTube recommendations, each one checked for slop. Your subscriptions can come along too, sorted into genres.</p>
      <div class="panel wyt" id="wyt"><div class="srow"><span class="lt"><b>Checking…</b></span></div></div>
      <p class="hint" style="margin-top:14px">Google's own page takes your password, and the session stays on this phone. You can do this later in Settings.</p>`;
  }
  else if (step === 3) body = `<h1>Narrow it down</h1><p class="lead">Sub-genres you follow come first in each genre. Skip this if you want everything.</p>
      ${chosen.map(g => `<section class="wsub"><h2>${gdot(g.id)}${g.name}</h2><div class="chips">${g.subs.map(([k, n, c]) => `<button class="chip" data-fsub="${k}" data-stay aria-pressed="${S.subs.has(k)}">${S.subs.has(k) ? I('check') : I('plus')}${n}<span class="n">${c}</span></button>`).join('')}</div></section>`).join('') || `<p class="hint">Go back and pick at least one genre.</p>`}`;
  else body = `<h1>How do you like to watch?</h1><p class="lead">Four choices to start with. You can change them all in Settings.</p>
      <div class="panel">${srow('How long do you usually have?', null, `<div class="chips">${LENS.map(([k, l]) => `<button class="chip" data-pref="defLen" data-val="${k}" aria-pressed="${S.p.defLen === k}">${l}</button>`).join('')}</div>`, { cls: 'wrap' })}
      ${srow('Skip sponsors', 'Jumps past paid promotions read by the creator', `<button class="sw" role="switch" aria-checked="${S.p.sb.sponsor === 'skip'}" aria-label="Skip sponsors" data-sbtoggle></button>`)}
      ${srow('Fix clickbait titles', 'On the Watch page, shows the title DeArrow users rewrote', sw('dearrow', 'Fix clickbait titles'))}
      ${srow('Hide short videos', 'Leaves out anything under 10 minutes on Home and in your Feed', `<button class="sw" role="switch" aria-checked="${S.p.minLen >= 10}" aria-label="Hide short videos" data-minlen></button>`)}</div>`;
  const can = step !== 1 || chosen.length > 0;
  return `<div class="welcome col"><div class="wtop"><a class="wm" href="#home">${MARK}<span>genretube</span></a><ol class="steps">${steps.map((s, i) => `<li${i + 1 === step ? ' aria-current="step"' : ''}${i + 1 < step ? ' class="done"' : ''}><span class="num">${i + 1}</span>${s}</li>`).join('')}</ol><a class="skipw" href="#home" data-wdone>Skip</a></div>
    <div class="wbody">${body}</div>
    <div class="wfoot"><p class="num">${step === 1 ? `${chosen.length} picked` : `Step ${step} of ${steps.length}`}</p><div class="bt">${step > 1 ? `<a class="btn g" href="#welcome/${step - 1}">Back</a>` : ''}${step < steps.length ? `<a class="btn w${can ? '' : ' dis'}" href="#welcome/${step + 1}"${can ? '' : ' aria-disabled="true" tabindex="-1"'}>Next</a>` : `<a class="btn w" href="#home" data-wdone>Start watching</a>`}</div></div></div>`;
}

// ---------- genres page: the whole tree ----------
const _genresPage = genresPage;
genresPage = function () {
  const base = _genresPage().replace(foot(), '');
  return base + `<section class="sec col">${sh('Collections', { href: '#collections', sub: 'Paths picked by curators' })}<div class="plg">${Object.keys(COLLECTIONS).slice(0, 4).map(k => plTile(k, { coll: true })).join('')}</div></section>`
    + `<section class="sec col">${sh('Every sub-genre', { sub: 'Follow just the parts of a genre you want' })}<div class="tree">${GENRES.map(g => `<div class="tr"><h3><a href="#genre/${g.id}">${gdot(g.id)}${g.name}</a></h3><div class="chips">${g.subs.map(x => { const [k, n] = x, c = subN(g, x); return `<span class="chip tc${S.subs.has(k) ? ' on' : ''}${x[3] ? ' mine' : ''}"><a href="#sub/${g.id}/${k}">${n} <span class="n">${c}</span></a><button data-fsub="${k}" aria-pressed="${S.subs.has(k)}" aria-label="${S.subs.has(k) ? 'Unfollow' : 'Follow'} ${n}">${I(S.subs.has(k) ? 'check' : 'plus')}</button></span>`; }).join('')}<button class="chip add" data-dlg="newsub" data-g="${g.id}">${I('plus')}New</button></div></div>`).join('')}</div></section>` + foot();
};
function collectionsPage() {
  const by = GENRES.filter(g => Object.values(COLLECTIONS).some(c => c.g === g.id));
  return ptitle('Collections', 'Short paths through a subject, picked and ordered by curators. Watch them start to finish.')
    + by.map(g => `<section class="sec col">${sh(g.name, { dot: g.id, href: '#genre/' + g.id })}<div class="plg">${Object.keys(COLLECTIONS).filter(k => COLLECTIONS[k].g === g.id).map(k => plTile(k, { coll: true })).join('')}</div></section>`).join('') + foot();
}

// ---------- ⋮ menu, snackbar ----------
let menuFor = null;
function snack(msg, undo) {
  const el = document.getElementById('snack'); if (!el) return;
  el.innerHTML = `<span>${msg}</span>${undo ? '<button data-undo>Undo</button>' : ''}`; el._undo = undo; el.classList.add('on');
  clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 5000);
}
function rerender() { const y = scrollY; route(); scrollTo(0, y); }
// background data (similar channels, checks, live feeds) redraws only once the finger is off and the page is still:
// a whole-page redraw in the middle of a scroll is a visible hitch, and it repeats while checks are running
let _rrTouch = false, _rrScroll = 0, _rrT = 0, _rrLast = -1e9;
addEventListener('touchstart', () => { _rrTouch = true; }, { passive: true, capture: true });
addEventListener('touchend', () => { _rrTouch = false; _rrScroll = performance.now(); }, { passive: true, capture: true });
addEventListener('touchcancel', () => { _rrTouch = false; }, { passive: true, capture: true });
addEventListener('scroll', () => { _rrScroll = performance.now(); }, { passive: true });
let _rrN = 0;
function rerenderSoon(hash) {
  clearTimeout(_rrT); const n = ++_rrN;
  const h = hash === undefined ? location.hash : hash; let ready = false;
  const go = () => {
    if (location.hash !== h) return;   // moved on: the new page draws itself
    if (_rrTouch || performance.now() - _rrScroll < 700) { _rrT = setTimeout(go, 400); return; }
    // Home is the whole page worked out again: it waits for a longer pause (also from Music, or another tab in front of
    // it: they share one thread), and several pieces of news close together make one redraw
    if (/^#?(home)?$/.test(h)) {
      let away = 1e9; try { if (top.GT_TOUCH) away = Date.now() - top.GT_TOUCH; } catch (e) { /* on its own */ }
      // not while you're on another tab: nobody sees it, and the tab you're on would stand still for it
      let other = 0; try { other = parent !== window && parent.gtTabWait ? parent.gtTabWait('home') : 0; } catch (e) { other = 0; }
      if (other || Math.min(away, performance.now() - _rrScroll) < 2500 || performance.now() - _rrLast < 6000) { _rrT = setTimeout(go, 900); return; }
      // what the page is worked out from is made ready in small pieces first, so the redraw itself is short
      if (!ready && window.gtHomePrep) { const next = () => { if (n !== _rrN) return; ready = true; go(); }; gtHomePrep().then(next, next); return; }
      _rrLast = performance.now();
    }
    rerender();
  };
  go();
}
function closeMenu() { const m = document.getElementById('menu'); if (!m || m.hidden) return; m.hidden = true; document.getElementById('scrim').hidden = true; if (menuFor) { menuFor.setAttribute('aria-expanded', 'false'); menuFor.focus({ preventScroll: true }); } menuFor = null; }
function openMenu(btn, html) {
  const m = document.getElementById('menu'); m.innerHTML = html; m.hidden = false; menuFor = btn; btn.setAttribute('aria-expanded', 'true');
  const phone = matchMedia('(max-width: 720px)').matches; document.getElementById('scrim').hidden = !phone; m.classList.toggle('sheet', phone);
  if (!phone) { const r = btn.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
    m.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px'; m.style.top = (r.bottom + h + 8 > innerHeight ? Math.max(8, r.top - h - 4) : r.bottom + 4) + 'px'; }
  else { m.style.left = m.style.top = ''; }
  const f = m.querySelector('button'); if (f) f.focus({ preventScroll: true });
}
const mi = (act, icon, label, id, extra = '') => `<button role="menuitem" data-mi="${act}" data-v="${esc(id)}"${extra}>${I(icon)}<span>${label}</span></button>`;
function videoMenu(id) {
  const v = vid(id); if (!v) return '';
  const inList = (location.hash.match(/^#list\/([\w-]+)/) || [])[1];
  const own = inList && S.p.lists[inList], pos = own ? own.ids.indexOf(id) : -1, inQ = S.p.queue.includes(id);
  return `<div class="mh"><b>${esc(v.t)}</b><span>${esc(v.ch)} · ${v.dur}</span></div>`
    + mi('qnext', 'next', 'Play next', id) + (inQ ? mi('qrm', 'x', 'Remove from queue', id) : mi('qadd', 'queue', 'Add to queue', id))
    + '<hr>' + mi('later', 'saved', S.saved.has(id) ? 'Remove from Watch later' : 'Save to Watch later', id)
    + mi('pl', 'listadd', 'Save to playlist…', id)
    + (own && pos > 0 ? mi('pltop', 'up', 'Move to top', id, ` data-pl="${inList}"`) : '') + (own && pos >= 0 && pos < own.ids.length - 1 ? mi('plbot', 'down', 'Move to bottom', id, ` data-pl="${inList}"`) : '')
    + (own ? mi('plrm', 'trash', `Remove from ${esc(S.p.lists[inList].name)}`, id, ` data-pl="${inList}"`) : '')
    + (window.GTNative ? '' : mi('dl', 'dl', 'Download', id)) + mi('share', 'share', 'Share', id)
    + '<hr>' + mi('hide', 'eyeoff', 'Not interested', id) + mi('mutech', 'ban', `Don’t recommend ${esc(v.ch)}`, id) + mi('mutesub', 'x', `Mute ${esc(subName(v.g, v.s))}`, id) + mi('report', 'flag', 'Looks like slop: hide it', id)
    + '<hr>' + mi('why', 'info', 'Why am I seeing this?', id);
}
function whyMenu(id) {
  const v = vid(id), g = genre(v.g), f = S.follow.has(v.g), fs = S.subs.has(v.s), fc = S.creators.has(v.ch);
  const pts = [f ? `You follow ${g.name}${fs ? `, and ${subName(v.g, v.s)} in it` : ''}.` : `It's outside your genres: one of the strongest videos in ${g.name}.`, fc ? `You follow ${v.ch}.` : '',  v.pub ? `Uploaded ${ago(v.pub)}.` : '', S.p.mix[v.g] ? `You asked for ${S.p.mix[v.g] > 0 ? 'more' : 'less'} ${g.name}.` : ''].filter(Boolean);
  return `<div class="mh"><b>Why this video</b><span>${esc(v.t)}</span></div><ul class="whyl">${pts.map(p => `<li>${p}</li>`).join('')}</ul><a class="mlink" href="#taste">${I('taste')}<span>Change your taste</span></a>`;
}
function plMenu(id) {
  return `<div class="mh"><b>Save to…</b></div>` + mi('later', S.saved.has(id) ? 'check' : 'saved', 'Watch later', id)
    + Object.entries(S.p.lists).map(([k, l]) => mi('pladd', l.ids.includes(id) ? 'check' : 'listadd', esc(l.name), id, ` data-pl="${k}"`)).join('')
    + mi('plnew', 'plus', 'New playlist…', id);
}
function creatorMenu(ch, gid, sid) {
  const here = sid ? gid + '/' + sid : gid;
  return `<div class="mh"><b>${esc(ch)}</b>${gid ? `<span>In ${placeLabel(here)}</span>` : ''}</div>`
    + mi('crplace', 'genres', 'Genres and sub-genres…', ch)
    + (gid ? mi('crrm', 'x', `Take out of ${esc(sid ? subName(gid, sid) : genre(gid).name)}`, ch, ` data-k="${here}"`) : '')
    + '<hr>' + mi('mutechn', 'ban', `Don’t recommend ${esc(ch)}`, ch);
}

// ---------- dialogs: small forms over the page (a bottom sheet on the phone) ----------
let dlgDirty = false;
const dlgHead = t => `<div class="dh"><h2 id="dlgh">${t}</h2><button class="btn g icon sm" data-dlgclose aria-label="Close">${I('x')}</button></div>`;
function crCands(o) {
  const inIt = new Set(creatorsOf(o.g, '').map(c => c[0]).concat(o.s ? creatorsOf(o.g, o.s).map(c => c[0]) : []));
  const q = (o.q || '').toLowerCase(), at = o.at || (o.s ? o.g + '/' + o.s : o.g);
  const list = allChannels().filter(n => !(at === o.g ? inIt.has(n) : creatorsOf(o.g, at.split('/')[1]).some(c => c[0] === n)) && (!q || n.toLowerCase().includes(q)))
    .sort((a, b) => (CREATOR_INFO[b] || {}).n - (CREATOR_INFO[a] || {}).n || vidsOf(b).length - vidsOf(a).length).slice(0, 8);
  return list.map(n => `<li>${avatar(n, chGenre(n))}<span class="nm"><b>${esc(n)}</b><span>${genre(chGenre(n)).name} · ${(CREATOR_INFO[n] || {}).n || vidsOf(n).length} videos</span></span><button class="btn w sm" data-addcr="${esc(n)}">${I('plus')}Add</button></li>`).join('')
    || `<li class="none">${q ? `No creator called “${esc(o.q)}” on genretube yet. Paste their channel below.` : 'Every creator on genretube is already here.'}</li>`;
}
function vCands(o) {
  const L = S.p.lists[o.pl], q = (o.q || '').toLowerCase();
  const vs = V.filter(v => ok(v) && (!q || (v.t + ' ' + v.ch + ' ' + subName(v.g, v.s)).toLowerCase().includes(q))).sort((a, b) => b.sig - a.sig).slice(0, 12);
  return vs.map(v => { const on = L.ids.includes(v.id); return `<li class="dv"><span class="th"><img src="${img(v.id)}" alt="" loading="lazy"></span><span class="nm"><b>${v.t}</b><span>${v.ch} · ${v.dur}</span></span><button class="btn ${on ? 'g' : 'w'} sm" data-addv="${v.id}" aria-pressed="${on}">${I(on ? 'check' : 'plus')}${on ? 'Added' : 'Add'}</button></li>`; }).join('')
    || `<li class="none">Nothing matches “${esc(o.q)}”.</li>`;
}
const DLG = {
  addcr(o) {
    const g = genre(o.g), at = o.at || (o.s ? o.g + '/' + o.s : o.g);
    return dlgHead(`Add a creator to ${g.name}`) + `<div class="db">
      <p class="fl">Put them in</p><div class="chips">${[[o.g, `All of ${g.name}`], ...g.subs.map(x => [o.g + '/' + x[0], x[1]])].map(([k, l]) => `<button class="chip" data-at="${k}" aria-pressed="${at === k}">${esc(l)}</button>`).join('')}</div>
      <label class="fl" for="dq">Creators on genretube</label><div class="psearch in"><label>${I('search')}<input id="dq" type="search" data-dlgq placeholder="Search by name" value="${esc(o.q || '')}" autocomplete="off"></label></div>
      <ul class="crl dl" id="dlgl">${crCands(o)}</ul>
      <form class="dlink" data-crlink><label class="fl" for="dlk">Not on genretube yet? Paste their channel</label><div class="kwf"><input id="dlk" type="text" placeholder="youtube.com/@handle" autocomplete="off" required><button class="btn g sm" type="submit">${I('plus')}Add</button></div>
        <p class="hint">Only your genretube changes. To add them for everyone, <a href="#community/suggest">suggest them</a>.</p></form></div>`;
  },
  place(o) {
    const n = o.ch, ps = new Map(placesOf(n));
    return dlgHead(`Where ${esc(n)} belongs`) + `<div class="db"><p class="hint">Their videos show up in every genre and sub-genre you switch on. This only changes your genretube.</p>
      <div class="pgl">${GENRES.map(g => { const on = ps.has(g.id), ss = ps.get(g.id) || []; return `<div class="pgi${on ? ' on' : ''}" style="--g:${g.hue}"><div class="pgh"><b>${gdot(g.id)}${g.name}</b><button class="sw" role="switch" aria-checked="${on}" aria-label="${esc(n)} in ${g.name}" data-plg="${g.id}"></button></div>${on ? `<div class="chips">${g.subs.map(x => `<button class="chip" data-pls="${g.id}/${x[0]}" aria-pressed="${ss.includes(x[0])}">${ss.includes(x[0]) ? I('check') : I('plus')}${esc(x[1])}</button>`).join('')}</div>` : ''}</div>`; }).join('')}</div></div>
      <div class="df"><button class="btn w" data-dlgclose>Done</button></div>`;
  },
  newsub(o) {
    const g = genre(o.g), crs = creatorsOf(o.g, '').map(c => c[0]), sel = o.sel || [];
    return dlgHead(`New sub-genre in ${g.name}`) + `<div class="db"><label class="fl" for="dn">Name</label><input id="dn" type="text" placeholder="For example: Battles and campaigns" maxlength="40" autocomplete="off" value="${esc(o.name || '')}">
      <p class="fl">Creators in it <span>Pick at least one. You can add more later.</span></p><div class="chips">${crs.map(n => `<button class="chip" data-nsc="${esc(n)}" aria-pressed="${sel.includes(n)}">${I(sel.includes(n) ? 'check' : 'plus')}${esc(n)}</button>`).join('')}</div>
      <p class="hint">Only you see it. It works like any other sub-genre: follow it, mute it, open its page.</p></div>
      <div class="df"><button class="btn g" data-dlgclose>Cancel</button><button class="btn w" data-mksub>Create</button></div>`;
  },
  editsub(o) {
    const x = genre(o.g).subs.find(y => y[0] === o.s);
    return dlgHead('Edit sub-genre') + `<div class="db"><label class="fl" for="dn">Name</label><input id="dn" type="text" maxlength="40" autocomplete="off" value="${esc(x[1])}">
      <p class="fl">Creators</p><p class="hint">${creatorsOf(o.g, o.s).map(c => esc(c[0])).join(', ') || 'None yet'}. Use Add creator on its page, or ⋮ on a creator, to change them.</p></div>
      <div class="df"><button class="btn g danger" data-rmsub>${I('trash')}Delete</button><span class="sp"></span><button class="btn g" data-dlgclose>Cancel</button><button class="btn w" data-svsub>Save</button></div>`;
  },
  newpl(o) {
    return dlgHead('New playlist') + `<div class="db"><label class="fl" for="dn">Name</label><input id="dn" type="text" placeholder="For example: Sunday mornings" maxlength="60" autocomplete="off">
      <label class="fl" for="dd">Description <span>Optional</span></label><textarea id="dd" rows="2" maxlength="160" placeholder="What is it for?"></textarea>
      ${o.v ? `<p class="hint">${esc(vid(o.v).t)} goes in first.</p>` : ''}</div>
      <div class="df"><button class="btn g" data-dlgclose>Cancel</button><button class="btn w" data-mkpl>Create</button></div>`;
  },
  editpl(o) {
    const L = S.p.lists[o.pl];
    return dlgHead('Edit playlist') + `<div class="db"><label class="fl" for="dn">Name</label><input id="dn" type="text" maxlength="60" autocomplete="off" value="${esc(L.name)}">
      <label class="fl" for="dd">Description</label><textarea id="dd" rows="2" maxlength="160">${esc(L.desc || '')}</textarea></div>
      <div class="df"><button class="btn g danger" data-rmpl>${I('trash')}Delete playlist</button><span class="sp"></span><button class="btn g" data-dlgclose>Cancel</button><button class="btn w" data-svpl>Save</button></div>`;
  },
  addv(o) {
    return dlgHead(`Add to ${esc(S.p.lists[o.pl].name)}`) + `<div class="db"><div class="psearch in"><label>${I('search')}<span class="sr">Search videos</span><input type="search" data-dlgq placeholder="Search titles, creators, sub-genres" autocomplete="off"></label></div>
      <ul class="dvl" id="dlgl">${vCands(o)}</ul></div><div class="df"><button class="btn w" data-dlgclose>Done</button></div>`;
  },
};
function openDlg(kind, args = {}) {
  closeMenu();
  S.dlg = Object.assign({ kind }, args); const el = document.getElementById('dlg');
  el.innerHTML = DLG[kind](S.dlg); el.hidden = false; el.classList.toggle('sheet', matchMedia('(max-width: 720px)').matches);
  document.getElementById('scrim').hidden = false;
  const f = el.querySelector('input[type=text], input[type=search], textarea') || el.querySelector('button:not([data-dlgclose])');
  if (f) f.focus({ preventScroll: true });
}
function redrawDlg() { const el = document.getElementById('dlg'); if (el && !el.hidden) { const y = el.scrollTop; el.innerHTML = DLG[S.dlg.kind](S.dlg); el.scrollTop = y; } }
function closeDlg() {
  const el = document.getElementById('dlg'); if (!el || el.hidden) return false;
  el.hidden = true; document.getElementById('scrim').hidden = true; S.dlg = null;
  if (dlgDirty) { dlgDirty = false; rerender(); }
  return true;
}
const placeSnap = () => JSON.stringify([S.p.place, S.p.unplace]);
const placeUndo = snap => () => { [S.p.place, S.p.unplace] = JSON.parse(snap); save(); rerender(); };
function dlgVal(id) { const e = document.getElementById(id); return e ? e.value.trim() : ''; }
function playerSheet() {
  return `<div class="pshh"><b>Player</b><button data-psclose aria-label="Close">${I('x')}</button></div>`
    + srow('Quality', null, seg('quality', [['auto', 'Auto'], ['1080p', '1080p'], ['720p', '720p'], ['480p', '480p']], 'Quality'))
    + srow('Speed', null, seg('speed', [['1', '1×'], ['1.25', '1.25×'], ['1.5', '1.5×'], ['2', '2×']], 'Speed'))
    + srow('Captions', null, seg('captions', [['off', 'Off'], ['en', 'English'], ['auto', 'Auto']], 'Captions'))
    + srow('Skip sponsors', null, `<button class="sw" role="switch" aria-checked="${S.p.sb.sponsor === 'skip'}" aria-label="Skip sponsors" data-sbtoggle></button>`)
    + `<a class="mlink" href="#settings/playback">${I('set')}<span>All playback settings</span></a>`;
}

// ---------- events for these pages ----------
document.addEventListener('click', e => {
  if (e.target.id === 'scrim') { closeMenu(); closeDlg(); return; }
  const t = e.target.closest('button, a, input[type=radio]'); const m = document.getElementById('menu');
  if (m && !m.hidden && !e.target.closest('#menu') && !(t && t.dataset.menu)) { closeMenu(); if (!t || !t.closest('#menu')) { if (e.target.id === 'scrim') return; } }
  const ps = document.getElementById('psheet'); if (ps && !ps.hidden && !e.target.closest('#psheet') && !(t && t.dataset.psheet !== undefined)) ps.hidden = true;
  if (!t) return; const d = t.dataset;
  if (d.menu) { e.preventDefault(); if (menuFor === t) { closeMenu(); return; } closeMenu(); if (!vid(d.menu)) { snack('This video isn’t in genretube yet. Vote on it first.'); return; } openMenu(t, videoMenu(d.menu)); return; }
  if (d.chmenu) { e.preventDefault(); closeMenu(); openMenu(t, creatorMenu(d.chmenu, d.g, d.s)); return; }
  if (d.savepl) { e.preventDefault(); openMenu(t, plMenu(d.savepl)); return; }
  if (d.mi) {
    const id = d.v, v = vid(id); const act = d.mi;
    if (act === 'pl') { const b = menuFor; openMenu(b, plMenu(id)); return; }
    if (act === 'why') { const b = menuFor; openMenu(b, whyMenu(id)); return; }
    closeMenu();
    if (act === 'later') { const had = S.saved.has(id); had ? S.saved.delete(id) : S.saved.add(id); save(); snack(had ? 'Removed from Watch later' : 'Saved to Watch later', () => { had ? S.saved.add(id) : S.saved.delete(id); save(); }); return; }
    if (act === 'pladd') { const L = S.p.lists[d.pl], i = L.ids.indexOf(id); i >= 0 ? L.ids.splice(i, 1) : L.ids.push(id); save(); snack(i >= 0 ? `Removed from ${L.name}` : `Saved to ${L.name}`); if (location.hash.startsWith('#list') || location.hash === '#library') rerender(); return; }
    if (act === 'plnew') { openDlg('newpl', { v: id }); return; }
    if (act === 'qnext' || act === 'qadd') { S.p.queue = act === 'qnext' ? [id, ...S.p.queue.filter(x => x !== id)] : S.p.queue.filter(x => x !== id).concat(id); save(); refreshSide(); snack(act === 'qnext' ? (PS ? 'Plays after this video' : 'First in your queue') : `Added to your queue · ${S.p.queue.length}`, () => { S.p.queue = S.p.queue.filter(x => x !== id); save(); refreshSide(); }); return; }
    if (act === 'qrm') { S.p.queue = S.p.queue.filter(x => x !== id); save(); refreshSide(); snack('Removed from queue'); return; }
    if (act === 'pltop' || act === 'plbot') { const L = S.p.lists[d.pl]; L.ids = L.ids.filter(x => x !== id); act === 'pltop' ? L.ids.unshift(id) : L.ids.push(id); save(); rerender(); snack(act === 'pltop' ? 'Moved to the top' : 'Moved to the bottom'); return; }
    if (act === 'crplace') { openDlg('place', { ch: id }); return; }
    if (act === 'crrm') { const snap = placeSnap(); removePlace(id, d.k); save(); rerender(); snack(`${esc(id)} taken out of ${placeLabel(d.k)}`, placeUndo(snap)); return; }
    if (act === 'plrm') { const L = S.p.lists[d.pl], i = L.ids.indexOf(id); if (i >= 0) { L.ids.splice(i, 1); save(); rerender(); snack(`Removed from ${L.name}`, () => { L.ids.splice(i, 0, id); save(); rerender(); }); } return; }
    if (act === 'hide') { S.p.hidden.push(id); save(); rerender(); snack('Video hidden. You won’t see it again.', () => { S.p.hidden = S.p.hidden.filter(x => x !== id); save(); rerender(); }); return; }
    if (act === 'mutech' || act === 'mutechn') { const ch = act === 'mutech' ? v.ch : id; S.p.mutedCh.push(ch); save(); rerender(); snack(`You won’t see ${esc(ch)} anywhere.`, () => { S.p.mutedCh = S.p.mutedCh.filter(x => x !== ch); save(); rerender(); }); return; }
    if (act === 'mutesub') { S.p.mutedSub.push(v.s); save(); rerender(); snack(`${esc(subName(v.g, v.s))} is muted.`, () => { S.p.mutedSub = S.p.mutedSub.filter(x => x !== v.s); save(); rerender(); }); return; }
    // a slop report stays on this device for now: the video is hidden and remembered, nothing is sent anywhere
    if (act === 'report') { S.p.hidden.push(id); (S.p.slopReports = S.p.slopReports || []).push(id); save(); rerender(); snack('Hidden as slop. Reports stay on this device for now.', () => { S.p.hidden = S.p.hidden.filter(x => x !== id); S.p.slopReports = S.p.slopReports.filter(x => x !== id); save(); rerender(); }); return; }
    if (act === 'dl') { fetch(`/api/download/${id}?h=720`).then(r => r.json()).then(j => snack(j && j.error ? esc(j.error) : 'Downloading in 720p to Downloads/genretube')).catch(() => snack('The download didn’t start')); return; }
    if (act === 'share') { const u = `https://youtu.be/${id}`; if (navigator.share) navigator.share({ title: v ? v.t : '', url: u }).catch(() => {}); else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(() => snack('Link copied'), () => snack(esc(u))); else snack(esc(u)); return; }
    return;
  }
  // dialogs
  if (d.dlg) { e.preventDefault(); openDlg(d.dlg, { g: d.g, s: d.s, ch: d.ch, pl: d.pl }); return; }
  if (d.dlgclose !== undefined) { closeDlg(); return; }
  if (d.at) { S.dlg.at = d.at; t.parentNode.querySelectorAll('[data-at]').forEach(b => b.setAttribute('aria-pressed', b === t)); document.getElementById('dlgl').innerHTML = crCands(S.dlg); return; }
  if (d.addcr) { const at = S.dlg.at || (S.dlg.s ? S.dlg.g + '/' + S.dlg.s : S.dlg.g), snap = placeSnap(); addPlace(d.addcr, at); save(); closeDlg(); rerender(); snack(`${esc(d.addcr)} added to ${placeLabel(at)}`, placeUndo(snap)); return; }
  if (d.plg || d.pls) { const k = d.plg || d.pls, on = t.getAttribute(d.plg ? 'aria-checked' : 'aria-pressed') === 'true'; on ? removePlace(S.dlg.ch, k) : addPlace(S.dlg.ch, k); save(); dlgDirty = true; redrawDlg(); return; }
  if (d.nsc) { const sel = S.dlg.sel = S.dlg.sel || [], on = sel.includes(d.nsc); on ? sel.splice(sel.indexOf(d.nsc), 1) : sel.push(d.nsc); t.setAttribute('aria-pressed', !on); t.innerHTML = I(on ? 'plus' : 'check') + esc(d.nsc); return; }
  if (d.mksub !== undefined) {
    const name = dlgVal('dn'), sel = S.dlg.sel || [];
    if (!name) { document.getElementById('dn').focus(); snack('Give it a name first'); return; }
    if (!sel.length) { snack('Pick at least one creator'); return; }
    const g = genre(S.dlg.g); let sid = 'my-' + slug(name); while (g.subs.some(x => x[0] === sid)) sid += '-2';
    (S.p.mySubs[g.id] = S.p.mySubs[g.id] || []).push([sid, name]); g.subs.push([sid, name, 0, 1]);
    sel.forEach(n => addPlace(n, g.id + '/' + sid)); S.subs.add(sid); save(); closeDlg();
    location.hash = `#sub/${g.id}/${sid}`; setTimeout(() => snack(`${esc(name)} is ready. You follow it.`), 60); return;
  }
  if (d.svsub !== undefined) { const name = dlgVal('dn'); if (!name) return; const g = genre(S.dlg.g), x = g.subs.find(y => y[0] === S.dlg.s), m = S.p.mySubs[g.id].find(y => y[0] === S.dlg.s); x[1] = m[1] = name; save(); dlgDirty = true; closeDlg(); snack('Renamed'); return; }
  if (d.rmsub !== undefined) {
    const g = genre(S.dlg.g), sid = S.dlg.s, k = g.id + '/' + sid, snap = JSON.stringify([S.p.mySubs, S.p.place, S.p.unplace]), entry = g.subs.find(y => y[0] === sid), fol = S.subs.has(sid);
    g.subs.splice(g.subs.indexOf(entry), 1); S.p.mySubs[g.id] = S.p.mySubs[g.id].filter(y => y[0] !== sid); S.subs.delete(sid);
    Object.keys(S.p.place).forEach(n => { S.p.place[n] = S.p.place[n].filter(x => x !== k); if (!S.p.place[n].length) delete S.p.place[n]; });
    save(); closeDlg(); const back = location.hash.includes(sid); if (back) location.hash = '#genre/' + g.id; else rerender();
    setTimeout(() => snack(`Deleted ${esc(entry[1])}`, () => { [S.p.mySubs, S.p.place, S.p.unplace] = JSON.parse(snap); g.subs.push(entry); if (fol) S.subs.add(sid); save(); rerender(); }), 60); return;
  }
  if (d.mkpl !== undefined) {
    const name = dlgVal('dn'); if (!name) { document.getElementById('dn').focus(); snack('Give it a name first'); return; }
    const k = 'pl' + Date.now().toString(36), v0 = S.dlg.v; S.p.lists[k] = { name, desc: dlgVal('dd'), ids: v0 ? [v0] : [] }; save(); closeDlg();
    if (v0) snack(`Saved to ${esc(name)}`); else location.hash = '#list/' + k; return;
  }
  if (d.svpl !== undefined) { const L = S.p.lists[S.dlg.pl], name = dlgVal('dn'); if (!name) return; L.name = name; L.desc = dlgVal('dd'); save(); dlgDirty = true; closeDlg(); snack('Saved'); return; }
  if (d.rmpl !== undefined) { const k = S.dlg.pl, L = S.p.lists[k]; delete S.p.lists[k]; save(); closeDlg(); location.hash = '#library'; setTimeout(() => snack(`Deleted ${esc(L.name)}`, () => { S.p.lists[k] = L; save(); rerender(); }), 60); return; }
  if (d.addv) { const L = S.p.lists[S.dlg.pl], i = L.ids.indexOf(d.addv); i >= 0 ? L.ids.splice(i, 1) : L.ids.push(d.addv); save(); dlgDirty = true; const on = i < 0; t.className = `btn ${on ? 'g' : 'w'} sm`; t.setAttribute('aria-pressed', on); t.innerHTML = I(on ? 'check' : 'plus') + (on ? 'Added' : 'Add'); return; }
  // playlist editing
  if (d.plorder) { S.plEdit = S.plEdit === d.plorder ? null : d.plorder; rerender(); return; }
  if (d.plmv) { const L = S.p.lists[d.pl], i = L.ids.indexOf(d.v), j = i + +d.plmv; if (j < 0 || j >= L.ids.length) return; [L.ids[i], L.ids[j]] = [L.ids[j], L.ids[i]]; save(); rerender(); const b = document.querySelector(`[data-plmv="${d.plmv}"][data-v="${d.v}"]`); if (b && !b.disabled) b.focus({ preventScroll: true }); return; }
  if (d.plx) { const L = S.p.lists[d.pl], i = L.ids.indexOf(d.plx); L.ids.splice(i, 1); save(); rerender(); snack(`Removed from ${esc(L.name)}`, () => { L.ids.splice(i, 0, d.plx); save(); rerender(); }); return; }
  if (d.replace) { const snap = placeSnap(); d.kind === 'add' ? removePlace(d.replace, d.k) : addPlace(d.replace, d.k); save(); rerender(); snack('Changed back', placeUndo(snap)); return; }
  if (d.cleardis !== undefined) { const was = S.p.disliked; S.p.disliked = []; save(); rerender(); snack('Dislikes cleared', () => { S.p.disliked = was; save(); rerender(); }); return; }
  if (d.undo !== undefined) { const el = document.getElementById('snack'); if (el._undo) el._undo(); el.classList.remove('on'); if (!/^#(home|genre|sub|search|following|creator|list|library|history|taste)/.test(location.hash || '#home')) return; rerender(); return; }
  if (d.pref) {
    e.preventDefault();
    const val = d.bool !== undefined ? !getP(d.pref) : d.num !== undefined ? +d.val : d.val;
    setP(d.pref, val);
    if (window.gtSetPref) { if (d.pref === 'dearrow') gtSetPref('dearrow', val ? 1 : 0); if (d.pref === 'defLen') gtSetPref('deflen', val); }   // Settings has these too
    save(); applyPrefs();
    if (d.bool !== undefined) t.setAttribute('aria-checked', val); else t.parentNode.querySelectorAll('[data-pref]').forEach(b => b.setAttribute('aria-pressed', b === t));
    if (d.pref === 'defLen') S.len = val;
    if (d.rr !== undefined || d.pref === 'thumbs' || d.pref === 'heroAuto' || d.pref === 'pickCount' || (d.pref === 'history' && location.hash === '#history')) rerender();
    if (d.pref === 'speed' && PS) { PS.rate = +val; const r = document.getElementById('rate'); if (r) r.textContent = val + '×'; }
    return;
  }
  if (d.sbtoggle !== undefined) { S.p.sb.sponsor = S.p.sb.sponsor === 'skip' ? 'show' : 'skip'; if (window.gtSetPref) gtSetPref('sb_sponsor', S.p.sb.sponsor === 'skip' ? 1 : 0); save(); t.setAttribute('aria-checked', S.p.sb.sponsor === 'skip'); return; }
  if (d.minlen !== undefined) { S.p.minLen = S.p.minLen >= 10 ? 0 : 10; if (window.gtSetPref) gtSetPref('minlen', String(S.p.minLen)); save(); t.setAttribute('aria-checked', S.p.minLen >= 10); return; }
  if (d.unmute) { e.preventDefault(); S.p[d.unmute] = S.p[d.unmute].filter(x => x !== d.val); save(); rerender(); return; }
  if (d.shelf) { const o = S.p.order.slice(), i = o.indexOf(d.shelf), j = i + +d.mv; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; S.p.order = o; save(); rerender(); const b = document.querySelector(`[data-shelf="${d.shelf}"][data-mv="${d.mv}"]`); if (b && !b.disabled) b.focus({ preventScroll: true }); return; }
  if (d.shelfoff) { const k = d.shelfoff; S.p.off = S.p.off.includes(k) ? S.p.off.filter(x => x !== k) : S.p.off.concat(k); save(); rerender(); return; }
  if (d.reset) { if (d.reset === 'home') Object.assign(S.p, { order: SHELF_ORDER.slice(), off: PREF_DEFAULTS.off.slice(), heroAuto: true, pickCount: 4 }); else { const keep = S.p.lists, notes = S.p.notes; S.p = JSON.parse(JSON.stringify(PREF_DEFAULTS)); S.p.lists = keep; S.p.notes = notes; } save(); applyPrefs(); rerender(); snack(d.reset === 'home' ? 'Home is back to the default order' : 'Settings reset'); return; }
  if (d.csort) { S.csort = d.csort; rerender(); return; }
  if (d.sq) { S.sq[d.sq] = d.val; rerender(); return; }
  if (d.ff) { S.ff = d.ff; rerender(); return; }
  if (d.sg) { S.sg = d.sg; rerender(); return; }
  if (d.ssub) { t.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === t)); return; }
  if (d.vote) { S.votes = S.votes || {}; S.votes[d.vote] = 1; rerender(); return; }
  // 1.17 is signed with a new key, so everyone reinstalls once: the export made in the old version comes back here
  if (d.wrestore !== undefined) { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
    i.onchange = () => { const f = i.files && i.files[0]; if (!f) return; const r = new FileReader();
      r.onload = () => { let x = null; try { x = JSON.parse(r.result); } catch (er) { x = null; }
        if (!x || x.v !== 2 || !Array.isArray(x.hist)) { snack('That file isn’t a genretube export'); return; }
        x.onb = 1; const ok = window.gtStore ? gtStore.set('gt.app.v1', JSON.stringify(x)) : (localStorage.setItem('gt.app.v1', JSON.stringify(x)), true);
        if (!ok) { snack('Couldn’t restore: storage is full'); return; }
        try { localStorage.removeItem('genretube.v1'); } catch (er) { /* rebuilt from the library on load */ }
        location.replace(location.pathname); };
      r.readAsText(f); };
    i.click(); return; }
  if (d.wlang) { if (d.wlang !== GTLang.cur) GTLang.set(d.wlang); return; }
  if (d.wpick) { S.follow.has(d.wpick) ? S.follow.delete(d.wpick) : S.follow.add(d.wpick); save(); rerender(); return; }
  if (d.wsignin !== undefined) { fetch('/api/signin').catch(() => {}); return; }
  if (d.wsubs !== undefined) { t.closest('[data-wsubs]').outerHTML = `<div class="srow"><span class="lt"><b>Reading your subscriptions…</b></span></div>`;
    fetch('/api/ytsubs/start').then(r => r.json()).then(r => { if (!r || r.state === 'error') snack((r && r.msg) || 'Couldn’t read them. Try again later in Settings.'); wytFill(); }).catch(() => { snack('Couldn’t read them. Try again later in Settings.'); wytFill(); }); return; }
  if (d.wdone !== undefined) { S.p.onboarded = true; window.__gtOnb = 1; save(); return; }
  if (d.newpl !== undefined) { const k = 'pl' + Date.now().toString(36); S.p.lists[k] = { name: 'New playlist', desc: '', ids: [] }; save(); location.hash = '#list/' + k; return; }
  if (d.copycoll) { const c = COLLECTIONS[d.copycoll]; S.p.lists[d.copycoll] = { name: c.name, desc: c.desc, ids: c.ids.slice() }; save(); snack(`Saved to your playlists`); return; }
  if (d.clearhist !== undefined) { const h = S.p.hist, pr = S.p.prog; S.p.hist = []; S.p.prog = {}; save(); rerender(); snack('History cleared', () => { S.p.hist = h; S.p.prog = pr; save(); rerender(); }); return; }
  if (d.fake) { e.preventDefault(); snack(d.fake); return; }
  if (d.install !== undefined) { snack('Open this page on your phone, then tap Install'); return; }
  if (d.server !== undefined) { S.p.server = t.value; save(); snack('Switched server'); return; }
  if (d.psheet !== undefined) { const p = document.getElementById('psheet'); if (!p.hidden) { p.hidden = true; return; } p.innerHTML = playerSheet(); p.hidden = false; return; }
  if (d.psclose !== undefined) { document.getElementById('psheet').hidden = true; return; }
  if (d.fsub && d.stay !== undefined) return;
}, true);
// app.js handles data-fsub and data-fcr by re-rendering; creator header buttons re-render too
document.addEventListener('click', e => { const t = e.target.closest('[data-fcr][data-rr]'); if (t) rerender(); });
document.addEventListener('submit', e => {
  const f = e.target; e.preventDefault();
  if (f.dataset.search !== undefined) { const q = f.querySelector('input').value.trim(); if (!q) return; S.p.recent = [q, ...S.p.recent.filter(x => x !== q)].slice(0, 6); save(); S.sq = null; location.hash = '#search/' + encodeURIComponent(q); return; }
  if (f.dataset.hsearch !== undefined) { S.hq = f.querySelector('input').value.trim(); rerender(); return; }
  if (f.dataset.kwform !== undefined) { const w = f.querySelector('input').value.trim().toLowerCase(); if (w && !S.p.mutedKw.includes(w)) { S.p.mutedKw.push(w); save(); rerender(); snack(`Titles with “${esc(w)}” are hidden`); } return; }
  if (f.dataset.suggest !== undefined) { snack('Sent. You can follow it under Your suggestions.'); f.reset(); return; }
  if (f.dataset.addsrv !== undefined) { snack('Checking that server…'); return; }
  if (f.dataset.crlink !== undefined) {
    const raw = f.querySelector('input').value.trim();
    const h = ((raw.match(/@([\w.-]+)/) || raw.match(/(?:channel|c|user)\/([\w.-]+)/) || [, raw.replace(/^https?:\/\/(www\.)?youtube\.com\/?/, '')])[1] || '').replace(/[^\w.-]/g, '');
    if (!h) return;
    const name = h.replace(/[._-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\b\w/g, c => c.toUpperCase()).trim();
    const at = S.dlg.at || (S.dlg.s ? S.dlg.g + '/' + S.dlg.s : S.dlg.g), snap = placeSnap();
    S.p.myCreators[name] = { handle: h, added: TODAY.toISOString().slice(0, 10) }; addPlace(name, at); save(); closeDlg(); rerender();
    snack(`${esc(name)} added to ${placeLabel(at)}. Their videos arrive with the next refresh.`, () => { delete S.p.myCreators[name]; placeUndo(snap)(); });
  }
});
document.addEventListener('input', e => {
  const q = e.target.closest && e.target.closest('[data-dlgq]'); if (!q || !S.dlg) return;
  S.dlg.q = q.value; document.getElementById('dlgl').innerHTML = S.dlg.kind === 'addcr' ? crCands(S.dlg) : vCands(S.dlg);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeMenu(); closeDlg(); const p = document.getElementById('psheet'); if (p) p.hidden = true; } });
addEventListener('resize', () => closeMenu());
addEventListener('scroll', () => { if (!matchMedia('(max-width: 720px)').matches) closeMenu(); }, { passive: true });
window.afterRoute = r => {
  if (r === 'settings' || r === 'taste') { const sec = location.hash.split('/')[1]; const el = sec && document.getElementById((r === 'settings' ? 'set-' : 'tst-') + sec); if (el) el.scrollIntoView({ block: 'start' }); }
  if (r === 'search' && !location.hash.split('/')[1]) { const i = document.querySelector('.psearch input'); if (i && matchMedia('(max-width: 720px)').matches) i.focus(); }
};

// boot is in boot.js, after discover.js
