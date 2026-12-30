'use strict';
/* genretube app mock: core (state, components, Home, Genre, Watch, shell, router). The other pages live in pages.js.
   Real build: videos, channels, counts and reasons come from the catalog (catalog-data.js, merged by real.js).
   Personal state (follows, history, progress, playlists) lives only in this browser. */

// ---------- data ----------
// Each genre owns a hue: identity, like a person's tint. Followed genres sit 60+ degrees apart.
const HUE = { history: '#d0673f', computing: '#4f86e8', engineering: '#8fa33a', essays: '#3fa7c9', science: '#2fae98', ideas: '#d1a23c', games: '#d35a9c', docs: '#a08a74' };
Object.assign(HUE, REAL.hue);
GENRES.forEach(g => { g.hue = HUE[g.id] || g.color; });
const ABOUT = {
  history: 'Narrative history, archive documentaries, and history told through food and machines. No ten-facts lists, no AI voiceovers.',
  computing: 'Conference talks, full university courses and from-scratch builds, explained by the people who wrote the code.',
  engineering: 'How infrastructure, energy and machines really work, plus workshops where things get made by hand.',
  essays: 'Long-form essays on the internet, film, music and design. Researched and edited, not reacted.',
  science: 'Physics, maths, biology and climate from people who show their working.',
  ideas: 'Philosophy, psychology, economics and the craft of writing and speaking. Lectures worth a second watch.',
  games: 'Speedrun histories, game design, and talks from the people who shipped the games.',
  docs: 'Feature-length documentaries about people, places and how they live.',
};
Object.assign(ABOUT, REAL.about);
const NEWMONTH = Object.fromEntries(GENRES.map(g => [g.id, g.newMonth || 0]));
// text-free frames for genre headers (a thumbnail's own lettering would fight the title)
const ART = { history: 'XXBxV6-zamM', computing: 'h7IeCPhTBxs', engineering: 'dX9CGRZwD-w', essays: 'JTfhYyTuT44', science: 'UKxQTvqcpSg', ideas: 'vtIzMaLkCaM', games: 'W3aieHjyNvw', docs: 'clFOwRu0vrs' };
GENRES.forEach(g => { if (!ART[g.id] || !V.some(v => v.id === ART[g.id])) ART[g.id] = g.realArt; });
// videos whose maxresdefault exists (checked earlier); others use hqdefault
const HD = new Set('N0BWllpOptc EezHXh-UG-c 7oHqZbOjl48 B1J2RMorJXM XXBxV6-zamM he8FGw9e-pc SxdOUGdseq4 VMj-3S1tku0 OyfBQmvr2Hc Hzb37RyagCQ h7IeCPhTBxs 7G4ipM2qjfw P1dDKvuFJ0c wxL4ElboiuA L0KuAx1COEk dX9CGRZwD-w JTfhYyTuT44 yY96hTb8WgI UKxQTvqcpSg Ol18JoeXlVI jvPPXbo87ds vtIzMaLkCaM Unzc731iCUY W3aieHjyNvw ZSRHeXYDLko clFOwRu0vrs'.split(' '));
// today's picks: [video, one sentence on what it is, label, why it was picked]
const PICKS = REAL.picks;
// your own watching, recomputed on every page: progress 0..1 per video, history newest first
let CONT = [], PROG = {}, HISTORY = [], FINISHED = [];
const NEWIN = ['N0BWllpOptc', 'mmJ_LT8bUj0', 'P1dDKvuFJ0c', 'EezHXh-UG-c', '7G4ipM2qjfw', 'Hzb37RyagCQ', 'W3aieHjyNvw'];
const OUTSIDE = REAL.outside;
const LENS = [['any', 'Any length', 0, Infinity], ['short', 'Under 20 min', 0, 1200], ['mid', '20–45 min', 1200, 2700], ['long', '45–90 min', 2700, 5400], ['xl', 'Over 90 min', 5400, Infinity]];

const S = {
  len: 'any', sub: 'all', ng: 'all', creators: new Set(),
  saved: new Set(),
  follow: new Set(), subs: new Set(), liked: new Set(),
};
// everything the owner can change. Kept in this browser, so it survives a reload.
const SHELF_ORDER = ['hero', 'cont', 'picks', 'new', 'genres', 'outside', 'lists'];
const PREF_DEFAULTS = {
  order: SHELF_ORDER, off: [], heroAuto: true, pickCount: 4,
  comments: 'hidden', counts: true, unDef: 'all', disliked: [], queue: [],
  place: {}, unplace: {}, myCreators: {}, mySubs: {},
  mix: {}, balance: 2, classics: 2, defLen: 'any',
  mutedCh: [], mutedSub: [], mutedKw: [], hidden: [], prog: {}, hist: [],
  minLen: 0, hideDone: false, dearrow: true, thumbs: 'orig', theme: 'black', motion: 'system',
  quality: 'auto', speed: '1', captions: 'off', resume: true, bgplay: true, history: true,
  sb: { sponsor: 'skip', selfpromo: 'skip', interaction: 'skip', intro: 'show', outro: 'ask', preview: 'show' },
  server: 'local', autoServer: true, dlQuality: '720p', onboarded: true, autoplay: true, recent: [],
  lists: {},
  ccSize: 1, ccBg: 'box', level: false, silence: false, voice: false, glow: true, audioOnly: false, autoPip: true, notes: {},
};
const STORE = 'genretube.v1';
S.p = JSON.parse(JSON.stringify(PREF_DEFAULTS));
try {
  const k = JSON.parse(localStorage.getItem(STORE) || 'null');
  if (k) {
    Object.assign(S.p, k.p || {}); S.p.sb = Object.assign({}, PREF_DEFAULTS.sb, (k.p || {}).sb);
    ['follow', 'subs', 'creators', 'saved', 'liked'].forEach(x => { if (Array.isArray(k[x])) S[x] = new Set(k[x]); });
  }
} catch (e) { /* storage blocked: keep defaults */ }
// 1.25: comedy left Video Essays and became its own genre (stand-up had no home and was filed under Philosophy)
if (S.subs.has('comedy')) { S.subs.delete('comedy'); S.subs.add('standup'); S.subs.add('sketches'); S.follow.add('comedy'); try { localStorage.setItem(STORE, JSON.stringify(Object.assign(JSON.parse(localStorage.getItem(STORE) || '{}'), { follow: [...S.follow], subs: [...S.subs] }))); } catch (e) { /* blocked */ } }
// muted words match whole words, plurals too: "tier list" no longer hides TierZoo videos
const KWRE = new Map();
function kwHit(t, w) { w = String(w || '').trim().toLowerCase(); if (!w) return false; let r = KWRE.get(w); if (!r) { r = new RegExp('(^|[^\\p{L}\\p{N}])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(s|es)?(?=$|[^\\p{L}\\p{N}])', 'iu'); KWRE.set(w, r); } return r.test(String(t || '')); }

function save() {
  try { (window.gtStore?gtStore.set:(k,v)=>localStorage.setItem(k,v))(STORE, JSON.stringify({ p: S.p, follow: [...S.follow], subs: [...S.subs], creators: [...S.creators], saved: [...S.saved], liked: [...S.liked] })); } catch (e) { /* blocked */ }
}
// shelves added after a visitor saved their order join at the end, switched off
SHELF_ORDER.forEach(k => { if (!S.p.order.includes(k)) { S.p.order = S.p.order.concat(k); if (PREF_DEFAULTS.off.includes(k)) S.p.off = S.p.off.concat(k); } });
// sub-genres the owner made: [id, name, 0, mine]
GENRES.forEach(g => (S.p.mySubs[g.id] || []).forEach(([sid, name]) => { if (!g.subs.some(x => x[0] === sid)) g.subs.push([sid, name, 0, 1]); }));
// the owner's filters: hidden videos, muted creators, sub-genres and words, minimum length
S.len = S.p.defLen;
// called over the whole catalog many times per page: the answer is kept until a filter changes
const OKC = new Map(); let OKK = '', OKF = false;
// the newer, more specialist genres stay off Home unless you're into them: you follow the genre or the creator,
// or you've watched at least two of its videos
const NICHE = new Set(['art', 'health', 'money', 'learn', 'home', 'cars', 'animals']);
let NICHE_IN = null;
function nicheOk(v) {
  if (!NICHE.has(v.g) || S.follow.has(v.g) || S.creators.has(v.ch)) return true;
  if (!NICHE_IN) {
    const n = {};
    for (const id in S.p.prog) { const w = (S.p.prog[id] || 0) > .3 && vid(id); if (w && NICHE.has(w.g)) n[w.g] = (n[w.g] || 0) + 1; }
    NICHE_IN = new Set(Object.keys(n).filter(g => n[g] >= 2));
  }
  return NICHE_IN.has(v.g);
}
const okNow = v => nicheOk(v) && !S.p.hidden.includes(v.id) && !S.p.mutedCh.includes(v.ch) && !S.p.mutedSub.includes(v.s)
  && !S.p.mutedKw.some(k => kwHit(v.t, k)) && secs(v.dur) >= S.p.minLen * 60
  && !(S.p.hideDone && FINISHED.includes(v.id));
