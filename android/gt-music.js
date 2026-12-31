/* genretube Music: YouTube Music's catalogue, read on the phone. gt-native.js calls GTM(deps) once and sends every
   /api/m/ request here. Each answer is plain data for music.js: tracks, albums, artists and shelves. Re-uploads
   (slowed, 8D, AI covers, jukeboxes) are taken out on the way, and the page is told how many went. */
(function () {
  window.GTM = function (D) {
    const { http, cached } = D;
    const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
    // the phone's country, two letters. A locale with a script or a number for its region ("hi-Latn-IN", "es-419",
    // "zh-Hans-CN") gave "LATN", "419", "HANS": YouTube Music answers 400 to every request with a country it doesn't know
    let GL = (() => {
      try {
        const L = Intl.DateTimeFormat().resolvedOptions().locale || '';
        let r = ''; try { r = Intl.Locale ? new Intl.Locale(L).region || '' : ''; } catch (e) { /* old WebView */ }
        if (!r) r = (/-([A-Za-z]{2})(?=-|$)/.exec(L.split(/-u-|-x-/)[0]) || [])[1] || '';
        return /^[A-Za-z]{2}$/.test(r) ? r.toUpperCase() : 'IN';
      } catch (e) { return 'IN'; }
    })();
    async function ytm(ep, body, gl, auth) {
      const b = Object.assign({ context: { client: { clientName: 'WEB_REMIX', clientVersion: '1.20251201.01.00', hl: 'en', gl: gl || GL } } }, body);
      const hd = { 'Content-Type': 'application/json', 'User-Agent': UA, Origin: 'https://music.youtube.com', Referer: 'https://music.youtube.com/' };
      if (auth) hd['X-GT-Auth'] = '1';   // the app adds the sign-in (MainActivity.ytAuth); this code never sees it
      let r = await http('POST', `https://music.youtube.com/youtubei/v1/${ep}?prettyPrint=false`, hd, b);
      // 400 "invalid argument": most often a country YouTube Music doesn't take. Once more as US, and US from then on
      if (r.status === 400 && b.context.client.gl !== 'US') {
        console.warn('[gt-music] ' + ep + ' 400 with gl=' + b.context.client.gl + ', retrying as US', String(r.text || '').slice(0, 200));
        b.context.client.gl = 'US';
        const r2 = await http('POST', `https://music.youtube.com/youtubei/v1/${ep}?prettyPrint=false`, hd, b);
        if (r2.status && r2.status < 400) { if (!gl) GL = 'US'; r = r2; }
      }
      if ((r.status === 403 || r.status === 429) && body && !body.continuation) { const p = await pageFor(ep, body).catch(() => null); if (p) return p; }
      if (!r.status || r.status >= 400) { console.warn('[gt-music] ' + ep + ' failed: ' + r.status, String(r.text || '').slice(0, 300)); throw new Error('YouTube Music said ' + r.status); }
      return JSON.parse(r.text);
    }
    // Google's "Sorry" page (403), or the 10-minute pause gt-native.js keeps after one: this connection (often a shared
    // one) gets no API answers for a while. YouTube Music's own pages still open, with the same data inside them, so a
    // search, or a page opened from it, is read from there. A next page can't be: that needs the API.
    const unJs = s => s.replace(/\\(x[0-9a-fA-F]{2}|u[0-9a-fA-F]{4}|[\s\S])/g, (_, c) => c.length > 1 ? String.fromCharCode(parseInt(c.slice(1), 16)) : c === 'n' ? '\n' : c);
    async function pageFor(ep, body) {
      let u = '';
      if (ep === 'search' && body.query) u = '/search?q=' + encodeURIComponent(body.query);
      else if (ep === 'browse' && body.browseId && !body.params) u = /^VL/.test(body.browseId) ? '/playlist?list=' + encodeURIComponent(body.browseId.slice(2)) : '/browse/' + encodeURIComponent(body.browseId);
      if (!u) return null;
      const r = await http('GET', 'https://music.youtube.com' + u, { 'User-Agent': UA, 'Accept-Language': 'en' });
      if (r.status !== 200) return null;
      const re = /initialData\.push\(\{path: '\\\/(\w+)', params: JSON\.parse\('(?:[^'\\]|\\.)*'\), data: '((?:[^'\\]|\\.)*)'\}\)/g;
      for (let m; (m = re.exec(r.text));) if (m[1] === (ep === 'search' ? 'search' : 'browse')) { console.warn('[gt-music] ' + ep + ' read from the page'); return JSON.parse(unJs(m[2])); }
      return null;
    }

    // ---------- small readers ----------
    const g = (o, ...p) => { for (const k of p) { if (o == null) return undefined; o = o[k]; } return o; };
    const txt = x => (x && x.runs ? x.runs.map(r => r.text).join('') : (x && x.simpleText) || '');
    const find = (o, key) => {   // first value under key, anywhere below o
      if (!o || typeof o !== 'object') return undefined;
      if (Array.isArray(o)) { for (const v of o) { const f = find(v, key); if (f !== undefined) return f; } return undefined; }
      if (key in o) return o[key];
      for (const k in o) { const f = find(o[k], key); if (f !== undefined) return f; }
      return undefined;
    };
    const all = (o, key, out = []) => {
      if (Array.isArray(o)) o.forEach(v => all(v, key, out));
      else if (o && typeof o === 'object') for (const k in o) { if (k === key) out.push(o[k]); else all(o[k], key, out); }
      return out;
    };
    const SEP = /^\s*(•|,|&|·)\s*$/;
    const big = u => !u ? '' : u.replace(/=w\d+-h\d+[^&?#]*$/, '=w544-h544-l90-rj').replace(/=s\d+[^&?#]*$/, '=s544');
    const thumb = o => { const t = find(o, 'thumbnails'); return Array.isArray(t) && t.length ? big(t[t.length - 1].url) : ''; };
    const secs = s => { if (!s || !/^\d+(:\d+)+$/.test(s)) return 0; return s.split(':').reduce((a, x) => a * 60 + +x, 0); };
    const ptype = nav => g(nav, 'browseEndpoint', 'browseEndpointContextSupportedConfigs', 'browseEndpointContextMusicConfig', 'pageType') || '';
    const KIND = { MUSIC_PAGE_TYPE_ALBUM: 'album', MUSIC_PAGE_TYPE_ARTIST: 'artist', MUSIC_PAGE_TYPE_PLAYLIST: 'playlist', MUSIC_PAGE_TYPE_USER_CHANNEL: 'profile', MUSIC_PAGE_TYPE_AUDIOBOOK: 'book', MUSIC_PAGE_TYPE_PODCAST_SHOW_DETAIL_PAGE: 'podcast' };
    const MVT = { MUSIC_VIDEO_TYPE_ATV: 'song', MUSIC_VIDEO_TYPE_OMV: 'video', MUSIC_VIDEO_TYPE_UGC: 'ugc', MUSIC_VIDEO_TYPE_OFFICIAL_SOURCE_MUSIC: 'video', MUSIC_VIDEO_TYPE_PODCAST_EPISODE: 'episode' };
    // the subtitle runs ("Song • Prateek Kuhad & X • cold/mess • 3:40"): who, which album, when, how long, how many plays
    function meta(runs, o) {
      o.a = o.a || [];
      for (const r of runs || []) {
        const t = (r.text || '').trim(); if (!t || SEP.test(t)) continue;
        const bid = g(r, 'navigationEndpoint', 'browseEndpoint', 'browseId') || '';
        if (/^UC[\w-]{22}$/.test(bid)) o.a.push({ n: t, id: bid });
        else if (/^MPREb_/.test(bid)) o.al = { n: t, id: bid };
        else if (/^\d+(:\d+)+$/.test(t)) o.d = secs(t);
        else if (/^(19|20)\d\d$/.test(t)) o.y = +t;
        else if (/ (plays|views|monthly audience|subscribers|listeners)$/.test(t)) o.plays = t;
        else if (/^(Song|Video|Album|Single|EP|Artist|Playlist|Episode|Podcast|Profile|Station|Audiobook)$/.test(t)) o.type = t;
        else if (/ songs?$| minutes?|hours?/.test(t)) o.count = t;
        else if (!o.a.length && !o.al && !bid) o.a.push({ n: t, id: '' });   // an artist without a page ("Various Artists", a channel name)
      }
      return o;
    }
    function fromList(v) {   // musicResponsiveListItemRenderer
      const cols = (v.flexColumns || []).map(c => g(c, 'musicResponsiveListItemFlexColumnRenderer', 'text') || {});
      const nav = v.navigationEndpoint || {};
      const o = { t: txt(cols[0]), th: thumb(v.thumbnail) };
      o.id = g(v, 'playlistItemData', 'videoId') || g(cols[0], 'runs', 0, 'navigationEndpoint', 'watchEndpoint', 'videoId') || '';
      const sv = g(v, 'playlistItemData', 'playlistSetVideoId'); if (sv) o.sv = sv;   // a song's place in a playlist (needed to take it out)
      const bid = g(nav, 'browseEndpoint', 'browseId');
      if (bid) { o.bid = bid; o.kind = KIND[ptype(nav)] || 'page'; }
      const mvt = find(v, 'musicVideoType'); if (o.id) o.kind = MVT[mvt] || 'song';
      for (const c of cols.slice(1)) meta(c.runs, o);
      for (const f of v.fixedColumns || []) { const t = txt(g(f, 'musicResponsiveListItemFixedColumnRenderer', 'text')); if (/^\d+(:\d+)+$/.test(t)) o.d = secs(t); }
      if (o.type === 'EP' || o.type === 'Single') o.kind = 'album';
      return o;
    }
    function fromTwoRow(v) {   // musicTwoRowItemRenderer (shelves)
      const nav = v.navigationEndpoint || {};
      const o = { t: txt(v.title), th: thumb(v.thumbnailRenderer) };
      const w = nav.watchEndpoint || g(v, 'title', 'runs', 0, 'navigationEndpoint', 'watchEndpoint');
      if (w && w.videoId) { o.id = w.videoId; o.kind = MVT[g(w, 'watchEndpointMusicSupportedConfigs', 'watchEndpointMusicConfig', 'musicVideoType')] || 'song'; if (w.playlistId) o.list = w.playlistId; }
      else if (nav.watchPlaylistEndpoint) { o.list = nav.watchPlaylistEndpoint.playlistId; o.kind = 'mix'; }
      const bid = g(nav, 'browseEndpoint', 'browseId'); if (bid) { o.bid = bid; o.kind = KIND[ptype(nav)] || 'page'; }
      meta(g(v, 'subtitle', 'runs'), o);
      if (/RECTANGLE_16_9/.test(v.aspectRatio || '')) o.wide = true;
      return o;
    }
    function fromPanel(v) {   // playlistPanelVideoRenderer (the radio, the queue)
      const o = { id: v.videoId, t: txt(v.title), th: thumb(v.thumbnail), d: secs(txt(v.lengthText)) };
      o.kind = MVT[g(v, 'navigationEndpoint', 'watchEndpoint', 'watchEndpointMusicSupportedConfigs', 'watchEndpointMusicConfig', 'musicVideoType')] || 'song';
      meta(g(v, 'longBylineText', 'runs'), o);
      return o;
    }
    // a podcast episode: the show it's from, when it came out, how long it runs, a line about it
    const durS = s => { let n = 0; const h = /(\d+)\s*hr/.exec(s), m = /(\d+)\s*min/.exec(s), x = /(\d+)\s*sec/.exec(s); if (h) n += h[1] * 3600; if (m) n += m[1] * 60; if (x) n += +x[1]; return n; };
    function fromMulti(v) {   // musicMultiRowListItemRenderer
      const w = g(v, 'onTap', 'watchEndpoint') || find(v.overlay, 'watchEndpoint') || {};
      if (!w.videoId) return null;
      const o = { id: w.videoId, t: txt(v.title), th: thumb(v.thumbnail), kind: 'episode', a: [] };
      const st = g(v, 'secondTitle', 'runs', 0) || {}, sid = g(st, 'navigationEndpoint', 'browseEndpoint', 'browseId') || '';
      if (st.text) { o.sh = { n: st.text, id: sid }; o.a = [{ n: st.text, id: '' }]; }
      for (const r of g(v, 'subtitle', 'runs') || []) { const t = (r.text || '').trim(); if (!t || SEP.test(t)) continue; if (/ views?$/.test(t)) o.plays = t; else o.ago = t; }
      o.d = durS(txt(g(v, 'playbackProgress', 'musicPlaybackProgressRenderer', 'durationText')));
      // the description without its links and sponsor lines: what the episode is about
      const ds = txt(v.description).split(/\n+/).filter(l => !/https?:\/\/|www\.|@\w|\b(sponsor|promo|coupon|use code|discount|subscribe|follow (us|me)|download|checkout|check out|link in|affiliate|timestamps?|disclaimer)\b/i.test(l) && /\p{L}{3}/u.test(l) && !/^\s*(\d{1,2}:)?\d{1,2}:\d\d/.test(l)).join(' ').replace(/[-=_*~]{3,}/g, ' ').replace(/\s+/g, ' ').trim();
      if (ds) o.desc = ds.slice(0, 400);
      return o;
    }
    function epList(v) {   // an episode in search results (musicResponsiveListItemRenderer)
      const w = find(v.overlay, 'watchEndpoint') || {}; if (!w.videoId) return null;
      const cols = (v.flexColumns || []).map(c => g(c, 'musicResponsiveListItemFlexColumnRenderer', 'text') || {});
      const o = { id: w.videoId, t: txt(cols[0]), th: thumb(v.thumbnail), kind: 'episode', a: [] };
      for (const r of g(cols[1], 'runs') || []) {
        const t = (r.text || '').trim(); if (!t || SEP.test(t)) continue;
        const b = g(r, 'navigationEndpoint', 'browseEndpoint', 'browseId') || '';
        if (/^MPSP/.test(b)) { o.sh = { n: t, id: b }; o.a = [{ n: t, id: '' }]; } else if (!o.ago) o.ago = t;
      }
      return o;
    }
    const items = list => (list || []).map(it => it.musicResponsiveListItemRenderer ? (find(it.musicResponsiveListItemRenderer.overlay, 'musicVideoType') === 'MUSIC_VIDEO_TYPE_PODCAST_EPISODE' ? epList(it.musicResponsiveListItemRenderer) : fromList(it.musicResponsiveListItemRenderer))
      : it.musicMultiRowListItemRenderer ? fromMulti(it.musicMultiRowListItemRenderer)
      : it.musicTwoRowItemRenderer ? fromTwoRow(it.musicTwoRowItemRenderer)
        : it.playlistPanelVideoRenderer ? fromPanel(it.playlistPanelVideoRenderer)
          : it.playlistPanelVideoWrapperRenderer ? wrapped(it.playlistPanelVideoWrapperRenderer) : null).filter(x => x && x.t);
    function wrapped(w) {
      const o = fromPanel(g(w, 'primaryRenderer', 'playlistPanelVideoRenderer') || {});
      const c = g(w, 'counterpart', 0, 'counterpartRenderer', 'playlistPanelVideoRenderer');
      if (c && c.videoId) o.vv = c.videoId;   // the song's music video (or the video's song)
      return o;
    }

    // ---------- the clean-music rules ----------
    // Only uploads by people (UGC) are judged: songs from labels (ATV) and official videos (OMV) always pass.
    // Titles are folded first, so "𝙎𝙡𝙤𝙬𝙚𝙙" in maths letters reads as "Slowed".
    const fold = s => String(s || '').normalize('NFKC').toLowerCase();
    const RULES = [
      ['slow', /\b(slowed|reverb|sped[\s-]?up|speed[\s-]?up|nightcore|daycore|pitched|reverbed)\b/, 'Slowed or sped-up re-upload'],
      ['eightd', /\b(8d|16d|use headphones|bass[\s-]?boost(ed)?)\b/, '8D or bass-boosted re-upload'],
      ['aicov', /\bai\b[^|]*\b(cover|version|voice|song)\b|\b(cover|version)\b[^|]*\bai\b/, 'AI voice cover'],
      ['juke', /\b(jukebox|non[\s-]?stop|mashup|back to back|lo-?fi mix|playlist|\d+\s*(hours?|hrs?)|top \d+|best of)\b/, 'Compilation from a channel that does not own the songs'],
      ['covers', /\b(cover|covered by|unplugged cover|acoustic cover)\b/, 'Cover by another singer'],
    ];
    let SET = { slow: true, eightd: true, aicov: true, juke: true, covers: false, aiart: true, aiok: [] };

    // ---------- AI-made music (SET.aiart) ----------
    // Only when sure: an act on the public list (music-ai.js, window.GT_AI_ARTISTS, by channel id; by exact name only for
    // distinctive names), an act whose own page says it is AI-generated, or a song that says so itself. No guessing from
    // sound, art or style, so real indie artists are never caught for sounding polished. When unsure, it plays.
    // "Not AI, play it" (SET.aiok: an artist's id, 'n:' + its name, or 't:' + a song's id) always wins.
    const AI_KNOWN = 'On the public list of AI-made acts', AI_PAGE = 'Its own page says it is AI-made', AI_SAYS = 'The song says it is AI-made';
    const AIW = new Set([AI_KNOWN, AI_PAGE, AI_SAYS]);
    let AIL = null, AILN = null, AIPG = {};
    const aiList = () => {
      const l = window.GT_AI_ARTISTS || [];
      if (!AIL || AIL.src !== l) { AIL = new Map(); AILN = new Map(); AIL.src = l; for (const e of l) { for (const id of e.ids || []) AIL.set(id, e); if (e.name) AILN.set(fold(e.n), e); } }
      return AIL;
    };
    // acts whose own artist page said it (remembered on this device, so their songs are caught in every list after)
    const aiPageLoad = () => { try { AIPG = JSON.parse(localStorage.getItem('gt.music.aipage') || '{}') || {}; } catch (e) { AIPG = {}; } };
    const AI_ABOUT = /\b(is|was) an? ((?!(of|against|about|on|with|by|for|from|not)\b)\w+[\s-]){0,3}?(ai|artificial intelligence)[\s-](generated|created|powered)\b|\bsynthetic music project\b|\b(is|was) an (ai|artificial intelligence) (artist|band|singer|music project|persona)\b/;
    // rule points on the title and the names: 3 or more and it is kept out
    const AI_PTS = [
      [3, /\b(suno|udio)[\s-]*(ai|v\d(\.\d)?)\b|\bmade (with|using|by) (an? )?(ai|suno|udio)\b|\bai[\s-]generated\b|\bgenerated (with|by|using) (an? )?ai\b|\b(100%|fully|entirely) ai\b|\bai[\s-]made\b/, 1],
      [2, /\bai (music|songs?|version|voice|cover|remix|singer|band|artist)\b|\(\s*ai\s*\)|\[\s*ai\s*\]/, 0],   // people's uploads only
      [1, /(^|,\s*)(ai\s+\S.*|\S.*\s+ai)$/, 0],   // an uploader named "... AI" (never the name AI alone)
    ];
    const aiWhy = x => {
      if (SET.aiart === false || !/^(song|video|ugc|album)$/.test(x.kind || 'song')) return null;
      const as = x.a || [], ok = SET.aiok || [];
      if (ok.includes('t:' + x.id) || as.some(a => (a.id && ok.includes(a.id)) || ok.includes('n:' + fold(a.n)))) return null;
      const L = aiList();
      if (as.some(a => (a.id && L.has(a.id)) || AILN.has(fold(a.n)))) return AI_KNOWN;
      if (as.some(a => a.id && AIPG[a.id])) return AI_PAGE;
      const names = as.map(a => fold(a.n)).join(', ');
      // a label's song only counts what is said beside its title ("(AI generated)", "| made with Suno"), never the title itself
      const side = s => x.kind === 'ugc' ? fold(s) : (fold(s).match(/[([{][^)\]}]*[)\]}]|\s[|\-–—:]\s.*$/g) || []).join(' ');
      const t = side(x.t) + ' ' + side(x.al && x.al.n || '');
      let p = 0;
      for (const [n, re, all] of AI_PTS) if ((all || x.kind === 'ugc') && (re.test(n === 1 ? names : t + ' ' + names))) p += n;
      return p >= 3 ? AI_SAYS : null;
    };
    const why = x => {
      const ai = aiWhy(x); if (ai) return ai;
      if (x.kind !== 'ugc') return null;
      const t = fold(x.t + ' ' + (x.a || []).map(a => a.n).join(' '));
      for (const [k, re, w] of RULES) if ((k === 'covers' ? !SET.covers : SET[k]) && re.test(t)) return w;
      return null;
    };
    // splits a list into what shows and what was left out (with the reason, for "Left out · n"; ai: 1 for AI-made)
    function clean(list) {
      const keep = [], gone = [];
      for (const x of list) { const w = why(x); if (w) gone.push(Object.assign({}, x, { why: w }, AIW.has(w) ? { ai: 1 } : {})); else keep.push(x); }
      return { keep, gone };
    }

    // ---------- pages ----------
    function shelvesOf(sections) {
      const out = [], gone = [];
      for (const s of sections || []) {
        const r = s.musicCarouselShelfRenderer || s.musicShelfRenderer || s.musicImmersiveCarouselShelfRenderer;
        if (!r) continue;
        const h = g(r, 'header', 'musicCarouselShelfBasicHeaderRenderer') || g(r, 'header', 'musicImmersiveCarouselShelfBasicHeaderRenderer') || {};
        const title = txt(h.title) || txt(r.title);
        const more = g(h, 'moreContentButton', 'buttonRenderer', 'navigationEndpoint', 'browseEndpoint', 'browseId') || g(r, 'bottomEndpoint', 'browseEndpoint', 'browseId') || g(h, 'title', 'runs', 0, 'navigationEndpoint', 'browseEndpoint', 'browseId') || '';
        const c = clean(items(r.contents));
        gone.push(...c.gone);
        if (c.keep.length) out.push({ title, sub: txt(h.strapline), more, items: c.keep });
      }
      return { shelves: out, gone };
    }
    async function home(cont) {
      const d = cont ? await ytm('browse', { continuation: cont }) : await ytm('browse', { browseId: 'FEmusic_home' });
      const sl = cont ? g(d, 'continuationContents', 'sectionListContinuation') : g(d, 'contents', 'singleColumnBrowseResultsRenderer', 'tabs', 0, 'tabRenderer', 'content', 'sectionListRenderer');
      const moods = cont ? [] : (g(sl, 'header', 'chipCloudRenderer', 'chips') || []).map(c => ({ n: txt(g(c, 'chipCloudChipRenderer', 'text')), p: g(c, 'chipCloudChipRenderer', 'navigationEndpoint', 'browseEndpoint', 'params') || '' })).filter(m => m.n && m.p);
      const r = shelvesOf(sl && sl.contents);
      return { shelves: r.shelves, gone: r.gone.length, moods, next: find(g(sl, 'continuations'), 'continuation') || '' };
    }
    async function mood(params) {
      const d = await ytm('browse', { browseId: 'FEmusic_home', params });
      const sl = g(d, 'contents', 'singleColumnBrowseResultsRenderer', 'tabs', 0, 'tabRenderer', 'content', 'sectionListRenderer');
      const r = shelvesOf(sl && sl.contents);
      return { shelves: r.shelves, gone: r.gone.length };
    }
    async function categories() {
      const d = await ytm('browse', { browseId: 'FEmusic_moods_and_genres' });
      const secs_ = g(d, 'contents', 'singleColumnBrowseResultsRenderer', 'tabs', 0, 'tabRenderer', 'content', 'sectionListRenderer', 'contents') || [];
      return secs_.map(s => {
        const r = s.gridRenderer || {};
        return { title: txt(g(r, 'header', 'gridHeaderRenderer', 'title')), items: (r.items || []).map(i => { const b = i.musicNavigationButtonRenderer || {}; return { n: txt(b.buttonText), c: b.solid && b.solid.leftStripeColor, bid: g(b, 'clickCommand', 'browseEndpoint', 'browseId'), p: g(b, 'clickCommand', 'browseEndpoint', 'params') }; }).filter(x => x.n) };
      }).filter(s => s.items.length);
    }
    async function category(bid, params) {
      const d = await ytm('browse', { browseId: bid, params });
      const sl = g(d, 'contents', 'singleColumnBrowseResultsRenderer', 'tabs', 0, 'tabRenderer', 'content', 'sectionListRenderer');
      const out = [];
      for (const s of (sl && sl.contents) || []) {
        const r = s.musicCarouselShelfRenderer || s.gridRenderer || s.musicShelfRenderer; if (!r) continue;
        const title = txt(g(r, 'header', 'musicCarouselShelfBasicHeaderRenderer', 'title')) || txt(g(r, 'header', 'gridHeaderRenderer', 'title')) || txt(r.title);
        const c = clean(items(r.contents || r.items));
        if (c.keep.length) out.push({ title, items: c.keep });
      }
      return { title: txt(g(d, 'header', 'musicHeaderRenderer', 'title')), shelves: out };
    }
    const FILTER = { songs: 'EgWKAQIIAWoSEAUQCRAOEAMQChAEEBUQEBAR', videos: 'EgWKAQIQAWoSEAUQCRAOEAMQChAEEBUQEBAR', albums: 'EgWKAQIYAWoSEAUQCRAOEAMQChAEEBUQEBAR', artists: 'EgWKAQIgAWoSEAUQCRAOEAMQChAEEBUQEBAR', playlists: 'EgeKAQQoADgBahIQBRAJEA4QAxAKEAQQFRAQEBE%3D', cplaylists: 'EgeKAQQoAEABahIQBRAJEA4QAxAKEAQQFRAQEBE%3D' };
    // Playlists: YouTube Music's own and the community's, together. Each keeps its own next page (two tokens, space apart).
    // Only playlists about the search stay: most of its words in the title or the maker's name. The artist's own come first.
    const STOPW = new Set(['the', 'a', 'an', 'and', 'of', 'to', 'in', 'on', 'for', 'by', 'with', 'my', 'songs', 'song', 'music', 'playlist', 'best', 'mix']);
    const qWords = s => fold(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^\p{L}\p{N}]+/u).filter(w => w && !STOPW.has(w));
    async function plSearch(q, cont) {
      const [ta, tb] = cont ? cont.split(' ') : ['', ''];
      const one = (f, t) => cont && !t ? Promise.resolve(null) : search(q, f, t).catch(() => null);
      const [A, B] = await Promise.all([one('playlists', ta), one('cplaylists', tb)]);
      const qw = qWords(q), qf = qw.join(' ');
      const score = x => {
        const by = (x.a || []).map(a => a.n).join(' '), tw = new Set(qWords(x.t + ' ' + by));
        const hit = qw.filter(w => tw.has(w) || [...tw].some(t => t.length > 4 && w.length > 4 && (t.startsWith(w) || w.startsWith(t)))).length;
        return { hit, own: qf && qWords(by).join(' ') === qf ? 1 : 0 };
      };
      // ringtones, karaoke, lessons, AI covers and re-upload mixes stay out, unless that's what was searched for
      const junk = t => { const m = fold(t).match(/\b(ringtones?|karaoke|lessons?|tutorials?|chords|ai covers?|ai songs?|ai version|whatsapp|status|slowed|reverb|8d|nightcore|sped up|bass boost(ed)?|dj mix|mashups?)\b/); return m && !fold(q).includes(m[0]); };
      const views = x => { const m = /([\d.]+)\s*([KMB]?)\s+(views|plays)/i.exec(x.plays || ''); return m ? +m[1] * ({ K: 1e3, M: 1e6, B: 1e9 }[m[2].toUpperCase()] || 1) : 0; };
      const need = Math.max(1, Math.ceil(qw.length / 2)), seen = new Set(), out = [];
      [...((A && A.playlists) || []).map(x => Object.assign(x, { yt: 1 })), ...((B && B.playlists) || [])].forEach((x, i) => {
        if (!x.bid || seen.has(x.bid)) return; seen.add(x.bid);
        if (junk(x.t + ' ' + (x.a || []).map(a => a.n).join(' '))) return;
        const s = score(x); if (qw.length && s.hit < need && !s.own) return;
        out.push(Object.assign(x, { _s: s.own * 100 + s.hit * 10 + (x.yt ? (s.hit === qw.length ? 12 : 4) : 0) + Math.log10(1 + views(x)) - i / 100 }));
      });
      out.sort((a, b) => b._s - a._s); out.forEach(x => { delete x._s; delete x.yt; });
      const nx = [(A && A.next) || '', (B && B.next) || ''];
      return { top: null, songs: [], videos: [], albums: [], artists: [], playlists: out, gone: [...((A && A.gone) || []), ...((B && B.gone) || [])], next: nx.some(Boolean) ? nx.join(' ') : '' };
    }
    async function search(q, f, cont) {
      const body = cont ? { continuation: cont } : { query: q };
      if (!cont && FILTER[f]) body.params = decodeURIComponent(FILTER[f]);
      const d = await ytm('search', body);
      const sl = cont ? g(d, 'continuationContents', 'musicShelfContinuation') : g(d, 'contents', 'tabbedSearchResultsRenderer', 'tabs', 0, 'tabRenderer', 'content', 'sectionListRenderer');
      let top = null; const list = [];
      if (cont) list.push(...items(sl && sl.contents));
      for (const s of (!cont && sl && sl.contents) || []) {
        if (s.musicCardShelfRenderer) {
          const c = s.musicCardShelfRenderer, nav = g(c, 'title', 'runs', 0, 'navigationEndpoint') || {};
          top = { t: txt(c.title), th: thumb(c.thumbnail) };
          const bid = g(nav, 'browseEndpoint', 'browseId'); if (bid) { top.bid = bid; top.kind = KIND[ptype(nav)] || 'page'; }
          // a song's card opens a track page YouTube Music keeps to itself: its Play button carries the song
          const w = nav.watchEndpoint || find(c.buttons, 'watchEndpoint');
          if (w && w.videoId && !/^(artist|album|playlist)$/.test(top.kind)) { top.id = w.videoId; top.kind = MVT[find(c, 'musicVideoType')] || 'song'; delete top.bid; }
          meta(g(c, 'subtitle', 'runs'), top);
          // an artist's card lists their songs with no artist of their own: they are the artist's (so their rules apply)
          list.push(...items(c.contents).map(x => top.kind === 'artist' && x.a && !x.a.length && /^(song|video)$/.test(x.kind) ? Object.assign(x, { a: [{ n: top.t, id: top.bid }] }) : x));
        }
        const r = s.musicShelfRenderer || s.itemSectionRenderer;
        if (r) list.push(...items(r.contents));
      }
      const c = clean(list);
      if (top && why(top)) { c.gone.unshift(Object.assign({}, top, { why: why(top) })); top = null; }
      const by = k => c.keep.filter(x => x.kind === k || (k === 'video' && x.kind === 'ugc'));
      const next = find(g(sl, 'continuations'), 'continuation') || find(sl && sl.contents, 'nextContinuationData') && find(sl.contents, 'continuation') || '';
      return { top, songs: by('song'), videos: by('video'), albums: by('album'), artists: by('artist'), playlists: c.keep.filter(x => x.kind === 'playlist'), gone: c.gone, next };
    }
    async function suggest(q) {
      const d = await ytm('music/get_search_suggestions', { input: q });
      return all(d, 'searchSuggestionRenderer').map(s => txt(s.suggestion)).filter(Boolean).slice(0, 8);
    }
    async function album(bid, auth) {
      const d = await ytm('browse', { browseId: bid }, '', auth);
      const tc = g(d, 'contents', 'twoColumnBrowseResultsRenderer') || {};
      const h = find(tc.tabs, 'musicResponsiveHeaderRenderer') || find(d, 'musicDetailHeaderRenderer') || {};
      const o = { bid, t: txt(h.title), th: thumb(h.thumbnail), kind: /^VL/.test(bid) ? 'playlist' : 'album' };
      meta(g(h, 'straplineTextOne', 'runs'), o);
      const sub = txt(h.subtitle).split(/\s*•\s*/); o.type = sub[0] || ''; o.y = +(sub.find(x => /^(19|20)\d\d$/.test(x)) || 0) || null;
      o.count = txt(h.secondSubtitle);
      o.desc = txt(g(h, 'description', 'musicDescriptionShelfRenderer', 'description'));
      const secs2 = g(tc, 'secondaryContents', 'sectionListRenderer', 'contents') || [];
      const shelf = secs2.find(s => s.musicShelfRenderer || s.musicPlaylistShelfRenderer) || {};
      const r = shelf.musicShelfRenderer || shelf.musicPlaylistShelfRenderer || {};
      const tracks = items(r.contents).filter(x => x.id);
      // an album's track rows carry no artist or art of their own: they are the album's
      tracks.forEach((x, i) => { x.n = i + 1; if (!x.a || !x.a.length) x.a = o.a; if (!x.th) x.th = o.th; if (!x.al && o.kind === 'album') x.al = { n: o.t, id: bid }; });
      const c = clean(tracks);
      o.tracks = c.keep; o.gone = c.gone;
      if (/^audiobook$/i.test(o.type)) { o.book = true; o.count = o.count.replace(/\bsongs?\b/, m => m === 'song' ? 'chapter' : 'chapters'); o.tracks.forEach(x => { x.kind = 'episode'; x.a = o.a && o.a.length ? o.a : [{ n: o.t, id: '' }]; }); }
      o.list = find(h, 'playlistId') || find(d, 'audioPlaylistId') || '';
      o.more = shelvesOf(secs2.filter(s => s.musicCarouselShelfRenderer)).shelves;
      o.cont = plCont(r.contents, r.continuations);   // more than 100 songs: the rest come page by page (albumMore)
      return o;
    }
    // a long playlist comes 100 songs at a time: the next 100 are behind a token at the end of the list
    const plCont = (list, conts) => g((list || []).find(x => x && x.continuationItemRenderer), 'continuationItemRenderer', 'continuationEndpoint', 'continuationCommand', 'token') || find(conts, 'continuation') || '';
    async function albumMore(cont, auth, from) {
      const d = await ytm('browse', { continuation: cont }, '', auth);
      const sc = g(d, 'continuationContents', 'musicPlaylistShelfContinuation') || {};
      const list = g(d, 'onResponseReceivedActions', 0, 'appendContinuationItemsAction', 'continuationItems') || sc.contents || find(d, 'continuationItems') || [];
      const tracks = items(list).filter(x => x.id);
      tracks.forEach((x, i) => { x.n = (from || 0) + i + 1; });
      const c = clean(tracks);
      return { tracks: c.keep, gone: c.gone, got: tracks.length, cont: plCont(list, sc.continuations) };
    }
    // the whole playlist (import and sync), up to 5000 songs
    async function albumAll(bid, auth) {
      const o = await album(bid, auth);
      let n = o.tracks.length + o.gone.length, pages = 0;
      while (o.cont && n < 5000 && pages++ < 60) {
        const m = await albumMore(o.cont, auth, n);
        if (!m.got) { o.cont = ''; break; }
        o.tracks.push(...m.tracks); o.gone.push(...m.gone); n += m.got; o.cont = m.cont;
      }
      return o;
    }
    async function artist(cid) {
      const d = await ytm('browse', { browseId: cid });
      const h = g(d, 'header', 'musicImmersiveHeaderRenderer') || g(d, 'header', 'musicVisualHeaderRenderer') || {};
      const o = { id: cid, n: txt(h.title), hero: thumb(h.thumbnail).replace(/=w544-h544-l90-rj$/, '=w1440-h810-p-l90-rj'), about: txt(h.description) };
      o.subs = txt(find(h.subscriptionButton, 'subscriberCountText'));
      o.radio = find(h.startRadioButton, 'playlistId') || '';
      o.shuffle = find(h.playButton, 'playlistId') || '';
      const secs3 = g(d, 'contents', 'singleColumnBrowseResultsRenderer', 'tabs', 0, 'tabRenderer', 'content', 'sectionListRenderer', 'contents') || [];
      const ab = secs3.find(s => s.musicDescriptionShelfRenderer);
      if (ab && !o.about) o.about = txt(ab.musicDescriptionShelfRenderer.description);
      // its own page says it is AI-made: remembered, so its songs stay out of every list after this
      if (AI_ABOUT.test(fold(o.about)) && !AIPG[cid]) { aiPageLoad(); AIPG[cid] = o.n || 1; try { localStorage.setItem('gt.music.aipage', JSON.stringify(AIPG)); } catch (e) { } }
      const aw = aiWhy({ kind: 'song', id: '', t: '', a: [{ id: cid, n: o.n }] });
      if (aw) { o.ai = aw; const e = aiList().get(cid) || AILN.get(fold(o.n)); if (e) { o.aiWhy = e.why; o.aiSrc = e.src; } }
      const top = secs3.find(s => s.musicShelfRenderer);
      if (top) { const c = clean(items(top.musicShelfRenderer.contents)); o.top = c.keep; o.gone = c.gone; o.topMore = g(top, 'musicShelfRenderer', 'title', 'runs', 0, 'navigationEndpoint', 'browseEndpoint', 'browseId') || ''; }
      o.shelves = shelvesOf(secs3.filter(s => s.musicCarouselShelfRenderer)).shelves;
      return o;
    }
    // the radio after a song (YouTube Music's own "Up next"), its lyrics page and its music video
    async function next(vid, list, audio) {
      const body = { videoId: vid, playlistId: list || 'RDAMVM' + vid };
      if (audio) body.isAudioOnly = true;
      const d = await ytm('next', body);
      const tabs = g(d, 'contents', 'singleColumnMusicWatchNextResultsRenderer', 'tabbedRenderer', 'watchNextTabbedResultsRenderer', 'tabs') || [];
      const pl = find(tabs[0], 'playlistPanelRenderer') || {};
      const c = clean(items(pl.contents));
      const tabId = re => { const t = tabs.find(t => re.test(find(t, 'browseId') || '')); return t ? find(t, 'browseId') : ''; };
      return { tracks: c.keep, gone: c.gone, lyrics: tabId(/^MPLYt/), related: tabId(/^MPTRt/), cont: find(pl.continuations, 'continuation') || '' };
    }

    // ---------- lyrics: LRCLIB (timed), else YouTube Music's own (untimed); English and Latin letters under them ----------
    const LRC = /^\[(\d+):(\d+(?:\.\d+)?)\]\s?(.*)$/;
    const LRH = { 'User-Agent': 'genretube (https://github.com/Genretube/genretube)' };
    async function lrGet(t, a, al, d) {   // the exact song
      const q = new URLSearchParams({ track_name: t, artist_name: a }); if (al) q.set('album_name', al); if (d) q.set('duration', String(Math.round(d)));
      const r = await http('GET', 'https://lrclib.net/api/get?' + q, LRH);
      return r.status === 200 ? JSON.parse(r.text) : null;
    }
    async function lrFind(t, a, d) {   // a search, then the closest length
      const s = await http('GET', 'https://lrclib.net/api/search?' + new URLSearchParams({ track_name: t, artist_name: a }), LRH);
      if (s.status !== 200) return null;
      const l = JSON.parse(s.text).filter(x => x.syncedLyrics || x.plainLyrics);
      if (!l.length) return null;
      l.sort((x, y) => Math.abs((x.duration || 0) - d) - Math.abs((y.duration || 0) - d));
      if (d && Math.abs((l[0].duration || 0) - d) > 6) return null;
      return l.find(x => x.syncedLyrics && Math.abs((x.duration || 0) - d) <= 6) || l[0];
    }
    async function lrclib(t, a, al, d) { return (await lrGet(t, a, al, d).catch(() => null)) || lrFind(t, a, d); }
    // search by lyrics: YouTube Music already finds a song from a line of it; this finds that line in the song's words
    const lwords = s => fold(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    async function lyrMatch(q, t, a, d) {
      const l = await lrclib(t, a, '', d).catch(() => null);
      const text = l && (l.plainLyrics || (l.syncedLyrics || '').replace(/^\[[^\]]*\]\s?/gm, ''));
      if (!text) return {};
      const qw = [...new Set(lwords(q))]; if (qw.length < 3) return {};
      const rows = text.split('\n').map(x => x.trim()).filter(Boolean);
      let best = { s: 0 };
      for (let i = 0; i < rows.length; i++) for (const n of [1, 2]) {
        const seg = rows.slice(i, i + n); if (seg.length < n) continue;
        const w = new Set(lwords(seg.join(' '))), s = qw.filter(x => w.has(x)).length / qw.length;
        if (s > best.s + .001) best = { s, line: seg.join(' / ') };
      }
      return best.s >= .7 ? { line: best.line } : {};
    }
    // NetEase Cloud Music's lyrics carry each word's own start and length (its "yrc" format) for many songs, Western ones
    // too. Only a song with the same title, the same artist and a length within 3 seconds is taken, so the words never
    // belong to another version. Lines that credit the writers (in Chinese) are left out.
    const NEH = { 'User-Agent': UA, Referer: 'https://music.163.com/' };
    const NECRED = /^\s*(作词|作曲|编曲|制作人|制作|混音|母带|和声|吉他|贝斯|鼓|录音|监制|出品|发行|OP|SP|Lyrics?|Composer|Producer|Arranger)\s*[:：]/i;
    const nfold = x => fold(x).replace(/\(.*?\)|\[.*?\]|feat\..*$|[^\p{L}\p{N}]+/gu, '');
    async function neWords(t, a, d) {
      if (!t || !a) return null;
      const sr = await http('GET', 'https://music.163.com/api/search/get?s=' + encodeURIComponent(t + ' ' + a) + '&type=1&limit=8', NEH);
      if (sr.status !== 200) return null;
      const songs = (g(JSON.parse(sr.text), 'result', 'songs') || []);
      const want = nfold(t), who = nfold(String(a).split(/,|&| x | and /i)[0]);
      const hit = songs.find(x => nfold(x.name) === want && (x.artists || []).some(y => { const n = nfold(y.name); return n && (n === who || n.includes(who) || who.includes(n)); }) && (!d || Math.abs(x.duration / 1000 - d) <= 3));
      if (!hit) return null;
      const lr = await http('GET', 'https://music.163.com/api/song/lyric/v1?id=' + hit.id + '&lv=1&yv=1&tv=-1', NEH);
      if (lr.status !== 200) return null;
      const yrc = String(g(JSON.parse(lr.text), 'yrc', 'lyric') || '');
      if (!yrc) return null;
      const out = [];
      for (const row of yrc.split('\n')) {
        const m = /^\[(\d+),(\d+)\](.*)$/.exec(row.trim()); if (!m) continue;
        const ws = []; const re = /\((\d+),(\d+),\d+\)([^(]*)/g; let w;
        while ((w = re.exec(m[3]))) { if (w[3] === '') continue; ws.push([+w[1] / 1000, (+w[1] + +w[2]) / 1000, w[3]]); }
        const text = ws.map(x => x[2]).join('').replace(/\s+/g, ' ').trim();
        if (!text || NECRED.test(text)) continue;
        out.push([+m[1] / 1000, text, ws, (+m[1] + +m[2]) / 1000]);
      }
      if (out.length < 4) return null;
      // a gap of six seconds or more between two lines (and a long intro) gets the three dots of a break
      const lines = [];
      if (out[0][0] >= 8) lines.push([.5, '', '', '', null]);
      out.forEach((l, i) => {
        const ws = l[2].map(x => [Math.round(x[0] * 100) / 100, Math.round(x[1] * 100) / 100, x[2].trim()]).filter(x => x[2]);
        lines.push([l[0], l[1], '', '', ws]);
        const nx = out[i + 1]; if (nx && nx[0] - l[3] >= 6) lines.push([Math.round((l[3] + .3) * 100) / 100, '', '', '', null]);
      });
      return lines;
    }
    // More word-by-word sources, none needing an account, a token or a key: Apple-style TTML (words or syllables, with
    // the backing vocals) through BetterLyrics and Unison, LyricsPlus's own JSON (its mirrors raced, the first answer
    // wins), and QQ Music's QRC through BetterLyrics. Each is taken only for this very song: the same title and artist
    // where the answer names them, and a length within 3 seconds. BetterLyrics names neither, so its words must also
    // match what another source has for the song.
    const LXH = { 'User-Agent': UA };
    const tsec = s => { const p = String(s == null ? '' : s).trim().replace(/s$/, '').split(':'); if (!p[0]) return NaN; return p.reduce((x, y) => x * 60 + +y, 0); };
    const r2 = x => Math.round(x * 100) / 100;
    const names = s => String(s || '').split(/,|&| x | and | feat\.? | ft\.? |;|\//i).map(nfold).filter(n => n.length >= 2);
    const sameSong = (tt, aa, t, a) => {
      const want = nfold(t), ours = names(a), theirs = names(aa);
      if (!want || nfold(tt) !== want || !ours.length) return false;
      return theirs.some(n => ours.some(w => n === w || (Math.min(n.length, w.length) >= 3 && (n.includes(w) || w.includes(n)))));
    };
    const CRED = /^\s*(作词|作曲|编曲|制作人|制作|混音|母带|和声|吉他|贝斯|鼓|录音|监制|出品|发行|词|曲|OP|SP|(Lyrics?|Music|Words|Composed|Composer|Written|Produced|Producer|Arranged|Arranger|Mixed|Mastered|Recorded)(\s+by)?)\s*[:：]/i;
    // rows [start, text, words, end] -> the app's lines, with the three dots of a break for a long intro or a gap of six seconds
    function wrows(out) {
      if (out.length < 4) return null;
      const lines = [];
      if (out[0][0] >= 8) lines.push([.5, '', '', '', null]);
      out.forEach((l, i) => {
        lines.push([r2(l[0]), l[1], '', '', l[2]]);
        const nx = out[i + 1]; if (nx && nx[0] - l[3] >= 6) lines.push([r2(l[3] + .3), '', '', '', null]);
      });
      return lines;
    }
    // syllables [start, end, text, backing] -> words [start, end, text]: a space ends a word, so "e" + "nough" is one;
    // each run of backing-vocal words goes in brackets, which is how the player knows them
    function sylWords(syl) {
      const ws = []; let cur = null;
      for (const [s, e, tx, bg] of syl) {
        const t = String(tx == null ? '' : tx);
        if (!t.trim()) { if (cur) cur.end = true; continue; }
        if (cur && !cur.end && cur.bg === !!bg && !/^\s/.test(t)) { cur.t += t.trim(); cur.e = e; }
        else { cur = { s, e, t: t.trim(), bg: !!bg }; ws.push(cur); }
        cur.end = /\s$/.test(t);
      }
      for (let i = 0; i < ws.length; i++) {
        if (!ws[i].bg) continue;
        let j = i; while (j + 1 < ws.length && ws[j + 1].bg) j++;
        if (!/^\(/.test(ws[i].t)) ws[i].t = '(' + ws[i].t;
        if (!/\)[,.!?]*$/.test(ws[j].t)) ws[j].t += ')';
        i = j;
      }
      return ws.filter(w => w.t && isFinite(w.s) && isFinite(w.e)).map(w => [r2(w.s), r2(Math.max(w.e, w.s)), w.t]);
    }
    // Apple-style TTML: <p> a line, <span begin end> a word or a syllable, ttm:role="x-bg" the backing vocal
    function ttml(x) {
      let doc; try { doc = new DOMParser().parseFromString(String(x || ''), 'application/xml'); } catch (e) { return null; }
      if (!doc || doc.getElementsByTagName('parsererror').length) return null;
      const body = doc.getElementsByTagName('body')[0]; if (!body) return null;
      const rows = [];
      for (const p of body.getElementsByTagName('p')) {
        const syl = [];
        const walk = (n, bg) => {
          for (const c of n.childNodes) {
            if (c.nodeType === 3) { if (/\s/.test(c.nodeValue)) syl.push([0, 0, ' ', bg]); continue; }
            if (c.nodeType !== 1) continue;
            const role = c.getAttribute('ttm:role') || '';
            if (/x-(translation|roman)/.test(role)) continue;
            if (role === 'x-bg') { syl.push([0, 0, ' ', bg]); walk(c, true); syl.push([0, 0, ' ', true]); continue; }
            if (c.getElementsByTagName('span').length) { walk(c, bg); continue; }
            const b = tsec(c.getAttribute('begin')), e = tsec(c.getAttribute('end'));
            if (isFinite(b) && isFinite(e)) syl.push([b, e, c.textContent, bg]);
          }
        };
        walk(p, false);
        const ws = sylWords(syl); if (!ws.length) continue;
        const pb = tsec(p.getAttribute('begin')), pe = tsec(p.getAttribute('end'));
        rows.push([isFinite(pb) ? pb : ws[0][0], ws.map(w => w[2]).join(' '), ws, isFinite(pe) ? pe : ws[ws.length - 1][1]]);
      }
      return { dur: tsec(body.getAttribute('dur')), rows };
    }
    // enhanced LRC: [mm:ss.xx] <mm:ss.xx> word <mm:ss.xx> word ...; a word ends where the next one starts
    function elrc(s) {
      const rows = [];
      for (const row of String(s).split('\n')) {
        const m = /^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/.exec(row.trim()); if (!m) continue;
        const parts = m[3].split(/<(\d+):(\d+(?:\.\d+)?)>/), syl = [];
        for (let i = 1; i + 2 < parts.length; i += 3) { const st = +parts[i] * 60 + +parts[i + 1]; syl.push([st, st, parts[i + 2] || '', false]); }
        for (let i = 0; i < syl.length; i++) syl[i][1] = i + 1 < syl.length ? syl[i + 1][0] : syl[i][0] + .5;
        const ws = sylWords(syl); if (!ws.length) continue;
        rows.push([+m[1] * 60 + +m[2], ws.map(w => w[2]).join(' '), ws, ws[ws.length - 1][1]]);
      }
      return rows;
    }
    async function blApple(t, a, al, d) {
      if (!t || !a || !d) return null;
      const q = new URLSearchParams({ s: t, a, d: String(Math.round(d)) }); if (al) q.set('al', al);
      const r = await http('GET', 'https://lyrics-api.boidu.dev/getLyrics?' + q, LXH);
      if (r.status !== 200) return null;
      const x = ttml((JSON.parse(r.text) || {}).ttml);
      return x && Math.abs(x.dur - d) <= 3 ? wrows(x.rows) : null;
    }
    const LPM = ['https://lyricsplus.binimum.org', 'https://lyricsplus.atomix.one'];
    async function lpWords(t, a, al, d) {
      if (!t || !a) return null;
      // no album: with one it can answer from another catalogue without naming the song, and is then refused
      const q = new URLSearchParams({ title: t, artist: a }); if (d) q.set('duration', String(Math.round(d)));
      const one = async base => {
        const r = await http('GET', base + '/v2/lyrics/get?' + q, LXH); if (r.status !== 200) throw new Error('no');
        const j = JSON.parse(r.text); if (!j || !Array.isArray(j.lyrics) || !j.lyrics.length) throw new Error('none'); return j;
      };
      let j; try { j = await Promise.any(LPM.map(one)); } catch (e) { return null; }
      const m = j.metadata || {}, td = tsec(m.totalDuration);
      if (String(j.type || '').toLowerCase() !== 'word' || !sameSong(m.title, m.artist, t, a) || (d && isFinite(td) && Math.abs(td - d) > 3)) return null;
      const rows = [];
      for (const l of j.lyrics) {
        const ws = sylWords((l.syllabus || []).map(s => [s.time / 1000, (s.time + s.duration) / 1000, s.text, !!s.isBackground]));
        if (ws.length) rows.push([l.time / 1000, ws.map(w => w[2]).join(' '), ws, (l.time + l.duration) / 1000]);
      }
      return wrows(rows);
    }
    async function unWords(vid, t, a, al, d) {
      if (!t || !a) return null;
      const q = new URLSearchParams({ song: t, artist: a }); if (al) q.set('album', al); if (d) q.set('duration', String(Math.round(d)));
      const r = await http('GET', 'https://unison.boidu.dev/lyrics?' + q, LXH);
      if (r.status !== 200) return null;
      const j = JSON.parse(r.text), x = j && j.success && j.data;
      if (!x || !x.lyrics || !((vid && x.videoId === vid) || sameSong(x.song, x.artist, t, a))) return null;
      const s = String(x.lyrics);
      if (/^\s*</.test(s)) { const tt = ttml(s); return tt && !(d && isFinite(tt.dur) && Math.abs(tt.dur - d) > 3) ? wrows(tt.rows) : null; }
      const rows = elrc(s); if (d && rows.length && rows[rows.length - 1][3] > d + 3) return null;
      return wrows(rows);
    }
    const unent = s => s.replace(/&(quot|apos|amp|lt|gt|#\d+|#x[\da-f]+);/gi, (m, e) => ({ quot: '"', apos: "'", amp: '&', lt: '<', gt: '>' }[e.toLowerCase()] || String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1))));
    async function qqWords(t, a, d) {
      if (!t || !a) return null;
      const q = new URLSearchParams({ s: t, a }); if (d) q.set('d', String(Math.round(d)));
      const r = await http('GET', 'https://lyrics-api.boidu.dev/qq/getLyrics?' + q, LXH);
      if (r.status !== 200) return null;
      const m = /LyricContent="([\s\S]*?)"\s*\/>/.exec(String((JSON.parse(r.text) || {}).lyrics || '')); if (!m) return null;
      const c = unent(m[1]), tag = k => ((new RegExp('^\\[' + k + ':(.*)\\]\\s*$', 'm')).exec(c) || [])[1] || '';
      if (!sameSong(tag('ti'), tag('ar'), t, a)) return null;
      const rows = [], head = nfold(t) + nfold(String(a).split(/,|&/)[0]); let sung = false;
      for (const row of c.split('\n')) {
        const m2 = /^\[(\d+),(\d+)\](.*)$/.exec(row.trim()); if (!m2) continue;
        const syl = [], re = /((?:(?!\(\d+,\d+\)).)*)\((\d+),(\d+)\)/g; let w;
        while ((w = re.exec(m2[3]))) syl.push([+w[2] / 1000, (+w[2] + +w[3]) / 1000, w[1], false]);
        const ws = sylWords(syl); if (!ws.length) continue;
        const text = ws.map(x => x[2]).join(' ');
        // the credits ("Percussion：David Stewart" before the first sung line), and a first line that is only the title and
        // the artist, are left out
        if (CRED.test(text) || (!sung && /^[^:：]{1,40}[:：]/.test(text)) || (rows.length < 2 && / - /.test(text) && nfold(text).startsWith(head.slice(0, nfold(t).length)) && nfold(text).length <= head.length + 4)) continue;
        sung = true;
        rows.push([+m2[1] / 1000, text, ws, (+m2[1] + +m2[2]) / 1000]);
      }
      if (d && rows.length && rows[rows.length - 1][3] > d + 3) return null;
      return wrows(rows);
    }
    // the best-placed good answer of a list in order of preference: it waits for every better one, but at most `grace`
    // ms once a good one is in, and at most `wait` ms in all
    function bestOf(list, grace, wait) {
      return new Promise(res => {
        const v = new Array(list.length), done = new Array(list.length).fill(false); let gt = 0, wt = 0, over = false;
        const good = x => Array.isArray(x) && x.length;
        const end = () => { if (over) return; over = true; clearTimeout(gt); clearTimeout(wt); const i = v.findIndex(good); res(i < 0 ? null : { i, lines: v[i] }); };
        const check = () => {
          for (let i = 0; i < list.length; i++) {
            if (!done[i]) { if (!gt && v.some(good)) gt = setTimeout(end, grace); return; }
            if (good(v[i])) { end(); return; }
          }
          end();
        };
        wt = setTimeout(end, wait);
        list.forEach((p, i) => Promise.resolve(p).then(x => { v[i] = x; }, () => { }).then(() => { done[i] = true; check(); }));
      });
    }
    // true as soon as one of the promises gives true; false once all have answered otherwise
    const anyTrue = ps => new Promise(res => { let n = ps.length; if (!n) res(false); ps.forEach(p => Promise.resolve(p).then(x => { if (x) res(true); else if (!--n) res(false); }, () => { if (!--n) res(false); })); });
    async function ytLyrics(bid) {
      if (!bid) return null;
      const d = await ytm('browse', { browseId: bid });
      const s = find(d, 'musicDescriptionShelfRenderer');
      if (!s) return null;
      return { plain: txt(s.description), src: txt(s.footer).replace(/^Source:\s*/, '') };
    }
    // Hindi, Urdu, Punjabi, Japanese...: one call to Google Translate gives both the English and the reading in Latin letters
    // into the reader's own language, when the app is in one
    const TL = window.GTLang ? GTLang.cur : 'en';
    async function gloss(lines) {
      const out = { en: [], rom: [] };
      for (let i = 0; i < lines.length;) {
        const chunk = []; let n = 0;
        while (i < lines.length && n + lines[i].length < 3500) { chunk.push(lines[i].trim() || '.'); n += lines[i].length + 1; i++; }
        const r = await http('POST', 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=' + TL + '&dt=t&dt=rm',
          { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA }, 'q=' + encodeURIComponent(chunk.join('\n')));
        if (r.status !== 200) throw new Error('translation failed');
        const dd = JSON.parse(r.text), segs = dd[0] || [];
        const en = segs.filter(x => x[0] != null).map(x => x[0]).join('').split('\n');
        const romRow = segs.find(x => x[0] == null && x[3]);
        const rom = romRow ? String(romRow[3]).split('\n') : [];
        out.lang = out.lang || dd[2];
        for (let k = 0; k < chunk.length; k++) { out.en.push((en[k] || '').trim()); out.rom.push((rom[k] || '').trim()); }
      }
      return out;
    }
    const LATIN = /^[\p{Script=Latin}\p{N}\p{P}\p{Z}\p{S}]*$/u;
    // the words, cached a day; the English is asked for apart, so a refused translation is tried again next time
    // w: the words only, at once; the page asks again for the English and Latin letters, which take longer
    async function lyrics(vid, t, a, al, d, bid, w) {
      const L = await cached(['mlyr3', vid, bid ? 1 : 0], 30 * 24 * H, () => words(t, a, al, d, bid, vid));
      if (w || !L.lines || !(L.gloss || TL !== 'en')) return L;
      try {
        const g2 = await cached(TL === 'en' ? ['mgloss3', vid] : ['mgloss3', vid, TL], 30 * 24 * H, () => gloss(L.lines.map(l => l[1] || '.')));
        if (g2.lang && g2.lang.split('-')[0] !== TL) {
          const rom = L.lines.some(l => l[1] && !LATIN.test(l[1]));
          return Object.assign({}, L, { lang: g2.lang, lines: L.lines.map((l, i) => [l[0], l[1], rom ? g2.rom[i] || '' : '', l[1] ? g2.en[i] || '' : '', l[4] || null]) });
        }
      } catch (e) { /* no English line this time: the words still show */ }
      return L;
    }
    async function words(t, a, al, d, bid, vid) {
      let src = '', lines = [], synced = false;
      // every source at the same time; the first good timed one wins (LRCLIB exact, LRCLIB search), then words without times
      const pG = lrGet(t, a, al, d).catch(() => null), pS = lrFind(t, a, d).catch(() => null), pY = ytLyrics(bid).catch(() => null);
      const pN = neWords(t, a, d).catch(() => null), pP = lpWords(t, a, al, d).catch(() => null), pU = unWords(vid, t, a, al, d).catch(() => null), pQ = qqWords(t, a, d).catch(() => null);
      // BetterLyrics's Apple-style words name no song: kept only when most of their words are in another source's
      const refOf = v => !v ? '' : Array.isArray(v) ? v.map(l => l[1] || '').join('\n') : v.syncedLyrics || v.plainLyrics || v.plain || '';
      const agrees = (ln, ref) => { const A = new Set(lwords(ln.map(l => l[1] || '').join(' '))), R = new Set(lwords(ref)); if (A.size < 8 || !R.size) return false; let n = 0; for (const x of A) if (R.has(x)) n++; return n / A.size >= .6; };
      const pB = blApple(t, a, al, d).catch(() => null).then(x => x && anyTrue([pG, pS, pY, pN, pP, pU, pQ].map(p => p.then(v => agrees(x, refOf(v))))).then(ok => ok ? x : null));
      // QQ Music's QRC gives no length, so another version of the song could pass: its lines must start when a source
      // matched by length says they do (within a second and a half, for most of the lines both have)
      const timesOf = v => !v ? [] : Array.isArray(v) ? v.filter(l => l[0] != null && l[1]) : String(v.syncedLyrics || '').split('\n').map(r => LRC.exec(r.trim())).filter(m => m && m[3].trim()).map(m => [+m[1] * 60 + +m[2], m[3].trim()]);
      const inTime = (ln, ref) => {
        const R = ref.map(r => [r[0], nfold(r[1])]).filter(r => r[1]); if (R.length < 4) return false;
        let k = 0, n = 0;
        for (const l of ln) { if (!l[1]) continue; const f = nfold(l[1]); let best = Infinity; for (const r of R) if (r[1] === f) best = Math.min(best, Math.abs(r[0] - l[0])); if (best === Infinity) continue; k++; if (best <= 1.5) n++; }
        return k >= 4 && n / k >= .6;
      };
      const pQ2 = pQ.then(x => x && anyTrue([pG, pS, pN, pP, pU].map(p => p.then(v => inTime(x, timesOf(v))))).then(ok => ok ? x : null));
      try {
        const g0 = await pG;
        let l = g0 && (g0.instrumental || g0.syncedLyrics) ? g0 : null;
        if (!l) { const s0 = await pS; l = s0 && s0.syncedLyrics ? s0 : g0 && g0.plainLyrics ? g0 : s0; }
        if (l && l.instrumental) return { instrumental: true, src: 'LRCLIB' };
        if (l && l.syncedLyrics) {
          synced = true; src = 'LRCLIB';
          for (const row of l.syncedLyrics.split('\n')) { const m = LRC.exec(row.trim()); if (m) lines.push([+m[1] * 60 + +m[2], m[3].trim()]); }
        } else if (l && l.plainLyrics) { src = 'LRCLIB'; lines = l.plainLyrics.split('\n').map(x => [null, x.trim()]); }
      } catch (e) { /* LRCLIB down: YouTube Music's own below */ }
      // word by word: the best source that has this very song, in this order (Apple-style words with the backing vocals
      // first). A good answer waits at most 0.7 s for a better one, and all wait at most two and a half seconds more.
      const bw = await bestOf([pB, pP, pU, pQ2, pN], 700, 2500);
      if (bw) { lines = bw.lines; synced = true; src = ['BetterLyrics', 'LyricsPlus', 'Unison', 'QQ Music', 'NetEase'][bw.i]; }
      if (!lines.length) {
        const y = await pY;
        if (y && y.plain) { src = y.src || 'YouTube Music'; lines = y.plain.split('\n').map(x => [null, x.trim()]); }
      }
      if (!lines.length) return { none: true };
      const text = lines.map(l => l[1]).filter(Boolean);
      // English words in Latin letters need nothing; anything else gets an English line (and Latin letters, if it has none)
      const gl = !text.every(x => LATIN.test(x)) || !/\b(the|you|and|i|me|my|is|in|to)\b/i.test(text.join(' '));
      const wt = lines.some(l => l[4] && l[4].length);
      return { src, synced, wt, gloss: gl, lines: lines.map(l => [l[0], l[1], '', '', l[4] || null]) };
    }

    // a song's music video: the official video (OMV) by the same artist with the same title
    async function videoOf(t, a, d, cid) {
      const core = s => fold(s).replace(/\(.*?\)|\[.*?\]|official|music|video|lyrical|lyrics?|audio|full|hd|4k|[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
      const want = core(t), who = fold(a).split(/,|&/)[0].trim();
      const extra = /\b(live|acoustic|teaser|reaction|behind the scenes|making of|unplugged|cover|remix)\b/;
      const ok = x => x.id && x.kind !== 'song' && core(x.t).includes(want) && (!extra.test(fold(x.t)) || extra.test(fold(t)));
      const views = x => { const m = /([\d.]+)\s*([KMB]?)/i.exec(x.plays || ''); return m ? +m[1] * ({ K: 1e3, M: 1e6, B: 1e9 }[m[2].toUpperCase()] || 1) : 0; };
      const best = l => l.filter(ok).sort((x, y) => views(y) - views(x))[0];
      // 1: the artist's own videos: the shelf on their page, then their whole video list (only their channel's uploads)
      if (cid) {
        try {
          const A = await cached(['martist', cid, JSON.stringify(SET)], 6 * H, () => artist(cid));
          const sh = (A.shelves || []).find(x => /^videos$/i.test(x.title));
          let v = sh && best(sh.items);
          if (!v && sh && sh.more) { const all_ = await cached(['malbum', sh.more, JSON.stringify(SET)], 6 * H, () => album(sh.more)); v = best((all_.tracks || []).map(x => Object.assign({}, x, { kind: x.kind === 'song' ? 'video' : x.kind }))); }
          if (v) return { id: v.id, t: v.t, d: v.d || 0 };
        } catch (e) { /* try search */ }
      }
      // 2: search: an official video by the same artist (by their page when known, else by name), most viewed first
      const r = await search(t + ' ' + a, '');
      const same = x => cid ? (x.a || []).some(y => y.id === cid) : fold(x.t + ' ' + (x.a || []).map(y => y.n).join(' ')).includes(who);
      const v = best(r.videos.concat(r.top && r.top.id ? [r.top] : []).filter(x => x.kind === 'video' && same(x)));
      return v ? { id: v.id, t: v.t, d: v.d || 0 } : { id: null };
    }

    // ---------- ListenBrainz: the open scrobble service, with the person's own token ----------
    async function listen(token, kind, tr) {
      const p = { track_metadata: { artist_name: tr.a, track_name: tr.t, additional_info: { media_player: 'genretube', submission_client: 'genretube', origin_url: 'https://music.youtube.com/watch?v=' + tr.id, duration_ms: (tr.d || 0) * 1000 } } };
      if (tr.al) p.track_metadata.release_name = tr.al;
      if (kind === 'single') p.listened_at = Math.floor((tr.at || Date.now()) / 1000);
      const r = await http('POST', 'https://api.listenbrainz.org/1/submit-listens', { 'Content-Type': 'application/json', Authorization: 'Token ' + token }, { listen_type: kind, payload: [p] });
      return { ok: r.status === 200, status: r.status };
    }
    async function lbCheck(token) {
      const r = await http('GET', 'https://api.listenbrainz.org/1/validate-token', { Authorization: 'Token ' + token });
      try { const d = JSON.parse(r.text); return { ok: !!d.valid, user: d.user_name || '' }; } catch (e) { return { ok: false }; }
    }

    // YouTube Music history (signed in only): the same play report YouTube Music's own player sends, so the song shows in
    // your history and counts toward Recap. X-GT-Auth: the app adds the sign-in (MainActivity.ytAuth); this code never sees it.
    async function history(vid) {
      const b = { context: { client: { clientName: 'WEB_REMIX', clientVersion: '1.20251201.01.00', hl: 'en', gl: GL } }, videoId: vid };
      const r = await http('POST', 'https://music.youtube.com/youtubei/v1/player?prettyPrint=false', { 'Content-Type': 'application/json', 'User-Agent': UA, 'X-GT-Auth': '1' }, b);
      if (r.status !== 200) return { ok: false, status: r.status };
      const u = g(JSON.parse(r.text), 'playbackTracking', 'videostatsPlaybackUrl', 'baseUrl');
      if (!u) return { ok: false };
      const A = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_';
      let cpn = ''; for (let i = 0; i < 16; i++) cpn += A[Math.floor(Math.random() * 64)];
      const p = await http('GET', u + (u.includes('?') ? '&' : '?') + 'ver=2&c=WEB_REMIX&cpn=' + cpn, { 'User-Agent': UA, 'X-GT-Auth': '1' });
      return { ok: p.status === 204 || p.status === 200, status: p.status };
    }

    // ---------- charts: YouTube Music's own, for one country (ZZ: the whole world) ----------
    // The songs are YouTube's "Top 100 Music Videos" list for the country, in order; the artists carry rank and movement.
    const MOVE = { ARROW_DROP_UP: 'up', ARROW_DROP_DOWN: 'down', ARROW_CHART_UP: 'up', ARROW_CHART_DOWN: 'down', ARROW_CHART_NEUTRAL: 'same', ARROW_CHART_NEW: 'new' };
    async function charts(cc) {
      const gl = cc === 'ZZ' ? 'US' : cc;
      const d = await ytm('browse', { browseId: 'FEmusic_charts', formData: { selectedValues: [cc] } }, gl);
      const sl = g(d, 'contents', 'singleColumnBrowseResultsRenderer', 'tabs', 0, 'tabRenderer', 'content', 'sectionListRenderer', 'contents') || [];
      const lists = [], artists = [];
      for (const s of sl) {
        const r = s.musicCarouselShelfRenderer; if (!r) continue;
        const title = txt(g(r, 'header', 'musicCarouselShelfBasicHeaderRenderer', 'title'));
        for (const it of r.contents || []) {
          if (it.musicTwoRowItemRenderer) { const o = fromTwoRow(it.musicTwoRowItemRenderer); if (o.bid) lists.push({ t: o.t, bid: o.bid, th: o.th, shelf: title }); }
          else if (it.musicResponsiveListItemRenderer) {
            const v = it.musicResponsiveListItemRenderer, o = fromList(v), ci = g(v, 'customIndexColumn', 'musicCustomIndexColumnRenderer') || {};
            const sub = txt(g(v, 'flexColumns', 1, 'musicResponsiveListItemFlexColumnRenderer', 'text'));
            if (o.bid && /^UC/.test(o.bid)) artists.push({ bid: o.bid, t: o.t, th: o.th, plays: sub || o.plays || '', rank: +txt(ci.text) || artists.length + 1, move: MOVE[g(ci, 'icon', 'iconType')] || null, kind: 'artist' });
          }
        }
      }
      const top = lists.find(l => /^Top 100 Music Videos/i.test(l.t)) || lists.find(l => /Top/i.test(l.t)) || lists[0];
      let songs = [];
      if (top) { const A = await album(top.bid); songs = (A.tracks || []).slice(0, 100).map((x, i) => Object.assign(x, { rank: i + 1, move: null })); }
      // YouTube gives songs no movement: this phone keeps last week's chart and compares (from the second week on)
      try {
        const K = 'gt.chartsnap.' + cc, wk = Math.floor((Date.now() / 864e5 + 3) / 7), S = JSON.parse(localStorage.getItem(K) || '{}'), now = {};
        songs.forEach(x => { now[x.id] = x.rank; });
        if (!S.cur || S.cur.wk !== wk) { if (S.cur) S.prev = S.cur; S.cur = { wk, r: now }; } else S.cur.r = now;
        if (S.prev && songs.length) songs.forEach(x => { const p = S.prev.r[x.id]; x.move = p == null ? 'new' : p > x.rank ? 'up' : p < x.rank ? 'down' : 'same'; if (p != null) x.was = p; });
        localStorage.setItem(K, JSON.stringify(S));
      } catch (e) { /* no storage: no movement */ }
      // every country YouTube Music has charts for, from its own country menu (the code sits inside each option's key)
      const countries = [], seenC = new Set();
      for (const it of all(d, 'musicMultiSelectMenuItemRenderer')) {
        let m = null; try { m = /country_menu_\d*([A-Z]{2})/.exec(atob(decodeURIComponent(it.formItemEntityKey || ''))); } catch (e) { /* not a country */ }
        if (m && !seenC.has(m[1])) { seenC.add(m[1]); countries.push([m[1], txt(it.title)]); }
      }
      return { country: cc, list: top ? top.t : '', listId: top ? top.bid : '', songs, artists, lists, countries };
    }

    // ---------- Spotify: a public playlist or album, read from its embed page (no Spotify account) ----------
    async function spRest(id, pass) {   // every song's address in a public playlist, in order
      if (!pass) return null;
      const out = [];
      for (let n = 0; n < 25; n++) {
        const r = await http('GET', `https://spclient.wg.spotify.com/playlist/v2/playlist/${id}?format=json${out.length ? `&from=${out.length}&length=500` : ''}`, { 'User-Agent': UA, Accept: 'application/json', Authorization: 'Bearer ' + pass });
        if (r.status !== 200) return out.length ? out : null;
        const d = JSON.parse(r.text), c = d.contents || {}, it = (c.items || []).map(x => x.uri || '');
        if (out.length && (c.pos || 0) !== out.length) break;   // the same page again: keep what came
        out.push(...it);
        if (!it.length || !(c.truncated || out.length < (d.length || 0))) break;
      }
      return out;
    }
    async function spotify(u) {
      const ID = /(playlist|album)(?:[/:]|%2F|%3A)([A-Za-z0-9]{22})/i, page = async p => {
        const r = await http('GET', 'https://open.spotify.com/embed/' + p, { 'User-Agent': UA, 'Accept-Language': 'en' });
        if (!r.status || r.status >= 400) return { status: r.status };
        const j = /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/.exec(r.text);
        return { status: r.status, d: j ? g(JSON.parse(j[1]), 'props', 'pageProps', 'state') : null };
      };
      // one song by its id: the names of songs past the first hundred, asked for one at a time as the import reaches them
      if (/^[A-Za-z0-9]{22}$/.test(u || '')) {
        const p = await page('track/' + u);
        if (!p.status || p.status === 429 || p.status >= 500) throw new Error('Spotify said ' + p.status);
        const e = g(p.d, 'data', 'entity') || {};
        return { t: e.title || e.name || '', a: (e.artists || []).map(a => a.name).filter(Boolean).join(', '), d: Math.round((e.duration || 0) / 1000) };
      }
      let m = ID.exec(u || '');
      // the Spotify app shares short links (spotify.link/…, spotify.app.link/…): open one and find where it points
      const sh = !m && /https?:\/\/[\w.-]*(?:spotify\.link|spotify\.app\.link|spoti\.fi)\/[^\s"'<>]+/i.exec(u || '');
      if (sh) {
        const r0 = await http('GET', sh[0], { 'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36', 'Accept-Language': 'en' });
        m = ID.exec(r0.text || '');
        if (!m) throw new Error('That Spotify link does not lead to a playlist or album');
      }
      if (!m) throw new Error('That is not a Spotify playlist or album link');
      m = [m[0], m[1].toLowerCase(), m[2]];
      const r = await page(m[1] + '/' + m[2]);
      if (!r.status || r.status >= 400) throw new Error(r.status === 404 ? 'Spotify has no public ' + m[1] + ' at that link' : 'Spotify said ' + r.status);
      if (!r.d) throw new Error('Spotify changed its page; this could not be read');
      const e = g(r.d, 'data', 'entity') || {};
      const cover = ((g(e, 'coverArt', 'sources') || []).slice().sort((x, y) => (y.width || 0) - (x.width || 0))[0] || {}).url || '';
      const L = e.trackList || [], row = t => ({ t: t.title, a: (t.subtitle || '').replace(/\u00a0/g, ' '), d: Math.round((t.duration || 0) / 1000) });
      let tracks = L.map(row).filter(t => t.t), part = false;
      if (L.length >= 100) {   // the page stops at a hundred: the whole list, with the visitor pass that same page carries
        const all = m[1] === 'playlist' ? await spRest(m[2], g(r.d, 'settings', 'session', 'accessToken')).catch(() => null) : null;
        if (all && all.length >= L.length) {
          const by = new Map(L.map(t => [t.uri, t]));
          tracks = all.map(x => {
            const k = by.get(x), lo = /^spotify:local:([^:]*):[^:]*:([^:]*):(\d*)/.exec(x), id = /^spotify:track:([A-Za-z0-9]{22})$/.exec(x), de = s => decodeURIComponent(s.replace(/\+/g, ' '));
            if (k) return row(k);
            if (lo) { try { return { t: de(lo[2]), a: de(lo[1]), d: +lo[3] || 0 }; } catch (e) { return {}; } }
            return id ? { t: '', a: '', d: 0, u: id[1] } : {};
          }).filter(t => t.t || t.u);
        } else part = true;
      }
      return { kind: m[1], id: m[2], name: e.name || e.title || 'Spotify ' + m[1], by: e.subtitle || (e.authors || []).map(a => a.name).join(', '), cover, tracks, part };
    }

    // ---------- a YouTube or YouTube Music link: a playlist or album, all of it (Bring your music) ----------
    async function ylink(u) {
      const m = /[?&]list=([\w-]+)/.exec(u || '') || /\/browse\/((?:VL|MPREb_)[\w-]+)/.exec(u || '');
      if (!m) throw new Error('That is not a YouTube playlist link');
      const id = m[1];
      if (/^RD(?!CLAK)/.test(id)) throw new Error('That is a mix YouTube makes up as it plays. Save it as a playlist first');
      const b = /^(VL|MPREb_)/.test(id) ? id : 'VL' + id;
      let o = null;
      for (const auth of [false, true]) { try { o = await albumAll(b, auth); } catch (e) { o = null; } if (o && o.tracks && o.tracks.length) break; }   // your own private ones, when signed in
      if (!o || !o.tracks || !o.tracks.length) throw new Error('YouTube has no public playlist at that link');
      return { kind: /^(VLOLAK|MPREb_)/.test(b) ? 'album' : 'playlist', id: b, name: o.t || 'YouTube playlist', by: (o.a || []).map(a => a.n).join(', '), cover: o.th || '', tracks: o.tracks };
    }

    // ---------- your YouTube Music library (signed in): likes and playlists, both ways ----------
    async function libPages(bid) {   // a signed-in list, every page of it
      let d = await ytm('browse', { browseId: bid }, '', true), n = 0;
      const out = [];
      const sec = find(d, 'musicPlaylistShelfRenderer') || find(d, 'musicShelfRenderer') || find(d, 'gridRenderer') || {};
      out.push(...items(sec.contents || sec.items));
      let cont = find(sec.continuations, 'continuation') || g(find(sec.contents || sec.items, 'continuationCommand'), 'token');
      while (cont && n++ < 40) {
        d = await ytm('browse', { continuation: cont }, '', true);
        const c = find(d, 'musicPlaylistShelfContinuation') || find(d, 'musicShelfContinuation') || find(d, 'gridContinuation') || {};
        const add = items(c.contents || c.items || find(d, 'continuationItems'));
        if (!add.length) break;
        out.push(...add);
        cont = find(c.continuations, 'continuation') || g(find(d, 'continuationCommand'), 'token');
      }
      return out;
    }
    async function yLikes() { return { tracks: (await libPages('VLLM')).filter(x => x.id) }; }
    async function yPlaylists() {
      const l = (await libPages('FEmusic_liked_playlists')).filter(x => x.bid && /^VL/.test(x.bid) && x.bid !== 'VLLM' && x.bid !== 'VLSE');
      return { playlists: l.map(x => ({ bid: x.bid, t: x.t, th: x.th, count: x.count || '', by: (x.a || []).map(a => a.n).join(', ') })) };
    }
    async function yLike(vid, on) { await ytm(on ? 'like/like' : 'like/removelike', { target: { videoId: vid } }, '', true); return { ok: true }; }
    async function yPlCreate(title, ids) {
      const d = await ytm('playlist/create', { title, description: 'From genretube', privacyStatus: 'PRIVATE', videoIds: ids }, '', true);
      return { id: d.playlistId || '' };
    }
    async function yPlAdd(pid, ids) {
      const d = await ytm('browse/edit_playlist', { playlistId: pid.replace(/^VL/, ''), actions: ids.map(v => ({ action: 'ACTION_ADD_VIDEO', addedVideoId: v, dedupeOption: 'DEDUPE_OPTION_SKIP' })) }, '', true);
      return { ok: d.status === 'STATUS_SUCCEEDED' };
    }
    async function yPlRemove(pid, items) {
      const it = items.filter(x => x && x.id && x.sv);
      if (!it.length) return { ok: true };
      const d = await ytm('browse/edit_playlist', { playlistId: pid.replace(/^VL/, ''), actions: it.map(x => ({ action: 'ACTION_REMOVE_VIDEO', removedVideoId: x.id, setVideoId: x.sv })) }, '', true);
      return { ok: d.status === 'STATUS_SUCCEEDED' };
    }
    // ---------- podcasts: YouTube Music's shows and episodes ----------
    // new albums, singles and music videos (YouTube Music's New releases), here and in the US. Most are by artists you
    // don't play: the page keeps only the ones by artists you play or are close to
    async function newrel(k) {
      const bid = k === 'videos' ? 'FEmusic_new_releases_videos' : 'FEmusic_new_releases_albums';
      const one = gl => ytm('browse', { browseId: bid }, gl).then(d => clean(items((find(d, 'gridRenderer') || {}).items)).keep).catch(() => []);
      const L = [].concat(...await Promise.all([one(''), GL === 'US' ? [] : one('US')]));
      const seen = new Set();
      return { items: L.filter(x => { const key = x.bid || x.id; if (!key || seen.has(key)) return false; seen.add(key); return true; }) };
    }
    async function pods(gl) {
      const d = await ytm('browse', { browseId: 'FEmusic_non_music_audio' }, gl);
      const sl = g(d, 'contents', 'singleColumnBrowseResultsRenderer', 'tabs', 0, 'tabRenderer', 'content', 'sectionListRenderer');
      return { shelves: shelvesOf(sl && sl.contents).shelves };
    }
    async function show(bid, cont) {
      if (cont) {
        const d = await ytm('browse', { continuation: cont });
        const s = g(d, 'continuationContents', 'musicShelfContinuation') || {};
        return { eps: items(s.contents), next: find(s.continuations, 'continuation') || '' };
      }
      const d = await ytm('browse', { browseId: bid });
      const t = g(d, 'contents', 'twoColumnBrowseResultsRenderer') || {};
      const h = find(t.tabs, 'musicResponsiveHeaderRenderer') || {};
      const s = g(t, 'secondaryContents', 'sectionListRenderer', 'contents', 0, 'musicShelfRenderer') || {};
      const by = g(h, 'straplineTextOne', 'runs', 0) || {};
      return { bid, t: txt(h.title), by: by.text || '', th: thumb(h.thumbnail), eps: items(s.contents), next: find(s.continuations, 'continuation') || '' };
    }
    const PFIL = { shows: 'EgWKAQJQAWoQEBEQEBADEAQQBRAJEAoQFQ%3D%3D', eps: 'EgWKAQJIAWoQEBEQEBADEAQQBRAJEAoQFQ%3D%3D' };
    async function psearch(q, showsOnly) {
      const one = async p => items(all(await ytm('search', { query: q, params: decodeURIComponent(p) }), 'musicShelfRenderer').flatMap(s => s.contents || []));
      const [shows, eps] = await Promise.all([one(PFIL.shows).catch(() => []), showsOnly ? [] : one(PFIL.eps).catch(() => [])]);
      return { shows: shows.filter(x => x.kind === 'podcast' && x.bid), eps: eps.filter(x => x.kind === 'episode') };
    }

    // ---------- radio: live stations from every country (radio-browser.info, a free directory kept by listeners) ----------
    // Only stations that stream over https and not in pieces (HLS): the app never opens a plain-http connection.
    const RB = ['https://de1.api.radio-browser.info', 'https://fi1.api.radio-browser.info', 'https://de2.api.radio-browser.info'];
    async function rb(path) {
      let err;
      for (const b of RB) {
        try { const r = await http('GET', b + path, { 'User-Agent': 'genretube' }); if (r.status === 200) return JSON.parse(r.text); err = new Error('Radio directory said ' + r.status); }
        catch (e) { err = e; }
      }
      throw err;
    }
    let DN = null;
    const cname = c => { try { DN = DN || new Intl.DisplayNames(['en'], { type: 'region' }); return DN.of(c) || ''; } catch (e) { return ''; } };
    const cap = t => t.replace(/(^|[\s-])\p{Ll}/gu, m => m.toUpperCase());
    const station = s => ({
      id: 'r:' + s.stationuuid, kind: 'radio', t: s.name.replace(/\s+/g, ' ').trim(), url: s.url_resolved, th: /^https:/.test(s.favicon || '') ? s.favicon : '',
      a: [{ n: [s.state, /^[A-Z]{2}$/.test(s.countrycode || '') ? cname(s.countrycode) : s.country].filter(Boolean).join(', ') || 'Radio', id: '' }], cc: s.countrycode || '', home: /^https:/.test(s.homepage || '') ? s.homepage : '',
      ln: [...(s.tags || '').split(',').map(x => x.trim()).filter(x => x && x.length < 22 && !/^\d+$/.test(x)).slice(0, 2).map(cap), s.codec && s.bitrate ? s.codec + ' ' + s.bitrate : ''].filter(Boolean).join(' · ')
    });
    async function stations(qs) {
      const p = new URLSearchParams({ hidebroken: 'true', is_https: 'true', order: 'clickcount', reverse: 'true', limit: '60', offset: String(+qs.get('o') || 0) });
      for (const [k, v] of [['cc', 'countrycode'], ['tag', 'tag'], ['q', 'name']]) if (qs.get(k)) p.set(v, qs.get(k));
      const l = await rb('/json/stations/search?' + p), seen = new Set();
      const st = l.filter(s => { const n = (s.name || '').trim().toLowerCase(); if (!n || s.hls || !/^https:/.test(s.url_resolved || '') || seen.has(n)) return false; seen.add(n); return true; }).map(station);
      return { st, more: l.length === 60 };
    }
    async function rcountries() {
      const l = await rb('/json/countries?hidebroken=true');
      return l.filter(c => /^[A-Z]{2}$/.test(c.iso_3166_1) && c.stationcount >= 3).map(c => [c.iso_3166_1, c.name, c.stationcount]);
    }

    // ---------- audiobooks: LibriVox recordings (public-domain books read by volunteers), kept and served by archive.org ----------
    const unhtml = s => String(s || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').trim();
    const IA = 'https://archive.org';
    const LANG = { eng: 'English', hin: 'Hindi', ger: 'German', deu: 'German', fre: 'French', fra: 'French', spa: 'Spanish', ita: 'Italian', por: 'Portuguese', rus: 'Russian', jpn: 'Japanese', chi: 'Chinese', zho: 'Chinese', dut: 'Dutch', nld: 'Dutch', ben: 'Bengali', tam: 'Tamil', urd: 'Urdu', san: 'Sanskrit' };
    async function iaGet(url) { const r = await http('GET', url, { 'User-Agent': UA }); if (r.status !== 200) throw new Error('archive.org said ' + r.status); return JSON.parse(r.text); }
    // a search by title or author, most listened first; with no words, the most listened of all
    // the genres and languages the Audiobooks page offers (LibriVox's own subjects and archive.org language codes)
    const BGEN = { mystery: 'mystery', scifi: 'science fiction', horror: 'horror', romance: 'romance', adventure: 'adventure', poetry: 'poetry', stories: 'short stories', philosophy: 'philosophy', history: 'history', lives: 'biography', humour: 'humor', children: 'children', fairy: 'fairy tales', war: 'war', religion: 'religion', money: 'economics', selfhelp: 'self-help' };
    const BLANG = { india: 'hin OR ben OR tam OR tel OR urd OR mar OR san OR guj OR kan OR mal OR pan', deu: 'deu OR ger', spa: 'spa', fre: 'fre OR fra', nld: 'nld OR dut', por: 'por', ita: 'ita', rus: 'rus', jpn: 'jpn' };
    async function books(q, gq, lq, page) {
      q = q.replace(/[^\p{L}\p{N}\s'-]/gu, ' ').replace(/\s+/g, ' ').trim();
      const qq = 'collection:librivoxaudio AND mediatype:audio' + (q ? ` AND (title:(${q}) OR creator:(${q}))` : '') + (gq ? ` AND subject:("${BGEN[gq]}")` : '') + (lq ? ` AND language:(${BLANG[lq]})` : '');
      const d = await iaGet(`${IA}/advancedsearch.php?q=${encodeURIComponent(qq)}&fl[]=identifier&fl[]=title&fl[]=creator&sort[]=downloads+desc&rows=${q ? 40 : 36}&page=${page || 1}&output=json`);
      const seen = new Set(), out = [];
      for (const b of (d.response || {}).docs || []) {
        const t = String([].concat(b.title || '')[0]).replace(/\s*\((version|dramatic reading|abridged)[^)]*\)/gi, '').trim(), by = [].concat(b.creator || []).join(', ');
        const key = (t + '|' + by).toLowerCase(); if (!t || seen.has(key)) continue; seen.add(key);
        out.push({ ia: b.identifier, t, by });
      }
      return out;
    }
    const iaLen = s => /:/.test(String(s || '')) ? secs(String(s)) : Math.round(+s || 0);
    async function book(ia) {
      const d = await iaGet(`${IA}/metadata/${encodeURIComponent(ia)}`);
      const m = d.metadata || {}; if (!d.files || !d.files.length) throw new Error('No such book');
      // the 64 kbps files (light on data), named like the full-quality ones that carry the chapter titles
      let fs = d.files.filter(f => f.format === '64Kbps MP3');
      if (!fs.length) fs = d.files.filter(f => /MP3/.test(f.format || ''));
      fs.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      const full = new Map(d.files.filter(f => f.format === 'VBR MP3').map(f => [f.name.replace(/\.mp3$/i, ''), f]));
      const secs_ = fs.map((f, i) => {
        const v = full.get(f.name.replace(/_64kb\.mp3$/i, '')) || {};
        const t = unhtml(f.title || v.title || f.name.replace(/\.mp3$/i, '').replace(/_/g, ' '));
        return { id: `lv:${ia}:${i + 1}`, kind: 'chapter', t: t.replace(/^\d+\s*[-–.:]\s*(?=\S)/, '') || t, url: `${IA}/download/${encodeURIComponent(ia)}/${f.name.split('/').map(encodeURIComponent).join('/')}`, d: iaLen(f.length || v.length), n: i + 1 };
      });
      const lang = [].concat(m.language || [])[0] || '';
      return {
        ia, t: unhtml([].concat(m.title || ia)[0]).replace(/\s*\((version|dramatic reading)[^)]*\)/gi, ''), by: [].concat(m.creator || []).join(', '), d: secs_.reduce((s, x) => s + x.d, 0),
        lang: LANG[lang.toLowerCase()] || lang, desc: unhtml(m.description).replace(/^[^\n]*LibriVox recording of[^\n]*\n*/i, '').replace(/\n{3,}/g, '\n\n').trim(), secs: secs_
      };
    }

    const H = 3600;
    // a song's facts for the Song info sheet: plays, likes and the date from YouTube's own page for it, the credits by
    // role from YouTube Music, and the most replayed part from YouTube's heat line (100 slices of the song, 0 to 1)
    async function info(id) {
      const hd = { 'Content-Type': 'application/json', 'User-Agent': UA, Origin: 'https://www.youtube.com', Referer: 'https://www.youtube.com/' };
      const [W, C] = await Promise.all([
        http('POST', 'https://www.youtube.com/youtubei/v1/next?prettyPrint=false', hd, { context: { client: { clientName: 'WEB', clientVersion: '2.20251201.01.00', hl: 'en', gl: GL } }, videoId: id }).then(r => r.status && r.status < 400 ? JSON.parse(r.text) : null).catch(() => null),
        ytm('browse', { browseId: 'MPTC' + id }).catch(() => null)
      ]);
      const out = { id, views: 0, likes: '', likesN: 0, date: '', credits: [], heat: [], best: null };
      if (W) {
        const pri = find(W, 'videoPrimaryInfoRenderer') || {};
        const vc = g(pri, 'viewCount', 'videoViewCountRenderer') || {};
        out.views = +vc.originalViewCount || +(txt(vc.viewCount).replace(/[^\d]/g, '')) || 0;
        out.date = txt(pri.dateText).replace(/^(Premiered|Streamed live on|Published on|Released on)\s+/i, '');
        const lb = g(find(W, 'likeButtonViewModel') || {}, 'likeButtonViewModel', 'toggleButtonViewModel', 'toggleButtonViewModel', 'defaultButtonViewModel', 'buttonViewModel') || {};
        out.likes = /\d/.test(lb.title || '') ? lb.title : '';
        const ln = /along with ([\d,.]+)/.exec(lb.accessibilityText || ''); if (ln) out.likesN = +ln[1].replace(/[^\d]/g, '') + 1;
        const muts = g(W, 'frameworkUpdates', 'entityBatchUpdate', 'mutations') || [];
        const ml = (muts.map(x => g(x, 'payload', 'macroMarkersListEntity', 'markersList')).find(x => x && x.markerType === 'MARKER_TYPE_HEATMAP')) || null;
        if (ml && Array.isArray(ml.markers) && ml.markers.length) {
          const mk = ml.markers.map(x => ({ s: +x.startMillis / 1000, d: +x.durationMillis / 1000, v: +x.intensityScoreNormalized || 0 }));
          out.heat = mk.map(x => Math.round(x.v * 100) / 100);
          const end = mk[mk.length - 1].s + mk[mk.length - 1].d;
          const mean = (a, b) => { const l = mk.filter(x => x.s >= a && x.s < b); return l.length ? l.reduce((t, x) => t + x.v, 0) / l.length : 0; };
          // YouTube marks one or more "Most replayed" stretches; the one with the most replays wins. The very start of a
          // song is replayed by everyone who starts it, so a stretch that begins at 0 only counts if nothing else is marked
          const dec = (g(ml, 'markersDecoration', 'timedMarkerDecorations') || []).map(x => ({ s: +x.visibleTimeRangeStartMillis / 1000, e: +x.visibleTimeRangeEndMillis / 1000 })).filter(x => x.e > x.s);
          const cand = dec.filter(x => x.s > 3).length ? dec.filter(x => x.s > 3) : dec;
          let best = cand.map(x => Object.assign(x, { m: mean(x.s, x.e) })).sort((a, b) => b.m - a.m)[0];
          // a stretch that starts at the very top, or runs past 40 s, is narrowed to its strongest 20 seconds, past the
          // spike everyone makes by pressing play (a song marked 0:00 to 1:27 has its real peak somewhere inside)
          if (best && (best.s <= 3 || best.e - best.s > 40)) {
            const a0 = Math.max(best.s, end * .06, 6), b0 = best.e; let top = null;
            for (const x of mk) { if (x.s < a0 || x.s + 20 > b0 + .01) continue; const m = mean(x.s, x.s + 20); if (!top || m > top.m) top = { s: x.s, e: x.s + 20, m }; }
            best = top || (best.s <= 3 ? null : best);
          }
          if (!best) {   // no marks: the loudest 15 seconds after the first tenth
            let top = null;
            for (const x of mk) { if (x.s < end * .1 || x.s > end - 15) continue; const m = mean(x.s, x.s + 15); if (!top || m > top.m) top = { s: x.s, e: x.s + 15, m }; }
            if (top && top.m > .5) best = top;
          }
          if (best) out.best = { s: Math.round(best.s * 10) / 10, e: Math.round(best.e * 10) / 10, len: Math.round(end) };
        }
      }
      if (C) {
        const sec = find(C, 'sections') || [];
        out.credits = sec.map(x => x.dismissableDialogContentSectionRenderer).filter(Boolean).map(x => ({ role: txt(x.title), names: ((x.subtitle && x.subtitle.runs) || []).map(r => r.text.trim()).filter(Boolean) })).filter(x => x.role && x.names.length);
      }
      return out;
    }

    async function route(path, qs) {
      let m;
      try { const s = JSON.parse(localStorage.getItem('gt.music.set') || 'null'); if (s) SET = Object.assign(SET, s); } catch (e) { }
      aiPageLoad();
      const tag = JSON.stringify(SET) + (SET.aiart === false ? '' : (window.GT_AI_ARTISTS || []).length + '.' + Object.keys(AIPG).length);
      if (path === '/api/m/home') return cached(['mhome', qs.get('c') || '', tag], 30 * 60, () => home(qs.get('c') || ''));
      if (path === '/api/m/mood') return cached(['mmood', qs.get('p'), tag], 6 * H, () => mood(qs.get('p') || ''));
      if (path === '/api/m/categories') return cached(['mcats'], 24 * H, categories);
      if (path === '/api/m/category') return cached(['mcat', qs.get('b'), qs.get('p'), tag], 6 * H, () => category(qs.get('b') || '', qs.get('p') || ''));
      if (path === '/api/m/search') { const q = (qs.get('q') || '').trim(), f = qs.get('f') || ''; if (!q && !qs.get('c')) return { songs: [], videos: [], albums: [], artists: [], playlists: [], gone: [] }; return cached(['msearch', q, f, qs.get('c') || '', tag], H, () => f === 'playlists' ? plSearch(q, qs.get('c') || '') : search(q, f, qs.get('c') || '')); }
      if (path === '/api/m/lyrmatch') return cached(['mlym', qs.get('q'), qs.get('t'), qs.get('a')], 24 * H, () => lyrMatch(qs.get('q') || '', qs.get('t') || '', qs.get('a') || '', +qs.get('d') || 0));
      // gl: another country's podcasts (the desktop app's country switch); without it, this listener's own
      if (path === '/api/m/pods') { const gl = /^[A-Z]{2}$/.test(qs.get('gl') || '') ? qs.get('gl') : GL; return cached(['mpods', gl], 6 * H, () => pods(gl)); }
      if ((m = /^\/api\/m\/show\/(MPSP[\w-]+)$/.exec(path))) return cached(['mshow', m[1], qs.get('c') || ''], H, () => show(m[1], qs.get('c') || ''));
      // s=1: shows only, one request, kept 6 h (Listen Now's "Shows for you" looks up the listener's interests with it)
      if (path === '/api/m/psearch') return qs.get('s') === '1' ? cached(['mpshows', qs.get('q')], 6 * H, () => psearch((qs.get('q') || '').trim(), true)) : cached(['mpsearch', qs.get('q')], H, () => psearch((qs.get('q') || '').trim()));
      if (path === '/api/m/stations') return cached(['mrad', qs.get('cc'), qs.get('tag'), qs.get('q'), qs.get('o')], 6 * H, () => stations(qs));
      if (path === '/api/m/rcountries') return cached(['mrcc'], 7 * 24 * H, rcountries);
      if (path === '/api/m/rclick') { const u = qs.get('u') || ''; if (/^[\w-]{36}$/.test(u)) rb('/json/url/' + u).catch(() => { }); return { ok: true }; }
      if (path === '/api/m/book') { const ia = qs.get('id') || ''; if (!/^[\w.-]{3,100}$/.test(ia)) throw new Error('No such book'); return cached(['mbook', ia], 7 * 24 * H, () => book(ia)); }
      if (path === '/api/m/books') { const gq = (qs.get('g') || '').toLowerCase(), lq = (qs.get('l') || '').toLowerCase(), pg = Math.max(1, Math.min(50, +qs.get('page') || 1)); if (gq && !BGEN[gq]) throw new Error('No such genre'); if (lq && !BLANG[lq]) throw new Error('No such language'); return cached(['mbooks', qs.get('q') || '', gq, lq, pg], 24 * H, () => books(qs.get('q') || '', gq, lq, pg)); }
      if (path === '/api/m/newrel') { const k = qs.get('k') === 'videos' ? 'videos' : 'albums'; return cached(['mnewrel', k, GL, tag], 6 * H, () => newrel(k)); }
      if (path === '/api/m/suggest') return (qs.get('q') || '').trim() ? suggest(qs.get('q').trim()) : [];
      if ((m = /^\/api\/m\/album\/((MPREb_|VL|OLAK|PL|RD)[\w-]+)$/.exec(path))) return cached(['malbum', m[1], tag], 6 * H, () => album(m[1].startsWith('PL') || m[1].startsWith('OLAK') || m[1].startsWith('RD') ? 'VL' + m[1] : m[1]));
      // the next page of a long playlist: c its token, n how many songs came before (for the numbers)
      if (path === '/api/m/albmore') { const c = qs.get('c') || ''; if (!c) return { tracks: [], gone: [], got: 0, cont: '' }; return cached(['malbmore', c, tag], 6 * H, () => albumMore(c, false, +qs.get('n') || 0)); }
      if ((m = /^\/api\/m\/artist\/(UC[\w-]{22})$/.exec(path))) return cached(['martist', m[1], tag], 6 * H, () => artist(m[1]));
      if ((m = /^\/api\/m\/info\/([\w-]{11})$/.exec(path))) return cached(['minfo2', m[1]], 24 * H, () => info(m[1]));
      if ((m = /^\/api\/m\/next\/([\w-]{11})$/.exec(path))) return cached(['mnext', m[1], qs.get('list') || '', qs.get('audio') || '', tag], H, () => next(m[1], qs.get('list') || '', qs.get('audio') === '1'));
      if (path === '/api/m/video') return cached(['mvid', qs.get('t'), qs.get('a'), qs.get('c')], 24 * H, () => videoOf(qs.get('t') || '', qs.get('a') || '', +qs.get('d') || 0, /^UC[\w-]{22}$/.test(qs.get('c') || '') ? qs.get('c') : ''));
      if ((m = /^\/api\/m\/lyrics\/([\w-]{11})$/.exec(path))) return lyrics(m[1], qs.get('t') || '', qs.get('a') || '', qs.get('al') || '', +qs.get('d') || 0, qs.get('b') || '', qs.get('w') === '1');
      if ((m = /^\/api\/m\/history\/([\w-]{11})$/.exec(path))) return history(m[1]);
      if (path === '/api/m/charts') { const cc = /^[A-Z]{2}$/.test(qs.get('c') || '') ? qs.get('c') : 'ZZ'; return cached(['mcharts', cc, tag], 6 * H, () => charts(cc)); }
      if (path === '/api/m/spotify') return spotify(qs.get('u') || '');
      if (path === '/api/m/ylink') return ylink(qs.get('u') || '');
      // Listen together: a sealed message to the room on ntfy.sh (it refuses posts carrying the app's Origin, so it goes from here)
      if (path === '/api/m/ntfy') { const t = qs.get('t') || '', b = qs.get('b') || ''; if (!/^gtm-[a-z0-9]{24,48}$/.test(t) || !b || b.length > 3800) throw new Error('bad room message'); const r = await http('POST', 'https://ntfy.sh/' + t, { 'Content-Type': 'text/plain', Cache: 'no' }, b); return { ok: r.status === 200, status: r.status }; }
      if (path === '/api/m/ylikes') return yLikes();
      if (path === '/api/m/yplaylists') return yPlaylists();
      if (path === '/api/m/yplaylist') return albumAll(/^VL/.test(qs.get('b') || '') ? qs.get('b') : 'VL' + (qs.get('b') || ''), true);
      if ((m = /^\/api\/m\/ylike\/([\w-]{11})$/.exec(path))) return yLike(m[1], qs.get('on') !== '0');
      if (path === '/api/m/yplcreate') { const b = JSON.parse(qs.get('b') || '{}'); return yPlCreate(String(b.t || 'genretube playlist').slice(0, 150), (b.ids || []).slice(0, 5000)); }
      if (path === '/api/m/yplrm') { const b = JSON.parse(qs.get('b') || '{}'); return yPlRemove(String(b.p || ''), (b.items || []).slice(0, 500)); }
      if (path === '/api/m/ypladd') { const b = JSON.parse(qs.get('b') || '{}'); return yPlAdd(String(b.p || ''), (b.ids || []).slice(0, 500)); }
      if (path === '/api/m/lb') { const b = JSON.parse(qs.get('b') || '{}'); return b.check ? lbCheck(b.token) : listen(b.token, b.kind, b.tr); }
      throw Object.assign(new Error('unknown music endpoint'), { code: 404 });
    }
    return { route, clean, RULES };
  };
})();
