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
    const items = list => (list || []).map(it => it.musicResponsiveListItemRenderer ? fromList(it.musicResponsiveListItemRenderer)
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
    let SET = { slow: true, eightd: true, aicov: true, juke: true, covers: false };
    const why = x => {
      if (x.kind !== 'ugc') return null;
      const t = fold(x.t + ' ' + (x.a || []).map(a => a.n).join(' '));
      for (const [k, re, w] of RULES) if ((k === 'covers' ? !SET.covers : SET[k]) && re.test(t)) return w;
      return null;
    };
    // splits a list into what shows and what was left out (with the reason, for "Left out · n")
    function clean(list) {
      const keep = [], gone = [];
      for (const x of list) { const w = why(x); if (w) gone.push(Object.assign({}, x, { why: w })); else keep.push(x); }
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
    const FILTER = { songs: 'EgWKAQIIAWoSEAUQCRAOEAMQChAEEBUQEBAR', videos: 'EgWKAQIQAWoSEAUQCRAOEAMQChAEEBUQEBAR', albums: 'EgWKAQIYAWoSEAUQCRAOEAMQChAEEBUQEBAR', artists: 'EgWKAQIgAWoSEAUQCRAOEAMQChAEEBUQEBAR', playlists: 'EgeKAQQoADgBahIQBRAJEA4QAxAKEAQQFRAQEBE%3D' };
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
          list.push(...items(c.contents));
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
      const top = secs3.find(s => s.musicShelfRenderer);
      if (top) { const c = clean(items(top.musicShelfRenderer.contents)); o.top = c.keep; o.topMore = g(top, 'musicShelfRenderer', 'title', 'runs', 0, 'navigationEndpoint', 'browseEndpoint', 'browseId') || ''; }
      o.shelves = shelvesOf(secs3.filter(s => s.musicCarouselShelfRenderer)).shelves;
      const ab = secs3.find(s => s.musicDescriptionShelfRenderer);
      if (ab && !o.about) o.about = txt(ab.musicDescriptionShelfRenderer.description);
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
    async function lrclib(t, a, al, d) {
      const q = new URLSearchParams({ track_name: t, artist_name: a }); if (al) q.set('album_name', al); if (d) q.set('duration', String(Math.round(d)));
      const H = { 'User-Agent': 'genretube (https://github.com/Genretube/genretube)' };
      let r = await http('GET', 'https://lrclib.net/api/get?' + q, H);
      if (r.status !== 200) {   // no exact match: search, then take the closest length
        const s = await http('GET', 'https://lrclib.net/api/search?' + new URLSearchParams({ track_name: t, artist_name: a }), H);
        if (s.status !== 200) return null;
        const l = JSON.parse(s.text).filter(x => x.syncedLyrics || x.plainLyrics);
        if (!l.length) return null;
        l.sort((x, y) => Math.abs((x.duration || 0) - d) - Math.abs((y.duration || 0) - d));
        if (d && Math.abs((l[0].duration || 0) - d) > 6) return null;
        return l[0];
      }
      return JSON.parse(r.text);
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
    async function lyrics(vid, t, a, al, d, bid) {
      const L = await cached(['mlyr', vid], 24 * H, () => words(t, a, al, d, bid));
      if (!L.lines || !L.gloss) return L;
      try {
        const g2 = await cached(['mgloss', vid], 24 * H, () => gloss(L.lines.map(l => l[1] || '.')));
        if (g2.lang && g2.lang !== 'en') {
          const rom = L.lines.some(l => l[1] && !LATIN.test(l[1]));
          return Object.assign({}, L, { lang: g2.lang, lines: L.lines.map((l, i) => [l[0], l[1], rom ? g2.rom[i] || '' : '', l[1] ? g2.en[i] || '' : '']) });
        }
      } catch (e) { /* no English line this time: the words still show */ }
      return L;
    }
    async function words(t, a, al, d, bid) {
      let src = '', lines = [], synced = false;
      try {
        const l = await lrclib(t, a, al, d);
        if (l && l.instrumental) return { instrumental: true, src: 'LRCLIB' };
        if (l && l.syncedLyrics) {
          synced = true; src = 'LRCLIB';
          for (const row of l.syncedLyrics.split('\n')) { const m = LRC.exec(row.trim()); if (m) lines.push([+m[1] * 60 + +m[2], m[3].trim()]); }
        } else if (l && l.plainLyrics) { src = 'LRCLIB'; lines = l.plainLyrics.split('\n').map(x => [null, x.trim()]); }
      } catch (e) { /* LRCLIB down: YouTube Music's own below */ }
      if (!lines.length) {
        const y = await ytLyrics(bid).catch(() => null);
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
      return { country: cc, list: top ? top.t : '', listId: top ? top.bid : '', songs, artists, lists };
    }

    // ---------- Spotify: a public playlist or album, read from its embed page (no Spotify account) ----------
    async function spotify(u) {
      const m = /(playlist|album)[/:]([A-Za-z0-9]{22})/.exec(u || '');
      if (!m) throw new Error('That is not a Spotify playlist or album link');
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
    const H = 3600;
    async function route(path, qs) {
      let m;
      try { const s = JSON.parse(localStorage.getItem('gt.music.set') || 'null'); if (s) SET = Object.assign(SET, s); } catch (e) { }
      const tag = JSON.stringify(SET);
      if (path === '/api/m/home') return cached(['mhome', qs.get('c') || '', tag], 30 * 60, () => home(qs.get('c') || ''));
      if (path === '/api/m/mood') return cached(['mmood', qs.get('p'), tag], 6 * H, () => mood(qs.get('p') || ''));
      if (path === '/api/m/categories') return cached(['mcats'], 24 * H, categories);
      if (path === '/api/m/category') return cached(['mcat', qs.get('b'), qs.get('p'), tag], 6 * H, () => category(qs.get('b') || '', qs.get('p') || ''));
      if (path === '/api/m/search') { const q = (qs.get('q') || '').trim(); if (!q && !qs.get('c')) return { songs: [], videos: [], albums: [], artists: [], playlists: [], gone: [] }; return cached(['msearch', q, qs.get('f') || '', qs.get('c') || '', tag], H, () => search(q, qs.get('f') || '', qs.get('c') || '')); }
      if (path === '/api/m/suggest') return (qs.get('q') || '').trim() ? suggest(qs.get('q').trim()) : [];
      if ((m = /^\/api\/m\/album\/((MPREb_|VL|OLAK|PL|RD)[\w-]+)$/.exec(path))) return cached(['malbum', m[1], tag], 6 * H, () => album(m[1].startsWith('PL') || m[1].startsWith('OLAK') || m[1].startsWith('RD') ? 'VL' + m[1] : m[1]));
      if ((m = /^\/api\/m\/artist\/(UC[\w-]{22})$/.exec(path))) return cached(['martist', m[1], tag], 6 * H, () => artist(m[1]));
      if ((m = /^\/api\/m\/next\/([\w-]{11})$/.exec(path))) return cached(['mnext', m[1], qs.get('list') || '', qs.get('audio') || '', tag], H, () => next(m[1], qs.get('list') || '', qs.get('audio') === '1'));
      if (path === '/api/m/video') return cached(['mvid', qs.get('t'), qs.get('a'), qs.get('c')], 24 * H, () => videoOf(qs.get('t') || '', qs.get('a') || '', +qs.get('d') || 0, /^UC[\w-]{22}$/.test(qs.get('c') || '') ? qs.get('c') : ''));
      if ((m = /^\/api\/m\/lyrics\/([\w-]{11})$/.exec(path))) return lyrics(m[1], qs.get('t') || '', qs.get('a') || '', qs.get('al') || '', +qs.get('d') || 0, qs.get('b') || '');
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