const ok = v => {
  if (!v) return false;
  if (OKF) { let r = OKC.get(v); if (r === undefined) { r = okNow(v); OKC.set(v, r); } return r; }
  OKF = true; setTimeout(() => { OKF = false; });
  const k = S.p.hidden.length + '|' + S.p.mutedCh.join('~') + '|' + S.p.mutedSub.join(',') + '|' + S.p.mutedKw.join('~') + '|' + S.p.minLen + '|' + S.p.hideDone + '|' + FINISHED.length + '|' + (S.p.hidden[S.p.hidden.length - 1] || '');
  if (k !== OKK) { OKC.clear(); OKK = k; }
  let r = OKC.get(v); if (r === undefined) { r = okNow(v); OKC.set(v, r); }
  return r;
};
function syncMine() {
  PROG = S.p.prog;
  HISTORY = S.p.hist.map(h => h[0]).filter((id, i, a) => a.indexOf(id) === i && vid(id));
  FINISHED = Object.keys(PROG).filter(id => PROG[id] >= .95);
  // started: 2% in, or at least 15 seconds of it (2% of an hour-long video is 72 seconds, so a short look at one fell out)
  const begun = id => PROG[id] > .02 || (PROG[id] > 0 && PROG[id] * secs((vid(id) || {}).dur || '0') >= 15);
  CONT = HISTORY.filter(id => begun(id) && PROG[id] < .95).slice(0, 12).map(id => [id, PROG[id]]);
}
const mixW = gid => ({ '-1': .5, 0: 1, 1: 2 })[S.p.mix[gid] || 0];
// the owner can put a creator into more genres and sub-genres, or take them out; their videos follow them.
// place / unplace hold keys like 'history' or 'history/ancient'
const placed = (ch, k) => (S.p.place[ch] || []).includes(k);
const taken = (ch, k) => (S.p.unplace[ch] || []).includes(k);
const inG = (v, gid) => (v.g === gid && !taken(v.ch, gid)) || (S.p.place[v.ch] || []).some(k => k === gid || k.startsWith(gid + '/'));
const inS = (v, gid, sid) => (v.g === gid && v.s === sid && !taken(v.ch, gid) && !taken(v.ch, gid + '/' + sid)) || placed(v.ch, gid + '/' + sid);
const gV = gid => V.filter(v => inG(v, gid));
const subN = (g, x) => x[3] ? V.filter(v => inS(v, g.id, x[0])).length : x[2];
// real like counts from YouTube's feed where we have them
const likesOf = v => v.likes != null ? v.likes : Math.round((v.views || 0) * .03);
const fmtC = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'K' : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K' : String(n);

