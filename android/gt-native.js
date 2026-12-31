/* genretube on the phone: the pages' /api/ calls answered on the phone itself, with no computer.
   A port of server.py, fastplay.py, yt.py and wiki.py. Every YouTube request goes out through the
   app's HTTP bridge (GTNative.http), which is not bound by the browser's cross-site rules. */
(function () {
  if (!window.GTNative || window.GTN) return;
  const N = window.GTNative;
  // a channel the phone could not place (no title pointed to any genre) is shown by its title's genre, or none:
  // its fallback was Ideas › Philosophy, which labelled stand-up comedians as philosophy
  const gPlace = (chk, t) => chk && chk.g && chk.g_sure !== false ? [chk.g, J.placeVideo(t, chk.g, chk.s)] : J.guessPlace(t);   // J: the judge, made further down
  const WAIT = new Map();
  let seq = 0;
  window.GTN = {
    _done(id, status, text) { const w = WAIT.get(id); if (!w) return; WAIT.delete(id); w({ status, text }); },
  };
  // every outside request: prepared through the bridge, then read from the app at /__http/<id> (streamed, no big string copy)
  const RAW = window.fetch.bind(window);
  // Google stops answering one kind of request (search, most often) from an address that asked too often, with its
  // "Sorry" page. Asking again only keeps it shut: that kind waits 10 minutes, on every page, and the rest goes on (playing
  // only 1 minute: you tap Play yourself, and ten minutes of nothing playing looked like a block that never ended).
  const YTU = /^https:\/\/(?:[\w-]+\.)?(?:youtube\.com|youtubei\.googleapis\.com)\//;
  const gateOf = u => { const m = YTU.test(u) && /^https:\/\/([\w.-]+)(\/[\w/.-]*)/.exec(u); return m && !/timedtext/.test(m[2]) ? m[1] + m[2] : ''; };
  // ---------- one allowance for everything nobody asked for ----------
  // YouTube shuts out a connection that asks too much (people measured about 1,000 requests an hour without an account).
  // What you tap always goes at once. What the app looks up by itself (slop checks, AI labels, new uploads, pictures,
  // transcripts) shares one allowance: 80 to begin with, then one more every 8 seconds, about half of that. It is kept in localStorage, so
  // every page, tab and restart counts together; before, each page had its own queues and began again on every start,
  // over 500 requests in the first minute. Your own taps use it up too, so the app asks less while you are busy.
  // Level 1 (uploads of channels you follow) may use it to the last one, level 5 (transcripts) only when it is nearly full.
  const NK = 'gtn:net', CAP = 80, PER = 8e3, SPARE = [0, 0, 14, 30, 44, 68], GAPS = [0, 160, 450, 600, 600, 1500], NQ = [];
  let nT = 0;
  const netGet = () => {
    let n = null; const now = Date.now(); try { n = JSON.parse(localStorage.getItem(NK) || 'null'); } catch (e) { }
    if (!n || !(n.at <= now) || !isFinite(n.t)) n = { t: CAP, at: now, next: 0, q: 0 };
    n.t = Math.min(CAP, n.t + (now - n.at) / PER); n.at = now; if (n.next > now + 60e3) n.next = now; return n;
  };
  const netPut = n => { try { localStorage.setItem(NK, JSON.stringify(n)); } catch (e) { } };
  // is this page on the screen? A tab behind another one, or Video behind Music, waits (the laptop runs the phone's pages out of sight: ?run=1)
  const onScreen = () => {
    if (document.hidden) return false;
    try { let w = window; if (/[?&]run=1(&|$)/.test(location.search)) w = w.parent;
      for (; w !== w.parent; w = w.parent) { const f = w.frameElement; if (!f) break; const c = w.parent.getComputedStyle(f); if (c.display === 'none' || c.visibility === 'hidden') return false; } } catch (e) { }
    return true;
  };
  function netPump() {
    clearTimeout(nT); nT = 0; if (!NQ.length) return;
    const now = Date.now(), n = netGet();
    if (n.q > now) { NQ.splice(0).forEach(x => x.no(new Error('YouTube asked for a rest'))); return; }
    let wait = 3000;
    if (!document.hidden) {
      const vis = onScreen(), x = NQ.find(y => y.lv === 1 || vis);
      if (x) {
        const lack = SPARE[x.lv] + x.cost - n.t;
        if (n.next > now) wait = n.next - now + 5;
        else if (lack > 0) wait = Math.min(5000, Math.max(300, lack * PER));
        else { NQ.splice(NQ.indexOf(x), 1); n.next = now + (x.gap || GAPS[x.lv]) * Math.min(4, x.cost); netPut(n); x.ok(); wait = n.next - now + 5; }
      }
    }
    nT = setTimeout(netPump, wait);
  }
  // wait for a turn before asking YouTube for something by itself. lv 0: the person asked, no waiting. It fails when YouTube
  // has just refused (then nothing is asked by itself for half an hour), or when too much is waiting already
  const take = (lv, cost, gap) => !lv ? Promise.resolve() : new Promise((ok, no) => {
    if (netGet().q > Date.now()) return no(new Error('YouTube asked for a rest'));
    if (lv > 2 && NQ.length > 80) return no(new Error('too much is waiting'));
    let i = NQ.length; while (i > 0 && NQ[i - 1].lv > lv) i--;
    NQ.splice(i, 0, { lv, cost: cost || 1, gap: gap || 0, ok, no });
    if (!nT || i === 0) netPump();
  });
  const netRest = () => { const n = netGet(); n.q = Date.now() + 1800e3; netPut(n); };
  // another network is another address: what the last one was refused doesn't count there
  const netFresh = () => {
    const n = netGet(); if (n.q) { n.q = 0; netPut(n); }
    try { for (let i = sessionStorage.length - 1; i >= 0; i--) { const k = sessionStorage.key(i); if (k && k.startsWith('gtn-shut:')) sessionStorage.removeItem(k); } } catch (e) { }
  };
  window.GTNet = { take, get: netGet };
  const shut = k => { try { return +(sessionStorage.getItem('gtn-shut:' + k) || 0) > Date.now(); } catch (e) { return false; } };
  const http = async (method, url, headers, body) => {
    const gk = gateOf(url); if (gk && shut(gk)) return { status: 429, text: 'paused: asked too often' };
    if (gk) { const n = netGet(); n.t = Math.max(-CAP, n.t - 1); netPut(n); }
    const id = 'r' + (++seq) + '_' + Math.random().toString(36).slice(2, 8);
    N.prep(id, method, url, JSON.stringify(headers || {}), body == null ? '' : (typeof body === 'string' ? body : JSON.stringify(body)));
    try {
      const r = await RAW('/__http/' + id, { cache: 'no-store' }), status = r.status === 599 ? 0 : r.status, text = await r.text();
      if (gk && (status === 429 || (status === 403 && /^\s*<(!doctype|html)/i.test(text)))) { netRest(); try { sessionStorage.setItem('gtn-shut:' + gk, String(Date.now() + (/\/player$/.test(gk) ? 60e3 : 600e3))); } catch (e) { } }
      return { status, text };
    } catch (e) { return { status: 0, text: String(e && e.message) }; }
  };
  const getText = async (url, headers) => {
    const r = await http('GET', url, headers);
    if (!r.status || r.status >= 400) throw new Error('HTTP ' + r.status + ' ' + url.slice(0, 60));
    return r.text;
  };
  const getJSON = async (url, headers) => JSON.parse(await getText(url, headers));

  // a small cache shared by the whole page session (sessionStorage carries it to the next page)
  const MEM = new Map();
  function cached(key, ttl, fn) {
    const k = JSON.stringify(key[0] !== 'play' && otOn() ? ['ot'].concat(key) : key), now = Date.now();   // with original titles on, lists are kept apart
    const m = MEM.get(k);
    if (m && now - m.at < ttl * 1000) return m.p;
    try {
      const s = sessionStorage.getItem('gtn:' + k);
      if (s) { const o = JSON.parse(s); if (now - o.at < ttl * 1000) { const p = Promise.resolve(o.v); MEM.set(k, { at: o.at, p }); return p; } }
    } catch (e) { }
    const p = Promise.resolve().then(fn);
    MEM.set(k, { at: now, p });
    if (MEM.size > 400) MEM.delete(MEM.keys().next().value);   // the oldest go: a page open all day stays small
    p.then(v => idle(() => { try { const s = JSON.stringify({ at: now, v }); if (s.length < 400000) gput('gtn:' + k, s); } catch (e) { } }), () => MEM.delete(k));
    return p;
  }
  // Answers worth keeping between app starts (IndexedDB, through gt-judge.js): new uploads, genre finds, AI labels, similar
  // channels. ttl in seconds, or a function of the answer. When YouTube says no, an old answer is better than none.
  const KM = new Map(), KF = new Map(), kkey = key => 'k:' + JSON.stringify(otOn() ? ['ot'].concat(key) : key);
  const stale = key => { const o = KM.get(kkey(key)); return o ? o.v : null; };
  function kept(key, ttl, fn) {
    const k = kkey(key); if (KF.has(k)) return KF.get(k);
    const p = (async () => {
      const o = KM.get(k) || await within(J.kv.get(k).catch(() => null), 3000);
      if (o && !KM.has(k)) { KM.set(k, o); if (KM.size > 500) KM.delete(KM.keys().next().value); }
      if (o && Date.now() - o.at < (typeof ttl === 'function' ? ttl(o.v) : ttl) * 1000) return o.v;
      try { const v = await fn(), n = { at: Date.now(), v }; KM.set(k, n); J.kv.put(k, n).catch(() => { }); return v; } catch (e) { if (o) return o.v; throw e; }
    })().finally(() => KF.delete(k));
    KF.set(k, p); return p;
  }
  // The answers above outlive a page (Feed's lookups make a video start at once on Watch), but a video's answer is
  // 100-380 KB: unbounded, they filled the page storage (5 MB) after ~20 videos, and then nothing else could be saved
  // (where Back goes, the Feed's place, the videos you came through). They get half of it, oldest out first, and are
  // written while the phone is idle, not in the middle of a scroll.
  const GB = 2.5e6, idle = f => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 2000 }) : setTimeout(f, 200));
  let GIX = null;
  const gix = () => {
    if (GIX) return GIX; GIX = [];
    try { for (let i = 0; i < sessionStorage.length; i++) { const key = sessionStorage.key(i); if (key && key.startsWith('gtn:')) { const v = sessionStorage.getItem(key) || '', m = /^\{"at":(\d+)/.exec(v); GIX.push([key, v.length, m ? +m[1] : 0]); } } } catch (e) { }
    GIX.sort((x, y) => x[2] - y[2]); return GIX;
  };
  const gdrop = n => { const ix = gix(); while (n-- > 0 && ix.length) { const [k2] = ix.shift(); try { sessionStorage.removeItem(k2); } catch (e) { } } };
  function gput(key, s) {
    const ix = gix(), i0 = ix.findIndex(x => x[0] === key); if (i0 >= 0) ix.splice(i0, 1);
    let tot = ix.reduce((n, x) => n + x[1], 0);
    while (ix.length && tot + s.length > GB) { tot -= ix[0][1]; gdrop(1); }
    for (let t = 0; t < 4; t++) { try { sessionStorage.setItem(key, s); ix.push([key, s.length, Date.now()]); return; } catch (e) { if (!ix.length) return; gdrop(3); } }
  }
  idle(() => { const ix = gix(); let tot = ix.reduce((n, x) => n + x[1], 0); while (ix.length && tot > GB) { tot -= ix[0][1]; gdrop(1); } });   // phones that already filled it

  // ---------- InnerTube helpers (yt.py) ----------
  const WEB_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
  async function it1(ep, body, hl) {
    const b = Object.assign({ context: { client: { clientName: 'WEB', clientVersion: '2.20251201.01.00', hl: hl || 'en', gl: 'US' } } }, body);
    const r = await http('POST', `https://www.youtube.com/youtubei/v1/${ep}?prettyPrint=false`, { 'Content-Type': 'application/json', 'User-Agent': WEB_UA }, b);
    if ((r.status === 403 || r.status === 429) && !hl && ep === 'search' && body.query && !body.continuation) { const p = await resultsPage(body).catch(() => null); if (p) return p; }
    if (!r.status || r.status >= 400) throw new Error('YouTube said ' + r.status);
    return JSON.parse(r.text);
  }
  // "Original video titles" (Settings, off until you turn it on). Asked in English, YouTube swaps some titles for an
  // English translation. The same question asked in a language creators almost never translate to brings every title as
  // it was written, so it is asked twice, side by side, and only the titles are taken from the second answer (the rest
  // must stay English: views, dates and lengths are read from it). A slow second answer doesn't hold the page up.
  const OTL = 'zu';
  const otOn = () => { try { return localStorage.getItem('gt.origt') === '1'; } catch (e) { return false; } };
  let OTM = null;   // video id -> title as written, only the ones YouTube had translated: the Watch page starts with it
  const otm = () => { if (!OTM) { try { OTM = new Map(JSON.parse(localStorage.getItem('gt.ott') || '[]')); } catch (e) { OTM = new Map(); } } return OTM; };
  const otSave = () => { const m = otm(); while (m.size > 500) m.delete(m.keys().next().value); try { localStorage.setItem('gt.ott', JSON.stringify([...m])); } catch (e) { } };
  function eachTitle(o, vid, f) {
    if (Array.isArray(o)) { for (const v of o) eachTitle(v, vid, f); return; }
    if (!o || typeof o !== 'object') return;
    for (const k in o) {
      const v = o[k]; if (!v || typeof v !== 'object') continue;
      if (k === 'lockupViewModel') { const md = g(v, 'metadata', 'lockupMetadataViewModel'); if (v.contentId && md) f(v.contentId, md, 'title'); }
      else if (k === 'shortsLockupViewModel') { const id = g(v, 'onTap', 'innertubeCommand', 'reelWatchEndpoint', 'videoId') || String(v.entityId || '').replace(/^shorts-shelf-item-/, ''); if (g(v, 'overlayMetadata', 'primaryText')) f(id, v.overlayMetadata, 'primaryText'); }
      else if (k === 'videoPrimaryInfoRenderer') { if (vid && v.title) f(vid, v, 'title'); }
      else if (/Renderer$/.test(k) && v.title && (v.videoId || v.playlistId)) f(v.videoId || v.playlistId, v, 'title');
      eachTitle(v, vid, f);
    }
  }
  const within = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);
  async function it(ep, body) {
    if (!otOn() || !(ep === 'search' || ep === 'browse' || (ep === 'next' && body.videoId))) return it1(ep, body);
    const second = it1(ep, body, OTL).catch(() => null), d = await it1(ep, body), o = await within(second, 2500);
    if (!o) return d;
    const T = new Map(); eachTitle(o, body.videoId, (id, h, k) => { const t = txt(h[k]); if (t && !T.has(id)) T.set(id, t); });
    let n = 0;
    eachTitle(d, body.videoId, (id, h, k) => { const t = T.get(id); if (!t || t === txt(h[k])) return; h[k] = { content: t }; if (/^[\w-]{11}$/.test(id)) { otm().delete(id); otm().set(id, t); n++; } });
    if (n) otSave();
    return d;
  }
  // Google's "Sorry" page (403), or the 10-minute pause after one (http above): no search API answers for this
  // connection for a while. YouTube's own results page still opens, with the same data inside it, so the first page of
  // a search is read from there. It has no next page (that needs the API).
  async function resultsPage(body) {
    const r = await http('GET', 'https://www.youtube.com/results?search_query=' + encodeURIComponent(body.query) + (body.params ? '&sp=' + encodeURIComponent(body.params) : '') + '&hl=en&gl=US', { 'User-Agent': WEB_UA, 'Accept-Language': 'en' });
    if (r.status !== 200) return null;
    const m = /(?:var ytInitialData|window\["ytInitialData"\])\s*=\s*(\{[\s\S]*?\});\s*<\/script>/.exec(r.text);
    if (!m) return null;
    const d = JSON.parse(m[1]); d.gtPage = 1; return d;
  }
  function walk(o, key, out) {
    out = out || [];
    if (Array.isArray(o)) { for (const v of o) walk(v, key, out); }
    else if (o && typeof o === 'object') { for (const k in o) { if (k === key) out.push(o[k]); else walk(o[k], key, out); } }
    return out;
  }
  function g(o, ...path) {
    for (const p of path) {
      if (o == null) return null;
      o = typeof p === 'number' ? (Array.isArray(o) && o.length > p ? o[p] : null) : (typeof o === 'object' && !Array.isArray(o) ? o[p] : null);
    }
    return o == null ? null : o;
  }
  function txt(x) {
    if (!x) return '';
    if (typeof x === 'string') return x;
    return x.content || x.simpleText || (x.runs || []).map(r => r.text || '').join('');
  }
  function num(s) {
    const m = /([\d.,]+)\s*([KMB]?)/.exec(s || '');
    if (!m) return null;
    const v = parseFloat(m[1].replace(/,/g, ''));
    if (!isFinite(v)) return null;
    return Math.round(v * ({ '': 1, K: 1e3, M: 1e6, B: 1e9 })[m[2]]);
  }
  function hms(s) {
    const p = (s || '').split(':').map(x => parseInt(x, 10));
    if (!p.length || p.some(x => isNaN(x))) return null;
    return p.reverse().reduce((a, v, i) => a + v * Math.pow(60, i), 0);
  }
  const https = u => (u && u.startsWith('//')) ? 'https:' + u : u;
  // every channel picture YouTube sends along (search, up next, your home feed, channel pages) is kept here, shared by
  // all pages, so a channel's picture is looked up once instead of loading its whole channel page every time
  const AVS = (() => { try { return JSON.parse(localStorage.getItem('gt.avs') || '{}') || {}; } catch (e) { return {}; } })();
  let avsT = 0;
  const noteAv = (cid, url) => {
    if (!cid || !url || !/^UC[\w-]{22}$/.test(cid) || AVS[cid] === url) return url;
    AVS[cid] = url; clearTimeout(avsT);
    avsT = setTimeout(() => { try { const ks = Object.keys(AVS); if (ks.length > 3000) ks.slice(0, ks.length - 3000).forEach(k => delete AVS[k]); localStorage.setItem('gt.avs', JSON.stringify(AVS)); } catch (e) { } }, 1500);
    return url;
  };

  // ---------- streams (fastplay.py: one /player call as the visionOS client) ----------
  const VUA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_7_3) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
  const VCLIENT = { clientName: 'VISIONOS', clientVersion: '1.02', deviceMake: 'Apple', deviceModel: 'RealityDevice17,1', userAgent: VUA, osName: 'visionOS', osVersion: '26.5.23O471', hl: 'en', gl: 'US' };
  let VIS = null;
  async function visitor(fresh) {
    if (!fresh) {
      if (VIS && Date.now() - VIS.at < 6 * 3600e3) return VIS.v;
      try { const s = JSON.parse(localStorage.getItem('gtn:visitor') || 'null'); if (s && Date.now() - s.at < 6 * 3600e3) { VIS = s; return s.v; } } catch (e) { }
    }
    const raw = await getText('https://www.youtube.com/sw.js_data', { 'User-Agent': 'Mozilla/5.0' });
    const m = /"(Cg[\w%-]{18,})"/.exec(raw);
    if (!m) throw new Error('no visitor id');
    VIS = { v: m[1], at: Date.now() };
    try { localStorage.setItem('gtn:visitor', JSON.stringify(VIS)); } catch (e) { }
    return VIS.v;
  }
  const ICLIENT = { clientName: 'IOS', clientVersion: '20.10.4', deviceMake: 'Apple', deviceModel: 'iPhone16,2', osName: 'iPhone', osVersion: '18.3.2.22D82', userAgent: 'com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)', hl: 'en', gl: 'US' };
  const VRCLIENT = { clientName: 'ANDROID_VR', clientVersion: '1.60.19', deviceMake: 'Oculus', deviceModel: 'Quest 3', osName: 'Android', osVersion: '12L', androidSdkVersion: 32, userAgent: 'com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip', hl: 'en', gl: 'US' };
  // auth: asked with your sign-in (X-GT-Auth: the app adds the session, MainActivity.ytAuth; this code never sees it).
  // Only for a video YouTube refused signed out (age-restricted): every other video is asked without the account.
  async function player(vid, fresh, mode, auth) {
    const vd = await visitor(fresh);
    const cl = mode === 'ios' ? ICLIENT : mode === 'vr' ? VRCLIENT : VCLIENT;
    const cname = mode === 'ios' ? '5' : mode === 'vr' ? '28' : '101';
    const body = { context: { client: Object.assign({}, cl, { visitorData: vd }) }, videoId: vid, contentCheckOk: true, racyCheckOk: true };
    const hd = {
      'Content-Type': 'application/json', 'User-Agent': cl.userAgent || VUA, 'X-YouTube-Client-Name': cname, 'X-YouTube-Client-Version': cl.clientVersion,
      'X-Goog-Visitor-Id': vd, Origin: 'https://www.youtube.com',
    };
    if (auth) hd['X-GT-Auth'] = '1';
    const r = await http('POST', 'https://www.youtube.com/youtubei/v1/player?prettyPrint=false', hd, body);
    if (!r.status || r.status >= 400) throw new Error('YouTube said ' + r.status);
    return JSON.parse(r.text);
  }
  const codec = mime => { const m = /codecs="([^"]+)"/.exec(mime || ''); return (m ? m[1] : '').split(',')[0].trim(); };
  function descChapters(text, dur) {
    const out = [];
    for (const line of (text || '').split(/\r?\n/)) {
      const m = /(?:^|\s|\()((?:\d{1,2}:)?\d{1,2}:\d{2})(?:\)|\s|$)/.exec(line);
      if (!m) continue;
      const p = m[1].split(':').map(Number);
      const t = p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1];
      const s = m.index + m[0].indexOf(m[1]);
      const title = (line.slice(0, s) + line.slice(s + m[1].length)).replace(/^[\s\-–—|:•·()[\]]+|[\s\-–—|:•·()[\]]+$/g, '');
      if (title && (!out.length || t > out[out.length - 1].start) && (!dur || t < dur)) out.push({ start: t, title: title.slice(0, 100) });
    }
    return out.length >= 3 && out[0].start === 0 ? out : [];
  }
  function storyboard(d) {
    const spec = g(d, 'storyboards', 'playerStoryboardSpecRenderer', 'spec');
    if (!spec) return null;
    const parts = spec.split('|'), base = parts[0], levels = parts.slice(1);
    if (!levels.length) return null;
    const li = levels.length - 1;
    let [w, h, count, cols, rows, interval, name, sigh] = (levels[li].split('#').concat(Array(8).fill(''))).slice(0, 8);
    w = +w; h = +h; count = +count; cols = +cols; rows = +rows; interval = +(interval || 0);
    const per = cols * rows, sheets = Math.max(1, Math.ceil(count / per));
    const url = base.replace('$L', String(li));
    const frags = [];
    for (let n = 0; n < sheets; n++) {
      const u = url.replace('$N', name.replace('$M', String(n)));
      frags.push({ url: u + (u.includes('?') ? '&' : '?') + 'sigh=' + sigh, d: interval ? interval * per / 1000 : null });
    }
    return { w, h, rows, cols, frags };
  }
  const SUBS = {};   // "vid|key" -> caption url
  try { Object.assign(SUBS, JSON.parse(sessionStorage.getItem('gtn:subs') || '{}')); } catch (e) { }
  // YouTube's loudness figure for the video (dB above its reference), for the player's volume levelling
  function audioLd(d) {
    const ac = g(d, 'playerConfig', 'audioConfig') || {}, v = ac.loudnessDb != null ? ac.loudnessDb : ac.perceptualLoudnessDb;
    if (v != null && isFinite(+v)) return +v;
    const f = ((d.streamingData || {}).adaptiveFormats || []).find(x => x.loudnessDb != null && (x.mimeType || '').startsWith('audio'));
    return f ? +f.loudnessDb : null;
  }
  // YouTube's answer for a video only adults may watch ("Sign in to confirm your age", "inappropriate for some users")
  const AGE_RE = /confirm your age|age[- ]restricted|inappropriate for some users|AGE_CHECK_REQUIRED|AGE_VERIFICATION_REQUIRED/i;
  function build(vid, d) {
    if (g(d, 'playabilityStatus', 'status') !== 'OK') {
      const why = g(d, 'playabilityStatus', 'reason') || g(d, 'playabilityStatus', 'status') || 'not playable';
      const e = new Error(why); e.st = g(d, 'playabilityStatus', 'status') || ''; throw e;
    }
    const sd = d.streamingData || {}, vd_ = d.videoDetails || {};
    // live now: YouTube's HLS copy is the way in (the separate files of a live stream are endless and have no index)
    if (vd_.isLive || (vd_.isLiveContent && !vd_.lengthSeconds && sd.hlsManifestUrl)) {
      if (!sd.hlsManifestUrl) return null;
      const mf0 = g(d, 'microformat', 'playerMicroformatRenderer') || {};
      return { mode: 'live', live: sd.hlsManifestUrl, isLive: true, hls: { video: [], audio: null }, qualities: [], audios: [], dash: null, muxed: null, captions: [], storyboard: null,
        duration: null, title: vd_.title, language: null, description: (vd_.shortDescription || '').slice(0, 5000), channel_id: vd_.channelId, channel: vd_.author, chapters: [],
        likes: null, views: parseInt(vd_.viewCount || 0, 10) || null, comments: null, tags: (vd_.keywords || []).slice(0, 15), heatmap: [], categories: mf0.category ? [mf0.category] : null,
        upload_date: (mf0.uploadDate || mf0.publishDate || '').slice(0, 10).replace(/-/g, '') || null, fast: true };
    }
    const fs = (sd.adaptiveFormats || []).filter(f => f.url);
    const auds = fs.filter(f => (f.mimeType || '').startsWith('audio'));
    const vids = fs.filter(f => (f.mimeType || '').startsWith('video') && f.height);
    if (!auds.length || !vids.length) return null;
    const by = {};
    for (const f of auds) {
      const tr = f.audioTrack || {};
      const lang = (tr.id || 'und').split('.')[0];
      const tid = tr.id || lang;
      const rank = [(f.mimeType || '').includes('mp4') ? 1 : 0, f.bitrate || 0];
      if (!by[tid] || rank[0] > by[tid].rank[0] || (rank[0] === by[tid].rank[0] && rank[1] > by[tid].rank[1])) by[tid] = { rank, f, tr, lang };
    }
    const nlang = Object.keys(by).length;
    const audios = Object.values(by).map(({ f, tr, lang }) => {
      const name = tr.displayName || lang;
      const orig = /original/i.test(name) || !!tr.audioIsDefault || nlang === 1;
      return { lang, name: name.replace(/\s*\(?original\)?/i, '').trim() || lang, original: orig, url: f.url, fid: String(f.itag) };
    });
    audios.sort((a, b) => (a.original ? 0 : 1) - (b.original ? 0 : 1));
    const language = (audios.find(a => a.original && a.lang !== 'und') || {}).lang || null;
    const vrank = f => {
      const c = codec(f.mimeType);
      const pref = c.startsWith('avc1') && f.height <= 1080 ? 3 : (c.startsWith('vp9') || c.startsWith('vp09')) ? 2 : c.startsWith('av01') ? 1 : 0;
      return [pref, f.fps || 0, f.bitrate || 0];
    };
    const gt = (a, b) => { for (let i = 0; i < a.length; i++) { if (a[i] !== b[i]) return a[i] > b[i]; } return false; };
    const bh = {};
    for (const f of vids) if (!bh[f.height] || gt(vrank(f), vrank(bh[f.height]))) bh[f.height] = f;
    const qualities = Object.keys(bh).map(Number).sort((a, b) => b - a).map(h => {
      const f = bh[h];
      return { h, fps: f.fps || null, codec: codec(f.mimeType).split('.')[0], url: f.url, fid: String(f.itag) };
    });
    // what adaptive streaming (gt-engine.js, DASH through Shaka) needs: every format whose index YouTube describes,
    // so the player can fetch exact pieces, measure the connection and move up or down in quality as it goes
    const rg = r => r && r.start != null && r.end != null ? r.start + '-' + r.end : null;
    const dRep = f => ({ id: String(f.itag), mime: (f.mimeType || '').split(';')[0], codecs: codec(f.mimeType), bw: f.bitrate || f.averageBitrate || 0, abr: +f.averageBitrate || 0, url: f.url,
      init: rg(f.initRange), index: rg(f.indexRange), w: f.width || 0, h: f.height || 0, fps: f.fps || 0, sr: +f.audioSampleRate || 0, ch: f.audioChannels || 0,
      lang: f.audioTrack ? (f.audioTrack.id || 'und').split('.')[0] : null, track: f.audioTrack ? f.audioTrack.id : null, ld: f.loudnessDb != null ? +f.loudnessDb : null });
    const dash = { video: vids.map(dRep).filter(x => x.init && x.index && x.h), audio: auds.map(dRep).filter(x => x.init && x.index) };
    const muxed = (sd.formats || []).filter(f => f.url);
    const bm = muxed.length ? muxed.reduce((a, b) => ((b.height || 0) > (a.height || 0) ? b : a)).url : null;
    const caps = [];
    const tracks = g(d, 'captions', 'playerCaptionsTracklistRenderer', 'captionTracks') || [];
    const add = (key, lang, name, auto, url) => { SUBS[vid + '|' + key] = url; caps.push({ key, lang, name, auto }); };
    const nm = t => { const n = t.name || {}; return n.simpleText || (n.runs || []).map(r => r.text || '').join('') || t.languageCode; };
    for (const t of tracks) if (t.kind !== 'asr') add('s-' + t.languageCode, t.languageCode, nm(t).replace(/\s*-\s*.*$/, ''), false, t.baseUrl + '&fmt=vtt');
    // every automatic track: a dubbed video has one per audio track, and the first can be a dub's (TierZoo's English video
    // listed Arabic first, and its English was then translated back from the Arabic dub)
    for (const asr of tracks.filter(t => t.kind === 'asr')) {
      const lc = asr.languageCode;
      if (!caps.some(c => c.lang === lc)) add('a-' + lc, lc, nm(asr).replace(/\s*\(auto-generated\)/, '') + ' (auto)', true, asr.baseUrl + '&fmt=vtt');
    }
    // English made from the other captions: keyed as a translation ('t-en'), never 'a-en', which is YouTube's own automatic English
    if (caps.length && !caps.some(c => c.lang.startsWith('en'))) add('t-en', 'en', 'English (auto-translated)', true, '');
    try { sessionStorage.setItem('gtn:subs', JSON.stringify(SUBS)); } catch (e) { }
    const base = l => l.split('-')[0];
    const ck = o => [base(o.lang) !== base(language || '') ? 1 : 0, base(o.lang) !== 'en' ? 1 : 0, o.auto ? 1 : 0];
    caps.sort((a, b) => { const x = ck(a), y = ck(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; });
    const dur = parseInt(vd_.lengthSeconds || 0, 10) || null;
    const mf = g(d, 'microformat', 'playerMicroformatRenderer') || {};
    const up = (mf.uploadDate || mf.publishDate || '').slice(0, 10).replace(/-/g, '');
    return {
      mode: 'direct', hls: { video: [], audio: null }, qualities, audios, dash, muxed: bm, captions: caps, storyboard: storyboard(d),
      duration: dur, title: vd_.title, language, description: (vd_.shortDescription || '').slice(0, 5000), channel_id: vd_.channelId,
      channel: vd_.author, chapters: descChapters(vd_.shortDescription, dur), likes: null, views: parseInt(vd_.viewCount || 0, 10) || null,
      comments: null, tags: (vd_.keywords || []).slice(0, 15), heatmap: [], categories: mf.category ? [mf.category] : null,
      upload_date: up || null, fast: true, loudness: audioLd(d),
    };
  }
  // A video's files are asked for as the visionOS client first (its links play to the end), then the iPhone client, then
  // the Quest client. One that hasn't answered within 1.5 s doesn't hold the start up: the next is asked alongside it,
  // the first good answer plays and the slower ones are ignored when they come in.
  const MODES = ['vision', 'ios', 'vr'], HEDGE = 1500;
  function hedged(tasks, gap, onErr) {
    return new Promise(res => {
      let i = 0, live = 0, over = false, timer = 0;
      const next = () => {
        clearTimeout(timer);
        if (over) return;
        if (i >= tasks.length) { if (!live) { over = true; res(null); } return; }
        const t = tasks[i++]; live++;
        Promise.resolve().then(t).then(v => { live--; if (over) return; if (v) { over = true; clearTimeout(timer); res(v); } else next(); },
          e => { live--; if (over) return; onErr(e); next(); });
        if (i < tasks.length) timer = setTimeout(next, gap);
      };
      next();
    });
  }
  // Some clients' links stop past the first megabyte (about a minute of a song: the iPhone client's, on most music
  // videos): the bytes after it come back 403, so the song stops there. Once a video has started, its link is tried past
  // that point; a client found doing it is asked last for half an hour, and a working link from another client takes its
  // place (the player hears 'gt-stream' and moves to it at the same second)
  const PROBE_AT = 1100000, SHORT = {};
  const clientUA = u => /[?&]c=IOS\b/.test(u) ? ICLIENT.userAgent : /[?&]c=ANDROID_VR\b/.test(u) ? VRCLIENT.userAgent : VUA;
  const order = () => MODES.slice().sort((x, y) => ((SHORT[x] || 0) > Date.now()) - ((SHORT[y] || 0) > Date.now()));
  async function farOk(o) {
    if (!o || o.offline || o.mode !== 'direct') return true;
    const A = ((o.dash && o.dash.audio) || []).slice().sort((x, y) => y.bw - x.bw), u = (A[0] && A[0].url) || ((o.audios || [])[0] || {}).url;
    if (!u) return true;
    let len = 0; try { len = +(new URL(u).searchParams.get('clen') || 0); } catch (e) { }
    if (len && len < PROBE_AT + 4096) return true;   // the whole file is shorter than that
    const r = await http('GET', u, { 'User-Agent': clientUA(u), Range: `bytes=${PROBE_AT}-${PROBE_AT + 1023}` });
    return !(r.status === 403 || r.status === 410);   // no answer at all (a moment offline) is no reason to change links
  }
  function cacheSet(key, v) {
    const k = JSON.stringify(key), now = Date.now();
    MEM.set(k, { at: now, p: Promise.resolve(v) });
    idle(() => { try { const s2 = JSON.stringify({ at: now, v }); if (s2.length < 400000) gput('gtn:' + k, s2); } catch (e) { } });
  }
  // the Android emulator has no video chip: it can't decode 1080p in time (real phones do it in hardware)
  const emuCut = out => { if (/Android SDK built for/.test(navigator.userAgent)) { out.qualities = out.qualities.filter(q => q.h <= 360); if (out.dash) out.dash.video = out.dash.video.filter(q => q.h <= 360); } return out; };
  function verify(vid, o) {
    setTimeout(async () => {
      let ok = true; try { ok = await farOk(o); } catch (e) { ok = true; }
      if (ok) return;
      SHORT[o.client] = Date.now() + 1800e3; o.short = true;
      for (const md of order().filter(m => m !== o.client)) {
        let o2 = null; try { o2 = build(vid, await player(vid, true, md)); } catch (e) { o2 = null; }
        if (!o2) continue;
        o2.client = md;
        let ok2 = true; try { ok2 = await farOk(o2); } catch (e) { ok2 = true; }
        if (!ok2) { SHORT[md] = Date.now() + 1800e3; continue; }
        cacheSet(['play', vid], emuCut(o2));
        try { window.dispatchEvent(new CustomEvent('gt-stream', { detail: { id: vid } })); } catch (e) { }
        return;
      }
      // nothing better yet: the player keeps this link, but the next ask (its retry when the link stops) starts over
      const k = JSON.stringify(['play', vid]); MEM.delete(k); try { sessionStorage.removeItem('gtn:' + k); } catch (e) { }
    }, 400);   // after the start, so it never competes with the first piece of the song
  }
  // YouTube's "no" that won't change in the next minutes (adults only, not in this country, private, removed) is kept
  // 10 minutes: a player that asks again (a retry, another page, Back) hears it at once instead of three clients being
  // asked each time. Signing in clears it, with every other gtn: answer (GTSignIn.fire)
  const REFUSED = /not available in your country|blocked it in your country|confirm your age|age[- ]restricted|inappropriate for some users|private video|video is private|video unavailable|this video is unavailable|has been removed|no longer available|account .{0,40}terminated|copyright claim/i;
  const refusedNow = vid => { try { const o = JSON.parse(sessionStorage.getItem('gtn:refuse:' + vid) || 'null'); return o && o.until > Date.now() ? o.why : ''; } catch (e) { return ''; } };
  const refuse = (vid, why) => { try { sessionStorage.setItem('gtn:refuse:' + vid, JSON.stringify({ at: Date.now(), why, until: Date.now() + 600e3 })); } catch (e) { } };
  function play(vid, fresh) {
    const run = async () => {
      const no = refusedNow(vid); if (no) throw new Error(no);
      let why = '', gate = false, net = false; const said = [];
      // keep YouTube's own reason (age-restricted, not available in your country, sign in to confirm...) for the user
      const keep = e => { const m = e && e.message || ''; if (!e || !e.st) net = true; else said.push(m); if (m && !why && !/^(OK|ERROR|UNPLAYABLE)$/.test(m)) why = m; if (e && (/^(LOGIN_REQUIRED|AGE_CHECK_REQUIRED|AGE_VERIFICATION_REQUIRED|CONTENT_CHECK_REQUIRED)$/.test(e.st || '') || AGE_RE.test(m))) gate = true; };
      const ask = (md, auth) => async () => { const o = build(vid, await player(vid, md === 'vision' && !auth ? fresh : true, md, auth)); if (o) o.client = md; return o; };
      const ord = order();
      let out = await hedged(ord.map(md => ask(md)), HEDGE, keep);
      // "confirm your age": asked once more with your sign-in, as likes and subscriptions are. An 18+ account gets the video
      const signed = !!(window.GTSignIn && GTSignIn.signed());
      if (!out && gate && signed) out = await hedged(ord.map(md => ask(md, true)), HEDGE, () => { });
      if (!out) {
        const msg = why ? 'YouTube says: ' + why : 'YouTube gave no playable streams for this video';
        // kept only when every answer was YouTube's own "no" (no network trouble) and one of them won't change soon
        if (said.some(m => /not a bot/i.test(m))) netRest();   // YouTube's first sign that this connection asks too much
        if (!net && said.some(m => REFUSED.test(m)) && !said.some(m => /not a bot/i.test(m))) refuse(vid, msg);
        throw new Error(msg);
      }
      verify(vid, out);
      return emuCut(out);
    };
    if (fresh) { MEM.delete(JSON.stringify(['play', vid])); try { sessionStorage.removeItem('gtn:' + JSON.stringify(['play', vid])); } catch (e) { } }
    return cached(['play', vid], 20 * 60, run);
  }
  // YouTube ties a video's stream addresses to the connection that asked for them: after a switch between Wi-Fi and
  // mobile data the saved ones stop working (they were kept 3 hours, and a video saved before the switch, like one in
  // Continue watching, loaded forever). So they're kept 20 minutes at most, and dropped when the network changes.
  function dropStreams() {
    for (const k of Array.from(MEM.keys())) if (k.startsWith('["play",')) MEM.delete(k);
    try { for (let i = sessionStorage.length - 1; i >= 0; i--) { const k = sessionStorage.key(i); if (k && k.startsWith('gtn:["play",')) sessionStorage.removeItem(k); } } catch (e) { }
  }
  try {
    const nc = navigator.connection; let nt = nc && nc.type;
    if (nc && nc.addEventListener) nc.addEventListener('change', () => { if (nc.type !== nt) { nt = nc.type; dropStreams(); netFresh(); } });
  } catch (e) { }
  addEventListener('online', dropStreams);

  // ---------- sign-in: one signal for every page and frame ----------
  // Back from Google's page (signed in, or Back tapped too early), the app calls GTSignIn.all(ok) on the top page. It
  // reaches every page and frame open (Music behind a video, Settings in the mini player's background): each page updates
  // its own sign-in row in place (GTSignIn.on), with no reload, so music keeps playing. A page that shows nothing of its
  // own about it gets the shared note.
  const SFN = [], SNK = 'gt.signnote';
  const frames = w => { const out = []; try { for (const f of w.document.querySelectorAll('iframe')) { try { const c = f.contentWindow; if (c && c.location.origin === location.origin) out.push(c, ...frames(c)); } catch (e) { /* another site */ } } } catch (e) { /* none */ } return out; };
  function signNote(ok) {
    const d = document; if (!d.body) return;
    let n = d.getElementById('gt-signnote');
    if (!n) {
      n = d.createElement('div'); n.id = 'gt-signnote'; n.setAttribute('role', 'status');
      // the new phone look's note (shorts8.css .snack)
      Object.assign(n.style, { position: 'fixed', left: '50%', bottom: 'calc(104px + env(safe-area-inset-bottom, 0px))', transform: 'translateX(-50%) translateY(10px)', zIndex: 2147483000,
        background: 'rgba(40,40,44,.82)', webkitBackdropFilter: 'blur(20px)', backdropFilter: 'blur(20px)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.1),0 10px 30px rgba(0,0,0,.5)',
        color: '#fff', borderRadius: '99px', padding: '11px 16px', font: '600 13.5px/1.2 var(--font, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif)',
        opacity: '0', transition: 'opacity .25s, transform .4s cubic-bezier(.2,.8,.2,1)', pointerEvents: 'none', whiteSpace: 'nowrap' });
      d.body.appendChild(n);
    }
    n.textContent = GTSignIn.word(ok);
    requestAnimationFrame(() => { n.style.opacity = '1'; n.style.transform = 'translateX(-50%)'; });
    clearTimeout(signNote.t); signNote.t = setTimeout(() => { n.style.opacity = '0'; n.style.transform = 'translateX(-50%) translateY(10px)'; try { sessionStorage.removeItem(SNK); } catch (e) { } }, 3200);
  }
  // Which channel or Google account the sign-in is used as. The list is YouTube's own account menu; the choice is kept
  // by the app (setAccount), which adds it to every signed-in request.
  const acctGet = () => { try { return JSON.parse(localStorage.getItem('gt.ytacct') || 'null'); } catch (e) { return null; } };
  function acctParse(d) {
    const out = [], seen = new Set();
    for (const s of walk(d, 'accountSectionListRenderer')) {
      const g0 = txt(g(walk(s, 'googleAccountHeaderRenderer'), 0, 'email'));
      for (const a of walk(s, 'accountItem').concat(walk(s, 'accountItemRenderer'))) {
        const n = txt(a.accountName); if (!n || a.isDisabled) continue;
        const url = String(g(walk(a, 'accountSigninToken'), 0, 'signinUrl') || ''), u = (/[?&]authuser=(\d{1,2})/.exec(url) || [])[1] || '0';
        const p = String(g(walk(a, 'pageIdToken'), 0, 'pageId') || (/[?&]pageid=(\d{5,30})/.exec(url) || [])[1] || '');
        if (seen.has(u + '|' + p)) continue; seen.add(u + '|' + p);
        const th = g(a, 'accountPhoto', 'thumbnails') || [];
        out.push({ n, h: txt(a.channelHandle) || txt(a.accountByline), av: th.length ? https(th[th.length - 1].url) : '', u, p, on: !!a.isSelected, g: g0 });
      }
    }
    return out;
  }
  async function ytAccounts() {
    let l = [];
    try {
      const r = await http('GET', 'https://www.youtube.com/getAccountSwitcherEndpoint', { 'User-Agent': WEB_UA, 'Accept-Language': 'en', 'X-GT-Auth': '1' });
      if (r.status === 200) l = acctParse(JSON.parse(r.text.replace(/^[^{]*/, '')));
    } catch (e) { /* the other way below */ }
    if (!l.length) l = acctParse(await itAuth('account/accounts_list', { requestType: 'ACCOUNTS_LIST_REQUEST_TYPE_CHANNEL_SWITCHER', callCircumstance: 'SWITCHING_USERS_FULL' }));
    return l;
  }
  const acctSet = a => { try { N.setAccount(a.u, a.p); localStorage.setItem('gt.ytacct', JSON.stringify({ n: a.n, h: a.h, av: a.av, u: a.u, p: a.p })); } catch (e) { } };
  const acctUI = () => window.GTAccount ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'yt-account.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  // fresh: straight after Google's page. One account: nothing is asked. Closed without choosing: the one YouTube has selected
  async function acctAsk(fresh) {
    if (fresh) try { localStorage.removeItem('gt.ytacct'); } catch (e) { }
    const l = await within(ytAccounts().catch(() => null), fresh ? 4000 : 9000);
    if (!l || !l.length) return fresh ? null : 'none';
    const was = acctGet(), now = l.find(a => was && a.u === was.u && a.p === was.p) || l.find(a => a.on) || l[0];
    if (fresh && l.length === 1) { acctSet(now); return null; }
    await acctUI();
    const a = await GTAccount.pick(l, now);
    if (a === 'add') { if (fresh) acctSet(now); N.addAccount(); return 'add'; }
    if (!a && !fresh) return null;
    acctSet(a || now);
    return a && !(was && a.u === was.u && a.p === was.p) ? 'new' : null;
  }
  let WORD = '';
  window.GTSignIn = {
    // the account in use, once the app knows it: { n: name, h: handle, av: picture }
    account() { return this.signed() ? acctGet() : null; },
    // Settings: another channel, or another Google account. Resolves 'none' when YouTube didn't send the list
    async choose() {
      const T = window.top; if (T !== window && T.GTSignIn) return T.GTSignIn.choose();
      const r = await acctAsk(false);
      if (r === 'new') { WORD = 'Now using ' + acctGet().n; this.tell(true); }
      return r;
    },
    word(ok) { let w = WORD; try { w = w || (window.top !== window && window.top.GTSignIn && window.top.GTSignIn.word(null)) || ''; } catch (e) { } return ok === null ? w : ok ? w || 'Signed in to YouTube' : 'Not signed in'; },
    all(ok, more) {
      ok = ok === undefined ? this.signed() : !!ok; WORD = '';
      if (!ok || !N.setAccount) return this.tell(ok);
      const t = () => { const a = acctGet(); if (more && a) WORD = 'Now using ' + a.n; this.tell(ok); };
      acctAsk(!more).then(r => { if (!more || r === 'new') t(); }, () => { if (!more) t(); });
      return ok;
    },
    // fn(ok): this page's sign-in rows, redrawn in place. Return true if it showed its own note about it
    on(fn) { if (typeof fn === 'function') SFN.push(fn); },
    signed() { try { return !!(N.signedIn && N.signedIn()); } catch (e) { return false; } },
    // this page's part: answers fetched signed out are dropped, then its listeners (and a page's own GT_SIGNIN) hear it
    fire(ok) {
      if (ok) { MEM.clear(); try { for (let i = sessionStorage.length - 1; i >= 0; i--) { const k = sessionStorage.key(i); if (k && k.startsWith('gtn:')) sessionStorage.removeItem(k); } } catch (e) { } }
      let own = false;
      for (const f of SFN) { try { if (f(ok) === true) own = true; } catch (e) { console.warn(e); } }
      if (typeof window.GT_SIGNIN === 'function') { try { if (window.GT_SIGNIN(ok) === true) own = true; } catch (e) { console.warn(e); } }
      return own;
    },
    // the top page: every page and frame hears it, then the note (kept a few seconds, for a page that starts over).
    // quiet: a page that isn't showing (the laptop keeps Video and Music both open): what it fetched before goes, no note
    tell(ok, quiet) {
      if (quiet) { for (const w of [window, ...frames(window)]) { try { if (w.GTSignIn) w.GTSignIn.fire(ok); } catch (e) { console.warn(e); } } return ok; }
      if (!ok) try { sessionStorage.removeItem(SNK); } catch (e) { }
      else { try { sessionStorage.setItem(SNK, String(Date.now())); } catch (e) { } try { localStorage.setItem('gt.ytoffer', String(Date.now())); } catch (e) { } }   // Music offers your YouTube Music playlists next (music-together.js)
      let own = false;
      for (const w of [window, ...frames(window)]) { try { if (w.GTSignIn && w.GTSignIn.fire(ok) && !w.GT_RUN) own = true; } catch (e) { console.warn(e); } }
      if (own) { try { sessionStorage.removeItem(SNK); } catch (e) { } } else signNote(ok);
      return ok;
    },
  };
  // a page that started over right after signing in (an older page's reload) still shows the note, once
  if (window.top === window) {
    const late = () => { try { const t = +(sessionStorage.getItem(SNK) || 0); if (t && Date.now() - t < 6000) { sessionStorage.removeItem(SNK); signNote(true); } } catch (e) { } };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', late); else late();
  }

  // ---------- downloads (DlService in the app): kept on the phone, played with no connection ----------
  // A video is saved as YouTube serves it, picture and sound in two files (up to 4K), with its captions, chapters and
  // details; a song or "audio only" is just the sound. /api/play answers with these files once one is done.
  const dlAll = () => { try { return JSON.parse(N && N.dlList ? N.dlList() : '[]') || []; } catch (e) { return []; } };
  const dlDone = vid => dlAll().find(x => x.id === vid && x.state === 'done');
  const dlOut = m => ({ id: m.id, title: m.title, channel: m.channel, h: m.h || 0, kind: m.kind, music: m.music || null, duration: m.duration || null,
    state: m.state, pct: m.pct || 0, err: m.err || null, mb: Math.round((m.bytes || m.total || 0) / 1e6), at: m.at || 0, file: m.files ? m.files[0] : null,
    thumb: '/dl/' + m.id + '/thumb.jpg' });
  function dlLocal(m) {
    const f = n => '/dl/' + m.id + '/' + n, fl = m.files || [];
    const v = fl.find(n => n.startsWith('v.')), a = fl.find(n => n.startsWith('a.'));
    const au = a ? [{ lang: m.language || 'und', name: 'Original', original: true, url: f(a), fid: 'dla' }] : [];
    return {
      mode: 'direct', hls: { video: [], audio: null }, qualities: v ? [{ h: m.h, fps: m.fps || null, codec: m.codec || '', url: f(v), fid: 'dlv' }] : [],
      audios: au, dash: null, muxed: v ? null : (a ? f(a) : null), captions: m.captions || [], storyboard: null,
      duration: m.duration, title: m.title, language: m.language || null, description: m.description || '', channel_id: m.channel_id, channel: m.channel,
      chapters: m.chapters || [], likes: null, views: m.views || null, comments: null, tags: [], heatmap: [], categories: null,
      upload_date: m.upload_date || null, fast: true, offline: true,
    };
  }
  // YouTube now and then refuses a stream's address (HTTP 403), and a download stops when the app is closed:
  // ask for new addresses and carry on from where it was, twice at most
  function dlList() {
    let R = {}; try { R = JSON.parse(sessionStorage.getItem('gt.dlretry') || '{}'); } catch (e) { R = {}; }   // counted across pages
    return dlAll().map(m => {
      if (m.state === 'failed' && /403|410|stopped/.test(m.err || '') && (R[m.id] || 0) < 2) {
        R[m.id] = (R[m.id] || 0) + 1; try { sessionStorage.setItem('gt.dlretry', JSON.stringify(R)); } catch (e) { }
        const q = new URLSearchParams(m.music ? { m: JSON.stringify(m.music), th: m.music.th || '' } : {});
        download(m.id, m.h, q).catch(() => { });
        m.state = 'downloading'; m.err = null;
      }
      return dlOut(m);
    }).sort((x, y) => y.at - x.at);
  }
  if (N && N.dlList) setTimeout(() => { try { dlList(); } catch (e) { } }, 5000);
  async function download(vid, h, qs) {
    if (!N || !N.dlStart) return { error: 'Update genretube to download on this phone', state: 'error' };
    h = Math.max(0, parseInt(h, 10) || 0);
    const d = await play(vid, true);   // fresh addresses: each lasts about six hours
    const orig = (d.audios || [])[0] || {};
    // the sound: the original language, best quality (Opus about 130-160 kbps, else AAC 128)
    const A = ((d.dash && d.dash.audio) || []).filter(a => a.url && (!a.lang || !orig.lang || a.lang === orig.lang)).sort((x, y) => y.bw - x.bw);
    const a = A[0] ? { url: A[0].url, ext: /webm/.test(A[0].mime) ? 'webm' : 'm4a', fid: A[0].id } : orig.url ? { url: orig.url, ext: 'm4a', fid: orig.fid } : null;
    if (!a) return { error: 'YouTube gave no sound for this video', state: 'error' };
    const parts = [{ name: 'a.' + a.ext, url: a.url, fid: String(a.fid) }];
    let q = null;
    if (h) {
      const Q = d.qualities || [];
      q = Q.find(x => x.h <= h) || Q[Q.length - 1];
      if (q) parts.unshift({ name: 'v.' + (/^vp/.test(q.codec) ? 'webm' : 'mp4'), url: q.url, fid: String(q.fid) });
    }
    // captions: the video's own language and English, saved with it (a few seconds at most)
    const caps = [];
    const want = (d.captions || []).filter(c => !c.key.startsWith('t-'));
    const pick = [want[0], want.find(c => c.lang.startsWith('en'))].filter((c, i, l) => c && l.indexOf(c) === i);
    const got = await Promise.all(pick.map(c => Promise.race([cuesC(vid, c.key).then(cs => ({ c, cs })), new Promise(r => setTimeout(() => r(null), 8000))]).catch(() => null)));
    let music = null;
    try { music = qs.get('m') ? JSON.parse(qs.get('m')) : null; } catch (e) { music = null; }
    const th = qs.get('th') || '';
    const meta = {
      kind: q ? 'video' : music ? 'song' : 'audio', h: q ? q.h : 0, fps: q ? q.fps : null, codec: q ? q.codec : '',
      title: (music && music.t) || d.title, channel: d.channel, channel_id: d.channel_id, duration: d.duration, language: d.language,
      chapters: d.chapters || [], description: (d.description || '').slice(0, 3000), upload_date: d.upload_date || null, views: d.views || null,
      captions: [], music, at: Date.now(),
    };
    for (const g of got) if (g && g.cs && g.cs.length && N.dlPut(vid, 'c-' + g.c.key + '.json', JSON.stringify(g.cs))) caps.push(g.c);
    meta.captions = caps;
    const out = JSON.parse(N.dlStart(JSON.stringify({ id: vid, parts, meta, thumb: /^https:\/\/(i\.ytimg\.com|lh3\.googleusercontent\.com|yt3\.googleusercontent\.com)\//.test(th) ? th : `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` })));
    if (out.error) return { error: out.error, state: 'error' };
    return { id: vid, title: meta.title, h: meta.h, pct: out.pct || 0, state: out.state || 'downloading', file: parts[0].name, captions: caps.length };
  }

  // ---------- captions (server.cues) ----------
  // a translation ('t-hi'): YouTube's own caption translation refuses apps (HTTP 429), so the English captions
  // (or the automatic ones) go line by line through Google Translate's keyless endpoint, keeping YouTube's timing
  async function translateLines(lines, tl) {
    const out = [];
    for (let i = 0; i < lines.length;) {
      const chunk = []; let n = 0;
      while (i < lines.length && n + lines[i].length < 3800) { const t = lines[i].replace(/\n/g, ' ').trim() || '.'; chunk.push(t); n += t.length + 1; i++; }
      if (!chunk.length) { chunk.push(lines[i].slice(0, 3800)); i++; }
      const r = await http('POST', 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&dt=t&tl=' + encodeURIComponent(tl),
        { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': WEB_UA }, 'q=' + encodeURIComponent(chunk.join('\n')));
      if (r.status !== 200) throw new Error('translation failed (' + r.status + ')');
      const d = JSON.parse(r.text);
      let got = (d[0] || []).map(x => x[0] || '').join('').split('\n').map(x => x.trim());
      if (got.length < chunk.length) got = got.concat(chunk.slice(got.length));
      out.push(...got.slice(0, chunk.length));
    }
    return out;
  }
  async function translatedCues(vid, tl) {
    const caps = (await play(vid)).captions || [];
    // never the made-up English track itself (it is made from these); people's captions before automatic ones
    const src0 = caps.filter(c => !c.key.startsWith('t-'));
    const pick = src0.find(c => !c.auto && c.lang.startsWith('en')) || src0.find(c => !c.auto) || src0[0];
    if (!pick) throw new Error('no captions to translate');
    const src = await cuesC(vid, pick.key);
    const txt = await translateLines(src.map(c => c[2]), tl);
    return src.map((c, i) => [c[0], c[1], txt[i] || c[2]]);
  }
  async function cues(vid, key) {
    if (key.startsWith('t-')) return translatedCues(vid, key.slice(2));
    let url = SUBS[vid + '|' + key];
    if (!url) { await play(vid); url = SUBS[vid + '|' + key]; }
    if (!url) { await play(vid, true); url = SUBS[vid + '|' + key]; }
    if (!url) throw new Error('no such caption track');
    url = /[?&]fmt=/.test(url) ? url.replace(/([?&])fmt=[^&]*/, '$1fmt=json3') : url + '&fmt=json3';
    const d = await getJSON(url, { 'User-Agent': WEB_UA });
    const evs = (d.events || []).filter(e => e.segs);
    const out = [];
    const r2 = x => Math.round(x * 100) / 100;
    if (!key.startsWith('a-')) {
      for (const e of evs) {
        const t = e.segs.map(x => x.utf8 || '').join('').trim();
        if (t && t !== '\n') { const a = e.tStartMs / 1000; out.push([r2(a), r2(a + (e.dDurationMs || 2000) / 1000), t.replace(/[ \t]+/g, ' ')]); }
      }
      return out;
    }
    const words = [];
    for (const e of evs) {
      if (e.aAppend) continue;
      for (const x of e.segs) { const w = (x.utf8 || '').trim(); if (w && w !== '\n') words.push([(e.tStartMs + (x.tOffsetMs || 0)) / 1000, w]); }
    }
    words.sort((a, b) => a[0] - b[0]);
    let line = [], start = null;
    const flush = end => { if (line.length) out.push([r2(start), r2(end), line.join(' ')]); line = []; start = null; };
    words.forEach(([t, w], i) => {
      const nxt = i + 1 < words.length ? words[i + 1][0] : t + 1.5;
      if (start === null) start = t;
      line.push(w);
      const n = line.join(' ').length;
      if (n >= 42 || nxt - t > 1.2 || t - start > 3.6 || (n > 24 && /[.?!,]$/.test(w))) flush(nxt - t > 1.2 ? Math.min(nxt, t + 1.6) : nxt);
    });
    flush(words.length ? words[words.length - 1][0] + 1.5 : 0);
    for (let i = 0; i < out.length - 1; i++) out[i][1] = Math.min(out[i][1], out[i + 1][0]);
    return out;
  }
  const cuesC = (vid, key) => cached(['cues', vid, key], 6 * 3600, () => cues(vid, key)).then(cs => { try { if (!key.startsWith('t-')) J.keepTranscript(vid, key, cs); } catch (e) { } return cs; });
  async function transcript(vid) {
    const caps = (await play(vid)).captions || [];
    const pref = caps.filter(c => !c.auto && c.lang.startsWith('en')).concat(caps.filter(c => c.auto && c.lang.startsWith('en')), caps);
    const key = pref.length ? pref[0].key : null;
    if (!key) return { key: null, cues: [] };
    return { key, cues: await cuesC(vid, key) };
  }

  // ---------- comments ----------
  // YouTube's watch-next answer: comments token, related videos and the upload date, fetched once per video
  const nextOf = vid => cached(['next', vid], 1800, () => it('next', { videoId: vid }));
  const MON = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
  const vmeta = vid => cached(['vmeta', vid], 6 * 3600, async () => {
    const d = await nextOf(vid);
    const out = {};
    if (otOn()) { const t = txt(g(walk(d, 'videoPrimaryInfoRenderer'), 0, 'title')); if (t) out.title = t; }
    const dt = walk(d, 'dateText').map(txt).find(Boolean) || '';
    const m = /([A-Z][a-z]{2})\w* (\d{1,2}), (\d{4})/.exec(dt);
    if (m && MON[m[1]]) out.upload_date = m[3] + String(MON[m[1]]).padStart(2, '0') + m[2].padStart(2, '0');
    else {   // recent uploads say "3 days ago" or "Streamed 5 hours ago" instead of a date
      const r = /(\d+)\s*(second|minute|hour|day|week|month|year)s?\s+ago/i.exec(dt);
      if (r) { const n = +r[1], u = r[2].toLowerCase(), d = new Date(); if (/second|minute|hour/.test(u)) out.upload_at = Date.now() - n * { second: 1e3, minute: 6e4, hour: 36e5 }[u]; d.setDate(d.getDate() - (u === 'year' ? n * 365 : u === 'month' ? n * 30 : u === 'week' ? n * 7 : u === 'day' ? n : 0));
        out.upload_date = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); }
    }
    // chapters as YouTube's player bar has them (the creator's, or YouTube's automatic key moments), not only from the description
    const seen = new Set(), ch = [];
    const addCh = (t, title) => { t = Math.round(t); if (title && !seen.has(t)) { seen.add(t); ch.push({ start: t, title }); } };
    for (const c of walk(d, 'chapterRenderer')) addCh((+c.timeRangeStartMillis || 0) / 1000, txt(c.title));
    if (ch.length < 2) for (const c of walk(d, 'macroMarkersListItemRenderer')) { const t = g(c, 'onTap', 'watchEndpoint', 'startTimeSeconds'); if (t != null) addCh(+t, txt(c.title)); }
    if (ch.length > 1) out.chapters = ch.sort((a, b) => a.start - b.start);
    // "Most replayed": the heatmap over the seek bar
    const hm = walk(d, 'markers').find(a => Array.isArray(a) && a.length > 10 && a[0] && a[0].intensityScoreNormalized != null);
    // plain numbers 0..1, one per slice, as server.py sends them (the page draws and finds the peak from numbers)
    // YouTube's own AI-written summary, where it has one (shown labelled as such, and only while the setting is on)
    const vs = walk(d, 'videoSummaryContentViewModel')[0];
    if (vs) { const t = (vs.paragraphs || []).map(p => g(p, 'videoSummaryParagraphViewModel', 'text', 'content')).filter(Boolean).join('\n\n'); if (t) out.summary = t.slice(0, 2000); }
    if (hm) out.heatmap = hm.map(x => Math.max(0, Math.min(1, +x.intensityScoreNormalized || 0)));
    return out;
  });
  async function threadToken(vid) {
    const d = await nextOf(vid);
    const sec = walk(d, 'itemSectionRenderer').filter(s => s.sectionIdentifier === 'comment-item-section');
    return sec.length ? g(walk(sec, 'continuationCommand'), 0, 'token') : null;
  }
  function parseComments(d) {
    const ents = {};
    for (const m of g(d, 'frameworkUpdates', 'entityBatchUpdate', 'mutations') || []) {
      const p = m.payload || {};
      for (const k in p) ents[m.entityKey || p[k].key] = p[k];
    }
    let items = [];
    for (const a of d.onResponseReceivedEndpoints || []) for (const k of ['reloadContinuationItemsCommand', 'appendContinuationItemsAction']) items = items.concat(g(a, k, 'continuationItems') || []);
    const out = []; let nxt = null, header = null;
    for (const x of items) {
      if (x.commentsHeaderRenderer) {
        const h = x.commentsHeaderRenderer;
        header = { count: txt(h.countText).replace(' Comments', '').replace(' Comment', ''), sorts: [] };
        for (const s of g(h, 'sortMenu', 'sortFilterSubMenuRenderer', 'subMenuItems') || []) header.sorts.push({ name: s.title, token: g(s, 'serviceEndpoint', 'continuationCommand', 'token'), on: !!s.selected });
        continue;
      }
      if (x.continuationItemRenderer) {
        const c = x.continuationItemRenderer;
        nxt = g(c, 'continuationEndpoint', 'continuationCommand', 'token') || g(c, 'button', 'buttonRenderer', 'command', 'continuationCommand', 'token');
        continue;
      }
      const th = x.commentThreadRenderer;
      const vm = th ? g(th, 'commentViewModel', 'commentViewModel') : x.commentViewModel;
      if (!vm) continue;
      const ce = ents[vm.commentKey] || {}, st = ents[vm.toolbarStateKey] || {};
      const pr = ce.properties || {}, au = ce.author || {}, tb = ce.toolbar || {};
      const rt = th ? g(walk(th.replies || {}, 'continuationCommand'), 0, 'token') : null;
      out.push({
        id: pr.commentId || vm.commentId, u: au.displayName || '', cid: au.channelId, av: au.avatarThumbnailUrl,
        verified: !!au.isVerified, creator: !!au.isCreator, artist: !!au.isArtist,
        x: g(pr, 'content', 'content') || '', ago: pr.publishedTime || '',
        likes: num(tb.likeCountNotliked) || 0, likesText: (tb.likeCountNotliked || '').trim(), replies: num(tb.replyCount) || 0,
        hearted: st.heartState === 'TOOLBAR_HEART_STATE_HEARTED', heartBy: (tb.heartActiveTooltip || '').replace('❤ by ', ''),
        pinned: vm.pinnedText || '', rtok: rt,
      });
    }
    return [out, nxt, header];
  }
  function comments(vid, token) {
    return cached(['c', vid, token || null], 900, async () => {
      const t = token || await threadToken(vid);
      if (!t) return { list: [], next: null, off: true };
      const [lst, nxt, hd] = parseComments(await it('next', { continuation: t }));
      const out = { list: lst, next: nxt };
      if (hd) Object.assign(out, { count: hd.count, sorts: hd.sorts });
      return out;
    });
  }

  // ---------- channels ----------
  function lockup(l, ch, cid) {
    const md = g(l, 'metadata', 'lockupMetadataViewModel') || {};
    const parts = [];
    // since December 2026 the count comes as just "2.5M" next to a play icon, with "2.5 million views" only in the
    // accessibility label; it is written back with "views" so everything below reads it as before
    for (const r of g(md, 'metadata', 'contentMetadataViewModel', 'metadataRows') || []) for (const p of r.metadataParts || []) {
      const t = txt(p.text) || '', lab = String(p.accessibilityLabel || '');
      parts.push(!/view/i.test(t) && (/\bviews?\b/i.test(lab) || g(p, 'leadingIcon', 'name') === 'PLAY_ARROW_OUTLINED') && /^[\d.,]+\s*[KMB]?$/i.test(t.trim()) ? t.trim() + ' views' : t);
    }
    let badge = '';
    for (const b of walk(l.contentImage || {}, 'thumbnailBadgeViewModel')) { if (b && b.text) { badge = txt(b.text); break; } }
    if (!cid) {
      const be = walk(md, 'browseEndpoint').find(b => String(b.browseId || '').startsWith('UC'));
      if (be) { cid = be.browseId; ch = ch || parts.find(p => p && !p.includes('view') && !p.includes('ago') && !/^[\d:]+$/.test(p)) || null; }
    }
    const vp = parts.find(p => p.toLowerCase().includes('view'));
    // the length: the badge ("37:57"), else the spoken label ("37 minutes, 57 seconds") YouTube sends in some layouts
    let dur = badge.includes(':') ? hms(badge) : null;
    if (dur == null) for (const x of walk(l.contentImage || {}, 'accessibilityText').concat(walk(l, 'accessibilityLabel'))) {
      const m = String(x || '').match(/(?:(\d+) hours?,?\s*)?(?:(\d+) minutes?,?\s*)?(?:(\d+) seconds?)?\s*$/);
      if (m && (m[1] || m[2] || m[3])) { dur = (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0); break; }
    }
    const avs = g(md, 'image', 'decoratedAvatarViewModel', 'avatar', 'avatarViewModel', 'image', 'sources') || [];
    const av = avs.length ? noteAv(cid, https(avs[avs.length - 1].url)) : (cid && AVS[cid]) || null;
    return { id: l.contentId, t: txt(md.title), ch: ch || null, cid: cid || null, av, dur,
      views: vp ? num(vp) : null, ago: parts.find(p => p.includes('ago') || p.includes('Streamed')) || '' };
  }
  function videoRenderer(v, ch, cid) {
    const own = g(v, 'ownerText', 'runs', 0) || g(v, 'longBylineText', 'runs', 0) || {};
    // a collaboration ("A and B", "A and 2 more") opens a list of channels instead of one: take the first, the uploader
    const be = g(own, 'navigationEndpoint', 'browseEndpoint') || walk(own.navigationEndpoint || {}, 'browseEndpoint').find(b => /^UC[\w-]{22}$/.test(b.browseId || ''))
      || g(v, 'channelThumbnailSupportedRenderers', 'channelThumbnailWithLinkRenderer', 'navigationEndpoint', 'browseEndpoint') || {};
    const th = g(v, 'channelThumbnailSupportedRenderers', 'channelThumbnailWithLinkRenderer', 'thumbnail', 'thumbnails') || [];
    return { id: v.videoId, t: txt(v.title), ch: own.text || ch || null, cid: be.browseId || cid || null,
      handle: (be.canonicalBaseUrl || '').replace(/^\//, ''), av: th.length ? noteAv(be.browseId || cid, https(th[th.length - 1].url)) : ((be.browseId || cid) && AVS[be.browseId || cid]) || null,
      dur: hms(txt(v.lengthText)), views: num(txt(v.viewCountText)), ago: txt(v.publishedTimeText),
      live: /LIVE_NOW|"Live"|"LIVE"/.test(JSON.stringify(v.badges || [])) || (!v.lengthText && /watching/.test(txt(v.viewCountText))) || undefined,
      snip: (v.detailedMetadataSnippets || []).map(s => txt(s.snippetText)).join('').slice(0, 220) || txt(v.descriptionSnippet).slice(0, 220) };
  }
  function header(d, cid) {
    const ph = g(d, 'header', 'pageHeaderRenderer', 'content', 'pageHeaderViewModel');
    const out = { id: cid };
    const md = g(d, 'metadata', 'channelMetadataRenderer') || {};
    if (ph) {
      out.name = txt(g(ph, 'title', 'dynamicTextViewModel', 'text'));
      const srcs = g(ph, 'image', 'decoratedAvatarViewModel', 'avatar', 'avatarViewModel', 'image', 'sources') || [];
      out.av = srcs.length ? noteAv(cid, srcs[srcs.length - 1].url) : null;
      const parts = [];
      for (const r of g(ph, 'metadata', 'contentMetadataViewModel', 'metadataRows') || []) for (const p of r.metadataParts || []) parts.push(txt(p.text));
      out.handle = parts.find(p => p.startsWith('@')) || null;
      const sp = parts.find(p => p.includes('subscriber')); out.subs = sp ? num(sp) : null;
      const vp = parts.find(p => /\bvideos?\b/.test(p)); out.nv = vp ? num(vp) : null;
      const bs = g(ph, 'banner', 'imageBannerViewModel', 'image', 'sources') || [];
      out.banner = bs.length ? bs[bs.length - 1].url : null;
      out.verified = JSON.stringify(g(ph, 'title') || {}).includes('Verified');
      out.links = txt(g(ph, 'attribution', 'attributionViewModel', 'text')).trim();
    } else {
      const c4 = g(d, 'header', 'c4TabbedHeaderRenderer') || {};
      out.name = c4.title;
      const th = g(c4, 'avatar', 'thumbnails') || []; out.av = th.length ? th[th.length - 1].url : null;
      out.subs = num(txt(c4.subscriberCountText));
      const bn = g(c4, 'banner', 'thumbnails') || []; out.banner = bn.length ? bn[bn.length - 1].url : null;
    }
    out.name = out.name || md.title;
    if (!out.av) { const th = g(md, 'avatar', 'thumbnails') || []; out.av = th.length ? th[th.length - 1].url : null; }
    out.desc = md.description || '';
    out.url = md.vanityChannelUrl || '';
    // phone-sized pictures: the largest avatar is 900 px and the largest banner 2560 px, far more than a phone shows
    out.av = https(out.av); out.banner = https(out.banner);
    if (out.av) out.av = out.av.replace(/=s\d+(-|$)/, '=s176$1');
    if (out.banner) out.banner = out.banner.replace(/=w\d+(-|$)/, '=w1080$1');
    return out;
  }
  function grid(d, ch, cid) {
    let vids = walk(d, 'lockupViewModel').filter(l => l.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO').map(l => lockup(l, ch, cid));
    vids = vids.concat(walk(d, 'videoRenderer').map(v => videoRenderer(v, ch, cid)));
    let nxt = null;
    for (const c of walk(d, 'continuationItemRenderer')) nxt = nxt || g(c, 'continuationEndpoint', 'continuationCommand', 'token');
    return [vids.filter(v => v.id), nxt];
  }
  const channel = cid => cached(['ch', cid], 1800, async () => {
    const d = await it('browse', { browseId: cid, params: 'EgZ2aWRlb3PyBgQKAjoA' });
    const h = header(d, cid);
    const [vids, nxt] = grid(d, h.name, cid);
    const sorts = {};
    for (const c of walk(d, 'chipViewModel')) { const t = g(c, 'tapCommand', 'innertubeCommand', 'continuationCommand', 'token'); if (c.text && t) sorts[c.text.toLowerCase()] = t; }
    return Object.assign(h, { videos: vids, next: nxt, sorts });
  });
  const channelMore = (cid, token) => cached(['chm', cid, token], 1800, async () => { const [videos, next] = grid(await it('browse', { continuation: token }), null, cid); return { videos, next }; });
  const channelSearch = (cid, q) => cached(['chs', cid, q.toLowerCase()], 1800, async () => ({ videos: grid(await it('browse', { browseId: cid, params: 'EgZzZWFyY2jyBgQKAloA', query: q }), null, cid)[0] }));

  // ---------- the other channel tabs, as YouTube's app has them ----------
  const TABP = { home: 'EghmZWF0dXJlZPIGBAoCMgA=', shorts: 'EgZzaG9ydHPyBgUKA5oBAA==', live: 'EgdzdHJlYW1z8gYECgJ6AA==', playlists: 'EglwbGF5bGlzdHPyBgQKAkIA', posts: 'EgVwb3N0c_IGBAoCSgA=' };
  function shortItems(d, ch, cid) {
    return walk(d, 'shortsLockupViewModel').map(x => {
      const id = g(x, 'onTap', 'innertubeCommand', 'reelWatchEndpoint', 'videoId') || String(x.entityId || '').replace(/^shorts-shelf-item-/, '');
      const acc = String(x.accessibilityText || '');
      const m = /,\s*([\d.,]+\s*(?:thousand|million|billion)?)\s*views?/i.exec(acc);
      return { id, t: txt(g(x, 'overlayMetadata', 'primaryText')) || acc.replace(/,\s*[\d.,]+\s*(thousand|million|billion)?\s*views?[\s\S]*$/i, ''), views: m ? bigNum(m[1]) : null, ch, cid, short: true };
    }).filter(x => /^[\w-]{11}$/.test(x.id || ''));
  }
  function playlistItems(d) {
    return walk(d, 'lockupViewModel').filter(l => l.contentType === 'LOCKUP_CONTENT_TYPE_PLAYLIST' || l.contentType === 'LOCKUP_CONTENT_TYPE_PODCAST').map(l => {
      const md = g(l, 'metadata', 'lockupMetadataViewModel') || {};
      const badge = walk(l.contentImage || {}, 'thumbnailBadgeViewModel').map(b => txt(b.text)).find(Boolean) || '';
      const srcs = walk(l.contentImage || {}, 'sources')[0] || [];
      const parts = []; for (const r of g(md, 'metadata', 'contentMetadataViewModel', 'metadataRows') || []) for (const p of r.metadataParts || []) parts.push(txt(p.text));
      return { id: l.contentId, t: txt(md.title), n: num(badge), thumb: srcs.length ? https(srcs[srcs.length - 1].url) : null, upd: parts.find(p => /updated|ago/i.test(p)) || '' };
    }).filter(x => x.id);
  }
  function postItems(d) {
    return walk(d, 'backstagePostRenderer').map(p => {
      const imgs = walk(p.backstageAttachment || {}, 'backstageImageRenderer').map(b => { const t = g(b, 'image', 'thumbnails') || []; return t.length ? https(t[t.length - 1].url) : null; }).filter(Boolean);
      const vid = walk(p.backstageAttachment || {}, 'videoRenderer')[0];
      const poll = walk(p.backstageAttachment || {}, 'pollRenderer')[0];
      const reply = walk(p.actionButtons || {}, 'replyButton')[0] || {};
      return { id: p.postId, text: (g(p, 'contentText', 'runs') || []).map(r => r.text || '').join(''), ago: txt(p.publishedTimeText), likes: num(txt(p.voteCount)),
        comments: num(txt(g(reply, 'buttonRenderer', 'text'))), imgs: imgs.slice(0, 4), video: vid ? videoRenderer(vid) : null,
        poll: poll ? { n: txt(poll.totalVotes), choices: (poll.choices || []).map(c => txt(c.text)) } : null };
    }).filter(x => x.id);
  }
  // Home: the video the creator features, then the creator's own shelves (series, playlists) in their order
  function homeOf(d, ch, cid) {
    const fv = walk(d, 'channelVideoPlayerRenderer')[0];
    const featured = fv ? { id: fv.videoId, t: txt(fv.title), views: num(txt(fv.viewCountText)), ago: txt(fv.publishedTimeText), cid, ch } : null;
    const shelves = walk(d, 'shelfRenderer').map(sh => {
      const be = walk(sh.title || {}, 'browseEndpoint')[0] || {};
      const pl = /^VL/.test(be.browseId || '') ? be.browseId.slice(2) : null;
      const kind = /videos/.test(be.params ? atob(decodeURIComponent(be.params)).replace(/[^a-z]/g, '') : '') ? 'videos' : pl ? 'playlist' : 'other';
      const vids = walk(sh, 'lockupViewModel').filter(l => l.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO').map(l => lockup(l, ch, cid)).filter(v => v.id);
      const shorts = shortItems(sh, ch, cid);
      const pls = playlistItems(sh);
      return { t: txt(sh.title), sub: txt(sh.subtitle), pl, kind, videos: vids, shorts, playlists: pls };
    }).filter(x => x.t && (x.videos.length || x.shorts.length || x.playlists.length));
    return { featured, shelves };
  }
  const chTab = (cid, tab, token) => cached(['ct', cid, tab, token || null], 1800, async () => {
    if (!TABP[tab]) throw Object.assign(new Error('no such tab'), { code: 404 });
    const d = await it('browse', token ? { continuation: token } : { browseId: cid, params: TABP[tab] });
    const h = token ? {} : header(d, cid), ch = h.name || null;
    const next = g(walk(d, 'continuationCommand').filter(c => c && c.token).slice(-1), 0, 'token');
    const sorts = {};
    for (const c of walk(d, 'chipViewModel')) { const t = g(c, 'tapCommand', 'innertubeCommand', 'continuationCommand', 'token'); if (c.text && t) sorts[c.text.toLowerCase()] = t; }
    if (tab === 'home') return homeOf(d, ch, cid);
    if (tab === 'shorts') return { items: shortItems(d, ch, cid), next, sorts };
    if (tab === 'live') return { items: walk(d, 'lockupViewModel').filter(l => l.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO').map(l => lockup(l, ch, cid)).filter(v => v.id), next, sorts };
    if (tab === 'playlists') return { items: playlistItems(d), next };
    return { items: postItems(d), next };
  });
  // About: links, join date, total views, country (the panel behind the header's "...more")
  const chAbout = cid => cached(['cab', cid], 6 * 3600, async () => {
    const d = await it('browse', { browseId: cid });
    const tok = g(walk(d.header || {}, 'continuationCommand'), 0, 'token');
    if (!tok) return {};
    const a = walk(await it('browse', { continuation: tok }), 'aboutChannelViewModel')[0] || {};
    return { desc: a.description || '', joined: txt(a.joinedDateText).replace(/^Joined\s*/, ''), views: num(txt(a.viewCountText)), subs: num(txt(a.subscriberCountText)),
      videos: num(txt(a.videoCountText)), country: a.country || '', url: a.displayCanonicalChannelUrl || '',
      links: (a.links || []).map(l => { const c = l.channelExternalLinkViewModel || {}; return { t: txt(c.title).replace(/[:\s]+$/, ''), u: txt(c.link) }; }).filter(x => x.u) };
  });

  // ---------- search ----------
  function varint(n) { const out = []; for (; ;) { let b = n & 0x7f; n >>>= 7; out.push(b | (n ? 0x80 : 0)); if (!n) return out; } }
  // YouTube's own search, as its app asks it: no type filter unless one is picked, so the answer keeps the channel
  // card, the "Latest from" shelf and the Shorts shelves in YouTube's order. type: '' (all), 'video', 'live'
  function searchParams(sort, date, length, type) {
    const sorts = { date: 2, views: 3, rating: 1 }, dates = { hour: 1, today: 2, week: 3, month: 4, year: 5 }, lens = { short: 1, long: 2, medium: 3 };
    let f = [];
    if (dates[date]) f = f.concat([0x08], varint(dates[date]));
    if (type === 'video' || lens[length]) f = f.concat([0x10], varint(1));
    if (lens[length]) f = f.concat([0x18], varint(lens[length]));
    if (type === 'live') f = f.concat([0x40], varint(1));
    const top = (sorts[sort] ? [0x08].concat(varint(sorts[sort])) : []).concat(f.length ? [0x12].concat(varint(f.length), f) : []);
    return top.length ? btoa(String.fromCharCode.apply(null, top)) : '';
  }
  // "1.2 million views" / "364K views" -> a number
  const bigNum = s => { const m = /([\d.,]+)\s*(thousand|million|billion|[KMB])?\b/i.exec(s || ''); if (!m) return null; const v = parseFloat(m[1].replace(/,/g, '')); const k = (m[2] || '').toLowerCase(); return isFinite(v) ? Math.round(v * ({ thousand: 1e3, k: 1e3, million: 1e6, m: 1e6, billion: 1e9, b: 1e9 }[k] || 1)) : null; };
  // the Shorts YouTube puts in a search answer (its shelves), with the channel when the shelf names it
  function shortsOf(d, chans) {
    const out = [], seen = new Set();
    const shelves = walk(d, 'gridShelfViewModel').concat(walk(d, 'reelShelfRenderer'));
    const one = (x, cid, ch) => {
      const id = g(x, 'onTap', 'innertubeCommand', 'reelWatchEndpoint', 'videoId') || String(x.entityId || '').replace(/^shorts-shelf-item-/, '') || x.videoId;
      if (!/^[\w-]{11}$/.test(id || '') || seen.has(id)) return;
      seen.add(id);
      const acc = String(x.accessibilityText || txt(g(x, 'accessibility', 'accessibilityData', 'label')) || '');
      const t = txt(g(x, 'overlayMetadata', 'primaryText')) || txt(x.headline) || acc.replace(/,\s*[\d.,]+\s*(thousand|million|billion)?\s*views[\s\S]*$/i, '');
      const m = /,\s*([\d.,]+\s*(?:thousand|million|billion)?)\s*views?,\s*([^-]+?ago)/i.exec(acc);
      out.push({ id, t, ch: ch || null, cid: cid || null, views: m ? bigNum(m[1]) : bigNum(txt(x.viewCountText)), ago: m ? m[2].trim() : '', dur: null, short: true });
    };
    for (const sh of shelves) {
      const head = txt(g(sh, 'header', 'sectionHeaderViewModel', 'headline')) || txt(sh.title);
      const hm = /^Latest Shorts from (.+)$/i.exec(head || '');
      const c = hm ? (chans || []).find(x => x.name === hm[1]) : null;
      walk(sh, 'shortsLockupViewModel').forEach(x => one(x, c && c.id, c && c.name));
      walk(sh, 'reelItemRenderer').forEach(x => one(x, c && c.id, c && c.name));
    }
    return out;
  }
  function channelRen(c) {
    const th = g(c, 'thumbnail', 'thumbnails') || [{}];
    const a = txt(c.videoCountText), b = txt(c.subscriberCountText);
    const subs = a.includes('subscriber') ? a : b.includes('subscriber') ? b : '';
    const handle = b.startsWith('@') ? b : a.startsWith('@') ? a : '';
    return { id: c.channelId, name: txt(c.title), handle, subs: subs ? num(subs) : null, desc: txt(c.descriptionSnippet).slice(0, 220),
      av: https(th[th.length - 1].url), verified: JSON.stringify(c.ownerBadges || []).includes('BADGE_STYLE_TYPE_VERIFIED') };
  }
  const searchPage = (q, sort, date, length, token, type) => cached(['s', q.toLowerCase(), sort, date, length, token || null, type || ''], 1200, async () => {
    const params = searchParams(sort, date, length, type);
    const d = await it('search', token ? { continuation: token } : Object.assign({ query: q }, params ? { params } : {}));
    const channels = walk(d, 'channelRenderer').map(channelRen).filter(c => c.id);
    // videos come in two shapes: the old videoRenderer and the newer lockup (later pages are mostly lockups, which were
    // dropped, so search seemed to run dry after a page or two)
    const seen = new Set(), all = [];
    for (const v of walk(d, 'videoRenderer').map(x => videoRenderer(x)).concat(walk(d, 'lockupViewModel').filter(l => l.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO').map(l => lockup(l, null, null)))) if (v.id && !seen.has(v.id)) { seen.add(v.id); all.push(v); }
    // a video under a minute in the list is a Short too
    const shorts = shortsOf(d, channels).concat(all.filter(v => v.dur && v.dur < 61).map(v => Object.assign({}, v, { short: true })));
    // the page's own "more" marker is the last continuation item; the first continuationCommand can be a shelf's
    // (Shorts, "people also watched"), which led back to page one
    const ci = walk(d, 'continuationItemRenderer'), last = ci.length ? ci[ci.length - 1] : null;
    const next = d.gtPage ? null : (last && g(last, 'continuationEndpoint', 'continuationCommand', 'token')) || g(walk(d, 'continuationCommand'), 0, 'token');
    return { videos: all.filter(v => !(v.dur && v.dur < 61)), shorts, channels, next };
  });
  const suggest = q => cached(['sg', q.toLowerCase()], 3600, async () => {
    const s = await getText('https://suggestqueries-clients6.youtube.com/complete/search?client=youtube&ds=yt&hl=en&gl=us&q=' + encodeURIComponent(q), { 'User-Agent': WEB_UA });
    const m = /\(([\s\S]*)\)\s*$/.exec(s);
    const arr = m ? JSON.parse(m[1]) : [];
    return ((arr[1]) || []).map(x => x[0]).slice(0, 10);
  });
  const channelResults = q => cached(['cr', q.toLowerCase()], 1800, async () => {
    const d = await it('search', { query: q, params: 'EgIQAg==' });
    return walk(d, 'channelRenderer').slice(0, 20).map(channelRen);
  });
  const related = vid => cached(['rel', vid], 6 * 3600, async () => {
    const d = await nextOf(vid);
    return walk(d, 'lockupViewModel').map(l => lockup(l, null, null)).filter(x => x.id && x.id !== vid);
  });

  // ---------- your own YouTube home feed (only when you signed in, Feed tab) ----------
  // The request is marked X-GT-Auth: the app adds the session Google set when you signed in (MainActivity.ytAuth).
  // Nothing here sees the cookies. Every video still goes through the slop check before the Feed shows it.
  async function itAuth(ep, body) {
    const b = Object.assign({ context: { client: { clientName: 'WEB', clientVersion: '2.20251201.01.00', hl: 'en', gl: 'US' } } }, body);
    const r = await http('POST', `https://www.youtube.com/youtubei/v1/${ep}?prettyPrint=false`, { 'Content-Type': 'application/json', 'User-Agent': WEB_UA, 'X-YouTube-Client-Name': '1', 'X-YouTube-Client-Version': '2.20251201.01.00', 'X-GT-Auth': '1' }, b);
    if (!r.status || r.status >= 400) throw new Error('YouTube said ' + r.status);
    return JSON.parse(r.text);
  }
  async function ytHome(tok) {
    if (!N.signedIn || !N.signedIn()) return { signedIn: false, videos: [], next: null };
    const d = await itAuth('browse', tok ? { continuation: tok } : { browseId: 'FEwhat_to_watch' });
    const logged = /"key":"logged_in","value":"1"/.test(JSON.stringify(g(d, 'responseContext', 'serviceTrackingParams') || []));
    const vids = [];
    for (const ri of walk(d, 'richItemRenderer')) {
      const c = ri.content || {};
      if (c.videoRenderer) vids.push(videoRenderer(c.videoRenderer));
      else if (c.lockupViewModel && c.lockupViewModel.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO') vids.push(lockup(c.lockupViewModel, null, null));
    }
    let next = null;
    for (const c of walk(d, 'continuationItemRenderer')) next = next || g(c, 'continuationEndpoint', 'continuationCommand', 'token');
    // your home feed is new at every asking, so its titles as written are asked by video, all in one request
    if (otOn()) { const ids = vids.map(v => v.id).filter(i => i && !otm().has(i)).slice(0, 50), l = ids.length ? await within(videosMeta(ids).catch(() => null), 2500) : null, T = new Map(((l && l.videos) || []).map(v => [v.id, v.t]));
      let n = 0; vids.forEach(v => { const t = T.get(v.id) || otm().get(v.id); if (t && t !== v.t) { v.t = t; otm().set(v.id, t); n++; } }); if (n) otSave(); }
    // long videos only: YouTube's Shorts shelf names no channel, so its Shorts can't be checked (the Feed's Shorts come from checked channels)
    return { signedIn: logged, videos: vids.filter(v => v.id && v.cid && !v.live && !(v.dur && v.dur < 61)), next };
  }

  // the channels you subscribe to on YouTube (signed in only): the subscriptions page, every page of it
  async function ytSubs() {
    if (!N.signedIn || !N.signedIn()) return { signedIn: false, channels: [] };
    const out = new Map();
    let d = await itAuth('browse', { browseId: 'FEchannels' });
    for (let page = 0; page < 40 && d; page++) {
      for (const k of ['channelRenderer', 'gridChannelRenderer']) for (const c of walk(d, k)) {
        if (!c.channelId || out.has(c.channelId)) continue;
        const th = (g(c, 'thumbnail', 'thumbnails') || []).slice(-1)[0];
        // on this page YouTube puts the handle where the subscriber count usually goes, and the count where the video count goes
        const hs = txt(c.subscriberCountText) || '', vc = txt(c.videoCountText) || '';
        out.set(c.channelId, { id: c.channelId, name: txt(c.title) || '', av: th ? (th.url.startsWith('//') ? 'https:' + th.url : th.url) : '', handle: hs.startsWith('@') ? hs : '', subs: /subscriber/i.test(vc) ? vc : (/subscriber/i.test(hs) ? hs : '') });
      }
      let tok = null;
      for (const c of walk(d, 'continuationItemRenderer')) tok = tok || g(c, 'continuationEndpoint', 'continuationCommand', 'token');
      d = tok ? await itAuth('browse', { continuation: tok }).catch(() => null) : null;
    }
    return { signedIn: true, channels: [...out.values()] };
  }

  // ---------- following feed (RSS) and playlist import ----------
  // One answer per channel for everything that reads it (Feed, Following, Shorts, the slop check), kept between app starts.
  // How long depends on the channel: one that posted in the last two days is asked again after half an hour, one that
  // posts now and then after three hours, a quiet one after twelve
  const rssLife = l => { const t = Math.max(0, ...l.map(x => Date.parse(x.pub) || 0)), d = (Date.now() - t) / 864e5; return !t ? 86400 : d < 2 ? 1800 : d < 14 ? 10800 : 43200; };
  const FDNO = new Map();   // channels whose uploads could not be asked for just now, and why: Following says so instead of "you've seen everything"
  const rssAll = (cid, lv) => kept(['rss', cid], rssLife, () => rssAsk(cid, lv));
  const rssAsk = (cid, lv) => rssGet(cid, lv).then(l => { FDNO.delete(cid); return l; }, e => { FDNO.set(cid, String(e && e.message || '')); throw e; });
  const rssGet = async (cid, lv, sh) => {
    await take(lv);
    const r = await http('GET', 'https://www.youtube.com/feeds/videos.xml?' + (sh ? 'playlist_id=UUSH' + cid.slice(2) : 'channel_id=' + cid), { 'User-Agent': WEB_UA });
    if (r.status === 404) return [];   // the channel is gone: not asked again today
    if (!r.status || r.status >= 400) throw new Error('HTTP ' + r.status);
    const doc = new DOMParser().parseFromString(r.text, 'application/xml');
    const ch = (doc.querySelector(sh ? 'feed > author > name' : 'feed > title') || {}).textContent || '';   // the Shorts list is titled "Short videos"
    const out = [];
    for (const e of doc.getElementsByTagName('entry')) {
      const link = (e.getElementsByTagName('link')[0] || { getAttribute: () => '' }).getAttribute('href') || '';
      const short = !!sh || link.includes('/shorts/');
      const sr = e.getElementsByTagName('media:starRating')[0];
      const vidEl = e.getElementsByTagName('yt:videoId')[0] || e.getElementsByTagNameNS('http://www.youtube.com/xml/schemas/2015', 'videoId')[0];
      const st = e.getElementsByTagName('media:statistics')[0] || e.getElementsByTagNameNS('http://search.yahoo.com/mrss/', 'statistics')[0];
      out.push({ id: vidEl ? vidEl.textContent : '', t: (e.getElementsByTagName('title')[0] || {}).textContent || '', ch, cid,
        pub: (e.getElementsByTagName('published')[0] || {}).textContent || '', views: st && st.getAttribute('views') ? parseInt(st.getAttribute('views'), 10) : null, likes: sr && sr.getAttribute('count') != null ? parseInt(sr.getAttribute('count'), 10) : null, short });
    }
    return out;
  };
  // One creator's Shorts and nothing else: YouTube keeps such a list for every channel, the newest 15 in one small request
  // (the uploads above are mostly long videos, so as many Shorts took about three). It stays on the phone, so the Feed has
  // Shorts at once the next time. known: only what is here already, nothing is asked. have: whose list needs no asking now
  const shLife = l => l.length ? 43200 : 86400;
  async function shortsFeed(cids, lv, known) {
    const videos = [], have = [];
    await Promise.all(cids.slice(0, 200).map(async c => {
      const key = ['rsh', c];
      if (known) {
        const o = KM.get(kkey(key)) || await within(J.kv.get(kkey(key)).catch(() => null), 3000); if (!o || !Array.isArray(o.v)) return;
        videos.push(...o.v); if (Date.now() - o.at < shLife(o.v) * 1000) have.push(c); return;
      }
      try { videos.push(...await kept(key, shLife, () => rssGet(c, lv, true))); have.push(c); } catch (e) { }
    }));
    return { videos, have };
  }
  // "Try again" on Following: one channel is asked first. Only when YouTube answers it are the others asked too
  async function feedAgain(cids) {
    const no = cids.find(c => FDNO.has(c)); if (!no) return;
    try { sessionStorage.removeItem('gtn-shut:www.youtube.com/feeds/videos.xml'); } catch (e) { }
    try { await rssAsk(no, 0); } catch (e) { return; }
    netFresh();
  }
  // what is known at once, the rest as it comes, nine seconds at most: what comes later is there the next time
  async function feedSafe(cids, withShorts) {
    const got = new Map(), q = cids.slice(0, 150);
    await within(Promise.all(q.map(c => rssAll(c, 1).then(l => { got.set(c, l); }).catch(() => { }))), 9000);
    return [].concat(...q.map(c => got.get(c) || stale(['rss', c]) || [])).filter(x => withShorts || !x.short).sort((a, b) => (a.pub < b.pub ? 1 : a.pub > b.pub ? -1 : 0));
  }
  async function playlist(url) {
    const m = /[?&]list=([\w-]+)/.exec(url) || /^(PL[\w-]+|UU[\w-]+|OL[\w-]+|FL[\w-]+)$/.exec(url.trim());
    if (!m) throw new Error('That is not a YouTube playlist link');
    const pid = m[1];
    return cached(['pl', pid], 600, async () => {
      const d = await it('browse', { browseId: 'VL' + pid });
      const title = txt(g(d, 'header', 'pageHeaderRenderer', 'pageTitle')) || g(d, 'metadata', 'playlistMetadataRenderer', 'title') || 'Imported playlist';
      const take = (o, vids) => {
        walk(o, 'lockupViewModel').filter(l => l.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO').forEach(l => vids.push(lockup(l)));
        for (const v of walk(o, 'playlistVideoRenderer')) {
          const own = g(v, 'shortBylineText', 'runs', 0) || {};
          vids.push({ id: v.videoId, t: txt(v.title), ch: own.text, cid: g(own, 'navigationEndpoint', 'browseEndpoint', 'browseId'), dur: parseInt(v.lengthSeconds || 0, 10) || hms(txt(v.lengthText)) });
        }
      };
      const vids = [];
      take(d, vids);
      let tok = g(walk(d, 'continuationCommand'), 0, 'token'), pages = 0;
      while (tok && pages < 15) { pages++; const c = await it('browse', { continuation: tok }); take(c, vids); tok = g(walk(c, 'continuationCommand'), 0, 'token'); }
      return { title, id: pid, videos: vids.filter(v => v.id) };
    });
  }
  // titles, lengths and channels for a list of video ids, 50 in one request (a playlist from a file has only the ids):
  // YouTube's own "watch these videos" page lists them all
  async function videosMeta(ids) {
    const out = [];
    for (let i = 0; i < ids.length; i += 50) {
      const l = ids.slice(i, i + 50);
      if (i) await new Promise(r => setTimeout(r, 1200));
      const vs = await cached(['vmeta', l.join(',')], 86400, async () => {
        const r = await http('GET', 'https://www.youtube.com/watch_videos?hl=' + (otOn() ? OTL : 'en') + '&video_ids=' + l.join(','), { 'User-Agent': WEB_UA, 'Accept-Language': otOn() ? OTL : 'en' });
        const m = r.status === 200 && /(?:var ytInitialData|window\["ytInitialData"\])\s*=\s*(\{[\s\S]*?\});\s*<\/script>/.exec(r.text);
        if (!m) throw new Error('YouTube said ' + r.status);
        return walk(JSON.parse(m[1]), 'playlistPanelVideoRenderer').filter(v => v.videoId && v.lengthText).map(v => { const own = g(v, 'shortBylineText', 'runs', 0) || {};
          return { id: v.videoId, t: txt(v.title), ch: own.text, cid: g(own, 'navigationEndpoint', 'browseEndpoint', 'browseId'), dur: hms(txt(v.lengthText)) }; });
      }).catch(() => []);
      const seen = new Set(l); vs.forEach(v => { if (seen.delete(v.id)) out.push(v); });
    }
    return { videos: out };
  }
  async function channelsMeta(cids, full) {
    const out = {}, need = [];
    // a picture already seen answers at once; only the rest load their channel page, six at a time (40 at once was slow)
    for (const c of cids.slice(0, 40)) { if (!full && AVS[c]) out[c] = { av: AVS[c] }; else need.push(c); }
    // each one is a whole channel page, so they take turns, and an answer after seven seconds waits for the next visit
    let i = 0; const lv = need.length < 3 ? 2 : 4;
    await within(Promise.all(Array.from({ length: 3 }, async () => { while (i < need.length) { const c = need[i++];
      try { await take(lv); const h = await channel(c); out[c] = { av: noteAv(c, h.av), subs: h.subs, handle: h.handle, name: h.name, verified: h.verified }; } catch (e) { } } })), 7000);
    return Object.assign({}, out);
  }

  // ---------- Wikipedia (wiki.py) ----------
  // Wikipedia answers bursts with 429 (Read along asks ~50 searches at once): two at a time, short gaps, and a wait-and-retry on 429
  const WQ = []; let wRun = 0, wLast = 0, wDirect = true;   // wDirect: off once Wikipedia refuses the in-app browser
  const wPump = () => {
    while (wRun < 2 && WQ.length) {
      const [url, res, rej] = WQ.shift(); wRun++;
      (async () => {
        for (let i = 0; ; i++) {
          const gap = wLast + 120 - Date.now(); if (gap > 0) await new Promise(r => setTimeout(r, gap));
          wLast = Date.now();
          // straight from the in-app browser (Wikipedia allows it and treats it as a browser); the bridge only if that fails
          let r;
          if (wDirect) try { const ac = new AbortController(), to = setTimeout(() => ac.abort(), 10000); try { const x = await RAW(url, { headers: { 'Api-User-Agent': 'genretube/1.20 (https://github.com/Genretube/genretube)' }, signal: ac.signal }); r = { status: x.status, text: await x.text() }; } finally { clearTimeout(to); } }
          catch (e) { r = null; }
          // refused or failed: once more through the app itself, which names itself to Wikipedia
          if (r && r.status === 429) wDirect = false;
          if (!r || !r.status || r.status === 429) r = await http('GET', url, { 'User-Agent': 'genretube/1.20 (https://github.com/Genretube/genretube)' });
          if (r.status && r.status < 400) return r.text;
          if (![0, 429, 503].includes(r.status) || i >= 4) throw new Error('HTTP ' + r.status + ' ' + url.slice(0, 60));
          wLast = Date.now() + 1500 * 2 ** i;   // everyone waits, not just this request
          await new Promise(x => setTimeout(x, 1500 * 2 ** i));
        }
      })().then(res, rej).finally(() => { wRun--; wPump(); });
    }
  };
  const wikiGet = url => new Promise((res, rej) => { WQ.push([url, res, rej]); wPump(); });
  const wikiSearch = (q, lang) => cached(['wks', lang, q], 3600, async () => {
    const d = JSON.parse(await wikiGet(`https://${lang}.wikipedia.org/w/rest.php/v1/search/page?q=${encodeURIComponent(q)}&limit=8`));
    const un = s => { const t = document.createElement('textarea'); t.innerHTML = s; return t.value; };
    return (d.pages || []).map(p => { const th = (p.thumbnail || {}).url; return { title: p.title, key: p.key, desc: p.description || '', excerpt: un((p.excerpt || '').replace(/<[^>]+>/g, '')), thumb: th && th.startsWith('//') ? 'https:' + th : th }; });
  });
  // which of these names are Wikipedia articles, 50 to a request (wiki.py titles): name -> {title, desc}
  async function wikiTitles(names, lang) {
    const out = {}, all = [...new Set(names.filter(Boolean))];
    for (let i = 0; i < all.length; i += 50) {
      const part = all.slice(i, i + 50);
      const u = `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&redirects=1&prop=description%7Cpageprops&ppprop=disambiguation&origin=*&titles=` + encodeURIComponent(part.join('|'));
      let q = {};
      try { q = JSON.parse(await wikiGet(u)).query || {}; } catch (e) { continue; }
      const step = {}, redir = new Set();
      for (const x of (q.normalized || []).concat(q.redirects || [])) step[x.from] = x.to;
      for (const x of q.redirects || []) redir.add(x.from);
      const pages = {};
      for (const p of q.pages || []) pages[p.title] = p;
      for (const n of part) {
        let t = n; const seen = new Set();
        let via = false;
        while (step[t] && !seen.has(t)) { seen.add(t); if (redir.has(t)) via = true; t = step[t]; }
        const p = pages[t];
        if (!p || p.missing || p.invalid || (p.pageprops && 'disambiguation' in p.pageprops)) continue;
        out[n] = { title: p.title, desc: p.description || '', redir: via };
      }
    }
    return out;
  }
  // summaries of up to 20 articles in one request (the cards of a video's topics): title -> {title, desc, extract, thumb}
  async function wikiSummaries(titles, lang) {
    const out = {};
    for (let i = 0; i < titles.length; i += 20) {
      const part = titles.slice(i, i + 20);
      const u = `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&redirects=1&prop=extracts%7Cpageimages%7Cdescription&exintro=1&explaintext=1&exlimit=20&piprop=thumbnail&pithumbsize=330&origin=*&titles=` + encodeURIComponent(part.join('|'));
      let q = {};
      try { q = JSON.parse(await wikiGet(u)).query || {}; } catch (e) { continue; }
      const step = {};
      for (const x of (q.normalized || []).concat(q.redirects || [])) step[x.from] = x.to;
      const pages = {};
      for (const p of q.pages || []) pages[p.title] = p;
      for (const n of part) {
        let t = n; const seen = new Set();
        while (step[t] && !seen.has(t)) { seen.add(t); t = step[t]; }
        const p = pages[t];
        if (!p || p.missing || !p.extract) continue;
        out[n] = { title: p.title, desc: p.description || '', extract: p.extract.split('\n')[0].slice(0, 1200), thumb: (p.thumbnail || {}).source };
      }
    }
    return out;
  }
  const wikiSummary = (t, lang) => cached(['wksum', lang, t], 3600, async () => {
    const d = JSON.parse(await wikiGet(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/` + encodeURIComponent(t.replace(/ /g, '_'))));
    return { title: d.title, desc: d.description, extract: d.extract, thumb: (d.thumbnail || {}).source, url: ((d.content_urls || {}).desktop || {}).page };
  });
  const hesc = x => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
  const SKIPC = /\b(mw-ref|reference|mw-editsection|navbox|vertical-navbox|reflist|refbegin|metadata|ambox|hatnote|noprint|mw-empty-elt|sistersitebox|portal|shortdescription|mw-references|toc|sidebar|side-box|gallery|mbox-small|mw-kartographer|navigation-not-searchable|mw-cite-backlink|haudio|IPA)\b/;
  const wikiPage = (title, lang) => cached(['wkp', lang, title], 3600, async () => {
    const t = encodeURIComponent(title.replace(/ /g, '_'));
    const raw = await wikiGet(`https://${lang}.wikipedia.org/api/rest_v1/page/html/${t}`);
    const doc = new DOMParser().parseFromString(raw, 'text/html');
    const shown = (doc.querySelector('title') || {}).textContent || title;
    const facts = [];
    let lead = null;
    const info = doc.querySelector('table.infobox');
    if (info) {
      for (const tr of info.querySelectorAll('tr')) {
        const th = tr.querySelector('th'), td = tr.querySelector('td');
        if (th && td) facts.push([th.textContent.trim(), td.textContent.replace(/\s+/g, ' ').trim()]);
      }
      const im = [...info.querySelectorAll('img')].find(i => +(i.getAttribute('width') || 0) >= 120);
      if (im) lead = https(im.getAttribute('src'));
    }
    doc.querySelectorAll('style,script,table,svg,link,meta,[role=note],#coordinates,[typeof^="mw:Extension/references"]').forEach(e => e.remove());
    doc.querySelectorAll('[class]').forEach(e => { if (SKIPC.test(e.getAttribute('class') || '')) e.remove(); });
    const toc = [];
    const KEEP = new Set(['P', 'H2', 'H3', 'H4', 'UL', 'OL', 'LI', 'B', 'STRONG', 'I', 'EM', 'BLOCKQUOTE', 'FIGURE', 'FIGCAPTION', 'IMG', 'A', 'SUB', 'SUP', 'BR', 'DL', 'DT', 'DD', 'SECTION', 'CITE', 'Q', 'ABBR', 'SMALL', 'SPAN']);
    let hid = 0;
    const clean = el => {
      let s = '';
      for (const n of el.childNodes) {
        if (n.nodeType === 3) { s += n.textContent.replace(/&/g, '&amp;').replace(/</g, '&lt;'); continue; }
        if (n.nodeType !== 1) continue;
        const tag = n.tagName;
        if (!KEEP.has(tag)) { s += clean(n); continue; }
        if (tag === 'SECTION' || tag === 'SPAN') { s += clean(n); continue; }
        if (tag === 'IMG') { const src = https(n.getAttribute('src')); if (src && +(n.getAttribute('width') || 0) >= 80) s += `<img src="${src}" alt="">`; continue; }
        if (tag === 'BR') { s += '<br>'; continue; }
        const lt = tag.toLowerCase();
        if (tag === 'A') { const href = n.getAttribute('href') || ''; const m = /^\.\/([^#?]+)/.exec(href); s += m ? `<a data-wiki="${hesc(decodeURIComponent(m[1]).replace(/_/g, ' '))}" href="#">${clean(n)}</a>` : clean(n); continue; }
        if (tag === 'H2' || tag === 'H3') { const id = 'h' + (++hid); const ht = n.textContent.trim(); toc.push({ id, t: ht, l: tag === 'H2' ? 2 : 3 }); s += `<${lt} id="${id}">${clean(n)}</${lt}>`; continue; }
        s += `<${lt}>${clean(n)}</${lt}>`;
      }
      return s;
    };
    let h = clean(doc.body);
    h = h.replace(/<p>\s*<\/p>|<li>\s*<\/li>|<a>\s*<\/a>|<figure>\s*<\/figure>/g, '').replace(/(\s*<br>\s*){2,}/g, '<br>').replace(/\s?\(\s*(?:[;,]\s*)*\)/g, '');
    const words = h.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
    let s = {};
    try { s = await wikiSummary(title, lang); } catch (e) { }
    return { title: shown, desc: s.desc, html: h, facts, image: lead || s.thumb || null, toc, words, minutes: Math.max(1, Math.round(words / 230)),
      url: `https://${lang}.wikipedia.org/wiki/${t}`, license: 'Text from Wikipedia, CC BY-SA 4.0' };
  });

  // ---------- the computer's judging, on the phone (gt-judge.js) ----------
  const load = p => _fetch(p).then(r => r.json());
  const J = window.GT_JUDGE({ idle: () => FG === 0, it: it1, walk, g, txt, http, getJSON, getText, cached, channel, channelMore, channelResults, comments, nextOf, play, cuesC: (v, k) => cuesC(v, k),
    transcript: v => transcript(v), translate: (l, tl) => translateLines(l, tl), wikiSearch, wikiPage, wikiSummary, wikiTitles, wikiSummaries, searchPage, channelsMeta, lockup, load, take, kept, rssAll });
  // kept answers nobody read for a month go, once a day
  setTimeout(() => idle(() => { try { const d = new Date().toDateString(); if (localStorage.getItem('gtn:tidy') === d) return; localStorage.setItem('gtn:tidy', d); J.kv.tidy(30 * 864e5).catch(() => { }); } catch (e) { } }), 25000);
  const verdicts = () => J.ready().then(() => ({}));

  // ---------- bringing your YouTube subscriptions: a job in the background ----------
  // Started from Settings. Every page carries it on (it is kept in localStorage), each channel gets the slop check and a
  // place, and when all are done a small note says the report is ready. Nothing is followed until you choose on it.
  const SJ = 'gt.subjob';
  const sjGet = () => { try { return JSON.parse(localStorage.getItem(SJ) || 'null'); } catch (e) { return null; } };
  const sjPut = j => { try { localStorage.setItem(SJ, JSON.stringify(j)); } catch (e) { } return j; };
  let sjBusy = false;
  async function sjStart() {
    const cur = sjGet();
    if (cur && (cur.state === 'checking' || cur.state === 'ready')) { sjPump(); return cur; }
    const d = await ytSubs();
    if (!d.signedIn) return { state: 'error', msg: 'Sign in to YouTube first.' };
    if (!d.channels.length) return { state: 'error', msg: 'No subscriptions on this YouTube account.' };
    const j = sjPut({ state: 'checking', at: Date.now(), ch: d.channels, res: {}, cat: {}, seen: false });
    sjPump();
    return j;
  }
  // the same check for channels read from a file (subs-file.js), no account needed; ones already in a report stay in it
  window.GT_SUBJOB = list => {
    const cur = sjGet(), old = cur && cur.state !== 'done' ? cur : null, have = new Set(((old && old.ch) || []).map(c => c.id));
    const add = list.filter(c => UC.test(c.id) && !have.has(c.id)).map(c => ({ id: c.id, name: c.name || c.id, av: c.av || '', handle: c.handle || '' }));
    const j = old || { ch: [], res: {}, cat: {} };
    j.ch = j.ch.concat(add); j.file = true; j.seen = false;
    if (add.length || j.state !== 'ready') { j.state = 'checking'; j.at = Date.now(); }
    sjPut(j); if (j.state === 'checking') sjPump();
    return j;
  };
  async function sjPump() {
    if (sjBusy) return; sjBusy = true;
    try {
      for (;;) {
        const j = sjGet();
        if (!j || j.state !== 'checking') break;
        const pend = j.ch.map(c => c.id).filter(id => !j.res[id]);
        if (pend.length) {
          let r = {};
          for (let i = 0; i < pend.length; i += 60) { try { Object.assign(r, await J.autocheck(pend.slice(i, i + 60), false, true)); } catch (e) { } }
          const j2 = sjGet(); if (!j2 || j2.state !== 'checking') break;
          for (const [id, v] of Object.entries(r)) if (v && typeof v === 'object') j2.res[id] = { v: v.verdict, why: v.why || '', g: v.g || '', s: v.s || '', sure: v.g_sure !== false, cat: !!v.cat };
          // still unchecked after 45 minutes: listed as not checked, your call
          const left = j2.ch.filter(c => !j2.res[c.id]);
          if (!left.length || Date.now() - j2.at > 45 * 60e3) { left.forEach(c => { j2.res[c.id] = { v: 'unchecked', why: 'Couldn’t be checked yet' }; }); j2.state = 'ready'; j2.doneAt = Date.now(); }
          sjPut(j2);
          if (j2.state === 'ready') { sjNote(); break; }
        }
        await new Promise(res => setTimeout(res, 4000));
      }
    } finally { sjBusy = false; }
  }
  // the small note: on any page but a playing video and the report itself
  function sjNote() {
    const j = sjGet();
    // the report is index.html#subs on the phone, subs.html on the laptop (the laptop shows the note on its own pages, not in the ones it runs out of sight)
    const rep = window.GT_DESKTOP ? 'subs.html' : 'index.html#subs';
    if (!j || j.state !== 'ready' || j.seen || /watch\.html|subs\.html/.test(location.pathname) || (/index\.html/.test(location.pathname) && location.hash === '#subs') || !document.body) return;
    if (window.GT_DESKTOP && /[?&]run=1(&|$)/.test(location.search)) return;
    if (document.getElementById('gt-sjn')) return;
    const n = document.createElement('div'); n.id = 'gt-sjn'; n.setAttribute('role', 'status');
    n.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 72px);z-index:96;background:#f1f1f1;color:#000;border-radius:12px;padding:10px 10px 10px 14px;display:flex;align-items:center;gap:10px;max-width:min(476px,calc(100vw - 24px));width:max-content;font:500 13.5px/18px Roboto,system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.45)';
    const pass = Object.values(j.res).filter(r => r.v !== 'rejected').length;
    n.innerHTML = `<span>Your YouTube subscriptions report is ready · ${pass} of ${j.ch.length} passed</span><a href="${rep}" style="color:#065fd4;font-weight:600;text-decoration:none;white-space:nowrap">Have a look</a><button aria-label="Later" style="background:none;border:0;font-size:18px;line-height:1;padding:2px 4px;color:#555">×</button>`;
    n.querySelector('a').onclick = () => { n.remove(); };
    n.querySelector('button').onclick = () => { const k = sjGet(); if (k) { k.seen = true; sjPut(k); } n.remove(); };
    document.body.appendChild(n);
  }
  setTimeout(() => { const j = sjGet(); if (j && j.state === 'checking') sjPump(); else if (j && j.state === 'ready') sjNote(); }, 2500);
  const LONG = 8 * 60;
  let MUS = null;
  const ID = /^[\w-]{11}$/, UC = /^UC[\w-]{22}$/;
  async function route(path, qs) {
    let m;
    // the video itself never waits for the slop judge's rules and model to load (they are only for checks)
    if (path === '/api/health') return { ok: true, phone: true };
    if ((m = /^\/api\/play\/([\w-]{11})$/.exec(path))) { const dl = dlDone(m[1]); return dl ? dlLocal(dl) : play(m[1], !!qs.get('fresh')).then(r => { const t = r && otOn() && otm().get(m[1]); return t ? Object.assign({}, r, { title: t }) : r; }); }
    if ((m = /^\/api\/download\/([\w-]{11})$/.exec(path))) return download(m[1], qs.get('h'), qs);
    if (path === '/api/downloads') return dlList();
    if ((m = /^\/api\/dldel\/([\w-]{11})$/.exec(path))) { if (N && N.dlDelete) N.dlDelete(m[1]); return { ok: true }; }
    if (path === '/api/dlfree') return { free: N && N.dlFree ? +N.dlFree() : null };
    // Music (gt-music.js): YouTube Music's catalogue, lyrics and scrobbles
    if ((m = /^\/api\/m\/lyrics\/([\w-]{11})$/.exec(path)) && dlDone(m[1])) {   // a downloaded song keeps its lyrics
      try { const r = await fetch('/dl/' + m[1] + '/c-lyrics.json'); if (r.ok) return await r.json(); } catch (e) { /* not saved: ask */ }
    }
    if (path.startsWith('/api/m/')) { if (!MUS && window.GTM) MUS = window.GTM({ http, cached }); if (MUS) return MUS.route(path, qs); }
    if ((m = /^\/api\/comments\/([\w-]{11})$/.exec(path))) return comments(m[1], qs.get('c'));
    if ((m = /^\/api\/cues\/([\w-]{11})\/([\w.-]+)$/.exec(path))) {
      const dl = dlDone(m[1]);
      if (dl && (dl.captions || []).some(c => c.key === m[2])) return fetch('/dl/' + m[1] + '/c-' + m[2] + '.json').then(r => r.json());
      return cuesC(m[1], m[2]);
    }
    await J.ready();
    if ((m = /^\/api\/cues\/([\w-]{11})\/([\w.-]+)$/.exec(path))) return cuesC(m[1], m[2]);
    if ((m = /^\/api\/transcript\/([\w-]{11})$/.exec(path))) return transcript(m[1]);
    if ((m = /^\/api\/vmeta\/([\w-]{11})$/.exec(path))) return vmeta(m[1]);
    if (path === '/api/tsearch') return J.tsearch(qs.get('q') || '', (qs.get('ids') || '').split(',').filter(x => ID.test(x)).slice(0, 600));
    if (path === '/api/tprefetch') return J.tprefetch((qs.get('ids') || '').split(',').filter(x => ID.test(x)).slice(0, 200));
    if ((m = /^\/api\/channel\/(UC[\w-]{22})$/.exec(path))) {
      const cid = m[1];
      if (qs.get('q')) return channelSearch(cid, qs.get('q'));
      if (qs.get('c')) return channelMore(cid, qs.get('c'));
      const out = Object.assign({}, await channel(cid));
      out.check = J.verdictOf(cid);
      return out;
    }
    if ((m = /^\/api\/chtab\/(UC[\w-]{22})$/.exec(path))) {
      const out = await chTab(m[1], qs.get('tab') || '', qs.get('c'));
      if (out.items) out.items = out.items.map(x => x.text !== undefined ? x : Object.assign({}, x, { flag: J.flagOf(x.t || '', '', '') }));
      return out;
    }
    if ((m = /^\/api\/chabout\/(UC[\w-]{22})$/.exec(path))) return chAbout(m[1]);
    if (path === '/api/vmeta') return videosMeta((qs.get('ids') || '').split(',').filter(i => ID.test(i)).slice(0, 1000));
    if (path === '/api/chmeta') return channelsMeta((qs.get('ids') || '').split(',').filter(i => UC.test(i)));
    if (path === '/api/csearch') return (await channelResults(qs.get('q') || '')).map(c => Object.assign({}, c, { check: J.verdictOf(c.id), flag: J.flagOf('', c.name, c.handle) }));
    if (path === '/api/suggest') return (qs.get('q') || '').trim() ? suggest(qs.get('q')) : [];
    if (path === '/api/feed') { const l = (qs.get('ids') || '').split(',').filter(i => UC.test(i)); if (qs.get('again') === '1') await feedAgain(l); return feedSafe(l, qs.get('shorts') === '1'); }
    if (path === '/api/shorts') return shortsFeed((qs.get('ids') || '').split(',').filter(i => UC.test(i)), Math.min(5, Math.max(0, +(qs.get('lv') || 2) || 0)), qs.get('known') === '1');
    if (path === '/api/feedstate') { const l = (qs.get('ids') || '').split(',').filter(i => UC.test(i)), no = l.filter(i => FDNO.has(i)); return { asked: l.length, failed: no.length, why: no.length ? plain(FDNO.get(no[0])) : '' }; }
    if (path === '/api/playlist') return playlist(qs.get('u') || '');
    if (path === '/api/vsearch' || path === '/api/search') {
      const q = (qs.get('q') || '').trim();
      if (!q) throw Object.assign(new Error('empty search'), { code: 400 });
      const out = await searchPage(q, qs.get('sort') || '', qs.get('date') || '', qs.get('len') || '', qs.get('c'), qs.get('type') || '');
      const vs = out.videos.map(v => {
        const chk = J.verdictOf(v.cid);
        const [g_, s_] = gPlace(chk, v.t);
        return Object.assign({}, v, { check: chk, flag: J.flagOf(v.t, v.ch, v.handle), bait: Math.round(J.titleBait(v.t) * 100) / 100, g: g_, s: s_ });
      });
      const sh = (out.shorts || []).map(v => Object.assign({}, v, { check: v.cid ? J.verdictOf(v.cid) : null, flag: J.flagOf(v.t, v.ch || '', ''), bait: Math.round(J.titleBait(v.t) * 100) / 100 }));
      const cs = (out.channels || []).map(c => Object.assign({}, c, { check: J.verdictOf(c.id), flag: J.flagOf('', c.name, c.handle) }));
      return { videos: vs, shorts: sh, channels: cs, next: out.next };
    }
    if ((m = /^\/api\/similar\/(UC[\w-]{22})$/.exec(path))) return J.similar(m[1], qs.get('bg') === '1');
    if ((m = /^\/api\/related\/([\w-]{11})$/.exec(path))) {
      const items = (await related(m[1])).filter(r => (r.dur || 0) >= LONG);
      const checks = await J.autocheck([...new Set(items.map(r => r.cid).filter(Boolean))]);
      return items.map(r => {
        const c = checks[r.cid], chk = c && typeof c === 'object' ? c : null;
        const [g_, s_] = gPlace(chk, r.t);
        return Object.assign({}, r, { check: chk, flag: J.quickFlag(r.t, r.ch), g: g_, s: s_ });
      });
    }
    if ((m = /^\/api\/topics\/([\w-]{11})$/.exec(path))) return J.topics(m[1]);
    if (path === '/api/ythome') {
      const out = await ytHome(qs.get('c') || '');
      const checks = out.videos.length ? await J.autocheck([...new Set(out.videos.map(r => r.cid))]) : {};
      out.videos = out.videos.map(r => {
        const c = checks[r.cid], chk = c && typeof c === 'object' ? c : null;
        const [g_, s_] = gPlace(chk, r.t);
        return Object.assign({}, r, { check: chk, pend: c === 'pending', flag: J.quickFlag(r.t, r.ch), bait: Math.round(J.titleBait(r.t) * 100) / 100, g: g_, s: s_ });
      });
      return out;
    }
    if (path === '/api/ytsubs') return ytSubs();
    if (path === '/api/ytsubs/start') return sjStart();
    if (path === '/api/ytsubs/job') return sjGet();
    if (path === '/api/signin') { if (N.signIn) N.signIn(); return { ok: !!N.signIn }; }
    if (path === '/api/signout') { if (N.signOut) N.signOut(); return { ok: true }; }
    if (path === '/api/signedin') return { signedIn: !!(N.signedIn && N.signedIn()), can: !!N.signIn };
    // Wikidata's query service, for Paths (the in-app browser's own request to it fails)
    if (path === '/api/sparql') return getJSON('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(qs.get('q') || ''), { 'User-Agent': 'genretube/1.20 (https://github.com/Genretube/genretube)', Accept: 'application/sparql-results+json' });
    if (path === '/api/wiki/search') return wikiSearch(qs.get('q') || '', qs.get('lang') || 'en');
    if (path === '/api/wiki/page') return wikiPage(qs.get('t') || '', qs.get('lang') || 'en');
    if (path === '/api/wiki/summary') return wikiSummary(qs.get('t') || '', qs.get('lang') || 'en');
    if (path === '/api/genrefeed') return J.genreFeed(qs.get('g') || '', qs.get('s') || '');
    if (path === '/api/discovered') return J.discovered();
    if (path === '/api/shared') return J.shared();   // channels people added, and what you share (app/gt-share.js)
    if (path === '/api/sharedch') return J.sharedCh((qs.get('ids') || '').split(',').filter(x => UC.test(x)).slice(0, 40), qs.get('g') || '');
    if (path === '/api/share') return J.share(qs.get('do') || '', qs.get('c') || '', qs.get('g') || '', qs.get('n') || '');
    if (path === '/api/autocheck') return J.autocheck((qs.get('ids') || '').split(',').filter(x => UC.test(x)).slice(0, 60), qs.get('first') === '1');
    if (path === '/api/ailabel') {
      const ids = (qs.get('ids') || '').split(',').filter(x => ID.test(x)).slice(0, 40);
      // only the ones known within seven seconds; the others are still being asked and are there the next time
      const out = {}, lv = ids.length > 1 ? 3 : 0;
      await within(Promise.all(ids.map(id => J.ailabel(id, lv).then(l => { if (l != null) out[id] = l; }).catch(() => { }))), 7000);
      return Object.assign({}, out);
    }
    if (path === '/api/check') return J.check(qs.get('c') || '', qs.get('fresh') === '1', qs.get('quick') === '1');
    throw Object.assign(new Error('unknown endpoint'), { code: 404 });
  }

  // what went wrong as a sentence, never a status number and an address. The pages tell "refused" from "no answer" by it (app/net-say.js)
  const plain = m => {
    m = String(m || 'failed'); if (/asked too often|asked for a rest/.test(m)) return 'YouTube isn’t answering right now';
    const sp = /^Spotify said (\d+)/.exec(m); if (sp) return sp[1] === '0' ? 'No answer from Spotify' : 'Spotify isn’t answering right now';
    const h = /^(?:YouTube says: )?(?:HTTP|YouTube(?: Music)? said) (\d+)(?: (https?:\S*))?/.exec(m); if (!h || (h[2] && !/youtube|google/.test(h[2]))) return m;
    return h[1] === '403' || h[1] === '429' ? 'YouTube isn’t answering right now' : h[1] === '0' || h[1] >= 500 ? 'No answer from YouTube' : 'YouTube doesn’t have this one';
  };
  const _fetch = window.fetch.bind(window);
  let FG = 0;
  window.fetch = function (input, init) {
    let url;
    try { url = new URL(typeof input === 'string' ? input : input.url, location.href); } catch (e) { return _fetch(input, init); }
    if (url.origin !== location.origin || !url.pathname.startsWith('/api/') || url.pathname === '/api/media') return _fetch(input, init);
    // what the person is waiting for goes first: the background queues (slop checks, transcripts) pause while FG > 0
    const fg = !/^\/api\/(autocheck|tprefetch|ailabel|chmeta)$/.test(url.pathname);
    if (fg) FG++;
    const done = () => { if (fg) FG--; };
    return route(url.pathname, url.searchParams).finally(done).then(
      d => new Response(JSON.stringify(d === undefined ? null : d), { status: 200, headers: { 'Content-Type': 'application/json' } }),
      e => { console.warn('gtn', url.pathname, e && e.message); return new Response(JSON.stringify({ error: plain(e && e.message) }), { status: (e && e.code) || 502, headers: { 'Content-Type': 'application/json' } }); });
  };

  // no service worker inside the app; the Web Share sheet goes through Android's own
  try { if (navigator.serviceWorker) navigator.serviceWorker.register = () => Promise.resolve({}); } catch (e) { }
  if (!navigator.share && N.share) navigator.share = d => { N.share([d && d.title, d && d.text, d && d.url].filter(Boolean).join('\n')); return Promise.resolve(); };
  if (!navigator.canShare && N.share) navigator.canShare = () => true;
  // YouTube-sized pages: the narrower layout width set when the page loaded follows the phone when it turns
  // (landscape would otherwise blow the portrait width up to the whole wide screen)
  if (N.vpWidth && N.uiScale) {
    // the scale is pinned too (minimum = maximum): a width change alone left the old scale in place, 2.4x in landscape
    // read each time: Settings' Size changes it while the page is open (GT_FITVP, settings8.js). At 1 the page's own line is left alone, unless this page had another size before
    let fitted = false;
    const fitVp = () => { const k0 = Math.round(Math.max(1, +N.uiScale()) * 100) / 100, m = document.querySelector('meta[name=viewport]'); if (!m || (k0 <= 1.01 && !fitted)) return; fitted = true; const k = k0.toFixed(2), want = 'width=' + N.vpWidth() + ', initial-scale=' + k + ', minimum-scale=' + k + ', maximum-scale=' + k + ', viewport-fit=cover'; if (m.content !== want) m.content = want; };
    fitVp(); window.GT_FITVP = fitVp;
    let vpT = 0; const soon = () => { clearTimeout(vpT); vpT = setTimeout(fitVp, 80); setTimeout(fitVp, 450); };
    addEventListener('orientationchange', soon); addEventListener('resize', soon);
    try { matchMedia('(orientation: portrait)').addEventListener('change', soon); } catch (e) { }
  }
  // copying (transcripts, links) goes through Android's clipboard: the in-app browser's own one often says no
  if (N.copy) try {
    const w = t => N.copy(String(t == null ? '' : t)) ? Promise.resolve() : Promise.reject(new Error('copy failed'));
    if (navigator.clipboard) navigator.clipboard.writeText = w; else Object.defineProperty(navigator, 'clipboard', { value: { writeText: w }, configurable: true });
  } catch (e) { }
  // ---------- picture in picture through Android (the in-app browser has no web PiP) ----------
  const pipCss = document.createElement('style');
  pipCss.textContent = 'html.gt-pip,html.gt-pip body{background:#000!important;overflow:hidden!important}html.gt-pip body *{visibility:hidden!important}'
    + 'html.gt-pip video.gt-pipv{visibility:visible!important;position:fixed!important;left:0!important;top:0!important;right:auto!important;bottom:auto!important;'
    + 'width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;object-fit:contain!important;transform:none!important;'
    + 'z-index:2147483647!important;background:#000!important;margin:0!important;border-radius:0!important;opacity:1!important}'
    // the video's containers (the mini player is moved with a transform): a transformed parent would hold a fixed video inside it
    + 'html.gt-pip .gt-pipa{transform:none!important;filter:none!important;contain:none!important;will-change:auto!important;perspective:none!important;clip-path:none!important}';
  (document.head || document.documentElement).appendChild(pipCss);
  // the buttons in the picture-in-picture window
  window.GT_PIPACT = a => {
    if (a === 'pause') uncut();   // paused on purpose: nothing plays on by itself after another app's ad
    const GM = speaker();   // Music here, or the song in the page behind the mini player
    // the lock screen's, the always-on display's or a watch's progress bar: go to that place (milliseconds)
    if (/^seek:\d+$/.test(a)) {
      const at = +a.slice(5) / 1000;
      if (GM) { try { GM.act('seek', at); } catch (e) { } }
      else if (typeof seek === 'function' && typeof E !== 'undefined' && E) { try { seek(at); } catch (e) { } }
      else { const v = mainVideo(); if (v) try { v.currentTime = at; } catch (e) { } }
      setTimeout(() => sendPos(true), 150);
      return;
    }
    if (a === 'play' || a === 'pause') {   // from earbuds and headsets: only act when it changes something
      const on = [...document.querySelectorAll('video,audio')].some(m => !m.paused && !m.ended) || !!(typeof E !== 'undefined' && E && E.a && !E.a.paused) || !!(GM && !window.GT_MUSIC && kidMusic()) || musLoading();   // musLoading: also a song that plays on the laptop and is worked from here
      if ((a === 'play') === on) return;
      a = 'toggle';
    }
    // Music speaks for itself: its own play, pause, next and previous
    if (GM) { try { return GM.act(a); } catch (e) { return; } }
    if (a === 'prev') return;   // the notification's Previous is for Music; a video has no song before it
    if (a === 'next') { try { if (typeof openVideo === 'function' && typeof nextId === 'function') { const n = nextId(); if (n) openVideo(n); } } catch (e) { } return; }
    try {
      if (a === 'toggle' && typeof togglePlay === 'function') return togglePlay();
      if (a !== 'toggle' && typeof seekBy === 'function') return seekBy(a === 'back' ? -10 : 10);
    } catch (e) { }
    const ms = [...document.querySelectorAll('video,audio')], m = ms.find(x => !x.paused) || ms[0];
    if (!m) return;
    if (a === 'toggle') { if (m.paused) m.play().catch(() => {}); else ms.forEach(x => x.pause()); }
    else ms.forEach(x => { try { x.currentTime = Math.max(0, x.currentTime + (a === 'back' ? -10 : 10)); } catch (e) { } });
  };
  const autoPipOn = () => { try { return typeof ST === 'undefined' || !ST || ST.autoPip !== false; } catch (e) { return true; } };
  // a video with something loaded: the new player (Shaka, since 1.21) attaches it through a <source> element, with no src
  // attribute, so checking only src saw no video at all and picture-in-picture never started
  const loaded = v => !v.dataset.nopip && !!(v.getAttribute('src') || v.currentSrc || v.querySelector('source'));   // nopip: the Feed's muted previews
  const mainVideo = () => [...document.querySelectorAll('video')].find(v => loaded(v) && !v.paused) || [...document.querySelectorAll('video')].find(v => loaded(v) && v.videoWidth);
  let lastRep = '', lastNP = '', lastPos = '';
  // where it is and how long it is, for the progress bar on the lock screen, the always-on display and watches.
  // Android moves the bar on by itself while it plays, so this is sent when something changes, and every 15 seconds.
  // the Music page behind a minimised video (in watch.html's frame) gets this script too, but only the top page speaks
  // to Android; so the top page looks behind it: music playing there is what plays, unless the top's own video plays
  // (GitHub #48: with a paused video in the mini player, the song never reached the lock screen, island or widgets)
  const kidMusic = () => {
    for (const f of document.querySelectorAll('iframe')) {
      try {
        const w = f.contentWindow; if (!w || !w.GT_MUSIC) continue;
        if ([...w.document.querySelectorAll('audio,video')].some(m => !m.dataset.nopip && !m.paused && !m.ended) || (w.GT_MUSIC.loading && w.GT_MUSIC.loading())) return w.GT_MUSIC;
      } catch (e) { /* not ours */ }
    }
    return null;
  };
  // a song on its way after Next counts as playing: the lock screen and the notification don't flick to paused between songs
  const musLoading = () => { try { return !!(window.GT_MUSIC && GT_MUSIC.loading && GT_MUSIC.loading()); } catch (e) { return false; } };
  const ownPlaying = () => [...document.querySelectorAll('video,audio')].some(m => !m.dataset.nopip && !m.paused && !m.ended) || !!(typeof E !== 'undefined' && E && E.a && !E.a.paused) || musLoading();
  // whose song the lock screen, the island and their buttons are about; null: the video's. A song behind the mini player
  // keeps them while it is paused, until the video plays again
  let spoke = null;
  const speaker = () => {
    if (window.GT_MUSIC) return window.GT_MUSIC;
    if (ownPlaying()) return null;
    const k = kidMusic(); if (k) return k;
    if (spoke) for (const f of document.querySelectorAll('iframe')) { try { if (f.contentWindow && f.contentWindow.GT_MUSIC === spoke) return spoke; } catch (e) { /* not ours */ } }
    return (spoke = null);
  };
  function where() {
    const GM = speaker();
    try { const p = GM && GM.pos && GM.pos(); if (p) return p; } catch (e) { }
    try { if (typeof E !== 'undefined' && E && typeof E.t === 'number') return { t: E.t, d: typeof D === 'number' ? D : 0, r: E.rate || 1 }; } catch (e) { }
    const v = mainVideo(); return v ? { t: v.currentTime || 0, d: v.duration || 0, r: v.playbackRate || 1 } : null;
  }
  let posAt = 0;
  function sendPos(force, isPlaying) {
    if (framed || !N.progress) return;
    const p = where(); if (!p) return;
    const GM = speaker(), music = !!GM;
    if (isPlaying == null) isPlaying = ownPlaying() || !!(GM && !window.GT_MUSIC && kidMusic());
    const key = [isPlaying, Math.round(p.d || 0), p.r || 1, music].join();
    if (!force && key === lastPos && Date.now() - posAt < 15000) return;
    lastPos = key; posAt = Date.now();
    try { N.progress(p.t || 0, isFinite(p.d) ? p.d || 0 : 0, p.r || 1, isPlaying, music); } catch (e) { }
  }
  // only the top page speaks for what plays: the page behind the mini player (an iframe, which gets this script too)
  // reported "nothing playing, no video" when it loaded, and Android, believing the last report, gave no picture-in-picture
  const framed = (() => { try { return window.top !== window; } catch (e) { return true; } })();
  let ownWas = false;
  function report() {
    if (framed) return;
    const v = mainVideo();
    // the video was started again over a song behind it: the song stops (GT_HUSH below is the other way round)
    if (!window.GT_MUSIC && !window.GT_DESKTOP) { const on = ownPlaying(); if (on && !ownWas) { const k = kidMusic(); if (k) try { k.act('pause'); } catch (e) { } } ownWas = on; }
    const own = ownPlaying(), GM = speaker(), kid = window.GT_MUSIC ? null : GM;
    const isPlaying = own || !!(kid && kidMusic());
    if (kid) spoke = kid; else if (own) spoke = null;
    let who = ''; try { const M = GM && GM.now(); who = M ? M.id : ''; } catch (e) { }
    // music playing behind a paused mini player: no video, so going home doesn't pop the paused video up
    const hasVideo = !kid && !!(v && v.videoWidth && !v.closest('[hidden]'));
    const rep = [isPlaying, hasVideo, v ? v.videoWidth : 0, v ? v.videoHeight : 0, autoPipOn(), who].join();
    if (rep === lastRep) return;
    lastRep = rep;
    // the lock screen and the playing-now notification: which video this is (sent once per video, before its state)
    try { const M = GM && GM.now(); if (N.nowPlaying && M && M.id !== lastNP && isPlaying) { lastNP = M.id; N.nowPlaying(M.t, M.a, M.th); } } catch (e) { }
    try { if (N.nowPlaying && !GM && typeof W !== 'undefined' && W && W.id && W.id !== lastNP && isPlaying) { lastNP = W.id; N.nowPlaying(String(W.t || document.title || ''), String(W.ch || ''), `https://i.ytimg.com/vi/${W.id}/hqdefault.jpg`); } } catch (e) { }
    try { if (N.media) N.media(isPlaying, hasVideo, v ? v.videoWidth : 0, v ? v.videoHeight : 0, autoPipOn()); } catch (e) { }
    sendPos(true, isPlaying);
  }
  ['play', 'playing', 'pause', 'ended', 'loadedmetadata', 'emptied'].forEach(t => document.addEventListener(t, report, true));
  if (!framed) window.GT_REPORT = () => { report(); sendPos(true); };
  else ['play', 'pause', 'ended', 'seeked'].forEach(t => document.addEventListener(t, () => { try { if (t === 'play' && window.GT_MUSIC && window.top.GT_HUSH) window.top.GT_HUSH(); window.top.GT_REPORT && window.top.GT_REPORT(); } catch (e) { } }, true));
  // a song started behind the mini player: its video stops, and the other way round. Both went on together, and Android was
  // told only of the video: no song on the lock screen or the island, and Next there opened another video over the song
  if (!framed && !window.GT_DESKTOP) {
    window.GT_HUSH = () => { if (!window.GT_MUSIC && typeof setPlaying === 'function' && (ownPlaying() || (typeof ST !== 'undefined' && ST && ST.playing))) setPlaying(false); };   // ST.playing: a video still loading
  }
  // 'playing': the sound really started (a new song's address and first bytes came), so the lock screen's clock and words start from here
  ['seeked', 'durationchange', 'ratechange', 'playing'].forEach(t => document.addEventListener(t, () => sendPos(true), true));
  // the Music page names a new song the moment it's chosen (Next on the lock screen included), not when its sound starts
  if (!framed) window.GT_SONG = M => {
    try { if (M && window.GT_HUSH && kidMusic()) window.GT_HUSH();
      if (!M || !N.nowPlaying || M.id === lastNP || (!window.GT_MUSIC && ownPlaying())) return; lastNP = M.id; N.nowPlaying(M.t, M.a, M.th); } catch (e) { }
  };
  setInterval(() => { report(); sendPos(false); }, 2000);
  window.GT_PIPMODE = on => {
    document.querySelectorAll('video.gt-pipv').forEach(v => v.classList.remove('gt-pipv'));
    document.querySelectorAll('.gt-pipa').forEach(e => e.classList.remove('gt-pipa'));
    if (on) { const v = mainVideo(); if (v) { v.classList.add('gt-pipv'); for (let e = v.parentElement; e && e !== document.documentElement; e = e.parentElement) e.classList.add('gt-pipa'); } }
    document.documentElement.classList.toggle('gt-pip', !!on);
  };
  // ---------- another app took the sound (an ad in a game, a clip in a feed) ----------
  // Android stops the song then, which is right, but never gives the sound back after it: the song stayed stopped when the ad
  // was over. Every pause the pages ask for goes through pause() here, so one that nobody asked for came from outside. The app
  // then listens until the phone is quiet (QuietWait.java) and calls GT_QUIET. Music, and a video in its floating window.
  let cut = null;
  function uncut() { if (!cut) return; cut = null; try { N.waitQuiet(false); } catch (e) { } }
  if (N.waitQuiet) try {
    const MP = HTMLMediaElement.prototype, play0 = MP.play, pause0 = MP.pause, asked = new WeakMap();   // element: was the last pause asked for?
    const up = f => { try { const t = window.top; if (t[f]) return t[f]; } catch (e) { } return () => { }; };
    MP.play = function () {
      if (!asked.has(this)) {
        this.addEventListener('play', () => { if (!this.muted) up('GT_UNCUT')(); });
        this.addEventListener('pause', () => {
          if (asked.get(this) || this.ended || this.error || this.muted || this.dataset.nopip || !(this.currentSrc || this.src) || (this.tagName === 'VIDEO' && !this.isConnected)) return;
          up('GT_CUT')(window, () => this.paused && !asked.get(this));
        });
      }
      asked.set(this, false);
      return play0.apply(this, arguments);
    };
    MP.pause = function () { if (asked.has(this)) asked.set(this, true); return pause0.apply(this, arguments); };
    if (!framed) {
      window.GT_UNCUT = uncut;
      window.GT_CUT = (w, still) => {
        if (!w.GT_MUSIC && !document.documentElement.classList.contains('gt-pip')) return;
        cut = { w, still };
        try { N.waitQuiet(true); } catch (e) { cut = null; }
      };
      window.GT_QUIET = () => {
        const c = cut; cut = null;
        try {
          if (!c || !c.still() || ownPlaying() || (!window.GT_MUSIC && kidMusic())) return;   // something was played, or paused on purpose, since
          if (c.w.GT_MUSIC) c.w.GT_MUSIC.act('play'); else if (typeof setPlaying === 'function') setPlaying(true); else window.GT_PIPACT('play');
        } catch (e) { /* that page is gone */ }
      };
    }
  } catch (e) { }
  // the picture-in-picture window was closed: everything that plays stops, the sound a video plays on its own included,
  // so the notification goes with it (MainActivity.pipClosed)
  window.GT_PIPCLOSED = () => {
    uncut();
    try { if (typeof E !== 'undefined' && E && E.a && !E.a.paused && typeof togglePlay === 'function') togglePlay(); } catch (e) { }
    document.querySelectorAll('video,audio').forEach(m => { try { m.pause(); } catch (e) { } });
    try { if (typeof E !== 'undefined' && E && E.a && !E.a.paused) E.a.pause(); } catch (e) { }
    report();
  };
  if (N.pip) try {
    Object.defineProperty(document, 'pictureInPictureEnabled', { get: () => true, configurable: true });
    HTMLVideoElement.prototype.requestPictureInPicture = function () { N.pip(); return Promise.resolve({ width: innerWidth, height: innerHeight }); };
  } catch (e) { }
  // an app's pages don't pinch-zoom; this also keeps the page at its size after the picture-in-picture window
  const fixViewport = () => { let mv = document.querySelector('meta[name=viewport]'); if (!mv) { mv = document.createElement('meta'); mv.name = 'viewport'; (document.head || document.documentElement).appendChild(mv); } mv.content = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover'; };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fixViewport); else fixViewport();
  window.GT_PHONE = true;
  // thumbnails: a picture that fails (that size doesn't exist for the video, or the image server was slow) falls back to
  // the next size and is tried once more, on every page; before, Home showed an empty box for good
  const THQ = ['maxresdefault', 'hq720', 'sddefault', 'hqdefault', 'mqdefault'];
  // a missing size is NOT an error at YouTube: it answers with a 120x90 grey placeholder, which loads fine and shows
  // as an empty grey box; so a picture that comes back 120 wide in any size but 'default' is treated as missing too
  document.addEventListener('load', e => {
    const im = e.target;
    if (im && im.tagName === 'IMG' && im.naturalWidth === 120 && /ytimg\.com\/vi(?:_webp)?\/[\w-]{11}\/(?!default\.)/.test(im.currentSrc || im.src || '')) thumbFail(im, true);
  }, true);
  document.addEventListener('error', e => { const im = e.target; if (im && im.tagName === 'IMG') thumbFail(im); }, true);
  function thumbFail(im, grey) {
    const m = /^(https:\/\/i\d?\.ytimg\.com\/vi(?:_webp)?\/[\w-]{11}\/)([a-z0-9_]+)(\.(?:jpg|webp))(.*)$/.exec(im.currentSrc || im.src || '');
    if (!m) return;
    const tries = +(im.dataset.gtt || 0); im.dataset.gtt = tries + 1;
    if (tries > 4) return;
    const i = THQ.indexOf(m[2]);
    const nextQ = i >= 0 && i < THQ.length - 1 && (i < 3 || tries < 2) ? THQ[Math.max(i + 1, 3)] : null;
    const go = u => { im.addEventListener('load', () => { const p = im.parentNode; if (p && p.classList) p.classList.remove('err'); im.style.visibility = ''; }, { once: true }); im.src = u; };
    if (nextQ && nextQ !== m[2]) go(m[1].replace('/vi_webp/', '/vi/') + nextQ + '.jpg');
    else if (!im.dataset.gtr && !grey) { im.dataset.gtr = 1; setTimeout(() => go(m[1] + m[2] + m[3] + (m[4] ? m[4] + '&r=1' : '?r=1')), 2000); }
  }
  // a light tick under the thumb for every on/off button (like, subscribe, save, follow, chips), as YouTube does
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button[aria-pressed],[role=switch],[role=radio],[role=checkbox],[data-a=like],[data-a=dislike],[data-a=sub],[data-a=follow],[data-a=save],[data-save],[data-follow]');
    if (b) try { navigator.vibrate(7); } catch (err) { }
  }, true);
  // warm the visitor id so the first video starts at once
  visitor().catch(() => { });

  // ---------- updates: new builds are published as releases of a public APK-only repo; checked once a day ----------
  // Android itself still asks before it installs anything.
  const REL = 'https://api.github.com/repos/Genretube/genretube/releases/latest';
  const mine = () => { try { return N.version() || '0'; } catch (e) { return '0'; } };
  const newer = (a, b) => {
    const p = s => String(s).replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
    const x = p(a), y = p(b);
    for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
    return false;
  };
  let bar = null, busy = false, keepBar = null;
  function show(text, acts) {
    if (!document.body) return;
    // the pages redraw their body, which can leave the bar detached: make a new one then
    if (!bar || !bar.isConnected) {
      bar = document.createElement('div'); bar.id = 'gt-updbar';
      bar.setAttribute('role', 'status');
      bar.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);z-index:96;background:#f1f1f1;color:#000;border-radius:10px;padding:10px 14px;display:flex;align-items:center;gap:17px;max-width:min(476px,calc(100vw - 27px));width:max-content;font-weight:500;box-shadow:0 7px 24px rgba(0,0,0,.5)';
      document.body.appendChild(bar);
    }
    // Home redraws its whole body as data arrives, which took the bar with it: put it back
    if (!bar.isConnected) document.body.appendChild(bar);
    if (!keepBar) { keepBar = new MutationObserver(() => { if (bar && !bar.isConnected && document.body) document.body.appendChild(bar); }); keepBar.observe(document.documentElement, { childList: true, subtree: true }); }
    // sit 14px above whichever tab bar the page has (.tb on Home, #gttb on the others), else near the bottom
    // (in Music: above its player bar, or its tabs when nothing plays)
    const mp = document.body.classList.contains('has-mini') && document.getElementById('mini');
    const tb = mp && mp.offsetHeight ? mp : document.querySelector('#gttb,.tb,#tabs,.tabs'), tr = tb && tb.getBoundingClientRect();
    bar.style.bottom = tr && tr.height && tr.top > innerHeight / 2 ? Math.round(innerHeight - tr.top + 14) + 'px' : 'calc(20px + env(safe-area-inset-bottom))';
    bar.textContent = '';
    const t = document.createElement('span'); t.textContent = text; t.style.flex = '1'; bar.appendChild(t);
    (acts || []).forEach(([label, fn]) => {
      const b = document.createElement('button');
      b.textContent = label; b.type = 'button';
      b.style.cssText = 'background:none;border:0;padding:4px 0;color:inherit;font:inherit;font-weight:600;text-decoration:underline;text-underline-offset:2.5px;cursor:pointer';
      b.onclick = fn; bar.appendChild(b);
    });
  }
  const hide = () => { if (keepBar) { keepBar.disconnect(); keepBar = null; } if (bar) { bar.remove(); bar = null; } };
  function offer(r) {
    show(`Version ${r.v} is ready`, [['Update', () => install(r)], ['Later', () => { localStorage.setItem('gt-upd-later', r.v + '|' + Date.now()); hide(); }]]);
  }
  function install(r) {
    if (busy) return;
    if (typeof N.update !== 'function') { show('This version cannot update itself. Download the new one from GitHub once.', [['OK', hide]]); return; }
    busy = true;
    show(`Downloading ${r.v}…`);
    N.update(r.url);
  }
  // the app reports how the download and install are going
  window.GT_UPD = (what, arg) => {
    const r = JSON.parse(localStorage.getItem('gt-upd') || 'null') || { v: '' };
    if (what === 'p') show(String(arg).startsWith('mb:') ? `Downloading ${r.v}… ${arg.slice(3)} MB` : `Downloading ${r.v}… ${arg}%`);
    else if (what === 'ask') show('Android is asking you to confirm the update');
    else if (what === 'perm') { busy = false; show('Allow genretube to install updates, then tap Update', [['Update', () => install(r)], ['Later', hide]]); }
    else if (what === 'err') { busy = false; show('Update failed: ' + String(arg || 'no reason given').slice(0, 80), [['Try again', () => install(r)], ['Later', hide]]); }
    else if (what === 'done') hide();
  };
  async function check(force) {
    let r = null;
    try { r = JSON.parse(localStorage.getItem('gt-upd') || 'null'); } catch (e) { }
    if (force || !r || Date.now() - r.at > 864e5) {
      if (force) show('Checking for updates…');
      try {
        const j = await getJSON(REL, { Accept: 'application/vnd.github+json' });
        const a = (j.assets || []).find(x => /\.apk$/i.test(x.name));
        r = { at: Date.now(), v: String(j.tag_name || '').replace(/^v/i, ''), url: a ? a.browser_download_url : '' };
        localStorage.setItem('gt-upd', JSON.stringify(r));
      } catch (e) {
        // GitHub allows 60 unauthenticated checks an hour per address (shared on mobile networks): after a failure,
        // wait 6 hours instead of asking again on every page
        try { localStorage.setItem('gt-upd', JSON.stringify(Object.assign({ v: '', url: '' }, r || {}, { at: Date.now() - 864e5 + 6 * 3600e3 }))); } catch (x) { }
        if (force) show('Could not reach GitHub. Try again later.', [['OK', hide]]);
        return;
      }
    }
    if (r && r.url && newer(r.v, mine())) {
      const later = (localStorage.getItem('gt-upd-later') || '').split('|');
      if (force || later[0] !== r.v || Date.now() - (+later[1] || 0) > 3 * 864e5) offer(r);
    } else if (force) show(`You have the newest version (${mine()})`, [['OK', hide]]);
  }
  window.GT_UPDATE = { check, version: mine };
  // look a few seconds after the page settles, so it never slows the first screen
  // (not in genretube for Windows: its own releases are checked by the app)
  // opened from the "new version" notification: show the Update bar even if Later was tapped
  if (!window.GT_DESKTOP) setTimeout(() => { let f = false; try { f = !!(N.updAsked && N.updAsked()); } catch (e) { } check(f); }, 2000);
})();
