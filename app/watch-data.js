// Watch page data: the video comes from the local server, the rest from the catalog (gt-data.js) and the
// library saved on this device (gt.app.v1). When it's ready, watch-app.js (the approved Watch page) starts.
const GTKEY = 'gt.app.v1';
const SH = (() => {
  let s = null; try { s = JSON.parse(localStorage.getItem(GTKEY) || 'null'); } catch (e) { /* bad json */ }
  if (!s || s.v !== 2) s = { v: 2, fol: [], lvl: {}, gfol: [], sfol: [], mut: [], mutW: [], ni: [], rec: [], hist: [], hpause: 0, later: [], fav: [], pls: [], dl: [], notes: [], vx: {}, custom: [], set: {} };
  s.set = Object.assign({ q: 'auto', sp: '1', cc: 'off', auto: 1, resume: 1, sb_sponsor: 1, sb_selfpromo: 1, sb_interaction: 1, sb_intro: 0, sb_outro: 1, sbbar: 1, dearrow: 1, dq: '720' }, s.set || {});
  ['fol', 'mut', 'ni', 'hist', 'later', 'fav', 'pls', 'dl', 'notes'].forEach(k => { if (!Array.isArray(s[k])) s[k] = []; });
  s.lvl = s.lvl || {}; s.vx = s.vx || {}; s.likes = s.likes || {}; s.wset = s.wset || {};
  return s;
})();
function fatSync(o) { if (!o.fat) { o.fat = {}; (o.fol || []).forEach(c => o.fat[c] = 0); } (o.fol || []).forEach(c => { if (!(c in o.fat)) o.fat[c] = Date.now(); }); Object.keys(o.fat).forEach(c => { if (!o.fol.includes(c)) delete o.fat[c]; }); }
function shSave() {
  fatSync(SH);
  try {   // another tab may have changed the library: merge our keys into the newest copy
    const cur = JSON.parse(localStorage.getItem(GTKEY) || 'null'); const o = cur && cur.v === 2 ? cur : SH;
    ['fol', 'lvl', 'mut', 'ni', 'hist', 'later', 'fav', 'pls', 'dl', 'notes', 'vx', 'likes', 'disr', 'wset', 'set', 'fat', 'wlog', 'vc', 'q'].forEach(k => { if (SH[k] !== undefined) o[k] = SH[k]; });
    (window.gtStore?gtStore.set:(k,v)=>localStorage.setItem(k,v))(GTKEY, JSON.stringify(o));
  } catch (e) { /* storage full */ }
}
// Home (under the mini player) or another page changed the library: take their copy, so the next save
// here never puts back what they removed (a video taken out of Continue watching came back)
addEventListener('storage', e => {
  if (e.key !== GTKEY || !e.newValue) return;
  let n; try { n = JSON.parse(e.newValue); } catch (x) { return; }
  if (!n || n.v !== 2) return;
  ['fol', 'lvl', 'mut', 'ni', 'hist', 'later', 'fav', 'pls', 'dl', 'notes', 'vx', 'likes', 'wset', 'fat', 'wlog', 'vc', 'gfol', 'sfol', 'cx', 'q', 'msub'].forEach(k => { if (n[k] !== undefined) SH[k] = n[k]; });
  if (n.set) Object.assign(SH.set, n.set);
  ['fol', 'mut', 'ni', 'hist', 'later', 'fav', 'pls', 'dl', 'notes'].forEach(k => { if (!Array.isArray(SH[k])) SH[k] = []; });
  SH.lvl = SH.lvl || {}; SH.vx = SH.vx || {}; SH.likes = SH.likes || {}; SH.wset = SH.wset || {};
});
// Genre TV (list=tv-<genre>): the channel's queue decides the video when the link has none
const TV0 = (() => {
  const u = new URLSearchParams(location.search), l = u.get('list') || '';
  if (!/^tv-/.test(l) || !window.GT_TV) return null;
  try { const v = (u.get('v') || '').trim(), g = l.slice(3); return Object.assign(GT_TV.queue(g, SH, /^[\w-]{11}$/.test(v) ? v : ''), { g }); } catch (e) { return null; }
})();
const VID0 = (new URLSearchParams(location.search).get('v') || location.hash.slice(1).split(/[?&]/)[0] || (TV0 && TV0.vid) || '').trim();
if (TV0 && TV0.vid && !new URLSearchParams(location.search).get('v')) try { history.replaceState(null, '', 'watch.html?v=' + TV0.vid + '&list=tv-' + TV0.g); } catch (e) { /* file url */ }
const T0 = +(new URLSearchParams(location.search).get('t') || 0);
const ROOM0 = ((new URLSearchParams(location.search).get('room') || '').toUpperCase().match(/^[A-Z0-9]{4,8}$/) || [''])[0];   // room codes are 6 letters and digits; anything else is ignored
const LIST0 = new URLSearchParams(location.search).get('list') || '', ORD0 = new URLSearchParams(location.search).get('order') || '';
let W, CUES = [], SBSEG = [], CM = { count: '', list: [] }, NX = {}, VD = {}, CR = {}, GN = {}, GT_CHIPS = [], RT = { main: null, topics: [] }, RA = {}, GT_SRC = null;

