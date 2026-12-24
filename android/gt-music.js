/* genretube Music: YouTube Music's catalogue, read on the phone. gt-native.js calls GTM(deps) once and sends every
   /api/m/ request here. Each answer is plain data for music.js: tracks, albums, artists and shelves. Re-uploads
   (slowed, 8D, AI covers, jukeboxes) are taken out on the way, and the page is told how many went. */
(function () {
  window.GTM = function (D) {
    const { http, cached } = D;
    const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
    const GL = (() => { try { return (Intl.DateTimeFormat().resolvedOptions().locale.split('-')[1] || 'IN').toUpperCase(); } catch (e) { return 'IN'; } })();
    async function ytm(ep, body, gl, auth) {
      const b = Object.assign({ context: { client: { clientName: 'WEB_REMIX', clientVersion: '1.20251201.01.00', hl: 'en', gl: gl || GL } } }, body);
      const hd = { 'Content-Type': 'application/json', 'User-Agent': UA, Origin: 'https://music.youtube.com', Referer: 'https://music.youtube.com/' };
      if (auth) hd['X-GT-Auth'] = '1';   // the app adds the sign-in (MainActivity.ytAuth); this code never sees it
      const r = await http('POST', `https://music.youtube.com/youtubei/v1/${ep}?prettyPrint=false`, hd, b);
      if (!r.status || r.status >= 400) throw new Error('YouTube Music said ' + r.status);
      return JSON.parse(r.text);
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
    async function ytLyrics(bid) {
      if (!bid) return null;
      const d = await ytm('browse', { browseId: bid });
      const s = find(d, 'musicDescriptionShelfRenderer');
      if (!s) return null;
      return { plain: txt(s.description), src: txt(s.footer).replace(/^Source:\s*/, '') };
    }
    // Hindi, Urdu, Punjabi, Japanese...: one call to Google Translate gives both the English and the reading in Latin letters
    async function gloss(lines) {
      const out = { en: [], rom: [] };
      for (let i = 0; i < lines.length;) {
        const chunk = []; let n = 0;
        while (i < lines.length && n + lines[i].length < 3500) { chunk.push(lines[i].trim() || '.'); n += lines[i].length + 1; i++; }
        const r = await http('POST', 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=en&dt=t&dt=rm',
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
      const L = await cached(['mlyr', vid, bid ? 1 : 0], 30 * 24 * H, () => words(t, a, al, d, bid));
      if (w || !L.lines || !L.gloss) return L;
      try {
        const g2 = await cached(['mgloss', vid], 30 * 24 * H, () => gloss(L.lines.map(l => l[1] || '.')));
        if (g2.lang && g2.lang !== 'en') {
          const rom = L.lines.some(l => l[1] && !LATIN.test(l[1]));
          return Object.assign({}, L, { lang: g2.lang, lines: L.lines.map((l, i) => [l[0], l[1], rom ? g2.rom[i] || '' : '', l[1] ? g2.en[i] || '' : '']) });
        }
      } catch (e) { /* no English line this time: the words still show */ }
      return L;
    }
    async function words(t, a, al, d, bid) {
      let src = '', lines = [], synced = false;
      // every source at the same time; the first good timed one wins (LRCLIB exact, LRCLIB search), then words without times
      const pG = lrGet(t, a, al, d).catch(() => null), pS = lrFind(t, a, d).catch(() => null), pY = ytLyrics(bid).catch(() => null);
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
      if (!lines.length) {
        const y = await pY;
        if (y && y.plain) { src = y.src || 'YouTube Music'; lines = y.plain.split('\n').map(x => [null, x.trim()]); }
      }
      if (!lines.length) return { none: true };
      const text = lines.map(l => l[1]).filter(Boolean);
      // English words in Latin letters need nothing; anything else gets an English line (and Latin letters, if it has none)
      const gl = !text.every(x => LATIN.test(x)) || !/\b(the|you|and|i|me|my|is|in|to)\b/i.test(text.join(' '));
      return { src, synced, gloss: gl, lines: lines.map(l => [l[0], l[1], '', '']) };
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
    async function spotify(u) {
      const ID = /(playlist|album)(?:[/:]|%2F|%3A)([A-Za-z0-9]{22})/i;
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
      const r = await http('GET', `https://open.spotify.com/embed/${m[1]}/${m[2]}`, { 'User-Agent': UA, 'Accept-Language': 'en' });
      if (!r.status || r.status >= 400) throw new Error(r.status === 404 ? 'Spotify has no public ' + m[1] + ' at that link' : 'Spotify said ' + r.status);
      const j = /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/.exec(r.text);
      if (!j) throw new Error('Spotify changed its page; this could not be read');
      const e = g(JSON.parse(j[1]), 'props', 'pageProps', 'state', 'data', 'entity') || {};
      const cover = ((g(e, 'coverArt', 'sources') || []).slice().sort((x, y) => (y.width || 0) - (x.width || 0))[0] || {}).url || '';
      return { kind: m[1], id: m[2], name: e.name || e.title || 'Spotify ' + m[1], by: e.subtitle || (e.authors || []).map(a => a.name).join(', '), cover,
        tracks: (e.trackList || []).map(t => ({ t: t.title, a: t.subtitle || '', d: Math.round((t.duration || 0) / 1000) })).filter(t => t.t) };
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
      if ((m = /^\/api\/m\/artist\/(UC[\w-]{22})$/.exec(path))) return cached(['martist', m[1], tag], 6 * H, () => artist(m[1]));
      if ((m = /^\/api\/m\/next\/([\w-]{11})$/.exec(path))) return cached(['mnext', m[1], qs.get('list') || '', qs.get('audio') || '', tag], H, () => next(m[1], qs.get('list') || '', qs.get('audio') === '1'));
      if (path === '/api/m/video') return cached(['mvid', qs.get('t'), qs.get('a'), qs.get('c')], 24 * H, () => videoOf(qs.get('t') || '', qs.get('a') || '', +qs.get('d') || 0, /^UC[\w-]{22}$/.test(qs.get('c') || '') ? qs.get('c') : ''));
      if ((m = /^\/api\/m\/lyrics\/([\w-]{11})$/.exec(path))) return lyrics(m[1], qs.get('t') || '', qs.get('a') || '', qs.get('al') || '', +qs.get('d') || 0, qs.get('b') || '', qs.get('w') === '1');
      if ((m = /^\/api\/m\/history\/([\w-]{11})$/.exec(path))) return history(m[1]);
      if (path === '/api/m/charts') { const cc = /^[A-Z]{2}$/.test(qs.get('c') || '') ? qs.get('c') : 'ZZ'; return cached(['mcharts', cc, tag], 6 * H, () => charts(cc)); }
      if (path === '/api/m/spotify') return spotify(qs.get('u') || '');
      // Listen together: a sealed message to the room on ntfy.sh (it refuses posts carrying the app's Origin, so it goes from here)
      if (path === '/api/m/ntfy') { const t = qs.get('t') || '', b = qs.get('b') || ''; if (!/^gtm-[a-z0-9]{24,48}$/.test(t) || !b || b.length > 3800) throw new Error('bad room message'); const r = await http('POST', 'https://ntfy.sh/' + t, { 'Content-Type': 'text/plain', Cache: 'no' }, b); return { ok: r.status === 200, status: r.status }; }
      if (path === '/api/m/ylikes') return yLikes();
      if (path === '/api/m/yplaylists') return yPlaylists();
      if (path === '/api/m/yplaylist') return album(/^VL/.test(qs.get('b') || '') ? qs.get('b') : 'VL' + (qs.get('b') || ''), true);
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