// ---------- helpers ----------
// id -> video, indexed once (a linear search per miss froze Home for 20+ s once 15k discovered videos arrived)
const VID = new Map(); let VIDN = 0; const vid = id => { let v = VID.get(id); if (!v && VIDN < V.length) { for (; VIDN < V.length; VIDN++) if (!VID.has(V[VIDN].id)) VID.set(V[VIDN].id, V[VIDN]); v = VID.get(id); } return v; };
const img = (id, hd) => S.p.thumbs === 'still' ? thumb(id, 'hq2') : thumb(id, hd && HD.has(id) ? 'maxresdefault' : 'hqdefault');
// a text-free frame from inside the video, for big crops where a thumbnail's own lettering would be cut
const FRAME = { 'EezHXh-UG-c': 'maxres1', 'jvPPXbo87ds': 'maxres1', 'aq4G-7v-_xI': 'maxres3', 'gdavaK3d4Pc': 'maxres1' };
const art = id => FRAME[id] && S.p.thumbs === 'orig' ? thumb(id, FRAME[id]) : img(id, true);
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const SECS = new Map();   // the same few thousand "12:34" strings are parsed on every shelf; parse each once
const secs = d => { let s = SECS.get(d); if (s === undefined) { s = d.split(':').reduce((a, x) => a * 60 + +x, 0); SECS.set(d, s); } return s; };
const clock = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
const words = s => { const t = Math.max(1, Math.round(s / 60)), h = Math.floor(t / 60), m = t % 60; return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`; };
const left = (v, p) => `${words(secs(v.dur) * (1 - p))} left`;
const gdot = gid => `<span class="gd" style="--g:${genre(gid).hue}"></span>`;
const P = {
  home: 'M3.5 10.5 12 3.5l8.5 7V20a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z',
  genres: 'M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z',
  saved: 'M6.5 3.5h11v17L12 16.5l-5.5 4z',
  you: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c1.1-3.6 4-5.5 7.5-5.5s6.4 1.9 7.5 5.5',
  search: 'M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM15.5 15.5l5 5',
  music: 'M9 18V6.2l10.5-2.4v11.7M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19.5 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  play: 'M7 4.6v14.8a.8.8 0 0 0 1.2.7l12-7.4a.8.8 0 0 0 0-1.4l-12-7.4A.8.8 0 0 0 7 4.6z',
  pause: 'M6 4h4.2v16H6zM13.8 4H18v16h-4.2z',
  plus: 'M12 5v14M5 12h14', check: 'M5 12.5l4.5 4.5L19 7.5',
  chevR: 'M9.5 5.5 16 12l-6.5 6.5', chevL: 'M14.5 5.5 8 12l6.5 6.5',
  share: 'M12 3.5v12M7.5 8 12 3.5 16.5 8M5 13.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-5.5',
  like: 'M7.5 10.5v10h-3v-10zM7.5 10.5 11.2 3.8c1.6 0 2.5 1 2.2 2.6l-.7 3.6h6a2 2 0 0 1 2 2.3l-1.2 6.8a2 2 0 0 1-2 1.7H7.5',
  more: 'M12 5.5v.01M12 12v.01M12 18.5v.01',
  next: 'M6 5.5 15 12l-9 6.5zM18 5.5v13',
  vol: 'M4 9.5h3.5L12 6v12l-4.5-3.5H4zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11',
  cc: 'M3.5 6h17v12h-17zM10.5 10.3a2.3 2.3 0 1 0 0 3.4M16.5 10.3a2.3 2.3 0 1 0 0 3.4',
  set: 'M4 7.5h9M17 7.5h3M4 16.5h3M11 16.5h9M15 5v5M9 14v5',
  theater: 'M3 7h18v10H3z', full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  hist: 'M4 12a8 8 0 1 0 2.4-5.7M4 4.5v3.5h3.5M12 8v4l2.8 1.8',
  feed: 'M6 3.5h12M4 7h16v13.5H4zM10.3 10.8v6l5-3z', stream: 'M5 3.5h14a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 12V5A1.5 1.5 0 0 1 5 3.5zM3.5 17h17M3.5 20.5h11', lib: 'M5 4v16.5M9.5 4v16.5M14 4.8l5.6 15.4',
  x: 'M6.5 6.5l11 11M17.5 6.5l-11 11', grip: 'M9 6v.01M15 6v.01M9 12v.01M15 12v.01M9 18v.01M15 18v.01',
  up: 'M12 19V5.5M6.5 11 12 5.5l5.5 5.5', down: 'M12 5v13.5M6.5 13l5.5 5.5 5.5-5.5',
  ban: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM5.7 5.7l12.6 12.6',
  eyeoff: 'M3.5 3.5l17 17M10.4 5.2c.5-.1 1.1-.2 1.6-.2 5 0 8.4 4.4 9.5 7-.5 1.1-1.3 2.4-2.5 3.5M6.6 6.7C4.6 8 3.2 10 2.5 12c1.1 2.6 4.5 7 9.5 7 1.9 0 3.6-.6 5-1.5M9.9 9.9a3 3 0 0 0 4.2 4.2',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.5M12 7.6v.01', flag: 'M5.5 21V4M5.5 4.5h12l-2.5 4 2.5 4h-12',
  listadd: 'M4 6.5h11M4 11.5h11M4 16.5h7M17.5 14v6.5M14.25 17.25h6.5', dl: 'M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14',
  shuffle: 'M4 7.5h3c4.5 0 5.5 9 10 9h3M4 16.5h3c1.5 0 2.5-1.2 3.4-2.8M13.6 10.3c.9-1.6 1.9-2.8 3.4-2.8h3M17.5 5 20 7.5 17.5 10M17.5 14l2.5 2.5-2.5 2.5',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4', trash: 'M4.5 6.5h15M9.5 6.5V4h5v2.5M6.5 6.5l1 14h9l1-14',
  ext: 'M14 4h6v6M20 4l-8.5 8.5M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  server: 'M4 4.5h16v6H4zM4 13.5h16v6H4zM7.5 7.5v.01M7.5 16.5v.01', skip: 'M4.5 5.5 12 12l-7.5 6.5zM12.5 5.5 20 12l-7.5 6.5z',
  users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.8-3.2 3.3-5 6.5-5s5.7 1.8 6.5 5M16 4.3a3.5 3.5 0 0 1 0 6.4M18 15.2c1.8.7 3 2.4 3.5 4.8',
  phone: 'M7 3h10v18H7zM11 18h2', taste: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4', mag: 'M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM15.5 15.5l5 5M8 10.5h5',
  coll: 'M4 8h16v12.5H4zM6.5 5h11M9 2.5h6', link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  queue: 'M4 6.5h16M4 11.5h16M4 16.5h8M15.5 14.5v6l5-3z', loop: 'M4 12.5a6 6 0 0 1 6-6h9.5M16.5 3.5l3 3-3 3M20 11.5a6 6 0 0 1-6 6H4.5M7.5 20.5l-3-3 3-3',
  chevD: 'M5.5 9.5 12 16l6.5-6.5', cmt: 'M4 5.5h16v11H9.5L5 20v-3.5H4z',
  bell: 'M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 1.5h-15zM10 20.5h4', homeEd: 'M3.5 10.5 12 3.5l8.5 7M5.5 9v11h5M14 20.5l1-3.5 4.5-4.5 2.5 2.5-4.5 4.5z',
};
const I = (n, f) => `<svg class="i${f ? ' f' : ''}" viewBox="0 0 24 24" aria-hidden="true"${n === 'more' || n === 'grip' ? ' style="stroke-width:3"' : ''}><path d="${P[n]}"/></svg>`;
const MARK = `<img src="icons/icon-192.png" alt="" aria-hidden="true" width="24" height="24" style="width:24px;height:24px;border-radius:7px;display:block">`;

// ---------- components ----------
// one card anatomy everywhere: picture, title, then grey lines
function card(v, o = {}) {
  const p = o.p !== undefined ? o.p : PROG[v.id];
  const g = genre(v.g);
  const lines = [];
  if (o.why) lines.push(`<p class="why">${v.why}</p>`);
  const pre = typeof o.pre === 'function' ? o.pre(v) : o.pre;
  lines.push(`<p>${pre ? `<span class="pre">${pre}</span> · ` : ''}${p >= 1 ? 'Watched · ' : p ? `${left(v, p)} · ` : ''}<a class="cn" href="#creator/${slug(v.ch)}">${v.ch}</a>${o.len ? ` · ${words(secs(v.dur))}` : ''}${typeof o.extra === 'function' ? o.extra(v) : o.extra || ''}</p>`);
  if (!o.noGenre) lines.push(`<p class="gl">${gdot(v.g)}<span>${o.full ? g.name + ' › ' : ''}${subName(v.g, v.s)}</span></p>`);
  // the title link stretches over the whole card; the ⋮ button sits above it
  return `<article class="vc" data-v="${v.id}" style="--g:${g.hue}"><div class="th"><img src="${img(v.id, o.hd)}" alt="" loading="lazy" onerror="this.parentNode.classList.add('err')">${p ? `<i class="pg"><b style="width:${Math.round(p * 100)}%"></b></i>` : ''}<span class="du">${v.dur}</span></div>`
    + `<div class="vm"><h3><a class="cv" href="#watch/${v.id}${o.list ? '/' + o.list : ''}">${o.rank ? `<span class="rk">${o.rank}</span>` : ''}${v.t}</a></h3>${lines.join('')}`
    + `<button class="km" data-menu="${v.id}" aria-haspopup="menu" aria-label="More for ${esc(v.t)}">${I('more')}</button></div></article>`;
}
function sh(title, o = {}) {
  const h = o.href ? `<a href="${o.href}">${o.dot ? gdot(o.dot) : ''}${title}${I('chevR')}</a>` : title;
  return `<div class="sh"><h2 id="${o.id || ''}">${h}</h2>${o.sub ? `<p>${o.sub}</p>` : ''}${o.end ? `<div class="end${o.wide ? ' wide' : ''}">${o.end}</div>` : ''}</div>`;
}
const arrows = `<button class="btn g icon" data-scroll="-1" aria-label="Scroll left">${I('chevL')}</button><button class="btn g icon" data-scroll="1" aria-label="Scroll right">${I('chevR')}</button>`;
function row(title, items, o = {}) {
  return `<section class="sec col">${sh(title, Object.assign({ end: arrows }, o))}<div class="row">${items}</div></section>`;
}
const foot = () => `<footer class="foot col">${fmtN(REAL.counts.videos)} videos from ${fmtN(REAL.counts.channels)} creators; ${fmtN(REAL.counts.rejected)} channel${REAL.counts.rejected === 1 ? "" : "s"} left out as slop or short-form. Catalog built ${REAL.built.slice(0, 10)}. Your history and lists stay on this device.</footer>`;
function saveBtn(id, lg) {
  const on = S.saved.has(id);
  return `<button class="btn g${lg ? ' lg' : ''}" data-save="${id}" aria-pressed="${on}">${I(on ? 'check' : 'plus')}${on ? 'Saved' : 'Save'}</button>`;
}

// ---------- home: what do I watch now? ----------
function hero() {
  const slides = PICKS.map(([id, blurb, label, why], i) => {
    const v = vid(id), g = genre(v.g), p = PROG[id];
    return `<article class="hs" aria-roledescription="slide" aria-label="${i + 1} of ${PICKS.length}"><img class="art" src="${art(id)}" alt="">
      <div class="cap col"><div><h2${v.t.length > 72 ? ' class="t3"' : v.t.length > 44 ? ' class="t2"' : ''}>${v.t}</h2>
        <p class="ml"><span>${v.ch}</span><span class="num">${p ? left(v, p) : words(secs(v.dur))}</span><span class="gk">${gdot(v.g)}${g.name} › ${subName(v.g, v.s)}</span></p>
        <p class="blurb">${blurb}</p><p class="pwhy"><b>${label}</b>${why ? ' · ' + why[0].toUpperCase() + why.slice(1) : ''}</p>
        <div class="bt"><a class="btn w lg" href="#watch/${id}">${I('play', 1)}${p ? 'Resume' : 'Play'}</a>${saveBtn(id, 1)}<div class="dots sdots">${PICKS.map((_, j) => `<button data-h="${j}" aria-label="Show pick ${j + 1} of ${PICKS.length}"${j === i ? ' aria-current="true"' : ''}></button>`).join('')}</div></div></div></div></article>`;
  }).join('');
  return `<section class="hero" aria-label="Today's picks"><div class="htrack" id="ht">${slides}</div>
    <div class="hpager col"><div class="dots">${PICKS.map((_, i) => `<button data-h="${i}" aria-label="Show pick ${i + 1} of ${PICKS.length}"${i === 0 ? ' aria-current="true"' : ''}></button>`).join('')}</div>
      <div class="arr"><button class="btn g icon" data-hstep="-1" aria-label="Previous pick">${I('chevL')}</button><button class="btn g icon" data-hstep="1" aria-label="Next pick">${I('chevR')}</button></div></div></section>`;
}
// a pick is bigger than a browse card and leads with why it is here
function pickCard(v) {
  const g = genre(v.g);
  return `<a class="pk" href="#watch/${v.id}"><div class="th"><img src="${img(v.id, true)}" alt="" loading="lazy" onerror="this.parentNode.classList.add('err')"><span class="du">${v.dur}</span></div>
    <div class="vm"><h3>${v.t}</h3><p class="why">${v.why}</p><p>${v.ch}<span class="ln"> · ${words(secs(v.dur))}</span></p><p class="gl">${gdot(v.g)}<span>${g.name} › ${subName(v.g, v.s)}</span></p></div></a>`;
}
function pickPool() {
  const L = LENS.find(l => l[0] === S.len);
  const skip = new Set([...PICKS.map(p => p[0]), ...CONT.map(c => c[0])]);
  // a dislike means "less like this": its sub-genre drops down the list
  const down = new Set(S.p.disliked.map(id => (vid(id) || {}).s));
  const score = v => (S.follow.has(v.g) ? 1 : 0) * 100 + v.sig * mixW(v.g) - (down.has(v.s) ? 30 : 0);
  return V.filter(v => ok(v) && !skip.has(v.id) && !S.p.disliked.includes(v.id) && secs(v.dur) >= L[2] && secs(v.dur) < L[3]).sort((a, b) => score(b) - score(a));
}
function picks() {
  const L = LENS.find(l => l[0] === S.len), pool = pickPool();
  if (!pool.length) return `<div class="empty">Nothing ${L[1].toLowerCase()} in your genres yet.<button class="btn g" data-len="mid">Try 20–45 min</button></div>`;
  const shown = pool.slice(0, S.p.pickCount);
  return `<div class="picks">${shown.map(pickCard).join('')}</div>
    <p class="cnt">${shown.length} of ${pool.length}${S.len === 'any' ? '' : ' that fit'}, your genres first · <a href="#genres">Browse by genre</a></p>`;
}
// nothing appears twice on home: hero, continue and picks are excluded from the rows below
let SEEN = new Set();
function newItems() {
  const gs = S.ng === 'all' ? GENRES.filter(g => S.follow.has(g.id)).map(g => g.id) : [S.ng];
  // round-robin across genres; "more" genres take two turns, "less" every other turn
  const lists = gs.map(gid => ({ w: mixW(gid), l: gV(gid).filter(v => ok(v) && !SEEN.has(v.id)).sort((a, b) => (b.pub || '').localeCompare(a.pub || '')) }));
  const out = [];
  for (let r = 0; lists.some(x => x.l.length) && out.length < 16; r++) lists.forEach(x => { const n = x.w >= 2 ? 2 : x.w < 1 ? r % 2 : 1; for (let k = 0; k < n && x.l.length; k++) { const v = x.l.shift(); if (!out.includes(v)) out.push(v); } });
  return out;
}
function newRowHTML() {
  const vs = newItems();
  return vs.length ? `<div class="row">${vs.map(v => card(v, { full: S.ng === 'all' })).join('')}</div>`
    : `<div class="empty">Nothing new in ${(genre(S.ng) || { name: 'your genres' }).name} this week.<button class="btn g" data-ng="all">Show all genres</button></div>`;
}
// Home is a list of shelves the owner can reorder or hide (Edit home)
const SHELVES = {
  hero: ['Pick of the day', 'Four picks a day, each with the reason it was picked'],
  cont: ['Continue watching', 'Videos you started, newest first'],
  picks: ['How long have you got?', 'Picks that fit the time you have'],
  new: ['New in your genres', 'Fresh uploads from the genres you follow'],
  genres: ['Your genres', 'A tile for each genre you follow'],
  outside: ['Outside your genres', 'Strong videos from genres you do not follow'],
  lists: ['Your playlists', 'Watch later and the playlists you made'],
};
function home() {
  const on = S.p.order.filter(k => !S.p.off.includes(k));
  SEEN = new Set(on.includes('hero') ? PICKS.map(p => p[0]) : []);
  const cont = CONT.filter(([id]) => ok(vid(id)) && !SEEN.has(id));
  if (on.includes('cont')) cont.forEach(([id]) => SEEN.add(id));
  pickPool().slice(0, S.p.pickCount).forEach(v => SEEN.add(v.id));
  const followed = GENRES.filter(g => S.follow.has(g.id));
  const B = {
    hero: () => hero(),
    cont: () => cont.length ? `<section class="sec col">${sh('Continue watching', { href: '#history', sub: `${cont.length} in progress`, end: arrows })}<div class="row five">${cont.map(([id, p]) => card(vid(id), { p, noGenre: true })).join('')}</div></section>` : '',
    picks: () => { const chips = LENS.map(([k, label]) => `<button class="chip" data-len="${k}" aria-pressed="${S.len === k}">${label}</button>`).join('');
      return `<section class="sec col" aria-labelledby="len-h">${sh('How long have you got?', { id: 'len-h', wide: true, end: `<div class="chips scroll" role="group" aria-labelledby="len-h">${chips}</div>` })}<div id="picks">${picks()}</div></section>`; },
    new: () => { const nchips = `<button class="chip" data-ng="all" aria-pressed="${S.ng === 'all'}">All</button>` + followed.map(g => `<button class="chip" data-ng="${g.id}" aria-pressed="${S.ng === g.id}">${gdot(g.id)}${g.name}</button>`).join('');
      return `<section class="sec col">${sh('New in your genres', { href: '#following', sub: 'Newest first', end: arrows })}<div class="chips scroll nchips" role="group" aria-label="Show new videos from">${nchips}</div><div id="nwrap">${newRowHTML()}</div></section>`; },
    genres: () => followed.length ? `<section class="sec col">${sh('Your genres', { href: '#genres', sub: `${followed.length} followed · open one to see everything in it` })}<div class="gts">${followed.map(g => tile(g, { home: true })).join('')}</div></section>` : '',
    outside: () => { const out = [...new Set([...OUTSIDE.map(vid), ...V.slice().sort((a, b) => b.sig - a.sig)])].filter(v => ok(v) && !SEEN.has(v.id) && !S.follow.has(v.g)).slice(0, S.p.balance >= 3 ? 8 : S.p.balance <= 1 ? 3 : 6);
      return out.length ? row('Outside your genres', out.map(v => card(v, { full: true })).join(''), { sub: 'Same bar, different subjects' }) : ''; },
    lists: () => { const ks = Object.keys(PLAYLISTS).filter(k => PLAYLISTS[k].ids().length);
      return ks.length ? `<section class="sec col">${sh('Your playlists', { href: '#library', sub: `${ks.length} with videos in them` })}<div class="plg">${ks.slice(0, 4).map(k => plTile(k)).join('')}</div></section>` : ''; },
  };
  const body = on.map(k => B[k]()).join('');
  return `<h1 class="sr">Home</h1>` + (on.includes('hero') ? '' : '<div class="hgap"></div>') + body
    + `<p class="col cnt endl">That's everything new today. Come back tomorrow, <a href="#genres">follow another genre</a>, or <a href="#edit-home">edit this page</a>.</p>` + foot();
}