(async function boot() {
  const box = document.getElementById('app');
  const fail = msg => { const e = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); box.innerHTML = `<div class="wfail"><h1>This video didn’t load</h1><p>${e(msg)}</p><p><a href="#" onclick="location.reload();return false">Try again</a> · <a href="home.html">Back to genretube</a></p></div>`; };
  if (!/^[\w-]{11}$/.test(VID0)) { fail('The link has no video in it.'); return; }
  // keep the page's own placeholder: it already shows the video's picture (rebuilding it here dropped the picture, #47.7)
  if (!box.querySelector('.wload')) box.innerHTML = '<div class="wload"><div class="wload-p" style="background:url(https://i.ytimg.com/vi/' + VID0 + '/hqdefault.jpg) center/cover no-repeat,url(https://i.ytimg.com/vi/' + VID0 + '/hq720.jpg) center/cover no-repeat #111"></div><div class="wload-l"></div><div class="wload-l s"></div></div>';
  const j = u => fetch(u).then(r => r.json()).then(x => { if (x && x.error) throw new Error(x.error); return x; });
  // catalog lookups
  const CHI = {}; PD.ch.forEach((c, i) => CHI[c.id] = i);
  const GEN = {}; PD.genres.forEach(g => GEN[g.id] = g);
  const p2 = n => String(n).padStart(2, '0');
  const dur = s => { s = Math.round(+s || 0); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h ? `${h}:${p2(m)}:${p2(x)}` : `${m}:${p2(x)}`; };
  const CV = {}; PD.v.forEach(r => { CV[r[0]] = r; });
  const ymd = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const today = ymd(new Date()), noon = +new Date(today + 'T12:00:00'), DAYM = new Map(), days = p => { let d = DAYM.get(p); if (d === undefined) { d = Math.round((noon - new Date(p + 'T12:00:00')) / 864e5); DAYM.set(p, d); } return d; };
  const pubFromAgo = a => { if (!a) return ''; /* "mo" first: "3 months ago" was read as 3 minutes, so "today" */ const m = String(a).match(/(\d+)\s*(mo|[smhdwy])/); if (!m) return ''; const n = +m[1], k = m[2]; const d = new Date(); d.setDate(d.getDate() - (k === 'y' ? n * 365 : k === 'mo' ? n * 30 : k === 'w' ? n * 7 : k === 'd' ? n : 0)); return ymd(d); };
  // "5 hours ago" / "12 minutes ago": the moment, so the page can say how long ago instead of "today"
  const atFromAgo = a => { const m = String(a || '').match(/(\d+)\s*(second|minute|hour)s?\b/); return m ? Date.now() - +m[1] * { second: 1e3, minute: 6e4, hour: 36e5 }[m[2]] : 0; };
  const chOf = cid => PD.ch[CHI[cid]];
  const crOf = c => ({ name: c.n, av: c.av || '', subs: c.su || 0, handle: c.h || '', verified: !!c.vf, g: c.g });
  const addV = r => { const c = PD.ch[r[2]]; if (!c) return null; VD[r[0]] = { t: r[1], ch: c.n, cid: c.id, dur: dur(r[3]), pub: r[5], views: r[4], g: c.g, s: r[6] || c.s, why: '', kind: '' }; CR[c.id] = CR[c.id] || crOf(c); return r[0]; };

  // side lookups start now, alongside the main one (they used to wait for it)
  const sbCats = ['sponsor', 'selfpromo', 'interaction', 'intro', 'outro'];
  const EA = window.GT_EARLY && window.GT_EARLY.id === VID0 ? window.GT_EARLY : {};
  const early = (k, u) => EA[k] ? EA[k].then(x => { if (x && x.error) throw new Error(x.error); return x; }) : j(u);
  const trP = early('tr', '/api/transcript/' + VID0).catch(() => ({ cues: [], error: 1 }));
  // asked by the first 4 characters of the video id's SHA-256, which many videos share: SponsorBlock doesn't learn
  // which video you watch, and the answer lists every video under that prefix, ours among them
  const hpP = crypto.subtle.digest('SHA-256', new TextEncoder().encode(VID0)).then(h => [...new Uint8Array(h)].slice(0, 2).map(b => b.toString(16).padStart(2, '0')).join(''));
  const sbP = hpP.then(p => fetch(`https://sponsor.ajay.app/api/skipSegments/${p}?categories=${encodeURIComponent(JSON.stringify(sbCats))}`))
    .then(r => r.ok ? r.json() : []).then(l => ((Array.isArray(l) ? l : []).find(x => x && x.videoID === VID0) || {}).segments || []).catch(() => []);
  // DeArrow (Settings › Slop filter › Fix clickbait titles): the title its users rewrote, asked the same way. The top
  // title counts when it is locked or not voted down; when that top one is the original, the title stays
  const daP = SH.set.dearrow === 0 ? Promise.resolve('') : hpP.then(p => fetch(`https://sponsor.ajay.app/api/branding/${p}`))
    .then(r => r.ok ? r.json() : {}).then(o => { const t = (((o || {})[VID0] || {}).titles || []).find(x => x && (x.locked || x.votes >= 0));
      return t && !t.original && t.title ? String(t.title).replace(/(^|\s)>(?=\S)/g, '$1').trim() : ''; }).catch(() => '');
  const ryd = fetch(`https://returnyoutubedislikeapi.com/votes?videoId=${VID0}`).then(r => r.ok ? r.json() : {}).catch(() => ({}));
  const cmP = early('cm', '/api/comments/' + VID0).catch(() => ({ list: [] }));
  const relP = early('rel', '/api/related/' + VID0).catch(() => []);
  const LATE = Symbol('late'), within = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(LATE), ms))]);
  // the video: fast lookup first; chapters, likes and the heatmap follow from /api/vmeta
  let src;
  try { src = await early('play', '/api/play/' + VID0); } catch (e) {
    // Genre TV doesn't stop on one bad video: try once more, then move on to the next on the channel
    if (TV0) { try { await new Promise(r => setTimeout(r, 2000)); src = await j('/api/play/' + VID0); } catch (e2) { src = null; } }
    if (!src) {
      const nx = TV0 && TV0.ids[TV0.at + 1], fk = 'gt.tv.fails', n = +(sessionStorage.getItem(fk) || 0) + 1;
      if (nx && n <= 3) {
        sessionStorage.setItem(fk, n);
        const gn = (PD.genres.find(x => x.id === TV0.g) || { n: '' }).n;
        box.innerHTML = `<div class="wfail"><h1>Skipping this one</h1><p>YouTube didn’t send this video. Next on ${gn} TV in a moment…</p></div>`;
        setTimeout(() => location.replace('watch.html?v=' + nx + '&list=tv-' + TV0.g), 1500); return;
      }
      sessionStorage.removeItem(fk);
      // only adults may watch it: "Try again" can't help. Signed out, Sign in (the page tries again on its own when you're
      // back) and Open in YouTube; signed in and still refused, Open in YouTube
      if (window.GTNative && /confirm your age|age[- ]restricted|inappropriate for some users/i.test(e.message || '')) {
        const N = window.GTNative, inn = !!(N.signedIn && N.signedIn()), canIn = !inn && !!N.signIn;
        box.innerHTML = `<div class="wfail"><h1>This video is for adults only</h1><p>${inn ? 'You’re signed in, but YouTube still won’t send this video to genretube.' : 'YouTube shows it only to a signed-in account that’s 18 or over.'}</p><div style="display:flex;gap:10px;flex-wrap:wrap;margin:18px 0 14px">${canIn ? '<button class="btn sm w" data-agein>Sign in</button>' : ''}${N.openExternal ? `<button class="btn sm${canIn ? '' : ' w'}" data-ageyt>Open in YouTube</button>` : ''}</div><p><a href="home.html">Back to genretube</a></p></div>`;
        box.addEventListener('click', ev => {
          const a = ev.target.closest('[data-agein],[data-ageyt]'); if (!a) return; ev.preventDefault();
          if (a.hasAttribute('data-agein')) N.signIn(); else N.openExternal('https://www.youtube.com/watch?v=' + VID0);
        });
        if (window.GTSignIn) GTSignIn.on(ok => { if (ok) location.reload(); });
        return;
      }
      const w = window.GTWhy ? GTWhy(e) : { t: '' };
      fail(w.t ? w.t : window.GTNative ? (/^YouTube says: /.test(e.message || '') ? e.message.replace(/([^.!?])$/, '$1.') : (e.message || 'YouTube didn’t send this video').replace(/([^.!?])$/, '$1.') + ' Check your connection, or try again in a minute.') : 'The server couldn’t get it from YouTube: ' + (e.message || 'unknown error') + '. Try again in a minute.'); return;
    }
  }
  if (TV0) sessionStorage.removeItem('gt.tv.fails');
  GT_SRC = src;
  const meta = src.fast ? j('/api/vmeta/' + VID0).catch(() => ({})) : Promise.resolve(src);
  const cat = CV[VID0], c0 = chOf(src.channel_id);
  // captions: the creator's own English track first, then auto English, then whatever there is
  const caps = (src.captions || []);
  const pick = caps.find(c => !c.auto && /^en/.test(c.lang)) || caps.find(c => c.auto && /^en/.test(c.lang)) || caps.find(c => !c.auto) || caps[0];
  const chP = c0 ? Promise.resolve(null) : j('/api/channel/' + src.channel_id).catch(() => null);
  const chk = c0 ? null : await within(j('/api/autocheck?ids=' + src.channel_id).then(m => m[src.channel_id]).catch(() => null), 900).then(x => x === LATE ? null : x);
  const ms = c0 ? 250 : 1200;   // a video from outside the catalog needs its related videos to find its genre
  const [m0, tr0, sb0, rd0, cm0, rel0, lc0] = await Promise.all([within(meta, 120), within(trP, 150), within(sbP, 0), within(ryd, 0), within(cmP, 150), within(relP, ms), within(chP, ms)]);
  const late = { tr: tr0 === LATE, sb: sb0 === LATE, rd: rd0 === LATE, cm: cm0 === LATE, rel: rel0 === LATE };
  const L0 = (x, d) => x === LATE ? d : x;
  const m = L0(m0, null) || {}, tr = L0(tr0, { cues: [] }), sb = L0(sb0, []), rd = L0(rd0, {}), cm = L0(cm0, { list: [] }), rel = L0(rel0, []), lc = L0(lc0, null);
  // a video from outside the catalog: its genre is the one most of its related, checked videos share
  const saveCoWatch = list => {
    if (!Array.isArray(list) || !list.length) return;
    try {
      const m = JSON.parse(localStorage.getItem('gt.cowatch.v1') || '{}') || {};
      m[VID0] = list.slice(0, 15).map(x => x && x.id).filter(Boolean);
      const ks = Object.keys(m); if (ks.length > 150) delete m[ks[0]];
      localStorage.setItem('gt.cowatch.v1', JSON.stringify(m));
    } catch (e) { /* full */ }
  };
  saveCoWatch(rel);
  const gv = {}; (Array.isArray(rel) ? rel : []).forEach(x => { const gg = (x.check && x.check.verdict === 'passed' && x.check.g) || (CV[x.id] && PD.ch[CV[x.id][2]].g); if (gg && GEN[gg]) gv[gg] = (gv[gg] || 0) + 1; });
  const relG = Object.keys(gv).sort((a, b) => gv[b] - gv[a])[0];

  const ug = SH && SH.cg && SH.cg[src.channel_id];
  const g = ug && GEN[ug] ? ug : c0 ? c0.g : chk && GEN[chk.g] ? chk.g : (cat && PD.ch[cat[2]].g) || relG || PD.genres[0].id;
  const s = (cat && cat[6]) || (c0 && c0.s) || (chk && GEN[chk.g] && chk.s) || '';
  const up = m.upload_date || src.upload_date;
  const chapters = (m.chapters || src.chapters || []).map(c => [Math.round(c.start || 0), c.title || '']).filter(c => c[1]);
  const rules = c0 && c0.r ? c0.r.filter(r => r[1] === 'ok').map(r => r[2]) : [];
  W = {
    id: VID0, t: src.title || (cat && cat[1]) || '', ch: src.channel || (c0 && c0.n) || '', cid: src.channel_id || '', av: c0 ? c0.av : (lc && lc.av) || '', subs: c0 ? c0.su : (lc && lc.subs) || 0,
    handle: c0 ? c0.h : (lc && lc.handle) || '', verified: !!(c0 ? c0.vf : lc && lc.verified), views: src.views || (cat && cat[4]) || 0, likes: +(m.likes || rd.likes || 0), dislikes: +(rd.dislikes || 0),
    pub: up ? `${up.slice(0, 4)}-${up.slice(4, 6)}-${up.slice(6, 8)}` : (cat && cat[5]) || '' /* unknown: no age shown, never "today" */, dur: src.duration || (cat && cat[3]) || 0, g, s,
    desc: src.description || '', chapters: chapters.length > 1 ? chapters : [[0, src.title || '']], hasCh: chapters.length > 1,
    heat: Array.isArray(m.heatmap) ? m.heatmap : [], tags: src.tags || [], caps, cap: pick ? pick.key : null, audios: src.audios || [],
    quals: [...new Set((src.qualities || []).map(q => q.h))].sort((a, b) => b - a), sb: src.storyboard, passed: rules.slice(0, 5), why: '',
    verdict: c0 ? (c0.v === 'p' ? 'passed' : 'rejected') : chk && chk.verdict ? chk.verdict : 'unchecked', ncomments: +(m.comments || 0),
  };
  if (!c0 && chk && chk.why) W.why = chk.why;
  W.aisum = typeof m.summary === 'string' ? m.summary : '';
  // the genre label shows only when it is known (in the catalog, or the check is sure); a guess from related videos
  // still steers Up next, but no longer files a TV network under History because one episode was about Maharana Pratap
  W.gsure = !!(c0 || cat || (chk && GEN[chk.g] && chk.g_sure !== false));
  { const ai = c0 && c0.r ? c0.r.find(r => r[0] === 'ailabel') : null; W.ai = ai && (ai[1] === 'warn' || ai[1] === 'fail') ? ai[2] : ''; }
  CUES = (tr && tr.cues || []).map(c => [+c[0], +c[1], String(c[2])]);
  window.gtTrErr = !!(tr && tr.error && !(tr.cues || []).length);
  W.trKey = tr && tr.key;
  // SponsorBlock: segment kinds you chose to skip (Settings › Playback)
  SBSEG = (Array.isArray(sb) ? sb : []).map(x => ({ c: x.category, a: x.segment[0], b: x.segment[1] })).filter(x => x.b > x.a);
  const cmMake = cm => ({ next: cm.next || null, sorts: cm.sorts || [], count: W.ncomments ? W.ncomments.toLocaleString('en') : (cm.list || []).length ? String((cm.list || []).length) + '+' : '0', list: (window.gtCmMap = l => (l || []).filter(c => !SH.mut.includes(c.cid)).map(c => ({ u: c.u, cid: c.cid, av: c.av, x: c.x, ago: c.ago, likes: c.likesText || (c.likes ? String(c.likes) : ''), replies: c.replies || 0, rtok: c.rtok || null, pinned: !!c.pinned, hearted: !!c.hearted, creator: !!c.creator, verified: !!c.verified })))(cm.list) });
  CM = cmMake(cm);

  // genres
  PD.genres.forEach(x => GN[x.id] = { name: x.n, color: x.c, subs: Object.fromEntries((x.subs || []).map(y => [y.id, y.n])) });
  if (!GN[W.g]) GN[W.g] = { name: 'Other', color: '#555', subs: {} };
  if (c0) CR[c0.id] = crOf(c0); else CR[W.cid] = { name: W.ch, av: W.av, subs: W.subs, handle: W.handle, verified: W.verified, g: W.g };

  // up next, every list from the catalog except "For you", which mixes in YouTube's related videos that passed the check
  const watched = new Set(SH.hist.filter(h => h.p >= .9).map(h => h.id)), mut = new Set(SH.mut), ni = new Set(SH.ni);
  const ok = r => r && r[0] !== VID0 && !watched.has(r[0]) && !ni.has(r[0]) && PD.ch[r[2]] && PD.ch[r[2]].v === 'p' && !mut.has(PD.ch[r[2]].id);
  const all = PD.v.filter(ok), inG = all.filter(r => PD.ch[r[2]].g === W.g), inS = s ? inG.filter(r => r[6] === s) : [];
  const take = (l, n = 30) => l.slice(0, n).map(addV).filter(Boolean);
  const byViews = l => [...l].sort((a, b) => b[4] - a[4]), byNew = l => [...l].sort((a, b) => b[5].localeCompare(a[5]));
  const mix = (...ls) => { const out = [], seen = new Set(); for (let i = 0; out.length < 30 && ls.some(l => l[i]); i++)ls.forEach(l => { const x = l[i]; if (x && !seen.has(x)) { seen.add(x); out.push(x); } }); return out; };
  const fol = new Set(SH.fol);
  const relMake = rel => (Array.isArray(rel) ? rel : []).filter(x => {
    if (!x || !x.id || x.id === VID0 || (x.dur || 0) < 61 || x.flag || mut.has(x.cid) || ni.has(x.id) || watched.has(x.id)) return false;
    if (x.check && x.check.verdict !== 'passed') return false;
    // the trained slop check doubts it (the rules passed it): not suggested, unless you follow the channel
    if (x.check && x.check.doubt && !fol.has(x.cid)) return false;
    // channels on the hate / fake-news deny list stay out of Up next, unless you follow the channel (GitHub #4)
    if (!fol.has(x.cid) && window.gtNoRec && gtNoRec(x.cid, false)) return false;
    const c = chOf(x.cid);
    if (c && c.v !== 'p') return false;
    // only allow verified/passed channels or channels you follow in Up Next (never unchecked random YouTube slop)
    return !!((x.check && x.check.verdict === 'passed') || (c && c.v === 'p') || fol.has(x.cid));
  }).map(x => {
    if (CV[x.id]) return addV(CV[x.id]);
    VD[x.id] = { t: x.t, ch: x.ch, cid: x.cid, dur: dur(x.dur), pub: pubFromAgo(x.ago), at: atFromAgo(x.ago), views: x.views || 0, g: (x.check && x.check.g) || W.g, s: x.check && x.check.s || '', why: '', kind: '' };
    if (!CR[x.cid]) { const c = chOf(x.cid); CR[x.cid] = c ? crOf(c) : { name: x.ch, av: '', subs: 0, handle: '', verified: false, g: W.g }; }
    return x.id;
  });
  const relIds = relMake(rel);
  const sameCh = all.filter(r => PD.ch[r[2]].id === W.cid);
  const subName = s && GN[W.g].subs[s];
  // on topic: catalog videos sharing rare words with this video's title, tags and chapters (Moon 101 -> other Moon videos), first in For you
  const topical = (() => {
    const tokW = t => [...new Set(((t || '').toLowerCase().replace(/['’]s\b/g, '').match(/[a-z0-9]{3,}/g) || []).filter(x => !/^\d+$/.test(x)))];
    const DF = new Map(), TK = all.map(r => { const t = tokW(r[1]); t.forEach(x => DF.set(x, (DF.get(x) || 0) + 1)); return t; });
    const N = all.length + 1, own = new Set(tokW(W.ch)), q = new Map();
    const GEN = new Set('rise fall days part full ultimate complete guide everything explained secret secrets hidden untold real true story stories biggest greatest strange strangest weird bizarre forgotten truth facts things documentary episode season vlog official trailer review reaction minutes hour hours years year 101 basics introduction intro beginner beginners amazing incredible insane crazy simple simply mystery mysteries learn learning'.split(' '));
    const add = (t, w) => tokW(t).forEach(x => { const d = DF.get(x) || 0; if (d && d <= Math.max(40, N * .004) && !own.has(x) && !GEN.has(x)) q.set(x, Math.max(q.get(x) || 0, Math.log(N / (d + 1)) * w)); });
    add(W.t, 1.5); if (W.hasCh) add(W.chapters.map(c => c[1]).join(' '), 1); add((W.tags || []).slice(0, 15).join(' '), .6);
    if (!q.size) return [];
    const sc = [], per = new Map();
    // two shared words make a topic; one word alone ("fresh", "grave") pulled in fish, gimbap and Love Island, so a
    // single word counts only inside this video's own sub-genre
    all.forEach((r, i) => { let s = 0, k = 0; for (const x of TK[i]) { const w = q.get(x); if (w) { s += w; k++; } } const c = PD.ch[r[2]]; if ((k >= 2 && s >= 7) || (k === 1 && s >= 9 && c.g === W.g && (r[6] || c.s) === W.s)) sc.push([s + (PD.ch[r[2]].g === W.g ? 4 : 0) + Math.log10(1 + r[4]) * .3, r]); });
    sc.sort((x, y) => y[0] - x[0]);
    const out = [];
    for (const [, r] of sc) { const c = PD.ch[r[2]].id, n = per.get(c) || 0; if (n >= 2 || (c === W.cid && n >= 1)) continue; per.set(c, n + 1); out.push(r); if (out.length >= 12) break; }
    return take(out, 12);
  })();
  // For you: what YouTube relates to this video first (unchecked channels stay, marked; rejected ones never), then catalog
  // videos on the same topic, then a few from this channel. Popular videos of the genre only fill a short list.
  const fyFill = take(byViews(inS.length >= 8 ? inS : inG).slice(0, 200).sort(() => Math.random() - .5));
  // a mix, not one channel: at most 3 from this video's creator (they have their own "More from" tab) and 2 from any
  // other channel. YouTube's related list for some creators is almost all their own videos.
  const mixCh = ids => { const per = new Map(), out = [], rest = []; for (const id of ids) { const v = VD[id], c = v ? v.cid || v.ch : id, n = per.get(c) || 0; if (n >= (c === W.cid || (v && v.ch === W.ch) ? 3 : 2)) { rest.push(id); continue; } per.set(c, n + 1); out.push(id); } return { out, rest }; };
  const fyMake = rIds => { const base = [...new Set([...rIds.slice(0, 12), ...topical, ...rIds.slice(12), ...take(byNew(sameCh)).slice(0, 4)])]; let { out } = mixCh(base); if (out.length < 30) out = mixCh([...new Set([...out, ...fyFill])]).out; if (out.length < 30) out = [...out, ...window.gtUnMore(out, 30 - out.length)]; return out.slice(0, 40); };
  // Up next never just stops: near the end of any list (not a playlist) it grows from this sub-genre, then the genre,
  // then the genres you follow, at most two videos per channel in each batch
  let unPool = null;
  window.gtUnMore = (have, n = 20) => {
    if (!unPool) { const fg = new Set(SH.gfol || []), sh = l => byViews(l).slice(0, 500).sort(() => Math.random() - .5); const sS = new Set(inS); unPool = [...sh(inS), ...sh(inG.filter(r => !sS.has(r))), ...sh(all.filter(r => PD.ch[r[2]].g !== W.g && fg.has(PD.ch[r[2]].g)))]; }
    const got = new Set(have), per = new Map(), out = [], st = typeof ST === 'object' && ST && ST.hid ? ST : null;
    for (const r of unPool) {
      if (out.length >= n) break;
      const c = PD.ch[r[2]].id, k = per.get(c) || 0;
      if (got.has(r[0]) || k >= 2 || (st && (st.hid.has(r[0]) || st.hidCh.has(c)))) continue;
      const id = addV(r); if (!id) continue;
      got.add(id); per.set(c, k + 1); out.push(id);
    }
    return out;
  };
  const sameChIds = (() => {
    const ids = take(byNew(sameCh));
    const have = new Set(ids);
    const chVids = (lc && Array.isArray(lc.videos) ? lc.videos : []).concat((Array.isArray(rel) ? rel : []).filter(x => x && (x.cid === W.cid || x.ch === W.ch)));
    for (const x of chVids) {
      if (!x || !x.id || x.id === VID0 || have.has(x.id) || watched.has(x.id) || ni.has(x.id)) continue;
      have.add(x.id);
      if (!VD[x.id]) VD[x.id] = { id: x.id, t: x.t || '', ch: x.ch || W.ch, cid: x.cid || W.cid, dur: dur(x.dur || 0), views: x.views || 0, pub: x.pub || pubFromAgo(x.ago) || '', g: W.g, s: W.s, why: 'From ' + W.ch, verdict: W.verdict };
      ids.push(x.id);
      if (ids.length >= 24) break;
    }
    return ids;
  })();
  const L = [
    ['For you', 'For you', fyMake(relIds)],
    ['More from ' + W.ch, (window.GTLang ? GTLang.f('From {}', W.ch.replace(/ with .*/, '')) : 'From ' + W.ch.replace(/ with .*/, '')), sameChIds],
    [subName || '', subName || '', take(byViews(inS).slice(0, 120).sort(() => Math.random() - .5))],
    [GN[W.g].name, GN[W.g].name, take(byViews(inG).slice(0, 200).sort(() => Math.random() - .5))],
    ['New', 'New', take(byNew(inG).filter(r => days(r[5]) <= 21))],
    ['Classics', 'Classics', take(byViews(inG.filter(r => days(r[5]) > 3 * 365)))],
    ['Under 30 min', 'Under 30 min', take(byViews(inG.filter(r => r[3] < 1800)).slice(0, 150).sort(() => Math.random() - .5))],
    ['Long watches', 'Long watches', take(byViews(inG.filter(r => r[3] >= 2700)))],
    ['Deep cuts', 'Deep cuts', take(inG.filter(r => r[4] < 150000 && r[4] > 5000).sort(() => Math.random() - .5))],
    ['Creators you follow', 'Creators you follow', take(byNew(all.filter(r => fol.has(PD.ch[r[2]].id))))],
    ['Something different', 'Something different', take(byViews(all.filter(r => PD.ch[r[2]].g !== W.g && (SH.gfol || []).includes(PD.ch[r[2]].g))).slice(0, 300).sort(() => Math.random() - .5))],
  ].filter(x => x[0] && x[2].length);
  L.forEach(([k, , ids]) => NX[k] = ids);
  GT_CHIPS = L.map(([k, l]) => [k, l]);
  if (!NX['For you']) { NX['For you'] = []; GT_CHIPS.unshift(['For you', 'For you']); }

  // a playlist you started: it plays in order (or reversed, or shuffled) and Up next follows it
  window.GT_Q = null;
  if (LIST0) {
    const sys = { later: ['Watch later', SH.later], fav: ['Liked videos', SH.fav], dl: ['Downloads', (SH.dl || []).map(d => d.id)] };
    let name = '', ids = null, home = false;
    if (sys[LIST0]) [name, ids] = sys[LIST0];
    else { const p = SH.pls.find(x => x.id === LIST0); if (p) { name = p.n; ids = p.v; } }
    if (!ids) { try { const o = JSON.parse(sessionStorage.getItem('gt.q.' + LIST0) || 'null'); if (o) { name = o.n; ids = o.v; home = true; } } catch (e) { /* none */ } }
    if (ids && ids.includes(VID0)) {
      const k2 = 'gt.qo.' + LIST0 + '.' + ORD0;
      let ord = null; try { ord = JSON.parse(sessionStorage.getItem(k2) || 'null'); } catch (e) { /* none */ }
      if (!ord || !ord.includes(VID0) || ord.length !== ids.length || ids.some(x => !ord.includes(x))) {
        ord = ids.slice(); if (ORD0 === 'rev') ord.reverse();
        if (ORD0 === 'shuf') { ord = ord.filter(x => x !== VID0); for (let i = ord.length - 1; i > 0; i--) { const r = Math.floor(Math.random() * (i + 1)); [ord[i], ord[r]] = [ord[r], ord[i]]; } ord.unshift(VID0); }
        try { sessionStorage.setItem(k2, JSON.stringify(ord)); } catch (e) { /* full */ }
      }
      const at = ord.indexOf(VID0);
      ord.forEach(id => {
        if (VD[id]) return;
        if (CV[id]) { addV(CV[id]); return; }
        const x = SH.vx[id]; if (!x) return;
        VD[id] = { t: x.t, ch: x.ch, cid: x.cid, dur: typeof x.dur === 'number' ? dur(x.dur) : (x.dur || ''), pub: x.pub || '', views: x.views || 0, g: x.g || W.g, s: x.s || '', why: '', kind: '' };
        if (!CR[x.cid]) CR[x.cid] = { name: x.ch, av: x.av || '', subs: 0, handle: '', verified: false, g: x.g || W.g };
      });
      const key = 'Playlist: ' + name;
      NX[key] = ord.slice(at + 1).filter(id => VD[id]);
      GT_CHIPS.unshift([key, name]);
      window.GT_Q = { key, list: LIST0, order: ORD0, name, ids: ord, at, href: home ? 'home.html#list/' + LIST0 : 'index.html#pl/' + LIST0 };
    }
  }

  // Genre TV: the channel plays on without end, Up next is what's coming on it
  if (TV0 && TV0.vid === VID0 && GN[TV0.g]) {
    const name = GN[TV0.g].name, key = 'Genre TV: ' + name;
    TV0.ids.forEach(id => { if (!VD[id] && CV[id]) addV(CV[id]); });
    NX[key] = TV0.ids.slice(TV0.at + 1).filter(id => VD[id] && id !== VID0);
    GT_CHIPS.unshift([key, 'Genre TV']);
    window.GT_Q = { key, list: LIST0, order: '', name: name + ' TV', ids: TV0.ids, at: TV0.at, href: 'index.html#g/' + TV0.g, tv: TV0.g, color: GN[TV0.g].color };
  }

  // Home's queue (⋮ Play next, Add to queue): the video on screen leaves it; watch-app.js plays the first of the rest next
  window.gtQV = id => {   // a queued video, known here so it can show as Up next
    if (!VD[id] && CV[id]) addV(CV[id]);
    const x = SH.vx[id]; if (!VD[id] && x && x.t) VD[id] = { t: x.t, ch: x.ch || '', cid: x.cid || '', dur: typeof x.dur === 'number' ? dur(x.dur) : (x.dur || ''), pub: x.pub || '', views: x.views || 0, g: x.g || W.g, s: x.s || '', why: '', kind: '' };
    return !!VD[id];
  };
  if (Array.isArray(SH.q) && SH.q.includes(VID0)) { SH.q = SH.q.filter(id => id !== VID0); shSave(); }

  // remember an outside video so You and History can show it
  if (!cat) SH.vx[W.id] = { id: W.id, t: W.t, cid: W.cid, ch: W.ch, av: W.av, dur: W.dur, views: W.views, pub: W.pub, g: W.g, s: W.s };
  document.title = W.t + ' · genretube';
  const sc = document.createElement('script'); sc.src = 'watch-app.js'; sc.onload = () => { const gs = document.createElement('script'); gs.src = 'watch-gestures.js'; document.body.appendChild(gs); const gx = document.createElement('script'); gx.src = 'watch-extras.js'; gx.onload = () => { const px = document.createElement('script'); px.src = 'paths-watch.js'; px.onload = px.onerror = () => { const sx = document.createElement('script'); sx.src = 'series-watch.js'; document.body.appendChild(sx); }; document.body.appendChild(px); }; document.body.appendChild(gx); }; document.body.appendChild(sc);

  // answers that missed the short wait: put them where they show
  const whenUp = f => { const go = () => (window.gtLate && typeof render === 'function') ? f() : setTimeout(go, 150); go(); };
  window.gtTrWait = !!late.tr;
  // a transcript that comes late: the panel's lines are rebuilt from it, and an open panel shows them
  if (late.tr) trP.then(t => { if (W.cap && String(W.cap).startsWith('t-')) return; CUES = (t && t.cues || []).map(c => [+c[0], +c[1], String(c[2])]); W.trKey = t && t.key; window.gtTrErr = !!(t && t.error && !CUES.length); })
    .finally(() => whenUp(() => { window.gtTrWait = false; if (typeof tgBuild === 'function') { tgBuild(); LM = null; } if (ST.panel === 'transcript') mountPanel('transcript'); }));
  if (late.sb) sbP.then(x => { SBSEG = (Array.isArray(x) ? x : []).map(y => ({ c: y.category, a: y.segment[0], b: y.segment[1] })).filter(y => y.b > y.a); whenUp(() => { if (typeof sbMarks === 'function') sbMarks(); }); });
  daP.then(t => { if (t && t !== W.t) whenUp(() => { W.t0 = W.t; W.t = t; document.title = t + ' · genretube'; document.querySelectorAll('.wt,.ptt,.dtt').forEach(e => { e.textContent = t; }); }); });
  // Settings › Playback › Original video titles: the title as its creator wrote it (only sent while that is on)
  meta.then(x => { const t = x && x.title; if (!t || t === (W.t0 || W.t)) return; if (W.t0) { W.t0 = t; return; }
    whenUp(() => { W.t = t; document.title = t + ' · genretube'; document.querySelectorAll('.wt,.ptt,.dtt').forEach(e => { e.textContent = t; }); }); });
  if (late.rd) ryd.then(x => whenUp(() => { if (x && (x.likes || x.dislikes)) { if (!W.likes) W.likes = +x.likes || 0; W.dislikes = +x.dislikes || 0; const l = document.querySelector('.lk'); if (l) l.outerHTML = lkHTML(); } }));
  window.gtCmWait = late.cm;
  if (late.cm) cmP.then(x => whenUp(() => {
    CM = cmMake(x); window.gtCmWait = false;
    const b = document.getElementById('cmw'); if (b) b.innerHTML = cmBlock();
    // the comments panel may already be open: fill it too
    const pn = document.querySelector('.pn[data-kind="comments"]');
    if (pn) { const pb = pn.querySelector('#pnb'); if (pb) pb.innerHTML = panelBody('comments'); const n = pn.querySelector('.pnh .n'); if (n) n.textContent = CM.count; }
  }));
  if (late.rel) relP.then(x => whenUp(() => { saveCoWatch(x); NX['For you'] = fyMake(relMake(x)); if (ST.chip === 'For you') { const l = document.getElementById('unl'); if (l) l.innerHTML = unList(); } }));
  if (lc0 === LATE && chP) chP.then(ch => whenUp(() => {
    if (!ch || !Array.isArray(ch.videos) || !ch.videos.length) return;
    const key = 'More from ' + W.ch, ids = [];
    for (const x of ch.videos) {
      if (!x || !x.id || x.id === VID0 || watched.has(x.id) || ni.has(x.id)) continue;
      if (!VD[x.id]) VD[x.id] = { id: x.id, t: x.t || '', ch: x.ch || W.ch, cid: x.cid || W.cid, dur: dur(x.dur || 0), views: x.views || 0, pub: x.pub || pubFromAgo(x.ago) || '', g: W.g, s: W.s, why: 'From ' + W.ch, verdict: W.verdict };
      ids.push(x.id);
      if (ids.length >= 24) break;
    }
    if (!ids.length) return;
    NX[key] = ids;
    if (!GT_CHIPS.some(c => c[0] === key)) {
      const label = (window.GTLang ? GTLang.f('From {}', W.ch.replace(/ with .*/, '')) : 'From ' + W.ch.replace(/ with .*/, ''));
      GT_CHIPS.splice(1, 0, [key, label]);
      const unc = document.getElementById('unc');
      if (unc) unc.innerHTML = GT_CHIPS.map(([k, l]) => `<button class="chip" data-chip="${k.replace(/"/g, '&quot;')}" aria-pressed="${ST.chip === k}">${l.replace(/</g, '&lt;')}</button>`).join('');
    }
  }));

  // late data: chapters/likes/heatmap if the full lookup took longer, then the Wikipedia topics for Read
  meta.then(x => { if (x && window.gtLate) window.gtLate(x); });
  j('/api/topics/' + VID0).then(async t => {
    if (!t || !t.main || !t.topics || !t.topics.length) { window.gtTopics && window.gtTopics(null); return; }
    // the row shows as soon as the topics are known; the main article loads behind it
    const go = () => window.gtTopics ? window.gtTopics(t) : setTimeout(go, 200); go();
    try { const a = await j('/api/wiki/page?t=' + encodeURIComponent(t.main)); if (a && a.html) { RA[a.title || t.main] = a; RA[t.main] = a; } } catch (e) { /* opens on demand */ }
  }).catch(() => { const go = () => window.gtTopics ? window.gtTopics(null) : setTimeout(go, 200); go(); });
})();
