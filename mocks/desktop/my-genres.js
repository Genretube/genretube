/* genretube for Windows: genres you make yourself, and your own sub-genres inside ours (genres.html).
   The phone's gt-my.js, drawn for the desktop: the same shapes (store.js GS.own, mirrored into gt.app.v1 so the phone code
   that builds Home and Feed sees them), the same rules for suggestions and the same words.
     #my/<id>[/<sub>]   your genre        #mye/<id>   its creators (also for a sub-genre of yours)
     #myo/<id>          organise          #<genre>/<id>   your sub-genre inside one of ours
   Any YouTube creator can go in; one that fails the slop check keeps its "Likely slop" mark.
   Opened as a file (the recorded board) nothing is asked: it works on the board's own creators and videos. */
const MG = (() => {
  const COLS = ['#5B3A8C', '#7A2F4A', '#2F5D8A', '#1F7A72', '#8A6A1F', '#B4532F', '#3D4FA0', '#4C7A2F'];
  const UC = /^UC[\w-]{22}$/, PEN = 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4', DOTS = 'M6 12h.01M12 12h.01M18 12h.01', BIN = 'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13', GRIP = 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01', SPARK = 'M10 3.5l1.6 4.9 4.9 1.6-4.9 1.6L10 16.5l-1.6-4.9L3.5 10l4.9-1.6zM17.5 14l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z';
  const nid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const own = () => GS.own();
  const myG = id => own().my.find(x => x.id === id), cuG = id => own().custom.find(x => x.id === id);
  const hue = c => lift(/^#[0-9a-f]{6}$/i.test(c || '') ? c : COLS[0]);
  const words = q => String(q || '').toLowerCase().split(/[^\p{L}\p{N}']+/u).filter(Boolean);
  const wre = w => new RegExp('(^|[^\\p{L}\\p{N}])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'iu');
  const fN = n => typeof n === 'string' ? n : !n ? '' : n >= 1e9 ? (n / 1e9).toFixed(1).replace('.0', '') + 'B' : n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace('.0', '') + 'M' : n >= 1e3 ? (n >= 1e4 ? Math.round(n / 1e3) : (n / 1e3).toFixed(1).replace('.0', '')) + 'K' : '' + n;
  const short = c => c.n.replace(/\s+(Channel|TV|Official)$/i, '');
  let self = 0;   // a change made here: no need to draw it again when the store says so
  const save = () => { self++; GS.setOwn(own()); self--; };
  const put = (id, c, on) => { self++; GS.ownPut(id, c, on); self--; };

  /* ---------- creators: yours, the catalog's, and the ones YouTube finds ---------- */
  const C = {}; let CAT = null, catP = null;
  // the catalog (gt-data.js, the phone's own); the board has the genre pages' creators
  const boardCat = () => { const m = {}, add = (id, g, s) => { if (CR[id] && !m[id]) m[id] = { id, n: CR[id].n, su: CR[id].su, av: CR[id].av ? `img/av/${id}.webp` : '', g, s, v: 'p' }; };
    D.gx.genres.forEach(g => { g.subs.forEach(s => s.v.forEach(v => add(v.cid, g.id, s.id))); g.top.forEach(id => add(id, g.id, '')); }); return m; };
  function cat() {
    if (CAT) return Promise.resolve(); if (!LIVE) { CAT = boardCat(); return Promise.resolve(); }
    return catP || (catP = new Promise((ok, no) => { if (typeof PD !== 'undefined') return ok(); const s = document.createElement('script'); s.src = 'gt-data.js'; s.onload = ok; s.onerror = no; document.body.appendChild(s); })
      .then(() => { CAT = {}; PD.ch.forEach(c => { CAT[c.id] = c; }); for (const k in C) if (CAT[k]) delete C[k]; paint(); }).catch(() => { catP = null; }));
  }
  function cr(id) {
    if (C[id]) return C[id];
    const k = (CAT || {})[id], o = own().mych[id], f = k || o ? null : GS.follows().find(x => x.id === id) || (CR[id] ? { n: CR[id].n, av: CR[id].av ? `img/av/${id}.webp` : '', su: CR[id].su } : null), s = k || o || f; if (!s) return null;
    const c = { id, n: s.n || 'Channel', h: s.h || '', av: s.av || '', su: s.su || 0, g: s.g || '', s: s.s || '', v: s.v || 'u', vd: s.vd || '', cat: !!k }; if (!k && !o) return c; return C[id] = c;
  }
  // a creator from a search or a "channels like this one" answer, with what the slop check already knows
  function mk(x) { let c = cr(x.id); if (!c || !C[x.id]) c = C[x.id] = Object.assign({ id: x.id, n: '', h: '', av: '', su: 0, g: '', s: '', v: 'u', vd: '', cat: false }, c || {});
    c.n = c.n && c.n !== 'Channel' ? c.n : String(x.name || x.n || '').replace(/\s+/g, ' ').trim() || 'Channel'; c.h = c.h || x.handle || ''; c.su = c.su || x.subs || 0; c.av = c.av || x.av || x.thumb || '';
    if (c.v === 'u' && x.check && x.check.verdict) { c.v = x.check.verdict === 'passed' ? 'p' : 'r'; c.vd = x.check.verdict; if (!c.g && X[x.check.g] && x.check.g_sure !== false) { c.g = x.check.g; c.s = x.check.s || ''; } } return c; }
  const muted0 = id => !!hid().c[id];
  const face = (c, cls = '') => c.av ? `<img class="mgf ${cls}" src="${esc(c.av.replace(/=s\d+-/, '=s176-'))}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.onerror=null;this.style.visibility='hidden'">` : `<span class="mgf ${cls}">${esc((c.n || '?')[0])}</span>`;
  // slop checks for creators from outside the catalog, two at a time
  const KQ = []; let kn = 0;
  function check(c) { if (!LIVE || !c || c.v !== 'u' || KQ.includes(c.id) || !UC.test(c.id)) return; KQ.push(c.id); kpump(); }
  function kpump() { while (kn < 2 && KQ.length) { const id = KQ.shift(), c = C[id]; if (!c || c.v !== 'u') continue; kn++;
    fetch('/api/check?c=' + encodeURIComponent(id)).then(r => r.json()).then(d => { if (!d || !d.rules) return; mk({ id, check: d }); const o = own().mych[id]; if (o) { o.v = c.v; o.vd = c.vd; o.g = c.g; o.s = c.s; save(); } paint(); }).catch(() => { }).finally(() => { kn--; kpump(); }); } }
  // YouTube's "channels like this one", and a search for any creator
  const SIM = {}, SR = {};
  function sim(id) { if (SIM[id]) return SIM[id]; const o = SIM[id] = { st: LIVE && UC.test(id) ? 'loading' : 'ok', l: [] }; if (o.st === 'ok') return o;
    fetch('/api/similar/' + id).then(r => r.json()).then(d => { if (!d || d.error) throw 0; o.l = (d.channels || []).filter(x => UC.test(x.id || '') && x.id !== id && !muted0(x.id)).map(mk); o.st = 'ok'; }).catch(() => { o.st = 'err'; }).finally(paint); return o; }
  function find(q) { const k = q.toLowerCase(); if (SR[k]) return SR[k]; const o = SR[k] = { st: LIVE ? 'loading' : 'ok', l: [] }; if (!LIVE) return o;
    fetch('/api/csearch?q=' + encodeURIComponent(q)).then(r => r.json()).then(d => { o.l = (Array.isArray(d) ? d : []).filter(x => UC.test(x.id || '')).map(mk); o.st = 'ok'; }).catch(() => { o.st = 'err'; delete SR[k]; }).finally(paint); return o; }

  /* ---------- videos: the catalog's, plus each creator's newest uploads ---------- */
  const FD = {}, CV = {};
  function feed(cs) { const ids = cs.filter(id => UC.test(id)).sort(), k = ids.join(); if (!LIVE || !k) return { st: 'ok', l: [] }; if (FD[k]) return FD[k];
    const o = FD[k] = { st: 'loading', l: [] };
    fetch('/api/feed?ids=' + ids.slice(0, 150).join(',')).then(r => r.json()).then(l => { const today = new Date().toISOString().slice(0, 10);
      o.l = (Array.isArray(l) ? l : []).filter(x => x && x.id && !x.short && x.cid).map(x => ({ id: x.id, t: x.t || '', ch: x.ch || '', cid: x.cid, dur: '', views: x.views || 0, pub: String(x.pub || '').slice(0, 10) || today, live: 1 })); o.st = 'ok'; }).catch(() => { o.st = 'err'; }).finally(paint); return o; }
  function catVids(cs) { const k = (CAT ? '1' : '0') + cs.slice().sort().join(); if (CV[k]) return CV[k]; const set = new Set(cs), out = [];
    if (!LIVE) D.gx.genres.forEach(g => g.new.concat(...g.subs.map(s => s.v)).forEach(v => { if (set.has(v.cid)) out.push(v); }));
    else if (CAT) PD.v.forEach(r => { const c = PD.ch[r[2]]; if (c && set.has(c.id)) out.push({ id: r[0], t: r[1], ch: c.n, cid: c.id, dur: r[3] ? clock(r[3]) : '', views: r[4] || 0, pub: r[5] || '', live: 1 }); });
    return CV[k] = out; }
  function vids(cs, w) { const rs = words(w).map(wre), h = hid(), seen = new Set(), out = [];
    const take = v => { if (seen.has(v.id) || h.v[v.id] || h.c[v.cid] || muted(v.t) || (rs.length && !rs.some(r => r.test(v.t)))) return; seen.add(v.id); if (!VID[v.id]) VID[v.id] = v; out.push(v); };
    catVids(cs).forEach(take); feed(cs).l.forEach(take); return out.sort((a, b) => (b.pub || '').localeCompare(a.pub || '')); }
  const vcard = v => { let h = gcard(v); if (!v.dur) h = h.replace('<span class="du"></span>', ''); const c = cr(v.cid); return c && c.v === 'r' ? h.replace('<span class="ch">', '<span class="mgsl">Likely slop</span><span class="ch">') : h; };
  const best = l => l.slice(0, 12).reduce((a, v) => !a || (v.views || 0) > (a.views || 0) ? v : a, null);
  const pic = (id, big) => LIVE ? YI(id) + (big ? 'hq720.jpg' : 'mqdefault.jpg') : `img/gx/${id}.webp`;

  /* ---------- the list on the Genres page ---------- */
  function rows() {
    return own().my.map(m => { const a = m.art, c0 = m.cs.map(cr).find(c => c && c.av);
      return `<a class="gr" href="#my/${m.id}" data-my="${m.id}" style="--c:${hue(m.c)}"><span class="ga${a ? '' : ' mgn'}">${a ? `<img src="${pic(a)}" alt="">` : c0 ? `<img src="${esc(c0.av)}" alt="" referrerpolicy="no-referrer">` : ''}</span>
      <span class="gt"><b>${esc(m.n)}</b><small>${plural(m.cs.length, 'creator')}${m.subs.length ? ' · ' + plural(m.subs.length, 'sub-genre') : ''}</small></span>
      <button class="gadd mgdot" data-mg="menu" data-id="${m.id}" aria-label="More">${I(DOTS)}</button></a>`; }).join('');
  }
  const chips = gid => own().custom.filter(x => x.g === gid).map(x => `<button class="chip" data-mg="go" data-id="${gid}/${x.id}">${esc(x.n)}<span class="n">Yours</span></button>`).join('');

  /* ---------- which page a #hash is ---------- */
  function at(h) {
    const p = String(h || '').split('/'); let m;
    if (/^(my|mye|myo)$/.test(p[0])) { const t = myG(p[1]) || (p[0] === 'mye' ? cuG(p[1]) : null); if (!t) return null; const s = p[2] && p[0] === 'my' ? t.subs.find(x => x.id === p[2]) : null; return p[2] && p[0] === 'my' && !s ? null : { k: p[0], id: p[1], t, s, mine: !!myG(p[1]) }; }
    return X[p[0]] && p[1] && (m = cuG(p[1])) && m.g === p[0] ? { k: 'sub', id: p[1], t: m, mine: false } : null;
  }
  const here = () => at(location.hash.slice(1));
  const html = p => (cat(), p.k === 'mye') ? pick(p) : p.k === 'myo' ? org(p) : page(p);

  /* ---------- your genre's page, and your sub-genre's ---------- */
  let more = 0, sort = 'new';
  function list(p) { const t = p.s || p.t, l = vids(t.cs, t.w);
    return p.k !== 'sub' || sort === 'new' ? l : l.slice().sort(sort === 'pop' ? (a, b) => b.views - a.views : (a, b) => (sort === 'short' ? 1 : -1) * ((a.dur ? secs(a.dur) : sort === 'short' ? 1e9 : 0) - (b.dur ? secs(b.dur) : sort === 'short' ? 1e9 : 0))); }
  function stats(p) { const t = p.s || p.t;
    return `<b>Yours</b><span>·</span>` + (p.k === 'sub' ? `<span>${plural(t.cs.length, 'creator')} you picked</span>${t.w ? `<span>·</span><span>only titles with “${esc(t.w)}”</span>` : ''}` : `<span>${plural(p.t.cs.length, 'creator')}</span>${p.t.subs.length ? `<span>·</span><span>${plural(p.t.subs.length, 'sub-genre')}</span>` : ''}`); }
  function body(p) {
    const t = p.s || p.t, cs = t.cs.map(cr).filter(Boolean), l = list(p), n = more ? l.length : 24, busy = feed(t.cs).st === 'loading' || (LIVE && !CAT && !!catP);
    const who = cs.length ? sec('', 'Creators', '', `<div class="cs">${cs.map(c => `<a class="ca${c.v === 'r' ? ' slop' : ''}" href="following.html#c/${c.id}" data-cr="${c.id}" title="${esc(c.n)}">${face(c)}<b>${esc(c.n)}</b></a>`).join('')}</div>`, { all: false }) : '';
    const tools = p.k === 'sub' ? `<div class="tools"><div class="chips" id="mgsort"><span class="pl"></span>${[['new', 'Newest'], ['pop', 'Popular'], ['short', 'Shortest'], ['long', 'Longest']].map(([k, w]) => `<button class="chip" data-mg="sort" data-id="${k}" aria-pressed="${sort === k}">${w}</button>`).join('')}</div></div>` : '';
    return who + others(p) + (l.length ? `<section class="sh rv"><header><div><h2>Videos</h2><span class="sub">${plural(l.length, 'video')}${spin(busy)}</span></div>${tools}</header><div class="mgv">${l.slice(0, n).map(vcard).join('')}</div>${l.length > n ? `<div class="mgmore"><button class="b2" data-mg="more">Show ${l.length - n} more</button></div>` : ''}</section>`
      : busy ? '<p class="phw"><span class="spin"></span></p>'
      : `<div class="mge0"><b>${!cs.length ? 'No creators yet' : p.k === 'sub' && t.w ? 'No videos match' : 'No videos yet'}</b>${cs.length ? `<p>${p.k === 'sub' && t.w ? 'Add creators or loosen the words.' : 'Their newest videos show up here.'}</p>` : `<a class="b1" href="#mye/${p.id}">${I(P.plus)}Add creators</a>`}</div>`);
  }
  // what people with a genre like yours added (desk-share.js): under your creators
  function others(p) { if (p.k !== 'my' || p.s) return ''; const l = GShare.like(p.id), n = allO ? l.length : 6; if (!l.length) return '';
    return `<section class="sh rv"><header><div><h2>Others also added</h2><span class="sub">${plural(l.length, 'creator')}</span></div></header><div class="mgl oth">${l.slice(0, n).map(({ c, k }) => `<div class="mgr" data-cid="${c.id}"><a class="mga" href="following.html#c/${c.id}" tabindex="-1">${face(c)}</a><span class="gt"><b>${esc(c.n)}</b><small>${GShare.ppl(k)} added this</small></span><button class="mgx" data-mg="shnot" data-id="${c.id}" aria-label="Don’t suggest ${esc(c.n)}" data-tip="Don’t suggest">${I(P.x)}</button><button class="mgt" data-mg="shput" data-id="${c.id}" aria-pressed="false" aria-label="Add ${esc(c.n)}">${I(P.plus)}${I(P.check)}</button></div>`).join('')}</div>${l.length > n ? '<div class="mgmore"><button class="b2" data-mg="shall">Show all</button></div>' : ''}</section>`; }
  let drawn = '', allO = 0;
  function page(p) {
    const t = p.t, g = p.k === 'sub' ? X[t.g] : null, c = g ? col(t.g) : hue(t.c), a = g ? '' : t.art || (best(list(p)) || {}).id;
    const src = g ? `img/gh/${t.g}.webp` : a ? pic(a, 1) : '';
    const acts = g ? `<a class="b1 mgi" href="#mye/${p.id}">${I(PEN)}Edit</a><button class="b2" data-mg="del" data-id="${p.id}">${I(BIN)}Delete</button>`
      : `<a class="b1 mgi" href="#mye/${p.id}">${I(P.plus)}Add creators</a><a class="b2" href="#myo/${p.id}">${I(P.lists)}Organise</a><button class="b2${t.home !== 0 ? ' done' : ''}" data-mg="home" data-id="${p.id}">${I(t.home !== 0 ? P.check : P.home)}${t.home !== 0 ? 'On Home' : 'Add to Home'}</button><button class="b2 mgb" data-mg="menu" data-id="${p.id}" aria-label="More">${I(DOTS)}</button>`;
    const bar = g ? '' : `<div class="gbar" id="gbar"><div class="chips" id="chips"><span class="pl"></span><button class="chip" data-mg="go" data-id="my/${p.id}" aria-pressed="${!p.s}">All</button>${t.subs.map(s => `<button class="chip" data-mg="go" data-id="my/${p.id}/${s.id}" aria-pressed="${p.s === s}">${esc(s.n)}<span class="n">${s.cs.length}</span></button>`).join('')}<button class="chip add" data-mg="subnew" data-id="${p.id}">${I(P.plus)}Sub-genre</button></div></div>`;
    return `<div class="gd mg" data-own="${p.id}"><div class="gh" id="gh" style="--c:${c}"><div class="ghv" id="ghv">${src ? `<img src="${src}" alt=""${LIVE && !g ? ` onerror="this.onerror=null;this.src='${YI(a)}hqdefault.jpg'"` : ''}>` : ''}</div><div class="glow"></div>
      <div class="ghc">${g ? `<a class="mgc" href="#${t.g}">${esc(g.n)}</a>` : ''}<h1>${esc(t.n)}</h1><div class="st" id="gst">${stats(p)}</div><div class="acts">${acts}</div></div></div>${bar}<div id="mgb">${drawn = body(p)}</div></div>`;
  }

  /* ---------- picking creators ---------- */
  let q = '', L = null, want = false, waitAt = 0, seen = new Set(), pt = 0;
  const place = (c, t) => c.g && X[c.g] ? (s => c.g === t.from && s ? s.n : X[c.g].n + (s ? ' › ' + s.n : ''))(X[c.g].subs.find(x => x.id === c.s)) : '';
  function pickRow(c, t, why) { const on = t.cs.includes(c.id), sl = c.v === 'r';
    const meta = [sl ? '<em>Likely slop</em>' : '', why, fN(c.su) ? fN(c.su) + ' subscribers' : '', why || sl ? '' : esc(c.cat ? place(c, t) : '')].filter(Boolean).join(' · ');
    return `<div class="mgr" data-cid="${c.id}"><a class="mga" href="following.html#c/${c.id}" tabindex="-1">${face(c)}</a><span class="gt"><b>${esc(c.n)}</b><small>${meta || '&nbsp;'}</small></span><button class="mgt" data-mg="tog" data-id="${c.id}" aria-pressed="${on}" aria-label="${on ? 'Remove' : 'Add'} ${esc(c.n)}">${I(P.plus)}${I(P.check)}</button></div>`; }
  function picked(t, sub) { const cs = t.cs.map(cr).filter(Boolean);
    return cs.length ? `<div class="mgps">${cs.slice().reverse().map(c => `<button class="mgp" data-mg="rm" data-id="${c.id}" aria-label="Remove ${esc(c.n)}" data-tip="Remove"><span>${face(c)}<i>${I(P.x)}</i></span><b>${esc(short(c))}</b></button>`).join('')}</div>` : `<p class="mgp0">${sub ? 'Pick creators for this sub-genre.' : 'Add creators. Suggestions follow from your picks.'}</p>`; }
  // suggestions, by the phone's rules: how many of your picks each one is like (YouTube's "channels like this one"), then
  // the catalog's creators in the same sub-genre as a pick; only your real picks count
  function sugs(t) {
    const ps = t.cs.map(cr).filter(Boolean), sc = {}, by = {}, no = new Set(t.cs); let busy = LIVE && !CAT && !!catP; const all = Object.values(CAT || {}).filter(c => c.v === 'p' && !muted0(c.id));
    const side = (c, p) => { const a = (c.n || '').toLowerCase(), b = short(p).toLowerCase(); return (b.length > 3 && a.includes(b)) || / - topic$|\btop videos\b|\bclips\b|\bhighlights\b|\bfan ?page\b/i.test(c.n || ''); };
    const add = (c, w, p) => { if (!c || no.has(c.id) || c.id === p.id || muted0(c.id) || side(c, p)) return; sc[c.id] = (sc[c.id] || 0) + w; (by[c.id] = by[c.id] || new Set()).add(short(p)); };
    ps.slice(-15).forEach(p => { const o = sim(p.id), n = o.l.length || 1; if (o.st === 'loading') busy = true; o.l.forEach((c, i) => add(c, 1 + .4 * (1 - i / n), p));
      if (p.g && p.s) all.filter(c => c.g === p.g && c.s === p.s).sort((a, b) => b.su - a.su).slice(0, 6).forEach(c => add(c, .3, p)); });
    if (!ps.length && X[t.from]) all.filter(c => c.g === t.from).sort((a, b) => b.su - a.su).slice(0, 30).forEach((c, i) => { sc[c.id] = 1 - i * .001; });
    for (const id in sc) { const c = cr(id); sc[id] *= c.v === 'p' ? 1.2 : c.v === 'r' ? .6 : 1; if (c.cat && t.from && c.g === t.from) sc[id] += .15; }
    const oth = new Map(GShare.like(t.id).slice(0, 5).map(x => [x.c.id, x.k]));
    const why = id => { const w = [...(by[id] || [])]; return oth.has(id) ? GShare.ppl(oth.get(id)) + ' added this' : !w.length ? '' : w.length === 1 ? `Like ${esc(w[0])}` : w.length === 2 ? `Like ${esc(w[0])} and ${esc(w[1])}` : `Like ${w.length} of your picks`; };
    // the list is on screen already when they come in: on top, once
    const nw = L && L.for === t.id && !want ? [...oth.keys()].filter(x => !/added this$/.test(L.why[x] || '') && !seen.has(x)) : []; if (nw.length) { L.ids = [...nw, ...L.ids.filter(x => !nw.includes(x))].slice(0, 18); nw.forEach(x => { L.why[x] = why(x); }); }
    return { busy, why, n: ps.length, all: [...oth.keys(), ...Object.keys(sc).filter(x => !oth.has(x)).sort((a, b) => sc[b] - sc[a] || (+(cr(b).su) || 0) - (+(cr(a).su) || 0))] };
  }
  // the list on screen is made again only on Refresh, when there is none yet, or when the first pick comes in
  function sugList(t) { const s = sugs(t); let wait = false;
    if (!L || L.for !== t.id || want || (L.n === 0 && s.n > 0) || (!L.ids.length && s.all.length)) {
      if (s.busy && Date.now() - (waitAt || (waitAt = Date.now())) < 6000) wait = true;
      else { if (!want) seen.clear(); let ids = s.all.filter(x => !seen.has(x)).slice(0, 18); if (ids.length < 18) { seen.clear(); ids = ids.concat(s.all.filter(x => !ids.includes(x)).slice(0, 18 - ids.length)); }
        L = { for: t.id, n: s.n, ids, why: Object.fromEntries(ids.map(id => [id, s.why(id)])) }; want = false; waitAt = 0; } }
    if (wait) later(); return { wait, l: L && L.for === t.id ? L.ids.map(cr).filter(Boolean) : [] }; }
  function results(t) {
    const w = q.trim();
    if (w.length >= 2) { const rs = words(w).map(wre), loc = Object.values(CAT || {}).filter(c => rs.every(r => r.test(c.n)) && !muted0(c.id)).sort((a, b) => (b.v === 'p') - (a.v === 'p') || b.su - a.su).slice(0, LIVE ? 4 : 18).map(c => cr(c.id)), ids = new Set(loc.map(c => c.id)), o = find(w), l = loc.concat(o.l.filter(c => !ids.has(c.id) && !muted0(c.id)));
      const wait = o.st === 'loading' ? '<p class="mgw"><span class="spin"></span>Searching YouTube…</p>' : '';
      return l.length ? `<div class="mgl">${l.map(c => pickRow(c, t, '')).join('')}</div>${wait}` : wait || `<p class="mgno">No creators found for “${esc(w)}”.</p>`; }
    const s = sugList(t), ps = t.cs.length;
    return `<div class="mgsh"><h3>${ps ? 'These might fit too' : X[t.from] ? `Popular in ${esc(X[t.from].n)}` : 'Start with a search'}</h3>${ps ? '<button class="all" data-mg="ref">Refresh</button>' : ''}</div>${s.wait ? '<p class="mgw"><span class="spin"></span>Finding creators like your picks…</p>' : ''}
      ${s.l.length ? `<div class="mgl">${s.l.map(c => pickRow(c, t, L.why[c.id] || '')).join('')}</div>` : s.wait ? '' : `<p class="mgno">${ps ? 'Nothing new to suggest. Try a search.' : 'Search for a creator you like and the suggestions start.'}</p>`}`;
  }
  function pick(p) { const t = p.t, sub = !p.mine;
    return `<div class="gix mge" style="--c:${sub ? col(t.g) : hue(t.c)}"><header><div><p>${sub ? `Your sub-genre in ${esc(X[t.g].n)}` : 'Your genre'}</p><h1>${esc(t.n)}<button data-mg="ren" data-id="${p.id}" aria-label="Rename" data-tip="Rename">${I(PEN)}</button></h1></div><button class="b1 mgi" data-mg="done" data-id="${p.id}">Done</button></header>
      <div id="mgpk">${picked(t, sub)}</div>
      <label class="mgq">${I(P.search)}<input id="mgq" value="${esc(q)}" placeholder="Search any YouTube creator" autocomplete="off" spellcheck="false"></label>
      ${sub ? `<label class="mgq mgw2"><span>Only videos about…</span><input id="mgwd" value="${esc(t.w || '')}" placeholder="roman, rome, empire" autocomplete="off"></label><p class="mgnote">Any word counts. Empty takes every video from these creators.</p>` : ''}
      <div id="mgrs">${results(t)}</div></div>`; }

  /* ---------- organise: sub-genres, and which creators go where ---------- */
  function org(p) { const m = p.t, inS = new Set(m.subs.flatMap(s => s.cs)), loose = m.cs.filter(c => !inS.has(c));
    const row = id => { const c = cr(id); return c ? `<div class="mgo" draggable="true" data-cid="${id}">${I(GRIP, 'i mgh')}${face(c)}<span class="gt"><b>${esc(c.n)}</b>${c.v === 'r' ? '<small><em>Likely slop</em></small>' : ''}</span><button data-mg="move" data-id="${id}">Move</button></div>` : ''; };
    const grp = (s, cs) => `<section class="mgg" data-sid="${s ? s.id : ''}"><header><h3>${s ? esc(s.n) : 'Not sorted'}</h3><span>${cs.length}</span>${s && s.w ? `<i>${esc(s.w)}</i>` : ''}${s ? `<button data-mg="subm" data-id="${s.id}" aria-label="More">${I(DOTS)}</button>` : ''}</header>${cs.map(row).join('') || `<p class="mgdp">${s ? 'Drag creators here, or click Move' : 'Everyone is sorted'}</p>`}</section>`;
    return `<div class="gix mge" style="--c:${hue(m.c)}"><header><div><p>${esc(m.n)}</p><h1>Organise</h1></div><button class="b2" data-mg="subnew" data-id="${p.id}">${I(P.plus)}Sub-genre</button><a class="b1 mgi" href="#my/${p.id}" data-mg="odone" data-id="${p.id}">Done</a></header>
      ${m.cs.length ? `<div class="mggs">${m.subs.map(s => grp(s, s.cs)).join('')}${grp(null, loose)}</div>` : `<div class="mge0"><b>No creators yet</b><a class="b1" href="#mye/${p.id}">${I(P.plus)}Add creators</a></div>`}</div>`; }
  function moveTo(m, cid, sid) { m.subs.forEach(s => { s.cs = s.cs.filter(x => x !== cid); }); const s = m.subs.find(x => x.id === sid); if (s) s.cs.push(cid); save(); }

  /* ---------- drawing ---------- */
  // the whole page again, where you were
  function redraw() { const p = here(); if (!p) return; const y = main.scrollTop; view.innerHTML = html(p); wire(true); main.scrollTop = y; }
  function wire(quick) { const p = here(); if (!p) return; const im = $('#ghv img'); if (im) { const on = () => im.classList.add('on'); quick ? on() : im.complete ? requestAnimationFrame(on) : im.addEventListener('load', on, { once: true }); }
    settle(quick); const b0 = $('#mgb'), c = $('#chips'); if (b0) b0._h = drawn; if (c) { placePill(c, true); chipFade(); c.addEventListener('scroll', chipFade, { passive: true }); } spy(); keepArt(p); if (!quick && p.k === 'mye' && !p.t.cs.length) setTimeout(() => { const i = $('#mgq'); if (i) i.focus(); }, 260); }
  function settle(quick) { $$('.gd .rv').forEach(s => quick ? s.classList.add('seen') : io.observe(s)); $$('.gd .cs').forEach(r => { r.addEventListener('scroll', () => arrowsState(r), { passive: true }); arrowsState(r); }); const o = $('#mgsort'); if (o) placePill(o, true); }
  // the picture of a genre: the most watched of its newest videos, kept so the list has it at once
  function keepArt(p) { if (!p.mine) return; const b = best(vids(p.t.cs)); if (b && p.t.art !== b.id) { p.t.art = b.id; save(); if (p.k === 'my' && !$('#ghv img')) { $('#ghv').innerHTML = `<img class="on" src="${pic(b.id, 1)}" alt="">`; } } }
  // answers that came in: only what changed, so typing and scrolling are never interrupted
  let sg = '';
  function paint() { clearTimeout(pt); pt = 0; const p = here(); if (!p) { if (cur === '') $$('.gr[data-my]').length && idx(); return; }
    if (p.k === 'mye') { const r = $('#mgrs'), h = results(p.t); if (r && h !== sg) { sg = h; r.innerHTML = h; } const k = $('#mgpk'), a = picked(p.t, !p.mine); if (k && k._h !== a) { k._h = a; k.innerHTML = a; } return; }
    if (p.k === 'myo') return; const b = $('#mgb'), h = body(p); if (b && b._h !== h) { b._h = h; const cs = $('.cs', b), x = cs ? cs.scrollLeft : 0, y = main.scrollTop; b.innerHTML = h; settle(true); const n = $('.cs', b); if (n) { n.style.scrollBehavior = 'auto'; n.scrollLeft = x; n.style.scrollBehavior = ''; } main.scrollTop = y; } keepArt(p); }
  const later = () => { if (!pt) pt = setTimeout(paint, 700); };
  const idx = () => { const y = main.scrollTop; view.innerHTML = index(); main.scrollTop = y; };

  /* ---------- small windows: a menu with a question, a name ---------- */
  const spot = el => { const r = el.getBoundingClientRect(); return [r.left, r.bottom + 6]; };
  const menu = (h, el, fn) => { const [x, y] = spot(el); setTimeout(() => openMenu(h, x, y, fn), 0); };
  const ask = (t, s, go, xy, fn) => setTimeout(() => openMenu(`<div class="mcf"><b>${t}</b><p>${s}</p></div><div class="mcfb"><button data-a="no">Cancel</button><button class="go" data-a="yes">${go}</button></div>`, xy[0], xy[1], a => { if (a === 'yes') fn(); }), 0);
  const nameAt = (el, o) => namePop('n', el, o);   // genres.html's own popover, for a rename and a sub-genre's name
  function del(id, xy) { const o = own(), m = myG(id), l = m ? o.my : o.custom, i = l.findIndex(x => x.id === id), x = l[i]; if (!x) return;
    ask(`Delete “${esc(x.n)}”?`, m ? 'Only your genre goes. The creators stay on YouTube and anywhere else you put them.' : 'Only your sub-genre goes. The creators and videos stay.', 'Delete', xy, () => {
      l.splice(i, 1); save(); const to = m ? '' : x.g; if (cur === '') idx(); else location.hash = to;
      snack(`Deleted “${x.n}”`, () => { l.splice(i, 0, x); save(); if (cur === '') idx(); else if (cur === x.g) location.hash = x.g + '/' + x.id; }); }); }
  function create(o) { const cs = o.c && o.c.id ? [o.c] : []; let id; const S = own();
    if (o.kind === 's') { id = nid('u'); S.custom.push({ id, g: o.g, n: o.n, cs: [], w: '' }); } else { id = nid('m'); S.my.push({ id, n: o.n, c: o.col || COLS[S.my.length % COLS.length], cs: [], subs: [], from: o.from || '', home: 1, at: Date.now() }); }
    save(); cs.forEach(c => { C[c.id] = C[c.id] || Object.assign({ h: '', su: 0, g: '', s: '', v: 'u', vd: '' }, c); put(id, C[c.id], true); check(C[c.id]); }); q = ''; L = null; location.hash = 'mye/' + id; }
  const swap = to => { if (from === to && history.length > 1) history.back(); else { history.replaceState(null, '', '#' + to); route(); } };   // Done leaves no picker behind for Back
  let from = '', at0 = '';

  const A = {
    go(el, id) { more = 0; location.hash = id; },
    more() { more = 1; paint(); }, shall() { allO = 1; paint(); },
    shput(el, id) { const p = here(), c = cr(id); if (!p || !c || p.t.cs.includes(id)) return; C[id] = c; el.setAttribute('aria-pressed', 'true');
      setTimeout(() => { GShare.quiet(() => put(p.id, c, true)); check(c); paint(); snack(`Added to ${p.t.n}`, () => { put(p.id, { id }, false); paint(); }); }, 320); },
    shnot(el, id) { const p = here(); if (!p) return; GShare.never(id, p.id); paint(); }, sort(el, k) { sort = k; paint(); },
    tog(el, id) { const p = here(), c = cr(id); if (!p || !c) return; C[id] = c; const on = !p.t.cs.includes(id); put(p.id, c, on); if (on) { check(c); sim(id); }
      $$(`#mgrs [data-mg=tog][data-id="${id}"]`).forEach(b => { b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', (on ? 'Remove ' : 'Add ') + c.n); }); const k = $('#mgpk'); if (k) { k._h = picked(p.t, !p.mine); k.innerHTML = k._h; } sg = ''; if (!q.trim()) setTimeout(paint, 450); },
    rm(el, id) { const p = here(); if (!p) return; put(p.id, { id }, false); paint(); $$(`#mgrs [data-mg=tog][data-id="${id}"]`).forEach(b => b.setAttribute('aria-pressed', false)); },
    ref() { const p = here(); if (!p) return; ((L && L.ids) || []).forEach(x => seen.add(x)); want = true; waitAt = 0; paint(); },
    done(el, id) { const m = myG(id), c = cuG(id), t = m || c; if (!t) return; q = ''; L = null;
      if (m && !m.cs.length) { const o = own(); o.my = o.my.filter(x => x !== m); save(); swap(''); snack(`“${m.n}” needs a creator, so it wasn’t kept`); return; }
      swap(m ? 'my/' + id : c.g + '/' + id); },
    odone(el, id) { swap('my/' + id); },
    ren(el, id) { const t = myG(id) || cuG(id); if (t) nameAt(el, { h: 'Rename', v: t.n, go: 'Save', fn: n => { t.n = n; save(); cur === '' ? idx() : redraw(); } }); },
    home(el, id) { const m = myG(id); if (!m) return; m.home = m.home === 0 ? 1 : 0; save(); redraw(); snack(m.home ? 'It’s on your Home' : 'Off your Home'); },
    menu(el, id) { const m = myG(id); if (!m) return; const r = el.getBoundingClientRect(), xy = [r.left, r.bottom + 6];
      menu(`${cur === '' ? `<button data-a="open">${I(P.genres)}Open</button><button data-a="add">${I(P.plus)}Add creators</button>` : ''}<button data-a="ren">${I(PEN)}Rename</button><div class="mgcs">${COLS.map(c => `<button data-a="${c}" style="--dc:${c}" aria-pressed="${m.c === c}" aria-label="Colour"></button>`).join('')}</div>${GShare.on() ? `<hr><button data-a="shr">${I(m.sh === 0 ? P.plus : P.check)}Share its creators</button>` : ''}<hr><button data-a="del">${I(BIN)}Delete genre</button>`, el, a => {
        if (a === 'open') location.hash = 'my/' + id; else if (a === 'add') location.hash = 'mye/' + id;
        else if (a === 'ren') setTimeout(() => A.ren({ getBoundingClientRect: () => r }, id), 0); else if (a === 'del') del(id, xy);
        else if (a === 'shr') { GShare.keep(id); toast(m.sh === 0 ? 'Kept on this device' : 'People with a genre like this can find them'); }
        else if (COLS.includes(a)) { m.c = a; save(); cur === '' ? idx() : redraw(); } }); },
    del(el, id) { del(id, spot(el)); },
    subnew(el, id) { const m = myG(id); if (m) nameAt(el, { h: 'New sub-genre', s: `Inside ${esc(m.n)}`, ph: 'Name, like “Live sessions”', go: 'Create', fn: n => { m.subs.push({ id: nid('s'), n, cs: [], w: '' }); save(); if (here() && here().k === 'myo') redraw(); else location.hash = 'myo/' + id; } }); },
    subm(el, sid) { const p = here(), m = p && p.t, s = m && m.subs && m.subs.find(x => x.id === sid); if (!s) return; const r = el.getBoundingClientRect(), a0 = { getBoundingClientRect: () => r };
      menu(`<button data-a="ren">${I(PEN)}Rename</button><button data-a="w">${I(P.search)}Only videos about…</button><hr><button data-a="del">${I(BIN)}Delete sub-genre</button>`, el, a => {
        if (a === 'ren') setTimeout(() => nameAt(a0, { h: 'Rename sub-genre', v: s.n, go: 'Save', fn: n => { s.n = n; save(); redraw(); } }), 0);
        else if (a === 'w') setTimeout(() => nameAt(a0, { h: 'Only videos about…', s: 'Any word counts. Empty takes every video.', v: s.w || '', ph: 'live, session', go: 'Save', empty: 1, fn: n => { s.w = n; save(); redraw(); } }), 0);
        else { const i = m.subs.indexOf(s); m.subs.splice(i, 1); save(); redraw(); snack(`Deleted “${s.n}”`, () => { m.subs.splice(i, 0, s); save(); redraw(); }); } }); },
    move(el, cid) { const p = here(), m = p && p.t; if (!m || !m.subs) return; const now = (m.subs.find(s => s.cs.includes(cid)) || {}).id || '', r = el.getBoundingClientRect();
      menu(`${m.subs.map(s => `<button data-a="s:${s.id}">${I(s.id === now ? P.check : P.lists)}${esc(s.n)}</button>`).join('')}<button data-a="s:">${I(now ? P.genres : P.check)}Not sorted</button><button data-a="new">${I(P.plus)}New sub-genre</button><hr><button data-a="rm">${I(P.x)}Remove from ${esc(m.n)}</button>`, el, a => {
        if (a === 'new') setTimeout(() => nameAt({ getBoundingClientRect: () => r }, { h: 'New sub-genre', s: `Inside ${esc(m.n)}`, ph: 'Name', go: 'Create', fn: n => { const s = { id: nid('s'), n, cs: [], w: '' }; m.subs.push(s); moveTo(m, cid, s.id); redraw(); } }), 0);
        else if (a === 'rm') { const c = cr(cid), i = m.cs.indexOf(cid), s = m.subs.find(x => x.cs.includes(cid)); put(p.id, { id: cid }, false); redraw(); snack('Removed', () => { put(p.id, c, true); m.cs.splice(m.cs.indexOf(cid), 1); m.cs.splice(i, 0, cid); if (s) s.cs.push(cid); save(); redraw(); }); }
        else { moveTo(m, cid, a.slice(2)); redraw(); } }); },
  };
  // before the page's own click handling (this file loads first): a button of ours is only ours
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-mg]'); if (!b || !A[b.dataset.mg]) return; e.preventDefault(); e.stopImmediatePropagation(); closeMenu(); A[b.dataset.mg](b, b.dataset.id); });
  document.addEventListener('contextmenu', e => { const r = e.target.closest && e.target.closest('.gr[data-my]'); if (!r) return; e.preventDefault(); e.stopImmediatePropagation(); const x = e.clientX, y = e.clientY; A.menu({ getBoundingClientRect: () => ({ left: x, bottom: y - 6, right: x, top: y }) }, r.dataset.my); });
  let it = 0;
  document.addEventListener('input', e => { const p = here(); if (!p) return; if (e.target.id === 'mgq') { q = e.target.value; clearTimeout(it); it = setTimeout(paint, q.trim() ? 320 : 0); } else if (e.target.id === 'mgwd') { p.t.w = e.target.value.trim(); save(); } });
  // drag a creator onto another sub-genre
  let dr = '';
  document.addEventListener('dragstart', e => { const r = e.target.closest && e.target.closest('.mgo'); if (!r) return; dr = r.dataset.cid; r.classList.add('gone'); if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/x-creator', dr); } });
  document.addEventListener('dragover', e => { if (!dr) return; const g = e.target.closest && e.target.closest('.mgg'); $$('.mgg.over').forEach(x => { if (x !== g) x.classList.remove('over'); }); if (g) { e.preventDefault(); g.classList.add('over'); } });
  document.addEventListener('drop', e => { if (!dr) return; e.preventDefault(); e.stopPropagation(); const g = e.target.closest && e.target.closest('.mgg'), p = here(), id = dr; dr = ''; if (g && p && p.k === 'myo') { moveTo(p.t, id, g.dataset.sid); redraw(); } });
  document.addEventListener('dragend', () => { dr = ''; $$('.mgg.over').forEach(x => x.classList.remove('over')); $$('.mgo.gone').forEach(x => x.classList.remove('gone')); });
  // changed in another window, on the paired phone, or by Undo on another page; the creator search keeps what you are typing
  document.addEventListener('gtstore', e => { if (!e.detail || e.detail.key !== 'own' || self) return; if (cur === '') idx(); else if (/^my/.test(cur) || (cur && cur.includes('/'))) { if (!here()) location.hash = ''; else if (/^mye\//.test(cur)) paint(); else redraw(); } });

  GShare.use({ who: cr, make: mk, paint: () => later() });
  return { at, html, wire, rows, chips, create, COLS, moved(h) { from = at0; at0 = h; more = 0; allO = 0; sg = ''; if (!/^mye\//.test(h)) { q = ''; L = null; } }, byYou: () => own().custom.map(x => x.id) };
})();