// ---------- genre ----------
// creators in a genre: the ones you added first, then the genre's own. [name, note, mine]
function creatorsOf(gid, sid) {
  const m = new Map(), add = (n, note, mine) => { if (!m.has(n)) m.set(n, [n, note, mine]); };
  Object.entries(S.p.place).forEach(([n, ks]) => ks.forEach(k => { const [g, s] = k.split('/'); if (g === gid && (!sid || s === sid)) add(n, `Added by you${s && !sid ? ' to ' + subName(g, s) : ''}`, 1); }));
  if (!sid) CREATORS.filter(c => c.g === gid && !taken(c.name, gid)).forEach(c => add(c.name, c.note));
  V.filter(v => sid ? inS(v, gid, sid) : (v.g === gid && !taken(v.ch, gid))).forEach(v => add(v.ch, (CREATOR_INFO[v.ch] || {}).note || subName(v.g, v.s)));
  return [...m.values()];
}
function creatorsSec(gid, sid) {
  const cs = creatorsOf(gid, sid), g = genre(gid), name = sid ? subName(gid, sid) : g.name;
  return `<section class="sec">${sh('Creators', { sub: sid ? `In ${name}` : `${Math.max(g.creators, cs.length)} in ${name} · add anyone you think belongs`, end: `<button class="btn g" data-dlg="addcr" data-g="${gid}"${sid ? ` data-s="${sid}"` : ''}>${I('plus')}Add creator</button>` })}`
    + (cs.length ? `<ul class="crl">${cs.slice(0, 9).map(([n, note, mine]) => crItem(n, { note, g: gid, s: sid, mine, menu: 1 })).join('')}</ul>` : `<div class="empty">No creators in ${name} yet.<button class="btn g" data-dlg="addcr" data-g="${gid}"${sid ? ` data-s="${sid}"` : ''}>Add one</button></div>`) + `</section>`;
}
function genreBody(g) {
  const sub = S.sub !== 'all' ? g.subs.find(s => s[0] === S.sub) : null;
  const vs = (sub ? V.filter(v => inS(v, g.id, sub[0])) : gV(g.id)).filter(ok).sort((a, b) => b.sig - a.sig);
  const line = sub
    ? `<div class="subline"><span><b>${sub[1]}</b> · ${fmtN(subN(g, sub))} videos · <a href="#sub/${g.id}/${sub[0]}">Open ${sub[1]}${I('chevR')}</a></span><span class="bt">${sub[3] ? `<button class="btn g" data-dlg="editsub" data-g="${g.id}" data-s="${sub[0]}">${I('edit')}Edit</button>` : ''}<button class="btn g" data-fsub="${sub[0]}" aria-pressed="${S.subs.has(sub[0])}">${I(S.subs.has(sub[0]) ? 'check' : 'plus')}${S.subs.has(sub[0]) ? 'Following' : 'Follow'} ${sub[1]}</button></span></div>` : '';
  if (!vs.length) return line + `<div class="sec"><div class="empty">${sub[3] ? `${sub[1]} has no videos yet. Add a creator to it.<button class="btn g" data-dlg="addcr" data-g="${g.id}" data-s="${sub[0]}">${I('plus')}Add creator</button>` : `No sample videos in ${sub[1]} yet. The real app would list all ${fmtN(sub[2])}.<button class="btn g" data-sub="all">Show all of ${g.name}</button>`}</div></div>`;
  const start = vs.slice(0, 3), rest = vs.slice(3);
  return line
    + `<section class="sec">${sh('Start here', { sub: 'Three to watch first, in this order' })}<div class="grid three ingenre">${start.map((v, i) => card(v, { rank: i + 1, why: true })).join('')}</div></section>`
    + (rest.length ? `<section class="sec">${sh('Essentials', { sub: 'Recommended again and again, over years' })}<div class="grid ingenre">${rest.slice(0, rest.length >= 4 ? Math.min(8, rest.length - rest.length % 4) : rest.length).map(v => card(v)).join('')}</div></section>` : '')
    + collRow(g.id, sub ? sub[0] : '')
    + creatorsSec(g.id, sub ? sub[0] : '');
}
function genrePage(gid) {
  const g = genre(gid); if (!g) return home();
  const on = S.follow.has(gid);
  const chips = `<button class="chip" data-sub="all" aria-pressed="${S.sub === 'all'}">All <span class="n">${fmtN(g.count)}</span></button>`
    + g.subs.map(x => `<button class="chip${x[3] ? ' mine' : ''}" data-sub="${x[0]}" aria-pressed="${S.sub === x[0]}">${S.subs.has(x[0]) ? I('check') : ''}${x[1]} <span class="n">${subN(g, x)}</span></button>`).join('')
    + `<button class="chip add" data-dlg="newsub" data-g="${gid}">${I('plus')}New sub-genre</button>`;
  return `<section class="ghead" style="--g:${g.hue}"><img class="art" src="${img(ART[gid], true)}" alt=""><div class="in col">
      <a class="back" href="#genres">${I('chevL')}All genres</a>
      <div class="txt"><h1>${g.name}</h1><p class="d">${ABOUT[gid]}</p>
        <p class="st num"><b>${fmtN(g.count)}</b> videos · <b>${g.creators}</b> creators · <b>${NEWMONTH[gid]}</b> new this month</p>
        <div class="bt"><button class="btn ${on ? 'g' : 'w'}" data-follow="${gid}" aria-pressed="${on}">${I(on ? 'check' : 'plus')}${on ? 'Following' : 'Follow'}</button><button class="btn g" data-fake="Link copied">${I('share')}Share</button></div></div></div></section>
    <div class="col"><div class="sec" style="margin-top:24px"><div class="chips scroll" role="group" aria-label="Sub-genres">${chips}</div><div id="gbody">${genreBody(g)}</div></div></div>` + foot();
}

// ---------- all genres ----------
function tile(g, o = {}) {
  const on = S.follow.has(g.id);
  const mine = g.subs.filter(x => S.subs.has(x[0])).map(x => x[1]);
  return `<article class="gt" style="--g:${g.hue}"><a class="gimg" href="#genre/${g.id}" tabindex="-1" aria-hidden="true"><img src="${img(ART[g.id], true)}" alt="" loading="lazy"></a>
    <div class="b"><h3><a href="#genre/${g.id}">${g.name}</a></h3>
    <p class="c num">${o.home ? `${NEWMONTH[g.id]} new this month · ${fmtN(g.count)} videos` : `${fmtN(g.count)} videos · ${g.subs.length} sub-genres`}</p>
    <p class="subs">${o.home ? (mine.length ? 'You follow ' + mine.join(' and ') : 'All sub-genres') : g.subs.map(x => x[1]).join(', ')}</p>
    <div class="ft">${o.home ? '' : `<button class="btn ${on ? 'g' : 'w'}" data-follow="${g.id}" aria-pressed="${on}">${I(on ? 'check' : 'plus')}${on ? 'Following' : 'Follow'}</button>`}<a href="#genre/${g.id}" aria-label="Open ${g.name}">Open${I('chevR')}</a></div></div></article>`;
}
function genresPage() {
  const mine = GENRES.filter(g => S.follow.has(g.id)), rest = GENRES.filter(g => !S.follow.has(g.id));
  return `<div class="col ptitle"><h1>Genres</h1><p>Follow a genre to put it on your home. You follow ${mine.length}&nbsp;of&nbsp;${GENRES.length}.</p></div>`
    + (mine.length ? `<section class="sec col">${sh('Following')}<div class="gts">${mine.map(tile).join('')}</div></section>` : '')
    + (rest.length ? `<section class="sec col">${sh('More genres')}<div class="gts">${rest.map(tile).join('')}</div></section>` : '') + foot();
}
function listPage(title, sub, ids, o = {}) {
  const vs = ids.map(vid).filter(Boolean);
  return `<div class="col ptitle"><h1>${title}</h1><p>${sub}</p></div><section class="sec col">`
    + (vs.length ? `<div class="grid">${vs.map(v => card(v, { full: true, ...o })).join('')}</div>` : `<div class="empty">Nothing saved yet. Tap Save on any video to keep it here.</div>`) + `</section>` + foot();
}

// ---------- watch ----------
let PS = null, tick = null, idleT = null;
function watchData(id) {
  const v = vid(id) || V[0];
  return Object.assign({}, v, { year: v.year || '', summary: '', why: v.why || '', chapters: [[0, v.t]], sponsor: [], p: PROG[v.id] || 0 });
}
// ---- Up next: the queue first, then the playlist you're in, then a list you can switch ----
const UNF = w => [['all', 'For you'], ['creator', `More from ${w.ch}`], ['deep', 'Deep cuts'], ['sub', subName(w.g, w.s)], ['follow', 'Creators you follow'], ['new', 'New'], ['classic', 'Classics'], ['long', 'Long watches'], ['short', 'Under 30 min'], ['genre', genre(w.g).name], ['later', 'From Watch later'], ['diff', 'Something different']];
function upPool(w, f) {
  const base = V.filter(v => v.id !== w.id && ok(v) && !S.p.disliked.includes(v.id) && !S.p.queue.includes(v.id));
  const near = (a, b) => ((b.s === w.s) - (a.s === w.s)) || ((b.g === w.g) - (a.g === w.g)) || b.sig - a.sig;
  const by = { all: () => base.sort(near), creator: () => base.filter(v => v.ch === w.ch).sort((a, b) => b.sig - a.sig), sub: () => base.filter(v => v.g === w.g && v.s === w.s).sort((a, b) => b.sig - a.sig),
    genre: () => base.filter(v => v.g === w.g && v.s !== w.s).sort((a, b) => b.sig - a.sig), later: () => [...S.saved].reverse().map(vid).filter(v => v && base.includes(v)),
    short: () => base.filter(v => secs(v.dur) < 1800).sort(near), diff: () => base.filter(v => !S.follow.has(v.g)).sort((a, b) => b.sig - a.sig) };
  return (by[f] || by.all)().slice(0, 12);
}
const unCur = () => S.un || S.p.unDef || 'all';
function upList(w) {
  const f = unCur(), vs = upPool(w, f);
  return vs.length ? vs.map(v => card(v)).join('') : `<div class="empty">Nothing else here yet.<button class="btn g" data-unf="all">Back to For you</button></div>`;
}
function unChips(w) { return UNF(w).filter(([k]) => k === 'all' || upPool(w, k).length).map(([k, l]) => `<button class="chip" data-unf="${k}" aria-pressed="${unCur() === k}">${esc(l)}</button>`).join(''); }
function queueBlock() {
  const q = S.p.queue.map(vid).filter(Boolean); if (!q.length) return '';
  return `<section class="qblk" aria-label="Queue">${sh('Queue', { sub: `${q.length} video${q.length === 1 ? '' : 's'} · plays before Up next`, end: `<button class="btn g sm" data-qclear>Clear</button>` })}<div class="un">${q.map(v => card(v, { noGenre: true })).join('')}</div></section>`;
}
function listCtx(key) {
  if (!key) return null;
  const c = COLLECTIONS[key], L = c || PLAYLISTS[key]; if (!L) return null;
  return { key, name: L.name, coll: !!c, ids: (c ? c.ids : L.ids()).filter(x => ok(vid(x))) };
}
function plBlock(L, cur) {
  const i = L.ids.indexOf(cur);
  return `<section class="plb" aria-label="Playlist"><div class="plbh"><div class="plbt"><h2><a href="#list/${L.key}">${esc(L.name)}</a></h2><p class="num">${i + 1} of ${L.ids.length}${L.coll ? ' · collection' : ''}${S.shuf ? ' · shuffled' : ''}</p></div>
      <span class="plbb"><button class="btn g icon sm" data-shuf aria-pressed="${!!S.shuf}" aria-label="Shuffle">${I('shuffle')}</button><button class="btn g icon sm" data-loop aria-pressed="${!!S.loop}" aria-label="Loop the playlist">${I('loop')}</button></span></div>
    <ol class="plbl">${L.ids.map((id, j) => { const v = vid(id); return `<li${id === cur ? ' aria-current="true"' : ''}><a href="#watch/${id}/${L.key}"><span class="ix num">${id === cur ? I('play', 1) : j + 1}</span><span class="pth"><img src="${img(id)}" alt="" loading="lazy"><span class="du">${v.dur}</span></span><span class="pmt"><b>${v.t}</b><span>${v.ch}</span></span></a></li>`; }).join('')}</ol></section>`;
}
function nextUp() {
  if (!PS) return null;
  const q = S.p.queue.filter(id => ok(vid(id)));
  if (q.length) return { id: q[0], q: 1 };
  const L = PS.list;
  if (L && L.ids.length > 1) {
    const i = L.ids.indexOf(PS.w.id);
    let j = S.shuf ? (i + 1 + Math.floor(Math.random() * (L.ids.length - 1))) % L.ids.length : i + 1;
    if (j >= L.ids.length) j = S.loop ? 0 : -1;
    if (j >= 0) return { id: L.ids[j], list: L.key };
  }
  const u = upPool(PS.w, unCur())[0]; return u ? { id: u.id } : null;
}
function refreshSide() {
  if (!PS) return; const q = document.getElementById('qwrap'), l = document.getElementById('unl');
  if (q) q.innerHTML = queueBlock(); if (l) l.innerHTML = upList(PS.w);
}
function goNext() {
  const n = nextUp(); if (!n) return;
  if (n.q) { S.p.queue = S.p.queue.filter(x => x !== n.id); save(); }
  location.hash = '#watch/' + n.id + (n.list ? '/' + n.list : '');
}
// ---- like / dislike: likes come from YouTube, dislikes are Return YouTube Dislike's estimate ----
function rateBtns(id) {
  const v = vid(id), on = S.liked.has(id), off = S.p.disliked.includes(id), base = likesOf(v);
  const n = base + (on ? 1 : 0), dn = v.dislikes != null ? v.dislikes + (off ? 1 : 0) : null, c = S.p.counts && v.dislikes != null;
  return `<div class="ld" id="ld" role="group" aria-label="Rate this video"><button data-like="${id}" aria-pressed="${on}" aria-label="Like${S.p.counts ? ', ' + fmtC(n) : ''}">${I('like')}<span class="num">${S.p.counts ? fmtC(n) : 'Like'}</span></button><button data-dislike="${id}" aria-pressed="${off}" aria-label="Dislike${c ? ', about ' + fmtC(dn) : ''}" title="Dislike count is an estimate from Return YouTube Dislike">${I('like').replace('class="i', 'class="i dn')}${c ? `<span class="num">${fmtC(dn)}</span>` : ''}</button></div>`;
}
// ---- comments: read from YouTube through Piped. Posting needs a YouTube account, so replies open YouTube ----
const COMS = {};   // id -> { count, list: [{ u, d (days ago), likes, x }] } from YouTube, via the local server
function commentsFor(w) { return (COMS[w.id] && COMS[w.id].list) || []; }
const withTimes = s => esc(s).replace(/\b(\d{1,2}:\d{2}(?::\d{2})?)\b/g, (m) => `<button class="ts" data-seek="${secs(m)}">${m}</button>`);
function commentList(w) {
  if (!COMS[w.id]) return `<li class="cmload">Loading comments from YouTube…</li>`;
  if (COMS[w.id].error) return `<li class="cmload">Couldn't load comments: ${esc(COMS[w.id].error)}</li>`;
  const C = commentsFor(w).slice().sort((a, b) => (S.csrt === 'new' ? a.d - b.d : b.likes - a.likes));
  if (!C.length) return `<li class="cmload">No comments on this video.</li>`;
  return C.map((c, i) => `<li class="cm"><span class="av sm" style="--g:#6b6b6b" aria-hidden="true">${c.u[0].toUpperCase()}</span><div class="cmb"><p class="cmh"><b>@${c.u}</b><span>${agoN(c.d)}</span></p><p class="cmt">${withTimes(c.x)}</p>
      <p class="cmf"><span class="cl">${I('like')}<span class="num">${fmtC(c.likes || 0)}</span></span>${c.r ? `<button data-rep="${i}" aria-expanded="false">${I('chevD')}${c.r} repl${c.r === 1 ? 'y' : 'ies'}</button>` : ''}</p>
      ${c.r ? `<ul class="rep" hidden>${REPLIES.slice(0, Math.min(2, c.r)).map(([u, x]) => `<li class="cm"><span class="av xs" style="--g:#5a5a5a" aria-hidden="true">${u[0].toUpperCase()}</span><div class="cmb"><p class="cmh"><b>@${u}</b><span>${agoN(Math.max(1, c.d - 3))}</span></p><p class="cmt">${x}</p></div></li>`).join('')}${c.r > 2 ? `<li><a class="more" href="https://www.youtube.com/watch?v=${w.id}" target="_blank" rel="noopener">${c.r - 2} more on YouTube</a></li>` : ''}</ul>` : ''}</div></li>`).join('');
}
function commentsBlock(w) {
  if (S.p.comments === 'off') return `<p class="coff">${I('cmt')}Comments are off. <a href="#settings/appearance">Turn them on</a></p>`;
  const n = COMS[w.id] ? COMS[w.id].count || commentsFor(w).length : 0, top = commentsFor(w)[0] || { u: '…', x: COMS[w.id] ? 'No comments yet' : 'Loading comments…' };
  return `<section class="cmts${S.p.comments === 'collapsed' ? ' fold' : ''}" id="cmts" aria-label="Comments">
    <button class="ctz" data-ctz aria-expanded="false"><span class="ctzh"><b>Comments</b><span class="num">${n ? fmtC(n) : ''}</span>${I('chevD')}</span><span class="ctzc"><span class="av xs" style="--g:#6b6b6b" aria-hidden="true">${top.u[0].toUpperCase()}</span><span>${esc(top.x)}</span></span></button>
    <div class="cbody"><div class="chd"><h2>Comments <span class="num">${n ? fmtN(n) : ''}</span></h2><div class="seg" role="group" aria-label="Sort comments"><button data-csrt="top" aria-pressed="${S.csrt !== 'new'}">Top</button><button data-csrt="new" aria-pressed="${S.csrt === 'new'}">Newest</button></div></div>
      <p class="cro">Comments come from YouTube and are read-only here. <a href="https://www.youtube.com/watch?v=${w.id}" target="_blank" rel="noopener">Reply on YouTube${I('ext')}</a></p>
      <ul class="cmlist" id="cml">${commentList(w)}</ul>
      <a class="btn g" href="https://www.youtube.com/watch?v=${w.id}" target="_blank" rel="noopener">More on YouTube${I('ext')}</a></div></section>`;
}
function watchPage(id, listKey, mode) {
  const w = watchData(id), g = genre(w.g), D = secs(w.dur);
  if (mode === 'shuffle') S.shuf = true;
  PS = { w, D, t: w.p * D, playing: false, rate: 1, skipped: false, list: listCtx(listKey) };
  const chs = w.chapters.length > 1 ? `<div class="chwrap"><h2>Chapters</h2><ol class="chl">${w.chapters.map(([s, n]) => `<li><button data-seek="${s}"><span class="t">${clock(s)}</span>${n}</button></li>`).join('')}</ol></div>` : '';
  const inList = Object.values(S.p.lists).some(l => l.ids.includes(w.id)) || S.saved.has(w.id);
  return `<div class="wwrap" style="--g:${g.hue}">
    <div class="pw">${player.shell(w)}</div>
    <div class="wmain"><h1>${w.t}</h1>
      <div class="chrow">${avatar(w.ch || '?', w.g, 'cav')}<div class="nm"><b><a href="#creator/${slug(w.ch)}">${w.ch}</a></b><span>${(CREATOR_INFO[w.ch] || {}).n || byGenre(w.g).filter(v => v.ch === w.ch).length + 11} videos in ${g.name}</span></div>
        <button class="btn ${S.creators.has(w.ch) ? 'g' : 'w'} fol" data-fcr="${esc(w.ch)}" data-rr aria-pressed="${S.creators.has(w.ch)}">${S.creators.has(w.ch) ? I('check') + 'Following' : I('plus') + 'Follow'}</button>
        <div class="acts">${rateBtns(w.id)}<button class="btn g" data-savepl="${w.id}" aria-haspopup="menu" aria-pressed="${inList}">${I(inList ? 'check' : 'listadd')}${inList ? 'Saved' : 'Save'}</button><button class="btn g" data-share="${w.id}">${I('share')}Share</button><button class="btn g" data-dl="${w.id}">${I('dl')}<span>Download</span></button><button class="btn g icon" data-menu="${w.id}" aria-haspopup="menu" aria-label="More actions">${I('more')}</button></div></div>
      <div class="desc" id="desc"><p class="ml"><a href="#genre/${w.g}">${gdot(w.g)}${g.name} › ${subName(w.g, w.s)}</a>${w.views ? `<span class="num">${fmtC(w.views)} views</span>` : ''}<span class="num">${w.pub ? agoN(daysAgo(w.pub)) : w.year}</span><span>${w.kind}</span></p>
        <div class="dbody"><p class="sum" id="wsum">${esc(w.summary)}</p>${w.why ? `<p class="why">Why it's here: ${esc(w.why.charAt(0).toLowerCase() + w.why.slice(1))}.</p>` : ''}<div id="wch">${chs}</div>
        <div class="dtools"><button class="btn g sm" data-panel="transcript">Show transcript</button><button class="btn g sm" data-panel="notes">Notes${(S.p.notes[w.id] || []).length ? ` · ${S.p.notes[w.id].length}` : ''}</button><button class="btn g sm" data-panel="together">Watch together</button></div></div>
        <button class="more" data-more aria-expanded="false" aria-controls="desc">…more</button></div>
      ${commentsBlock(w)}</div>
    <aside class="wside" aria-label="Up next"><div class="wpanel" id="wpanel" hidden></div>${PS.list ? plBlock(PS.list, w.id) : ''}<div id="qwrap">${queueBlock()}</div>
      ${sh('Up next', { end: `<span class="swl">Autoplay<button class="sw" role="switch" aria-checked="${S.p.autoplay}" aria-label="Autoplay" data-auto></button></span>` })}
      <div class="chips scroll unf" role="group" aria-label="Up next from">${unChips(w)}</div>
      <div class="un" id="unl">${upList(w)}</div></aside></div>` + foot();
}
function segHTML(w, D) {
  return w.chapters.map(([s], i) => { const e = (w.chapters[i + 1] || [D])[0]; return `<span class="sg" style="--w:${Math.max(1, e - s)}" data-s="${s}" data-e="${e}"><b></b>${w.sponsor.map(([a, b]) => { const sa = a * D, sb = b * D; if (sb <= s || sa >= e) return ''; return `<i style="left:${(Math.max(sa, s) - s) / (e - s) * 100}%;width:${(Math.min(sb, e) - Math.max(sa, s)) / (e - s) * 100}%"></i>`; }).join('')}</span>`; }).join('');
}
function paint() { if (window.player) player.paint(); }
function posOf(t) {  // x of time t inside the segmented bar (segments have 3px gaps)
  const segs = [...document.querySelectorAll('#pbar .sg')]; const bar = document.getElementById('pbar').getBoundingClientRect();
  for (const s of segs) { const a = +s.dataset.s, e = +s.dataset.e; if (t <= e || s === segs[segs.length - 1]) { const r = s.getBoundingClientRect(); return r.left - bar.left + Math.min(1, Math.max(0, (t - a) / (e - a))) * r.width; } }
  return 0;
}
function timeAt(x) {
  for (const s of document.querySelectorAll('#pbar .sg')) { const r = s.getBoundingClientRect(); if (x <= r.right + 1.5) return +s.dataset.s + Math.min(1, Math.max(0, (x - r.left) / r.width)) * (+s.dataset.e - +s.dataset.s); }
  return PS.D;
}
function toast(msg) { const el = document.getElementById('toast'); if (!el) return; el.textContent = msg; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 2600); }
function play(on) { if (PS && window.player) player.setPlaying(on); }
function seek(t) { PS.t = Math.max(0, Math.min(PS.D, t)); if (window.player) player.seek(PS.t); paint(); }
function idle() { if (window.player) player.idle(); }

// ---------- shell ----------
// desktop: four places in the bar, everything personal behind the avatar. Phone: four tabs.
const NAV = [['home', 'Home', '#home'], ['feed', 'Feed', 'feed.html'], ['genres', 'Genres', '#genres'], ['following', 'Following', '#following'], ['music', 'Music', 'music.html'], ['you', 'You', '#you']];
const TABS = [['home', 'Home', '#home', 'home'], ['feed', 'Feed', 'feed.html', 'stream'], ['genres', 'Genres', '#genres', 'genres'], ['following', 'Following', '#following', 'feed']];
function shell(act, tab, q) {
  return `<a class="skip" href="#main" data-skip>Skip to content</a><header class="bar" id="bar"><div class="in col">
      <a class="wm" href="#home" aria-label="genretube home">${MARK}<span>genretube</span></a>
      <nav class="nav" aria-label="Main">${NAV.map(([k, n, h]) => `<a href="${h}"${act === k ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</nav>
      <form class="srch" role="search" data-search><label>${I('search')}<span class="sr">Search</span><input type="search" placeholder="Search videos, creators, genres" id="q" value="${esc(q || '')}" autocomplete="off"></label><kbd>/</kbd></form>
      <a class="me" href="#you" aria-label="You"${act === 'you' ? ' aria-current="page"' : ''}>${I('you')}</a>
      <div class="mob"><a class="vmp" href="music.html" aria-label="Switch to Music"><span class="on">Video</span><span>Music</span></a><a class="ib" href="#search" aria-label="Search">${I('search')}</a><a class="ib mav" href="#you" aria-label="You"${tab === 'you' ? ' aria-current="page"' : ''}><span>${I('you')}</span></a></div></div></header>
    <main id="main" tabindex="-1"></main>
    <nav class="tb" aria-label="Main">${TABS.map(([k, n, h, ic]) => `<a href="${h}"${tab === k ? ' aria-current="page"' : ''}>${I(ic)}${n}</a>`).join('')}</nav>
    <div class="menu" id="menu" role="menu" hidden></div><div class="dlg" id="dlg" role="dialog" aria-modal="true" aria-labelledby="dlgh" hidden></div><div class="scrim" id="scrim" hidden></div><div class="snack" id="snack" role="status" aria-live="polite"></div>`;
}
// route → [page, desktop nav item, phone tab, title]
const ROUTES = {
  home: [() => home(), 'home', 'home', 'Home'],
  genres: [() => genresPage(), 'genres', 'genres', 'Genres'],
  genre: [a => genrePage(a[0]), 'genres', 'genres', a => (genre(a[0]) || {}).name],
  sub: [a => subPage(a[0], a[1]), 'genres', 'genres', a => genre(a[0]) ? subName(a[0], a[1]) : 'Sub-genre'],
  collections: [() => collectionsPage(), 'genres', 'genres', 'Collections'],
  creator: [a => creatorPage(a[0], a[1]), '', '', a => (creatorBySlug(a[0]) || {}).name || 'Creator'],
  search: [a => searchPage(decodeURIComponent(a[0] || '')), '', '', a => a[0] ? `“${decodeURIComponent(a[0])}”` : 'Search'],
  watch: [a => watchPage(a[0], a[1], a[2]), '', '', () => PS ? PS.w.t : 'Watch'],
  following: [a => followingPage(a[0]), 'following', 'following', 'Following'],
  library: [() => libraryPage(), 'library', 'you', 'Library'],
  list: [a => playlistPage(a[0]), 'library', 'you', a => (PLAYLISTS[a[0]] || COLLECTIONS[a[0]] || { name: 'Playlist' }).name],
  saved: [() => playlistPage('later'), 'library', 'you', 'Watch later'],
  history: [() => historyPage(), 'library', 'you', 'History'],
  you: [() => youPage(), 'you', 'you', 'You'],
  taste: [a => tastePage(a[0]), 'you', 'you', 'Your taste'],
  'edit-home': [() => editHomePage(), 'you', 'you', 'Edit home'],
  settings: [a => settingsPage(a[0]), 'you', 'you', 'Settings'],
  community: [a => communityPage(a[0]), 'you', 'you', 'Community'],
  about: [() => aboutPage(), 'you', 'you', 'About'],
  welcome: [a => welcomePage(+a[0] || 1), '', '', 'Welcome'],
};
let heroT = null, last = '';
function route() {
  const h = location.hash.slice(1) || 'home';
  const [r0, ...arg] = h.split('/');
  if (r0 === 'main') return;
  const r = ROUTES[r0] ? r0 : 'home', R = ROUTES[r];
  if (r !== 'genre' || last.split('/')[1] !== arg[0]) S.sub = 'all';
  if (window.player) player.beforeRoute(r);
  document.body.innerHTML = shell(R[1], R[2], r === 'search' ? decodeURIComponent(arg[0] || '') : '');
  document.body.classList.toggle('watching', r === 'watch');
  document.body.classList.toggle('bare', r === 'welcome');
  clearInterval(tick); clearInterval(heroT); PS = null; syncMine();
  const main = document.getElementById('main');
  main.innerHTML = R[0](arg);
  const t = typeof R[3] === 'function' ? R[3](arg) : R[3];
  document.title = (t || 'genretube') + ' · genretube';
  if (last.split('/')[0] !== r0 || last.split('/')[1] !== arg[0]) window.scrollTo(0, 0);
  last = h;
  if (r === 'watch') { requestAnimationFrame(paint); addEventListener('resize', paint); if (window.player && PS) player.open(PS.w); }
  if (r === 'home') heroStart();
  arrowsState(); onScroll(); if (window.afterRoute) afterRoute(r); if (window.player) player.afterRoute(r);
}
function applyPrefs() {
  const b = document.body.classList;
  b.toggle('dim', S.p.theme === 'dim'); b.toggle('nothumbs', S.p.thumbs === 'off');
  b.toggle('calm', S.p.motion === 'reduce');
}

// ---------- hero pager ----------
let hi = 0;
function heroGo(i) { const t = document.getElementById('ht'); if (!t) return; hi = (i + PICKS.length) % PICKS.length; dotsTo(hi); t.scrollTo({ left: hi * t.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
function heroSync() {
  const t = document.getElementById('ht'); if (!t) return;
  const i = Math.round(t.scrollLeft / t.clientWidth); if (i === hi && t._init) return; hi = i; t._init = 1;
  dotsTo(i);
}
function dotsTo(i) { document.querySelectorAll('.hpager .dots button').forEach((d, j) => d.setAttribute('aria-current', j === i)); }
function heroStart() {
  hi = 0; const t = document.getElementById('ht'); if (!t) return;
  t.addEventListener('scroll', () => { clearTimeout(t._s); t._s = setTimeout(heroSync, 80); }, { passive: true });
  if (!S.p.heroAuto || S.p.motion === 'reduce') return;
  const hero = t.closest('.hero'); let paused = false;
  ['pointerenter', 'focusin', 'touchstart'].forEach(e => hero.addEventListener(e, () => { paused = true; }, { passive: true }));
  ['pointerleave', 'focusout'].forEach(e => hero.addEventListener(e, () => { paused = false; }));
  heroT = setInterval(() => { if (!paused && !document.hidden) heroGo(hi + 1); }, 8000);
}
function arrowsState() {
  const all = [];
  document.querySelectorAll('.sec').forEach(sec => {
    const r = sec.querySelector('.row'); if (!r || r._arw) return;
    const [a, b] = sec.querySelectorAll('[data-scroll]'); if (!a) return;
    r._arw = 1;
    const read = () => [r.scrollLeft < 4, r.scrollLeft + r.clientWidth > r.scrollWidth - 4];
    const write = ([x, y]) => { if (a.disabled !== x) a.disabled = x; if (b.disabled !== y) b.disabled = y; };
    let q = 0; r.addEventListener('scroll', () => { if (!q) q = requestAnimationFrame(() => { q = 0; write(read()); }); }, { passive: true });
    all.push([read, write]);
  });
  // arrows only show on wide screens; measure after the first paint so it never blocks it
  if (all.length) requestAnimationFrame(() => setTimeout(() => { const v = all.map(([r]) => r()); all.forEach(([, w], i) => w(v[i])); }, 0));
}
function onScroll() { const b = document.getElementById('bar'); if (b) b.classList.toggle('scrolled', scrollY > 4); }

// ---------- events ----------
document.addEventListener('click', e => {
  const t = e.target.closest('button, a'); if (!t) return;
  const d = t.dataset;
  if (d.skip !== undefined) { e.preventDefault(); document.getElementById('main').focus(); return; }
  if (d.ng) { S.ng = d.ng; document.querySelectorAll('.chip[data-ng]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ng === S.ng)); document.getElementById('nwrap').innerHTML = newRowHTML(); arrowsState(); return; }
  if (d.fcr) { S.creators.has(d.fcr) ? S.creators.delete(d.fcr) : S.creators.add(d.fcr); save(); const on = S.creators.has(d.fcr); t.setAttribute('aria-pressed', on); t.textContent = on ? 'Following' : 'Follow'; return; }
  if (d.len) { S.len = d.len; document.querySelectorAll('[data-len]').forEach(b => b.matches('.chip') && b.setAttribute('aria-pressed', b.dataset.len === S.len)); document.getElementById('picks').innerHTML = picks(); return; }
  if (d.save) { S.saved.has(d.save) ? S.saved.delete(d.save) : S.saved.add(d.save); save(); document.querySelectorAll(`[data-save="${d.save}"]`).forEach(b => { b.outerHTML = saveBtn(d.save, b.classList.contains('lg')); }); return; }
  if (d.like || d.dislike) {
    const id = d.like || d.dislike, v = vid(id);
    if (d.like) { const on = !S.liked.has(id); on ? S.liked.add(id) : S.liked.delete(id); if (on) S.p.disliked = S.p.disliked.filter(x => x !== id); snack(on ? 'Added to Liked videos' : 'Removed from Liked videos'); }
    else { const on = !S.p.disliked.includes(id); S.p.disliked = on ? S.p.disliked.concat(id) : S.p.disliked.filter(x => x !== id); if (on) S.liked.delete(id); snack(on ? `Got it. Less like this from ${esc(subName(v.g, v.s))}.` : 'Dislike removed'); }
    save(); const el = document.getElementById('ld'); if (el) el.outerHTML = rateBtns(id); return;
  }
  if (d.next !== undefined) { goNext(); return; }
  if (d.unf) { S.un = d.unf; document.querySelectorAll('[data-unf]').forEach(b => b.setAttribute('aria-pressed', b.dataset.unf === S.un)); const l = document.getElementById('unl'); if (l && PS) l.innerHTML = upList(PS.w); return; }
  if (d.qclear !== undefined) { const was = S.p.queue; S.p.queue = []; save(); refreshSide(); snack('Queue cleared', () => { S.p.queue = was; save(); refreshSide(); }); return; }
  if (d.shuf !== undefined) { S.shuf = !S.shuf; t.setAttribute('aria-pressed', S.shuf); snack(S.shuf ? 'Shuffle on' : 'Shuffle off'); return; }
  if (d.loop !== undefined) { S.loop = !S.loop; t.setAttribute('aria-pressed', S.loop); snack(S.loop ? 'The playlist starts again at the end' : 'Loop off'); return; }
  if (d.ctz !== undefined) { const c = document.getElementById('cmts'); c.classList.toggle('open'); t.setAttribute('aria-expanded', c.classList.contains('open')); return; }
  if (d.csrt) { S.csrt = d.csrt; t.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === t)); document.getElementById('cml').innerHTML = commentList(PS.w); return; }
  if (d.rep !== undefined) { const r = t.closest('.cmb').querySelector('.rep'); r.hidden = !r.hidden; t.setAttribute('aria-expanded', !r.hidden); return; }
  if (d.follow) { S.follow.has(d.follow) ? S.follow.delete(d.follow) : S.follow.add(d.follow); save(); const y = scrollY; route(); scrollTo(0, y); return; }
  if (d.sub) { S.sub = d.sub; const g = genre(location.hash.split('/')[1]); document.querySelectorAll('.chip[data-sub]').forEach(b => b.setAttribute('aria-pressed', b.dataset.sub === S.sub)); document.getElementById('gbody').innerHTML = genreBody(g); return; }
  if (d.fsub) { S.subs.has(d.fsub) ? S.subs.delete(d.fsub) : S.subs.add(d.fsub); save(); const y = scrollY; route(); scrollTo(0, y); return; }
  if (d.scroll) { const r = t.closest('.sec').querySelector('.row'); r.scrollBy({ left: +d.scroll * r.clientWidth * .9, behavior: 'smooth' }); return; }
  if (d.h !== undefined) { heroGo(+d.h); return; }
  if (d.hstep) { heroGo(hi + +d.hstep); return; }
  if (d.play !== undefined) { play(); return; }
  if (d.rate !== undefined) { PS.rate = { 1: 1.25, 1.25: 1.5, 1.5: 2, 2: 1 }[PS.rate]; t.textContent = PS.rate + '×'; if (window.player) player.rate(PS.rate); return; }
  if (d.fs !== undefined) { const pl = document.getElementById('pl'); document.fullscreenElement ? document.exitFullscreen() : pl.requestFullscreen && pl.requestFullscreen(); return; }
  if (d.mute !== undefined) { if (window.player) t.setAttribute('aria-pressed', player.toggleMute()); return; }
  if (d.theater !== undefined) { document.body.classList.toggle('theater'); requestAnimationFrame(paint); return; }
  if (d.seek) { seek(+d.seek); if (!PS.playing) play(true); if (t.classList.contains('ts') && !matchMedia('(max-width: 720px)').matches) scrollTo({ top: 0, behavior: 'smooth' }); return; }
  if (d.auto !== undefined) { S.p.autoplay = !S.p.autoplay; save(); t.setAttribute('aria-checked', S.p.autoplay); return; }
  if (d.more !== undefined) { const el = document.getElementById('desc'); el.classList.toggle('open'); const o = el.classList.contains('open'); t.textContent = o ? 'Show less' : '…more'; t.setAttribute('aria-expanded', o); if (!o) el.scrollIntoView({ block: 'nearest' }); return; }
});
document.addEventListener('keydown', e => {
  if (e.target.matches && e.target.matches('input, textarea')) { if (e.key === 'Escape') e.target.blur(); return; }
  if (e.key === '/') { const q = document.getElementById('q'); if (q && q.offsetParent) { e.preventDefault(); q.focus(); } return; }
});
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', () => { const t = document.getElementById('ht'); if (t) t.scrollLeft = hi * t.clientWidth; });
addEventListener('hashchange', route);
// boot is at the end of pages.js, after every page is defined

// Video | Music: the white half slides over, then Music opens
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('.vmp'); if (!a || e.defaultPrevented) return; e.preventDefault(); a.classList.add('go'); try { document.head.insertAdjacentHTML('beforeend', '<style>@view-transition{navigation:auto}</style>'); } catch (er) { } setTimeout(() => { location.href = 'music.html'; }, 220); });
// back on this page (Back, or the Video side shown again inside Music): the switch shows Video again
addEventListener('pageshow', () => { document.querySelectorAll('.vmp.go').forEach(a => a.classList.remove('go')); });
